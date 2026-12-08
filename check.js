#!/usr/bin/env node
// node check.js episodes/ep01.json [--no-layout]
// Checks an episode before rendering. Exits 1 on any ERROR. WARNINGS should be fixed or have a reason.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ROOT, startServer, launch, openEpisode, rel } from './tools/engine.js';
import { POSES } from './src/poses.js';
import { EXPRESSIONS, OUTFIT_BASES, HAIR_STYLES } from './src/character.js';
import { PROPS, ATTACH_POINTS } from './src/props.js';
import { FRAMES, MOVES, EASES } from './src/anim.js';
import { TEXT_STYLES, TEXT_POS, safeBox } from './src/captions.js';
import { SETS } from './src/sets/index.js';

const ACTIONS = ['typing', 'nod', 'shakeHead', 'wave', 'grill', 'laugh', 'sigh', 'fidget'];
const REELS_MAX = 90, AIM = [30, 60];

export function stable(v) { return Array.isArray(v) ? '[' + v.map(stable).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}' : JSON.stringify(v); }
export const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const identityHash = (def) => sha(stable(def.identity));
export const styleHash = () => sha(stable(JSON.parse(fs.readFileSync(path.join(ROOT, 'style/ps2.json'), 'utf8'))));

export function lockPath(name) { return path.join(ROOT, 'characters', name + '.lock'); }
export function writeLocks(names) {
  const made = [];
  for (const n of names) {
    const p = lockPath(n);
    if (!fs.existsSync(p)) { const def = JSON.parse(fs.readFileSync(path.join(ROOT, 'characters', n + '.json'), 'utf8')); fs.writeFileSync(p, identityHash(def) + '\n'); made.push(n); }
  }
  const sp = path.join(ROOT, 'style', 'ps2.lock');
  if (!fs.existsSync(sp)) fs.writeFileSync(sp, styleHash() + '\n');
  return made;
}

