// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_cave.js: desert cave mouth (exterior): terrain to the horizon, a limestone massif of beds with a cave and a dark tunnel, stalactites, boulders and scree,
// a stone path between low wooden fences, a guard shack (plank walls, shingle roof) with a lantern, a signpost. Dress it with sets/desert_flora.js (plants, grass, dust, low haze).
// Helper files: desert_cave_layout.js (layout, terrain and rock functions, palette, light states), desert_cave_kit.js (geometry, textures, materials), desert_cave_rock.js, desert_cave_shack.js.
// Units: metres, Y up, +X east, +Z south. Local plan: the hero mark on the path at (0, 0, 0), the cave mouth at z -14 (tunnel axis x -4.2, 10.6 x 7.2 m), the shack at (-4.4, 7).
// The cameras look SOUTH from the cave (backlight at dusk and dawn). The terrain reaches 1.8 km; far mesas come from the sky backdrop (world/skies.js, desert presets).
// Light: states desert_cave_dusk | _night | _predawn | _dawn (registered by desert_cave_layout.js, the episode numbers); pair each with the world/skies.js preset SKY_OF[state]
//   and bake the preset under the state name (desert_cave_demo.js shows how). The lantern follows U.lamps.
// build(ctx, o) -> { group, update(t), spots, cams, boulders, mats, fitShadow(cx, cz) }. Options: o.origin = [x, y, z] (default [0, 0, 0]; translation only: the cave darkening and the
//   textures are computed in set coordinates).
//   spots (WORLD): eaves (48 points under the shack eaves: [0-35] front, [36-47] north gable; also eavesFront / eavesGable), ledges (40+ points under rock overhangs seen from the
//   south and east; ledgeDirs = outward directions), ceiling (20 points on the tunnel ceiling 3.5-8.6 m inside), lantern (glass centre), door (door sill), mark (hero mark), mouth.
//   boulders [{ x, z, r }] LOCAL (pass the build result to desert_flora so plants avoid them). cams (WORLD) { wide, path, shack, tunnel, eave }: [x, y, z, tx, ty, tz, fov].
// Example: const cave = await build(ctx); ctx.setState('desert_cave_dusk'); cave.fitShadow(0, -6); const c = cave.cams.wide; ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]);
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { rng } from '../core/util.js';
import { Geo, makeTextures, makeMaterials } from './desert_cave_kit.js';
import { buildTerrain, buildRock, buildScatter } from './desert_cave_rock.js';
import { buildPath, buildFence, buildShack } from './desert_cave_shack.js';
import { P, registerCaveStates } from './desert_cave_layout.js';

export async function build(ctx, o = {}) {
  registerCaveStates(L);
  const org = o.origin || [0, 0, 0], T = makeTextures(), M = makeMaterials(T, { org }), g = new THREE.Group(); g.name = 'desertCave';
  const GR = new Geo(), GS = new Geo(), GW = new Geo(), GD = new Geo();
  const sh = buildShack(GW, GR, GD, M, ctx.U), rk = buildRock(GR);
  buildPath(GS, sh.walkFrom, sh.walkTo); buildFence(GW, sh.gapRef);
  const mesh = (G, mat, cast, name) => { const m = new THREE.Mesh(G.build(), mat); m.castShadow = cast; m.receiveShadow = true; m.name = name; g.add(m); return m; };
  g.add(buildTerrain(M.ground));
  const rock = mesh(GR, M.rock, true, 'rock'); mesh(GS, M.rock, false, 'pathStones'); mesh(GW, M.wood, true, 'wood'); mesh(GD, M.dark, true, 'shackDark').receiveShadow = false;
  g.add(buildScatter(M.rock, new Geo()), sh.lantern); ctx.scene.add(g); g.updateMatrixWorld(true);
  // ledges: of the candidates keep those seen from the south or the south-east (a ray against the rock mesh; the group is still at the world origin here)
  const rc = new THREE.Raycaster(), eyes = [new THREE.Vector3(0, 2.4, 9), new THREE.Vector3(10, 6.5, 12)], R = rng(77), dir = new THREE.Vector3(), ledges = [], ledgeDirs = [];
  const pool = rk.cand.map(c => ({ c, k: R() })).sort((a, b) => a.k - b.k).map(q => q.c);
  for (const c of pool.slice(0, 84)) { let vis = false;
    for (const e of eyes) { dir.subVectors(c.p, e); const d = dir.length(); rc.set(e, dir.normalize()); rc.far = d - .3; if (!rc.intersectObject(rock, false).length) { vis = true; break; } }
    if (vis) { ledges.push(c.p); ledgeDirs.push(c.n); } }
  for (const c of pool.slice(84)) { if (ledges.length >= 40) break; ledges.push(c.p); ledgeDirs.push(c.n); }
  g.position.set(org[0], org[1], org[2]); g.updateMatrixWorld(true);
  const O = new THREE.Vector3(org[0], org[1], org[2]), W = v => v.clone().add(O), C = (p, t, fov) => [p[0] + O.x, p[1] + O.y, p[2] + O.z, t[0] + O.x, t[1] + O.y, t[2] + O.z, fov];
  const spots = { eaves: [...sh.spots.front, ...sh.spots.gable].map(W), eavesFront: sh.spots.front.map(W), eavesGable: sh.spots.gable.map(W), ledges: ledges.map(W), ledgeDirs,
    ceiling: rk.ceiling.map(W), lantern: W(sh.spots.lantern), door: W(sh.spots.door), mark: W(P.mark), mouth: W(P.caveMouth) };
  const cams = {
    wide: C([9, 6.5, 12], [-3, 3, -12], 46),              // the whole mouth, the massif, the path and the fences from the south-east, the shack in the foreground
    path: C([1.2, 2.6, -5.5], [-.4, 1.1, 1.5], 46),       // from the cave toward the hero mark and the shack: backlight, the open desert behind
    shack: C([3.0, 1.8, 2.6], [-3.9, 1.3, 6.8], 46),      // the shack front from the path: door, lantern, window, bench, shingles, fence gap
    eave: C([-1.2, 1.5, 5.2], [-3.4, 2, 6.8], 40),        // close under the front eave by the door (the eave spots)
    tunnel: C([-3.9, 1.9, -25.5], [0, 1.2, 0], 50),       // from deep inside the tunnel out through the arch to the mark
  };
  // sun shadow map (100 x 100 m) centred at the local point (cx, cz)
  const fitShadow = (cx = 0, cz = -6) => ctx.setShadow({ cx: O.x + cx, cz: O.z + cz, half: 50, dist: 110, near: 10, far: 210, bias: -.00025, normalBias: .035 });
  return { group: g, spots, cams, boulders: rk.boulders, mats: M, fitShadow, update(t) { sh.update(t); } };
}
