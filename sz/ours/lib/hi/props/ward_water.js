// props/ward_water.js (Cons & Coins): the drinking-water pot of an Indian ward: a clay matka with a brass tap on a round iron stand, a steel plate as its lid and a steel tumbler upside down on it. .37 m wide, .86 m high.
// Shapes: sz/ours/blender/ward_life.py. y = 0 the floor, the tap to +Z.   K.set({ open: { 'pot lid': 0..1 (lifted off with its tumbler), 'tap key': 0..1 (a quarter turn) } })
import { surfaces } from '../lib/aged.js';
import { thing, show } from '../lib/ward_thing.js';
import * as MESH from './ward_water_mesh.js';
export async function build(ctx, o = {}) { const S = await surfaces(ctx), clay = S.clay.clone(); clay.color.set('#935a40'); const dark = S.clay.clone(); dark.color.set('#6f3a26'); const steel = S.steel.clone(); steel.color.set('#d0d5d7'); steel.metalness = .62; steel.roughness = .34;   // worn plate and tumbler: pure metal showed only the dark room
  return thing(ctx, { name: 'water pot', mesh: MESH, mats: { iron: S.paint('#2d3f3a', { wear: .5, gloss: .4 }), rubber: S.rubber, clay, clay_dark: dark, brass: S.brass, steel }, works: [
    { name: 'pot lid', kind: 'push', motion: 'lifted off', limits: { m: [0, .10] }, axis: [0, 1, 0], pose: (g, k) => { g.position.y = .763 + .10 * k; } },
    { name: 'tap key', kind: 'turn', at: 'middle', min: 60, motion: 'a quarter turn', limits: { deg: [0, 90] }, axis: [0, 1, 0], seal: ['pot tap'], see: [.2, .25, 1], pose: (g, k) => { g.rotation.y = k * Math.PI / 2; } }], fixed: { 'pot tap': 'set into the clay with cement' }, anchors: { spout: [0, .47, .215] } }, o); }
export async function demo(ctx) { return show(ctx, await build(ctx), { kind: 'floor' }); }
