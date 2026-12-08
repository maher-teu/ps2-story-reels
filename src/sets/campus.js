// College campus: stone building with columns and steps, trees, graduates in gowns.
import { THREE, mat, glow, box, cyl, skyDome, fog, light, ground, TEX, texMat, tree, lampPost, place } from './_kit.js';
export const meta = {
  name: 'campus', description: 'College campus plaza in front of a stone hall with columns and steps. Graduates in gowns in the background.',
  options: { time: 'day | golden', crowd: 'true/false background graduates (default true)', capToss: 'true/false caps flying in the background' },
  anchors: {
    center: { at: [0, 0, 0], face: 0 }, steps: { at: [0, 0, -7.0], face: 0 }, lawnLeft: { at: [-4.5, 0, -1.5], face: 25 },
    lawnRight: { at: [4.5, 0, -1.0], face: -25 }, path: { at: [0, 0, 4], face: 180 }, pathFar: { at: [-6, 0, -4], face: 60 },
  },
};
export function build(scene, opts, kit) {
  const golden = opts.time === 'golden';
  if (golden) { skyDome(scene, '#6f7fa8', '#f0b27a', '#f6d6a8'); fog(scene, '#e8c49a', 14, 70); light(scene, 'golden', [-6, 4, 4]); }
  else { skyDome(scene, '#7f9bb6', '#b8c6cf', '#d4d8d6'); fog(scene, '#c2c9cb', 14, 70); light(scene, 'day', [-3, 6, 5]); }
  ground(scene, 90, null, TEX.pavement(), 22);
  const lawnM = texMat(TEX.grass(), [6, 6]);
  for (const x of [-11, 11]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(10, 16), lawnM); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.01, -2); scene.add(l); }
  const wallM = texMat(TEX.facade('#a59d90', '#3b4650', '#58697a', 4, 3), [4, 2]);
  const bld = box(24, 10, 6, wallM); bld.position.set(0, 5, -12.5); scene.add(bld);
  const roof = box(24.8, 0.6, 6.8, mat('#6c6760')); roof.position.set(0, 10.3, -12.5); scene.add(roof);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 7.5, 2.2, 3, 1), mat('#9a9286')); ped.rotation.y = Math.PI / 6; ped.scale.z = 0.25; ped.position.set(0, 9, -9.4); scene.add(ped);
  const door = box(2.6, 3.4, 0.2, mat('#3a2c22')); door.position.set(0, 1.7 + 0.54, -9.45); scene.add(door);
  for (let i = 0; i < 3; i++) { const st = box(8 - i * 0.8, 0.18, 0.8, mat('#aaa59c')); st.position.set(0, 0.09 + i * 0.18, -8.2 - i * 0.35); scene.add(st); }
  for (const x of [-6.5, -2.6, 2.6, 6.5]) { const col = cyl(0.38, 0.42, 7.4, mat('#c0bbb0'), 12); col.position.set(x, 3.7 + 0.54, -9.0); scene.add(col); }
  const banner = box(1.0, 2.2, 0.05, mat('#7a1f2b')); banner.position.set(-4.5, 5.2, -9.35); scene.add(banner);
  const banner2 = banner.clone(); banner2.position.x = 4.5; scene.add(banner2);
  tree(scene, -8, -5, 2.6, 1.6); tree(scene, 8.5, -6, 2.4, 1.5); tree(scene, -12, -1, 2.8, 1.8); tree(scene, 12, 0, 2.5, 1.6, '#4a6a3a');
  lampPost(scene, -3.8, 2.5, 3.6); lampPost(scene, 3.8, 2.5, 3.6);
  for (const x of [-5.5, 5.5]) { const b = box(1.6, 0.08, 0.45, mat('#6a4a32')); b.position.set(x, 0.45, 3.2); scene.add(b); }
  if (opts.crowd !== false) {
    const spots = [[-4.2, -6.4, 20, 'standRelaxed'], [-3.4, -6.8, -40, 'stand'], [3.8, -5.8, 160, 'handsClasped'], [4.6, -6.2, -150, 'standRelaxed'], [-6.5, -3.5, 60, 'phone'], [6.8, -3.2, -70, 'armsCrossed']];
    spots.forEach(([x, z, f, pose], i) => kit.extra({ seed: 'grad' + i, at: [x, 0, z], face: f, pose, outfit: i < 4 ? 'gown' : undefined, props: i < 4 && i % 2 === 0 ? { head: 'gradCap' } : {} }));
  }
  const caps = [];
  if (opts.capToss) for (let i = 0; i < 5; i++) { const c = new THREE.Group(); const b = box(0.3, 0.02, 0.3, mat('#151518')); b.rotation.y = 0.785; c.add(b); scene.add(c); caps.push(c); }
  return {
    update(t) {
      caps.forEach((c, i) => { const ph = ((t * 0.45 + i * 0.37) % 1); c.position.set(-5 + i * 2.5, 1.8 + Math.sin(ph * Math.PI) * 5, -6.5 + (i % 2)); c.rotation.set(t * 3 + i, t * 2, t * 1.5 + i); });
    },
  };
}
