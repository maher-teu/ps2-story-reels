// Poses, keyframes, walk cycle, blinks, talking, head turns, and the camera.
// Everything is a pure function of time t, so any frame can be rendered on its own (deterministic).
import { THREE, clamp, lerp, smooth, DEG, rng, hashStr } from './core.js';
import { POSES } from './poses.js';

export const EASES = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => smooth(t),
  smooth: (t) => t * t * t * (t * (t * 6 - 15) + 10),
};
const ease = (name) => EASES[name || 'inOut'] || EASES.inOut;

// ------------------------------------------------------------------ poses
const JOINTS = ['hipY', 'spine', 'head', 'rArm', 'lArm', 'rElbow', 'lElbow', 'rLeg', 'lLeg', 'rKnee', 'lKnee'];
const ZERO = { hipY: 0, spine: [0, 0, 0], head: [0, 0, 0], rArm: [0, 0, 6], lArm: [0, 0, 6], rElbow: 8, lElbow: 8, rLeg: [0, 0], lLeg: [0, 0], rKnee: 0, lKnee: 0 };

export function poseData(name) {
  const p = POSES[name]; if (!p) throw new Error('unknown pose "' + name + '"');
  const out = { holdArms: !!p.holdArms };
  for (const j of JOINTS) out[j] = p[j] !== undefined ? clone(p[j]) : clone(ZERO[j]);
  return out;
}
function clone(v) { return Array.isArray(v) ? v.slice() : v; }
function mix(a, b, t) {
  const o = { holdArms: t < 0.5 ? a.holdArms : b.holdArms };
  for (const j of JOINTS) o[j] = Array.isArray(a[j]) ? a[j].map((v, i) => lerp(v, b[j][i], t)) : lerp(a[j], b[j], t);
  return o;
}
// pose keys: [{t, pose, dur=0.6, ease}] - at time t start blending into "pose" over dur seconds.
// A key may also carry "over": {joint: value} to tweak single joints of that pose.
export function poseAt(keys, t) {
  const resolve = (k) => { const p = poseData(k.pose); if (k.over) for (const j in k.over) p[j] = clone(k.over[j]); return p; };
  let cur = resolve(keys[0]);
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i]; if (t < k.t) break;
    const d = k.dur ?? 0.6; const u = d > 0 ? clamp((t - k.t) / d, 0, 1) : 1;
    cur = mix(cur, resolve(k), ease(k.ease)(u));
  }
  return cur;
}

export function applyPose(rig, p) {
  const R = (a) => a * DEG;
  rig.body.position.y = p.hipY * (rig.look.scale || 1);
  rig.torso.rotation.set(R(p.spine[0]), R(p.spine[1]), -R(p.spine[2]));
  rig.head.rotation.set(R(p.head[0]), R(p.head[1]), -R(p.head[2]));
  const arms = [[p.rArm, p.rElbow, -1], [p.lArm, p.lElbow, 1]];
  arms.forEach(([a, e, s], i) => { rig.shoulders[i].rotation.set(-R(a[0]), R(a[1]) * s, R(a[2]) * s); rig.elbows[i].rotation.set(-R(e), 0, 0); });
  const legs = [[p.rLeg, p.rKnee, -1], [p.lLeg, p.lKnee, 1]];
  legs.forEach(([l, k, s], i) => { rig.hips[i].rotation.set(-R(l[0]), 0, R(l[1]) * s); rig.knees[i].rotation.set(R(k), 0, 0); });
}

// ------------------------------------------------------------------ generic key tracks
function sampleVec(keys, t, field) {
  if (t <= keys[0].t) return keys[0][field];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (t <= b.t) { const u = ease(b.ease)((t - a.t) / Math.max(1e-6, b.t - a.t)); return a[field].map((v, j) => lerp(v, b[field][j], u)); }
  }
  return keys[keys.length - 1][field];
}
function stepAt(keys, t, field, def) { let v = def; for (const k of keys) if (t >= k.t) v = k[field]; return v; }
function angLerp(a, b, u) { let d = ((b - a + 540) % 360) - 180; return a + d * u; }

