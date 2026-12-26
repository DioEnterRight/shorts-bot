// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/town_kit.js: shared layout, palette, light states and sky helper of the town cluster
// (sets/town_square.js, town_crossing.js, town_foliage.js, town_traffic.js, town_office.js, parking_lot.js, props/street_furniture.js, props/town_boards.js).
// Units and axes: metres, Y up, y = 0 = road surface. The centre of the crossroads is the origin; the main street runs along X (east = +X), the side street along Z (south = +Z).
// Plan: every arm has a 7 m road (2 lanes of LANE, traffic on the RIGHT), a red bike lane of BIKE on both sides, then a sidewalk of WALK with a curb of CURB.
//   ARM = half width of an arm from its axis to the facades (8.5 m); SQ = half size of the square between the facades (25 m); ARM_LEN = length of the arms (70 m).
//   Before: stop lines at |axis| = STOP, zebras ZEBRA, splitter islands ISLAND (width ISLAND_W) with railings, 12 signals (SIGNALS) and a gantry over the east arm (GANTRY).
//   After: herringbone brick from facade to facade (into the arms to |axis| = 40), a round lawn island R_ISLAND, a ring of fountain nozzles R_FOUNT,
//   cars circle the island counter-clockwise (seen from above) on R_RING.
// Light states (registered here at module load, never overwriting a state of the same name):
//   town_mid    clear, slightly cool noon, sun 58° high from the north-north-east (the facades behind a camera looking west or south-east are lit), short hard shadows
//   town_gold   golden afternoon, sun 21° high exactly from the west (along the main street): the east half of the square is in golden backlight with long shadows
//   town_office morning sun through the office window (+X) for sets/town_office.js at its default origin
//   Each state carries skyPreset (preset of world/sky_simple.js or world/skies.js) and hemi ([sky, ground, intensity] fill light the town was lit with).
// townSky(ctx, states, { hemi }) → sky: builds the sky (world/skies.js when it exists, else world/sky_simple.js), bakes the sky light of every listed state into ctx.envs
//   (each bake keeps the earlier ones), adds the hemisphere fill once and leaves the first state applied. Use it in demos and films of this cluster.
// Example: import { townSky, SQ } from './town_kit.js'; const sky = await townSky(ctx, ['town_mid', 'town_gold']); ctx.setState('town_gold', false, true); sky.set('gold');
import * as THREE from 'three';
import * as L from '../core/layout.js';
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const LANE = 3.5, BIKE = 2.0, WALK = 3.0, CURB = .12, ARM = LANE + BIKE + WALK, SQ = 25, ARM_LEN = 70;
// from the centre outward: bike crossing 9.6–11.6, zebra 12.5–15.5, stop line 16 (cars wait before the zebra)
export const STOP = 16, ZEBRA = [12.5, 15.5], ISLAND = [16, 24], ISLAND_W = 1.6;
export const R_ISLAND = 8.5, R_FOUNT = 8.1, R_RING = 11.5;
export const LAYOUT = { LANE, BIKE, WALK, CURB, ARM, SQ, ARM_LEN, STOP, ZEBRA, ISLAND, ISLAND_W, R_ISLAND, R_FOUNT, R_RING };

