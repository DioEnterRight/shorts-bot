// lib/snow_yard.js: a clearing in a snowy spruce wood for things that stand in snow (a cabin, a sled, a truck in winter): the pack's snow ground, forest, drifts, winter sky and its light.
//   const Y = await snowYard(ctx, { state: 'winter_gold', flat: 5.5, half: 14, paths: [[[x, z], …]], seed: 1 }) → { group, ground(x, z), update(t), light([x, z], half) }
// y = 0 is the snow in the middle: level and smooth to `flat` metres round 0, 0, then gently rolling; the wood stands behind and to the right, the side toward the low sun (-x, +z) is open.
// state: winter_gold (sun 14 degrees high from -x, a little +z) · winter_day (from +x, +z) · winter_dusk (sun 6 degrees high: lit windows show best) · winter_night
import * as THREE from 'three';
import * as SN from '../kit/winter_snow.js';
import * as WT from '../kit/winter_trees.js';
import * as SKY from '../world/sky_winter.js';
import '../world/states_winter.js';
import { vnoise } from '../core/util.js';

const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export async function snowYard(ctx, { state = 'winter_gold', flat = 5.5, half = 14, paths = [], seed = 1, parent = null } = {}) {
  ctx.setRange(.03, 4000); const S = ctx.L.STATES[state], group = new THREE.Group(), upd = []; group.name = 'snow yard'; (parent || ctx.scene).add(group);
  const h = (x, z) => { const r = Math.hypot(x, z), k = sst(flat, flat + 9, r), n = (vnoise(x * .11 + 7 + seed, z * .11 + 3) - .5) * .9 + (vnoise(x * .31 + 19, z * .31 + seed) - .5) * .22;
    return k * n + sst(30, 150, r) * (6 * vnoise(x * .013 + 2, z * .013 + 5) + 2.5) - 34 * sst(230, 430, r); };
  const calm = (x, z) => 1 - sst(flat - .5, flat + 2.5, Math.hypot(x, z)), ter = SN.terrain(ctx, { h, rings: [[18, .2], [54, .6], [162, 2.4], [440, 9.6]], calm }); ter.group.name = 'snow ground'; group.add(ter.group);
  // the wood: dense behind and on the right, none in the low sun's way nor where the cameras walk
  const near = Math.PI / 180, density = (x, z) => { const r = Math.hypot(x, z); if (r < 15 || r > 200) return 0; const a = Math.atan2(z, x) / near, open = a > 105 || a < -178 ? 1 : a > 50 ? .75 : 0, far = sst(60, 95, r); return Math.max((1 - open) * (.35 + .65 * sst(15, 26, r)), far * .8 * (a > 120 && a < 175 ? .25 : 1)); };
  const T = await WT.build(ctx), F = T.forest({ area: { x0: -170, x1: 170, z0: -170, z1: 170 }, density, h, seed: 40 + seed, near: { x: 0, z: 0 }, rNear: 30, rMid: 85, snow: .85, extra: [{ x: -8.6, z: -12.4, kind: 'spruce', h: 11, seed: 3, lod: 0 }, { x: 11.8, z: -8.8, kind: 'spruce', h: 13, seed: 5, lod: 0 }, { x: 3.2, z: -15.2, kind: 'spruce', h: 12, seed: 8, lod: 0 }, { x: 13.6, z: 2.8, kind: 'birch', h: 9, seed: 9, snow: 1, lod: 0 }] });
  group.add(F.group); if (F.update) upd.push(t => F.update(t));
  const put = (o, x, z, ry, dy = -.03) => { o.group.position.set(x, ter.hAt(x, z) + dy, z); o.group.rotation.y = ry; group.add(o.group); };
  put(T.boulder({ r: .55, seed: 4 }), 8.7, -3.4, .6, -.08); put(T.stump({ seed: 2 }), 8.2, 5.4, .3); put(T.sapling({ h: 1.6, seed: 2 }), -9.4, -7.2, 1); put(T.sapling({ h: 1.2, seed: 5 }), 9.8, 1.2, 2); put(T.bush({ r: .8, seed: 3 }), -10.8, -4.6, 1);
  for (const [x, z, w, d, hh, kind, yaw, s] of [[-8.2, 4.9, 3.6, 2.4, .16, 'ripple', .5, 4], [8.4, 8.2, 3.2, 2.0, .34, 'mound', 2.2, 2], [-7.6, -8.8, 3.4, 2.1, .42, 'mound', .4, 6]]) group.add(SN.drift(ctx, { w, d, h: hh, seed: s, kind, ground: ter, pos: [x, z], yaw }).group);
  for (const pts of paths) group.add(SN.tracks(ctx, { pts, kind: 'boots', h: ter }).group);
  const sky = await SKY.build(ctx, undefined); ctx.setState(state, false, true); sky.set(S.skyPreset || state); ctx.scene.environment = null; sky.bake(state, S.env); sky.setCenter?.(0, 0); if (sky.update) upd.push(t => sky.update(t));
  const light = (c = [0, 0], hf = half) => ctx.setShadow({ cx: c[0], cz: c[1], half: hf, dist: 60 }); light();
  return { group, ground: (x, z) => ter.hAt(x, z), update(t) { for (const f of upd) f(t); }, light };
}
