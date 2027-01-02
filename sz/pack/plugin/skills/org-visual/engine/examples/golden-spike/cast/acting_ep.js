// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/acting_ep.js: two new actions for the golden-spike episode, in the style of cast/acting.js (pure functions of time, eased, no pose snaps).
//   swing(t, K, o) → { S (partial state: lean, crouch, twist, roll, hands, hatUp, holds), end, dir, head (world) }
//     a two-handed sledge swing with a miss and a comic BOUNCE: hold → wind-up over the right shoulder → creep at the top → fast blow onto o.hit (the rail head) →
//     the hammer bounces back up over the shoulder, the body vibrates and the hat jumps → settles back to the hold → optional trophy raise (K.raise).
//     K = { a (start), top, top2 (end of the hold at the top), hit, raise?, pump? } times in s; o = { pos (feet), yaw, hit (world head-centre point at impact), grip: [low, high] m from the
//     handle end, head (m from the handle end to the head centre) }. Hands use 'grip' targets on the handle (bar = handle), so the fists sit on it.
//   tapKey(t, o) → partial S: seated operator, right fingertip on the key knob o.key, presses at o.taps (0.07 s each), small head nod per press, left hand flat on the table o.rest.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = u => { u = clamp(u); return u * u * (3 - 2 * u); }, lerp = (a, b, u) => a + (b - a) * u;
const D2R = Math.PI / 180;

export function frameOf(yaw) { const F = V(Math.cos(yaw), 0, Math.sin(yaw)), Lf = V().crossVectors(Y, F); return { F, L: Lf }; }

export function swing(t, K, o) {
  const { F, L: Lf } = frameOf(o.yaw), pos = V(...o.pos), hit = V(...o.hit), hd = o.head - (o.grip[0] + o.grip[1]) / 2;
  // the pose at impact: hands low in front, the handle points at the hit point
  const Hh = pos.clone().addScaledVector(F, .52).addScaledVector(Y, .8);
  const Dh = hit.clone().sub(Hh); const dl = Dh.length(); Hh.addScaledVector(Dh.normalize(), dl - hd);   // exact: head centre lands on the hit point
  const df = Dh.dot(F), du = Dh.dot(Y), dlat = Dh.dot(Lf), thHit = Math.atan2(df, du) / D2R, sHit = dlat / Math.hypot(df, du);
  const rel = H => [H.clone().sub(pos).dot(F), H.clone().sub(pos).y, H.clone().sub(pos).dot(Lf)];
  // keys: [time, H (fwd, up, left), theta (deg, 0 = handle up, + forward), side, lean, crouch, ease]
  const KS = [
    [K.a, [.3, 1.02, -.02], 8, 0, .02, .972],
    [K.top, [-.04, 1.66, -.16], -128, .05, -.12, .95],
    [K.top2, [-.07, 1.7, -.17], -136, .05, -.15, .945],
    [K.hit, rel(Hh), thHit, sHit, .3, .9, 'in'],
    [K.hit + .2, [.22, 1.52, -.1], -18, 0, -.2, .975, 'out'],
    [K.hit + .62, [.3, 1.08, -.03], 10, 0, -.04, .972],
  ];
  if (K.raise) KS.push([K.raise - .05, [.3, 1.08, -.03], 10, 0, -.04, .972], [K.raise + .4, [.3, 1.45, -.02], -8, 0, -.05, .972, 'out']);
  let i = 0; while (i < KS.length - 2 && t > KS[i + 1][0]) i++;
  const A = KS[i], B = KS[i + 1], uu = clamp((t - A[0]) / (B[0] - A[0])), u = B[6] === 'in' ? uu * uu * uu : B[6] === 'out' ? 1 - Math.pow(1 - uu, 2.2) : ss(uu);
  const Hr = [0, 1, 2].map(k => lerp(A[1][k], B[1][k], u)), th = lerp(A[2], B[2], u) * D2R, side = lerp(A[3], B[3], u);
  let H = pos.clone().addScaledVector(F, Hr[0]).addScaledVector(Y, Hr[1]).addScaledVector(Lf, Hr[2]);
  const dir = Y.clone().multiplyScalar(Math.cos(th)).addScaledVector(F, Math.sin(th)).addScaledVector(Lf, side).normalize();
  if (t >= K.hit && t < K.hit + .03) H = Hh.clone();
  // comic bounce: the body vibrates after the blow, the hat jumps
  const a = t - K.hit, vib = a > 0 && a < .7 ? Math.sin(a * 2 * Math.PI * 13) * .07 * Math.exp(-a * 5) : 0;
  const pump = K.pump && t > K.pump && t < K.pump + .4 ? .06 * Math.sin((t - K.pump) / .4 * Math.PI) : 0;
  H.addScaledVector(Y, pump);
  const end = H.clone().addScaledVector(dir, -(o.grip[0] + o.grip[1]) / 2), head = end.clone().addScaledVector(dir, o.head);
  const g0 = end.clone().addScaledVector(dir, o.grip[0]), g1 = end.clone().addScaledVector(dir, o.grip[1]);
  const bar = { a: end.clone(), b: head.clone() };
  const S = { lean: lerp(A[4], B[4], u), crouch: lerp(A[5], B[5], u), roll: vib, twist: -vib * .6 + (Hr[2] < -.1 ? -.12 : 0) * (1 - u * 0), holds: true,
    hatUp: a > 0 && a < 1 ? .55 * Math.sin(Math.min(1, a / .5) * Math.PI) : 0,
    hands: { L: { grip: g0, kind: 'grip', bar }, R: { grip: g1, kind: 'grip', bar } } };
  return { S, end, dir, head, impact: a >= 0 && a < .05 };
}

export function tapKey(t, o) {
  let press = 0, nod = 0; for (const t0 of o.taps || []) { const a = t - t0; if (a > -.05 && a < .12) press = Math.max(press, Math.sin(clamp((a + .05) / .17) * Math.PI)); if (a > 0 && a < .3) nod = Math.max(nod, Math.sin(a / .3 * Math.PI)); }
  const k = o.k ?? 1, key = V(...o.key), over = key.clone().add(V(0, .05 * (1 - press) + .005, 0));
  return { press, S: { hands: { R: { mix: [null, { grip: over, kind: 'point', palmB: [0, -1, 0] }, k] }, L: { mix: [null, { grip: V(...o.rest), kind: 'open', palmB: [0, -1, 0] }, k] } },
    head: { pitch: .12 + .08 * nod, yaw: 0, tilt: 0 } } };
}
