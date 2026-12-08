// Characters are DATA (characters/<name>.json). This file turns that data into a PS2-style model.
//
// A character file has:
//   identity : face, skin, hair, eyes, build. NEVER edit these once the character is in an episode
//              (check.js warns through characters/<name>.lock). Add an age or outfit preset instead.
//   ages     : { "18": {stubble, beard, posture, eyeBags, greyHair, hairStyle?, build?}, ... }
//   outfits  : { "office": {base: "shirtTie", colors: {...}}, ... }
//
// Coordinates: metres, Y up, a character at rotation 0 faces +Z. His RIGHT hand is at -X.
import { THREE, mat, box, cyl, ball, canvas, texFromCanvas, rng, clamp, lerp, smooth, style, blobShadow } from './core.js';

// ---------------------------------------------------------------- vocabulary
export const EXPRESSIONS = {
  neutral:    { brow: [0, 0, 0],        lid: 0.08, mouth: { curve: 0.000, w: 1.00, open: 0 } },
  worried:    { brow: [0.07, -0.03, 0.01], lid: 0.02, mouth: { curve: -0.035, w: 0.85, open: 0 } },
  tired:      { brow: [-0.01, -0.04, -0.03], lid: 0.48, bags: 0.7, mouth: { curve: -0.02, w: 0.95, open: 0 } },
  determined: { brow: [-0.07, 0.015, -0.03], lid: 0.22, mouth: { curve: -0.012, w: 0.9, open: 0, thin: true } },
  smiling:    { brow: [0.02, 0.01, 0.01], lid: 0.18, cheeks: 1, mouth: { curve: 0.065, w: 1.15, open: 0 } },
  laughing:   { brow: [0.04, 0.02, 0.02], lid: 0.4, cheeks: 1, mouth: { curve: 0.07, w: 1.2, open: 0.07, teeth: true } },
  sad:        { brow: [0.09, -0.05, -0.01], lid: 0.25, mouth: { curve: -0.05, w: 0.85, open: 0 } },
  surprised:  { brow: [0.08, 0.06, 0.06], lid: -0.05, mouth: { curve: 0, w: 0.7, open: 0.06 } },
  angry:      { brow: [-0.11, 0.03, -0.04], lid: 0.25, mouth: { curve: -0.03, w: 0.9, open: 0, thin: true } },
};

export const POSTURES = {
  upright:   { spine: -2, head: -3, shoulders: 0 },
  relaxed:   { spine: 1, head: 0, shoulders: 0 },
  slouch:    { spine: 7, head: 7, shoulders: 6 },
  tired:     { spine: 10, head: 11, shoulders: 8 },
  confident: { spine: -4, head: -4, shoulders: -3 },
};

export const HAIR_STYLES = ['crop', 'buzz', 'sidePart', 'messy', 'long', 'bun', 'ponytail', 'curly', 'receding', 'bald'];

// Garment bases. A character's outfit preset picks one and may override colours.
export const OUTFIT_BASES = {
  casual:   { sleeves: 'short', legs: 'jeans', shoes: 'sneaker', colors: { top: '#4a5240', bottom: '#2f3d55', shoes: '#e8e6e0' } },
  hoodie:   { sleeves: 'long',  legs: 'jeans', shoes: 'sneaker', hood: true, colors: { top: '#5d6670', bottom: '#2f3d55', shoes: '#e8e6e0' } },
  shirtTie: { sleeves: 'long',  legs: 'trousers', shoes: 'dress', colors: { top: '#dfe7ef', bottom: '#2b2f36', shoes: '#1a1412', tie: '#3a4a6b' } },
  suit:     { sleeves: 'long',  legs: 'trousers', shoes: 'dress', colors: { top: '#1f2a3d', bottom: '#1f2a3d', shoes: '#141010', tie: '#6b1f2a', shirt: '#f2f2ee' } },
  linen:    { sleeves: 'short', legs: 'trousers', shoes: 'sandal', untucked: true, colors: { top: '#efe9dd', bottom: '#c9b79a', shoes: '#6b4a32' } },
  gown:     { sleeves: 'wide',  legs: 'trousers', shoes: 'dress', robe: true, colors: { top: '#16161b', bottom: '#26262c', shoes: '#111111', accent: '#7a1f2b' } },
  polo:     { sleeves: 'short', legs: 'trousers', shoes: 'dress', colors: { top: '#2f4f6f', bottom: '#8a7a62', shoes: '#4a3424' } },
  cardigan: { sleeves: 'long',  legs: 'trousers', shoes: 'dress', colors: { top: '#8a6a5a', bottom: '#3a3a44', shoes: '#2a2018', shirt: '#e8e0d0' } },
  dress:    { sleeves: 'none',  legs: 'skin', shoes: 'sandal', skirt: true, colors: { top: '#b44a5a', bottom: '#b44a5a', shoes: '#c9a27a' } },
  shorts:   { sleeves: 'short', legs: 'shorts', shoes: 'sneaker', colors: { top: '#f0f0ea', bottom: '#4f6a8a', shoes: '#ffffff' } },
};

