// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/letter.js: painted signs and lettering drawn on 2D canvases, plus a 3D signboard (three.js).
// Exports: F (font families), ready() (preloads fonts; await it before drawing), rng/canvas/tex/shade/rgba helpers, backgrounds (mottle, grain, grime, paper, planks, paint),
// type() (styled text), ornaments (frame, rule, ribbon, rosette, roundel, star, rivet, lump, loco, flagIcon), outline / outline2d / board (3D sign).
// Typical use: await ready(); const cv = canvas(w, h); draw paper() or planks(), then type(), frame(), ...; map = tex(cv); board({ w, h, map, edge: material }) -> THREE.Group.
// Design rule: heavy Victorian slab-serif lettering (Clarendon style) with outline and shadow, a two-colour hierarchy (big title + small line), a frame with an inner line,
// an aged cream base and a small illustration. Never a bare colour fill with plain book type.
// Contents: backgrounds (paper and canvas, plank board, peeling paint, edge grime, grain), lettering with effects (block shadow, outline, sheen, arc, narrowing),
// ornaments (notched-corner frame, rule with diamond, ribbon, prize rosette, numbered roundel, star, rivet, coal lump, locomotive, checkered flag), 3D board (thick body with rounded edge, textured face, rim moulding).
import * as THREE from 'three';

// macOS fonts (Chrome takes them from the system): Superclarendon = Victorian Clarendon slab serif for big titles; the other families are for secondary text
export const F = { head: 'Superclarendon', slab: 'Rockwell', caps: 'Copperplate', circus: 'Phosphate', chalk: 'Chalkduster', hand: 'Marker Felt', type: 'American Typewriter' };
let fontsP = null;
export const ready = () => fontsP ??= Promise.all(['900 64px Superclarendon', '700 64px Superclarendon', '400 64px Superclarendon', '700 64px Rockwell', '700 64px Copperplate',
  '400 64px Copperplate', '64px Phosphate', '64px Chalkduster', '700 64px "Marker Felt"', '400 64px "Marker Felt"', '64px "American Typewriter"', '700 64px "American Typewriter"'].map(f => document.fonts.load(f).catch(() => 0)));

export const rng = seed => { let a = (Math.imul((seed | 0) || 1, 2654435761) >>> 0) || 1; return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; }; };
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function tex(cv, { aniso = 8, repeat = false } = {}) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

