// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/states_war.js: light states for the war worlds of the library (the factory yard with the fence, the steppe road). Importing the module adds them to
// core/layout.js STATES (existing names are never overwritten), so ctx.setState('steppe_summer') works in any film; a merge can move them into layout.js as they are.
// Every state names its sky preset (world/sky_simple.js) in `skyPreset` and its fill light in `hemi` ([sky hex, ground hex, intensity]): build the sky,
// bake each state once, and add one HemisphereLight with the state's values (world/showcase.js does this for asset sheets):
//   import { WAR_STATES } from '../world/states_war.js';
//   const sky = await (await import('../world/sky_simple.js')).build(ctx);
//   for (const s of WAR_STATES) { ctx.setState(s, false, true); sky.set(ctx.L.STATES[s].skyPreset); sky.bake(s); }
//   ctx.setState('steppe_summer', false, true); sky.set('summer');
// The sun always comes from the SIDE of the main camera (the camera stands south and looks north): front light draws machines flat.
//   yard_spring    yard by the fence, spring morning: sun 25° from the west-south-west, side light from the left, long shadows to the right, warm fill
//   war_dawn       summer dawn of an attack: sun 9° from the east (back light for a column driving east), long shadows, pink haze
//   war_night      short night between two days (time-lapse): blue moonlight from above, lamps on
//   steppe_summer  steppe in summer: high sun 48° from the south-west, short crisp shadows, saturated colour, cumulus towers
//   steppe_autumn  steppe in autumn rain: overcast, soft light from the left, cool haze
//   steppe_night   steppe at night: a low moon in the east-north-east as BACK light (outlines of the machines, wet road shine); lanterns read warm; a strong blue fill
//                  (STEPPE_NIGHT_FILL) keeps the machines readable; sets/steppe.js draws the moon disc in this light direction (set({ season: 'night' }))
//   steppe_frost   frosty dawn: sun 12° from the east (from the right), long blue-violet shadows, pink sky, golden rim on edges
// Shadow frustums: SH_YARD covers the yard around the origin; SH_STEPPE is centred by the shot with ctx.setShadowCenter(x, z) or ctx.setShadow({ cx, cz }).
import * as THREE from 'three';
import * as L from '../core/layout.js';
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const POST_WAR_DAY = { aoRad: .9, aoStr: .95, bloom: .34, rays: 0, fogH: .006, fogY: 0, fogMax: .26, sat: 1.34, contrast: .86, sharp: .5, expo: 1.0, split: .7, vig: .18, cs: 0,
  shTint: [1.0, 1.0, 1.03], hiTint: [1.04, 1.0, .95] };
export const POST_WAR_DAWN = { ...POST_WAR_DAY, bloom: .5, fogMax: .34, sat: 1.36, contrast: .76, expo: 1.1, split: .9, shTint: [.93, .90, 1.10], hiTint: [1.10, 1.0, .86] };
export const POST_STEPPE_SUMMER = { ...POST_WAR_DAY, bloom: .36, fogMax: .30, sat: 1.42, contrast: .84 };
export const POST_STEPPE_AUTUMN = { ...POST_WAR_DAY, bloom: .40, fogH: .010, fogMax: .62, sat: 1.18, contrast: .72, expo: 1.08, shTint: [.94, .97, 1.05], hiTint: [1.0, 1.0, 1.0] };
export const POST_STEPPE_FROST = { ...POST_WAR_DAY, bloom: .46, fogH: .010, fogMax: .36, sat: 1.32, contrast: .86, expo: 1.03, shTint: [.86, .93, 1.16], hiTint: [1.10, .99, .88] };   // little pink haze, bluer shadows
export const SH_YARD_WAR = { half: 42, cx: 2, cz: -8, near: 10, far: 220, bias: -.0003, normalBias: .03 };
export const SH_STEPPE = { half: 46, cx: 0, cz: 0, near: 10, far: 240, bias: -.0003, normalBias: .03 };

