// lib/spare_kit.js (Cons & Coins): what a "parts" module needs to give out the things of a big model one by one (MODEL_STANDARD.md section 0 point 6). The shapes stay where they are made: a thing is
// taken out of a copy of its model, stood up at x = z = 0 on y = 0, its front to +Z. Used by props/ward_part.js. (props/grocery_part.js, made before it, has the same two helpers of its own.)
//   sources: { key: ctx => build(ctx, { parent }) → api of the model { group, opens, set, fixed, drawn } }
//   PARTS: { id: { what, kind, from: key,
//     take: ['<name>', …] whole parts by name, `at`: [x0, y0, z0, x1, y1, z1] only those of them whose middle lies in this box (model metres)
//     cut: { '<name>': box } only the joined pieces of a merged part that lie in the box
//     opens: openings that come along; alone: true = they no longer lead into a room; ry, rx: the turn that brings the front to +Z; hang: y = 0 is the top; see: from where the walk watches; lamp: 'tube' = the set() key that lights it } }
import * as THREE from 'three';
const V = (...a) => new THREE.Vector3(...a);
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
// the walk: half round the front, then one place for every part that works, seen from where it is seen best
function walkRound(b, group, opens, see) {
  const c = b.getCenter(V()), R = Math.max(.12, b.getSize(V()).length()), far = Math.max(R * .95, R * .5 + .07), dir = (x, y, z) => V(x, y, z).normalize().multiplyScalar(far).add(c), keys = [], at = {}, put = (t, p, l, f = 40) => keys.push([t, ...p.toArray(), ...l.toArray(), f]);
  put(0, dir(-.8, .35, .9), c); put(2, dir(0, .3, 1), c); put(4, dir(.8, .4, .9), c); let t = 4;
  for (const o of opens) { const q = new THREE.Box3(); group.traverse(m => { if (m.name === o.part) q.expandByObject(m, true); }); const l = q.isEmpty() ? c : q.getCenter(V()).lerp(c, .25), side = Math.sign(l.x - c.x) || 1; at[o.name] = t + 1.6; put(t + 1.5, see ? dir(...see) : dir(.45 * side, .45, 1), l, 40); put(t + 3, see ? dir(see[0], see[1] + .1, see[2]) : dir(.3 * side, .4, 1), l, 40); t += 3; }
  return { for: .9, legs: [{ name: 'round it', keys }], at };
}

