// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/winter_front.js: the main winter-war world. A sniper's post at the edge of a snowy spruce forest on a plateau, a slope down into a valley with a sled road and a frozen
// stream (log footbridge, bushes, telephone poles), the opposite ridge with the hunter's hide (fallen log, boulder, drift), forest everywhere by a density map, the winter sky with
// rings of forested hills, ice dust in the sun and spindrift over the slope. Built from kit/winter_snow.js and kit/winter_trees.js (deterministic: seeded rng, pure functions of time).
// Units: metres, Y up, +X east, +Z south. The post is at the origin (snow surface y = 0); the sniper lies facing EAST (+X) toward the hunter 400 m away (x = 402, y = −3).
// Map (top view, north up):  x −280 … 0 forest on the plateau (y ≈ 0) · ●HIDE (0, 0) · slope down 5 … 112 · road x ≈ 150 · frozen stream x ≈ 208 · valley floor y ≈ −20 ·
//   slope up 302 … 398 · ●HUNTER (402, 18) on the ridge (y ≈ −3), forest starts behind him · CAMP clearing (−70, 40) in the forest behind the post (place for sets/dugout.js) ·
//   OUTHOUSE pad (360, 12) on the east slope (place for sets/outhouse.js) · FIELD x 26 … 124, z −36 … 46 on the slope (optional marker field).
// Light: world/states_winter.js. winter_gold puts the sun 14° in the west-south-west, BEHIND the sniper and into the hunter's face; a lane is cut through the forest toward that sun
// (sunLaneDist) so a shaft of low light reaches the post. Cameras at the post stand on the valley side (x > 0) and look west against the sun. winter_day has the sun in the south-east.
// Exports (terrain functions and anchors, all pure):
//   groundH(x, z) → snow height (valid for x −260 … 700, |z| ≤ 320) · forestK(x, z) → forest density 0–1 · roadX(z), streamX(z) → axis x of the road / stream ·
//   sightDist(x, z) → distance from the post → hunter line (kept free) · sunLaneDist(x, z) → distance from the sun lane axis · calm(x, z) → 0–1 places where the snow terrain is not displaced
//   HIDE, HUNTER, OUTHOUSE { x, z, r, r1, clear, y }, CAMP { x, z, r }, BATTERY, FIELD, VAL, SUN_AZ, P (anchors of characters and props: hero, heroHead, rifle, parapet, ledge, hideTree,
//   skis, frameTrees, hunter, hunterCover, heroStand, recruits, dugoutDoor; y = height above the snow at that point, yaw 0 = facing +Z, PI / 2 = facing +X), WORLD (for kit/winter_snow.js useWorld)
// build(ctx, o) → { group, sky, zones, setLight, S, K, hideTree, frameTrees, parapet, ledge, field, air, setField(on), setNear(w), shadow(o), cams, spots, update(t) }
//   o.sky       a built world/sky_winter.js (default: built here and added to the scene; false = none, e.g. when world/showcase.js brings its own)
//   o.gear      module with skis / cartridges / tin / bread (default: props/winter_gear.js if present) · o.soviet  module with poles / markerField (default: props/soviet_kit.js if present)
//   o.avoid     [{ x, z, r }] extra spots kept free of trees (camera positions)
//   setLight(a, b, u, o)  the whole light every frame (core/world.js makeLight with the sky contract: blends two winter states)
//   shadow({ cx, cy, cz, half, dist })  shadow-map framing of a shot: call it EVERY frame AFTER setLight. Post: half 30; valley views half 150–240, dist 500–620
//   setNear('hide' | 'hunter')  which fine terrain is on (the terrain is built twice with its fine rings around the post and around the hunter; one is visible)
//   setField(on)  the marker field on the slope (needs o.soviet) · cams = named views [pos, look, fov] (frame0, hideBack, valley, road, fromHunter, hunter, hunterRidge, field, aerial)
//   spots = { hero, heroStand, recruits, hunter } (world anchors) · update(t) = forest sway, air particles (call every frame)
// demo: ?m=sets/winter_front. t = 0–3 sheet: the post at frame 0 (gold), over the shoulder into the valley, the hunter's ridge, aerial · 4–6 light strip (yard, grey, moon) on the valley view ·
//   7 … 20 the original world views in order: 7 frame0 · 8 hideBack (from the slope up to the forest edge, against the sun) · 9 valley · 10 road (day) · 11 fromHunter · 12 hunter's hide ·
//   13 hunter's ridge · 14 marker field · 15 aerial with field · 16 aerial · 17 frame0 (day) · 18 valley (day) · 19 hideBack (day) · 20 hunter (day).
import * as THREE from 'three';
import { rng, clamp, sst, lerp, fbm } from '../core/util.js';
import { makeZones, makeLight } from '../core/world.js';
import * as S from '../kit/winter_snow.js';
import { build as buildTrees } from '../kit/winter_trees.js';
import '../world/states_winter.js';

