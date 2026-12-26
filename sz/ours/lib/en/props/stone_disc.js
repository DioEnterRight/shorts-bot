// props/stone_disc.js (Cons & Coins, on the Segment Zero engine): a RAI STONE, the limestone money of Yap: 1.8 m across, cut in steps, chipped and pitted, leaning on two stones, with the bamboo pole it was carried on through its
// hole. Shapes: sz/ours/blender/stone_disc.py. Facts: sz/ours/models/proof/stone_disc/rounds.md. Takes the place of made/stone_disc.
// Units: metres, y = 0 the ground, +Z = the front. 1.8 x 1.8 x .9 (the pole sticks out 1.3 m).
//   const K = await build(ctx, { parent, scale = 1, pole = true }) → { group, set, opens, dims, anchors, walk }     K.set({ pole: 0..1 })   the pole is drawn out of the hole towards the front
import * as MESH from './stone_disc_mesh.js';
import { kit, own, painted, thing } from './hand_kit.js';

const cane = tone => painted(512, 1024, (c, w, h, R) => { c.fillStyle = tone ? '#b39a5c' : '#909090'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { const x = R() * w, l = 60 + R() * 500, y = R() * h; c.strokeStyle = tone ? `rgba(${R() < .6 ? '104,80,34' : '222,204,146'},${.06 + R() * .2})` : `rgba(${R() < .5 ? 40 : 220},${R() < .5 ? 40 : 220},120,.25)`; c.lineWidth = .7 + R() * 1.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); }
  if (tone) for (let i = 0; i < 44; i++) { const x = R() * w, y = R() * h, r = 14 + R() * 90, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(74,58,28,.30)'); g.addColorStop(1, 'rgba(74,58,28,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }, { repeat: [3, 1.5], data: !tone, seed: 12 });

export async function build(ctx, { parent = null, scale = 1, pole = true } = {}) {
  const S = await kit(ctx);
  const K = thing('stone disc', { MESH, mats: { limestone: own(S.stone, { color: '#b3a98f', age: { uAgK: [.95, .45, .5, 1] } }), bamboo: own(S.oak, { map: cane(true), roughness: .55, bumpMap: cane(false), bumpScale: .8 }), slot: S.slot }, parent, scale, plain: 'a cut stone: no rooms',
    moves: pole ? [{ name: 'carrying pole', key: 'pole', m: 1.2, axis: [0, 0, 1], motion: 'drawn out of the hole' }] : [], fixed: { 'stone disc': 'stands by its weight' }, anchors: { hole: [0, .9, 0], top: [0, 1.78, -.1] },
    walk: { legs: [{ name: 'round the stone', keys: [[0, 1.9, 1.5, 3.6, 0, .9, 0, 38], [3, .4, 1.3, 3.0, 0, .9, 0, 38], [5, -2.0, 1.5, 2.8, 0, .85, .3, 40], [7.5, -2.9, 1.3, .3, 0, .85, 0, 38], [10, -1.6, 1.4, -2.7, 0, .8, 0, 38], [12, 2.2, 1.6, -2.2, 0, .8, 0, 38], [14, 2.6, 1.3, 2.2, 0, .9, 0, 38]] }], at: pole ? { 'carrying pole': 4.6 } : {} } });
  if (!pole) K.node['carrying pole'].visible = false;
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'field', views: [{ pos: [1.7, 1.45, 3.5], look: [0, .88, 0], fov: 38, set: { pole: 0 } }, { pos: [-.5, 1.25, 1.7], look: [.1, .95, 0], fov: 38, set: { pole: 0 } }, { pos: [-2.5, 1.5, -2.4], look: [0, .8, 0], fov: 38, set: { pole: 0 } }] });
}
