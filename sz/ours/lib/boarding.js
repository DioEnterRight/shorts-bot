// lib/boarding.js (Cons & Coins, on the Segment Zero engine): a figure climbs into a vehicle's cab: hands round the grab rails, feet on the steps, one hand pushes the
// door in by its pull, then up and through the doorway. Copy into an episode with add-ours.mjs, import as './lib/boarding.js'. Pure function of t.
//   const B = boarding(G, cab, o)     cab = props/class40.js api.cab[0] (its steps, rails, floor: model frame)
//     o.toW(Vector3) → Vector3        model frame → world (the vehicle's group.localToWorld)
//     o.side 'R' | 'L'                which door (the model's +Z side is 'R'); o.pullAt(k) → Vector3 world: the middle of the door's pull with the door k open (0..1)
//     o.t0                            seconds at which he starts to reach; o.k stretches the whole move (default 1 = 4.6 s)
//     o.ground                        world y of the ground under the door; o.name the figure's name, for the grip list
//   B.S(t)      the pose from t0 on (before t0: standing in front of the door); B.end = { pos, yaw, t }: where and when he stands inside
//   B.door(t)   0..1 how far the door is open (his hand pushes it the first third, then it swings on): vehicle.set({ door: { '1R': B.door(t) } })
//   B.holds     [{ who, hand, part, t0, t1 }] every grip on a fixed rail or on the pull: the film returns it as api.railGrips, tools/stagecheck.mjs checks each one
//               ('rail-grip': the palm on the bar, seen) and crops it for the judge
// The rig's reach decides the model's layout, not the other way round (sz/ours/MODEL_STANDARD.md section 1.6): steps .35 m apart, rails that start low.
import * as THREE from 'three';
import * as R6 from '../cast/figure.js';
import * as A from '../cast/acting.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = x => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u;