// ---------------------------------------------------------------- resolving data
export function resolveLook(def, ageKey, outfitKey) {
  if (!def || !def.identity) throw new Error('character file has no identity');
  const id = def.identity;
  const ages = def.ages || {};
  const aKey = ageKey != null ? String(ageKey) : (def.defaults && def.defaults.age) || Object.keys(ages)[0];
  const age = ages[aKey];
  if (!age) throw new Error(`character "${def.name}" has no age preset "${aKey}" (has: ${Object.keys(ages).join(', ')})`);
  const outs = def.outfits || {};
  const oKey = outfitKey || (def.defaults && def.defaults.outfit) || Object.keys(outs)[0];
  const o = outs[oKey];
  if (!o) throw new Error(`character "${def.name}" has no outfit preset "${oKey}" (has: ${Object.keys(outs).join(', ')})`);
  const base = OUTFIT_BASES[o.base];
  if (!base) throw new Error(`outfit "${oKey}" uses unknown base "${o.base}"`);
  const face = { width: 1, jaw: 0.74, chin: 1, cheek: 1, eyeSize: 1, eyeSpacing: 1, browThickness: 1, browArch: 1, noseSize: 1, noseWidth: 1, mouthWidth: 1, lipFullness: 1, ...(id.face || {}) };
  const build = { height: 1, shoulders: 1, weight: 1, ...(id.build || {}), ...(age.build || {}) };
  return {
    name: def.name, sex: id.sex || 'male',
    skin: id.skin, hair: mixHex(id.hair, '#b8b4ae', age.greyHair || 0), eyes: id.eyes, brows: mixHex(id.brows || id.hair, '#a8a49e', (age.greyHair || 0) * 0.6),
    lips: id.lips || null,
    hairStyle: age.hairStyle || id.hairStyle || 'crop',
    face, build,
    stubble: age.stubble || 0, beard: age.beard || 0, eyeBags: age.eyeBags || 0, lines: age.lines || 0,
    posture: POSTURES[age.posture || 'relaxed'] || POSTURES.relaxed,
    scale: age.scale || 1, headScale: age.headScale || 1,
    outfit: { key: oKey, ...base, ...o, colors: { ...base.colors, ...(o.colors || {}) } },
  };
}

// sRGB 0..255 channels of a hex colour (canvas pixels are sRGB; THREE.Color is linear).
export function rgb255(hex) { const h = hex.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }

export function mixHex(a, b, t) {
  if (!t) return a;
  const c = new THREE.Color(a).lerp(new THREE.Color(b), clamp(t, 0, 1));
  return '#' + c.getHexString();
}

