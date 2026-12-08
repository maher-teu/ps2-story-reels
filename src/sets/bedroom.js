// Small bedroom at night: bed, desk with a glowing laptop, window with the city outside.
import { THREE, mat, glow, box, cyl, room, TEX, texMat, chair, desk, place, fog, light, canvasTex } from './_kit.js';
import { laptop } from '../props.js';
export const meta = {
  name: 'bedroom', description: 'Small bedroom at night. Desk against the back wall with an open laptop, bed on the left, window with city lights, warm desk lamp.',
  options: { time: 'night | day', screen: 'chart | sheet | site | feed (laptop screen)', lamp: 'true/false warm desk lamp (default true)' },
  anchors: {
    deskChair: { at: [0.6, 0, -0.98], face: 180 }, deskStand: { at: [0.6, 0, -0.6], face: 180 },
    bedEdge: { at: [-0.75, 0, -0.2], face: 90 }, window: { at: [-0.8, 0, -1.3], face: 180 }, door: { at: [1.2, 0, 1.4], face: 180 }, middle: { at: [0, 0, 0.6], face: 0 },
  },
};
export function build(scene, opts) {
  const night = opts.time !== 'day';
  fog(scene, night ? '#0b0e18' : '#d8d4cc', 6, 30);
  light(scene, night ? 'night' : 'indoor', [2, 4, 3], night ? { hemi: 0.75 } : {});
  room(scene, 3.4, 3.8, 2.6, { floor: TEX.wood('#6a4a32', '#553a26'), wall: night ? '#5a6278' : '#cfc6b8', ceiling: night ? '#3a4054' : '#e8e4dc', floorRepeat: 3 });
  // window with city lights
  const win = canvasTex((g, w, h) => { g.fillStyle = night ? '#0d1630' : '#9cc0e0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = night ? '#1c2440' : '#7a8aa0'; const bw = 8 + (i * 7) % 12, bh = 30 + (i * 23) % 50; g.fillRect(i * 14, h - bh, bw, bh); if (night) { g.fillStyle = '#ffd890'; for (let k = 0; k < 6; k++) g.fillRect(i * 14 + 2 + (k % 2) * 4, h - bh + 6 + k * 7, 2, 2); } } if (night) { g.fillStyle = '#f0f0e0'; g.beginPath(); g.arc(w * 0.8, h * 0.2, 6, 0, 7); g.fill(); } }, 128, 128);
  const wp = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.0), new THREE.MeshBasicMaterial({ map: win, fog: false })); wp.position.set(-0.8, 1.55, -1.89); scene.add(wp);
  const frameM = mat('#d8d0c4'); for (const [w, h, x, y] of [[1.2, 0.06, -0.8, 2.08], [1.2, 0.06, -0.8, 1.02], [0.06, 1.1, -1.38, 1.55], [0.06, 1.1, -0.22, 1.55], [0.04, 1.0, -0.8, 1.55]]) { const f = box(w, h, 0.05, frameM); f.position.set(x, y, -1.87); scene.add(f); }
  if (night) { const moon = new THREE.DirectionalLight('#7f9cff', 0.5); moon.position.set(-1, 2, -4); scene.add(moon); }
  // bed
  const bed = box(1.0, 0.42, 2.0, mat('#4a3a2e')); bed.position.set(-1.18, 0.21, -0.75); scene.add(bed);
  const blanket = box(1.02, 0.12, 1.4, mat('#3f5a7a')); blanket.position.set(-1.18, 0.47, -0.45); scene.add(blanket);
  const pillow = box(0.6, 0.12, 0.35, mat('#e4e0d8')); pillow.position.set(-1.18, 0.5, -1.5); scene.add(pillow);
  // desk, chair, laptop, lamp
  place(scene, desk(1.2, 0.6, '#9a8a6a'), 0.6, 0, -1.55);
  place(scene, chair('#2e2e34'), 0.6, 0, -0.9, Math.PI);
  const lp = laptop(opts.screen || 'sheet', night ? '#9fc4ff' : null); lp.position.set(0.6, 0.76, -1.5); scene.add(lp);
  const mug = cyl(0.04, 0.04, 0.1, mat('#c8503a'), 8); mug.position.set(0.12, 0.81, -1.45); scene.add(mug);
  if (opts.lamp !== false) {
    const lb = cyl(0.08, 0.1, 0.03, mat('#222'), 8); lb.position.set(1.05, 0.775, -1.7); scene.add(lb);
    const la = cyl(0.012, 0.012, 0.38, mat('#222'), 6); la.position.set(1.05, 0.96, -1.7); scene.add(la);
    const sh = cyl(0.06, 0.13, 0.14, glow('#ffcf8a', 0.6), 10, true); sh.position.set(1.05, 1.16, -1.66); scene.add(sh);
    const pl = new THREE.PointLight('#ffb866', night ? 1.6 : 0.6, 4, 1.5); pl.position.set(1.0, 1.05, -1.5); scene.add(pl);
  }
  // posters + shelf
  const poster = (c, x, y) => { const p = box(0.45, 0.62, 0.01, mat(c)); p.position.set(x, y, -1.89); scene.add(p); };
  poster('#7a3a4a', 0.25, 1.75); poster('#3a5a6a', 0.9, 1.7);
  const shelf = box(0.9, 0.04, 0.22, mat('#6a4a32')); shelf.position.set(1.55, 1.5, -0.3); shelf.rotation.y = Math.PI / 2; scene.add(shelf);
  for (let i = 0; i < 6; i++) { const b = box(0.05, 0.22 - (i % 3) * 0.03, 0.16, mat(['#7a2a2a', '#2a4a6a', '#c9a227', '#3a5a3a'][i % 4])); b.position.set(1.6, 1.63, -0.62 + i * 0.07); scene.add(b); }
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), mat('#6a3a3a')); rug.rotation.x = -Math.PI / 2; rug.position.set(0.1, 0.005, 0.4); scene.add(rug);
  return {};
}
