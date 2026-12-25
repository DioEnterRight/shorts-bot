// props/ward_table.js (Cons & Coins, on the Segment Zero engine): a plain teak WARD TABLE with one shallow drawer: six boards in a moulded edge, turned legs in brass shoes, an apron with a bead,
// low stretchers; in the drawer a pencil, chalk, a pack of cards, spare carrom coins and a matchbox. Shapes: sz/ours/blender/ward_table.py. Facts: sz/ours/models/proof/ward_table/rounds.md.
// Units: metres, y = 0 the floor, +Z = the drawer's side. Top .95 x .95, its face at .60.
//   const K = await build(ctx, { scale = 1, open = 0 }) → { group, set, opens, …, dims, anchors, walk, plain }
//   K.set({ drawer: 0..1, open: { 'table drawer': 0..1 } })
import * as THREE from 'three';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_table_mesh.js';
import { kit, own, painted, measure } from './ward_kit.js';

export const DIM = { TOP: .60, W: .95, RUN: .30 };

export async function build(ctx, { scale = 1, open = 0, parent = null } = {}) {
  const S = await kit(ctx);
  const group = new THREE.Group(); group.name = 'ward table'; const inner = new THREE.Group(); inner.name = 'ward table'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const flat = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .45, clearcoat: .3 });
  const mats = { top: own(S.walnut, { color: '#8a5a38', roughness: .46, age: { uAgK: [.55, .65, .7, 1], uAgT: [.2, .55, 0, .4] } }), edge: own(S.walnut, { color: '#6a3f28', roughness: .4 }), wood: own(S.walnut, { color: '#774a2e' }), wood_in: S.pine_raw, brass: S.brass, slot: S.slot,
    pencil: flat('#b4442c'), chalk: new THREE.MeshStandardMaterial({ color: '#e9e6dc', roughness: .95 }), coin_w: own(S.pine_raw, { color: '#d9c49a' }), coin_b: own(S.walnut, { color: '#231a16' }),
    cards: own(S.kraft, { color: '#d8cdb4' }), cards_band: own(S.kraft, { color: '#8c2a22' }), match: own(S.kraft, { color: '#b8892e' }) };
  const P = unpack(MESH, mats, inner), node = P.nodes, home = node['table drawer'].position.z;
  const st = { drawer: open, open: {} }, opens = [];
  const pose = () => { node['table drawer'].position.z = home + DIM.RUN * Math.max(0, Math.min(1, st.open['table drawer'] ?? st.drawer)); };
  const set = (p = {}) => { if (p.drawer != null) { st.drawer = p.drawer; delete st.open['table drawer']; } if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const V = p => p.map(v => v * scale);
  opens.push({ name: 'table drawer', part: 'table drawer', kind: 'slide', motion: 'slide', source: 'A', limits: { m: [0, DIM.RUN * scale] }, axis: [0, 0, 1], set: k => set({ open: { 'table drawer': k } }),
    outline: [[-.19, .493, .459], [.19, .493, .459], [.19, .558, .459], [-.19, .558, .459]].map(V), eye: V([0, .76, .98]), inside: ['drawer box', 'pencil', 'chalk', 'card pack', 'spare coins', 'matchbox', 'dust board', 'apron', 'runners', 'table top'] });
  pose();
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, opens, sections: [], grips: [], fixed: {}, drawn: {}, plain: 'one thing of the hospital ward: no rooms', dims: measure(group),
    anchors: { top: v(0, DIM.TOP, 0), board: v(0, DIM.TOP, 0), edge: v(0, DIM.TOP, .475), drawer: v(0, .524, .79) },
    walk: { for: 1.6, legs: [{ name: 'the drawer', keys: [[0, 1.45, 1.25, 1.65, 0, .42, 0, 38], [2.5, .45, 1.15, 1.55, 0, .45, .20, 36], [5, -.55, 1.05, 1.45, 0, .46, .35, 34]] }], at: { 'table drawer': 1.6 } } };
  return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [1.35, 1.35, 1.65], look: [0, .36, 0], fov: 34, set: { open: { 'table drawer': 0 } } }, { pos: [.30, 1.12, 1.35], look: [0, .49, .55], fov: 32, set: { open: { 'table drawer': 1 } } }, { pos: [-1.0, .72, .95], look: [-.20, .48, .25], fov: 32, set: { open: { 'table drawer': 0 } } }] });
}
