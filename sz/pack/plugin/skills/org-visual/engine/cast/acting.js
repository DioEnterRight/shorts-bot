// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/acting.js: acting library for the character rig. Every function is pure (no Math.random / Date): given the rig dimensions G and a
// progress/time argument it returns a pose state S that rig.draw consumes. The same inputs always give the same pose.
// Exports: body motions run, walk, climb (+ climbEnd), stepOff, hopOn, load, leanOut, slipHang (alias hang), yankBack (each returns a full S);
// gestures salute, tipHat, wave, point, armsUp, pocket, hips, yell and, with props, hold, give, take, drink, toast (= raise), laugh, nod (each returns a partial S);
// over(S, gesture) layers a gesture on a base pose; REST = relaxed hand; helpers handoff, inHand.
// 1.2 (at the end of the file): strike (tool blow, five phases), stance (planted wide stance), stepInto (walk → stance without sliding), react (bystander reactions), hop, shake.
// Usage: rig.draw(over(run(G, path, s), wave(t, { side: 'R' }))). Units: metres, radians, seconds; u = normalized 0-1 phase, s = distance along path (m), y = climbed height (m).
//
// Body functions (each returns a complete S):
//   run(G, path, s, o)          run along path(s) -> [x,y,z] (ground point). Cycle o.stride = 1.7 m (2 steps), stance o.stance = .3 of the cycle, then a flight phase;
//                               high knee, heel kicks back, lean o.lean = .3, elbows bent ~90 deg swinging opposite to the legs, fists, head bob. A planted foot stays put (heel > flat > toe).
//   walk(G, path, s, o)         rig walk cycle (arms with bent elbows), re-exported from the rig.
//   climb(G, lad, y, o)         ladder lad = { rungs: [Vector3 rung centres, bottom first], normal (wall -> climber), foot? (ground point at the foot of the ladder), top? }, y = climbed height in m.
//                               Hands on rungs alternating with the opposite foot (one cycle = 2 rungs), high knee, body close to the ladder. Above the last rung the hands hold side rails (o.railW).
//                               o.look 0 = looks up, 1 = looks at o.lookAt (camera). climbEnd(lad) = the y from which stepOff continues.
//   stepOff(G, lad, u, o)       leaving the ladder over the top onto a ledge: finishes half a cycle, leading foot onto lad.top, body over the edge, second foot, releases the rails (u 0-1).
//   hopOn(G, grab, step, u, o)  jump onto a moving train: grab(q), step(q) -> Vector3 (world points of the grab handle and the step at train progress q in [0, 1]; may be called for any q).
//                               0-o.grab: run beside the train at step speed; reaches from o.reach, grabs the handle at o.grab, swings, lands on the step at o.land, then rides: holds on, leans out.
//                               o.side = direction from the train to the hero (horizontal), o.ground = ground height, o.free = 'out' | 'wave' | 'none' (free hand while riding), o.t (time for waving).
//   load(G, crate, deck, u, o)  crate = { p (centre of the bottom, on the ground), size [w, h, d] }, deck = { p (centre of the crate bottom once unloaded) }: squat with a straight back,
//                               palms under the crate, lift with the legs, carry at the chest, turn, throw onto the deck. Also returns S.crate = { p, yaw } (where the crate is) so the scene can place the prop.
//   leanOut(G, win, k, o)       character in a window: win = { sill (centre of the outer top edge of the sill), out (direction out of the cab), floor (floor y | Vector3) }:
//                               body in the opening, torso over the sill, gloves on the sill (k 0-1 = how far he leans out).
//   slipHang(G, win, u, o)      slips and hangs from the window by ONE glove (o.side 'L'), legs kicking (o.t = time). hang = slipHang (alias).
//   yankBack(G, win, u, o)      pulled back in: from the hang over the sill into leanOut(k = .35).
// Gestures (return part of an S; layer with over(S, gesture); the gesture hand blends smoothly from the hand of the base pose):
//   salute(u, o) two fingers to the hat brim · tipHat(u, o) pushes the hat up with two fingers (S.hatUp) · wave(t, o) waving above the head (o.low: a friendly wave beside the head) · point(target, o) points · armsUp(u, o)
//   pocket(o) hand in pocket · hips(o) hands on hips · yell(t, o) shouts and shakes a fist upward (also sets expression E).
//   o.side = 'L' | 'R', o.k = gesture weight (0-1), o.brim = height of the hat brim in R units.
// Props in hand (1.1.1; gestures, layer with over): every one returns S.holds (true while this character holds the prop), S.hand (which hand) and S.vessel (tilt of the held prop in rad,
//   0 = upright); after p.draw(S) put the prop in the hand with inHand(p, null, object, S) (or read p.palm(side)). Demo sheet: ?m=cast/props_demo.
//   hold(o)                  the prop held in front of the chest (o.at = [forward, out, up] m from the neck)
//   give(u, o) / take(u, o)  hand a prop over at the world point o.to (use handoff(a, b) for the point between two characters); both switch S.holds at u = o.pass (.5),
//                            so a giver and a taker driven by the same u pass it at the same frame. give ends with an empty hand at rest, take ends holding it at the chest.
//   drink(u, o)              raise the vessel to the mouth (.0-.3), drink with the head back and the vessel tipping (.3-.75; swallows at u = .45 and .62 for the gulp sound), lower (.75-1).
//                            o.two = both hands on a big jug or bowl; sets E (eyes closed while drinking; set E after over() to override).
//   toast(u, o) / raise      raise the vessel high (.0-.35), a short pump at the top (o.to = clink point: the hand goes there instead), lower (.7-1).
//   laugh(t, o)              head back, shaking with laughter at ~4.5 Hz, laughing face with an opening mouth, a little head squash (o.belly: both hands on the belly).
//   nod(u, o)                o.n nods (default 2) over u 0-1 (replaces the head pitch; o.amp = depth in rad).
//   handoff(a, b, o)         the world point between two ground positions a and b at hand height (o.h = 1.02 m) · inHand(p, side, obj, S, o) puts a THREE object in the hand.
import * as THREE from 'three';
import { solve, standY, footAnkle, swingArm, walk as walk6, expr, talkE, sst, bump, mixS } from './figure.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = v3(0, 1, 0), A3 = a => a.isVector3 ? a.clone() : v3(a[0], a[1], a[2]);
const horiz = d => { const v = A3(d); v.y = 0; return v.lengthSq() > 1e-10 ? v.normalize() : v3(1, 0, 0); };
const yawOf = d => Math.atan2(d.z, d.x), fwdOf = yaw => v3(Math.cos(yaw), 0, Math.sin(yaw)), leftOf = F => v3().crossVectors(Y, F);
const env = (u, a, b) => sst(0, a, u) * (1 - sst(b, 1, u)), angLerp = (a, b, u) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
export const walk = walk6;
export const REST = { a: [.07, .17, -1.05] };
// smooth Hermite curve (tangents from neighbour differences) through points P at knots K, evaluated at t; num = true for plain numbers, otherwise Vector3; z = zero tangents at the ends
function herm(P, K, t, num, z = false) {
  let i = 0; while (i < K.length - 2 && t > K[i + 1]) i++;
  const h = K[i + 1] - K[i], u = clamp((t - K[i]) / h), tan = j => { if (z && (j === 0 || j === K.length - 1)) return num ? 0 : P[0].clone().multiplyScalar(0); const a = Math.max(0, j - 1), b = Math.min(K.length - 1, j + 1); return num ? (P[b] - P[a]) / (K[b] - K[a]) : P[b].clone().sub(P[a]).multiplyScalar(1 / (K[b] - K[a])); };
  const m0 = tan(i), m1 = tan(i + 1), u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  return num ? h00 * P[i] + h10 * h * m0 + h01 * P[i + 1] + h11 * h * m1 : P[i].clone().multiplyScalar(h00).addScaledVector(m0, h10 * h).addScaledVector(P[i + 1], h01).addScaledVector(m1, h11 * h);
}
// layer a gesture on a base pose: gesture hands replace the pose hands; a mix [null, target, u] gets the base-pose hand as its start
export function over(S, P) {
  const o = { ...S, ...P };
  if (P.hands) { o.hands = { ...(S.hands || {}) }; for (const k in P.hands) { const h = P.hands[k]; o.hands[k] = h && h.mix && !h.mix[0] ? { ...h, mix: [(S.hands && S.hands[k]) || REST, h.mix[1], h.mix[2]] } : h; } }
  if (S.head || P.head) o.head = { ...(S.head || {}), ...(P.head || {}) };
  return o;
}
const headTo = (G, S, at, k = 1) => {   // head turn toward a point (approximate); k = weight
  const P = A3(S.pos).addScaledVector(Y, (S.hipY ?? standY(G)) + G.TL + G.R * .76), F = fwdOf(S.yaw || 0), d = A3(at).sub(P), x = d.dot(F), y = d.dot(leftOf(F));
  return { yaw: clamp(Math.atan2(y, x), -1.2, 1.2) * k, pitch: clamp(Math.atan2(d.y, Math.hypot(x, y)), -.4, .55) * k };
};

