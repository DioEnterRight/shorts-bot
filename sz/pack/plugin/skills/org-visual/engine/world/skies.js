// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/skies.js: the sky library. ONE registry of named sky presets (by content: desert_dusk, sea_storm, winter_low_sun, city_evening ...) over every sky family
// of the engine: the pack's painted cumulus dome (world/sky_simple.js) and moonlit night (world/sky.js) plus the families in world/sky_<family>.js:
//   plain  (sky_plain.js)   soft fbm cloud dome: lavender morning, clear summer, hill day / golden hour, overcast, drizzle
//   snow   (sky_snow.js)    painted cumulus dome over snow ground (light snow tone below the horizon): winter dawn and day
//   torn   (sky_torn.js)    blue day with soft torn clouds (flat polder land), or big soft clouds with cumulus banks on the horizon
//   city   (sky_city.js)    dome per state for a city: evening, morning, cold overcast, night with stars, day
//   desert (sky_desert.js)  low sun with glow, moon, stars, torn clouds lit from below; backdrop: 4 rings of mesas with haze bands and a far desert plain
//   winter (skies_winter.js)  winter sky with a low sun and cumulus heaps; backdrop: 5 rings of snowy forested hills 0.6-8 km with frozen lakes
//   sea    (skies_sea.js)     sea sky: harbour day, overcast Atlantic, storm with rain veils, breaking dawn, and the view from under the water
// Every preset names the light state it pairs with (a pack state from core/layout.js, or a state registered by its family under 'sky_<preset>').
// Colours are LINEAR (HDR), the post tone-maps them. Domes do not write depth; backdrops are drawn at sky depth (post does not fog them, they fog themselves).
//
// API:  const sky = await build(ctx, { preset = 'mid', backdrop = false, center = [0, 0], follow = true })
//   -> { dome, U, set(preset), bake(preset | state, intensity), blend(a, b, u), update(t), presets, preset(), stateOf(preset), family(name), drift(v), setCenter(x, z), backdrop }
//   set(preset)          shows that preset (switches family and dome when needed). Unknown names are ignored with a warning.
//   bake(preset, k)      renders the preset's dome (with the sun and fog of its light state) into the environment light and stores it in ctx.envs[preset's state],
//                        so ctx.setState(state) uses it; if that state is current it becomes the scene environment right away (intensity k, default the state's env).
//   bake(state, k)       (a name that is not a preset) stores the CURRENT preset, lit by the current ctx.sunDir, as ctx.envs[state] (the pack modules' behaviour).
//   blend(a, b, u)       mixes two presets of the same family (u 0-1: colours, cover, glow ...); presets of different families switch at u = .5.
//   update(t)            per frame (clouds move in the shaders from ctx.U.time; nothing is required).
//   presets              the registry: { name: { family, key, state, look, words } }; dome / U = those of the active family; backdrop = its far group or null.
//   follow = true        every dome follows the camera (any origin, any family); ctx.setState('sky_<preset>') (states registered by the families) also switches the sky to that preset (dusk -> night time-lapses).
//                        follow = false: domes stay at `center` and states do not switch the sky.
//   backdrop = true      builds the far backdrops of the families that have one (desert mesas, winter hill rings) around `center` (x, z).
// Example (exterior demo of a place):  const S = await ctx.optional('world/skies'); const sky = S && await S.build(ctx, { preset: 'desert_dusk', backdrop: true });
//   sky.bake('desert_dusk'); ctx.setState(sky.stateOf('desert_dusk'), false, true);
// Light: pair the preset with its state (column `state` in world/SKIES.md); sets that need another sun keep the preset and use their own state, then bake(stateName).
import * as THREE from 'three';
import * as simpleSky from './sky_simple.js';
import * as moonSky from './sky.js';
import { envFromDome, storeEnv, withState } from './sky_kit.js';

