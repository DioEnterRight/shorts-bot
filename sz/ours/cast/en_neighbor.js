// cast/en_neighbor.js (Cons & Coins): US NEIGHBOR, a well dressed woman of a small town in the USA in 1938 [pack LADY_FLOWERS].
// A small navy hat with a cream band, a waved blond bob on both sides of the face, a coral coat with dark red sleeves and a wide cream collar all round, navy buttons and a navy belt, navy shoes. No lettering.
import { LADY_FLOWERS } from './costumes_civil.js';
import { OUT, TAU, PI, cheeks, lashes, button, cap, nape, bare } from './en_kit.js';
const N = { c: '#d9694f', cd: '#94382a', h: '#d9a94e', hl: '#f2d58e' };
export const US_NEIGHBOR = bare({ ...LADY_FLOWERS, name: 'us_neighbor', from: 'lady_flowers', base: N.c, armCol: '#6e2418', hairCol: N.h,   // sleeves in the coat's dark red: a black arm across a plain coat was read as a bag's strap
  brow: '#8a6024', bodyW: 1.26, top: .74, flare: 1.26,
  G: { ...LADY_FLOWERS.G, TL: .6, ua: .3, fa: .28 },
  hat: { e0: .66, h: .27, r0: .74, r1: .62, dome: .5, brim: 1.08, col: '#2c3c66', colD: '#1a2442', colL: '#5a70a6', band: null,
    // the ribbon as the front half of a ring: the rig fills its band as a whole disc, and from above that covers the crown
    pattern(c, { C, R, ang, k }) { const [x0, y0] = C(.67), [x1, y1] = C(.78), q = .755 * R, u = .71 * R; c.beginPath(); c.ellipse(x0, y0, q, q * k, ang, PI, TAU); c.ellipse(x1, y1, u, u * k, ang, TAU, PI, true); c.closePath(); c.fillStyle = '#f7ecd0'; c.fill(); c.lineWidth = .012; c.strokeStyle = '#1a2442'; c.stroke(); },
    tilt: .16, k: .19 },
  face(c, E) { cheeks(c, .34); lashes(c, E); },
  // a waved bob: it frames the face on both sides and swells out under the hat, behind the head's outline
  hairBack(Hd) { const w = 2.2 * Hd.wOut / Hd.R; Hd.frame(c => { for (const pass of [0, 1]) for (const sg of [-1, 1]) for (const [x, y, q] of [[.9, .2, .2], [.98, -.06, .2], [.95, -.34, .2], [.8, -.58, .17]]) { c.beginPath(); c.arc(sg * x - Hd.fx * .12, y, q, 0, TAU); if (pass) { c.fillStyle = N.h; c.fill(); } else { c.lineWidth = w; c.strokeStyle = OUT; c.stroke(); } } }); },
  hair(Hd) { Hd.side(-1, -.5, .7, .3, N.h); Hd.side(1, -.5, .7, .3, N.h); cap(Hd, .46, N.h, N.hl); nape(Hd, N.h, -.6); },
  hairTop(Hd) { if (Hd.back < .5) return; Hd.frame(c => { c.lineCap = 'round'; c.lineWidth = .04; c.strokeStyle = N.hl; for (const x of [-.6, -.3, 0, .3, .6]) { c.beginPath(); c.moveTo(x, .34); c.quadraticCurveTo(x * 1.2 + .06, .05, x * 1.05, -.3); c.stroke(); } }); },
  costume(B) { B.band(0, 1, N.c); for (const sg of [-1, 1]) B.vline(sg * .9, 0, .5, .008, N.cd); B.vline(0, 0, .86, .01, N.cd); for (const v of [.22, .4, .58]) for (const sg of [-1, 1]) button(B, sg * .2, v, .017, '#2c3c66', OUT); B.band(.47, .52, '#2c3c66'); B.band(.795, 1, '#fffaf0'); B.hline(.795, .011, OUT); for (const sg of [-1, 1]) B.poly([[0, .64], [0, .83], [sg * 1.0, .8], [sg * .8, .74], [sg * .42, .67]], '#fffaf0', OUT, .009); }, boot: { col: '#2c3c66', sole: '#10162a', lace: null },
  EX: { ...LADY_FLOWERS.EX, admire: { wide: .7, browA: 1, browY: .14, smile: .8, mopen: .4, mw: .16 } } }, '#2c3c66', .22);
