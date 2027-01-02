// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/states_sea.js: light states for the sea worlds of the library (harbour, open ocean, storm, dawn, below the surface). Importing the module adds them to
// core/layout.js STATES (existing names are never overwritten), so ctx.setState('sea_storm') works in any episode; a merge can move them into layout.js as they are.
// Every state names its sky module in `skyModule` ('sky_sea' = world/sky_sea.js) and the preset of that module in `skyPreset`; `hemi` is the fill light
// ([sky hex, ground hex, intensity]). The sea worlds were tuned WITHOUT a fill light (sky light comes from the baked dome only), so `hemi` has intensity 0.
// Build the sky, bake each state once, then switch (world/showcase.js and sets/sea.js world() do this):
//   import { SEA_STATES } from '../world/states_sea.js';
//   const sky = await (await import('../world/sky_sea.js')).build(ctx);
//   for (const s of SEA_STATES) { ctx.setState(s, false, true); sky.set(ctx.L.STATES[s].skyPreset); sky.bake(s); }
//   ctx.setState('sea_grey', false, true); sky.set('grey'); ctx.setRange(.3, 2e5);   // setRange: the sea reaches the true horizon (tens of km)
// The sun always comes from the SIDE of the main camera (the camera mostly looks north, -Z): front light draws ships flat.
//   sea_day    harbour, clear morning: sun 24° from the east-north-east = side light from the right, long shadows, cool shadows and warm lights, soft sun rays, vignette
//   sea_grey   overcast Atlantic: soft cool light from the left, haze out to the horizon, bright band at the horizon
//   sea_storm  storm evening: low pale light from the left and BEHIND (rim on wings and ship edges), dark blue sea, pale band at the horizon; amber and orange are the only warm colours
//   sea_dawn   dawn, the storm breaking: sun 12° from the right, golden band, long shadows, blue-violet shadows
//   sea_under  below the surface: light from above, dense teal haze, caustics on things under water (post uwDen / caust)
// Post fields used only by the sea (core/post.js): fogInt 1 = fog density integrated along the ray (a high camera above the sea does not fog the sea away),
//   uwDen / uwCol = underwater haze, caust = caustics. Every sea post also resets farL / farA (distant haze of the mountain states) so a sheet can switch freely.
// Shadow frustums: SH_SEA_NEAR (30 m half size: a jetty, an aircraft, a boat) and SH_SEA_SHIP (150 m half size, sun 600 m away: a whole 251 m battleship);
//   centre them with ctx.setShadow({ cx, cz }) (sets/sea.js world() takes `center`, `half`, `sunDist`).
import * as THREE from 'three';
import * as L from '../core/layout.js';
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

export const POST_SEA = { aoRad: .9, aoStr: .95, bloom: .34, rays: 0, fogInt: 1, uwDen: 0, uwCol: [.03, .30, .34], caust: 0, farL: 0, farA: 0, fogH: .004, fogY: 0, fogMax: .30, sat: 1.34, contrast: .86, sharp: .5,
  expo: 1.0, split: .7, vig: .18, cs: 0, shTint: [1.0, 1.0, 1.03], hiTint: [1.04, 1.0, .95] };
// harbour morning: hard curve, little bloom and haze, side sun from the right, cool shadows and warm lights, soft sun rays and vignette (a softer grade reads flat on this scene)
export const POST_SEA_HARBOUR = { ...POST_SEA, bloom: .28, rays: .22, vig: .28, contrast: 1.3, sat: 1.36, fogMax: .22, split: .8, shTint: [.93, .96, 1.08], hiTint: [1.08, 1.0, .90] };
export const POST_SEA_GREY = { ...POST_SEA, bloom: .26, fogH: .0015, fogMax: .72, sat: 1.15, contrast: 1.2, expo: 1.04, shTint: [.94, .97, 1.05], hiTint: [1.0, 1.0, 1.0] };
export const POST_SEA_STORM = { ...POST_SEA, bloom: .32, fogH: .0015, fogMax: .36, sat: 1.12, contrast: 1.2, expo: 1.12, split: .9, shTint: [.90, .96, 1.12], hiTint: [1.06, 1.0, .92] };
export const POST_SEA_DAWN = { ...POST_SEA, bloom: .40, fogH: .0015, fogMax: .30, sat: 1.18, contrast: 1.15, expo: 1.06, split: .9, shTint: [.92, .95, 1.10], hiTint: [1.07, 1.0, .91] };
export const POST_SEA_UNDER = { ...POST_SEA, bloom: .4, fogMax: .5, sat: 1.2, contrast: .8, uwDen: .026, uwCol: [.03, .32, .36], caust: 1.6 };
export const SH_SEA_NEAR = { half: 30, cx: 0, cz: 0, near: 10, far: 220, bias: -.0003, normalBias: .03 };
export const SH_SEA_SHIP = { half: 150, cx: 0, cz: 0, dist: 600, near: 270, far: 930, bias: -.0006, normalBias: .12 };   // dist = sun 600 m from the centre (the whole 251 m ship fits the shadow map)

