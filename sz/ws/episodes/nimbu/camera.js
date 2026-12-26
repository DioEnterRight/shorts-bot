// camera.js (nimbu): the camera belongs to the lemon, then to whoever fails at it, then to the four who carry it home. One cut (K.cut): they have walked the whole bazaar back.
import { ride as rideTo } from './lib/camera_ride.js';
import { CART, BOARD, LIE, AT, DIDI, endOf } from './clock.js';
const add = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
export const FIRST = { on: LIE, side: 338, d: 1.15, h: .10, fov: 46, up: .08 };                                      // the first and the last picture are the same view
// every beat lasts until the next one begins: the camera never drifts back to its base in between
const ride = (base, b) => rideTo(base, b.map((q, i) => i < b.length - 1 ? { ...q, t1: b[i + 1].t0 } : q));
export function flight(K, L, lem, H) {                                                                               // H = heads and hands as functions of t (film.js)
  const { TL_, DUR } = L, TLE = endOf(L), l = t => lem.pos(t), g = t => { const p = lem.pos(t); return [p[0], Math.min(p[1], .2 + .6 * p[1]), p[2]]; };
  const fixed = b => { const a = b.side * Math.PI / 180, q = add(b.on, [0, b.up || 0, 0]); return [q[0] + Math.sin(a) * b.d, q[1] + b.h, q[2] + Math.cos(a) * b.d, ...q, b.fov]; };
  // it rolls out past the lens on the road and the camera swings after it
  const PAN = TL_(3) + .72 * (TLE(3) - TL_(3)), A = ride(fixed(FIRST), [
    { t0: 0, t1: 1.05, ...FIRST, d: [1.50, 1.17], h: [.20, .11], on: LIE },
    { t0: 1.05, t1: K.off - .05, ...FIRST, side: [338, 347], d: [1.17, 1.00], h: [.11, .09], up: [.08, .12], on: t => l(Math.min(t, K.off)) },
    { t0: K.off + .10, t1: K.land - .02, on: [11.1, 1.02, -8.3], side: [15, 12], d: [1.9, 3.2], h: [.42, .62], fov: 48, in: .45 },                     // to the middle of the gate first: beside it is wall
    { t0: K.land + .55, t1: TL_(3) - .25, on: [11.40, .85, -7.6], side: [10, 7], d: [5.3, 6.2], h: [.75, .85], fov: 42, in: .75 },          // out through the gate and over the road: didi calling in the old gate, the lemon rolls out at us
    { t0: TL_(3) + .15, t1: PAN - .10, on: t => { const p = g(t), u = Math.max(0, Math.min(1, (t - TL_(3) + .4) / (PAN - TL_(3)))) * .68; return [11.4 + (p[0] - 11.4) * u, .85 - .5 * u, -7.4 + (p[2] + 7.4) * u]; }, side: [4, 13], d: [7.0, 6.0], h: [.95, 1.15], fov: [48, 60], in: .55 },          // between the gate and the lemon that leaves it
    { t0: PAN + .40, t1: TLE(3) + .10, on: g, side: [88, 84], d: [3.0, 3.6], h: [1.6, 1.9], up: [1.1, 1.45], fov: 62, in: .70 },              // it rolls past, we swing after it: the whole bazaar
    { t0: K.grabs + .1, t1: K.tea + .35, on: t => g(Math.min(t, K.tea + .12)), side: [48, 34], d: [2.7, 2.6], h: .10, up: .92, fov: 60 },
    { t0: TL_(5) - .05, t1: TLE(5) - .15, on: t => { const p = g(t), q = H.chaiwala(Math.min(t, TLE(5) - .3)); return [p[0] * .8 + q[0] * .2, .72, p[2] * .8 + q[2] * .2]; }, side: [306, 284], d: [2.5, 2.6], h: .30, in: .95, fov: 58 },
    { t0: TL_(6) + .06, t1: K.kick - .15, in: .45, on: g, side: [232, 246], d: [2.1, 2.3], h: .10, up: .70, fov: 62 },                                // the lemon before the lens, the boy behind it
    { t0: K.kick + .48, t1: TL_(8), on: g, side: [184, 104], d: [2.0, 1.9], h: [.25, .32], up: .18, fov: 60, in: .60 },                        // along with it
    { t0: TL_(8) + .20, t1: lem.boots - .30, on: g, side: 92, d: [1.6, 1.15], h: .10, up: .60, fov: 66 },                                       // low behind it: he is huge
    { t0: lem.boots + .15, t1: K.stop - 1.55, on: t => { const p = g(t), u = .22 + .50 * Math.max(0, Math.min(1, (t - lem.boots) / (K.stop - 1.5 - lem.boots))) ** 2; return [-10 + (p[0] + 10) * u, .1, p[2] * u]; }, side: [94, 118], d: [2.0, 2.7], h: [.25, .55], up: .85, fov: 64, in: .5 },                 // it comes out between his boots, he turns after it
    { t0: K.stop - 1.5, t1: K.stop + .10, on: g, side: [172, 166], d: [2.3, 1.12], h: [.30, .16], up: [.16, .10], fov: 53, in: .95 },
    { t0: K.stop + .75, t1: K.up - .05, on: H.chacha, side: [160, 170], d: 2.6, h: -.10, up: -.30, fov: 58, in: .65 },
    { t0: K.up + .25, t1: TLE(11) - .1, on: [-17.02, 1.30, 2.25], side: [172, 176], d: [3.0, 3.4], h: [.05, .25], up: -.10, fov: 64 },
    { t0: TL_(12) + .40, t1: K.cut, on: H.group, side: [106, 90], d: [4.6, 5.4], h: [.55, 1.5], up: .05, fov: 57 },
  ]);
  const mid = [CART[0] - .1, 1.05, CART[2]], B = ride(fixed({ ...FIRST, on: add(BOARD, [0, .05, 0]) }), [
    { t0: K.cut - .10, t1: TLE(13) - .1, in: .1, on: [11.6, .95, -8.4], side: [4, 2], d: [2.7, 4.8], h: [2.7, 3.3], fov: 60 },               // the cart, didi, the tree
    { t0: TL_(14) + .45, t1: TLE(14) + .02, on: [11.22, 1.14, -7.42], side: [122, 130], d: [2.85, 2.75], h: [.65, .55], up: .10, fov: 60, in: 1.0 },             // over the vegetables: the uncle, the lemon goes to the policeman
    { t0: TL_(15) + .30, t1: TLE(15), in: .6, on: H.didi, side: [72, 54], d: [2.75, 2.4], h: .30, up: -.20, fov: 62 },
    { t0: TL_(16) + .25, t1: TLE(16), on: H.chaiwala, in: .95, side: [152, 168], d: [2.8, 2.5], h: .10, up: -.20, fov: 60 },
    { t0: TL_(17) + .15, t1: TLE(17) + .05, on: H.kid, side: [180, 162], d: [2.9, 2.4], h: .62, up: -.05, fov: 58, in: .5 },
    { t0: TL_(18) + .35, t1: TLE(18) - .1, on: [11.85, 1.05, -8.1], side: [149, 143], d: [2.75, 2.95], h: [1.9, 2.2], up: -.1, fov: 74, in: .8 },                       // over didi's shoulder: a line where nobody ever stood
    { t0: TL_(19) + .30, t1: TLE(19) - .55, on: [10.53, 1.36, -7.60], side: [124, 115], d: [1.85, 1.70], h: .32, fov: 48, in: .56 },
    { t0: K.take - .05, t1: TLE(20) - .40, on: [10.8, 1.22, -8.45], side: [82, 78], d: [2.65, 2.5], h: .85, fov: 72 },
    { t0: TLE(20) + .10, t1: K.laid - .20, on: [10.95, 1.10, -8.30], side: [28, 14], d: [1.9, 1.8], h: [2.3, 2.2], fov: 52, in: .55 },                       // over their heads, not through them
    { t0: K.laid + .35, t1: DUR, ...FIRST, d: [1.30, 1.50], h: [.15, .20], in: .62 },
  ]);
  return t => t < K.cut ? A(t) : B(t);
}
