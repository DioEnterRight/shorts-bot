// props/stone_disc.js (Cons & Coins, on the Segment Zero engine): a RAI STONE, the limestone money of Yap: 1.8 m across, flat with a raised lip round the hole, dressed by hand, chipped at the rim, leaning on two stones, with the bamboo pole it was carried on through its
// hole. Shapes: sz/ours/blender/stone_disc.py. Facts: sz/ours/models/proof/stone_disc/rounds.md. Takes the place of made/stone_disc.
// Units: metres, y = 0 the ground, +Z = the front. 1.8 x 1.8 x .9 (the pole sticks out 1.3 m).
//   const K = await build(ctx, { parent, scale = 1, pole = true }) → { group, set, opens, dims, anchors, walk }     K.set({ pole: 0..1 })   the pole is drawn out of the hole towards the front
import * as THREE from 'three';
import * as MESH from './stone_disc_mesh.js';
import { kit, own, painted, thing } from './hand_kit.js';

const OUT = 1.62, DOWN = .7755;   // the pole's way: out towards the front, then down onto the ground
const cane = tone => painted(512, 1024, (c, w, h, R) => { c.fillStyle = tone ? '#8d7a4c' : '#909090'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) { const x = R() * w, l = 60 + R() * 500, y = R() * h; c.strokeStyle = tone ? `rgba(${R() < .6 ? '104,80,34' : '176,156,104'},${.06 + R() * .2})` : `rgba(${R() < .5 ? 40 : 220},${R() < .5 ? 40 : 220},120,.25)`; c.lineWidth = .7 + R() * 1.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); }
  if (tone) for (let i = 0; i < 44; i++) { const x = R() * w, y = R() * h, r = 14 + R() * 90, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(74,58,28,.30)'); g.addColorStop(1, 'rgba(74,58,28,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }, { repeat: [3, 1.5], data: !tone, seed: 12 });

// weathered coral limestone: pale grey-buff, dark pores, lichen and green where the rain stands, soft streaks; its edges run on (1.6 m a repeat)
const lime = () => painted(2048, 2048, (c, w, h, R) => { c.fillStyle = '#a7a59b'; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -420 && X < w + 420 && Y > -420 && Y < h + 420) f(X, Y, a, b, q); } } };
  const blot = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  each(130, (x, y, a, b, q) => blot(x, y, 80 + a * 320, q < .4 ? '196,189,170' : q < .75 ? '104,98,84' : '134,112,78', .14 + b * .28)); each(120, (x, y, a, b, q) => blot(x, y, 16 + a * 90, q < .5 ? '84,94,58' : '62,60,52', .14 + b * .30));
  each(5200, (x, y, a, b, q) => { c.fillStyle = q < .55 ? `rgba(58,54,46,${.08 + b * .22})` : `rgba(236,233,222,${.12 + b * .40})`; c.beginPath(); const r = 1 + a * a * 5; c.moveTo(x + r, y); for (let k = 1; k < 5; k++) c.lineTo(x + Math.cos(k * 1.3 + b) * r * (.5 + ((a * 37 + k * .31) % 1) * .8), y + Math.sin(k * 1.3 + b) * r * (.5 + ((b * 53 + k * .47) % 1) * .8)); c.fill(); });   // crystals and pores
  each(60, (x, y, a, b) => { const r = 8 + a * 26; for (let k = 0; k < 16; k++) blot(x + Math.cos(k * 2.4) * r * (k / 16), y + Math.sin(k * 2.4) * r * (k / 16), r * .5, b < .5 ? '176,172,138' : '120,126,96', .20); }); }, { repeat: [1 / 1.6, 1 / 1.6], seed: 77 });

export async function build(ctx, { parent = null, scale = 1, pole = true } = {}) {
  const S = await kit(ctx);
  const K = thing('stone disc', { MESH, mats: { limestone: own(S.stone, { age: { uAgK: [1, .35, .45, 1] }, normalScale: new THREE.Vector2(.7, .7) }, lime()), bamboo: own(S.oak, { roughness: .55, bumpMap: cane(false), bumpScale: .8, normalMap: null }, cane(true)), slot: S.slot }, parent, scale, plain: 'a cut stone: no rooms',
    moves: pole ? [{ name: 'carrying pole', key: 'pole', m: Math.hypot(OUT, DOWN), axis: [0, -DOWN, OUT], motion: 'drawn out of the hole and laid on the ground' }] : [],
    after: (st, node, home, k) => { const v = k('carrying pole'), q = x => x * x * (3 - 2 * x), o = q(Math.min(1, v / .62)), d = q(Math.max(0, (v - .62) / .38)); node['carrying pole'].position.set(home['carrying pole'].x, home['carrying pole'].y - DOWN * d, home['carrying pole'].z + OUT * o); }, fixed: { 'stone disc': 'stands by its weight' }, anchors: { hole: [0, .9, 0], top: [0, 1.78, -.1] },
    walk: { legs: [{ name: 'round the stone', keys: [[0, 1.9, 1.5, 3.6, 0, .9, 0, 38], [3, .4, 1.3, 3.0, 0, .9, 0, 38], [5, -2.6, 1.6, 3.4, 0, .75, .6, 42], [7.5, -2.9, 1.3, .3, 0, .85, 0, 38], [10, -1.6, 1.4, -2.7, 0, .8, 0, 38], [12, 2.2, 1.6, -2.2, 0, .8, 0, 38], [14, 2.6, 1.3, 2.2, 0, .9, 0, 38]] }], at: pole ? { 'carrying pole': 4.6 } : {} } });
  if (!pole) K.node['carrying pole'].visible = false;
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'field', views: [{ pos: [1.9, 1.5, 4.3], look: [0, .88, 0], fov: 38, set: { pole: 0 } }, { pos: [-.9, 1.35, 2.1], look: [.05, .95, 0], fov: 38, set: { pole: 0 } }, { pos: [-3.9, 1.6, .9], look: [0, .86, .1], fov: 38, set: { pole: 0 } }] });
}
