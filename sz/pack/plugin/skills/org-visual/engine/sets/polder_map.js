// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/polder_map.js: the MAP of the flooded polder (Holland, 17th century): one shared contract for polder_ground, polder_water, props/polder_sluice and
// props/polder_buildings. Terrain height, surface zones, anchors, the flood level, the palette and the light state 'polder' all live here; the other modules read them.
// Units: metres, Y up, map coordinates (a module placed with o.origin adds the origin; the map itself never moves).
// Plan: the main dike runs along X (crest centre z = -5, 1.7 m high). The POLDER (field, flood) lies on the +Z side, the high CANAL on the -Z side (z -22 … -10.6).
//   A brick sluice with a timber gate sits in the dike at x = 0 (opening at z = -1.6); water runs from it toward +Z into a cabbage field (x -16 … 9.5, z 1.5 … 34).
//   Drainage ditches cross the polder; a raised cross road at x = 38 is the dry edge of the flood; beyond x = 44 lies dry farmland with a dirt road (z ≈ 14).
//   A mound (terp) at x = 62 carries the big mill and the farm; small mills, willows, tree clumps and towns stand on the horizon.
// Flood: levelAt(flood) → water level (m). flood 0 = 8 inches above the field, 1 = 16 inches (the full flood); -1 = ground level (only ditches and hollows hold water).
// Views of the episode: A looks toward -Z at the sluice (sun from the right, flat side light), C looks toward +X across the flooded field to the mound (backlight, glitter on the water).
// Light: registers the state 'polder' (clear summer noon, sun 30° high from +X/+Z, warm key, saturated blue sky) when it is imported.
// API: height(x, z), zones(x, z) → { path, field, yard, canal, onDike, notch, dry }, waterLevelAt(x, z, level), glslWater() (GLSL waterLevel(vec3, float)),
//   levelAt(flood), P (anchors), DIKE, CANAL, MOUND, CROSS, DRY_X, FIELD, WASH, DITCHES, NOTCH, POLDER, ROAD_Z, roadZ(x), roadY(x), IN, MARKS, PAL, SUN_DIR,
//   shared(ctx, o) → { org, uOrg, uLevel, level } (one per placed polder; the modules of one world share it through o.shared).
// Example: import * as PM from './polder_map.js'; const y = PM.height(6, 9); const lvl = PM.levelAt(1);
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { fbm, sst, clamp, lerp } from '../core/util.js';

// ── terrain ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const DIKE = { z: -5.0, half: 1.7, H: 1.7, run: 3.9 };              // crest z in [-6.7, -3.3], 1.7 m high; toe on the polder side at z = +0.6
export const CANAL = { z0: -22.0, z1: -10.6, bed: -0.7, level: 1.02 };     // canal behind the dike (high water that floods the polder); a far bank beyond it (y ≈ 1.2)
export const MOUND = { x: 62.0, z: 3.0, rx: 10.0, rz: 8.5, H: 1.75 };      // mound (terp) at the dike on dry ground: the big mill and the farm
export const CROSS = { x: 38.0, half: 5.0, H: 1.25, run: 3.2 };            // raised cross road on high ground (runs along Z): the dry edge of the flood
export const DRY_X = 44.0;                                                  // beyond the cross road (x > 44) dry farmland
export const FIELD = { x0: -16.0, x1: 9.5, z0: 1.5, z1: 34.0, row: 0.9, step: 0.7 };   // cabbage field: rows along X (parallel to the dike), rows 0.9 m apart in Z, heads every 0.7 m in X
export const WASH = { x: 1.5, z: 3.4 };                                     // in front of the sluice (|x| < 1.5 and z < 3.4) the stream tore the cabbages out: only a few float there
export const DITCHES = { alongZ: [-18.6], alongX: [36.6, 70.0], w: 2.4, d: 0.65 };   // drainage ditches in the polder (darker bands under water)
export const NOTCH = { x: 2.05, z0: -2.6, z1: 0.6 };                       // cut in the dike slope for the brick sluice: |x| < 2.05, z in [-2.6, 0.6], floor y ≈ 0