// Random but deterministic look for background extras.
const SKINS = ['#f0c8a8', '#e0b393', '#c99a78', '#b07a58', '#8e5f43', '#6a4330', '#d8a888'];
const HAIRS = ['#1b1410', '#2a1d16', '#3b2416', '#5a3a22', '#8a6a3a', '#141414', '#6a5a4a'];
export function randomCharacter(seed, opts = {}) {
  const r = rng('extra:' + seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const sex = opts.sex || (r() < 0.5 ? 'male' : 'female');
  const styles = sex === 'male' ? ['crop', 'buzz', 'sidePart', 'messy', 'curly', 'receding'] : ['long', 'bun', 'ponytail', 'long', 'curly'];
  const outfitBase = opts.outfit || pick(['casual', 'hoodie', 'shirtTie', 'polo', 'cardigan']);
  const tops = ['#7a3a3a', '#3a5a7a', '#5a6a4a', '#8a7a5a', '#4a4a5a', '#a0a0a8', '#6a4a6a', '#d0c8b8', '#2f2f36'];
  const colors = opts.colors || { top: pick(tops) };
  return {
    name: 'extra' + seed,
    identity: {
      sex, skin: opts.skin || pick(SKINS), hair: opts.hair || pick(HAIRS), eyes: '#3a2a20', hairStyle: opts.hairStyle || pick(styles),
      face: { width: 0.92 + r() * 0.16, jaw: 0.68 + r() * 0.14, eyeSpacing: 0.95 + r() * 0.1, noseSize: 0.85 + r() * 0.3 },
      build: { shoulders: (sex === 'male' ? 0.95 : 0.86) + r() * 0.1, height: 0.95 + r() * 0.08 },
    },
    ages: { a: { stubble: sex === 'male' ? r() * 0.4 : 0, beard: sex === 'male' && r() < 0.2 ? 0.8 : 0, posture: 'relaxed', scale: opts.scale || 1, headScale: opts.headScale || 1 } },
    outfits: { o: { base: outfitBase, colors } },
  };
}

// ---------------------------------------------------------------- the face texture
// Features are painted in an orthographic "front" canvas (nx, ny in -1..1) and then warped onto the
// sphere UVs of the head, so eyes stay round and the beard wraps around the jaw.
const FACE_CACHE = new Map();
const FS = 512; // front canvas size

function frontPainter(look, ex, blink, mouthOpen) {
  const c = canvas(FS, FS); const g = c.getContext('2d');
  const X = (nx) => (nx + 1) / 2 * FS, Y = (ny) => (1 - ny) / 2 * FS, U = (d) => d * FS / 2;
  const f = look.face, female = look.sex === 'female';
  const sp = 0.355 * f.eyeSpacing, eyY = 0.08, ew = 0.125 * f.eyeSize, eh = 0.062 * f.eyeSize;
  const skinDark = mixHex(look.skin, '#3a1c12', 0.35);
  const r = rng('face:' + look.name);

  // soft baked shading: eye sockets, under nose, under lip, cheek hollows
  const soft = (x, y, rx, ry, col) => {
    g.save(); g.translate(X(x), Y(y)); g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, U(rx)); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, U(rx), 0, Math.PI * 2); g.fill(); g.restore();
  };
  for (const s of [-1, 1]) {
    soft(s * sp, eyY + 0.03, 0.2, 0.13, 'rgba(70,35,25,0.20)');
    soft(s * 0.62, -0.3, 0.22, 0.3, 'rgba(70,35,25,0.10)');
  }
  soft(0, -0.27, 0.12, 0.05, 'rgba(60,30,20,0.25)');
  soft(0, -0.58, 0.14, 0.05, 'rgba(60,30,20,0.18)');

  // stubble and beard (per pixel, deterministic)
  const stub = female ? 0 : look.stubble, beard = female ? 0 : look.beard;
  if (stub > 0 || beard > 0) {
    const id = g.getImageData(0, 0, FS, FS); const d = id.data;
    const [hr, hg, hb] = rgb255(look.hair);
    const mw = 0.2 * f.mouthWidth;
    for (let py = 0; py < FS; py++) for (let px = 0; px < FS; px++) {
      const nx = px / FS * 2 - 1, ny = 1 - py / FS * 2;
      const ax = Math.abs(nx);
      // beard mask: lower face and jaw up to the sideburns
      const jawLine = -0.16 - 0.1 * (1 - ax); // cheek line
      let m = 0;
      if (ny < jawLine + 0.04 * ax * ax) m = smooth((jawLine - ny) / 0.08 + 0.5);
      if (ax > 0.8 && ny < 0.25) m = Math.max(m, smooth((ax - 0.8) / 0.08) * smooth((0.25 - ny) / 0.06));
      // mustache band
      if (ny < -0.29 && ny > -0.4 && ax < mw + 0.05) m = Math.max(m, 0.9);
      // keep the lips clear
      const lx = nx / (mw * 1.05), ly = (ny + 0.43) / 0.045;
      if (lx * lx + ly * ly < 1) m *= 0.15;
      m *= smooth((0.98 - ax) / 0.16); // fade out toward the ear so there is no hard edge
      if (m <= 0) continue;
      const i = (py * FS + px) * 4;
      const noise = r();
      let a = 0;
      if (stub > 0) a = Math.max(a, m * stub * (0.28 + (noise > 0.55 ? 0.45 : 0)));
      if (beard > 0) a = Math.max(a, m * beard * (0.72 + noise * 0.25));
      a = clamp(a, 0, 0.95);
      const k = beard > 0 ? 0.85 + noise * 0.3 : 1;
      d[i] = hr * k; d[i + 1] = hg * k; d[i + 2] = hb * k; d[i + 3] = Math.max(d[i + 3], a * 255);
    }
    g.putImageData(id, 0, 0);
  }

  // eyes
  const lid = ex.lid + (look.eyeBags > 0.5 ? 0.06 : 0);
  for (const s of [-1, 1]) {
    const cx = X(s * sp), cy = Y(eyY);
    if (ex.bags || look.eyeBags) soft(s * sp, eyY - 0.075, 0.13, 0.04, `rgba(80,40,50,${0.28 * Math.max(ex.bags || 0, look.eyeBags || 0)})`);
    g.save();
    g.beginPath(); g.ellipse(cx, cy, U(ew), U(eh), 0, 0, Math.PI * 2); g.clip();
    if (blink) {
      g.fillStyle = mixHex(look.skin, '#4a2a20', 0.15); g.fillRect(cx - U(ew), cy - U(eh), U(ew * 2), U(eh * 2));
    } else {
      g.fillStyle = '#eee7de'; g.fillRect(cx - U(ew), cy - U(eh), U(ew * 2), U(eh * 2));
      const ix = cx - s * U(0.012);
      g.fillStyle = look.eyes; g.beginPath(); g.arc(ix, cy + U(0.004), U(0.056 * f.eyeSize), 0, Math.PI * 2); g.fill();
      g.fillStyle = '#0c0806'; g.beginPath(); g.arc(ix, cy + U(0.004), U(0.026 * f.eyeSize), 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(ix + U(0.012), cy - U(0.03), U(0.018), U(0.018));
      // upper lid coverage
      const lc = clamp(lid, -0.1, 0.9);
      if (lc > 0) { g.fillStyle = mixHex(look.skin, '#5a3020', 0.18); g.fillRect(cx - U(ew), cy - U(eh), U(ew * 2), U(eh * 2 * lc)); }
    }
    g.restore();
    // lash line
    g.strokeStyle = female ? '#120a08' : 'rgba(30,16,12,0.9)'; g.lineWidth = U(female ? 0.028 : 0.02); g.lineCap = 'round';
    g.beginPath();
    if (blink) { g.moveTo(cx - U(ew), cy + U(0.005)); g.quadraticCurveTo(cx, cy + U(0.03), cx + U(ew), cy + U(0.005)); }
    else { const ly = cy - U(eh) + U(eh * 2 * clamp(lid, 0, 0.9)); g.moveTo(cx - U(ew), cy - U(0.005)); g.quadraticCurveTo(cx, ly - U(0.012), cx + U(ew), cy - U(0.005)); }
    g.stroke();
    g.strokeStyle = 'rgba(80,40,30,0.35)'; g.lineWidth = U(0.01); g.beginPath();
    g.moveTo(cx - U(ew * 0.8), cy + U(eh * 0.95)); g.quadraticCurveTo(cx, cy + U(eh * 1.25), cx + U(ew * 0.8), cy + U(eh * 0.95)); g.stroke();
  }

  // brows: [inner raise, outer raise, overall y]
  const [bin, bout, by] = ex.brow; const bt = 0.042 * f.browThickness * (female ? 0.75 : 1);
  g.fillStyle = look.brows;
  for (const s of [-1, 1]) {
    const yIn = 0.245 + by + bin, yOut = 0.255 + by + bout, xIn = s * (sp - 0.17), xOut = s * (sp + 0.2);
    const arch = 0.035 * f.browArch;
    g.beginPath();
    g.moveTo(X(xIn), Y(yIn + bt * 0.6));
    g.quadraticCurveTo(X((xIn + xOut) / 2), Y((yIn + yOut) / 2 + arch + bt * 0.6), X(xOut), Y(yOut + bt * 0.1));
    g.lineTo(X(xOut), Y(yOut - bt * 0.25));
    g.quadraticCurveTo(X((xIn + xOut) / 2), Y((yIn + yOut) / 2 + arch - bt * 0.5), X(xIn), Y(yIn - bt * 0.6));
    g.closePath(); g.fill();
  }

  // nose: nostrils + tip shadow (the 3D nose mesh adds the volume)
  g.fillStyle = 'rgba(60,25,18,0.55)';
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(X(s * 0.05 * f.noseWidth), Y(-0.235), U(0.026), U(0.014), 0, 0, Math.PI * 2); g.fill(); }

  // cheeks
  if (ex.cheeks) for (const s of [-1, 1]) soft(s * 0.46, -0.16, 0.16, 0.08, 'rgba(200,90,80,0.16)');
  if (look.lines) for (const s of [-1, 1]) { g.strokeStyle = `rgba(80,40,30,${0.2 * look.lines})`; g.lineWidth = U(0.012); g.beginPath(); g.moveTo(X(s * 0.16), Y(-0.24)); g.quadraticCurveTo(X(s * 0.26), Y(-0.36), X(s * 0.27), Y(-0.46)); g.stroke(); }

  // mouth
  const m = ex.mouth; const mw = 0.2 * f.mouthWidth * m.w; const my = -0.43; const open = Math.max(m.open || 0, mouthOpen ? 0.045 : 0);
  const lipCol = look.lips || (female ? '#a0484a' : mixHex(look.skin, '#7a3028', 0.45));
  const lineCol = mixHex(look.skin, '#2a0c08', 0.65);
  const cy = Y(my), cl = X(-mw), cr = X(mw), corner = cy - U(m.curve), mid = cy + U(m.curve * 0.6);
  const lf = f.lipFullness * (female ? 1.35 : 1);
  // lower lip
  g.fillStyle = lipCol; g.globalAlpha = female ? 0.95 : 0.6;
  g.beginPath(); g.moveTo(cl, corner); g.quadraticCurveTo(X(0), mid + U(open) + U(0.07 * lf), cr, corner); g.quadraticCurveTo(X(0), mid + U(open) + U(0.012), cl, corner); g.fill();
  // upper lip
  g.globalAlpha = female ? 0.95 : 0.5;
  g.beginPath(); g.moveTo(cl, corner); g.quadraticCurveTo(X(-mw * 0.4), cy - U(0.045 * lf), X(0), cy - U(0.03 * lf)); g.quadraticCurveTo(X(mw * 0.4), cy - U(0.045 * lf), cr, corner); g.quadraticCurveTo(X(0), mid, cl, corner); g.fill();
  g.globalAlpha = 1;
  if (open > 0) {
    g.fillStyle = '#2a0e0c'; g.beginPath(); g.moveTo(cl + U(0.02), corner); g.quadraticCurveTo(X(0), mid - U(0.006), cr - U(0.02), corner); g.quadraticCurveTo(X(0), mid + U(open * 2), cl + U(0.02), corner); g.fill();
    if (m.teeth) { g.fillStyle = '#efe9e0'; g.fillRect(X(-mw * 0.6), mid - U(0.004), U(mw * 1.2), U(open * 0.6)); }
  }
  g.strokeStyle = lineCol; g.lineWidth = U(m.thin ? 0.016 : 0.013); g.lineCap = 'round';
  g.beginPath(); g.moveTo(cl, corner); g.quadraticCurveTo(X(0), mid + (open ? U(0.004) : 0), cr, corner); g.stroke();
  if (m.curve > 0.03) { g.lineWidth = U(0.01); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * mw), corner); g.lineTo(X(s * (mw + 0.03)), corner - U(0.02)); g.stroke(); } }
  return g.getImageData(0, 0, FS, FS);
}

