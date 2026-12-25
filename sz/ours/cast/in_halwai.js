// cast/in_halwai.js (Cons & Coins): HALWAI, the sweet and samosa seller [pack COOK: round body, short legs]. Round and quick.
// A big soft puffed cloth cap, cream with turquoise stripes on a turquoise band (the one strong trait), a round belly in a turquoise half-sleeved kurta with three cream buttons, a side pocket with a cream wiping cloth hanging out of it (at his right hip), a pink check gamcha
// over his left shoulder (from behind that is the left of the picture), rosy cheeks, a short dark moustache, short legs in dark blue trousers, red-brown slip-on shoes. Wheat skin.
import { OUT, TONE, inTone, slipOns, tache, blush, mkHat, egg, button, area, edge, checks, lerp } from './in_kit.js';
const C = { k: '#25a39a', kl: '#6fd0c4', kd: '#0f625f', cr: '#fff3d8', crd: '#cbb68c', t: '#2f3560', g: '#ffe9dc', ch: '#d3336f', h: '#2c1f1e', hl: '#7d6660' }, PI = Math.PI;
function halwaiCostume(B) {
  B.band(0, 1, C.k); B.band(0, .115, C.t); B.hline(.115, .014, OUT);
  B.band(.125, .16, C.kl); B.hline(.16, .008, C.kd);                                                                                   // hem band
  for (const sg of [-1, 1]) { B.vline(sg * 1.57, .12, .3, .012, C.kd); for (const [p, v0, v1] of [[1.1, .2, .42], [.75, .18, .3], [2.2, .2, .45]]) B.vline(sg * p, v0, v1, .009, C.kd); }
  B.poly([[-.1, .47], [.1, .47], [.1, .96], [-.1, .96]], C.kl, C.kd, .009); for (const v of [.53, .67, .81]) button(B, 0, v, .019, C.cr, C.crd);      // placket
  for (const sg of [-1, 1]) B.curve([[sg * .13, .54], [sg * .3, .57], [sg * .46, .55]], .009, C.kd);                                      // the cloth pulls at the belly
  for (const sg of [-1, 1]) B.poly([[sg * .02, .9], [sg * .4, .925], [sg * .3, .985], [sg * .02, .985]], C.kl, OUT, .008);
  // the gamcha over his left shoulder, one end in front, one behind
  B.poly([[-1.75, .24], [-1.15, .24], [-1.1, .4], [-1.8, .4]], C.kl, OUT, .012); B.hline(.375, .008, C.kd, -1.78, -1.12); B.poly([[-1.66, .4], [-1.6, .3], [-1.44, .27], [-1.32, .31], [-1.24, .4], [-1.4, .455], [-1.54, .43]], C.cr, OUT, .01); B.vline(-1.45, .29, .42, .008, C.crd);   // his side pocket with a wiping cloth
  for (const [a, b, v] of [[.5, 1.12, .36], [PI - 1.12, PI - .5, .44]]) { area(B, a, b, v, 1.02, C.g); checks(B, a, b, v, .97, 4, 8, C.ch, .013); B.hline(v + .04, .026, C.ch, a, b); B.hline(v, .012, OUT, a, b); B.vline(a, v, .99, .013, OUT); B.vline(b, v, .99, .013, OUT); for (let i = 0; i <= 5; i++) B.vline(lerp(a, b, i / 5), v - .036, v, .011, i % 2 ? C.ch : OUT); }
  area(B, 1.12, PI - 1.12, .84, 1.02, C.g); checks(B, 1.12, PI - 1.12, .86, .98, 5, 3, C.ch, .012); edge(B, 1.12, PI - 1.12, () => .84, .012, OUT);
}
// the cap: a band and a soft puff over it, gathered in stripes that turn with the head
function capDeco(c, A, F) {
  c.save(); F.crown(); c.clip(); const n = 12;
  for (let j = 0; j < n; j++) { const a0 = (j - .26) / n * PI * 2 + F.al, a1 = (j + .26) / n * PI * 2 + F.al; if (Math.cos((a0 + a1) / 2) < -.1) continue; c.beginPath(); for (let i = 0; i <= 10; i++) { const p = F.S(i / 10, a0, F.o.e0 + .16); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } for (let i = 10; i >= 0; i--) { const p = F.S(i / 10, a1, F.o.e0 + .16); c.lineTo(p[0], p[1]); } c.closePath(); c.fillStyle = C.kl; c.fill(); }
  F.ring(F.o.e0 + .24, F.o.e0 + .33, 1.05); c.fillStyle = 'rgba(60,40,70,.22)'; c.fill();                                                // the puff's shade over the band
  F.crown(); c.fillStyle = F.shade(F.o.e0 + .35, 1.2, .3); c.fill(); c.restore();
  F.ring(F.o.e0 - .02, F.o.e0 + .24, 1.04, 1.04); c.fillStyle = C.k; c.fill(); c.lineWidth = F.lw * .5; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); F.arc(F.o.e0 + .11, 1.04); c.lineWidth = F.R * .04; c.strokeStyle = C.cr; c.stroke();
}
const cap = mkHat({ e0: .57, h: .56, r0: .88, r1: 1.04, dome: .5, k: .16, tilt: .07, col: C.cr, colD: '#d9c6a0', colL: '#fffaf0' }, capDeco);
const ear = (Hd, sg) => Hd.frame(c => { c.save(); c.translate(sg * 1.0, -.16); c.beginPath(); c.ellipse(sg * .03, 0, .12, .18, 0, 0, 7); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke(); c.fillStyle = TONE.wheat.skin; c.fill(); c.restore(); });
function backHead(Hd) { if (Hd.back < .02) return; Hd.frame(c => { c.globalAlpha = Hd.back; const x0 = -Hd.fx * .3; c.beginPath(); c.moveTo(-1.3, 1.4); c.lineTo(-1.3, -.02); c.quadraticCurveTo(-.82, -.08, -.68, -.3); c.quadraticCurveTo(0, -.52, .68, -.3); c.quadraticCurveTo(.82, -.08, 1.3, -.02); c.lineTo(1.3, 1.4); c.closePath(); c.fillStyle = C.h; c.fill(); c.lineWidth = .045; c.strokeStyle = OUT; c.lineCap = 'round'; c.stroke();
  c.strokeStyle = C.hl; c.lineWidth = .038; for (const a of [-.78, -.5, -.22, .08, .36, .64]) { c.beginPath(); c.moveTo(x0 + a * .95, .5); c.quadraticCurveTo(x0 * .6 + a * 1.05, .2, a * .92, -.06 - .2 * (1 - Math.abs(a))); c.stroke(); } c.globalAlpha = 1; }); }
