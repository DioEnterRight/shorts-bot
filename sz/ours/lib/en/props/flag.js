// props/flag.js (Cons & Coins, on the Segment Zero engine): a 6 m ground FLAGPOLE with its flag, 1.50 x 1.00 m: the cloth hangs or flies with the wind, is hoisted and struck on its halyard; the truck on top turns, its rope wheel runs along.
// Shapes: sz/ours/blender/flag.py. Facts: sz/ours/models/proof/flag/rounds.md. Takes the place of flag_czech, flag_tricolour_v and _h, flag_saffron.
// Units: metres, y = 0 the ground, the flag flies to +X, its front is +Z. 6.14 m to the top of the ball.
//   const F = await build(ctx, { parent, scale = 1, flag = 'czech', wind = .62 })      flag: 'czech' | 'tricolour' | 'tricolour_h' | 'india' | 'plain' | your own canvas or texture, 3 : 2
//   F.set({ time: seconds, wind: 0..1, struck: 0..1 })      a pure function of these: any frame renders alone. wind 0 = it hangs in folds, .3 = it lifts, .6 = it flies, 1 = it cracks; struck 1 = the flag is down at the cleat
//   F.paint(canvas or texture)      another picture at any time;  F.cloth = the cloth's mesh
import * as THREE from 'three';
import * as MESH from './flag_mesh.js';
import { kit, own, painted, thing, finer, clamp } from '../lib/thing.js';

const L = 1.50, D = 1.00, NU = 72, NV = 40, HOIST = [.0290, .0050, 0], DROP = 3.36;
const FLAGS = {
  czech: (c, w, h) => { c.fillStyle = '#f2f0ea'; c.fillRect(0, 0, w, h / 2); c.fillStyle = '#c4161c'; c.fillRect(0, h / 2, w, h / 2); c.fillStyle = '#11457e'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h / 2); c.lineTo(0, h); c.fill(); },
  tricolour: (c, w, h) => ['#1d3f8c', '#f2f0ea', '#c4202a'].forEach((k, i) => { c.fillStyle = k; c.fillRect(i * w / 3, 0, w / 3 + 1, h); }),
  tricolour_h: (c, w, h) => ['#c4202a', '#f2f0ea', '#1d3f8c'].forEach((k, i) => { c.fillStyle = k; c.fillRect(0, i * h / 3, w, h / 3 + 1); }),
  india: (c, w, h) => { ['#f08a24', '#f2f0ea', '#1c7a2c'].forEach((k, i) => { c.fillStyle = k; c.fillRect(0, i * h / 3, w, h / 3 + 1); }); c.strokeStyle = c.fillStyle = '#12307c'; c.lineWidth = h * .012; const r = h * .145; c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, r * .17, 0, 7); c.fill(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; c.lineWidth = h * .005; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + r * Math.cos(a), h / 2 + r * Math.sin(a)); c.stroke(); } },
  plain: (c, w, h) => { c.fillStyle = '#e9e5da'; c.fillRect(0, 0, w, h); } };
