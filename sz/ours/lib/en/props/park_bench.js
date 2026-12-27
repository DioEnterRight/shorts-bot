// props/park_bench.js (Cons & Coins, on the Segment Zero engine): the BANC DAVIOUD, single-sided: the public bench of Paris of the 1860s, still in use: two moulded cast-iron sides with scrolls, two oak seat slats, one back slat,
// round-headed bolts with nuts under them. Shapes: sz/ours/blender/park_bench.py. Replaces blend/bench_wood (colour 'wood') and blend/bench_green (colour 'green').
// Facts: the supplier's sheet (urban-services.fr, banc Davidoud Ville de Paris simple, read 2026-12-23): 2000 long, 615 deep, seat 430, back 980 high; oak slats 135 x 35 (two) and 135 x 45 (search summary); fr.wikipedia.org/wiki/Banc_Davioud:
// grey iron, bottle green in gardens. [A] the castings' curves (drawn by hand, not traced) and thickness, where the sides stand, feet, colours. The arms of Paris are left out. Nothing moves: the seat does not fold.
// Units: metres, y = 0 the ground, the origin under the middle of the seat, a sitter faces +Z.
//   const B = await build(ctx, { parent, scale = 1, colour = 'green' | 'wood' }) → { group, set, dims, anchors, seats, walk }
//   seats: [{ at: V(x, 0, z) (on the ground under the hips), seatY, yaw }] for lib's sit(G, [at.x, at.y, at.z], yaw, seatY)
import * as THREE from 'three';
import * as MESH from './park_bench_mesh.js';
import { kit, own, thing } from './hand_kit.js';

export async function build(ctx, { parent = null, scale = 1, colour = 'green' } = {}) {
  const S = await kit(ctx), green = colour !== 'wood';
  const wood = green ? own(S.paint_wood('#33553f', { wear: .38, gloss: .35 }), {}) : own(S.oak, { color: '#8d6c48' }), iron = own(S.paint(green ? '#1f3a2c' : '#17181a', { wear: .3, gloss: .55 }), {});
  const K = thing('park bench', { MESH, mats: { wood, iron, steel: own(S.iron, { color: '#4d4a48' }), slot: S.slot }, parent, scale, plain: 'a bench: no rooms', fixed: { 'seat slat': 'bolted to the iron', 'back slat': 'bolted to the iron' }, anchors: { seat: [0, .43, .03], back: [0, .90, -.21] },
    walk: { legs: [{ name: 'round the bench', keys: [[0, 1.6, 1.25, 3.2, 0, .5, 0, 38], [3, -.4, 1.2, 2.5, 0, .5, 0, 38], [5.5, -2.0, .9, 1.5, -.7, .45, 0, 36], [8, -2.4, 1.1, -1.2, -.3, .5, 0, 38], [10.5, 0, 1.3, -2.4, 0, .5, 0, 38], [13, 2.4, 1.2, -1.0, .3, .5, 0, 38]] }], at: {} } });
  K.group.traverse(m => { if (m.material === wood) { const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)); u.needsUpdate = true; } });   // the grain runs along the slats
  K.seats = [-.6, 0, .6].map(x => ({ at: new THREE.Vector3(x, 0, .03).multiplyScalar(scale), seatY: .43 * scale, yaw: 0 })); return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'field', views: [{ pos: [-3.3, 1.5, 3.4], look: [0, .46, 0], fov: 38 }, { pos: [-1.75, .75, 1.35], look: [-.80, .45, -.02], fov: 36 }, { pos: [-4.0, 1.4, -1.6], look: [-.1, .5, 0], fov: 38 }] });
}