// colours: shade(hex, k): k < 1 darkens, k > 1 lightens toward white; rgba(hex, a)
const hx = h => { const n = parseInt(h.slice(1), 16); return h.length === 4 ? [((n >> 8) & 15) * 17, ((n >> 4) & 15) * 17, (n & 15) * 17] : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const shade = (h, k) => { const f = v => Math.max(0, Math.min(255, Math.round(k >= 1 ? v + (255 - v) * (k - 1) : v * k))); const [r, g, b] = hx(h); return `rgb(${f(r)},${f(g)},${f(b)})`; };
export const rgba = (h, a) => { const [r, g, b] = hx(h); return `rgba(${r},${g},${b},${a})`; };

// ── backgrounds ──
// soft blotches: a small random canvas (one pixel per `cell` px) stretched with smoothing and composited with overlay (light pixels lighten, dark ones darken); a = strength
export function mottle(c, x, y, w, h, { cell = 40, a = .12, seed = 1, mode = 'overlay' } = {}) {
  const Q = rng(seed), nw = Math.max(2, Math.ceil(w / cell) + 1), nh = Math.max(2, Math.ceil(h / cell) + 1), n = canvas(nw, nh), g = n.getContext('2d'), id = g.createImageData(nw, nh);
  for (let i = 0; i < nw * nh; i++) { const v = 128 + (Q() - .5) * 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0); c.save(); c.globalAlpha = a; c.globalCompositeOperation = mode; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(n, x, y, w, h); c.restore();
}
// fine per-pixel grain (±amp), only where something is already painted (alpha > 0)
export function grain(c, x, y, w, h, { amp = 10, seed = 3 } = {}) {
  const Q = rng(seed), id = c.getImageData(x, y, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const v = (Q() - .5) * amp; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  c.putImageData(id, x, y);
}
// grime: darkening toward the edges (most at the bottom), streaks running down from the top edge, a few soft stains
export function grime(c, x, y, w, h, { a = .3, col = '#2a1c10', seed = 7, streaks = 12, stains = 4 } = {}) {
  const Q = rng(seed), e = Math.min(w, h) * .14, L = (x0, y0, x1, y1, k) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, rgba(col, Math.min(1, a * k))); g.addColorStop(1, rgba(col, 0)); return g; };
  c.save();
  c.fillStyle = L(x, 0, x + e, 0, 1); c.fillRect(x, y, e, h); c.fillStyle = L(x + w, 0, x + w - e, 0, 1); c.fillRect(x + w - e, y, e, h);
  c.fillStyle = L(0, y, 0, y + e * .8, .8); c.fillRect(x, y, w, e * .8); c.fillStyle = L(0, y + h, 0, y + h - e * 1.8, 1.3); c.fillRect(x, y + h - e * 1.8, w, e * 1.8);
  c.filter = `blur(${Math.max(1, Math.min(w, h) * .006)}px)`;
  for (let i = 0; i < streaks; i++) { const sx = x + Q() * w, sw = 2 + Q() * Math.min(w, h) * .02, sl = h * (.08 + Q() * .4), g = c.createLinearGradient(0, y, 0, y + sl); g.addColorStop(0, rgba(col, a * .4)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(sx, y, sw, sl); }
  c.filter = 'none';
  for (let i = 0; i < stains; i++) { const sx = x + Q() * w, sy = y + Q() * h, r = Math.min(w, h) * (.05 + Q() * .12), g = c.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, rgba(col, a * .28)); g.addColorStop(.7, rgba(col, a * .12)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(sx - r, sy - r, 2 * r, 2 * r); }
  c.restore();
}
// paper, canvas, enamel: base colour, blotches at two scales, canvas weave, fibres, grime
export function paper(c, x, y, w, h, { col = '#efe3c4', seed = 2, mott = .16, weave = 0, fibers = 0, dirt = .22 } = {}) {
  c.save(); c.fillStyle = col; c.fillRect(x, y, w, h);
  mottle(c, x, y, w, h, { cell: Math.max(w, h) / 6, a: mott, seed }); mottle(c, x, y, w, h, { cell: Math.max(w, h) / 34, a: mott * .55, seed: seed + 1 });
  if (weave) { const Q = rng(seed + 9); c.globalAlpha = weave; for (let yy = y; yy < y + h; yy += 3) { c.fillStyle = Q() < .5 ? 'rgba(90,70,40,.16)' : 'rgba(255,250,235,.14)'; c.fillRect(x, yy, w, 1); }
    for (let xx = x; xx < x + w; xx += 3) { c.fillStyle = Q() < .5 ? 'rgba(90,70,40,.12)' : 'rgba(255,250,235,.1)'; c.fillRect(xx, y, 1, h); } c.globalAlpha = 1; }
  if (fibers) { const Q = rng(seed + 4); c.lineWidth = .7; for (let i = 0; i < fibers; i++) { c.strokeStyle = `rgba(110,90,60,${.05 + Q() * .08})`; const fx = x + Q() * w, fy = y + Q() * h, a = Q() * 6.28, l = 4 + Q() * 14; c.beginPath(); c.moveTo(fx, fy); c.quadraticCurveTo(fx + Math.cos(a + 1) * l * .5, fy + Math.sin(a + 1) * l * .5, fx + Math.cos(a) * l, fy + Math.sin(a) * l); c.stroke(); } }
  c.restore(); if (dirt) grime(c, x, y, w, h, { a: dirt, seed: seed + 3, streaks: 6, stains: 3 });
}
// plank board: per-plank tone, wavy grain lines, knots, seams with a light edge. dir 'h' = horizontal planks
export function planks(c, x, y, w, h, { col = '#8a6a44', n = 5, dir = 'h', seed = 1, gap = 3, knots = .5, grainA = .16 } = {}) {
  const Q = rng(seed), H = dir === 'h', L = H ? h : w, len = H ? w : h, pw = L / n;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let i = 0; i < n; i++) {
    const a0 = (H ? y : x) + i * pw; c.fillStyle = shade(col, .84 + Q() * .3); if (H) c.fillRect(x, a0, w, pw + 1); else c.fillRect(a0, y, pw + 1, h);
    const lines = Math.round(pw / 3);
    for (let k = 0; k < lines; k++) { const off = a0 + Q() * pw, amp = 1 + Q() * pw * .07, fr = (1.5 + Q() * 3.5) / len * Math.PI * 2, ph = Q() * 6.3, dark = Q() < .72;
      c.strokeStyle = dark ? `rgba(40,24,10,${grainA * (.4 + Q() * .8)})` : `rgba(255,235,200,${grainA * .6 * Q()})`; c.lineWidth = .6 + Q() * 1.5; c.beginPath();
      for (let s = -8; s <= len + 8; s += 8) { const o = off + Math.sin(s * fr + ph) * amp + Math.sin(s * fr * 3.1 + ph * 2) * amp * .3; if (H) c.lineTo(x + s, o); else c.lineTo(o, y + s); } c.stroke(); }
    if (Q() < knots) { const s = Q() * len, o = a0 + pw * (.3 + Q() * .4), rx = 5 + Q() * Math.min(14, pw * .4), ry = rx * (.35 + Q() * .2);
      for (let r = 4; r >= 1; r--) { c.strokeStyle = `rgba(50,28,12,${.1 + r * .05})`; c.lineWidth = 1.3; c.beginPath(); if (H) c.ellipse(x + s, o, rx * r / 2.5, ry * r / 2.5, 0, 0, 7); else c.ellipse(o, y + s, ry * r / 2.5, rx * r / 2.5, 0, 0, 7); c.stroke(); } }
    if (i > 0) { c.fillStyle = 'rgba(20,12,6,.75)'; if (H) c.fillRect(x, a0 - gap / 2, w, gap); else c.fillRect(a0 - gap / 2, y, gap, h); c.fillStyle = 'rgba(255,240,210,.2)'; if (H) c.fillRect(x, a0 + gap / 2, w, 1.5); else c.fillRect(a0 + gap / 2, y, 1.5, h); }
  }
  c.restore();
}
// paint: draw(g, w, h) paints on a separate canvas; chipped spots (mostly near the edges) and scratches are erased from it, then it is laid on the base
//   with a thin shadow (paint thickness). clip(g) = optional outline of the sign.
export function paint(c, w, h, draw, { seed = 11, wear = .4, chips = 90, edge = .07, scratch = 14, clip = null } = {}) {
  const p = canvas(w, h), g = p.getContext('2d'); g.save(); if (clip) { clip(g); g.clip(); } draw(g, w, h); g.restore();
  const Q = rng(seed), m = Math.min(w, h), E = m * edge, k = m / 600; g.globalCompositeOperation = 'destination-out';
  const blob = (bx, by, r) => { g.beginPath(); const n = 6 + Math.floor(Q() * 5), sq = .6 + Q() * .5; for (let i = 0; i < n; i++) { const a = i / n * 6.283, rr = r * (.55 + Q() * .6); g.lineTo(bx + Math.cos(a) * rr, by + Math.sin(a) * rr * sq); } g.closePath(); g.fill(); };
  for (let i = 0; i < chips * wear; i++) { const s = Q(), t = Q(), d = Math.pow(Q(), 2.2) * E; let bx, by; if (s < .25) { bx = t * w; by = d; } else if (s < .5) { bx = t * w; by = h - d; } else if (s < .75) { bx = d; by = t * h; } else { bx = w - d; by = t * h; } blob(bx, by, (2 + Q() * 9) * k); }
  for (let i = 0; i < chips * wear * .25; i++) blob(Q() * w, Q() * h, (1 + Q() * 3.5) * k);
  g.lineCap = 'round'; for (let i = 0; i < scratch * wear; i++) { const sx = Q() * w, sy = Q() * h, a = (Q() - .5) * .8 + (Q() < .5 ? 0 : 1.57), l = (10 + Q() * 60) * k; g.lineWidth = (.8 + Q() * 1.4) * Math.max(1, k); g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); g.stroke(); }
  g.globalCompositeOperation = 'source-over';
  c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 2 * Math.max(1, k); c.shadowOffsetX = Math.max(1, k); c.shadowOffsetY = 1.5 * Math.max(1, k); c.drawImage(p, 0, 0); c.restore();
}

