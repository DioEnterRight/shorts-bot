// lib/staging.js (Cons & Coins, on the Segment Zero engine): helpers that make staging mistakes hard to write. Copy into an episode with
//   node ../ours/tools/add-ours.mjs <slug>          (puts it at episodes/<slug>/lib/staging.js; import it as './lib/staging.js')
// Every helper is a pure function of t (the renderer jumps in time and splits the film between machines). Rules: sz/ours/CONTINUITY.md.
//   sitOn(G, seat, yaw)            sit ON a real object: seat = { top: [x, y, z] } or an Object3D (its top centre is used). No seat → throws. Never call R6.sit yourself.
//   sitDown(G, S0, seat, yaw, u)   the move from standing (S0) onto the seat: hips back over it first, then down
//   restOn(ctx, obj, at, o)        put obj on the first solid surface under the point `at` (ground, a table, the pile): no prop rests in the air. Returns the rest position.
//   track(ctx, obj, keys, o)       the whole life of one prop: resting → picked up → handed on → put down, held the way a person holds it (o.grip 'sides':
//                                  both hands on a box's sides, the prop drives the hands through trk.pose; 'handle': one hand at its handle). Always on a
//                                  surface, in hands, or moving between them; never a hand inside it or pressed flat on a face.
//   trk.contacts(t)                hand ↔ grip pairs while held, for api.contacts(t) (framecheck: ≤ 1 cm on a bar)
//   doorGate(door, t, min)         assert that a door/hatch/lid is open (door.open(t) ≥ min) before anything goes through it; throws otherwise.
//   roster(list)                   who is at a place, and how each one gets into the frame: { place, t0, people: [{ who, from: 'start' | 'enters', t }] }; staging() → api.staging.
//   named(obj, name)               names an object for tools/stagecheck.mjs reports.
//   camSide(pos, yaw, camPos)      'L' or 'R': the hand on the camera side. A puppet draws its far arm behind the body, so a prop held in the far hand
//                                  hangs in the air on screen (stagecheck 'hidden-hand'): carry in camSide(...) or turn the holder toward the camera.
import * as THREE from 'three';
import * as R6 from '../cast/figure.js';
import * as A from '../cast/acting.js';

const V3 = a => a && a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const named = (obj, name) => { obj.name = name; return obj; };
// the hand on the camera side for a figure at pos facing yaw (cast/figure.js: forward = (cos yaw, 0, sin yaw), left = (sin yaw, 0, -cos yaw))
export function camSide(pos, yaw, camPos) { const p = V3(pos), c = V3(camPos); return Math.sin(yaw) * (c.x - p.x) - Math.cos(yaw) * (c.z - p.z) > 0 ? 'L' : 'R'; }

// top centre of an object's bounding box (world)
export function topOf(obj) { obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj); if (b.isEmpty()) throw new Error(`staging: ${obj.name || 'object'} has no geometry`); const c = b.getCenter(new THREE.Vector3()); return new THREE.Vector3(c.x, b.max.y, c.z); }

// sit on a real seat. seat: { top: [x, y, z] (world point on the seat surface) } | Object3D (a stool, a crate, a sack, a bench); groundY = floor height under the feet.
export function sitOn(G, seat, yaw, o = {}) {
  if (!seat) throw new Error('sitOn: no seat. Every sitting figure needs a chair, stool, bench, crate or sack under the hips (CONTINUITY.md §3)');
  const top = seat.isObject3D ? topOf(seat) : V3(seat.top || seat);
  const groundY = o.groundY ?? (o.ground ? V3(o.ground).y : top.y - .46);
  const h = top.y - groundY; if (h < 0 || h > .9) throw new Error(`sitOn: seat top ${h.toFixed(2)} m above the floor: a seat is 0–0.9 m high`);
  // hips over the front half of the seat: R6.sit puts the hips (pelvis) .1 above seatY over pos
  const F = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), pos = top.clone().addScaledVector(F, o.forward ?? .04); pos.y = groundY;
  return R6.sit(G, pos.toArray(), yaw, h);
}

