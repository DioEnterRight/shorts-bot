// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// film.js: EXAMPLE EPISODE "town-square" (pack 1.2): a town takes all its traffic lights away and the jam turns into a flowing square, 12.5 s, picture only
// (no voice, no music; timeline.json is an estimated one). Start your own film from it: node tools/new-episode.mjs my-film --example town-square
// What it shows, with the rules of the 1.2 guides (org-visual/references):
//   · a library place (B: sets/town_square_demo.js assemble, the town crossroads with its before/after street) with library vehicles (A: props/road_vehicles.js) driven by
//     the living traffic of sets/town_traffic.js (queues at red, then the ring of the square);
//   · one continuous camera: low at the corner with the mayor in the foreground → a crane rise over the change → down again to the same corner (before and after from one place);
//   · a change of light without a cut: a flash on the hero signal as it flies away (kit/transitions.js), the light switches from noon to golden afternoon inside the white;
//   · acting on the words: hands on hips, a shaken fist on "jammed", a gasp when the signals fly, a cheer on "flow" (cast/acting.js react), feet that step onto the dropping kerb;
//   · subjects(t) in the api for tools/framecheck.mjs.
// Checks it passes: node tools/framecheck.mjs episodes/<slug>/index.html · node tools/render.mjs episodes/<slug>/index.html --q "s=.5" --camcheck
import * as THREE from 'three';
import * as L from './core/layout.js';
import { spline, place, seg, ss, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST, exOf } from './cast/costumes.js';
import * as TK from './sets/town_kit.js';
import { assemble } from './sets/town_square_demo.js';
import { build as traffic } from './sets/town_traffic.js';
import * as VH from './props/road_vehicles.js';
import { flash } from './kit/transitions.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), T = L.T;

