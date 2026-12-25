// props/cricket_bat_play.js (Cons & Coins): how a right-hander holds and swings the bat of props/cricket_bat.js. The bat's path comes first, both hands grip it, the body follows
// (the way of the pack's strike(), cast/acting.js). Pure functions of time: the same t always gives the same pose.
//   batting(G, t, K, o) -> { S (a full rig state), bat: { end, dir, face }, hit (the ball's centre at the contact, world), phase }
//     K = { tap: [t, t], lift, top, act, hit, thru, hold }  seconds: two taps, the backlift starts, stands at the top, the drive starts, bat meets ball, follow-through reached, held until hold
//     o = { pos (ground point between the feet), yaw (the direction of the bowler, radians, 0 = +X), look (point the eyes follow), swap (test only: the hands in the wrong order) }
//   carry(G, S, o) -> { S, bat }    the bat in the right hand at the side, blade forward and low, laid over any walking or standing state S
//   reach(G, S, bat, o) -> S        both hands while the bat goes from the carry into the stance (o = { frame, w, left, rest }: the left hand leaves rest, its place in the last step, and closes over the right)
//   blendBat(a, b, u)               between two bat places (positions straight, directions on the arc)
//   gripPair(G, S, bat, o)          puts both fists on the bat of a state S: left (top) hand by the free end, right (bottom) hand under it, both thumbs toward the blade
// After p.draw(S) put the bat in the hands with B.place(r.bat). Batting frame: b = toward the bowler, u = up, o = out of the chest (the off side). The chest faces o, the head turns to the bowler.
import * as THREE from 'three';
import * as R6 from '../cast/figure.js';
import { DIM } from './cricket_bat.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), D2 = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, ss = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const EASE = { s: ss, in: u => u * u * (1.6 - .6 * u), out: u => 1 - (1 - u) ** 1.45, lin: u => u };
const slerp = (a, b, u) => { const th = Math.acos(clamp(a.dot(b), -1, 1)); if (th < 1e-4) return b.clone(); const s = Math.sin(th); return a.clone().multiplyScalar(Math.sin((1 - u) * th) / s).addScaledVector(b, Math.sin(u * th) / s).normalize(); };
export const blendBat = (a, b, u) => { const dir = slerp(a.dir, b.dir, u), f = slerp(a.face, b.face, u); return { end: a.end.clone().lerp(b.end, u), dir, face: f.addScaledVector(dir, -f.dot(dir)).normalize() }; };

