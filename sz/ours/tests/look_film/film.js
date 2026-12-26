// film.js: THE LOOK FILM (Cons & Coins tests, not a Short). One proven action (lib/handover.js: A lifts a prop by its handle off crate 1, passes it to B, B sets it down on
// crate 2) filmed by a LOOK PLAN: look/plan.json chooses the place with its light, the camera move, the framing and lens, the body language and the pacing (lib/look.js).
// sz/ours/tests/look_film.sh runs every option of sz/ours/look_library.json through it with tools/stagecheck.mjs --strict: an option that does not pass is not in the library.
// A plan whose staging is not the handover plays lib/stagings.js instead: another number of people, another action, the same looks. scene.json is lib/scene.json (part of the film's hash).
// The five 1f4 test scenes (tests/look_scenes/) are this film with their own cast, prop, lines and plan: scene.json { cast: [a, b], prop, mirror }.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place as setCam, seg, ss, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';
import * as ST from './lib/staging.js';
import * as LOOK from './lib/look.js';
import { stage } from './lib/stagings.js';
import { handover, crateY, CRATES, BEATS } from './lib/handover.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
const mesh = (g, m, name, y = 0) => { const q = new THREE.Mesh(g, m); q.name = name; q.position.y = y; q.castShadow = q.receiveShadow = true; return q; };
const crate = (name, col, dark, h = .62) => { const g = new THREE.Group(); g.name = name; g.add(mesh(new THREE.BoxGeometry(.4, h, .38).translate(0, h / 2, 0), mat(col), name));
  for (const y of [.1, h - .1]) g.add(mesh(new THREE.BoxGeometry(.42, .05, .4), mat(dark), name, y)); return g; };
// props whose origin is the top of their handle (the grip). handle = half a ring a fist closes round
// and, where the body lies lower, two posts that stand on it (foot = the height they reach)
const bail = (r, y, col, foot) => { const m = mat(col, { metalness: .5, roughness: .5 }), h = mesh(new THREE.TorusGeometry(r, .009, 8, 22, Math.PI), m, 'handle', y);
  if (foot != null) for (const x of [-r, r]) h.add(mesh(new THREE.CylinderGeometry(.009, .009, y - foot, 8).translate(x, (foot - y) / 2, 0), m, 'handle')); return h; };
const PROPS = {
  async lamp(ctx) { const M = await import('./props/br_handlamp.js'), g = new THREE.Group(); g.add(M.build(ctx).group); return g; },
  async bucket() { const g = new THREE.Group(), tin = mat('#8f9aa3', { metalness: .6, roughness: .45, side: THREE.DoubleSide });
    g.add(mesh(new THREE.CylinderGeometry(.125, .1, .25, 24, 1, true), tin, 'bucket', -.27), mesh(new THREE.CircleGeometry(.1, 24).rotateX(-Math.PI / 2), tin, 'bucket', -.394), mesh(new THREE.TorusGeometry(.125, .007, 6, 28).rotateX(Math.PI / 2), tin, 'bucket', -.145), bail(.125, -.134, '#3a3a3a')); return g; },
  async cashbox() { const g = new THREE.Group(), red = mat('#9c2f24', { metalness: .35, roughness: .42 }), br = mat('#c8a04a', { metalness: .8, roughness: .35 });
    g.add(mesh(new THREE.BoxGeometry(.28, .17, .19), red, 'cash box', -.25), mesh(new THREE.BoxGeometry(.29, .018, .2), mat('#6d1e17', { metalness: .35, roughness: .5 }), 'cash box', -.207), mesh(new THREE.BoxGeometry(.05, .055, .012), br, 'cash box', -.235), bail(.115, -.124, '#2c2c30', -.2));
    g.children[2].position.z = .1; return g; },
  async basket() { const g = new THREE.Group(), w = mat('#b98a4c', { roughness: .95 }), d = mat('#8c6431', { roughness: .95 });
    for (let i = 0; i < 6; i++) g.add(mesh(new THREE.TorusGeometry(.105 + .006 * i, .014, 8, 28).rotateX(Math.PI / 2), i % 2 ? w : d, 'basket', -.37 + .034 * i)); g.add(mesh(new THREE.CylinderGeometry(.105, .1, .02, 24), d, 'basket', -.376));
    g.add(bail(.135, -.144, '#8c6431', -.21)); return g; },
  async kettle() { const g = new THREE.Group(), c = mat('#b5652e', { metalness: .75, roughness: .3 });
    g.add(mesh(new THREE.SphereGeometry(.125, 28, 18).scale(1, .78, 1), c, 'kettle', -.29), mesh(new THREE.CylinderGeometry(.045, .055, .03, 20), c, 'kettle', -.19), mesh(new THREE.SphereGeometry(.014, 12, 8), mat('#2a1d16'), 'kettle', -.168), mesh(new THREE.CylinderGeometry(.082, .1, .036, 24), c, 'kettle', -.373));
    const sp = mesh(new THREE.CylinderGeometry(.014, .026, .13, 14).rotateZ(-.95), c, 'kettle', -.262); const turn = new THREE.Group(); turn.name = 'kettle'; sp.position.x = .135; turn.add(sp); turn.rotation.y = -1; g.add(turn, bail(.11, -.119, '#2a1d16', -.26)); return g; },      // the spout is off the line between the two people: a hand comes from there
};
const NAME = { lamp: 'hand lamp', bucket: 'bucket', cashbox: 'cash box', basket: 'basket', kettle: 'kettle' };