// Signals of the before state: [x, z, rotation y (rad), arm, side]. The lamp face (local +Z) looks at the ONCOMING cars.
// Traffic on the right: arm E (cars drive toward −X) uses lane z = −LANE/2, arm W lane z = +LANE/2, arm S lane x = +LANE/2, arm N lane x = −LANE/2.
// near = at the stop line on the right, island = on the splitter island, far = beyond the crossroads on the right. Lamp centre about 3.2 m high.
const E = ARM - 2.6;
export const SIGNALS = [
  [ 16.4, -E,  Math.PI / 2, 'E', 'near'], [ 20, 0,  Math.PI / 2, 'E', 'island'], [-16.4, -E,  Math.PI / 2, 'E', 'far'],
  [-16.4,  E, -Math.PI / 2, 'W', 'near'], [-20, 0, -Math.PI / 2, 'W', 'island'], [ 16.4,  E, -Math.PI / 2, 'W', 'far'],
  [  E,  16.4, 0,          'S', 'near'], [0,  20, 0,           'S', 'island'], [  E, -16.4, 0,           'S', 'far'],
  [ -E, -16.4, Math.PI,    'N', 'near'], [0, -20, Math.PI,     'N', 'island'], [ -E,  16.4, Math.PI,     'N', 'far'],
];
export const LANES = { E: { axis: 'x', dir: -1, off: -LANE / 2 }, W: { axis: 'x', dir: 1, off: LANE / 2 }, S: { axis: 'z', dir: -1, off: LANE / 2 }, N: { axis: 'z', dir: 1, off: -LANE / 2 } };
// gantry over the east arm beyond the island, facing the cars that come from the east
export const GANTRY = { x: 22, z: 0, span: 2 * ARM - 1, rotY: Math.PI / 2 };
// signal of the hero view: arm E, near (at the stop line, x 16.4, z −5.9), lit toward the east; turned 0.42 rad toward the hero camera so the red lamp shines into the lens
export const HERO_SIGNAL = 0, HERO_TURN = .42;
// sign clusters of the before state: [x, z, rotation y]; kinds cycle 'a', 'b', 'c' (props/street_furniture.js signs())
export const SIGNPOS = [[10.2, 10.4, -.6], [-10.4, 10.2, 2.4], [10.3, -10.5, -2.2], [-10.2, -10.4, 1.0], [14.5, 6.6, -1.2], [-6.8, 14.8, .2],
  [26.2, -5.85, 1.5], [23.3, -5.9, 1.7], [20.4, -5.85, 1.45], [27.2, 6.6, 1.6], [20.6, 6.7, 1.75], [16.72, 0, Math.PI / 2]];
// hero camera of the town: low on the north sidewalk of the east arm, looking west-south-west at the hero signal (red lamp toward the lens), the crossroads behind it
export const CAM0 = { pos: [21.4, 1.2, -8.8], look: [16.4, 2.6, -5.6], fov: 64 };

// ── palette (sRGB hex) the town was designed with ──
export const TOWN_PAL = {
  asphalt: '#3b3d42', asphaltL: '#4a4c52', paint: '#eeeee8', bikeLane: '#a8483f', curb: '#b9b6ae', walk: '#c9c2b6', walkD: '#a9a296',
  brick: '#b8573a', brickL: '#d07a52', brickD: '#8d3e2a', granite: '#d8d2c6', grass: '#5f9a3c', grassD: '#3f7a2c', water: '#bfe6ff',
  steel: '#9aa0a8', steelD: '#6b7078', signalBox: '#16171a', red: '#ff2a1a', amber: '#ffa21a', green: '#2bff6a', signBlue: '#1f5fbf', signRed: '#d42a2a',
  carRed: '#c2122a', carTeal: '#1f9a9a', carYellow: '#d9a21e', carWhite: '#ecebe6', carBlue: '#1f48c8', busRed: '#b5161e', busCream: '#efe4c4', scooter: '#6fb4e8',
  houseBrick: ['#9c3a2c', '#b0452f', '#8a3426', '#a8573c', '#7f2f25'], brownBrick: '#7a4a32', frame: '#f2efe6', door: '#2f6b45', roofSlate: '#3d434d', roofTile: '#b0482e', tower: '#f4f1ea', copper: '#5e9e86',
  engNavy: '#273a66', engMustard: '#d9a62e', engOrange: '#ff7a1a',
};

// ── default origin of the traffic engineer's office (interior, far from every other set); its light state frames the shadow there ──
export const OFFICE_ORIGIN = [0, 0, -4400];

// ── light states ──
export const POST_TOWN_MID = { aoRad: .9, aoStr: .95, bloom: .30, rays: 0, fogH: .006, fogY: 0, fogMax: .20, sat: 1.40, contrast: .86, sharp: .5, expo: 1.0, split: .7, vig: .18, cs: 0,
  shTint: [.88, .94, 1.14], hiTint: [1.04, 1.0, .95] };
