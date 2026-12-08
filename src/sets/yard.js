// Island home yard at sunset: long dinner table, BBQ grill with smoke, string lights, palms, the sea.
import { THREE, mat, glow, box, cyl, skyDome, fog, light, TEX, texMat, place, palm, chair } from './_kit.js';
export const meta = {
  name: 'yard', description: 'Back yard of an island house at sunset. A long dinner table with food, a smoking BBQ grill, string lights, palms, the sea behind.',
  options: { time: 'sunset | dusk', table: 'true/false set table with food (default true)' },
  anchors: {
    grill: { at: [0.95, 0, 0.2], face: -14 }, grillSide: { at: [1.75, 0, 0.75], face: -100 },
    seatA: { at: [-1.6, 0, -2.5], face: 0 }, seatB: { at: [-0.6, 0, -2.5], face: 0 }, seatC: { at: [0.4, 0, -2.5], face: 0 },
    seatNearA: { at: [-1.6, 0, -1.3], face: 180 }, seatNearB: { at: [-0.6, 0, -1.3], face: 180 },
    lawn: { at: [0, 0, 1.2], face: 0 }, lawnLeft: { at: [-1.6, 0, 0.6], face: 20 }, house: { at: [4, 0, -3.5], face: 220 },
  },
};
export function build(scene, opts) {
  const dusk = opts.time === 'dusk';
  skyDome(scene, dusk ? '#1c1c4a' : '#3c3b7a', dusk ? '#a0506a' : '#f08a4b', dusk ? '#e08a6a' : '#ffd08a');
  fog(scene, dusk ? '#6a4a6a' : '#f2a46a', 18, 90);
  light(scene, 'sunset', [-8, 3, -10], dusk ? { hemi: 0.9, sunIntensity: 0.6 } : {});
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(4, 16), new THREE.MeshBasicMaterial({ color: '#ffe3a0', fog: false })); sunDisc.position.set(-14, dusk ? 0.5 : 4, -90); scene.add(sunDisc);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 200, 2, 2), mat('#3b5f8a', null, { emissive: '#2a2040', emissiveIntensity: 0.4 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.3, -110); scene.add(sea);
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), texMat(TEX.grass(), [16, 8])); yard.rotation.x = -Math.PI / 2; yard.position.z = -5; scene.add(yard);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(300, 20), mat('#e2c08a')); sand.rotation.x = -Math.PI / 2; sand.position.set(0, -0.1, -29); scene.add(sand);
  palm(scene, -2.6, -5, 6.2, 0.1); palm(scene, 3.2, -6.5, 7.2, -0.12); palm(scene, -6, -12, 8, 0.05); palm(scene, 6, -12, 6, -0.06);
  const house = box(9, 3.4, 6, texMat(TEX.plaster(), [2, 1])); house.position.set(7.5, 1.7, -6); house.rotation.y = -0.4; scene.add(house);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 2.2, 4), mat('#8a4a2c', null, { flatShading: true })); roof.position.set(7.5, 4.5, -6); roof.rotation.y = -0.4 + Math.PI / 4; roof.scale.set(1, 1, 0.75); scene.add(roof);
  for (const dx of [-2.5, 0, 2.5]) { const win = box(1.2, 1.1, 0.1, glow('#ffcf7a', 0.9)); win.position.set(7.5 + dx * Math.cos(0.4) - 3.02 * Math.sin(0.4), 1.9, -6 + dx * Math.sin(0.4) + 3.02 * Math.cos(0.4)); win.rotation.y = -0.4; scene.add(win); }
  // table
  const table = box(3.4, 0.08, 1.0, texMat(TEX.wood(), [2, 1])); table.position.set(-0.6, 0.76, -1.9); scene.add(table);
  for (const [x, z] of [[-2.1, -2.3], [0.9, -2.3], [-2.1, -1.5], [0.9, -1.5]]) { const lg = box(0.08, 0.74, 0.08, mat('#5a3b22')); lg.position.set(x, 0.37, z); scene.add(lg); }
  if (opts.table !== false) {
    const cloth = box(3.5, 0.02, 1.05, mat('#f4efe6')); cloth.position.set(-0.6, 0.81, -1.9); scene.add(cloth);
    const foods = ['#c2662d', '#e8b04a', '#6aa84f', '#b83b2e', '#f2d49b', '#d9822b'];
    for (let i = 0; i < 6; i++) { const pl = cyl(0.15, 0.15, 0.025, mat('#ffffff'), 12); pl.position.set(-2 + i * 0.55, 0.835, -1.9 + (i % 2 ? 0.22 : -0.22)); scene.add(pl); const fd = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 0), mat(foods[i], null, { flatShading: true })); fd.position.set(pl.position.x, 0.88, pl.position.z); fd.scale.y = 0.6; scene.add(fd); }
    for (let i = 0; i < 4; i++) { const gl = cyl(0.03, 0.025, 0.1, mat('#e8c070', null, { transparent: true, opacity: 0.85 }), 8); gl.position.set(-1.8 + i * 0.9, 0.87, -1.65); scene.add(gl); }
    for (let i = 0; i < 3; i++) { const c = cyl(0.025, 0.025, 0.14, mat('#f4f0e0'), 6); c.position.set(-1.5 + i * 0.9, 0.89, -1.9); scene.add(c); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffd080' })); fl.position.set(-1.5 + i * 0.9, 0.98, -1.9); scene.add(fl); }
  }
  for (const x of [-1.6, -0.6, 0.4]) { place(scene, chair('#7a5232'), x, 0, -2.6, 0); place(scene, chair('#7a5232'), x, 0, -1.2, Math.PI); }
  // grill + smoke
  const GX = 0.95, GZ = 0.75;
  const grill = box(0.9, 0.5, 0.55, mat('#232323')); grill.position.set(GX, 0.75, GZ); scene.add(grill);
  for (const x of [-0.35, 0.35]) { const lg = box(0.06, 0.5, 0.06, mat('#232323')); lg.position.set(GX + x, 0.25, GZ); scene.add(lg); }
  const coals = box(0.8, 0.04, 0.45, glow('#ff5a1f', 1.2)); coals.position.set(GX, 1.01, GZ); scene.add(coals);
  for (let i = 0; i < 4; i++) { const m = box(0.14, 0.03, 0.08, mat('#6a2a18')); m.position.set(GX - 0.25 + i * 0.17, 1.05, GZ + (i % 2 ? 0.08 : -0.08)); scene.add(m); }
  const smoke = [];
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + i * 0.02, 0), new THREE.MeshLambertMaterial({ color: '#d8d0c8', transparent: true, opacity: 0.35 - i * 0.04, flatShading: true, depthWrite: false })); scene.add(s); smoke.push(s); }
  const bulbs = [];
  for (let i = 0; i < 14; i++) { const x = -4 + i * 0.75; const y = 2.7 - Math.sin(i / 13 * Math.PI) * 0.5; const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffe6a6' })); b.position.set(x, y, -2.6); scene.add(b); bulbs.push(b); }
  const wire = box(10.5, 0.01, 0.01, mat('#222')); wire.position.set(0.9, 2.55, -2.6); scene.add(wire);
  for (const x of [-4.2, 6]) { const p = cyl(0.05, 0.05, 2.8, mat('#5a3b22'), 6); p.position.set(x, 1.4, -2.6); scene.add(p); }
  const lamp = new THREE.PointLight('#ffb35c', 2.2, 8); lamp.position.set(0.2, 2.4, 0.5); scene.add(lamp);
  const lamp2 = new THREE.PointLight('#ffb35c', 1.4, 6); lamp2.position.set(-1.0, 2.3, -1.9); scene.add(lamp2);
  return {
    update(t) {
      smoke.forEach((s, i) => { const k = ((t * 0.35 + i / 7) % 1); s.position.set(GX + 0.3 + k * 1.3 + Math.sin(k * 6 + i) * 0.1, 1.1 + k * 1.3, GZ - 0.1 - k * 0.9); s.scale.setScalar(0.5 + k); s.material.opacity = 0.28 * (1 - k); });
      bulbs.forEach((b, i) => b.material.color.set((Math.floor(t * 2) + i) % 5 === 0 ? '#fff4d0' : '#ffd27a'));
    },
  };
}
