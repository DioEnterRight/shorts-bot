// cast/ward_hands.js (Cons & Coins): the hands of a carrom game on the pack's rig. Every function returns one hand target for S.hands.L | R (or both), in world metres, from the thing that is touched, so
// a fingertip lies on the striker and a palm on the wood whoever plays. Pure functions; blend two with R6's { mix: [A, B, u] }. Checked by tests/carrom_fixture (touch.mjs measures the drawn hand).
//   G = the figure's proportions (puppet.G) · side = 'L' | 'R' · at = [x, y, z] or Vector3 · shot = the direction the striker is to fly (level)
//   slide(G, side, at, away)        the forefinger pushes the striker along the base line: at = the middle of the striker's top, away = from the player over the board
//   cocked / flick(G, side, at, shot)   the hand lies behind the striker, closed; then the forefinger shoots out and meets its back edge. at = the point of that edge, half way up. The wrist is the same for both.
//   rest(G, side, at, ahead)        the flat palm on the board's frame or on a table: at = the point of the wood under the palm
//   glass(at)                       the fist round an upright glass: at = the middle of the glass, where it is held
//   clap(G, mid, ahead, t, o)       both palms meet at mid: { L, R }; o.beat claps a second (3.4), o.wide = the widest gap between the palms (.17 m)
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), A3 = a => a.isVector3 ? a.clone() : V(...a), UP = V(0, 1, 0), DOWN = V(0, -1, 0), sgOf = side => side === 'L' ? 1 : -1;
const half = G => ({ L: G.handL, a: G.handW / 2, b: G.handW * .26 });   // as cast/figure.js drawHand: palm length, half width, half thickness
const frame = (dir, palm, side) => { const hx = dir.clone().normalize(), pn = palm.clone().addScaledVector(hx, -palm.dot(hx)).normalize(), tb = V().crossVectors(pn, hx).multiplyScalar(sgOf(side)).normalize(); return { hx, pn, tb }; };
const POLE = (side, ahead) => V().addScaledVector(ahead, -.2).add(V().crossVectors(UP, ahead).multiplyScalar(sgOf(side) * .9));   // the elbow out to its own side, level with the hand: the forearm clears the board's frame
// the wrist from which the drawn forefinger ends at tip
export function wristFor(G, side, tip, dir, palm) { const { L, a, b } = half(G), { hx, pn, tb } = frame(dir, palm, side); return A3(tip).addScaledVector(hx, -(.9 * L + .21 * a)).addScaledVector(tb, -.64 * a).addScaledVector(pn, -.05 * b); }
export function tipOf(G, side, wrist, hx, pn, tb) { const { L, a, b } = half(G); return wrist.clone().addScaledVector(hx, .9 * L + .21 * a).addScaledVector(tb, .64 * a).addScaledVector(pn, .05 * b); }
const finger = (G, side, tip, ahead, pitch) => { const dir = ahead.clone().setY(0).normalize().multiplyScalar(Math.cos(pitch)).addScaledVector(UP, -Math.sin(pitch)), palm = DOWN; return { p: wristFor(G, side, tip, dir, palm), dir, palm, pole: POLE(side, ahead.clone().setY(0).normalize()), straight: true }; };
export const slide = (G, side, at, away) => ({ ...finger(G, side, at, A3(away).setY(0).applyAxisAngle(UP, -sgOf(side) * .6), .5), pole: POLE(side, A3(away).setY(0).normalize()), kind: 'point' });   // the hand turned in by 34 degrees, as an arm that comes from the shoulder lies
export const flick = (G, side, at, shot) => ({ ...finger(G, side, at, A3(shot), .5), kind: 'point' });
export const cocked = (G, side, at, shot) => ({ ...flick(G, side, at, shot), kind: 'fist' });
const palmAt = (G, mid, dir, palm, o) => ({ p: A3(mid).addScaledVector(dir.clone().normalize(), -.42 * G.handL), dir, palm, kind: 'open', straight: true, ...o });
export function rest(G, side, at, ahead) { const f = A3(ahead).setY(0).normalize(); return palmAt(G, A3(at).addScaledVector(UP, half(G).b * 1.02), f, DOWN, { spread: .3, pole: POLE(side, f) }); }
export const glass = at => { const p = A3(at); return { bar: { a: p.clone().addScaledVector(UP, -.05), b: p.clone().addScaledVector(UP, .05) }, p, kind: 'grip' }; };
export function clap(G, mid, ahead, t, { beat = 3.4, wide = .17 } = {}) {
  const f = A3(ahead).setY(0).normalize(), left = V().crossVectors(UP, f).normalize(), u = Math.abs(Math.sin(Math.PI * beat * t)), g = half(G).b + (wide / 2 - half(G).b) * Math.pow(u, .7), dir = UP.clone().multiplyScalar(.8).addScaledVector(f, .6).normalize(), h = {};
  for (const side of ['L', 'R']) h[side] = palmAt(G, A3(mid).addScaledVector(left, sgOf(side) * g), dir, left.clone().multiplyScalar(-sgOf(side)), { spread: .2, pole: left.clone().multiplyScalar(sgOf(side) * .8).addScaledVector(UP, -.6) });
  return h;
}
// the moment the palms meet (for the sound), n = 0, 1, 2 …
export const clapAt = (n, beat = 3.4) => n / beat;