// a flag's picture as sewn cloth: the hem all round with its two rows of stitches, a little dust and fading towards the fly
const sewn = draw => painted(1536, 1024, (c, w, h, R) => { draw(c, w, h, R);
  c.fillStyle = 'rgba(30,24,18,.07)'; for (const [x, y, a, b] of [[0, 0, w, 26], [0, h - 26, w, 26], [w - 40, 0, 40, h]]) c.fillRect(x, y, a, b); c.fillStyle = '#e6e0d0'; c.fillRect(0, 0, 44, h);
  c.lineWidth = 2; for (const [x0, y0, x1, y1] of [[44, 24, w, 24], [44, h - 24, w, h - 24], [w - 38, 0, w - 38, h], [w - 24, 0, w - 24, h], [40, 0, 40, h], [8, 0, 8, h]]) { for (const [k, o] of [['rgba(255,255,255,.55)', 0], ['rgba(20,14,10,.40)', 1.6]]) { c.strokeStyle = k; c.setLineDash([9, 6]); c.beginPath(); c.moveTo(x0 + o, y0 + o); c.lineTo(x1 + o, y1 + o); c.stroke(); } } c.setLineDash([]);
  for (let i = 0; i < 26; i++) { const x = w * (.35 + .65 * R()), y = R() * h, r = 60 + R() * 220, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${R() < .5 ? '120,104,80' : '255,250,240'},.05)`); g.addColorStop(1, 'rgba(120,104,80,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }, { seed: 41 });
const knit = () => painted(128, 128, (c, w, h) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { c.fillStyle = (x + y) / 8 % 2 ? '#a8a8a8' : '#585858'; c.fillRect(x + 1, y + 1, 6, 6); } }, { repeat: [190, 126], data: true });
const lay = () => painted(256, 64, (c, w, h) => { c.fillStyle = '#d9d2c0'; c.fillRect(0, 0, w, h); for (let x = -h; x < w + h; x += 16) { c.strokeStyle = '#8f866f'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.stroke(); c.strokeStyle = '#1f4a86'; if (x % 64 === 0) { c.lineWidth = 6; c.beginPath(); c.moveTo(x + 8, 0); c.lineTo(x + 8 + h, h); c.stroke(); } } }, { repeat: [40, 48], seed: 3 });

// ── the cloth: rows of threads that keep their length. Each row starts at the hoist and is laid step by step in the direction the wind and its own weight give it ──
function weave(P, time, wind) {
  const w = clamp(wind), up = Math.pow(w, .62), step = L / NU, T = 2 * Math.PI, gust = .5 + .5 * Math.sin(time * .73 + 1.1) * Math.sin(time * .41 + .4), v = w * (.86 + .14 * gust), sag0 = 1.50 * Math.pow(1 - up, 1.25) + .05, hz = 1.1 + 2.6 * v, fold = Math.pow(1 - w, 2);
  for (let j = 0; j <= NV; j++) { const r = j / NV; let x = 0, y = -r * D, z = 0;
    for (let i = 0; i <= NU; i++) { const s = i * step, k = s / L, o = (j * (NU + 1) + i) * 3; P[o] = x; P[o + 1] = y; P[o + 2] = z;
      const grow = Math.min(1, s / .22), ph = T * (s / .92 - time * hz) + .9 * r, ph2 = T * (s / .47 - time * hz * 1.37) - 1.7 * r + 1.3, ph3 = T * (s / 1.9 - time * .33 * hz) + 2.4 * r;
      const swing = grow * ((.26 + .50 * k) * up * (1 - .30 * w) * Math.sin(ph) + (.08 + .34 * k) * v * Math.sin(ph2) + .22 * up * Math.sin(ph3)) + fold * grow * 1.15 * Math.sin(T * (s / .30) + 2.2 * r + .5 * Math.sin(time * .9));
      const sag = Math.min(1.55, sag0 * (.30 + .70 * Math.min(1, s / .25)) + (.10 + .16 * (1 - w)) * k * (1 - .4 * r) + .07 * v * k * Math.sin(ph3 + 1.8 * r)) , c = Math.cos(sag);
      x += step * c * Math.cos(swing) + step * .10 * fold * (1 - c); y -= step * Math.sin(sag) * (1 - .10 * fold * Math.abs(Math.sin(swing))); z += step * (c * Math.sin(swing) + .55 * Math.sin(sag) * Math.sin(swing)); } }
}
// thin cloth lets the sun through: a fold turned away from the light glows in its own colour instead of going black
const thin = m => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directDiffuse += ( .55 * saturate( - dot( geometryNormal, directLight.direction ) ) + .16 * ( 1. - abs( dot( geometryNormal, directLight.direction ) ) ) ) * directLight.color * BRDF_Lambert( material.diffuseColor );`)); }; m.customProgramCacheKey = () => 'thin-cloth-1'; return m; };
function cloth(material) {
  const n = (NU + 1) * (NV + 1), rim = []; for (let i = 0; i < NU; i++) rim.push([i, 0]); for (let j = 0; j < NV; j++) rim.push([NU, j]); for (let i = NU; i > 0; i--) rim.push([i, NV]); for (let j = NV; j > 0; j--) rim.push([0, j]);
  const G = new THREE.BufferGeometry(), pos = new Float32Array((2 * n + 2 * rim.length) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(pos.length / 3 * 2), ix = [], id = (i, j) => j * (NU + 1) + i;
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) for (const q of [0, n]) { uv[2 * (q + id(i, j))] = i / NU; uv[2 * (q + id(i, j)) + 1] = 1 - j / NV; }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); ix.push(a, d, b, b, d, c, n + a, n + b, n + d, n + b, n + c, n + d); }
  rim.forEach(([i, j], k) => { const a = 2 * n + 2 * k, b = 2 * n + 2 * ((k + 1) % rim.length); ix.push(a, b, a + 1, b, b + 1, a + 1); for (const q of [a, a + 1]) { uv[2 * q] = i / NU; uv[2 * q + 1] = 1 - j / NV; } });
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setIndex(ix);
  const mesh = new THREE.Mesh(G, material), P = new Float32Array(n * 3); mesh.name = 'flag cloth'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.lay = (time, wind, floor) => { weave(P, time, wind); const V = (i, j, k) => P[3 * id(i, j) + k];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const i0 = Math.max(0, i - 1), i1 = Math.min(NU, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NV, j + 1), a = [0, 1, 2].map(k => V(i1, j, k) - V(i0, j, k)), b = [0, 1, 2].map(k => V(i, j0, k) - V(i, j1, k)); let x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const o = 3 * id(i, j), h = i < 2 || i > NU - 2 || j < 1 || j > NV - 1 ? .0011 : .0005, Y = Math.max(floor + .004, P[o + 1]); pos.set([P[o] + x * h, Y + y * h, P[o + 2] + z * h], o); pos.set([P[o] - x * h, Y - y * h, P[o + 2] - z * h], o + 3 * n); nor.set([x, y, z], o); nor.set([-x, -y, -z], o + 3 * n); }
    rim.forEach(([i, j], k) => { const o = 3 * id(i, j), q = 3 * (2 * n + 2 * k), e = [i === 0 ? -1 : i === NU ? 1 : 0, j === 0 ? 1 : j === NV ? -1 : 0, 0]; for (let c = 0; c < 3; c++) { pos[q + c] = pos[o + c]; pos[q + 3 + c] = pos[o + 3 * n + c]; nor[q + c] = nor[q + 3 + c] = e[c]; } });
    for (const k of ['position', 'normal']) G.attributes[k].needsUpdate = true; G.computeBoundingSphere(); G.computeBoundingBox(); return mesh; };
  return mesh;
}

