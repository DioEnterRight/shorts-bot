// lib/handover.js (Cons & Coins, on the Segment Zero engine): the proven handover. A lifts a prop by its top handle off crate 1, passes it to B, B sets it down on crate 2,
// with the hand paths of the stage fixture's `lamp` mode (they pass stagecheck --strict and the blind judge's hand questions; tests/stage_fixture.sh lamp). It works for
// every prop whose origin is the top of a handle that one fist closes round (props/br_handlamp.js, a bucket, a cash box): build the prop so.
//   const H = handover(ctx, W, { a, b, prop, mirror, carry })     W = lib/look.js place() (local frame: camera on -x); mirror = A stands on the right
//   H.pose(tau, t, SA0?, SB0?) → { SA, SB }                       tau = time of the action (0-6 s, beats BEATS), t = film time (breathing); then draw both, then H.after(tau)
//   H.spots (A, B, crate 1, crate 2 in the world), H.free.a / .b = [tau0, tau1] spans when that person's hands are free
import * as THREE from 'three';
import { seg, ss } from '../core/cam.js';
import * as R6 from '../cast/figure.js';
import * as A from '../cast/acting.js';
import * as ST from './staging.js';

export const BEATS = { start: 0, reach: .6, lift: 1.1, offer: 2.6, pass: 3.0, down: 4.5, clear: 5.0, end: 6 };
const yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x);
const turn = (y0, y1, u) => y0 + ((((y1 - y0 + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * u;

// the shoulder and the hanging hand of a puppet over the floor (cast/figure.js proportions), and the crate it works at: never higher than its hanging hand (short legs: a lower crate, or the palm sinks into it)
export const shoulderY = G => (G.ankle ?? .06) + G.th + G.sh + G.TL - G.shDrop, handY = G => shoulderY(G) - G.ua - G.fa;
// the free hand: on the hip, the arm in the picture (hanging, the rig hides the arm behind the body, and a glove without an arm showed under the hem: live judge, 16 Dec)
export const HIP = { chest: [-.02, .21, -.42], kind: 'fist', palmB: [-.3, -1, 0], poleB: [-.35, 1, .1] };
export const CRATES = [[.6, -.29], [.7, .19]];      // x, z of crate 1 and 2: between the two people, not before them (there, they read as standing on the crates); place them before handover(): the prop's rest is found on them
export const crateY = G => Math.round(Math.min(.62, .62 + handY(G) - .61) * 100) / 100;
export function handover(ctx, W, { a, b, prop, mirror = false, h1 = crateY(a.G), h2 = crateY(b.G), camera = [-2.2, 2.3, .1], idle = HIP }) {
  const m = mirror ? -1 : 1, at = (x, y, z) => W.at(x, y, z * m), V = (x, y, z) => W.dir(x, y, z * m);
  const pA = at(1.2, 0, -.55), pB = at(1.2, 0, .45), c1 = at(CRATES[0][0], 0, CRATES[0][1]), c2 = at(CRATES[1][0], 0, CRATES[1][1]), mid = pA.clone().lerp(pB, .5).add(V(0, Math.min(1.0, .82 * Math.min(shoulderY(a.G), shoulderY(b.G))), 0));
  const cam = at(...camera), sA = ST.camSide(pA, yawTo(pA, pB), cam), sB = ST.camSide(pB, yawTo(pB, pA), cam), LH = { at: [.4, .14, -.27] };
  const yaw = { yaw: -W.yaw };   // the handle in the plane across the picture, along the line between A and B
  const trk = ST.track(ctx, prop, [{ t: 0, rest: at(.64, h1, -.29), ...yaw }, { t: 1.1, hand: [a, sA] }, { t: 3.0, hand: [b, sB] }, { t: 4.5, rest: at(.74, h2, .19), ...yaw }],
    { skip: q => /^figure/.test(q.name), grip: 'handle', reach: .8, release: .9, leave: [.3, .5] });
  const READY = { ...A.hold({ side: sB, at: [.2, .24, -.22] }).hands[sB].mix[1], kind: 'open', palmB: [0, -.3, -1] };   // an open hand held before the belly, waiting for the prop
  const yA = yawTo(pA, pB), yB0 = yawTo(pB, at(-2.6, 0, .1)), yB = yawTo(pB, pA);
  return {
    spots: { A: pA, B: pB, crate1: c1, crate2: c2, mid }, free: { a: [4.7, 6], b: [0, 1.5] }, sides: { a: sA, b: sB }, trk,
    pose(t, tf, o = {}) {
      const up = ss(seg(t, 1.5, 2.1)) * (1 - ss(seg(t, 3.2, 3.8)));   // a person stands straight while its free hand hangs beside its crate (B before the take, A after the pass): a crouch put the palm into it
      const fA = o.base ? S => o.base('a', S, tf, 1 - ss(seg(t, 3.3, 3.75))) : S => S, fB = o.base ? S => o.base('b', S, tf, 1 - up) : S => S;
      let SA = fA({ ...R6.stand(a.G, pA.toArray(), yA, tf, { seed: 1 }), hands: { L: idle, R: idle } }), SB = fB(o.enterB && t < o.enterB.t1 ? o.enterB.pose(t, tf) : { ...R6.stand(b.G, pB.toArray(), t < 2.6 ? turn(yB0, yB, ss(seg(t, 2.0, 2.6))) : yB, tf, { seed: 2 }), hands: { L: idle, R: idle } });
      if (t < 1.75) {   // the fist closes as it comes onto the handle: up at the holder's side, over, then down (a straight reach from the hip went through the prop)
        const to = trk.reach(Math.min(t, 1.05)), fist = { grip: to, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }, carry = A.hold({ side: sA, ...LH }).hands[sA].mix[1];
        const above = { ...fist, grip: to.clone().add(V(0, .15, 0)) }, up = { ...fist, grip: to.clone().add(V(.3, .1, 0)) };
        SA = A.over(SA, { hands: { [sA]: t < .8 ? { mix: [idle, up, ss(seg(t, .6, .8))] } : t < .95 ? { mix: [up, above, ss(seg(t, .8, .95))] } : t < 1.1 ? { mix: [above, fist, seg(t, .95, 1.06) ** 1.4] } : t < 1.25 ? fist : { mix: [fist, carry, ss(seg(t, 1.25, 1.75))] } }, holds: t >= 1.1, hand: sA, vessel: 0 });
        if (t < 1.3) SA.lookAt = to;
      } else if (t < 2.6) SA = A.over(SA, A.hold({ side: sA, ...LH }));
      else if (t < 3.75) {   // A.give / A.take with slow fingers: theirs open and close in a 60th of a second, a hand that jumps across the prop at any other pacing
        const carry = A.hold({ side: sA, ...LH }).hands[sA].mix[1], fist = { grip: mid, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }, open = { ...fist, kind: 'open', palmB: [0, -1, .3] };
        const clear = { ...open, grip: mid.clone().add(V(0, .05, -.14)) }, off = { ...open, grip: mid.clone().add(V(-.02, .12, -.3)) };   // the fingers open and the hand slides off its own end of the handle, back to A's side: up and over, it lay on B's fist
        SA = A.over(SA, { hands: { [sA]: t < 2.88 ? { mix: [carry, fist, ss(seg(t, 2.6, 2.88))] } : t < 3.02 ? fist : t < 3.18 ? { mix: [fist, clear, ss(seg(t, 3.02, 3.18))] } : t < 3.4 ? { mix: [clear, off, ss(seg(t, 3.18, 3.4))] } : { mix: [off, idle, ss(seg(t, 3.4, 3.75))] } }, holds: t < 3.0, hand: sA, vessel: 0 });
        if (t < 3.3) SA.lookAt = mid;
      }
      if (t >= 1.5 && t < 2.25) SB = A.over(SB, { hands: { [sB]: { mix: [idle, READY, ss(seg(t, 1.5, 1.95))] } } });   // B lifts an open hand before it turns: hanging, it swept through the crate (every body but the fireman's)
      if (t >= 2.25 && t < 3.6) {   // B's fist beside A's on the handle, not round it; the hand is over the prop's way before A swings it across
        const to = mid.clone().add(V(0, -.026, .08)), fist = { grip: to, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }, open = { ...fist, kind: 'open', palmB: [0, -1, .3], grip: to.clone().add(V(0, .14, .07)) }, high = { ...open, grip: to.clone().add(V(0, .17, .17)) }, carry = A.hold({ side: sB, ...LH }).hands[sB].mix[1];
        SB = A.over(SB, { hands: { [sB]: t < 2.72 ? { mix: [READY, high, ss(seg(t, 2.25, 2.55))] } : t < 2.86 ? { mix: [high, open, ss(seg(t, 2.72, 2.86))] } : t < 3.0 ? { mix: [open, fist, ss(seg(t, 2.88, 3.0))] } : t < 3.24 ? fist : { mix: [fist, carry, ss(seg(t, 3.24, 3.6))] } }, holds: t >= 3.0, hand: sB, vessel: 0 });
        if (t < 3.16) SB.lookAt = to;
      }
      else if (t >= 3.6 && t < 4.1) SB = A.over(SB, A.hold({ side: sB, ...LH }));
      else if (t >= 4.1) {   // the fist sets it down and stays on the handle to the end: a hand that opened over it read as a hand that hovers (live judge, 16 Dec)
        const to = trk.reach(Math.min(t, 4.45)).add(V(0, -.02, 0)), fist = { grip: to, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }, carry = A.hold({ side: sB, ...LH }).hands[sB].mix[1];
        SB = A.over(SB, { hands: { [sB]: t < 4.45 ? { mix: [carry, fist, ss(seg(t, 4.1, 4.45))] } : fist }, holds: t < 4.5, hand: sB, vessel: 0 });
      }
      return { SA, SB };
    },
    after: t => trk.update(t),
    contacts: t => trk.contacts(t),
  };
}
