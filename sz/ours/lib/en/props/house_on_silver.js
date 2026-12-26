// props/house_on_silver.js (Cons & Coins, on the Segment Zero engine): a SILVER TRAY with a small painted wooden MODEL HOUSE on it, two things in one: the house lifts off, its roof is hinged at the back, its door opens, and it is
// furnished inside. Shapes: sz/ours/blender/house_on_silver.py. Facts: sz/ours/models/proof/house_on_silver/rounds.md. Takes the place of made/house_on_silver.
// Units: metres, y = 0 underneath, +Z = the house's front. Tray .36 x .21, .105 high to the chimney.
//   const K = await build(ctx, { parent, scale = 1, house = true, tray = true }) → { group, set, opens, dims, anchors, walk }     K.set({ lift: 0..1, open: { roof, 'front door': 0..1 } })   house / tray false = only the other one
import * as MESH from './house_on_silver_mesh.js';
import { kit, own, thing } from './hand_kit.js';

export async function build(ctx, { parent = null, scale = 1, house = true, tray = true } = {}) {
  const S = await kit(ctx), fine = { uAgK: [.5, .30, .5, 6] };   // a model: its wear is finer than a real house's
  const paint = (c, wear = .25) => own(S.paint(c, { wear, gloss: .35 }), { metalness: 0, age: fine });
  const mats = { silver: own(S.satin, { color: '#d2cfc6', roughness: .86, metalness: .85, envMapIntensity: 1.5, age: { uAgK: [.55, .1, .35, 1.2], uAgT: [.05, .2, .25, 0] } }), wall: paint('#c9b994'), trim: paint('#ece6d6'), door: paint('#3f5a48'), stain: own(S.oak_dark, { color: '#6d4c32' }), shingle: own(S.oak, { color: '#7a4a38', roughness: .8 }), brick: own(S.clay, { color: '#8e4f3d' }), clay: S.clay, glass: own(S.glass, { opacity: .16 }), brass: S.brass, linen: own(S.cotton, { color: '#d8cfba' }), iron: S.cast_iron };
  const moves = house ? [{ name: 'small house', key: 'lift', m: .07, axis: [0, 1, 0], motion: 'lifted off the tray' }, { name: 'roof', key: 'roof', deg: 78, axis: [-1, 0, 0], motion: 'flip' }, { name: 'front door', key: 'door', deg: 95, axis: [0, -1, 0], motion: 'swing' }] : [];
  const K = thing('house on silver', { MESH, mats, parent, scale, moves, plain: 'a tray with a model house: no rooms a figure can enter', fixed: { windows: 'the panes of a model are glued in' }, anchors: { floor: [0, .004, 0], top: [0, .09, 0], handle: [.175, .031, 0] },
    walk: { legs: [{ name: 'round the house', keys: [[0, -.21, .20, .36, 0, .035, 0, 34], [2.5, .03, .10, .24, 0, .03, 0, 32], [4.5, .02, .06, .17, 0, .025, .02, 32], [7, -.10, .26, .16, 0, .03, 0, 34], [9.5, -.02, .24, .13, 0, .025, 0, 32], [11.5, -.26, .16, .28, 0, .06, 0, 36], [13.5, -.16, .24, .37, 0, .05, 0, 36]] }], at: house ? { 'front door': 3.4, roof: 6.8, 'small house': 11.2 } : {} } });
  if (!house) K.node['small house'].visible = false;
  if (!tray) K.inner.children.forEach(m => { if (m.isMesh) m.visible = false; });
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), shut = { roof: 0, 'front door': 0 };
  return stage(ctx, K, { kind: 'counter', views: [{ pos: [-.22, .19, .38], look: [0, .034, 0], fov: 34, set: { lift: 0, open: shut } }, { pos: [.05, .075, .20], look: [0, .034, 0], fov: 34, set: { lift: 0, open: { roof: 0, 'front door': 1 } } },
    { pos: [-.09, .27, .17], look: [0, .035, -.005], fov: 34, set: { lift: 0, open: { roof: 1, 'front door': .6 } } }, { pos: [-.28, .18, .32], look: [0, .06, 0], fov: 36, set: { lift: .8, open: shut } }] });
}