// matt aluminium keeps its shine under its own brightness: against a low sun the flat faces went white
const calm = m => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('vec3 totalDiffuse =', `{ vec3 cap = .7 * ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) + .03; reflectedLight.directSpecular = min( reflectedLight.directSpecular, cap ); reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, cap ); }
	vec3 totalDiffuse =`); }; m.customProgramCacheKey = () => k + ' calm'; return m; };
export async function build(ctx, { parent = null, scale = 1, flag = 'czech', wind = .62 } = {}) {
  const S = await kit(ctx), tex = f => f?.isTexture ? f : typeof f === 'string' ? sewn(FLAGS[f] || FLAGS.plain) : sewn((c, w, h) => c.drawImage(f, 0, 0, w, h));
  const mat = new THREE.MeshPhysicalMaterial({ roughness: .74, sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color('#ffffff'), bumpMap: knit(), bumpScale: .35, emissive: new THREE.Color('#ffffff'), emissiveIntensity: .10 }), C = cloth(thin(mat)), show = f => { const t = tex(f); mat.map = mat.emissiveMap = t; mat.needsUpdate = true; }; show(flag);
  const mats = { concrete: S.concrete, zinc: finer(own(S.galvanized, { color: '#dfe3e4', metalness: .55, envMapIntensity: 1.8 }), 3), steel: S.steel, slot: S.slot, polewhite: S.paint('#e8e7e1', { wear: .25, gloss: .55 }), alu: calm(own(S.steel, { color: '#b9bdbf', roughness: .76, metalness: .35 })), nylon: new THREE.MeshStandardMaterial({ color: '#dcd8cc', roughness: .5 }), gilt: own(S.brass, { color: '#f0c050', roughness: .32, metalness: .62, envMapIntensity: 2.4 }), rope: new THREE.MeshStandardMaterial({ map: lay(), roughness: .9 }), toggle: S.oak };
  // the truck turns on the pole and takes the halyard and the flag with it: the rope is made fast at the cleat, so below the flag it lies in a slow twist round the pole
  let K = null, seen = '', bent = 0; const Y0 = 1.30, Y1 = 4.40, turned = y => clamp((y - Y0) / (Y1 - Y0)), UP = new THREE.Vector3(0, 1, 0), spin = new THREE.Quaternion();
  const twist = (group, a) => { if (a === bent) return; bent = a; group.traverse(m => { if (!m.isMesh || !/^halyard/.test(m.name)) return; const G = m.geometry, base = m.userData.straight ??= { position: G.attributes.position.array.slice(), normal: G.attributes.normal.array.slice() };
    for (const key of ['position', 'normal']) { const q = G.attributes[key].array, b = base[key]; for (let i = 0; i < q.length; i += 3) { const u = a * turned(base.position[i + 1]), c = Math.cos(u), s = Math.sin(u); q[i] = b[i] * c + b[i + 2] * s; q[i + 2] = b[i + 2] * c - b[i] * s; } G.attributes[key].needsUpdate = true; } G.computeBoundingBox(); G.computeBoundingSphere(); }); };
  K = thing('flag', { MESH, mats, parent, scale, state: { time: 0, wind }, plain: 'a flag on its pole: no rooms',
    moves: [{ name: 'hoisted flag', key: 'struck', m: DROP, axis: [0, -1, 0], motion: 'struck and hoisted on the halyard', seal: ['halyard'], linked: ['rope wheel'] }, { name: 'truck', key: 'truck', deg: 40, axis: [0, 1, 0], at: 'middle', motion: 'turns on the pole with the wind and takes the halyard and the flag along', seal: ['halyard'], linked: ['rope wheel', 'hoisted flag'] }, { name: 'rope wheel', key: 'wheel', deg: 330, axis: [1, 0, 0], at: 'middle', motion: 'runs with the rope', seal: ['halyard'] }],
    after: (st, node, home, k) => { const d = DROP * k('hoisted flag'); node['rope wheel'].rotateX(-d / .0150);
      const a = 40 * Math.PI / 180 * k('truck'), F = node['hoisted flag']; twist(node['truck'].parent, a); spin.setFromAxisAngle(UP, a * turned(home['hoisted flag'].y - .5 - d)); F.position.applyQuaternion(spin); F.quaternion.copy(spin); const key = `${st.time.toFixed(4)} ${st.wind.toFixed(4)} ${d.toFixed(4)}`; if (key !== seen) { seen = key; C.lay(st.time, st.wind, -(home['hoisted flag'].y - d + HOIST[1])); } },
    fixed: { 'belayed rope': 'made fast on the cleat' }, anchors: { ball: [0, 6.10, 0], cleat: [.066, 1.18, 0], flag: [.85, 5.25, 0] },
    walk: { legs: [{ name: 'round the flag', keys: [[0, 1.6, 1.7, 5.6, .55, 3.3, 0, 62], [3.5, 2.6, 4.6, 3.4, .75, 5.2, 0, 44], [6.5, .75, 5.75, .95, .10, 5.92, 0, 38], [9, .55, 6.10, -.85, .06, 5.96, 0, 38], [12, 2.7, 4.9, -2.9, .75, 5.1, 0, 46], [15, 3.4, 2.4, -1.1, .55, 3.2, 0, 60], [18, 1.05, 1.45, 1.25, .08, 1.15, 0, 44], [20, .95, .60, 1.15, 0, .30, 0, 44]] }], at: { truck: 7.0, 'rope wheel': 8.8, 'hoisted flag': 13.4 } } });
  C.position.set(...HOIST); K.node['hoisted flag'].add(C); K.cloth = C; K.paint = show; K.set({}); return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), up = { struck: 0 };
  return stage(ctx, K, { kind: 'field', views: [
    { pos: [2.6, 1.7, 8.2], look: [.55, 3.15, 0], fov: 46, set: { ...up, time: 2.1, wind: .62 } }, { pos: [1.7, 5.0, 3.0], look: [.80, 5.22, 0], fov: 40, set: { ...up, time: 2.1, wind: .62 } }, { pos: [1.3, 4.9, 2.6], look: [.30, 4.75, 0], fov: 46, set: { ...up, time: 1, wind: .04 } },
    { pos: [.62, 6.10, .92], look: [.05, 5.96, 0], fov: 32, set: { ...up, time: 3.3, wind: .8 } }, { pos: [.72, 1.42, .80], look: [.05, 1.12, 0], fov: 36, set: { ...up, time: 0, wind: .3 } }, { pos: [.80, .62, .95], look: [0, .14, 0], fov: 34, set: { ...up, time: 0, wind: .3 } }] });
}
