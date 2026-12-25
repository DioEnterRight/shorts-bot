// film.js: CAST FIXTURE (Cons & Coins tests, not a Short). One character of cast/cast_in.js (?who=kurta; a pack character works too: ?who=hero) in the pack's kitchen: takes a
// hand prop off crate 1 by its handle, walks 1.1 m with it, sets it down on crate 2 and turns to the camera. The hand code is the stage fixture's lamp mode (sz/ours/tests/stage_fixture), one person instead of two.
//   ?prop=br_handlamp (default, the saved library lamp) | any module of sz/ours/props or cast/in_props.js key with its origin at the grip and a part named 'handle'
//   ?bad=gap: the prop hangs 8 cm under the hand: tools/stagecheck.mjs must fail 'hand-gap' (the control of this fixture)
// The hand holds a bail the way a carried bail is held: the arm hangs, a little out from the body, the fingers point down and the bail runs fore and aft through the fist
// (until 23 December 2026 the forearm lay level and the bail ran along the fingers: tools/hand_measure.mjs, 'axis').
// The crates are as high as the character's reach asks for (characters.md: build furniture around the figure's reach; limbs never stretch).
// Run: python sz/ours/tools/cast_lib.py grip <who> (copies this film into episodes/ex-cast-grip, runs stagecheck, crops every grip).
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';
import { CAST_IN, CAST_OPEN, exOf } from './cast/cast_in.js';
import * as ST from './lib/staging.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d, col, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: col, roughness: .8 })); m.name = name; m.castShadow = m.receiveShadow = true; return m; };

