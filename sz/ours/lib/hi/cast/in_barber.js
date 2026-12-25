// cast/in_barber.js (Cons & Coins): BARBER, the barber uncle of the bazaar [pack DRIVER_STACHE: solid body, moustache].
// A grand moustache whose curled tips stand out past his face (the one strong trait), moustache and combed-back hair dyed henna brown with a few grey strands at the temples, a plum bib apron over a
// pale green shirt, a plain tan pocket on the bib that holds a cream comb and a pair of steel scissors, dark brown trousers, brown laced shoes. Almond skin.
import { OUT, TONE, SILV, SILVD, inTone, blob, bags, button, area, edge, clamp, lerp } from './in_kit.js';
const C = { s: '#cfe3cf', sl: '#eef6ea', sd: '#86a58c', a: '#8a2f55', al: '#b4537c', ad: '#551a35', pi: '#f3dfb8', p: '#d59a58', pd: '#7d4f22', t: '#4a3430', h: '#8a3c20', hl: '#cc7a45', hd: '#4f1e10', g: '#b9aea6', comb: '#fff1cf' }, PI = Math.PI;
const bib = p => { const q = Math.abs(p); return q < .62 ? .845 : q < 1.02 ? lerp(.845, .56, ((q - .62) / .4) ** .7) : .56 - .03 * (q - 1.02); };
const comb = q => { q.lineJoin = 'round'; q.beginPath(); q.moveTo(-.024, -.07); q.lineTo(-.024, .085); q.quadraticCurveTo(-.022, .102, -.004, .102); q.lineTo(.006, .1); q.lineTo(.006, -.07); q.closePath(); q.lineWidth = .017; q.strokeStyle = OUT; q.stroke(); q.fillStyle = C.comb; q.fill();
  for (let i = 0; i < 8; i++) { const y = .09 - i * .0165; q.beginPath(); q.moveTo(.004, y); q.lineTo(.032, y); q.lineWidth = .0125; q.strokeStyle = OUT; q.stroke(); q.lineWidth = .0062; q.strokeStyle = C.comb; q.stroke(); } };
const scissors = q => { q.lineCap = 'round'; for (const sg of [-1, 1]) { q.beginPath(); q.moveTo(-sg * .018, -.08); q.lineTo(sg * .018, .028); q.lineWidth = .024; q.strokeStyle = OUT; q.stroke(); q.lineWidth = .012; q.strokeStyle = SILV; q.stroke(); }
  for (const sg of [-1, 1]) { q.beginPath(); q.ellipse(sg * .03, .062, .022, .03, -sg * .35, 0, 7); q.lineWidth = .025; q.strokeStyle = OUT; q.stroke(); q.lineWidth = .0125; q.strokeStyle = SILV; q.stroke(); } q.beginPath(); q.arc(0, -.024, .007, 0, 7); q.fillStyle = SILVD; q.fill(); };
