// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/town_square_demo.js: the whole town crossroads, assembled as in the films it was made for: the town (sets/town_square.js), the street surface in its before or after
// state (sets/town_crossing.js), the 12 traffic signals, the gantry over the east arm and the sign clusters (props/street_furniture.js), all placed from ./town_kit.js.
// Units and axes: metres, Y up, the crossroads centre at origin (default [0, 0, 0]); main street along X (east = +X), side street along Z.
// API: assemble(ctx, { origin, rot, outer = true, vehicles }) → { town, cross, signals, gantry, signs, group, set(state), cams, anchors }
//   set({ after = 0, t = 0, lamps }) after 0 = BEFORE (asphalt, markings, raised sidewalks, signals, signs), 1 = AFTER (herringbone brick square, lawn island with fountains, benches,
//     lamps, racks; no signals or signs); values between run the change in the order of the film (markings roll up, signs fly, curbs sink, brick spreads, island and fountains grow).
//     lamps = { E, W, N, S } colours of the signal lamps per arm ('red' | 'amber' | 'green' | 'off'; default east-west red, north-south green).
//   vehicles (optional): a group A module (or its path) with car(ctx, kind, { color, parent }) → queued cars at the stop lines before, cars on the ring after; bicycles on the racks.
//     Without it the streets stay empty (the town is shown without traffic).
// Light: town_mid (noon) for the before state, town_gold (golden afternoon, backlight along the main street) for the after state; sky presets mid / gold (./town_kit.js townSky).
// demo(ctx) views (t = view index): 0 wide crane view before (town_mid) · 1 hero view: low at the east arm, the red signal into the lens (town_mid) · 2 the square after at eye height
//   toward the sun (town_gold) · 3 wide high view after (town_gold) · 4 east street before, toward the square (town_mid) · 5 the town hall over the brick square after (town_gold).
//   ?view=<index or name> pins one view, ?st=before|after forces the state, ?veh=<module path> loads vehicles.
// Example: const T = await assemble(ctx); const sky = await townSky(ctx, ['town_mid', 'town_gold']); T.set({ after: 0 }); ctx.setCam(...T.cams.hero);
import * as THREE from 'three';
import * as TK from './town_kit.js';
import { build as buildTown } from './town_square.js';
import { build as buildCross, BEFORE, AFTER } from './town_crossing.js';
import * as SF from '../props/street_furniture.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), seg = (u, a, b) => clamp((u - a) / (b - a));
// local cameras [x, y, z, tx, ty, tz, fov] and the shadow window of each (ctx.setShadow)
export const CAMS = {
  wide: [50, 27, -3, 0, 0, 3, 52], hero: [21.4, 1.5, -8.8, 16.4, 2.6, -5.6, 64], square: [21, 1.7, 2.5, -10, 2.6, 4, 62], wideAfter: [-50, 25, 3, 0, 0, -1, 52],
  street: [52, 1.7, 6.4, 12, 3.2, -3, 56], hall: [6, 1.7, 18, -25, 9.5, 17, 62] };
const SHADOW = { wide: { cx: 0, cz: 0, half: 60, dist: 200 }, hero: { cx: 12, cz: -4, half: 30 }, square: { cx: 2, cz: 4, half: 34 }, wideAfter: { cx: 0, cz: 0, half: 60, dist: 200 },
  street: { cx: 34, cz: 0, half: 34 }, hall: { cx: -10, cz: 14, half: 34 } };
const VIEWS = [['wide', 0], ['hero', 0], ['square', 1], ['wideAfter', 1], ['street', 0], ['hall', 1]];
// queued cars per arm (from the stop line outward) and their colours; cars on the ring after
const QUEUE = { E: ['hatch3', 'hatchY', 'compact5', 'van', 'estate'], W: ['estate', 'hatchY', 'compact5', 'hatch3'], S: ['hatchY', 'compact5', 'estate', 'hatch3'], N: ['compact5', 'van', 'hatchY', 'estate'] };
const COLOR = { hatch3: TK.TOWN_PAL.carRed, compact5: TK.TOWN_PAL.carTeal, hatchY: TK.TOWN_PAL.carYellow, van: TK.TOWN_PAL.carWhite, estate: TK.TOWN_PAL.carBlue };
const LEN = { hatch3: 3.7, compact5: 3.85, hatchY: 3.75, van: 5.9, estate: 4.7 };
const yawOf = (dx, dz) => Math.atan2(-dz, dx);