// sit down onto a seat over u 0-1 from a standing state S0: the hips move back over the seat first (0-45 %), then lower onto it (35-100 %), never sitting on air
export function sitDown(G, S0, seat, yaw, u, o = {}) {
  const S1 = sitOn(G, seat, yaw, o), uu = Math.max(0, Math.min(1, u)), back = ss(uu / .45), down = ss((uu - .35) / .65);
  if (S0.yaw != null && S1.yaw != null) S1.yaw += Math.round((S0.yaw - S1.yaw) / (2 * Math.PI)) * 2 * Math.PI;   // turn the short way (a yaw of 185° and one of -175° are the same)
  const S = R6.mixS(S0, S1, ss(uu)); const p0 = V3(S0.pos), p1 = V3(S1.pos); S.pos = p0.lerp(p1, back).toArray();
  // the hands blend too (R6.mixS takes S1's hands at once when S0 has none: both hands snapped 40 cm in one frame, stagecheck 'hand-snap', 1f3)
  if (S1.hands) S.hands = Object.fromEntries(['L', 'R'].map(k => [k, { mix: [(S0.hands && S0.hands[k]) || A.REST, S1.hands[k] || A.REST, ss(uu)] }]));
  const h0 = S0.hipY ?? R6.standY(G) * (S0.crouch ?? 1); S.hipY = h0 + (S1.hipY - h0) * down; delete S.crouch; return S;
}

const _rc = new THREE.Raycaster(), _dn = new THREE.Vector3(0, -1, 0);
const solidMeshes = (ctx, skip) => { const out = []; ctx.scene.traverseVisible(m => { if (!m.isMesh || /^figure:/.test(m.name) || (skip && skip(m))) return; const a = Array.isArray(m.material) ? m.material[0] : m.material;
  if (!a || a.colorWrite === false || a.depthWrite === false || (a.alphaTest || 0) > 0 || (a.transparent && (a.opacity ?? 1) < .6)) return; out.push(m); }); return out; };
const under = (o, root) => { for (let q = o; q; q = q.parent) if (q === root) return true; return false; };
// place obj at a WORLD point whatever its parent is (a sack inside a van is a child of the van)
export const setWorld = (obj, w) => { if (obj.parent) { obj.parent.updateMatrixWorld(true); obj.position.copy(obj.parent.worldToLocal(w.clone())); } else obj.position.copy(w); return obj; };
// the bottom of obj below its origin (in its current rotation and scale)
const bottomOffset = obj => { obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj); return obj.getWorldPosition(new THREE.Vector3()).y - b.min.y; };

// put obj on the first solid surface under `at` (searching from `o.from` m above it); also call it at build time for dressing that must rest (a pile, sacks on a floor)
export function restOn(ctx, obj, at, o = {}) {
  const p = V3(at), from = o.from ?? 1.2, skip = m => under(m, obj) || (o.skip && o.skip(m));
  ctx.scene.updateMatrixWorld(true); _rc.set(p.clone().setY(p.y + from), _dn); _rc.near = 0; _rc.far = from + (o.below ?? 3);
  const h = _rc.intersectObjects(solidMeshes(ctx, skip), false)[0];
  if (!h) throw new Error(`restOn: nothing solid under ${p.toArray().map(x => x.toFixed(2))} for ${obj.name || 'the object'}`);
  const off = bottomOffset(obj); setWorld(obj, new THREE.Vector3(p.x, h.point.y + off + (o.lift ?? 0), p.z)); obj.updateMatrixWorld(true);
  return obj.getWorldPosition(new THREE.Vector3());
}

export function doorGate(door, t, min = .6) {
  const k = typeof door === 'function' ? door(t) : door.open(t);
  if (k < min) throw new Error(`doorGate: the door is ${(k * 100).toFixed(0)} % open at ${t.toFixed(2)} s; open it before anything goes through (CONTINUITY.md §2)`);
  return k;
}