// ══ RUN ══
export function run(G, path, s, o = {}) {
  const C = o.stride ?? 1.7, ST = o.stance ?? .3, u = s / C, amp = o.amp ?? 1, at = q => A3(path(q)), tan = q => horiz(at(q + .05).sub(at(q - .05)));
  const F = tan(s), yaw = yawOf(F), lean = o.lean ?? .34, feet = {};
  const sw = o.swing || [[-.38, .45], [.16, .43], [.38, .25]];   // ankle during the swing: [forward of the hips, height] at phase .22 (heel back) / .5 (knee forward) / .78 (extension)
  for (const [k, off, sg] of [['L', 0, 1], ['R', .5, -1]]) {
    const q = u - off, n = Math.floor(q), fr = q - n, sc = m => (m + off + ST / 2) * C, lat = sq => at(sq).addScaledVector(leftOf(tan(sq)), sg * (G.hipW + .012)), fy = sq => yawOf(tan(sq)) - sg * .06;
    const kp = F.clone().addScaledVector(leftOf(F), sg * .12).addScaledVector(Y, .22);
    if (fr < ST) { const w = fr / ST; feet[k] = { p: lat(sc(n)), yaw: fy(sc(n)), pitch: w < .25 ? lerp(-.2, 0, sst(0, .25, w)) : .8 * sst(.5, 1, w), pole: kp }; }
    else { const w = (fr - ST) / (1 - ST), sAt = x => (n + off + ST + x * (1 - ST)) * C, y0 = fy(sc(n)), y1 = fy(sc(n + 1));
      const mid = (x, v) => { const sx = sAt(x), Fx = tan(sx); return at(sx).addScaledVector(Fx, v[0] * amp).addScaledVector(leftOf(Fx), sg * (G.hipW + .02)).addScaledVector(Y, lerp(G.ankle, v[1], amp)); };
      const K = [0, .22, .5, .78, 1], P = [footAnkle(G, lat(sc(n)), fwdOf(y0), .8), mid(.22, sw[0]), mid(.5, sw[1]), mid(.78, sw[2]), footAnkle(G, lat(sc(n + 1)), fwdOf(y1), -.2)];
      feet[k] = { ank: herm(P, K, w, false, true), yaw: angLerp(y0, y1, w), pitch: herm([.8, 1.35, .6, -.05, -.2], K, w, true, true), pole: kp }; }
  }
  const tw = .2 * Math.cos(TAU * u) * amp;
  const S = { pos: at(s), yaw, hipY: standY(G) * (o.crouch ?? .93) + (o.bob ?? .03) * amp * Math.cos(2 * TAU * (u - .4)), lean, twist: tw, roll: .035 * Math.sin(TAU * u) * amp, spine: .45,
    feet, head: { yaw: -tw * .75, pitch: -.1 + .03 * Math.cos(2 * TAU * (u - .45)), tilt: .03 * Math.sin(TAU * u) } };
  const J = solve(G, S), arm = (k, ph) => { const q = Math.cos(TAU * (u - ph)); return swingArm(G, J, k, (.12 + .8 * q) * amp, 1.45 + .28 * q, { out: .1, in: .2, kind: 'fist' }); };
  S.hands = { L: arm('L', .5), R: arm('R', 0) };
  return S;
}

// ══ LADDER ══
function ladGeo(lad) {
  const R = lad.rungs.map(A3), n0 = R.length, sp = (R[n0 - 1].y - R[0].y) / (n0 - 1), up = R[n0 - 1].clone().sub(R[0]).normalize(), nrm = horiz(lad.normal), F = nrm.clone().negate();
  const ax = i => R[0].clone().addScaledVector(up, i * sp / up.y), foot = lad.foot ? A3(lad.foot) : ax(-1);
  return { R, n0, sp, up, nrm, F, yaw: yawOf(F), lat: leftOf(F), ax, foot, iTop: n0 - 1 };
}
export const climbEnd = lad => { const g = ladGeo(lad); return (g.iTop - 2) * g.sp; };
export function climb(G, lad, y, o = {}) {
  const g = ladGeo(lad), { sp, nrm, F, yaw, lat, ax, iTop } = g, u = Math.max(0, y) / (2 * sp), n = Math.floor(u), f = u - n, half = f < .5 ? 0 : 1, lw = (f - .5 * half) * 2;
  const mv = x => sst(.12, .95, x), hipI = 1.5 + 2 * n + half + (.25 * lw + .75 * sst(.08, .92, lw)), railW = o.railW ?? .22;
  const sched = { R: half ? [6, 6, 1] : [4, 6, mv(lw)], L: half ? [5, 7, mv(lw)] : [5, 5, 1], fL: half ? [1, 1, 1] : [-1, 1, mv(lw)], fR: half ? [0, 2, mv(lw)] : [0, 0, 1] };
  const hands = {}, feet = {};
  for (const [k, sg] of [['L', 1], ['R', -1]]) {
    // hand: rung i (handrail above the top), moves in an arc away from the ladder
    const [a0, a1, w] = sched[k], i0 = a0 + 2 * n, i1 = a1 + 2 * n, ep = lat.clone().multiplyScalar(sg).addScaledVector(Y, -.55).addScaledVector(nrm, .35);
    const gp = i => i <= iTop ? ax(i).addScaledVector(lat, sg * .16) : ax(Math.min(i, iTop + 3)).addScaledVector(lat, sg * railW);
    const gbar = i => { const p = gp(i); return i <= iTop ? { a: p.clone().addScaledVector(lat, -.2), b: p.clone().addScaledVector(lat, .2) } : { a: p.clone().addScaledVector(Y, -.25), b: p.clone().addScaledVector(Y, .25) }; };
    if (w >= 1 || i0 === i1) { const i = w >= 1 ? i1 : i0; hands[k] = { bar: gbar(i), p: gp(i), kind: 'grip', pole: ep }; }
    else if (w <= 0) hands[k] = { bar: gbar(i0), p: gp(i0), kind: 'grip', pole: ep };
    else { const p = gp(i0).lerp(gp(i1), w).addScaledVector(nrm, .12 * Math.sin(Math.PI * w)), mid = { grip: p, kind: 'open', palmB: [1, 0, .3], dirB: [.25, 0, 1], pole: ep };
      hands[k] = w < .2 ? { mix: [{ bar: gbar(i0), p: gp(i0), kind: 'grip', pole: ep }, mid, sst(0, .2, w)] } : w > .8 ? { mix: [mid, { bar: gbar(i1), p: gp(i1), kind: 'grip', pole: ep }, sst(.8, 1, w)] } : mid; }
    // foot: ball on the rung (ground below the ladder), moves out and up, high knee
    const [b0, b1, wf] = sched['f' + k], j0 = b0 + 2 * n, j1 = b1 + 2 * n;
    const fpOf = j => j < 0 ? g.foot.clone().addScaledVector(nrm, .14).addScaledVector(lat, sg * .11) : ax(Math.min(j, iTop)).addScaledVector(Y, .018).addScaledVector(nrm, G.ball * (G.bootK || 1)).addScaledVector(lat, sg * .1);
    const pj = j => j < 0 ? 0 : .12;
    if (wf >= 1 || wf <= 0) { const j = wf >= 1 ? j1 : j0; feet[k] = { p: fpOf(j), pitch: pj(j), yaw: yaw - sg * .1, pole: F.clone().addScaledVector(lat, sg * .3).addScaledVector(Y, .3) }; }
    else feet[k] = { p: fpOf(j0).lerp(fpOf(j1), wf).addScaledVector(nrm, .13 * Math.sin(Math.PI * wf)).addScaledVector(Y, .05 * Math.sin(Math.PI * wf)), pitch: lerp(pj(j0), pj(j1), wf) + .45 * Math.sin(Math.PI * wf), yaw: yaw - sg * .1, pole: F.clone().addScaledVector(lat, sg * .3).addScaledVector(Y, .4) };
  }
  const hy = standY(G) * .97, pos = ax(hipI).addScaledVector(nrm, o.off ?? .27).addScaledVector(Y, -hy);
  const S = { pos, yaw, hipY: hy, lean: o.lean ?? .14, roll: .045 * Math.sin(TAU * u), hipOff: [0, .03 * Math.sin(TAU * u)], spine: .4, feet, hands };
  const lk = o.look ?? 0; S.head = lk > 0 && o.lookAt ? (() => { const h = headTo(G, S, o.lookAt, 1); return { yaw: h.yaw * lk, pitch: lerp(.45, h.pitch, lk) }; })() : { pitch: .45, yaw: .12 * Math.sin(TAU * u) };
  return S;
}
export function stepOff(G, lad, u, o = {}) {
  const g = ladGeo(lad), { sp, nrm, F, ax, iTop } = g, yE = (iTop - 2) * sp;
  if (u <= .35) return climb(G, lad, yE + sp * u / .35, o);
  const S0 = climb(G, lad, yE + sp, o), top = A3(lad.top || ax(iTop + .7).addScaledVector(F, .5)), d0 = horiz(top.clone().sub(ax(iTop))), dir = d0.dot(d0) > .01 ? d0 : F.clone();
  const face = o.face ?? yawOf(dir), w = (u - .35) / .65, latF = leftOf(fwdOf(face)), lead = A3(S0.feet.L.p).y > A3(S0.feet.R.p).y ? 'L' : 'R', trail = lead === 'L' ? 'R' : 'L', lsg = lead === 'L' ? 1 : -1;
  const hy = standY(G) * .97, J0 = solve(G, S0), Ph0 = J0.P.clone(), Ph1 = top.clone().addScaledVector(Y, hy), Pm = ax(iTop).lerp(top, .45); Pm.y = top.y + hy * .55;
  const P = herm([Ph0, Pm, Ph1], [0, .5, 1], w, false, true), yaw = angLerp(S0.yaw, face, sst(.3, .9, w));
  const arc = (a, b, x, hgt) => A3(a).lerp(A3(b), x).addScaledVector(Y, hgt * Math.sin(Math.PI * x)).addScaledVector(nrm, .05 * Math.sin(Math.PI * x));
  const wl = sst(0, .32, w), wt = sst(.12, .62, w), w2 = sst(.68, 1, w), fl = top.clone().addScaledVector(latF, lsg * .11), ft = top.clone().addScaledVector(latF, -lsg * .11), fe = ax(iTop).lerp(top, .55).addScaledVector(latF, lsg * .11); fe.y = top.y;
  const feet = { [lead]: { p: w2 > 0 ? arc(fe, fl, w2, .08) : arc(S0.feet[lead].p, fe, wl, .22), pitch: .35 * bump(wl, 0, 1) + .3 * bump(w2, 0, 1), yaw: angLerp(S0.feet[lead].yaw, face, wl), pole: S0.feet[lead].pole },
    [trail]: { p: arc(S0.feet[trail].p, ft, wt, .3), pitch: lerp(S0.feet[trail].pitch, 0, wt) + .4 * bump(wt, 0, 1), yaw: angLerp(S0.feet[trail].yaw, face, wt), pole: S0.feet[trail].pole } };
  const rel = sst(.5, .9, w), hands = {}; for (const k of ['L', 'R']) hands[k] = rel <= 0 ? S0.hands[k] : { mix: [S0.hands[k], REST, rel] };
  const S = { pos: P.clone().addScaledVector(Y, -hy), yaw, hipY: hy, lean: lerp(S0.lean, .02, sst(.5, 1, w)) + .3 * bump(w, 0, .8), spine: .4, feet, hands, head: { pitch: lerp(.3, 0, w) } };
  if (o.lookAt) S.head = { ...headTo(G, S, o.lookAt, sst(.6, 1, w)), pitch: lerp(.3, headTo(G, S, o.lookAt).pitch, sst(.6, 1, w)) };
  return S;
}