const NO_FILL = ['#c4ccff', '#8a6650', 0];
export const STATES_SEA = {
  sea_day: { sun: D(0.900, 0.407, -0.159), col: [1.0, 0.90, 0.74], I: 9.4, env: 0.34, fog: ['#b7d3ee', 0.0005, '#ffe8c6'], night: 0, lamps: 0, sky: ['#2f72c8', '#c6e3f6', '#2aa9b4'], clouds: 0.45, post: POST_SEA_HARBOUR, shadow: SH_SEA_NEAR,
    puppet: { key: [1.0, .97, .92], amb: [.80, .86, 1.0] }, skyModule: 'sky_sea', skyPreset: 'day', hemi: NO_FILL, label: 'harbour, clear morning: side sun from the right, long shadows, ship across the water in a light haze' },
  sea_grey: { sun: D(-0.45, 0.55, -0.70), col: [1.0, 0.97, 0.92], I: 6.0, env: 0.8, fog: ['#c3ccd6', 0.0005], night: 0, lamps: 0, sky: ['#76879a', '#dadfe3', '#3d6680'], clouds: 0.95, post: POST_SEA_GREY, shadow: SH_SEA_SHIP,
    puppet: { key: [.94, .96, 1.0], amb: [.84, .88, .98] }, skyModule: 'sky_sea', skyPreset: 'grey', hemi: NO_FILL, label: 'overcast Atlantic: soft cool light from the left, haze to the horizon, bright band at the horizon' },
  sea_storm: { sun: D(-0.62, 0.30, 0.72), col: [1.0, 0.86, 0.70], I: 7.0, env: 0.62, fog: ['#4a5a78', 0.00045, '#9aa6bd'], night: 0, lamps: 1, sky: ['#1a2450', '#aab6d0', '#163068'], clouds: 0.85, post: POST_SEA_STORM, shadow: SH_SEA_SHIP,
    puppet: { key: [1.0, .93, .84], amb: [.64, .70, .92] }, skyModule: 'sky_sea', skyPreset: 'storm', hemi: NO_FILL, label: 'storm evening: low pale light from the left and behind (rim light), dark blue sea, pale band at the horizon' },
  sea_dawn: { sun: D(0.82, 0.21, 0.40), col: [1.0, 0.85, 0.66], I: 6.8, env: 0.60, fog: ['#7d8ca8', 0.0004, '#f2c48c'], night: 0, lamps: 0, sky: ['#35497c', '#f3cc8e', '#1d4b82'], clouds: 0.5, post: POST_SEA_DAWN, shadow: SH_SEA_SHIP,
    puppet: { key: [1.0, .90, .78], amb: [.74, .78, 1.0] }, skyModule: 'sky_sea', skyPreset: 'dawn', hemi: NO_FILL, label: 'dawn, the storm breaking: low sun from the right, golden band, long blue-violet shadows' },
  sea_under: { sun: D(0.10, 0.95, 0.20), col: [0.62, 0.92, 1.0], I: 3.6, env: 0.9, fog: ['#5a7894', 0.0006], night: 0, lamps: 0, sky: ['#1c8d98', '#1c8d98', '#1c8d98'], clouds: 0, post: POST_SEA_UNDER, shadow: SH_SEA_SHIP,
    puppet: { key: [.8, .95, 1.0], amb: [.6, .8, .9] }, skyModule: 'sky_sea', skyPreset: 'under', hemi: NO_FILL, label: 'below the surface: light from above, dense teal haze, caustics' },
};
export const SEA_STATES = Object.keys(STATES_SEA);
for (const k of SEA_STATES) if (!L.STATES[k]) L.STATES[k] = STATES_SEA[k];

// demo: ?m=world/states_sea = a grey test block (a 25 m superstructure) floating on the open sea of sets/sea.js in each state
//   t = 0 … 3 the four sheet angles in sea_grey, t = 4 … 7 the same front view in sea_day, sea_storm, sea_dawn, sea_under (camera just below the surface for 'under')
export async function demo(ctx) {
  const { showcase } = await import('./showcase.js'), M = await import('../kit/mat.js'), SEA = await import('../sets/sea.js');
  const b = new THREE.Mesh(M.G.rbox(25, 8, 8, .2), M.paint('#7a7f73', { rough: .6 })); b.position.y = 2; b.castShadow = b.receiveShadow = true;
  const W = await SEA.world(ctx, 'sea_grey', { half: 40, sunDist: 160, sky: false });
  const sc = await showcase(ctx, b, { state: 'sea_grey', front: 'x', ground: false, strip: ['sea_day', 'sea_storm', 'sea_dawn'], figure: false, groundY: 0,
    views: [{ pos: [-30, -1.6, 34], look: [0, -1.2, 0], fov: 50, state: 'sea_under' }],
    onView: (i, v) => W.sea.set({ state: v.state }) });
  return { ...sc, update(t) { sc.update(t); W.sea.set({ t: 3 }); } };
}