const bump = (x, z) => (fbm(x * .06 + 3.1, z * .06 + 7.7, 3) - .5) * .12 + (fbm(x * .45, z * .45, 2) - .5) * .035;
const prof = (d, half, H, run) => { const t = clamp((half + run - d) / run); return H * (t * t * (3 - 2 * t) * .45 + t * .55); };
// dirt road on the dry land (centre of the dirt band in polder_ground): levelled so walkers do not float
export const ROAD_Z = 14.0, roadZ = x => ROAD_Z - Math.sin(x * .045) * .7, roadY = x => 1.05 + sst(90, 420, x) * 2.2;
export function height(x, z) {
  const dz = z - DIKE.z;
  if (dz < -DIKE.half) {
    // canal side
    const dike = prof(-dz, DIKE.half, DIKE.H, DIKE.run) + bump(x * 2, z * 2) * .25;
    if (z > CANAL.z1 - 2.0) return lerp(dike, CANAL.bed, sst(CANAL.z1 + .4, CANAL.z1 - 2.0, z));
    if (z > CANAL.z0 + 2.0) return CANAL.bed + bump(x, z) * .5;
    return lerp(1.2 + bump(x, z) + sst(-30, -200, z) * 1.2, CANAL.bed, sst(CANAL.z0 - 1.0, CANAL.z0 + 2.0, z));   // far bank and the land behind it
  }
  let y = bump(x, z);
  const inPolder = sst(.6, 3.5, z) * sst(CROSS.x - 8, CROSS.x - 10, x);
  for (const d of DITCHES.alongZ) y -= DITCHES.d * (1 - sst(DITCHES.w * .25, DITCHES.w * .5, Math.abs(x - d))) * inPolder;
  for (const d of DITCHES.alongX) y -= DITCHES.d * (1 - sst(DITCHES.w * .25, DITCHES.w * .5, Math.abs(z - d))) * inPolder;
  y = lerp(y, 1.05 + bump(x * .5, z * .5) * 3 + sst(90, 420, x) * 2.2, sst(DRY_X - 6, DRY_X + 2, x));                                   // dry land beyond the cross road
  { const r = (1 - sst(2.6, 7.5, Math.abs(z - roadZ(x)))) * sst(DRY_X + 6, DRY_X + 16, x); if (r > 0) y = lerp(y, roadY(x), r); }      // the dirt road: level
  y = Math.max(y, prof(Math.abs(x - CROSS.x), CROSS.half, CROSS.H, CROSS.run));                                                          // cross road
  const m = Math.hypot((x - MOUND.x) / MOUND.rx, (z - MOUND.z) / MOUND.rz); y = Math.max(y, MOUND.H * (1 - sst(.62, 1.0, m)) + bump(x, z) * .4);   // mound
  y = Math.max(y, prof(Math.abs(dz), DIKE.half, DIKE.H, DIKE.run) + bump(x * 2, z * 2) * .25);                                          // main dike
  if (Math.abs(x) < NOTCH.x + .5 && z > NOTCH.z0 - .5 && z < NOTCH.z1 + .4) {
    // cut for the sluice
    const k = (1 - sst(NOTCH.x, NOTCH.x + .5, Math.abs(x))) * sst(NOTCH.z0 - .5, NOTCH.z0, z); y = lerp(y, Math.min(y, .02), k);
  }
  return y;
}
// surface zones (weights 0-1): ground material and grass density
export function zones(x, z) {
  const onDike = 1 - sst(DIKE.half - .15, DIKE.half + .5, Math.abs(z - DIKE.z));
  const path = Math.max(onDike * (1 - sst(.55, 1.05, Math.abs(z - DIKE.z + .2 + Math.sin(x * .21) * .12))), 1 - sst(1.6, 2.7, Math.abs(x - CROSS.x)));   // footpath on the crest, road on the cross road
  const field = sst(FIELD.x0 - .6, FIELD.x0 + .4, x) * sst(FIELD.x1 + .6, FIELD.x1 - .4, x) * sst(FIELD.z0 - .6, FIELD.z0 + .4, z) * sst(FIELD.z1 + .6, FIELD.z1 - .4, z);
  const yard = 1 - sst(.3, .66, Math.hypot((x - MOUND.x) / MOUND.rx, (z - MOUND.z) / MOUND.rz));                                                           // trodden yard on the mound
  const canal = sst(CANAL.z1 + .8, CANAL.z1 - .4, z) * sst(CANAL.z0 - .4, CANAL.z0 + .8, z);
  const notch = (1 - sst(NOTCH.x, NOTCH.x + .5, Math.abs(x))) * sst(NOTCH.z0 - .5, NOTCH.z0, z) * sst(NOTCH.z1 + 2.2, NOTCH.z1, z);                         // around the sluice: mud, no grass
  const dry = sst(DRY_X - 4, DRY_X + 2, x);                                                                                                               // dry farmland (fields, meadows)
  return { path, field, yard, canal, onDike, notch, dry };
}

