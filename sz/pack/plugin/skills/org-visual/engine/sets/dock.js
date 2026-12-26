// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/dock.js: a heavy old freight dock (loading ramp) and full sand sacks, part of the depot set (sets/depot.js builds the station platform with it; sets/depot_demo.js
// places a second one with a heap of sacks in the foreground). Look target: a massive old ramp of thick, weathered grey planks on beams and posts, with a heap of full burlap sacks on it.
// API:
//   dock(ctx, { L, W, H, seed }) → Group: origin on the ground under the centre, long axis X, planks across it (along Z). Every plank is its own piece (height, twist, length and tone vary).
//   sacks(layout, { seed, s }) → Group: layout = [[x, y, z, ry, rz], …] in metres (y = height of the sack centre), s = scale; a sack is ≈ .82 × .40 × .52 m, lying, full, with sewn-up corners.
//   PILE = a ready layout for sacks() (a heap of eleven sacks). demo(ctx) → { dur, update(t) }: ?m=sets/dock, t = 0 the whole dock, t = 1 close-up of the heap.
// Units: metres, Y up, ground y = 0. Deterministic (seeded rng, no Math.random).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { G, rng } = M;

export function dock(ctx, { L = 8.6, W = 3.6, H = 1.05, seed = 7 } = {}) {
  const g = new THREE.Group(), R = rng(seed), d = new THREE.Object3D(), col = new THREE.Color(), pw = .235, pt = .06, n = Math.floor(L / (pw + .014)), step = L / n;
  // planks: 4 variants with a shifted texture, so neighbouring planks do not share the same grain
  const cols = ['#927a62', '#86705a', '#9a8268', '#7c6852'], lists = [[], [], [], []];
  for (let k = 0; k < n; k++) lists[Math.floor(R() * 4)].push(k);
  lists.forEach((ks, v) => { if (!ks.length) return; const geo = G.boxUV(G.rbox(pw, pt, W + .16, .012, 1), { off: [v * .37 + .1, v * 1.31] }), mat = M.wood({ col: cols[v], boards: 1, tile: 1.15, worn: .5, seed: 20 + v, gap: .003 });
    const im = new THREE.InstancedMesh(geo, mat, ks.length); ks.forEach((k, i) => { d.position.set(-L / 2 + (k + .5) * step, H - pt / 2 + (R() - .5) * .014, (R() - .5) * .09); d.rotation.set((R() - .5) * .012, (R() - .5) * .014, (R() - .5) * .022); d.scale.set(1, 1, 1 + (R() - .5) * .05); d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      col.setScalar(.74 + R() * .44); im.setColorAt(i, col); }); im.castShadow = true; im.receiveShadow = true; g.add(im); });
  // longitudinal beams under the planks (grain along X) and posts
  const beamM = M.wood({ col: '#6f6257', boards: 1, tile: 1.3, worn: .7, seed: 31, gap: .003 }), postM = M.wood({ col: '#67594e', boards: 1, tile: 1.2, worn: .65, seed: 33, gap: .003 }), by = H - pt - .11, zs = [-W / 2 + .22, 0, W / 2 - .22];
  for (const z of zs) g.add(G.mesh(G.boxUV(G.rbox(L - .06, .22, .19, .02, 1), { swap: true }), beamM, 0, by, z));
  const ph = by - .11, np = 4, pg = G.boxUV(G.rbox(.25, ph, .25, .022, 1));
  for (const z of zs) for (let j = 0; j < np; j++) { const x = -L / 2 + .28 + j * (L - .56) / (np - 1); g.add(G.mesh(pg, postM, x + (R() - .5) * .03, ph / 2, z, 0, (R() - .5) * .05, 0));
    if (z !== 0 && j < np - 1 && j % 2 === 0) { const bl = Math.hypot((L - .56) / (np - 1), ph - .1), a = Math.atan2(ph - .1, (L - .56) / (np - 1));   // diagonal braces on the long sides
      g.add(G.mesh(G.boxUV(G.rbox(bl, .12, .07, .012, 1), { swap: true }), postM, x + (L - .56) / (np - 1) / 2, ph / 2, z + Math.sign(z) * .1, 0, 0, (j % 4 ? -1 : 1) * a)); } }
  // end board at each end of the dock (covers the beam ends)
  for (const sx of [-1, 1]) g.add(G.mesh(G.boxUV(G.rbox(.06, .2, W - .1, .012, 1)), beamM, sx * (L / 2 - .01), by, 0));
  return g;
}

// full sack: a superellipsoid, the bottom settles, dented in the middle, the ends gathered into folds; two sewn-up corners at each end
function sackGeo(seed = 1) { const g = new THREE.SphereGeometry(1, 40, 24), p = g.attributes.position, R = rng(seed * 31 + 7), k1 = R() * 6, k2 = R() * 6, k3 = R() * 6, fat = .9 + R() * .22;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const se = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    x = se(x, .58); z = se(z, .66); y = se(y, .78); const end = Math.pow(Math.abs(x), 3);
    const dd = 1 - .14 * Math.exp(-(x * x) * 7) * Math.abs(y) + .05 * Math.sin(x * 5 + k1) * Math.sin(z * 4 + k2) + .035 * end * Math.sin(z * 15 + k3);   // folds at the gathered ends
    p.setXYZ(i, x * .41, (y < 0 ? y * .58 : y) * .20 * fat * dd, z * .26 * (1 - .12 * end)); }
  g.computeVertexNormals(); return g; }
export function sacks(layout, { seed = 3, s = 1 } = {}) { const grp = new THREE.Group(), R = rng(seed), base = M.burlap(), ear = new THREE.ConeGeometry(.045, .13, 5);
  layout.forEach(([x, y, z, ry, rz = 0], i) => { const mat = base.clone(); mat.color.setRGB(.86 + R() * .2, .84 + R() * .17, .80 + R() * .16);
    const m = G.mesh(sackGeo(i + seed * 3), mat, x * s, y * s, z * s, (R() - .5) * .06, ry + (R() - .5) * .2, rz + (R() - .5) * .07); m.scale.setScalar(s); grp.add(m);
    for (const sx of [-1, 1]) for (const zParam of [-1, 1]) m.add(G.mesh(ear, mat, sx * .385, .02, zParam * .185, 0, 0, -sx * 1.15)); });
  return grp; }

// demo: ?m=sets/dock = the dock with a heap of sacks in the studio
export async function demo(ctx) { await (await import('../world/studio.js')).build(ctx, { size: 5 }); const dk = dock(ctx); ctx.scene.add(dk);
  const pile = sacks(PILE, { seed: 5, s: 1.15 }); pile.position.set(-1.4, 1.05, .2); ctx.scene.add(pile);
  return { dur: 2, update(t) { ctx.setCam(t < 1 ? [7.5, 3.6, 6.5] : [1.2, 2.2, 3.4], t < 1 ? [0, .7, 0] : [-1.2, 1.3, .1], 40); } }; }
// heap as in the look target: three at the bottom, two in the middle, one on top, two leaning in front and one tossed beside them
export const PILE = [[-.46, .12, -.02, .08], [.44, .12, .04, -.1], [-.5, .12, -.58, .04], [.4, .12, -.56, .1], [-.02, .37, -.04, .05], [.03, .37, -.56, -.14], [0, .62, -.3, .85],
  [1.06, .12, -.22, 1.25], [.5, .2, .5, .25, .5], [-.55, .22, .5, -.2, -.45], [1.3, .12, .55, .5]];
