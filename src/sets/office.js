// Open-plan office: grey cubicles under fluorescent panels, monitors, a wall clock, a grey window.
import { THREE, mat, glow, box, cyl, room, TEX, texMat, chair, desk, place, fog, light, canvasTex } from './_kit.js';
export const meta = {
  name: 'office', description: 'Open-plan office with cubicles under flickering fluorescent panels. Monitors, a wall clock, a window with a grey sky. Coworkers typing.',
  options: { late: 'true = after hours: most lights off, night window, empty desks', crowd: 'true/false coworkers (default true)', clock: 'clock time like "17:58"' },
  cameraTip: 'At deskChair the open side is his left: use camera angle -40 to -120.',
  anchors: {
    deskChair: { at: [0, 0, 0.05], face: 180 }, deskStand: { at: [0, 0, 0.75], face: 180 }, aisle: { at: [-1.7, 0, 2.0], face: 0 },
    aisleFar: { at: [-1.7, 0, -6], face: 0 }, bossDoor: { at: [4.5, 0, -7.2], face: 0 }, window: { at: [-3, 0, -8.6], face: 180 }, clock: { at: [0, 0, -8.5], face: 180 },
  },
};
export function build(scene, opts, kit) {
  const late = !!opts.late;
  fog(scene, late ? '#10141a' : '#b9c4c2', 8, 30);
  light(scene, 'fluorescent', [0, 6, 2], late ? { hemi: 0.45, sunIntensity: 0.1, sky: '#9fb0c8' } : {});
  room(scene, 16, 20, 3.0, { floor: TEX.carpet(), wall: late ? '#5a6068' : '#c8ccc4', ceiling: late ? '#4a5058' : '#dfe2dc', floorRepeat: 8 });
  // ceiling light panels
  const panels = [];
  for (let x = -6; x <= 6; x += 3) for (let z = -8; z <= 6; z += 3.5) {
    const on = !late || (x === 0 && z === -1);
    const p = box(1.2, 0.03, 0.6, on ? glow('#eefff6', 1.1) : mat('#8a9090')); p.position.set(x, 2.98, z); scene.add(p); if (on) panels.push(p);
  }
  if (late) { const pl = new THREE.PointLight('#dff6ee', 1.6, 6, 1.3); pl.position.set(0, 2.6, -0.8); scene.add(pl); }
  // window strip on the back wall
  const wt = canvasTex((g, w, h) => { g.fillStyle = late ? '#0d1424' : '#a8b2b8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { g.fillStyle = late ? '#1a2234' : '#8a949a'; const bh = 20 + (i * 37) % 60; g.fillRect(i * 13, h - bh, 10, bh); if (late) { g.fillStyle = '#ffd890'; for (let k = 0; k < 4; k++) g.fillRect(i * 13 + 3, h - bh + 5 + k * 9, 2, 2); } } }, 128, 64);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), new THREE.MeshBasicMaterial({ map: wt, fog: false })); win.position.set(-1, 1.7, -9.98); scene.add(win);
  // clock
  const [hh, mm] = (opts.clock || (late ? '23:14' : '17:58')).split(':').map(Number);
  const face = cyl(0.3, 0.3, 0.04, mat('#f4f4ee'), 16); face.rotation.x = Math.PI / 2; face.position.set(0, 2.3, -9.95); scene.add(face);
  const hand = (len, ang, w) => { const g = new THREE.Group(); const b = box(w, len, 0.01, mat('#111')); b.position.y = len / 2; g.add(b); g.rotation.z = -ang; g.position.set(0, 2.3, -9.9); scene.add(g); };
  hand(0.16, (hh % 12 + mm / 60) / 12 * Math.PI * 2, 0.03); hand(0.24, mm / 60 * Math.PI * 2, 0.02);
  // cubicle grid. The main desk is at x=0,z=-0.6 (deskChair faces it). Its +X side is left open
  // so the camera can film him from his left (camera angle about -40 to -120).
  const partM = texMat(TEX.panel(), [1, 1]);
  const mon = (x, z, ry) => { const g = new THREE.Group(); const s = box(0.55, 0.36, 0.04, mat('#1d1f24')); s.position.y = 0.98; g.add(s); const sc = box(0.5, 0.31, 0.01, glow(late ? '#5a86c8' : '#9cc4e8', late ? 1.2 : 0.7)); sc.position.set(0, 0.98, 0.025); g.add(sc); const st = box(0.06, 0.2, 0.06, mat('#222')); st.position.y = 0.8; g.add(st); place(scene, g, x, 0, z, ry); };
  const seats = [];
  for (const cx of [-4.5, 0, 4.5]) for (const cz of [-0.6, -4.6]) {
    place(scene, desk(1.6, 0.7, '#c8c0b0'), cx, 0, cz);
    mon(cx, cz - 0.12, 0);
    const back = box(1.8, 1.3, 0.06, partM); back.position.set(cx, 0.65, cz - 0.42); scene.add(back);
    for (const sx of [-1, 1]) { if (cx === 0 && cz === -0.6 && sx === 1) continue; const side = box(0.06, 1.3, 1.2, partM); side.position.set(cx + sx * 0.9, 0.65, cz + 0.15); scene.add(side); }
    place(scene, chair('#2a2e36', true), cx, 0, cz + 0.62, Math.PI);
    if (!(cx === 0 && cz === -0.6)) seats.push([cx, cz + 0.65]);
    const papers = box(0.25, 0.04, 0.3, mat('#f0eee6')); papers.position.set(cx + 0.55, 0.78, cz); scene.add(papers);
  }
  const cooler = cyl(0.16, 0.16, 0.4, mat('#9cc8e8', null, { transparent: true, opacity: 0.8 }), 10); cooler.position.set(6.5, 1.25, -2); scene.add(cooler);
  const base = box(0.35, 1.05, 0.35, mat('#e0e0dc')); base.position.set(6.5, 0.52, -2); scene.add(base);
  const bossWall = box(4, 3, 0.1, mat(late ? '#4a5058' : '#b8bcb4')); bossWall.position.set(5.5, 1.5, -7.8); scene.add(bossWall);
  const bossDoor = box(1.0, 2.1, 0.12, mat('#6a4a32')); bossDoor.position.set(4.5, 1.05, -7.74); scene.add(bossDoor);
  if (opts.crowd !== false && !late) seats.forEach(([x, z], i) => kit.extra({ seed: 'cow' + i, at: [x, 0, z], face: 180, pose: i % 3 === 2 ? 'sitPhone' : 'sitTyping', outfit: i % 2 ? 'shirtTie' : 'polo', actions: i % 3 === 2 ? [] : ['typing'] }));
  return {
    update(t) { panels.forEach((p, i) => { p.material.emissiveIntensity = (i === 3 && Math.sin(t * 23) > 0.6) ? 0.4 : 1.1; }); },
  };
}
