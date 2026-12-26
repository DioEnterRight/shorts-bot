// props/czech_hedgehog.js (Cons & Coins, on the Segment Zero engine): the Czechoslovak 'rozsochac', the steel anti-tank obstacle of the border fortifications of the late 1930s: three rolled angles crossed at right angles,
// bolted face to face, a welded gusset in every corner, a square foot with a hole welded on every end, a notch for barbed wire near it. Shapes: sz/ours/blender/czech_hedgehog.py. Replaces blend/czech_hedgehog.
// Facts (en.wikipedia.org/wiki/Czech_hedgehog and cs.wikipedia.org/wiki/Rozsochac, read 2026-12-23): three angles 140 x 140 x 13 mm, each 1.8 m, about 198 kg; gussets with bolts or welded; M20 bolts; square feet with 40 mm holes.
// [A] the size of feet and gussets, the bolts' places, the notch, colour and rust. Nothing moves: it is one bolted and welded piece.
// Units: metres, y = 0 the ground, the origin under its middle; it rests on three feet.
//   const H = await build(ctx, { parent, scale = 1, finish = 'weathered' | 'paint' | 'rust' }) → { group, set, dims, anchors, walk }
import * as MESH from './czech_hedgehog_mesh.js';
import { kit, own, thing } from './hand_kit.js';

export async function build(ctx, { parent = null, scale = 1, finish = 'weathered' } = {}) {
  const S = await kit(ctx), rust = own(S.rusty_iron, finish === 'rust' ? {} : { color: '#463a33', age: { uAgK: [.9, .75, .7, 1] } });
  const steel = finish === 'paint' ? own(S.paint('#4c5344', { wear: .75, gloss: .1 }), { roughness: 1.1 }) : rust;
  const bolt = own(S.rusty_iron, { color: '#5e4636' }), weld = own(S.iron, { color: '#4a4442' });
  return thing('czech hedgehog', { MESH, mats: { steel, bolt, weld }, parent, scale, plain: 'one piece of steel: no rooms', fixed: { bolt: 'rusted tight', 'czech hedgehog': 'one bolted and welded piece' }, anchors: { middle: [0, .62, 0] },
    walk: { legs: [{ name: 'round the obstacle', keys: [[0, 1.5, 1.35, 3.3, 0, .58, 0, 36], [3, -.5, 1.2, 2.3, 0, .62, 0, 36], [5.5, -2.1, 1.3, 1.2, 0, .60, 0, 36], [8, -1.8, .8, -1.9, 0, .55, 0, 36], [10.5, 1.5, 1.2, -2.1, 0, .6, 0, 36], [13, 2.6, 1.4, 1.6, 0, .55, 0, 36]] }], at: {} } });
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'field', views: [{ pos: [1.6, 1.4, 3.7], look: [0, .58, 0], fov: 36 }, { pos: [-.65, 1.15, 1.25], look: [0, .62, 0], fov: 36 }, { pos: [-1.9, .75, 1.5], look: [-.35, .28, .2], fov: 34 }] });
}
