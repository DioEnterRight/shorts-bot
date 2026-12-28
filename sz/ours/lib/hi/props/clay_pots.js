// props/clay_pots.js (Cons & Coins, on the Segment Zero engine): Indian unglazed EARTHEN POTS: a stack of three and two water pots side by side on straw rings, one saucer lid that is pushed across from one water pot to the other.
// Shapes: sz/ours/blender/clay_pots.py. Facts: sz/ours/models/proof/clay_pots/rounds.md. Takes the place of blend/pots__clay.
// Units: metres, y = 0 the ground, +Z = the front. .78 x .52 x .29.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, grips, anchors, walk }     K.set({ lid: 0..1 (0 = on the left water pot, 1 = on the right one) })
import * as THREE from 'three';
import * as MESH from './clay_pots_mesh.js';
import { kit, own, painted, thing } from './hand_kit.js';

// fired clay: wheel and paddle marks going round, paler and darker clouds, grit, a smoke shadow from the kiln, a white bloom where water came through
const clay = (base, seed, bloom = .5) => painted(2048, 1024, (c, w, h, R) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) { const X = x + dx; if (X > -500 && X < w + 500) f(X, y, a, b, q); } } };
  const blot = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  each(70, (x, y, a, b, q) => blot(x, y, 50 + a * 190, q < .45 ? '196,152,122' : q < .8 ? '92,56,42' : '150,112,92', .20 + b * .30));
  each(520, (x, y, a, b, q) => { c.strokeStyle = q < .5 ? `rgba(202,164,134,${.07 + b * .15})` : `rgba(96,58,42,${.07 + b * .13})`; c.lineWidth = 1 + a * 6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 120 + a * 200, y + (b - .5) * 14, x + 240 + a * 400, y + (q - .5) * 10); c.stroke(); });
  each(9, (x, y, a, b) => blot(x, y, 60 + a * 120, '46,30,24', .28 + b * .3));
  each(Math.round(60 * bloom), (x, y, a, b) => { c.save(); c.translate(x, y); c.scale(1.8, 1); blot(0, 0, 14 + a * 60, '238,226,206', .12 + b * .2); c.restore(); });
  each(7000, (x, y, a, b, q) => { c.fillStyle = q < .55 ? `rgba(62,38,28,${.2 + b * .4})` : `rgba(218,196,172,${.14 + b * .3})`; c.fillRect(x, y, 1 + a * a * 4, 1 + a * a * 3); }); }, { repeat: [1 / .72, 1 / .36], seed });
const grain = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = R() < .5 ? 40 : 215; c.fillStyle = `rgba(${v},${v},${v},${.15 + R() * .5})`; c.beginPath(); c.arc(R() * w, R() * h, .5 + R() * R() * 3.4, 0, 7); c.fill(); } }, { repeat: [9, 9], data: true, seed: 3 });
const straw = () => painted(256, 256, (c, w, h, R) => { c.fillStyle = '#776140'; c.fillRect(0, 0, w, h); for (let i = 0; i < 1600; i++) { c.strokeStyle = `rgba(${R() < .5 ? '66,50,28' : '170,148,104'},${.25 + R() * .5})`; c.lineWidth = .8 + R() * 2; const x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 30 + R() * 50, y + (R() - .5) * 8); c.stroke(); } }, { repeat: [14, 14], seed: 12 });

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx), g = grain();
  const pot = (base, seed, bloom) => new THREE.MeshStandardMaterial({ map: clay(base, seed, bloom), bumpMap: g, bumpScale: 1.6, roughness: .95, envMapIntensity: .5 });
  const mats = { clay: pot('#98644c', 17, 1), clayin: pot('#6e4636', 23, .2), claylid: pot('#8e5a44', 31, .4), straw: new THREE.MeshStandardMaterial({ map: straw(), bumpMap: straw(), bumpScale: 1.6, roughness: .95, envMapIntensity: .6 }),
    water: new THREE.MeshPhysicalMaterial({ color: '#2b251d', roughness: .08, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.1 }) };
  const Y = .012 + .1806 + .0014, sq = .044, P = (x, z) => [.070 + x, Y, .030 + z];
  return thing('clay pots', { MESH, mats, parent, scale, plain: 'pots on the ground: no rooms',
    moves: [{ name: 'saucer lid', key: 'lid', m: .235, axis: [1, 0, 0], kind: 'slide', motion: 'pushed across the two lips onto the next pot', source: 'A', outline: [P(-sq, -sq), P(sq, -sq), P(sq, sq), P(-sq, sq)], eye: [-.02, .52, .26], inside: ['inside D', 'water D'] }],
    grips: [{ name: 'lid knob', part: 'saucer lid', kind: 'knob', at: new THREE.Vector3(.070, Y + .030, .030) }, { name: 'top pot lip', part: 'pot C', kind: 'edge', at: new THREE.Vector3(-.16, .518, 0) }],
    anchors: { stack: [-.22, .52, 0], water: [.070, .124, .030], second: [.305, Y, .030] },
    walk: { legs: [{ name: 'round the pots', keys: [[0, .5, .85, 1.45, 0, .22, 0, 36], [2.5, .25, .75, .85, .12, .17, 0, 34], [5.5, .62, .7, .65, .15, .17, 0, 34], [8, 1.1, .6, -.1, .05, .2, 0, 36], [10.5, .3, .75, -1.15, -.05, .22, 0, 36], [13, -1.2, .8, -.3, -.1, .25, 0, 36], [15.5, -.9, .9, 1.0, -.1, .25, 0, 36]] }], at: { 'saucer lid': 3.8 } } });
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const rest = { 'saucer lid': 0 };
  return stage(ctx, K, { kind: 'yard', views: [
    { pos: [.45, 1.20, 2.75], look: [.02, .22, 0], fov: 34, set: { open: rest } }, { pos: [.08, .90, 1.30], look: [.19, .12, .03], fov: 34, set: { open: rest } },
    { pos: [-.05, .92, 1.32], look: [.19, .12, .03], fov: 34, set: { open: { 'saucer lid': 1 } } }, { pos: [-1.85, .95, 1.55], look: [-.02, .22, 0], fov: 34, set: { open: rest } }] });
}
