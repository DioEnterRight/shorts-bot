// film.js: HAT FIXTURE (Cons & Coins tests, not a Short): tests/cast_fixture for the two hats that are carried level (?prop=topi_cap | farmer_hat). The same kitchen, camera, walk and track keys; what differs:
// the hand holds the hat at elbow height (props/in_hats.js HOLDS), lifts it straight off its stand and lowers it straight onto the other, every crate carries a small wooden stand (the field hat: two low pegs in front of the
// rim and a tall post at each side, its pin under the brim; the cap: two pegs in front and two taller dowels behind), and after the let-go that hand stays in front of the chest, clear of the hat.
//   ?bad=gap: the prop hangs 8 cm under the hand: tools/stagecheck.mjs must fail 'hand-gap' (the control of this fixture)
// Filmed only through tools/cast_round.py (prop-sheets, measure-prop), which puts this film into episodes/ex-cast-grip for these two props and stamps their verdicts with it.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';
import { CAST_IN, CAST_OPEN, exOf } from './cast/cast_in.js';
import * as ST from './lib/staging.js';
import { TILT, gripAt, hatHand } from './props/in_hats.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d, col, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: col, roughness: .8 })); m.name = name; m.castShadow = m.receiveShadow = true; return m; };
const LIFT = .08;   // the hat is lifted this far straight up off its stand before it travels: over every peg

// the stand of one crate, in the hat's own frame as it rests (origin = the grip): posts [x, z, top, radius] on a board whose top is `floor` (the hat's lowest point: it rests on the board), the crate under it
function stand(kind, floor) {
  const posts = [];
  if (kind === 'farmer') {
    const b = .369, c = Math.cos(TILT), s = Math.sin(TILT);
    const under = (rho, phi, y) => { const X = rho * Math.sin(phi) - b, Y = y - .006; return [X * c - Y * s, X * s + Y * c, rho * Math.cos(phi)]; };
    for (const phi of [-Math.PI / 2 - .34, -Math.PI / 2 + .34]) { const [x, , z] = under(b + .03, phi, 0), [, y] = under(b, phi, .016); posts.push([x, z, y + .012, .016]); }   // two low pegs in front of the low rim
    const pins = [];
    for (const sg of [-1, 1]) { const [x, y] = under(b - .009, 0, -.005), z = sg * (b + .044); posts.push([x, z, y + .062, .013]); pins.push([x, y - .0135, z, sg * (b - .022), .009]); }   // a tall post beside each side of the rim, its pin in under the brim: the brim comes straight down onto the pins
    return { posts, pins, floor, w: .6, d: .88, cx: -b * c, cz: 0 };
  }
  for (const z of [.1, .33]) { posts.push([-.175, z, floor + .03, .011]); posts.push([.145, z, floor + .115, .011]); }
  return { posts, floor, w: .4, d: .4, cx: -.015, cz: .215 };
}

