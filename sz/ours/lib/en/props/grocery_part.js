// props/grocery_part.js (Cons & Coins, on the Segment Zero engine): every thing of the corner grocery on its own. No shape is made here: goods come from the makers of shop_goods.js (the shop's shelves are
// filled by the same ones), fixtures are taken out of corner_grocery.js itself. A change to the shop's part is a change to the spare one, and the other way round.
//   import { build } from './props/grocery_milk_bottle.js';   one small module per thing (written by sz/ours/tools/spares.mjs from the table PARTS below); or part(ctx, 'milk_bottle', { parent })
//   → { group, dims, anchors { middle, top }, set, opens, sections, fixed, drawn, grips, walk }    metres, real size, y = 0 under it, x = z = 0 in its middle, front to +Z; what hangs has y = 0 at its top
//   api.set({ open: { '<opening>': 0..1 }, lights: 0..1 })    what moves in the shop moves here
import * as THREE from 'three';
import { goods } from './shop_goods.js';
const PI = Math.PI, V = (...a) => new THREE.Vector3(...a);
const FRUIT = ['apple', 'orange', 'lemon', 'pepper', 'potato', 'onion', 'pear', 'cabbage'];

// ── the table: id → what it is, and where it comes from ──
//   make: T => group                    a maker of shop_goods.js; works: { '<opening>': { set of the group's userData, … } }
//   take: names of the shop's parts, whole; cut: { '<name>': [x0, y0, z0, x1, y1, z1] } only the pieces that lie in this box (shop metres); nth: which of several parts with one name
//   tiles: true = the part is one sheet of tiles that touch: take the triangles in the box
//   opens: names of the shop's openings that come along; alone: openings that no longer lead into a room; ry, rx: turn that brings the front to +Z; hang: y = 0 is the top; see: from where the walk watches what opens
const fruitName = { apple: 'apple', orange: 'orange', lemon: 'lemon', pepper: 'green pepper', potato: 'potato', onion: 'onion', pear: 'pear', cabbage: 'cabbage' };
export const PARTS = {
  ...Object.fromEntries(['red', 'green', 'yellow', 'mixed'].map(c => [`candy_jar_${c}`, { what: `glass jar of ${c} sweets with a lift-off lid`, kind: 'candy jar', make: T => T.jar(c), works: { 'jar lid': { kind: 'push', motion: 'lift', limits: { m: [0, .11] }, axis: [0, 1, 0], seal: ['jar'] } } }])),
  ...Object.fromEntries(['red', 'green'].map(c => [`oil_can_${c}`, { what: `${c} lamp oil can with a screw cap and a bail handle`, kind: 'oil can', make: T => T.can_oil(c), works: { 'oil can cap': { kind: 'turn', at: 'middle', motion: 'screw', limits: { deg: [0, 270] }, axis: [0, 1, 0], seal: ['oil can'] } } }])),
  ...Object.fromEntries(FRUIT.map(f => [f, { what: `one ${fruitName[f]}`, kind: 'food', make: T => T.fruit(f) }])),
  ...Object.fromEntries(FRUIT.map(f => [`crate_of_${f === 'potato' ? 'potatoes' : f === 'pear' ? 'pears' : f + 's'}`, { what: `slatted wooden crate full of ${f === 'potato' ? 'potatoes' : fruitName[f] + 's'}`, kind: 'crate', make: T => T.crate(...(f === 'cabbage' ? [.58, .26, .42] : [.5, .24, .34]), { fill: f }) }])),
  milk_bottle: { what: 'glass milk bottle, full, with a paper cap', kind: 'bottle', make: T => T.bottle_milk() },
  flour_sack: { what: 'linen sack of flour, printed FLOUR', kind: 'sack', make: T => T.sack_flour(1) },
  flour_sacks_on_pallet: { what: 'four flour sacks on a wooden pallet', kind: 'sack', make: T => T.stack_flour(2, 2, 3) },
  pallet: { what: 'wooden pallet', kind: 'pallet', make: T => T.pallet() },
  wooden_crate: { what: 'empty slatted wooden crate', kind: 'crate', make: T => T.crate(.5, .42, .36) },
  carton: { what: 'cardboard carton with a stencil, taped shut', kind: 'carton', make: T => T.carton(.4, .3, .32), drawn: { 'carton stencil': 'ink on the board' } },
  crate_of_herbs: { what: 'wooden crate of green plants', kind: 'plant', make: T => T.crate_plants(1) },
  trailing_plant: { what: 'trailing green plant in a clay pot (hangs over a shelf)', kind: 'plant', make: T => T.plant_trailing(2) },
  bush: { what: 'round green bush', kind: 'plant', make: T => T.plant_bush(1, .62) },
  shelf_bracket: { what: 'cast-iron shelf bracket', kind: 'bracket', make: T => T.bracket(.28) },
  broom: { what: 'corn broom', kind: 'broom', make: T => T.broom() },
  basket: { what: 'empty shopping basket of woven splint', kind: 'basket', make: T => T.basket() },
  basket_of_lemons: { what: 'woven basket of lemons', kind: 'basket', make: T => T.basket('lemon') },

  front_door: { what: 'green shop door with a tall light, brass pulls and kick plate, in its frame', kind: 'door', take: ['front door'], cut: { 'corner grocery frame': [-.62, .1, -.42, .62, 2.62, -.29] }, opens: ['front door'], alone: true },
  rear_door: { what: 'plank back door of the stock room in its frame', kind: 'door', take: ['rear door'], cut: { 'corner grocery frame': [1.2, .02, -12.3, 2.6, 2.5, -11.9] }, opens: ['rear door'], alone: true, ry: PI },
  stock_room_door: { what: 'five-panel walnut door with brass knobs in its moulded frame', kind: 'door', take: ['stock room door', 'stock room frame'], opens: ['stock room door'], alone: true },
  shop_window: { what: 'shop window with its goods on show: tins, packets, a box of fruit', kind: 'window', cut: { 'corner grocery frame': [-3.6, 0, -.8, -.46, 3.45, .2], 'corner grocery green': [-3.6, 0, -.8, -.46, 3.45, .2], 'corner grocery gilt': [-3.6, 0, -.8, -.46, 3.45, .2], 'corner grocery glass': [-3.6, 0, -.8, -.46, 3.45, .2], 'corner grocery oak': [-3.6, 0, -.8, -.46, 3.45, .2], 'window steps': [-3.6, 0, -.8, -.46, 3.45, .2], 'window display': [-3.6, 0, -.8, -.46, 3.45, .2], 'window crates': [-3.6, 0, -.8, -.46, 3.45, .2], 'window fruit': [-3.6, 0, -.8, -.46, 3.45, .2] } },
  shop_sign: { what: 'long green shop sign with raised gilt letters GROCERY and gilt mouldings', kind: 'sign', take: ['shop sign'], cut: Object.fromEntries(['green', 'gilt', 'oak_dark'].map(m => [`corner grocery ${m}`, [-2.9, 3.38, -.05, 2.9, 4.45, .25]])) },
  awning: { what: 'green and cream striped awning with a scalloped valance; it folds up on its iron arms', kind: 'awning', take: ['awning arms', 'awning cloth', 'awning valance'], cut: { 'corner grocery iron': [-3.6, 1.8, -.05, 3.6, 3.45, .2], 'corner grocery timber': [-3.6, 3.1, -.05, 3.6, 3.45, .2] }, opens: ['awning arms'], hang: true, rest: { 'awning arms': 1 } },
  a_board: { what: 'chalked A-board: FRESH EGGS, COFFEE, GROCERIES; it folds flat', kind: 'sign', take: ['A-board stand'], opens: ['A-board rear leaf'], ry: .42, see: [1, .35, -.45] },
  stone_planter: { what: 'long stone trough with green bushes', kind: 'planter', cut: { 'corner grocery stone': [-4.8, -.02, -3.9, -3.82, .62, .1], 'corner grocery soil': [-4.8, 0, -3.9, -3.82, .62, .1], bushes: [-5.3, .1, -4, -3.3, 1.9, .3] }, ry: PI / 2 },
  plant_crate: { what: 'crate of leafy greens from beside the shop door', kind: 'crate', take: ['plant crates'], nth: 1 },
  fruit_box: { what: 'slatted show box heaped with fruit', kind: 'crate', cut: { 'window crates': [2.7, .6, -.8, 3.5, 1.1, -.1], 'window fruit': [2.7, .6, -.8, 3.5, 1.1, -.1] } },
  roof_vent: { what: 'galvanized roof ventilator', kind: 'vent', take: ['corner grocery galvanized'] },
  service_counter: { what: 'long shop counter: plank top, green front with cream panels in gilt beads, shelves with paper bags on the clerk\'s side', kind: 'counter', take: ['service counter', 'service counter front', 'counter boards', 'counter mouldings', 'paper bags'], ry: -PI / 2 },
  wall_shelves: { what: 'dark wall shelves, three bays, full of tins and packets', kind: 'shelf', cut: Object.fromEntries(['wall shelves', 'shelf backs', 'packets', 'canned goods'].map(n => [n, [2.6, -.05, -5.25, 3.7, 2.7, -1.3]])), ry: PI / 2 },
  refrigerator: { what: 'white three-door shop refrigerator with milk, butter, eggs and cheese inside', kind: 'refrigerator', take: ['refrigerator', 'refrigerator grille', 'refrigerator shelves', 'milk bottles', 'butter and eggs', 'cheese', 'refrigerator door 1', 'refrigerator door 2', 'refrigerator door 3'], opens: ['refrigerator door 1', 'refrigerator door 2', 'refrigerator door 3'], ry: PI / 2 },
  gondola: { what: 'free-standing stepped shelf full of tins, packets and cartons, goods on both sides', kind: 'shelf', take: ['gondola', 'gondola goods'], ry: -PI / 2 },
  rolling_ladder: { what: 'oak shelf ladder that rolls along its brass rail', kind: 'ladder', take: ['rolling ladder', 'ladder rail'], opens: ['rolling ladder'], ry: PI / 2 },
  hanging_lamp: { what: 'hanging shop lamp with an opal glass shade; it can be lit', kind: 'lamp', cut: { 'lamp rods': [-1.1, 2.6, -6.3, -.3, 3.55, -5.5], 'opal lamps': [-1.1, 2.6, -6.3, -.3, 3.55, -5.5] }, light: [-.72, -5.9], hang: true },
  stock_lamp: { what: 'green enamel cone lamp of the stock room; it can be lit', kind: 'lamp', take: ['stock room bulb'], light: [-.2, -10.6], hang: true },
  price_board: { what: 'green price board in a gilt moulding: FRESH EGGS 10¢, COFFEE GROUND HERE', kind: 'sign', take: ['price board'] },
  dairy_sign: { what: 'blue and cream sign COLD MILK on two nickel posts', kind: 'sign', take: ['dairy sign', 'dairy sign posts'], ry: PI / 2 },
  paper_roll: { what: 'roll of wrapping paper on its iron stand with a cutter bar', kind: 'counter tool', take: ['paper stand', 'wrapping paper'], ry: -PI / 2 },
  plant_shelf: { what: 'small bracket shelf with a trailing plant', kind: 'plant', take: ['plant shelf', 'trailing plant'], nth: 0 },
  wall_rack: { what: 'long wall shelf on iron brackets with lamp oil cans, cartons and a trailing plant', kind: 'shelf', take: ['wall rack', 'rack irons', 'oil cans', 'trailing plant'], nth: { 'trailing plant': 1 }, cut: { 'stock cartons': [-1.7, 1.76, -12.05, 1.1, 2.3, -11.6] } },
  stock_rack: { what: 'plain stock room rack with cartons and crates', kind: 'shelf', cut: { 'stock shelves': [-3.7, 0, -12.05, -2.85, 2.5, -9.1], 'stock cartons': [-3.7, .3, -12.05, -2.85, 2.5, -9.1], crates: [-3.7, .3, -12.05, -2.85, 2.5, -9.1] }, ry: -PI / 2 },
  barrel: { what: 'oak barrel with iron hoops', kind: 'barrel', cut: { barrels: [.2, 0, -9.95, .95, 1, -9.05], 'barrel hoops': [.2, 0, -9.95, .95, 1, -9.05] } },
  hand_truck: { what: 'iron hand truck; its wheels turn', kind: 'hand truck', take: ['hand truck', 'hand truck wheels'], opens: ['hand truck wheels'] },
  cheese_wheel: { what: 'wheel of cheese', kind: 'food', cut: { cheese: [2.8, 1.4, -8.25, 3.4, 1.7, -7.95] } },
  butter_packs: { what: 'stack of wrapped butter packs', kind: 'food', cut: { 'butter and eggs': [2.8, .9, -8.25, 3.4, 1.3, -8.1] } },
  paper_bags: { what: 'stack of brown paper bags', kind: 'paper bags', cut: { 'paper bags': [-2.6, .4, -6.75, -1.9, .8, -6.1] } },
  tin_ceiling_panel: { what: 'pressed tin ceiling panel, painted cream', kind: 'ceiling', cut: { 'tin ceiling': [-.72, 3.4, -5.32, 0, 3.6, -4.6] }, tiles: true, rx: -PI / 2 },
};
// one entry per printed tin and per printed packet
export function labelled(T) { for (const l of T.TINS) PARTS[`tin_of_${l}`] ??= { what: `printed tin: ${l.replace(/_/g, ' ')}`, kind: 'tin', make: K => K.tin(l) }; for (const l of T.BOXES) PARTS[`packet_of_${l}`] ??= { what: `printed packet: ${l.replace(/_/g, ' ')}`, kind: 'packet', make: K => K.carton_box(l) }; return PARTS; }

