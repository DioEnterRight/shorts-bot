// props/barbed_wire_fence.js (Cons & Coins, on the Segment Zero engine): the barbed wire fence of a German prisoner of war camp of the Second World War, the type round each compound of Stalag Luft III at Sagan (1942-45): hewn timber
// posts, level strands of twisted wire with long barbs, upright wires tied across them, the top turned in over the prisoners' side. Shapes of the timber: sz/ours/blender/barbed_wire_fence.py; the wire is made here. Replaces blend/fence_barbed.
// Facts: two such fences 10 ft (3.05 m) high and 5 ft (1.52 m) apart round each compound (US report of 1 November 1945, b24.net/powStalag3.htm, read 2026-12-23); long barbs, level and upright rows, an overhang turned inwards (search
// summaries only); wire gauge 12.5 = 2.51 mm (Wikipedia 'Barbed wire'). [A] strand heights and spacing, post size and spacing, the arm, barb length and spacing, the uprights, the colours. The wire is drawn 5 mm thick, twice the real [A], so that
// it does not break up into shimmer. Nothing moves: posts are dug in, wires stapled tight.
// Units: metres, y = 0 the ground, the run lies along X, the prisoners' side (the overhang) is +Z. One panel 5 m long; panels tile at 5 m with endPost: false; the camp's second fence stands rowGap behind.
//   const F = await build(ctx, { parent, scale = 1, endPost = true }) → { group, set, dims (with rowGap, length), anchors, walk }
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import * as MESH from './barbed_wire_fence_mesh.js';
import { kit, own, painted, thing } from './hand_kit.js';

const BAY = 2.5, FRONT = .079, R = .0025, C45 = Math.SQRT1_2;
// where the strands run: eight on the posts' face, three up the slanting arm (the last one 3.05 m over the ground with its barbs)
const LEVEL = [.22, .53, .85, 1.17, 1.49, 1.82, 2.16, 2.51], ARM = [.16, .32, .475].map(q => [2.645 + q * C45 + .036, .058 + q * C45 + .040]);
const LINES = [...LEVEL.map(y => [y, FRONT]), ...ARM];

