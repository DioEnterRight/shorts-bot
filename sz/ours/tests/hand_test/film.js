// film.js: HAND TEST (Cons & Coins tests, not a Short): a clerk behind a counter works a thing by the places it offers a hand (its api.grips): he closes his fist round the place, moves the part as far as it goes, lets go.
// Two places: one after the other. One place: he opens it and brings it back. The film returns api.railGrips; tools/stagecheck.mjs measures the palm against the part at every frame (rule rail-grip) and gives the crops
// the judge looks at.
//   ?part=<model>   its API: grips [{ name, part, kind: 'bar' | 'pull' | 'knob' | 'edge', at, along?, palm?, from?, to? }]: part = the name of the moving group (an entry of opens with that part moves it), at = the middle of the
//                   place in the model's frame, along = the bar's direction, palm = where the palm looks, from = the side the hand comes from (all in the model's frame), to = how far it is moved (0..1, default 1)
//   ?bad=off        planted: the fist 9 cm beside the place: rail-grip must fail
//   A thin flat thing (a ruler) sticks out past the counter's edge with the end he takes.
//   A thing taller than 1 m (a letter box) stands on the floor; else it stands on the counter.
// Run: python sz/ours/tools/model_lib.py hands <id> counter      (writes proof/<id>/hands/counter/)
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TOP = .94, HX = .40, HZ = .26;
const LEGS = [{ go: .4, near: .95, on: 1.3, done: 2.9, off: 3.3 }, { go: 3.3, near: 4.0, on: 4.5, done: 5.6, off: 6.0, rest: 6.6 }];
const HOW = { bar: { along: [1, 0, 0], palm: [0, -.35, -1] }, pull: { along: [1, 0, 0], palm: [0, -.25, -1] }, knob: { along: [1, 0, 0], palm: [0, -1, -.35] }, edge: { along: [0, 0, 1], palm: [-.3, -1, -.2] } };
export async function build(ctx) {
  ctx.setRange(.1, 400); const off = ctx.Q.get('bad') === 'off' ? .09 : 0, part = ctx.Q.get('part') || 'cash_register';
  const kit = await (await import('./sets/kitchen.js')).build(ctx); kit.state(); const at = (x, y, z) => kit.at(x, y, z);
  // the counter: a plain oak chest across the room, the thing on it, its +X side to the lens, its front to the clerk
  const O = at(.55, 0, .25), X = at(-1, 0, 0).sub(at(0, 0, 0)).normalize(), Z = at(0, 0, -1).sub(at(0, 0, 0)).normalize(), Y = V(0, 1, 0), W = (x, y, z) => O.clone().addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z), D = a => V(0, 0, 0).addScaledVector(X, a[0]).addScaledVector(Y, a[1]).addScaledVector(Z, a[2]).normalize();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2 * HX, TOP, 2 * HZ).translate(0, TOP / 2, 0), new THREE.MeshStandardMaterial({ color: '#6d4a2e', roughness: .7 })); counter.name = 'counter'; counter.castShadow = counter.receiveShadow = true;
  counter.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); counter.position.copy(W(0, 0, 0)); kit.group.updateMatrixWorld(true); kit.group.attach(counter);   // furniture of the room, no prop
  const K = await (await import(`./props/${part}.js`)).build(ctx, { parent: counter }); K.group.updateMatrixWorld(true);   // the thing is worked where it stands, never carried
  const size = new THREE.Box3().setFromObject(K.group, true).getSize(V(0, 0, 0)), big = Math.max(size.x, size.y, size.z), depth = K.dims?.D || .1, small = big < .45, tall = size.y > 1 || big > 1.2, low = tall && K.grips.every(g => g.at.y < .75); if (tall) counter.geometry = new THREE.BoxGeometry(2 * HX, .02, 2 * HZ).translate(0, .01, 0);   // what is as tall as a man's chest, or long, stands on the floor, on a plate
  K.group.position.set(0, tall ? .02 : TOP, small ? Math.max(0, HZ - .05 - depth / 2) : 0);
  // a very long thing (a boat of logs, a road barrier) lies across the room: its first hand place before him, the rest of it away from the lens
  const wide = Math.max(size.x, size.z) > 2.5, long = wide && K.grips[0].kind === 'bar'; let edge = 0;
  if (long) { const g = K.grips[0].at, box = new THREE.Box3().setFromObject(K.group, true), c = K.group.worldToLocal(box.getCenter(V(0, 0, 0))), q = size.z > size.x ? Math.PI / 2 : 0, p0 = new THREE.Matrix4(), e = a => V(g.x, 0, g.z).applyMatrix4(p0.makeRotationY(a)), away = a => V(c.x - g.x, 0, c.z - g.z).applyMatrix4(p0.makeRotationY(a)).x; const a = away(q) > 0 ? q + Math.PI : q, w = e(a);
    K.group.rotation.y = a; K.group.position.set(-w.x, .02, .22 - w.z); edge = .22 + Math.min(size.x, size.z) / 2; }
  else if (low) { const back = K.grips[0].at.z < 0, z = Math.max(...K.grips.map(g => back ? -g.at.z : g.at.z)); K.group.rotation.y = back ? Math.PI : 0; K.group.position.z = .22 - z; }   // a long low thing (a gun) turns the end with the hand places to him; he kneels
  let hung = false;
  { const y0 = new THREE.Box3().setFromObject(K.group, true).min.y - (counter.getWorldPosition(V(0, 0, 0)).y + (tall ? .02 : TOP)); if (y0 < -.05) K.group.position.y -= y0; hung = !small && !tall && y0 < -.05 && size.y > .6; if (hung) { counter.geometry = new THREE.BoxGeometry(2 * HX, .42, 2 * HZ).translate(0, .21, 0); K.group.position.y -= TOP - .42; K.group.position.z = HZ - .10; } }   // a wall piece whose origin is not its foot (a school clock) stands on its lower end here
  // a thing on a cushion is taken by the cushion's edge, which stands past the counter; a watch as small as a palm is picked up and shown on the palm: the fist is three times as tall as it lies, on the counter it would cut through both
  const rim = small && size.y < .12 && big > .10 && K.grips.find(g => g.kind === 'pull' && g.at.x > size.x * .3), pick = small && size.y < .05 && big < .10, first0 = rim || K.grips[0];
  const flat = small && !pick && (size.y < .03 || !!rim) && first0.at.x > size.x / 4; if (flat) K.group.position.x = HX + (rim ? .095 : .105) - first0.at.x;   // a thin flat thing (a ruler) lies with its end past the counter's edge: that is where fingers can get round it
  const aside = tall && !long && !low && (wide || Math.abs(K.grips[0].at.x) > .35); if (aside) K.group.position.set(-K.grips[0].at.x, .02, .22 - K.grips[0].at.z);   // a wide thing with its hand place at one side (an auction clock's button): that side stands before him, only that place is worked
  // a house whose door stands up a flight of steps: the house goes down until the step he stands on is the floor, else he stands inside the steps (town hall, 29 December)
  if (aside && wide) { K.group.updateMatrixWorld(true); const g = K.grips[0].at, foot = W(.14, 0, .56), up = K.group.localToWorld(g.clone()).y, hit = new THREE.Raycaster(foot.clone().setY(up), V(0, -1, 0), 0, up - foot.y - .25).intersectObject(K.group, true)[0]; if (hit) K.group.position.y -= hit.point.y - foot.y - .005; }
  const node = n => { let o = null; K.group.traverse(q => { if (!o && q.name === n) o = q; }); return o; };
  const bars = K.grips.filter(g => g.kind === 'bar'), side = K.grips[0].at.z < 0 ? -1 : 1;   // of a gun its rope: it runs round both sides, he takes it on the lens's side (rail-grip measures that it is there); the quoin lies under the breech, no hand from above
  const near = long || aside ? [K.grips[0]] : low && bars.length ? bars.map(g => side * g.at.x < 0 ? { ...g, at: g.at.clone().setX(-g.at.x) } : g) : K.grips;
  const palmed = pick && K.grips.find(g => g.kind === 'pull'), order = rim ? [rim] : palmed ? [palmed] : [...(near.length ? near : K.grips)].sort((a, b) => (b.kind === 'bar') - (a.kind === 'bar')).slice(0, 2), list = order.length > 1 ? order : [order[0], order[0]];
  const legs = list.map((g, i) => { const o = node(g.part), move = K.opens.find(q => q.part === g.part) ?? { kind: 'hold', set() {} }, how = { ...HOW[g.kind], ...(g.kind === 'knob' && Math.abs(move.axis?.[1] ?? 0) > .7 ? { palm: [0, -.25, -1] } : {}), ...g, ...(g === rim ? HOW.edge : pick && g.kind === 'pull' ? { ...HOW.knob, at: V(0, size.y / 2, 0) } : {}) }, to = g.to ?? (long ? .35 : g.kind === 'pull' ? (aside ? .10 : .62) : (tall || hung) && g.kind === 'knob' ? .13 : 1); K.group.updateMatrixWorld(true);
    const w0 = K.group.localToWorld(V(how.at.x, how.at.y, how.at.z)), local = o.worldToLocal(w0.clone()); let m = null, best = 1e9; const b = new THREE.Box3();   // the piece the hand closes round: the smallest mesh of the part at that place
    o.traverse(q => { if (!q.isMesh) return; b.setFromObject(q); const s = b.getSize(V(0, 0, 0)).length() + 40 * b.distanceToPoint(w0); if (s < best) { best = s; m = q; } });
    if (m && !m.name.startsWith(g.part)) { let same = 0; K.group.traverse(q => { if (q.name === m.name) same++; }); if (same > 1) m.name += ' of ' + g.part; }   // several pieces of one name (the pulls of a hangar's doors): rail-grip looks its piece up by name and must find this one
    const palm = D(how.palm), d = D(how.along), from = how.from ? D(how.from) : hung || tall && !low ? Z.clone() : move.kind === 'turn' && g.kind === 'bar' ? X.clone() : palm.clone().negate();
    // a knob smaller than the mitten: the fist closes on it from the side away from the lens, so the knob stands before the hand and both are seen
    const by = V(0, 0, 0); if (g === rim) by.addScaledVector(X, .018); else if (pick) g.kind === 'pull' ? by.addScaledVector(X, -.0397).addScaledVector(Y, -.0087).addScaledVector(Z, -.0072) : by.addScaledVector(X, -.028).addScaledVector(Y, -.010);   // 41.3 mm along the line to the lens: the drawn mitten stands 41 mm before the palm
    else if (small && g.kind === 'knob') (size.y > .12 ? by.addScaledVector(Z, .034) : by.addScaledVector(X, -.034)).addScaledVector(Y, .008);
    if (aside && move.kind === 'push' && Math.abs(move.axis?.[1] ?? 0) > .7) by.addScaledVector(Y, .016); else if (hung || tall && !long && !low) by.addScaledVector(Z, hung ? .015 : .024);   // in front of a wall of sheet iron the whole flat fist stands clear of it: its outline must not be cut
    const hand = () => { K.group.updateMatrixWorld(true); const p = o.localToWorld(local.clone()).addScaledVector(X, off).add(by); return { bar: { a: p.clone().addScaledVector(d, -.05), b: p.clone().addScaledVector(d, .05) }, p, kind: 'grip', palm, pole: X.clone().multiplyScalar(.8).addScaledVector(Y, -.5).addScaledVector(Z, .3) }; };
    const back = () => { const h = hand(), w = h.p.clone().addScaledVector(from, g.kind === 'bar' && move.kind === 'turn' && !tall ? .10 : .18).addScaledVector(Y, long && low ? .22 : .03); return { ...h, p: w, bar: undefined, grip: w, kind: 'open' }; };
    return { T: LEGS[i], hand, back, name: m && m.name && !m.name.startsWith(g.part) ? m.name : g.part, k: t => { const u = ss(seg(t, LEGS[i].on + .1, LEGS[i].done - .1)); return order.length > 1 ? to * u * ((tall || hung) && !low && !i ? 1 - ss(seg(t, LEGS[0].off - .3, LEGS[0].off + .3)) : 1) : i ? to * (1 - u) : to * u; }, set: v => move.set(v) }; });
  // picked up: up from the counter, the dial turned to the lens, down again before he lets go
  const lie = K.group.position.clone(), show = t => { if (!pick) return; const u = legs.reduce((s, q) => Math.max(s, ss(seg(t, q.T.on, q.T.on + .5)) * (1 - ss(seg(t, q.T.done - .4, q.T.done)))), 0); K.group.position.copy(lie).setY(lie.y + .20 * u); K.group.rotation.set(0, -.179 * u, -1.358 * u); K.group.updateMatrixWorld(true); };
  //   the umbrella (?part=umbrella): he takes it by the crook up off its oak stand, holds it, and sets it back; the stand stays on the counter
  const umb = part === 'umbrella'; if (umb) { const rest = []; K.group.traverse(q => { if (q.isMesh && /^(stand|screw)/.test(q.name)) rest.push(q); }); K.group.updateMatrixWorld(true); counter.updateMatrixWorld(true); rest.forEach(q => counter.attach(q)); }
  const lift = t => { if (!umb) return; const u = legs.reduce((s, q) => Math.max(s, ss(seg(t, q.T.on + .1, q.T.on + .6)) * (1 - ss(seg(t, q.T.done - .5, q.T.done - .05)))), 0); K.group.position.y = lie.y + .15 * u; K.group.updateMatrixWorld(true); };
  const m = R6.make(ctx, CAST.hero), who = m.def.name, stand = W(low ? -.10 : flat ? .44 : small ? .06 : aside && !wide ? -.06 : hung || tall && !long ? -.24 : .14, 0, long && low ? Math.max(.78, edge + .09) : low ? .78 : aside && !wide ? Math.max(.56, .22 + size.z / 2 + .22) : tall ? .56 : hung ? .74 : .60), yaw = Math.atan2(-Z.z, -Z.x), first = legs[0].hand().p.clone();   // he faces the counter, his right hand on the lens's side
  const cam = small && !flat && order[0].kind === 'bar' ? [.30, 1.50, -.92, .02, 1.07, .20, 52] : long && !low ? [1.35, 1.74, -.86, 0, 1.12, .24, 46] : flat ? [1.62, 1.66, -.30, .40, 1.00, .26, 44] : small && size.y > .12 && order[0].kind === 'knob' ? [1.40, 1.36, -.46, .02, 1.14, .22, 50] : small ? [1.55, 1.42, .52, 0, 1.08, .24, 50] : low ? [2.05, 1.15, .75, .05, .62, .30, 50] : aside && !wide ? [1.55, 1.66, .95, -.02, 1.14, .30, 46] : hung ? [1.20, 1.42, 1.40, -.02, .92, .22, 46] : tall ? [1.30, 1.66, 1.30, -.02, 1.14, .22, 46] : [2.35, 1.58, .62, .10, 1.11, .34, 50];
  // a crank is seen from the front corner, so that its handle's end stands out of the fist; the drawer from the side
  const cam0 = !small && !tall && order.length > 1 && order[0].kind === 'bar' ? [1.55, 1.66, -1.15, .22, 1.18, .12, 46] : cam, camAt = t => { const u = ss(seg(t, 2.9, 4.1)), q = cam.map((v, i) => cam0[i] + (v - cam0[i]) * u), bow = cam0 === cam ? 0 : .55 * Math.sin(Math.PI * u); return [...W(q[0] + bow, q[1], q[2]).toArray(), ...W(q[3], q[4], q[5]).toArray(), q[6]]; };
  if (part === 'umbrella') cam.splice(0, 7, 2.55, 1.68, .85, .02, 1.40, .24, 52);   // .93 long on the counter: the whole of it in the picture
  return { dur: L.DUR, camAt, cuts: [], noDof: [], model: K,
    railGrips: legs.map(q => ({ who, hand: 'R', part: q.name, t0: q.T.on, t1: q.T.done })), staging: { establish: 1.5 },
    update(ts, t) { place(ctx, this.camAt(ts)); ctx.setFocus && ctx.setFocus(2.2, { max: 0 });
      show(t); lift(t); if (order.length > 1) legs.forEach(q => q.set(q.k(t))); else legs[t < LEGS[1].go ? 0 : 1].set(legs[t < LEGS[1].go ? 0 : 1].k(t));
      let S = low ? R6.kneel(m.G, stand.toArray(), yaw, 1, 'L') : R6.stand(m.G, stand.toArray(), yaw, t, { seed: 4 }); const lean = ss(seg(t, 3.3, 4.4)) * (1 - ss(seg(t, 5.8, 6.6))); if (long && low) S = { ...S, lean: (S.lean || 0) + .30 }; if (lean && !small && !low && !aside && !hung) S = { ...S, lean: (S.lean || 0) + .16 * lean };
      const [a, b] = legs, mix = (p, q, u0, u1) => ({ mix: [p, q, ss(seg(t, u0, u1))] }), A0 = a.T, B0 = b.T;
      // before a thing as large as the counter the hand first comes up in front of the counter's edge, then reaches in; and goes the same way back
      const over = !small && !tall && !hung && order[0].kind === 'knob' && size.y > .4, wp = q => { const h = q.back(), w = W(.16, TOP + .34, HZ + .10); return { ...h, p: w, grip: w }; };
      const R = t < A0.go ? null : t < A0.near ? over ? t < .7 ? mix(A.REST, wp(a), A0.go, .7) : mix(wp(a), a.back(), .7, A0.near) : mix(A.REST, a.back(), A0.go, A0.near) : t < A0.on ? mix(a.back(), a.hand(), A0.near, A0.on) : t < A0.done ? a.hand() : t < A0.off ? mix(a.hand(), a.back(), A0.done, A0.off)
        : t < B0.near ? mix(a.back(), b.back(), A0.off, B0.near) : t < B0.on ? mix(b.back(), b.hand(), B0.near, B0.on) : t < B0.done ? b.hand() : t < B0.off ? mix(b.hand(), b.back(), B0.done, B0.off) : long && low ? b.back() : t < B0.rest ? over ? t < 6.3 ? mix(b.back(), wp(b), B0.off, 6.3) : mix(wp(b), A.REST, 6.3, B0.rest) : mix(b.back(), A.REST, B0.off, B0.rest) : null;
      if (R) S = A.over(S, { hands: { R }, lookAt: first });
      m.draw(S, { t }); } };
}