// track(ctx, obj, keys, o): the whole life of one prop, keys sorted by t, each one of
//   { t, rest: [x, y, z], yaw? }       resting there (snapped onto the surface below once, at build time; yaw = its turn, default its own)
//   { t, by: puppet, across? }         grip 'sides'/'round': held in both hands from t on (the hands reach it during the o.reach s, default .6, before t);
//                                      across 'long' (default: the long side across the body, hands on the end faces) or 'short' (hands on the long faces).
//                                      A taker who stands at 90 deg to the giver takes it 'short' if the giver held it 'long': the box does not turn in the pass.
//   { t, hand: [puppet, 'L' | 'R'] }   grip 'handle': in that hand from t on (send the hand to reach(t) first)
//   { t, hidden: true, why }           gone (only out of frame or inside a closed container; tools/stagecheck.mjs checks the frame)
// o.grip is REQUIRED for a prop that is ever held: how a real person holds it (owner rule: the hand rests ON the prop, never inside it, no gap, a real grip;
// tools/stagecheck.mjs 'hand-in-prop', 'hand-gap', 'grip-place'):
//   'sides'  a box, a crate, a parcel, a sack: both hands, one fist on each side face AT ITS BOTTOM EDGE (o.gripUp 3 cm up: the fingers under the
//            box, as a person lifts a box; seen face-on a fist higher up reads as a hand stuck on the face), wrapped round a bar along that edge
//            (the pack's crate grip in A.load; the rig draws a gripping fist in front of the bar, so it never sinks into the face). THE PROP DRIVES
//            THE HANDS: it moves on its own path (rest → lifted to the chest → passed between the two holders → set down on its rest point) and gives
//            each holder's hand targets. Per frame, before drawing: const H = trk.pose(t, [[a, SA], [b, SB]]); SA = H.apply(a, SA); SB = H.apply(b, SB).
//   'handle' a small prop with a handle or a neck (a jug, a lantern, a bucket, a tool) built with its origin at the grip (the pack's A.inHand
//            convention) and its handle a child named 'handle' (stagecheck measures the hand there): one hand, the prop follows the palm to
//            the last .1 s of a hand-over or a set-down; send the hand to reach(t) with A.take / A.give and call update(t) after drawing.
//   'round'  a sack, a ball, a barrel (a rounded prop: a box grip at the bottom edge would hang in the air beside it): as 'sides', both hands on
//            its sides, but AT ITS WIDEST (o.gripUp default half its height), where the hands touch the real surface; stagecheck measures a round
//            prop against its mesh, not its box.
//   'neck'   a full sack tied at the neck (o.neck = { y0, y1 } the neck's height over the bottom, o.belly the height of the low hand; parts 'handle' = the neck):
//            two hands, but not on two faces: the hand away from the camera closes round the neck (a thin part: the fist shows from any side), the
//            camera-side hand lies on the belly toward the holder and takes the weight. Both fists are seen side-on, where a round belly hides the far
//            hand of grip 'round'. The key says which hand is near the camera: { t, by: puppet, near: 'L' | 'R' } (camSide()). In a pass the two
//            holders' fists sit one over the other on the neck.
// Each holder keeps ONE pair of faces for the whole hold (the key's `across`), and the box turns so that pair is across the holder; a turn during
// the lift or the pass never makes a hand jump to another face (stagecheck 'hand-jump'; the green film's hand at 1.39 s).
// Never put a palm inside a box-shaped prop or press it flat on a face: that is the "hand clipping into the parcel" the owner saw.
// rest → rest is refused (a prop never moves by itself). Timing: o.reach .6 s, o.lift .5 s, o.pass .9 s, o.put .7 s, o.release .6 s.
// Reaching for it and letting go, the hand comes in (and leaves) from outside its grip face and from above (o.approach [out, up], default .2, .4 m at the start of the reach; o.leave the same for letting go, default o.approach; at the
// start of the move; the up part only while the prop rests on a surface: in a pass the hands come straight off and onto the faces): it never passes through the crate or table under the prop (stagecheck 'hand-in-surface'), never slides along a face to its grip
// ('take-jump') and lets go slowly enough to be seen leaving it ('hand-absent'; 1f3: the mitten sank into the crate at the take, the nurse's fingers at the set-down).
export function track(ctx, obj, keys, o = {}) {
  const K = keys.map(k => ({ ...k })).sort((a, b) => a.t - b.t), GRIP = o.grip, SIDES = GRIP === 'sides' || GRIP === 'round' || GRIP === 'neck';
  const REACH = o.reach ?? .6, LIFT = o.lift ?? .5, PASS = o.pass ?? .9, PUT = o.put ?? .7, REL = o.release ?? .6, APP = o.approach || [.2, .4], LEAVE = o.leave || APP;
  if (K.some(k => k.hand || k.by) && !SIDES && GRIP !== 'handle') throw new Error(`track ${obj.name}: a held prop needs o.grip 'sides' (a box, a crate: both hands on its sides), 'round' (a sack, a ball: both hands at its widest), 'neck' (a full tied sack) or 'handle' (origin at its handle): how does a person hold it?`);
  if (SIDES && K.some(k => k.hand)) throw new Error(`track ${obj.name}: grip '${GRIP}' is held { by: puppet } with both hands, not { hand }`);
  if (GRIP === 'handle' && K.some(k => k.by)) throw new Error(`track ${obj.name}: grip 'handle' is held { hand: [puppet, side] }, not { by }`);
  // the prop's own box (its rotation taken out), in world units: size S, centre C relative to its origin
  obj.updateMatrixWorld(true);
  const inv = obj.matrixWorld.clone().invert(), LB = new THREE.Box3(), m4 = new THREE.Matrix4(), sw = obj.getWorldScale(new THREE.Vector3());
  obj.traverse(m => { if (!m.isMesh || !m.geometry) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); LB.union(m.geometry.boundingBox.clone().applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld))); });
  if (LB.isEmpty()) throw new Error(`track ${obj.name}: no geometry`);
  const S = LB.getSize(new THREE.Vector3()).multiply(sw), C = LB.getCenter(new THREE.Vector3()).multiply(sw), Y = new THREE.Vector3(0, 1, 0), yaw0 = obj.rotation.y;
  obj.userData.szGrip = GRIP || null;   // tools/stagecheck.mjs reads the declared grip (a 'handle' prop is measured at its part named handle)
  const rotY = (v, a) => new THREE.Vector3(v.x * Math.cos(a) + v.z * Math.sin(a), v.y, -v.x * Math.sin(a) + v.z * Math.cos(a));
  const placeC = (c, a) => { obj.rotation.set(0, a, 0); setWorld(obj, c.clone().sub(rotY(C, a))); };   // put the box centre at c, turned by a
  for (let i = 0; i < K.length; i++) { const k = K[i];
    if (k.rest) { k.yaw = k.yaw ?? yaw0; obj.rotation.set(0, k.yaw, 0); k.at = restOn(ctx, obj, k.rest, { skip: o.skip }); k.c = k.at.clone().add(rotY(C, k.yaw)); }
    if (i && K[i - 1].rest && k.rest) throw new Error(`track ${obj.name}: rest → rest at ${k.t}: a prop never moves by itself; give it to a hand in between`);
    if (k.hidden && !k.why) throw new Error(`track ${obj.name}: hidden at ${k.t} needs a why`); }
  if (SIDES && !(K[0].rest || K[0].hidden)) throw new Error(`track ${obj.name}: grip '${GRIP}' starts at rest (or hidden)`);
  const keyAt = t => { let i = -1; for (let j = 0; j < K.length; j++) if (K[j].t <= t) i = j; return i; };
  const palm = h => { const J = h[0].J; return J ? J['pa' + h[1]].clone() : null; };
  const near = (a, ref) => a + Math.PI * Math.round((ref - a) / Math.PI);   // a box looks the same turned half round: the turn closest to ref
  const lerpA = (a, b, u) => a + (near(b, a) - a) * u;
  const lastRestYaw = i => { for (let j = i; j >= 0; j--) if (K[j].rest) return K[j].yaw; return yaw0; };
  let last = null;

  if (SIDES) {
    const UP = o.gripUp ?? (GRIP === 'round' ? S.y / 2 : .03);   // the bar's height over the bottom: the bottom edge of a box, the widest of a sack
    const F = yaw => new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), Lf = yaw => new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
    // the box turned so its long side is across the holder's body (cast/figure.js: forward (cos yaw, 0, sin yaw))
    const pairOf = i => (K[i] && K[i].across === 'short') === (S.x >= S.z) ? 'z' : 'x';   // the faces the hands of key i hold: x (normal along the box's x) or z
    const turnFor = (yaw, pr) => pr === 'x' ? Math.PI / 2 - yaw : -yaw;   // that pair across the holder
    const depthAlong = (yaw, a) => { const f = F(yaw); return Math.abs(f.dot(rotY(new THREE.Vector3(1, 0, 0), a))) * S.x + Math.abs(f.dot(rotY(new THREE.Vector3(0, 0, 1), a))) * S.z; };
    // the carry point in front of the chest (A.load's hold: hip height + half the torso, a body width and half the box forward)
    const holdAt = (p, Sx, a) => { const G = p.G, yaw = Sx.yaw || 0, P = V3(Sx.pos);
      return P.addScaledVector(Y, (Sx.hipY ?? R6.standY(G) * (Sx.crouch ?? .96)) + G.TL * .5 - S.y * (NK ? o.low ?? .06 : .12)).addScaledVector(F(yaw), G.BW * .95 + depthAlong(yaw, a) / 2); };
    // grip 'neck': the belly's surface radius round the prop at the low hand's height, measured once (72 rays from outside)
    const NK = GRIP === 'neck' ? (() => { const n = o.neck; if (!n || o.belly == null) throw new Error(`track ${obj.name}: grip 'neck' needs o.neck { y0, y1 } and o.belly (heights over its bottom, metres)`);
      obj.rotation.set(0, 0, 0); obj.updateMatrixWorld(true); const c = obj.getWorldPosition(new THREE.Vector3()).add(C), y = c.y - S.y / 2 + o.belly, ms = []; obj.traverse(m => { if (m.isMesh) ms.push(m); });
      const R = Array.from({ length: 72 }, (_, i) => { const a = i / 72 * 2 * Math.PI, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); _rc.set(new THREE.Vector3(c.x, y, c.z).addScaledVector(d, 3), d.clone().negate()); _rc.near = 0; _rc.far = 3; const h = _rc.intersectObjects(ms, false)[0]; return h ? 3 - h.distance : .1; });
      obj.rotation.set(0, yaw0, 0); return { ...n, belly: o.belly, at: a => { const x = ((a / (2 * Math.PI)) % 1 + 1) % 1 * 72, i = Math.floor(x); return R[i % 72] * (1 - (x - i)) + R[(i + 1) % 72] * (x - i); } }; })() : null;
    const neckGrip = (yaw, c, a, k, near, slot) => { const Lv = Lf(yaw), Fv = F(yaw), sg = k === 'L' ? 1 : -1, bot = c.y - S.y / 2, x0 = c.x, z0 = c.z;
      if (k !== near) { const y = bot + NK.y0 + (NK.y1 - NK.y0) * (slot ? .8 : .22), q = new THREE.Vector3(x0, y, z0);   // round the neck: its own axis is the bar (the rig draws a closed fist 3.5 cm in front of it from any camera)
        return { bar: { a: q.clone().addScaledVector(Y, -.06), b: q.clone().addScaledVector(Y, .06) }, p: q, kind: 'grip', out: Fv.clone().multiplyScalar(-1).addScaledVector(Lv, sg * .35).addScaledVector(Y, .15).normalize(), pole: Lv.clone().multiplyScalar(sg * .9).addScaledVector(Y, -.6) }; }
      const be = o.side ?? .66, d = Lv.clone().multiplyScalar(sg * Math.cos(be)).addScaledVector(Fv, -Math.sin(be)), la = Math.atan2(d.z, d.x) + a, q = new THREE.Vector3(x0, bot + NK.belly, z0).addScaledVector(d, NK.at(la) + .004), tg = new THREE.Vector3(-d.z, 0, d.x);
      return { bar: { a: q.clone().addScaledVector(tg, -.07), b: q.clone().addScaledVector(tg, .07) }, p: q, kind: 'grip', palmB: [0, -.6, 1], out: d.clone(), pole: Lv.clone().multiplyScalar(sg * .9).addScaledVector(Y, -.5).addScaledVector(Fv, -.3) }; };
    // the pack's crate grip for hand k of a holder facing yaw, on the box at centre c turned by a: the side faces across the holder, a bar along the
    // bottom edge (o.gripUp up), the fist at `share` of the half-edge toward the holder (.45 carrying: the near corner, .5 while two people hold it)
    const gripFor = (yaw, c, a, k, share, pr) => { const Lv = Lf(yaw), Fv = F(yaw), ex = rotY(new THREE.Vector3(1, 0, 0), a), ez = rotY(new THREE.Vector3(0, 0, 1), a);
      const [n, half, e, eh] = pr === 'x' ? [ex, S.x / 2, ez, S.z / 2] : [ez, S.z / 2, ex, S.x / 2];   // the holder's own pair: fixed for the hold, never switched mid-turn
      const sg = k === 'L' ? 1 : -1, s = (Math.sign(Lv.dot(n)) || 1) * sg, side = c.clone().addScaledVector(n, s * (half + .005)).addScaledVector(Y, -S.y / 2 + UP);
      const tw = -Math.max(-1, Math.min(1, Fv.dot(e) * 4));   // toward the holder along the edge; smooth (a sign() step slid the fist 6.5 cm in one frame when the box turned past square, 1f3 'take-jump')
      return { bar: { a: side.clone().addScaledVector(e, -eh * .8), b: side.clone().addScaledVector(e, eh * .8) }, p: side.clone().addScaledVector(e, tw * eh * share), kind: 'grip', palmB: [0, -.6, 1], out: n.clone().multiplyScalar(s) }; };
    // the grip moved out from its face and up by (1 - w) of the approach: where the hand is aimed while it reaches (w < 1) or lets go
    const away = (g, w, APP) => { const d = g.out.clone().multiplyScalar(APP[0] * Math.sqrt(1 - w)).addScaledVector(Y, APP[1] * (1 - w)), m = v => v.clone().add(d);   // off the face first (√), then up
      return { ...g, bar: { a: m(g.bar.a), b: m(g.bar.b) }, p: m(g.p) }; };
    // where the box is and who holds it at t; poses = [[puppet, S], ...] (base poses, before the hands)
    const state = (t, poses) => { const pm = new Map(poses), need = p => { const s = pm.get(p); if (!s) throw new Error(`track ${obj.name}: pose(${t.toFixed(2)}) needs the pose of ${p.def?.name || 'the holder'}`); return s; };
      const i = keyAt(t), cur = K[Math.max(0, i)], nx = K[i + 1], pv = K[i - 1], H = [];
      if (i < 0 || cur.rest) { const r = i < 0 ? K[0] : cur; if (r.hidden) return { vis: false, H };
        let c = r.c.clone(), a = r.yaw;
        if (i >= 0 && pv && pv.by && t < cur.t + REL) H.push({ p: pv.by, w: 1 - ss((t - cur.t) / REL), share: .45, pr: pairOf(i - 1), leave: true, rest: true });   // lets go after setting it down
        if (nx && nx.by && t > nx.t - REACH) H.push({ p: nx.by, w: ss((t - (nx.t - REACH)) / REACH), share: .45, pr: pairOf(i + 1), rest: true });     // reaches for it
        return { vis: true, c, a, H }; }
      if (cur.hidden) return { vis: false, H };
      const P = cur.by, SP = need(P), aP = near(turnFor(SP.yaw || 0, pairOf(i)), lastRestYaw(i)), hP = holdAt(P, SP, aP);
      let c = hP.clone(), a = aP;
      if (pv && pv.rest && t < cur.t + LIFT) { const u = ss((t - cur.t) / LIFT); c = pv.c.clone().lerp(hP, u).addScaledVector(Y, .04 * Math.sin(Math.PI * u)); a = lerpA(pv.yaw, aP, u); }
      if (pv && pv.by && t < cur.t + Math.max(PASS * .6, REL)) { const Q = pv.by, SQ = need(Q), aQ = near(turnFor(SQ.yaw || 0, pairOf(i - 1)), lastRestYaw(i)), hQ = holdAt(Q, SQ, aQ), M = hQ.clone().lerp(hP, .5).setY(Math.min(hQ.y, hP.y)), u = ss((t - cur.t) / (PASS * .6));
        if (u < 1) { c = M.lerp(hP, u); a = lerpA(aQ, aP, u); }
        H.push({ p: Q, w: 1 - ss((t - cur.t) / REL), share: .5, pr: pairOf(i - 1), leave: true }); }     // the giver lets go once the taker holds it, over the whole release (a release longer than the pass dropped both hands in one frame: 1f3 'hand-snap')
      let share = pv && pv.by && t < cur.t + REL ? .5 : .45;
      if (nx && nx.by && t > nx.t - PASS) { const Q = nx.by, SQ = need(Q), aQ = near(turnFor(SQ.yaw || 0, pairOf(i + 1)), lastRestYaw(i)), hQ = holdAt(Q, SQ, aQ), M = hP.clone().lerp(hQ, .5).setY(Math.min(hQ.y, hP.y)), w = (t - (nx.t - PASS)) / PASS;
        c = c.clone().lerp(M, ss(Math.min(1, w / .6))); H.push({ p: Q, w: ss((w - .25) / .6), share: .5, pr: pairOf(i + 1) }); share = .5; }   // held out between them; the taker's hands arrive
      if (nx && nx.rest && t > nx.t - PUT) { const u = ss((t - (nx.t - PUT)) / PUT); c = c.clone().lerp(nx.c, u).addScaledVector(Y, .05 * Math.sin(Math.PI * u)); a = lerpA(a, nx.yaw, u); }   // set down on its rest point
      H.unshift({ p: P, w: 1, share, pr: pairOf(i) });
      return { vis: true, c, a, H }; };
    const api = {
      obj, keys: K, grip: GRIP,
      // places the prop for time t and returns apply(puppet, S): S with both hands on the prop (a mix from the base hands while reaching or letting go)
      pose(t, poses) { const st = state(t, poses); obj.visible = st.vis; if (st.vis) placeC(st.c, st.a); obj.updateMatrixWorld(true);
        const pm = new Map(poses); st.hands = new Map();
        for (const h of st.H) { const Sx = pm.get(h.p); if (!Sx) continue; const yaw = Sx.yaw || 0, g = {}; const ki = K.findIndex(q => q.by === h.p); for (const k of ['L', 'R']) g[k] = NK ? neckGrip(yaw, st.c, st.a, k, K[ki].near, K.slice(0, ki).filter(q => q.by).length % 2) : gripFor(yaw, st.c, st.a, k, h.share, h.pr);
          const low = Math.max(0, holdAt(h.p, Sx, st.a).y - st.c.y - .08); st.hands.set(h.p, { w: h.w, g, low, leave: !!h.leave, rest: !!h.rest }); }   // low: how far below the carry point the box is (bend to it)
        last = { t, st };
        return { apply(p, Sx) { const h = st.hands.get(p); if (!h || h.w <= 0) return Sx; const hands = { ...(Sx.hands || {}) };
          // grip 'neck': the hand comes to its place in two steps, so it never drags over the round belly (u = the time of the move, its easing taken out: each step eases by itself): first to a point beside the place (for the neck on
          // the holder's side of it, over the shoulders of the sack; for the belly straight out from it), then in; letting go is the same way back
          if (NK && h.w < 1) { const base = k => (Sx.hands && Sx.hands[k]) || A.REST, SP = .5, u = .5 - Math.sin(Math.asin(1 - 2 * h.w) / 3); for (const k of ['L', 'R']) { const g = h.g[k], d = g.out.clone().multiplyScalar(o.out ?? .2), via = { grip: g.p.clone().add(d), kind: 'open', palmB: [.6, -.2, 1], pole: g.pole };
              // the last step in is a straight line (a mix of two targets swings round the shoulder: the fist slid 6 cm over the belly), the mitten closing as it arrives
              const inTo = e => { const m = d.clone().multiplyScalar(1 - e), f = v => v.clone().add(m); return { mix: [{ ...via, grip: f(g.p) }, { ...g, p: f(g.p), bar: { a: f(g.bar.a), b: f(g.bar.b) } }, ss((e - .3) / .6)] }; };
              if (k !== K.find(q => q.by === p).near) {   // the far hand goes up at his own side first, clear of the belly in front of him, then over to the neck
                const sg = k === 'L' ? 1 : -1, up = { grip: V3(Sx.pos).setY(g.p.y - .12).addScaledVector(Lf(Sx.yaw || 0), sg * .3).addScaledVector(F(Sx.yaw || 0), .04), kind: 'open', palmB: [.8, 0, .6], pole: g.pole }, a = .42, b = .68;
                hands[k] = u < a ? { mix: [base(k), up, ss(u / a)] } : u < b ? { mix: [up, via, ss((u - a) / (b - a))] } : inTo(ss((u - b) / (1 - b))); continue; }
              hands[k] = u < SP ? { mix: [base(k), via, ss(u / SP)] } : inTo(ss((u - SP) / (1 - SP))); } }
          else for (const k of ['L', 'R']) hands[k] = h.w >= 1 ? h.g[k] : { mix: [(Sx.hands && Sx.hands[k]) || A.REST, away(h.g[k], h.w, (ap => h.rest ? ap : [ap[0], 0])(h.leave ? LEAVE : APP)), h.w] };
          const b = Math.min(1, h.w * 1.5);   // a box below the carry point: lean in from the hips and bend the knees a little, as a person does
          return { ...Sx, hands, lean: Math.max(Sx.lean || 0, Math.min(.6, h.low * 1.8) * b), crouch: (Sx.crouch ?? .972) - Math.min(.07, h.low * .25) * b }; } }; },
      update() { return api; },   // pose() already placed it
      holder(t) { const i = keyAt(t); return i >= 0 && K[i].by ? K[i].by : null; },
      // hand ↔ its bar (the pack's framecheck: ≤ 1 cm) for every hand that fully holds the prop at t. Call after drawing.
      contacts(t, max = .01) { if (!last || Math.abs(last.t - t) > 1e-6) return []; const out = [];
        for (const [p, h] of last.st.hands) { if (h.w < 1 || !p.J) continue; for (const k of ['L', 'R']) { const pa = p.J['pa' + k], b = h.g[k].bar, ab = b.b.clone().sub(b.a), u = clamp(pa.clone().sub(b.a).dot(ab) / ab.lengthSq());
          out.push({ name: `${p.def?.name || 'figure'} ${k} ↔ ${obj.name || 'prop'}`, a: pa.clone(), b: b.a.clone().addScaledVector(ab, u), max }); } }
        return out; },
    };
    return api;
  }

  // grip 'handle' (or a prop that is never held): the prop's origin is its grip, set at the palm (1.5 cm out, as A.inHand) and following it
  const off = h => { const J = h[0].J, n = J && J['hn' + h[1]]; return n ? n.clone().multiplyScalar(.015) : new THREE.Vector3(); }, LAST = o.last ?? .1;
  const api = {
    obj, keys: K, grip: GRIP || null,
    reach(t) { const i = keyAt(t), n = K[i + 1], cur = K[i];
      if (n && n.hand && cur && cur.rest) return cur.at.clone();                         // going to pick it up: its grip
      if (n && n.rest) return n.at.clone().add(new THREE.Vector3(0, .02, 0));           // going to put it down there
      return null; },
    holder(t) { const i = keyAt(t), cur = K[i]; return cur && cur.hand ? cur.hand[0] : null; },
    contacts(t, max = .02) { const i = keyAt(t), k = K[i], n = K[i + 1]; if (!k || !k.hand || !k.hand[0].J) return [];
      if (n && (n.hand || n.rest) && t > n.t - LAST) return [];
      if (t < k.t + .05) return [];
      return [{ name: `${k.hand[0].def?.name || 'figure'} ${k.hand[1]} ↔ ${obj.name || 'prop'}`, a: palm(k.hand), b: obj.getWorldPosition(new THREE.Vector3()), max }]; },
    update(t) {
      const i = keyAt(t); if (i < 0) { const f = K[0]; if (f.rest) { obj.visible = true; obj.rotation.y = f.yaw; setWorld(obj, f.at); } else obj.visible = false; return api; }
      const k = K[i], n = K[i + 1]; obj.visible = !k.hidden;
      if (k.hidden) return api;
      if (k.rest) { obj.rotation.y = k.yaw; setWorld(obj, k.at); return api; }
      if (k.hand) { const a = palm(k.hand); if (!a) return api; const A0 = a.add(off(k.hand));
        // it stays in the hand until the last .1 s: by then the hands meet (A.give / A.take reach their point at u .35) or the hand is at the rest point
        if (n && n.hand && t > n.t - LAST) { const b = palm(n.hand); if (b) { setWorld(obj, A0.lerp(b.add(off(n.hand)), ss((t - (n.t - LAST)) / LAST))); return api; } }
        if (n && n.rest && t > n.t - LAST) { setWorld(obj, A0.lerp(n.at, ss((t - (n.t - LAST)) / LAST))); return api; }
        setWorld(obj, A0); }
      return api; },
  };
  return api;
}

// roster(list): the people at each place and how each gets into the frame. Returns { enters } for api.staging (only the late reveals that walk in or are wanted).
export function roster(places) {
  const enters = [];
  for (const P of places) for (const q of P.people) {
    if (q.from === 'enters') { if (q.t == null || !q.why) throw new Error(`roster ${P.place}: ${q.who} enters without t and why`); enters.push({ who: q.who, t: q.t, why: q.why }); }
    else if (q.from !== 'start') throw new Error(`roster ${P.place}: ${q.who} needs from 'start' (in the establishing frame) or 'enters'`);
  }
  return { enters };
}