// ------------------------------------------------------------------ the actor
// spec comes straight from the episode JSON (see src/episode.js for the full format).
export class Actor {
  constructor(obj, spec, resolveAnchor) {
    this.obj = obj; this.rig = obj.userData.rig; this.spec = spec; this.id = spec.id;
    this.seed = hashStr(spec.id || 'actor');
    const start = resolveAnchor(spec.at || [0, 0, 0]);
    this.basePos = start.pos; this.baseFace = spec.face ?? start.face ?? 0;
    this.moves = (spec.moves || []).map((m) => { const a = resolveAnchor(m.at); return { t: m.t, pos: a.pos, ease: m.ease || 'linear' }; });
    if (this.moves.length && this.moves[0].t > 0) this.moves.unshift({ t: 0, pos: this.basePos });
    if (!this.moves.length) this.moves = [{ t: 0, pos: this.basePos }];
    this.turns = (spec.turns || []).map((k) => ({ t: k.t, face: k.face, ease: k.ease }));
    this.poseKeys = spec.poses && spec.poses.length ? spec.poses.slice().sort((a, b) => a.t - b.t) : [{ t: 0, pose: spec.pose || 'stand' }];
    if (this.poseKeys[0].t > 0) this.poseKeys.unshift({ t: 0, pose: spec.pose || 'stand' });
    this.lookKeys = (spec.look || []).slice().sort((a, b) => a.t - b.t);
    this.exprKeys = spec.expressions || [];
    this.talk = spec.talk || [];
    this.actions = (spec.actions || []).map((a) => (typeof a === 'string' ? { action: a, from: 0, to: 1e9 } : { from: 0, to: 1e9, ...a }));
    this.walkStyle = spec.walk || 'normal';
    const r = rng(this.seed); this.blinkOffset = r() * 3; this.breathOffset = r() * 6;
    // pre-compute path distance for the walk cycle
    this._dist = (t) => this.distanceAt(t);
  }
  posAt(t) { return sampleVec(this.moves, t, 'pos'); }
  distanceAt(t) {
    // integrate path length up to t (cheap: 30 samples per second)
    let d = 0; let prev = this.posAt(0); const step = 1 / 30;
    for (let s = step; s <= t + 1e-9; s += step) { const p = this.posAt(s); d += Math.hypot(p[0] - prev[0], p[2] - prev[2]); prev = p; }
    const p = this.posAt(t); d += Math.hypot(p[0] - prev[0], p[2] - prev[2]);
    return d;
  }
  speedAt(t) { const a = this.posAt(Math.max(0, t - 0.1)), b = this.posAt(t + 0.1); return Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.2; }
  facingAt(t) {
    if (this.turns.length) {
      let f = this.baseFace;
      if (t >= this.turns[0].t) {
        f = this.turns[0].face;
        for (let i = 1; i < this.turns.length; i++) { const k = this.turns[i]; if (t < k.t) break; const d = k.dur ?? 0.8; f = angLerp(f, k.face, ease(k.ease)(clamp((t - k.t) / d, 0, 1))); }
      }
      return f;
    }
    if (this.moves.length > 1) {
      // face the direction of travel; hold the last travel direction when stopped
      let dir = null;
      for (let s = t; s >= 0; s -= 0.1) { const a = this.posAt(Math.max(0, s - 0.15)), b = this.posAt(s + 0.15); const dx = b[0] - a[0], dz = b[2] - a[2]; if (Math.hypot(dx, dz) > 0.02) { dir = Math.atan2(dx, dz) / DEG; break; } }
      if (dir === null) { for (let s = 0; s < 60; s += 0.1) { const a = this.posAt(s), b = this.posAt(s + 0.3); const dx = b[0] - a[0], dz = b[2] - a[2]; if (Math.hypot(dx, dz) > 0.02) { dir = Math.atan2(dx, dz) / DEG; break; } } }
      return this.spec.face !== undefined && this.speedAt(t) < 0.05 && this.spec.faceWhenStopped ? this.spec.face : (dir ?? this.baseFace);
    }
    return this.baseFace;
  }
  update(t) {
    const rig = this.rig, spec = this.spec;
    const p = poseAt(this.poseKeys, t);
    // posture from the age preset (applies on top of every pose)
    const post = rig.look.posture; const sitting = p.hipY < -0.2;
    p.spine[0] += post.spine * (sitting ? 0.7 : 1); p.head[0] += post.head; p.rArm[0] += post.shoulders * 0.3; p.lArm[0] += post.shoulders * 0.3;
    // breathing
    p.spine[0] += Math.sin((t + this.breathOffset) * 1.6) * 0.8;
    // walk cycle, driven by distance travelled so feet never slide
    const speed = this.speedAt(t);
    const amp = clamp(speed / 1.1, 0, 1);
    if (amp > 0.01 && !sitting) {
      const stride = this.walkStyle === 'slow' ? 1.1 : 1.35;
      const ph = this.distanceAt(t) / stride * Math.PI * 2;
      const sw = Math.sin(ph), sw2 = Math.sin(ph + Math.PI);
      p.rLeg[0] += 26 * sw * amp; p.lLeg[0] += 26 * sw2 * amp;
      p.rKnee += 34 * Math.max(0, -Math.cos(ph)) * amp + 6 * amp; p.lKnee += 34 * Math.max(0, Math.cos(ph)) * amp + 6 * amp;
      if (!p.holdArms) { p.rArm[0] += -20 * sw * amp; p.lArm[0] += -20 * sw2 * amp; p.rElbow += 10 * amp; p.lElbow += 10 * amp; }
      p.hipY += -0.025 * Math.abs(Math.cos(ph)) * amp;
      p.spine[0] += 3 * amp; p.spine[1] += 4 * Math.sin(ph) * amp;
    }
    // actions (additive)
    for (const a of this.actions) {
      if (t < a.from || t > a.to) continue;
      const k = smooth((t - a.from) / 0.3) * smooth((a.to - t) / 0.3);
      if (a.action === 'typing') { p.rElbow += 6 * Math.sin(t * 15) * k; p.lElbow += 6 * Math.sin(t * 15 + 2.1) * k; p.rArm[2] += 2 * Math.sin(t * 7) * k; }
      if (a.action === 'nod') p.head[0] += 9 * Math.max(0, Math.sin(t * 7)) * k;
      if (a.action === 'shakeHead') p.head[1] += 14 * Math.sin(t * 8) * k;
      if (a.action === 'wave') { p.rArm[2] += 14 * Math.sin(t * 9) * k; p.rElbow += 10 * Math.sin(t * 9) * k; }
      if (a.action === 'grill') { p.rElbow += 14 * Math.sin(t * 4) * k; p.rArm[1] += 10 * Math.sin(t * 2) * k; }
      if (a.action === 'laugh') { p.spine[0] += 4 * Math.abs(Math.sin(t * 9)) * k; p.head[0] -= 6 * k; }
      if (a.action === 'sigh') { const s = Math.sin(clamp((t - a.from) / Math.max(0.5, a.to - a.from), 0, 1) * Math.PI); p.spine[0] += 6 * s; p.head[0] += 8 * s; p.rArm[0] -= 2 * s; }
      if (a.action === 'fidget') { p.head[1] += 6 * Math.sin(t * 1.3) * k; p.spine[2] += 2 * Math.sin(t * 0.9) * k; }
    }
    this._pose = p;
    applyPose(rig, p);
    // place in the world
    const pos = this.posAt(t);
    this.obj.position.set(pos[0], pos[1] || 0, pos[2]);
    this.obj.rotation.y = this.facingAt(t) * DEG;
    // face: expression, blink, talking
    const ex = stepAt(this.exprKeys, t, 'name', spec.expression || 'neutral');
    const period = 3.4, bt = (t + this.blinkOffset) % period;
    const blink = bt < 0.12 || (Math.floor((t + this.blinkOffset) / period) % 4 === 2 && bt > 0.3 && bt < 0.4);
    let mouth = false;
    for (const w of this.talk) if (t >= w.from && t <= w.to) mouth = Math.sin((t - w.from) * 17 + Math.sin(t * 5) * 2) > 0.1;
    rig.setFace(ex, blink, mouth);
  }
  // head turns are applied after the camera is known (so "at": "camera" works)
  applyLook(t, worldOf, camPos) {
    if (!this.lookKeys.length) return;
    const target = (k) => {
      if (k.yaw !== undefined || k.pitch !== undefined) return [k.yaw || 0, k.pitch || 0];
      const tp = k.at === 'camera' ? camPos : worldOf(k.at);
      if (!tp) return [0, 0];
      const head = new THREE.Vector3(); this.rig.head.getWorldPosition(head);
      const dx = tp.x - head.x, dy = tp.y - head.y, dz = tp.z - head.z;
      const yawW = Math.atan2(dx, dz) / DEG; const body = this.obj.rotation.y / DEG + (this._pose.spine[1] || 0);
      let yaw = ((yawW - body + 540) % 360) - 180; yaw = clamp(yaw, -75, 75);
      const pitch = clamp(-Math.atan2(dy, Math.hypot(dx, dz)) / DEG, -30, 35);
      return [yaw, pitch];
    };
    let cur = [0, 0];
    if (t >= this.lookKeys[0].t) {
      cur = target(this.lookKeys[0]);
      const d0 = this.lookKeys[0].dur ?? 0.5; const u0 = ease('inOut')(clamp((t - this.lookKeys[0].t) / d0, 0, 1)); cur = [cur[0] * u0, cur[1] * u0];
      for (let i = 1; i < this.lookKeys.length; i++) {
        const k = this.lookKeys[i]; if (t < k.t) break;
        const d = k.dur ?? 0.5; const u = ease('inOut')(clamp((t - k.t) / d, 0, 1)); const tg = target(k);
        cur = [lerp(cur[0], tg[0], u), lerp(cur[1], tg[1], u)];
      }
    }
    const h = this.rig.head; h.rotation.y += cur[0] * DEG; h.rotation.x += cur[1] * DEG;
  }
}