// preset -> family, the family's own preset key, the light state it pairs with, one line of look, source words. fb = pack preset used if the family module is missing.
const P = (family, key, state, look, words, fb) => ({ family, key, state, look, words, fb });
export const PRESETS = {
  // pack: painted cumulus dome (world/sky_simple.js)
  spring: P('simple', 'spring', 'hill', 'spring morning: saturated blue, many big white heaps', 'pack (steppe story)'),
  mid: P('simple', 'mid', 'summer', 'noon: saturated blue, a few big white heaps, light horizon', 'pack (town crossing story)'),
  gold: P('simple', 'gold', 'yard', 'golden afternoon: gold horizon, pink-violet band, cream heaps with violet shadows', 'pack (town crossing story, depot)'),
  office: P('simple', 'office', 'summer', 'bright morning seen from a window, light horizon', 'pack (town crossing story)'),
  summer: P('simple', 'summer', 'hillrace', 'full summer: many tall white heaps', 'pack (steppe story)'),
  dawn: P('simple', 'dawn', 'dawn', 'dawn: gold-orange horizon, violet zenith, heaps with gold rims', 'pack (steppe story)'),
  night: P('simple', 'night', 'moon', 'dark blue night with faint clouds (no moon disc)', 'pack (steppe story)'),
  snight: P('simple', 'snight', 'moon', 'steppe night: brighter clouds glowing near the moon (the shot draws the moon)', 'pack (steppe story)'),
  autumn: P('simple', 'autumn', 'grey', 'autumn: grey overcast, dense flat cover', 'pack (steppe story)'),
  frost: P('simple', 'frost', 'dawn', 'frosty dawn: pink-gold horizon, few heaps', 'pack (steppe story)'),
  // pack: moonlit night (world/sky.js)
  moon: P('moon', 'moon', 'moon', 'moonlit night: big moon disc, stars, silver-rimmed clouds', 'pack (mountain line story)'),
  moonlow: P('moon', 'moonlow', 'moon', 'moonlit night with fewer clouds (moon low in the shot)', 'pack (mountain line story)'),
  // plain: soft cloud dome (world/sky_plain.js)
  lavender_morning: P('plain', 'lavender', 'yard', 'pale lavender top, warm peach horizon, strong glow behind the hill, no heaps', 'depot story, town crossing story', 'gold'),
  clear_summer: P('plain', 'summer', 'summer', 'clear summer day, soft white clouds', 'depot story', 'mid'),
  hill_day: P('plain', 'hill', 'hill', 'saturated blue top, pale horizon, big soft white clouds', 'hill race story, mountain line story', 'mid'),
  hill_golden: P('plain', 'gold', 'hillgold', 'golden hour: orange horizon, dark violet-blue top, warm clouds', 'hill race story', 'gold'),
  overcast: P('plain', 'grey', 'grey', 'even grey overcast with a pale sun disc and cirrus bands', 'depot story (line over three hills)', 'autumn'),
  drizzle: P('plain', 'drizzle', 'drizzle', 'dark slate sky with a lighter band at the horizon, no sun disc', 'depot story (line over three hills)', 'autumn'),
  // snow: painted dome over snow ground (world/sky_snow.js)
  snow_dawn: P('snow', 'dawn', 'dawn', 'winter dawn: pink-gold horizon, violet-blue top, heaps with pink bellies and gold rims; snow tone below the horizon', 'mountain line story', 'dawn'),
  snow_day: P('snow', 'day', 'day', 'winter day: cobalt sky, white heaps, bright sun about 25 deg; snow tone below the horizon', 'mountain line story', 'mid'),
  // torn: blue day with soft torn clouds (world/sky_torn.js)
  polder_day: P('torn', 'polder', 'sky_polder_day', 'blue day over flat land: soft torn clouds in drifting bands, haze band at the horizon', 'flood polder story, CEO email story', 'mid'),
  cumulus_day: P('torn', 'cumulus', 'sky_cumulus_day', 'blue day: big soft white clouds and cumulus banks rising from the horizon', 'fortress door story, winter newspaper story', 'mid'),
  // city (world/sky_city.js)
  city_evening: P('city', 'evening', 'sky_city_evening', 'city evening: pink horizon, blue-violet top, warm low sun, a few stars', 'CEO email story', 'dawn'),
  city_morning: P('city', 'morning', 'sky_city_morning', 'city morning: clear blue, soft clouds, sun high from the side', 'CEO email story', 'mid'),
  city_cold: P('city', 'cold', 'sky_city_cold', 'cold overcast morning: grey-blue sky, heavy cover, cool light', 'CEO email story', 'autumn'),
  city_night: P('city', 'night', 'sky_city_night', 'city night: deep blue, stars, dark clouds', 'CEO email story', 'night'),
  city_day: P('city', 'day', 'sky_city_day', 'city day with the sun behind the buildings (backlight)', 'CEO email story', 'mid'),
  // desert (world/sky_desert.js; backdrop = mesas + far desert plain)
  desert_dusk: P('desert', 'dusk', 'sky_desert_dusk', 'desert dusk: sun low with a hot glow, orange horizon, violet top, clouds lit from below', 'bat bomb story', 'gold'),
  desert_night: P('desert', 'night', 'sky_desert_night', 'desert night: deep blue, moon disc, many stars, blue clouds', 'bat bomb story', 'night'),
  desert_predawn: P('desert', 'predawn', 'sky_desert_predawn', 'before dawn: the south-east horizon turns pale pink, last stars, low moon', 'bat bomb story', 'frost'),
  desert_dawn: P('desert', 'dawn', 'sky_desert_dawn', 'desert dawn: low gold sun, peach horizon, warm torn clouds', 'bat bomb story', 'dawn'),
  desert_day: P('desert', 'day', 'sky_desert_day', 'desert day: blue sky, white torn clouds, pale blue distance', 'bat bomb story', 'mid'),
  // winter (world/skies_winter.js; backdrop = rings of snowy forested hills)
  winter_low_sun: P('winter', 'gold', 'sky_winter_low_sun', 'winter golden hour: sun 14 deg, warm horizon, pink band opposite the sun, cream heaps', 'winter newspaper story', 'frost'),
  winter_afternoon: P('winter', 'farm', 'sky_winter_afternoon', 'winter afternoon: low sun 13 deg from the south, warm horizon, cream heaps', 'winter newspaper story', 'frost'),
  winter_day: P('winter', 'day', 'sky_winter_day', 'frosty clear morning: blue sky, sun 17 deg, thin bright bands at the horizon', 'winter newspaper story', 'mid'),
  winter_dusk: P('winter', 'dusk', 'sky_winter_dusk', 'winter dusk: sun 6 deg, pink horizon, cold blue shadows', 'winter newspaper story', 'dawn'),
  winter_night: P('winter', 'night', 'sky_winter_night', 'winter night: dark blue, cold moonlight from the south', 'winter newspaper story', 'night'),
  // sea (world/skies_sea.js)
  sea_day: P('sea', 'day', 'sky_sea_day', 'harbour morning: saturated blue, big white heaps at the horizon, a few soft clouds overhead', 'sea story', 'mid'),
  sea_overcast: P('sea', 'grey', 'sky_sea_overcast', 'overcast ocean: grey-white layer with darker bellies, bright band at the horizon', 'sea story', 'autumn'),
  sea_storm: P('sea', 'storm', 'sky_sea_storm', 'storm: dark steel-blue layer, pale band at the horizon, rain veils', 'sea story', 'autumn'),
  sea_dawn: P('sea', 'dawn', 'sky_sea_dawn', 'dawn after the storm: gold band at the horizon, the layer breaks up with gold edges', 'sea story', 'dawn'),
  sea_under: P('sea', 'under', 'sky_sea_under', 'under the water: storm sky through the surface above, dark turquoise below', 'sea story', 'autumn'),
};
export const STATE_PRESET = Object.fromEntries(Object.entries(PRESETS).filter(([, p]) => p.state.startsWith('sky_')).map(([n, p]) => [p.state, n]));
// family modules loaded by build (a family not listed here falls back to its pack preset `fb`)
const FAMILY_PATH = { plain: 'world/sky_plain', snow: 'world/sky_snow', torn: 'world/sky_torn', city: 'world/sky_city', desert: 'world/sky_desert', winter: 'world/skies_winter', sea: 'world/skies_sea' };