const { sin, hypot, abs, PI, floor } = Math;
// ── layout ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export const HIDE = { x: 0, z: 0 };                                   // the sniper's post (snow surface y = 0)
export const HUNTER = { x: 402, z: 18, y: -3 };                       // the hunter on the opposite ridge (≈ 400 m, a quarter mile)
export const OUTHOUSE = { x: 360, z: 12, r: 2.5, r1: 6, clear: 7, y: NaN };   // outhouse pad on the east slope: flat r 2.5 m blending out to 6 m, forest clearing r ≈ 7 m; y = pad height (computed below from groundH)
export const CAMP = { x: -70, z: 40, r: 13 };                         // clearing with the dugout in the forest behind the post
export const BATTERY = { x: 560, z: -120 };                           // spot for an enemy battery behind the ridge
export const FIELD = { x0: 26, x1: 124, z0: -36, z1: 46 };            // marker field on the slope below the post (a bullet over it flies 3–20 m high)
export const VAL = { floor: -20 };
export const roadX = z => 150 + 9 * sin(z / 85 + 1.0) + 3 * sin(z / 27);            // axis of the forest road (runs north–south)
export const streamX = z => 208 + 13 * sin(z / 58 + .4) + 5 * sin(z / 21 + 2.0);    // axis of the frozen stream
const edgeW = z => 5 * sin(z / 64) + 3 * sin(z / 29 + 2.1), edgeE = z => 6 * sin(z / 71 + 1.3) + 3 * sin(z / 33);   // waviness of the slope edges in plan

// snow height at (x, z). A pure function: the terrain, trees, props, characters and cameras all use it.
export function groundH(x, z) {
  const down = sst(5, 112, x - edgeW(z)), up = sst(302, 398, x - edgeE(z)), flat = down * (1 - up);   // flat = 1 on the valley floor
  let base = VAL.floor * down * (1 - up) + HUNTER.y * up;                                          // 0 → −20 → −3
  base += (fbm(x * .018 + 7.3, z * .018 + 3.1) - .5) * 2.4 * flat;                                 // long waves of the floor
  let det = (fbm(x * .09 + 31, z * .09 + 17) - .5) * .9 * (1 - .55 * flat) + (fbm(x * .5 + 5, z * .5 + 9, 3) - .5) * .12;   // bumps and small drifts
  det *= 1 - .9 * (1 - sst(1.6, 4.2, abs(x - roadX(z)))) * flat;                                   // the road is smoothed
  let h = base + det - 1.25 * (1 - sst(1.4, 6.5, abs(x - streamX(z)))) * flat;                     // stream bed
  { const dr = abs(x - roadX(z)); h += flat * (-.22 * (1 - sst(1.1, 2.0, dr)) + .17 * Math.exp(-Math.pow((dr - 2.5) / .6, 2))); }   // the road is worn 22 cm below its surroundings, ploughed snow along its edges
  h = lerp(h, 0, 1 - sst(2.6, 6.0, hypot(x - HIDE.x, z - HIDE.z)));                                // flat spot of the post
  h = lerp(h, HUNTER.y, 1 - sst(2.5, 6.0, hypot(x - HUNTER.x, z - HUNTER.z)));                     // flat spot of the hunter
  h = lerp(h, 0, .9 * (1 - sst(CAMP.r - 3, CAMP.r + 5, hypot(x - CAMP.x, z - CAMP.z))));           // camp clearing
  if (Number.isFinite(OUTHOUSE.y)) h = lerp(h, OUTHOUSE.y, 1 - sst(OUTHOUSE.r, OUTHOUSE.r1, hypot(x - OUTHOUSE.x, z - OUTHOUSE.z)));   // levelled outhouse pad
  return h;
}
OUTHOUSE.y = groundH(OUTHOUSE.x, OUTHOUSE.z);   // pad height = the natural terrain at its centre (the ~15° slope is levelled around it)

