// props/ward_bin.js (Cons & Coins): the white enamel pedal bin of a ward, .29 m across, .43 m high; the pedal lifts the domed lid. Shapes: sz/ours/blender/ward_life.py. y = 0 the floor, the pedal to +Z.
//   K.set({ open: { 'bin lid': 0..1 } })   lid and pedal are coupled by a rod: either name moves both
import * as THREE from 'three';
import { surfaces } from '../lib/aged.js';
import { thing, show } from '../lib/ward_thing.js';
import * as MESH from './ward_bin_mesh.js';
const RAD = Math.PI / 180;
export async function build(ctx, o = {}) { const S = await surfaces(ctx), both = (k, n) => { n['bin lid'].rotation.x = -72 * RAD * k; n['bin pedal'].rotation.x = 9 * RAD * k; };
  return thing(ctx, { name: 'pedal bin', mesh: MESH, mats: { enamel: S.enamel_white, iron: S.iron, steel: S.steel, black: S.enamel_black }, works: [
    { name: 'bin lid', kind: 'turn', at: 'end', min: 60, motion: 'flip', limits: { deg: [0, 72] }, axis: [-1, 0, 0], linked: ['bin pedal'], seal: ['bin fittings'], pose: (g, k, n) => both(k, n) },
    { name: 'bin pedal', kind: 'turn', at: 'end', min: 7, motion: 'pedal', limits: { deg: [0, 9] }, axis: [1, 0, 0], linked: ['bin lid'], seal: ['bin fittings'], see: [.25, .35, 1], pose: (g, k, n) => both(k, n) }], add(inner) { const m = new THREE.Mesh(new THREE.CircleGeometry(.126, 48).rotateX(-Math.PI / 2).translate(0, .16, 0), S.cotton); m.name = 'waste cotton'; inner.add(m); m.receiveShadow = true; }, drawn: { 'waste cotton': 'the top of what lies in the bin' } }, o); }
export async function demo(ctx) { return show(ctx, await build(ctx), { sets: [{ open: { 'bin lid': 0 } }, { open: { 'bin lid': 1 } }, { open: { 'bin lid': 1 } }] }); }