// Hairline on the unit sphere as a function of how much a point faces forward (z).
export function hairline(styleName, z) {
  const front = styleName === 'receding' ? 0.78 : styleName === 'bald' ? 1.4 : 0.52;
  const side = styleName === 'bald' ? 0.05 : 0.2;
  const back = styleName === 'bald' ? -0.1 : -0.62;
  if (z >= 0.2) return lerp(side, front, smooth((z - 0.2) / 0.65));
  if (z >= -0.02) return side;
  return lerp(side, back, smooth((-0.02 - z) / 0.32));
}

export function faceTexture(look, exName = 'neutral', blink = false, mouthOpen = false) {
  const key = [look.name, look.skin, look.hair, look.hairStyle, look.stubble, look.beard, look.eyeBags, look.lines, JSON.stringify(look.face), exName, blink, mouthOpen].join('|');
  if (FACE_CACHE.has(key)) return FACE_CACHE.get(key);
  const ex = EXPRESSIONS[exName] || EXPRESSIONS.neutral;
  const S = style().textures; const W = S.faceWidth, H = S.faceHeight;
  const front = frontPainter(look, ex, blink, mouthOpen).data;
  const c = canvas(W, H); const g = c.getContext('2d');
  const img = g.createImageData(W, H); const d = img.data;
  const sk = rgb255(look.skin).map((v) => v / 255), hc = rgb255(look.hair).map((v) => v / 255);
  const male = look.sex !== 'female';
  for (let row = 0; row < H; row++) {
    const theta = Math.PI * (row + 0.5) / H;
    for (let col = 0; col < W; col++) {
      const phi = (col + 0.5) / W * Math.PI * 2 - Math.PI / 2;
      const x = -Math.cos(phi) * Math.sin(theta), y = Math.cos(theta), z = Math.sin(phi) * Math.sin(theta);
      let r = sk[0], gg = sk[1], b = sk[2];
      // scalp under the hair shell, plus sideburns
      const hl = hairline(look.hairStyle, z);
      let hm = smooth((y - hl + 0.03) / 0.06);
      if (male && look.hairStyle !== 'bald' && Math.abs(x) > 0.86 && z > 0.0 && z < 0.32 && y < 0.3 && y > 0.04) hm = Math.max(hm, 0.5 * smooth((y - 0.04) / 0.1) * smooth((Math.abs(x) - 0.86) / 0.06) * smooth((0.32 - z) / 0.12));
      if (hm > 0) { r = lerp(r, hc[0], hm); gg = lerp(gg, hc[1], hm); b = lerp(b, hc[2], hm); }
      // neck shade
      if (y < -0.85) { const k = 1 - 0.12 * smooth((-y - 0.85) / 0.15); r *= k; gg *= k; b *= k; }
      let R = r * 255, G = gg * 255, B = b * 255;
      if (z > 0) {
        const fx = Math.floor((x + 1) / 2 * FS), fy = Math.floor((1 - y) / 2 * FS);
        if (fx >= 0 && fx < FS && fy >= 0 && fy < FS) {
          const j = (fy * FS + fx) * 4; const a = front[j + 3] / 255;
          if (a > 0) { R = lerp(R, front[j], a); G = lerp(G, front[j + 1], a); B = lerp(B, front[j + 2], a); }
        }
      }
      const i = (row * W + col) * 4; d[i] = R; d[i + 1] = G; d[i + 2] = B; d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  // sRGB colour values were written straight to the canvas, so the texture is sRGB.
  const t = texFromCanvas(c, { clamp: false }); t.userData.keep = true;
  FACE_CACHE.set(key, t);
  return t;
}

// ---------------------------------------------------------------- geometry
function headGeometry(look) {
  const segW = style().shading.segments.head, segH = Math.round(segW * 0.78);
  const g = new THREE.SphereGeometry(1, segW, segH, -Math.PI / 2);
  const f = look.face; const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // squash the bottom so the chin is broad and flat, then taper the jaw
    if (y < -0.55) { const k = (y + 0.55); const fr = smooth((z + 0.2) / 0.5); y = -0.55 + k * 0.55; x *= 1 + 0.35 * smooth(-k / 0.45) * fr; z *= 1 + 0.15 * smooth(-k / 0.45) * fr; }
    if (y < 0) { const t = smooth(-y / 0.8); x *= 1 - (1 - f.jaw) * 0.6 * t; z *= 1 - 0.06 * t; }
    if (y < -0.4 && z > 0) z += 0.06 * f.chin * smooth((-y - 0.4) / 0.3) * z;
    if (y > -0.3 && y < 0.15 && z > 0.3) x *= 1 + 0.04 * (f.cheek - 1);
    if (z < 0) z *= 1.07;
    if (y > 0.72) y = 0.72 + (y - 0.72) * 0.75;
    p.setXYZ(i, x * f.width, y, z);
  }
  g.scale(0.1, 0.13, 0.115);
  g.computeVertexNormals();
  return g;
}

function hairGeometry(look) {
  const st = look.hairStyle; if (st === 'bald') return null;
  const segW = 30, segH = 20;
  const g = new THREE.SphereGeometry(1, segW, segH, -Math.PI / 2);
  const p = g.attributes.position; const idx = g.index.array; const keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    let cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) { cy += p.getY(idx[i + k]); cz += p.getZ(idx[i + k]); }
    cy /= 3; cz /= 3;
    const hl = hairline(st, cz);
    if (cy > hl - 0.02) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  g.setIndex(keep);
  const vol = { crop: 0.07, buzz: 0.02, sidePart: 0.06, messy: 0.1, long: 0.06, bun: 0.05, ponytail: 0.05, curly: 0.16, receding: 0.04 }[st] ?? 0.06;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const th = Math.acos(clamp(y, -1, 1)), ph = Math.atan2(z, -x);
    let d = 1.05 + vol * smooth((y + 0.2) / 1.0);
    if (st === 'crop' || st === 'sidePart' || st === 'messy') d += (st === 'messy' ? 0.1 : 0.06) * smooth((y - 0.25) / 0.6) * smooth((z + 0.1) / 0.9);
    if (st === 'curly') d += 0.06 * Math.sin(ph * 9) * Math.sin(th * 11);
    else d += 0.018 * Math.sin(ph * 13) * Math.sin(th * 9);
    if (z < 0) z *= 1.07;
    x *= d; y *= d; z *= d;
    if (st === 'crop' || st === 'sidePart') x += 0.06 * smooth((y - 0.5) / 0.5) * smooth((z + 0.2) / 0.8); // swept fringe
    p.setXYZ(i, x, y, z);
  }
  g.scale(0.1 * look.face.width, 0.13, 0.115);
  g.computeVertexNormals();
  return g;
}

