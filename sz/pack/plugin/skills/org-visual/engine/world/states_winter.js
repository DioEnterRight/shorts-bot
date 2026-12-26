// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/states_winter.js: light states of the winter-war worlds of the library (the sniper's post at the forest edge, the valley with the road and the frozen stream,
// the hunter's ridge, the dugout, the farmyard). Importing the module adds them to core/layout.js STATES (existing names are never overwritten), so ctx.setState('winter_gold')
// works in any episode; a merge can move them into layout.js as they are.
// Every state names its sky module and preset (`skyModule: 'sky_winter'`, `skyPreset` = the state name: world/sky_winter.js draws the winter sky, the snowy forest hills of the
// distance and bakes the sky light of each state) and its fill light in `hemi` (intensity 0: these worlds have no extra fill, the blue shadows come from the sky light
// and the snow shader). world/showcase.js picks all of this up for asset sheets. In a film:
//   import { WINTER_STATES } from '../world/states_winter.js';
//   const sky = await (await import('../world/sky_winter.js')).build(ctx);        // bakes ctx.envs for every winter state, adds itself to the scene
//   ctx.setState('winter_gold', false, true); sky.set('winter_gold');            // or core/world.js makeLight(ctx, { sky }) → setLight('winter_gold') every frame (blends states)
// Outside the sun is always LOW (6–18°): long blue shadows; place the camera against the sun or across it. Snow is bright, so exposure stays below 1 (no clipped highlights).
// fogY = −20 (the valley floor of sets/winter_front.js): the haze thickens downward, the valley lies in a soft mist and the ridges rise out of it.
//   winter_gold    golden hour: sun 14° above the horizon in the west-south-west (behind the sniper's post, into the face of the hunter on the opposite ridge)
//   winter_day     clear frosty morning: sun 17° in the south-east (views from the post down into the valley look against the sun)
//   winter_farm    the farmyard: low sun 13° in the south-south-west; cameras stand north of the barn and look south. Shadow map centred on the farm (FARM of sets/winter_farm.js)
//   winter_dugout  dugout interior: cold light through the small window in the east wall, the oil lamp and the stove do the rest (the set adds the point lights)
//   winter_dusk    dusk: sun 6° in the west, cold blue shadows, pink horizon (day → night transition)
//   winter_night   night: moon 31° in the south (cold blue light, readable shadows), fires and lamps lit
// Shadow frustums: SH_WINTER_POST covers 30 m around the sniper's post; wide valley shots widen it per shot with ctx.setShadow({ cx, cz, half, dist }) (half 150–220, dist 500).
// Post note: the states set farL / farA / fogInt / uwDen / caust to 0 explicitly, so the far haze or water fog of a pack state used just before does not leak in.
import * as THREE from 'three';
import * as L from '../core/layout.js';
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

const ISO = { farL: 0, farA: 0, fogInt: 0, uwDen: 0, caust: 0 };
// exterior: shadows toward blue, highlights toward warm; strong sun rays (seen when the sun is in front of the camera)
export const POST_WINTER = { aoRad: .9, aoStr: .8, bloom: .40, rays: .55, fogH: .045, fogY: -20, fogMax: .90, sat: 1.42, contrast: .54, sharp: .5, expo: .92, split: .85, vig: .18, cs: .22,
  shTint: [.86, .95, 1.14], hiTint: [1.08, 1.0, .90], ...ISO };
// interior (dugout): short AO radius, no fog or cloud shadows, neutral split toning
export const POST_WINTER_IN = { aoRad: .5, aoStr: .9, bloom: .36, rays: 0, fogH: 0, fogY: 0, fogMax: .72, sat: 1.48, contrast: .64, sharp: .6, expo: 1.2, split: .8, vig: .2, cs: 0,
  shTint: [.90, .97, 1.10], hiTint: [1.06, 1.0, .92], ...ISO };
export const SH_WINTER_POST = { half: 30, cx: 2, cz: 0, near: 10, far: 210, bias: -.00025, normalBias: .035 };
export const FARM_CENTER = { x: 0, z: -6000 };          // default ORIGIN of sets/winter_farm.js (away from the pack kitchen at z = −3000)
export const DUGOUT_CENTER = { x: 1500, z: 0 };          // default interior centre of sets/dugout.js
const NO_FILL = ['#ffffff', '#ffffff', 0];

