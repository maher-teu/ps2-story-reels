// A neutral backdrop for character sheets and tests.
import { THREE, mat, skyDome, fog, light, ground } from './_kit.js';
export const meta = {
  name: 'studio', description: 'Plain grey backdrop with soft three-point light. For character sheets and pose tests.',
  options: { backdrop: 'hex colour of the wall (default #6d7378)' },
  anchors: { center: { at: [0, 0, 0], face: 0 }, left: { at: [-0.8, 0, 0], face: 0 }, right: { at: [0.8, 0, 0], face: 0 } },
};
export function build(scene, opts) {
  const bd = opts.backdrop || '#6d7378';
  fog(scene, bd, 30, 80);
  skyDome(scene, bd, bd, bd);
  light(scene, 'indoor', [2, 4, 5], { sky: '#f4f0ea', hemi: 1.35, sunIntensity: 0.9 });
  const rim = new THREE.DirectionalLight('#cfd8ff', 0.5); rim.position.set(-3, 3, -4); scene.add(rim);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat('#5d6266')); fl.rotation.x = -Math.PI / 2; scene.add(fl);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), mat(bd)); wall.position.set(0, 10, -6); scene.add(wall);
  return {};
}