export async function build(ctx) {
  const Q = ctx.Q, bad = Q.get('bad') || '', who = Q.get('who') || 'hero', propId = Q.get('prop') || 'br_handlamp', def = CAST_IN[who] || CAST_OPEN[who] || CAST[who];
  if (!def) throw new Error(`cast fixture: no character ${who}`);
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  kit.group.getObjectByName('outside').material.color.multiplyScalar(.4); ctx.post.P.bloom *= .2;   // the window right behind the heads: its glow spilled over dark hair as a white blob
  const at = (x, y, z) => kit.at(x, y, z), yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x);
  const a = R6.make(ctx, def), G = a.G, neck = R6.standY(G) * .972 + G.TL;
  // the prop: its origin is the grip (the hand closes there), its handle a part named 'handle'
  let M; try { M = (await import('./cast/in_props.js')).IN_PROPS[propId]; } catch { M = null; }
  const inner = M ? M(ctx) : (await import(`./props/${propId}.js`)).build(ctx), prop = new THREE.Group(); inner.group.position.y = bad === 'gap' ? -.08 : .008; prop.add(inner.group); prop.name = propId.replace(/^br_/, '').replace(/_/g, ' '); ctx.scene.add(prop);
  prop.traverse(m => { for (const x of [].concat(m.material || [])) if (x.roughness !== undefined) x.roughness = Math.max(x.roughness, .6); });   // no sun glint on the metal: a white blob beside the fist hides the grip this film is for
  prop.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(prop), drop = -bb.min.y - (bad === 'gap' ? .08 : 0), AL = G.ua + G.fa + G.handL * .42, out = G.shW + .5 * AL, ch = Math.max(.1, Math.min(.9, neck - G.shDrop - .74 * AL - drop));   // crate height: the grip where the hanging arm reaches it, .5 of an arm out from the shoulder and .74 of an arm down
  const p1 = at(1.2, 0, -.6), p2 = at(1.2, 0, .5), yaw = yawTo(p1, p2);
  const cx = 1.2 - out, crate1 = box(.4, ch, .5, '#8a5a32', 'crate 1'), crate2 = box(.4, ch, .5, '#7b4f2b', 'crate 2'); crate1.position.copy(at(cx - .06, 0, -.6)); crate2.position.copy(at(cx - .06, 0, .6)); ctx.scene.add(crate1, crate2);
  const camP0 = at(-2.2, 2.3, -.05), side = ST.camSide(p1, yaw, camP0);
  const keys = [{ t: 0, rest: at(cx, ch, -.6), yaw: 0 }, { t: 1.1, hand: [a, side] }, { t: 4.0, rest: at(cx, ch, .56), yaw: 0 }];
  const trk = ST.track(ctx, prop, keys, { skip: m => /^figure/.test(m.name), grip: 'handle' });
  const HAND = { kind: 'fist', palmB: [0, -.87, -.5], dirB: [.25, .45, -.86], poleB: [-.6, .75, -.2] };   // knuckles outward, fingers down round the bail
  const LH = { ...HAND, chest: [.26 * AL, G.shW + .48 * AL, -(G.shDrop + .64 * AL)] }, hold = o => ({ hands: { [side]: { mix: [null, o, 1] } }, holds: true, hand: side, vessel: 0 }), st = def.stride || .8, dist = p2.clone().sub(p1).length(), T0 = 1.85, T1 = T0 + 1.45;
  const path = s => p1.clone().lerp(p2, s / dist).toArray();
  const camAt = t => { const z = THREE.MathUtils.lerp(-.2, .2, ss(seg(t, 1.6, 3.5))); return [...at(-2.2 + t * .01, 2.3, z - .05).toArray(), ...at(1.15, .8, z).toArray(), 52]; };
  const bow = S => { if (!def.bow) return S; const F = V(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V(0, 1, 0).cross(F); for (const [k, sg] of [['L', 1], ['R', -1]]) S.feet[k].pole = Lv.clone().multiplyScalar(sg * def.bow * 1.6).addScaledVector(F, .35); return S; };
  return {
    dur: L.DUR, camAt, cuts: [], noDof: [], staging: { establish: 1.5 },
    contacts: t => trk.contacts(t),
    subjects: () => [{ name: who, head: a.J ? a.J.Hc.toArray() : null, feet: a.J ? a.J.pos.toArray() : null, key: true }],
    update(ts, tc) { const t = tc; place(ctx, camAt(ts)); ctx.setFocus && ctx.setFocus(4, { max: 0 });
      // stands at crate 1, walks from crate 1 to crate 2 (short steps at both ends), stands there
      const u = seg(t, T0, T1), s = dist * ss(u), here = path(s);
      const face = yawTo(p2, camP0), dy = Math.atan2(Math.sin(face - yaw), Math.cos(face - yaw));   // at the end the person turns to the camera: the front of the costume in the room's light
      let S = bow(R6.stand(G, here, yaw + dy * ss(seg(t, 4.9, 5.7)), t, { seed: 1 }));
      if (t > T0 && t < T1) { const W = bow(R6.walk(G, path, s, { stride: st, lean: .05, amp: def.amp ?? .9 })), w = Math.min(ss(seg(t, T0, T0 + .22)), 1 - ss(seg(t, T1 - .25, T1))), hands = W.hands; S = R6.mixS({ ...S, hands: { L: A.REST, R: A.REST } }, W, w); S.hands = { L: { mix: [A.REST, hands.L, w] }, R: { mix: [A.REST, hands.R, w] } }; }
      if (t < 1.75) {   // over the handle, down onto it already closed, lifts, to the chest (stage fixture, lamp)
        const to = trk.reach(Math.min(t, 1.05)), fist = { grip: to, ...HAND }, carry = LH;
        const ready = A.hold({ side, at: [.24, .16, -.1] }).hands[side].mix[1];   // waits bent in front of the chest: a hand hanging beside the crate reads as one that misses the prop
        const above = { ...fist, grip: to.clone().add(V(0, .17, 0)) }, up = { ...fist, grip: to.clone().add(V(.26, .24, 0)) };
        S = A.over(S, { hands: { [side]: t < .8 ? { mix: [ready, up, ss(seg(t, .5, .8))] } : t < .95 ? { mix: [up, above, ss(seg(t, .8, .95))] } : t < 1.1 ? { mix: [above, fist, ss(seg(t, .95, 1.1))] } : t < 1.25 ? fist : { mix: [fist, carry, ss(seg(t, 1.25, 1.75))] } }, holds: t >= 1.1, hand: side, vessel: 0, ...(t < 1.3 ? { lookAt: to.clone().add(V(0, .85, 0)) } : {}) }); }
      else if (t < 3.6) S = A.over(S, hold(LH));
      else {   // down onto crate 2, closed until the prop stands; the closed hand lifts straight off the handle, back to the chest, and hangs at the side once the person has turned (a spread hand here reads as a V sign)
        const toCam = V(camP0.x, 0, camP0.z).sub(trk.reach(3.95).setY(0)).normalize(), to = trk.reach(Math.min(t, 3.95)).addScaledVector(toCam, .03 * ss(seg(t, 3.6, 3.85))).add(V(0, -.004, 0)), fist = { grip: to, ...HAND }, carry = LH;
        const clear = { ...fist, grip: to.clone().addScaledVector(toCam, .1).add(V(0, .16, 0)) }, near = A.hold({ side, at: [.24, .16, -.1] }).hands[side].mix[1];   // near: in front of the chest until the turn is done, so the arm never swings through the crate
        S = A.over(S, { hands: { [side]: t < 3.95 ? { mix: [carry, fist, ss(seg(t, 3.55, 3.95))] } : t < 4.3 ? { mix: [fist, clear, ss(seg(t, 3.95, 4.06))] } : t < 5.6 ? { mix: [clear, near, ss(seg(t, 4.3, 4.6))] } : { mix: [near, A.REST, ss(seg(t, 5.6, 6.0))] } }, holds: t < 4.16, hand: side, vessel: 0, ...(t > 3.6 && t < 4.3 ? { lookAt: to.clone().add(V(0, .85, 0)) } : {}) }); }
      if (t > 2.2 && t < 5.6) { const o = side === 'L' ? 'R' : 'L', w = ss(seg(t, 2.2, 2.7)) * (1 - ss(seg(t, 5.0, 5.6))); S = { ...S, hands: { ...S.hands, [o]: { mix: [(S.hands && S.hands[o]) || A.REST, { a: [-.14, .2, -.98] }, w] } } }; }   // the idle hand stays behind the body, clear of the prop
      S.E = R6.expr({ ...exOf(def, t > 4.4 ? 'smile' : 'calm', R6.EX), blink: R6.blink(t, 3) });
      a.draw(S, { t }); trk.update(t);
      if (t > 1.1 && t < 4.0) { const e = new THREE.Euler().setFromQuaternion(prop.quaternion, 'YXZ'), w = .7 * ss(seg(t, 1.1, 1.4)); e.x *= 1 - w; e.z *= 1 - w; prop.quaternion.setFromEuler(e); prop.updateMatrixWorld(true); }   // it hangs from its bail: the weight keeps it near upright, the grip (its origin) stays in the fist
    },
  };
}
