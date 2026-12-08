// Runs an episode JSON in the browser: builds each shot's set and characters, animates them,
// moves the camera, draws the PS2 post pass and the text. window.renderAt(t) draws frame t.
//
// Episode JSON (see CLAUDE.md for the full reference and episodes/demo.json for an example):
// {
//   "id": "ep01", "title": "...", "lead": "<character name>", "final": false,
//   "shots": [{
//     "id": "s1", "set": "campus", "setOptions": {"time": "day"}, "duration": 6,
//     "fadeIn": 0.5, "fadeOut": 0,
//     "characters": [{
//       "id": "me", "character": "<name in characters/>", "age": "18", "outfit": "gown",
//       "expression": "neutral", "at": "anchor:center" | [x,y,z], "face": 0,
//       "pose": "stand", "poses": [{"t": 2, "pose": "lookDown", "dur": 0.6}],
//       "moves": [{"t": 0, "at": [..]}, {"t": 4, "at": "anchor:steps"}], "walk": "normal" | "slow",
//       "turns": [{"t": 3, "face": 90}], "look": [{"t": 1, "at": "camera" | "<id>"} | {"t":1,"yaw":20,"pitch":0}],
//       "expressions": [{"t": 3, "name": "worried"}], "talk": [{"from": 1, "to": 2.5}],
//       "actions": ["typing" | {"action": "nod", "from": 1, "to": 2}], "props": {"rightHand": "diploma", "head": "gradCap"}
//     }],
//     "camera": {"move": "pushIn", "target": "me", "from": "medium", "to": "closeup", "angle": 15}
//            or {"keys": [{"t": 0, "frame": "wide", "target": "me", "angle": -20}, {"t": 6, "pos": [..], "look": [..]}]},
//     "text": [{"t": 0.5, "d": 3, "text": "...", "style": "caption", "pos": "lower"}]
//   }]
// }
import { THREE, setStyle, style, disposeScene, rng, hashStr } from './core.js';
import { person, randomCharacter } from './character.js';
import { Actor, expandCamera, cameraAt } from './anim.js';
import { PROPS } from './props.js';
import { SETS } from './sets/index.js';
import { installCss, renderText, measureText } from './captions.js';

export async function loadJSON(url) { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('cannot load ' + url + ' (' + r.status + ')'); return r.json(); }

export async function loadEpisode(path) {
  const ep = await loadJSON('/' + path);
  const names = new Set();
  for (const s of ep.shots) for (const c of s.characters || []) names.add(c.character);
  const chars = {};
  for (const n of names) chars[n] = await loadJSON(`/characters/${n}.json`);
  let t = 0;
  ep.shots.forEach((s, i) => { s._index = i; s._start = t; t += s.duration; });
  ep._duration = t; ep._chars = chars;
  return ep;
}