const WARM_FILL = ['#f0e9df', '#b39a80', .68], NIGHT_FILL = ['#6a7cb8', '#2a2c38', .45];
// steppe night fill: blue sky / dark blue ground at 1.15 (the value the steppe night was lit with; the weaker NIGHT_FILL left the machines and the road black)
const STEPPE_NIGHT_FILL = ['#8fa8ea', '#394260', 1.15];
export const STATES_WAR = {
  yard_spring: { sun: D(-0.82, 0.42, 0.36), col: [1.0, 0.90, 0.74], I: 7.4, env: 0.42, fog: ['#d6e0ee', 0.0014], night: 0, lamps: 0, sky: ['#2f6fd0', '#bfe0ff', '#3a4a40'], clouds: 0.4, post: POST_WAR_DAY, shadow: SH_YARD_WAR,
    puppet: { key: [1.0, .97, .92], amb: [.80, .86, 1.0] }, skyPreset: 'spring', hemi: WARM_FILL, label: 'factory yard by the fence, spring morning: side sun from the left, long shadows' },
  war_dawn: { sun: D(0.93, 0.16, 0.22), col: [1.0, 0.72, 0.46], I: 8.2, env: 0.9, fog: ['#f3c9a0', 0.004], night: 0, lamps: 0, sky: ['#6a78c8', '#ffc890', '#3a3340'], clouds: 0.3, post: POST_WAR_DAWN, shadow: SH_YARD_WAR,
    puppet: { key: [1.0, .88, .74], amb: [.74, .76, .98] }, skyPreset: 'dawn', hemi: WARM_FILL, label: 'summer dawn of an attack: low sun from the east, back light, long shadows' },
  war_night: { sun: D(-0.5, 0.6, 0.3), col: [.55, .65, 1.0], I: 1.2, env: 0.35, fog: ['#1c2440', 0.002], night: 1, lamps: 1, sky: ['#0a1030', '#1c2a5a', '#101422'], clouds: 0.2, post: { ...POST_WAR_DAY, expo: .9, sat: 1.2 }, shadow: SH_YARD_WAR,
    puppet: { key: [.62, .70, 1.0], amb: [.40, .46, .80] }, skyPreset: 'night', hemi: NIGHT_FILL, label: 'short night (time-lapse): blue moonlight from above, lamps on' },
  steppe_summer: { sun: D(-0.60, 0.74, 0.30), col: [1.0, 0.96, 0.86], I: 7.2, env: 0.46, fog: ['#cfe2f5', 0.0011], night: 0, lamps: 0, sky: ['#2f6fd0', '#bfe0ff', '#3a4a40'], clouds: 0.6, post: POST_STEPPE_SUMMER, shadow: SH_STEPPE,
    puppet: { key: [1.0, .98, .93], amb: [.80, .86, 1.0] }, skyPreset: 'summer', hemi: WARM_FILL, label: 'steppe in summer: high sun from the front-left, short crisp shadows, cumulus towers' },
  steppe_autumn: { sun: D(-0.70, 0.50, 0.40), col: [0.92, 0.95, 1.0], I: 2.6, env: 1.25, fog: ['#b7c0ca', 0.0032], night: 0, lamps: 0, sky: ['#7d8794', '#c3c9d0', '#4a4c50'], clouds: 0.95, post: POST_STEPPE_AUTUMN, shadow: SH_STEPPE,
    puppet: { key: [.92, .95, 1.0], amb: [.84, .88, .98] }, skyPreset: 'autumn', hemi: WARM_FILL, label: 'steppe in autumn rain: overcast, soft light from the left, cool haze' },
  steppe_night: { sun: D(0.848, 0.214, -0.485), col: [.62, .72, 1.0], I: 1.7, env: 0.75, fog: ['#1c2440', 0.0022], night: 1, lamps: 1, sky: ['#0a1030', '#1c2a5a', '#101422'], clouds: 0.2,
    post: { ...POST_WAR_DAY, bloom: .3, expo: 1.18, sat: 1.12, contrast: .8 }, shadow: SH_STEPPE,
    puppet: { key: [.62, .70, 1.0], amb: [.40, .46, .80] }, skyPreset: 'snight', hemi: STEPPE_NIGHT_FILL, label: 'steppe at night: low moon as back light, wet road shine, warm lanterns' },
  steppe_frost: { sun: D(0.90, 0.21, 0.38), col: [1.0, 0.82, 0.62], I: 7.4, env: 0.55, fog: ['#dcd6ee', 0.0026], night: 0, lamps: 0, sky: ['#7f8fd0', '#ffd2c0', '#3a3340'], clouds: 0.3, post: POST_STEPPE_FROST, shadow: SH_STEPPE,
    puppet: { key: [1.0, .90, .80], amb: [.74, .78, 1.0] }, skyPreset: 'frost', hemi: WARM_FILL, label: 'frosty dawn: low sun from the right, long blue-violet shadows, pink sky' },
};
export const WAR_STATES = Object.keys(STATES_WAR);
for (const k of WAR_STATES) if (!L.STATES[k]) L.STATES[k] = STATES_WAR[k];

// demo: ?m=world/states_war = a grey test block in each state (t = 0 … 6 in the order of WAR_STATES)
export async function demo(ctx) {
  const { showcase } = await import('./showcase.js'), M = await import('../kit/mat.js');
  const b = new THREE.Mesh(M.G.rbox(3, 2, 6, .05), M.paint('#7a7f73', { rough: .6 })); b.position.y = 1; b.castShadow = b.receiveShadow = true;
  return showcase(ctx, b, { state: 'steppe_summer', strip: WAR_STATES.slice(1), figure: false });
}