// inverse of the film's clock: action time → film time
const inverse = (tau, dur) => v => { let lo = 0, hi = dur; for (let i = 0; i < 40; i++) { const q = (lo + hi) / 2; tau(q) < v ? lo = q : hi = q; } return hi; };

async function staged(ctx, P, W, sc) {
  const S = await stage(ctx, W, P, sc), dur = L.DUR, tau = LOOK.clock(P, dur, S.beats), inv = inverse(tau, dur);
  const camAt = LOOK.camera(P, W, { dur, centre: S.centre, wide: S.wide, follow: t => S.follow(tau(t)) }), FT = focusTrack([[0, t => S.focus(tau(t))]], 'wide'), air = LOOK.finish(ctx, P, W, camAt, S.centre), seen = l => t => l(t).map(s => ({ ...s, key: s.key && t >= camAt.lands }));
  return {
    dur, camAt, cuts: [], noDof: [], staging: { establish: Math.max(1.5, camAt.lands + .4), ...S.staging(inv) }, plan: P,
    update(ts, tc) { setCam(ctx, camAt(ts)); W.update(tc); air.update(tc); S.update(tau(tc), tc); focus(ctx, FT, tc, camAt(tc)); },
    subjects(t) { this.update(t, t); return seen(x => S.subjects(tau(x)))(t); },     // no key figure while the camera is still on its way to the people
    contacts(t) { this.update(t, t); return S.contacts(tau(t)); },
    holds: t => S.holds(tau(t)),      // which person has the thing (the look probe counts how often it changes hands)
    ground: W.at(0, 0, 0).y,
  };
}

