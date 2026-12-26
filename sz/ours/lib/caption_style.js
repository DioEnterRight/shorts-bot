// lib/caption_style.js: the film's own caption style (1f5). The pack's caption layer (core/captions.js) is never edited; this module draws the SAME word
// groups at the same moments with the numbers of one option of sz/ours/variety/caption.json, which the episode holds in variety/caption.json:
//   { size: 66-84 px, y: .66-.74 of the height, weight: 600-900, pop: scale | rise | fade | drop | none, key: none | accent | bigger | underline, accent: "#rrggbb" | null }
// Hand the film's api through it at the very end of build(ctx); romanCaptions(L) of a Hindi film stays first in build and works as before:
//   import { captionStyle } from './lib/caption_style.js';   …   return captionStyle(ctx, L, { dur, update, camAt, … });
// Without variety/caption.json the api comes back untouched and the pack draws its own captions. (tools/render.mjs reports any missing file as a page error,
// so a film that calls this keeps its caption.json; the option pack_white has the pack's numbers and draws the pack's picture.) nocap=1 hides these captions too.
// Pure function of the time: the same t gives the same picture in any order. Everything stays inside 62-76 % of the height and 110 px from the sides.
const SMALL = new Set('a an the in on of to at by for with and or but so is are was his her its he she it they that this then just one'.split(' '));   // the pack's list: it decides the groups
const POPS = { scale: .066, rise: .1, drop: .1, fade: .133, none: 0 }, KEYS = ['none', 'accent', 'bigger', 'underline'];                          // seconds until a word stands still
const TOP = .62, LOW = .76, SIDE = 110, BIG = 1.22, FONT = 'CapFont';
const clean = s => s.replace(/["“”]/g, ''), bare = s => clean(s).toLowerCase().replace(/[^\p{L}\p{M}\p{N}']/gu, '');

// ── the words ── the grouping is the pack's, word for word (core/captions.js groups()); each group also knows its key word
export function groupsOf(W) {
  const out = [], small = x => SMALL.has(clean(x).toLowerCase().replace(/[^a-z']/g, '')), keys = keyWords(W);
  for (let i = 0; i < W.length; i++) {
    const a = W[i], b = W[i + 1], ws = [clean(a.w)]; let t1 = a.t1, key = keys.has(i) ? 0 : -1;
    if (b && b.line === a.line && !/[.,!?…:;।]$/.test(a.w) && (ws[0] + clean(b.w)).length <= 11 && b.t0 - a.t1 < .12 && (small(a.w) || !small(b.w))) { ws.push(clean(b.w)); t1 = b.t1; i++; if (keys.has(i)) key = 1; }
    out.push({ t0: a.t0, t1, txt: ws.join(' '), ws, key });
  }
  for (let k = 0; k < out.length; k++) { const n = out[k + 1]; out[k].end = n && n.t0 - out[k].t1 <= .3 ? n.t0 : out[k].t1 + .15; }
  return out;
}
// ONE key word per spoken line: its big number (the last one) if it has one, else the last word that carries meaning (a sentence puts its weight at the end).
const NUMBER = /^(?:\d[\d.,]*|hundreds?|thousands?|millions?|billions?|sau|saikdon|hazaa?r|hazaaron|laakh|lakh|crore|karod)$/;
const PLAIN = new Set(('him them their there here you your we our us i me my not no nobody did do does done had has have been be were would could can will from into out up down off over under again all every any some more most than as if when '
  + 'who what which how where after before while went came got made said told took put gave even ever still now too very own back around away well another himself themselves wore say '
  + 'ka ki ke ko se ne mein par aur ya to toh hi bhi na nahin nahi mat woh wo yeh ye ve usne uska uski uske use us unhein unhone unhonne usi usmein is iska ek koi kisi kuch jo jab tab phir ab bas sab apna apne apni saath liye waale waala waali tak '
  + 'hai hain tha thi the thin ho hota hone gaya gayi gaye diya di diye liya li kiya kar karta karte karna kaha raha rahi rahe aaya aaye laga lage lagi le lekar de padi nikal chhod jaata jaate jaaye aane khaata khaate bole chala chale baad pehle neeche hua hui hue sakta sakte sakti dete deta deti lagta lagte lagti aa paas mila mili mile bana bani ban').split(' '));
export function keyWords(W) {
  const best = new Map();   // line -> [rank, index]
  W.forEach((w, i) => { const x = bare(w.w), rank = NUMBER.test(x) ? 3 : !SMALL.has(x) && !PLAIN.has(x) && x.length > 2 ? 2 : x ? 1 : 0; if (rank && rank >= (best.get(w.line)?.[0] ?? 0)) best.set(w.line, [rank, i]); });
  return new Set([...best.values()].filter(b => b[0] > 1).map(b => b[1]));
}
export function checkStyle(p) {
  const bad = [];
  if (!(p.size >= 66 && p.size <= 84)) bad.push(`size ${p.size}`);
  if (!(p.y >= .66 && p.y <= .74)) bad.push(`y ${p.y}`);
  if (!(p.weight >= 600 && p.weight <= 900)) bad.push(`weight ${p.weight}`);
  if (!(p.pop in POPS)) bad.push(`pop ${p.pop}`);
  if (!KEYS.includes(p.key)) bad.push(`key ${p.key}`);
  if (p.accent != null && !/^#[0-9a-f]{6}$/i.test(p.accent)) bad.push(`accent ${p.accent}`);
  if (p.key === 'accent' && !p.accent) bad.push('key "accent" without an accent colour');
  if (bad.length) throw new Error(`variety/caption.json is outside the limits: ${bad.join(', ')} (python -m pipeline.variety check caption)`);
  return p;
}

// ── the picture ── how the group stands at time t: scale, shift (px) and opacity of its way in
export function motion(pop, dt) {
  const D = POPS[pop], k = D ? Math.min(1, dt / D) : 1, e = 1 - (1 - k) ** 2;
  return { sc: pop === 'scale' ? 1 + (1 - k) * .16 : 1, dy: pop === 'rise' ? (1 - e) * 30 : pop === 'drop' ? -(1 - e) * 40 : 0, a: pop === 'fade' ? .3 + .7 * k : 1 };
}
export function drawGroup(g, W, H, p, q, t) {
  const keyed = p.key !== 'none' && q.key >= 0, big = keyed && p.key === 'bigger' ? BIG : 1, line = p.size * 15 / 74, font = s => `${p.weight} ${s}px ${FONT}`;
  const { sc, dy, a } = motion(p.pop, t - q.t0);
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = font(p.size);
  const ws = keyed ? q.ws : [q.txt], size = i => (keyed && i === q.key ? p.size * big : p.size), gap = keyed && ws.length > 1 ? g.measureText(' ').width : 0;
  const wide = ws.map((w, i) => { g.font = font(size(i)); return g.measureText(w).width; }), all = wide.reduce((x, y) => x + y, 0) + gap, fit = Math.min(1, (W - 2 * SIDE - line) / (all * sc));
  // half heights around the middle of the line, outline included: capitals go up about .37 of the size, a "g" goes down about .36, an underline .59
  const up = (.38 * p.size * big + line / 2) * sc * fit, low = ((keyed && p.key === 'underline' ? .59 : .37) * p.size + line / 2) * sc * fit;
  const y = Math.min(H * LOW - low, Math.max(H * TOP + up, H * p.y + dy));
  g.translate(W / 2, y); g.scale(sc * fit, sc * fit); g.globalAlpha = a; g.font = font(p.size);
  const dark = f => { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 10; g.shadowOffsetY = 5; g.strokeStyle = '#0b0b0d'; g.lineWidth = line; f(); g.shadowColor = 'transparent'; };
  if (!keyed) { dark(() => g.strokeText(q.txt, 0, 0)); g.fillStyle = '#fff'; g.fillText(q.txt, 0, 0); g.restore(); return; }
  let x = -all / 2; const at = wide.map(w => { const c = x + w / 2; x += w + gap; return c; }), base = i => (p.size - size(i)) * .3585;   // a bigger word stands on the same baseline (Montserrat: the middle lies .3585 of the size above it)
  const tone = p.accent || '#ffffff', under = p.key === 'underline', w0 = wide[q.key] - p.size * .04, h0 = p.size * .15;
  const bar = m => { g.beginPath(); g.roundRect(at[q.key] - w0 / 2 - m, p.size * .44 - m, w0 + 2 * m, h0 + 2 * m, h0 / 2 + m); g.fill(); };   // m = the dark rim around it
  if (under) { g.fillStyle = '#0b0b0d'; bar(line * .42); }
  dark(() => ws.forEach((w, i) => { g.font = font(size(i)); g.strokeText(w, at[i], base(i)); }));
  if (under) { g.fillStyle = tone; bar(0); }
  ws.forEach((w, i) => { g.font = font(size(i)); g.fillStyle = i === q.key && !under ? tone : '#fff'; g.fillText(w, at[i], base(i)); });
  g.restore();
}
export const activeAt = (G, t) => { let cur = null; for (const q of G) { if (t < q.t0) break; if (t < q.end) cur = q; } return cur; };
export async function makeCaptions(W, H, L, p) {
  checkStyle(p);
  try { const f = new FontFace(FONT, `url(${(L.WORDS || []).some(w => /[ऀ-ॿ]/.test(w.w)) ? 'sets/Poppins-ExtraBold.ttf' : 'core/Montserrat.ttf'})`, { weight: '100 900' }); await f.load(); document.fonts.add(f); }
  catch (e) { console.warn('caption font core/Montserrat.ttf missing (org-setup downloads it); using a fallback'); }
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.zIndex = 5; document.body.appendChild(c); const g = c.getContext('2d'), G = groupsOf(L.WORDS);
  return { groups: G, draw(t) { g.clearRect(0, 0, W, H); const q = activeAt(G, t); if (q) drawGroup(g, W, H, p, q, t); } };
}

// ── the hook ── main.js makes the pack's captions after build() unless nocap=1 is set, and calls api.layers(t) / api.update(ts, tc) for every frame with the film time.
export async function captionStyle(ctx, L, api, style) {
  const Q = ctx.Q, film = (Q.get('m') || 'film') === 'film';
  if (film ? Q.get('nocap') === '1' : Q.get('cap') !== '1') return api;             // captions are off: nothing to draw
  const r = style ? null : await fetch(new URL('../variety/caption.json', import.meta.url)), p = style || (r.ok ? await r.json() : null);
  if (!p) return api;                                                               // no style: the pack's own captions
  const cap = await makeCaptions(ctx.W, ctx.H, L, p); let last = null;
  if (film) Q.set('nocap', '1'); else Q.delete('cap');                              // main.js reads it after build: the pack's layer stays off
  const { layers, update } = api, draw = t => { if (t !== last) { last = t; cap.draw(t); } };
  if (layers) api.layers = t => { draw(t); return layers.call(api, t); };
  else api.update = (ts, tc) => { draw(tc ?? ts); return update?.call(api, ts, tc); };
  return api;
}