// ------------------------------------------------------------------ the camera
// Framing presets: how many metres of the subject are visible vertically, and where we aim.
export const FRAMES = {
  // dy places the face at about one third from the top: clear of the top 10% (Instagram header)
  // and of the captions, which sit in the upper band or just above the bottom 20%.
  extreme:  { h: 0.38, aim: 'head', dy: 0.0 },
  closeup:  { h: 0.62, aim: 'head', dy: -0.06 },
  medium:   { h: 1.15, aim: 'head', dy: -0.2 },
  cowboy:   { h: 1.6,  aim: 'head', dy: -0.3 },
  full:     { h: 2.7,  aim: 'body', dy: 0.3 },
  wide:     { h: 5.5,  aim: 'body', dy: 0.6 },
  establishing: { h: 11, aim: 'body', dy: 2.2 },
};
export const MOVES = ['static', 'pushIn', 'pullOut', 'dollyLeft', 'dollyRight', 'panLeft', 'panRight', 'orbit', 'rise', 'follow'];
const FRAME_ORDER = ['extreme', 'closeup', 'medium', 'cowboy', 'full', 'wide', 'establishing'];

// Camera keys: {t, pos:[x,y,z], look:[x,y,z], fov}
//          or  {t, frame:'medium', target:'me' | ['me','mom'], angle: deg around the subject (0 = in front),
//               height: extra metres up/down, side: metres to slide sideways, pan: deg, tilt: deg, fov}
// A move shorthand {move:'pushIn', target, from:'medium', to:'closeup', angle} expands to keys.
export function expandCamera(cam, duration) {
  if (!cam) return { keys: [{ t: 0, frame: 'full', target: null, angle: 0 }], shake: 0 };
  if (cam.keys) return { keys: cam.keys.slice().sort((a, b) => a.t - b.t), shake: cam.shake || 0 };
  const m = cam.move || 'static'; const base = { target: cam.target, angle: cam.angle || 0, height: cam.height || 0, side: cam.side || 0, fov: cam.fov, frame: cam.frame || 'medium', pan: cam.pan || 0, tilt: cam.tilt || 0 };
  const D = duration, amt = cam.amount;
  const k0 = { t: 0, ...base, ease: cam.ease }, k1 = { t: D, ...base, ease: cam.ease || 'inOut' };
  const step = (f, n) => FRAME_ORDER[clamp(FRAME_ORDER.indexOf(f) + n, 0, FRAME_ORDER.length - 1)];
  switch (m) {
    case 'static': break;
    case 'pushIn': k0.frame = cam.from || base.frame; k1.frame = cam.to || step(k0.frame, -1); break;
    case 'pullOut': k0.frame = cam.from || base.frame; k1.frame = cam.to || step(k0.frame, 1); break;
    case 'dollyLeft': k0.side = base.side + (amt ?? 0.8); k1.side = base.side - (amt ?? 0.8); break;
    case 'dollyRight': k0.side = base.side - (amt ?? 0.8); k1.side = base.side + (amt ?? 0.8); break;
    case 'panLeft': k0.pan = base.pan - (amt ?? 12); k1.pan = base.pan + (amt ?? 12); break;
    case 'panRight': k0.pan = base.pan + (amt ?? 12); k1.pan = base.pan - (amt ?? 12); break;
    case 'orbit': k0.angle = base.angle - (amt ?? 20); k1.angle = base.angle + (amt ?? 20); break;
    case 'rise': k0.height = base.height - (amt ?? 0.5); k1.height = base.height + (amt ?? 0.5); break;
    case 'follow': break;
    default: throw new Error('unknown camera move ' + m);
  }
  return { keys: [k0, k1], shake: cam.shake ?? 0.004 };
}