const def = {
  name: 'halwai', from: 'cook', base: C.k, hairCol: null, brow: C.h, browMin: 1, eyeY: -.17, mouthY: -.66, legCol: '#252a50', stride: .62, amp: .8,
  hair(Hd) { if (Hd.back < .6) { Hd.side(-1, -.28, .6, .13, C.h); Hd.side(1, -.28, .6, .13, C.h); } backHead(Hd); },
  hairTop(Hd) { if (Hd.back > .5) for (const sg of [-1, 1]) ear(Hd, sg); },
  hat: cap,
  G: { R: .265, TL: .62, BW: .235, th: .25, sh: .25, ua: .29, fa: .28, shW: .18, shDrop: .2, hipW: .1, foot: .088, handL: .132, handW: .1, cuffL: .065, bootK: 1.1 }, bodyW: 1.54, top: .66, flare: 1.0, wp: egg(.42, .62), arm: [.06, .43, -.8], sp: 1.0,
  face(c, E) { blush(c, { blush: 'rgba(226,74,70,.42)' }, -.42); c.save(); c.translate(0, -.07); tache('full', C.h, C.hl)(c, E); c.restore(); },
  costume: halwaiCostume, boot: slipOns('#93402c', '#35150d'),
  EX: { calm: { wide: .8, browA: 1, browY: .02, smile: .8, mw: .16 }, smile: { wide: .8, browA: 1, browY: .05, smile: 1, mopen: .35, teeth: 1, mw: .21 }, laugh: { squint: 1, browA: 1, browY: .06, smile: 1, mopen: .8, teeth: 1, tongue: 1, mw: .27 },
    raise: { wide: .8, browA: 1, browY: .06, browAsym: 1.7, smile: .25, mw: .11, mouthX: .6 }, sulk: { open: .55, lidTilt: .3, browA: 1, browTilt: .55, browY: -.05, smile: -1, mw: .11, puff: 1, lookX: 1 },
    proud: { open: .34, browA: 1, browY: .09, browTilt: -.2, smile: 1, mw: .2 }, idea: { wide: 1, lookY: .7, browA: 1, browY: .12, browTilt: -.2, smile: 1, mopen: .5, teeth: 1, mw: .2 },
    shout: { wide: .9, lookX: .6, browA: 1, browY: .1, browTilt: -.1, smile: .2, mopen: .95, teeth: 1, tongue: 1, mw: .19 }, sniff: { squint: 1, browA: 1, browY: .12, smile: .7, mw: .1 } },
};
export const HALWAI = inTone(def, TONE.wheat, C.kl, .4);
