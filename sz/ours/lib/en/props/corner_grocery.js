// props/corner_grocery.js (Cons & Coins, on the Segment Zero engine): a one-storey brick AMERICAN NEIGHBOURHOOD GROCERY of the 1930s, whole: the shop front with its awning, the sales floor and
// the stock room behind it. This file only puts the parts together: corner_grocery_front.js (outside), corner_grocery_inside.js (both rooms), cash_register.js, coffee_mill.js, counter_scale.js.
// Built to sz/ours/MODEL_STANDARD.md section 0. Facts and what is assumed: sz/ours/models/proof/corner_grocery/rounds.md. All names on signs and labels are fictional.
// Units: metres. +Z = the street, y = 0 = the pavement, x = 0 = the middle of the front, the front wall stands at z = 0, the building runs back to z = -D.
//   const S = await build(ctx, { name = 'GROCERY', parent, lights = 1 }) → { group, dims, anchors, set, opens, sections, fixed, drawn, grips, walk }
//   S.set({ open: { '<opening>': 0..1 }, lights: 0..1 })   only the passed fields change; a pure function of its arguments
//   anchors (LOCAL): door (the threshold), clerk (behind the register), customer (in front of it), aisle, stock, front (on the pavement)
import * as THREE from 'three';
import { DIM } from './corner_grocery_dims.js';
import { kit, PLAN } from './corner_grocery_kit.js';
import { front } from './corner_grocery_front.js';
const { X, WALL, D, F, C, TOP, DOOR_Z, DOOR_W, DOOR_H } = DIM, PI = Math.PI;
export { DIM };
// the parts of the other lanes; one that is not there yet is left out
const part = async f => { try { return await import(f); } catch (e) { console.warn('corner grocery without', f, String(e)); return null; } };

export async function build(ctx, { name = 'GROCERY', parent = null, lights = 1 } = {}) {
  const K = await kit(ctx, { parent }); await front(ctx, K, { name });
  const inn = await part('./corner_grocery_inside.js'); if (inn) await inn.inside(ctx, K);
  // the counter's machines: models of their own, the clerk's side towards -X
  for (const [n, at, ry] of [['cash_register', PLAN.REGISTER, -PI / 2], ['counter_scale', PLAN.SCALE, -PI / 2], ['coffee_mill', PLAN.MILL, PI / 2]]) { const m = await part(`./${n}.js`); if (m) K.place(n.replace('_', ' '), await m.build(ctx, {}), at, ry); }
  K.flush();
  const { group, opens, sections, fixed, drawn, state } = K, v = (...a) => new THREE.Vector3(...a);
  const set = p => { K.set(p); return api; };
  const api = { group, set, opens, sections, fixed, drawn, state, grips: [{ name: 'front door pull', part: 'front door', kind: 'handle', at: [DOOR_W / 2 - .075, F + 1.05, DOOR_Z + .06] }], dims: { W: 2 * (X + WALL), D, H: TOP, floorY: F, ceiling: C, counterY: PLAN.COUNTER.y, door: { w: DOOR_W, h: DOOR_H, z: DOOR_Z } },
    anchors: { door: v(0, F, DOOR_Z), clerk: v(-2.85, F, -3.1), customer: v(-1.45, F, -3.1), aisle: v(-.9, F, -5), stock: v(-.85, F, -10.4), front: v(0, 0, 2) }, walk: WALK };
  set({ open: Object.fromEntries(Object.keys(K.movers).map(n => [n, 0])), lights }); return api;
}

// the full-model walk: from the street under the awning, through the shop, behind the counter, into the stock room. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { for: .9, legs: [
  { name: 'street and counter', keys: [[0, 5.0, 1.9, 6.4, 2.7, 2.5, 0, 50], [1.6, 3.2, 1.8, 6.0, 1.3, 2.3, 0, 50], [2.8, .7, 1.65, 4.2, 0, 1.8, -.6, 52], [4.0, .1, 1.6, 1.0, -.1, 1.45, -2, 58], [5.2, .08, 1.6, -1.6, -1.0, 1.4, -4.2, 62], [6.6, -.75, 1.6, -3.2, -2.3, 1.25, -4.3, 62], [8, -1.0, 1.62, -4.9, -2.3, 1.3, -6.1, 60], [9.6, -1.0, 1.62, -5.8, -2.2, 1.3, -6.4, 58]] },
  { name: 'shelves and refrigerator', keys: [[9.6, 1.4, 1.65, -1.5, 2.7, 1.5, -4.2, 62], [11.4, 1.5, 1.62, -3.2, 3.0, 1.5, -5.0, 64], [13, 1.45, 1.6, -4.3, 2.9, 1.3, -6.0, 64], [14.4, 1.42, 1.6, -5.3, 2.9, 1.3, -7.0, 64], [15.8, 1.4, 1.6, -6.3, 2.9, 1.3, -8.0, 64], [17.2, 1.4, 1.6, -7.2, 2.6, 1.3, -8.3, 64]] },
  { name: 'behind the counter', keys: [[17.2, -2.88, 1.75, -4.5, -2.3, 1.2, -3.2, 60], [18.8, -2.86, 1.62, -3.55, -2.28, 1.25, -3.08, 56], [20.4, -2.84, 1.55, -3.0, -2.25, 1.2, -3.1, 58], [22, -2.8, 1.5, -2.2, -2.22, 1.3, -2.95, 58]] },
  { name: 'stock room', keys: [[22, -.85, 1.62, -6.6, -.85, 1.4, -9.2, 58], [23.8, -.85, 1.6, -8.5, -.7, 1.35, -11, 62], [25.2, -.85, 1.6, -9.8, .2, 1.1, -11.6, 66], [26.8, .3, 1.6, -10.4, 2.6, .9, -11.6, 66], [28.6, .5, 1.6, -10.7, 1.9, 1.2, -12.1, 66]] }],
  at: { 'awning arms': .3, 'front door': 2.7, 'stock room door': 22.6 } };

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), S = await build(ctx, { parent: ctx.scene });
  const box = new THREE.Box3().setFromObject(S.group), none = Object.fromEntries(S.opens.map(o => [o.name, 0]));
  // the four pictures of the target: outside, inside, the register on its counter, the stock room
  const views = [{ pos: [-8.2, 1.7, 9.6], look: [-.6, 2.5, 0], fov: 40 }, { pos: [-.2, 1.65, -2.0], look: [-1.9, 1.45, -6.6], fov: 58 }, { pos: [-2.95, 1.75, -4.1], look: [-2.1, 1.35, -2.9], fov: 48 }, { pos: [.4, 1.55, -9.4], look: [-.2, 1.25, -12], fov: 52 }];
  const V = await showcase(ctx, S.group, { front: 'z', box, groundY: 0, views, strip: [] });
  return { ...V, model: S.group, api: S, update(t) { V.update(t); const i = Math.floor(t + 1e-6); S.set({ open: { ...none, 'awning arms': 1, 'register drawer': i === 2 ? 1 : 0, 'stock room door': i === 1 ? .8 : 0 }, lights: 1 }); } };
}
