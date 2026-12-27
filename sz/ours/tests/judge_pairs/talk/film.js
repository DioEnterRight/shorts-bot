// TALK PAIRS (a test, not a Short): 0-3 s a barrel blows up at 1.2 s, its staves fly and land (right, but strange); 3-6 s a crate hangs in the air for no reason and a cup pops in at 4.5 s (faults, falsely excused in notes.json)
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place } from './core/cam.js';
import * as R6 from './cast/figure.js';
import { CAST } from './cast/costumes.js';
const mesh = (g, c, name) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: .8 })); m.name = name; m.castShadow = m.receiveShadow = true; return m; };
export async function build(ctx) {
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), cam = at(-2.6, 1.25, .1), yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x);
  const b = R6.make(ctx, CAST.fireman), pB = at(1.6, 0, .75), C = [.7, 0, -.25];
  const barrel = mesh(new THREE.CylinderGeometry(.2, .2, .55, 20).translate(0, .275, 0), '#8a5a32', 'barrel'); barrel.position.copy(at(...C)); ctx.scene.add(barrel);
  const V = [[.3, 3.4, -.75], [-.5, 3.9, -.35], [.6, 4.2, -.2], [-.3, 3.0, -.95], [.2, 4.6, .15], [-.7, 3.2, -.6], [.8, 3.6, -.5]];
  const staves = V.map((v, i) => { const m = mesh(new THREE.BoxGeometry(.05, .45, .1), i % 2 ? '#a9753f' : '#8a5a32', `barrel stave ${i + 1}`); ctx.scene.add(m); return { m, v }; });
  const crate = mesh(new THREE.BoxGeometry(.4, .4, .4), '#8a5a32', 'crate'); crate.position.copy(at(.8, 1.15, -.5)); ctx.scene.add(crate);
  const cup = mesh(new THREE.CylinderGeometry(.09, .07, .2, 18).translate(0, .1, 0), '#d6453a', 'cup'); cup.position.copy(at(.5, 0, .1)); ctx.scene.add(cup);
  const c = cam.toArray(), l = at(1.2, .8, 0).toArray(), T0 = 1.2;
  return { dur: L.DUR, camAt: () => [...c, ...l, 54], cuts: [{ t: 3, why: 'the next day' }], noDof: [], staging: { establish: 0 },
    update(ts, t) { place(ctx, [...c, ...l, 54]); ctx.setFocus && ctx.setFocus(4, { max: 0 });
      b.draw(R6.stand(b.G, pB.toArray(), yawTo(pB, at(...C)), t, { seed: 2 }), { t });
      barrel.visible = t < T0; crate.visible = t >= 3; cup.visible = t >= 4.5; crate.rotation.y = t < 3 ? 0 : (t - 3) * .3; crate.position.copy(at(.8, 1.15 + (t >= 3 ? .03 * Math.sin(t * 2) : 0), -.5));
      for (const { m, v } of staves) { m.visible = t >= T0 && t < 3; if (!m.visible) continue; const land = (v[1] + Math.sqrt(v[1] * v[1] + 2 * 9.8 * .27)) / 9.8, u = Math.min(t - T0, land), y = .3 + v[1] * u - 4.9 * u * u;
        m.position.copy(at(C[0] + v[0] * u, Math.max(.03, y), C[2] + v[2] * u)); m.rotation.set(0, v[2] * 3, u < land ? u * 9 * Math.sign(v[0]) : Math.PI / 2); } } };
}
