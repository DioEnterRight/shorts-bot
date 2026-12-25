// cast/in_dhoti.js (Cons & Coins): DHOTI, a village elder in a dhoti [pack OLD: round body, short bowed legs, big white moustache].
// White cotton kurta, cream dhoti with a red border and a fan of pleats in front, a big wound saffron turban with bandhani dots (the one strong trait), an indigo
// shawl laid round his shoulders with both ends hanging on his left, white moustache, tan leather shoes. Deep skin. Everyday rural wear, no marks on the forehead.
import { OUT, TONE, inTone, G_STOUT, egg, button, ribs, turban, turbanTail, earTuft, area, edge, sideFar } from './in_kit.js';
const D = { k: '#fbf1dc', kd: '#a0957c', d: '#ebcf94', dd: '#b08f4e', r: '#c62f26', t: '#ee8a1d', tl: '#f9a943', td: '#a64a08', s: '#31498c', sl: '#5f7bc0', sd: '#182552', w: '#f3f0ea', h: '#d9d3c8', wd: '#b9b3ab' };
const tuft = earTuft(D.w, D.wd, .8);
// a white drooping moustache: thick beside the nose, notched in the middle, thin tips hanging past the mouth corners (face units). It stays clear of the eyes: a wide
// band right under them read as a face mask, two clean white halves as teeth.
const moochh = (c, E) => { const s = (E.smile || 0) * .04; c.lineJoin = c.lineCap = 'round';
  c.beginPath(); c.moveTo(0, -.375);
  c.bezierCurveTo(.1, -.31, .24, -.32, .34, -.42); c.bezierCurveTo(.43, -.51, .47, -.64 + s, .46, -.8 + s); c.bezierCurveTo(.37, -.7 + s, .3, -.6, .2, -.57); c.quadraticCurveTo(.08, -.54, 0, -.475);
  c.quadraticCurveTo(-.08, -.54, -.2, -.57); c.bezierCurveTo(-.3, -.6, -.37, -.7 + s, -.46, -.8 + s); c.bezierCurveTo(-.47, -.64 + s, -.43, -.51, -.34, -.42); c.bezierCurveTo(-.24, -.32, -.1, -.31, 0, -.375); c.closePath();
  c.lineWidth = .07; c.strokeStyle = OUT; c.stroke(); c.fillStyle = D.w; c.fill(); c.strokeStyle = '#9c948a'; c.lineWidth = .024;
  for (const sg of [-1, 1]) for (const [x0, y0, x1, y1, x2, y2] of [[.07, -.42, .24, -.4, .36, -.54], [.09, -.48, .24, -.48, .38, -.64]]) { c.beginPath(); c.moveTo(sg * x0, y0); c.quadraticCurveTo(sg * x1, y1, sg * x2, y2 + s); c.stroke(); } };
