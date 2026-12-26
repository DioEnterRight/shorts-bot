// props/corner_grocery.js (Cons & Coins, on the Segment Zero engine): a one-storey brick AMERICAN NEIGHBOURHOOD GROCERY of the 1930s, whole: the shop front with its awning, the sales floor and
// the stock room behind it, with all their fittings. This file only puts the parts together: corner_grocery_front.js (outside), corner_grocery_inside.js (both rooms).
// The library's model is the shop itself, bare. A film calls furnish next: goods on the shelves and in the windows, register, scale and mill on the counter (corner_grocery_goods.js; corner_grocery_stocked.js shows it).
// Built to sz/ours/MODEL_STANDARD.md section 0. Facts and what is assumed: sz/ours/models/proof/corner_grocery/rounds.md. All names on signs and labels are fictional.
// Units: metres. +Z = the street, y = 0 = the pavement, x = 0 = the middle of the front, the front wall stands at z = 0, the building runs back to z = -D.
//   const S = await build(ctx, { name = 'GROCERY', parent, lights = 1 }); await furnish(ctx, S, { goods = true, machines = true });  → { group, dims, anchors, set, opens, sections, fixed, drawn, grips, walk }
//   S.set({ open: { '<opening>': 0..1 }, lights: 0..1 })   only the passed fields change; a pure function of its arguments
//   anchors (LOCAL): door (the threshold), clerk (behind the register), customer (in front of it), aisle, stock, front (on the pavement)
import * as THREE from 'three';
import { DIM } from './corner_grocery_dims.js';
import { kit, PLAN } from './corner_grocery_kit.js';
import { front } from './corner_grocery_front.js';
import * as inn from './corner_grocery_inside.js';
const { X, WALL, D, F, C, TOP, DOOR_Z, DOOR_W, DOOR_H } = DIM, PI = Math.PI;
export { DIM };
// the goods and the machines are models and files of their own: loaded when a film asks for them
export async function furnish(ctx, S, what) { return (await import('./corner_grocery_goods.js')).furnish(ctx, S, what); }

export async function build(ctx, { name = 'GROCERY', parent = null, lights = 1 } = {}) {
  const K = await kit(ctx, { parent }); await front(ctx, K, { name });
  const rooms = await inn.inside(ctx, K);
  K.flush();
  const { group, opens, sections, fixed, drawn, state } = K, v = (...a) => new THREE.Vector3(...a);
  const set = p => { K.set(p); return api; };
  const api = { group, set, opens, sections, fixed, drawn, state, room: null, grips: [], dims: { W: 2 * (X + WALL), D, H: TOP, floorY: F, ceiling: C, counterY: PLAN.COUNTER.y, door: { w: DOOR_W, h: DOOR_H, z: DOOR_Z } },
    anchors: { doorPull: v(DOOR_W / 2 - .075, F + 1.05, DOOR_Z + .06), door: v(0, F, DOOR_Z), clerk: v(-2.85, F, -3.1), customer: v(-1.45, F, -3.1), aisle: v(-.9, F, -5), stock: v(-.85, F, -10.4), front: v(0, 0, 2) }, walk: bareWalk(), walks: { full: () => ({ ...WALK, legs: [...WALK.legs], at: { ...WALK.at } }) } };
  Object.defineProperty(api, 'kit', { value: K });
  set({ open: Object.fromEntries(Object.keys(K.movers).map(n => [n, 0])), lights });
  // the target's light: room('sales floor' | 'stock room') = low sun through a barred window into that room, the tiles mirror it; room(null) = the street's own light
  // (made at the first call: its window and leaves outside are no part of the shop, and the stage measures the shop before)
  let sun = null; api.room = n => { if (n || sun) (sun ??= inn.sunIn(ctx, K))(n || null); rooms.mirror(n === 'sales floor'); };
  return api;
}