export async function build(ctx) {
  ctx.setRange(.1, 4000);
  const sky = await TK.townSky(ctx, ['town_mid', 'town_gold']);
  const X = await assemble(ctx, {});                                    // the crossroads, before and after (B)
  const TR = await traffic(ctx, { VH, n: 44, rate: 1.8 });                         // living traffic with the vehicles of A
  const FL = flash(ctx);
  // ── times on the words ──
  const wJam = T(13), wTook = T(17), wLight = T(19), wFlow = T(27);
  const tStop = .8, tGo = T(20) + .1, u0 = T(16), u1 = T(23);           // traffic stops in a jam; the change runs from "town" to "and the traffic"
  const tFlash = T(19) + .12, tGold = tFlash;                            // the light switches inside the white of the flash
  const after = t => seg(t, u0, u1), curbY = t => TK.CURB * (1 - seg(after(t), .25, .55));
  // ── the mayor at the north-east corner, 3/4 toward the camera, looking at the crossing ──
  const mayor = R6.make(ctx, CAST.mayor), M0 = V(18.6, 0, -6.9), yawM = Math.atan2(-9.6 + 6.9, 21.9 - 18.6) - .35;   // he faces the camera three-quarter and shows the jam behind him
  const ex = (ks, seed) => R6.exprTrack(ks.map(([t, n, d]) => [t, exOf(CAST.mayor, n, R6.EX), d ?? .2]), seed);
  const exM = ex([[0, 'calm'], [T(5), 'worry'], [wJam - .2, 'angry'], [wTook, 'think'], [tFlash, 'surprise'], [T(23), 'smile'], [wFlow, 'laugh']], 3);
  // ── camera (one take): corner → crane → back to the same corner ──
  const cam = spline([
    [0,         21.9, 1.30, -9.6,   15.8, 2.0, -5.0, 60],   // low at the corner: the mayor left, the red signal, the queue on the east arm
    [1.2,       21.1, 1.32, -9.15,  15.4, 1.95, -4.9, 56],  // push-in (the frame grows ≥ 1.15)
    [wJam,      27.0, 5.2, -2.5,     9.0, 1.0, -1.5, 54],    // "jammed": up and back above the east arm (inside the street, never through a house), the queues
    [wTook,     35.0, 13.5, -3.0,    2.0, 0.0, -.5, 52],     // crane rise along the east arm
    [T(21),     30.0, 21.0, -2.0,    0.0, 0.0, 0.0, 52],     // top of the move, above the roofs: the change of the street below, the flash
    [T(24),     26.0, 5.5, -5.0,     4.0, .8, -1.5, 54],     // down again over the east arm: the ring flows
    [wFlow,     22.7, 1.9, -8.7,    15.6, 1.7, -5.4, 58],    // "flow": back at the corner, the mayor in frame for his cheer
    [12.5,      21.3, 1.40, -9.6,   15.0, 1.6, -5.4, 58],    // the same corner after: the mayor cheers, the square behind him (the low sun stays off the centre)
  ], true);
  const camAt = t => cam(t);
  const sig = V(...X.anchors.heroSignal);
  let mHead = V(18.6, 1.6, -6.9);
  const FT = focusTrack([
    [0, () => mHead, { pull: .4 }],
    [T(4), sig.toArray(), { pull: .5 }],
    [wJam - .3, [10, 1, -1.8], { look: 'wide', pull: .6 }],
    [wTook, [0, 0, 0], { look: 'wide', pull: .8 }],
    [T(25), [4, .8, -9], { look: 'wide', pull: .6 }],
    [wFlow + .3, () => mHead, { pull: .5 }],
  ]);
  let state = 'town_mid';
  const api = {
    dur: L.DUR, camAt, cuts: [], noDof: [],
    update(ts, tc) {
      const t = tc, C = camAt(ts); place(ctx, C);
      const st = t >= tGold ? 'town_gold' : 'town_mid'; if (st !== state) { state = st; sky.use(st); }
      const u = after(t), r = TR.pre(t, { stop: tStop, go: tGo, curb: seg(u, .25, .55) });
      X.set({ after: u, t, lamps: { E: r.lamp('E'), W: r.lamp('W'), N: r.lamp('N'), S: r.lamp('S') } });
      // the flash on the hero signal as it flies away (a change of light without a cut)
      FL.set({ at: sig.clone().setY(sig.y + 6 * seg(u, .05, .35) ** 2 + 3), k: t > tFlash - .3 && t < tFlash + .35 ? Math.sin(Math.PI * (t - tFlash + .3) / .65) : 0 });
      // the mayor: hands on hips, a shaken fist on "jammed", a gasp at the flying signals, a cheer on "flow"
      const y = curbY(t), base = A.stance(mayor.G, [M0.x, y, M0.z], yawM, t, { footY: y, wide: .13 });
      let S = A.over(base, A.hips());
      if (t > wJam - .35 && t < wJam + 1.0) S = A.over(S, A.yell(t, { side: 'R', k: ss(seg(t, wJam - .35, wJam)) * (1 - ss(seg(t, wJam + .7, wJam + 1.0))) }));
      S = A.react(S, 'gasp', t, tFlash + 1 / 30);
      if (t > wFlow - .1) S = A.react({ ...A.stance(mayor.G, [M0.x, y, M0.z], yawM, t, { footY: y, wide: .13 }) }, 'cheer', t, wFlow - .1, { k: 1 });
      if (t > wFlow + 1.3) S = A.over(A.stance(mayor.G, [M0.x, y, M0.z], yawM, t, { footY: y, wide: .13 }), A.laugh(t, { belly: true }));
      const e = exM(t), look = t < wTook ? [8, 1.2, -1.8] : t < T(23) ? sig.clone().setY(sig.y + 5).toArray() : t < wFlow ? [3, .8, -6] : C.slice(0, 3);
      mayor.draw({ ...S, E: S.E ? { ...e.E, ...S.E } : e.E, sq: e.sq, lookAt: look }, { t });
      if (mayor.J && mayor.J.Hc) mHead = mayor.J.Hc.clone();
      focus(ctx, FT, tc, C);
    },
    // framecheck: the mayor plays the beats at the corner (the first sentence's opening and the cheer); the crane in between shows the whole crossing
    subjects(t) { this.update(t, t); const J = mayor.J, a = p => p ? [p.x, p.y, p.z] : null;
      return [{ name: 'mayor', key: t < T(4) || t > wFlow + .3, head: a(J && J.Hc), feet: [M0.x, 0, M0.z], face: a(J && J.F) }]; },
  };
  return api;
}
