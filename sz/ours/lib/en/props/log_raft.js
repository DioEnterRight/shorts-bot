// props/log_raft.js (Cons & Coins, on the Segment Zero engine): a three-log raft KATTUMARAM of the Tamil Nadu coast (chinnamaram): squared, curved logs, two coir lashings, an upturned stem piece, a paddling oar.
// Shapes: sz/ours/blender/log_raft.py. Facts: sz/ours/models/proof/log_raft/rounds.md. Takes the place of made/raft_logs.
// Units: metres, y = 0 the ground under the belly, +Z = the bow. .90 x .60 x 6.10. Waterline at y = .12.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, grips, anchors, walk }
//   K.set({ loose: 0|1 (lashings cast off, the port log laid apart), paddle: true|false, water: 0..1 (a patch of sea; the value is the time of its ripples + 1) })
import * as THREE from 'three';
import * as MESH from './log_raft_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

// adzed softwood that has been in the sea for years: pale grey-brown, long grain, dark checks, salt
const wood = (base, seed) => painted(512, 2048, (c, w, h, R) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -200 && X < w + 200 && Y > -500 && Y < h + 500) f(X, Y, a, b, q); } } };
  each(90, (x, y, a, b, q) => { c.save(); c.translate(x, y); c.scale(1, 4); const r = 20 + a * 70, col = q < .35 ? '214,200,170' : q < .7 ? '70,52,36' : '120,112,100', g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(${col},${.18 + b * .3})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); });
  each(900, (x, y, a, b, q) => { c.strokeStyle = q < .65 ? `rgba(66,48,32,${.10 + b * .35})` : `rgba(226,214,188,${.10 + b * .28})`; c.lineWidth = .8 + a * 2.2; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + (a - .5) * 8, y + 40 + a * 60, x - (b - .5) * 8, y + 90 + b * 90, x + (q - .5) * 6, y + 130 + a * 220); c.stroke(); });
  each(38, (x, y, a, b) => { c.strokeStyle = `rgba(34,24,16,${.55 + b * .3})`; c.lineWidth = 1.5 + a * 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (b - .5) * 14, y + 60 + a * 260); c.stroke(); });
  each(2600, (x, y, a, b) => { c.fillStyle = `rgba(${b < .5 ? '40,30,20' : '232,226,208'},${.08 + a * .22})`; c.fillRect(x, y, 1 + a * 2, 2 + b * 5); }); }, { repeat: [2.2, .55], seed });
const rings = () => painted(512, 320, (c, w, h, R) => { c.fillStyle = '#8c7456'; c.fillRect(0, 0, w, h); const cx = w * .42, cy = h * .72; for (let i = 1; i < 34; i++) { c.strokeStyle = `rgba(70,48,30,${.25 + R() * .4})`; c.lineWidth = 2 + R() * 4; c.beginPath(); c.ellipse(cx, cy, i * 13 * (1 + .05 * R()), i * 9 * (1 + .05 * R()), .1, 0, 7); c.stroke(); }
  for (let i = 0; i < 9; i++) { const a = R() * 6.3; c.strokeStyle = 'rgba(36,24,14,.75)'; c.lineWidth = 2 + R() * 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (80 + R() * 220), cy + Math.sin(a) * (60 + R() * 160)); c.stroke(); } used(c, w, h, R, { stains: 20, stain: '60,44,28', a: .2, scratches: 60 }); }, { seed: 4 });
