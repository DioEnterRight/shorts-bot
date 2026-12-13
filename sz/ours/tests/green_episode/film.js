// film.js: GREEN TEST EPISODE (Cons & Coins tests, not a Short). 8 s in the pack's kitchen, built to every rule with sz/ours/lib/staging.js:
// the clerk (hero) lifts a parcel off crate 1, hands it to the fireman, who sets it on crate 2 and sits down on a stool. One continuous camera
// (a push-in, then a slow arc), a focus track, subjects(t) and contacts(t) for tools/framecheck.mjs. sz_rules.py must pass it through the animatic stage.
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

export async function build(ctx) {
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x), T = L.T;
  const camP = at(-3.4, 1.25, .2);
  const c1 = crate('crate 1', '#8a5a32'), c2 = crate('crate 2', '#7b4f2b'); c1.position.copy(at(.6, 0, -.95)); c2.position.copy(at(.05, 0, .05)); ctx.scene.add(c1, c2);
  const st = stool(ctx); ST.named(st.group, 'stool'); st.group.position.copy(at(.85, 0, .75)); ctx.scene.add(st.group);
  const parcel = new THREE.Mesh(new THREE.BoxGeometry(.34, .22, .26).translate(0, .11, 0), crateM('#c9a46a')); parcel.name = 'parcel'; parcel.castShadow = true; ctx.scene.add(parcel);
  const a = R6.make(ctx, CAST.hero), b = R6.make(ctx, CAST.fireman);
  const pA = at(1.05, 0, -.5), pB = at(.5, 0, .45);
  const yA0 = yawTo(pA, at(.6, 0, -.95)), yA1 = yawTo(pA, pB), yB = yawTo(pB, camP) + .2;
  const mid = pA.clone().lerp(pB, .5).add(V(0, 1.0, 0));
  const trk = ST.track(ctx, parcel, [{ t: 0, rest: at(.6, .62, -.95) }, { t: 1.1, hand: [a, 'R'] }, { t: 3.2, hand: [b, 'R'] }, { t: 4.9, rest: at(.05, .62, .05) }], { skip: m => /^figure/.test(m.name) });
  // one continuous camera: a push-in in the first second, then a slow arc to the right while drifting in
  const C = (x, y, z, tx, ty, tz, f) => [...at(x, y, z).toArray(), ...at(tx, ty, tz).toArray(), f];
  const camAt = spline([[0, ...C(-4.0, 1.35, -.3, 1.0, .9, -.4, 50)], [1.0, ...C(-3.25, 1.3, -.3, 1.0, .9, -.35, 49)], [3.0, ...C(-3.15, 1.3, -.1, .8, .85, -.05, 49)],
    [5.0, ...C(-3.1, 1.25, .25, .5, .8, .3, 48)], [8.0, ...C(-2.75, 1.6, 2.0, .6, .65, .6, 46)]], true);   // push-in, then an arc to the right and a small rise
  const FT = focusTrack([[0, () => a.J ? a.J.Hc : pA], [2.6, () => b.J ? b.J.Hc : pB, { pull: .5 }], [4.4, () => c2.position.clone().add(V(0, .7, 0)), { pull: .4 }], [5.9, () => b.J ? b.J.Hc : pB, { pull: .4 }]]);
  let SA = null, SB = null;
  const api = {
    dur: L.DUR, camAt, cuts: [], noDof: [],
    staging: { establish: 1.5 },
    update(ts, tc) { const t = tc; place(ctx, camAt(ts));
      // the clerk: reaches for the parcel (0.6–1.6 s, closes the hand at 1.1), holds it, gives it to the fireman (2.8–3.6 s, lets go at 3.2), then watches
      const yA = yA0 + (yA1 - yA0) * ss(seg(t, 2.4, 2.9));
      SA = R6.stand(a.G, pA.toArray(), yA, t, { seed: 1 });
      if (t < 1.6) SA = A.over(SA, A.take(seg(t, .6, 1.6), { to: at(.55, .72, -.65), side: 'R' }));
      else if (t < 2.8) SA = A.over(SA, A.hold({ side: 'R' }));
      else SA = A.over(SA, A.give(seg(t, 2.8, 3.6), { to: mid, side: 'R' }));
      a.draw({ ...SA, lookAt: t < 1.7 ? at(.6, .7, -.95).toArray() : t < 4 ? parcel.getWorldPosition(V()).toArray() : b.J ? b.J.Hc.toArray() : null }, { t });
      // the fireman: takes it (2.8–3.6 s), holds it, puts it on crate 2 (4.5–5.3 s, lets go at 4.9), sits down on the stool (6.0–6.6 s)
      SB = R6.stand(b.G, pB.toArray(), yB, t, { seed: 2 });
      if (t >= 2.8 && t < 3.6) SB = A.over(SB, A.take(seg(t, 2.8, 3.6), { to: mid, side: 'R' }));
      else if (t >= 3.6 && t < 4.5) SB = A.over(SB, A.hold({ side: 'R' }));
      else if (t >= 4.5 && t < 5.3) SB = A.over(SB, A.give(seg(t, 4.5, 5.3), { to: at(.05, .72, .05), side: 'R' }));
      if (t >= 6.0) SB = ST.sitDown(b.G, SB, st.group, yB, seg(t, 6.0, 6.8), { groundY: pB.y });
      b.draw(SB, { t });
      trk.update(t);
      focus(ctx, FT, tc, camAt(tc));
    },
    // framecheck (pack tools/framecheck.mjs): who plays the verb of each sentence
    subjects(t) { this.update(t, t); const s = (p, pos, key) => ({ name: p.def.name, head: p.J.Hc.toArray(), feet: pos.toArray(), key, face: p.J.F.toArray() });
      return [s(a, pA, t < T(L.LINE(2))), s(b, pB, t >= T(L.LINE(2)))]; },
    contacts(t) { this.update(t, t); const o = []; const pc = parcel.getWorldPosition(V());
      if (t > 1.2 && t < 3.0) o.push({ name: 'clerk R ↔ parcel', a: a.J.paR, b: pc, max: .2 }); if (t > 3.4 && t < 4.5) o.push({ name: 'fireman R ↔ parcel', a: b.J.paR, b: pc, max: .2 }); return o; },
  };
  return api;
}
