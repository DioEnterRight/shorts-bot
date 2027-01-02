// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// core/captions.js: timed on-screen captions, 1-2 words at a time (bold white text, black outline, centred, y ≈ 70 % of frame height).
// Export: makeCaptions(W, H) → Promise<{ groups, draw(t) }>. Loads core/Montserrat.ttf and adds a W×H 2D canvas (z-index 5) on top of the 3D scene.
//   groups: [{ t0, t1, txt, end }]: caption groups built from the voice-over word timings L.WORDS (from ./layout.js; each word has w, t0, t1, line).
//   draw(t): call once per frame with the film time in seconds; it clears the canvas and draws the caption active at t.
import * as L from './layout.js';
// Grouping: at most 2 words and 11 characters per caption; never across punctuation or a sentence (line) boundary.
// A caption disappears early if a pause longer than 0.3 s follows it; otherwise it stays until the next one starts.
const SMALL = new Set('a an the in on of to at by for with and or but so is are was his her its he she it they that this then just one'.split(' '));
function groups() {
  const W = L.WORDS, out = [], clean = s => s.replace(/["“”]/g, '');
  for (let i = 0; i < W.length; i++) {
    const a = W[i], b = W[i + 1]; let txt = clean(a.w), t1 = a.t1;
    const small = x => SMALL.has(clean(x).toLowerCase().replace(/[^a-z']/g, ''));       // a short word belongs to the word that follows it ("in Europe", not "king in")
    if (b && b.line === a.line && !/[.,!?…:;]$/.test(a.w) && (clean(a.w) + clean(b.w)).length <= 11 && b.t0 - a.t1 < .12 && (small(a.w) || !small(b.w))) { txt += ' ' + clean(b.w); t1 = b.t1; i++; }
    out.push({ t0: a.t0, t1, txt });
  }
  for (let k = 0; k < out.length; k++) { const n = out[k + 1]; out[k].end = n && n.t0 - out[k].t1 <= .3 ? n.t0 : out[k].t1 + .15; }
  return out;
}
export async function makeCaptions(W, H) {
  try { const f = new FontFace('CapFont', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); }
  catch (e) { console.warn('caption font core/Montserrat.ttf missing (org-setup downloads it); using a fallback'); }
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.zIndex = 5; document.body.appendChild(c); const g = c.getContext('2d'), G = groups();
  const title = () => {};   // placeholder for an optional intro title (none by default; draw it here if you need one)
  return { groups: G, draw(t) {
    g.clearRect(0, 0, W, H); title(t); let cur = null; for (const q of G) { if (t < q.t0) break; if (t < q.end) cur = q; } if (!cur) return;
    const k = Math.min(1, (t - cur.t0) / .066), sc = 1 + (1 - k) * .16;                     // the word "pops" in over 2 frames (0.066 s at 30 fps)
    g.save(); g.translate(W / 2, H * .70); g.scale(sc, sc); g.font = '800 74px CapFont'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 10; g.shadowOffsetY = 5; g.strokeStyle = '#0b0b0d'; g.lineWidth = 15; g.strokeText(cur.txt, 0, 0);
    g.shadowColor = 'transparent'; g.fillStyle = '#fff'; g.fillText(cur.txt, 0, 0); g.restore();
  } };
}
