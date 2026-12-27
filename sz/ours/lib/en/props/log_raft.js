// props/log_raft.js (Cons & Coins, on the Segment Zero engine): a flat RAFT of nine round logs with their bark, three cross poles roped down over them, a punting pole laid along it on the three cross poles and one loose log at the front edge that can be drawn out.
// Shapes: sz/ours/blender/log_raft.py. Facts: sz/ours/models/proof/log_raft/rounds.md. Takes the place of made/raft_logs.
// Units: metres, y = 0 the ground under the logs, the logs run along X, +Z = the edge with the loose log. 2.60 x .355 x 1.80.
//   const K = await build(ctx, { parent, scale = 1, pole = true }) → { group, set, opens, dims, grips, anchors, walk }     K.set({ log: 0..1 })   the loose log is drawn out towards +X
import * as THREE from 'three';
import * as MESH from './log_raft_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

// bark: long soft cracks running along the trunk and the pale ridges between them; the same draw for the colour and for the relief
const bark = tone => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = tone ? '#5a4634' : '#808080'; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -200 && X < w + 200 && Y > -700 && Y < h + 200) f(X, Y, a, b, q); } } };
  const soft = (px, f) => { const o = document.createElement('canvas'); o.width = w; o.height = h; f(o.getContext('2d')); c.filter = `blur(${px}px)`; c.drawImage(o, 0, 0); c.filter = 'none'; };   // one blur for a whole layer: a blur per stroke took minutes without a graphics card
  const crack = (c, x, y, a, b, q, l, wd, col) => { c.strokeStyle = col; c.lineWidth = wd; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + (a - .5) * 26, y + l * .33, x + (b - .5) * 34, y + l * .66, x + (q - .5) * 22, y + l); c.stroke(); };
  each(130, (x, y, a, b, q) => { c.save(); c.translate(x, y); c.scale(.22, 1); const r = 70 + a * 190, g = c.createRadialGradient(0, 0, 0, 0, 0, r); const col = tone ? (q < .5 ? '40,30,21' : '138,112,84') : (q < .5 ? '60,60,60' : '190,190,190'); g.addColorStop(0, `rgba(${col},${.25 + b * .35})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); });
  soft(2, d => each(330, (x, y, a, b, q) => { const l = 130 + a * a * 520; crack(d, x, y, a, b, q, l, 9 + b * 9, tone ? `rgba(44,31,21,${.20 + q * .20})` : `rgba(50,50,50,${.30 + q * .25})`); crack(d, x + 8 + b * 8, y + l * .08, b, q, a, l * .8, 5 + a * 6, tone ? `rgba(156,130,100,${.16 + a * .20})` : `rgba(206,206,206,${.3 + a * .3})`); }));
  soft(.7, d => each(330, (x, y, a, b, q) => crack(d, x, y, a, b, q, 90 + b * b * 420, 1.4 + a * 3, tone ? `rgba(30,20,13,${.45 + q * .35})` : `rgba(24,24,24,${.5 + q * .35})`)));
  each(5000, (x, y, a, b, q) => { c.fillStyle = tone ? (q < .5 ? `rgba(34,24,16,${.12 + b * .2})` : `rgba(170,148,118,${.10 + b * .18})`) : `rgba(${q < .5 ? '50,50,50' : '200,200,200'},${.15 + b * .2})`; c.fillRect(x, y, 1 + a * 2, 2 + b * 6); });
  if (tone) each(60, (x, y, a, b) => { const r = 6 + a * a * 40, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${b < .5 ? '164,170,130' : '120,110,92'},${.22 + b * .3})`); g.addColorStop(1, 'rgba(164,170,130,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }); }, { data: !tone, seed: 18 });
const rings = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#9c8769'; c.fillRect(0, 0, w, h); const cx = w * .47, cy = h * .53; for (let i = 1; i < 26; i++) { c.strokeStyle = `rgba(86,66,46,${.30 + R() * .45})`; c.lineWidth = 2 + R() * 5; c.beginPath(); c.ellipse(cx, cy, i * 10 * (1 + .06 * R()), i * 9.4 * (1 + .06 * R()), R() * .2, 0, 7); c.stroke(); }
  for (let i = 0; i < 7; i++) { const a = R() * 6.3; c.strokeStyle = 'rgba(52,32,18,.8)'; c.lineWidth = 2 + R() * 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (50 + R() * 180), cy + Math.sin(a) * (50 + R() * 180)); c.stroke(); }
  for (let y = -w; y < h; y += 11) { c.strokeStyle = 'rgba(230,206,166,.13)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + w * .25); c.stroke(); } used(c, w, h, R, { stains: 60, stain: '62,52,40', a: .32, scratches: 80 }); }, { seed: 6 });
const hemp = () => painted(256, 256, (c, w, h, R) => { c.fillStyle = '#6f5b39'; c.fillRect(0, 0, w, h); for (let k = -8; k < 16; k++) { c.strokeStyle = 'rgba(52,38,22,.8)'; c.lineWidth = 8; c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32 + 256, 256); c.stroke(); c.strokeStyle = 'rgba(168,144,102,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(k * 32 + 13, 0); c.lineTo(k * 32 + 269, 256); c.stroke(); }
  for (let i = 0; i < 2000; i++) { c.fillStyle = `rgba(${R() < .5 ? '40,28,14' : '214,190,142'},${.2 + R() * .45})`; c.fillRect(R() * w, R() * h, 2, 2 + R() * 7); } }, { repeat: [40, 14], seed: 9 });

// the punting pole: peeled, pale, its grain running along it (the sweep's u is metres along the pole, v metres round it)
const peeled = () => painted(1024, 256, (c, w, h, R) => { c.fillStyle = '#9a7a52'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 620; i++) { const x = R() * w, y = R() * h, l = 40 + R() * R() * 380, dark = R() < .62; c.strokeStyle = dark ? `rgba(70,48,28,${.10 + R() * .26})` : `rgba(214,184,138,${.12 + R() * .26})`; c.lineWidth = 1 + R() * 3.5; for (const d of [0, -w, -h]) { const X = d === -w ? x - w : x, Y = d === -h ? y - h : y; c.beginPath(); c.moveTo(X, Y); c.bezierCurveTo(X + l * .33, Y + (R() - .5) * 7, X + l * .66, Y + (R() - .5) * 7, X + l, Y + (R() - .5) * 5); c.stroke(); } }
  used(c, w, h, R, { stains: 34, stain: '74,56,38', a: .26, scratches: 60 }); }, { repeat: [1 / 1.1, 1 / .15], seed: 27 });

export async function build(ctx, { parent = null, scale = 1, pole = true } = {}) {
  const S = await kit(ctx), relief = bark(false), rimM = () => new THREE.MeshStandardMaterial({ color: '#4a3827', roughness: .95 });
  const wrap = own(S.pine_raw, { color: '#ffffff', roughness: .92, envMapIntensity: .55, normalMap: null, roughnessMap: null, bumpMap: relief, bumpScale: 3.5, age: { uAgK: [.7, .2, .3, 1], uAgT: [.08, .1, 0, 0] } }, bark(true));
  const rope = new THREE.MeshStandardMaterial({ map: hemp(), bumpMap: hemp(), bumpScale: 2, roughness: .95, envMapIntensity: .5 });
  const mats = { bark: wrap, barkend: rimM(), endgrain: new THREE.MeshStandardMaterial({ map: rings(), roughness: .85, envMapIntensity: .6 }), rope, polewood: new THREE.MeshStandardMaterial({ map: peeled(), bumpMap: peeled(), bumpScale: .6, roughness: .72, envMapIntensity: .55 }) };
  const K = thing('log raft', { MESH, mats, parent, scale, plain: 'logs, poles and rope: no rooms', moves: [{ name: 'loose log', key: 'log', m: .9, axis: [1, 0, 0], motion: 'drawn out from under the cross poles along its length', source: 'A' }],
    grips: [{ name: 'punt pole handle', part: 'punt pole', kind: 'pull', at: new THREE.Vector3(.14, .32, .83) }],
    anchors: { deck: [0, .31, 0], edge: [0, .1, .9], end: [1.3, .1, 0] },
    walk: { legs: [{ name: 'round the raft', keys: [[0, 2.3, 1.7, 3.0, 0, .12, 0, 38], [2.5, 3.0, 1.3, 1.3, .4, .12, .3, 38], [5.5, 2.9, 1.2, 1.7, .6, .12, .5, 38], [8, 1.0, 1.8, -3.0, 0, .12, 0, 40], [10.5, -3.0, 1.3, -1.2, -.2, .12, 0, 40], [13, -2.4, 1.5, 2.6, 0, .12, 0, 40]] }], at: { 'loose log': 3.4 } } });
  if (!pole) K.node['punt pole'].visible = false;
  K.set({});
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const shut = { 'loose log': 0 };
  return stage(ctx, K, { kind: 'yard', views: [{ pos: [-4.6, 3.9, 6.0], look: [0, .08, 0], fov: 40, set: { open: shut } }, { pos: [-2.2, 1.0, 1.9], look: [-.85, .14, .35], fov: 38, set: { open: shut } },
    { pos: [-1.6, 4.9, 9.0], look: [.65, .08, .2], fov: 40, set: { open: { 'loose log': 1 } } }, { pos: [-7.2, 1.7, 1.7], look: [0, .14, 0], fov: 36, set: { open: shut } }] });
}