function shawl(B, a, b, v) {   // one hanging end of the shawl between the angles a and b, down to v
  area(B, a, b, v, 1.05, D.s); for (const u of [.25, .5, .75]) B.vline(a + (b - a) * u, v + .02, .97, .008, D.sd);
  B.panel(a, b, v, v + .08, D.sl); B.hline(v + .08, .008, D.sd, a, b); B.hline(v, .011, OUT, a, b); B.vline(a, v, 1, .012, OUT); B.vline(b, v, 1, .012, OUT);
}
function dhotiCostume(B) {
  B.band(0, 1, D.k); ribs(B, -3.1, 3.1, .42, .95, .09, .0028, 'rgba(120,108,80,.3)');
  // dhoti: folds swing from both hips to the middle, the pleats fan down the front, red border down the fan and round the hem
  B.band(0, .42, D.d);
  for (const sg of [-1, 1]) { for (let i = 0; i < 3; i++) B.curve([[sg * (.3 + i * .3), .41], [sg * (.42 + i * .33), .27], [sg * (.5 + i * .34), .11]], .0085, D.dd); B.curve([[sg * .16, .4], [sg * .6, .33], [sg * 1.2, .355]], .0085, D.dd); }   // folds down the legs, one swag at the waist
  for (const sg of [-1, 1]) edge(B, sg > 0 ? .34 : -2.8, sg > 0 ? 2.8 : -.34, p => .085 + .03 * Math.cos(p), .036, D.r);
  B.poly([[-.11, .42], [.11, .42], [.3, .03], [.1, .0], [-.1, .0], [-.3, .03]], '#f7e2b4', OUT, .01);
  for (const x of [-.6, -.2, .2, .6]) B.curve([[x * .11, .41], [x * .2, .2], [x * .3, .03]], .008, D.dd);
  for (const sg of [-1, 1]) B.curve([[sg * .09, .42], [sg * .17, .2], [sg * .255, .035]], .028, D.r);
  area(B, 2.55, 3.73, .0, .42, '#dfc080'); for (const p of [2.75, 3.0, 3.28, 3.53]) B.vline(p, .03, .41, .009, D.dd);   // the end tucked in behind
  // kurta hem, slits, placket, collar
  edge(B, -Math.PI, Math.PI, () => .42, .013, D.kd); for (const sg of [-1, 1]) { area(B, sg * 1.57 - .1, sg * 1.57 + .1, .42, p => .42 + .12 * (1 - Math.abs(p - sg * 1.57) / .1), D.d, 16); edge(B, sg * 1.57 - .1, sg * 1.57 + .1, p => .42 + .12 * (1 - Math.abs(p - sg * 1.57) / .1), .008, D.kd, 16); }
  B.poly([[-.085, .62], [.085, .62], [.085, .93], [-.085, .93]], '#fbf6ea', D.kd, .008); for (const v of [.68, .77, .86]) button(B, 0, v, .0125, '#c9a35a', '#6b4a1c');
  B.band(.925, 1, '#fbf6ea'); B.hline(.925, .009, D.kd);
  const lie = p => .8 + .035 * Math.cos(2 * p) + .012 * Math.sin(5 * p); area(B, -Math.PI, Math.PI, lie, 1.05, D.s, 72); edge(B, -Math.PI, Math.PI, lie, .013, OUT, 72);   // the shawl round his shoulders, seen from every side
  edge(B, -Math.PI, Math.PI, p => lie(p) + .045, .009, D.sl, 72); for (const d of [.09, .135]) edge(B, -Math.PI, Math.PI, p => lie(p) + d, .008, D.sd, 72);
  shawl(B, .42, 1.12, .34); shawl(B, 1.95, 2.7, .36);   // over the left shoulder, in front and behind
}
const def = {
  name: 'dhoti', from: 'old', base: D.k, hairCol: null, brow: D.w, browMin: 1, mouthY: -.66, bow: .4, stride: .62, amp: .85,
  G: { ...G_STOUT, TL: .68, th: .27, sh: .27 }, bodyW: 1.46, top: .66, flare: 1.0, wp: egg(.36, .68), arm: [.06, .52, -.74], sp: 1.04,
  hat: Object.assign(turban(D.t, D.td, D.tl, { w: 1.3, top: 1.62, wraps: 5, dots: '#fff3d6', tilt: .05 }), { e0: .7, h: .36, r0: .78 }),   // high rim: see in_sherwani.js
  // from behind: his own skin under the turban, white tufts at the ears (any white area there read as a mask or a hood)
  hairBack(Hd) { for (const sg of [-1, 1]) if (sideFar(Hd, sg)) tuft(Hd, sg); },
  hairTop(Hd) { for (const sg of [-1, 1]) if (!sideFar(Hd, sg)) tuft(Hd, sg); },
  face: moochh,
  extra(Hd, s) { turbanTail(Hd, s, D.t, D.td, { len: 1.35, w: .3, line: '#fff3d6' }); },
  costume: dhotiCostume, boot: { col: '#b5793a', sole: '#4a2a12', lace: null },
  EX: { calm: { open: .62, browA: 1, smile: .4, mw: .13 }, smile: { open: .5, browA: 1, smile: 1, mw: .18 } },
};
export const DHOTI = inTone(def, TONE.deep, D.k, .25);
