// cast/in_banian_uncle.js (Cons & Coins): BANIAN UNCLE, an older man on his balcony on a Sunday morning [pack WORKER_BIG: wide body, a vest, bare neck and shoulders]. CASUAL.
// White ribbed cotton vest, a blue check lungi folded up once and knotted at the waist, a thin green towel round his neck with both ends on his chest (the one strong trait), reading glasses pushed
// up on his forehead, short grey hair going back at the temples, grey stubble, a warm smile, brown slip-on shoes. Almond skin.
import { OUT, TONE, inTone, slipOns, blush, blob, ears, spectacles, egg, area, edge, lerp } from './in_kit.js';
const C = { w: '#f8f6ef', wr: 'rgba(78,96,138,.3)', wd: '#a9b0c4', l: '#2b55a6', ll: '#4a78c6', ld: '#14295c', lw: '#e9eef8', g: '#2f9472', gl: '#f4efd9', gd: '#14533d', h: '#c4bfc2', hl: '#f1eef0', hd: '#7d7680' };
const PI = Math.PI;
// the towel round his neck, as after the morning bath: it lies on both shoulders and behind the neck, both ends hang on his chest
function towel(B) {
  const lie = p => .815 + .03 * Math.cos(2 * p) + .01 * Math.sin(5 * p + 1);
  area(B, -PI, PI, lie, 1.05, C.g, 72); edge(B, -PI, PI, p => lie(p) + .03, .012, C.gl, 72); edge(B, -PI, PI, p => lie(p) + .085, .007, C.gd, 72); edge(B, -PI, PI, lie, .013, OUT, 72);
  for (const [a, b, v] of [[-1.3, -.62, .5], [.3, .98, .43]]) {
    const low = p => v + .012 * Math.sin((p - a) * 7);
    for (let k = 0; k <= 6; k++) { const q = a + (b - a) * (k + .4) / 6.8; B.vline(q, v - .036, v + .02, .02, OUT); B.vline(q, v - .03, v + .02, .009, C.gl); }   // fringe
    area(B, a, b, low, .92, C.g, 24); edge(B, a, b, low, .012, OUT, 24); for (const d of [.05, .085]) edge(B, a, b, p => low(p) + d, .014, C.gl, 24);
    for (const q of [a, b]) B.vline(q, v, .85, .013, OUT); for (const k of [.32, .68]) B.vline(a + (b - a) * k, v + .11, .9, .007, C.gd); }
}
function banianCostume(B) {
  const skin = TONE.almond.skin;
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
  towel(B);
}
// the back of his head: full grey hair down to a level line on the neck (a point in the middle read as a beard), combed strands
function backHead(Hd) {
  Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, 1.3); c.lineTo(1.2, 1.3); c.lineTo(1.2, -.36); c.bezierCurveTo(.82, -.4, .6, -.74, 0, -.74); c.bezierCurveTo(-.6, -.74, -.82, -.4, -1.2, -.36); c.closePath(); c.fillStyle = C.h; c.fill();
    c.lineCap = 'round';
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
