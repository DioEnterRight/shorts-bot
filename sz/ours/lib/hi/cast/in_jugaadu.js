// cast/in_jugaadu.js (Cons & Coins): JUGAADU, the young hustler of the bazaar who always has an idea [pack CYCLIST: slim, sneakers]. CASUAL.
// A big cloud of dark curls that leans to one side (the one strong trait), an open leaf-green zip jacket with a silver zip, cream ribbed hem and cuffs over a yellow tee with two red stripes,
// plum jeans, white sneakers with red laces. Brown skin. No logo anywhere.
import { OUT, SILV, TONE, inTone, blush, LWH, SNEAK, area, edge, circ, clamp, hash } from './in_kit.js';
const C = { j: '#2f9d58', jl: '#74cf8a', jd: '#155c34', r: '#f6e7c3', rd: '#b79b65', t: '#ffd34d', td: '#c78e14', s: '#e04a34', p: '#5b3672', pd: '#33194a', h: '#35201f', hl: '#9a6043', hd: '#1f1214' }, PI = Math.PI;
const F = .5;   // the jacket's front edges
function jugaaduCostume(B) {
  B.band(0, 1, C.t); for (const v of [.52, .6]) { B.hline(v, .034, C.s, -.8, .8); } B.curve([[-.3, .28], [-.05, .31], [.25, .285]], .008, C.td);   // the tee
  B.curve([[-.36, .985], [-.2, .9], [0, .875], [.2, .9], [.36, .985]], .03, C.s); B.poly([[-.3, 1], [.3, 1], [.16, .925], [0, .905], [-.16, .925]], TONE.brown.skin);
  B.band(0, .17, C.p); B.hline(.17, .012, OUT); B.vline(0, 0, .17, .01, C.pd); B.vline(PI, 0, .17, .01, C.pd);                           // jeans
  // the jacket, open in front
  const a = F, b = 2 * PI - F; area(B, a, b, .14, 1.05, C.j, 72); for (const p of [1.57, 2 * PI - 1.57]) B.vline(p, .24, .82, .01, C.jd);
  area(B, a, b, .13, .235, C.r, 72); for (let p = a + .06; p < b; p += .13) B.vline(p, .14, .228, .008, C.rd); B.hline(.235, .012, OUT, a, b); B.hline(.13, .013, OUT, a, b);   // ribbed hem
  for (const sg of [-1, 1]) { B.vline(sg * F, .13, .97, .032, OUT); B.vline(sg * F, .14, .97, .016, SILV);                                 // the zip's two edges
    B.poly([[sg * .8, .33], [sg * .9, .31], [sg * 1.12, .49], [sg * 1.02, .51]], C.jl, OUT, .009);                                        // slanted pocket
    B.poly([[sg * .3, 1], [sg * .44, .84], [sg * .82, .87], [sg * .9, .99]], C.r, OUT, .011); for (const q of [.46, .58, .7]) B.curve([[sg * q, .865], [sg * (q - .02), .965]], .008, C.rd);   // ribbed collar
    B.vline(sg * .66, .27, .8, .009, C.jl); }
  B.panel(1.3, 2 * PI - 1.3, .9, .99, C.r); B.hline(.9, .012, OUT, 1.0, 2 * PI - 1.0); for (let p = 1.4; p < 4.9; p += .16) B.vline(p, .91, .98, .008, C.rd);     // the collar behind
  B.hline(.72, .01, C.jd, PI - 1.4, PI + 1.4); B.vline(PI, .24, .72, .008, C.jd);                                                          // yoke and seam on the back
}
// the cloud of curls: [x, y, r] in head units, leaning to his left (the picture's right from the front). From behind the same cloud, mirrored
const CLOUD = [[-1.02, .2, .27], [-1.12, .6, .32], [-.86, 1.0, .36], [-.42, 1.3, .38], [.12, 1.46, .4], [.66, 1.34, .4], [1.08, .98, .37], [1.2, .54, .33], [1.04, .16, .26], [-.45, .86, .34], [.1, .98, .4], [.62, .86, .36]];
const FRINGE = [[-.8, .66, .22], [-.48, .77, .24], [-.1, .73, .21], [.24, .8, .24], [.58, .74, .23], [.86, .54, .2]];
const swirl = (c, x, y, r, k, col, lw = .05) => { c.beginPath(); for (let i = 0; i <= 16; i++) { const u = i / 16, a = k + u * 4.6, q = r * (.72 - .5 * u); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.lineWidth = lw; c.lineCap = 'round'; c.strokeStyle = col; c.stroke(); };
function curls(Hd) {
  const back = Hd.back > .5, m = back ? -1 : 1, slide = back ? -Hd.fx * .1 : Hd.fx * .1, X = x => m * x + slide, lw = LWH(Hd);
  const L = [...CLOUD, ...(back ? [[-.8, .5, .3], [-.42, .42, .34], [0, .44, .36], [.42, .42, .34], [.8, .5, .3], [-.84, .05, .26], [-.5, -.08, .3], [-.1, -.1, .32], [.3, -.1, .3], [.66, -.04, .28], [.9, .1, .2], [-.4, -.36, .2], [0, -.42, .22], [.38, -.36, .2]] : FRINGE)];
  Hd.frame(c => {
    c.lineJoin = 'round'; const out = () => { c.beginPath(); for (const [x, y, r] of CLOUD) circ(c, X(x), y, r); };
    c.save(); c.beginPath(); c.rect(-5, -5, 10, 10); c.arc(0, 0, .99, 0, 7, true); c.clip('evenodd'); out(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.restore();
    if (!back) { c.save(); c.beginPath(); for (const [x, y, r] of FRINGE) circ(c, x * (1 - .1 * Math.abs(Hd.fx)) + Hd.fx * .16, y, r); c.lineWidth = .05; c.strokeStyle = OUT; c.stroke(); c.restore(); }
    c.fillStyle = C.h; out(); c.fill(); c.beginPath(); c.moveTo(-.95, .3); c.lineTo(-.6, 1.2); c.lineTo(.7, 1.3); c.lineTo(1, .3); c.lineTo(.8, .62); c.lineTo(-.8, .62); c.closePath(); if (!back) c.fill();
    c.beginPath(); for (const [x, y, r] of L.slice(CLOUD.length)) circ(c, back ? X(x) : x * (1 - .1 * Math.abs(Hd.fx)) + Hd.fx * .16, y, r); c.fill();
    if (back) { c.beginPath(); c.moveTo(-.95, .2); c.lineTo(-.6, 1.1); c.lineTo(.6, 1.1); c.lineTo(.95, .2); c.lineTo(.5, -.2); c.lineTo(-.5, -.2); c.closePath(); c.fill(); }
    L.forEach(([x, y, r], i) => { const px = i < CLOUD.length || back ? X(x) : x * (1 - .1 * Math.abs(Hd.fx)) + Hd.fx * .16; swirl(c, px, y, r, hash(i * 3.1) * 6.28, i % 3 === 1 ? C.hd : C.hl, i % 3 === 1 ? .05 : .042); });
    // the light's edge on the cloud, on the sun's side
    const lx = Hd.l2[0] * Hd.ux[0] + Hd.l2[1] * Hd.ux[1], ly = Hd.l2[0] * Hd.uy[0] + Hd.l2[1] * Hd.uy[1], la = Math.atan2(ly, lx); c.save(); out(); c.clip(); c.strokeStyle = 'rgba(255,226,180,.8)'; c.lineWidth = .085;
    for (const [x, y, r] of CLOUD) { const px = X(x), d = Math.cos(Math.atan2(y - .5, px) - la) * Math.min(1, Math.hypot(px, y - .5)); if (d < .45 || Math.hypot(px, y) < 1.05) continue; c.beginPath(); c.arc(px, y, r, la - .8, la + .8); c.stroke(); } c.restore();
  });
}
const ear = (Hd, sg) => Hd.frame(c => { c.save(); c.translate(sg * 1.0, -.2); c.beginPath(); c.ellipse(sg * .03, 0, .12, .17, 0, 0, 7); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke(); c.fillStyle = TONE.brown.skin; c.fill(); c.restore(); });
const def = {
  name: 'jugaadu', from: 'cyclist', casual: 1, base: C.t, hairCol: null, brow: C.hd, browMin: 1, eyeY: -.16, mouthY: -.6, legCol: '#5b3672',
  hair(Hd) { if (Hd.back < .6) { Hd.side(-1, -.2, .55, .13, C.h); Hd.side(1, -.2, .55, .13, C.h); } },
  hairTop(Hd) { if (Hd.back > .5) for (const sg of [-1, 1]) ear(Hd, sg); curls(Hd); },
  G: { R: .26, TL: .55, BW: .19, th: .35, sh: .35, ua: .285, fa: .275, shW: .135, shDrop: .145, hipW: .075, foot: .088, handL: .13, handW: .088, cuffL: .06 }, bodyW: 1.24, top: .84, flare: 1.04, arm: [.05, .48, -.78], sp: 1.0,
  face(c) { blush(c, TONE.brown, -.34); },
  costume: jugaaduCostume, boot: { ...SNEAK, lace: C.s },
  EX: { calm: { wide: .85, browA: 1, browY: .03, browAsym: .5, smile: .8, mw: .15, mouthX: .55 }, smile: { wide: .85, browA: 1, browY: .05, smile: 1, mopen: .35, teeth: 1, mw: .2 }, laugh: { squint: 1, browA: 1, browY: .08, smile: 1, mopen: .85, teeth: 1, tongue: 1, mw: .27 },
    raise: { wide: .85, browA: 1, browY: .07, browAsym: 1.9, smile: .5, mw: .13, mouthX: .8 }, sulk: { open: .5, lidTilt: -.3, browA: 1, browTilt: -.5, browY: .02, smile: -1, mw: .11, puff: 1, lookX: -1, lookY: -.6 },
    proud: { open: .32, browA: 1, browY: .1, browTilt: -.15, smile: 1, mw: .19, mouthX: .5 }, idea: { wide: 1, lookY: .9, browA: 1, browY: .17, browTilt: -.2, smile: 1, mopen: .55, teeth: 1, mw: .21 },
    pitch: { wide: .95, lookX: .4, browA: 1, browY: .1, browTilt: -.3, smile: .9, mopen: .4, teeth: 1, mw: .18 }, caught: { wide: 1, lookX: -1, browA: 1, browY: .12, browTilt: -.7, smile: .1, mopen: .3, teeth: 2, mw: .22, sweat: .7 } },
};
export const JUGAADU = inTone(def, TONE.brown, C.r, .2);
