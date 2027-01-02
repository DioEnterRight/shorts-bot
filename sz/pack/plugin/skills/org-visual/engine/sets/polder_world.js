// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/polder_world.js: the FLOODED POLDER as one place (Holland, 17th century): sky, ground and plants, water with the outflow, the brick sluice, the mill and farm
// on the mound, willows, tree clumps, distant mills and towns. Assembles sets/polder_ground.js, sets/polder_water.js, props/polder_sluice.js, props/polder_buildings.js
// on the map of sets/polder_map.js and lights them with the state 'polder' (clear summer noon, sun 30° high).
// Units: metres, map coordinates + o.origin (default [0, 0, 0]; the world is ~3 km wide, rotation is not supported). Plan: see polder_map.js.
// build(ctx, o) → { group parts (ground, water, sluice, buildings, sky), cams, shadow(view), set({ flood, level, open, wheel }), update(t), shared }.
//   o.flood 0-1 (0 = 8 in, 1 = 16 in of water on the field; -1 = dry with water only in ditches and hollows), o.open 0-1 (gate lift; 0 = closed, no outflow),
//   o.wheel (rad), o.animal (true or { x, z, legs }: rings in the water and no cabbages at the legs of an animal you place at PM.P.animal), o.focus (polylines
//   [[x, z], …] where cameras work: dense grass), o.sky (false = keep the current sky), o.parts { ground, water, sluice, buildings } (false = leave one out).
//   set() changes the flood, the gate and the wheel at any time; update(t) runs the water, the floating cabbages, the sails, smoke, lantern and wind.
// cams (world coordinates, [x, y, z, tx, ty, tz, fov]): wide (view C: across the flooded field to the mound, against the sun), sluice (view A: the sluice front,
//   a person at the wheel on the left platform), gauge (macro: the outflow and the water gauge), aerial (high over the polder toward the mound), mound (the mill and
//   the farm from the field), farm (the farm and haystacks from the yard), canal (from the dike crest over the canal to the far bank), sluiceQ / wheel / side (sluice sheet views).
// shadow(view) → the shadow frame for ctx.setShadow (close views: 100 m around the sluice; wide views bigger).
// Light: state 'polder' (registered by polder_map.js); sky: world/skies.js preset 'polder_day' (falls back to world/sky_simple.js), baked as ctx.envs.polder.
// Example: const W = await build(ctx, { flood: 1, open: 1 }); ctx.setState('polder'); ctx.setCam(...); W.set({ flood: .5 }); W.update(t);
import * as THREE from 'three';
import * as PM from './polder_map.js';
import { build as buildGround } from './polder_ground.js';
import { build as buildWater } from './polder_water.js';
import { build as buildSluice } from '../props/polder_sluice.js';
import { build as buildBuildings } from '../props/polder_buildings.js';

// views in map coordinates
export const VIEWS = {
  wide: [-3.0, 3.0, 7.6, 34, 1.3, 8.6, 50],
  sluice: [0.46, 1.55, 4.6, -0.30, 1.72, -1.5, 48],
  gauge: [-0.90, 0.55, 3.60, 0.41, 0.52, 0.35, 60],
  aerial: [-26, 16, 30, 26, 1.5, 6, 50],
  mound: [36.5, 4.2, 19.5, 63.5, 5.4, 3.5, 50],
  farm: [55.5, 3.4, 12.5, 68, 2.8, 5, 50],
  canal: [-14, 3.8, -6.0, -2, 1.2, -22, 50],
  sluiceQ: [3.4, 2.5, 3.4, 0, 1.25, -1.4, 42],
  wheel: [0.75, 2.75, 0.55, 0, 2.36, -1.5, 42],
  side: [-3.6, 2.2, 2.6, 0, 1.2, -1.4, 42],
};
const SHADOWS = { near: { cx: 14, cz: 4, half: 50, dist: 110 }, aerial: { cx: 14, cz: 8, half: 80, dist: 200 }, mound: { cx: 60, cz: 4, half: 30, dist: 110 } };

export async function build(ctx, o = {}) {
  const SH = PM.shared(ctx, o), org = SH.org, on = k => !o.parts || o.parts[k] !== false;
  // sky: the library preset of this place, else the pack's painted day sky; its light goes into the state 'polder'
  let sky = null;
  if (o.sky !== false) {
    const SK = await ctx.optional('world/skies');
    if (SK && SK.build) sky = await SK.build(ctx, { preset: 'polder_day' });
    else { const SS = await ctx.optional('world/sky_simple'); if (SS) { sky = await SS.build(ctx, { state: 'mid' }); sky.set('mid'); } }
  }
  ctx.setState('polder', false, true);
  if (sky) { sky.bake('polder', .9); ctx.scene.environment = ctx.envs.polder; }
  const an = o.animal ? (o.animal === true ? { x: PM.P.animal.x, z: PM.P.animal.z, legs: PM.ANIMAL_LEGS } : o.animal) : null;
  const clear = an ? (an.legs || PM.ANIMAL_LEGS).map(dz => [an.x, an.z + dz, .45]) : [];
  const ground = on('ground') ? await buildGround(ctx, { shared: SH, focus: o.focus, clear }) : null;
  const water = on('water') ? await buildWater(ctx, { shared: SH, open: o.open ?? 1, animal: an }) : null;
  const sluice = on('sluice') ? await buildSluice(ctx, { origin: [org.x, org.y, org.z], open: o.open ?? 1, wheel: o.wheel ?? 0 }) : null;
  const buildings = on('buildings') ? await buildBuildings(ctx, { origin: [org.x, org.y, org.z] }) : null;
  const add = v => [v[0] + org.x, v[1] + org.y, v[2] + org.z, v[3] + org.x, v[4] + org.y, v[5] + org.z, v[6]];
  const cams = Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, add(v)]));
  const set = (s = {}) => {
    if (s.flood != null) SH.setFlood(s.flood); if (s.level != null) SH.setLevel(s.level);
    ground?.set({}); water?.set({ open: s.open }); sluice?.set({ open: s.open, wheel: s.wheel });
  };
  set({ flood: o.flood ?? 1 });
  return { ground, water, sluice, buildings, sky, cams, shared: SH, set,
    shadow(view) { const s = SHADOWS[view === 'aerial' ? 'aerial' : (view === 'mound' || view === 'farm') ? 'mound' : 'near']; return { ...s, cx: s.cx + org.x, cz: s.cz + org.z }; },
    update(t) { ground?.update(t); water?.update(t); sluice?.update(t); buildings?.update(t); sky?.update?.(t); } };
}
