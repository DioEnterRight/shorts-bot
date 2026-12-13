// film.js: STAGING FIXTURE (Cons & Coins tests, not a Short). 6 s in the pack's kitchen: A takes a parcel off a crate, hands it to B, B puts it down on a second crate and
// sits down on a stool. Done with sz/ours/lib/staging.js, it passes tools/stagecheck.mjs. ?bad=<mode> plants exactly one staging mistake, which the check must find:
//   pop (a cup appears in view) · cutpop (a cup appears across a same-place cut) · reveal (C stands out of frame, first seen after a cut) · sit (B sits on nothing)
//   float (A rises off the floor) · selfmove (the parcel slides on its own) · floating (the parcel is put down 0.4 m above the crate) · through (B walks through the window wall)
//   teleport (A jumps 1 m between two frames)
// Run: sz/ours/tests/stage_fixture.sh (copies this film into episodes/stage-fixture and runs every mode).
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST } from './cast/costumes.js';
import { stool } from './props/guard_post.js';
import * as ST from './lib/staging.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d, col, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), new THREE.MeshStandardMaterial({ color: col, roughness: .8 })); m.name = name; m.castShadow = m.receiveShadow = true; return m; };

// ?scene=van: a mail sack is thrown out of the mail van's doorway onto the ground (declared free). With the door open it passes the doorway;
// with ?bad=closed the door stays shut and the sack goes through it: the check must fail 'through' (the owner's "there was no open door").
async function vanScene(ctx, bad) {
  const MV = await import('./props/mail_van.js'), TR = await import('./props/train.js');
  const van = await MV.build(ctx, { parent: ctx.scene, sacks: 12 }); van.group.position.set(0, L.RAIL_TOP, 0); TR.track(ctx, { x0: -14, x1: 14, ballast: true });
  const ground = new THREE.Mesh(new THREE.BoxGeometry(60, .2, 60).translate(0, -.1, 0), new THREE.MeshStandardMaterial({ color: '#6f8a4a', roughness: .95 })); ground.name = 'ground'; ground.receiveShadow = true; ctx.scene.add(ground);
  ctx.setState && ctx.setState('summer', false, true);
  van.group.updateMatrixWorld(true);
  const sack = van.sacks[8], W = v => van.group.localToWorld(v.clone());
  const start = sack.getWorldPosition(new THREE.Vector3()), door = W(van.anchors.doorSill).add(new THREE.Vector3(0, .55, .05)), land = W(van.anchors.doorSill).add(new THREE.Vector3(.3, 0, 1.6)).setY(0);
  const camAt = t => [ ...W(new THREE.Vector3(1.2 - t * .15, 1.6, 7.5)).toArray(), ...W(new THREE.Vector3(1.2, 1.4, 1)).toArray(), 46 ];
  return { dur: L.DUR, camAt, cuts: [], noDof: [], staging: { establish: 1.5, free: [{ match: 'mail sack 9', t0: 2.0, t1: 3.4, why: 'fixture: thrown out of the doorway' }] },
    update(ts, tc) { const t = tc; place(ctx, camAt(ts)); van.set({ door: bad === 'closed' ? 0 : ss(seg(t, .4, 1.4)) });
      const up = start.clone().add(new THREE.Vector3(0, .75, 0)), u = seg(t, 2.0, 3.2);   // lifted clear of the other sacks, then out through the doorway
      const p = u < .25 ? start.clone().lerp(up, ss(u / .25)) : u < .5 ? up.clone().lerp(door, ss((u - .25) / .25)) : door.clone().lerp(land, (u - .5) * 2).add(new THREE.Vector3(0, .6 * Math.sin(Math.PI * (u - .5) * 2), 0));
      ST.setWorld(sack, u <= 0 ? start : u >= 1 ? land : p); } };
}