export async function assemble(ctx, o = {}) {
  const O = o.origin || [0, 0, 0], ROT = o.rot || 0, group = new THREE.Group(); group.name = 'townCrossroads'; ctx.scene.add(group);
  group.position.set(O[0], O[1], O[2]); group.rotation.y = ROT; group.updateMatrixWorld(true);
  const town = await buildTown(ctx, { outer: o.outer !== false }); group.add(town.group);
  const cross = await buildCross(ctx, { vehicles: o.vehicles || null }); group.add(cross.group);
  // signals (the hero signal is lower and turned toward the hero camera), craters hidden, gantry heads, sign clusters
  const signals = TK.SIGNALS.map(([x, z, ry], i) => { const s = SF.signal(ctx, { seed: i + 1, bike: i % 3 === 0, h: i === TK.HERO_SIGNAL ? 3.2 : 3.8 }); group.add(s.group);
    s.group.position.set(x, TK.CURB, z); s.group.rotation.y = ry + (i === TK.HERO_SIGNAL ? TK.HERO_TURN : 0); s.arm = TK.SIGNALS[i][3]; return s; });
  const gantry = SF.gantry(ctx, { span: TK.GANTRY.span }); group.add(gantry.group); gantry.group.position.set(TK.GANTRY.x, 0, TK.GANTRY.z); gantry.group.rotation.y = TK.GANTRY.rotY;
  const signs = TK.SIGNPOS.map(([x, z, ry], i) => { const s = SF.signs(ctx, { kind: 'abc'[i % 3] }); group.add(s.group); s.group.position.set(x, TK.CURB, z); s.group.rotation.y = ry; return s; });
  // optional vehicles (group A)
  const VH = o.vehicles ? (typeof o.vehicles === 'string' ? await ctx.optional(o.vehicles) : o.vehicles) : null, queued = [], ring = [];
  if (VH && VH.car) {
    for (const arm of 'EWSN') { let s = TK.STOP + .6; for (const k of QUEUE[arm]) { const c = VH.car(ctx, k, { color: COLOR[k], parent: group }); const l = LEN[k] || 4; s += l / 2;
      const A = TK.LANES[arm], sx = arm === 'E' || arm === 'S' ? 1 : -1, x = A.axis === 'x' ? sx * s : A.off, z = A.axis === 'x' ? A.off : sx * s;
      c.group.position.set(x, 0, z); c.group.rotation.y = A.axis === 'x' ? yawOf(-sx, 0) : yawOf(0, -sx); queued.push(c); s += l / 2 + 1.6; } }
    ['hatch3', 'compact5', 'van', 'hatchY', 'estate', 'compact5'].forEach((k, i) => { const c = VH.car(ctx, k, { color: COLOR[k], parent: group }), th = i / 6 * Math.PI * 2 + .3, R = TK.R_RING;
      c.group.position.set(R * Math.cos(th), 0, -R * Math.sin(th)); c.group.rotation.y = yawOf(-Math.sin(th), -Math.cos(th)); ring.push(c); });
  }
  const LAMPS = { E: 'red', W: 'red', N: 'green', S: 'green' };
  // the change: markings 0–.3, signals and signs .05–.35, curbs .25–.55, brick .4–.75, island .6–.8, fountains .7–.95, furniture .75–1, sidewalk items down with the curbs
  function set({ after = 0, t = 0, lamps = null } = {}) {
    const u = clamp(after), L = { ...LAMPS, ...(lamps || {}) }, k = seg(u, .05, .35);
    cross.set(u <= 0 ? { ...BEFORE, t } : u >= 1 ? { ...AFTER, t } : { lines: seg(u, 0, .3), curbs: seg(u, .25, .55), brick: seg(u, .4, .75), island: seg(u, .6, .8), fount: seg(u, .7, .95), furn: seg(u, .75, 1), t });
    town.set({ curbs: 1 - seg(u, .25, .55), t });
    group.updateMatrixWorld(true);
    signals.forEach(s => { s.group.visible = k < 1; s.group.position.y = TK.CURB + 6 * k * k; s.set({ lamp: k > 0 ? 'off' : L[s.arm], rip: 0, t }); });
    gantry.group.visible = k < 1; gantry.set({ lamp: k > 0 ? 'off' : L.E, t });
    signs.forEach(s => { s.group.visible = u < .4; s.set({ fly: seg(u, .05, .35) }); });
    queued.forEach(c => { c.group.visible = u < .5; }); ring.forEach(c => { c.group.visible = u >= .5; });
  }
  set({ after: 0 });
  const W = p => { const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(group.matrixWorld); return [v.x, v.y, v.z]; };
  const cams = {}; for (const [k, c] of Object.entries(CAMS)) cams[k] = [...W(c.slice(0, 3)), ...W(c.slice(3, 6)), c[6]];
  const shadows = Object.fromEntries(Object.entries(SHADOW).map(([k, s]) => { const p = W([s.cx, 0, s.cz]); return [k, { ...s, cx: p[0], cz: p[2] }]; }));
  return { group, town, cross, signals, gantry, signs, set, cams, shadows, anchors: { ...town.anchors, ...cross.anchors, heroSignal: W([TK.SIGNALS[0][0], TK.CURB, TK.SIGNALS[0][1]]) } };
}

export async function demo(ctx) {
  const sky = await TK.townSky(ctx, ['town_mid', 'town_gold']);
  const T = await assemble(ctx, { vehicles: ctx.Q.get('veh') || null }); window.SET = T;   // debugging handle
  const pin = ctx.Q.get('view'), pv = pin == null ? -1 : (VIEWS.findIndex(v => v[0] === pin) >= 0 ? VIEWS.findIndex(v => v[0] === pin) : +pin), stq = ctx.Q.get('st');
  let cur = '';
  return { dur: VIEWS.length, update(t) {
    const [name, after0] = VIEWS[pv >= 0 ? pv : Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6)))], after = stq === 'before' ? 0 : stq === 'after' ? 1 : after0, st = after ? 'town_gold' : 'town_mid';
    if (st !== cur) { cur = st; sky.use(st); }
    T.set({ after, t }); ctx.setShadow(T.shadows[name]); ctx.setCam(T.cams[name].slice(0, 3), T.cams[name].slice(3, 6), T.cams[name][6]); ctx.setFocus(30, { max: 0 }); } };
}
