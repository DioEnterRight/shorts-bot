// cast/in_uncle.js (Cons & Coins): UNCLE, a middle-aged man on a winter morning [pack CASHIER / GENT: waistcoat over a shirt, glasses, balding]. CASUAL.
// White shirt, bottle-green sleeveless sweater with an argyle front, a maroon wool muffler round the neck with one end in front and one behind, dark grey trousers, a ring of house keys on the belt (the one strong
// trait), a pen in the pocket, brown shoes; bald crown with dark sides, square glasses, full moustache. Wheat skin.
import { OUT, TONE, inTone, spectacles, tache, G_STOUT, egg, button, ribs, keyRing, pocketPen, area, clamp, lerp, blush } from './in_kit.js';
const U = { g: '#2c6b48', gl: '#4d9468', gd: '#123a25', s: '#f6f3ea', sd: '#a59f92', t: '#4e4d5a', td: '#25242c', m: '#8e2a36', ml: '#b65561', md: '#4b0f18', h: '#3d3539', hl: '#6f666a', c: '#e7d8ae' };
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
  { const a = -2.75, b = -2.2; area(B, a, b, .4, .9, U.m); for (const p of [-2.6, -2.48, -2.35]) B.vline(p, .42, .88, .005, U.md); for (const v of [.44, .48]) B.hline(v, .013, U.c, a, b); B.hline(.4, .011, OUT, a, b); B.vline(a, .4, .88, .011, OUT); B.vline(b, .4, .88, .011, OUT); for (let i = 0; i <= 6; i++) B.vline(lerp(a, b, i / 6), .37, .4, .01, U.ml); }   // the other down the back
  keyRing(B, -.66, .27, 1.5);
}
const def = {
  name: 'uncle', from: 'cashier', casual: 1, base: U.g, hairCol: null, brow: U.h, browMin: 1, mouthY: -.6, legCol: '#3b3a42',
  hair(Hd) {
    // one low fringe from ear to ear: at each side a soft crescent that runs out to nothing at the temple, behind it fills the lower head under a curved edge
    if (Hd.back < .6) for (const sg of [-1, 1]) Hd.frame(c => { const w = clamp(.17 - sg * Hd.fx * .34, .03, .46); c.beginPath(); c.moveTo(sg * 1.05, .42); c.bezierCurveTo(sg * (1 - w * .55), .34, sg * (1 - w), .12, sg * (1 - w), -.16); c.bezierCurveTo(sg * (1 - w), -.4, sg * (.95 - w * .5), -.56, sg * .72, -.8); c.lineTo(sg * 1.3, -.8); c.lineTo(sg * 1.3, .42); c.closePath(); c.fillStyle = U.h; c.fill(); });
    if (Hd.back > .02) Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, .5); c.bezierCurveTo(-.85, .42, -.6, .02, -.3, -.02); c.quadraticCurveTo(-.15, .06, 0, -.02); c.quadraticCurveTo(.15, .06, .3, -.02); c.bezierCurveTo(.6, .02, .85, .42, 1.2, .5); c.lineTo(1.2, -1.3); c.lineTo(-1.2, -1.3); c.closePath(); c.fillStyle = U.h; c.fill();
      c.strokeStyle = U.hl; c.lineWidth = .03; c.lineCap = 'round'; for (const [x, y] of [[-.66, -.02], [-.3, -.2], [.12, -.16], [.5, -.12]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x * .97, y - .16, x * .92, y - .34); c.stroke(); } c.globalAlpha = 1; });
    Hd.frame(c => { c.beginPath(); c.ellipse(-.3 + .3 * Hd.fx, .68, .2, .07, .45, 0, 7); c.fillStyle = 'rgba(255,246,226,.75)'; c.fill(); });
  },
  G: { ...G_STOUT, TL: .62, th: .31, sh: .31 }, bodyW: 1.4, top: .74, flare: 1.0, wp: egg(.38, .74), arm: [.06, .5, -.76], sp: 1.02,
  face(c, E) { blush(c, TONE.wheat, -.36); spectacles(c, def, { kind: 'rect', col: '#2a2226', lw: .05, r: .215 }); tache('full', U.h, U.hl, null, 1.1)(c, E); },
  costume: uncleCostume, boot: { col: '#4b3020', sole: '#1c110a', lace: '#1c110a' },
  EX: { calm: { open: .62, browA: 1, smile: .35, mw: .13 }, smile: { open: .55, browA: 1, smile: .95, mw: .18 } },
};
export const UNCLE = inTone(def, TONE.wheat, U.s, .2);