// the full-model walk: from the street under the awning, through the shop, behind the counter, into the stock room. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { for: .9, legs: [
  { name: 'street and counter', keys: [[0, -0.2, 1.45, 2.9, -2.7, 0.6, 0.9, 44], [1.3, -2.4, 1.5, 4.6, -3, 1.9, 0.4, 48], [2.7, -5.2, 1.6, 3, -3.3, 2.5, 0.5, 46], [4.2, -3.2, 1.7, 5.4, -1, 2.4, 0, 50], [5.6, 0.7, 1.65, 4.2, 0, 1.8, -0.6, 52], [6.8, 0.1, 1.6, 1, -0.1, 1.45, -2, 58], [8, 0.08, 1.6, -1.6, -1, 1.4, -4.2, 62], [9.4, -0.75, 1.6, -3.2, -2.3, 1.25, -4.3, 62], [10.8, -1, 1.62, -4.9, -2.3, 1.3, -6.1, 60], [12.4, -1, 1.62, -5.8, -2.2, 1.3, -6.4, 58]] },
  { name: 'shelves and refrigerator', keys: [[12.4, 1.4, 1.65, -1.5, 2.7, 1.5, -4.2, 62], [14.2, 1.5, 1.62, -3.2, 3, 1.5, -5, 64], [15.8, 1.45, 1.6, -4.3, 2.9, 1.3, -6, 64], [17.2, 1.42, 1.6, -5.3, 2.9, 1.3, -7, 64], [18.6, 1.4, 1.6, -6.3, 2.9, 1.3, -8, 64], [20, 1.4, 1.6, -7.2, 2.6, 1.3, -8.3, 64]] },
  { name: 'behind the counter', keys: [[20, -2.88, 1.75, -4.3, -2.3, 1.3, -3.2, 60], [21.4, -2.84, 1.72, -3.3, -2.26, 1.42, -3.1, 44], [22.8, -2.72, 1.67, -3.04, -2.27, 1.43, -3.09, 40], [24.4, -2.7, 1.73, -2.9, -2.18, 1.51, -3.08, 40], [26, -2.62, 1.61, -2.54, -2.2, 1.41, -2.94, 44], [27.6, -2.76, 1.55, -2.7, -2.32, 1.27, -2.98, 48], [29.2, -3, 1.61, -2.9, -2.5, 1.15, -3.1, 50]] },
  { name: 'stock room', keys: [[29.2, -0.85, 1.62, -6.6, -0.85, 1.4, -9.2, 58], [31, -0.85, 1.6, -8.5, -0.7, 1.35, -11, 62], [32.4, -0.85, 1.6, -9.8, 0.2, 1.1, -11.6, 66], [34, 0.3, 1.6, -10.4, 2.6, 0.9, -11.6, 66], [35.8, 0.5, 1.6, -10.7, 1.9, 1.2, -12.1, 66]] }],
  at: { 'A-board rear leaf': .1, 'awning arms': 2.2, 'front door': 5.5, 'rolling ladder': 12.6, 'amount tablet 1': 22.6, 'amount tablet 2': 22.9, 'amount tablet 3': 23.2, 'amount tablet 4': 23.5, 'register lock': 24.2, 'register crank': 25.6, 'register drawer': 27.7, 'stock room door': 29.8 } };

// without the register nothing is to be seen behind the counter: the same walk without that leg
function bareWalk() { const i = WALK.legs.findIndex(l => l.name === 'behind the counter'), K = WALK.legs[i].keys, t0 = K[0][0], cut = K.at(-1)[0] - t0, own = /^(amount|register)/;
  return { ...WALK, legs: WALK.legs.filter((_, j) => j !== i).map((l, j) => j < i ? l : { ...l, keys: l.keys.map(k => [+(k[0] - cut).toFixed(3), ...k.slice(1)]) }), at: Object.fromEntries(Object.entries(WALK.at).filter(([n]) => !own.test(n)).map(([n, t]) => [n, t > t0 ? +(t - cut).toFixed(3) : t])) }; }

// the shop in its street, four pictures: outside, inside, a third view and the stock room. full: with goods and machines
export async function shown(ctx, full) {
  const { stage, treesBehind } = await import('../lib/stage.js'), S = await build(ctx, { parent: ctx.scene }); if (full) await furnish(ctx, S);
  const none = Object.fromEntries(S.opens.map(o => [o.name, 0])), AMOUNT = full ? { 'amount tablet 1': 1, 'amount tablet 2': 1, 'amount tablet 3': 1, 'amount tablet 4': 1 } : {}, st = o => ({ open: { ...none, ...AMOUNT, 'awning arms': 1, ...o }, lights: 1 });
  // from inside, the shop windows look at soft trees across the street
  const trees = treesBehind(ctx, { at: [0, 2.55, 3.0], w: 20, h: 5, ry: PI, bright: 2.0, blur: 3, seed: 6, parent: ctx.scene }); trees.visible = false;
  let sky = null; const st0 = await stage(ctx, S, { kind: 'street', sun: [-.34, .46, .82], onView: (i, v) => { sky?.(7.4); S.room?.(v.room); trees.visible = !!v.room; }, views: [{ pos: [-8.6, 1.65, 15.5], look: [-1.66, 2.75, .9], fov: 48, blur: 1.0, set: { ...st(), lights: 3.5 } },
    { room: 'sales floor', pos: [0, 1.65, -2], look: [-3.03, 1.1, -9], fov: 60, inside: true, focus: 4.8, blur: 1.1, set: st({ 'stock room door': .85 }) },
    full ? { room: 'sales floor', pos: [-3.12, 1.8, -3.95], look: [-2.13, 1.36, -3.0], fov: 46, inside: true, half: 3, set: st({ 'register drawer': 1 }) } : { room: 'sales floor', pos: [-1.2, 1.65, -8.3], look: [2.6, 1.3, -4.6], fov: 60, inside: true, set: st({ 'refrigerator door 2': .8 }) },
    { room: 'stock room', pos: [-.68, 1.5, -9.2], look: [-.62, 1.08, -12], fov: 76, inside: true, half: 3, set: st() }] }); sky = n => { st0.place.sky.U.uSeed.value = n; };   // the cloud layout: a heap over the roof, one in the upper corner
  return st0;
}
export const demo = ctx => shown(ctx, false);