// ── anchors (map coordinates) ──────────────────────────────────────────────────────────────────────────────────────────
const g = (x, z, dy = 0) => new THREE.Vector3(x, height(x, z) + dy, z);
export const P = {
  // SLUICE in the dike (brick, timber frame, plank gate); water runs out of it toward +Z into the field
  gate: new THREE.Vector3(0, 0.10, -1.60),          // centre of the sill of the opening; gate plane z = -1.60; clear opening gateW x gateH
  gateW: 1.15, gateH: 0.95,
  wheel: new THREE.Vector3(0, 2.40, -1.38),         // centre of the winch wheel; axis +Z (the wheel faces view A), in front of the top beam of the frame
  wheelR: 0.74,                                     // radius to the middle of the handles (rim ≈ 0.58)
  platformY: 1.10,                                  // brick platform left of the frame (x in [-1.95, -0.72], z in [-2.3, -0.45])
  stand: new THREE.Vector3(-1.04, 1.10, -1.24),     // feet of a person working the wheel (on the platform, just in front of the wheel)
  pole: g(0.90, 0.90),                              // water gauge in the water in front of the sluice: red and white bands, numbers 8 / 12 / 16 inches above the field
  animal: g(6.5, 8.6),                              // spot of an animal standing in the flooded field (view C); ANIMAL_LEGS = leg offsets in Z
  mill: g(60.5, 1.4), farm: g(69.4, 4.4), hay: [g(65.0, 8.4), g(67.6, 9.5)],   // big mill and farm on the mound (silhouette in view C)
  millFar: g(16.0, -62.0), millFar2: g(-27.0, -85.0), // mills on the far bank of the canal (background of view A: right and a small one left)
  farMills: [[150, -4.6], [84, -47], [170, 58], [250, -4.8], [150, -70], [-58, -52], [62, -150], [-140, -70]],   // [x, z] of small mills in the distance
  capital: [-720, 62],                              // the capital on the western horizon
  town: [420, 30], townFarBank: [-24, -310],        // town with a church spire on the horizon of view C; a smaller silhouette beyond the canal for view A
  willowsFarBank: Array.from({ length: 26 }, (_, i) => [-74 + i * 6.4 + ((i * 7) % 3 - 1) * .5, CANAL.z0 - 1.6 - ((i * 5) % 3) * .35]),
  willowsDike: Array.from({ length: 12 }, (_, i) => [46 + i * 9.5, 1.3 + ((i * 5) % 3 - 1) * .25]).filter(([x]) => Math.abs(x - 62) > 12),   // at the toe of the main dike beyond the cross road (off the mound)
  willowsDitch: [...Array.from({ length: 7 }, (_, i) => [-13 + i * 7.6, 38.3 + ((i * 5) % 3 - 1) * .3]), ...Array.from({ length: 7 }, (_, i) => [-20.0, 4 + i * 8.6])],   // along the ditches, standing in the water
  fieldGate: g(8.0, 35.2),                          // field gate (sticks out of the water)
  edge: { x: CROSS.x - 5.4, z0: 1.6, z1: 44.0 },    // dry edge of the flood on the cross road (a crowd or an army stops here, facing -X)
  road: { z: 14.0, x0: DRY_X + 22, x1: 330 },       // dirt road on the dry land toward the east
};
export const ANIMAL_LEGS = [-0.72, -0.44, 0.40, 0.70];   // leg offsets in Z of an animal at P.animal (water rings, no cabbages under the hooves)

// ── flood level ────────────────────────────────────────────────────────────────────────────────────────────────────────
export const IN = 0.0254, MARKS = [8, 12, 16];                          // gauge marks in inches above the field
export const levelAt = (flood = 1) => lerp(8 * IN, 16 * IN, flood) + .004;   // water level of the polder (m): flood 0 = 8 in, 1 = 16 in, -1 = 0 in
export const LEVEL_MAX = levelAt(1);                                    // full flood (wet line on the brickwork, sparse grass under water)