const coir = () => painted(256, 256, (c, w, h, R) => { c.fillStyle = '#6e4a2c'; c.fillRect(0, 0, w, h); for (let k = -8; k < 16; k++) { c.strokeStyle = 'rgba(44,28,14,.8)'; c.lineWidth = 8; c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32 + 256, 256); c.stroke(); c.strokeStyle = 'rgba(176,134,86,.55)'; c.lineWidth = 5; c.beginPath(); c.moveTo(k * 32 + 13, 0); c.lineTo(k * 32 + 269, 256); c.stroke(); }
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${R() < .5 ? '30,20,10' : '204,166,116'},${.2 + R() * .5})`; c.fillRect(R() * w, R() * h, 2, 2 + R() * 7); } }, { repeat: [24, 24], seed: 6 });
// the sea patch runs out softly at its edges
const soft = () => painted(256, 256, (c, w, h) => { c.fillStyle = '#000000'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h / 2, w * .30, w / 2, h / 2, w * .5); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#000000'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { data: true });
const ripples = () => painted(512, 512, (c, w, h, R) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h, r = 10 + R() * 46, up = R() < .5; for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { c.save(); c.translate(x + dx, y + dy); c.scale(2.2, 1); const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, up ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(128,128,128,0)'); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); c.restore(); } } }, { repeat: [5, 8], data: true, seed: 8 });

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx);
  const timber = (base, seed) => own(S.pine_raw, { roughness: .8, envMapIntensity: .65, normalScale: new THREE.Vector2(.5, .5), age: { uAgK: [.9, .45, .6, 1], uAgT: [.08, .1, 0, .2] } }, wood(base, seed));
  const mats = { timber: timber('#8f7a5e', 21), stem: timber('#80684c', 33), paddlewood: timber('#77603f', 45), endgrain: own(S.pine_raw, { normalMap: null, emissive: '#3a2a18', emissiveIntensity: .35, age: { uAgK: [.3, 0, 0, 1] } }, rings()), coir: new THREE.MeshStandardMaterial({ map: coir(), bumpMap: coir(), bumpScale: 2.5, roughness: .96, envMapIntensity: .5 }) };
  let box = null, sea = null, node_ = null;
  const water = v => { if (sea) { box.remove(sea); sea.geometry.dispose(); sea = null; } if (!(v > 0)) return; const bump = ripples(); bump.offset.set(v * .07, v * .11);
    sea = new THREE.Mesh(new THREE.PlaneGeometry(13, 19), new THREE.MeshPhysicalMaterial({ alphaMap: soft(), color: '#2e5c5a', roughness: .16, metalness: 0, clearcoat: .6, clearcoatRoughness: .2, transparent: true, opacity: .95, bumpMap: bump, bumpScale: 5, envMapIntensity: .9, depthWrite: false })); sea.rotation.x = -Math.PI / 2; sea.position.y = .118; sea.name = 'sea'; sea.receiveShadow = true; sea.renderOrder = 2; box.add(sea); };
  const K = thing('log raft', { MESH, mats, parent, scale, state: { loose: 0, paddle: true, water: 0 }, plain: 'logs and rope: no rooms', moves: [],
    after: (st, node, home) => { if (!box) return; const off = st.loose ? 1 : 0; node_ = node;
      node['port log'].position.set(home['port log'].x - .46 * off, home['port log'].y - .045 * off, home['port log'].z);
      for (const n of ['aft lashing', 'forward lashing']) node[n].visible = !off; node['cast off rope'].visible = !!off; node.paddle.visible = !!st.paddle; water(st.water); },
    grips: [{ name: 'paddle', part: 'paddle', kind: 'bar', at: new THREE.Vector3(0, .21, -1.0) }, { name: 'aft lashing', part: 'aft lashing', kind: 'bar', at: new THREE.Vector3(0, .26, -1.75) }],
    anchors: { bow: [0, .57, 3.05], stern: [0, .35, -3.05], deck: [0, .20, -.4], waterline: [0, .12, 0] },
    walk: { legs: [{ name: 'round the raft', keys: [[0, 2.6, 1.7, 5.4, 0, .25, .8, 38], [3, 3.4, 1.4, 1.2, 0, .2, .3, 40], [6, 2.6, 1.5, -2.4, 0, .2, -1.2, 40], [9, .4, 1.9, -5.6, 0, .2, -1.6, 38], [12, -3.0, 1.5, -1.8, 0, .2, -.8, 40], [15, -2.8, 1.5, 2.6, 0, .25, 1.4, 40], [18, -.8, 1.6, 5.8, 0, .3, 1.6, 38]] }], at: {} } });
  box = K.inner; K.set({});
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const rest = { loose: 0, paddle: true, water: 0 };
  return stage(ctx, K, { kind: 'yard', views: [
    { pos: [-5.7, 3.9, 8.1], look: [0, .10, .1], fov: 45, set: rest }, { pos: [-3.3, 2.5, -7.2], look: [0, .10, -1.3], fov: 45, set: rest },
    { pos: [-4.6, 3.8, 3.0], look: [-.25, .10, -.4], fov: 46, set: { ...rest, loose: 1 } }, { pos: [4.6, 3.2, 8.2], look: [0, .12, .2], fov: 44, set: { ...rest, water: 1 } }] });
}
