// props/ward_screen.js (Cons & Coins): the folding screen of an Indian hospital ward: three frames of painted steel tube on castors with gathered green cloth on wires; the outer leaves swing on the middle one.
// Shapes: sz/ours/blender/ward_life.py. 1.70 m wide when open flat, 1.63 m high. y = 0 the floor, front +Z.   const K = await build(ctx, { parent }) → { group, set, opens … }   K.set({ open: { 'screen leaf left': 0..1 } })
import * as THREE from 'three';
import { surfaces } from '../lib/aged.js';
import { thing, show } from '../lib/ward_thing.js';
import * as MESH from './ward_screen_mesh.js';
const RAD = Math.PI / 180, W = .56, H = 1.62;
// gathered cloth between the two wires: it bunches at the top hem, falls in folds and draws in at the bottom
function cloth(w, h, seed) { const n = 190, m = 30, g = new THREE.PlaneGeometry(1, 1, n, m), p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = p.getX(i) + .5, v = .5 - p.getY(i), f = Math.sin(a * 41 + 1.6 * Math.sin(a * 9 + seed) + .7 * Math.sin(v * 3.4 + a * 5 + seed)) * (.0045 + .0065 * v) * (.75 + .25 * Math.sin(a * 13 + seed * 2)) + .0055 * Math.sin(a * 15 + v * 4 + seed) * Math.sin(Math.PI * v), hem = Math.max(0, 1 - v / .03) + Math.max(0, 1 - (1 - v) / .03); p.setXYZ(i, (a - .5) * w * (1 - .012 * Math.sin(Math.PI * v)), -v * h, f * (1 - .45 * hem)); t.setXY(i, a * w * 1.7, v * h); } g.computeVertexNormals(); return g; }
export async function build(ctx, o = {}) { const S = await surfaces(ctx), cl = S.cotton.clone(); cl.color.set('#6fa693').multiplyScalar(1.12); cl.sheen = .6; cl.sheenColor = new THREE.Color('#dff2e8'); cl.shadowSide = THREE.FrontSide; cl.side = THREE.DoubleSide;
  return thing(ctx, { name: 'folding screen', mesh: MESH, mats: { paint: S.paint('#d9d6c6', { wear: .55, gloss: .6 }), steel: S.steel, rubber: S.rubber },
    add(inner, node) { const put = (par, x, z, s) => { const m = new THREE.Mesh(cloth(W - .040, H - .070 - .305, s), cl); m.name = 'screen cloth'; m.castShadow = m.receiveShadow = true; m.position.set(x, H - .068, z); par.add(m); }; put(inner, 0, 0, 1); put(node['screen leaf left'], -W / 2 - .003, -.016, 4); put(node['screen leaf right'], W / 2 + .003, -.016, 8); },
    works: [-1, 1].map(s => ({ name: `screen leaf ${s < 0 ? 'left' : 'right'}`, kind: 'turn', at: 'end', min: 60, motion: 'swing', limits: { deg: [0, 100] }, axis: [0, 1, 0], pose: (g, k) => { g.rotation.y = -s * k * 100 * RAD; }, linked: ['screen cloth'] })),
    drawn: { 'screen cloth': 'thin cotton on two wires' } }, o); }
export async function demo(ctx) { return show(ctx, await build(ctx), { kind: 'yard', sets: [{ open: { 'screen leaf left': .35, 'screen leaf right': .45 } }, { open: { 'screen leaf left': .35, 'screen leaf right': .45 } }, { open: { 'screen leaf left': 0, 'screen leaf right': 0 } }] }); }