// ══ JUMPING ONTO A MOVING TRAIN ══
export function hopOn(G, grab, step, u, o = {}) {
  const uR = o.reach ?? .3, uG = o.grab ?? .45, uL = o.land ?? .64, at = q => A3(step(clamp(q))), ga = q => A3(grab(clamp(q)));
  const D = o.dir ? horiz(o.dir) : horiz(at(Math.min(1, u + .02)).sub(at(Math.max(0, u - .02)))), side = o.side ? horiz(o.side) : leftOf(D), Lv = leftOf(D);
  const gk = Lv.dot(side) < 0 ? 'L' : 'R', fk = gk === 'L' ? 'R' : 'L', ground = o.ground ?? at(0).y - .42, off = o.off ?? .42, back = o.back ?? -.14;
  const track = q => { const p = at(q).addScaledVector(side, off).addScaledVector(D, back); p.y = ground; return p; }, b0 = track(0), path = q => b0.clone().addScaledVector(D, q);
  const runAt = q => run(G, path, track(q).sub(b0).dot(D), { stride: o.stride ?? 1.6, lean: .26 });
  const rideYaw = yawOf(D.clone().multiplyScalar(Math.cos(o.turn ?? .9)).addScaledVector(side, Math.sin(o.turn ?? .9))), hyR = standY(G) * .96;
  const relRide = side.clone().multiplyScalar(.22).addScaledVector(D, -.04).addScaledVector(Y, hyR + .0);
  const grabH = q => ({ bar: { a: ga(q).addScaledVector(Y, -.28), b: ga(q).addScaledVector(Y, .28) }, p: ga(q), kind: 'grip' });
  if (u < uG) {   // run beside the train, reach for the handle from uR
    const S = runAt(u), k = sst(uR, uG, u);
    if (k > 0) S.hands[gk] = { mix: [S.hands[gk], { ...grabH(u), kind: k < .9 ? 'open' : 'grip' }, k] };
    S.head = { ...S.head, ...headTo(G, S, ga(u), .7 * k) }; return S;
  }
  const Sgr = runAt(uG), Jg = solve(G, Sgr), stG = at(uG), rel0 = Jg.P.clone().sub(stG), hG = { ...Sgr.head, ...headTo(G, Sgr, ga(uG), .7) };
  if (u < uL) {   // swing: body flies on an arc to the step; legs tuck, then extend onto the step
    const w = (u - uG) / (uL - uG), e = sst(0, 1, w), st = at(u), hip = st.clone().add(rel0.clone().lerp(relRide, e)).addScaledVector(Y, .14 * Math.sin(Math.PI * w));
    const yaw = angLerp(Sgr.yaw, rideYaw, sst(.2, 1, w)), feet = {}, shift = st.clone().sub(stG);
    for (const [k, sg] of [['L', 1], ['R', -1]]) { const Fr = fwdOf(rideYaw), fpE = st.clone().addScaledVector(leftOf(Fr), sg * .085).addScaledVector(side, .01);
      const a0 = Jg['an' + k].clone().sub(stG), a2 = footAnkle(G, fpE, Fr, 0).sub(st), a1 = rel0.clone().lerp(relRide, .5).addScaledVector(Y, -.3).addScaledVector(D, .16).addScaledVector(side, .05).addScaledVector(leftOf(D), sg * .1);
      feet[k] = { ank: st.clone().add(herm([a0, a1, a2], [0, .45, 1], w)), pitch: lerp(Sgr.feet[k].pitch || 0, 0, w), yaw: angLerp(Sgr.feet[k].yaw, rideYaw - sg * .15, w), pole: D.clone().addScaledVector(Y, .4) }; }
    const fh0 = { ...Sgr.hands[fk], p: Sgr.hands[fk].p.clone().add(shift) }, hands = { [gk]: grabH(u), [fk]: { mix: [fh0, { head: [.3, 1.2, 1.1], kind: 'open', palmB: [1, 0, 0] }, sst(0, .6, w)] } };
    return { pos: hip.clone().addScaledVector(Y, -hyR), yaw, hipY: hyR, lean: lerp(.26, -.04, e) - .3 * bump(w, .1, .95), twist: (Sgr.twist || 0) * (1 - e), roll: lerp(Sgr.roll || 0, .22 * Math.sign(leftOf(fwdOf(rideYaw)).dot(side)), e), spine: lerp(.45, .4, e), feet, hands, head: { pitch: lerp(hG.pitch || 0, .1, e), yaw: (hG.yaw || 0) * (1 - e), tilt: (hG.tilt || 0) * (1 - e) } };
  }
  // riding on the step: holds the handle, leans out, free hand out / waving
  const st = at(u), Fr = fwdOf(rideYaw), Lr = leftOf(Fr), feet = {}, w = sst(uL, Math.min(1, uL + .12), u);
  for (const [k, sg] of [['L', 1], ['R', -1]]) feet[k] = { p: st.clone().addScaledVector(Lr, sg * .085).addScaledVector(side, .01), yaw: rideYaw - sg * .15, pole: D.clone().addScaledVector(Y, .4) };
  const free = o.free || 'out', fh = free === 'wave' ? wave(o.t ?? u * 4, { side: fk }).hands[fk].mix[1] : free === 'none' ? REST : { head: [.6, 2.2, .9], kind: 'open', palmB: [1, 0, .3] };
  const S = { pos: st.clone().add(relRide).addScaledVector(Y, -hyR), yaw: rideYaw, hipY: hyR, lean: -.04, roll: .22 * Math.sign(Lr.dot(side)), spine: .4, feet,
    hands: { [gk]: grabH(u), [fk]: { mix: [{ head: [.3, 1.2, 1.1], kind: 'open', palmB: [1, 0, 0] }, fh, w] } }, head: { pitch: .08 } };
  if (o.lookAt) S.head = headTo(G, S, o.lookAt, .9);
  return S;
}

