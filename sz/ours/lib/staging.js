// lib/staging.js (Cons & Coins, on the Segment Zero engine): helpers that make staging mistakes hard to write. Copy into an episode with
//   node ../ours/tools/add-ours.mjs <slug>          (puts it at episodes/<slug>/lib/staging.js; import it as './lib/staging.js')
// Every helper is a pure function of t (the renderer jumps in time and splits the film between machines). Rules: sz/ours/CONTINUITY.md.
//   sitOn(G, seat, yaw)            sit ON a real object: seat = { top: [x, y, z] } or an Object3D (its top centre is used). No seat → throws. Never call R6.sit yourself.
//   sitDown(G, S0, seat, yaw, u)   the move from standing (S0) onto the seat: hips back over it first, then down
//   restOn(ctx, obj, at, o)        put obj on the first solid surface under the point `at` (ground, a table, the pile): no prop rests in the air. Returns the rest position.
//   track(ctx, obj, keys, o)       the whole life of one prop: resting → picked up → handed on → put down. update(t) after the puppets are drawn; reach(t) = where the
//                                  holder's hand must go (feed A.take / A.give). The prop is always on a surface, in a hand, or moving from one hand to the next.
//   trk.contacts(t)                hand ↔ grip pairs while held, for api.contacts(t) (framecheck: ≤ 1 cm)
//   doorGate(door, t, min)         assert that a door/hatch/lid is open (door.open(t) ≥ min) before anything goes through it; throws otherwise.
//   roster(list)                   who is at a place, and how each one gets into the frame: { place, t0, people: [{ who, from: 'start' | 'enters', t }] }; staging() → api.staging.
//   named(obj, name)               names an object for tools/stagecheck.mjs reports.
//   camSide(pos, yaw, camPos)      'L' or 'R': the hand on the camera side. A puppet draws its far arm behind the body, so a prop held in the far hand
//                                  hangs in the air on screen (stagecheck 'hidden-hand'): carry in camSide(...) or turn the holder toward the camera.
import * as THREE from 'three';
import * as R6 from '../cast/figure.js';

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

// track(ctx, obj, keys, o): keys sorted by t, each one of
//   { t, rest: [x, y, z] }                       resting there (snapped onto the surface below once, at build time)
//   { t, hand: [puppet, 'R' | 'L'], lift?, out? } in that hand from t on (the hand must already be at the prop: reach(t) tells the film where to send it)
//   { t, hidden: true, why }                    gone (only out of frame or inside a closed container; tools/stagecheck.mjs checks the frame)
// Between keys: rest → hand: the prop stays until t, then follows the palm. hand → hand: handoff over o.pass s (default .25) from palm A to palm B.
// hand → rest: put down over o.put s (default .35) from the palm to the rest point, landing on the surface. rest → rest is refused (a prop never moves by itself).
export function track(ctx, obj, keys, o = {}) {
  const K = keys.map(k => ({ ...k })).sort((a, b) => a.t - b.t), PASS = o.pass ?? .25, PUT = o.put ?? .35;
  for (let i = 0; i < K.length; i++) { const k = K[i];
    if (k.rest) k.at = restOn(ctx, obj, k.rest, { skip: o.skip });
    if (i && K[i - 1].rest && k.rest) throw new Error(`track ${obj.name}: rest → rest at ${k.t}: a prop never moves by itself; give it to a hand in between`);
    if (k.hidden && !k.why) throw new Error(`track ${obj.name}: hidden at ${k.t} needs a why`); }
  const palm = (h) => { const [p, side] = h; const J = p.J; return J ? J['pa' + side].clone() : null; };
  const keyAt = t => { let i = -1; for (let j = 0; j < K.length; j++) if (K[j].t <= t) i = j; return i; };
  const api = {
    obj, keys: K,
    // where the holder's hand must be at t (to take the prop from its rest place, or to put it down / hand it on)
    reach(t) { const i = keyAt(t), n = K[i + 1]; const cur = K[i];
      if (n && n.hand && cur && cur.rest) return cur.at.clone();      // going to pick it up
      if (n && n.rest) return n.at.clone().add(new THREE.Vector3(0, .05, 0));    // going to put it down there
      if (n && n.hand && cur && cur.hand) return null;                 // a handoff: the two hands meet (the film poses them toward each other)
      return null; },
    holder(t) { const i = keyAt(t); const cur = K[i]; return cur && cur.hand ? cur.hand[0] : null; },
    // for api.contacts (tools/framecheck.mjs): hand ↔ grip while the prop is firmly in a hand (not in a handoff or put-down move). The grip is the point of the
    // prop that sits at the palm (its origin raised by -lift); max 1 cm, the pack's hand ↔ handle tolerance. Call after update(t).
    contacts(t, max = .01) { const i = keyAt(t), k = K[i], n = K[i + 1]; if (!k || !k.hand || !k.hand[0].J) return [];
      if (n && ((n.hand && t > n.t - PASS) || (n.rest && t > n.t - PUT))) return [];
      if (t < k.t + .05) return [];
      const g = obj.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -(k.lift ?? -.12), 0));
      return [{ name: `${k.hand[0].def?.name || 'figure'} ${k.hand[1]} ↔ ${obj.name || 'prop'}`, a: palm(k.hand), b: g, max }]; },
    // call after the puppets are drawn (their J are for time t)
    update(t) {
      const i = keyAt(t); if (i < 0) { const f = K[0]; if (f.rest) { obj.visible = true; setWorld(obj, f.at); } else obj.visible = false; return api; }
      const k = K[i], n = K[i + 1]; obj.visible = !k.hidden;
      if (k.hidden) return api;
      if (k.rest) { setWorld(obj, k.at); return api; }
      if (k.hand) { const a = palm(k.hand); if (!a) return api; const lift = k.lift ?? -.12, off = new THREE.Vector3(0, lift, 0);
        if (n && n.hand && t > n.t - PASS) { const b = palm(n.hand); if (b) { setWorld(obj, a.lerp(b, ss((t - (n.t - PASS)) / PASS)).add(off)); return api; } }
        if (n && n.rest && t > n.t - PUT) { const u = ss((t - (n.t - PUT)) / PUT); setWorld(obj, a.add(off).lerp(n.at, u)); return api; }
        setWorld(obj, a.clone().add(off)); }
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