// distance of a point from the post → hunter line in plan (the view and the bullet path stay free)
export function sightDist(x, z) { const ax = HUNTER.x - HIDE.x, az = HUNTER.z - HIDE.z, t = clamp(((x - HIDE.x) * ax + (z - HIDE.z) * az) / (ax * ax + az * az)); return hypot(x - HIDE.x - ax * t, z - HIDE.z - az * t); }
// SUN LANE: in winter_gold the sun stands 14° above the horizon at azimuth SUN_AZ (direction TOWARD the sun in plan). 15 m trees cast shadows 60 m long, so a narrow lane is cut through the
// forest from the post toward the sun: the shaft falls on the sniper as a cone of light while the surroundings stay in long shadows with rays through the branches. Returns metres from the lane axis.
export const SUN_AZ = [-.9138, .4061];
export function sunLaneDist(x, z) { const t = clamp((x - HIDE.x) * SUN_AZ[0] + (z - HIDE.z) * SUN_AZ[1], 0, 130); return hypot(x - HIDE.x - SUN_AZ[0] * t, z - HIDE.z - SUN_AZ[1] * t); }
// forest density 0–1 at (x, z): 1 = dense spruce forest, 0 = none. Trees are planted ONLY through this function (kit/winter_trees.js forest()).
export function forestK(x, z) {
  const xw = x - edgeW(z), xe = x - edgeE(z); let k;
  if (xw < -2) k = sst(-2, -9, xw);                                         // west plateau: dense forest from the edge
  else if (xw < 112) k = .22 * (1 - sst(20, 112, xw)) + .03;                // slope: sparse spruces and saplings, fewer downhill
  else if (xe < 300) k = .02;                                               // valley floor: almost nothing (bushes along the stream are placed separately)
  else k = .05 + .95 * sst(404, 436, xe);                                   // east slope almost bare, forest starts at the ridge: the hunter (x = 402) lies at its edge with the sun in his face
  k *= sst(5.5, 13, sightDist(x, z));                                       // free view post → hunter (±5.5 m band empty)
  k *= sst(3.0, 6.5, sunLaneDist(x, z));                                    // lane toward the sun
  k *= sst(4.2, 8, hypot(x - HIDE.x, z - HIDE.z));                          // around the post only the anchored trees (P.hideTree, P.frameTrees)
  k *= sst(3.5, 7, hypot(x - HUNTER.x, z - HUNTER.z));                      // the hunter's hide
  k *= sst(OUTHOUSE.clear - 1, OUTHOUSE.clear + 1.5, hypot(x - OUTHOUSE.x, z - OUTHOUSE.z));   // clearing around the outhouse
  k *= sst(CAMP.r - 2, CAMP.r + 3, hypot(x - CAMP.x, z - CAMP.z));          // camp clearing
  k *= sst(2.2, 5, abs(x - roadX(z))) * sst(2, 6, abs(x - streamX(z)));     // road and stream
  return clamp(k);
}
// anchors of characters and props (world coordinates; y = height above the snow at that point; yaw around Y, 0 = facing +Z, PI / 2 = facing +X)
export const P = {
  hero: { pos: [-.40, 0, 0], yaw: PI / 2 },                 // the prone sniper: point on the snow under the chest; head and rifle aim east (+X)
  heroHead: [.28, .31, -.02],                               // head centre while aiming (cheek on the stock)
  rifle: { butt: [.20, .33, .07], muzzle: [1.39, .345, .07] },   // rifle while aiming: butt plate and muzzle (1.19 m, the axis almost level, aimed at the hunter)
  parapet: { x0: .62, x1: 1.18, h: .27, halfW: 1.25 },      // packed snow wall in front of the sniper: from x0 to x1, height h, half width (arc around the sniper); a saddle for the rifle in the middle
  ledge: { x0: 1.18, x1: 2.9, halfW: .9 },                  // smooth frozen patch in front of the wall (under the muzzle); a shot blows the powder snow off it
  hideTree: { pos: [-1.2, 0, -2.4], h: 13.5 },              // big spruce over the post on the NORTH side (the WSW sun must reach the sniper under its branches); lowest branches 0.9 m above the snow reach over him
  skis: { pos: [-2.8, 0, 1.8] },                            // skis and poles stuck in the snow
  frameTrees: [{ pos: [17, 0, -4.8], h: 9 }, { pos: [20, 0, 5.4], h: 7.5 }],   // two spruces on the slope; the bullet path passes between them
  hunter: { pos: [HUNTER.x, HUNTER.y, HUNTER.z], yaw: -PI / 2 },   // the hunter lies facing west (toward the post and the sun)
  hunterCover: { log: [HUNTER.x - 1.05, HUNTER.y, HUNTER.z + .95], rock: [HUNTER.x + .4, HUNTER.y, HUNTER.z + 2.4] },   // a log ACROSS in front of the hunter (north–south axis) as a rifle rest; a boulder south of him
  heroStand: { pos: [1.9, 0, .25], yaw: PI / 2 },           // the sniper standing IN FRONT of the wall on the ice patch (under the big spruce there is no headroom: branch roof 0.9 m above the snow within 3 m of the trunk)
  recruits: [{ pos: [1.55, 0, 1.12], yaw: PI / 2 }, { pos: [1.55, 0, -.62], yaw: PI / 2 }],   // two tall soldiers right beside him (9:16 is narrow: 0.87 m apart, camera ~4.8 m)
  dugoutDoor: { pos: [CAMP.x + 3.2, 0, CAMP.z], yaw: PI / 2 },   // the dugout door faces east toward the post
};
export const ZONES = { front: [0, 0], valley: [200, 0], hunter: [HUNTER.x, HUNTER.z], camp: [CAMP.x, CAMP.z] };   // place centres [x, z]: makeZones.show moves the sky distance there
// calm places where the snow terrain is NOT displaced (anchors in P assume the surface y = groundH): the post (pit, wall, ice), the hunter's hide, the camp clearing, the road, the stream
export function calm(x, z) {
  const pa = P.parapet, le = P.ledge, ex = (x - HIDE.x - (le.x1 - 1.7) / 2) / ((le.x1 + 1.7) / 2 + .35), ez = (z - HIDE.z) / (Math.max(pa.halfW, le.halfW) + .3);
  let c = Math.max(1 - sst(1, 1.38, hypot(ex, ez)), 1 - sst(2.4, 5, hypot(x - HUNTER.x, z - HUNTER.z)), .85 * (1 - sst(CAMP.r - 3, CAMP.r + 4, hypot(x - CAMP.x, z - CAMP.z))));
  if (x > 100 && x < 270) c = Math.max(c, 1 - sst(1.8, 4, abs(x - roadX(z))), .8 * (1 - sst(3, 7, abs(x - streamX(z)))));
  return c;
}
export const WORLD = { groundH, HIDE, P, calm };
const HX = HUNTER.x, HZ = HUNTER.z, HY = HUNTER.y;
// named views [pos, look, fov] (world sheet and starting points for a film)
export const CAMS = {
  frame0: [[2.5, 1.0, 3.4], [.5, .30, 0], 40],                                   // the sniper in side light in front of the dark forest
  hideBack: [[29, groundH(29, -12.6) + 1.5, -12.6], [0, 2.8, 0], 50],             // from the slope up to the forest edge, straight against the sun (camera on the extension of the sun lane)
  valley: [[-3.6, 2.7, 1.6], [120, -14, 6], 50],                                 // over the sniper's shoulder into the valley
  road: [[roadX(-40) + 1.6, groundH(roadX(-40) + 1.6, -40) + 1.5, -40], [roadX(-120), groundH(roadX(-120), -120) + 1.2, -120], 52],   // the road in the valley
  fromHunter: [[HX + 2.6, HY + 1.3, HZ + 1.3], [0, .5, 0], 26],                  // from the hunter to the post, against the sun
  hunter: [[HX - 5.2, HY + .9, HZ - 2.2], [HX + .4, HY + .5, HZ], 40],          // the hunter's hide from the front side
  hunterRidge: [[300, groundH(300, 10) + 2.2, 10], [HX, HY + 2, HZ], 40],        // the hunter's ridge in low sun
  field: [[40, groundH(40, 2) + 4, 2], [112, -19, 6], 52],                       // the marker field along the bullet path
  aerial: [[130, 62, 115], [70, -9, 0], 46],
};