export async function build(ctx) {
  const bad = ctx.Q.get('bad') || '';
  if (ctx.Q.get('scene') === 'van') return vanScene(ctx, bad);
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x);
  // set pieces: two crates, a stool, the parcel, a cup (only for pop / cutpop)
  const crate1 = box(.5, .62, .5, '#8a5a32', 'crate 1'), crate2 = box(.5, .62, .5, '#7b4f2b', 'crate 2');
  crate1.position.copy(at(1.45, 0, -.85)); crate2.position.copy(at(1.0, 0, .75)); ctx.scene.add(crate1, crate2);
  const st = stool(ctx); ST.named(st.group, 'stool'); st.group.position.copy(at(1.85, 0, .2)); if (bad !== 'sit') ctx.scene.add(st.group);
  const parcel = box(.34, .22, .26, '#c9a46a', 'parcel'); ctx.scene.add(parcel);
  const cup = box(.12, .14, .12, '#2a6fb0', 'cup'); ctx.scene.add(cup); cup.visible = false;
  const a = R6.make(ctx, CAST.hero), b = R6.make(ctx, CAST.fireman), c = bad === 'reveal' ? R6.make(ctx, CAST.stoker) : null;
  const pA = at(1.0, 0, -.4), pB = at(1.6, 0, .2), pC = at(-2.0, 0, -1.4);
  const mid = pA.clone().lerp(pB, .5).add(V(0, 1.0, 0));
  // the parcel's life: on crate 1 → A's right hand (1.1 s) → B's right hand (3.0 s) → on crate 2 (4.5 s)
  const keys = [{ t: 0, rest: at(1.45, .62, -.85) }, { t: 1.1, hand: [a, 'R'] }, { t: 3.0, hand: [b, 'R'] }, { t: 4.5, rest: at(1.0, .62, .75) }];
  const trk = ST.track(ctx, parcel, keys, { skip: m => /^figure/.test(m.name) });
  const camMain = [...at(-2.6, 1.25, .1).toArray(), ...at(1.2, .7, .05).toArray(), 52];
  const camRev = [...at(2.9, 1.6, .3).toArray(), ...at(-1.4, .8, -.7).toArray(), 56];
  const cutT = 3.5, useCut = bad === 'reveal' || bad === 'cutpop';
  const camAt = t => { const c0 = useCut && t >= cutT ? camRev : camMain, k = useCut && t >= cutT ? (t - cutT) * .02 : t * .015;   // slow drift
    return [c0[0] - k, c0[1], c0[2], c0[3], c0[4], c0[5], c0[6]]; };
  const sitAt = bad === 'sit' ? null : st.group;
  return {
    dur: L.DUR, camAt, cuts: useCut ? [{ t: cutT, why: 'fixture: reverse angle in the same room (no time jump)' }] : [], noDof: [],
    staging: { establish: 1.5 },
    update(ts, tc) { const t = tc; place(ctx, camAt(ts)); ctx.setFocus && ctx.setFocus(4, { max: 0 });
      // A: takes the parcel (0.7–1.5 s, closes the hand at 1.1), holds it, gives it to B (2.6–3.4 s, lets go at 3.0)
      let pa = pA.clone(); if (bad === 'teleport' && t >= 2.0) pa.add(V(0, 0, 1.0));
      if (bad === 'float') pa.add(V(0, .5 * ss(seg(t, 1.6, 2.1)) * (1 - ss(seg(t, 2.9, 3.3))), 0));
      const yA = yawTo(pA, crate1.position) + (yawTo(pA, pB) - yawTo(pA, crate1.position)) * ss(seg(t, 1.6, 2.4));   // turns from the crate to B over 0.8 s
      let SA = R6.stand(a.G, pa.toArray(), yA, t, { seed: 1 });
      const r1 = trk.reach(Math.min(t, 1.05)) || at(1.45, .72, -.85);
      if (t < 1.5) SA = A.over(SA, A.take(seg(t, .7, 1.5), { to: at(1.45, .72, -.85), side: 'R' }));
      else if (t < 2.6) SA = A.over(SA, A.hold({ side: 'R' }));
      else SA = A.over(SA, A.give(seg(t, 2.6, 3.4), { to: mid, side: 'R' }));
      a.draw(SA, { t });
      // B: takes the parcel from A (2.6–3.4 s), holds it, puts it on crate 2 (4.1–4.9 s, lets go at 4.5), sits on the stool (5.0–5.6 s)
      let pb = pB.clone(); if (bad === 'through') pb = pB.clone().lerp(at(4.4, 0, .2), ss(seg(t, .4, 2.2)));
      const yB = yawTo(pB, at(-2.6, 0, .1));
      let SB = R6.stand(b.G, pb.toArray(), yB, t, { seed: 2 });
      if (t >= 2.6 && t < 3.4) SB = A.over(SB, A.take(seg(t, 2.6, 3.4), { to: mid, side: 'R' }));
      else if (t >= 3.4 && t < 4.1) SB = A.over(SB, A.hold({ side: 'R' }));
      else if (t >= 4.1 && t < 4.9) SB = A.over(SB, A.give(seg(t, 4.1, 4.9), { to: at(1.0, .72, .75), side: 'R' }));
      if (t >= 5.0) { const sit = bad === 'sit' ? R6.sit(b.G, pB.toArray(), yB, .46) : ST.sitOn(b.G, sitAt, yB, { groundY: pB.y }); SB = R6.mixS(SB, sit, ss(seg(t, 5.0, 5.6))); }
      b.draw(SB, { t });
      if (c) c.draw(R6.stand(c.G, pC.toArray(), yawTo(pC, pB), t, { seed: 3 }), { t });
      trk.update(t);
      if (bad === 'selfmove' && t > 1.9 && t < 3.2) parcel.position.copy(at(1.45, .62, -.85).lerp(at(1.0, .62, .75), ss(seg(t, 2.0, 3.0))).setY(at(0, .62, 0).y));
      if (bad === 'floating' && t >= 4.5) parcel.position.y += .4;
      cup.position.copy(at(.3, 0, -.25)); cup.visible = (bad === 'pop' && t >= 2.0) || (bad === 'cutpop' && t >= cutT);
    },
  };
}