// ── lettering ──
// type(c, text, x, y, o): (x, y) = centre of the line (middle of the capitals); the canvas c must not be transformed before the call (rotate a line with o.rot). o:
//   font, weight, size, maxW (shrinks the text to fit), sp (letter spacing in px at full size), sx (width factor: .85 = condensed), fill / fill2 (top-to-bottom gradient),
//   line (outline colour) + lw (outline width as a fraction of size), block { col, n, dx, dy } (block shadow = depth of wooden letters, step as a fraction of size),
//   drop (alpha of the soft shadow), sheen (highlight on top and shade at the bottom), arc { cx, cy, r } (text along an arc, circle centre below the text),
//   wear (worn-off spots), align. Returns { size, width, top, bottom }.
export function type(c, text, x, y, o = {}) {
  const { font = F.head, weight = 900, size = 100, maxW = 1e9, sp = 0, sx = 1, fill = '#ecdcb4', fill2 = null, line = '#24170e', lw = .05, block = null, drop = .4,
    sheen = .22, arc = null, wear = 0, seed = 5, italic = false, align = 'center', rot = 0 } = o;
  const fam = /\s/.test(font) ? `"${font}"` : font, fs = s => `${italic ? 'italic ' : ''}${weight} ${s}px ${fam}`, txt = String(text);
  c.save(); let s = size; c.font = fs(s); c.letterSpacing = '0px';
  const adv = zParam => { c.font = fs(zParam); return [...txt].reduce((a, ch) => a + c.measureText(ch).width, 0); };
  const widthAt = zParam => { c.font = fs(zParam); c.letterSpacing = `${sp * zParam / size}px`; const v = arc ? adv(zParam) + sp * zParam / size * (txt.length - 1) : c.measureText(txt).width - sp * zParam / size; c.letterSpacing = '0px'; return v * sx; };
  let tw = widthAt(s); if (tw > maxW) { s = Math.max(6, Math.floor(s * maxW / tw)); tw = widthAt(s); }
  const spx = sp * s / size; c.font = fs(s); const m = c.measureText(txt), asc = m.actualBoundingBoxAscent, des = m.actualBoundingBoxDescent, base = (asc - des) / 2; c.restore();
  const W = c.canvas.width, Hh = c.canvas.height;
  // run(g, fn): lays out the text and calls fn(g, piece, x, y) per piece in its own coordinates; without arc the whole string at once (kerning kept), on an arc per character
  const run = (g, fn) => { g.save(); g.font = fs(s); g.textBaseline = 'alphabetic';
    if (!arc) { g.letterSpacing = `${spx}px`; g.textAlign = 'left'; g.translate(x, y); g.rotate(rot); g.scale(sx, 1); const x0 = align === 'center' ? -tw / sx / 2 : align === 'right' ? -tw / sx : 0; fn(g, txt, x0, base); }
    else { g.letterSpacing = '0px'; g.textAlign = 'center'; const chs = [...txt], ws = chs.map(ch => g.measureText(ch).width * sx + spx), tot = ws.reduce((a, b) => a + b, 0) - spx; let acc = -tot / 2;
      for (let i = 0; i < chs.length; i++) { const mid = acc + (ws[i] - spx) / 2, a = -Math.PI / 2 + mid / arc.r; g.save(); g.translate(arc.cx + Math.cos(a) * arc.r, arc.cy + Math.sin(a) * arc.r); g.rotate(a + Math.PI / 2); g.scale(sx, 1); fn(g, chs[i], 0, base); g.restore(); acc += ws[i]; } }
    g.restore(); };
  const solid = (col, w2) => (g, t, px, py) => { if (w2 > 0) { g.lineJoin = 'round'; g.miterLimit = 2; g.lineWidth = w2; g.strokeStyle = col; g.strokeText(t, px, py); } g.fillStyle = col; g.fillText(t, px, py); };
  const ow = line && lw > 0 ? s * lw * 2 : 0;
  // 1 soft shadow under the text
  if (drop > 0) { c.save(); c.filter = `blur(${Math.max(1, s * .03).toFixed(1)}px)`; c.translate(s * .03, s * .06); run(c, solid(`rgba(0,0,0,${drop})`, ow)); c.restore(); }
  // 2 block shadow: depth of the lettering (wooden letters, painted drop-shadow type)
  if (block) { const n = block.n ?? 6, dx = block.dx ?? .012, dy = block.dy ?? .016; for (let k = n; k >= 1; k--) { c.save(); c.translate(k * dx * s, k * dy * s); run(c, solid(block.col, ow)); c.restore(); } }
  // 3 outline
  if (ow) run(c, (g, t, px, py) => { g.lineJoin = 'round'; g.miterLimit = 2; g.lineWidth = ow; g.strokeStyle = line; g.strokeText(t, px, py); });
  // 4 fill on a separate canvas: top-to-bottom gradient, sheen on top, shade at the bottom, worn-off spots
  const p = canvas(W, Hh), g = p.getContext('2d'); run(g, (gg, t, px, py) => { gg.fillStyle = '#fff'; gg.fillText(t, px, py); });
  const sag = arc ? arc.r * (1 - Math.cos(Math.min(1.4, tw / 2 / arc.r))) : 0, cy0 = arc ? arc.cy - arc.r : y, t0 = cy0 - (asc + des) / 2, t1 = cy0 + (asc + des) / 2 + sag;
  // fill can be a colour (with fill2 = gradient) or a list of stops [[0, colour], [.5, colour], ...] (gold lettering with a light band)
  g.globalCompositeOperation = 'source-in'; const gr = g.createLinearGradient(0, t0, 0, t1 - sag); if (Array.isArray(fill)) fill.forEach(([o2, col]) => gr.addColorStop(o2, col)); else { gr.addColorStop(0, fill); gr.addColorStop(1, fill2 || fill); } g.fillStyle = gr; g.fillRect(0, 0, W, Hh);
  g.globalCompositeOperation = 'source-atop';
  if (sheen > 0) { const hh = (t1 - sag) - t0, sh = g.createLinearGradient(0, t0, 0, t0 + hh * .48); sh.addColorStop(0, `rgba(255,255,255,${sheen})`); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(0, t0 - s, W, hh * .48 + s + sag);
    const dk = g.createLinearGradient(0, t0 + hh * .62, 0, t0 + hh); dk.addColorStop(0, 'rgba(0,0,0,0)'); dk.addColorStop(1, `rgba(0,0,0,${sheen * .75})`); g.fillStyle = dk; g.fillRect(0, t0 + hh * .62, W, hh * .38 + sag + s * .2); }
  if (wear > 0) { const Q = rng(seed); g.globalCompositeOperation = 'destination-out'; const n = Math.round(wear * tw * s / 45), xl = align === 'center' ? x - tw / 2 : align === 'right' ? x - tw : x;
    for (let i = 0; i < n; i++) { g.globalAlpha = .35 + Q() * .65; g.beginPath(); g.arc(xl + Q() * tw, t0 + Q() * (t1 - t0), .6 + Q() * s * .018, 0, 7); g.fill(); } g.globalAlpha = 1; }
  c.drawImage(p, 0, 0);
  return { size: s, width: tw, top: t0, bottom: t1 };
}

