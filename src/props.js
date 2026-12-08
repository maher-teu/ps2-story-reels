// Hand-held and wearable props. Each builder returns a Group positioned for its attach point.
// Attach points: head, rightHand, leftHand, back.  Use in an episode: "props": {"rightHand": "phone"}
import { THREE, mat, glow, box, cyl, canvasTex } from './core.js';

function screenTex(kind) {
  return canvasTex((g, w, h) => {
    g.fillStyle = '#0e1a2a'; g.fillRect(0, 0, w, h);
    if (kind === 'chart') {
      g.fillStyle = '#1f3550'; g.fillRect(0, 0, w, h * 0.12);
      g.strokeStyle = '#4fd18b'; g.lineWidth = w / 40; g.beginPath(); g.moveTo(w * 0.08, h * 0.8);
      [0.75, 0.7, 0.72, 0.6, 0.55, 0.42, 0.45, 0.3, 0.22].forEach((y, i) => g.lineTo(w * (0.16 + i * 0.09), h * y)); g.stroke();
    } else if (kind === 'sheet') {
      g.fillStyle = '#e8eef2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#2e6b3f'; g.fillRect(0, 0, w, h * 0.1);
      g.strokeStyle = '#b8c4cc'; g.lineWidth = 1; for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(0, h * 0.1 + i * h * 0.09); g.lineTo(w, h * 0.1 + i * h * 0.09); g.stroke(); }
      for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(i * w / 5, h * 0.1); g.lineTo(i * w / 5, h); g.stroke(); }
    } else if (kind === 'site') {
      g.fillStyle = '#f4efe6'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#263d32'; g.fillRect(0, 0, w, h * 0.14);
      g.fillStyle = '#c9a227'; g.fillRect(w * 0.1, h * 0.3, w * 0.5, h * 0.08);
      g.fillStyle = '#8a8478'; for (let i = 0; i < 4; i++) g.fillRect(w * 0.1, h * (0.45 + i * 0.08), w * (0.8 - i * 0.12), h * 0.03);
    } else if (kind === 'feed') {
      g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 3; i++) { g.fillStyle = ['#5a7aa8', '#a86a5a', '#6aa87a'][i]; g.fillRect(w * 0.08, h * (0.06 + i * 0.32), w * 0.84, h * 0.26); }
    } else { g.fillStyle = '#2a4a6a'; g.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8); }
  }, 64, 64);
}

