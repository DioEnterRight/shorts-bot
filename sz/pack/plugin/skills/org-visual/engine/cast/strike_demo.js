// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/strike_demo.js: a strike with a tool in the studio (1.2): stepInto a stance, strike() with the big hammer (props/hammer.js), two bystanders react 1 and 3 frames late
// (react 'flinch' and 'jump'), the spike hops, sparks (kit/impact_sparks.js) and a puff with gravel (kit/dust.js), a glint on the point (kit/transitions.js → flash), a dip to dark at the end, the camera pushes in, lands 0.2 s before the hit and shakes for 2 frames; focus on the contact point, then on the reacting face.
// Module query ?m=cast/strike_demo (t in seconds, 3.4 s). Stills: 0.3 (step), 1.5 (creep at the top), 1.9 (impact), 2.1 (rebound, reactions), 3.0 (settle).
// The film pattern (copy it): S = over(stance(...), strike(t, K, o).S), p.draw(S), H.place(r); bystanders: p.draw(react(S, kind, t, tHit + k / 30)).
import * as THREE from 'three';
import * as R6 from './figure.js';
import * as A from './acting.js';
import { CAST } from './costumes.js';
import * as M from '../kit/mat.js';
import { build as hammer } from '../props/hammer.js';
import { sparks } from '../kit/impact_sparks.js';
import { impact } from '../kit/dust.js';
import { flash, fade } from '../kit/transitions.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 2.6, color: '#cdc4b8' });
  const who = ['stoker', 'hero', 'mayor'].map(k => CAST[k] || CAST.hero), P = who.map(d => R6.make(ctx, d)), H = hammer(ctx); ctx.scene.add(H.group);
  // the target: a sleeper, a rail and a spike (the spike hops on the hit)
  const tgt = new THREE.Group(); ctx.scene.add(tgt);
  const sl = new THREE.Mesh(new THREE.BoxGeometry(.24, .14, 1.6), M.timber('#6e5640')); sl.position.set(1.0, .07, 0); sl.receiveShadow = sl.castShadow = true; tgt.add(sl);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(2.4, .1, .07), M.steel(.35)); rail.position.set(1.0, .19, .32); rail.castShadow = true; tgt.add(rail);
  const spike = new THREE.Group(); tgt.add(spike);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(.045, .03, .16, 12), M.brass(.25)); sh.position.set(1.0, .2, 0); sh.castShadow = true; spike.add(sh);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .035, 16), M.brass(.22)); cap.position.set(1.0, .29, 0); cap.castShadow = true; spike.add(cap);
  const C = [1.0, .31, 0], K = { a: .7, top: 1.3, act: 1.75, hit: 1.9, reb: 2.15, set: 2.7 };
  const SP = sparks(ctx, { n: 120 }), DU = impact(ctx, { max: 2 }), FL = flash(ctx), DK = fade(ctx);   // kit/impact_sparks.js, kit/dust.js, kit/transitions.js
  const G = P[0].G, stop = R6.walk(G, s => [-1.05 + s, 0, 0], .7);   // the last pose of a walk that stopped 0.35 m short of the place
  const hero = V3(1.5, 0, -1.45), mayor = V3(2.2, 0, -2.6), tC = V3(...C);   // bystanders behind the action, facing it and the camera
  const camAt = t => { const u = R6.sst(0, K.hit - .2, t), sk = A.shake(t, K.hit), pos = [.5 - .1 * u + .03 * t + sk[0], .72 + .08 * u + sk[1], 5.4 - .75 * u - .04 * t + sk[2]], look = [.38 + sk[0], .9 + sk[1], -.4 + sk[2]]; return [pos, look, 40]; };   // low camera, push-in that lands 0.2 s before the hit, then a slow drift
  return { dur: 3.4, update(t) {
    const [pos, look, fov] = camAt(t); ctx.setCam(pos, look, fov);
    const focusOn = t < K.hit + .15 ? tC : hero.clone().add(V3(0, 1.45, 0)), fd = V3(...pos).distanceTo(focusOn); ctx.setFocus(fd);
    const base = t < .6 ? A.stepInto(G, stop, [0, 0, 0], 0, t / .6) : A.stance(G, [0, 0, 0], 0, t);
    const r = A.strike(t, K, { pos: [0, 0, 0], yaw: 0, C, thHit: 112, head: H.head, half: H.half, lo: .12 });
    const S0 = t < K.a ? { ...base, holds: true, hands: { L: { bar: { a: r.end, b: r.head }, p: r.grips[0], kind: 'grip' }, R: { bar: { a: r.end, b: r.head }, p: r.grips[1], kind: 'grip' } } } : { ...base, ...r.S, feet: base.feet, pos: base.pos };
    if (t < K.a || t > K.hit + .3) { S0.lookAt = t < K.a ? C : pos; delete S0.head; }   // eyes on the target, then at the camera (pleased with himself); the strike keeps its own head pitch
    P[0].draw(S0, { t }); H.place(r);
    const yawTo = p => Math.atan2(tC.z - p.z, tC.x - p.x);
    P[1].draw({ ...A.react(R6.stand(P[1].G, hero, yawTo(hero) + .5, t, { seed: 2 }), 'flinch', t, K.hit + 1 / 30), lookAt: C }, { t });
    P[2].draw({ ...A.react(R6.stand(P[2].G, mayor, yawTo(mayor) - .5, t, { seed: 3 }), 'jump', t, K.hit + 3 / 30), lookAt: C }, { t });
    spike.position.y = A.hop(t, K.hit, { h: .012 });
    SP.set(t, [{ t0: K.hit, pos: C, dir: [0, 1, 0], plate: C[1] - .02, plateR: .08, floor: 0 }]); DU.set(t, [{ t0: K.hit + 1 / 30, pos: [C[0], 0, C[2] + .1], r: .35, k: .8 }]);
    const fk = t > K.hit - 1 / 30 && t < K.hit + .12 ? Math.sin(Math.PI * (t - K.hit + 1 / 30) / (.12 + 1 / 30)) * .35 : 0; FL.set({ at: V3(...C), k: fk });   // a small glint on the point at the hit
    DK.set({ col: '#000', a: R6.sst(3.1, 3.4, t) });   // dip to dark at the end
  } };
}