// ── ornaments ──
export function rrPath(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, r)); }
// outline with notched corners (Victorian frame): quarter circles centred on the corners
export function notchPath(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arc(x + w, y, r, Math.PI, Math.PI / 2, true); c.lineTo(x + w, y + h - r); c.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true);
  c.lineTo(x + r, y + h); c.arc(x, y + h, r, 0, -Math.PI / 2, true); c.lineTo(x, y + r); c.arc(x, y, r, Math.PI / 2, 0, true); c.closePath(); }
// frame: thick outer line, thin inner line, dots in the notched corners
export function frame(c, x, y, w, h, { col = '#d6a43c', lw = 8, r = 26, in2 = 16, lw2 = 3, col2 = null, dots = true, notch = true } = {}) {
  const P = notch ? notchPath : rrPath; c.save(); c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = lw; P(c, x, y, w, h, r); c.stroke();
  c.strokeStyle = col2 || col; c.lineWidth = lw2; P(c, x + in2, y + in2, w - 2 * in2, h - 2 * in2, notch ? Math.max(6, r - in2 * .4) : Math.max(2, r - in2)); c.stroke();
  if (dots && notch) { c.fillStyle = col; for (const [px, py] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { c.beginPath(); c.arc(px + Math.sign(x + w / 2 - px) * r * .36, py + Math.sign(y + h / 2 - py) * r * .36, lw * .7, 0, 7); c.fill(); } }
  c.restore();
}
// rule: line with a diamond in the middle and dots at the ends
export function rule(c, x0, x1, y, { col = '#d6a43c', lw = 3, d = 9 } = {}) {
  const xm = (x0 + x1) / 2; c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x0, y); c.lineTo(xm - d * 2.2, y); c.moveTo(xm + d * 2.2, y); c.lineTo(x1, y); c.stroke();
  c.beginPath(); c.moveTo(xm - d * 1.7, y); c.lineTo(xm, y - d); c.lineTo(xm + d * 1.7, y); c.lineTo(xm, y + d); c.closePath(); c.fill(); for (const px of [x0, x1]) { c.beginPath(); c.arc(px, y, lw * 1.4, 0, 7); c.fill(); } c.restore();
}
// ribbon: gradient band with stitching, tails behind it with a V notch and dark folds
export function ribbon(c, cx, cy, w, h, { col = '#9b2030', tail = .15, stitch = 'rgba(255,240,220,.45)' } = {}) {
  const dk = shade(col, .62), dd = shade(col, .4), tw = w * tail, x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, ty = h * .34;
  c.save(); c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = h * .08; c.shadowOffsetY = h * .06;
  for (const s of [-1, 1]) { const xe = s < 0 ? x0 : x1, xt = xe + s * tw; c.fillStyle = dk; c.beginPath(); c.moveTo(xe - s * tw * .35, y0 + ty); c.lineTo(xt, y0 + ty); c.lineTo(xt - s * tw * .42, cy + ty); c.lineTo(xt, y1 + ty); c.lineTo(xe - s * tw * .35, y1 + ty); c.closePath(); c.fill(); }
  c.shadowColor = 'transparent'; for (const s of [-1, 1]) { const xe = s < 0 ? x0 : x1; c.fillStyle = dd; c.beginPath(); c.moveTo(xe, y1); c.lineTo(xe - s * tw * .35, y1 + ty); c.lineTo(xe, y1 + ty); c.closePath(); c.fill(); }
  c.shadowColor = 'rgba(0,0,0,.3)'; const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, shade(col, 1.14)); g.addColorStop(.45, col); g.addColorStop(1, shade(col, .8)); c.fillStyle = g; c.fillRect(x0, y0, w, h); c.shadowColor = 'transparent';
  c.strokeStyle = stitch; c.lineWidth = Math.max(1.5, h * .025); c.setLineDash([h * .09, h * .07]); for (const yy of [y0 + h * .13, y1 - h * .13]) { c.beginPath(); c.moveTo(x0 + h * .1, yy); c.lineTo(x1 - h * .1, yy); c.stroke(); } c.setLineDash([]);
  c.restore();
}
// prize rosette: scalloped gold edge with outline and shadow, coloured ring, cream disc with a gold line (text is drawn by the caller with type)
export function rosette(c, cx, cy, r, { n = 22, gold = ['#fbe6a2', '#d6a33a', '#7d5212'], ring = '#9b2030', disc = '#f3e6c6', line = '#24170e' } = {}) {
  const scal = R => { c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.283, px = cx + Math.cos(a) * R * .86, py = cy + Math.sin(a) * R * .86; c.moveTo(px + R * .17, py); c.arc(px, py, R * .17, 0, 6.2832); } c.moveTo(cx + R * .88, cy); c.arc(cx, cy, R * .88, 0, 6.2832); };
  c.save(); c.filter = `blur(${(r * .04).toFixed(1)}px)`; c.fillStyle = 'rgba(0,0,0,.4)'; c.translate(r * .04, r * .07); scal(r); c.fill(); c.restore();
  c.save(); c.fillStyle = line; scal(r * 1.035); c.fill(); const g = c.createRadialGradient(cx - r * .32, cy - r * .38, r * .05, cx, cy, r * 1.15); g.addColorStop(0, gold[0]); g.addColorStop(.5, gold[1]); g.addColorStop(1, gold[2]); c.fillStyle = g; scal(r); c.fill();
  c.fillStyle = line; c.beginPath(); c.arc(cx, cy, r * .72, 0, 7); c.fill(); c.fillStyle = ring; c.beginPath(); c.arc(cx, cy, r * .7, 0, 7); c.fill();
  const d = c.createRadialGradient(cx - r * .18, cy - r * .22, r * .05, cx, cy, r * .6); d.addColorStop(0, shade(disc, 1.08)); d.addColorStop(1, shade(disc, .9)); c.fillStyle = d; c.beginPath(); c.arc(cx, cy, r * .58, 0, 7); c.fill();
  c.strokeStyle = gold[1]; c.lineWidth = r * .028; c.beginPath(); c.arc(cx, cy, r * .63, 0, 7); c.stroke(); c.restore();
}
// numbered roundel (station): shadow, dark outline, coloured ring, cream centre
export function roundel(c, cx, cy, r, { ring = '#1d3152', disc = '#f1e3bf', line = '#24170e', k = .18 } = {}) {
  c.save(); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.arc(cx + r * .06, cy + r * .1, r * 1.03, 0, 7); c.fill(); c.fillStyle = line; c.beginPath(); c.arc(cx, cy, r * 1.05, 0, 7); c.fill();
  c.fillStyle = ring; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); const g = c.createRadialGradient(cx - r * .25, cy - r * .3, r * .1, cx, cy, r * (1 - k)); g.addColorStop(0, shade(disc, 1.08)); g.addColorStop(1, shade(disc, .9));
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r * (1 - k), 0, 7); c.fill(); c.restore();
}
export function star(c, cx, cy, r, { n = 5, inner = .45, rot = -Math.PI / 2 } = {}) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r * inner : r; c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.closePath(); }
// rivet / nail: metal head lit from the top left
export function rivet(c, x, y, r) { c.save(); c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.arc(x + r * .25, y + r * .35, r, 0, 7); c.fill(); const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
  g.addColorStop(0, '#e4ddcc'); g.addColorStop(.5, '#867e70'); g.addColorStop(1, '#2c2924'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); }
