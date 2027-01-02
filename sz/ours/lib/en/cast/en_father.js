// cast/en_father.js (Cons & Coins): US FATHER, a farm worker and father in the USA in 1938 [pack ENGINEER].
// A wide straw hat with a brown band, faded blue denim bib overalls over a brick red check shirt, brass buttons, a patch on one leg, sunburnt cheeks and stubble on the chin, laced work boots. No lettering.
import { ENGINEER } from './costumes.js';
import { OUT, TAU, PI, dot, cheeks, button, nape, bare } from './en_kit.js';
const F = { o: '#5f7fa6', od: '#39536f', c: '#b8402f', cd: '#7c2419', h: '#6a4a2a', st: '#e6c878', std: '#ab8638' };
export const US_FATHER = bare({ ...ENGINEER, name: 'us_father', from: 'engineer', base: F.c, hairCol: F.h, brow: '#4a321a', bodyW: 1.2, top: .84, flare: 1.02,
  hat: { e0: .68, h: .34, r0: .8, r1: .68, dome: .35, brim: 1.55, col: F.st, colD: F.std, colL: '#f7e2a4', band: '#7a3b24', bandH: .12, tilt: .06, k: .2 },
  hair(Hd) { Hd.side(-1, -.2, .7, .18, F.h); Hd.side(1, -.2, .7, .18, F.h); nape(Hd, F.h, -.25); }, hairTop: undefined, hairBack: undefined,
  face(c) { cheeks(c, .42); for (const [x, y] of [[-.28, -.72], [-.12, -.78], [.05, -.8], [.22, -.75], [.34, -.68]]) dot(c, x, y, .018, 'rgba(90,60,40,.55)'); },
  costume(B) { B.band(0, 1, F.c); for (const v of [.6, .7, .8, .9]) B.hline(v, .02, F.cd); for (let i = 0; i < 12; i++) B.vline(i / 12 * TAU, .55, 1, .016, 'rgba(90,20,14,.55)');
    B.band(0, .52, F.o); B.panel(-.62, .62, .5, .82, F.o, 12); B.poly([[-.62, .5], [.62, .5], [.62, .82], [-.62, .82]], null, F.od, .009); for (const sg of [-1, 1]) { B.panel(sg * .5 - .09, sg * .5 + .09, .8, 1, F.o, 4); button(B, sg * .5, .79, .018, '#d9a540', '#7a5418'); }
    B.panel(PI - .38, PI - .18, .5, 1, F.o, 3); B.panel(PI + .18, PI + .38, .5, 1, F.o, 3); B.poly([[-.28, .76], [.28, .76], [.24, .6], [-.24, .6]], F.od, '#9db6d2', .006); B.vline(0, 0, .5, .01, F.od); B.hline(.52, .01, '#9db6d2');
    B.poly([[-1.0, .1], [-.66, .1], [-.66, .26], [-1.0, .26]], '#8fa9c6', F.od, .007); }, boot: { col: '#5a3a24', sole: '#1e120a', lace: '#c9a878' },
  EX: { ...ENGINEER.EX, calm: { open: .85, browA: 1, browY: .04, smile: .25, mw: .13 }, peer: { open: .62, lidTilt: .1, browA: 1, browAsym: .8, browY: .06, smile: -.05, mw: .1 }, happy: { squint: .6, browA: 1, browY: .1, smile: 1, mopen: .45, teeth: 1, mw: .25 } } }, F.c, .12);