function barberCostume(B) {
  B.band(0, 1, C.s); for (let p = -3.1; p < 3.1; p += .23) B.vline(p, .2, .96, .0065, C.sd);                                            // striped shirt
  B.band(0, .16, C.t); B.hline(.16, .011, OUT); B.vline(PI, 0, .16, .009, '#241614');                                                     // trousers
  for (const sg of [-1, 1]) B.poly([[sg * .03, .87], [sg * .42, .91], [sg * .3, 1], [sg * .02, 1]], C.sl, OUT, .008);                    // open collar
  B.poly([[-.1, .99], [.1, .99], [0, .86]], TONE.almond.skin, OUT, .006);
  for (const sg of [-1, 1]) { B.vline(sg * .56, .8, .97, .058, OUT); B.vline(sg * .56, .8, .97, .042, C.al); }                          // straps of the bib
  area(B, -1.62, 1.62, .06, bib, C.a); edge(B, -1.62, 1.62, bib, .013, OUT); edge(B, -1.5, 1.5, p => bib(p) - .034, .011, C.pi); for (const sg of [-1, 1]) B.vline(sg * 1.62, .06, .55, .013, OUT);
  B.hline(.06, .013, OUT, -1.62, 1.62); B.hline(.1, .01, C.pi, -1.56, 1.56);
  for (const [p, v0, v1] of [[-.95, .14, .4], [.95, .14, .42], [-.5, .12, .24], [.52, .12, .25]]) B.vline(p, v0, v1, .008, C.ad);          // folds
  for (const sg of [-1, 1]) button(B, sg * .54, .8, .015, SILV, SILVD);
  // the pocket on the bib with the comb and the scissors standing in it
  B.spot(-.24, .575, comb); B.spot(.2, .575, scissors);
  B.poly([[-.47, .5], [-.38, .335], [.38, .335], [.47, .5], [.47, .56], [-.47, .56]], C.p, OUT, .012); B.hline(.525, .008, C.pd, -.43, .43); B.vline(0, .35, .52, .007, C.pd);
  // behind: the straps cross and the band is tied in a bow
  for (const sg of [-1, 1]) for (const [w, col] of [[.056, OUT], [.04, C.al]]) for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1.06) / 6; B.curve([[PI - sg * lerp(.6, -.75, a), lerp(.95, .56, a)], [PI - sg * lerp(.6, -.75, b), lerp(.95, .56, b)]], w, col); }
  area(B, 1.6, 2 * PI - 1.6, .5, () => .545, C.al); for (const v of [.5, .545]) B.hline(v, .01, OUT, 1.6, 2 * PI - 1.6);
  B.spot(PI, .52, c => { c.lineJoin = 'round'; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(sg * .006, 0); c.lineTo(sg * .045, -.15); c.lineTo(sg * .075, -.135); c.lineTo(sg * .02, 0); c.closePath(); c.fillStyle = C.al; c.fill(); c.lineWidth = .009; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(sg * .05, .06, sg * .09, .02); c.quadraticCurveTo(sg * .08, -.035, 0, 0); c.fill(); c.stroke(); } c.beginPath(); c.arc(0, 0, .016, 0, 7); c.fill(); c.stroke(); });
}
// the face's own frame (cast/figure.js drawHead), open at the head's edge: the moustache's tips stand out past it. The expression is the one drawn just before.
let now = null;
const onFace = (Hd, fn) => { const c = Hd.c, R = Hd.R, kx = lerp(1, .9, Math.abs(Hd.fx)); c.save(); c.transform(Hd.ux[0] * R * kx, Hd.ux[1] * R * kx, Hd.uy[0] * R, Hd.uy[1] * R, Hd.cx + Hd.fx * R * .2, Hd.cy + Hd.fy * R * .12); fn(c); c.restore(); };
function moustache(Hd) {
  if (Hd.back > .5) return; const E = now || {}, s = (E.smile || 0) * .05 - (E.puff || 0) * .03, w = 1 + .05 * (E.mopen || 0);
  onFace(Hd, c => { c.lineJoin = 'round'; c.lineCap = 'round';
    for (const sg of [-1, 1]) { const X = x => sg * x * w; c.beginPath(); c.moveTo(0, -.35); c.bezierCurveTo(X(.14), -.25, X(.36), -.27, X(.56), -.36 + s * .4); c.bezierCurveTo(X(.74), -.43 + s, X(.92), -.38 + s, X(.95), -.22 + s); c.bezierCurveTo(X(.96), -.1 + s, X(.89), -.02 + s, X(.8), -.03 + s);
      c.bezierCurveTo(X(.93), .1 + s, X(1.16), .02 + s, X(1.17), -.2 + s); c.bezierCurveTo(X(1.17), -.5 + s, X(.86), -.63 + s, X(.58), -.6 + s * .4); c.bezierCurveTo(X(.36), -.59, X(.14), -.56, 0, -.47); c.closePath();
      c.lineWidth = .12; c.strokeStyle = OUT; c.stroke(); c.fillStyle = C.h; c.fill(); }
    for (const sg of [-1, 1]) for (const [a, b, d, e, f, g, l, col] of [[.1, -.39, .4, -.33, .66, -.45, .035, C.hl], [.14, -.47, .4, -.46, .72, -.53, .03, C.hd], [.72, -.46, 1.02, -.42, 1.05, -.18, .035, C.hl]]) { c.beginPath(); c.moveTo(sg * a * w, b + s * a); c.quadraticCurveTo(sg * d * w, e + s, sg * f * w, g + s); c.lineWidth = l; c.strokeStyle = col; c.stroke(); } });
}
// thick hair combed back from a high forehead, in waves
const HAIR = c => { c.beginPath(); c.moveTo(-1.02, -.02); c.bezierCurveTo(-1.2, .5, -1.02, 1.02, -.62, 1.16); c.bezierCurveTo(-.36, 1.42, .3, 1.46, .62, 1.18); c.bezierCurveTo(1.02, 1.04, 1.2, .5, 1.02, -.02); c.lineTo(.9, .3); c.bezierCurveTo(.84, .52, .7, .66, .5, .74); c.quadraticCurveTo(.2, .9, -.12, .8); c.quadraticCurveTo(-.5, .8, -.72, .58); c.quadraticCurveTo(-.88, .44, -.9, .26); c.closePath(); };
function backHead(Hd) { Hd.frame(c => { c.globalAlpha = Hd.back; const x0 = -Hd.fx * .3; c.beginPath(); c.moveTo(-1.3, 1.4); c.lineTo(-1.3, -.12); c.quadraticCurveTo(-.76, -.2, -.6, -.42); c.quadraticCurveTo(0, -.66, .6, -.42); c.quadraticCurveTo(.76, -.2, 1.3, -.12); c.lineTo(1.3, 1.4); c.closePath(); c.fillStyle = C.h; c.fill(); c.lineWidth = .045; c.strokeStyle = OUT; c.lineCap = 'round'; c.stroke();
  for (const [a, h, l, col, w] of [[-.9, .3, .4, C.g, .06], [-.8, .12, .3, C.g, .05], [.9, .3, .4, C.g, .06], [.8, .12, .3, C.g, .05], [-.58, .5, .7, C.hl, .04], [-.3, .5, .8, C.hd, .04], [0, .5, .9, C.hl, .04], [.3, .5, .8, C.hd, .04], [.58, .5, .7, C.hl, .04]]) { c.beginPath(); c.moveTo(x0 + a * .8, h); c.quadraticCurveTo(x0 * .5 + a * 1.06, h - l * .5, a * .84, h - l); c.lineWidth = w; c.strokeStyle = col; c.stroke(); } c.globalAlpha = 1; }); }