// coal lump: irregular polygon with facets
export function lump(c, cx, cy, r, seed = 1) {
  const Q = rng(seed), k = 9, pts = []; for (let i = 0; i < k; i++) { const a = i / k * 6.283, rr = r * (.72 + Q() * .38); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * .82]); }
  c.save(); c.fillStyle = '#17171b'; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill();
  for (let i = 0; i < k; i += 2) { const p = pts[i], q = pts[(i + 1) % k]; c.fillStyle = `rgba(160,170,190,${.12 + Q() * .26})`; c.beginPath(); c.moveTo(cx - r * .12, cy - r * .18); c.lineTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.closePath(); c.fill(); }
  c.strokeStyle = '#000'; c.lineWidth = Math.max(1, r * .08); c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.stroke(); c.restore();
}
// locomotive as a small pen illustration (side view, heading right): (x, y) = left end of the rail, s = length in px
export function loco(c, x, y, s, { ink = '#24170e', body = null, paper = '#f1e3bf', lw = .04, smoke = true } = {}) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineWidth = lw; c.strokeStyle = ink; c.lineJoin = c.lineCap = 'round'; const fb = body || ink;
  const shape = (f, fillCol) => { c.beginPath(); f(); c.fillStyle = fillCol; c.fill(); c.stroke(); };
  shape(() => c.rect(.04, -.6, .26, .36), fb); shape(() => c.rect(.0, -.66, .34, .06), ink); c.fillStyle = paper; c.fillRect(.1, -.54, .12, .12);
  shape(() => c.roundRect(.3, -.5, .56, .24, .07), fb); shape(() => { c.moveTo(.74, -.5); c.lineTo(.71, -.7); c.lineTo(.85, -.7); c.lineTo(.81, -.5); c.closePath(); }, ink);
  shape(() => c.arc(.55, -.5, .055, Math.PI, 0), ink); c.beginPath(); c.moveTo(.0, -.26); c.lineTo(.9, -.26); c.stroke();
  shape(() => { c.moveTo(.86, -.26); c.lineTo(1.0, -.03); c.lineTo(.86, -.03); c.closePath(); }, ink);
  for (const [wx, wr] of [[.15, .1], [.42, .13], [.68, .13]]) { shape(() => c.arc(wx, -wr, wr, 0, 7), paper); c.beginPath(); c.arc(wx, -wr, wr * .28, 0, 7); c.fillStyle = ink; c.fill(); }
  c.beginPath(); c.moveTo(-.06, 0); c.lineTo(1.06, 0); c.stroke();
  if (smoke) { c.fillStyle = 'rgba(80,80,90,.35)'; for (const [px, py, pr] of [[.79, -.82, .07], [.7, -.95, .09], [.56, -1.06, .11]]) { c.beginPath(); c.arc(px, py, pr, 0, 7); c.fill(); } }
  c.restore();
}
// checkered flag on a pole: (x, y) = foot of the pole, s = height in px
export function flagIcon(c, x, y, s, ink = '#24170e', paper = '#f1e3bf') {
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = ink; c.fillRect(0, -1, .06, 1); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? paper : ink; c.fillRect(.06 + i * .15, -1 + j * .15, .15, .15); }
  c.strokeStyle = ink; c.lineWidth = .03; c.strokeRect(.06, -1, .6, .45); c.restore();
}

