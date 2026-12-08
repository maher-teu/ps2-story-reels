// On-screen text, drawn as crisp HTML over the 3D frame (not dithered), and kept inside the
// Instagram Reels safe area: never in the top 10% or the bottom 20%, and away from the sides.
//
// Text item: {t, d, text, style, pos, speaker, kicker, reveal}
//   t, d     start (seconds into the shot) and duration
//   style    caption | subtitle | title | hook
//   pos      upper | middle | lower   (default: caption/subtitle lower, title middle, hook middle)
//   speaker  subtitle only: name shown before the line ("DAD")
//   kicker   title/hook only: small line above ("EPISODE 1", "NEXT EPISODE")
//   reveal   "words" to pop the words in one by one
export const TEXT_STYLES = ['caption', 'subtitle', 'title', 'hook'];
export const TEXT_POS = ['upper', 'middle', 'lower'];

export function safeBox(style) {
  const O = style.output, S = style.captions.safe;
  return { left: Math.round(O.width * S.side), right: Math.round(O.width * (1 - S.side)), top: Math.round(O.height * S.top), bottom: Math.round(O.height * (1 - S.bottom)) };
}

export function installCss(style) {
  const C = style.captions, O = style.output, sb = safeBox(style);
  const css = `
  #layer{position:absolute;left:0;top:0;width:${O.width}px;height:${O.height}px;pointer-events:none;font-family:'${C.font}',sans-serif;}
  .zone{position:absolute;left:${sb.left}px;width:${sb.right - sb.left}px;display:flex;flex-direction:column;align-items:center;gap:22px;}
  .zone.upper{top:${sb.top + 40}px;}
  .zone.middle{top:${Math.round(O.height * 0.42)}px;transform:translateY(-50%);}
  .zone.lower{bottom:${O.height - sb.bottom + 40}px;}
  .tx{max-width:${C.maxWidth}px;text-align:center;color:${C.color};line-height:1.12;letter-spacing:-0.01em;text-wrap:balance;}
  .tx.caption{font-weight:${C.weights.caption};font-size:${C.sizes.caption}px;text-shadow:0 0 3px rgba(0,0,0,.9),0 3px 0 rgba(0,0,0,.75),0 6px 18px rgba(0,0,0,.55);}
  .tx.subtitle{font-weight:${C.weights.subtitle};font-size:${C.sizes.subtitle}px;background:rgba(8,8,10,.62);padding:14px 26px;border-radius:14px;}
  .tx.subtitle b{color:${C.accent};font-weight:${C.weights.title};margin-right:12px;letter-spacing:.04em;font-size:.82em;}
  .tx.title{font-weight:${C.weights.title};font-size:${C.sizes.title}px;text-shadow:0 0 3px rgba(0,0,0,.9),0 4px 0 rgba(0,0,0,.7),0 8px 24px rgba(0,0,0,.55);}
  .tx.hook{font-weight:${C.weights.hook};font-size:${C.sizes.hook}px;text-shadow:0 0 3px rgba(0,0,0,.9),0 3px 0 rgba(0,0,0,.75),0 6px 18px rgba(0,0,0,.55);}
  .kick{display:block;font-weight:${C.weights.kicker};font-size:${C.sizes.kicker}px;letter-spacing:.22em;color:${C.accent};margin-bottom:14px;text-transform:uppercase;}
  .w{opacity:1}.w.off{opacity:0}
  `;
  const el = document.createElement('style'); el.textContent = css; document.head.appendChild(el);
}

const defPos = (s) => (s === 'title' || s === 'hook' ? 'middle' : 'lower');

// items: [{...item, shotStart}] for the whole episode; t: global time.
export function renderText(layer, items, t, style) {
  const fade = style.captions.fade;
  layer.innerHTML = '';
  const zones = {};
  for (const it of items) {
    const t0 = it.shotStart + it.t, t1 = t0 + it.d;
    if (t < t0 || t > t1) continue;
    const a = Math.min(1, (t - t0) / fade, (t1 - t) / fade);
    const pos = it.pos || defPos(it.style);
    if (!zones[pos]) { zones[pos] = document.createElement('div'); zones[pos].className = 'zone ' + pos; layer.appendChild(zones[pos]); }
    const el = document.createElement('div'); el.className = 'tx ' + (it.style || 'caption'); el.style.opacity = a.toFixed(3);
    el.dataset.id = it.key;
    if (it.kicker && (it.style === 'title' || it.style === 'hook')) { const k = document.createElement('span'); k.className = 'kick'; k.textContent = it.kicker; el.appendChild(k); }
    if (it.speaker && it.style === 'subtitle') { const b = document.createElement('b'); b.textContent = it.speaker.toUpperCase(); el.appendChild(b); }
    const words = String(it.text).split(' ');
    const shown = it.reveal === 'words' ? Math.floor((t - t0) / Math.min(0.28, (it.d * 0.6) / words.length)) + 1 : words.length;
    words.forEach((w, i) => { const s = document.createElement('span'); s.className = 'w' + (i < shown ? '' : ' off'); s.textContent = (i ? ' ' : '') + w; el.appendChild(s); });
    zones[pos].appendChild(el);
  }
}

export function measureText(layer) {
  // union of the box and every word's real extent, so an overflowing long word is caught too
  return [...layer.querySelectorAll('.tx')].map((el) => {
    const r = el.getBoundingClientRect(); const u = { id: el.dataset.id, left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (const sp of el.querySelectorAll('span')) for (const q of sp.getClientRects()) { u.left = Math.min(u.left, q.left); u.right = Math.max(u.right, q.right); u.top = Math.min(u.top, q.top); u.bottom = Math.max(u.bottom, q.bottom); }
    return u;
  });
}
