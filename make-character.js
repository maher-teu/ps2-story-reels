#!/usr/bin/env node
// Make a character and render his reference sheet.
//
//   node make-character.js <name> [--sex male|female] [--like <other>] [--skin #c99a78] [--hair #2a1d16]
//                                 [--hair-style crop] [--eyes #3b2a20] [--outfit <preset shown in the age rows>]
//   node make-character.js <name>              (file exists) just re-render the sheet
//
// Writes characters/<name>.json (if new) and characters/<name>/sheet.png:
//   one row per age preset (full body, front, 3/4, side, back), a row of expressions, rows of outfits.
// Fine tuning: edit characters/<name>.json ("identity.face" sliders, ages, outfits) and run this again.
// Once the character is in a rendered episode, characters/<name>.lock exists and the identity is frozen.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, startServer, launch, openEpisode, grab, rel } from './tools/engine.js';
import { HAIR_STYLES, OUTFIT_BASES, EXPRESSIONS } from './src/character.js';
import { identityHash, lockPath } from './check.js';

const args = process.argv.slice(2);
const name = args[0];
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
if (!name || name.startsWith('--')) { console.log('usage: node make-character.js <name> [--sex male|female] [--like other] [--skin #hex] [--hair #hex] [--hair-style crop] [--eyes #hex] [--outfit preset]'); process.exit(2); }
if (!/^[a-z][a-z0-9_-]*$/.test(name)) { console.error('name must be lowercase letters, digits, - or _ (e.g. "adam")'); process.exit(2); }

const HEX = /^#[0-9a-fA-F]{6}$/;
function template(sex) {
  const male = sex !== 'female';
  return {
    name, label: name,
    identity: {
      sex: male ? 'male' : 'female', skin: '#c99a78', hair: '#2a1d16', hairStyle: male ? 'crop' : 'long', eyes: '#3b2a20', brows: '#24170f',
      face: { width: male ? 1.0 : 0.95, jaw: male ? 0.74 : 0.66, chin: male ? 1.0 : 0.8, cheek: 1.0, eyeSize: male ? 1.0 : 1.1, eyeSpacing: 1.0, browThickness: male ? 1.0 : 0.8, browArch: male ? 1.0 : 1.4, noseSize: male ? 1.0 : 0.85, noseWidth: 1.0, mouthWidth: 1.0, lipFullness: 1.0 },
      build: { height: male ? 1.0 : 0.94, shoulders: 1.0, weight: 1.0 },
    },
    ages: male ? {
      18: { stubble: 0.06, beard: 0, posture: 'upright', build: { shoulders: 0.96 } },
      22: { stubble: 0.2, beard: 0, posture: 'relaxed' },
      25: { stubble: 0.35, beard: 0, posture: 'slouch' },
      27: { stubble: 0.55, beard: 0, posture: 'tired', eyeBags: 0.5 },
      30: { stubble: 0, beard: 0.85, posture: 'confident', build: { shoulders: 1.04 }, lines: 0.3 },
    } : {
      18: { posture: 'upright' }, 22: { posture: 'relaxed' }, 25: { posture: 'relaxed' }, 27: { posture: 'relaxed' }, 30: { posture: 'confident', lines: 0.2 },
    },
    outfits: male ? {
      gown: { base: 'gown' }, hoodie: { base: 'hoodie' }, office: { base: 'shirtTie' }, suit: { base: 'suit' }, linen: { base: 'linen' }, casual: { base: 'casual' },
    } : {
      dress: { base: 'dress' }, casual: { base: 'casual', colors: { top: '#c86a6a' } }, office: { base: 'cardigan' }, linen: { base: 'linen' },
    },
    defaults: { age: '22', outfit: 'casual' },
  };
}

function validate(def) {
  const id = def.identity; const bad = [];
  for (const k of ['skin', 'hair', 'eyes']) if (!HEX.test(id[k] || '')) bad.push(`identity.${k} must be a colour like #c99a78`);
  if (id.brows && !HEX.test(id.brows)) bad.push('identity.brows must be a colour like #24170f');
  if (!HAIR_STYLES.includes(id.hairStyle)) bad.push(`identity.hairStyle must be one of: ${HAIR_STYLES.join(', ')}`);
  if (!['male', 'female'].includes(id.sex)) bad.push('identity.sex must be male or female');
  for (const [k, o] of Object.entries(def.outfits || {})) if (!OUTFIT_BASES[o.base]) bad.push(`outfit "${k}": base must be one of ${Object.keys(OUTFIT_BASES).join(', ')}`);
  for (const [k, a] of Object.entries(def.ages || {})) if (a.hairStyle && !HAIR_STYLES.includes(a.hairStyle)) bad.push(`age "${k}": hairStyle must be one of ${HAIR_STYLES.join(', ')}`);
  if (!Object.keys(def.ages || {}).length) bad.push('needs at least one age preset');
  if (!Object.keys(def.outfits || {}).length) bad.push('needs at least one outfit preset');
  return bad;
}