// ══ LOADING A CRATE ══
export function load(G, crate, deck, u, o = {}) {
  const cp = A3(crate.p), [cw, ch, cd] = crate.size || [.5, .38, .4], dp = A3(deck.p), toD = horiz(dp.clone().sub(cp));
  const st0 = o.stand ? A3(o.stand) : cp.clone().addScaledVector(toD, -(cd / 2 + .12)), F0 = horiz(cp.clone().sub(st0)), yaw0 = yawOf(F0), L0 = leftOf(F0);
  const hp = dp.clone().addScaledVector(toD, -(cd / 2 + .38)); hp.y = st0.y; const F1 = horiz(dp.clone().sub(hp)), yaw1 = yawOf(F1), L1 = leftOf(F1), hy = standY(G) * .96, hyS = G.ankle + G.sh * .8;
  // phases: A squat .00-.20 · B lift .20-.40 · C carry and turn .40-.70 (steps) · D throw .70-.88 (lunge) · E release .88-1
  const wA = sst(0, .2, u), wB = sst(.2, .4, u), wC = clamp((u - .4) / .3), wD = sst(.7, .88, u), wE = sst(.88, 1, u);
  const stance = (p, F, L, wide, toe) => ({ L: { p: p.clone().addScaledVector(L, wide).addScaledVector(F, -.05), yaw: yawOf(F) - toe }, R: { p: p.clone().addScaledVector(L, -wide).addScaledVector(F, -.05), yaw: yawOf(F) + toe } });
  const Sq = stance(st0, F0, L0, .2, .45), Hv = stance(hp, F1, L1, .1, .12);
  const hold = (pos, yaw, lean) => { const F = fwdOf(yaw); return pos.clone().addScaledVector(Y, hy + G.TL * .5 - ch * .12).addScaledVector(F, G.BW * .95 + cd / 2 + Math.sin(lean) * G.TL * .5); };
  const crateGrip = (c, yaw, k, push = 0) => { const F = fwdOf(yaw), L = leftOf(F), sg = k === 'L' ? 1 : -1, side = c.clone().addScaledVector(L, sg * (cw / 2 + .005)).addScaledVector(Y, -ch / 2 + .05);
    const g = { bar: { a: side.clone().addScaledVector(F, -cd * .4), b: side.clone().addScaledVector(F, cd * .4) }, p: side.clone().addScaledVector(F, -cd * .12), kind: 'grip', palmB: [0, -.6, 1] };
    if (push <= 0) return g; const back = c.clone().addScaledVector(F, -cd / 2 - .02).addScaledVector(L, sg * cw * .3).addScaledVector(Y, -ch * .05);
    return { mix: [g, { grip: back, kind: 'open', palmB: [1, 0, 0], dirB: [0, 0, 1] }, push] }; };
  const feet = {}; let S, cc, cyaw;
  if (u < .4) {   // squat with a straight back (A), lift with the legs (B)
    for (const k of ['L', 'R']) feet[k] = { ...Sq[k], pole: F0.clone().addScaledVector(L0, (k === 'L' ? 1 : -1) * .6).addScaledVector(Y, .1) };
    S = { pos: st0.clone(), yaw: yaw0, hipY: lerp(lerp(hy, hyS, wA), hy, wB), lean: lerp(lerp(.02, .72, wA), -.05, wB), hipOff: [-.12 * wA * (1 - wB), 0], spine: .55, feet };
    cc = cp.clone().addScaledVector(Y, ch / 2).lerp(hold(st0, yaw0, -.05), wB); cyaw = yaw0;
    S.hands = {}; for (const k of ['L', 'R']) S.hands[k] = wA < 1 ? { mix: [REST, crateGrip(cc, cyaw, k), sst(.15, 1, wA)] } : crateGrip(cc, cyaw, k);
    S.head = { pitch: -.25 * wA * (1 - wB) + .05 * wB };
  } else if (u < .7) {   // carry at the chest: alternating steps (L, R, ...) from the wide stance toward the deck, body turns
    const nS = 2 * Math.max(1, Math.ceil(hp.distanceTo(st0) / .45)), x = wC * nS, e = sst(0, 1, wC);
    for (const [k, i0] of [['L', 0], ['R', 1]]) { const steps = []; for (let i = i0; i < nS; i += 2) steps.push(i); const m = Math.max(1, steps.length); let j = 0; while (j < steps.length && x >= steps[j] + 1) j++;
      const inS = j < steps.length && x >= steps[j], sw = inS ? sst(0, 1, x - steps[j]) : 0, q0 = j / m, q1 = Math.min(1, (j + 1) / m), q = lerp(q0, q1, sw);
      feet[k] = { p: Sq[k].p.clone().lerp(Hv[k].p, q), yaw: angLerp(Sq[k].yaw, Hv[k].yaw, q), lift: .09 * Math.sin(Math.PI * sw), pitch: .35 * Math.sin(Math.PI * sw) }; }
    const pos = st0.clone().lerp(hp, e), yaw = angLerp(yaw0, yaw1, sst(.05, .85, wC));
    S = { pos, yaw, hipY: hy - .025 - .02 * Math.abs(Math.sin(Math.PI * x)), lean: -.05, twist: .22 * bump(wC, 0, .7) * Math.sign(Math.sin(yaw1 - yaw0) || 1), roll: .03 * Math.sin(Math.PI * x), spine: .5, feet };
    cc = hold(pos, yaw, -.05); cyaw = yaw; S.hands = { L: crateGrip(cc, cyaw, 'L'), R: crateGrip(cc, cyaw, 'R') }; S.head = { pitch: .05, yaw: .25 * bump(wC, 0, .7) * Math.sign(Math.sin(yaw1 - yaw0) || 1) };
  } else {   // lunge and throw onto the deck (D), release and step back (E)
    const lun = wD * (1 - wE), arcW = wE > 0 ? wE : wD;
    feet.L = { p: Hv.L.p.clone().addScaledVector(F1, .24 * lun), yaw: Hv.L.yaw, lift: .07 * Math.sin(Math.PI * arcW) }; feet.R = { p: Hv.R.p.clone(), yaw: Hv.R.yaw, pitch: .45 * lun };
    const c0 = hold(hp, yaw1, -.05), c2 = dp.clone().addScaledVector(Y, ch / 2), c1 = c0.clone().lerp(c2, .5).addScaledVector(Y, .14);
    cc = herm([c0, c1, c2], [0, .5, 1], wD); cyaw = yaw1;
    S = { pos: hp.clone().addScaledVector(F1, .09 * lun), yaw: yaw1, hipY: hy - .05 * lun, lean: lerp(-.05, .34, wD) * (1 - wE) + .03 * wE, spine: .5, feet };
    S.hands = {}; for (const k of ['L', 'R']) { const g = crateGrip(cc, cyaw, k, sst(.45, 1, wD)); S.hands[k] = wE > 0 ? { mix: [g.mix ? g.mix[1] : g, REST, wE] } : g; }
    S.head = { pitch: .12 * (1 - wE) };
  }
  S.crate = { p: cc.clone().addScaledVector(Y, -ch / 2), yaw: cyaw };
  return S;
}

// ══ GESTURES (layer with over) ══
export function salute(u, o = {}) {   // two fingers to the hat brim at the temple, short hold, flick outward
  const k = o.side || 'R', e = env(u, .22, .78), fl = sst(.55, .78, u), br = o.brim ?? .45;
  return { hands: { [k]: { mix: [null, { head: [.6 + .3 * fl, .66 + .3 * fl, br + .1 - .1 * fl], kind: 'two', spread: 0, dirB: [.25 + .3 * fl, .5, .85], palmB: [.8, .1, -.35], poleB: [.1, 1, -.15] }, e] } }, head: { tilt: .06 * e } };
}
export function tipHat(u, o = {}) {   // pushes the hat up with two fingers (S.hatUp), deadpan
  const k = o.side || 'R', e = env(u, .25, .8), push = sst(.3, .55, u) * (1 - sst(.82, 1, u)), br = o.brim ?? .45;
  return { hands: { [k]: { mix: [null, { head: [1.0, .14, br + .12 + .3 * push], kind: 'two', spread: .04, dirB: [.15, -.12, 1], palmB: [-1, 0, .1], poleB: [.3, 1, -.4] }, e] } }, hatUp: .16 * push, hatTilt: -.1 * push };
}
export function wave(t, o = {}) {   // hand above the head, palm forward, waving at ~2.2 Hz; o.low = a friendly wave beside the head (hand at temple height)
  const k = o.side || 'R', s = Math.sin(TAU * (o.hz ?? 2.2) * t);
  if (o.low) return { hands: { [k]: { mix: [null, { head: [.45, 1.55 + .22 * s, .55 - .05 * Math.abs(s)], kind: 'wave', palmB: [1, 0, 0], dirB: [0, .3 * s, 1], poleB: [-.2, 1, -.6] }, o.k ?? 1] } } };
  return { hands: { [k]: { mix: [null, { head: [.25, 1.4 + .36 * s, 2.05 - .08 * Math.abs(s)], kind: 'wave', palmB: [1, 0, 0], dirB: [0, .35 * s, 1], poleB: [-.2, 1, -.3] }, o.k ?? 1] } } };
}
export function point(target, o = {}) {   // points at a world point, head looks at it
  const k = o.side || 'R'; return { hands: { [k]: { mix: [null, { aim: A3(target), kind: 'point', palmB: [0, -.4, -1], poleB: [-.4, .6, -.6] }, o.k ?? 1] } }, lookAt: A3(target) };
}
export function armsUp(u, o = {}) {   // both arms up (V)
  const e = env(u, .25, .82), h = { head: [.2, 1.25, 2.45], kind: o.kind || 'open', palmB: [1, 0, .1], poleB: [-.2, 1, -.2], dirB: [0, .15, 1] };
  return { hands: { L: { mix: [null, h, e] }, R: { mix: [null, h, e] } }, head: { pitch: .15 * e } };
}
export function pocket(o = {}) {   // hand in the coat pocket (palm not drawn)
  const k = o.side || 'R'; return { hands: { [k]: { mix: [null, { chest: [.13, .13, -.5], kind: 'pocket', poleB: [-.6, 1, -.2] }, o.k ?? 1] } } };
}
export function hips(o = {}) {   // hands on hips, elbows out
  const h = { chest: [-.02, .21, -.42], kind: 'fist', palmB: [-.3, -1, 0], poleB: [-.35, 1, .1] };
  return { hands: { L: { mix: [null, h, o.k ?? 1] }, R: { mix: [null, h, o.k ?? 1] } } };
}
export function yell(t, o = {}) {   // shouts upward and shakes a fist (yell expression plus talking mouth)
  const k = o.side || 'R', sh = Math.sin(TAU * 5.5 * t);
  return { hands: { [k]: { mix: [null, { head: [.6, 1.1, 1.45 + .14 * sh], kind: 'fist', palmB: [.6, -.5, 0], poleB: [-.3, 1, -.4] }, o.k ?? 1] } }, head: { pitch: .3, tilt: .04 * sh }, E: { ...expr('yell'), ...talkE(t, 1, 3) } };
}