// ── palette (sRGB hex) ─────────────────────────────────────────────────────────────────────────────────────────────────
export const PAL = {
  grassLit: '#9ac84d', grassTip: '#b4e05c', grassBase: '#3f6a1c', grassShade: '#3d532d', grassDeep: '#17331b', meadowFar: '#6ca344', fieldYellow: '#ac9e5d',
  soil: '#6b5536', dirtPath: '#8d764f', mud: '#5a4630', cabbage: '#b9d98a', cabbageDark: '#5f9a4a',
  stone: '#aba495', stoneLight: '#beb8ab', stoneJoint: '#5a554b', brick: '#a8553a', brickDark: '#7d3c2a', mortar: '#cdbfa6',
  wood: '#775428', woodLight: '#9a6c35', woodDark: '#49311f', woodGold: '#c08a3c', tar: '#2f2a26', thatch: '#b29a5a', thatchDark: '#7d6a3c', sail: '#ece2c6', iron: '#3a3d42',
  skyZenith: '#2f66c8', skyHorizon: '#7fb2ea', cloud: '#f4f6fb', cloudShade: '#9fb1d8', haze: '#bcd3ee',
  water: '#2f6f9a', waterShallow: '#5f9bb0', foam: '#f2f7fa',
  red: '#c8352b', white: '#f3efe6', ink: '#17161a',
};
// water level at (x, z): polder = level, canal = CANAL.level, elsewhere -1e3 (no water). The same logic in GLSL: glslWater()
export const POLDER = { zMin: 0.25, xMax: CROSS.x - CROSS.half - CROSS.run + 1.2 };
export const waterLevelAt = (x, z, wy) => (z > POLDER.zMin && x < POLDER.xMax ? wy : (z > CANAL.z0 - .6 && z < CANAL.z1 + .6 ? CANAL.level : -1e3));
export const glslWater = () => `float waterLevel(vec3 w, float wy){ return (w.z > ${POLDER.zMin.toFixed(2)} && w.x < ${POLDER.xMax.toFixed(2)}) ? wy : ((w.z > ${(CANAL.z0 - .6).toFixed(2)} && w.z < ${(CANAL.z1 + .6).toFixed(2)}) ? ${CANAL.level.toFixed(3)} : -1000.0); }`;
// direction TO the sun (30° high). View A (toward -Z): sun from the right and slightly behind the camera, flat side light on the sluice front, long shadows to the left.
// View C (toward +X): sun ahead and slightly right: backlight, shadows toward the camera, glitter on the water, the mill in shadow lit by the sky.
export const SUN_DIR = new THREE.Vector3(0.80, 0.50, 0.33).normalize();

// ── light state 'polder' (the episode's stage and post numbers) ────────────────────────────────────────────────────────
export const POST_POLDER = { aoStr: .7, aoRad: .7, fogH: .035, fogY: 0, fogMax: .93, fogInt: 0, thr: 3.0, bloom: .28, expo: 1.0, contrast: .36, sat: 1.52, sharp: .4, vig: 0, lift: 0, split: 0,
  dofMax: 0, farL: 0, farA: 0, uwDen: 0, caust: 0, cs: .2, rays: .32, rayCol: [1.0, .93, .78], tint: [1.03, 1.0, .965] };   // cs = soft cloud shadows in the distance, rays = sun rays when looking into the sun
export const SH_POLDER = { half: 50, cx: 14, cz: 4, dist: 110, near: 10, far: 210, bias: -.00025, normalBias: .035 };   // 100 x 100 m around the sluice and the flooded field
if (!L.STATES.polder) Object.assign(L.STATES, { polder: { sun: SUN_DIR.clone(), col: [1.0, .93, .80], I: 4.6, env: .9, fog: ['#cbdff7', .0026, '#fffae7'], night: 0, lamps: 0,
  sky: [PAL.skyZenith, PAL.skyHorizon, '#3a4a40'], clouds: .4, post: POST_POLDER, shadow: SH_POLDER, puppet: { key: [1.0, .96, .90], amb: [.80, .86, 1.0] },
  label: 'flooded polder, clear summer noon: sun 30° high from the right of view A, saturated blue sky, glitter on the water toward the sun' } });

// ── shared state of one placed polder: origin (o.origin, default [0, 0, 0]) and the water level (uniform, map coordinates) ──
export function shared(ctx, o = {}) {
  if (o.shared) return o.shared;
  const org = new THREE.Vector3(...(o.origin || [0, 0, 0])), lv = levelAt(o.flood ?? 1);
  const S = { org, uOrg: { value: org.clone() }, uLevel: { value: lv }, level: lv,
    setFlood(f) { S.setLevel(levelAt(f)); }, setLevel(y) { S.level = y; S.uLevel.value = y; } };
  return S;
}
