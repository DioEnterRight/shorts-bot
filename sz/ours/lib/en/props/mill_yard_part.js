// props/mill_yard_part.js (Cons & Coins, on the ORG engine): every new thing of the flour mill on its own. No shape is made here: the makers are those of mill_yard.js, so a change there is a change to the spare one.
//   import { build } from './props/mill_hoist.js';   one small module per thing (written by sz/ours/tools/spares.mjs from the table PARTS below); or part(ctx, 'hoist', { parent })
//   → { group, dims, anchors { middle, top }, set, opens, sections, fixed, drawn, grips, walk }    metres, real size, y = 0 under it, x = z = 0 in its middle, front to +Z
//   api.set({ open: { '<part>': 0..1 }, lights: 0..1 })    what moves in the mill moves here
// Pallet, crate, barrel and hand truck of the yard are the grocery's: grocery_pallet, grocery_wooden_crate, grocery_barrel, grocery_hand_truck.
import * as THREE from 'three';
import { single } from './mill_yard.js';
const V = (...a) => new THREE.Vector3(...a), PI = Math.PI;
export const PARTS = {
  flour_sack: { what: 'cotton sack of flour, lying, printed TALLGRASS FLOUR 48 LBS', kind: 'sack', make: 'flour_sack', drawn: { 'mill sack': 'ink on the cotton' } },
  grain_silo: { what: 'round concrete grain silo with a tin cap and a ladder', kind: 'grain silo', make: 'silo' },
  dock_door: { what: 'sliding plank door on its iron rail', kind: 'door', make: 'dock_door', opens: [{ name: 'dock door', kind: 'push', motion: 'slide', limits: { m: [0, 2.52] }, axis: [1, 0, 0] }] },
  hoist: { what: 'hoist beam with wheel, rope, hook and a sling of three flour sacks', kind: 'hoist', make: 'hoist', o: { H: 6, rise: 3.6 }, opens: [{ name: 'hoist hook', kind: 'push', motion: 'lift', limits: { m: [0, 3.6] }, axis: [0, 1, 0], linked: ['hoist wheel'] }, { name: 'hoist wheel', kind: 'turn', at: 'middle', motion: 'wheel', limits: { deg: [0, 1289] }, axis: [1, 0, 0], linked: ['hoist hook'] }] },
  board_fence: { what: 'worn board fence, one length of 2.4 m', kind: 'fence', make: 'fence', ry: -PI / 2 },
  telegraph_pole: { what: 'tarred telegraph pole with two arms and glass insulators', kind: 'telegraph pole', make: 'telegraph_pole', ry: PI / 2 },
  dock_canopy: { what: 'corrugated tin canopy on timber posts with a painted name board', kind: 'canopy', make: 'canopy' },
  loading_dock: { what: 'raised timber loading dock with steps', kind: 'loading dock', make: 'dock', o: { w: 6, sx: 1.8 } },
  platform_scale: { what: 'cast-iron platform scale with a brass beam', kind: 'scale', make: 'platform_scale' },
  stock_lamp: { what: 'black enamel cone lamp on its cord; it can be lit', kind: 'lamp', make: 'stock_lamp' },
  roller_stand: { what: 'red cast-iron roller stand of a flour mill', kind: 'mill machine', make: 'roller_stand' },
  dust_cyclone: { what: 'tin cyclone that settles the flour dust', kind: 'mill machine', make: 'cyclone' },
};
export async function part(ctx, id, { parent = null, open = {} } = {}) {
  const P = PARTS[id]; if (!P) throw new Error(`mill_yard_part: no '${id}'; one of ${Object.keys(PARTS).join(', ')}`); const K = await single(ctx, P.make, P.o), group = new THREE.Group(), turn = K.root, state = {}; group.name = `spare ${id.replace(/_/g, ' ')}`; turn.name = 'turned'; group.add(turn);
  turn.rotation.y = P.ry || 0; group.updateMatrixWorld(true); const b0 = new THREE.Box3().setFromObject(turn, true), c = b0.getCenter(V()); turn.position.set(-c.x, -b0.min.y, -c.z); group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(group, true), s = b.getSize(V()), m = b.getCenter(V());
  const opens = (P.opens || []).map(o => ({ part: o.name, source: 'A', ...o, set: k => api.set({ open: { [o.name]: k } }) })), api = { id, about: P, group, opens, sections: [], plain: `one thing of the flour mill: no rooms${opens.length ? '' : ', and nothing on it opens'}`, fixed: {}, drawn: { ...K.drawn, ...P.drawn }, grips: [], state, dims: { W: s.x, H: s.y, D: s.z }, anchors: { middle: m.clone(), top: V(m.x, b.max.y, m.z) }, walk: round(b, opens),
    set(q = {}) { if (q.lights != null) for (const [l, i] of K.lamps) l.emissiveIntensity = i * q.lights; for (const [n, k] of Object.entries(q.open || {})) if (K.movers[n]) { state[n] = Math.max(0, Math.min(1, k)); for (const o of opens) if (o.name === n) for (const l of o.linked || []) state[l] = state[n]; K.movers[n](state[n]); } if (q.t != null) K.ticks.forEach(f => f(q.t)); return api; } };
  api.set({ open }); if (parent) parent.add(group); return api;
}
// the walk: half round the front, then once more before what works
function round(b, opens) { const c = b.getCenter(V()), R = Math.max(.3, b.getSize(V()).length()) * 1.05, k = (t, x, y, z) => { const p = V(x, y, z).normalize().multiplyScalar(R).add(c); return [t, p.x, Math.max(.1, p.y), p.z, c.x, c.y, c.z, 44]; }, keys = [k(0, -.8, .3, .9), k(2, 0, .22, 1), k(4, .8, .3, .9)], at = {}; let t = 4; for (const o of opens) { at[o.name] = t + 1; keys.push(k(t + 1.5, .5, .25, 1), k(t + 3, .35, .2, 1)); t += 3; } return { for: .9, legs: [{ name: 'round it', keys }], at }; }
export async function show(ctx, id) {
  const { stage } = await import('../lib/stage.js'), S = await part(ctx, id, { parent: ctx.scene }), { W, H, D } = S.dims, far = Math.max(H / .69, (W * .94 + D * .34) / .39) * 1.18 + D / 2, y = S.anchors.middle.y;
  return stage(ctx, S, { kind: Math.max(W, H, D) < .75 ? 'counter' : 'yard', views: [[-.42, .24, 1], [.62, .30, .85], [-.9, .20, .5]].map(q => { const v = V(...q).normalize().multiplyScalar(far); return { pos: [v.x, Math.max(y + v.y, .1), v.z], look: [0, y, 0], fov: 38, set: { open: Object.fromEntries(S.opens.map(o => [o.name, .4])) } }; }) });
}
// ?m=props/mill_yard_part: all of them in a row
export async function build(ctx, { parent = null } = {}) { const group = new THREE.Group(), L = []; group.name = 'mill parts'; let x = 0; for (const id of Object.keys(PARTS)) { const q = await part(ctx, id); q.group.position.x = x + q.dims.W / 2; x += q.dims.W + .8; group.add(q.group); L.push(q); } group.position.x = -x / 2; if (parent) parent.add(group); const api = { group, parts: L, set: p => { L.forEach(q => q.set(p)); return api; }, opens: [], sections: [], fixed: {}, drawn: {}, grips: [], width: x }; return api; }
export async function demo(ctx) { const { stage } = await import('../lib/stage.js'), S = await build(ctx, { parent: ctx.scene }); return stage(ctx, S, { kind: 'yard', views: [{ pos: [0, 6, S.width * .9], look: [0, 4, 0], fov: 50 }] }); }