// ══ PROPS IN HAND (1.1.1; layer with over; after p.draw(S) place the prop with inHand(p, side, obj, S)) ══
// hand targets: the held prop in front of the chest, at the mouth, raised high; fist with the palm toward the body's midline (a handle or a cup held from the side)
const HOLD_T = (o = {}) => ({ chest: o.at || [.27, .09, -.27], kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .15], poleB: [-.4, .8, -.6] });
const MOUTH_T = (o = {}, tip = 0) => ({ head: [1.45 + .05 * tip, .62, -1.0 + .22 * tip], kind: 'fist', palmB: [0, -1, 0], dirB: [.3, -.4, .6], poleB: [-.2, 1, -.7] });
const HIGH_T = (o = {}) => ({ head: [1.6, 1.5, .75], kind: 'fist', palmB: [0, -1, 0], dirB: [.3, 0, 1], poleB: [-.3, 1, -.3] });
const pick = (u, keys) => { let i = 0; while (i < keys.length - 2 && u > keys[i + 1][0]) i++; const [u0, A] = keys[i], [u1, B] = keys[i + 1], w = sst(u0, u1, u); return w <= 0 ? A : w >= 1 ? B : { mix: [A, B, w] }; };
// the world point between two ground positions at hand height (o.h m above the ground); o.k = share of the way from a (default .5)
export function handoff(a, b, o = {}) { const p = A3(a).lerp(A3(b), o.k ?? .5); p.y = Math.min(A3(a).y, A3(b).y) + (o.h ?? 1.02); return p; }
// puts a THREE object in the hand of a drawn puppet. Build the prop with its origin at the grip (a jug's handle, the side of a cup), +X = the character's forward,
// +Y up, +Z toward the holding hand (the body of the prop on the -Z side); for the left hand it is mirrored. Placed at the palm, o.out m along the palm normal, turned with
// the character's yaw and tilted by S.vessel (+ o.tilt; positive tips the top toward the face); o.lift raises it; hidden while S.holds is false. Call after p.draw(S).
export function inHand(p, side, obj, S = {}, o = {}) {
  const J = p.J; if (!J) return obj; const k = side || S.hand || 'R', pa = J['pa' + k], n = J['hn' + k], yaw = S.yaw || 0;
  obj.position.copy(pa).addScaledVector(n || Y, o.out ?? .015).addScaledVector(Y, o.lift ?? 0);
  obj.rotation.set(0, 0, 0); obj.rotateY(-yaw); obj.rotateZ((S.vessel || 0) + (o.tilt || 0)); obj.scale.z = Math.abs(obj.scale.z) * (k === 'L' ? -1 : 1);
  obj.visible = S.holds !== false; return obj;
}
export function hold(o = {}) { const k = o.side || 'R'; return { hands: { [k]: { mix: [null, HOLD_T(o), o.k ?? 1] } }, holds: true, hand: k, vessel: 0 }; }
export function give(u, o = {}) {   // reach out with the prop to o.to, let go at o.pass, hand back to rest
  const k = o.side || 'R', pass = o.pass ?? .5, to = o.to ? A3(o.to) : null, at = to ? { grip: to, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] } : { chest: [.52, .07, -.2], kind: 'fist', palmB: [0, -1, 0], poleB: [-.3, .8, -.7] };
  const rel = { ...at, kind: 'open', palmB: [0, -.4, -1] };
  const h = pick(u, [[0, HOLD_T(o)], [.35, at], [pass + .08, at], [pass + .1, rel], [1, REST]]);
  return { hands: { [k]: u < .04 ? { mix: [null, HOLD_T(o), sst(0, .04, u)] } : h }, holds: u < pass, hand: k, vessel: 0, ...(to ? { lookAt: to } : {}) };
}
export function take(u, o = {}) {   // reach an open hand to o.to, close it at o.pass, bring the prop back to the chest
  const k = o.side || 'R', pass = o.pass ?? .5, to = o.to ? A3(o.to) : null, at = to ? { grip: to, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] } : { chest: [.52, .07, -.2], kind: 'fist', palmB: [0, -1, 0], poleB: [-.3, .8, -.7] };
  const open = { ...at, kind: 'open', palmB: [0, -1, .3] };
  const h = pick(u, [[0, REST], [.3, open], [pass - .02, open], [pass, at], [pass + .15, at], [1, HOLD_T(o)]]);
  return { hands: { [k]: u < .04 ? { mix: [null, REST, sst(0, .04, u)] } : h }, holds: u >= pass, hand: k, vessel: 0, ...(to && u < pass + .2 ? { lookAt: to } : {}) };
}
export function drink(u, o = {}) {   // vessel to the mouth, head back while it tips, swallows at u .45 and .62, then down
  const k = o.side || 'R', fk = k === 'L' ? 'R' : 'L', w = sst(.24, .4, u) * (1 - sst(.72, .86, u)), tip = w * (o.tip ?? .85);
  const h = pick(u, [[0, HOLD_T(o)], [.3, MOUTH_T(o, 0)], [.72, MOUTH_T(o, 1)], [1, HOLD_T(o)]]);
  const hands = { [k]: u < .04 ? { mix: [null, HOLD_T(o), sst(0, .04, u)] } : h };
  if (o.two) hands[fk] = { mix: [null, { ...MOUTH_T(o, w), head: [1.5, -.1, -.95 + .22 * w], kind: 'open', palmB: [0, 1, .2] }, sst(.05, .3, u) * (1 - sst(.75, .95, u))] };
  const gulp = bump(u, .41, .49) + bump(u, .58, .66);
  return { hands, holds: true, hand: k, vessel: tip, sip: gulp, head: { pitch: .28 * w + .03 * gulp }, E: { ...expr(w > .3 ? { squint: .9, smile: .2, mopen: .12, mw: .07 } : 'calm') } };
}
export function toast(u, o = {}) {   // raise the vessel high (or to the clink point o.to), short pump, lower
  const k = o.side || 'R', to = o.to ? A3(o.to) : null, top = to ? { grip: to, kind: 'fist', palmB: [0, -1, 0], dirB: [.2, 0, 1], poleB: [-.3, 1, -.4] } : HIGH_T(o);
  const pump = .06 * bump(u, .4, .55), w = sst(0, .35, u) * (1 - sst(.7, 1, u));
  const up = to ? top : { ...top, head: [top.head[0], top.head[1], top.head[2] + pump / .26] };
  return { hands: { [k]: u < .7 ? { mix: [HOLD_T(o), up, sst(0, .35, u)] } : { mix: [up, HOLD_T(o), sst(.7, 1, u)] } }, holds: true, hand: k, vessel: .18 * w, head: { pitch: .16 * w } };
}
export const raise = toast;
export function laugh(t, o = {}) {   // head back, shaking with laughter, laughing face with an opening mouth
  const f = o.hz ?? 4.5, s = Math.sin(TAU * f * t), k = o.k ?? 1, P = { head: { pitch: (.2 + .05 * s) * k, tilt: .05 * Math.sin(TAU * f * .5 * t) * k }, sq: 1 - .04 * Math.abs(s) * k,
    E: { ...expr('laugh'), mopen: .55 + .45 * Math.abs(s) } };
  if (o.belly) { const h = { chest: [.2, .08, -.42 + .02 * s], kind: 'open', palmB: [-1, 0, 0], poleB: [-.4, 1, -.2] }; P.hands = { L: { mix: [null, h, k] }, R: { mix: [null, h, k] } }; }
  return P;
}
export function nod(u, o = {}) {   // o.n nods over u 0-1 (down, back up); replaces the head pitch
  const n = o.n ?? 2, a = o.amp ?? .22, x = clamp(u) * n, ph = x - Math.floor(x), d = x >= n ? 0 : Math.sin(Math.PI * ph) ** 1.5;
  return { head: { pitch: (o.pitch ?? 0) - a * d * (1 - .25 * Math.floor(x) / n) } };
}

