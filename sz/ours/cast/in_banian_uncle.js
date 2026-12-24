// cast/in_banian_uncle.js (Cons & Coins): BANIAN UNCLE, an older man on his balcony on a Sunday morning [pack WORKER_BIG: wide body, a vest, bare neck and shoulders]. CASUAL.
// White ribbed cotton vest, a blue check lungi folded up once and knotted at the waist, a thin green towel over his left shoulder (the one strong trait; from behind that is the left of the picture), reading glasses pushed
// up on his forehead, short grey hair going back at the temples, grey stubble, a warm smile, brown slip-on shoes. Almond skin.
import { OUT, TONE, inTone, slipOns, blush, blob, ears, spectacles, egg, area, edge, lerp } from './in_kit.js';
const C = { w: '#f8f6ef', wr: 'rgba(78,96,138,.3)', wd: '#a9b0c4', l: '#2b55a6', ll: '#4a78c6', ld: '#14295c', lw: '#e9eef8', g: '#2f9472', gl: '#f4efd9', gd: '#14533d', h: '#c4bfc2', hl: '#f1eef0', hd: '#7d7680' };
const HP = Math.PI / 2, PI = Math.PI;
// a point of the body's own space: lat = towards his left, dep = towards his front (both in body half-widths), v up the torso
const at = (B, lat, dep, v) => [B.bx(v) + B.W * (lat * B.X(HP) + dep * B.X(0)), v * B.L + B.W * (lat * B.Yb(HP) + dep * B.Yb(0)) * .9];
// shapes in painter order; under = they go behind everything already drawn on the card, so they are painted last first
function paint(c, ops, under) {
  c.save(); if (under) c.globalCompositeOperation = 'destination-over'; c.lineJoin = 'round'; c.lineCap = 'round';
  for (const o of under ? ops.slice().reverse() : ops) { c.beginPath(); o.p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (o.open !== true) c.closePath(); if (o.f) { c.fillStyle = o.f; c.fill(); } else { c.lineWidth = o.w; c.strokeStyle = o.s || OUT; c.stroke(); } }
  c.restore();
}
// the towel over his left shoulder: a flat band in the body's space, from the chest up over the shoulder and down the back. [lat, dep, v] of its middle line
const PATH = [[.56, .98, .5], [.6, 1.03, .64], [.66, .97, .8], [.72, .76, .93], [.8, .34, 1.015], [.82, -.28, 1.015], [.74, -.74, .93], [.74, -.94, .8], [.74, -.97, .64], [.72, -.93, .52]], HW = .3;
function towel(B, front, from = 0, to = PATH.length - 1) {   // front = the pieces that face the camera; else the ones behind him; from..to = which pieces
  // the cloth lies on the body: never further out than the body itself is at that height; and only the near shoulder shows its width edge on
  const lie = ([a, d, v]) => [a, Math.sign(d) * Math.min(Math.abs(d), B.wp(Math.min(v, .93)) * 1.05), v], P = PATH.map(lie), near = B.K(HP) > -.15;
  const vis = Math.max(0, Math.min(1, (B.K(HP) + .92) / .1)); if (vis <= 0) return [];   // on the far shoulder, seen from his right side, there is nothing of it to see
  const ops = [], lw = B.wOut * 1.05 * vis, mids = P.map(p => at(B, ...p));
  // cloth has body: seen edge on it keeps a few centimetres of width instead of shrinking to a line
  const pt = (i, e) => { const [a, d, v] = P[i], p = at(B, a + e * HW, d, v), m = mids[i], n = mids[Math.min(PATH.length - 1, i + 1)], o = mids[Math.max(0, i - 1)], tx = n[0] - o[0], ty = n[1] - o[1], l = Math.hypot(tx, ty) || 1e-6, nx = -ty / l, ny = tx / l,
    w = (p[0] - m[0]) * nx + (p[1] - m[1]) * ny, add = Math.max(0, (near ? .036 : 0) - Math.abs(w)) * (w < 0 ? -1 : w > 0 ? 1 : e); return [p[0] + nx * add, p[1] + ny * add]; };
  const mid = (i, e, t) => { const p = pt(i, e), q = pt(i + 1, e); return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; };
  for (let i = from; i < to; i++) {
    const a = (PATH[i][0] + PATH[i + 1][0]) / 2, d = (PATH[i][1] + PATH[i + 1][1]) / 2, k = B.K(Math.atan2(a * .45, d)); if ((k > -.05) !== front || (!front && (i < 3 || i > 4))) continue;   // an end that hangs on the other side of him is hidden by him; only the fold over the shoulder shows past his outline
    ops.push({ p: [pt(i, -1), pt(i, 1), pt(i + 1, 1), pt(i + 1, -1)], f: C.g });
    if (i === 1 || i === 7) for (const t of [.3, .72]) ops.push({ p: [mid(i, -1, t), mid(i, 1, t)], w: .018, s: C.gl, open: true });
    ops.push({ p: [mid(i, -.45, 0), mid(i, -.45, 1)], w: .007, s: C.gd, open: true });
    for (const e of [-1, 1]) ops.push({ p: [pt(i, e), pt(i + 1, e)], w: lw, open: true });
    if (i === 0 || i === PATH.length - 2) { const end = i ? PATH.length - 1 : 0; ops.push({ p: [pt(end, -1), pt(end, 1)], w: lw, open: true });
      for (let j = 0; j <= 4; j++) { const p = pt(end, -.85 + j * .425); ops.push({ p: [p, [p[0], p[1] - .032]], w: .014, open: true }, { p: [p, [p[0], p[1] - .028]], w: .006, s: C.gl, open: true }); } }
  }
  return ops;
}
let seen = null;
function banianCostume(B) {
  const c = B.c, skin = TONE.almond.skin;
  B.band(0, 1, C.w); for (let p = -3.1; p < 3.1; p += .135) B.vline(p, .44, .985, .0075, C.wr);                                       // ribbed white cotton
  B.curve([[-.62, .575], [-.3, .535], [0, .525], [.3, .535], [.62, .575]], .012, C.wd);                                                // the soft fold over his belly
  // the deep neck and the wide armholes: bare skin, each edge a sewn band
  const neck = p => .775 + .2 * Math.abs(p / .56) ** 2.2, arm = m => p => .66 + .34 * Math.abs((p - m) / .66) ** 2.4, nape_ = p => .9 + .08 * Math.abs((p - PI) / .5) ** 2;
  for (const [a, b, lo] of [[-.56, .56, neck], [.92, 2.24, arm(1.58)], [-2.24, -.92, arm(-1.58)], [PI - .5, PI + .5, nape_]]) { area(B, a, b, lo, 1.05, skin); edge(B, a, b, p => lo(p) - .03, .007, C.wd); edge(B, a, b, lo, .012, OUT); }
  B.curve([[-.16, .9], [-.05, .875], [.01, .882]], .006, 'rgba(150,88,60,.6)'); B.curve([[.16, .9], [.06, .876]], .006, 'rgba(150,88,60,.6)');   // collarbones
  // the check lungi, folded up once
  B.band(0, .42, C.l); for (let p = -3.14; p < 3.1; p += .34) { B.vline(p, .02, .42, .042, C.ld); B.vline(p + .17, .02, .42, .008, C.lw); } for (const v of [.07, .17, .28]) { B.hline(v, .032, C.ld); B.hline(v + .055, .007, C.lw); }
  const fold = p => .175 + .075 * Math.sin(Math.max(-1.35, Math.min(1.35, p)) * 1.1);                                                 // the turned-up half, its edge running slantwise
  area(B, -PI, PI, fold, .42, C.ll, 72); for (let p = -3.05; p < 3.1; p += .34) { B.vline(p, .27, .4, .036, C.l); B.vline(p + .17, .27, .4, .007, C.lw); } B.hline(.335, .03, C.l); B.hline(.29, .007, C.lw); B.hline(.385, .007, C.lw);
  edge(B, -PI, PI, p => fold(p) - .022, .014, C.ld, 72); edge(B, -PI, PI, fold, .013, OUT, 72);
  B.band(.405, .47, C.l); B.hline(.405, .012, OUT); B.hline(.47, .013, OUT); B.hline(.438, .007, C.lw);                              // the rolled top
  B.spot(.14, .43, q => { q.lineJoin = 'round'; for (const [pts, col] of [[[[-.03, .0], [-.052, -.095], [.0, -.085], [.012, -.005]], C.l], [[[.0, .0], [.028, -.11], [.068, -.082], [.036, .0]], C.ll]]) { q.beginPath(); pts.forEach((z, i) => i ? q.lineTo(z[0], z[1]) : q.moveTo(z[0], z[1])); q.closePath(); q.fillStyle = col; q.fill(); q.lineWidth = .009; q.strokeStyle = OUT; q.stroke(); }
    q.beginPath(); q.ellipse(.006, .002, .045, .03, -.25, 0, 7); q.fillStyle = C.ll; q.fill(); q.lineWidth = .009; q.stroke(); q.beginPath(); q.moveTo(-.024, -.006); q.quadraticCurveTo(.004, .018, .032, .004); q.lineWidth = .006; q.strokeStyle = C.ld; q.stroke(); });   // the knot
  seen = { m: c.getTransform(), B };
  c.restore(); paint(c, towel(B, false), true); c.save(); B.egg(); c.clip();
}
// the back of his head: thinning at the crown, a level hair line above the neck (a point in the middle read as a beard), combed strands
function backHead(Hd) {
  Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, 1.3); c.lineTo(1.2, 1.3); c.lineTo(1.2, -.12); c.bezierCurveTo(.92, -.16, .86, -.42, .6, -.45); c.quadraticCurveTo(0, -.36, -.6, -.45); c.bezierCurveTo(-.86, -.42, -.92, -.16, -1.2, -.12); c.closePath(); c.fillStyle = C.h; c.fill();
    c.beginPath(); c.ellipse(-.04, .46, .36, .24, 0, 0, 7); c.fillStyle = TONE.almond.skin; c.globalAlpha = Hd.back * .85; c.fill(); c.globalAlpha = Hd.back; c.lineCap = 'round';
    for (const [x0, y0, x1, y1, col] of [[-.5, .5, -.62, -.02, C.hd], [-.3, .14, -.34, -.38, C.hl], [0, .14, 0, -.5, C.hd], [.3, .14, .36, -.38, C.hl], [.5, .5, .66, -.02, C.hd], [-.3, .72, .3, .74, C.hd], [-.6, .82, -.24, 1.0, C.hl], [.24, 1.0, .62, .8, C.hl]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 - .06, (y0 + y1) / 2 + .03, x1, y1); c.lineWidth = .035; c.strokeStyle = col; c.stroke(); }
    c.globalAlpha = 1; });
}
const ear = (c, sg) => { c.beginPath(); c.ellipse(sg * .04, 0, .13, .2, 0, 0, 7); c.fillStyle = TONE.almond.skin; c.fill(); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.arc(sg * .04, 0, .07, -1.2, 1.6); c.lineWidth = .03; c.strokeStyle = 'rgba(120,60,40,.7)'; c.stroke(); };
// short grey hair, high on the forehead and back at the temples
const HAIR = c => { c.beginPath(); c.moveTo(-1.04, -.02); c.bezierCurveTo(-1.18, .74, -.62, 1.17, 0, 1.17); c.bezierCurveTo(.62, 1.17, 1.18, .74, 1.04, -.02); c.lineTo(.9, .2); c.quadraticCurveTo(.88, .66, .56, .76); c.quadraticCurveTo(.34, 1.0, .1, .9); c.quadraticCurveTo(-.2, .78, -.36, .93); c.quadraticCurveTo(-.82, .82, -.9, .2); c.closePath(); };
const def = {
  name: 'banian_uncle', from: 'worker_big', casual: 1, base: C.w, hairCol: null, brow: C.hd, browMin: 1, mouthY: -.56, temple: C.h,
  hair(Hd) { if (Hd.back < .6) { Hd.side(-1, -.12, .55, .11, C.h); Hd.side(1, -.12, .55, .11, C.h); } if (Hd.back > .02) backHead(Hd); },
  hairTop(Hd) { if (Hd.back < .6) blob(Hd, HAIR, C.h, [[-.7, .72, -.3, 1.05], [-.05, .98, .5, 1.04], [.6, .84, .92, .48]], C.hd); ears(Hd, ear, -.1); if (Hd.back > .6) for (const sg of [-1, 1]) Hd.frame(c => { c.save(); c.translate(sg * 1.01, -.14); ear(c, sg); c.restore(); }); },
  extra(Hd) { if (!seen) return; const c = Hd.c; c.save(); c.beginPath(); c.rect(-9, -9, 18, 18); c.arc(Hd.cx, Hd.cy, Hd.R * 1.03, 0, Math.PI * 2, true); c.clip('evenodd'); c.setTransform(seen.m); paint(c, towel(seen.B, true), false); c.restore(); },
  G: { R: .26, TL: .6, BW: .2, th: .345, sh: .345, ua: .3, fa: .29, shW: .17, shDrop: .18, hipW: .09, foot: .088, ankle: .06, handL: .135, handW: .098, cuffL: .045 }, bodyW: 1.45, top: .74, flare: 1.0, wp: egg(.36, .68), arm: [.06, .52, -.76], sp: .98,
  face(c, E) {
    c.fillStyle = 'rgba(128,116,120,.55)'; for (let i = 0; i < 34; i++) { const a = -2.55 + (i % 17) * .118, r = .72 + (i % 3) * .07 + (i > 16 ? .035 : 0); c.beginPath(); c.arc(Math.cos(a) * r * .9, Math.sin(a) * r * .9 - .04, .014, 0, 7); c.fill(); }   // grey stubble
    blush(c, TONE.almond, -.34);
    c.lineWidth = .022; c.strokeStyle = 'rgba(140,80,56,.55)'; c.lineCap = 'round'; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(sg * .52, -.04); c.lineTo(sg * .63, -.01); c.moveTo(sg * .52, -.13); c.lineTo(sg * .62, -.17); c.stroke(); }   // the lines a smile leaves by the eyes
    spectacles(c, { eyeX: .27, eyeY: .5 }, { kind: 'rect', col: '#6a3a22', lw: .06, r: .17, tint: 'rgba(196,228,250,.75)' });                          // reading glasses up on the forehead
  },
  costume: banianCostume, boot: slipOns('#7d4f2c', '#2e1a10'),
  EX: { calm: { open: .66, browA: 1, browY: .02, smile: .9, mw: .17 }, smile: { squint: 1, browA: 1, smile: 1, mw: .21 } },
};
export const BANIAN_UNCLE = inTone(def, TONE.almond, TONE.almond.hand, .04);