export const STATES_WINTER = {
  winter_gold: { sun: D(-0.89, 0.24, 0.39), col: [1.0, 0.76, 0.48], I: 6.4, env: 0.55, fog: ['#f3dccb', 0.0026], night: 0, lamps: 0, sky: ['#3f72cf', '#ffd2a0', '#dfe5f0'], clouds: 0.45,
    post: POST_WINTER, shadow: SH_WINTER_POST, puppet: { key: [1.0, .95, .88], amb: [.80, .86, 1.0] }, skyModule: 'sky_winter', skyPreset: 'winter_gold', hemi: NO_FILL,
    label: 'winter golden hour: sun 14° above the horizon in the west-south-west, long blue shadows over the snow (20–35 % of the snow in shade)' },
  winter_day: { sun: D(0.62, 0.30, 0.72), col: [1.0, 0.94, 0.84], I: 5.6, env: 0.62, fog: ['#dbe6f6', 0.0024], night: 0, lamps: 0, sky: ['#2f66c8', '#bcd6f4', '#dfe5f0'], clouds: 0.35,
    post: { ...POST_WINTER, rays: .4, expo: .9, shTint: [.84, .95, 1.16], hiTint: [1.04, 1.0, .95] }, shadow: SH_WINTER_POST, puppet: { key: [.98, .97, .95], amb: [.82, .88, 1.0] },
    skyModule: 'sky_winter', skyPreset: 'winter_day', hemi: NO_FILL, label: 'clear frosty winter morning: sun 17° in the south-east' },
  winter_farm: { sun: D(-0.52, 0.22, 0.83), col: [1.0, 0.82, 0.58], I: 6.0, env: 0.58, fog: ['#f1dfd0', 0.0030], night: 0, lamps: 0, sky: ['#3f72cf', '#ffd9ae', '#dfe5f0'], clouds: 0.4,
    post: { ...POST_WINTER, fogY: 0, fogH: .03 }, shadow: { half: 28, cx: FARM_CENTER.x, cz: FARM_CENTER.z, near: 10, far: 210, bias: -.00025, normalBias: .035 },
    puppet: { key: [1.0, .95, .88], amb: [.80, .86, 1.0] }, skyModule: 'sky_winter', skyPreset: 'winter_farm', hemi: NO_FILL,
    label: 'winter farmyard: low sun 13° in the south-south-west; cameras north of the barn look south' },
  winter_dugout: { sun: D(0.74, 0.40, -0.54), col: [0.55, 0.68, 1.0], I: 4.5, env: 1.0, fog: ['#2b3350', 0.008], night: 0.6, lamps: 1.0, sky: ['#27356b', '#5a6aa8', '#20202a'], clouds: 0,
    post: POST_WINTER_IN, shadow: { half: 7, cx: DUGOUT_CENTER.x, cz: DUGOUT_CENTER.z }, skyModule: 'sky_winter', skyPreset: 'winter_dugout', hemi: NO_FILL,
    label: 'dugout interior: cold light through the small window in the east wall, oil lamp and stove' },
  winter_dusk: { sun: D(-0.86, 0.10, 0.50), col: [0.92, 0.55, 0.50], I: 2.6, env: 0.50, fog: ['#6d76ad', 0.0034], night: 0.5, lamps: 1.0, sky: ['#243a80', '#e79a86', '#5a6796'], clouds: 0.4,
    post: { ...POST_WINTER, rays: .3, expo: 1.0, shTint: [.80, .90, 1.20], hiTint: [1.06, .98, .96] }, shadow: SH_WINTER_POST, puppet: { key: [.95, .86, .86], amb: [.66, .74, 1.0] },
    skyModule: 'sky_winter', skyPreset: 'winter_dusk', hemi: NO_FILL, label: 'winter dusk: sun 6° in the west, cold blue shadows, pink horizon' },
  winter_night: { sun: D(0.30, 0.52, 0.80), col: [0.52, 0.66, 1.0], I: 2.4, env: 0.40, fog: ['#1a2547', 0.0036], night: 1.0, lamps: 1.0, sky: ['#0a1233', '#22386f', '#131a31'], clouds: 0.25,
    post: { ...POST_WINTER, rays: 0, expo: 1.08, sat: 1.25, shTint: [.78, .88, 1.22], hiTint: [.90, .96, 1.10] }, shadow: SH_WINTER_POST, puppet: { key: [.70, .80, 1.0], amb: [.46, .54, .82] },
    skyModule: 'sky_winter', skyPreset: 'winter_night', hemi: NO_FILL, label: 'winter night: moon 31° in the south, cold blue light with readable shadows, fires and lamps lit' },
};
export const WINTER_STATES = Object.keys(STATES_WINTER);
for (const k of WINTER_STATES) if (!L.STATES[k]) L.STATES[k] = STATES_WINTER[k];

// demo: ?m=world/states_winter = a snow block with a dark spruce cone in each state (t = 0 … 5 in the order of WINTER_STATES; sheet angles off, the strip shows the states)
export async function demo(ctx) {
  const { showcase } = await import('./showcase.js'), M = await import('../kit/mat.js');
  const g = new THREE.Group();
  const b = new THREE.Mesh(M.G.rbox(3, 2, 6, .05), M.matte('#e9e7e4', .9)); b.position.y = 1; g.add(b);
  const c = new THREE.Mesh(new THREE.ConeGeometry(1.4, 6, 14), M.matte('#2c4638', .9)); c.position.set(0, 3, -4.5); g.add(c);
  g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; });
  const sc = await showcase(ctx, g, { state: 'winter_gold', strip: WINTER_STATES.slice(1), figure: false, ground: '#e9e7e4' });
  const views = sc.views.slice(0, 1).concat(sc.views.slice(4));   // t = 0 winter_gold, 1 … 5 the other states (same front view)
  return { ...sc, dur: views.length, views, update(t) { sc.update(t < 1 ? 0 : t + 3); } };
}
