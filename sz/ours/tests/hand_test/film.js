// film.js: HAND TEST (Cons & Coins tests, not a Short): a clerk behind a counter works a counter machine by the places it offers a hand (its api.grips): he closes his fist round the crank and turns it once, then
// takes the drawer's pull and draws the drawer out. The film returns api.railGrips; tools/stagecheck.mjs measures the palm against the part at every frame (rule rail-grip) and gives the crops the judge looks at.
//   ?part=cash_register   the model (its API: grips [{ name, part, kind, at }], set({ crank, drawer }))
//   ?bad=off              planted: both fists 9 cm beside the parts: rail-grip must fail
// Run: python sz/ours/tools/model_lib.py hands <id> counter      (writes proof/<id>/hands/counter/)
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TOP = .94;
export async function build(ctx) {
  ctx.setRange(.1, 400); const off = ctx.Q.get('bad') === 'off' ? .09 : 0, part = ctx.Q.get('part') || 'cash_register';
  const kit = await (await import('./sets/kitchen.js')).build(ctx); kit.state(); const at = (x, y, z) => kit.at(x, y, z);
  // the counter: a plain oak chest across the room, the machine on it, its crank side to the lens
  const O = at(.55, 0, .25), X = at(-1, 0, 0).sub(at(0, 0, 0)).normalize(), Z = at(0, 0, -1).sub(at(0, 0, 0)).normalize(), Y = V(0, 1, 0), W = (x, y, z) => O.clone().addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(.80, TOP, .52).translate(0, TOP / 2, 0), new THREE.MeshStandardMaterial({ color: '#6d4a2e', roughness: .7 })); counter.name = 'counter'; counter.castShadow = counter.receiveShadow = true;
  const B = new THREE.Matrix4().makeBasis(X, Y, Z); counter.quaternion.setFromRotationMatrix(B); counter.position.copy(W(0, 0, 0)); ctx.scene.add(counter);
  const K = await (await import(`./props/${part}.js`)).build(ctx, { parent: counter }); K.group.position.set(0, TOP, 0);   // the machine belongs to its counter: it is worked, never carried
  K.set({ amount: .25, drawer: 0, crank: 0 });
  const node = n => { let o = null; K.group.traverse(q => { if (!o && q.name === n) o = q; }); return o; }, grip = kind => K.grips.find(g => g.kind === kind);
  const hold = g => { const o = node(g.part); K.group.updateMatrixWorld(true); const local = o.worldToLocal(K.group.localToWorld(g.at.clone())); return () => { K.group.updateMatrixWorld(true); return o.localToWorld(local.clone()); }; };
  const crank = hold(grip('bar')), pull = hold(grip('pull'));
  const m = R6.make(ctx, CAST.hero), who = m.def.name, stand = W(.14, 0, .60), yaw = Math.atan2(-Z.z, -Z.x);   // he faces the keys, a little to the crank's side
  const T = { reach: .5, on: 1.1, turned: 2.7, off: 3.1, pull: 3.8, out: 4.9, free: 5.2, rest: 5.7 };
  const bar = (p, d, palm, pole) => ({ bar: { a: p.clone().addScaledVector(d, -.05), b: p.clone().addScaledVector(d, .05) }, p, kind: 'grip', palm, pole }), away = Z.clone().negate();
  const onCrank = () => bar(crank().addScaledVector(X, off), X, away.clone().addScaledVector(Y, -.35), X.clone().multiplyScalar(.8).addScaledVector(Y, -.6)), onPull = () => bar(pull().addScaledVector(X, off), X, away.clone().addScaledVector(Y, -.25), X.clone().multiplyScalar(.7).addScaledVector(Y, .3).addScaledVector(Z, .5));
  const camAt = t => { const k = ss(seg(t, 2.7, 3.9)); return [...W(2.35, 1.60 - .08 * k, .62).toArray(), ...W(.10, 1.14 - .06 * k, .34).toArray(), 50]; };
  return { dur: L.DUR, camAt, cuts: [], noDof: [], model: K,
    railGrips: [{ who, hand: 'R', part: grip('bar').part, t0: T.on, t1: T.turned }, { who, hand: 'R', part: grip('pull').part, t0: T.pull, t1: T.out }],
    staging: { establish: 1.5 },
    update(ts, t) { place(ctx, camAt(ts)); ctx.setFocus && ctx.setFocus(2.2, { max: 0 });
      K.set({ crank: ss(seg(t, T.on + .1, T.turned - .1)), up: 1, drawer: .62 * ss(seg(t, T.pull + .1, T.out - .05)) });
      let S = R6.stand(m.G, stand.toArray(), yaw, t, { seed: 4 }); const lean = ss(seg(t, 3.0, 3.8)) * (1 - ss(seg(t, 5.0, 5.7))); if (lean) S = { ...S, lean: (S.lean || 0) + .16 * lean };
      const c = { ...onCrank(), side: true }, p = onPull(), back = q => { const w = q.p.clone().addScaledVector(X, q.side ? .10 : .03).addScaledVector(Z, q.side ? .04 : .09).addScaledVector(Y, .03); return { ...q, p: w, bar: undefined, grip: w, kind: 'open' }; };
      const R = t < T.reach ? null : t < T.on ? (t < .85 ? { mix: [A.REST, back(c), ss(seg(t, T.reach, .85))] } : { mix: [back(c), c, ss(seg(t, .85, T.on))] }) : t < T.turned ? c : t < T.off ? { mix: [c, back(c), ss(seg(t, T.turned, T.off))] }
        : t < 3.5 ? { mix: [back(c), back(p), ss(seg(t, T.off, 3.5))] } : t < T.pull ? { mix: [back(p), p, ss(seg(t, 3.5, T.pull))] } : t < T.out ? p : t < T.free ? { mix: [p, back(p), ss(seg(t, T.out, T.free))] } : t < T.rest ? { mix: [back(p), A.REST, ss(seg(t, T.free, T.rest))] } : null;
      if (R) S = A.over(S, { hands: { R }, lookAt: t < 3.1 ? c.p : p.p });
      m.draw(S, { t }); } };
}