export async function build(ctx) {
  const P = await LOOK.plan(ctx), sc = await (await fetch(new URL('./lib/scene.json', document.baseURI))).json().catch(() => ({}));
  const W = await LOOK.place(ctx, P.light.p); if (P.staging && P.staging.id !== 'handover') return staged(ctx, P, W, sc);
  const mir = !!sc.mirror, dur = L.DUR, T = L.T;
  const [ca, cb] = sc.cast || ['hero', 'fireman'], civ = sc.civil ? (await import('./cast/costumes_civil.js')) : {}, pickC = k => CAST[k] || (civ.CIVIL || civ.default || {})[k];
  const a = R6.make(ctx, pickC(ca)), b = R6.make(ctx, pickC(cb));
  const c1 = crate('crate 1', '#8a5a32', '#5e3a1c', crateY(a.G)), c2 = crate('crate 2', '#7b4f2b', '#54341a', crateY(b.G)), m = mir ? -1 : 1;
  [c1, c2].forEach((c, i) => c.position.copy(W.at(CRATES[i][0], 0, CRATES[i][1] * m))); for (const c of [c1, c2]) { c.rotation.y = -W.yaw; ctx.scene.add(c); }
  const made = await PROPS[sc.prop || 'lamp'](ctx), prop = new THREE.Group(); prop.add(made); if ((sc.prop || 'lamp') !== 'lamp') made.rotation.y = Math.PI / 2;   // the bail runs from A to B, so two fists fit side by side on it
  prop.name = NAME[sc.prop || 'lamp']; ctx.scene.add(prop); ctx.scene.updateMatrixWorld(true);
  // Only the five directed scenes opt in. The library proof and live scripts use the original two-shot.
  const detail = sc.detail && (await import('./detail.js')).direct(sc, made, c1, c2, R6);
  const B = LOOK.body(P), H = handover(ctx, W, { a, b, prop, mirror: mir, idle: B.idle }),
    beats = Object.values(BEATS);
  const tau = LOOK.clock(P, dur, beats), inv = inverse(tau, dur);
  const wide = LOOK.camera(P, W, { dur, mirror: mir }), tPass = inv(BEATS.pass), tDown = inv(BEATS.down), tLift = inv(BEATS.lift);
  // A second unit can photograph the actual set-down from the same clock, without cutting the master.
  const insert = detail && sc.insert === true ? detail.insert(W, m, H.spots.crate2, crateY(b.G), tDown) : null;
  const camAt = insert ? insert.camAt : detail && sc.compareWide !== true ? t => detail.camera(wide(t), t / dur, W, m) : wide;
  const FT = insert ? focusTrack([[0, insert.target]], 'close') : focusTrack([[0, () => prop.getWorldPosition(new THREE.Vector3())], [Math.max(.1, inv(1.6)), () => a.J ? a.J.Hc : H.spots.A, { pull: .5 }], [tPass, () => b.J ? b.J.Hc : H.spots.B, { pull: .5 }],
    ...(detail ? [[tDown - .18, () => prop.getWorldPosition(new THREE.Vector3()), { pull: .38 }]] : [])]);
  const air = LOOK.finish(ctx, P, W, camAt);
  const free = { wait: [.15, inv(H.free.b[1])], after: [inv(H.free.a[0]) + .1, dur + .6] }, other = s => s === 'L' ? 'R' : 'L';
  const api = {
    dur, camAt, cuts: [], noDof: [], staging: { establish: Math.max(1.5, (camAt.lands || 0) + .4) }, plan: P,
    update(ts, tc) {
      const t = tc, u = tau(t); setCam(ctx, camAt(ts)); W.update(t); air.update(t);
      let { SA, SB } = H.pose(u, t, { base: B.base });
      if (u < H.free.b[1]) SB = B.gesture('wait', SB, t, free.wait, { side: H.sides.b, target: prop.getWorldPosition(new THREE.Vector3()) });
      if (u >= H.free.a[0]) SA = B.gesture('after', SA, t, free.after, { side: H.sides.a, target: prop.getWorldPosition(new THREE.Vector3()) });
      const eye = prop.getWorldPosition(new THREE.Vector3()), fa = B.face('a', u), fb = B.face('b', u);
      SA = { ...SA, E: { ...fa.E, ...(SA.E || {}) }, lookAt: SA.lookAt || (u < 1.7 ? eye : b.J ? b.J.Hc : null) };
      SB = { ...SB, E: { ...fb.E, ...(SB.E || {}) }, lookAt: SB.lookAt || (u < 1.9 && a.J ? a.J.Hc : u < 5 ? eye : a.J ? a.J.Hc : null) };
      if (detail) detail.act(SA, SB, t - tDown, eye, t - tLift);
      a.draw(SA, { t }); b.draw(SB, { t }); H.after(u);
      focus(ctx, FT, tc, camAt(tc));
    },
    subjects(t) { this.update(t, t); const s = (p, pos, key) => ({ name: p.def.name, head: p.J.Hc.toArray(), feet: pos.toArray(), key, face: p.J.F.toArray() });
      const on = t >= (camAt.lands || 0); return [s(a, H.spots.A, on && t < tPass), s(b, H.spots.B, on && t >= tPass)]; },
    contacts(t) { this.update(t, t); return H.contacts(tau(t)); },
    holds: t => t < tPass ? 0 : 1, ground: W.at(0, 0, 0).y,
  };
  return api;
}
