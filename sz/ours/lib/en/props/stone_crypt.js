// props/stone_crypt.js (Cons & Coins, on the Segment Zero engine): a small stone RECEIVING VAULT of an American cemetery, about 1879: rock-faced sandstone, stepped gables, slate roof, buttresses, an iron door that swings on its
// hinges, steps, and a chamber with stone shelves, coffins, a bier and a lantern. Shapes: sz/ours/blender/stone_crypt.py. Facts: sz/ours/models/proof/stone_crypt/rounds.md. Takes the place of graveyard/crypt.
// Units: metres, y = 0 the ground, +Z = the door. 4.88 x 5.55 x 6.70 (the steps reach z = 3.65).
//   const K = await build(ctx, { parent, scale = 1, lamp = true }) → { group, set, opens, sections, dims, grips, anchors, walk }     K.set({ door: 0..1 })
import * as THREE from 'three';
import * as MESH from './stone_crypt_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

// sandstone out in the weather: buff, its grain, black runs under every ledge, lichen (a repeat every 1.3 m)
const sand = (base, dark, seed, green = 1) => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -240 && X < w + 240 && Y > -240 && Y < h + 240) f(X, Y, a, b, q); } } };
  const blot = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  each(90, (x, y, a, b, q) => blot(x, y, 40 + a * 190, q < .4 ? '196,186,164' : q < .75 ? dark : '140,120,96', .09 + b * .20));
  each(160, (x, y, a, b) => { c.save(); c.translate(x, y); c.scale(.3, 1); blot(0, 0, 14 + a * 80, '40,36,32', .04 + b * .14); c.restore(); });
  each(70, (x, y, a, b) => blot(x, y, 6 + a * a * 40, b < .5 ? '170,164,104' : '96,104,62', (.2 + b * .35) * green));
  each(14000, (x, y, a, b, q) => { c.fillStyle = q < .55 ? `rgba(52,40,26,${.12 + b * .3})` : `rgba(232,216,180,${.10 + b * .28})`; c.fillRect(x, y, 1 + a * 2.6, 1 + a * 2.6); }); }, { repeat: [1 / 1.3, 1 / 1.3], seed });
const slates = () => painted(512, 1024, (c, w, h, R) => { c.fillStyle = '#5b5f64'; c.fillRect(0, 0, w, h); for (let x = 0; x < 8; x++) for (let y = 0; y < 16; y++) { const v = 80 + R() * 24 | 0; c.fillStyle = `rgb(${v},${v + 4},${v + 10})`; c.fillRect(x * 64 + (y % 2) * 32, y * 64, 62, 62); }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 9; x++) { c.fillStyle = 'rgba(16,16,18,.8)'; c.fillRect(x * 64 + (y % 2) * 32 - 34, y * 64, 3, 64); } used(c, w, h, R, { stains: 40, stain: '120,130,80', a: .16, scratches: 160 }); }, { repeat: [1, 1 / 1.8], seed: 14 });
const planks = base => painted(512, 1024, (c, w, h, R) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { const x = R() * w, y = R() * h; c.strokeStyle = `rgba(${R() < .6 ? '24,14,8' : '150,110,70'},${.12 + R() * .3})`; c.lineWidth = .8 + R() * 2; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + R() * 8 - 4, y + 60, x + R() * 8 - 4, y + 120, x + R() * 6 - 3, y + 100 + R() * 260); c.stroke(); } used(c, w, h, R, { stains: 30, stain: '150,140,120', a: .14, scratches: 90 }); }, { repeat: [2, 1], seed: 26 });

