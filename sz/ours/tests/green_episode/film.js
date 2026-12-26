// film.js: GREEN TEST EPISODE (Cons & Coins tests, not a Short). 8 s in the pack's kitchen, built to every rule with sz/ours/lib/staging.js:
// the lumberjack (hero: toque and plaid coat, the costume says lumberjack) lifts a parcel off crate 1, hands it to the nurse, who sets it on crate 2 and sits down on a stool; the clerk nods. One continuous camera
// (a push-in, then a slow arc), a focus track, subjects(t) and contacts(t) for tools/framecheck.mjs. sz_rules.py must pass it through the animatic stage.
// Staging rules it shows (sz/ours/CONTINUITY.md): the two stand side by side across the frame, so the handoff reads; the parcel is held the way a
// person holds a box: both hands on its sides near the bottom edge (ST.track grip 'sides', the pack's crate grip), the parcel moving on its own path
// and driving the hands (lifted to the chest, held out between them, set down and let go), never a hand inside it or pressed on a face.
// Run: bash sz/ours/tests/green_episode.sh
import * as THREE from 'three';
import * as L from './core/layout.js';
import { spline, place, seg, ss, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';
import { stool } from './props/guard_post.js';
import * as ST from './lib/staging.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const crateM = col => new THREE.MeshStandardMaterial({ color: col, roughness: .8 });
const crate = (name, col) => { const g = new THREE.Group(); g.name = name; const m = new THREE.Mesh(new THREE.BoxGeometry(.5, .62, .5).translate(0, .31, 0), crateM(col)); m.castShadow = m.receiveShadow = true; g.add(m);
  for (const y of [.1, .52]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.52, .05, .52).translate(0, y, 0), crateM('#5e3a1c')); b.castShadow = true; g.add(b); } return g; };
