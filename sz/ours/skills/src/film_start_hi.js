// film.js: the starting page of a Hindi film. It runs as it is (a chai seller waves, a man in a kurta turns to us) and shows the form; replace the place, the people, the camera and what they do.
//
// Film contract (main.js): build(ctx) → { dur, update(ts, tc), camAt(t), subjects(t), contacts?(t), staging?, mbMin?(t), mbMax?(t), clock?(t), cuts?, noDof? }
//   cuts = [{ t, why }] every hard cut with its reason, noDof = [{ t0, t1, why }] spans without depth of field on purpose
//   update(ts, tc): ts = motion-blur sub-frame time (move cameras and vehicles with it), tc = frame centre time (act figures with it)
//   camAt(t) → [x, y, z, tx, ty, tz, fov]. Everything is a pure function of time.
// Times come from timeline.json through core/layout.js: T(i) start of word i, T1(i) end, LINE(n) first word of line n (lines are l1, l2…), TL_(n) start of line n; never raw seconds for story events.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { spline, place, seg, ss, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { exOf } from './cast/costumes.js';
import { CAST_IN } from './cast/cast_in.js';            // the Indian people: CAST_IN.chaiwala, .kurta, .saree, .police …
import { romanCaptions } from './lib/roman.js';

export async function build(ctx) {
  romanCaptions(L);                                                       // first of all: the captions are Roman, the voice Devanagari
  ctx.setRange(.1, 400);
  // ── the place ── (python studio.py library place: the ready Indian places; this room is only the example)
  const kit = await (await import('./sets/kitchen.js')).build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z);
  // ── the people ──
  const seller = R6.make(ctx, CAST_IN.chaiwala), buyer = R6.make(ctx, CAST_IN.kurta);
  const E = (def, name, t, seed) => R6.expr({ ...exOf(def, name, R6.EX), blink: R6.blink(t, seed) });
  const S0 = at(1.5, 0, -.5), B0 = at(1.15, 0, .52);                      // where they stand: apart from each other, both whole in the picture (the edges are asked for)
  // ── the camera ── keys at word times, one slow move, never standing still
  const a = at(-3.0, 1.55, .3), b = at(-2.3, 1.5, .12), look = at(1.3, 1.12, .02);
  const cam = spline([[0, a.x, a.y, a.z, look.x, look.y, look.z, 48], [L.DUR, b.x, b.y, b.z, look.x, look.y, look.z, 47]], true), camAt = t => cam(t);
  const FT = focusTrack([[0, S0.clone().add(new THREE.Vector3(0, 1.4, 0))]]);
  const face = (from, to) => Math.atan2(to.z - from.z, to.x - from.x);
  let H = null, F = null;
  const pose = t => {
    const eye = camAt(t), turn = ss(seg(t, L.DUR * .45, L.DUR * .7));
    H = A.over(R6.stand(seller.G, S0.toArray(), face(S0, B0), t, { seed: 2 }), A.wave(t, { side: 'L', low: true, hz: 1.8, k: 1 - turn }));
    F = R6.stand(buyer.G, B0.toArray(), face(B0, S0) + .9 * turn, t, { seed: 5 });
    seller.draw({ ...H, E: E(CAST_IN.chaiwala, 'smile', t, 3), lookAt: B0.clone().add(new THREE.Vector3(0, 1.5, 0)).toArray() }, { t });
    buyer.draw({ ...F, E: E(CAST_IN.kurta, turn > .5 ? 'surprise' : 'smile', t, 7), lookAt: turn > .5 ? eye.slice(0, 3) : S0.clone().add(new THREE.Vector3(0, 1.5, 0)).toArray() }, { t });
  };
  return {
    dur: L.DUR,
    camAt,
    update(ts, tc) { place(ctx, camAt(ts)); pose(tc); focus(ctx, FT, tc, camAt(tc)); },
    // for the checks: who is seen, where the head and the feet are, who carries the line
    subjects(t) { this.update(t, t); const s = (p, pos, key) => ({ name: p.def.name, head: p.J.Hc.toArray(), feet: pos.toArray(), key, face: p.J.F.toArray() });
      return [s(seller, S0, true), s(buyer, B0, false)]; },
    cuts: [],      // one continuous camera: no hard cut
    noDof: [],     // depth of field everywhere
    mbMin: () => 4,
  };
}