export function spares({ from, title, sources, PARTS }) {
  const YARD = new WeakMap();
  async function take(ctx, P, box) {
    const all = YARD.get(ctx) || YARD.set(ctx, {}).get(ctx), yard = all[P.from] ??= [], B = P.at && new THREE.Box3(V(...P.at.slice(0, 3)), V(...P.at.slice(3)));
    const want = q => (P.take || []).flatMap(n => { const L = (q.parts.get(n) || []).filter(o => !B || B.containsPoint(q.mid.get(o))); if (!L.length) throw new Error(`${title}: no '${n}' in ${P.from}${B ? ' at that place' : ''}`); return L; });
    let s = yard.find(q => want(q).every(o => !q.gone.has(o)));
    if (!s) { const holder = new THREE.Group(), api = await sources[P.from](ctx, { parent: holder }), g = api.group, parts = new Map(), mid = new Map(), home = new Map(); holder.updateMatrixWorld(true);
      g.traverse(o => { if (!o.name || o === g || o.name === g.name) return; for (let q = o.parent; q && q !== g; q = q.parent) if (q.name === o.name) return; if (!parts.has(o.name)) parts.set(o.name, []); parts.get(o.name).push(o); mid.set(o, new THREE.Box3().setFromObject(o, true).getCenter(V())); });
      g.traverse(o => { if (o.isMesh) home.set(o, o.matrixWorld.clone()); }); yard.push(s = { api, gone: new Set(), parts, mid, home }); }
    for (const [n, b] of Object.entries(P.cut || {})) { let k = 0; for (const o of s.parts.get(n) || []) o.traverse(m => { if (m.isMesh && !m.isInstancedMesh) { const c = pieces(m, b, s.home.get(m)); if (c) { if (!c.name) c.name = n; box.add(c); k++; } } }); if (!k) throw new Error(`${title}: nothing of '${n}' lies in that box`); }
    for (const o of want(s)) { box.attach(o); s.gone.add(o); }
    return s.api;
  }
  async function part(ctx, id, { parent = null, scale = 1, lights = 1, open = {} } = {}) {
    const P = PARTS[id]; if (!P) throw new Error(`${title}: no '${id}'; one of ${Object.keys(PARTS).join(', ')}`);
    const group = new THREE.Group(), turn = new THREE.Group(), box = new THREE.Group(), opens = [], fixed = {}, drawn = {}, state = {}, set1 = {}; group.name = `spare ${id.replace(/_/g, ' ')}`; turn.name = 'turned'; box.name = 'things'; group.add(turn); turn.add(box);
    const src = await take(ctx, P, box), names = new Set(); box.traverse(o => { if (o.name) names.add(o.name); });
    for (const n of P.opens || []) { const o = src.opens.find(q => q.name === n); if (!o) throw new Error(`${title}: ${P.from} does not open '${n}'`); const { outline, eye, inside, ...rest } = o; opens.push(P.alone ? { ...rest, kind: 'turn', at: 'end', min: 60 } : { ...o, inside: inside?.filter(q => names.has(q)) }); set1[n] = k => src.set({ open: { [n]: k } }); const own = o.set; if (own) set1[n] = own; set1[n](0); }
    for (const k of ['fixed', 'drawn']) for (const [n, w] of Object.entries(src[k] || {})) if (names.has(n)) (k === 'fixed' ? fixed : drawn)[n] = w;
    turn.rotation.set(P.rx || 0, P.ry || 0, 0); group.updateMatrixWorld(true); const b0 = new THREE.Box3().setFromObject(turn, true), c0 = b0.getCenter(V()); turn.position.set(-c0.x, P.hang ? -b0.max.y : -b0.min.y, -c0.z); group.scale.setScalar(scale); group.updateMatrixWorld(true);
    const M4 = turn.matrixWorld.clone(), w = p => V(...p).applyMatrix4(M4).toArray(), d = p => V(...p).transformDirection(M4).toArray(), b = new THREE.Box3().setFromObject(group, true), size = b.getSize(V()), mid = b.getCenter(V());
    for (const o of opens) { o.axis = d(o.axis || [0, 1, 0]); if (o.outline) o.outline = o.outline.map(w); if (o.eye) o.eye = w(o.eye); if (o.limits?.m) o.limits = { m: o.limits.m.map(v => v * scale) }; o.set = k => api.set({ open: { [o.name]: k } }); }
    const set = (q = {}) => { for (const [n, k] of Object.entries(q.open || {})) if (set1[n]) { state[n] = Math.max(0, Math.min(1, k)); set1[n](state[n]); } if (q.lights != null && P.lamp) src.set({ [P.lamp]: q.lights }); return api; };
    const api = { id, about: P, group, set, opens, sections: [], plain: `one thing of the ${from.replace(/_/g, ' ')}: no rooms${opens.length ? '' : ', and nothing on it opens'}`, fixed, drawn, grips: [], state, dims: { W: size.x, H: size.y, D: size.z }, anchors: { middle: mid.clone(), top: V(mid.x, b.max.y, mid.z) }, walk: walkRound(b, group, opens, P.see) };
    set({ lights, open }); if (parent) parent.add(group); return api;
  }
  async function show(ctx, id) {
    const { stage } = await import('./stage.js'), S = await part(ctx, id, { parent: ctx.scene }), { W, H, D } = S.dims, m = Math.max(W, H, D), far = Math.max(H / .69, (W * .94 + D * .34) / .39) * 1.18 + D / 2, kind = m < .75 ? 'counter' : far < 4.3 && W < 1.35 ? 'floor' : 'yard', y = S.anchors.middle.y;
    return stage(ctx, S, { kind, views: [[-.42, .24, 1], [.62, .30, .85], [-.9, .20, .5]].map(q => { const v = V(...q).normalize().multiplyScalar(far); return { pos: [v.x, Math.max(y + v.y, .1), v.z], look: [0, y, 0], fov: 38 }; }) });
  }
  async function build(ctx, { parent = null, width = 5, ids = null } = {}) {
    const group = new THREE.Group(), L = []; group.name = `${title} all`; for (const id of ids || Object.keys(PARTS)) L.push(await part(ctx, id));
    const big = L.filter(q => q.dims.H > .7 || q.dims.W > 1.1).sort((a, b) => b.dims.H - a.dims.H), small = L.filter(q => !big.includes(q)).sort((a, b) => b.dims.H - a.dims.H); let z = 0;
    for (const set of [big, small]) { const wide = set === big ? width : width * .5, gap = set === big ? .4 : .07; let row = [], x = 0; const flush = () => { if (!row.length) return; const d = Math.max(...row.map(q => q.dims.D)); let u = -(x - gap) / 2; for (const q of row) { q.group.position.set(u + q.dims.W / 2, PARTS[q.id].hang ? q.dims.H : 0, z + d / 2); u += q.dims.W + gap; group.add(q.group); } z += d + gap * 1.6; row = []; x = 0; };
      for (const q of set) { if (x + q.dims.W > wide) flush(); row.push(q); x += q.dims.W + gap; } flush(); }
    if (parent) parent.add(group); const api = { group, parts: L, set: p => { L.forEach(q => q.set(p)); return api; }, opens: [], sections: [], fixed: {}, drawn: {}, grips: [], depth: z }; return api;
  }
  async function demo(ctx) { const { stage } = await import('./stage.js'), S = await build(ctx, { parent: ctx.scene }), z = S.depth;
    return stage(ctx, S, { kind: 'yard', views: [{ pos: [-.8, 4.2, z + 2.2], look: [.1, 0, z * .55], fov: 60 }, { pos: [-.8, .9, z + .45], look: [.05, .05, z - .8], fov: 56 }, { pos: [2.2, 1.9, z * .8], look: [-.4, .5, z * .25], fov: 60 }] }); }
  return { part, show, build, demo };
}