export function resolveCamKey(k, worldOf, aspect) {
  if (k.pos) return { pos: new THREE.Vector3(...k.pos), look: new THREE.Vector3(...(k.look || [0, 1, 0])), fov: k.fov || 40 };
  const fov = k.fov || 40;
  const F = FRAMES[k.frame || 'medium'];
  const ids = k.target == null ? [] : Array.isArray(k.target) ? k.target : [k.target];
  const subs = ids.map(worldOf).filter(Boolean);
  let aimHead = new THREE.Vector3(0, 1.6, 0), aimBody = new THREE.Vector3(0, 0.9, 0), facing = 0, spread = 0;
  if (subs.length) {
    aimHead = new THREE.Vector3(); aimBody = new THREE.Vector3();
    for (const s of subs) { aimHead.add(s.head); aimBody.add(s.body); }
    aimHead.multiplyScalar(1 / subs.length); aimBody.multiplyScalar(1 / subs.length);
    facing = k.yaw !== undefined ? k.yaw : subs[0].facing;
    for (const s of subs) spread = Math.max(spread, s.head.distanceTo(aimHead) * 2);
  } else if (k.yaw !== undefined) facing = k.yaw;
  const visH = F.h + spread * 1.9 / 1.0;
  const dist = (k.dist || visH / (2 * Math.tan(fov * DEG / 2)));
  const aim = (F.aim === 'head' ? aimHead.clone() : aimBody.clone()); aim.y += F.dy;
  const ang = (facing + (k.angle || 0)) * DEG;
  const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
  const right = new THREE.Vector3(dir.z, 0, -dir.x);
  const pos = aim.clone().addScaledVector(dir, dist).addScaledVector(right, k.side || 0);
  pos.y += (k.height || 0);
  const look = aim.clone().addScaledVector(right, (k.side || 0) * 0.35);
  if (k.pan || k.tilt) {
    const v = look.clone().sub(pos);
    v.applyAxisAngle(new THREE.Vector3(0, 1, 0), (k.pan || 0) * DEG);
    const ax = new THREE.Vector3().crossVectors(v, new THREE.Vector3(0, 1, 0)).normalize();
    v.applyAxisAngle(ax, (k.tilt || 0) * DEG); look.copy(pos).add(v);
  }
  return { pos, look, fov };
}

export function cameraAt(camSpec, t, worldOf, seed = 1) {
  const keys = camSpec.keys;
  let a = keys[0], b = keys[0], u = 0;
  if (t > keys[0].t) {
    for (let i = 1; i < keys.length; i++) { if (t <= keys[i].t || i === keys.length - 1) { a = keys[i - 1]; b = keys[i]; u = clamp((t - a.t) / Math.max(1e-6, b.t - a.t), 0, 1); break; } }
    if (b.cut) u = u >= 1 ? 1 : 0;
  }
  const A = resolveCamKey(a, worldOf), Bk = resolveCamKey(b, worldOf);
  const e = ease(b.ease || 'inOut')(u);
  const pos = A.pos.clone().lerp(Bk.pos, e), look = A.look.clone().lerp(Bk.look, e), fov = lerp(A.fov, Bk.fov, e);
  const sh = camSpec.shake || 0;
  if (sh) { pos.x += sh * (Math.sin(t * 1.3 + seed) + 0.5 * Math.sin(t * 2.9 + seed * 2)); pos.y += sh * (Math.sin(t * 1.7 + seed * 3) + 0.5 * Math.sin(t * 3.7)); }
  return { pos, look, fov };
}
