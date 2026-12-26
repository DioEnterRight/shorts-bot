// camera_ride.js: the camera goes with the action. The look plan's move stays the base of the film; on the beats of the story the camera leaves it, takes up a place of its own
// round the thing that acts (another side, another height, another size), travels with it to where it lands, and goes on from there to the next beat or back to the base. No cut, no jerk.
//   import { ride } from './lib/camera_ride.js';
//   const camAt = ride(base, [
//     { t0: L.T(41), t1: L.T(44), on: t => hand(t), side: 200, d: .55, h: .18, fov: 40 },                      // first the hand that flicks
//     { t0: L.T(44), t1: L.T(52), on: t => striker(t), side: [200, 250], d: [.6, 1.3], h: .3, fov: 46 },       // then along with the striker, all the way to where it goes
//   ]);                                                                                                         // camAt(t) → [x, y, z, target x, y, z, fov]
// base   camera(P, W, …) of lib/look.js, a spline of core/cam.js, or one fixed view [x, y, z, tx, ty, tz, fov]
// beat   t0, t1  the seconds in which the camera belongs to this beat (it is under way `in` s before t0: a turn has to begin before the thing leaves)
//        on      [x, y, z] or t → [x, y, z]: what the camera follows, looked at in the middle of the picture; `up` lifts the look point (metres), so the thing sits lower or higher
//        side    where the camera stands, seen from the thing: degrees, 0 = on its +z side, 90 = on its +x side, 180 = on its -z side. One number, or [at t0, at t1] = it circles while it follows
//        d, h    metres from the thing on the ground, and above it; one number or [at t0, at t1]
//        fov     lens, one number or [at t0, at t1] (base's lens if left out)
//        in, out seconds to come and to leave. Left out, they are as long as the turn needs (.6 s at least, 130 degrees a second at the most): big, never a jerk. A beat that starts where
//                the last one ends is reached straight from it
// o      smooth  the bell (s) the whole flight is smoothed with (.12): speed and turning never jump. inside: (x, y, z) → [x, y, z] keeps the camera in the room (a wall, a ceiling)
// on(t) is asked for other seconds than the one that is drawn: it has to be a pure function of t (the prop's own path), never read from the scene.
// Pure: no engine. sz/ours/tests/camera_ride.mjs measures it (tests/test_camera_plan.py runs it).
const quint = u => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * u * (u * (6 * u - 15) + 10); }, mix = (a, b, u) => a + (b - a) * u, R = Math.PI / 180;
const turn = (a, b, u) => a + (((b - a + 540) % 360 + 360) % 360 - 180) * u;                                    // the short way round
const at = (v, u) => Array.isArray(v) ? mix(v[0], v[1], u) : v;
// a view as a place round its look point: the way between two views is an arc round the action, never a straight line through the people
const polar = C => { const x = C[0] - C[3], z = C[2] - C[5]; return { q: [C[3], C[4], C[5]], az: Math.atan2(x, z) / R, d: Math.max(.05, Math.hypot(x, z)), h: C[1] - C[4], fov: C[6] }; };
const blend = (a, b, u) => u <= 0 ? a : u >= 1 ? b : { q: a.q.map((v, i) => mix(v, b.q[i], u)), az: turn(a.az, b.az, u), d: Math.exp(mix(Math.log(a.d), Math.log(b.d), u)), h: mix(a.h, b.h, u), fov: mix(a.fov, b.fov, u) };
export function ride(base, beats, o = {}) {
  const B0 = typeof base === 'function' ? base : () => base, S = o.smooth ?? .12, K = [...beats].sort((a, b) => a.t0 - b.t0);
  for (const [i, b] of K.entries()) {
    if (!(b.t1 > b.t0)) throw new Error(`camera_ride: beat ${i + 1} ends (${b.t1}) before it begins (${b.t0})`);
    if (i && b.t0 < K[i - 1].t1 - 1e-6) throw new Error(`camera_ride: beat ${i + 1} (${b.t0} s) begins before beat ${i} ends (${K[i - 1].t1} s): the camera can follow one thing at a time`); }
  // how long a turn takes: a quintic ease is 1.875 times as fast in its middle as on average
  const end = (v, i) => Array.isArray(v) ? v[i] : v, need = (a, b) => Math.max(.6, Math.abs(((b - a + 540) % 360 + 360) % 360 - 180) * 1.875 / 130), side = t => polar(B0(t)).az;
  const LEAD = K.map((b, i) => b.in ?? (i && b.t0 - K[i - 1].t1 < need(end(K[i - 1].side, 1), end(b.side, 0)) ? Math.min(need(end(K[i - 1].side, 1), end(b.side, 0)), Math.max(.6, b.t0 - (K[i - 1].t0 + K[i - 1].t1) / 2)) : Math.min(need(side(b.t0), end(b.side, 0)), Math.max(.6, b.t0))));
  const OUT = K.map(b => b.out ?? need(end(b.side, 1), side(b.t1)));
  const view = (b, t, fov) => { const u = (t - b.t0) / (b.t1 - b.t0), w = u < 0 ? 0 : u > 1 ? 1 : u, p = typeof b.on === 'function' ? b.on(t) : b.on, q = Array.isArray(p) ? p : [p.x, p.y, p.z];
    return { q: [q[0], q[1] + at(b.up ?? 0, w), q[2]], az: Array.isArray(b.side) ? mix(b.side[0], b.side[1], w) : b.side, d: at(b.d, w), h: at(b.h, w) - at(b.up ?? 0, w), fov: at(b.fov ?? fov, w) }; };
  const raw = t => { const C = B0(t); let v = polar(C);
    K.forEach((b, i) => { const lead = LEAD[i], out = OUT[i], next = K[i + 1], hand = next && next.t0 - LEAD[i + 1] <= b.t1 + 1e-6;       // the next beat takes over: this one holds until it has
      const off = hand ? 0 : quint((t - b.t1) / out), on = quint((t - b.t0 + lead) / lead), over = hand && t > next.t0;
      if (over || on <= 0 || off >= 1) return; v = blend(v, view(b, t, C[6]), on * (1 - off)); });
    return [v.q[0] + v.d * Math.sin(v.az * R), v.q[1] + v.h, v.q[2] + v.d * Math.cos(v.az * R), ...v.q, v.fov]; };
  const n = 6, W = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-.5 * ((i - n) / n * 2.5) ** 2)), sum = W.reduce((a, b) => a + b);
  return t => { let c = new Array(7).fill(0); if (S > 0) W.forEach((w, i) => raw(Math.max(0, t + (i - n) / n * 2.5 * S)).forEach((v, j) => { c[j] += v * w / sum; })); else c = raw(t);
    if (o.inside) { const p = o.inside(c[0], c[1], c[2]); c[0] = p[0]; c[1] = p[1]; c[2] = p[2]; } return c; };
}