// adapter for the two pack modules (their bake would dispose the active environment, so the library bakes through envFromDome)
async function packFamily(ctx, mod, first) {
  const a = await mod.build(ctx, { state: first }); let key = first;
  return { dome: a.dome, U: a.U, raw: a, keys: Object.keys(mod.SKIES), get key() { return key; },
    set(k) { a.set(k); key = k; }, blend(x, y, u) { if (a.blend) a.blend(x, y, u); else a.set(u < .5 ? x : y); key = u < .5 ? x : y; },
    envTex() { a.U.uEnv.value = 1; const t = envFromDome(ctx, a.dome); a.U.uEnv.value = 0; return t; }, drift(v) { a.drift && a.drift(v); }, update(t) { a.update && a.update(t); } };
}

export async function build(ctx, { preset = 'mid', backdrop = false, center = [0, 0], follow = true } = {}) {
  const fam = {};
  fam.simple = await packFamily(ctx, simpleSky, 'mid');
  fam.moon = await packFamily(ctx, moonSky, 'moon');
  for (const [name, path] of Object.entries(FAMILY_PATH)) {
    const mod = await ctx.optional(path); if (!mod || !mod.build) continue;
    try { fam[name] = await mod.build(ctx, { backdrop, center }); } catch (e) { console.warn('sky family ' + name + ' failed: ' + (e && e.message)); }
  }
  // follow = true: every dome sits on the camera each frame (a dome at the world origin renders black at a far origin); false: fixed at `center`
  for (const g of Object.values(fam)) { const d = g.dome;
    if (follow) d.onBeforeRender = (r, sc, cam) => { d.position.setFromMatrixPosition(cam.matrixWorld); d.updateMatrixWorld(); };
    else { d.onBeforeRender = () => {}; d.position.set(center[0], 0, center[1]); d.updateMatrixWorld(); } }
  let cur = null, curName = '';
  const resolve = n => { const p = PRESETS[n]; if (!p) return null; if (fam[p.family]) return { f: fam[p.family], key: p.key, p }; const q = PRESETS[p.fb || 'mid']; return { f: fam[q.family], key: q.key, p }; };
  const show = f => { for (const g of Object.values(fam)) { g.dome.visible = g === f; if (g.backdrop) g.backdrop.visible = g === f; } cur = f; };
  const baked = {};
  const api = {
    presets: PRESETS, get dome() { return cur.dome; }, get U() { return cur.U; }, get backdrop() { return cur.backdrop || null; },
    preset: () => curName, stateOf: n => PRESETS[n] && PRESETS[n].state, family: n => fam[n] || null,
    set(n) { const r = resolve(n); if (!r) { console.warn('skies: unknown preset ' + n); return; } if (cur !== r.f) show(r.f); r.f.set(r.key); curName = n; },
    blend(a, b, u) { const A = resolve(a), B = resolve(b); if (!A || !B) return; const k = Math.min(1, Math.max(0, u));
      if (A.f === B.f) { if (cur !== A.f) show(A.f); A.f.blend(A.key, B.key, k); curName = k < .5 ? a : b; } else api.set(k < .5 ? a : b); },
    bake(n, intensity) {
      const r = resolve(n), S = r && ctx.L.STATES[r.p.state];
      let state = n, tex;
      if (r) { state = r.p.state; const sig = n + ':' + (S ? S.sun.toArray().map(v => v.toFixed(4)).join(',') : '');
        if (baked[state] === sig && ctx.envs[state]) tex = ctx.envs[state];
        else { const prev = r.f.key; tex = withState(ctx, state, () => { r.f.set(r.key); return r.f.envTex(); }); if (prev && prev !== r.key) r.f.set(prev); storeEnv(ctx, state, tex); baked[state] = sig; } }
      else { tex = cur.envTex(); storeEnv(ctx, state, tex); baked[state] = ''; }
      if ((ctx.state() || '').replace('_in', '') === state) { ctx.scene.environment = tex; const St = ctx.L.STATES[state]; ctx.scene.environmentIntensity = intensity ?? (St ? St.env : 1); }
      return tex; },
    drift(v) { cur.drift && cur.drift(v); },
    setCenter(x, z) { for (const g of Object.values(fam)) g.setCenter && g.setCenter(x, z); },
    update(t) { cur && cur.update && cur.update(t); },
  };
  show(fam.simple); api.set(PRESETS[preset] ? preset : 'mid');
  ctx.defaultDome.visible = false;
  if (follow) ctx.onState.push(name => { const n = STATE_PRESET[name]; if (n && n !== curName) api.set(n); });
  return api;
}

// demo ?m=world/skies: every preset in turn over the neutral ground of world/skies_demo.js (?preset=<name> pins one)
export async function demo(ctx) { return (await import('./skies_demo.js')).demo(ctx); }
