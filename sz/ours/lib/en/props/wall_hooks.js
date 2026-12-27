// props/wall_hooks.js (Cons & Coins, on the Segment Zero engine): a hall COAT RAIL: a moulded oak board with four cast-iron double hooks, each on two slotted brass screws that turn. Shapes: sz/ours/blender/wall_hooks.py.
// Facts: sz/ours/models/proof/wall_hooks/rounds.md. Takes the place of made/hook_wall.
// Units: metres, y = 0 the board's lower edge, z = 0 its back (the wall), +Z = into the room. .72 x .15 x .11. Hang it 1.65 m high.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, anchors: { hook1..hook4, low1..low4 }, walk }     K.set({ open: { 'screw 1'..'screw 8': 0..1 } })   anchors = where a loop hangs
import * as MESH from './wall_hooks_mesh.js';
import { kit, thing, own } from './hand_kit.js';

const XS = [-.255, -.085, .085, .255];
export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx), anchors = {};
  XS.forEach((x, i) => { anchors[`hook${i + 1}`] = [x, .082, .086]; anchors[`low${i + 1}`] = [x, .034, .056]; });
  const K = thing('wall hooks', { MESH, mats: { oak: S.oak, iron: own(S.cast_iron, { color: '#29272a' }), brass: S.brass, slot: S.slot }, parent, scale, anchors, plain: 'a board with hooks: no rooms',
    moves: [1, 2, 3, 4, 5, 6, 7, 8].map(i => ({ name: `screw ${i}`, deg: 270, axis: [0, 0, 1], at: 'middle', motion: 'knob' })), fixed: { 'coat hooks': 'screwed to the board' },
    walk: { legs: [{ name: 'along the hooks', keys: [[0, 0, .16, .95, 0, .07, 0, 38], [2, -.34, .18, .42, -.22, .07, .02, 34], [4, -.14, .16, .36, -.08, .07, .02, 34], [6, .08, .16, .36, .10, .07, .02, 34], [8, .30, .16, .38, .24, .07, .02, 34], [10, .56, .10, .34, .20, .07, .04, 36], [12, .20, .22, .88, 0, .07, 0, 38]] }],
      at: { 'screw 1': 1.4, 'screw 2': 2.0, 'screw 3': 3.2, 'screw 4': 3.9, 'screw 5': 5.0, 'screw 6': 5.7, 'screw 7': 6.9, 'screw 8': 7.6 } } });
  K.group.traverse(m => { if (m.material === S.oak) { const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)); u.needsUpdate = true; } });   // the grain runs along the board
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'wall', views: [{ pos: [-.95, .34, 1.25], look: [-.03, .07, .02], fov: 36 }, { pos: [-.44, .17, .34], look: [-.20, .075, .03], fov: 32 }, { pos: [.46, .02, .50], look: [.17, .075, .04], fov: 32 }] });
}