// ── 3D board ──
// outline(kind, w, h, opts) -> THREE.Shape in metres, centred on the origin: 'rect' (rounded corners r), 'arch' (straight sides, arc on top: apex exactly at the top edge, sides lower by arch), 'arrow' / 'arrowL' (point to the right / left, length tip)
export function outline(kind, w, h, { arch = 0, r = .02, tip = 0 } = {}) {
  const s = new THREE.Shape(), x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  if (kind === 'arch') { s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1 - arch); s.quadraticCurveTo(0, y1 + arch, x0, y1 - arch); s.closePath(); }
  else if (kind === 'arrow') { s.moveTo(x0, y0); s.lineTo(x1 - tip, y0); s.lineTo(x1, 0); s.lineTo(x1 - tip, y1); s.lineTo(x0, y1); s.closePath(); }
  else if (kind === 'arrowL') { s.moveTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0 + tip, y1); s.lineTo(x0, 0); s.lineTo(x0 + tip, y0); s.closePath(); }
  else { const q = Math.min(r, w / 2, h / 2); s.moveTo(x0 + q, y0); s.lineTo(x1 - q, y0); s.quadraticCurveTo(x1, y0, x1, y0 + q); s.lineTo(x1, y1 - q); s.quadraticCurveTo(x1, y1, x1 - q, y1); s.lineTo(x0 + q, y1); s.quadraticCurveTo(x0, y1, x0, y1 - q); s.lineTo(x0, y0 + q); s.quadraticCurveTo(x0, y0, x0 + q, y0); }
  return s;
}
// the same outline on a canvas (the texture covers the w × h rectangle, canvas W × H px); i = inward offset in px
export function outline2d(g, kind, W, H, { archK = 0, tipK = 0, rK = 0, i = 0 } = {}) {
  const w = W - 2 * i, h = H - 2 * i; g.beginPath();
  if (kind === 'arch') { const st = i + archK * h, cy = 2 * i - st; g.moveTo(i, H - i); g.lineTo(i, st); g.quadraticCurveTo(W / 2, cy, W - i, st); g.lineTo(W - i, H - i); g.closePath(); }
  else if (kind === 'arrow') { const tp = tipK * W; g.moveTo(i, i); g.lineTo(W - tp - i * .4, i); g.lineTo(W - i * 1.6, H / 2); g.lineTo(W - tp - i * .4, H - i); g.lineTo(i, H - i); g.closePath(); }
  else if (kind === 'arrowL') { const tp = tipK * W; g.moveTo(W - i, i); g.lineTo(tp + i * .4, i); g.lineTo(i * 1.6, H / 2); g.lineTo(tp + i * .4, H - i); g.lineTo(W - i, H - i); g.closePath(); }
  else g.roundRect(i, i, w, h, Math.max(0, rK * W - i * .5));
}
// board({ w, h, d, kind, arch, r, tip, map, edge, frame, face, both }): body with thickness and rounded edge (material edge), face with texture map (UVs follow the w × h rectangle),
//   optional moulding frame { w, d, mat } around the face. The face looks toward +Z. both = double-sided sign (the back face has mirrored U so it reads correctly from behind;
//   the shape stays in place, an arrow points the same way). Returns a Group (all parts cast and receive shadows).
export function board({ w, h, d = .05, kind = 'rect', arch = 0, r = .02, tip = 0, map, edge, frame = null, face = {}, both = false }) {
  const g = new THREE.Group(), sh = outline(kind, w, h, { arch, r, tip }), bv = Math.min(.012, d * .3);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: bv, bevelSize: bv * .7, bevelSegments: 2, curveSegments: 28 }).translate(0, 0, -d / 2), edge); g.add(body);
  const fg = new THREE.ShapeGeometry(sh, 28), uv = fg.attributes.uv, P = fg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / w + .5, P.getY(i) / h + .5);
  const fm = new THREE.MeshStandardMaterial({ map, roughness: .62, metalness: 0, envMapIntensity: .4, ...face }), f = new THREE.Mesh(fg, fm); f.position.z = d / 2 + bv + .002; g.add(f);
  // back face: mirrored with scale z = -1 (the renderer flips the vertex order) and U -> 1 - U, so the text does not read backwards from behind
  if (both) { const bg = fg.clone(), bu = bg.attributes.uv; for (let i = 0; i < bu.count; i++) bu.setX(i, 1 - bu.getX(i)); const b = new THREE.Mesh(bg, fm); b.scale.z = -1; b.position.z = -f.position.z; g.add(b); }
  if (frame) { const fw = frame.w ?? .05, fd = frame.d ?? .025, out = outline(kind, w + bv * 1.4, h + bv * 1.4, { arch, r, tip }), inn = outline(kind, w - 2 * fw, h - 2 * fw, { arch: arch * (w - 2 * fw) / w, r: Math.max(.004, r - fw * .5), tip: tip * (h - 2 * fw) / h });
    out.holes.push(new THREE.Path(inn.getPoints(28))); const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(out, { depth: fd, bevelEnabled: true, bevelThickness: fd * .4, bevelSize: Math.min(fw * .3, fd * .4), bevelSegments: 3, curveSegments: 28 }), frame.mat);
    fr.position.z = d / 2 + bv * .5; g.add(fr); if (both) { const fb = fr.clone(); fb.scale.z = -1; fb.position.z = -fr.position.z; g.add(fb); } }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
