// cast/en_neighbor.js (Cons & Coins): US NEIGHBOR, a well dressed woman of a small town in the USA in 1938 [pack LADY_FLOWERS].
// A small navy hat with a cream band, blond hair, a coral coat with a wide cream collar, navy buttons and a navy belt, the strap of a handbag across it, navy shoes. No lettering.
import { LADY_FLOWERS } from './costumes_civil.js';
import { OUT, button, cap, nape, bare } from './en_kit.js';
const N = { c: '#d9694f', cd: '#94382a', h: '#c9964a' };
export const US_NEIGHBOR = bare({ ...LADY_FLOWERS, name: 'us_neighbor', from: 'lady_flowers', base: N.c, hairCol: N.h, brow: '#8a6024', bodyW: 1.26, top: .74, flare: 1.26,
  hat: { e0: .66, h: .2, r0: .74, r1: .62, dome: .5, brim: 1.08, col: '#2c3c66', colD: '#1a2442', colL: '#5a70a6', band: '#f3e7cc', bandH: .08, tilt: .16, k: .19 },
  hair(Hd) { Hd.side(-1, -.45, .7, .22, N.h); Hd.side(1, -.45, .7, .22, N.h); cap(Hd, .62, N.h, '#ecc88a'); nape(Hd, N.h, -.38); },
  costume(B) { B.band(0, 1, N.c); for (const sg of [-1, 1]) B.vline(sg * .9, 0, .5, .008, N.cd); B.vline(0, 0, .86, .01, N.cd); for (const v of [.22, .4, .58]) for (const sg of [-1, 1]) button(B, sg * .2, v, .017, '#2c3c66', OUT); B.band(.47, .52, '#2c3c66'); for (const sg of [-1, 1]) B.poly([[0, .82], [sg * .62, .9], [sg * .7, 1], [sg * .1, 1]], '#fbf3e2', OUT, .007); B.curve([[-.7, .98], [-.2, .66], [.5, .4], [1.1, .2]], .02, '#5a3a24'); }, boot: { col: '#2c3c66', sole: '#10162a', lace: null },
  EX: { ...LADY_FLOWERS.EX, admire: { wide: .7, browA: 1, browY: .14, smile: .8, mopen: .4, mw: .16 } } }, '#2c3c66', .22);