function strand() {   // one bay: two wires twisted round each other, sagging a little, tight at both ends
  const P = [], I = [], N = 150, K = 4; for (const w of [0, 1]) { const o = P.length / 3; for (let i = 0; i <= N; i++) { const u = i / N, a = u * BAY / .055 * Math.PI * 2 + w * Math.PI, cy = Math.sin(a) * R * .95 - .010 * 4 * u * (1 - u), cz = Math.cos(a) * R * .95; for (let k = 0; k < K; k++) { const b = k / K * Math.PI * 2 + .4; P.push(u * BAY, cy + Math.sin(b) * R, cz + Math.cos(b) * R); } }
    for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = o + i * K + k, b = o + i * K + (k + 1) % K; I.push(a, a + K, b, b, a + K, b + K); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((v, i) => i % 3 === 0 ? [v, P[i + 1] * 8] : []), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function barb() {   // two short wires wound twice round the strand, their four cut ends standing out
  const P = [], I = [], K = 4, L = .024; for (const s of [1, -1]) { const pts = [], n = 10, r = R * 2.5; pts.push([s * .004, L * .9, s * L * .55]);
      for (let i = 0; i <= n; i++) { const a = Math.PI * .4 + i / n * Math.PI * 3.1; pts.push([s * (.0045 - .009 * i / n), Math.sin(a) * r, s * Math.cos(a) * r]); } pts.push([-s * .005, -L * .75, s * L * .8]);
      const o = P.length / 3, V = pts.map(p => new THREE.Vector3(...p)); let u = null; V.forEach((p, i) => { const d = V[Math.min(V.length - 1, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize(); u = u ? u.sub(d.clone().multiplyScalar(u.dot(d))).normalize() : new THREE.Vector3(1, 0, 0).cross(d).normalize(); const v = d.clone().cross(u), q = (i === 0 || i === V.length - 1) ? .0004 : .0019;
        for (let k = 0; k < K; k++) { const b = k / K * Math.PI * 2, w = p.clone().addScaledVector(u, Math.cos(b) * q).addScaledVector(v, Math.sin(b) * q); P.push(w.x, w.y, w.z); } });
      for (let i = 0; i < V.length - 1; i++) for (let k = 0; k < K; k++) { const a = o + i * K + k, b = o + i * K + (k + 1) % K; I.push(a, b, a + K, b, b + K, a + K); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(P.flatMap((v, i) => i % 3 === 0 ? [v * 8, P[i + 1] * 8] : []), 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const many = (geo, mat, name, list) => { const m = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); list.forEach(([x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]], i) => m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(...s)))); m.name = name; m.castShadow = m.receiveShadow = true; m.computeBoundingBox(); m.computeBoundingSphere(); return m; };

export async function build(ctx, { parent = null, scale = 1, endPost = true } = {}) {
  const S = await kit(ctx), rnd = Lt.rng(7), wire = new THREE.MeshStandardMaterial({ color: '#8b8580', metalness: .75, roughness: .5, map: painted(256, 256, (c, w, h, R) => { c.fillStyle = '#c9c6c0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(${R() < .7 ? '116,66,36' : '70,60,54'},${.2 + R() * .6})`; c.beginPath(); c.ellipse(R() * w, R() * h, 4 + R() * 26, 6 + R() * 60, 0, 0, 7); c.fill(); } }, { repeat: [2.2, 1], seed: 9 }) });
  const earth = own(S.plaster, { color: '#5d4a34', roughness: 1.1 }), K = thing('barbed wire fence', { MESH, mats: { timber: own(S.timber_weathered, { color: '#857662', age: { uAgK: [1, .5, .6, 1] } }), iron: own(S.rusty_iron, { color: '#5a4334' }), earth }, parent, scale, plain: 'posts and wire: no rooms',
    fixed: { 'fence post': 'dug in', 'iron strap': 'bolted' }, anchors: { top: [0, 3.0, .43] }, walk: { legs: [{ name: 'along the fence', keys: [[0, 3.6, 1.7, 5.4, 0, 1.5, 0, 42], [3, .7, 1.7, 2.4, 0, 1.55, 0, 42], [5.5, -.8, 2.1, 1.7, 0, 2.25, .1, 40], [8, -2.2, 1.5, 2.2, -1.6, 1.3, 0, 42], [10.5, -4.4, 1.7, .4, -1.8, 1.5, 0, 42], [13, -2.6, 1.7, -4.6, 0, 1.5, 0, 42]] }], at: {} } });
  const I = K.inner; if (!endPost) I.children.forEach(m => { if (/ 3$/.test(m.name)) m.visible = false; });
  I.add(many(strand(), wire, 'twisted wire', LINES.flatMap(([y, z]) => [-BAY, 0].map(x => [x, y, z]))));
  I.add(many(barb(), wire, 'barbs', LINES.flatMap(([y, z]) => Array.from({ length: 40 }, (_, i) => { const x = -BAY + .0625 + i * .125 + (rnd() - .5) * .02, u = ((x + BAY) / BAY) % 1; return [x, y - .040 * u * (1 - u), z, rnd() * 6.28, rnd() < .5 ? 0 : Math.PI]; }))));
  const up = new THREE.CylinderGeometry(.0017, .0017, 1, 5), tie = new THREE.TorusGeometry(.0068, .0016, 5, 9), xs = [-1.9, -1.25, -.62, .6, 1.25, 1.88], H = LEVEL[7] - LEVEL[0] + .08;
  I.add(many(up, wire, 'upright wires', xs.map(x => [x, LEVEL[0] - .04 + H / 2, FRONT + .0068, 0, 0, (rnd() - .5) * .012, [1, H, 1]]))); I.add(many(tie, wire, 'wire ties', xs.flatMap(x => LEVEL.map(y => { const u = ((x + BAY) / BAY) % 1; return [x, y - .040 * u * (1 - u), FRONT + .003, 0, Math.PI / 2 + .5, .4]; }))));
  const st = new THREE.TorusGeometry(.0085, .0021, 6, 10, Math.PI); I.add(many(st, own(S.rusty_iron, { color: '#5a4334' }), 'staples', [-BAY, 0, ...(endPost ? [BAY] : [])].flatMap(x => LINES.map(([y, z], i) => [x + (x < 0 ? .012 : x > 0 ? -.012 : 0), y, z - (i < 8 ? .008 : .004), i < 8 ? -Math.PI / 2 : -Math.PI / 4, 0, Math.PI / 2]))));
  K.set({}); K.dims = { ...K.dims, length: 5 * scale, rowGap: 1.52 * scale, bay: BAY * scale }; return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'field', views: [{ pos: [6.6, 1.7, 5.0], look: [.2, 1.45, 0], fov: 42 }, { pos: [.95, 2.25, 1.85], look: [0, 2.60, .12], fov: 40 }, { pos: [-.55, 1.15, .75], look: [-.15, 1.05, .05], fov: 36 }] });
}