export async function build(ctx) {
  const Q = ctx.Q, bad = Q.get('bad') || '', who = Q.get('who') || 'hero', propId = Q.get('prop') || 'farmer_hat', kind = propId === 'topi_cap' ? 'topi' : 'farmer', def = CAST_IN[who] || CAST_OPEN[who] || CAST[who];
  if (!def) throw new Error(`hat fixture: no character ${who}`);
  if (!['topi_cap', 'farmer_hat'].includes(propId)) throw new Error(`hat fixture: ${propId} is no hat of this film`);
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  kit.group.getObjectByName('outside').material.color.multiplyScalar(.4); ctx.post.P.bloom *= .2;   // the window right behind the heads: its glow spilled over dark hair as a white blob
  const at = (x, y, z) => kit.at(x, y, z), yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x);
  const a = R6.make(ctx, def), G = a.G;
  // the prop: its origin is the grip (the hand closes there), its stretch in the fist a part named 'handle'
  const inner = (await import(`./props/${propId}.js`)).build(ctx), prop = new THREE.Group(); inner.group.updateMatrixWorld(true); const low = new THREE.Box3().setFromObject(inner.group).min.y; inner.group.position.y = bad === 'gap' ? -.08 : 0; prop.add(inner.group); prop.name = propId.replace(/_/g, ' '); ctx.scene.add(prop);
  const p1 = at(1.2, 0, -.6), p2 = at(1.2, 0, .5), yaw = yawTo(p1, p2), camP0 = at(-2.2, 2.3, -.05), side = 'R';
  if (ST.camSide(p1, yaw, camP0) !== side) throw new Error('hat fixture: the hats are held in the right hand, on the camera side');
  // the palm when the hat stands on its stand, and where the prop's origin then is (lib/staging.js track sets it 1.5 cm out from the palm: down under a brim, toward the body beside the cap)
  const carryAt = here => gripAt(kind, R6, G, here, yaw), restPalm = here => carryAt(here).add(V(0, -LIFT, 0));
  const left = V(Math.sin(yaw), 0, -Math.cos(yaw)), out15 = kind === 'topi' ? left.clone().multiplyScalar(.015) : V(0, -.015, 0), restOrigin = here => restPalm(here).add(out15);
  const S0 = stand(kind, low);
  for (const [i, here] of [p1, p2].entries()) {
    const o = restOrigin(here), board = o.y + S0.floor, crate = box(S0.w - .08, board - .025 - at(0, 0, 0).y, S0.d - .06, i ? '#7b4f2b' : '#8a5a32', `crate ${i + 1}`);
    crate.position.set(o.x + S0.cx, at(0, 0, 0).y, o.z + S0.cz); ctx.scene.add(crate);
    const st = new THREE.Group(); st.name = `stand ${i + 1}`; const wood = '#b98a52', base = box(S0.w, .025, S0.d, wood, 'board'); base.position.set(o.x + S0.cx, board - .025, o.z + S0.cz); st.add(base);
    for (const [x, z, top, r] of S0.posts) { const h = o.y + top - board, peg = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: '#6e4a26', roughness: .75 })); peg.position.set(o.x + x, board, o.z + z); peg.castShadow = peg.receiveShadow = true; st.add(peg); }
    for (const [x, y, z0, z1, r] of S0.pins || []) { const len = Math.abs(z0 - z1), pin = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#6e4a26', roughness: .75 })); pin.position.set(o.x + x, o.y + y, o.z + (z0 + z1) / 2); pin.castShadow = pin.receiveShadow = true; st.add(pin); }
    ctx.scene.add(st);
  }
  const keys = [{ t: 0, rest: at(1.2, 0, -.6), yaw: 0 }, { t: 1.1, hand: [a, side] }, { t: 4.0, rest: at(1.2, 0, .5), yaw: 0 }];
  const trk = ST.track(ctx, prop, keys, { skip: m => /^figure/.test(m.name), grip: 'handle' });
  trk.keys[0].at = restOrigin(p1); trk.keys[2].at = restOrigin(p2); trk.update(0);   // on the stands, at the height the hand carries them (track would drop them onto what lies under the grip)
  const st = def.stride || .8, dist = p2.clone().sub(p1).length(), T0 = 1.85, T1 = T0 + 1.45;
  const path = s => p1.clone().lerp(p2, s / dist).toArray();
  // the cap reaches forward of the hand: the camera pans on for it, so that it stands inside the frame
  const camAt = t => { const z = THREE.MathUtils.lerp(-.2, kind === 'topi' ? .48 : .2, ss(seg(t, 1.6, 3.5))); return [...at(-2.2 + t * .01, 2.3, z - .05).toArray(), ...at(1.15, .8, z).toArray(), 52]; };
  const bow = S => { if (!def.bow) return S; const F = V(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V(0, 1, 0).cross(F); for (const [k, sg] of [['L', 1], ['R', -1]]) S.feet[k].pole = Lv.clone().multiplyScalar(sg * def.bow * 1.6).addScaledVector(F, .35); return S; };
  const FWD = V(Math.cos(yaw), 0, Math.sin(yaw)), near = { chest: [.24, .17, -.24], kind: 'fist' };   // near: the free hand in front of the chest, well over the hat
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
      const grip = p => hatHand(kind, p, yaw), off = (p, back, up) => grip(p.clone().addScaledVector(FWD, -back).add(V(0, up, 0)));
      let hand, holds = false, look = null;
      if (t < 1.1) {   // from in front of the chest over the stretch of rim, down onto it
        const p = restPalm(p1); look = p; hand = t < .8 ? { mix: [near, off(p, .06, .17), ss(seg(t, .45, .8))] } : t < .95 ? { mix: [off(p, .06, .17), off(p, .03, .08), ss(seg(t, .8, .95))] } : off(p, .03 * (1 - ss(seg(t, .95, 1.08))), .08 * (1 - ss(seg(t, .95, 1.08)))); }
      else if (t < 4.0) {   // straight up off the stand, carried, straight down onto the other one
        const up = ss(seg(t, 1.15, 1.6)) * (1 - ss(seg(t, 3.45, 3.92))); hand = grip(carryAt(t < 1.85 ? p1 : t > 3.3 ? p2 : V(...here)).add(V(0, -LIFT * (1 - up), 0))); holds = true; if (t < 1.3 || t > 3.45) look = t < 1.3 ? restPalm(p1) : restPalm(p2); }
      else {   // the hand lifts off the rim and comes back in front of the chest, where it stays
        const p = restPalm(p2); hand = t < 4.25 ? off(p, .05 * ss(seg(t, 4.02, 4.22)), .11 * ss(seg(t, 4.02, 4.22))) : { mix: [off(p, .05, .11), near, ss(seg(t, 4.25, 4.65))] }; if (t < 4.3) look = p; }
      S = A.over(S, { hands: { [side]: { mix: [null, hand, 1] } }, holds, hand: side, vessel: 0, ...(look ? { lookAt: look.clone().add(V(0, .7, 0)) } : {}) });
      if (t > 2.2 && (kind === 'farmer' || t < 5.6)) { const o = 'L', w = ss(seg(t, 2.2, 2.7)) * (kind === 'farmer' ? 1 : 1 - ss(seg(t, 5.0, 5.6))), behind = { a: [-.14, .2, -.98] };   // the idle hand stays behind the body, clear of the prop; by the big hat it then comes up to the chest: hanging, it shows over the brim as if it held it
        S = { ...S, hands: { ...S.hands, [o]: { mix: [(S.hands && S.hands[o]) || A.REST, kind === 'farmer' ? { mix: [behind, near, ss(seg(t, 4.9, 5.5))] } : behind, w] } } }; }
      S.E = R6.expr({ ...exOf(def, t > 4.4 ? 'smile' : 'calm', R6.EX), blink: R6.blink(t, 3) });
      a.draw(S, { t }); trk.update(t);
    },
  };
}
