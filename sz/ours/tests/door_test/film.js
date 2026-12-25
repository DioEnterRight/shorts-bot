// film.js: the DOOR-OPEN TEST film (Cons & Coins tests, not a Short): one library model of sz/ours/models opens in front of the camera, on a real place of the pack.
// ?part=class40 (default): the driver's mate climbs into the Class 40 by its grab rails, pushes the cab door in by its pull, walks in and sits down at the desk; the
//   camera follows in one move to the open doorway and looks in. 8.6 s. ?part=lamp: the hand lamp's back door opens on its hinge, the burner is lit, knob and shade turn, the wick is wound up, the filler cap swings open.
//   ?part=bag: the mail bag's label is lifted and its mouth opens, the packets inside. ?part=class40walk: the whole engine, room by room, every part at work (lib/walk.js). Judged at rough, mid and final by pipeline/director.py door (sz/ours/MODEL_STANDARD.md section 7).
// ?bad=railgap (class40): every grip 9 cm beside its rail: tools/stagecheck.mjs must fail 'rail-grip'. ?bad=shut: the door stays shut: it must fail 'through'.
// ?cam=side | back | high (class40): the same climb from three fixed cameras, for the grip crops from three angles.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';
import * as ST from './lib/staging.js';
import { boarding } from './lib/boarding.js';
import { walker } from './lib/walk.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// one camera move through keys [t, x, y, z, look x, y, z, fov]: smooth, never standing (Catmull-Rom over uneven times)
export function path(keys) { return t => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const a = keys[i], b = keys[i + 1], h = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / h)), p = keys[i - 1], n = keys[i + 2];
  return a.slice(1).map((v, j) => { const c = j + 1, w = b[c], m0 = p ? (w - p[c]) / (b[0] - p[0]) : (w - v) / h, m1 = n ? (n[c] - v) / (n[0] - a[0]) : (w - v) / h * .6, u2 = u * u, u3 = u2 * u;
    return v * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + w * (-2 * u3 + 3 * u2) + m1 * h * (u3 - u2); }); }; }

// the engine on the hill line, the same place for the climb and the walk
async function onTheLine(ctx) {
  const line = await (await import('./sets/hill_line.js')).build(ctx); line.state('hill');
  const MD = ctx.Q.get('grass') === '0' ? null : await (await import('./sets/hill_meadow.js')).build(ctx, line);
  const X0 = 263.4, f = line.frame(X0), C = await (await import('./props/class40.js')).build(ctx, { parent: ctx.scene }); C.group.position.copy(f.position); C.group.rotation.set(0, f.rotationY, f.rotationZ); C.group.updateMatrixWorld(true);
  return { line, MD, C, X0, W: p => C.group.localToWorld(p.clone()) };
}

// ?part=class40walk: the full-model walk (lib/walk.js, api.walk): through both noses, both cabs and the engine room, then round the outside; every part that works does so while the camera sees it
async function class40walk(ctx, bad) {
  ctx.setRange(.03, 4000);
  const { line, MD, C, X0, W } = await onTheLine(ctx), K = walker(THREE, C), cuts = C.walk.legs.slice(1).map(l => l.keys[0][0]);
  const camAt = t => { const c = K.cam(t); return [...W(V(c[0], c[1], c[2])).toArray(), ...W(V(c[3], c[4], c[5])).toArray(), c[6]]; };
  line.shadowAt(X0, { half: 15 }); C.set({ cabLight: 1.5, roomLight: 1.3, noseLight: 1.6 });
  // a soft fill (no glint, no shadow) while the camera is outside: the walk looks at the side away from the sun and under the solebar too, and every part must be seen
  const fill = new THREE.HemisphereLight('#dfe9f2', '#b9ab92', 0), out = C.walk.legs.at(-1).keys[0][0]; ctx.scene.add(fill);
  return { dur: K.dur, camAt, cuts, noDof: [], model: C, staging: { establish: 1.5 }, subjects: () => [],
    update(ts, tc) { const c = camAt(ts); place(ctx, c); if (MD) MD.update(tc); if (bad !== 'shut') K.apply(tc); fill.intensity = ts >= out || Math.abs(c[0]) > 10.2 ? 3.2 : .25; ctx.setFocus(Math.max(.4, V(c[0], c[1], c[2]).distanceTo(V(c[3], c[4], c[5]))), { max: 1.2 }); } };
}