const file = path.join(ROOT, 'characters', name + '.json');
let def;
const changes = { skin: opt('--skin'), hair: opt('--hair'), hairStyle: opt('--hair-style'), eyes: opt('--eyes') };
if (fs.existsSync(file)) {
  def = JSON.parse(fs.readFileSync(file, 'utf8'));
  const wants = Object.entries(changes).filter(([, v]) => v);
  if (wants.length) {
    if (fs.existsSync(lockPath(name))) { console.error(`characters/${name} is already in an episode (characters/${name}.lock). His identity is frozen. Add an age or outfit preset instead.`); process.exit(1); }
    for (const [k, v] of wants) def.identity[k] = v;
  }
} else {
  const like = opt('--like');
  if (like) { const src = path.join(ROOT, 'characters', like + '.json'); if (!fs.existsSync(src)) { console.error('no characters/' + like + '.json'); process.exit(1); } def = JSON.parse(fs.readFileSync(src, 'utf8')); def.name = name; def.label = name; }
  else def = template(opt('--sex') || 'male');
  for (const [k, v] of Object.entries(changes)) if (v) def.identity[k] = v;
  console.log('Created characters/' + name + '.json');
}
const problems = validate(def);
if (problems.length) { console.error('Problems:\n  ' + problems.join('\n  ')); process.exit(1); }
fs.writeFileSync(file, JSON.stringify(def, null, 2) + '\n');
if (fs.existsSync(lockPath(name)) && fs.readFileSync(lockPath(name), 'utf8').trim() !== identityHash(def)) console.log(`WARNING: the identity no longer matches characters/${name}.lock (it is used in an episode). Undo the identity edit.`);

// ---------------------------------------------------------------- the sheet
const ages = Object.keys(def.ages);
const outfit = opt('--outfit') || def.defaults?.outfit || Object.keys(def.outfits)[0];
const defAge = def.defaults?.age || ages[0];
const shots = []; const labels = [];
const panel = (label, age, outfitKey, frame, angle, expression = 'neutral') => {
  shots.push({ id: 'p' + shots.length, set: 'studio', duration: 1, characters: [{ id: 'c', character: name, age, outfit: outfitKey, expression, at: [0, 0, 0], face: 0, pose: 'stand' }],
    camera: { move: 'static', target: 'c', frame, angle, height: frame === 'full' ? 0 : 0.02 }, text: [{ t: 0, d: 1, text: label, style: 'caption', pos: 'upper' }] });
  labels.push(label);
};
for (const a of ages) {
  panel(`Age ${a} · ${outfit}`, a, outfit, 'full', 18);
  panel(`Age ${a} · front`, a, outfit, 'closeup', 0);
  panel(`Age ${a} · 3/4`, a, outfit, 'closeup', 35);
  panel(`Age ${a} · side`, a, outfit, 'closeup', 90);
  panel(`Age ${a} · back`, a, outfit, 'closeup', 150);
}
for (const e of ['neutral', 'worried', 'tired', 'determined', 'smiling']) panel(e, defAge, outfit, 'closeup', 12, e);
for (const o of Object.keys(def.outfits)) panel(o, defAge, o, 'full', 15);
while (shots.length % 5) shots.push({ id: 'p' + shots.length, set: 'studio', duration: 1, characters: [], camera: { keys: [{ t: 0, pos: [0, 1.4, 5], look: [0, 1.2, 0] }] } });
const ep = { id: `sheet_${name}`, lead: name, demo: true, final: true, shots };
const tmpDir = path.join(ROOT, 'out', '.sheet'); fs.mkdirSync(tmpDir, { recursive: true });
const epFile = path.join(tmpDir, `${name}.json`); fs.writeFileSync(epFile, JSON.stringify(ep));

const t0 = Date.now();
const { srv, port } = await startServer();
const browser = await launch();
try {
  const { page } = await openEpisode(browser, port, rel(epFile), 'render');
  const files = [];
  for (let i = 0; i < shots.length; i++) { const f = path.join(tmpDir, `${name}_${String(i).padStart(3, '0')}.png`); await grab(page, i + 0.5, f); files.push(f); }
  const outDir = path.join(ROOT, 'characters', name); fs.mkdirSync(outDir, { recursive: true });
  const sheet = path.join(outDir, 'sheet.png');
  const rows = shots.length / 5;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(tmpDir, `${name}_%03d.png`), '-vf', `scale=360:640,tile=5x${rows}:padding=4:color=black`, '-frames:v', '1', sheet]);
  if (r.status !== 0) { console.error('ffmpeg failed (is it installed?)\n' + r.stderr); process.exit(1); }
  for (const f of files) fs.rmSync(f);
  console.log(`Sheet: ${rel(sheet)}  (${ages.length} ages, ${Object.keys(def.outfits).length} outfits) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  console.log('LOOK at it. To adjust: edit characters/' + name + '.json and run this again.');
} finally { await browser.close(); srv.close(); }
