// cast/in_collegian.js (Cons & Coins): COLLEGIAN, a student in everyday clothes [pack CYCLIST / KID: slim, straps, sneakers]. CASUAL.
// Open red check shirt over a white tee, blue jeans, a grey backpack on both shoulders, white earphones hanging from the neck (the one strong trait), a plain steel band on each
// wrist (the cuff), white sneakers; thick curly hair, light stubble. Almond skin. No logo anywhere.
import { OUT, SILV, TONE, inTone, spiky, stubble, blush, nape, G_SLIM, SNEAK, button, area } from './in_kit.js';
const C = { r: '#c43c3a', rl: '#e8746c', w: '#fbf8f0', wd: '#b3ab9c', j: '#4470ac', jd: '#1f3a66', b: '#5b6472', bl: '#8b95a5', bd: '#2b313b', h: '#1d181c', hl: '#584c55' }, PI = Math.PI;
function backpack(B) {
  for (const sg of [-1, 1]) { B.vline(sg * .8, .42, .99, .07, OUT); B.vline(sg * .8, .425, .99, .05, C.b); B.vline(sg * .8, .43, .99, .006, C.bl);
    B.spot(sg * .8, .58, c => { c.fillStyle = C.bd; c.fillRect(-.03, -.012, .06, .024); c.fillStyle = SILV; c.fillRect(-.012, -.007, .024, .014); }); }   // straps with buckles
  const a = PI - .95, b = PI + .95, q = PI - .7, r = PI + .7;
  area(B, a, b, .2, .93, C.b); for (const p of [a, b]) B.vline(p, .2, .93, .012, OUT); for (const v of [.2, .93]) B.hline(v, .012, OUT, a, b); B.hline(.74, .01, C.bd, a + .1, b - .1);
  area(B, q, r, .25, .55, C.bl); for (const p of [q, r]) B.vline(p, .25, .55, .009, OUT); for (const v of [.25, .55]) B.hline(v, .009, OUT, q, r); B.hline(.5, .008, C.bd, q + .06, r - .06);   // front pocket with a zip
  B.spot(q + .3, .49, c => { c.fillStyle = '#e0b23c'; c.fillRect(-.007, -.035, .014, .035); c.lineWidth = .005; c.strokeStyle = OUT; c.strokeRect(-.007, -.035, .014, .035); });
}
function collegeCostume(B) {
  B.band(0, 1, C.r);   // check shirt
  for (let p = -3.14; p < 3.1; p += .31) { B.vline(p, .2, .97, .03, 'rgba(70,8,14,.38)'); B.vline(p + .155, .2, .97, .006, 'rgba(255,235,215,.75)'); }
  for (let v = .24; v < .97; v += .105) { B.hline(v, .026, 'rgba(70,8,14,.34)'); B.hline(v + .052, .0055, 'rgba(255,235,215,.7)'); }
  area(B, -.42, .42, .16, 1.05, C.w); B.hline(.94, .008, C.wd, -.4, .4); B.curve([[-.2, .34], [-.05, .37], [.15, .345]], .006, C.wd);   // white tee
  B.band(0, .215, C.j); B.vline(0, 0, .215, .011, C.jd); B.vline(PI, 0, .215, .01, C.jd); B.hline(.215, .009, C.jd);                     // jeans with yellow stitching
  for (const sg of [-1, 1]) { B.curve([[sg * .5, .2], [sg * .72, .15], [sg * 1.0, .14]], .008, '#e8c98a'); B.vline(sg * 1.57, 0, .2, .008, '#e8c98a'); }
  // the open shirt fronts hang over the jeans
  for (const sg of [-1, 1]) { B.panel(sg > 0 ? .46 : -2.2, sg > 0 ? 2.2 : -.46, .15, .222, C.r); B.hline(.15, .011, OUT, sg > 0 ? .38 : -2.2, sg > 0 ? 2.2 : -.38); B.poly([[sg * .38, .15], [sg * .47, .15], [sg * .47, .99], [sg * .36, .99]], C.rl, OUT, .008); }
  for (const v of [.28, .42, .56, .7]) button(B, -.425, v, .0115, C.w, '#7a6a5a');
  backpack(B);
  for (const sg of [-1, 1]) B.poly([[sg * .3, .83], [sg * .68, .9], [sg * .52, 1], [sg * .22, 1]], C.rl, OUT, .008);                    // collar
  const L = [[-.27, .97], [-.22, .84], [-.12, .72], [-.02, .62], [.02, .5]], M = [[.27, .97], [.22, .84], [.13, .72], [.04, .62], [.02, .5]];   // earphones
  for (const q of [L, M]) B.curve(q, .019, OUT); for (const q of [L, M]) B.curve(q, .0105, '#ffffff');
  B.spot(.02, .49, c => { c.beginPath(); c.roundRect(-.011, -.045, .022, .05, .006); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = .007; c.strokeStyle = OUT; c.stroke(); });
}
const def = {
  name: 'collegian', from: 'cyclist', casual: 1, base: C.r, hairCol: C.h, brow: C.h, browMin: 1, legCol: '#26406c',
  hair(Hd) { Hd.side(-1, -.25, .55, .17, C.h); Hd.side(1, -.25, .55, .17, C.h); nape(Hd, C.h, -.3, { colL: C.hl }); },
  hairTop(Hd) { spiky(Hd, { a0: .12, a1: PI - .12, r: 1.16, y: .56, n: 5, amp: .13, col: C.h, colL: C.hl, wild: 1.5 }); if (Hd.back > .5) Hd.frame(c => { c.beginPath(); c.arc(0, 0, .97, 0, 7); c.fillStyle = C.h; c.fill(); }); },
  G: { ...G_SLIM }, bodyW: 1.22, top: .85, flare: 1.02,
  face(c) { blush(c, TONE.almond); stubble(c); },
  costume: collegeCostume, boot: SNEAK,
  EX: { calm: { open: .72, browA: 1, smile: .5, mw: .15 }, smile: { open: .7, browA: 1, smile: 1, mw: .21 } },
};
export const COLLEGIAN = inTone(def, TONE.almond, '#8d9aa8', .04);