// ══ CHARACTER IN A WINDOW ══
function winGeo(G, win) {
  const sill = A3(win.sill), out = horiz(win.out), lat = leftOf(out), fy = win.floor && win.floor.isVector3 ? win.floor.y : Array.isArray(win.floor) ? win.floor[1] : (win.floor ?? sill.y - 1.1);
  return { sill, out, lat, fy, yaw: yawOf(out), hy: standY(G) * .97, bar: { a: sill.clone().addScaledVector(lat, -.45), b: sill.clone().addScaledVector(lat, .45) } };
}
export function leanOut(G, win, k = 1, o = {}) {
  const W = winGeo(G, win), { sill, out, lat, hy } = W, hipT = sill.y + lerp(-.24, -.05, k), pos = sill.clone().addScaledVector(out, -lerp(.42, .27, k)); pos.y = Math.max(W.fy, hipT - hy);
  const feet = {}, hands = {};
  for (const [kk, sg] of [['L', 1], ['R', -1]]) { feet[kk] = { ank: footAnkle(G, pos.clone().addScaledVector(lat, sg * (G.hipW + .05)).addScaledVector(out, -.05 - .06 * k), out, .2 * k), yaw: W.yaw - sg * .15, pole: out.clone().addScaledVector(Y, .3).addScaledVector(lat, sg * .2) };
    hands[kk] = { bar: W.bar, p: sill.clone().addScaledVector(lat, sg * (.26 + .05 * k)).addScaledVector(out, .015), kind: 'grip' }; }
  return { pos, yaw: W.yaw, hipY: hy, lean: lerp(.22, .8, k), spine: .55, feet, hands, head: { pitch: .22 * k } };
}
function hangPose(G, W, t, o = {}) {   // hang from one glove in front of the cab wall, back to the wall, legs kicking
  const k = o.side || 'L', fk = k === 'L' ? 'R' : 'L', sg = k === 'L' ? 1 : -1, { sill, out, lat, hy } = W, AL = G.ua + G.fa, gp = sill.clone().addScaledVector(lat, sg * .1).addScaledVector(out, .03);
  const swing = .05 * Math.sin(TAU * .9 * t), hip = gp.clone().addScaledVector(out, .24 + swing).addScaledVector(lat, -sg * .12).addScaledVector(Y, -(AL * .92 + G.TL - G.shDrop + .02));
  const feet = {}; for (const [kk, s2, ph] of [['L', 1, 0], ['R', -1, Math.PI]]) { const a = TAU * 2.4 * t + ph;
    feet[kk] = { ank: hip.clone().addScaledVector(out, .1 + .17 * Math.sin(a)).addScaledVector(lat, s2 * .1).addScaledVector(Y, -(G.th + G.sh) * .78 + .12 * Math.cos(a)), pitch: .5 + .3 * Math.sin(a), yaw: W.yaw, pole: out.clone().addScaledVector(Y, .3).addScaledVector(lat, s2 * .2) }; }
  const fl = TAU * 3.1 * t;
  return { pos: hip.clone().addScaledVector(Y, -hy), yaw: W.yaw, hipY: hy, lean: -.06, roll: .1 * sg + .05 * Math.sin(TAU * .9 * t), spine: .4, feet,
    hands: { [k]: { bar: W.bar, p: gp, kind: 'grip', pole: out.clone().addScaledVector(Y, -.4).addScaledVector(lat, sg * .5) }, [fk]: { head: [.5 + .25 * Math.sin(fl), 1.4, 1.3 + .35 * Math.cos(fl)], kind: 'open', palmB: [1, 0, 0] } },
    head: { pitch: .35, tilt: -.1 * sg } };
}
export function slipHang(G, win, u, o = {}) {
  const W = winGeo(G, win), t = o.t ?? u * 3, S1 = leanOut(G, win, 1), Sh = hangPose(G, W, t, o), k = o.side || 'L';
  if (u >= .5) return Sh;
  const w = sst(0, .5, u), J1 = solve(G, S1), Jh = solve(G, Sh), Pm = W.sill.clone().addScaledVector(W.out, .2).addScaledVector(Y, .18);
  const P = herm([J1.P, Pm, Jh.P], [0, .4, 1], w), S = mixS(S1, Sh, w);
  S.pos = P.clone().addScaledVector(Y, -W.hy); S.hipY = W.hy; S.lean = herm([.8, 1.45, -.06], [0, .4, 1], w, true); S.hipOff = [0, 0]; S.roll = lerp(0, Sh.roll, w); S.head = { pitch: lerp(S1.head.pitch, Sh.head.pitch, w), tilt: lerp(0, Sh.head.tilt, w) };
  for (const kk of ['L', 'R']) { const sl = kk === 'L' ? .1 : -.1, a0 = J1['an' + kk], a2 = Jh['an' + kk], a1 = W.sill.clone().addScaledVector(W.out, -.4).addScaledVector(Y, .3).addScaledVector(W.lat, sl), a1b = W.sill.clone().addScaledVector(W.out, .3).addScaledVector(Y, .12).addScaledVector(W.lat, sl);
    const an = herm([a0, a1, a1b, a2], [0, .4, .65, 1], w), dv = an.clone().sub(P); if (dv.length() < .4) an.copy(P).addScaledVector(dv.lengthSq() > 1e-6 ? dv.normalize() : Y.clone().negate(), .4);
    const ld = an.clone().sub(P).normalize(), th = Math.atan2(ld.dot(Y), ld.dot(W.out));   // knee perpendicular to the leg in the (out, up) plane: stays smooth when flipping over the sill
    S.feet[kk] = { ank: an, pitch: .6, yaw: W.yaw, pole: W.out.clone().multiplyScalar(-Math.sin(th)).addScaledVector(Y, Math.cos(th)).addScaledVector(W.lat, sl) }; }
  S.hands = { [k]: Sh.hands[k], [k === 'L' ? 'R' : 'L']: { mix: [S1.hands[k === 'L' ? 'R' : 'L'], Sh.hands[k === 'L' ? 'R' : 'L'], sst(.1, .7, w)] } };
  return S;
}
export const hang = slipHang;
export function yankBack(G, win, u, o = {}) {
  const W = winGeo(G, win), t = o.t ?? u * 3, Sh = hangPose(G, W, t, o), S2 = leanOut(G, win, .35), w = sst(0, 1, u), Jh = solve(G, Sh), J2 = solve(G, S2);
  const Pm = W.sill.clone().addScaledVector(W.out, .04).addScaledVector(Y, .3), P = herm([Jh.P, Pm, J2.P], [0, .5, 1], w), S = mixS(Sh, S2, w);
  S.pos = P.clone().addScaledVector(Y, -W.hy); S.hipY = W.hy; S.lean = herm([-.06, .55, .35], [0, .5, 1], w, true); S.hipOff = [0, 0]; S.roll = lerp(Sh.roll, 0, w); S.head = { pitch: lerp(Sh.head.pitch, S2.head.pitch, w), tilt: lerp(Sh.head.tilt, 0, w) };
  for (const kk of ['L', 'R']) { const a1 = Pm.clone().addScaledVector(W.out, .25).addScaledVector(Y, -.2).addScaledVector(W.lat, kk === 'L' ? .1 : -.1); S.feet[kk] = { ank: herm([Jh['an' + kk], a1, J2['an' + kk]], [0, .5, 1], w), pitch: lerp(.5, .07, w), yaw: W.yaw, pole: W.out.clone().addScaledVector(Y, .3).addScaledVector(W.lat, kk === 'L' ? .2 : -.2) }; }
  S.hands = { L: { mix: [Sh.hands.L, S2.hands.L, sst(.2, .8, w)] }, R: { mix: [Sh.hands.R, S2.hands.R, sst(.1, .7, w)] } };
  return S;
}