// ── taking a thing out of the shop ──
// the pieces (joined triangles) of a merged part that lie in a box, as a part of their own
function pieces(m, box, M4, tiles) {
  const g = m.geometry, p = g.attributes.position, ix = g.index ? g.index.array : null, n = ix ? ix.length : p.count, at = i => ix ? ix[i] : i, id = new Int32Array(p.count), key = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e4)},${Math.round(p.getY(i) * 2e4)},${Math.round(p.getZ(i) * 2e4)}`; let q = key.get(k); if (q === undefined) key.set(k, q = i); id[i] = q; }
  const up = new Int32Array(p.count).map((_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  if (!tiles) for (let t = 0; t < n; t += 3) { const a = root(id[at(t)]); up[root(id[at(t + 1)])] = a; up[root(id[at(t + 2)])] = a; }
  const B = new Map(), v = V(), E = tiles ? .002 : .02; for (let i = 0; i < p.count; i++) { const r = root(id[i]); let b = B.get(r); if (!b) B.set(r, b = new THREE.Box3()); b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(M4)); }
  const W = new THREE.Box3(V(...box.slice(0, 3)), V(...box.slice(3))).expandByScalar(E), keep = []; for (let t = 0; t < n; t += 3) if ([0, 1, 2].every(q => W.containsBox(B.get(root(id[at(t + q)]))))) keep.push(at(t), at(t + 1), at(t + 2));
  if (!keep.length) return null; const now = new Map(), order = [], I = keep.map(i => { let q = now.get(i); if (q === undefined) { now.set(i, q = order.length); order.push(i); } return q; }), o = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) { const s = a.itemSize, A = new a.array.constructor(order.length * s); order.forEach((i, j) => { for (let k = 0; k < s; k++) A[j * s + k] = a.array[i * s + k]; }); o.setAttribute(name, new THREE.BufferAttribute(A, s, a.normalized)); }
  o.setIndex(I); const c = new THREE.Mesh(o, m.material); for (const k of ['name', 'castShadow', 'receiveShadow', 'renderOrder', 'customDepthMaterial']) c[k] = m[k]; c.applyMatrix4(M4); return c;
}
// shops that stand by, out of sight: each part of one can be taken once, then the next thing of that kind needs another shop
const YARD = new WeakMap();
async function fromShop(ctx, P, box) {
  const { build, furnish } = await import('./corner_grocery.js'), yard = YARD.get(ctx) || YARD.set(ctx, []).get(ctx), nth = n => typeof P.nth === 'object' ? P.nth[n] : P.take.length === 1 || n === 'trailing plant' ? P.nth : undefined;
  const want = q => (P.take || []).flatMap(n => { const L = q.parts.get(n) || [], k = nth(n), W = k === undefined ? L : [L[k]]; if (!W.length || !W[0]) throw new Error(`grocery_part: the shop has no '${n}'`); return W; });
  let s = yard.find(q => want(q).every(o => !q.gone.has(o))); if (!s) { const holder = new THREE.Group(), api = await furnish(ctx, await build(ctx, { parent: holder, lights: 0 }), { machines: false }), g = api.group, parts = new Map(); holder.updateMatrixWorld(true);
    g.traverse(o => { if (!o.name || o === g) return; for (let q = o.parent; q && q !== g; q = q.parent) if (q.name === o.name) return; if (!parts.has(o.name)) parts.set(o.name, []); parts.get(o.name).push(o); }); const home = new Map(); g.traverse(o => { if (o.isMesh) home.set(o, o.matrixWorld.clone()); }); yard.push(s = { api, gone: new Set(), parts, home }); }
  for (const [n, b] of Object.entries(P.cut || {})) { let k = 0; for (const o of s.parts.get(n) || []) o.traverse(m => { if (m.isMesh && !m.isInstancedMesh) { const c = pieces(m, b, s.home.get(m), P.tiles); if (c && P.tiles) { const q = c.clone(), f = c.geometry.clone(), ix = f.index.array, N = f.attributes.normal; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; for (let i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); q.geometry = f; q.position.y += .0015; box.add(q); }   /* a loose sheet has a back too */ if (c) { if (!c.name) c.name = n; box.add(c); k++; } } }); if (!k) console.warn(`grocery_part: nothing of '${n}' lies in that box`); }
  for (const o of want(s)) { box.attach(o); s.gone.add(o); }
  if (P.light) s.api.group.children.filter(o => o.isPointLight && Math.hypot(o.position.x - P.light[0], o.position.z - P.light[1]) < .05).forEach(o => box.attach(o));
  return s.api;
}

export async function part(ctx, id, { parent = null, scale = 1, lights = 1, open = {} } = {}) {
  const T = await goods(ctx); labelled(T); const P = PARTS[id]; if (!P) throw new Error(`grocery_part: no '${id}'; one of ${Object.keys(PARTS).join(', ')}`);
  const group = new THREE.Group(), turn = new THREE.Group(), box = new THREE.Group(), opens = [], fixed = {}, drawn = { ...P.drawn }, state = {}, set1 = {}; group.name = `spare ${id.replace(/_/g, ' ')}`; turn.name = 'turned'; box.name = 'things'; group.add(turn); turn.add(box); let shop = null;
  if (P.make) { const o = P.make(T); if (!o.name) o.name = id.replace(/_/g, ' '); box.add(o); for (const [n, w] of Object.entries(P.works || {})) { opens.push({ name: n, part: n, source: 'A', ...w }); set1[n] = k => o.userData.set(k); } o.traverse(m => { if (m.isMesh && !m.name) m.name = o.name; }); }
  else shop = await fromShop(ctx, P, box);
  const names = new Set(); box.traverse(o => { if (o.name) names.add(o.name); });
  if (shop) { for (const n of P.opens || []) { const o = shop.opens.find(q => q.name === n); if (!o) throw new Error(`grocery_part: the shop does not open '${n}'`); const { outline, eye, inside, ...rest } = o; opens.push(P.alone ? { ...rest, kind: 'turn', at: 'end', min: 60 } : { ...o, inside: inside?.filter(q => names.has(q)) }); set1[n] = k => shop.set({ open: { [n]: k } }); set1[n](P.rest?.[n] ?? 0); }
    for (const k of ['fixed', 'drawn']) for (const [n, w] of Object.entries(shop[k])) if (names.has(n)) (k === 'fixed' ? fixed : drawn)[n] = w; }
  // stand it up: front to +Z, middle at 0, on the ground (or hanging from it)
  turn.rotation.set(P.rx || 0, P.ry || 0, 0); group.updateMatrixWorld(true); const b0 = new THREE.Box3().setFromObject(turn, true), c0 = b0.getCenter(V()); turn.position.set(-c0.x, P.hang ? -b0.max.y : -b0.min.y, -c0.z); group.scale.setScalar(scale); group.updateMatrixWorld(true);
  const M4 = turn.matrixWorld.clone(), w = p => V(...p).applyMatrix4(M4).toArray(), d = p => V(...p).transformDirection(M4).toArray(), b = new THREE.Box3().setFromObject(group, true), size = b.getSize(V()), mid = b.getCenter(V());
  for (const o of opens) { if (shop) { o.axis = d(o.axis || [0, 1, 0]); if (o.outline) o.outline = o.outline.map(w); if (o.eye) o.eye = w(o.eye); } if (o.limits?.m) o.limits = { m: o.limits.m.map(v => v * scale) }; o.set = k => api.set({ open: { [o.name]: k } }); }
  const set = (q = {}) => { for (const [n, k] of Object.entries(q.open || {})) if (set1[n]) { state[n] = Math.max(0, Math.min(1, k)); set1[n](state[n]); } if (q.lights != null && shop) shop.set({ lights: q.lights }); return api; };
  const api = { id, about: P, group, set, opens, sections: [], plain: `one thing of the corner grocery: no rooms${opens.length ? '' : ', and nothing on it opens'}`, fixed, drawn, grips: [], state, dims: { W: size.x, H: size.y, D: size.z }, anchors: { middle: mid.clone(), top: V(mid.x, b.max.y, mid.z) }, walk: walkRound(b, group, opens, P.see) };
  set({ lights, open }); if (parent) parent.add(group); return api;
}
// the walk: half round the front, then one place for every part that works, seen from where it is seen best
function walkRound(b, group, opens, see) {
  const c = b.getCenter(V()), R = Math.max(.12, b.getSize(V()).length()), far = Math.max(R * .95, R * .5 + .07), dir = (x, y, z) => V(x, y, z).normalize().multiplyScalar(far).add(c), keys = [], at = {}, put = (t, p, l, f = 40) => keys.push([t, ...p.toArray(), ...l.toArray(), f]);
  put(0, dir(-.8, .35, .9), c); put(2, dir(0, .3, 1), c); put(4, dir(.8, .4, .9), c); let t = 4;
  for (const o of opens) { const q = new THREE.Box3(); group.traverse(m => { if (m.name === o.part) q.expandByObject(m, true); }); const l = q.isEmpty() ? c : q.getCenter(V()).lerp(c, .25), side = Math.sign(l.x - c.x) || 1; at[o.name] = t + 1.6; put(t + 1.5, see ? dir(...see) : dir(.45 * side, .45, 1), l, 40); put(t + 3, see ? dir(see[0], see[1] + .1, see[2]) : dir(.3 * side, .4, 1), l, 40); t += 3; }
  return { for: .9, legs: [{ name: 'round it', keys }], at };
}
// ?m=props/grocery_<thing>: on a counter, a floor or in a yard, by its size
export async function show(ctx, id) {
  const { stage } = await import('../lib/stage.js'), S = await part(ctx, id, { parent: ctx.scene }), { W, H, D } = S.dims, m = Math.max(W, H, D), far = Math.max(H / .69, (W * .94 + D * .34) / .39) * 1.18 + D / 2, kind = m < .75 ? 'counter' : far < 4.3 && W < 1.35 ? 'floor' : 'yard', y = S.anchors.middle.y;
  return stage(ctx, S, { kind, views: [[-.42, .24, 1], [.62, .30, .85], [-.9, .20, .5]].map(q => { const v = V(...q).normalize().multiplyScalar(far); return { pos: [v.x, Math.max(y + v.y, .1), v.z], look: [0, y, 0], fov: 38 }; }) });
}
// ?m=props/grocery_part: all of them side by side, the big ones behind
export async function build(ctx, { parent = null, width = 9.5, ids = null } = {}) {
  labelled(await goods(ctx)); const group = new THREE.Group(), L = []; group.name = 'grocery parts'; for (const id of ids || Object.keys(PARTS)) L.push(await part(ctx, id));
  const big = L.filter(q => q.dims.H > .7 || q.dims.W > 1.1).sort((a, b) => b.dims.H - a.dims.H), small = L.filter(q => !big.includes(q)).sort((a, b) => b.dims.H - a.dims.H); let z = 0;
  for (const set of [big, small]) { const wide = set === big ? width : width * .55, gap = set === big ? .5 : .07; let row = [], x = 0; const flush = () => { if (!row.length) return; const d = Math.max(...row.map(q => q.dims.D)); let u = -(x - gap) / 2; for (const q of row) { q.group.position.set(u + q.dims.W / 2, PARTS[q.id].hang ? q.dims.H : 0, z + d / 2); u += q.dims.W + gap; group.add(q.group); } z += d + gap * 1.6; row = []; x = 0; };
    for (const q of set) { if (x + q.dims.W > wide) flush(); row.push(q); x += q.dims.W + gap; } flush(); }
  if (parent) parent.add(group); const api = { group, parts: L, set: p => { L.forEach(q => q.set(p)); return api; }, opens: [], sections: [], fixed: {}, drawn: {}, grips: [], depth: z }; return api;
}
export async function demo(ctx) { const { stage } = await import('../lib/stage.js'), S = await build(ctx, { parent: ctx.scene }), z = S.depth; ctx.spares = { PARTS, part };
  return stage(ctx, S, { kind: 'yard', views: [{ pos: [-1.2, 7.6, z + 3.4], look: [.2, 0, z * .60], fov: 62 }, { pos: [-1.3, 1.25, z + .55], look: [.05, .05, z - 1.25], fov: 56 }, { pos: [3.4, 2.6, z * .72], look: [-.6, .7, z * .22], fov: 60 }] }); }
