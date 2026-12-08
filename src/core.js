// Shared helpers for the engine. Everything visual reads STYLE (style/ps2.json).
import * as THREE from 'three';
export { THREE };

export const STYLE = { current: null };
export function setStyle(s) { STYLE.current = s; }
export function style() {
  if (!STYLE.current) throw new Error('style not loaded (style/ps2.json)');
  return STYLE.current;
}

// ---------- deterministic randomness (never use Math.random in the engine) ----------
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed) {
  let a = (typeof seed === 'string' ? hashStr(seed) : seed) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const DEG = Math.PI / 180;

// ---------- textures and materials ----------
export function canvas(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}
export function canvasTex(draw, w, h, opts = {}) {
  const S = style().textures;
  w = w || S.world; h = h || w;
  const c = canvas(w, h); const g = c.getContext('2d');
  draw(g, w, h);
  return texFromCanvas(c, opts);
}
export function texFromCanvas(c, opts = {}) {
  const t = new THREE.CanvasTexture(c);
  const nearest = style().textures.filter === 'nearest';
  t.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  t.minFilter = nearest ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
  return t;
}
export function mat(color, map, extra = {}) {
  return new THREE.MeshLambertMaterial({ color: color || '#ffffff', map: map || null, ...extra });
}
export function glow(color, intensity = 1, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: intensity, ...extra });
}
export function basic(color, extra = {}) { return new THREE.MeshBasicMaterial({ color, ...extra }); }

// ---------- geometry helpers ----------
export function box(w, h, d, m) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); }
export function cyl(rt, rb, h, m, seg = 10, open = false) {
  return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), m);
}
export function ball(r, m, w = 10, h = 8) { return new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m); }
export function at(o, x, y, z) { o.position.set(x, y, z); return o; }
export function add(parent, ...objs) { for (const o of objs) parent.add(o); return objs[0]; }

export function skyDome(scene, top, mid, bottom, radius = 150) {
  const g = new THREE.SphereGeometry(radius, 16, 12);
  const col = []; const c1 = new THREE.Color(top), c2 = new THREE.Color(mid), c3 = new THREE.Color(bottom);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / radius;
    const c = y > 0.12 ? c2.clone().lerp(c1, Math.min(1, (y - 0.12) / 0.6)) : c3.clone().lerp(c2, Math.max(0, (y + 0.1) / 0.22));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10; scene.add(m); return m;
}

// Fog distances are scaled by the style so the whole series shares one feel.
export function fog(scene, color, near, far) {
  const f = style().fog;
  scene.fog = new THREE.Fog(color, near * f.nearScale, far * f.farScale);
  scene.background = new THREE.Color(color);
}

// Lighting presets come from style/ps2.json -> lighting.
export function light(scene, preset, sunPos = [-3, 6, 5], over = {}) {
  const L = { ...style().lighting[preset], ...over };
  if (!L) throw new Error('unknown lighting preset ' + preset);
  scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.hemi));
  const sun = new THREE.DirectionalLight(L.sun, L.sunIntensity);
  sun.position.set(...sunPos); scene.add(sun);
  return sun;
}

let _blob;
export function blobShadow(r = 0.32, strength = 0.45) {
  if (!_blob) {
    const c = canvas(64, 64); const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    _blob = new THREE.CanvasTexture(c); _blob.userData.keep = true;
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2),
    new THREE.MeshBasicMaterial({ map: _blob, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1;
  return m;
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      for (const k of ['map', 'emissiveMap']) if (m[k] && !m[k].userData.keep) m[k].dispose();
      m.dispose();
    }
  });
}