const tryImport = async p => { try { return await import(p); } catch (e) { return null; } };

export async function build(ctx, o = {}) {
  S.useWorld(WORLD);
  const K = await buildTrees(ctx), gy = groundH, group = new THREE.Group(); group.name = 'zone:front'; ctx.scene.add(group);
  const GEAR = o.gear !== undefined ? o.gear : await tryImport('../props/winter_gear.js'), SOV = o.soviet !== undefined ? o.soviet : await tryImport('../props/soviet_kit.js');
  const put = (a, x, z, ry = 0, dy = 0, parent = group) => { const g = a.group || a; g.position.set(x, gy(x, z) + dy, z); g.rotation.y = ry; parent.add(g); return a; };
  // ── sky and distance ──
  let sky = o.sky; if (sky === undefined) { sky = await (await import('../world/sky_winter.js')).build(ctx); }
  const zones = makeZones(ctx, { centers: ZONES, sky: sky || null }), setLight = makeLight(ctx, { sky: sky || null });
  // ── terrain: two fine centres (post, hunter), one is on at a time ──
  const tHide = S.terrain(ctx, { h: gy, cx: 0, cz: 0, rings: [[10, .12], [42, .4], [150, 1.5], [620, 5]] }), tHunt = S.terrain(ctx, { h: gy, cx: HX, cz: HZ, rings: [[9, .14], [34, .45], [140, 1.6], [640, 5]] });
  group.add(tHide.group, tHunt.group); tHunt.group.visible = false;
  // ── forest: west part with near trees at the post, east part at the hunter. avoid = camera spots ──
  const avoid = [{ x: 3.2, z: 3.0, r: 4.2 }, { x: 7, z: 0, r: 4 }, { x: 29, z: -12.6, r: 4 }, { x: 14, z: -6, r: 5 }, { x: -3.5, z: 1.5, r: 2.2 }, { x: HX - 4.5, z: HZ - 1.8, r: 3.5 }, ...(o.avoid || [])];
  const fW = K.forest({ area: { x0: -280, x1: 300, z0: -330, z1: 330 }, density: forestK, h: gy, seed: 56, near: { x: 0, z: 0 }, rNear: 48, rMid: 180, avoid });
  const fE = K.forest({ area: { x0: 300, x1: 600, z0: -330, z1: 330 }, density: forestK, h: gy, seed: 57, near: { x: HX, z: HZ }, rNear: 34, rMid: 170, avoid });
  group.add(fW.group, fE.group);
  // ── the post: big spruce, two spruces on the slope, the wall, the ice patch, drifts, tracks, small things ──
  const hideTree = put(K.hideTree({ h: P.hideTree.h, seed: 7 }), P.hideTree.pos[0], P.hideTree.pos[2], .6, -.03);
  const frameTrees = P.frameTrees.map((f, i) => put(K.spruce({ h: f.h, seed: 21 + i }), f.pos[0], f.pos[2], i * 1.7, -.05));
  const parapet = S.parapet(ctx, P.parapet), ledge = S.ledge(ctx, P.ledge); group.add(parapet.group, ledge.group);
  const dr = (w, d, h, seed, kind, x, z, yaw) => { const a = S.drift(ctx, { w, d, h, seed, kind }); a.group.position.set(x, gy(x, z) - .02, z); a.group.rotation.y = yaw; group.add(a.group); return a; };
  dr(3.4, 2.0, .55, 3, 'mound', -2.9, -1.0, .5); dr(2.6, 1.3, .32, 5, 'ripple', 1.7, 2.3, -.4); dr(3.0, 1.4, .4, 8, 'cornice', 3.6, -2.6, 1.1); dr(2.2, 1.2, .28, 9, 'ripple', 5.2, 1.6, .2);
  put(K.boulder({ r: .8, seed: 4 }), 3.5, -3.3, 1); put(K.log({ len: 3.6, r: .2, seed: 2 }), -3.4, 3.4, .9); put(K.stump({ r: .28, h: .45 }), 4.6, 3.2);
  for (const [x, z, h, s] of [[2.9, 1.5, .9, 1], [4.4, -1.2, 1.3, 2], [6.2, 2.4, 1.7, 3], [8.5, -3.1, 2.1, 4], [1.2, -3.0, 1.1, 5], [10.5, 3.9, 1.5, 6]]) put(K.sapling({ h, seed: s }), x, z, s);   // foreground: snowed-in saplings in front of the wall
  put(K.bush({ r: .9, seed: 3 }), 5.6, -4.4); put(K.birch({ h: 8.5, seed: 4 }), -5.2, 5.6, 1.2);
  const skiPath = []; for (let i = 0; i <= 26; i++) { const u = i / 26, x = lerp(P.dugoutDoor.pos[0] + 2, -2.2, u), z = lerp(P.dugoutDoor.pos[2], 1.5, u) + sin(u * 5.5) * 3.2 * sin(u * PI); skiPath.push([x, z]); }
  group.add(S.tracks(ctx, { pts: skiPath, kind: 'ski', h: gy }).group, S.tracks(ctx, { pts: [[-2.2, 1.5], [-1.6, 1.0], [-1.1, .5], [-.9, .1]], kind: 'boots', h: gy }).group);
  if (GEAR) { const g = (f, x, z, ry, a) => { try { if (GEAR[f]) put(GEAR[f](ctx, a || {}), x, z, ry); } catch (e) { console.warn('winter_front: gear.' + f + ' failed: ' + e.message); } };
    g('skis', P.skis.pos[0], P.skis.pos[2], .5); g('cartridges', .58, .46, -.3, { n: 5 }); g('tin', -.25, .62, .8); g('bread', -.02, .7, 1.4, { bites: 1 }); }
  // ── valley: the sled road, the frozen stream with bushes, a log footbridge, telephone poles ──
  const road = []; for (let z = -300; z <= 300; z += 6) road.push([roadX(z), z]); group.add(S.tracks(ctx, { pts: road, kind: 'sled', h: gy }).group);
  { const pos = [], idx = [], W = 1.7; let n = 0; for (let z = -320; z <= 320; z += 2.5) { const x = streamX(z), y = gy(x, z) + .05; pos.push(x - W, y, z, x + W, y, z); if (n) idx.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2); n++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, S.snowMaterial(ctx, { ice: 1 })); m.receiveShadow = true; m.name = 'stream'; group.add(m); }
  { const bz = -60, bx = streamX(bz); for (let i = 0; i < 7; i++) { const lg = K.log({ len: 5.0, r: .19, seed: 30 + i, snow: .6 }); lg.group.position.set(bx, gy(bx - 2.6, bz) + .16, bz - 1.26 + i * .42); group.add(lg.group); } }   // log footbridge over the stream
  const R = rng(91); for (let z = -220; z <= 220; z += 7 + R() * 9) { const sgn = R() < .5 ? -1 : 1; put(K.bush({ r: .7 + R() * .7, seed: floor(R() * 50) }), streamX(z) + sgn * (2.6 + R() * 2.2), z + R() * 3, R() * 6); }
  if (SOV && SOV.poles) { try { const pts = []; for (let z = -280; z <= 280; z += 46) pts.push([roadX(z) + 4.2, z]); const pl = SOV.poles(ctx, { pts, h: 7, ground: gy }); group.add(pl.group || pl); } catch (e) { console.warn('winter_front: poles failed: ' + e.message); } }
  for (const [x, z, r, s] of [[62, -18, 1.3, 7], [96, 22, 1.0, 8], [131, -9, 1.5, 9], [176, 31, 1.1, 10], [252, -24, 1.4, 11], [318, 9, 1.2, 12]]) put(K.boulder({ r, seed: s }), x, z, s);   // boulders on the slopes
  // ── marker field on the slope (optional); no markers right under the bullet path (a camera flies 3 m above the ground there) ──
  let field = null; if (SOV && SOV.markerField) { try { field = SOV.markerField(ctx, { area: FIELD, n: 500, h: gy, seed: 5, skip: (x, z) => sightDist(x, z) < 1.5 }); field.group.visible = false; group.add(field.group); } catch (e) { console.warn('winter_front: markerField failed: ' + e.message); } }
  // ── the hunter's hide: fallen log, boulder, drift, saplings ──
  const hc = P.hunterCover; put(K.log({ len: 2.4, r: .15, seed: 6 }), hc.log[0], hc.log[2], PI / 2 + .06); put(K.boulder({ r: .9, seed: 13 }), hc.rock[0], hc.rock[2], 2);
  dr(2.8, 1.3, .34, 14, 'ripple', HX - 1.6, HZ + .3, PI / 2); put(K.sapling({ h: 1.3, seed: 8 }), HX - 2.4, HZ - 2.6); put(K.sapling({ h: 1.0, seed: 9 }), HX - 3.1, HZ + 2.2);
  // ── air: glittering ice dust in the light at the post and at the hunter, wind over the slope ──
  const air = [S.iceDust(ctx, { box: [-8, .1, -7, 10, 5.5, 7], n: 2600 }), S.spindrift(ctx, { h: gy, box: [3, .02, -16, 46, .35, 16], n: 520 }), S.iceDust(ctx, { box: [HX - 9, HY + .1, HZ - 7, HX + 6, HY + 5, HZ + 7], n: 1600, seed: 12 })];
  for (const a of air) group.add(a.group);
  // ── shadow-map framing of a shot (target height cy is honoured: the sun is placed `dist` m from (cx, cy, cz)) ──
  const shadow = ({ cx = 2, cy = 0, cz = 0, half = 30, dist = 110 } = {}) => { const c = ctx.sun.shadow.camera, R2 = half * 2.2 + 40, near = Math.max(1, dist - R2), far = dist + R2;
    if (c.right !== half || c.near !== near || c.far !== far) { Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near, far }); c.updateProjectionMatrix(); }
    ctx.sun.target.position.set(cx, cy, cz); ctx.sun.position.copy(ctx.sunDir).multiplyScalar(dist).add(ctx.sun.target.position); ctx.sun.target.updateMatrixWorld(); ctx.sun.updateMatrixWorld(); };
  let near = 'hide'; const setNear = w => { if (w === near) return; near = w; tHide.group.visible = w === 'hide'; tHunt.group.visible = w === 'hunter'; };
  const setField = on => { if (field) field.group.visible = !!on; };
  const spots = { hero: P.hero, heroStand: P.heroStand, recruits: P.recruits, hunter: P.hunter };
  return { group, sky, zones, setLight, S, K, hideTree, frameTrees, parapet, ledge, field, air, setField, setNear, shadow, cams: CAMS, spots, terrain: { hide: tHide, hunter: tHunt },
    update(t) { fW.update(t); fE.update(t); for (const a of air) a.update(t); if (sky && sky.update) sky.update(t); } };
}

