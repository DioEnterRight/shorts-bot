// lib/ward_thing.js (Cons & Coins): the frame every small thing of the hospital ward shares: a Blender pack put on named surfaces, its working parts, the library's API and a walk round it.
//   thing(ctx, { name, mesh, mats, add, works, fixed, drawn, anchors, eye, hang }, { parent, scale }) → { group, set, opens, plain, dims, anchors, walk, node, inner … }
//   works: [{ name, kind, at, motion, limits, axis, min, seal, linked, source, pose: (node, k, all) => … }]     add(inner, node): what is drawn in code
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { unpack } from './meshpack.js';
export async function thing(ctx, { name, mesh, mats, add = null, works = [], fixed = {}, drawn = {}, anchors = {}, hang = false, walk = null, extra = null }, { parent = null, scale = 1 } = {}) {
  await Lt.ready(); const group = new THREE.Group(), inner = new THREE.Group(); group.name = inner.name = name; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const P = unpack(mesh, mats, inner), node = P.nodes, state = {}, api = {}; if (add) add(inner, node);
  const pose = (n, k) => { state[n] = k; const w = works.find(q => q.name === n); if (w) w.pose(node[n], k, node); }, set = (q = {}) => { for (const [n, k] of Object.entries(q.open || {})) if (n in state) pose(n, Math.max(0, Math.min(1, k))); if (extra) extra(q, { inner, node, api }); return api; };
  for (const w of works) pose(w.name, 0); inner.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(inner, true), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), v = a => new THREE.Vector3(...a).multiplyScalar(scale);
  const opens = works.map(({ pose: _, ...w }) => ({ part: w.name, source: 'A', ...w, ...(w.limits.m ? { limits: { m: w.limits.m.map(q => q * scale) } } : {}), set: k => set({ open: { [w.name]: k } }) }));
  const R = Math.max(.12, s.length()), far = Math.max(R * .95, R * .5 + .07), dir = (x, y, z) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(far).add(c).toArray(), at = {}, keys = [[0, ...dir(-.7, .35, .9), ...c.toArray(), 40], [2.5, ...dir(.1, .3, 1), ...c.toArray(), 40]]; let t = 2.5;
  for (const w of works) { const q = new THREE.Box3().setFromObject(node[w.name], true).getCenter(new THREE.Vector3()).lerp(c, .3).toArray(), side = Math.sign(q[0] - c.x) || 1, e = w.see || [.45 * side, .45, 1]; at[w.name] = t + 1.6; keys.push([t + 1.5, ...dir(...e), ...q, 40], [t + 3, ...dir(e[0] * .8, e[1], e[2]), ...q, 40]); t += 3; } if (!works.length) keys.push([4, ...dir(.7, .4, .9), ...c.toArray(), 40]);
  return Object.assign(api, { group, inner, node, set, state, opens, sections: [], plain: `one thing of the hospital ward: no rooms${opens.length ? '' : ', and nothing on it opens'}`, fixed, drawn, grips: [], dims: { W: s.x, H: s.y, D: s.z }, anchors: Object.fromEntries(Object.entries({ middle: c.clone().divideScalar(scale).toArray(), ...anchors }).map(([k, a]) => [k, v(a)])), walk: walk || { for: .9, legs: [{ name: 'round it', keys }], at }, hang });
}
// a demo with views that fit the thing
export async function show(ctx, K, { kind = null, sets = [] } = {}) { const { stage } = await import('./stage.js'), { W, H, D } = K.dims, far = Math.max(H / .69, (W * .94 + D * .34) / .39) * 1.18 + D / 2, y = K.anchors.middle.y; ctx.scene.add(K.group);
  return stage(ctx, K, { kind: kind || (Math.max(W, H, D) < .75 ? 'counter' : far < 4.3 && W < 1.35 ? 'floor' : 'yard'), views: [[-.42, .24, 1], [.62, .30, .85], [-.2, .45, .8]].map((q, i) => { const p = new THREE.Vector3(...q).normalize().multiplyScalar(far * (i === 2 ? .72 : 1)); return { pos: [p.x, y + p.y, p.z], look: [0, y, 0], fov: 38, set: sets[i] }; }) }); }