const turn = (y0, y1, u) => y0 + ((((y1 - y0 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * u;   // the short way round

export async function build(ctx) {
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x), T = L.T;
  // the lumberjack (left) and the nurse (right) side by side; crate 1 in front of him, crate 2 between them toward the camera, the stool right behind
  // the nurse, clear of crate 2 in the camera's view (a stool hidden behind a crate does not prove "sat down on the stool")
  const pA = at(1.0, 0, -.55), pB = at(1.0, 0, .35);
  const c1 = crate('crate 1', '#8a5a32'), c2 = crate('crate 2', '#7b4f2b'); c1.position.copy(at(.44, 0, -.65)); const nearface = ctx.Q && ctx.Q.get('bad') === 'nearface';   // the 1f3 test of stagecheck 'hand-on-near-face': crate 2 where it was, the nurse sets the parcel down in profile
  c2.position.copy(nearface ? at(.66, 0, 0) : at(.52, 0, .38)); ctx.scene.add(c1, c2);
  const st = stool(ctx); ST.named(st.group, 'stool'); st.group.position.copy(at(1.28, 0, .66)); ctx.scene.add(st.group);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(.34, .22, .26).translate(0, .11, 0), crateM('#c9a46a')); parcel.name = 'parcel'; parcel.castShadow = true; ctx.scene.add(parcel);
  const a = R6.make(ctx, CAST.hero), b = R6.make(ctx, CAST.nurse);
  // one continuous camera (from the right of the line to the window: looking along the sun, its glint on the glossy floor read as a white glare blob at 0.5-3 s, MISTAKES SZ43): a push-in in the first second, then a slow arc to the right and a small rise (the stool comes into view)
  const C = (x, y, z, tx, ty, tz, f) => [...at(x, y, z).toArray(), ...at(tx, ty, tz).toArray(), f];
  const camAt = spline([[0, ...C(-4.0, 1.4, .35, 1.0, .95, -.2, 44)], [1.0, ...C(-3.05, 1.4, .3, 1.0, .92, -.2, 44)], [2.6, ...C(-2.8, 1.42, .4, 1.0, .9, -.15, 44)],
    [4.5, ...C(-3.3, 1.45, .55, 1.0, .88, -.05, 44)], [8.0, ...C(-4.35, 1.6, 1.05, 1.0, .85, .1, 44)]], true);   // in on the clerk, then out and round to the right; both stay inside 10-90 %   // in on the clerk, then out and round to the right as the nurse takes over   // push-in, then arc right, rise and pull back: both stay in the frame
  // the handoff faces are turned half way to the camera (3/4, not profile): the rig draws costume fronts (apron, buttons) only on the front,
  // so a full profile makes them vanish and a turn back makes them pop in again
  const camP = V(...camAt(2).slice(0, 3)), yA2 = turn(yawTo(pA, pB), yawTo(pA, camP), .5), yB1 = turn(yawTo(pB, pA), yawTo(pB, camP), .5);
  const trk = ST.track(ctx, parcel, [{ t: 0, rest: at(.44, .62, -.65) }, { t: 1.1, by: a, across: 'short' }, { t: 3.2, by: b, across: 'long' }, nearface ? { t: 4.9, rest: at(.74, .62, .1) } : { t: 4.9, rest: at(.58, .62, .38), yaw: Math.PI / 2 }], { skip: m => /^figure/.test(m.name), grip: 'sides', reach: .8, release: .9, leave: [.3, .5] });
  const FT = focusTrack([[0, () => a.J ? a.J.Hc : pA], [2.6, () => b.J ? b.J.Hc : pB, { pull: .5 }], [4.4, () => c2.position.clone().add(V(0, .7, 0)), { pull: .4 }], [5.9, () => b.J ? b.J.Hc : pB, { pull: .4 }]]);
  // yaws: the clerk faces crate 1 (toward the camera), turns to the nurse for the handoff, back to the camera; the nurse faces the camera, turns to the clerk,
  // to crate 2, then back to the camera and sits (her front, with the apron, to the camera)
  const yA1 = yawTo(pA, c1.position), yAc = yawTo(pA, camP), yB0 = yawTo(pB, camP), yB2 = yawTo(pB, c2.position);
  let SA = null, SB = null;
  const api = {
    dur: L.DUR, camAt, cuts: [], noDof: [],
    staging: { establish: 1.5 },
    update(ts, tc) { const t = tc; place(ctx, camAt(ts));
      // the lumberjack: reaches for the parcel (from 0.5 s), lifts it at 1.1 s, turns to the nurse and holds it out (2.3–3.2 s), lets go once she holds it, nods
      const yA = t < 3.8 ? turn(yA1, yA2, ss(seg(t, 1.7, 2.5))) : turn(yA2, yAc, ss(seg(t, 4.2, 4.8)));
      SA = R6.stand(a.G, pA.toArray(), yA, t, { seed: 1 });
      if (t >= 5.2 && t < 6.2) SA = A.over(SA, A.nod(seg(t, 5.2, 6.2), { n: 2, amp: .34 }));   // he nods at the parcel set down
      // the nurse: takes it at 3.2 s, turns to crate 2 and sets it down (4.2–4.9 s), lets go, turns to the camera and sits on the stool (6.0–6.8 s)
      const yB = t < 3.7 ? turn(yB0, yB1, ss(seg(t, 2.3, 2.8))) : t < 5.4 ? turn(yB1, yB2, ss(seg(t, 3.7, 4.3))) : turn(yB2, yB0, ss(seg(t, 5.4, 6.0)));
      SB = R6.stand(b.G, pB.toArray(), yB, t, { seed: 2 });
      if (t >= 6.0) SB = ST.sitDown(b.G, SB, st.group, yB, seg(t, 6.0, 6.8), { groundY: pB.y });   // she turns back to the camera and sits down onto the stool right behind her
      const H = trk.pose(t, [[a, SA], [b, SB]]); SA = H.apply(a, SA); SB = H.apply(b, SB);   // the parcel moves; its holder's hands grip its sides
      a.draw({ ...SA, lookAt: t < 1.7 ? c1.position.clone().add(V(0, .7, 0)).toArray() : t < 5 ? parcel.getWorldPosition(V()).toArray() : b.J ? b.J.Hc.toArray() : null }, { t });
      b.draw({ ...SB, lookAt: t < 2.3 ? a.J?.Hc?.toArray() : t < 5.4 ? parcel.getWorldPosition(V()).toArray() : t < 6.9 ? null : a.J?.Hc?.toArray() }, { t });
      trk.update(t);
      focus(ctx, FT, tc, camAt(tc));
    },
    // framecheck (pack tools/framecheck.mjs): who plays the verb of each sentence
    subjects(t) { this.update(t, t); const s = (p, pos, key) => ({ name: p.def.name, head: p.J.Hc.toArray(), feet: pos.toArray(), key, face: p.J.F.toArray() });
      return [s(a, pA, t < T(L.LINE(2))), s(b, pB, t >= T(L.LINE(2)))]; },
    // hand ↔ its bar on the parcel's side while held (lib/staging.js track grip 'sides': 1 cm)
    contacts(t) { this.update(t, t); return trk.contacts(t); },
  };
  return api;
}
