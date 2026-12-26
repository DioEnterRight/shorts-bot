// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/states_town.js: light states for a town street with traffic (the town of sets/town.js, the cars and buses of props/cars.js and props/road_vehicles.js). Importing the module
// adds them to core/layout.js STATES (existing names are never overwritten), so ctx.setState('town_noon') works in any film; a merge can move them into layout.js as they are.
// Every state names its sky preset (world/sky_simple.js) in `skyPreset` and its fill light in `hemi` ([sky hex, ground hex, intensity]): build the sky, bake each state once and add
// one HemisphereLight with the state's values (world/showcase.js does this for asset sheets):
//   import { TOWN_STATES } from '../world/states_town.js';
//   const sky = await (await import('../world/sky_simple.js')).build(ctx);
//   for (const s of TOWN_STATES) { ctx.setState(s, false, true); sky.set(ctx.L.STATES[s].skyPreset); sky.bake(s); }
//   ctx.setState('town_noon', false, true); sky.set('summer');
//   town_noon  clear, slightly cool noon: high sun (58°) from the north-north-east, short crisp shadows; with the main street along X, the south side of a street seen westward is in sun
//   town_gold  golden late afternoon: sun 21° straight from the west (along the main street), long shadows toward a camera looking west, warm violet shadows
// The sun directions were chosen for a crossroads at the origin with the main street along X (sets/town.js); for another layout turn the shot, not the sun.
// Shadow frustum SH_TOWN covers ±45 m around the crossroads; centre it on the action with ctx.setShadow({ cx, cz }).
import * as THREE from 'three';
import * as L from '../core/layout.js';
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const POST_TOWN_NOON = { aoRad: .9, aoStr: .95, bloom: .30, rays: 0, fogH: .006, fogY: 0, fogMax: .20, sat: 1.40, contrast: .86, sharp: .5, expo: 1.0, split: .7, vig: .18, cs: 0,
  shTint: [.88, .94, 1.14], hiTint: [1.04, 1.0, .95] };
export const POST_TOWN_GOLD = { ...POST_TOWN_NOON, bloom: .5, fogMax: .30, sat: 1.42, contrast: .74, expo: 1.14, split: .9, vig: .2, shTint: [.93, .90, 1.10], hiTint: [1.10, 1.0, .86] };   // warmer violet shadows (not blue), slightly brighter
export const SH_TOWN = { half: 45, cx: 0, cz: 0, near: 10, far: 220, bias: -.0003, normalBias: .03 };

const TOWN_FILL = ['#c4ccff', '#8a6650', .38];   // weak cool-sky / warm-ground fill the town was lit with
export const STATES_TOWN = {
  town_noon: { sun: D(0.38, 1.15, -0.60), col: [1.0, 0.96, 0.90], I: 6.6, env: 0.80, fog: ['#cfe0f3', 0.0012], night: 0, lamps: 0, sky: ['#2f6fd0', '#bfe0ff', '#3a4a40'], clouds: 0.4,
    post: POST_TOWN_NOON, shadow: SH_TOWN, puppet: { key: [1.0, .97, .92], amb: [.80, .86, 1.0] }, skyPreset: 'summer', hemi: TOWN_FILL,
    label: 'town at noon: high sun from the north-north-east, short crisp shadows, slightly cool' },
  town_gold: { sun: D(-0.93, 0.36, 0.0), col: [1.0, 0.80, 0.56], I: 8.6, env: 1.05, fog: ['#f0d9c0', 0.0016], night: 0, lamps: 0, sky: ['#5d72c8', '#ffcf98', '#3a3340'], clouds: 0.3,
    post: POST_TOWN_GOLD, shadow: SH_TOWN, puppet: { key: [1.0, .90, .78], amb: [.74, .76, .98] }, skyPreset: 'gold', hemi: TOWN_FILL,
    label: 'town, golden late afternoon: low sun from the west along the main street, long shadows toward a camera looking west' },
};
export const TOWN_STATES = Object.keys(STATES_TOWN);
for (const k of TOWN_STATES) if (!L.STATES[k]) L.STATES[k] = STATES_TOWN[k];

// demo: ?m=world/states_town = a grey test block in both states (t = 0–3 sheet angles in town_noon, t = 4 town_gold)
export async function demo(ctx) {
  const { showcase } = await import('./showcase.js'), M = await import('../kit/mat.js');
  const b = new THREE.Mesh(M.G.rbox(3, 2, 6, .05), M.paint('#7a7f73', { rough: .6 })); b.position.y = 1; b.castShadow = b.receiveShadow = true;
  return showcase(ctx, b, { state: 'town_noon', strip: TOWN_STATES.slice(1), figure: false });
}
