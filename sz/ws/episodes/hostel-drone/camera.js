// camera.js (hostel-drone): it goes with the drone and rests on faces. Three cuts: that night (K.c1), under the stair at the same hour (K.cn), Sunday evening (K.c2). Temper: one climbing flight; broken once, at the stumble, where it nearly stands.
import { ride as rideTo } from './lib/camera_ride.js';
import { PAN, KAB, BIT, DIDI, WARD, SONU, NOOK, HOV, TAG } from './clock.js';
const ride = (base, b) => rideTo(base, b.map((q, i) => i < b.length - 1 ? { ...q, t1: b[i + 1].t0 } : q));      // every beat lasts until the next one begins
const fixed = b => { const s = Array.isArray(b.side) ? b.side[0] : b.side, v = x => Array.isArray(x) ? x[0] : x ?? 0, a = s * Math.PI / 180, p = typeof b.on === 'function' ? b.on(b.t0) : b.on, q = [p[0], p[1] + v(b.up), p[2]]; return [q[0] + Math.sin(a) * v(b.d), p[1] + v(b.h), q[2] + Math.cos(a) * v(b.d), ...q, v(b.fov)]; };
export function flight(K, L, W, H) {                                                                                 // H = heads and hands as functions of t (film.js), W = the way of the drone
  const { TL_, TLE, DUR } = L, d = t => W.pos(t), dUp = (a, b) => t => { const p = d(t); return [p[0] + a, p[1] + .12, p[2] + b]; }, between = (f, g, k) => t => { const a = f(t), b = g(t); return a.map((v, i) => v + (b[i] - v) * k); };
  const A = [
    { t0: 0, t1: K.let, on: [PAN[0], PAN[1] + .10, PAN[2]], side: [318, 300], d: [1.10, 1.45], h: [.62, .42], up: [.02, .16], fov: 48 },                 // the drone on the pan, his fingers let go
    { t0: K.let + .55, t1: K.write - .1, on: H.bit, side: [-14, -24], d: [1.70, 1.50], h: .05, up: -.16, fov: 50, in: .6 },                                 // his face over it
    { t0: K.write + .35, t1: K.leave, on: H.tag0, side: [-24, -14], d: [.80, .66], h: [.10, .06], fov: 46, in: .45 },                                     // pen and tag
    { t0: K.leave + .55, t1: K.c1, on: [6.12, 1.12, 8.25], side: [258, 268], d: [3.95, 3.6], h: [.45, .34], up: .06, fov: 60, in: .65 },                 // three heads from behind the cart: note, drone
  ], B = [
    { t0: K.c1, t1: TLE(4) - .25, on: H.trio, side: [38, 24], d: [8.6, 6.2], h: [4.6, 2.3], up: [.6, .8], fov: 56, in: .1 },                             // three shadows along the wall
    { t0: TL_(5) + .36, t1: TLE(5) - .1, on: H.didi, side: [18, 6], d: [2.5, 2.15], h: [.12, .02], up: -.22, fov: 54, in: .62 },
    { t0: TL_(6) + .18, t1: TLE(6), on: H.ward, side: [22, 14], d: [2.3, 2.15], h: .06, up: -.06, fov: 56, in: .45 },
    { t0: TL_(7) + .32, t1: TLE(7) - .12, on: [SONU[0] + .12, 1.10, SONU[2]], side: [40, 26], d: [2.25, 1.75], h: [.36, .22], up: .06, fov: 56, in: .55 },
    { t0: TL_(8) + .78, t1: TL_(8) + 1.15, on: [-7.85, 10.92, -1.2], side: [2, 0], d: [3.1, 2.6], h: [.42, .36], fov: 56, in: .95 },                       // up the front to his bright window
    { t0: TL_(8) + 1.65, t1: K.cn, on: H.table, side: [356, 348], d: [1.95, 1.55], h: [.62, .42], up: .0, fov: 63, in: .55 },                    // in over the grill: glasses, stools, his grin
  ], N = [
    { t0: K.cn, t1: K.c2, on: [NOOK[0], .98, NOOK[2] - .1], side: [20, -6], d: [2.95, 2.10], h: [.34, .10], up: .06, fov: 56, in: .1 },          // under the stair
  ], C = [
    { t0: K.c2, t1: K.go - .1, on: t => d(t).map((v, i) => i === 1 ? v + .16 : v), side: [24, 40], d: [1.35, 1.15], h: [.02, .0], up: [.10, .14], fov: 58, in: .1 },              // low on the ground, leaves in the lens
    { t0: K.go + .42, t1: K.f1 + .05, on: dUp(.05, 0), side: [34, 24], d: [1.75, 2.2], h: [-.45, -.75], up: .06, fov: 62, in: .5 },                        // it lifts past Jaggi's face
    { t0: K.f1 + .35, t1: TL_(12) - .15, on: dUp(.10, -.35), side: [312, 326], d: [2.5, 2.3], h: [-.55, -.25], up: .10, fov: 64, in: .6 },                // beside it, the galleries open behind
    { t0: TL_(12) + .22, t1: TLE(12) - .55, on: dUp(0, 0), side: [-30, 22], d: [1.10, 1.02], h: [.02, .26], fov: 52, in: .5 },                             // round it: ladle, umbrella, bell
    { t0: TL_(13) - .02, t1: TL_(13) + .12, on: H.desk, side: 3, d: 3.75, h: .50, up: -.04, fov: 50, in: .62 },                                          // ahead of it to his window
    { t0: TL_(13) + .55, t1: TLE(13) - .60, on: H.desk, side: [3, -2], d: [2.30, 2.05], h: [.52, .42], up: -.04, fov: 54, in: .42 },                          // in over the grill
    { t0: TLE(13) - .22, t1: TLE(13) - .14, on: H.desk, side: 0, d: 3.70, h: .50, up: -.04, fov: 52, in: .36 },                                              // and out the same way
    { t0: TL_(14) + .30, t1: K.fall + .1, on: dUp(0, -.3), side: [342, 348], d: [2.3, 2.4], h: [.25, .35], fov: 58, in: .5 },
    { t0: K.low, t1: TL_(15) - .30, on: between(H.pandey, d, .55), side: [350, 353], d: [3.0, 3.1], h: [.20, .20], fov: 58, in: .5 },                                  // it nearly stands: the breath of the whole hostel
    { t0: TL_(15) + .15, t1: TLE(15) + .02, on: t => { const p = H.pandey(t); return [p[0] - .10, p[1], p[2]]; }, side: [16, 8], d: [1.95, 1.62], h: [.10, .04], up: -.04, fov: 48, in: .72 },    // Pandey talks to the drone
    { t0: TL_(16) + .50, t1: K.up + .15, on: t => { const p = d(t); return [p[0] + .9, p[1] - .5, 0]; }, side: [348, 340], d: [7.4, 8.6], h: [-.6, -.2], fov: 62, in: .62 },      // all floors
    { t0: K.up + .75, t1: TL_(17) + .1, on: dUp(-.1, 0), side: [18, 30], d: [3.4, 2.6], h: [-.3, .2], fov: 60, in: .55 },                                    // up with it
    { t0: K.look - .25, t1: K.at + .15, on: [-7.52, 11.0, -.3], side: [17, 11], d: [3.7, 3.2], h: [.10, .0], fov: 48, in: .65 },                   // over its back into the room
    { t0: K.tag + .25, t1: K.yes - .15, on: [TAG[0] - .05, TAG[1] - .04, TAG[2]], side: [14, 9], d: [.95, .80], h: [.06, .03], fov: 46, in: .62 },                                       // the tag
    { t0: K.yes + .40, t1: K.down + .30, on: H.bit2, side: [8, 14], d: [1.62, 1.38], h: [.14, .10], up: .0, fov: 44, in: .55 },                            // his smile
    { t0: K.down + .95, t1: TL_(20) - .15, on: [-5.35, .9, 7.25], side: [212, 208], d: [4.2, 4.4], h: [10.6, 10.4], fov: [40, 36], in: .60 },             // down to the three
    { t0: TL_(20) + .30, t1: TLE(20) - .20, on: [-5.45, .9, 7.95], side: [208, 205], d: [4.9, 5.2], h: [10.0, 9.6], fov: [33, 30], in: .55 },              // the didi with her pot
    { t0: TLE(20) + .45, t1: TLE(20) + .85, on: H.wide, side: [43, 38], d: [11.2, 10.6], h: [-.9, -.6], fov: 62, in: .72 },                                    // the whole hostel cheers, he and the drone among them
    { t0: TLE(20) + 1.60, t1: DUR, on: H.end, side: [24, 17], d: [3.05, 2.75], h: [.04, .08], up: [.17, .18], fov: [54, 53], in: .72 },                       // and in to his laugh; it rests there
  ];
  const a = ride(fixed(A[0]), A), b = ride(fixed(B[0]), B), n = ride(fixed(N[0]), N), c = ride(fixed(C[0]), C); return t => t < K.c1 ? a(t) : t < K.cn ? b(Math.max(t, K.c1)) : t < K.c2 ? n(Math.max(t, K.cn)) : c(Math.max(t, K.c2));
}