// ── the grip: palms on the handle's axis; the palm normal is turned so the thumb side of both fists points at the blade (a fist the other way up is a dagger grip) ──
// where the elbows go while the bat swings (batting frame b u o): worked out by tests/bat_fixture/elbows.mjs (straight wrists, elbows off the body and the face, no fist that flips round the handle).
// One list per phase: backlift, stride, drive, follow-through. The stance is the first entry, the held finish the last.
const ELB = {
  L: [[[0.47,-0.79,-0.39],[0.47,-0.81,-0.36],[0.48,-0.83,-0.28],[0.46,-0.86,-0.2],[0.38,-0.92,-0.12],[0.09,-0.96,-0.26],[-0.69,-0.22,-0.69],[-0.74,0.03,-0.67],[-0.74,0.03,-0.67]],[[-0.74,0.03,-0.67],[-0.73,0.03,-0.69],[-0.7,-0.08,-0.71],[-0.69,-0.24,-0.68]],[[-0.69,-0.24,-0.68],[-0.66,-0.41,-0.62],[-0.51,-0.76,-0.41],[-0.12,-0.99,-0.04],[0.19,-0.97,0.14],[0.41,-0.9,0.14],[0.64,-0.77,0.06]],[[0.64,-0.77,0.06],[0.82,-0.57,-0.08],[0.88,-0.41,-0.24],[0.86,-0.37,-0.36],[0.82,-0.37,-0.44],[0.79,-0.36,-0.5],[0.76,-0.39,-0.51],[0.74,-0.41,-0.53],[0.73,-0.41,-0.55],[0.72,-0.4,-0.56]]],
  R: [[[-0.94,-0.31,0.16],[-0.95,-0.31,0.07],[-0.98,-0.2,0.01],[-1,-0.07,-0.05],[-0.98,0.03,-0.18],[-0.95,0,-0.3],[-0.91,-0.24,-0.34],[-0.88,-0.37,-0.3],[-0.89,-0.37,-0.27]],[[-0.89,-0.37,-0.27],[-0.89,-0.37,-0.26],[-0.87,-0.43,-0.22],[-0.72,-0.69,-0.07]],[[-0.72,-0.69,-0.07],[-0.65,-0.76,-0.03],[-0.61,-0.79,-0.07],[-0.57,-0.81,-0.13],[-0.51,-0.84,-0.2],[-0.44,-0.87,-0.23],[-0.43,-0.89,-0.15]],[[-0.43,-0.89,-0.15],[-0.36,-0.93,-0.04],[-0.19,-0.98,-0.05],[0.04,-0.95,-0.31],[0.21,-0.7,-0.69],[0.24,-0.45,-0.86],[0.24,-0.37,-0.9],[0.26,-0.41,-0.88],[0.29,-0.47,-0.84],[0.3,-0.5,-0.81]]],
};
const elbowAt = (k, ph, u) => { const A = ELB[k][Math.min(ph, ELB[k].length - 1)], x = clamp(u) * (A.length - 1), i = Math.min(A.length - 2, Math.floor(x)); if (i < 0) return A[0]; const q = ss(x - i) * .35 + (x - i) * .65; return A[i].map((v, j) => lerp(v, A[i + 1][j], q)); };
const POLE = { L: [.9, .3, .35], R: [-1, .1, .15] };
export function gripPair(G, S, bat, o = {}) {
  const bar = { a: bat.end.clone(), b: bat.end.clone().addScaledVector(bat.dir, DIM.handle) }, at = { L: DIM.top, R: DIM.low }, B = o.frame;
  if (o.swap) [at.L, at.R] = [at.R, at.L];
  const want = {}; for (const k of o.only || ['L', 'R']) { const q = (o.pole && o.pole[k]) || POLE[k]; want[k] = { bar, p: bat.end.clone().addScaledVector(bat.dir, at[k]), kind: 'grip', pole: B.b.clone().multiplyScalar(q[0]).addScaledVector(UP, q[1]).addScaledVector(B.o, q[2]) }; }
  const hands = { ...(S.hands || {}), ...want }, J = R6.solve(G, { ...S, hands });
  for (const k in want) want[k].palm = V().crossVectors(J['hd' + k], bat.dir).multiplyScalar(k === 'L' ? 1 : -1).normalize();
  return { ...S, hands: { ...hands, ...want }, holds: true };
}
const frameOf = yaw => { const b = V(Math.cos(yaw), 0, Math.sin(yaw)); return { b, o: V().crossVectors(b, UP).normalize() }; };   // o: the chest side of a right-hander who looks along b over his left shoulder

// ── the keys of the drive, in the batting frame, for the child's rig (arm .47 m, hips .55 m). th: 0 = the toe hangs straight down, + = toe back toward the keeper, - = toe toward the bowler ──
// [ handle end b u o, th, tilt (toe out of the plane, away from the chest), hips b o, crouch, lean (over the ball), roll (toward the bowler), open (chest turned to the bowler), front foot b, front heel ]
const P = {
  stance: { e: [.045, .665, .215], th: 9, tl: 6, hip: [-.005, -.045], cr: .9, lean: .27, roll: .03, open: .28, ff: .125 },
  lift: { e: [-.13, .74, .28], th: 128, tl: 12, hip: [-.03, -.03], cr: .93, lean: .16, roll: -.05, open: .1, ff: .125 },
  stride: { e: [-.08, .8, .28], th: 140, tl: 12, hip: [.04, -.02], cr: .9, lean: .18, roll: .02, open: .14, ff: .31 },
  hit: { e: [.27, .79, .27], th: 15, tl: 2, hip: [.13, -.03], cr: .84, lean: .24, roll: .16, open: .32, ff: .31 },
  thru: { e: [.5, .9, .12], th: -166, tl: -3, hip: [.15, -.02], cr: .88, lean: .06, roll: .06, open: 1, ff: .31 },
};
const mix = (a, b, u) => typeof a === 'number' ? lerp(a, b, u) : Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], u)) : Object.fromEntries(Object.keys(a).map(k => [k, mix(a[k], b[k], u)]));
const batAt = (F, pos, k) => { const at = q => pos.clone().addScaledVector(F.b, q[0]).addScaledVector(UP, q[1]).addScaledVector(F.o, q[2]), th = k.th * D2, dir = F.b.clone().multiplyScalar(-Math.sin(th)).addScaledVector(UP, -Math.cos(th)).addScaledVector(F.o, Math.tan(k.tl * D2)).normalize();
  const face = F.b.clone().multiplyScalar(Math.cos(th)).addScaledVector(UP, -Math.sin(th)); face.addScaledVector(dir, -face.dot(dir)).normalize(); return { end: at(k.e), dir, face }; };

