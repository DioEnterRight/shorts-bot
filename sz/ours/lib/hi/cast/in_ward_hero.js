// cast/in_ward_hero.js (Cons & Coins): WARD HERO (Balli in the story), a very big laundry man in a doctor's coat that is far too small [pack CASHIER: stout, broad].
// A pale laundry-blue white coat that ends above his belt, gapes over the belly and hangs on one straining button (the one strong trait), over a red and cream checked shirt; dark blue trousers with a brown
// belt, brown slip-on shoes; a cloud of dark curls, a thick dark moustache, soft wide eyes. Brown skin. Bare head. No lettering. (The pink tag on the cuff is a thing of its own: props/laundry_tag.js.)
// A film sets WARD_HERO.print = 0..1 before it draws him: the white powder hand on his coat, at WARD_HERO.printAt = [angle from his front (minus = his right side), height]; the palm goes to ward_hands coatPoint().
import { OUT, BRASS, TONE, inTone, slipOns, tache, blush, egg, belt, button, checks, G_STOUT } from './in_kit.js';
import { JUGAADU } from './in_jugaadu.js';
import { smallCoat, handPrint, LINEN, GAME } from './ward_kit.js';
const C = { s: '#c94a3f', sl: '#f3dcae', sd: '#7b1f1b', j: '#33486e', jd: '#17233d', h: '#2a1c1c', hl: '#6b4a42' }, PI = Math.PI;
function clothes(B) {
  B.band(0, 1, C.s); for (let p = -3.14; p < 3.1; p += .36) B.vline(p, .2, .98, .034, 'rgba(255,232,190,.62)'); for (let v = .26; v < .98; v += .1) B.hline(v, .03, 'rgba(255,232,190,.5)');   // checked shirt
  B.vline(0, .27, .9, .01, C.sd); for (const v of [.36, .46, .72, .82]) button(B, .06, v, .0135, '#fff4da', C.sd);
  B.band(0, .2, C.j); B.vline(0, 0, .2, .012, C.jd); B.vline(PI, 0, .2, .011, C.jd); belt(B, .19, .25, '#4a2c1a', BRASS, '#4a2c1a');
  smallCoat(B); for (const sg of [-1, 1]) B.poly([[sg * .03, .87], [sg * .3, .995], [sg * .66, .995], [sg * .46, .84]], C.sl, OUT, .01);   // the shirt's collar over the lapels
  handPrint(B, ...WARD_HERO.printAt, WARD_HERO.print);
}
const def = { name: 'ward_hero', from: 'cashier', base: LINEN.w, hairCol: null, brow: C.h, browMin: 1, eyeY: -.12, mouthY: -.64, legCol: '#26365a', hairTop: JUGAADU.hairTop, print: 0, printAt: [-.74, .69],
  hair(Hd) { if (Hd.back < .6) { Hd.side(-1, -.2, .55, .13, C.h); Hd.side(1, -.2, .55, .13, C.h); } },
  G: { ...G_STOUT, TL: .68, th: .32, sh: .32, ua: .31, fa: .3 }, bodyW: 1.52, top: .84, flare: .98, wp: egg(.36, .84), arm: [.06, .5, -.77], sp: 1.02,
  face(c, E) { blush(c, TONE.brown, -.34); tache('full', C.h, C.hl, null, 1.32)(c, E); }, costume: clothes, boot: slipOns('#6b4428', '#2a170c'),
  EX: { calm: { wide: .6, browA: 1, browY: .03, smile: .6, mw: .14 }, smile: { wide: .55, browA: 1, browY: .05, smile: 1, mw: .2 }, ...GAME, hide: { open: .7, lookX: -.7, browA: 1, browY: .06, smile: .7, mw: .1, mouthX: .7 } } };
export const WARD_HERO = inTone(def, TONE.brown, LINEN.w, .3);
