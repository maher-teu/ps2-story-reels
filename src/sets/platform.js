// Commuter train platform with a canopy, a yellow safety line and a train.
import { THREE, mat, glow, box, cyl, skyDome, fog, light, TEX, texMat, place, sign, lampPost, canvasTex } from './_kit.js';
export const meta = {
  name: 'platform', description: 'Commuter train platform under a concrete canopy. Tracks on the -Z side, a train that can arrive, depart or pass. Commuters on phones.',
  options: { time: 'dawn | night | day', train: 'none | stopped | arrive | depart | pass', trainTime: 'seconds into the shot when the train stops (arrive) or starts (depart)', crowd: 'true/false commuters' },
  anchors: {
    edge: { at: [0, 0, -0.3], face: 180 }, bench: { at: [3, 0, 2.15], face: 180 }, column: { at: [-2.3, 0, 1.4], face: 170 },
    back: { at: [0, 0, 2.6], face: 180 }, walkStart: { at: [-7, 0, 1.0], face: 90 }, walkEnd: { at: [7, 0, 1.0], face: 90 },
  },
};
export function build(scene, opts, kit) {
  const time = opts.time || 'dawn';
  if (time === 'night') { skyDome(scene, '#05070f', '#141c30', '#2a2a3a'); fog(scene, '#151a26', 10, 60); light(scene, 'night', [3, 6, 2]); }
  else if (time === 'day') { skyDome(scene, '#7f9bb6', '#b8c6cf', '#d4d8d6'); fog(scene, '#c2c9cb', 15, 80); light(scene, 'day'); }
  else { skyDome(scene, '#5a6a8a', '#d8b8a8', '#e8d0c0'); fog(scene, '#b8b8c0', 12, 70); light(scene, 'dawn', [-8, 3, -6]); }
  const plat = box(60, 1.1, 5.2, texMat(TEX.tiles('#9a988f', '#86847c', 4), [30, 3])); plat.position.set(0, -0.55, 1.4); scene.add(plat);
  const line = box(60, 0.012, 0.18, mat('#e8c020')); line.position.set(0, 0.006, -0.75); scene.add(line);
  const bed = box(60, 0.2, 4, mat('#4a4440')); bed.position.set(0, -1.2, -2.8); scene.add(bed);
  for (const z of [-2.1, -3.5]) { const r = box(60, 0.12, 0.08, mat('#8a8a90')); r.position.set(0, -1.04, z); scene.add(r); }
  for (let x = -30; x < 30; x += 0.7) { const s = box(0.2, 0.06, 2.2, mat('#5a4a3a')); s.position.set(x, -1.1, -2.8); scene.add(s); }
  const far = box(60, 1.1, 3, mat('#8a8880')); far.position.set(0, -0.55, -6.4); scene.add(far);
  const wallFar = box(60, 3, 0.3, texMat(TEX.facade('#7a7670', '#3b4650', '#4a5866', 12, 2, time === 'night' ? 0.3 : 0), [5, 1])); wallFar.position.set(0, 1.5, -7.8); scene.add(wallFar);
  const roof = box(40, 0.25, 4.6, mat('#6a6a6e')); roof.position.set(0, 3.5, 1.5); scene.add(roof);
  const lightsOn = time !== 'day';
  for (let x = -16; x <= 16; x += 4) {
    const c = cyl(0.12, 0.12, 3.5, mat('#3a4a5a'), 8); c.position.set(x, 1.75, 2.9); scene.add(c);
    const strip = box(1.6, 0.04, 0.18, lightsOn ? glow('#ffe0b0', 1.2) : mat('#cccccc')); strip.position.set(x + 2, 3.36, 0.6); scene.add(strip);
  }
  if (lightsOn) for (const x of [-4, 4]) { const pl = new THREE.PointLight('#ffd8a0', time === 'night' ? 2.2 : 1.0, 9, 1.3); pl.position.set(x, 3.1, 0.8); scene.add(pl); }
  const s = sign('PLATFORM 2', 2.2, 0.45, '#1d3a6a', '#ffffff', 'bold 52px sans-serif'); s.position.set(-1, 2.9, 0.4); scene.add(s);
  const s2 = s.clone(); s2.rotation.y = Math.PI; s2.position.z = 0.38; scene.add(s2);
  for (const x of [3, -6]) { const b = box(1.8, 0.06, 0.45, mat('#6a4a32')); b.position.set(x, 0.45, 2.45); scene.add(b); const bb = box(1.8, 0.45, 0.06, mat('#6a4a32')); bb.position.set(x, 0.72, 2.7); scene.add(bb); for (const dx of [-0.8, 0.8]) { const l = box(0.06, 0.45, 0.4, mat('#333')); l.position.set(x + dx, 0.22, 2.45); scene.add(l); } }
  // the train
  const train = new THREE.Group();
  const winT = canvasTex((g, w, h) => { g.fillStyle = '#c8ccd0'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d4a8a'; g.fillRect(0, h * 0.72, w, h * 0.08); for (let i = 0; i < 4; i++) { g.fillStyle = lightsOn ? '#f4e8c8' : '#3a4a5a'; g.fillRect(i * w / 4 + 6, h * 0.25, w / 4 - 12, h * 0.35); } g.fillStyle = '#6a7078'; g.fillRect(w * 0.47, h * 0.2, w * 0.06, h * 0.75); }, 128, 64);
  const carM = mat('#ffffff', winT, lightsOn ? { emissive: '#ffffff', emissiveMap: winT, emissiveIntensity: 0.25 } : {}); winT.repeat.set(4, 1);
  for (let i = 0; i < 4; i++) { const c = box(15, 2.9, 2.8, carM); c.position.set(i * 15.4, 0.55, 0); train.add(c); }
  const nose = box(0.6, 2.6, 2.6, mat('#1d4a8a')); nose.position.set(-7.8, 0.5, 0); train.add(nose);
  train.position.set(0, 0, -2.8); scene.add(train);
  const mode = opts.train || 'stopped', T = opts.trainTime ?? 4;
  train.visible = mode !== 'none';
  const tx = (t) => {
    if (mode === 'stopped') return -4;
    if (mode === 'arrive') { const u = Math.min(1, t / T); return -4 + 160 * Math.pow(1 - u, 2.2); }
    if (mode === 'depart') { const u = Math.max(0, t - T); return -4 - 3 * u * u; }
    if (mode === 'pass') return 120 - t * 38;
    return 999;
  };
  if (opts.crowd !== false) {
    [[-4.2, 0.4, 175, 'phone'], [-3.4, 1.4, 190, 'handsInPockets'], [4.6, 0.8, 170, 'phone'], [6.2, 1.8, 200, 'standRelaxed'], [-7.5, 1.2, 160, 'armsCrossed']].forEach(([x, z, f, pose], i) =>
      kit.extra({ seed: 'com' + i, at: [x, 0, z], face: f, pose, outfit: ['shirtTie', 'hoodie', 'polo', 'cardigan', 'shirtTie'][i], props: pose === 'phone' ? { rightHand: 'phone' } : {} }));
  }
  return { update(t) { train.position.x = tx(t); } };
}
