// cast/ward_hands.js (Cons & Coins): the hands of a carrom game on the pack's rig. Every function returns one hand target for S.hands.L | R (or both), in world metres, from the thing that is touched, so
// a fingertip lies on the striker and a palm on the wood whoever plays. Pure functions; blend two with R6's { mix: [A, B, u] }. Checked by tests/carrom_fixture (touch.mjs measures the drawn hand).
//   G = the figure's proportions (puppet.G) · side = 'L' | 'R' · at = [x, y, z] or Vector3 · shot = the direction the striker is to fly (level)
//   slide(G, side, at, away)        the forefinger pushes the striker along the base line: at = the middle of the striker's top, away = from the player over the board
//   cocked / flick(G, side, at, shot, ahead)   the hand lies behind the striker, closed; then the forefinger shoots out and meets its back edge. at = the point of that edge, half way up. The wrist is the same for both.
//   rest(G, side, at, ahead)        the flat palm on the board's frame or on a table: at = the point of the wood under the palm
//   glass(at)                       the fist round an upright glass: at = the middle of the glass, where it is held
//   crooked(G, side, at, shot)      the same flick badly done: the hand twisted 25 degrees off the shot and the finger digging under the striker
//   press(G, side, at, into)        the flat palm on something upright (a coat): at = the point of the cloth, into = the level direction into it, the fingers up
//   showCuff(G, side, at, toward)   the arm held out, the fist closed and turned so that the back of the wrist looks at `toward` (a person or the camera): at = where the wrist is
//   standUp(R6, G, pos, yaw, seatY, u, o)   the whole state between sitting (u 0) and standing (u 1) on the same spot: leans over the feet first, then rises; o.step = how far in front of the seat he ends (.3 m)
//   waiting(S, t, o)                small life while somebody waits (sitting or standing): breath, a slow shift of weight, a tilt of the head; o.seed (one per person), o.k strength (1; .35 for a man who has given up)
//   clap(G, mid, ahead, t, o)       both palms meet at mid: { L, R }; o.beat claps a second (3.4), o.wide = the widest gap between the palms (.17 m)
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), A3 = a => a.isVector3 ? a.clone() : V(...a), UP = V(0, 1, 0), DOWN = V(0, -1, 0), sgOf = side => side === 'L' ? 1 : -1;
const half = G => ({ L: G.handL, a: G.handW / 2, b: G.handW * .26 });   // as cast/figure.js drawHand: palm length, half width, half thickness
const frame = (dir, palm, side) => { const hx = dir.clone().normalize(), pn = palm.clone().addScaledVector(hx, -palm.dot(hx)).normalize(), tb = V().crossVectors(pn, hx).multiplyScalar(sgOf(side)).normalize(); return { hx, pn, tb }; };
const POLE = (side, ahead) => V().addScaledVector(ahead, -.2).add(V().crossVectors(UP, ahead).multiplyScalar(sgOf(side) * .9));   // the elbow out to its own side, level with the hand: the forearm clears the board's frame
// the wrist from which the drawn forefinger ends at tip
export function wristFor(G, side, tip, dir, palm) { const { L, a, b } = half(G), { hx, pn, tb } = frame(dir, palm, side); return A3(tip).addScaledVector(hx, -(.9 * L + .21 * a)).addScaledVector(tb, -.64 * a).addScaledVector(pn, -.05 * b); }
export function tipOf(G, side, wrist, hx, pn, tb) { const { L, a, b } = half(G); return wrist.clone().addScaledVector(hx, .9 * L + .21 * a).addScaledVector(tb, .64 * a).addScaledVector(pn, .05 * b); }
// (the pitch of .6 to .8 keeps the thumb of the closed hand, which hangs lowest, off the wood)
const finger = (G, side, tip, ahead, pitch) => { const dir = ahead.clone().setY(0).normalize().multiplyScalar(Math.cos(pitch)).addScaledVector(UP, -Math.sin(pitch)), palm = DOWN; return { p: wristFor(G, side, tip, dir, palm), dir, palm, pole: POLE(side, ahead.clone().setY(0).normalize()), straight: true }; };
export const slide = (G, side, at, away) => ({ ...finger(G, side, at, A3(away).setY(0).applyAxisAngle(UP, -sgOf(side) * .6), .62), pole: POLE(side, A3(away).setY(0).normalize()), kind: 'point' });   // the hand turned in by 34 degrees, as an arm that comes from the shoulder lies
// ahead (from the player over the board) keeps the wrist natural on slanted shots: the hand turns with the shot as far as a forearm allows (IN toward the player's other side, OUTW the other way), the fingertip stays on the back edge
const SHOOT = (side, f) => V().crossVectors(UP, f).multiplyScalar(sgOf(side) * .2).addScaledVector(f, -.2).addScaledVector(UP, .9);
export const IN = .42, OUTW = .05;
const turned = (side, shot, ahead) => { const s = A3(shot).setY(0).normalize(); if (!ahead) return s; const f = A3(ahead).setY(0).normalize(), inw = V().crossVectors(UP, f).multiplyScalar(-sgOf(side)), a = Math.max(OUTW, Math.min(IN, Math.atan2(s.dot(inw), s.dot(f)))); return f.multiplyScalar(Math.cos(a)).addScaledVector(inw, Math.sin(a)); };
export const flick = (G, side, at, shot, ahead) => ({ ...finger(G, side, at, turned(side, shot, ahead), .85), pole: SHOOT(side, A3(ahead || shot).setY(0).normalize()), kind: 'point' });   // elbow raised: over all shots at both far pockets the wrist bends 36 degrees at most (tests/carrom_fixture/reach.mjs)
export const cocked = (G, side, at, shot, ahead) => ({ ...flick(G, side, at, shot, ahead), kind: 'fist' });
const palmAt = (G, mid, dir, palm, o) => ({ p: A3(mid).addScaledVector(dir.clone().normalize(), -.42 * G.handL), dir, palm, kind: 'open', straight: true, ...o });
export function rest(G, side, at, ahead) { const f = A3(ahead).setY(0).normalize(); return palmAt(G, A3(at).addScaledVector(UP, half(G).b * 1.02), f, DOWN, { spread: .3, pole: POLE(side, f) }); }
export const crooked = (G, side, at, shot) => { const s = A3(shot).setY(0).normalize().applyAxisAngle(UP, sgOf(side) * .44); return { ...finger(G, side, A3(at).addScaledVector(UP, -.003), s, .8), kind: 'point' }; };
export function press(G, side, at, into) { const n = A3(into).setY(0).normalize(), dir = UP.clone().multiplyScalar(.94).addScaledVector(n, .1); return palmAt(G, A3(at).addScaledVector(n, -half(G).b), dir, n, { spread: .45, pole: V().crossVectors(UP, n).multiplyScalar(sgOf(side) * .8).addScaledVector(UP, -.7) }); }
export function showCuff(G, side, at, toward) { const p = A3(at), n = A3(toward).sub(p).normalize(); return { p, kind: 'fist', palm: n.clone().negate(), straight: false, pole: UP.clone().multiplyScalar(-1) }; }
export function standUp(R6, G, pos, yaw, seatY, u, { step = .3 } = {}) {
  const f = V(Math.cos(yaw), 0, Math.sin(yaw)), P = A3(pos), end = P.clone().addScaledVector(f, step), sit = R6.sit(G, P.toArray(), yaw, seatY), st = R6.stand(G, end.toArray(), yaw, 0, { seed: 1 }), e = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  if (u <= 0) return sit; if (u >= 1) return st;
  const low = sit.hipY, high = R6.standY(G) * (st.crouch ?? .98), a = e(u / .4), b = e((u - .28) / .72), at = P.clone().addScaledVector(f, step * b), feet = {};
  for (const [k, sg] of [['L', 1], ['R', -1]]) { const p0 = A3(sit.feet[k].p), p1 = end.clone().addScaledVector(V().crossVectors(UP, f), sg * G.hipW), p = p0.clone().lerp(p1, e(u / .3)); feet[k] = { p, pole: f.clone().addScaledVector(UP, .8 * (1 - b)), lift: .03 * Math.sin(Math.PI * Math.min(1, u / .3)) }; }
  return { ...sit, pos: at, hipY: low + (high - low) * b, lean: (sit.lean || 0) * (1 - a) + .62 * a * (1 - b), feet };
}
// the point of a figure's clothes at the angle ph from its front (plus = its left) and the height v (0 hem .. 1 neck), in the world; n = the way out of the cloth. For a figure that is drawn already.
export function coatPoint(puppet, def, ph, v) { const { J, G } = puppet, n = J.Fc.clone().multiplyScalar(Math.cos(ph)).addScaledVector(J.Lc, Math.sin(ph)), r = G.BW * (def.bodyW || 1) * (def.wp ? def.wp(v) : 1) * .92; return { p: J.P.clone().lerp(J.N, v).addScaledVector(n, r), n }; }
export const glass = at => { const p = A3(at); return { bar: { a: p.clone().addScaledVector(UP, -.05), b: p.clone().addScaledVector(UP, .05) }, p, kind: 'grip' }; };
export function clap(G, mid, ahead, t, { beat = 3.4, wide = .17 } = {}) {
  const f = A3(ahead).setY(0).normalize(), left = V().crossVectors(UP, f).normalize(), u = Math.abs(Math.sin(Math.PI * beat * t)), g = half(G).b + (wide / 2 - half(G).b) * Math.pow(u, .7), dir = UP.clone().multiplyScalar(.8).addScaledVector(f, .6).normalize(), h = {};
  for (const side of ['L', 'R']) h[side] = palmAt(G, A3(mid).addScaledVector(left, sgOf(side) * g), dir, left.clone().multiplyScalar(-sgOf(side)), { spread: .2, pole: left.clone().multiplyScalar(sgOf(side) * .8).addScaledVector(UP, -.6) });
  return h;
}
// added to a finished state; lookAt, hands and feet stay where they are, so nothing that touches lets go. Slow sines of unequal length: never the same twice within a minute, the same at every render.
export function waiting(S, t, { seed = 0, k = 1 } = {}) { const s = seed * 1.7, w = (f, p) => Math.sin(t * f + p + s), sh = .6 * w(.41, 0) + .4 * w(.67, 2.1), off = S.hipOff || [0, 0], head = S.head || {};
  return { ...S, bob: (S.bob || 0) + .0045 * k * w(1.55, .4), lean: (S.lean || 0) + .011 * k * w(1.55, 1.1) + .008 * k * w(.37, 3), roll: (S.roll || 0) + .016 * k * sh, hipOff: [off[0], off[1] + .009 * k * sh], head: { ...head, yaw: (head.yaw || 0) + .05 * k * w(.53, 1.3), pitch: (head.pitch || 0) + .03 * k * w(.71, 4), tilt: (head.tilt || 0) + .035 * k * w(.47, 5.2) } }; }
// the moment the palms meet (for the sound), n = 0, 1, 2 …
export const clapAt = (n, beat = 3.4) => n / beat;
