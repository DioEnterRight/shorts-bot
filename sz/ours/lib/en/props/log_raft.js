// props/log_raft.js (Cons & Coins, on the Segment Zero engine): a flat RAFT of nine round logs with their bark, three cross poles roped down over them, a punting pole on top and one loose log at the front edge that can be drawn out.
// Shapes: sz/ours/blender/log_raft.py. Facts: sz/ours/models/proof/log_raft/rounds.md. Takes the place of made/raft_logs.
// Units: metres, y = 0 the ground under the logs, the logs run along X, +Z = the edge with the loose log. 2.60 x .355 x 1.80.
//   const K = await build(ctx, { parent, scale = 1, pole = true }) → { group, set, opens, dims, grips, anchors, walk }     K.set({ log: 0..1 })   the loose log is drawn out towards +X
import * as THREE from 'three';
import * as MESH from './log_raft_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

// bark: ridges running along the trunk, split into plates, dark in the furrows, pale lichen; the same draw for the colour and for the relief
const bark = tone => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = tone ? '#5a4634' : '#808080'; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -200 && X < w + 200 && Y > -300 && Y < h + 300) f(X, Y, a, b, q); } } };
  each(1500, (x, y, a, b, q) => { const l = 26 + a * 150, wd = 4 + b * 12; c.strokeStyle = tone ? (q < .55 ? `rgba(36,26,18,${.45 + b * .4})` : `rgba(150,124,96,${.3 + a * .4})`) : (q < .55 ? `rgba(30,30,30,${.5 + b * .4})` : `rgba(226,226,226,${.4 + a * .4})`); c.lineWidth = wd * (q < .55 ? .55 : 1); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + (a - .5) * 14, y + l * .3, x + (b - .5) * 18, y + l * .7, x + (q - .5) * 10, y + l); c.stroke(); });
  each(420, (x, y, a, b, q) => { c.strokeStyle = tone ? 'rgba(28,20,14,.6)' : 'rgba(20,20,20,.7)'; c.lineWidth = 1.5 + a * 3; c.beginPath(); c.moveTo(x - 6 - b * 12, y); c.lineTo(x + 6 + q * 12, y + (a - .5) * 8); c.stroke(); });
  if (tone) each(60, (x, y, a, b) => { const r = 6 + a * a * 40, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${b < .5 ? '164,170,130' : '120,110,92'},${.25 + b * .35})`); g.addColorStop(1, 'rgba(164,170,130,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }); }, { data: !tone, seed: 18 });
const rings = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#b99467'; c.fillRect(0, 0, w, h); const cx = w * .47, cy = h * .53; for (let i = 1; i < 26; i++) { c.strokeStyle = `rgba(112,76,44,${.30 + R() * .45})`; c.lineWidth = 2 + R() * 5; c.beginPath(); c.ellipse(cx, cy, i * 10 * (1 + .06 * R()), i * 9.4 * (1 + .06 * R()), R() * .2, 0, 7); c.stroke(); }
  for (let i = 0; i < 7; i++) { const a = R() * 6.3; c.strokeStyle = 'rgba(52,32,18,.8)'; c.lineWidth = 2 + R() * 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (50 + R() * 180), cy + Math.sin(a) * (50 + R() * 180)); c.stroke(); }
  for (let y = -w; y < h; y += 11) { c.strokeStyle = 'rgba(230,206,166,.13)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + w * .25); c.stroke(); } used(c, w, h, R, { stains: 16, stain: '90,66,40', a: .2, scratches: 50 }); }, { seed: 6 });
const hemp = () => painted(256, 256, (c, w, h, R) => { c.fillStyle = '#8a7048'; c.fillRect(0, 0, w, h); for (let k = -8; k < 16; k++) { c.strokeStyle = 'rgba(52,38,22,.8)'; c.lineWidth = 8; c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32 + 256, 256); c.stroke(); c.strokeStyle = 'rgba(194,168,120,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(k * 32 + 13, 0); c.lineTo(k * 32 + 269, 256); c.stroke(); }
  for (let i = 0; i < 2000; i++) { c.fillStyle = `rgba(${R() < .5 ? '40,28,14' : '214,190,142'},${.2 + R() * .45})`; c.fillRect(R() * w, R() * h, 2, 2 + R() * 7); } }, { repeat: [28, 14], seed: 9 });

export async function build(ctx, { parent = null, scale = 1, pole = true } = {}) {
  const S = await kit(ctx), relief = bark(false), rimM = () => new THREE.MeshStandardMaterial({ color: '#4a3827', roughness: .95 });
  const wrap = own(S.pine_raw, { color: '#ffffff', roughness: .92, envMapIntensity: .55, normalMap: null, roughnessMap: null, bumpMap: relief, bumpScale: 5, age: { uAgK: [.7, .2, .3, 1], uAgT: [.08, .1, 0, 0] } }, bark(true));
  const rope = new THREE.MeshStandardMaterial({ map: hemp(), bumpMap: hemp(), bumpScale: 2, roughness: .95, envMapIntensity: .5 });
  const mats = { bark: wrap, barkend: rimM(), endgrain: new THREE.MeshStandardMaterial({ map: rings(), roughness: .85, envMapIntensity: .6 }), rope, polewood: own(S.oak, { roughness: .6 }) };
  const K = thing('log raft', { MESH, mats, parent, scale, plain: 'logs, poles and rope: no rooms', moves: [{ name: 'loose log', key: 'log', m: .9, axis: [1, 0, 0], motion: 'drawn out from under the cross poles along its length', source: 'A' }],
    grips: [{ name: 'punt pole', part: 'punt pole', kind: 'bar', at: new THREE.Vector3(-.75, .345, -.253) }, { name: 'loose log end', part: 'loose log', kind: 'pull', at: new THREE.Vector3(1.20, .10, .80) }],
    anchors: { deck: [0, .31, 0], edge: [0, .1, .9], end: [1.3, .1, 0] },
    walk: { legs: [{ name: 'round the raft', keys: [[0, 2.3, 1.7, 3.0, 0, .12, 0, 38], [2.5, 3.0, 1.3, 1.3, .4, .12, .3, 38], [5.5, 2.9, 1.2, 1.7, .6, .12, .5, 38], [8, 1.0, 1.8, -3.0, 0, .12, 0, 40], [10.5, -3.0, 1.3, -1.2, -.2, .12, 0, 40], [13, -2.4, 1.5, 2.6, 0, .12, 0, 40]] }], at: { 'loose log': 3.4 } } });
  if (!pole) K.node['punt pole'].visible = false;
  K.set({});
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const shut = { 'loose log': 0 };
  return stage(ctx, K, { kind: 'yard', views: [{ pos: [-3.9, 3.3, 5.0], look: [0, .08, 0], fov: 40, set: { open: shut } }, { pos: [-2.2, 1.0, 1.9], look: [-.85, .14, .35], fov: 38, set: { open: shut } },
    { pos: [4.6, 2.8, 4.4], look: [.3, .08, .1], fov: 40, set: { open: { 'loose log': 1 } } }, { pos: [4.6, 1.3, -1.6], look: [.3, .12, -.05], fov: 34, set: { open: shut } }] });
}
