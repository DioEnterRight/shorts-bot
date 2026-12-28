// props/stone_cross.js (Cons & Coins, on the Segment Zero engine): a one-piece sandstone LATIN CROSS on a grave, England about 1860: chamfered arms, R.I.P. cut near the head, a shaped recess with a small raised cross, weathered,
// mossy on its tops, trodden earth and pebbles at the foot. Shapes: sz/ours/blender/stone_cross.py. Facts: sz/ours/models/proof/stone_cross/rounds.md. Takes the place of graveyard/cross.
// Units: metres, y = 0 the ground, +Z = the lettered face. .50 x .99 x .24.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, anchors, walk }
import * as THREE from 'three';
import * as MESH from './stone_cross_mesh.js';
import { kit, own, painted, thing } from './hand_kit.js';

// a sandstone that has stood out for a century and a half: brown-grey, its grain, black weather streaks, green where water sits (a repeat every .5 m)
const sand = (base, dots) => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -240 && X < w + 240 && Y > -240 && Y < h + 240) f(X, Y, a, b, q); } } };
  const blot = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  each(70, (x, y, a, b, q) => blot(x, y, 60 + a * 200, q < .35 ? '150,128,94' : q < .7 ? '44,40,34' : '92,96,56', .22 + b * .30));
  each(420, (x, y, a, b, q) => blot(x, y, 8 + a * a * 46, q < .45 ? '40,36,30' : q < .75 ? '168,148,112' : '96,100,62', .14 + b * .3));
  each(16000, (x, y, a, b, q) => { c.fillStyle = q < .55 ? `rgba(34,30,22,${.10 + b * .30})` : `rgba(196,178,140,${.08 + b * .26})`; c.fillRect(x, y, 1 + a * 2.4, 1 + a * 2.4); });
  each(60, (x, y, a, b) => { c.save(); c.translate(x, y); c.scale(.3, 1); blot(0, 0, 40 + a * 80, '28,26,20', .14 + b * .2); c.restore(); });
  each(dots, (x, y, a, b, q) => { c.fillStyle = q < .55 ? `rgba(30,26,20,${.15 + b * .45})` : q < .85 ? `rgba(184,164,126,${.12 + b * .4})` : `rgba(210,214,190,${.1 + b * .35})`; c.beginPath(); c.ellipse(x, y, .6 + a * a * 2.2, .6 + a * a * 1.6, b * 3, 0, 7); c.fill(); }); }, { repeat: [2, 2], seed: 33 });

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx);
  const stone = own(S.stone, { age: { uAgK: [.85, .5, .6, 1] }, normalScale: new THREE.Vector2(.8, .8) }, sand('#6e6455', 2600));
  const mats = { stone, moss: own(S.stone, { roughness: 1, age: { uAgK: [.6, 0, 0, 1] }, normalScale: new THREE.Vector2(1.6, 1.6) }, sand('#5d6434', 9000)),
    cut: own(S.stone, { color: '#ffffff', roughness: .9, age: { uAgK: [.2, 0, 0, 1] } }, sand('#e8dab8', 300)), shade: own(S.stone, { color: '#e4dccb' }, sand('#6c6352', 1800)),
    pebble: own(S.stone, { color: '#9a9284', roughness: 1 }, sand('#6a6256', 4000)), earth: own(S.plaster, { color: '#57462e', roughness: 1.15, normalScale: new THREE.Vector2(1.6, 1.6) }) };
  return thing('grave cross', { MESH, mats, parent, scale, plain: 'a cut stone: no rooms', fixed: {}, anchors: { head: [0, .99, 0], letters: [0, .906, .064], foot: [0, 0, .12] },
    walk: { legs: [{ name: 'round the cross', keys: [[0, .70, .95, 2.0, 0, .52, 0, 36], [3, .25, 1.0, 1.15, 0, .70, 0, 34], [5, -.85, .95, 1.25, 0, .55, 0, 36], [7.5, -1.6, 1.0, .25, 0, .52, 0, 36], [9.5, -1.1, 1.35, 1.2, 0, .62, 0, 36], [11.5, .35, .60, 1.35, 0, .45, 0, 36], [14, 1.55, .95, .35, 0, .52, 0, 36]] }], at: {} } });
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'field', views: [{ pos: [.75, 1.0, 2.05], look: [0, .50, 0], fov: 36 }, { pos: [.20, .98, .90], look: [0, .76, 0], fov: 34 }, { pos: [-1.45, .95, 1.0], look: [0, .50, 0], fov: 36 }, { pos: [-.6, .62, .80], look: [0, .16, 0], fov: 38 }] });
}