// demo: world sheet with world/showcase.js (see the header for the views)
export async function demo(ctx) {
  const W = await build(ctx, { sky: false }), { showcase } = await import('../world/showcase.js');
  const far = { cx: 150, cz: 0, half: 240, dist: 620 }, post = { cx: 2, cz: 0, half: 30, dist: 110 }, hunt = { cx: HX, cz: HZ, half: 26, dist: 110 };
  const cam = (c, state, shadow, o = {}) => ({ pos: CAMS[c][0], look: CAMS[c][1], fov: CAMS[c][2], state, shadow, cam: c, ...o });
  const views = [
    cam('frame0', 'winter_gold', post), cam('hideBack', 'winter_gold', { cx: 10, cz: 0, half: 46, dist: 160 }), cam('valley', 'winter_gold', far), cam('road', 'winter_day', { cx: roadX(-70), cz: -70, half: 70, dist: 220 }),
    cam('fromHunter', 'winter_gold', far, { near: 'hunter' }), cam('hunter', 'winter_gold', hunt, { near: 'hunter' }), cam('hunterRidge', 'winter_gold', { cx: 360, cz: 10, half: 110, dist: 320 }, { near: 'hunter' }),
    cam('field', 'winter_gold', { cx: 80, cz: 4, half: 90, dist: 280 }, { field: 1 }), cam('aerial', 'winter_gold', far, { field: 1 }), cam('aerial', 'winter_gold', far),
    cam('frame0', 'winter_day', post), cam('valley', 'winter_day', far), cam('hideBack', 'winter_day', { cx: 10, cz: 0, half: 46, dist: 160 }), cam('hunter', 'winter_day', hunt, { near: 'hunter' }),
  ];
  const box = new THREE.Box3(new THREE.Vector3(-6, -1, -6), new THREE.Vector3(8, 6, 6));   // the post (the world itself spans 900 m; the sheet views below replace the auto angles)
  const sc = await showcase(ctx, W.group, { state: 'winter_gold', box, ground: false, figure: false, views,
    onView: (i, v) => { W.setNear(v.near || 'hide'); W.setField(v.field); } });
  // sheet angles = four views of the world itself; the strip shows the valley view in the pack states
  const sheet = [views[0], views[2], { ...views[6] }, { ...views[9] }].map(v => ({ ...v, sheet: false }));
  for (let i = 0; i < 4; i++) sc.views[i] = sheet[i];
  for (let i = 4; i < 7; i++) sc.views[i] = { ...views[2], state: sc.views[i].state };
  return { ...sc, update(t) { sc.update(t); const v = sc.views[Math.min(sc.views.length - 1, Math.max(0, floor(t + 1e-6)))];
    if (v.cam === 'frame0') ctx.setFocus(new THREE.Vector3(.4, .35, 0), { range: 1.6, max: 5 }); else ctx.setFocus(40, { max: 0 }); W.update(t); } };
}
