// camera.js (nimbu): the camera belongs to the lemon, then to whoever fails at it, then to the four who carry it home. One cut (K.cut): they have walked the whole bazaar back.
import { ride as rideTo } from './lib/camera_ride.js';
import { CART, BOARD, LIE, AT, DIDI } from './clock.js';
const add = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
export const FIRST = { on: LIE, side: 318, d: .50, h: .16, fov: 40, up: .015 };                                      // the first and the last picture are the same view
// every beat lasts until the next one begins: the camera never drifts back to its base in between
const ride = (base, b) => rideTo(base, b.map((q, i) => i < b.length - 1 ? { ...q, t1: b[i + 1].t0 } : q));
export function flight(K, L, lem, H) {                                                                               // H = heads and hands as functions of t (film.js)
  const { TL_, TLE, DUR } = L, l = t => lem.pos(t), g = t => { const p = lem.pos(t); return [p[0], Math.min(p[1], .2 + .6 * p[1]), p[2]]; };
  const fixed = b => { const a = b.side * Math.PI / 180, q = add(b.on, [0, b.up || 0, 0]); return [q[0] + Math.sin(a) * b.d, q[1] + b.h, q[2] + Math.cos(a) * b.d, ...q, b.fov]; };
  const A = ride(fixed(FIRST), [
    { t0: 0, t1: K.off - .05, ...FIRST, on: t => l(Math.min(t, K.off)) },
    { t0: K.off + .10, t1: TLE(2) - .15, on: g, side: [352, 14], d: [1.0, 1.55], h: [.16, .20], up: .34, fov: 52, in: .45 },          // on the ground before it: it comes at us, didi calls behind it
    { t0: TL_(3) + .15, t1: TLE(3), on: g, side: [168, 118], d: [1.5, 3.0], h: [.55, 1.75], up: .35, fov: 58, in: .8 },                    // through the gate behind it, up: the whole bazaar
    { t0: K.grabs + .1, t1: K.tea + .35, on: g, side: [62, 38], d: [1.5, 1.35], h: .32, up: .22, fov: 52 },
    { t0: TL_(5) + .1, t1: TLE(5) - .15, on: H.chaiwala, side: [322, 306], d: [2.7, 2.5], h: -.25, up: -.25, fov: 58 },
    { t0: TL_(6) + .05, t1: K.kick - .15, on: g, side: [232, 246], d: [2.1, 1.7], h: .16, up: .50, fov: 62 },                                // the lemon before the lens, the boy behind it
    { t0: K.kick + .10, t1: TL_(8), on: g, side: [165, 104], d: [1.3, 1.9], h: [.25, .32], up: .18, fov: 60, in: .3 },                        // along with it
    { t0: TL_(8) + .20, t1: lem.boots - .30, on: g, side: 92, d: [1.6, 1.15], h: .10, up: .60, fov: 66 },                                       // low behind it: he is huge
    { t0: lem.boots + .10, t1: lem.boots + .95, on: g, side: [176, 224], d: [1.5, 1.8], h: [.35, .5], up: .5, fov: 56, in: .4 },                 // it comes out between his boots, he turns after it
    { t0: K.stop - 1.5, t1: K.stop + .10, on: g, side: [140, 122], d: [1.4, .85], h: [.28, .16], up: .10, fov: 48 },
    { t0: K.stop + .75, t1: K.up - .05, on: H.chacha, side: [128, 140], d: 2.6, h: -.10, up: -.30, fov: 58, in: .65 },
    { t0: K.up + .25, t1: TLE(11) - .1, on: H.hand, side: [150, 190], d: [2.3, 2.7], h: [.0, .25], up: -.10, fov: 60 },
    { t0: TL_(12) + .15, t1: DUR, on: H.group, side: [262, 278], d: [3.6, 5.0], h: [1.5, 2.6], up: -.1, fov: 52 },
  ]);
  const mid = [CART[0] - .1, 1.05, CART[2]], B = ride(fixed({ ...FIRST, on: add(BOARD, [0, .05, 0]) }), [
    { t0: K.cut - 1, t1: K.cut + .55, ...FIRST, on: add(BOARD, [0, .05, 0]) },
    { t0: K.cut + 1.35, t1: TLE(13) - .1, on: mid, side: [352, 20], d: [1.75, 1.8], h: [.75, 1.35], up: .1, fov: 74, in: .8 },               // the cart, didi, the tree
    { t0: TL_(14) + .30, t1: TLE(14) + .02, on: H.pass, side: [150, 160], d: [2.6, 2.45], h: [.65, .55], up: .10, fov: 60, in: .9 },             // over the vegetables: the uncle, the lemon goes to the policeman
    { t0: TL_(15) + .25, t1: TLE(15), on: H.didi, side: [322, 326], d: [2.45, 2.35], h: .10, up: -.20, fov: 62 },
    { t0: TL_(16) + .25, t1: TLE(16), on: H.chaiwala, side: [160, 166], d: [2.6, 2.5], h: .10, up: -.20, fov: 60 },
    { t0: TL_(17) + .15, t1: TLE(17) + .05, on: H.kid, side: [172, 168], d: [2.3, 2.15], h: .30, up: -.05, fov: 58, in: .5 },
    { t0: TL_(18) + .35, t1: TLE(18) - .1, on: mid, side: [18, 342], d: [3.4, 3.6], h: [3.1, 2.9], up: -.3, fov: 54, in: .9 },                       // high over the wall: a line where nobody ever stood
    { t0: TL_(19) + .30, t1: TLE(19) - .55, on: H.dot, side: [196, 206], d: [.80, .70], h: .10, fov: 40, in: .9 },
    { t0: K.take - .05, t1: TLE(20), on: H.dot, side: [318, 324], d: [2.2, 2.0], h: .15, up: .05, fov: 58 },
    { t0: K.laid + .15, t1: DUR + 1, ...FIRST, in: .9 },
  ]);
  return t => t < K.cut ? A(t) : B(t);
}
