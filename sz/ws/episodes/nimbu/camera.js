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
  // it rolls out under the lens and the camera turns on the spot after it: a turn round a point would lead through the wall
  const W0 = TLE(2) - .10, W1 = W0 + .72, A1 = ride(fixed(FIRST), [
    { t0: 0, t1: 1.05, ...FIRST, d: [1.50, 1.17], h: [.20, .11], on: LIE },
    { t0: 1.05, t1: K.off - .05, ...FIRST, d: [1.17, 1.06], h: [.11, .09], on: t => l(Math.min(t, K.off)) },
    { t0: K.off + .10, t1: K.land - .02, on: [11.1, 1.02, -8.3], side: [15, 12], d: [1.9, 3.2], h: [.42, .62], fov: 48, in: .45 },                     // to the middle of the gate first: beside it is wall
    { t0: K.land + .40, t1: TLE(2), on: [11.25, .80, -8.3], side: [7, 8], d: [4.8, 5.3], h: [1.05, 1.1], fov: 46, in: .42 },          // back out through the gate: it falls and rolls at us, didi calls behind it
  ]), A2 = ride(fixed(FIRST), [
    { t0: W1 - 1, t1: TLE(3), on: g, side: [172, 84], d: [1.0, 3.6], h: [.75, 1.9], up: [.45, 1.45], fov: 62 },                    // through the gate behind it, up: the whole bazaar
    { t0: K.grabs + .1, t1: K.tea + .35, on: t => g(Math.min(t, K.tea + .12)), side: [48, 34], d: [2.7, 2.6], h: .10, up: .92, fov: 60 },
    { t0: TL_(5) - .05, t1: TLE(5) - .15, on: t => { const p = g(t), q = H.chaiwala(Math.min(t, TLE(5) - .3)); return [p[0] * .8 + q[0] * .2, .72, p[2] * .8 + q[2] * .2]; }, side: [290, 276], d: [2.5, 2.6], h: .30, fov: 58 },
    { t0: TL_(6) + .06, t1: K.kick - .15, in: .45, on: g, side: [232, 246], d: [2.1, 2.3], h: .10, up: .70, fov: 62 },                                // the lemon before the lens, the boy behind it
    { t0: K.kick + .30, t1: TL_(8), on: g, side: [165, 104], d: [1.3, 1.9], h: [.25, .32], up: .18, fov: 60, in: .3 },                        // along with it
    { t0: TL_(8) + .20, t1: lem.boots - .30, on: g, side: 92, d: [1.6, 1.15], h: .10, up: .60, fov: 66 },                                       // low behind it: he is huge
    { t0: lem.boots + .15, t1: K.stop - 1.55, on: t => { const p = g(t), u = .22; return [-10 + (p[0] + 10) * u, .1, p[2] * u]; }, side: [94, 118], d: [2.0, 2.7], h: [.25, .55], up: .85, fov: 64, in: .5 },                 // it comes out between his boots, he turns after it
    { t0: K.stop - 1.5, t1: K.stop + .10, on: g, side: [140, 122], d: [1.4, .85], h: [.28, .16], up: .0, fov: 48 },
    { t0: K.stop + .75, t1: K.up - .05, on: H.chacha, side: [160, 170], d: 2.6, h: -.10, up: -.30, fov: 58, in: .65 },
    { t0: K.up + .25, t1: TLE(11) - .1, on: [-17.25, 1.30, 2.3], side: [172, 176], d: [3.0, 3.4], h: [.05, .25], up: -.10, fov: 64 },
    { t0: TL_(12) + .40, t1: K.cut, on: H.group, side: [106, 90], d: [4.6, 5.4], h: [.55, 1.5], up: .05, fov: 57 },
  ]);
  const mid = [CART[0] - .1, 1.05, CART[2]], B = ride(fixed({ ...FIRST, on: add(BOARD, [0, .05, 0]) }), [
    { t0: K.cut - .10, t1: TLE(13) - .1, in: .1, on: [11.6, .95, -8.4], side: [4, 2], d: [2.7, 4.8], h: [2.7, 3.3], fov: 60 },               // the cart, didi, the tree
    { t0: TL_(14) + .30, t1: TLE(14) + .02, on: [11.22, 1.14, -7.42], side: [122, 130], d: [2.85, 2.75], h: [.65, .55], up: .10, fov: 60, in: .9 },             // over the vegetables: the uncle, the lemon goes to the policeman
    { t0: TL_(15) + .30, t1: TLE(15), in: .6, on: H.didi, side: [72, 54], d: [2.75, 2.4], h: .30, up: -.20, fov: 62 },
    { t0: TL_(16) + .25, t1: TLE(16), on: H.chaiwala, side: [154, 170], d: [2.8, 2.5], h: .10, up: -.20, fov: 60 },
    { t0: TL_(17) + .15, t1: TLE(17) + .05, on: H.kid, side: [180, 162], d: [2.9, 2.4], h: .62, up: -.05, fov: 58, in: .5 },
    { t0: TL_(18) + .35, t1: TLE(18) - .1, on: [12.2, 1.05, -8.1], side: [158, 146], d: [2.7, 2.9], h: [1.9, 2.3], up: -.1, fov: 64, in: .8 },                       // high over the wall: a line where nobody ever stood
    { t0: TL_(19) + .30, t1: TLE(19) - .55, on: [10.53, 1.36, -7.60], side: [142, 134], d: [1.75, 1.60], h: .08, fov: 48, in: .8 },
    { t0: K.take - .05, t1: TLE(20) - .40, on: [10.8, 1.22, -8.3], side: [76, 72], d: [2.65, 2.5], h: .85, fov: 72 },
    { t0: TLE(20) + .10, t1: K.laid - .20, on: [10.95, 1.10, -8.30], side: [28, 14], d: [1.9, 1.8], h: [2.3, 2.2], fov: 52, in: .55 },                       // over their heads, not through them
    { t0: K.laid + .35, t1: DUR, ...FIRST, d: [1.30, 1.50], h: [.15, .20], in: .62 },
  ]);
  const sm = u => { u = Math.max(0, Math.min(1, u)); return u * u * u * (u * (6 * u - 15) + 10); }, look = c => { const x = c[3] - c[0], y = c[4] - c[1], z = c[5] - c[2], d = Math.hypot(x, z); return [Math.atan2(x, z), Math.atan2(y, d), Math.hypot(d, y)]; };
  const A = t => { if (t <= W0) return A1(t); if (t >= W1) return A2(t); const u = sm((t - W0) / (W1 - W0)), a = A1(t), b = A2(t), p = [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * u), la = look(a), lb = look(b); let dy = lb[0] - la[0]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const y = la[0] + dy * u, e = la[1] + (lb[1] - la[1]) * u - .35 * 4 * u * (1 - u), d = la[2] + (lb[2] - la[2]) * u;      // on the way round it looks down at the lemon under it
    return [...p, p[0] + Math.sin(y) * Math.cos(e) * d, p[1] + Math.sin(e) * d, p[2] + Math.cos(y) * Math.cos(e) * d, a[6] + (b[6] - a[6]) * u]; };
  return t => t < K.cut ? A(t) : B(t);
}
