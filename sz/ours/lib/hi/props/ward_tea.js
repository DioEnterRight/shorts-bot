// props/ward_tea.js (Cons & Coins, on the Segment Zero engine): a small fluted "CUTTING CHAI" GLASS of milky tea: thick pressed glass with twelve flutes and a heavy base, the tea with its skin, the thin foam line
// round the wall and a few bubbles. A coin dropping in sends a ring wave over it and throws up a small jet. Shapes: sz/ours/blender/ward_tea.py. Facts: sz/ours/models/proof/ward_tea/rounds.md.
// Units: metres, y = 0 underneath. .055 across the lip, .085 high.
//   const K = await build(ctx, { parent, level = .8, scale = 1 }) → { group, set, plain, dims, anchors, walk, surface() … }
//   K.set({ level: 0..1, ripple: 0..1 })   level = how full (0 empty, 1 to the brim); ripple = a coin plops in at 0, the rings run out and the tea is flat again at 1 (a pure function)
import * as THREE from 'three';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_tea_mesh.js';
import { kit, painted, measure, clamp } from './ward_kit.js';
import { rng } from '../core/util.js';

export const DIM = { W: .0553, D: .0553, H: .085, BASE: .0096, BRIM: .0795 };
// the inside of the glass: radius at height y (ward_tea.py, WALL and the rounded floor)
export const inside = y => { const r = .0223 + (.0276 - .0223) * y / .085 - .0028; return y < .0125 ? r - .0016 - (.0125 - y) * .75 : r; };