let _hairTex;
function hairTexture() {
  if (_hairTex) return _hairTex;
  const c = canvas(128, 128); const g = c.getContext('2d'); const r = rng('hairtex');
  g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) { const v = 120 + Math.floor(r() * 120); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.floor(r() * 128), Math.floor(r() * 128), 1, 6 + r() * 18); }
  _hairTex = texFromCanvas(c, { repeat: [5, 3] }); _hairTex.userData.keep = true; return _hairTex;
}

function limb(len, r0, r1, m, seg) {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg || style().shading.segments.limb, 2); g.translate(0, -len / 2, 0);
  return new THREE.Mesh(g, m);
}

function torsoTexture(look) {
  const o = look.outfit, C = o.colors;
  return (() => {
    const c = canvas(128, 128); const g = c.getContext('2d');
    g.fillStyle = C.top; g.fillRect(0, 0, 128, 128);
    const fx = 64; // front centre column (u = 0.5)
    const dark = mixHex(C.top, '#000000', 0.35), light = mixHex(C.top, '#ffffff', 0.25);
    switch (o.base) {
      case 'casual': case 'shorts':
        g.strokeStyle = dark; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 1); g.lineTo(128, 1); g.stroke();
        if (C.accent) { g.fillStyle = C.accent; g.fillRect(fx - 10, 40, 20, 3); }
        break;
      case 'hoodie':
        g.fillStyle = dark; g.beginPath(); g.ellipse(fx, 0, 10, 9, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = look.skin; g.beginPath(); g.ellipse(fx, 0, 7, 6, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = light; g.lineWidth = 1.5; g.beginPath(); g.moveTo(fx - 4, 8); g.lineTo(fx - 5, 34); g.moveTo(fx + 4, 8); g.lineTo(fx + 5, 34); g.stroke();
        g.strokeStyle = dark; g.lineWidth = 2; g.strokeRect(fx - 16, 92, 32, 26);
        break;
      case 'shirtTie': case 'suit': {
        const suit = o.base === 'suit';
        if (suit) { g.fillStyle = C.shirt || '#f2f2ee'; g.beginPath(); g.moveTo(fx - 14, 0); g.lineTo(fx + 14, 0); g.lineTo(fx, 62); g.closePath(); g.fill(); }
        else { g.fillStyle = dark; g.fillRect(fx + 12, 30, 12, 12); }
        // collar
        g.fillStyle = suit ? (C.shirt || '#f2f2ee') : light;
        g.beginPath(); g.moveTo(fx - 11, 0); g.lineTo(fx - 1, 9); g.lineTo(fx - 9, 13); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(fx + 11, 0); g.lineTo(fx + 1, 9); g.lineTo(fx + 9, 13); g.closePath(); g.fill();
        // tie
        if (C.tie) { g.fillStyle = C.tie; g.beginPath(); g.moveTo(fx - 3, 4); g.lineTo(fx + 3, 4); g.lineTo(fx + 2, 10); g.lineTo(fx + 5, suit ? 58 : 84); g.lineTo(fx, suit ? 64 : 90); g.lineTo(fx - 5, suit ? 58 : 84); g.lineTo(fx - 2, 10); g.closePath(); g.fill(); }
        if (suit) { g.strokeStyle = dark; g.lineWidth = 2; g.beginPath(); g.moveTo(fx - 15, 0); g.lineTo(fx, 64); g.lineTo(fx + 15, 0); g.stroke(); g.fillStyle = dark; g.fillRect(fx - 2, 78, 4, 4); g.fillRect(fx - 2, 96, 4, 4); }
        else { g.fillStyle = dark; for (let y = 20; y < 124; y += 18) if (!C.tie) g.fillRect(fx - 1, y, 2, 2); }
        break;
      }
      case 'linen':
        g.fillStyle = look.skin; g.beginPath(); g.moveTo(fx - 9, 0); g.lineTo(fx + 9, 0); g.lineTo(fx, 26); g.closePath(); g.fill();
        g.fillStyle = light; g.beginPath(); g.moveTo(fx - 12, 0); g.lineTo(fx - 2, 18); g.lineTo(fx - 12, 16); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(fx + 12, 0); g.lineTo(fx + 2, 18); g.lineTo(fx + 12, 16); g.closePath(); g.fill();
        g.strokeStyle = dark; g.globalAlpha = 0.5; g.lineWidth = 1; g.beginPath(); g.moveTo(fx, 26); g.lineTo(fx, 128); g.stroke();
        for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(10 + i * 13, 40 + (i % 3) * 20); g.lineTo(16 + i * 13, 70 + (i % 2) * 25); g.stroke(); }
        g.globalAlpha = 1; break;
      case 'gown':
        g.fillStyle = C.accent || '#7a1f2b'; g.fillRect(fx - 20, 0, 8, 128); g.fillRect(fx + 12, 0, 8, 128);
        g.fillStyle = look.skin; g.beginPath(); g.moveTo(fx - 10, 0); g.lineTo(fx + 10, 0); g.lineTo(fx, 16); g.closePath(); g.fill();
        break;
      case 'polo':
        g.fillStyle = light; g.beginPath(); g.moveTo(fx - 12, 0); g.lineTo(fx, 8); g.lineTo(fx - 10, 12); g.closePath(); g.fill(); g.beginPath(); g.moveTo(fx + 12, 0); g.lineTo(fx, 8); g.lineTo(fx + 10, 12); g.closePath(); g.fill();
        g.fillStyle = look.skin; g.fillRect(fx - 2, 2, 4, 14); g.fillStyle = dark; g.fillRect(fx - 1, 18, 2, 2); g.fillRect(fx - 1, 26, 2, 2);
        break;
      case 'cardigan':
        g.fillStyle = C.shirt || '#e8e0d0'; g.beginPath(); g.moveTo(fx - 12, 0); g.lineTo(fx + 12, 0); g.lineTo(fx + 6, 128); g.lineTo(fx - 6, 128); g.closePath(); g.fill();
        g.fillStyle = dark; for (let y = 50; y < 124; y += 18) { g.fillRect(fx - 10, y, 3, 3); }
        break;
      case 'dress':
        g.fillStyle = look.skin; g.beginPath(); g.moveTo(fx - 14, 0); g.lineTo(fx + 14, 0); g.lineTo(fx, 22); g.closePath(); g.fill();
        g.fillStyle = dark; g.fillRect(0, 104, 128, 4);
        break;
    }
    return texFromCanvas(c);
  })();
}

