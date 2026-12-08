// Warm cafe with a laptop by the window, pendant lamps, a counter and plants.
import { THREE, mat, glow, box, cyl, room, TEX, texMat, chair, place, fog, light, canvasTex } from './_kit.js';
import { laptop } from '../props.js';
export const meta = {
  name: 'cafe', description: 'Warm daytime cafe. A small table by the big back window with an open laptop and a coffee, pendant lamps, a counter with an espresso machine, plants.',
  options: { time: 'day | evening', screen: 'chart | sheet | site | feed (laptop screen)', crowd: 'true/false other customers (default true)' },
  anchors: {
    windowSeat: { at: [-1.0, 0, -2.18], face: 0 }, windowSeatOpposite: { at: [-1.0, 0, -0.98], face: 180 }, seat2: { at: [1.4, 0, -2.18], face: 0 },
    counter: { at: [2.5, 0, 0.8], face: 90 }, door: { at: [-3.2, 0, 2.2], face: 0 }, middle: { at: [0, 0, 0.8], face: 0 },
  },
};
export function build(scene, opts, kit) {
  const eve = opts.time === 'evening';
  fog(scene, eve ? '#2a2026' : '#e6d8c4', 7, 30);
  light(scene, 'indoor', [-1, 3, -6], eve ? { hemi: 0.7, sky: '#c89a7a' } : { hemi: 1.25 });
  room(scene, 8, 6.4, 3.2, { floor: TEX.tiles('#6a4a36', '#5a3e2c', 6), wall: '#d9c6a8', ceiling: '#3a2a22', floorRepeat: 4 });
  const ot = canvasTex((g, w, h) => { g.fillStyle = eve ? '#3a3060' : '#cfe4f0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = eve ? '#22203a' : '#b8c4cc'; const bh = 40 + (i * 29) % 50; g.fillRect(i * 16, h - bh, 14, bh); if (eve) { g.fillStyle = '#ffd890'; for (let k = 0; k < 5; k++) g.fillRect(i * 16 + 4, h - bh + 8 + k * 8, 3, 3); } } g.fillStyle = eve ? '#141420' : '#8a9a6a'; g.fillRect(0, h - 10, w, 10); }, 128, 128);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 2.2), new THREE.MeshBasicMaterial({ map: ot, fog: false })); win.position.set(0, 1.45, -3.19); scene.add(win);
  for (let x = -3.3; x <= 3.4; x += 1.65) { const m = box(0.08, 2.3, 0.08, mat('#2a2220')); m.position.set(x, 1.45, -3.15); scene.add(m); }
  const sill = box(6.8, 0.1, 0.3, mat('#5a3e2c')); sill.position.set(0, 0.32, -3.05); scene.add(sill);
  const sunIn = new THREE.DirectionalLight(eve ? '#ffb070' : '#fff0d8', eve ? 0.3 : 0.9); sunIn.position.set(-1, 3, -6); scene.add(sunIn);
  const table = (x, z) => { const g = new THREE.Group(); const top = cyl(0.42, 0.42, 0.04, mat('#3a2a1e'), 14); top.position.y = 0.74; g.add(top); const leg = cyl(0.04, 0.04, 0.72, mat('#222'), 6); leg.position.y = 0.37; g.add(leg); const ft = cyl(0.22, 0.22, 0.03, mat('#222'), 8); g.add(ft); place(scene, g, x, 0, z); };
  table(-1.0, -1.6); table(1.4, -1.6); table(-1.6, 1.0);
  place(scene, chair('#5a3a26'), -1.0, 0, -2.1, 0); place(scene, chair('#5a3a26'), -1.0, 0, -1.06, Math.PI); place(scene, chair('#5a3a26'), 1.4, 0, -2.1, 0); place(scene, chair('#5a3a26'), -1.6, 0, 1.55, Math.PI);
  const lp = laptop(opts.screen || 'site'); lp.position.set(-1.0, 0.76, -1.5); lp.rotation.y = Math.PI; scene.add(lp);
  const cup = cyl(0.045, 0.035, 0.08, mat('#f4f0e8'), 10); cup.position.set(-0.72, 0.8, -1.72); scene.add(cup);
  const counter = box(0.8, 1.05, 4, texMat(TEX.wood('#4a3022', '#3a2418'), [1, 4])); counter.position.set(3.4, 0.52, 0.4); scene.add(counter);
  const ctop = box(0.9, 0.05, 4.1, mat('#d8d4cc')); ctop.position.set(3.4, 1.07, 0.4); scene.add(ctop);
  const esp = box(0.5, 0.45, 0.4, mat('#b8b8bc')); esp.position.set(3.45, 1.32, -0.6); scene.add(esp);
  const menu = box(0.05, 0.9, 1.8, mat('#1e1e1c')); menu.position.set(3.95, 2.2, 0.4); scene.add(menu);
  for (const [x, z] of [[-1.0, -1.6], [1.4, -1.6], [-1.6, 1.0], [3.0, -0.4], [3.0, 1.2]]) {
    const cord = box(0.01, 0.9, 0.01, mat('#111')); cord.position.set(x, 2.75, z); scene.add(cord);
    const shade = cyl(0.06, 0.18, 0.18, glow('#ffcf8a', 0.9), 10, true); shade.position.set(x, 2.25, z); scene.add(shade);
  }
  const pl1 = new THREE.PointLight('#ffc27a', eve ? 2.2 : 1.0, 5, 1.4); pl1.position.set(-1.0, 2.0, -1.6); scene.add(pl1);
  const pl2 = new THREE.PointLight('#ffc27a', eve ? 1.6 : 0.6, 6, 1.4); pl2.position.set(2.4, 2.0, 0.6); scene.add(pl2);
  for (const [x, z] of [[-3.5, -2.8], [3.5, -2.8], [-3.5, 2.6]]) { const pot = cyl(0.2, 0.15, 0.4, mat('#a05a3a'), 8); pot.position.set(x, 0.2, z); scene.add(pot); const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat('#3f6a35', null, { flatShading: true })); lf.position.set(x, 0.75, z); lf.scale.y = 1.3; scene.add(lf); }
  if (opts.crowd !== false) {
    kit.extra({ seed: 'caf1', at: [1.4, 0, -2.18], face: 0, pose: 'sitPhone', props: { rightHand: 'phone' }, outfit: 'cardigan' });
    kit.extra({ seed: 'caf2', at: [-1.6, 0, 1.63], face: 180, pose: 'sit', outfit: 'casual' });
    kit.extra({ seed: 'barista', at: [3.0, 0, 0.0], face: 270, pose: 'standRelaxed', outfit: 'polo', colors: { top: '#2a2a2a' } });
  }
  return {};
}
