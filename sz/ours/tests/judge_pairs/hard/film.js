// HARD PAIRS (a test, not a Short): four scenes of 3 s that look impossible. In each some things are right and one of them is not; answers.json says which.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place } from './core/cam.js';
const mesh = (g, c, name, o = {}) => { const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o })); m.name = name; m.castShadow = m.receiveShadow = true; return m; };
export async function build(ctx) {
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), cam = at(-2.6, 1.25, .1), c = cam.toArray(), l = at(1.2, .8, 0).toArray(), S = [[], [], [], []];
  const add = (s, m) => { ctx.scene.add(m); S[s].push(m); return m; };
  const load = add(0, mesh(new THREE.BoxGeometry(.4, .4, .4), '#8a5a32', 'load')), rope = add(0, mesh(new THREE.CylinderGeometry(.007, .007, 3, 6), '#cbb98e', 'rope')), case_ = add(0, mesh(new THREE.BoxGeometry(.36, .3, .36), '#3f6b8a', 'blue case'));
  const glass = add(1, mesh(new THREE.BoxGeometry(.6, .02, .8), '#dff2f2', 'glass shelf', { transparent: true, opacity: .1, roughness: .1 })), pot = add(1, mesh(new THREE.SphereGeometry(.13, 22, 16).translate(0, .12, 0), '#d6453a', 'teapot'));
  const jar = add(1, mesh(new THREE.CylinderGeometry(.08, .08, .22, 18).translate(0, .11, 0), '#e8b23a', 'jar')), mug = add(1, mesh(new THREE.CylinderGeometry(.07, .06, .15, 18).translate(0, .075, 0), '#3f8a5a', 'mug'));
  glass.position.copy(at(.8, .9, -.3)); pot.position.copy(at(.8, .91, -.45)); jar.position.copy(at(.8, .91, -.08)); mug.position.copy(at(.8, .91, .55));
  const stand = add(2, mesh(new THREE.BoxGeometry(.4, .5, .4).translate(0, .25, 0), '#6a4a2c', 'stand')), P = [.8, .5, -.1], vase = add(2, mesh(new THREE.CylinderGeometry(.13, .09, .36, 20).translate(0, .18, 0), '#3f6bb0', 'vase')); stand.position.copy(at(P[0], 0, P[2])); vase.position.copy(at(...P));
  const shards = [[.5, 2.2, -.9], [-.6, 2.6, -.6], [.3, 3.0, .7], [-.4, 2.0, .9], [.7, 2.8, .2], [-.8, 2.4, .3]].map((v, i) => ({ v, m: add(2, mesh(new THREE.BoxGeometry(.03, .14, .1), '#3f6bb0', `vase shard ${i + 1}`)) }));
  const ball = add(2, mesh(new THREE.SphereGeometry(.1, 20, 14), '#d6453a', 'red ball'));
  const box = add(3, mesh(new THREE.BoxGeometry(.4, .4, .4).translate(0, .2, 0), '#b9905a', 'carton')), B = [.9, 0, -.1]; box.position.copy(at(...B));
  const beads = [...Array(13)].map((_, i) => ({ v: [.5 * Math.cos(i * 2.4), 1.5 + .13 * (i % 6), .62 * Math.sin(i * 2.4)], m: add(3, mesh(new THREE.SphereGeometry(.05, 14, 10), ['#d6453a', '#e8b23a', '#3f8a5a'][i % 3], i === 7 ? "loose bead" : `carton bead ${i + 1}`)) }));
  const T1 = 8, T2 = 10, g2 = 2.2;
  return { dur: L.DUR, camAt: () => [...c, ...l, 54], cuts: [3, 6, 9].map(t => ({ t, why: 'another place' })), noDof: [], staging: { establish: 0 },
    update(ts, t) { place(ctx, [...c, ...l, 54]); ctx.setFocus && ctx.setFocus(4, { max: 0 }); const s = Math.min(3, Math.floor(t / 3)); S.forEach((a, i) => a.forEach(m => { m.visible = i === s; }));
      const w = .035 * Math.sin(t * 1.9); load.position.copy(at(.8, 1.0, -.45 + w)); rope.position.copy(at(.8, 2.7, -.45 + w)); case_.position.copy(at(.8, 1.0, .35 + w));
      const u = T1 - t; vase.visible = s === 2 && u <= 0; for (const { m, v } of shards) { m.visible = s === 2 && u > 0; const land = (v[1] + Math.sqrt(v[1] * v[1] + 2 * 9.8 * .58)) / 9.8, q = Math.min(Math.max(0, u), land); m.position.copy(at(P[0] + v[0] * q, Math.max(.05, P[1] + .13 + v[1] * q - 4.9 * q * q), P[2] + v[2] * q)); m.rotation.set(0, v[2] * 3, q < land ? q * 8 : Math.PI / 2); }
      ball.position.copy(at(.9, .3 + .35 * Math.max(0, t - 6), .75));
      box.visible = s === 3 && t < T2; for (const [i, { m, v }] of beads.entries()) { m.visible = s === 3 && t >= T2; const land = (v[1] + Math.sqrt(v[1] * v[1] + 2 * g2 * .15)) / g2, q = Math.min(Math.max(0, t - T2), i === 7 ? .7 : land); m.position.copy(at(B[0] + v[0] * q, .2 + v[1] * q - g2 / 2 * q * q, B[2] + v[2] * q)); } } };
}