export function boarding(G, cab, o = {}) {
  const s = (o.side || 'R') === 'R' ? 1 : -1, W = p => o.toW(p.clone()), K = o.k ?? 1, t0 = o.t0 ?? 0, T = x => t0 + x * K, gy = o.ground ?? 0, who = o.name || 'figure', n = o.tag || `1${o.side || 'R'}`;
  const cx = cab.sill.R.x, zs = cab.stepZ * s, out = W(V(cx, 0, 2 * s)).sub(W(V(cx, 0, 0))).setY(0).normalize(), along = W(V(cx + 1, 0, 0)).sub(W(V(cx, 0, 0))).setY(0).normalize();   // out of the cab's side; along the vehicle
  // the door: pushed the first third by his hand, then it swings on by itself and slows down
  const D0 = 1.72, D1 = 2.32, D2 = 3.3, DK = .36, door = t => { const u = (t - t0) / K; if (u <= D0) return 0; if (u <= D1) return DK * ((u - D0) / (D1 - D0)) ** 1.25; const w = clamp((u - D1) / (D2 - D1)); return DK + (1 - DK) * (1 - (1 - w) ** 2); };
  const pull = t => o.pullAt(door(t));
  const yaw = Math.atan2(-out.z, -out.x), Lv = V(Math.sin(yaw), 0, -Math.cos(yaw));   // he faces the side of the cab; his left
  const base = W(V(cx, 0, zs)).setY(0), at = (a, up, off) => base.clone().addScaledVector(Lv, a).addScaledVector(out, off).setY(up);   // a = to his left, off = away from the steps
  const stepY = cab.steps.map(y => W(V(cx, y, zs)).y), fl = W(V(cx, cab.floorY, 0)).y;
  // the rails on his left and right hand, as bars in the world
  const rails = cab.rail.x.map(x => ({ x, a: W(V(x, cab.rail.y0 + .04, s * cab.rail.z)), b: W(V(x, cab.rail.y1 - .04, s * cab.rail.z)) })).sort((p, q) => q.a.clone().sub(base).dot(Lv) - p.a.clone().sub(base).dot(Lv));
  const rail = { L: rails[0], R: rails[1] }, nameOf = k => `handle cab${n[0]} ${o.side || 'R'}${rail[k].x > cx === cx > 0 ? (cx > 0 ? 'b' : 'a') : (cx > 0 ? 'a' : 'b')}`;
  const pullK = rail.R.a.distanceTo(pull(t0)) < rail.L.a.distanceTo(pull(t0)) ? 'R' : 'L', holdK = pullK === 'R' ? 'L' : 'R';   // the hand next to the pull opens the door, the other one holds on
  // Point the elbows back and give the palms a stable facing. The rig's automatic
  // grip normal can reverse when the wrist travels behind the rail or the pull.
  const onRail = (k, y) => ({ bar: { a: rail[k].a.clone(), b: rail[k].b.clone() }, p: rail[k].a.clone().setY(y), kind: 'grip', palm: out.clone().negate().addScaledVector(Lv, k === 'L' ? -.6 : .6), pole: out.clone().addScaledVector(Lv, k === 'L' ? .3 : -.3).addScaledVector(Y, -.7) });
  const onPull = t => { const p = pull(t); return { bar: { a: p.clone().addScaledVector(Y, -.09), b: p.clone().addScaledVector(Y, .09) }, p: p.clone().addScaledVector(Y, .03), kind: 'grip', palm: out.clone().negate(), pole: Lv.clone().multiplyScalar(pullK === 'L' ? 1 : -1).addScaledVector(Y, -.8) }; };

  // ── hands: each hand's life as holds [from, to, target(t), part]; between two holds it runs up the same rail, or opens, swings out on an arc and closes again ──
  const g1 = gy + 1.5, H = { [holdK]: [[.75, 2.55, () => onRail(holdK, g1), nameOf(holdK)], [2.85, 3.55, () => onRail(holdK, g1 + .5), nameOf(holdK)], [3.75, 4.0, () => onRail(holdK, g1 + .65), nameOf(holdK)]],
    [pullK]: [[.75, 1.35, () => onRail(pullK, g1), nameOf(pullK)], [1.7, 2.32, onPull, `cab door handle ${n}`], [2.65, 3.2, () => onRail(pullK, g1 + .45), nameOf(pullK)], [3.45, 3.82, () => onRail(pullK, g1 + .65), nameOf(pullK)]] };
  const SWING = { [holdK]: { a: [.34, .16, -.9] }, [pullK]: { a: [-.2, .18, -.94] } };   // where the arms end: mid-swing, elbows a little bent, one forward and one back, ready for the first step inside
  const hand = (k, t) => { const L = H[k], u = (t - t0) / K; if (u <= .15) return A.REST;
    for (let i = 0; i < L.length; i++) { const [a, b, f] = L[i]; if (u >= a && u <= b) return f(t);
      const pb = i ? L[i - 1][1] : .15; if (u > pb && u < a) { const w = (u - pb) / (a - pb), B = f(T(a)), Bp = B.p.clone();
        if (!i) { const near = { grip: Bp.clone().addScaledVector(out, .1), kind: 'open', palmB: [1, 0, .2], pole: B.pole }; return w < .75 ? { mix: [A.REST, near, ss(w / .75)] } : { mix: [near, B, ss((w - .75) / .25)] }; }
        if (L[i - 1][3] === L[i][3]) { const P = L[i - 1][2](T(pb)); return { ...B, p: P.p.clone().lerp(Bp, ss(w)) }; }   // the same rail, higher up: the fist stays round it and runs up the bar
        const P = L[i - 1][2](T(pb)), p = P.p.clone().lerp(Bp, ss(w)).addScaledVector(out, .1 * Math.sin(Math.PI * w)), mid = { grip: p, kind: 'open', palmB: [1, 0, .2], pole: B.pole };
        return w < .25 ? { mix: [P, mid, ss(w / .25)] } : w > .75 ? { mix: [mid, B, ss((w - .75) / .25)] } : mid; } }
    // letting go for good: the rail is outside the wall, the rest pose inside: the hand comes round the door post through the open doorway, never through the side,
    // at hip height, the back of the hand out and the elbow behind (higher up it bent to the small of the back with the palm to the camera: owner, 16 Dec 2026)
    // Travel sideways outside the jamb before swinging in. Roll the palm in as the fingers open.
    const last = L[L.length - 1], w = clamp((u - last[1]) / .46), P = last[2](T(last[1])), c = k === 'L' ? 1 : -1, gate = { grip: at(c * .22, fl + .56, .1), kind: 'open', palmB: [lerp(2, -.25, ss((w - .22) / .2)), -1, 0], poleB: [-1, .2, 0] };
    return w < .42 ? { mix: [P, gate, ss(w / .42)] } : { mix: [gate, SWING[k], ss((w - .42) / .58)] }; };

  // ── feet: ground → step 1 (left) → step 2 (right) → step 3 (left) → floor (right) → floor (left); the ball of the foot on the step ──
  const gnd = k => at(k === 'L' ? .12 : -.12, gy, .42), st = (k, i) => at(k === 'L' ? .1 : -.1, stepY[i], .05), inn = (k, d) => at(k === 'L' ? .1 : -.1, fl, -d);
  // Keep one foot planted. Rising before the other boot lands overextends the supporting leg.
  const F = { L: [[.85, 1.3, gnd('L'), st('L', 0), .16], [2.6, 3.05, st('L', 0), st('L', 2), .18], [3.65, 4.15, st('L', 2), inn('L', .62), .16]], R: [[1.3, 1.7, gnd('R'), st('R', 1), .18], [3.1, 3.6, st('R', 1), inn('R', .34), .18], [4.15, 4.5, inn('R', .34), inn('R', .66), .06]] };
  const foot = (k, t) => { const u = (t - t0) / K, L = F[k]; let p = L[0][2], pitch = 0;
    for (const [a, b, from, to, lift] of L) { if (u <= a) break; const w = clamp((u - a) / (b - a)), up = to.y > from.y + .05, over = up && to.y > fl - .01, e = over ? ss((w - .25) / .75) : ss(w);
      // over the door sill the boot rises first and swings wider, then goes in: on one straight ease both boots cut through the sill plate
      p = from.clone().lerp(to, e).setY(lerp(from.y, to.y, over ? ss(w * 1.4) : e)).addScaledVector(Y, lift * Math.sin(Math.PI * w)).addScaledVector(out, (over ? .2 : up ? .16 : 0) * Math.sin(Math.PI * Math.min(1, w * (over ? 1.4 : 1.15)))); pitch = .4 * Math.sin(Math.PI * w); }
    return { p, pitch, yaw: yaw - (k === 'L' ? 1 : -1) * .12, pole: out.clone().multiplyScalar(-1).addScaledVector(Lv, (k === 'L' ? 1 : -1) * .35).addScaledVector(Y, .35) }; };

  // ── hips: [u, height over the ground of the vehicle's side, distance from the steps, lean]; the weight goes over the standing leg ──
  const hy = R6.standY(G) * .965, body = [[0, gy + hy, .46, .02], [.75, gy + hy - .01, .42, .1], [1.3, gy + hy + .015, .33, .14], [1.65, stepY[0] + hy - .01, .29, .12], [2.2, stepY[0] + hy - .01, .27, .12], [2.6, stepY[0] + hy - .01, .28, .1], [3.1, stepY[1] + hy - .02, .26, .12], [3.65, stepY[2] + hy - .06, .12, .3], [4.15, fl + hy - .05, -.3, .26], [4.6, fl + hy, -.66, .03]];
  const hip = t => { const u = clamp((t - t0) / K, 0, 4.6); let i = 0; while (i < body.length - 2 && u > body[i + 1][0]) i++; const a = body[i], b = body[i + 1], w = clamp((u - a[0]) / (b[0] - a[0])), e = ss(w) * .6 + w * .4; return [1, 2, 3].map(j => lerp(a[j], b[j], e)); };

  const holds = []; for (const k of ['L', 'R']) for (const [a, b, , part] of H[k]) holds.push({ who, hand: k, part, t0: T(a), t1: T(b) });
  return { yaw, door, holds, end: { pos: at(0, fl, -.66), yaw, t: T(4.6) }, hands: H,
    S(t) { const [h, off, lean] = hip(t), p = at(0, h - hy, off), u = (t - t0) / K, sway = u > 1 && u < 4 ? .02 * Math.sin((u - 1) * 2.6) * ss((4 - u) / .4) : 0;
      const S = { pos: p.addScaledVector(Lv, sway), yaw, hipY: hy, lean, spine: .4, feet: { L: foot('L', t), R: foot('R', t) }, hands: { L: hand('L', t), R: hand('R', t) } };
      // Ease the gaze onto the pull and up into the cab without switching targets in a single frame.
      const gaze = .4 * ss((u - 1.22) / .36) * ss((2.64 - u) / .36);   // a glance: turned fully to the pull beside him, his face flipped round to a camera behind him
      S.lookAt = at(0, lerp(gy, fl, ss((u - 2.72) / .56)) + 1.5, -1.2);
      if (gaze > 0) S.lookAt.lerp(pull(t), gaze);
      return S; } };
}