// the ball of the drive: from the bowler's hand, one bounce, onto the face at tHit (hit = batting().hit), then away past the bowler, faster than the blade that struck it (tests/bat_fixture/ball.mjs)
export const AWAY = [12, 2.6, .4];
export const flight = (tHit, hit, away = AWAY) => { const rel = tHit - .62, bnc = tHit - .2, p0 = V(8.6, 1.5, .1), p1 = V(2.5, DIM.ball, hit.z + .02), arc = (p, q, u, h) => p.clone().lerp(q, u).add(V(0, 4 * h * u * (1 - u), 0)), sg = (t, a, b) => clamp((t - a) / (b - a));
  return t => { if (t <= rel) return p0; if (t < bnc) return arc(p0, p1, sg(t, rel, bnc), .1); if (t <= tHit) return arc(p1, hit, sg(t, bnc, tHit), .06); const u = t - tHit; return hit.clone().add(V(away[0] * u, away[1] * u - 1.4 * u * u, away[2] * u)); }; };
export function poseAt(name) { return P[name]; }
export function batting(G, t, K, o = {}) {
  const F = frameOf(o.yaw || 0), pos = o.pos ? V(...(o.pos.toArray ? o.pos.toArray() : o.pos)) : V();
  const KS = [[K.lift, P.stance], [K.top, P.lift, 's'], [K.act, P.stride, 's'], [K.hit, P.hit, 'in'], [K.thru, P.thru, 'out']];
  let i = 0; while (i < KS.length - 2 && t > KS[i + 1][0]) i++;
  const u = clamp((t - KS[i][0]) / (KS[i + 1][0] - KS[i][0])), e = EASE[KS[i + 1][2]](u), k = mix(KS[i][1], KS[i + 1][1], e);
  // the taps: the toe lifts 6 cm off the ground and comes down again, twice; the wrists do it, the body only breathes
  let tap = 0; for (const T of K.tap || []) if (t > T - .3 && t < T) tap = Math.sin(Math.PI * clamp((t - T + .3) / .3)); k.th += 9 * tap; k.e[1] += .012 * tap;
  const held = t > K.thru ? Math.sin((t - K.thru) * 2.4) * Math.exp(-(t - K.thru) * 1.5) : 0; k.th += 5 * held; const br = Math.sin(t * 2.6) * .004;
  // the front foot steps toward the bowler while the bat is up: it lands before the bat comes down
  const s0 = K.top + .02, s1 = K.act + .02, sw = clamp((t - s0) / (s1 - s0)), ff = lerp(P.stance.ff, P.hit.ff, ss(sw)), foot = (b, out, yaw, x = {}) => ({ p: pos.clone().addScaledVector(F.b, b).addScaledVector(F.o, out), yaw, ...x });
  const oy = Math.atan2(F.o.z, F.o.x), turn = a => oy - a, plant = ss(clamp((t - K.top) / (K.hit - K.top)));   // plant: the back foot stays flat and its knee goes over it, so the shin stands in the boot; with the heel up the open boot top faced the camera. turn: from the chest side toward the bowler
  const bat = batAt(F, pos, k), hip = pos.clone().addScaledVector(F.b, k.hip[0]).addScaledVector(F.o, k.hip[1]), yaw = turn(k.open);
  const Fw = V(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V().crossVectors(UP, Fw);
  let S = { pos: pos.clone(), yaw, hipOff: [hip.clone().sub(pos).dot(Fw), hip.clone().sub(pos).dot(Lv)], crouch: k.cr, bob: br, lean: k.lean, roll: k.roll, spine: .45, head: { yaw: 0, pitch: 0, tilt: 0 },
    feet: { L: foot(ff, .01, turn(lerp(.3, .75, ss(sw))), { lift: Math.sin(Math.PI * sw) * .05, pole: Fw.clone().multiplyScalar(.5).addScaledVector(F.b, .8) }), R: foot(-.135, 0, turn(.05), { pole: Fw.clone().addScaledVector(F.b, .3 - 1.1 * plant) }) } };
  const look = o.look ? V(...(o.look.toArray ? o.look.toArray() : o.look)) : pos.clone().addScaledVector(F.b, 6).addScaledVector(UP, .9).addScaledVector(F.o, .8); S.lookAt = look.toArray(); delete S.head;
  S = gripPair(G, S, bat, { frame: F, pole: o.wild ? POLE : { L: elbowAt('L', i, u), R: elbowAt('R', i, u) }, swap: o.swap });
  const phase = t < K.lift ? 'stance' : t < K.top ? 'backlift' : t < K.act ? 'stride' : t < K.hit ? 'drive' : t < K.thru ? 'follow-through' : 'held';
  const h = batAt(F, pos, P.hit), hit = h.end.clone().addScaledVector(h.dir, DIM.sweet).addScaledVector(h.face, DIM.front + (o.ballR ?? DIM.ball));
  return { S, bat, hit, phase, frame: F, pos };
}

// between carry and stance: w 0 = the carry's right arm, 1 = the stance's; left 0 = the top hand hangs at his side, 1 = closed on the handle
export function reach(G, S, bat, o) {
  const m = (a, b) => a.map((v, i) => lerp(v, b[i], o.w)), R = gripPair(G, S, bat, { frame: o.frame, swap: o.swap, pole: { L: elbowAt('L', 0, 0), R: m(CARRY_POLE, elbowAt('R', 0, 0)) } });
  if (o.left < 1) R.hands[o.swap ? 'R' : 'L'] = { mix: [o.rest || { a: [.07, .17, -1.05] }, R.hands[o.swap ? 'R' : 'L'], o.left] };
  return R;
}
const CARRY = { low: .47, out: .13, fwd: .04, down: 15 }, CARRY_POLE = [-.8, -.1, .5];   // palm under, outside and before the shoulder, blade below level; elbow back and a little out

// ── one hand: the bat hangs level at his right side, held low on the handle where it balances, blade forward and a little down; the arm swings a third of its walk ──
export function carry(G, S, o = {}) {
  const yaw = S.yaw || 0, Fw = V(Math.cos(yaw), 0, Math.sin(yaw)), Rt = V().crossVectors(Fw, UP), J = R6.solve(G, S), sw = clamp((o.swing ?? 0), -1, 1);
  const palm = J.shR.clone().addScaledVector(UP, -(o.low ?? CARRY.low)).addScaledVector(Rt, o.out ?? CARRY.out).addScaledVector(Fw, (o.fwd ?? CARRY.fwd) + .05 * sw), dn = (o.down ?? CARRY.down) * D2, dir = Fw.clone().multiplyScalar(Math.cos(dn)).addScaledVector(UP, -Math.sin(dn)).addScaledVector(Rt, .12).normalize();
  const face = Rt.clone().addScaledVector(dir, -Rt.dot(dir)).normalize(), bat = { end: palm.clone().addScaledVector(dir, -DIM.low), dir, face };
  return { S: gripPair(G, S, bat, { frame: { b: Fw, o: Rt }, only: ['R'], pole: { R: CARRY_POLE } }), bat };
}