// ══ TOOLS, IMPACTS AND REACTIONS (1.2; added, nothing above changed) ══════════════════════════════════════════════════════════════════════════════════
// The rule (references/expressions-and-acting.md §3b): the tool's path first, the hands grip it, the body follows; five phases (anticipation, action, impact, rebound, settle).
//   strike(t, K, o)  a two-hand blow with a long tool (sledge, maul, pick, axe). THE TOOL PATH IS DEFINED FIRST: handle end, handle angle, grip places along the handle;
//                    the hands are grips on it ({ bar, p, kind: 'grip' }), the body follows. Returns { S (partial rig state: layer over stance()), end, dir, Xh, head, face, grips: [lo, up],
//                    impact (true on the 2 held frames), phase ('antic' | 'windup' | 'creep' | 'action' | 'impact' | 'rebound' | 'settle' | 'after'), exhale }.
//                    end = world point of the handle end, dir = handle direction (end → head), Xh = head axis, head = head centre, face = striking face; place the prop with
//                    props/hammer.js → hammer.place(r). K = times (s): { a (start), top (top of the wind-up), act (start of the blow), hit, reb (top of the rebound), set (settled),
//                    raise? (raise the tool as a trophy), pump? }. The blow K.act → K.hit should be 4–6 frames. o = { pos (striker's ground point), yaw, C (contact point, world),
//                    thHit (handle angle at the hit in degrees from vertical toward forward, ~100–120), head (m from the handle end to the head centre), half (half length of the
//                    head along its axis), lo (lower grip, m from the end), side 'R' (wind-up over the right shoulder) | 'L', bounce (rebound height in m, .15; a comic miss .3) }.
//                    Phases with numbers: anticipation (hips back and down, spine arched, chin up, the upper hand slides up the handle) → a slow creep at the top (+7°, breathing),
//                    never a frozen hold → the blow (cubic ease-in on an arc close to the body, torso folds, the upper hand slides down) → impact held 2 frames (the face of the head
//                    on C, crouch .88, head squash .93, effort face) → rebound with a body shake → settle (leans on the handle, exhale); the hat lags 2 frames and lands after the body.
//   stance(G, pos, yaw, t, o)        planted wide working stance (lead foot forward, feet never slide), breathing. o.side 'R' | 'L' (which foot is back), o.wide (.17 m from the centre
//                    line), o.footY (ground height), o.steps = [{ k: 'L' | 'R', t0, t1, from, to }] moves one foot at a time with a lift arc. Returns a complete S (+ S.plant = foot points).
//   stepInto(G, from, pos, yaw, u, o) from the last pose of a walk (from = the S that walk() returned at the stop) into stance(G, pos, yaw) (or into any pose o.to, e.g. the first
//                    pose of the next walk, walk(G, path, 0), so a walk also STARTS without a jump): first the foot farther from its
//                    stance point, then the other, each with a lift arc, the hips follow the weight; u 0–1 (about 0.6 s for both steps). The feet never slide (a blend would).
//   react(S, kind, t, t0, o)          a bystander's reaction to a hit at t0 (start it 1–3 frames after the hit, each person differently): 'flinch' (shoulders up, head ducks, eyes pinched,
//                    fists to the chest) | 'duck' | 'jump' | 'lean' (leans in to look) | 'gasp' (leans back, hands up, open mouth) | 'cheer' (arms up, bouncing, laughing).
//                    Returns S with the reaction layered on (S unchanged outside the reaction); o.k = strength (1); set S.E after it to override the face.
//   hop(t, t0, o)    height (m) of a prop near the impact at t0 that jumps: o.h (.006), o.delay in frames (1), a small second bounce. obj.position.y = y0 + hop(t, tHit, { h: .008 }).
//   shake(t, t0, o)  camera shake of an impact at t0: [dx, dy, dz] in m for 2 frames (o.amp .012 = ~1.2 cm, o.frames 2), else [0, 0, 0]. In camAt add it to both the position and the
//                    target, so the frame jolts without turning. Scale o.amp with distance (a few mm in a macro).
// Demo: ?m=cast/strike_demo (a strike with the big hammer, a stance, a step into it, two bystanders reacting, a spike that hops, the camera shake).
const D2R = Math.PI / 180, ease3 = u => u * u * u, easeOut = u => 1 - Math.pow(1 - u, 2.4), sst1 = u => sst(0, 1, u);
const EASES = { s: sst1, in3: ease3, out: easeOut, lin: u => u };
const tFrame = yaw => { const F = fwdOf(yaw); return { F, L: leftOf(F) }; };
const handleDir = (F, L, th, side = 0) => Y.clone().multiplyScalar(Math.cos(th * D2R)).addScaledVector(F, Math.sin(th * D2R)).addScaledVector(L, side).normalize();
const headAxis = (dir, L) => v3().crossVectors(dir, L).normalize();
export function strike(t, K, o) {
  const sg = o.side === 'L' ? -1 : 1, { F, L } = tFrame(o.yaw), P = A3(o.pos), C = A3(o.C), bounce = o.bounce ?? .15;
  const at = (f, u, l) => P.clone().addScaledVector(F, f).addScaledVector(Y, u).addScaledVector(L, l * sg), rel = q => { const d = q.clone().sub(P); return [d.dot(F), d.y, d.dot(L) * sg]; };
  const dH = handleDir(F, L, o.thHit ?? 110), xH = headAxis(dH, L), headH = C.clone().addScaledVector(xH, o.half ?? .12), endH = headH.clone().addScaledVector(dH, -(o.head ?? .9));
  const headR = at(.62, .2, -.12), dR = handleDir(F, L, 168), endR = headR.clone().addScaledVector(dR, -(o.head ?? .9)), lo = o.lo ?? .12;
  const B = (hip, crouch, lean, spine, pitch) => ({ hip, crouch, lean, spine, pitch });
  const KS = [   // [time, handle end (forward, up, side; side < 0 = toward the wind-up shoulder), angle, side tilt, upper grip (m from the end), body, ease into this key]
    [K.a, [.26, .53, -.24], 0, 0, .32, B(0, .972, .03, .3, 0), 's'],
    [K.a + .3, [.25, .66, -.12], 2, 0, .34, B(-.08, .925, -.06, .45, -.12), 's'],                 // anticipation: the hips go first, back and down
    [K.top, [0, 1.36, -.14], -62, .03 * sg, .3, B(-.09, .92, -.17, .55, -.18), 's'],              // wind-up over the shoulder, the upper hand slid up
    [K.act, [0, 1.39, -.14], -55, .03 * sg, .3, B(-.09, .915, -.19, .58, -.2), 'lin'],            // slow creep at the top (never a frozen hold)
    [K.hit, rel(endH), o.thHit ?? 110, 0, lo + .06, B(.06, .88, .44, .35, .12), 'in3'],           // the blow: cubic ease-in, the torso folds, the upper hand slid down
    [K.hit + 2 / 30, rel(endH), o.thHit ?? 110, 0, lo + .06, B(.06, .88, .44, .35, .12), 'lin'], // impact held 2 frames
    [K.reb, rel(endH.clone().addScaledVector(Y, bounce).addScaledVector(F, -.05)), 66, 0, lo + .1, B(0, .94, .2, .3, -.05), 'out'],   // rebound off the hard surface
    [K.set, rel(endR), 168, 0, lo + .02, B(.02, .955, .12, .3, .08), 's'],                         // settle: leans on the handle
  ];
  if (K.raise) KS.push([K.raise - .1, rel(endR), 168, 0, lo + .02, B(.02, .96, .1, .3, .05), 's'], [K.raise + .45, [.22, 1.16, -.04], -6, 0, lo + .2, B(0, .972, -.04, .3, -.1), 'out']);
  let i = 0; while (i < KS.length - 2 && t > KS[i + 1][0]) i++;
  const A = KS[i], Bk = KS[i + 1], u = (EASES[Bk[6]] || sst1)(clamp((t - A[0]) / Math.max(1e-6, Bk[0] - A[0])));
  const ctl = Bk[0] === K.hit ? [.24, 1.18, -.08] : null;   // the blow follows an arc close to the body (quadratic Bezier), not a straight line
  const er = [0, 1, 2].map(k => ctl ? lerp(lerp(A[1][k], ctl[k], u), lerp(ctl[k], Bk[1][k], u), u) : lerp(A[1][k], Bk[1][k], u)), th = lerp(A[2], Bk[2], u), side = lerp(A[3], Bk[3], u);
  const up = lerp(A[4], Bk[4], ctl ? easeOut(clamp((t - A[0]) / Math.max(1e-6, Bk[0] - A[0]))) : u);   // in the blow the upper hand slides down early, so it stays on the handle
  const bd = {}; for (const k of ['hip', 'crouch', 'lean', 'spine', 'pitch']) bd[k] = lerp(A[5][k], Bk[5][k], u);
  let end = at(er[0], er[1], er[2]), dir = handleDir(F, L, th, side);
  const held = t >= K.hit - 1e-4 && t < K.hit + 2 / 30 - 1e-4; if (held) { end = endH.clone(); dir = dH.clone(); }
  const a = t - K.hit, shk = a > 2 / 30 && a < .75 ? Math.sin(a * TAU * 12) * Math.exp(-a * 4.5) : 0;
  if (t > K.top - .2 && t < K.act) end.addScaledVector(Y, .008 * Math.sin((t - K.top) * TAU * 1.3));   // breathing in the creep
  const pump = K.pump && t > K.pump && t < K.pump + .4 ? .06 * Math.sin((t - K.pump) / .4 * Math.PI) : 0; end.addScaledVector(Y, pump);
  const Xh = headAxis(dir, L), head = end.clone().addScaledVector(dir, o.head ?? .9), face = head.clone().addScaledVector(Xh, -(o.half ?? .12));
  const gLo = end.clone().addScaledVector(dir, lo), gUp = end.clone().addScaledVector(dir, up), bar = { a: end.clone(), b: head.clone() };
  const hatUp = (a > 0 && a < 2 / 30 + .02 ? .22 : 0) + (a > .07 && a < .42 ? .42 * Math.sin((a - .07) / .35 * Math.PI) : 0);   // the hat lags the impact and lands after the body
  const exhale = t > K.set - .15 && t < K.set + .6 ? Math.sin((t - K.set + .15) / .75 * Math.PI) : 0;
  const [hLo, hUp] = sg > 0 ? ['L', 'R'] : ['R', 'L'];
  const S = { crouch: bd.crouch, lean: bd.lean + .03 * shk, spine: bd.spine, hipOff: [bd.hip, 0], roll: .05 * shk * sg, twist: .04 * shk * sg, bob: -.02 * exhale + (held ? -.01 : 0),
    sq: held ? .93 : 1, hatUp, holds: true, head: { pitch: bd.pitch, yaw: 0, tilt: .08 * shk }, hands: { [hLo]: { bar, p: gLo, kind: 'grip' }, [hUp]: { bar, p: gUp, kind: 'grip' } } };
  if (t > K.act - .05 && t < K.hit + .35) S.E = expr('effort');
  const phase = t < K.a + .3 ? 'antic' : t < K.top ? 'windup' : t < K.act ? 'creep' : t < K.hit ? 'action' : held ? 'impact' : t < K.reb ? 'rebound' : t < K.set + .6 ? 'settle' : 'after';
  return { S, end, dir, Xh, head, face, grips: [gLo, gUp], impact: held, phase, exhale };
}
export function stance(G, pos, yaw, t, o = {}) {
  const { F, L } = tFrame(yaw), P = A3(pos), sg = o.side === 'L' ? -1 : 1, w = o.wide ?? .17, feet = {};
  const plant = { L: P.clone().addScaledVector(F, sg > 0 ? .12 : -.08).addScaledVector(L, w), R: P.clone().addScaledVector(F, sg > 0 ? -.08 : .12).addScaledVector(L, -w) };
  for (const k of ['L', 'R']) { let p = plant[k].clone(), lift = 0;
    for (const s of o.steps || []) if (s.k === k && t >= s.t0) { const u = clamp((t - s.t0) / Math.max(1e-6, s.t1 - s.t0)); p = A3(s.from).lerp(A3(s.to), sst1(u)); lift = t < s.t1 ? Math.sin(Math.PI * u) * .06 : 0; }
    if (o.footY != null) p.y = o.footY; feet[k] = { p, lift, yaw: yaw + (k === 'L' ? .12 : -.25) * sg }; }
  const br = Math.sin(t * TAU * .45);
  return { pos: P, yaw, crouch: o.crouch ?? .965, hipOff: [0, 0], bob: .006 * br, lean: .03, spine: .3, feet, head: { pitch: 0, yaw: 0, tilt: 0 }, plant };
}
export function stepInto(G, from, pos, yaw, u, o = {}) {
  const end = o.to || stance(G, pos, yaw, 0, o), P0 = A3(from.pos), P1 = A3(end.pos), ff = from.feet || {}, fp = k => ff[k] && ff[k].p ? A3(ff[k].p) : plant[k].clone();
  const plant = end.feet && end.feet.L && end.feet.L.p ? { L: A3(end.feet.L.p), R: A3(end.feet.R.p) } : end.plant; yaw = end.yaw ?? yaw;   // the end pose's own foot points (with their height)
  const first = fp('L').distanceTo(plant.L) >= fp('R').distanceTo(plant.R) ? 'L' : 'R', span = { [first]: [0, .5], [first === 'L' ? 'R' : 'L']: [.45, .95] }, feet = {};
  for (const k of ['L', 'R']) { const [a, b] = span[k], w = clamp((u - a) / (b - a)), p = fp(k).lerp(plant[k], sst1(w));   // the height changes with the step (onto a sleeper, a kerb), never at once
    feet[k] = { p, lift: w > 0 && w < 1 ? Math.sin(Math.PI * w) * .07 : 0, yaw: angLerp(ff[k] && ff[k].yaw != null ? ff[k].yaw : from.yaw ?? yaw, end.feet[k].yaw ?? end.yaw ?? yaw, sst1(w)), pitch: w > 0 && w < 1 ? .25 * Math.sin(Math.PI * w) : 0 }; }
  const wgt = sst1(clamp(u / .95)), Pm = P0.clone().lerp(P1, wgt);
  const hands = {}; for (const k of ['L', 'R']) hands[k] = { mix: [(from.hands && from.hands[k]) || REST, (end.hands && end.hands[k]) || REST, wgt] };   // the arms blend, no pop
  return { ...end, pos: Pm, yaw: angLerp(from.yaw ?? yaw, yaw, wgt), crouch: lerp(from.crouch ?? .975, end.crouch ?? .972, wgt), lean: lerp(from.lean ?? .05, end.lean ?? .03, wgt), bob: -.012 * Math.sin(Math.PI * 2 * clamp(u)), feet, hands };
}
const renv = (a, rise, hold, fall) => a < 0 ? 0 : a < rise ? sst1(a / rise) : a < rise + hold ? 1 : 1 - sst1((a - rise - hold) / fall);
export function react(S, kind, t, t0, o = {}) {
  const a = t - t0, k = o.k ?? 1; if (a < 0 || a > 2) return S;
  const out = { ...S }, head = S.head || {}, addHead = (p, tl = 0) => { out.head = { ...head, pitch: (head.pitch || 0) + p, tilt: (head.tilt || 0) + tl }; };
  const cr = d => { if (S.hipY == null) out.crouch = (S.crouch ?? .972) * (1 - d); };
  const handsTo = (tg, w) => { const H = { ...(S.hands || {}) }; for (const s of ['L', 'R']) H[s] = { mix: [(S.hands && S.hands[s]) || REST, typeof tg === 'function' ? tg(s) : tg, w] }; out.hands = H; };
  if (kind === 'flinch') { const w = renv(a, .07, .28, .45) * k; cr(.045 * w); out.lean = (S.lean || 0) + .08 * w; addHead(.32 * w, .06 * w); out.bob = (S.bob || 0) - .015 * w;
    handsTo({ chest: [.2, .14, -.08], kind: 'fist' }, w); if (w > .3) out.E = expr('scared'); }
  else if (kind === 'duck') { const w = renv(a, .1, .3, .55) * k; cr(.12 * w); out.lean = (S.lean || 0) + .28 * w; addHead(.4 * w); if (w > .3) out.E = expr('worry'); }
  else if (kind === 'jump') { const j = a < .3 ? Math.sin(Math.PI * a / .3) * k : 0; cr(.06 * (a < .08 ? sst1(a / .08) : a > .3 && a < .42 ? 1 - sst1((a - .3) / .12) : 0) * k); addHead(-.12 * j); out.bob = (S.bob || 0) + .1 * j; out.E = expr('surprise'); }
  else if (kind === 'lean') { const w = renv(a, .15, .5, .6) * k; out.lean = (S.lean || 0) + .22 * w; addHead(.1 * w); if (w > .3) out.E = expr('surprise'); }
  else if (kind === 'gasp') { const w = renv(a, .1, .4, .6) * k; out.lean = (S.lean || 0) - .06 * w; addHead(-.12 * w); handsTo(s => ({ chest: [.24, .05, .02], kind: 'open' }), w); if (w > .3) out.E = expr('surprise'); }
  else if (kind === 'cheer') { const w = renv(a, .15, .9, .5) * k, bounce = Math.abs(Math.sin(a * TAU * 1.6)) * w; const up = armsUp(.5, {}); out.hands = { ...(S.hands || {}) };
    for (const s of ['L', 'R']) out.hands[s] = { mix: [(S.hands && S.hands[s]) || REST, up.hands[s].mix[1], w] }; out.bob = (S.bob || 0) + .05 * bounce; addHead(-.15 * w); if (w > .3) out.E = expr('laugh'); }
  return out;
}
export function hop(t, t0, o = {}) {
  const h = o.h ?? .006, d = o.dur ?? .12, a = t - t0 - (o.delay ?? 1) / 30;
  return a < 0 ? 0 : a < d ? h * Math.sin(Math.PI * a / d) : a < d * 1.6 ? .3 * h * Math.sin(Math.PI * (a - d) / (d * .6)) : 0;
}
export function shake(t, t0, o = {}) {
  const amp = o.amp ?? .012, n = o.frames ?? 2, f = Math.floor((t - t0) * 30 + 1e-6);
  if (f < 0 || f >= n) return [0, 0, 0];
  const pat = [[1, -.6, .3], [-.6, .45, -.2], [.3, -.2, .1]][Math.min(2, f)];
  return pat.map(x => x * amp);
}
