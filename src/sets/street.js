// City street at night: wet asphalt, lit windows, neon, street lamps, passing car, pedestrians.
import { THREE, mat, glow, box, cyl, skyDome, fog, light, TEX, texMat, place, lampPost, car, canvasTex } from './_kit.js';
export const meta = {
  name: 'street', description: 'City street at night. Wide sidewalk along X (z from 0 to 6, walk him at z=1), shop fronts at z=6.4, road on the -Z side, tall facades with lit windows and neon behind. A car passes, pedestrians walk.',
  options: { time: 'night | dusk', traffic: 'true/false passing car (default true)', crowd: 'true/false pedestrians (default true)' },
  anchors: {
    sidewalk: { at: [0, 0, 1], face: 90 }, sidewalkStart: { at: [-6, 0, 1], face: 90 }, sidewalkEnd: { at: [6, 0, 1], face: 90 },
    curb: { at: [0, 0, -0.4], face: 180 }, doorway: { at: [2.6, 0, 5.6], face: 180 }, lamp: { at: [-3.2, 0, -0.1], face: 120 },
  },
};
export function build(scene, opts, kit) {
  const dusk = opts.time === 'dusk';
  skyDome(scene, dusk ? '#2a3a6a' : '#04060c', dusk ? '#c07a6a' : '#121a30', dusk ? '#e0a080' : '#24263a');
  fog(scene, dusk ? '#4a4660' : '#0c0f1a', 10, 55);
  light(scene, 'night', [4, 8, -3], { hemi: dusk ? 1.1 : 0.95 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(80, 9), texMat(TEX.asphalt('#1d1e23'), [20, 3], '#ffffff')); road.rotation.x = -Math.PI / 2; road.position.set(0, -0.12, -4.6); scene.add(road);
  for (let x = -38; x < 40; x += 4) { const d = box(1.8, 0.01, 0.12, mat('#c8c8b0')); d.position.set(x, -0.11, -4.6); scene.add(d); }
  const walk = box(80, 0.14, 6.6, texMat(TEX.tiles('#5a5a5e', '#48484c', 4), [40, 3])); walk.position.set(0, -0.07, 3.1); scene.add(walk);
  const walk2 = box(80, 0.14, 4.2, texMat(TEX.tiles('#5a5a5e', '#48484c', 4), [40, 2])); walk2.position.set(0, -0.07, -11.2); scene.add(walk2);
  const curb = box(80, 0.16, 0.12, mat('#6a6a6e')); curb.position.set(0, -0.06, -0.15); scene.add(curb);
  const near = (x, w, h, seed, c) => { const m = texMat(TEX.facade(c, '#141a26', '#202838', 3, 6, 0.35, seed), [w / 4, h / 4]); const b = box(w, h, 4, m); b.position.set(x, h / 2, 8.4); scene.add(b); };
  const farB = (x, w, h, seed, c) => { const m = texMat(TEX.facade(c, '#141a26', '#202838', 3, 6, 0.45, seed), [w / 4, h / 4]); const b = box(w, h, 4, m); b.position.set(x, h / 2, -15.5); scene.add(b); };
  [[-14, 8, 14, 'a', '#4a4440'], [-6, 8, 18, 'b', '#3a3e48'], [2, 8, 12, 'c', '#4a3e3a'], [10, 8, 20, 'd', '#383c44'], [18, 8, 15, 'e', '#44403c']].forEach((a) => near(...a));
  [[-16, 9, 22, 'f', '#3a3a44'], [-7, 9, 30, 'g', '#2e323c'], [2, 9, 18, 'h', '#3e3a40'], [11, 9, 26, 'i', '#34383e'], [20, 9, 20, 'j', '#3a3a44']].forEach((a) => farB(...a));
  // neon signs and their reflections on the wet road
  const neon = [['#ff3d7f', -5, 3.2, 6.38], ['#36e0ff', 3.5, 2.8, 6.38], ['#ffb02e', 9, 3.4, 6.38], ['#7cff6a', -1, 4.5, -13.48], ['#ff4f4f', 7, 5, -13.48]];
  for (const [c, x, y, z] of neon) {
    const s = box(1.6, 0.5, 0.08, glow(c, 1.6)); s.position.set(x, y, z); scene.add(s);
    const refl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.5), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.16, depthWrite: false }));
    refl.rotation.x = -Math.PI / 2; refl.position.set(x, -0.105, z > 0 ? -1.6 : -8); scene.add(refl);
  }
  const pl = new THREE.PointLight('#ff3d7f', 3, 6, 1.4); pl.position.set(-5, 2.6, 5.6); scene.add(pl);
  lampPost(scene, -3.2, -0.3, 4.2, '#ffcf8a', 7); lampPost(scene, 5.5, -0.3, 4.2, '#ffcf8a', 7);
  const lampG = lampPost(scene, 14, -0.3, 4.2, '#ffcf8a', 0);
  const parked = car('#2a3a5a'); place(scene, parked, -8, -0.12, -1.6, Math.PI / 2);
  const parked2 = car('#6a6a6a'); place(scene, parked2, 9, -0.12, -1.6, Math.PI / 2);
  const mover = car('#7a1f2a'); mover.rotation.y = -Math.PI / 2; mover.position.set(-60, -0.12, -6); scene.add(mover);
  const hl = new THREE.PointLight('#fff2d0', 1.6, 8, 1.5); hl.position.set(0, 0.8, 2.4); mover.add(hl);
  for (const s of [-1, 1]) { const h = box(0.3, 0.15, 0.05, glow('#fff6e0', 2)); h.position.set(s * 0.6, 0.6, 2.11); mover.add(h); }
  mover.visible = opts.traffic !== false;
  if (opts.crowd !== false) {
    kit.extra({ seed: 'ped1', at: [9, 0, 2.6], moves: [{ t: 0, at: [9, 0, 2.6] }, { t: 30, at: [-24, 0, 2.6] }], outfit: 'hoodie' });
    kit.extra({ seed: 'ped2', at: [-12, 0, 2.2], moves: [{ t: 0, at: [-12, 0, 2.2] }, { t: 30, at: [22, 0, 2.2] }], outfit: 'cardigan' });
    kit.extra({ seed: 'ped3', at: [6, 0, -11], moves: [{ t: 0, at: [6, 0, -11] }, { t: 30, at: [-26, 0, -11] }], outfit: 'casual' });
    kit.extra({ seed: 'ped4', at: [-7, 0, 5.4], face: 200, pose: 'phone', props: { rightHand: 'phone' }, outfit: 'shirtTie' });
  }
  return { update(t) { mover.position.x = -60 + ((t * 14) % 140); } };
}
