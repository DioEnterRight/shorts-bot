// cast/in_uncle.js (Cons & Coins): UNCLE, a middle-aged man on a winter morning [pack CASHIER / GENT: waistcoat over a shirt, glasses, balding]. CASUAL.
// White shirt, bottle-green sleeveless sweater with an argyle front, a maroon wool muffler with a loose end, grey trousers, a ring of house keys on the belt (the one strong
// trait), a pen in the pocket, brown shoes; bald crown with dark sides, square glasses, full moustache. Wheat skin.
import { OUT, TONE, inTone, spectacles, tache, G_STOUT, egg, button, ribs, keyRing, pocketPen, flowEnd, lerp, blush } from './in_kit.js';
const U = { g: '#2c6b48', gl: '#4d9468', gd: '#123a25', s: '#f6f3ea', sd: '#a59f92', t: '#6b6a70', td: '#33323a', m: '#8e2a36', ml: '#b65561', md: '#4b0f18', h: '#2c2628', hl: '#6f666a', c: '#e7d8ae' };
function uncleCostume(B) {
  B.band(0, 1, U.g); ribs(B, -3.1, 3.1, .34, .95, .075, .003, 'rgba(8,40,22,.35)');
  B.band(0, .27, U.t); B.vline(0, 0, .27, .011, U.td); B.vline(Math.PI, 0, .27, .01, U.td); for (const sg of [-1, 1]) B.vline(sg * .7, 0, .26, .006, U.td);   // trousers
  B.band(.265, .3, '#3c2616'); B.hline(.265, .007, OUT);                                                                              // belt
  for (let j = 0; j < 4; j++) for (let i = -1; i <= 1; i++) { const p = i * .34 + (j % 2 ? .17 : 0), v = .44 + j * .075; if (Math.abs(p) > .4) continue; B.poly([[p, v + .07], [p + .16, v], [p, v - .07], [p - .16, v]], j % 2 ? U.c : U.gl, U.gd, .005); }   // argyle diamonds
  B.band(.3, .365, U.gd); ribs(B, -3.1, 3.1, .3, .365, .07, .006, U.g); B.hline(.3, .009, OUT);                                         // ribbed welt
  for (const sg of [-1, 1]) B.poly([[sg * .42, 1], [sg * .34, 1], [0, .67], [0, .63]], U.gd, OUT, .005);                                // V neck …
  B.poly([[-.34, 1], [.34, 1], [0, .675]], U.s, OUT, .008); for (const v of [.74, .81]) button(B, 0, v, .0105, '#ffffff', U.sd);          // … and the shirt in it
  pocketPen(B, .68, .7); B.poly([[.54, .68], [.86, .68], [.86, .705], [.54, .705]], U.gd, OUT, .005);
  B.band(.875, 1, U.m); ribs(B, -3.1, 3.1, .875, 1, .07, .005, 'rgba(60,8,16,.5)'); B.hline(.875, .012, OUT);                           // muffler round the neck …
  B.poly([[-.4, .91], [-.1, .91], [-.14, .52], [-.46, .52]], U.m, OUT, .011); for (const x of [-.35, -.26, -.18]) B.vline(x, .54, .88, .005, U.md); for (const v of [.56, .6]) B.hline(v, .013, U.c, -.44, -.15); for (let i = 0; i <= 5; i++) B.vline(lerp(-.44, -.16, i / 5), .49, .52, .01, U.ml);   // … one end in front
  keyRing(B, .72, .27);
}
const def = {
  name: 'uncle', from: 'cashier', casual: 1, base: U.g, hairCol: null, brow: U.h, browMin: 1, mouthY: -.6, legCol: '#3b3a42',
  hair(Hd) {
    Hd.side(-1, -.46, .3, .2, U.h); Hd.side(1, -.46, .3, .2, U.h);
    if (Hd.back > .02) Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, .24); c.quadraticCurveTo(0, .06, 1.2, .24); c.lineTo(1.2, -.66); for (let i = 0; i <= 12; i++) c.lineTo(1.1 - 2.2 * i / 12, -.7 - .06 * Math.abs(Math.sin(i * 1.3))); c.lineTo(-1.2, -.66); c.closePath(); c.fillStyle = U.h; c.fill();
      c.strokeStyle = U.hl; c.lineWidth = .035; c.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = -.72 + i * .24; c.beginPath(); c.moveTo(x, .06); c.quadraticCurveTo(x + .05, -.25, x - .02, -.55); c.stroke(); } c.globalAlpha = 1; });   // hair round the back of the bald head
    Hd.frame(c => { c.beginPath(); c.ellipse(-.3 + .3 * Hd.fx, .68, .2, .07, .45, 0, 7); c.fillStyle = 'rgba(255,246,226,.75)'; c.fill(); });
  },
  G: { ...G_STOUT, TL: .62, th: .31, sh: .31 }, bodyW: 1.4, top: .74, flare: 1.0, wp: egg(.38, .74), arm: [.06, .5, -.76], sp: 1.02,
  face(c, E) { blush(c, TONE.wheat, -.36); spectacles(c, def, { kind: 'rect', col: '#2a2226', lw: .05, r: .215 }); tache('full', U.h, U.hl, null, 1.1)(c, E); },
  extra(Hd, s) { flowEnd(Hd, s, { y0: -1.05, len: 1.35, w: .36, col: U.m, colD: U.md, border: U.c, fringe: U.ml, side: -1, seed: 3, back: true }); },
  costume: uncleCostume, boot: { col: '#4b3020', sole: '#1c110a', lace: '#1c110a' },
  EX: { calm: { open: .62, browA: 1, smile: .35, mw: .13 }, smile: { open: .55, browA: 1, smile: .95, mw: .18 } },
};
export const UNCLE = inTone(def, TONE.wheat, U.s, .2);
