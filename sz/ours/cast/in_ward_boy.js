// cast/in_ward_boy.js (Cons & Coins): WARD BOY, the young helper of the ward [pack CYCLIST: slim]; the student of cast/in_collegian.js at work.
// A teal short tunic with a round white-edged neck and two big pockets, dark teal trousers, a white towel with a blue border over his left shoulder (the one strong trait; from behind that is the left of the
// picture), white sneakers; thick curly hair, light stubble. Almond skin. No lettering.
import { OUT, area, edge, patchPocket } from './in_kit.js';
import { COLLEGIAN } from './in_collegian.js';
import { GAME } from './ward_kit.js';
const C = { t: '#2b9a97', tl: '#6fcac3', td: '#0f5553', p: '#1c5f66', pd: '#0b2f35', w: '#f8f6ee', b: '#3c72bd' }, PI = Math.PI;
function tunic(B) {
  B.band(0, 1, C.t); B.band(0, .2, C.p); B.vline(0, 0, .2, .011, C.pd); B.vline(PI, 0, .2, .011, C.pd); B.hline(.2, .013, OUT); B.hline(.225, .007, C.td);
  for (const sg of [-1, 1]) { patchPocket(B, sg * .78, .4, .3, .15, C.tl, C.td); B.vline(sg * PI / 2, .2, .8, .007, C.td); } B.vline(PI, .22, .9, .008, C.td);
  B.poly([[-.5, 1], [-.34, .87], [-.14, .8], [.14, .8], [.34, .87], [.5, 1]], C.w, OUT, .01); B.poly([[-.4, 1], [-.27, .89], [-.11, .835], [.11, .835], [.27, .89], [.4, 1]], COLLEGIAN.skin, C.td, .006);
  // the towel: over the left shoulder, one end in front, one behind
  for (const [a, b, lo] of [[.66, 1.24, .5], [PI - 1.24, PI - .66, .46]]) { area(B, a, b, lo, 1.05, C.w); for (const p of [a, b]) B.vline(p, lo, .99, .012, OUT); edge(B, a, b, () => lo, .012, OUT); for (const v of [.045, .08]) edge(B, a, b, () => lo + v, .014, C.b); }
}
export const WARD_BOY = { ...COLLEGIAN, name: 'ward_boy', base: C.t, legCol: '#1a4a50', glove: { ...COLLEGIAN.glove, cuff: C.tl }, costume: tunic, EX: { ...COLLEGIAN.EX, ...GAME } };