// a fresnel glass: nearly clear face on, bright and solid where it turns away
function rimmed(m, power, to) {
  m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `diffuseColor.a = mix(diffuseColor.a, ${to.toFixed(2)}, pow(1. - abs(dot(normal, normalize(vViewPosition))), ${power.toFixed(1)}));\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `rim${power}_${to}`; return m;
}

export async function build(ctx, { parent = null, level = .8, scale = 1 } = {}) {
  await kit(ctx);
  const group = new THREE.Group(), inner = new THREE.Group(); group.name = 'cutting chai'; inner.name = 'cutting chai'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const body = rimmed(new THREE.MeshPhysicalMaterial({ color: '#cfe6dd', transparent: true, opacity: .10, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: .9, depthWrite: false }), 3.2, .50);
  const P = unpack(MESH, { glass: body }, inner);
  const glass = []; inner.traverse(m => { if (m.isMesh) glass.push(m); });
  // only the reflections, added on top: what makes thick glass shine whatever stands behind it
  for (const m of glass) { m.name = 'glass'; const g = new THREE.Mesh(m.geometry, new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: .06, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: .55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.name = 'glass shine'; g.renderOrder = 3; inner.add(g); }

  // ── the tea ──
  const N = 72, M = 40;
  const chai = new THREE.MeshPhysicalMaterial({ color: '#5c3d2b', roughness: .42, clearcoat: .2, clearcoatRoughness: .15, envMapIntensity: .6, emissive: '#160b05', emissiveIntensity: .3 });
  const sideGeo = new THREE.BufferGeometry(); { const pos = new Float32Array((N + 1) * (M + 1) * 3), ix = []; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } sideGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sideGeo.setIndex(ix); }
  const side = new THREE.Mesh(sideGeo, chai); side.name = 'tea'; inner.add(side);
  // the skin: milk-brown, paler at the wall, a few specks
  const skin = painted(512, 512, (c, w, h, R) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, '#6b4a37'); g.addColorStop(.72, '#755341'); g.addColorStop(.93, '#8a6750'); g.addColorStop(1, '#a18068'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const a = R() * 6.3, r = Math.sqrt(R()) * w * .49, x = w / 2 + r * Math.cos(a), y = h / 2 + r * Math.sin(a), s = 2 + R() * 16, k = c.createRadialGradient(x, y, 0, x, y, s); const col = R() < .6 ? '172,150,128' : '102,78,62'; k.addColorStop(0, `rgba(${col},${.10 + R() * .22})`); k.addColorStop(1, `rgba(${col},0)`); c.fillStyle = k; c.fillRect(x - s, y - s, 2 * s, 2 * s); } });
  const rings = 34;
  const topGeo = new THREE.BufferGeometry(); { const pos = new Float32Array((rings * N + 1) * 3), uv = new Float32Array((rings * N + 1) * 2), ix = [];
    for (let j = 0; j < rings; j++) for (let i = 0; i < N; i++) { const a = 1 + j * N + i, b = 1 + j * N + (i + 1) % N; if (!j) ix.push(0, b, a); else { const c = a - N, d = b - N; ix.push(c, d, a, a, d, b); } }
    topGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); topGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); topGeo.setIndex(ix); }
  const top = new THREE.Mesh(topGeo, new THREE.MeshPhysicalMaterial({ map: skin, roughness: .40, clearcoat: .28, clearcoatRoughness: .14, envMapIntensity: .65, emissive: '#1a0e06', emissiveIntensity: .25 })); top.name = 'tea surface'; inner.add(top);
  // the foam line and its bubbles
  const foamMat = new THREE.MeshPhysicalMaterial({ color: '#bcaa95', roughness: .55, clearcoat: .4, emissive: '#241608', emissiveIntensity: .25 });
  const foam = new THREE.Mesh(new THREE.TorusGeometry(1, .024, 8, 90).rotateX(Math.PI / 2), foamMat); foam.name = 'foam line'; inner.add(foam);
  const B = 90, bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), foamMat, B); bub.name = 'bubbles'; inner.add(bub);
  const R = rng(77), bubbles = Array.from({ length: B }, (_, i) => ({ a: i < 60 ? 2.2 + (R() - .5) * 2.2 : R() * 6.283, r: i < 80 ? .985 - R() * R() * .2 : R() * .75, s: .00028 + R() * R() * (i < 60 ? .0009 : .0006) }));
  // the drop's answer: a small jet and three beads thrown up
  const jet = new THREE.Mesh(new THREE.LatheGeometry([[0, 1], [.16, .95], [.22, .84], [.14, .72], [.12, .45], [.22, .2], [.55, .04], [1, 0]].map(p => new THREE.Vector2(p[0], p[1])).reverse(), 24), chai); jet.name = 'splash'; inner.add(jet);
  const drop = new THREE.LatheGeometry([[0, -1], [.56, -.83], [.93, -.40], [1, .06], [.86, .52], [.58, .92], [.30, 1.20], [0, 1.32]].map(p => new THREE.Vector2(p[0], p[1])), 16);   // the head at -y, the tail toward +y
  const beads = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const m = new THREE.Mesh(drop, chai); m.name = 'splash'; inner.add(m); return m; });

  const st = { level: clamp(level), ripple: 0 };
  const surfaceY = () => DIM.BASE + (DIM.BRIM - DIM.BASE) * st.level;
  // the height of the wave at radius q (0 centre, 1 wall), time t 0..1: a hollow at the middle that springs back, rings running out, bouncing off the wall, all dying by t = 1
  const wave = (q, t) => { if (t <= 0 || t >= 1) return 0; const die = (1 - t) * (1 - t), front = t * 3.2, k = 2 * Math.PI * 2.6;
    const run = front >= q ? Math.sin(k * (front - q)) * Math.exp(-(front - q) * 1.1) : 0, back = front >= 2 - q ? .5 * Math.sin(k * (front - (2 - q))) * Math.exp(-(front - (2 - q)) * 1.2) : 0;
    return die * (.0021 * (run + back) * Math.min(1, q * 3 + .25) - .0035 * Math.exp(-q * q * 22) * Math.cos(t * 26) * Math.exp(-t * 5)); };
  const pose = () => {
    const full = st.level > .004, y = surfaceY(), t = st.ripple, rw = inside(y) - .00025;
    for (const m of [side, top, foam, bub]) m.visible = full;
    const sp = sideGeo.attributes.position;
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const h = DIM.BASE + (y - DIM.BASE) * (j / M) + (j === M ? wave(1, t) : 0), r = j ? inside(Math.min(h, y)) - .00025 : inside(DIM.BASE) - .002, a = i / N * Math.PI * 2; sp.setXYZ(j * (N + 1) + i, r * Math.cos(a), h, r * Math.sin(a)); }
    sp.needsUpdate = true; sideGeo.computeVertexNormals(); sideGeo.computeBoundingSphere(); sideGeo.computeBoundingBox();
    const tp = topGeo.attributes.position, uv = topGeo.attributes.uv; tp.setXYZ(0, 0, y + wave(0, t), 0); uv.setXY(0, .5, .5);
    for (let j = 0; j < rings; j++) { const q = (j + 1) / rings; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, n = 1 + j * N + i, climb = .00045 * Math.pow(q, 14); tp.setXYZ(n, q * rw * Math.cos(a), y + wave(q, t) + climb, q * rw * Math.sin(a)); uv.setXY(n, .5 + q * Math.cos(a) * .5, .5 + q * Math.sin(a) * .5); } }
    tp.needsUpdate = true; uv.needsUpdate = true; topGeo.computeVertexNormals(); topGeo.computeBoundingSphere(); topGeo.computeBoundingBox();
    foam.position.y = y + wave(.97, t) + .0002; foam.scale.set(rw - .0006, rw - .0006, rw - .0006); foam.scale.y = .022;
    const mx = new THREE.Matrix4(), q4 = new THREE.Quaternion();
    bubbles.forEach((b, i) => { const r = b.r * (rw - .0010), h = y + wave(b.r, t); mx.compose(new THREE.Vector3(r * Math.cos(b.a), h, r * Math.sin(b.a)), q4, new THREE.Vector3(b.s, b.s * .8, b.s)); bub.setMatrixAt(i, mx); });
    bub.instanceMatrix.needsUpdate = true; bub.computeBoundingSphere(); bub.computeBoundingBox();
    const up = t > .08 && t < .42 ? Math.sin(Math.PI * (t - .08) / .34) : 0; jet.visible = full; if (up > 0) { jet.position.set(0, y + wave(0, t) - .0006, 0); jet.scale.set(.0065, .016 * up, .0065); } else { jet.position.set(0, y - .003, 0); jet.scale.setScalar(.0005); }
    beads.forEach((m, i) => { const u = (t - .10 - (i % 5) * .012) / .34, on = full && u > 0 && u < 1; m.visible = full; if (!on) { m.position.set(0, y - .002, 0); m.scale.setScalar(.0005); return; }   // hidden ones stay small inside the tea: they are measured and exported too
      // thrown outward, each its own way: place = a throw's curve, the tail points back along the flight
      const a = i * 2.39996 + .5, out = .0045 + .0105 * ((i * 7) % 9) / 8, up = i ? .010 + .018 * ((i * 5) % 9) / 8 : .034, r = .0012 + out * u, size = i ? .00135 - .00010 * ((i * 4) % 9) : .00165;
      const vel = new THREE.Vector3(out * Math.cos(a), up * 4 * (1 - 2 * u), out * Math.sin(a)), slow = Math.min(1, vel.length() / .08); m.position.set(r * Math.cos(a), y + .004 + up * 4 * u * (1 - u), r * Math.sin(a));
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), vel.normalize()); m.scale.set(size * (1 - .18 * slow), size * (1 + .45 * slow), size * (1 - .18 * slow)); });
  };
  const set = (p = {}) => { if (p.level != null) st.level = clamp(p.level); if (p.ripple != null) st.ripple = clamp(p.ripple); pose(); return api; };
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  pose();
  const api = { group, set, state: st, surface: () => v(0, surfaceY(), 0), opens: [], sections: [], grips: [], plain: 'one thing of the hospital ward: a glass of tea, no rooms', fixed: {}, drawn: {},
    dims: { W: DIM.W * scale, D: DIM.D * scale, H: DIM.H * scale }, anchors: { mouth: v(0, DIM.H, 0), landing: v(0, DIM.BASE + (DIM.BRIM - DIM.BASE) * clamp(level), 0), grip: v(0, .045, 0) },
    walk: { for: .9, legs: [{ name: 'round the glass', keys: [[0, -.11, .13, .17, 0, .045, 0, 32], [2, .02, .17, .17, 0, .05, 0, 32], [4, .12, .14, .15, 0, .05, 0, 32]].map(k => [k[0], ...k.slice(1, 7).map(a => a * scale), k[7]]) }], at: {} } };
  api.dims = measure(group);
  return api;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'counter', views: [
    { pos: [.05, .115, .215], look: [0, .044, 0], fov: 30, set: { level: .8, ripple: 0 } },
    { pos: [-.04, .185, .10], look: [0, .066, 0], fov: 32, set: { level: .8, ripple: .20 } },
    { pos: [.07, .16, .12], look: [0, .060, 0], fov: 32, set: { level: .8, ripple: .5 } }] });
}
