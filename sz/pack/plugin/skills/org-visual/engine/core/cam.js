// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// core/cam.js: shared camera helpers: easing, keyframed camera splines and placing the three.js camera.
// A camera is an array of seven numbers C = [x, y, z, target x, target y, target z, fov in degrees]. Everything here is a pure function of time.
//   ss(u)                    → smoothstep 0–1 (u is clamped to 0–1): eases in and out without a jump
//   seg(t, a, b)             → linear ramp over the span a → b: 0 before a, 1 after b (smooth version: ss(seg(t, a, b)) or util.sst(a, b, t))
//   hermite(p0, m0, p1, m1, h, u) → cubic Hermite curve value between p0 and p1 (tangents m0, m1 in units per second, h = span length in s, u = 0–1)
//   spline(keys, mono)       → cam(t) → C. keys = [[time, x, y, z, tx, ty, tz, fov, tension?], …] sorted by time (at least 2). Tangents are Catmull–Rom for uneven times
//                              (continuous velocity). tension 0–1 (optional 9th number of a key): 1 = the camera comes to rest at that key; use ≈ 0.9 on the key just before a fast whip.
//                              mono = true: tangents are limited so the curve never overshoots between keys (fly-through then hold, without rubber-band motion past a key).
//                              cam.keys, cam.t0, cam.t1 = the keys and the time range; outside the range the end key is held.
//   place(ctx, C, roll)      → sets ctx.camera from C (position, look-at target, fov); roll = optional tilt around the view axis in radians
// Depth of field (1.1.1; the full-quality default: every film shot has a focus track unless it is switched off on purpose):
//   FOCUS                    presets for ctx.setFocus: FOCUS.full (max 3 px blur, sharp zone ±30 % of the focus distance, at least 1.2 m), FOCUS.wide (establishing shots,
//                            max 1.2 px), FOCUS.close (medium-close and detail shots, max 4.5 px). Fields: max, rangeK, rangeMin, farK, nearK, sky (see ctx.setFocus in stage.js).
//   focusTrack(keys, look)   → track(t, camPos) → { f, range, max, farK, nearK, sky } | { off: true }. keys = [[time, target, opts?], …] sorted by time; target = [x, y, z] |
//                            Vector3 | distance in m | t => [x, y, z] (a moving subject: a head, the front of a train). Before the first key: the first target. At key i the
//                            focus PULLS from the previous target to target i over opts.pull s (default .6, smoothstep) starting at the key time (put it on the word that
//                            moves the eye). opts may set any preset field, opts.look = 'wide' | 'close' (blended over the pull), opts.off = true = no DOF from that key
//                            (declare it with a reason in the film's noDof, see engine.md §4). look = the track's default preset name ('full').
//   focus(ctx, track, t, C)  → applies track(t) with ctx.setFocus (C = camAt(t) or [x, y, z]); returns the settings. Call it in update(ts, tc) with tc.
import { clamp } from './util.js';

export const ss = u => { u = clamp(u); return u * u * (3 - 2 * u); };
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const hermite = (p0, m0, p1, m1, h, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * h * m1; };

export function spline(keys, mono = false) {
  const n = keys.length, ts = keys.map(k => k[0]), P = keys.map(k => k.slice(1, 8)), M = P.map(() => new Array(7).fill(0));
  for (let i = 0; i < n; i++) for (let c = 0; c < 7; c++) {
    if (i === 0) M[i][c] = (P[1][c] - P[0][c]) / (ts[1] - ts[0]);
    else if (i === n - 1) M[i][c] = (P[n - 1][c] - P[n - 2][c]) / (ts[n - 1] - ts[n - 2]) * .6;
    else { const h0 = ts[i] - ts[i - 1], h1 = ts[i + 1] - ts[i], d0 = (P[i][c] - P[i - 1][c]) / h0, d1 = (P[i + 1][c] - P[i][c]) / h1; let m = (d1 * h0 + d0 * h1) / (h0 + h1);
      if (mono) m = d0 * d1 <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(d0), 3 * Math.abs(d1));
      M[i][c] = m * (1 - (keys[i][8] || 0)); } }
  const cam = t => { t = clamp(t, ts[0], ts[n - 1]); let i = 0; while (i < n - 2 && ts[i + 1] <= t) i++; const h = ts[i + 1] - ts[i], u = (t - ts[i]) / h, o = [];
    for (let c = 0; c < 7; c++) o.push(hermite(P[i][c], M[i][c], P[i + 1][c], M[i + 1][c], h, u)); return o; };
  cam.keys = keys; cam.t0 = ts[0]; cam.t1 = ts[n - 1]; return cam;
}

export function place(ctx, C, roll = 0) {
  const cam = ctx.camera; cam.position.set(C[0], C[1], C[2]); cam.up.set(0, 1, 0); cam.lookAt(C[3], C[4], C[5]); if (roll) cam.rotateZ(roll);
  if (C[6] && cam.fov !== C[6]) { cam.fov = C[6]; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); return cam;
}

// ── depth of field: presets and focus pulls (1.1.1) ──
export const FOCUS = {
  full:  { max: 3.0, rangeK: .3, rangeMin: 1.2, farK: 2.1, nearK: .55, sky: .3 },
  wide:  { max: 1.2, rangeK: .3, rangeMin: 2.5, farK: 2.0, nearK: .6, sky: .3 },
  close: { max: 4.5, rangeK: .25, rangeMin: .6, farK: 2.2, nearK: .5, sky: .35 },
};
const xyz = p => Array.isArray(p) ? p : [p.x, p.y, p.z];
export function focusTrack(keys, look = 'full') {
  const K = keys.map(k => ({ t: k[0], at: k[1], o: k[2] || {} })).sort((a, b) => a.t - b.t);
  const prm = o => ({ ...FOCUS[o.look || look], ...o });
  const dist = (at, t, cp) => { if (typeof at === 'number') return at; const q = xyz(typeof at === 'function' ? at(t) : at); return Math.hypot(q[0] - cp[0], q[1] - cp[1], q[2] - cp[2]); };
  const track = (t, camPos) => {
    const cp = xyz(camPos).slice(0, 3); let i = 0; while (i < K.length - 1 && K[i + 1].t <= t) i++;
    const k = K[i], P = prm(k.o), u = i > 0 ? ss(seg(t, k.t, k.t + (k.o.pull ?? .6))) : 1, prev = i > 0 ? K[i - 1] : k, Q = prm(prev.o);
    if (k.o.off && u >= 1) return { off: true };
    const dk = k.at == null ? null : dist(k.at, t, cp), dp = prev.at == null ? dk : dist(prev.at, t, cp), f = Math.max(.3, (1 - u) * (dp ?? 10) + u * (dk ?? dp ?? 10)), mix = n => (1 - u) * (prev.o.off ? 0 : Q[n]) + u * (k.o.off ? 0 : P[n]);
    return { f, range: Math.max(mix('rangeMin'), f * mix('rangeK')), max: mix('max'), farK: mix('farK'), nearK: mix('nearK'), sky: mix('sky') };
  };
  track.keys = K; return track;
}
export function focus(ctx, track, t, C) {
  const F = track(t, C);
  if (F.off) ctx.setFocus(10, { max: 0 }); else ctx.setFocus(F.f, F);
  return F;
}
