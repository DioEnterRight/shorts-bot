// clock.js (hostel-drone): every moment of the film from the word times, the places and the way of the drone. Pure numbers, no engine: picture, camera and sound cues read the same ones.
// Metres of sets/hostel.js: front at z = 0 along x, yard z 0 … 16, floors every 3.1 m, his window on the top floor at x = -7.8.
export const F = [0, 3.1, 6.2, 9.3], RING = [6.35, 1.52, 7.92], PAN = [6.35, .80, 7.92], KAB = [6.92, 0, 8.32], BIT = [5.74, 0, 7.30], CART = [8.7, 0, 9.5];
export const DIDI = [-9.05, 0, .72], WARD = [-5.7, 0, 1.75], SONU = [-2.35, 0, 3.4], NOOK = [1.05, 0, .82], START = [.6, .03, 5.6], HOV = [-7.40, 11.22, 1.02], WINB = [-7.86, 9.3, -.46], TAG = [-7.40, 10.99, 1.20];
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, seg = (t, a, b) => cl((t - a) / (b - a));
export function clock(L) {
  const { TL_, TLE, LINE, T, T1, DUR } = L, K = { DUR }, w = (n, i) => T(LINE(n) + i), last = n => (n < 20 ? LINE(n + 1) : L.WORDS.length) - 1;
  K.let = w(1, 3) + .05; K.write = w(2, 1) - .15; K.sign = w(2, 2) + .15; K.leave = TLE(2) - .10; K.note = w(3, 2) + .05; K.lift0 = w(3, 3) + .10;      // he lets go, writes the tag, goes; the note, the drone in Pandey's arms
  K.c1 = TL_(4) - .10; K.hook = w(5, 1); K.grab = TL_(6) + .10; K.ring = w(7, 2); K.clink = TLE(8) - .25; K.shh = TL_(9); K.cn = TL_(9) - .14;                                    // night
  K.c2 = TL_(10) - .16; K.spin = TL_(10) + .15; K.go = T(last(10)) + .22;                                                                                       // Sunday evening
  K.f1 = w(11, 0); K.f2 = w(11, 2); K.see = TL_(12); K.fall = w(14, 2) - .02; K.low = K.fall + .62; K.up = w(16, 2) - .02; K.bell = w(17, 4) - .02; K.look = w(17, 2) + .10; K.run = K.look + .20; K.at = Math.min(K.run + 1.0, TL_(18) - .8); K.tag = TL_(18) - .80; K.no = TL_(18); K.yes = w(18, 1); K.down = w(19, 2) - .25; K.didi = TL_(20); K.end = TLE(20);
  K.floor = [K.go + .35, K.f1 + .25, K.f2 + .30, K.fall - .9];                                                                                                     // each floor puts its lights on when the drone comes by
  return K; }
// the way of the drone: middle of its body on its feet height, smooth between the marks
export function way(K, L) {
  const { TL_, TLE } = L, P = [[K.go, ...START], [K.f1 - .02, .85, 1.75, 4.5], [K.f2 + .05, 1.25, 4.35, 3.3], [K.see + .15, 1.0, 5.5, 2.9], [TLE(12), -.3, 7.2, 2.7], [TL_(14) - .1, -1.35, 8.3, 2.45], [K.fall, -2.0, 8.42, 2.35], [K.low, -2.72, 7.12, 2.2], [TL_(15) + .3, -2.80, 7.22, 2.15], [K.up, -2.80, 7.18, 2.2], [K.up + .75, -3.9, 9.6, 2.9], [TL_(17) + .15, -6.3, 11.15, 2.05], [K.look + .05, ...HOV], [K.down, ...HOV], [K.end + .4, HOV[0], HOV[1] + .20, HOV[2] + .03], [K.DUR + 1, HOV[0], HOV[1] + .20, HOV[2] + .03]];
  const n = P.length, M = P.map((p, i) => i === 0 || i === n - 1 ? [0, 0, 0] : [1, 2, 3].map(k => { const a = (p[k] - P[i - 1][k]) / (p[0] - P[i - 1][0]), b = (P[i + 1][k] - p[k]) / (P[i + 1][0] - p[0]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }));      // monotone: no overshoot
  const pos = t => { if (t <= P[0][0]) return P[0].slice(1); if (t >= P[n - 1][0]) return P[n - 1].slice(1); let i = 0; while (P[i + 1][0] < t) i++; const h = P[i + 1][0] - P[i][0], u = (t - P[i][0]) / h, u2 = u * u, u3 = u2 * u, fly = sm(seg(t, K.go, K.go + .8));
    const q = [0, 1, 2].map(k => (2 * u3 - 3 * u2 + 1) * P[i][k + 1] + (u3 - 2 * u2 + u) * h * M[i][k] + (-2 * u3 + 3 * u2) * P[i + 1][k + 1] + (u3 - u2) * h * M[i + 1][k]); q[0] += .03 * Math.sin(t * 2.1) * fly; q[1] += .035 * Math.sin(t * 3.3 + 1) * fly; q[2] += .025 * Math.sin(t * 2.7 + 2) * fly; return q; };
  const bad = t => sm(seg(t, K.fall - .08, K.fall + .12)) * (1 - sm(seg(t, K.up, K.up + .3)));                                                                       // 0 … 1: it struggles
  // tilt from its own speed-up, plus the struggle: [about x, about z]
  const tilt = t => { const h = .09, a = pos(t - h), b = pos(t), c = pos(t + h), ax = (a[0] - 2 * b[0] + c[0]) / h / h, az = (a[2] - 2 * b[2] + c[2]) / h / h, k = bad(t), f = sm(seg(t, K.go, K.go + .3)), nod = Math.exp(-3 * Math.max(0, t - K.bell)) * (t > K.bell ? Math.sin((t - K.bell) * 19) : 0) * .22; return [f * cl(az * .030, -.32, .32) + k * .26 * Math.sin(t * 8.3) + nod, f * cl(-ax * .030, -.32, .32) + k * (.30 * Math.sin(t * 6.1 + .6) + .10)]; };
  const spin = t => { const r = sm(seg(t, K.spin, K.go)), base = 62 * r * (1 - .35 * bad(t)); return { blur: cl(r * 1.25 - .15) * (1 - .55 * bad(t) * (.5 + .5 * Math.sin(t * 23))), angle: t < K.spin ? 0 : 31 * (t - K.spin) * Math.min(1, (t - K.spin) / Math.max(.1, K.go - K.spin)) + base * 0 }; };
  return { pos, tilt, spin, bad }; }