export async function runChecks(epFile, { layout = true, browser = null, port = null } = {}) {
  const E = [], W = [];
  const err = (m) => E.push(m), warn = (m) => W.push(m);
  let ep;
  try { ep = JSON.parse(fs.readFileSync(epFile, 'utf8')); } catch (e) { return { errors: ['cannot read episode: ' + e.message], warnings: [], ep: null }; }
  if (!ep.id) err('episode has no "id"');
  if (!Array.isArray(ep.shots) || !ep.shots.length) return { errors: [...E, 'episode has no shots'], warnings: W, ep };

  // style lock
  const sp = path.join(ROOT, 'style', 'ps2.lock');
  if (fs.existsSync(sp) && fs.readFileSync(sp, 'utf8').trim() !== styleHash()) warn('style/ps2.json changed since episodes were first rendered. The look is meant to stay identical across the series. If this change is on purpose for the WHOLE series, delete style/ps2.lock and re-render every episode.');

  const usedChars = new Set(); const defs = {};
  let total = 0;
  const ids = new Set();
  ep.shots.forEach((s, si) => {
    const sid = s.id || `#${si + 1}`; const where = `shot ${sid}`;
    if (s.id) { if (ids.has(s.id)) err(`${where}: duplicate shot id`); ids.add(s.id); }
    const set = SETS[s.set];
    if (!set) err(`${where}: unknown set "${s.set}" (sets: ${Object.keys(SETS).join(', ')})`);
    if (set && s.setOptions) for (const k of Object.keys(s.setOptions)) if (!(k in (set.meta.options || {}))) warn(`${where}: set "${s.set}" has no option "${k}" (options: ${Object.keys(set.meta.options || {}).join(', ') || 'none'})`);
    if (!(typeof s.duration === 'number' && s.duration > 0)) err(`${where}: duration must be a positive number of seconds`);
    const D = s.duration || 0; total += D;
    if (D > 0 && D < 1.2) warn(`${where}: ${D}s is very short for a shot`);
    const anchorOk = (a, what) => {
      if (Array.isArray(a)) { if (a.length !== 3 || a.some((v) => typeof v !== 'number')) err(`${where}: ${what} must be [x, y, z]`); return; }
      if (typeof a === 'string' && a.startsWith('anchor:')) { if (set && !set.meta.anchors[a.slice(7)]) err(`${where}: ${what}: set "${s.set}" has no anchor "${a.slice(7)}" (anchors: ${Object.keys(set.meta.anchors).join(', ')})`); return; }
      if (a !== undefined) err(`${where}: ${what} must be [x,y,z] or "anchor:<name>"`);
    };
    const inShot = (t, what) => { if (typeof t !== 'number' || t < 0 || t > D + 1e-6) warn(`${where}: ${what} time ${t} is outside the shot (0..${D})`); };
    const cids = new Set();
    for (const c of s.characters || []) {
      const cw = `${where}, character "${c.id}"`;
      if (!c.id) err(`${where}: a character has no "id"`);
      if (cids.has(c.id)) err(`${cw}: duplicate id in this shot`); cids.add(c.id);
      const f = path.join(ROOT, 'characters', (c.character || '') + '.json');
      if (!c.character || !fs.existsSync(f)) { err(`${cw}: no character file characters/${c.character}.json (make one with: node make-character.js ${c.character || '<name>'})`); continue; }
      const def = defs[c.character] || (defs[c.character] = JSON.parse(fs.readFileSync(f, 'utf8')));
      usedChars.add(c.character);
      const age = c.age != null ? String(c.age) : def.defaults && def.defaults.age;
      if (!def.ages || !def.ages[age]) err(`${cw}: age preset "${age}" not in characters/${c.character}.json (has: ${Object.keys(def.ages || {}).join(', ')})`);
      const out = c.outfit || (def.defaults && def.defaults.outfit);
      if (!def.outfits || !def.outfits[out]) err(`${cw}: outfit preset "${out}" not in characters/${c.character}.json (has: ${Object.keys(def.outfits || {}).join(', ')})`);
      else if (!OUTFIT_BASES[def.outfits[out].base]) err(`${cw}: outfit "${out}" uses unknown base "${def.outfits[out].base}" (bases: ${Object.keys(OUTFIT_BASES).join(', ')})`);
      if (c.expression && !EXPRESSIONS[c.expression]) err(`${cw}: unknown expression "${c.expression}" (${Object.keys(EXPRESSIONS).join(', ')})`);
      for (const k of c.expressions || []) { if (!EXPRESSIONS[k.name]) err(`${cw}: unknown expression "${k.name}"`); inShot(k.t, 'expression'); }
      if (c.pose && !POSES[c.pose]) err(`${cw}: unknown pose "${c.pose}" (see src/poses.js)`);
      for (const k of c.poses || []) { if (!POSES[k.pose]) err(`${cw}: unknown pose "${k.pose}" (see src/poses.js)`); inShot(k.t, 'pose'); }
      anchorOk(c.at, 'at');
      for (const m of c.moves || []) { anchorOk(m.at, 'moves.at'); inShot(m.t, 'move'); }
      for (const k of c.turns || []) inShot(k.t, 'turn');
      for (const k of c.talk || []) { inShot(k.from, 'talk'); inShot(k.to, 'talk'); }
      for (const a of c.actions || []) { const n = typeof a === 'string' ? a : a.action; if (!ACTIONS.includes(n)) err(`${cw}: unknown action "${n}" (${ACTIONS.join(', ')})`); }
      for (const [pt, p] of Object.entries(c.props || {})) { if (!ATTACH_POINTS.includes(pt)) err(`${cw}: unknown prop attach point "${pt}" (${ATTACH_POINTS.join(', ')})`); if (!PROPS[p]) err(`${cw}: unknown prop "${p}" (${Object.keys(PROPS).join(', ')})`); }
      if (c.walk && !['normal', 'slow'].includes(c.walk)) err(`${cw}: walk must be "normal" or "slow"`);
    }
    for (const c of s.characters || []) for (const k of c.look || []) { inShot(k.t, 'look'); if (k.at && k.at !== 'camera' && !cids.has(k.at)) err(`${where}, character "${c.id}": look.at "${k.at}" is not a character in this shot`); }
    // camera
    const cam = s.camera;
    if (!cam) warn(`${where}: no camera given, using a default full shot`);
    else {
      const keys = cam.keys || [cam];
      if (cam.move && !MOVES.includes(cam.move)) err(`${where}: unknown camera move "${cam.move}" (${MOVES.join(', ')})`);
      for (const k of keys) {
        if (cam.keys) inShot(k.t, 'camera key');
        for (const fk of ['frame', 'from', 'to']) if (k[fk] && !FRAMES[k[fk]]) err(`${where}: unknown camera framing "${k[fk]}" (${Object.keys(FRAMES).join(', ')})`);
        const tg = k.target == null ? [] : Array.isArray(k.target) ? k.target : [k.target];
        for (const id of tg) if (!cids.has(id)) err(`${where}: camera target "${id}" is not a character in this shot`);
        if (!k.pos && !tg.length && k.yaw === undefined) warn(`${where}: camera key has no target and no pos; it will frame the set origin`);
        if (k.ease && !EASES[k.ease]) err(`${where}: unknown ease "${k.ease}" (${Object.keys(EASES).join(', ')})`);
        if (k.fov && (k.fov < 15 || k.fov > 75)) warn(`${where}: fov ${k.fov} is extreme; the series uses about 40`);
      }
    }
    // text
    for (const it of s.text || []) {
      const tw = `${where}, text "${String(it.text || '').slice(0, 30)}"`;
      if (!it.text) err(`${where}: a text item is empty`);
      if (it.style && !TEXT_STYLES.includes(it.style)) err(`${tw}: unknown style "${it.style}" (${TEXT_STYLES.join(', ')})`);
      if (it.pos && !TEXT_POS.includes(it.pos)) err(`${tw}: unknown pos "${it.pos}" (${TEXT_POS.join(', ')})`);
      if (typeof it.t !== 'number' || typeof it.d !== 'number' || it.d <= 0) err(`${tw}: needs numeric "t" and positive "d"`);
      else if (it.t + it.d > D + 1e-6) warn(`${tw}: runs past the end of the shot (${it.t}+${it.d} > ${D}); it will be cut`);
      if (it.text && it.text.length > 90) warn(`${tw}: ${it.text.length} characters is a lot to read; keep lines short`);
      if (it.text && /\u2014/.test(it.text)) warn(`${tw}: contains an em dash; use a comma or a period`);
      if (typeof it.d === 'number' && it.text) { const need = 0.6 + it.text.split(' ').length * 0.28; if (it.d < need) warn(`${tw}: on screen ${it.d}s, needs about ${need.toFixed(1)}s to be read`); }
    }
  });

  // episode-level rules
  if (total > REELS_MAX) err(`episode is ${total.toFixed(1)}s; Reels must be ${REELS_MAX}s or less`);
  if (total < 5) err(`episode is only ${total.toFixed(1)}s`);
  if (!ep.demo && (total < AIM[0] || total > AIM[1])) warn(`episode is ${total.toFixed(1)}s; aim for ${AIM[0]} to ${AIM[1]}s`);
  if (!ep.lead) err('episode has no "lead" (the main character\'s name, as in characters/<name>.json)');
  else if (!usedChars.has(ep.lead)) err(`the lead "${ep.lead}" does not appear in any shot`);
  else { const missing = ep.shots.filter((s) => !(s.characters || []).some((c) => c.character === ep.lead)).map((s) => s.id); if (missing.length > ep.shots.length / 2) warn(`the lead is missing from most shots (${missing.join(', ')})`); }
  const last = ep.shots[ep.shots.length - 1];
  if (!ep.final && !(last.text || []).some((t) => t.style === 'hook')) err('the last shot has no "hook" text. Every episode ends on a hook to the next (set "final": true only on the last episode of the series)');

  // identity locks
  for (const n of usedChars) {
    const p = lockPath(n);
    if (fs.existsSync(p) && defs[n] && fs.readFileSync(p, 'utf8').trim() !== identityHash(defs[n])) warn(`IDENTITY CHANGED: characters/${n}.json "identity" no longer matches characters/${n}.lock. This character is already in an episode, so his face/skin/eyes/hair/build must not change. Undo the edit (git diff characters/${n}.json) and add an age or outfit preset instead.`);
  }

  // layout + framing pass in the real player
  if (layout && !E.length) {
    let own = false, srv;
    if (!browser) { const s = await startServer(); srv = s.srv; port = s.port; browser = await launch(); own = true; }
    try {
      const { page } = await openEpisode(browser, port, rel(epFile), 'layout');
      const style = JSON.parse(fs.readFileSync(path.join(ROOT, 'style/ps2.json'), 'utf8'));
      const sb = safeBox(style); const Wd = style.output.width, Hd = style.output.height;
      // text inside the safe area, checked every 0.25 s
      const dur = await page.evaluate('window.EP.duration');
      const bad = new Set();
      for (let t = 0; t <= dur; t += 0.25) {
        const rects = await page.evaluate((tt) => window.textAt(tt), t);
        for (const r of rects) if (r.left < sb.left - 1 || r.right > sb.right + 1 || r.top < sb.top - 1 || r.bottom > sb.bottom + 1) {
          if (!bad.has(r.id)) { bad.add(r.id); err(`text ${r.id} leaves the safe area at ${t.toFixed(2)}s (box ${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}; safe is ${sb.left},${sb.top} to ${sb.right},${sb.bottom}). Shorten it or move it.`); }
        }
      }
      // framing: faces on screen, not under the Instagram UI, not covered by text
      const probes = await page.evaluate('window.probe()');
      const seen = new Set();
      const once = (k, m) => { if (!seen.has(k)) { seen.add(k); warn(m); } };
      for (const pr of probes) for (const c of pr.chars) {
        const where = `shot ${pr.shot} at ${pr.tl}s`;
        if (!c.inFront || c.x < Wd * 0.03 || c.x > Wd * 0.97 || c.y < Hd * 0.03 || c.y > Hd * 0.97) { once(pr.shot + c.id + 'out', `${where}: "${c.id}" is out of shot (face at ${Math.round(c.x)},${Math.round(c.y)})`); continue; }
        if (c.y < sb.top) once(pr.shot + c.id + 'top', `${where}: "${c.id}"'s face is in the top 10%, under the Instagram header`);
        if (c.y > sb.bottom) once(pr.shot + c.id + 'bot', `${where}: "${c.id}"'s face is in the bottom 20%, under the Instagram caption and buttons`);
        if (c.half > 4) for (const r of pr.text) if (c.x + c.half * 0.8 > r.left && c.x - c.half * 0.8 < r.right && c.y + c.half > r.top && c.y - c.half < r.bottom) once(pr.shot + c.id + r.id, `${where}: text ${r.id} covers "${c.id}"'s face; move the text (pos) or reframe`);
        if (c.half > 4 && c.half < 9 && c.character === ep.lead) once(pr.shot + c.id + 'tiny', `${where}: the lead's face is tiny (${Math.round(c.half * 2)}px); fine for a wide shot, not for an emotional beat`);
      }
      await page.close();
    } finally { if (own) { await browser.close(); srv.close(); } }
  }
  return { errors: E, warnings: W, ep, total, usedChars: [...usedChars] };
}