function makePost(rt) {
  const S = style(); const P = S.post;
  const m = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, res: { value: new THREE.Vector2(S.render.width, S.render.height) }, levels: { value: P.paletteLevels }, dither: { value: P.dither }, vignette: { value: P.vignette }, contrast: { value: P.contrast }, saturation: { value: P.saturation }, fade: { value: 1 }, soft: { value: S.render.upscale === 'soft' ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 res; uniform float levels, dither, vignette, contrast, saturation, fade, soft; varying vec2 vUv;
      float bayer(vec2 p){ int x=int(mod(p.x,4.0)); int y=int(mod(p.y,4.0)); int i=x+y*4;
        float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return m[i]/16.0-0.5; }
      void main(){
        vec2 px = floor(vUv*res);
        vec2 uv = mix((px+0.5)/res, vUv, soft);
        vec3 c = texture2D(tDiffuse, uv).rgb;
        c = pow(max(c, 0.0), vec3(1.0/2.2));
        c = (c - 0.5) * contrast + 0.5;
        float l = dot(c, vec3(0.299,0.587,0.114)); c = mix(vec3(l), c, saturation);
        c += bayer(px)*dither/levels; c = floor(c*levels+0.5)/levels;
        float v = distance(vUv, vec2(0.5)); c *= 1.0 - vignette*v*v*1.6;
        gl_FragColor = vec4(clamp(c,0.0,1.0)*fade, 1.0); }`,
  });
  const scene = new THREE.Scene(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m));
  return { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mat: m };
}

export class Player {
  constructor(ep, { withRenderer = true, layer } = {}) {
    this.ep = ep; const S = style();
    this.layer = layer;
    this.textItems = [];
    ep.shots.forEach((s) => (s.text || []).forEach((it, k) => this.textItems.push({ ...it, shotStart: s._start, key: `${s.id || s._index}#${k}` })));
    this.cam = new THREE.PerspectiveCamera(S.render.fov, S.render.width / S.render.height, 0.05, 400);
    if (withRenderer) {
      this.renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
      this.renderer.setPixelRatio(1); this.renderer.setSize(S.output.width, S.output.height);
      document.body.prepend(this.renderer.domElement);
      const nearest = S.render.upscale !== 'soft';
      this.rt = new THREE.WebGLRenderTarget(S.render.width, S.render.height, { minFilter: nearest ? THREE.NearestFilter : THREE.LinearFilter, magFilter: nearest ? THREE.NearestFilter : THREE.LinearFilter });
      this.post = makePost(this.rt);
    }
    this.current = null;
  }
  shotAt(t) { const sh = this.ep.shots; for (const s of sh) if (t < s._start + s.duration) return s; return sh[sh.length - 1]; }

  build(shot) {
    if (this.current && this.current.shot === shot) return this.current;
    if (this.current) disposeScene(this.current.scene);
    const scene = new THREE.Scene();
    const set = SETS[shot.set]; if (!set) throw new Error(`shot ${shot.id}: unknown set "${shot.set}"`);
    const actors = [];
    const anchor = (a) => {
      if (Array.isArray(a)) return { pos: a, face: undefined };
      if (typeof a === 'string' && a.startsWith('anchor:')) { const n = a.slice(7); const A = set.meta.anchors[n]; if (!A) throw new Error(`shot ${shot.id}: set "${shot.set}" has no anchor "${n}"`); return { pos: A.at, face: A.face }; }
      throw new Error('bad position ' + JSON.stringify(a));
    };
    const attachProps = (obj, props) => { for (const [pt, name] of Object.entries(props || {})) { const f = PROPS[name]; if (!f) throw new Error('unknown prop ' + name); const a = obj.userData.rig.attach[pt]; if (!a) throw new Error('unknown attach point ' + pt); a.add(f()); } };
    let extraN = 0;
    const kit = {
      rng: rng('set:' + shot.set + (shot.id || '')),
      extra: (spec) => {
        const def = randomCharacter(spec.seed || ('x' + extraN++), { outfit: spec.outfit, colors: spec.colors, sex: spec.sex });
        const obj = person(def, { expression: spec.expression || 'neutral' });
        attachProps(obj, spec.props);
        scene.add(obj); actors.push(new Actor(obj, { id: 'extra:' + (spec.seed || extraN), ...spec }, anchor));
      },
    };
    const setRt = set.build(scene, shot.setOptions || {}, kit) || {};
    // a soft light from the camera keeps faces readable in every set (strength set in the style file)
    const fillK = style().shading.cameraFill || 0;
    let fill = null; if (fillK > 0) { fill = new THREE.DirectionalLight('#ffffff', fillK); scene.add(fill, fill.target); }
    const cast = {};
    for (const c of shot.characters || []) {
      const def = this.ep._chars[c.character];
      const obj = person(def, { age: c.age, outfit: c.outfit, expression: c.expression });
      attachProps(obj, c.props);
      scene.add(obj);
      const a = new Actor(obj, c, anchor); actors.push(a); cast[c.id] = a;
    }
    const camSpec = expandCamera(shot.camera, shot.duration);
    this.current = { shot, scene, set: setRt, actors, cast, camSpec, fill };
    return this.current;
  }

  worldOf(cur) {
    return (id) => {
      const a = cur.cast[id]; if (!a) return null;
      const head = new THREE.Vector3(); a.rig.skull.getWorldPosition(head);
      const feet = a.obj.position.clone();
      return { head, body: feet.clone().lerp(head, 0.5), feet, facing: a.obj.rotation.y * 180 / Math.PI };
    };
  }

  pose(t) {
    const shot = this.shotAt(t); const cur = this.build(shot); const tl = Math.max(0, t - shot._start);
    if (cur.set.update) cur.set.update(tl);
    for (const a of cur.actors) a.update(tl);
    cur.scene.updateMatrixWorld(true);
    const w = this.worldOf(cur);
    const c = cameraAt(cur.camSpec, tl, w, hashStr(shot.id || 's'));
    this.cam.position.copy(c.pos); this.cam.fov = c.fov; this.cam.updateProjectionMatrix(); this.cam.lookAt(c.look);
    if (cur.fill) { cur.fill.position.copy(c.pos).add(new THREE.Vector3(0, 0.6, 0)); cur.fill.target.position.copy(c.look); }
    for (const a of cur.actors) a.applyLook(tl, (id) => { const o = w(id); return o && o.head; }, this.cam.position);
    cur.scene.updateMatrixWorld(true); this.cam.updateMatrixWorld(true);
    let fade = 1;
    if (shot.fadeIn) fade = Math.min(fade, tl / shot.fadeIn);
    if (shot.fadeOut) fade = Math.min(fade, (shot.duration - tl) / shot.fadeOut);
    return { cur, shot, tl, fade: Math.max(0, Math.min(1, fade)) };
  }

  renderAt(t) {
    const { cur, fade } = this.pose(t);
    const r = this.renderer;
    r.setRenderTarget(this.rt); r.render(cur.scene, this.cam);
    this.post.mat.uniforms.fade.value = fade;
    r.setRenderTarget(null); r.render(this.post.scene, this.post.cam);
    if (this.layer) { renderText(this.layer, this.textItems, t, style()); this.layer.style.opacity = fade < 1 ? Math.max(fade, 0).toFixed(3) : '1'; }
  }

  // check.js uses this: where each character's face lands on screen, and where the text sits.
  probe(samplesPerShot = 3) {
    const out = [];
    const S = style();
    for (const shot of this.ep.shots) {
      for (let k = 0; k < samplesPerShot; k++) {
        const tl = Math.min(shot.duration - 0.05, Math.max(0.05, shot.duration * (k + 0.5) / samplesPerShot));
        const t = shot._start + tl;
        const { cur } = this.pose(t);
        renderText(this.layer, this.textItems, t, S);
        const text = measureText(this.layer);
        const chars = [];
        for (const [id, a] of Object.entries(cur.cast)) {
          const head = new THREE.Vector3(); a.rig.skull.getWorldPosition(head);
          const toScr = (v) => { const p = v.clone().project(this.cam); return { x: (p.x + 1) / 2 * S.output.width, y: (1 - p.y) / 2 * S.output.height, z: p.z }; };
          const c = toScr(head);
          const up = new THREE.Vector3(0, 1, 0);
          const top = toScr(head.clone().addScaledVector(up, 0.15)), bot = toScr(head.clone().addScaledVector(up, -0.15));
          const half = Math.abs(bot.y - top.y) / 2;
          const camDir = new THREE.Vector3(); this.cam.getWorldDirection(camDir);
          const inFront = head.clone().sub(this.cam.position).dot(camDir) > 0;
          const feet = toScr(a.obj.position);
          chars.push({ id, character: a.spec.character, inFront, x: c.x, y: c.y, half, feetY: feet.y, dist: head.distanceTo(this.cam.position) });
        }
        out.push({ shot: shot.id || String(shot._index), t: +t.toFixed(2), tl: +tl.toFixed(2), chars, text });
      }
    }
    return out;
  }
}

export async function boot() {
  const Q = new URLSearchParams(location.search);
  const mode = Q.get('mode') || 'render';
  setStyle(await loadJSON('/style/ps2.json'));
  installCss(style());
  await Promise.all([document.fonts.load(`800 40px ${style().captions.font}`), document.fonts.load(`600 40px ${style().captions.font}`)]);
  const layer = document.getElementById('layer');
  const ep = await loadEpisode(Q.get('ep'));
  const player = new Player(ep, { withRenderer: mode === 'render', layer });
  window.EP = { duration: ep._duration, fps: style().output.fps, shots: ep.shots.map((s) => ({ id: s.id, start: s._start, duration: s.duration })) };
  window.renderAt = (t) => { player.renderAt(t); return true; };
  window.probe = () => player.probe();
  window.textAt = (t) => { renderText(layer, player.textItems, t, style()); return measureText(layer); };
  if (mode === 'render') player.renderAt(+(Q.get('t') || 0));
  window.READY = true;
}
