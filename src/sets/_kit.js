// Building blocks shared by the sets. A set uses these so every location shares one PS2 look.
import { THREE, mat, glow, box, cyl, ball, canvasTex, rng, skyDome, fog, light, blobShadow } from '../core.js';
export { THREE, mat, glow, box, cyl, ball, canvasTex, rng, skyDome, fog, light, blobShadow };

export function place(scene, o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; scene.add(o); return o; }

export function ground(scene, size, color, texDraw, repeat = 10, y = 0) {
  const t = texDraw ? canvasTex(texDraw, 128, 128, { repeat: [repeat, repeat] }) : null;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 4, 4), mat(t ? '#ffffff' : color, t));
  m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return m;
}

export const TEX = {
  pavement: (base = '#8d8b86', line = '#6f6d69') => (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); g.strokeStyle = line; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); g.beginPath(); g.moveTo(i * w / 4 + (i % 2) * w / 8, 0); g.lineTo(i * w / 4 + (i % 2) * w / 8, h); g.stroke(); } },
  grass: (a = '#4e7a35', b = '#5f8f40', c = '#406b2c') => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); const r = rng('grass'); for (let i = 0; i < w * 4; i++) { g.fillStyle = r() < 0.5 ? b : c; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 3); } },
  wood: (a = '#7a5232', b = '#5e3e24') => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.strokeStyle = b; g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, i * h / 8 + 4); g.lineTo(w, i * h / 8 + 2); g.stroke(); } },
  carpet: (a = '#5a6070', b = '#4d5262') => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); const r = rng('carpet'); for (let i = 0; i < 900; i++) { g.fillStyle = b; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 2, 2); } },
  tiles: (a = '#d8d2c4', b = '#b8b2a4', n = 8) => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.strokeStyle = b; g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(0, i * h / n); g.lineTo(w, i * h / n); g.stroke(); g.beginPath(); g.moveTo(i * w / n, 0); g.lineTo(i * w / n, h); g.stroke(); } },
  sand: (a = '#e2c08a', b = '#d4b07a') => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); const r = rng('sand'); for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? b : '#ecd09c'; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); } },
  asphalt: (a = '#26272c') => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); const r = rng('asph'); for (let i = 0; i < 1200; i++) { const v = 30 + Math.floor(r() * 30); g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); } },
  // facade with a window grid; lit = fraction of windows lit (night)
  facade: (wall = '#9c968c', win = '#3b4650', winHi = '#58697a', cols = 4, rows = 4, lit = 0, seed = 'f') => (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h); const r = rng(seed);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const on = r() < lit;
      g.fillStyle = on ? (r() < 0.5 ? '#ffd890' : '#f6e8c0') : win; g.fillRect(x * w / cols + w / 16, y * h / rows + h / 12, w / cols - w / 8, h / rows - h / 6);
      if (!on) { g.fillStyle = winHi; g.fillRect(x * w / cols + w / 16, y * h / rows + h / 12, (w / cols - w / 8) / 2, h / rows - h / 6); }
    }
  },
  plaster: (a = '#efe3cf', b = '#e3d4bb') => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); const r = rng('pl'); g.fillStyle = b; for (let i = 0; i < 500; i++) g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 2, 1); },
  panel: (a = '#6a7684', b = '#5d6876') => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); const r = rng('panel'); for (let i = 0; i < 1400; i++) { g.fillStyle = b; g.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); } g.fillStyle = '#4a525e'; g.fillRect(0, 0, w, 4); },
};

export function texMat(draw, repeat = [1, 1], color = '#ffffff', extra = {}) {
  return mat(color, canvasTex(draw, 128, 128, { repeat }), extra);
}

// A room whose walls face inward: a camera outside a wall sees straight through it (game trick).
export function room(scene, w, d, h, { floor, wall = '#d8d0c4', ceiling = '#e8e4dc', floorRepeat = 4, wallTex = null } = {}) {
  const g = new THREE.Group();
  const fm = floor ? texMat(floor, [floorRepeat, floorRepeat]) : mat('#8a7a6a');
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fm); f.rotation.x = -Math.PI / 2; g.add(f);
  const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(ceiling)); c.rotation.x = Math.PI / 2; c.position.y = h; g.add(c);
  const wm = () => wallTex ? texMat(wallTex, [2, 1]) : mat(wall);
  const walls = [[0, h / 2, -d / 2, 0, w], [0, h / 2, d / 2, Math.PI, w], [-w / 2, h / 2, 0, Math.PI / 2, d], [w / 2, h / 2, 0, -Math.PI / 2, d]];
  for (const [x, y, z, ry, ww] of walls) { const p = new THREE.Mesh(new THREE.PlaneGeometry(ww, h), wm()); p.position.set(x, y, z); p.rotation.y = ry; g.add(p); }
  scene.add(g); return g;
}