export const PROPS = {
  gradCap: () => {
    const g = new THREE.Group();
    const band = cyl(0.112, 0.112, 0.07, mat('#111114'), 12); band.position.y = 0.245;
    const board = box(0.3, 0.018, 0.3, mat('#151518')); board.position.y = 0.285; board.rotation.y = Math.PI / 4;
    const btn = cyl(0.012, 0.012, 0.012, mat('#c9a227'), 6); btn.position.y = 0.298;
    const tassel = box(0.012, 0.12, 0.012, mat('#c9a227')); tassel.position.set(0.13, 0.23, 0.05);
    g.add(band, board, btn, tassel); return g;
  },
  diploma: () => {
    const g = new THREE.Group();
    const roll = cyl(0.028, 0.028, 0.3, mat('#f1ead8'), 8); roll.rotation.z = Math.PI / 2;
    const ribbon = cyl(0.031, 0.031, 0.03, mat('#8c1c22'), 8); ribbon.rotation.z = Math.PI / 2;
    g.add(roll, ribbon); return g;
  },
  phone: () => {
    const g = new THREE.Group();
    const body = box(0.07, 0.14, 0.012, mat('#1a1a1e')); g.add(body);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.128), new THREE.MeshBasicMaterial({ map: screenTex('feed') }));
    scr.position.z = 0.007; g.add(scr);
    g.rotation.x = -0.9; g.position.set(0, 0.02, 0.04); return g;
  },
  coffee: () => {
    const g = new THREE.Group();
    const cup = cyl(0.04, 0.032, 0.11, mat('#f2efe8'), 10); const sleeve = cyl(0.041, 0.036, 0.045, mat('#9a6a3a'), 10); const lid = cyl(0.042, 0.042, 0.015, mat('#222'), 10); lid.position.y = 0.06;
    g.add(cup, sleeve, lid); g.position.set(0, -0.02, 0.03); return g;
  },
  briefcase: () => { const g = new THREE.Group(); const b = box(0.4, 0.3, 0.09, mat('#3a2618')); b.position.y = -0.17; const h = box(0.1, 0.03, 0.03, mat('#222')); g.add(b, h); return g; },
  backpack: () => { const g = new THREE.Group(); const b = box(0.3, 0.42, 0.16, mat('#2f3d4a')); b.position.set(0, 0.32, -0.2); const p = box(0.24, 0.16, 0.05, mat('#26323d')); p.position.set(0, 0.24, -0.3); g.add(b, p); return g; },
  box: () => { const g = new THREE.Group(); const b = box(0.42, 0.28, 0.3, mat('#b08a5a')); b.position.set(0.21, 0.02, 0.12); const plant = cyl(0.05, 0.04, 0.12, mat('#7a4a2a'), 8); plant.position.set(0.3, 0.2, 0.1); const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), mat('#3f6a35', null, { flatShading: true })); leaves.position.set(0.3, 0.3, 0.1); g.add(b, plant, leaves); return g; },
  tongs: () => { const g = new THREE.Group(); const t = box(0.02, 0.38, 0.02, mat('#bbbbbb')); t.position.y = -0.17; g.add(t); const t2 = t.clone(); t2.position.x = 0.025; t2.rotation.z = 0.06; g.add(t2); return g; },
  glass: () => { const g = new THREE.Group(); const c = cyl(0.035, 0.03, 0.12, mat('#d9a84a', null, { transparent: true, opacity: 0.85 }), 10); c.position.y = 0.04; g.add(c); return g; },
  bottle: () => { const g = new THREE.Group(); const b = cyl(0.03, 0.03, 0.16, mat('#4a6a3a'), 8); b.position.y = 0.04; const n = cyl(0.012, 0.02, 0.06, mat('#4a6a3a'), 8); n.position.y = 0.15; g.add(b, n); return g; },
  plate: () => { const g = new THREE.Group(); const p = cyl(0.13, 0.12, 0.02, mat('#ffffff'), 12); p.position.set(0, 0, 0.1); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), mat('#c2662d', null, { flatShading: true })); f.position.set(0, 0.03, 0.1); f.scale.y = 0.6; g.add(p, f); return g; },
  laptopClosed: () => { const g = new THREE.Group(); const l = box(0.32, 0.02, 0.23, mat('#9aa0a6')); l.rotation.x = Math.PI / 2; l.position.z = 0.05; g.add(l); return g; },
  sunglasses: () => { const g = new THREE.Group(); const m = mat('#0d0d10'); for (const s of [-1, 1]) { const l = box(0.05, 0.03, 0.01, m); l.position.set(s * 0.036, 0.13, 0.118); g.add(l); } const br = box(0.03, 0.008, 0.01, m); br.position.set(0, 0.138, 0.12); g.add(br); return g; },
};

// Laptop on a surface (not hand-held). Used by sets; screen kinds: chart, sheet, site, feed, plain.
export function laptop(screen = 'sheet', lightColor = null) {
  const g = new THREE.Group();
  const base = box(0.34, 0.018, 0.24, mat('#8f959b')); base.position.y = 0.009; g.add(base);
  const lid = new THREE.Group(); lid.position.set(0, 0.018, -0.115); lid.rotation.x = -0.32; g.add(lid);
  const back = box(0.34, 0.22, 0.012, mat('#8f959b')); back.position.y = 0.11; lid.add(back);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.19), new THREE.MeshBasicMaterial({ map: screenTex(screen) }));
  scr.position.set(0, 0.11, 0.007); lid.add(scr);
  if (lightColor) { const l = new THREE.PointLight(lightColor, 1.4, 2.2, 1.5); l.position.set(0, 0.25, 0.35); g.add(l); }
  return g;
}

export const PROP_NAMES = Object.keys(PROPS);
export const ATTACH_POINTS = ['head', 'rightHand', 'leftHand', 'back'];