// golden: shadows warmer violet (not blue), slightly brighter
export const POST_TOWN_GOLD = { ...POST_TOWN_MID, bloom: .5, fogMax: .30, sat: 1.42, contrast: .74, expo: 1.14, split: .9, vig: .2, shTint: [.93, .90, 1.10], hiTint: [1.10, 1.0, .86] };
export const SH_TOWN = { half: 45, cx: 0, cz: 0, near: 10, far: 220, bias: -.0003, normalBias: .03 };
const HEMI = [0xc4ccff, 0x8a6650, .34];
const NEW_STATES = {
  town_mid: { sun: D(0.38, 1.15, -0.60), col: [1.0, 0.96, 0.90], I: 6.6, env: 0.80, fog: ['#cfe0f3', 0.0012], night: 0, lamps: 0, sky: ['#2f6fd0', '#bfe0ff', '#3a4a40'], clouds: 0.4, post: POST_TOWN_MID, shadow: SH_TOWN,
    puppet: { key: [1.0, .97, .92], amb: [.80, .86, 1.0] }, skyPreset: 'mid', hemi: HEMI,
    label: 'town noon: clear, sun 58° high from the north-north-east, short hard shadows; looking west the south side of the street is in sun and the north side in shade' },
  town_gold: { sun: D(-0.93, 0.36, 0.0), col: [1.0, 0.80, 0.56], I: 8.6, env: 1.05, fog: ['#f0d9c0', 0.0016], night: 0, lamps: 0, sky: ['#5d72c8', '#ffcf98', '#3a3340'], clouds: 0.3, post: POST_TOWN_GOLD, shadow: SH_TOWN,
    puppet: { key: [1.0, .90, .78], amb: [.74, .76, .98] }, skyPreset: 'gold', hemi: HEMI,
    label: 'town golden afternoon: sun 21° high exactly from the west along the main street; the east half of the square in golden backlight with long shadows toward the camera' },
  town_office: { sun: D(0.92, 0.34, 0.16), col: [1.0, 0.92, 0.80], I: 9, env: 1.0, fog: ['#fff3dc', 0.0], night: 0, lamps: 0, sky: ['#bcd8ff', '#fff3dc', '#e8dcc0'], clouds: 0,
    post: { ...POST_TOWN_MID, fogMax: 0, fogH: 0, vig: .16 }, shadow: { half: 8, cx: OFFICE_ORIGIN[0], cz: OFFICE_ORIGIN[2], near: 100, far: 120, bias: -.0004, normalBias: .01 },
    puppet: { key: [1.0, .96, .88], amb: [.86, .86, .90] }, skyPreset: 'office', hemi: [0xc4ccff, 0x8a6650, .38], label: 'traffic office in the morning: a sun band through the window' },
};
for (const k in NEW_STATES) if (!L.STATES[k]) L.STATES[k] = NEW_STATES[k];

// ── sky and sky light for a list of states (see the header) ──
export async function townSky(ctx, states = ['town_mid'], { hemi = true } = {}) {
  // ?skies=0 forces the pack's world/sky_simple.js (the town presets mid / gold / office of world/skies.js are the same painted domes)
  const SK = (ctx.Q.get('skies') !== '0' && (await ctx.optional('world/skies'))) || (await import('../world/sky_simple.js'));
  const sky = await SK.build(ctx), preset = st => (L.STATES[st] && L.STATES[st].skyPreset) || 'mid';
  // baking replaces (and disposes) the current environment: clear it first, so every state keeps its own baked light
  for (const st of [...states].reverse()) { ctx.setState(st, false, true); sky.set(preset(st)); ctx.scene.environment = null; sky.bake(st); }
  ctx.setState(states[0], false, true); sky.set(preset(states[0]));
  if (hemi) { const h = (L.STATES[states[0]] && L.STATES[states[0]].hemi) || HEMI; ctx.scene.add(new THREE.HemisphereLight(h[0], h[1], h[2])); }
  sky.use = st => { ctx.setState(st, false, true); sky.set(preset(st)); };
  return sky;
}
