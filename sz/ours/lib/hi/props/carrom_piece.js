// props/carrom_piece.js (Cons & Coins): the pieces of the carrom board on their own, from the board's own shapes and surfaces. carrom_coin_white, carrom_coin_black, carrom_queen, carrom_striker are its four small modules.
//   spare(ctx, 'white' | 'black' | 'queen' | 'striker', { parent, scale = 1 }) → { group, set, … }   origin: the middle of the bottom face, y up; both faces are finished
import * as THREE from 'three';
import { piece } from './carrom_board.js';
export async function spare(ctx, kind, { parent = null, scale = 1 } = {}) {
  const g = await piece(ctx, kind), group = new THREE.Group(), s = kind === 'striker', D = s ? .041 : .031, H = s ? .009 : .008; group.name = `spare carrom ${kind}`; g.position.y = H / 2; group.add(g); group.scale.setScalar(scale); if (parent) parent.add(group);
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale), api = { group, set: () => api, opens: [], sections: [], plain: 'one piece of the carrom board: no rooms, and nothing on it opens', fixed: {}, drawn: {}, grips: [], dims: { W: D * scale, D: D * scale, H: H * scale }, anchors: { middle: v(0, H / 2, 0), top: v(0, H, 0) },
    walk: { for: .9, legs: [{ name: 'round it', keys: [[0, -.05, .05, .07], [2, 0, .06, .08], [4, .05, .05, .07]].map(k => [k[0], ...k.slice(1).map(q => q * scale), 0, H / 2 * scale, 0, 36]) }], at: {} } };
  return api;
}
export async function show(ctx, kind) { const { stage } = await import('../lib/stage.js'), K = await spare(ctx, kind, { parent: ctx.scene }); return stage(ctx, K, { kind: 'counter', views: [{ pos: [-.03, .05, .085], look: [0, .003, 0], fov: 34 }, { pos: [.05, .018, .06], look: [0, .004, 0], fov: 34 }] }); }
