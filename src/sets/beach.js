// Tropical island beach: white sand, turquoise water, palms, a bungalow, islands on the horizon.
import { THREE, mat, glow, box, cyl, skyDome, fog, light, TEX, texMat, place, palm, canvasTex } from './_kit.js';
export const meta = {
  name: 'beach', description: 'Tropical island beach. Sand on the +Z side, turquoise sea toward -Z, palms, a thatched bungalow, a lounger, islands on the horizon.',
  options: { time: 'day | golden | sunset' },
  anchors: {
    shore: { at: [0, 0, -2.6], face: 180 }, shoreStart: { at: [-6, 0, -2.4], face: 90 }, shoreEnd: { at: [6, 0, -2.4], face: 90 },
    palmShade: { at: [-2.8, 0, 1.2], face: 160 }, lounger: { at: [2.2, 0, 0.6], face: 180 }, bungalow: { at: [5.5, 0, 3.0], face: 200 }, sand: { at: [0, 0, 0.5], face: 0 },
  },
};
export function build(scene, opts) {
  const time = opts.time || 'day';
  if (time === 'sunset') { skyDome(scene, '#3c3b7a', '#f08a4b', '#ffd08a'); fog(scene, '#f2a46a', 25, 110); light(scene, 'sunset', [-8, 3, -10]); }
  else if (time === 'golden') { skyDome(scene, '#5a7ab0', '#f0c890', '#f8e0b0'); fog(scene, '#f0d4a8', 30, 120); light(scene, 'golden', [-8, 4, -8]); }
  else { skyDome(scene, '#2f7fd0', '#8cc8f0', '#d8f0ff'); fog(scene, '#bfe2f4', 35, 140); light(scene, 'day', [-4, 8, -3], { sun: '#fff8e8', sunIntensity: 1.3 }); }
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(120, 30), texMat(TEX.sand(), [30, 8])); sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0, 10); scene.add(sand);
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(120, 3), mat('#c8a878')); wet.rotation.x = -Math.PI / 2; wet.position.set(0, 0.004, -3.8); scene.add(wet);
  const seaT = canvasTex((g, w, h) => { g.fillStyle = '#2fb3c0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { g.fillStyle = i % 2 ? '#5fd0d8' : '#2496ac'; g.fillRect((i * 37) % w, (i * 53) % h, 10, 2); } }, 128, 128, { repeat: [40, 20] });
  const seaColor = time === 'sunset' ? '#8a7aa0' : time === 'golden' ? '#c8d8c0' : '#ffffff';
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), mat(seaColor, seaT)); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.05, -105); scene.add(sea);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(120, 0.5), mat('#f4f8f6', null, { transparent: true, opacity: 0.8 })); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.01, -5.2); scene.add(foam);
  for (const [x, z, s] of [[-40, -90, 1], [30, -110, 1.4], [70, -95, 0.8]]) { const isl = new THREE.Mesh(new THREE.SphereGeometry(10 * s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#3f6a4a')); isl.scale.y = 0.35; isl.position.set(x, -0.5, z); scene.add(isl); }
  if (time === 'sunset' || time === 'golden') { const sun = new THREE.Mesh(new THREE.CircleGeometry(5, 16), new THREE.MeshBasicMaterial({ color: '#ffe3a0', fog: false })); sun.position.set(-18, time === 'sunset' ? 4 : 14, -110); scene.add(sun); }
  palm(scene, -3.4, 1.8, 6.2, 0.12); palm(scene, -6.5, 4.5, 7.2, 0.06); palm(scene, 4.2, 5.5, 6.6, -0.1); palm(scene, 9, 2, 7.5, -0.15); palm(scene, -11, 0, 6.8, 0.1);
  // bungalow
  const hut = box(4, 2.6, 3.2, texMat(TEX.wood('#b88a5a', '#9a7048'), [2, 2])); hut.position.set(6.5, 1.6, 6.5); scene.add(hut);
  const deck = box(5, 0.25, 4.5, mat('#9a7048')); deck.position.set(6.5, 0.2, 6.2); scene.add(deck);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2, 4), mat('#c8a860', null, { flatShading: true })); roof.rotation.y = Math.PI / 4; roof.position.set(6.5, 3.9, 6.5); roof.scale.z = 0.9; scene.add(roof);
  // lounger + umbrella
  const lg = new THREE.Group(); const s1 = box(0.65, 0.08, 1.4, mat('#f0f0ea')); s1.position.y = 0.32; lg.add(s1); const s2 = box(0.65, 0.08, 0.7, mat('#f0f0ea')); s2.position.set(0, 0.55, -0.8); s2.rotation.x = -0.9; lg.add(s2); place(scene, lg, 2.2, 0, 1.4);
  const um = cyl(0.03, 0.03, 2.4, mat('#ddd'), 6); um.position.set(3.1, 1.2, 1.2); scene.add(um);
  const can = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 8, 1, true), mat('#d84a3a', null, { side: THREE.DoubleSide })); can.position.set(3.1, 2.35, 1.2); scene.add(can);
  const towel = box(0.8, 0.01, 1.6, mat('#3a7ab8')); towel.position.set(-1.2, 0.005, 0.4); towel.rotation.y = 0.2; scene.add(towel);
  return { update(t) { seaT.offset.set(t * 0.01, t * 0.02); foam.position.z = -5.2 + Math.sin(t * 0.8) * 0.25; foam.material.opacity = 0.6 + 0.25 * Math.sin(t * 0.8 + 1); } };
}