export async function build(ctx, { parent = null, scale = 1, lamp = true } = {}) {
  const S = await kit(ctx);
  const st = (col, dark, seed, green, k = 1) => own(S.stone, { normalScale: new THREE.Vector2(k, k), age: { uAgK: [.8, .35, .5, 1] } }, sand(col, dark, seed, green));
  const mats = { stone: st('#8f8575', '84,76,66', 41, 1, 1.3), stone2: st('#7a6d5a', '66,56,44', 45, 1.3, 1.3), coping: st('#756d5f', '48,44,38', 52, 1.2, .7), lining: st('#aca595', '140,132,116', 63, .12, .4), flags: st('#817a6c', '70,64,54', 74, .1, .6),
    slate: own(S.stone, { roughness: .75, normalScale: new THREE.Vector2(.3, .3), age: { uAgK: [.6, .2, .3, 1] } }, slates()), iron: own(S.iron, { color: '#5a4a3c', roughness: .55, envMapIntensity: 1.1 }),
    coffinwood: own(S.oak_dark, { roughness: .6 }, planks('#4a3322')), coffindark: own(S.oak_dark, { roughness: .45 }, planks('#2a1a12')),
    wax: new THREE.MeshStandardMaterial({ color: '#e6dcc0', roughness: .5 }), flame: new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: new THREE.Color('#ffb648'), emissiveIntensity: 3.2 }) };
  // the walls' inner skin casts from both sides: from its back faces alone the sun crept in along the corners
  for (const m of [mats.lining, mats.flags]) m.shadowSide = THREE.DoubleSide;
  const F = .45, T = 2.55, Z = 2.91 + .128;
  const inside = ['flag 1', 'flag 8', 'flag 9', 'flag 14', 'flag 15', 'flag 20', 'flag 21', 'shelf L1', 'shelf L2', 'shelf R1', 'shelf R2', 'corbel L1', 'corbel L2', 'corbel R1', 'corbel R2', 'coffin 1', 'coffin 2', 'coffin 3', 'coffin 4', 'coffin 5', 'trestle', 'wall stone', 'lantern', 'floor', 'ceiling', 'stone crypt lining', 'stone crypt flags', 'wall R core'];
  const P = (x, y) => [x, y, Z];
  const K = thing('stone crypt', { MESH, mats, parent, scale, plain: undefined,
    moves: [{ name: 'vault door', key: 'door', deg: 105, axis: [0, -1, 0], kind: 'hinge', min: 90, motion: 'swung out on its two pins', source: 'Wikipedia Receiving vault: a heavy lockable door; hinge side and travel A',
      outline: [P(-.597, F + .02), P(.593, F + .02), P(.593, T - .02), P(-.597, T - .02)], eye: [.0, 1.75, 5.2], inside }],
    grips: [{ name: 'door ring', part: 'vault door', kind: 'pull', at: new THREE.Vector3(.40, F + .935, 3.097) }]      /* the ring's lower bar */, anchors: { door: [0, 1.5, 3.0], chamber: [0, 1.6, 0], year: [0, 4.18, 3.0], steps: [0, .2, 3.4] },
    fixed: {}, sections: [{ name: 'chamber', box: [[-1.85, F, -2.52], [1.85, 3.0, 2.52]].map(v => new THREE.Vector3(...v).multiplyScalar(scale)), eyes: [[.0, 1.75, 1.6], [.55, 1.6, -.2]].map(v => new THREE.Vector3(...v).multiplyScalar(scale)), parts: inside }],
    walk: { legs: [{ name: 'up the steps and in', keys: [[0, -3.6, 2.4, 11.2, 0, 2.3, 2.5, 40], [2.6, 1.0, 2.1, 9.5, -.35, 1.6, 3.2, 42], [5.0, 1.2, 2.0, 8.8, -.4, 1.5, 3.3, 42], [7, .7, 1.95, 5.6, 0, 1.45, 2.4, 44], [9, .25, 1.85, 3.5, 0, 1.35, 0, 46], [11, .20, 1.85, 2.1, -.8, 1.3, -.8, 56], [14, .35, 1.85, .9, -1.6, 1.35, -.6, 60], [17, .1, 2.0, .3, 0, 1.6, -2.4, 56], [20, -.45, 1.85, -.2, 1.6, 1.35, -.9, 60], [23, -.4, 1.85, .8, 1.5, 1.4, .8, 60], [25, .15, 1.85, 2.1, 0, 1.5, 6, 50], [27, .2, 1.95, 4.4, 0, 1.6, 8, 46], [30, 6.4, 3.0, 7.6, 0, 2.4, 0, 40], [33, 10.5, 3.4, .6, 0, 2.4, 0, 40]] }], at: { 'vault door': 3.6 } } });
  if (lamp) { const l = new THREE.PointLight('#ffc27a', 7 * scale * scale, 9 * scale, 2); l.position.set(0, 2.42, .75); K.inner.add(l); }
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const shut = { 'vault door': 0 };
  // the fifth picture: roof and one side wall turned to glass, the coffins stay (lib/see_inside.js, the entry's "inside")
  const THREE_ = await import('three'), { seeInside } = await import('../lib/see_inside.js'); let X = null;      // made only for that picture: its edge meshes are not the model's
  const F = await stage(ctx, K, { kind: 'yard', views: [{ pos: [-11.5, 4.2, 13.5], look: [0, 2.4, .3], fov: 44, set: { open: shut } }, { pos: [-2.6, 2.3, 9.0], look: [-.1, 1.7, 2.9], fov: 40, set: { open: { 'vault door': 1 } } },
    { pos: [-15.5, 3.6, .9], look: [0, 2.5, .3], fov: 44, set: { open: shut } }, { pos: [.55, 2.05, 2.15], look: [-.55, 1.25, -1.2], fov: 66, inside: true, set: { open: shut } },
    { pos: [16.5, 7.4, 10.4], look: [0, 2.1, .1], fov: 42, set: { open: shut } }] });
  const up = F.update.bind(F);
  return { ...F, update(t) { up(t); const on = Math.floor(t + 1e-6) === 4; if (on && !X) X = seeInside(THREE_, K, { shell: ['slates', 'roof boards', 'roof ridge', 'ceiling', 'wall R'] }); if (X) X.set({ xray: on ? 1 : 0 }); } };
}