function legTexture(look) {
  const o = look.outfit; const C = o.colors;
  if (o.legs !== 'jeans') return null;
  const c = canvas(64, 64); const g = c.getContext('2d');
  g.fillStyle = C.bottom; g.fillRect(0, 0, 64, 64);
  const r = rng('denim');
  for (let i = 0; i < 300; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; g.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1, 3); }
  g.fillStyle = mixHex(C.bottom, '#c8a060', 0.4); g.fillRect(30, 0, 1, 64);
  return texFromCanvas(c, { repeat: [2, 2] });
}

// ---------------------------------------------------------------- props that belong to clothes
function makeShoe(kind, color, m) {
  const g = new THREE.Group();
  const upper = box(0.1, 0.075, 0.24, mat(color)); upper.position.set(0, 0, 0.04); g.add(upper);
  if (kind === 'sneaker') { const sole = box(0.105, 0.025, 0.25, mat('#f4f4f0')); sole.position.set(0, -0.04, 0.04); g.add(sole); }
  if (kind === 'sandal') { upper.scale.y = 0.35; upper.position.y = -0.03; const foot = box(0.085, 0.05, 0.2, m.skin); foot.position.set(0, 0.0, 0.04); g.add(foot); }
  return g;
}

// ---------------------------------------------------------------- the builder
// person(def, {age, outfit, expression}) -> THREE.Group with userData.rig for the animator.
export function person(def, opts = {}) {
  const look = resolveLook(def, opts.age, opts.outfit);
  const o = look.outfit, C = o.colors, B = look.build;
  const female = look.sex === 'female';
  const segB = style().shading.segments.body;
  const m = {
    skin: mat(look.skin), top: mat(C.top), bottom: mat(C.bottom),
    hair: mat(look.hair, hairTexture()),
  };
  const torsoTex = torsoTexture(look);
  const topTex = mat('#ffffff', torsoTex);
  const legTex = legTexture(look); const legMat = legTex ? mat('#ffffff', legTex) : m.bottom;

  const root = new THREE.Group(); root.name = def.name;
  const body = new THREE.Group(); root.add(body);
  const sh = B.shoulders * (female ? 0.9 : 1), wt = B.weight;

  // legs (index 0 = right at -X, 1 = left at +X)
  const hips = [], knees = [];
  for (const [i, s] of [[0, -1], [1, 1]]) {
    const hip = new THREE.Group(); hip.position.set(0.1 * s * wt, 0.92, 0); body.add(hip);
    const thighMat = o.legs === 'skin' ? m.skin : legMat;
    hip.add(limb(0.45, 0.085 * wt, 0.068 * wt, thighMat));
    const knee = new THREE.Group(); knee.position.y = -0.45; hip.add(knee);
    const shinMat = (o.legs === 'shorts' || o.legs === 'skin') ? m.skin : legMat;
    knee.add(limb(0.42, 0.066 * wt, 0.05, shinMat));
    if (o.legs === 'shorts') { const sm = limb(0.2, 0.09 * wt, 0.085 * wt, m.bottom); hip.add(sm); sm.position.y = -0.2; }
    const shoe = makeShoe(o.shoes, C.shoes, m); shoe.position.set(0, -0.455, 0); knee.add(shoe);
    hips.push(hip); knees.push(knee);
  }
  // pelvis
  const pel = cyl(0.165 * wt * (female ? 1.08 : 1), 0.17 * wt * (female ? 1.1 : 1), 0.16, o.legs === 'skin' ? m.top : m.bottom, segB);
  pel.scale.z = 0.7; pel.position.y = 0.93; body.add(pel);

  // torso (pivot at the waist)
  const torso = new THREE.Group(); torso.position.y = 0.96; body.add(torso);
  const chestG = new THREE.CylinderGeometry(0.19 * sh, 0.155 * wt, 0.56, segB, 3, false, -Math.PI);
  chestG.translate(0, 0.28, 0);
  const cp = chestG.attributes.position; // round the shoulders a little
  for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); if (y > 0.5) { cp.setX(i, cp.getX(i) * 0.92); cp.setZ(i, cp.getZ(i) * 0.9); } }
  chestG.computeVertexNormals();
  const chest = new THREE.Mesh(chestG, topTex); chest.scale.z = 0.62 * (female ? 0.95 : 1); torso.add(chest);
  if (o.untucked || o.base === 'hoodie') { const hem = cyl(0.165 * wt, 0.175 * wt, 0.12, m.top, segB, true); hem.scale.z = 0.72; hem.position.y = -0.02; hem.material = mat(C.top, null, { side: THREE.DoubleSide }); torso.add(hem); }
  if (o.robe || o.skirt) {
    const len = o.robe ? 0.7 : 0.5;
    const sg = new THREE.CylinderGeometry(0.17 * wt, o.robe ? 0.33 : 0.3, len, segB + 2, 1, true); sg.translate(0, -len / 2 + 0.02, 0);
    const skirt = new THREE.Mesh(sg, mat(C.top, null, { side: THREE.DoubleSide })); skirt.scale.z = 0.72; torso.add(skirt);
  }
  if (o.hood) { const hood = ball(0.15, m.top, 10, 6); hood.scale.set(1.05, 0.5, 0.55); hood.position.set(0, 0.55, -0.1); torso.add(hood); }
  if (female) { for (const s of [-1, 1]) { const b = ball(0.075, topTex, 8, 6); b.scale.set(1, 0.85, 0.75); b.position.set(0.075 * s, 0.38, 0.085); torso.add(b); b.material = m.top; } }

  // neck + head
  const yoke = ball(1, m.top, segB, 6); yoke.scale.set(0.175 * sh, 0.06, 0.09); yoke.position.y = 0.55; torso.add(yoke);
  const neckM = limb(0.12, 0.043, 0.05, m.skin); neckM.rotation.x = Math.PI; neckM.position.y = 0.53; torso.add(neckM);
  const neck = new THREE.Group(); neck.position.y = 0.6; torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.0; neck.add(head);
  const hs = look.headScale;
  const faceMat = mat('#ffffff', faceTexture(look, opts.expression || 'neutral'));
  const skull = new THREE.Mesh(headGeometry(look), faceMat); skull.position.y = 0.12; head.add(skull);
  const hg = hairGeometry(look); if (hg) { const hair = new THREE.Mesh(hg, m.hair); hair.position.y = 0.12; head.add(hair); }
  const f = look.face;
  const noseG = new THREE.BoxGeometry(1, 1, 1, 1, 2, 1); const np = noseG.attributes.position;
  for (let i = 0; i < np.count; i++) { const y = np.getY(i); if (y > 0.2) { np.setX(i, np.getX(i) * 0.45); if (np.getZ(i) > 0) np.setZ(i, np.getZ(i) * 0.3); } }
  noseG.computeVertexNormals(); noseG.scale(0.022 * f.noseSize * f.noseWidth, 0.048 * f.noseSize, 0.026 * f.noseSize);
  const nose = new THREE.Mesh(noseG, m.skin); nose.position.set(0, 0.12 - 0.13 * 0.08, 0.108); head.add(nose);
  for (const s of [-1, 1]) { const ear = ball(1, m.skin, 8, 6); ear.scale.set(0.011, 0.027, 0.018); ear.position.set(s * 0.1 * f.width * 0.9, 0.118, -0.012); head.add(ear); }
  // long-hair extras
  if (look.hairStyle === 'long') {
    const lg = new THREE.CylinderGeometry(0.118, 0.15, 0.36, 12, 2, true, Math.PI * 0.3, Math.PI * 1.4); lg.translate(0, -0.06, -0.012);
    const lh = new THREE.Mesh(lg, mat(look.hair, hairTexture(), { side: THREE.DoubleSide })); lh.position.y = 0.12; lh.scale.z = 0.95; head.add(lh);
  }
  if (look.hairStyle === 'bun') { const bun = ball(0.06, m.hair); bun.position.set(0, 0.24, -0.1); head.add(bun); }
  if (look.hairStyle === 'ponytail') { const pt = limb(0.22, 0.04, 0.02, m.hair); pt.position.set(0, 0.2, -0.13); pt.rotation.x = 0.35; head.add(pt); }
  head.scale.setScalar(hs);

  // arms
  const shoulders = [], elbows = [], hands = [];
  for (const [i, s] of [[0, -1], [1, 1]]) {
    const shJ = new THREE.Group(); shJ.position.set(0.212 * s * sh, 0.5, 0); torso.add(shJ);
    const cap = ball(0.056, m.top, 8, 6); shJ.add(cap);
    const upperMat = o.sleeves === 'none' ? m.skin : m.top;
    shJ.add(limb(0.29, 0.056, 0.048, o.sleeves === 'short' ? m.skin : upperMat));
    if (o.sleeves === 'short') { const sl = limb(0.15, 0.066, 0.062, m.top); shJ.add(sl); }
    const elbow = new THREE.Group(); elbow.position.y = -0.29; shJ.add(elbow);
    const foreMat = (o.sleeves === 'long' || o.sleeves === 'wide') ? m.top : m.skin;
    elbow.add(o.sleeves === 'wide' ? limb(0.26, 0.06, 0.11, mat(C.top, null, { side: THREE.DoubleSide }), 10) : limb(0.26, 0.046, 0.038, foreMat));
    if (o.sleeves === 'wide') elbow.add(limb(0.27, 0.042, 0.035, m.skin));
    const hand = new THREE.Group(); hand.position.y = -0.28; elbow.add(hand);
    const palm = box(0.068, 0.095, 0.034, m.skin); palm.position.y = -0.035; hand.add(palm);
    const thumb = box(0.02, 0.045, 0.02, m.skin); thumb.position.set(-0.035 * s * -1, -0.02, 0.02); thumb.rotation.z = 0.4 * s; hand.add(thumb);
    const grip = new THREE.Group(); grip.position.set(0, -0.06, 0.02); hand.add(grip);
    shoulders.push(shJ); elbows.push(elbow); hands.push(hand);
    hand.userData.grip = grip;
  }

  root.add(blobShadow(0.34 * look.scale));
  body.scale.setScalar(look.scale * B.height);

  const rig = {
    look, body, hips, knees, torso, neck, head, skull, shoulders, elbows, hands,
    attach: { head, rightHand: hands[0].userData.grip, leftHand: hands[1].userData.grip, back: torso },
    expression: opts.expression || 'neutral', _faceKey: '',
    setFace(exName, blink, mouth) {
      const k = exName + blink + mouth; if (k === this._faceKey) return;
      this._faceKey = k; faceMat.map = faceTexture(look, exName, blink, mouth);
    },
  };
  root.userData.rig = rig;
  return root;
}