function printVocabulary() {
  const L = (t, v) => console.log(`\n${t}\n  ${v}`);
  console.log('EVERYTHING AN EPISODE CAN USE (read from the code, always current)');
  for (const [n, s] of Object.entries(SETS)) {
    console.log(`\nset "${n}": ${s.meta.description}`);
    console.log('  anchors: ' + Object.entries(s.meta.anchors).map(([k, a]) => `${k} [${a.at.join(',')}] face ${a.face}`).join(' | '));
    if (s.meta.options) console.log('  options: ' + Object.entries(s.meta.options).map(([k, v]) => `${k} (${v})`).join(' | '));
    if (s.meta.cameraTip) console.log('  camera tip: ' + s.meta.cameraTip);
  }
  L('poses', Object.keys(POSES).join(', '));
  L('expressions', Object.keys(EXPRESSIONS).join(', '));
  L('actions (additive motion)', ACTIONS.join(', '));
  L('props (attach points: ' + ATTACH_POINTS.join(', ') + ')', Object.keys(PROPS).join(', '));
  L('outfit bases (for characters/<name>.json outfits)', Object.keys(OUTFIT_BASES).join(', '));
  L('hair styles', HAIR_STYLES.join(', '));
  L('camera framings', Object.entries(FRAMES).map(([k, f]) => `${k} (${f.h} m tall)`).join(', '));
  L('camera moves', MOVES.join(', '));
  L('eases', Object.keys(EASES).join(', '));
  L('text styles / positions', TEXT_STYLES.join(', ') + '  /  ' + TEXT_POS.join(', '));
  const chars = fs.readdirSync(path.join(ROOT, 'characters')).filter((f) => f.endsWith('.json'));
  console.log('\ncharacters');
  for (const f of chars) { const d = JSON.parse(fs.readFileSync(path.join(ROOT, 'characters', f), 'utf8')); console.log(`  ${d.name}${fs.existsSync(lockPath(d.name)) ? ' (LOCKED identity)' : ''}: ages ${Object.keys(d.ages).join(', ')}; outfits ${Object.keys(d.outfits).join(', ')}`); }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--list')) { printVocabulary(); return; }
  const file = args.find((a) => !a.startsWith('--'));
  if (!file) { console.log('usage: node check.js episodes/<id>.json [--no-layout]   |   node check.js --list'); process.exit(2); }
  const r = await runChecks(path.resolve(file), { layout: !args.includes('--no-layout') });
  for (const w of r.warnings) console.log('WARNING ' + w);
  for (const e of r.errors) console.log('ERROR   ' + e);
  console.log(r.errors.length ? `\nFAILED: ${r.errors.length} error(s), ${r.warnings.length} warning(s)` : `\nOK: ${r.ep.shots.length} shots, ${r.total.toFixed(1)}s, ${r.warnings.length} warning(s)`);
  process.exit(r.errors.length ? 1 : 0);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