const ear = (Hd, sg) => Hd.frame(c => { c.save(); c.translate(sg * 1.0, -.16); c.beginPath(); c.ellipse(sg * .03, 0, .12, .18, 0, 0, 7); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke(); c.fillStyle = TONE.almond.skin; c.fill(); c.restore(); });
const def = {
  name: 'barber', from: 'driver_stache', base: C.s, hairCol: null, brow: C.hd, browMin: 1, eyeY: -.02, mouthY: -.7, legCol: '#3b2422',
  hair(Hd) { if (Hd.back < .6) { Hd.side(-1, -.34, .8, .13, C.h); Hd.side(1, -.34, .8, .13, C.h); } if (Hd.back > .02) backHead(Hd); },
  hairTop(Hd) {
    blob(Hd, HAIR, C.h, [[-.84, .5, -.5, 1.1], [-.5, .84, .1, 1.24], [.1, .92, .56, 1.12], [.62, .76, .92, .56]], C.hl);
    if (Hd.back > .5) { Hd.frame(c => { c.globalAlpha = clamp((Hd.back - .5) * 2); c.beginPath(); c.arc(0, 0, .98, .12, PI - .12); c.closePath(); c.fillStyle = C.h; c.fill(); c.strokeStyle = C.hl; c.lineWidth = .04; c.lineCap = 'round'; const x0 = -Hd.fx * .3; for (const [p, col] of [[-.58, C.hl], [-.3, C.hd], [0, C.hl], [.3, C.hd], [.58, C.hl]]) { c.strokeStyle = col; c.beginPath(); c.moveTo(x0 + p * .35, 1.16); c.quadraticCurveTo(x0 + p * .8, .9, x0 + p * .8, .5); c.stroke(); } c.globalAlpha = 1; }); for (const sg of [-1, 1]) ear(Hd, sg); }
    if (Hd.back < .4) Hd.frame(c => { c.lineCap = 'round'; c.strokeStyle = C.g; for (const sg of [-1, 1]) { if (sg * Hd.fx > .5) continue; for (const [d, y] of [[0, .3], [.09, .36], [.18, .44]]) { const x = sg * (.97 - d); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x * 1.03, y - .14, x * 1.0, y - .3); c.lineWidth = .045; c.stroke(); } } });   // grey strands at the temples
    moustache(Hd);
  },
  G: { R: .265, TL: .62, BW: .21, th: .325, sh: .325, ua: .31, fa: .3, shW: .16, shDrop: .17, hipW: .085, foot: .09, handL: .135, handW: .096, cuffL: .065, bootK: 1.08 }, bodyW: 1.32, top: .76, flare: 1.04, arm: [.06, .42, -.8], sp: .97,
  face(c, E) { now = E; bags(c, def, .4); },
  costume: barberCostume, boot: { col: '#5b3826', sole: '#23130c', lace: '#d9b98a' },
  EX: { calm: { open: .8, browA: 1, browY: .02, smile: .35, mw: .12 }, smile: { open: .6, browA: 1, browY: .05, smile: 1, mw: .18 }, laugh: { squint: 1, browA: 1, browY: .1, smile: 1, mopen: .55, teeth: 1, mw: .24 },
    raise: { open: .72, browA: 1, browY: .07, browAsym: 1.9, smile: -.1, mw: .11, mouthX: .3 }, sulk: { open: .45, lidTilt: .45, browA: 1, browTilt: .6, browY: -.05, smile: -1, mw: .11, puff: 1, lookX: -1 },
    proud: { open: .3, browA: 1, browY: .1, browTilt: -.15, smile: .95, mw: .17 }, idea: { wide: 1, lookY: .7, browA: 1, browY: .13, browTilt: -.2, smile: .9, mopen: .35, teeth: 1, mw: .17 },
    order: { wide: .9, lookX: .5, browA: 1, browTilt: .85, browY: -.02, smile: -.5, mopen: .5, mw: .15 }, inspect: { open: .5, squint: .35, lookY: -.8, browA: 1, browAsym: -1.2, browY: .04, smile: -.2, mw: .08, mouthX: -.6 } },
};
export const BARBER = inTone(def, TONE.almond, C.sl, .28);