async function class40(ctx, bad) {
  ctx.setRange(.1, 4000);
  const { line, MD, C, X0, W } = await onTheLine(ctx), cab = C.cab[0];
  line.shadowAt(X0 + 6, { half: 13 });
  ctx.scene.add(new THREE.HemisphereLight('#dfe9f2', '#b9ab92', 2.4));   // a soft fill: the green door turns into its own shade as it opens and must still read as green
  // the ground under the cab door: the first solid surface beside the steps
  const solid = []; ctx.scene.traverse(q => { if (!q.isMesh || q.isInstancedMesh || /^figure/.test(q.name)) return; for (let r = q; r; r = r.parent) if (r === C.group) return; solid.push(q); });
  const hit = new THREE.Raycaster(W(V(6.6, .5, 1.76)), V(0, -1, 0), 0, 3).intersectObjects(solid, false)[0], gy = hit ? hit.point.y : W(V(0, -L.RAIL_TOP, 0)).y;
  const m = R6.make(ctx, CAST.stoker), G = m.G, B = boarding(G, cab, { toW: W, side: 'R', t0: .25, ground: gy, name: m.def.name, pullAt: k => C.pullAt('1R', k) });
  const floor = W(V(0, cab.floorY, 0)).y, T1 = B.end.t, P0 = B.end.pos, inW = (x, z) => W(V(x, cab.floorY, z));
  // inside: three steps round the second man's seat to the gangway, then onto the driver's seat
  const way = new THREE.CatmullRomCurve3([P0, inW(6.58, .3), inW(6.74, .04), inW(7.04, -.02)], false, 'centripetal'), len = way.getLength(), at = s => way.getPointAt(Math.max(0, Math.min(1, s / len))), T2 = T1 + 1.15, T3 = T2 + .95;
  const seat = { top: W(cab.seat).toArray() };
  // the power lever: his right fist round the knob at the end of its arm, as the driver holds it
  const lev = C.group.getObjectByName('power lever 1'), la = lev.localToWorld(V(...lev.userData.grip.a)), lb = lev.localToWorld(V(...lev.userData.grip.b));
  const onKnob = { bar: { a: la, b: lb }, p: la.clone().lerp(lb, .92), kind: 'grip', palm: V(-.194, .235, .952), poleB: [0, -1, -.6] };   // palm over the knob, elbow hanging: the wrist stays nearly straight
  // the left hand lies on his thigh while he sits (hanging at his side it would go through the seat): blended in as he reaches the chair
  const lap = (S, t) => { const w = ss(seg(t, T2 - .45, T2 + .1)); if (!(w > 0)) return S; const p = S.pos.isVector3 ? S.pos : V(...S.pos), F = V(Math.cos(S.yaw), 0, Math.sin(S.yaw)), Lf = V(Math.sin(S.yaw), 0, -Math.cos(S.yaw));
    const g = p.clone().addScaledVector(F, .27).addScaledVector(Lf, .1); g.y += (S.hipY ?? R6.standY(G)) + .13; return A.over(S, { hands: { L: { mix: [null, { grip: g, kind: 'fist', palmB: [0, 0, -1] }, w] } } }); };
  const pose = t => { if (t <= T1) return B.S(t);
    const S1 = B.S(T1); if (t < T2) { const u = seg(t, T1, T2), Sw = R6.walk(G, s => at(s), len * ss(u), { stride: .62, lean: .04, amp: 1 }); const M = R6.mixS({ ...S1, lookAt: undefined }, Sw, ss(Math.min(1, u * 4))), h = ss(u * 3); M.hands = Object.fromEntries(['L', 'R'].map(k => [k, { mix: [S1.hands[k], Sw.hands[k] || A.REST, h] }])); return lap(M, t); }
    const p = at(len), S0 = R6.stand(G, [p.x, floor, p.z], Math.atan2(W(V(8, 0, 0)).z - W(V(7, 0, 0)).z, 1), t, { seed: 3 }), u = seg(t, T2, T3), Sw = R6.walk(G, s => at(s), len, { stride: .62, lean: .04, amp: 1 });
    let S = ST.sitDown(G, u < .2 ? R6.mixS({ ...Sw, yaw: S0.yaw + Math.atan2(Math.sin(Sw.yaw - S0.yaw), Math.cos(Sw.yaw - S0.yaw)) }, S0, ss(u / .2)) : S0, seat, S0.yaw, u);
    // his boots rest on the dead man's pedal: 16 cm further back than the seat's own pose (the toes were in the desk front), tilted with the plate (.19 rad)
    { const w = ss(u), F = V(Math.cos(S0.yaw), 0, Math.sin(S0.yaw)); S.feet = Object.fromEntries(['L', 'R'].map(k => { const f = S.feet[k], q = f.p.isVector3 ? f.p.clone() : V(...f.p); return [k, { ...f, p: q.addScaledVector(F, -.16 * w).addScaledVector(V(0, 1, 0), .043 * w), pitch: (f.pitch || 0) * (1 - w) + .19 * w }]; })); }
    const g = ss(seg(t, T3 - .1, T3 + .5)); if (g > 0) S = A.over(S, { hands: { R: { mix: [null, onKnob, g] } } }); return lap(S, t); };
  // the camera (model frame): from the wide three-quarter to the open doorway, in one move
  const fixed = { side: [9.6, 2.0, 4.2, 6.6, 1.95, 1.1, 40], back: [6.6, 2.3, 5.2, 6.6, 2.0, 1.2, 40], high: [5.0, 4.4, 4.3, 6.6, 1.9, 1.1, 40] }[ctx.Q.get('cam')];
  // in front of him while he takes the rails and the pull (both fists clear of his head), round behind him as the door swings in, up to the open doorway looking in
  const mv = path([[0, 9.2, 1.9, 8.4, 6.9, 1.5, .7, 39], [1.3, 7.5, 1.85, 6.3, 6.7, 1.3, 1.2, 41], [2.3, 7.9, 1.95, 5.2, 6.62, 1.6, 1.2, 42], [3.3, 6.9, 2.0, 4.8, 6.6, 2.05, 1.1, 41], [4.6, 6.2, 2.7, 4.0, 6.66, 2.3, .7, 41], [6.4, 6.12, 2.85, 2.9, 6.98, 2.32, -.1, 47], [8.6, 6.36, 2.72, 1.0, 7.3, 2.1, -.55, 58]]);
  const camAt = t => { const c = fixed ? [fixed[0] + t * .01, ...fixed.slice(1)] : mv(t); return [...W(V(c[0], c[1], c[2])).toArray(), ...W(V(c[3], c[4], c[5])).toArray(), c[6]]; };
  // the fixed cameras show one side each: there only the touch is measured, the moving camera must show every grip
  const holds = [...B.holds, { who: m.def.name, hand: 'R', part: 'power lever 1', t0: T3 + .5, t1: 8.6 }], off = bad === 'railgap' ? .09 : 0;
  return { dur: 8.6, camAt, cuts: [], noDof: [], railGrips: holds.map(h => ({ ...h, seen: !fixed })), model: C,
    staging: { establish: 1.5, air: [{ who: m.def.name, t0: 0, t1: 9, why: 'climbs the cab steps by the grab rails, then sits at the desk' }] },
    subjects: t => { const J = m.J; return J ? [{ name: 'the driver\'s mate', head: J.Hc, feet: J.pos, key: J.paR }] : []; },
    update(ts, tc) { const t = tc, c = camAt(ts); place(ctx, c); if (MD) MD.update(t);
      const door = bad === 'shut' ? 0 : B.door(t); C.set({ door: { '1R': door }, cabLight: 1.5 });
      ctx.setFocus(Math.max(1.6, W(V(6.75, 2.1, t > 5 ? .1 : 1.3)).distanceTo(V(c[0], c[1], c[2]))), { max: 2.4 });
      let S = pose(t); if (off && t <= T1) { const h = {}; for (const k of ['L', 'R']) { const q = S.hands[k]; h[k] = q && q.bar ? { grip: q.p.clone().add(V(off, 0, 0)), kind: 'fist' } : q; } S = { ...S, hands: h }; }
      m.draw(S, { t }); } };
}

export async function build(ctx) {
  const bad = ctx.Q.get('bad') || '', part = ctx.Q.get('part') || 'class40';
  if (part === 'class40') return class40(ctx, bad);
  if (part === 'class40walk') return class40walk(ctx, bad);
  return (await import('./film_props.js')).build(ctx, part, bad, path);
}
