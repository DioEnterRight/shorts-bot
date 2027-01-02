// tests/bat_fixture/gully.js (Cons & Coins tests): a plain gully corner for the bat fixture, from the pack's parts (kit/mat.js plaster bake and woods, props/bicycle.js, world/skies.js through
// sets/town_kit.js). Ground y = 0, the long wall at z = -2.3, the end wall at x = -3.4. build(ctx) -> { group, stumps }
import * as M from './kit/mat.js';
const { THREE, G, rgb, mixc, mul, pn, sst } = M;
export async function build(ctx) {
  // the town's noon with the sun in front of the wall, high over the bowler's shoulder (the pack's own state has it behind the wall)
  const TK = await import('./sets/town_kit.js'), L = await import('./core/layout.js'); L.STATES.gully ||= { ...L.STATES.town_mid, sun: new THREE.Vector3(.5, .78, .62).normalize() }; await TK.townSky(ctx, ['gully']);
  const group = new THREE.Group(); group.name = 'gully'; ctx.scene.add(group);
  const add = (g, m, n, p = [0, 0, 0], r = [0, 0, 0]) => { const q = G.mesh(g, m, ...p, ...r); q.name = n; group.add(q); return q; };
  // plaster: lime wash over an older coat, rain streaks, a damp foot; and packed earth with small stones
  const plaster = (top, old, foot, seed, w, h) => { const a = rgb(top), b = rgb(old), f = rgb(foot), t = M.bake(512, (u, v) => { const n = pn(u, v, 4, seed), m = pn(u, v, 17, seed + 5), chip = sst(.6, .68, n * .75 + m * .32), damp = 1 - sst(.0, .26, v - .07 * (m - .5)), st = sst(.55, .8, pn(u, v * .12, 26, seed + 9)) * .1;
      let c = mixc(mul(a, .9 + m * .16 - st), b, chip); c = mixc(c, f, damp * .55); return [c[0], c[1], c[2], .6 + m * .12 - chip * .2, .95]; }, { strength: 2.2 }); const g = new THREE.PlaneGeometry(w, h); return [g, new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .95, envMapIntensity: .6 })]; };
  const wall = (w, h, d, c, n, p) => { const [g, m] = plaster(...c, w, h); add(new THREE.BoxGeometry(w, h, d), m, n, p); void g; };
  wall(9, 3.6, .3, ['#dcbf8c', '#c9cbb8', '#8d7a5c', 2], 'long wall', [.6, 1.8, -2.45]); wall(.3, 3.6, 8, ['#7fb5a6', '#d8cfb0', '#6f7a6a', 7], 'end wall', [-3.55, 1.8, 1.2]);
  const earth = M.bake(512, (u, v) => { const n = pn(u, v, 5, 3), f = pn(u, v, 44, 8), s = sst(.62, .74, f); let c = mixc(rgb('#b98f63'), rgb('#cfa97a'), n); c = mixc(c, rgb('#8f7a62'), s * .5); return [c[0], c[1], c[2], f * .4 + s * .5, .95]; }, { strength: 2.4, rep: [6, 6] });
  add(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: earth.map, normalMap: earth.normalMap, roughness: .96, envMapIntensity: .6 }), 'ground').castShadow = false;
  // a plank door in its reveal, a barred window, a drain along the wall's foot
  const blue = M.wood({ col: '#7a5a3a', boards: 5, painted: .75, paintCol: '#4f8f84', tile: 1 }), teak = M.timber('#5a4028');
  add(G.boxUV(G.rbox(.98, 2.0, .06, .008)), blue, 'plank door', [-1.35, 1.0, -2.28]); for (const x of [-1.9, -.8]) add(G.boxUV(G.rbox(.1, 2.1, .14, .01)), teak, 'door post', [x, 1.05, -2.25]); add(G.boxUV(G.rbox(1.24, .12, .16, .01), { swap: true }), teak, 'lintel', [-1.35, 2.13, -2.25]);
  for (const y of [.45, 1.5]) add(G.rbox(.9, .07, .03, .006), teak, 'door ledge', [-1.35, y, -2.235]); add(new THREE.TorusGeometry(.05, .009, 8, 20), M.iron(.5), 'ring pull', [-1.0, 1.0, -2.235]);
  add(G.rbox(1.0, .9, .05, .01), M.matte('#2a2320', .9), 'window dark', [1.35, 1.75, -2.3]); for (const [w, h, x, y] of [[1.16, .1, 1.35, 1.27], [1.16, .1, 1.35, 2.23], [.1, 1.0, .82, 1.75], [.1, 1.0, 1.88, 1.75]]) add(G.boxUV(G.rbox(w, h, .13, .01)), teak, 'window frame', [x, y, -2.25]);
  for (let i = 0; i < 5; i++) add(new THREE.CylinderGeometry(.011, .011, .9, 10), M.iron(.5), 'window bar', [1.02 + i * .165, 1.75, -2.25]);
  add(G.rbox(9, .07, .22, .01), M.matte('#9a8f7f', .95), 'plinth', [.6, .035, -2.18]);
  // the wicket of every gully: bricks stood on end
  const brick = M.matte('#b4573a', .92), b2 = M.matte('#9c4a34', .92); const stumps = new THREE.Group(); stumps.name = 'brick wicket'; group.add(stumps);
  [[-.082, 0], [0, .012], [.082, -.006]].forEach(([z, x], i) => { for (const k of [0, 1]) { const m = G.mesh(G.rbox(.1, .225, .07, .006), (i + k) % 2 ? brick : b2, x + .006 * k, .1125 + .226 * k, z + .004 * k, 0, .05 * (i - 1) + .04 * k, 0); m.name = 'brick'; stumps.add(m); } });
  { const m = G.mesh(G.rbox(.1, .07, .235, .006), brick, .004, .4875, 0, 0, .06, 0); m.name = 'brick'; stumps.add(m); } stumps.position.set(-.98, 0, -.12); stumps.rotation.y = .1;
  const BK = await (await import('./props/bicycle.js')).build(ctx, {}); BK.set({ p: [.35, 0, -1.95], yaw: 0, lean: .13, steer: .25 });
  return { group, stumps };
}