export function tree(scene, x, z, h = 2.4, crown = 1.5, color = '#3f5a35') {
  const g = new THREE.Group();
  const tr = cyl(0.15, 0.22, h, mat('#4a3626'), 6); tr.position.y = h / 2; g.add(tr);
  const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(crown, 1), mat(color, null, { flatShading: true })); cr.position.y = h + crown * 0.55; g.add(cr);
  const cr2 = new THREE.Mesh(new THREE.IcosahedronGeometry(crown * 0.7, 1), mat(color, null, { flatShading: true })); cr2.position.set(crown * 0.5, h + crown * 0.2, 0.2); g.add(cr2);
  return place(scene, g, x, 0, z);
}

export function palm(scene, x, z, h = 6, lean = 0.1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.z = lean;
  for (let i = 0; i < 6; i++) { const s = cyl(0.15 - i * 0.012, 0.19 - i * 0.012, h / 6, mat(i % 2 ? '#6b5038' : '#5a4230'), 7); s.position.set(Math.sin(i * 0.3) * 0.15 * i, h / 12 + i * h / 6, 0); g.add(s); }
  const lm = mat('#2f6b2a', null, { side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const lf = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.6, 1, 4), lm);
    const pos = lf.geometry.attributes.position; for (let k = 0; k < pos.count; k++) { const y = pos.getY(k); pos.setZ(k, -0.12 * (y + 1.3) * (y + 1.3)); }
    lf.geometry.computeVertexNormals(); lf.geometry.translate(0, 1.3, 0);
    const piv = new THREE.Group(); piv.position.set(0.9, h, 0); piv.rotation.y = i * Math.PI * 2 / 7; lf.rotation.x = -1.0; piv.add(lf); g.add(piv);
  }
  scene.add(g); return g;
}

export function chair(color = '#3a3a40', office = false) {
  const g = new THREE.Group(); const m = mat(color);
  const seat = box(0.46, 0.06, 0.44, m); seat.position.y = 0.45; g.add(seat);
  const back = box(0.44, office ? 0.55 : 0.45, 0.05, m); back.position.set(0, office ? 0.78 : 0.7, -0.2); g.add(back);
  if (office) { const p = cyl(0.03, 0.03, 0.4, mat('#222'), 6); p.position.y = 0.22; g.add(p); const b = cyl(0.25, 0.25, 0.04, mat('#222'), 5); b.position.y = 0.03; g.add(b); }
  else for (const [x, z] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) { const l = box(0.04, 0.45, 0.04, m); l.position.set(x, 0.225, z); g.add(l); }
  return g;
}

export function desk(w = 1.4, d = 0.7, color = '#b8a88a', h = 0.74) {
  const g = new THREE.Group(); const m = mat(color);
  const top = box(w, 0.04, d, m); top.position.y = h; g.add(top);
  for (const sx of [-1, 1]) { const side = box(0.04, h, d * 0.95, mat('#6a6a70')); side.position.set(sx * (w / 2 - 0.03), h / 2, 0); g.add(side); }
  return g;
}

export function lampPost(scene, x, z, h = 4, lightColor = null, intensity = 1.2) {
  const g = new THREE.Group();
  const p = cyl(0.06, 0.08, h, mat('#2a2a2e'), 6); p.position.y = h / 2; g.add(p);
  const head = box(0.4, 0.12, 0.25, mat('#2a2a2e')); head.position.set(0.15, h, 0); g.add(head);
  const bulb = box(0.3, 0.03, 0.18, lightColor ? glow(lightColor, 1.5) : mat('#dddddd')); bulb.position.set(0.15, h - 0.07, 0); g.add(bulb);
  if (lightColor) { const l = new THREE.PointLight(lightColor, intensity, 9, 1.4); l.position.set(0.15, h - 0.3, 0); g.add(l); }
  return place(scene, g, x, 0, z);
}

export function sign(text, w, h, bg, fg, font = 'bold 40px sans-serif') {
  const t = canvasTex((g, cw, ch) => { g.fillStyle = bg; g.fillRect(0, 0, cw, ch); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cw / 2, ch / 2 + 2); }, 256, Math.round(256 * h / w));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat('#ffffff', t, { emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 }));
}

export function car(color = '#7a1f2a') {
  const g = new THREE.Group();
  const body = box(1.8, 0.55, 4.2, mat(color)); body.position.y = 0.55; g.add(body);
  const cab = box(1.6, 0.5, 2.2, mat('#1a2028')); cab.position.set(0, 1.05, -0.2); g.add(cab);
  for (const [x, z] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) { const w = cyl(0.33, 0.33, 0.25, mat('#111'), 10); w.rotation.z = Math.PI / 2; w.position.set(x, 0.33, z); g.add(w); }
  return g;
}
