// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/news_tex.js: canvases of the newspaper block (sets/news.js): front pages (drawFront with FRONT1 / FRONT2 / WALL_HEADS as neutral defaults),
// the printed paper web, the side of a paper reel, roller stripes, the roof sign (letter faces and bulbs), the frosted glass with a silhouette,
// a red tape label, light pools, blinds and the fake office backs of the upper floors. Newspaper type is Georgia, labels use 'CapFont' (the pack's
// caption font core/Montserrat.ttf, loaded by loadFonts; system fonts are the fallback).
// The paper is fictional: its name is NEWSPAPER.name ('THE DAILY LEDGER' by default; sets/news.js sets it from o.paper). No real logos, papers or people.
import * as THREE from 'three';
import { fitText, greek, clamp } from './news_kit.js';

// name of the newspaper used by the masthead, the roof sign and the byline (sets/news.js writes it before drawing)
export const NEWSPAPER = { name: 'THE DAILY LEDGER' };

export async function loadFonts() {
  try { const f = new FontFace('CapFont', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('news: CapFont did not load (core/Montserrat.ttf), using a fallback: ' + (e && e.message)); }
  for (const s of ['bold 40px Georgia', 'italic 40px Georgia', '40px Georgia', 'bold 40px CapFont', '800 40px CapFont']) { try { await document.fonts.load(s); } catch (e) { /* system font */ } }
}
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export function ctex(c, { repeat = false, aniso = 8, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

const PAPER = '#f1ece0', INK = '#1d1b19';
// splits a headline into n lines with the smallest longest line (dynamic programming over words)
function splitLines(g, words, n) {
  const W = words.map(w => g.measureText(w).width), sp = g.measureText(' ').width, L = words.length;
  const width = (i, j) => { let s = 0; for (let k = i; k < j; k++) s += W[k] + (k > i ? sp : 0); return s; };
  const memo = new Map();
  const best = (i, k) => { const key = i + ',' + k; if (memo.has(key)) return memo.get(key);
    let r; if (k === 1) r = { w: width(i, L), cuts: [L] };
    else { r = { w: Infinity, cuts: [] }; for (let j = i + 1; j <= L - k + 1; j++) { const a = width(i, j), b = best(j, k - 1), m = Math.max(a, b.w); if (m < r.w) r = { w: m, cuts: [j, ...b.cuts] }; } }
    memo.set(key, r); return r; };
  const r = best(0, Math.min(n, L)); const lines = []; let i = 0; for (const j of r.cuts) { lines.push(words.slice(i, j).join(' ')); i = j; } return lines;
}
// headline fitted into a rectangle (x, y, w, h): tries 1–4 lines and takes the largest type; condensed type (scaleX)
function headline(g, text, x, y, w, h, { font = 'Georgia', weight = 'bold', sx = .84, lh = 1.0, maxN = 4, col = INK, maxSize = 260 } = {}) {
  const words = text.split(' '); let bestS = 0, bestL = null;
  g.font = `${weight} 100px ${font}`;
  for (let n = 1; n <= maxN; n++) {
    const lines = splitLines(g, words, n), mw = Math.max(...lines.map(l => g.measureText(l).width)) * sx / 100;
    const s = Math.min(w / mw, h / (lines.length * lh * .78 + .22), maxSize);   // cap height ≈ 0.7 em
    if (s > bestS * 1.02) { bestS = s; bestL = lines; }
  }
  g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `${weight} ${bestS}px ${font}`;
  const step = bestS * lh * .78, tot = step * bestL.length;
  bestL.forEach((l, i) => { g.save(); g.translate(x + w / 2, y + (h - tot) / 2 + step * (i + 1) - bestS * .04); g.scale(sx, 1); g.fillText(l, 0, 0); g.restore(); });
  return { size: bestS, bottom: y + (h + tot) / 2 };
}
// halftone photo: f(g, w, h) draws a grey motif, then a dot screen
function halftone(g, x, y, w, h, motif) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); motif(g, w, h);
  g.globalAlpha = .16; g.fillStyle = '#000'; const st = Math.max(3, w / 120);
  for (let yy = st / 2; yy < h; yy += st) for (let xx = (Math.round(yy / st) % 2) * st / 2; xx < w; xx += st) { g.beginPath(); g.arc(xx, yy, st * .22, 0, Math.PI * 2); g.fill(); }
  g.restore(); g.strokeStyle = INK; g.lineWidth = Math.max(1, w / 400); g.strokeRect(x, y, w, h);
}
// generic dark silhouette of a person (head, neck, shoulders, jacket), no face
function silhouette(g, cx, top, s, col = '#26262a') {
  g.fillStyle = col; g.beginPath(); g.ellipse(cx, top + s * .55, s * .42, s * .52, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(cx - s * .17, top + s * .95, s * .34, s * .35);
  g.beginPath(); g.moveTo(cx - s * 1.25, top + s * 2.6); g.quadraticCurveTo(cx - s * 1.2, top + s * 1.3, cx - s * .3, top + s * 1.18); g.lineTo(cx + s * .3, top + s * 1.18);
  g.quadraticCurveTo(cx + s * 1.2, top + s * 1.3, cx + s * 1.25, top + s * 2.6); g.closePath(); g.fill();
}
export function drawFront(g, W, H, o, R) {
  const k = W / 1400, M = 64 * k, ink = INK; g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  // fine paper texture
  g.globalAlpha = .035; for (let i = 0; i < 900; i++) { g.fillStyle = R() < .5 ? '#000' : '#fff'; g.fillRect(R() * W, R() * H, 2 * k + R() * 6 * k, 1 * k); } g.globalAlpha = 1;
  g.fillStyle = ink; g.textBaseline = 'alphabetic';
  // top strip
  g.font = `bold ${24 * k}px Georgia`; g.textAlign = 'left'; g.fillText('LATE CITY EDITION', M, 62 * k);
  g.textAlign = 'right'; g.fillText('$3.00', W - M, 62 * k); g.textAlign = 'center'; g.font = `${22 * k}px Georgia`; g.fillText(o.ear || 'Partly cloudy, high 58. Details, page B10', W / 2, 62 * k);
  // masthead
  fitText(g, o.paper || NEWSPAPER.name, W / 2, 250 * k, W - 2 * M, 176 * k, 'Georgia', 'bold');
  g.fillRect(M, 286 * k, W - 2 * M, 5 * k); g.fillRect(M, 296 * k, W - 2 * M, 1.6 * k);
  g.font = `italic ${23 * k}px Georgia`; g.textAlign = 'left'; g.fillText('VOL. CXIV . . . No. 39,412', M, 330 * k);
  g.textAlign = 'center'; g.fillText(o.date || 'MONDAY, NOVEMBER 9, 2026', W / 2, 330 * k); g.textAlign = 'right'; g.fillText('116 PAGES', W - M, 330 * k);
  g.fillRect(M, 346 * k, W - 2 * M, 1.6 * k); g.fillRect(M, 353 * k, W - 2 * M, 4 * k);
  // headline
  let y = 382 * k;
  if (o.kicker) { g.font = `bold ${30 * k}px CapFont`; g.textAlign = 'center'; g.fillStyle = o.kickerCol || '#9e2018'; g.fillText(o.kicker, W / 2, y + 30 * k); g.fillStyle = ink; y += 46 * k; }
  const hd = headline(g, o.head, M, y, W - 2 * M, (o.headH || 470) * k, { maxN: o.maxN || 3 });
  y = hd.bottom + 26 * k;
  if (o.deck) { g.font = `italic ${66 * k}px Georgia`; fitText(g, o.deck, W / 2, y + 58 * k, W - 2 * M - 80 * k, 66 * k, 'Georgia', 'italic'); y += 90 * k; }
  g.fillRect(M + 300 * k, y, W - 2 * M - 600 * k, 2 * k); y += 30 * k;
  // body: photo (2 columns) + text columns
  const colW = (W - 2 * M - 3 * 28 * k) / 4, gap = 28 * k, bottom = H - 170 * k;
  const px = M, pw = colW * 2.6 + gap * 2, ph = Math.min(pw * .72, bottom - y - 300 * k);
  halftone(g, px, y, pw, ph, (h, w, hh) => {
    if (o.photo === 'building') {
      const gr = h.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#6d6d70'); gr.addColorStop(1, '#3d3d40'); h.fillStyle = gr; h.fillRect(0, 0, w, hh);
      h.fillStyle = '#1f1f22'; h.fillRect(w * .12, hh * .18, w * .76, hh * .9); h.fillStyle = '#8a8a8c';
      for (let r = 0; r < 7; r++) for (let c = 0; c < 9; c++) if (R() < .55) h.fillRect(w * (.16 + c * .08), hh * (.25 + r * .1), w * .05, hh * .055);
    } else {
      const gr = h.createLinearGradient(0, 0, 0, hh); gr.addColorStop(0, '#b9b9b6'); gr.addColorStop(1, '#7c7c7a'); h.fillStyle = gr; h.fillRect(0, 0, w, hh);
      h.fillStyle = '#9a9a98'; h.fillRect(w * .06, hh * .1, w * .2, hh * .9); h.fillRect(w * .74, hh * .05, w * .2, hh * .95);   // blurred background (columns)
      silhouette(h, w * .5, hh * .2, hh * .3);
    }
  });
  g.font = `italic ${20 * k}px Georgia`; g.textAlign = 'left'; g.fillStyle = '#3a3836';
  g.fillText(o.caption || 'Officials declined to comment on Sunday night.', px, y + ph + 30 * k);
  greek(g, R, px, y + ph + 48 * k, pw, bottom - (y + ph + 48 * k), 17 * k);
  const rx = px + pw + gap, rw = W - M - rx;
  g.fillStyle = ink; g.font = `bold ${30 * k}px Georgia`; g.textAlign = 'left';
  const sub = o.sub || ['Council Meets Late', 'As Deadline Nears'];
  sub.forEach((s, i) => fitText(g, s, rx, y + 34 * k + i * 34 * k, rw, 30 * k, 'Georgia', 'bold', 'left'));
  g.font = `italic ${19 * k}px Georgia`; g.fillText('By THE ' + (o.paper || NEWSPAPER.name).split(' ').pop() + ' STAFF', rx, y + 112 * k);
  greek(g, R, rx, y + 130 * k, rw, bottom - y - 130 * k, 17 * k);
  // bottom strip: contents + barcode
  g.fillStyle = ink; g.fillRect(M, bottom + 18 * k, W - 2 * M, 3 * k);
  g.font = `bold ${22 * k}px CapFont`; g.textAlign = 'left'; g.fillText('INSIDE', M, bottom + 58 * k);
  for (let i = 0; i < 3; i++) { greek(g, R, M + (i * (W - 2 * M - 220 * k)) / 3, bottom + 72 * k, (W - 2 * M - 260 * k) / 3, 70 * k, 15 * k); }
  const bx = W - M - 190 * k; g.fillStyle = '#fff'; g.fillRect(bx, bottom + 34 * k, 190 * k, 112 * k); g.fillStyle = ink;
  for (let i = 0, xx = bx + 10 * k; xx < bx + 180 * k; i++) { const ww = (1 + Math.floor(R() * 3)) * 2 * k; if (i % 2 === 0) g.fillRect(xx, bottom + 44 * k, ww, 80 * k); xx += ww; }
}
// neutral default front pages (sets/news.js: o.front1 / o.front2 / o.wallHeads replace them); fields: head, deck, kicker, kickerCol, photo ('silhouette' | 'building'), sub (2 lines), caption, date, ear, maxN, headH
export const FRONT1 = { head: 'MARKETS FALL AS RATES CLIMB', deck: 'Traders brace for a long week', kicker: 'EXCLUSIVE', photo: 'silhouette', sub: ['Banks Warn of', 'A Slow Winter'] };
export const FRONT2 = { head: 'CITY APPROVES NEW HARBOR BRIDGE AFTER YEARS OF DEBATE', kicker: 'SPECIAL REPORT', photo: 'building', maxN: 4, headH: 560, date: 'THURSDAY, NOVEMBER 12, 2026', sub: ['Construction to Start', 'Early Next Spring'], caption: 'The harbor front, late Wednesday.' };
export const WALL_HEADS = ['CITY COUNCIL PASSES BUDGET', 'HEAT WAVE GRIPS THE REGION', 'TECH STOCKS SOAR TO RECORD', 'SUBWAY LINE FINALLY OPENS', 'STORM KNOCKS OUT POWER', 'MAYOR UNVEILS HOUSING PLAN', 'MARKETS RALLY ON AI BOOM', 'HARBOR BRIDGE TO CLOSE', 'SCHOOLS GET NEW FUNDING', 'TRANSIT FARES GO UP', 'ELECTION NIGHT: A SWEEP', 'FACTORY JOBS RETURN'];

// print on the paper web: a repeating tile (columns, headlines, CMYK colour photos)
export function webPrint(R) {
  return canvas(512, 1024, (g, w, h) => {
    g.fillStyle = '#f3efe6'; g.fillRect(0, 0, w, h);
    for (let p = 0; p < 2; p++) {
      const y0 = p * 512, cols = 4, cw = (w - 40) / cols;
      g.fillStyle = '#1d1b19'; g.fillRect(20, y0 + 22, w - 40, 30); g.fillRect(20, y0 + 58, w - 40, 3);
      g.fillRect(20, y0 + 74, (w - 40) * (.6 + R() * .3), 26);
      for (let c = 0; c < cols; c++) {
        const x = 20 + c * cw + 4; let yy = y0 + 116;
        if (R() < .3) { const ph = 60 + R() * 70, hue = ['#7a9aaa', '#a87a86', '#b9a76a', '#5a6a72'][Math.floor(R() * 4)]; g.fillStyle = hue; g.globalAlpha = .75; g.fillRect(x, yy, cw - 8, ph); g.globalAlpha = 1; yy += ph + 8; }
        greek(g, R, x, yy, cw - 8, y0 + 500 - yy, 9, 'rgba(40,38,36,.75)');
      }
    }
  });
}
// stripes on the rollers (u = circumference): the rotation is visible; tinted by the instance colour (ink)
export function rollerTex(R, ink = false) {
  return canvas(256, 32, (g, w, h) => {
    g.fillStyle = ink ? '#d8d8d8' : '#c9ccd0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < (ink ? 70 : 24); i++) { const x = R() * w, ww = 1 + R() * (ink ? 6 : 3); g.fillStyle = R() < .5 ? `rgba(0,0,0,${ink ? .25 : .12})` : `rgba(255,255,255,${ink ? .2 : .25})`; g.fillRect(x, 0, ww, h); }
    if (!ink) { g.fillStyle = 'rgba(20,20,22,.85)'; g.fillRect(w * .5, 0, 5, h); }   // plate clamp groove
  });
}
// side of a paper reel: concentric rings, brown core
export function reelSide(R) {
  return canvas(256, 256, (g, w, h) => {
    const c = w / 2; g.fillStyle = '#f2eee6'; g.fillRect(0, 0, w, h);
    for (let r = c; r > c * .2; r -= 1.2 + R() * 2) { g.strokeStyle = `rgba(120,110,95,${.05 + R() * .12})`; g.lineWidth = .8; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#8a6a48'; g.beginPath(); g.arc(c, c, c * .2, 0, Math.PI * 2); g.fill(); g.fillStyle = '#3a2c20'; g.beginPath(); g.arc(c, c, c * .13, 0, Math.PI * 2); g.fill();
  });
}
// roof sign: letter faces (alpha = shape) and glow (bulbs along the outline); two lines from the paper name (all words but the last / the last word)
export function signTex(name = NEWSPAPER.name) {
  const ws = name.trim().split(/\s+/), l1 = ws.length > 1 ? ws.slice(0, -1).join(' ') : '', l2 = ws[ws.length - 1];
  const W = 2048, H = 980, lines = l1 ? [[l1, 300, 360], [l2, 460, 880]] : [[l2, 460, 700]];
  const shape = (g, dy = 0) => { g.textAlign = 'center'; g.textBaseline = 'alphabetic'; for (const [t, s, y] of lines) { g.font = `bold ${s}px Georgia`; let ss = s; while (g.measureText(t).width > W - 80) { ss -= 4; g.font = `bold ${ss}px Georgia`; } g.fillText(t, W / 2, y + dy); } };
  const outline = (g, f) => { for (const [t, s, y] of lines) { g.font = `bold ${s}px Georgia`; let ss = s; while (g.measureText(t).width > W - 80) { ss -= 4; g.font = `bold ${ss}px Georgia`; } f(t, W / 2, y); } };
  const face = canvas(W, H, g => {
    g.fillStyle = '#2a2420'; g.strokeStyle = '#2a2420'; g.lineWidth = 26; g.lineJoin = 'round'; g.textAlign = 'center';
    outline(g, (t, x, y) => g.strokeText(t, x, y));                    // dark rim (the side of a channel letter)
    g.fillStyle = '#f3ead2'; shape(g);
    g.globalCompositeOperation = 'source-atop'; const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.0)'); gr.addColorStop(1, 'rgba(120,90,60,.12)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d9cfb6'; g.setLineDash([0.1, 30]); g.lineCap = 'round'; g.lineWidth = 11; g.strokeStyle = '#fffaf0';
    outline(g, (t, x, y) => g.strokeText(t, x, y));                    // bulbs (white dots by day)
  });
  const glow = canvas(W, H, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#5a4c34'; shape(g);   // the face glows weaker
    g.setLineDash([0.1, 30]); g.lineCap = 'round'; g.lineWidth = 12; g.strokeStyle = '#ffffff'; g.textAlign = 'center';
    outline(g, (t, x, y) => g.strokeText(t, x, y));
  });
  const back = canvas(W, H, g => { g.fillStyle = '#3b2f28'; g.strokeStyle = '#3b2f28'; g.lineWidth = 26; g.lineJoin = 'round'; outline(g, (t, x, y) => g.strokeText(t, x, y)); shape(g); });
  return { face, glow, back, aspect: W / H };
}
// frosted glass of the meeting room: glass colour with a soft dark silhouette of a person in a suit (blurred), no face
export function frostedTex() {
  return canvas(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.filter = 'blur(14px)'; g.fillStyle = 'rgba(28,30,36,1)';
    const cx = w * .56, top = h * .2, s = h * .085;
    g.beginPath(); g.ellipse(cx, top + s * .9, s * .78, s * .95, 0, 0, Math.PI * 2); g.fill();                         // head
    g.beginPath(); g.moveTo(cx - s * 2.3, h); g.lineTo(cx - s * 2.2, top + s * 3.4); g.quadraticCurveTo(cx - s * 2.0, top + s * 2.3, cx - s * .5, top + s * 2.1);
    g.lineTo(cx + s * .5, top + s * 2.1); g.quadraticCurveTo(cx + s * 2.0, top + s * 2.3, cx + s * 2.2, top + s * 3.4); g.lineTo(cx + s * 2.3, h); g.closePath(); g.fill();   // shoulders and jacket
    g.fillStyle = 'rgba(80,84,92,1)'; g.beginPath(); g.moveTo(cx - s * .35, top + s * 2.1); g.lineTo(cx, top + s * 3.6); g.lineTo(cx + s * .35, top + s * 2.1); g.fill();  // lighter shirt collar
    g.filter = 'none';
  });
}
export function redGlowTex() {
  return canvas(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const cx = w * .82, cy = h * .1, gr = g.createRadialGradient(cx, cy, 0, cx, cy, w * .55); gr.addColorStop(0, 'rgb(255,70,50)'); gr.addColorStop(.3, 'rgb(150,26,20)'); gr.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'multiply'; g.filter = 'blur(10px)'; g.fillStyle = 'rgb(60,60,60)'; g.beginPath(); g.ellipse(w * .56, h * .3, w * .07, h * .085, 0, 0, 7); g.fill(); g.fillRect(w * .37, h * .38, w * .38, h * .62); g.filter = 'none'; });
}
// red tape label on the frosted glass (text = o.tape of sets/news.js)
export function tapeTex(text = 'CONFIDENTIAL') {
  return canvas(1024, 192, (g, w, h) => {
    g.fillStyle = '#c8261f'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < 40; i++) g.fillRect(i * 26, 0, 2, h);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 10, w, 6); g.fillRect(0, h - 16, w, 6);
    g.fillStyle = '#fbf6ee'; g.textBaseline = 'middle'; fitText(g, text, w / 2, h / 2 + 6, w - 90, 150, 'CapFont', '900');
  });
}
// light pool of a lamp on the ground (radial gradient)
export function poolTex() {
  return canvas(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}
// blinds (horizontal slats), light
export function blindsTex() {
  return canvas(64, 256, (g, w, h) => { g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(90,80,60,.28)'; g.fillRect(0, y + 6, w, 2); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y, w, 1); } });
}
// office interior behind the windows of the upper floors (back wall with cabinets and posters): colour and emission
export function officeBackTex(R) {
  return canvas(1024, 256, (g, w, h) => {
    g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w;) {
      const ww = 40 + R() * 120, kind = R();
      if (kind < .35) { g.fillStyle = ['#8a7c68', '#6f7a84', '#a39a88'][Math.floor(R() * 3)]; g.fillRect(x, h * .35, ww, h * .65); g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = h * .45; y < h; y += 24) g.fillRect(x, y, ww, 2); }
      else if (kind < .55) { g.fillStyle = ['#c46a4a', '#4a7aa0', '#e0c060', '#5c8a5a'][Math.floor(R() * 4)]; g.fillRect(x + 8, h * .2, ww * .6, h * .32); }
      else if (kind < .7) { g.fillStyle = '#4c7a32'; g.beginPath(); g.ellipse(x + ww / 2, h * .62, ww * .32, h * .25, 0, 0, 7); g.fill(); g.fillStyle = '#8a7a6a'; g.fillRect(x + ww * .35, h * .82, ww * .3, h * .18); }
      x += ww + 10 + R() * 40;
    }
    g.fillStyle = 'rgba(255,240,210,.25)'; g.fillRect(0, 0, w, h * .08);
  });
}
