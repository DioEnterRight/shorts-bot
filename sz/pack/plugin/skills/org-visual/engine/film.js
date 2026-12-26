// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// film.js: the example episode (a 4.6 s hook shot). It proves the install and shows the target quality:
// the portal set at night, the express crawling into the lower tunnel, two rig figures acting, one slow camera move.
// Copy this file as the start of every new episode's film.js and replace the set, cast and camera.
//
// Film contract (main.js): build(ctx) → { dur, update(ts, tc), camAt(t), mbMin?(t), mbMax?(t), clock?(t), cuts?, noDof? }
//   cuts = [{ t, why }] every hard cut with its reason, noDof = [{ t0, t1, why }] spans without depth of field on purpose (render.mjs --camcheck fails on anything else in full quality)
//   update(ts, tc): ts = motion-blur sub-frame time (move cameras, trains, steam with it), tc = frame centre time (act figures with it)
//   camAt(t) → [x, y, z, tx, ty, tz, fov]  used for adaptive motion blur and checks. Everything is a pure function of time.
// Times come from timeline.json through core/layout.js: T(i) start of word i, T1(i) end, LINE(n) first word of line n (lines are l1, l2…), TL_(n) start of line n;
// never raw seconds for story events.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { spline, place, seg, ss, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST, exOf } from './cast/costumes.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function build(ctx) {
  // ── set and props ──
  const W = await (await import('./sets/portal.js')).build(ctx);          // stone massif, two tunnel portals, snow, lamps, moon sky
  const EX = await (await import('./props/express.js')).build(ctx, { n: 4 }); // locomotive, tender, coaches, observation car
  W.state({ shadow: 'near' });                                             // shadow frustum preset of the set (see sets/portal.js)
  // ── cast: rig figures with costumes ──
  const hero = R6.make(ctx, CAST.hero), fire = R6.make(ctx, CAST.fireman);
  const E = (def, name, t, seed) => R6.expr({ ...exOf(def, name, R6.EX), blink: R6.blink(t, seed) });
  // ── camera: keys at word times, monotone spline (one slow push-in, never standing still) ──
  const t0 = 0, t1 = L.DUR;
  const cam = spline([
    [t0, 10.6, 2.0, 3.4, 3.4, 1.15, -9.6, 52],
    [t1, 9.4, 1.85, 1.5, 3.2, 1.25, -9.8, 48],
  ], true);
  const camAt = t => cam(t);
  // ── the train: pilot tip position along the set's track path (s = 0 at the lower portal face, growing into the tunnel) ──
  const sTrain = t => 2.0 + 1.1 * t;
  // ── depth of field (the full-quality default, core/cam.js): sharp on the express at the portal, a pull to the hero when he turns to us on line 2 ──
  const FT = focusTrack([[0, W.path(0).p.clone().add(V(0, 2.2, 0))], [L.TL_(2) - .1, [4.0, 1.55, -8.4], { pull: .5 }]]);
  return {
    dur: L.DUR,
    camAt,
    update(ts, tc) {
      place(ctx, camAt(ts));
      EX.set({ s: sTrain(ts), path: W.path, t: ts, v: 1.1, smoke: .35 });
      // hero waves at the train from the snow bank; on the second line he turns to us, surprised
      const turn = ss(seg(tc, L.TL_(2) - .1, L.TL_(2) + .35));
      let H = R6.stand(hero.G, [4.0, 0, -8.4], -2.2 + 3.3 * turn, tc, { seed: 2 });
      H = A.over(H, A.wave(tc, { side: 'R', hz: 2.0, k: 1 - turn }));
      hero.draw({ ...H, E: E(CAST.hero, turn > .5 ? 'surprise' : 'smile', tc, 3), lookAt: turn > .5 ? [10, 1.7, 2] : [2.5, 2.2, -11] }, { t: tc });
      // the fireman stands closer to the camera with his arms up
      let F = R6.stand(fire.G, [6.4, 0, -5.4], 1.0, tc, { seed: 5 });
      F = A.over(F, A.armsUp(.5));
      fire.draw({ ...F, E: E(CAST.fireman, 'grin', tc, 7), lookAt: [10, 2.0, 2.5] }, { t: tc });
      focus(ctx, FT, tc, camAt(tc));
    },
    cuts: [],      // one continuous camera: no hard cut
    noDof: [],     // depth of field everywhere
    mbMin: () => 4,
  };
}
