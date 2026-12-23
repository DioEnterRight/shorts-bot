// cast/in_kurti.js (Cons & Coins): KURTI, a young woman in a kurti and jeans [pack SHOPPER / REPORTER: long hair, bell top]. CASUAL.
// Turquoise printed kurti with a yoke, dark jeans, a yellow cotton dupatta round the neck with loose ends that flow behind (the one strong trait), a brown sling bag, long
// open hair, small studs, tan slip-on shoes. Brown skin.
import { OUT, GOLD, BRASS, BRASSD, TONE, inTone, slipOns, blush, lashes, blob, nape, PARTED_LONG, ears, G_SLIM, area, edge, flowEnd, print, buti, strap, button, slit, lerp, clamp } from './in_kit.js';
const K = { t: '#1f9c98', tl: '#63cfc6', td: '#0b5050', y: '#f4c63d', yd: '#a87612', b: '#9a5a30', bl: '#c08350', bd: '#4c2812', w: '#fdf8ea', r: '#d2452f', h: '#231a1c', hl: '#6b5049' };
const drape = p => .7 + .16 * (1 - Math.cos(clamp(p / 1.6, -1, 1) * Math.PI)) / 2;   // lower edge of the dupatta loop across the chest
function kurtiCostume(B) {
  B.band(0, 1, K.t); print(B, .14, .6, .085, .36, buti(K.w, .0125));                                                                  // printed cotton
  B.band(.035, .095, K.w); B.hline(.035, .008, K.td); B.hline(.095, .008, K.td);                                                      // block-print hem
  for (let p = -3.1; p < 3.1; p += .18) B.spot(p, .065, c => { c.beginPath(); c.moveTo(0, .018); c.lineTo(.015, 0); c.lineTo(0, -.018); c.lineTo(-.015, 0); c.closePath(); c.fillStyle = K.r; c.fill(); });
  for (const p of [-Math.PI / 2, Math.PI / 2]) slit(B, p, .17, .3, '#22304e', OUT);                                                     // side slits over the jeans
  B.poly([[-.3, .56], [.3, .56], [.34, .98], [-.34, .98]], K.w, K.td, .009); for (const x of [-.2, -.1, .1, .2]) B.vline(x, .58, .95, .006, K.r); for (const v of [.61, .68]) button(B, 0, v, .0125, BRASS, BRASSD);   // embroidered yoke
  strap(B, K.b, -1, .055, .33, OUT);                                                                                                  // sling bag: the strap from her right shoulder to the bag at her left hip
  area(B, .42, 1.22, .13, .37, K.b); B.panel(.42, 1.22, .26, .37, K.bl); for (const v of [.13, .37]) B.hline(v, .012, OUT, .42, 1.22); for (const p of [.42, 1.22]) B.vline(p, .13, .37, .012, OUT); B.hline(.26, .009, K.bd, .42, 1.22); button(B, .82, .265, .0165, BRASS, BRASSD);
  area(B, -2.0, 2.0, drape, 1.05, K.y); edge(B, -2.0, 2.0, drape, .013, OUT); for (const d of [.05, .1, .16]) edge(B, -1.8, 1.8, p => drape(p) + d, .009, K.yd);   // dupatta in a soft loop across the chest
  area(B, 2.0, 4.283, .86, 1.05, K.y); edge(B, 2.0, 4.283, () => .86, .012, OUT);
  for (const [a, b, v] of [[2.02, 2.62, .24], [3.66, 4.26, .2]]) {                                                                    // its two ends thrown back
    area(B, a, b, v, 1.05, K.y); for (const u of [.35, .68]) B.vline(lerp(a, b, u), v + .02, .97, .008, K.yd); B.panel(a, b, v + .02, v + .075, K.r); B.vline(a, v, .98, .012, OUT); B.vline(b, v, .98, .012, OUT); B.hline(v, .011, OUT, a, b); for (let i = 0; i <= 5; i++) B.vline(lerp(a + .04, b - .04, i / 5), v - .035, v, .01, K.y); }
}
const stud = c => { c.beginPath(); c.arc(0, 0, .075, 0, 7); c.lineWidth = .06; c.strokeStyle = OUT; c.stroke(); c.fillStyle = GOLD; c.fill(); };
const def = {
  name: 'kurti', from: 'shopper', casual: 1, base: K.t, hairCol: K.h, brow: K.h, browMin: 1, legCol: '#22304e', stride: .7,
  hair(Hd) { nape(Hd, K.h, -1.2, { colL: K.hl }); },
  hairTop(Hd) { blob(Hd, PARTED_LONG, K.h, [[-.2, 1.05, -.8, .5], [.2, 1.05, .8, .5], [-1.08, .1, -1.05, -.9], [1.08, .1, 1.05, -.9]], K.hl); ears(Hd, stud, -.36); },
  G: { ...G_SLIM, BW: .18, TL: .6, th: .34, sh: .34, handL: .12, handW: .082 }, bodyW: 1.2, top: .78, flare: 1.2,
  face(c, E) { blush(c, TONE.brown); lashes(c, E); },
  extra(Hd, s) { flowEnd(Hd, s, { y0: -1.15, len: 1.95, w: .4, col: K.y, colD: K.yd, border: K.r, fringe: K.y, side: 1, seed: 2 }); },
  costume: kurtiCostume, boot: slipOns('#b98249', '#5a3217'),
  EX: { calm: { open: .8, browA: 1, browY: .03, smile: .6, mw: .15 }, smile: { open: .72, browA: 1, smile: 1, mw: .21 }, angry: { open: .6, lidTilt: .7, browA: 1, browTilt: .8, browY: -.05, smile: -.6, mw: .13 } },
};
export const KURTI = inTone(def, TONE.brown, K.tl, .2);
