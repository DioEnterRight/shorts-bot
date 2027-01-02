// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/express.js: a complete express train: the props/loco.js steam locomotive re-liveried in black and crimson, its props/cab.js interior, n coaches and an observation car.
// Black boiler with brass bands, domes, bell and headlight box; crimson cab and tender with cream lining; red-spoked drivers with white tyres. Coaches have a cream window band,
// black clerestory roof and warm lit interiors at night. Clean PBR 3D, small bevels, no outlines. Units: metres. Every vehicle's local frame: +X forward, +Y up,
// y = 0 = top of the rail, track centre z = 0.
// Usage: const X = await build(ctx, { n = 4, parent }) → { group, set, length, anchors, vehicles, dims, show, frame, loco, cab, engine, tender, coaches, obs, fx }.
//   Call X.set({ s, path, t, v, smoke, burst, burstAt, cocks, night, lamps, headlight }) every frame; the full parameter list is documented above build().
// Reusable helpers exported for other train builds: LC, LM, CO, splitTris, splitLoco, fit, chain, glowSprite, grime, cabPart, dropCab, buildCoach.
import * as M from '../kit/mat.js';
import * as LOCO from './loco.js';
import * as CAB from './cab.js';
import * as L from '../core/layout.js';
import { plume } from '../kit/steam.js';
import { additive } from '../kit/light.js';
const { THREE, G } = M;
const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), SS = [1, -1], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ── Locomotive geometry constants (copied from props/loco.js; keep in sync) ──
// AY boiler axis height, BR boiler radius, XT/XD/XS steam dome / sand dome / stack x, CABF/CABR cab front/rear x, CABW cab half width, FLOOR cab floor y,
// WINX side window centres (x), RD driver radius, HY headlight height, FRONT pilot tip x, PILC pilot truck centre x, DRVC midpoint between the two driver axles,
// T0/TA/TB tender centre x / half length / half width, TRK tender truck x, REAR rear end x, CPL engine-tender coupler x.
// STEP = cab step position, GRAB = [x, y bottom, y top, z] of the cab-rear grab iron, LENS = headlight lens centre, STACK = stack top.
export const LC = { AY: 2.25, BR: .775, XT: -.8, XD: 1.35, XS: 3.25, CABF: -1.25, CABR: -3.6, CABW: 1.35, FLOOR: 1.70, WINX: [-2.08, -2.78], RD: .8, HY: 3.59,
  FRONT: 5.95, PILC: 3.1, DRVC: -1.075, T0: -6.65, TA: 2.6, TB: 1.3, TRK: [-5.15, -8.15], REAR: -9.76, CPL: -4.0,
  TSPLIT: -3.85, ROOFY: 3.3,          // triangles behind x = -3.85 (below the cab roof height ROOFY) or behind x = -4.03 belong to the tender
  CABC: -2.425, STEP: [-3.3, 1.295, 1.2], GRAB: [-3.67, 1.9, 3.3, 1.32], LENS: [4.36, 3.59, 0], STACK: [3.25, 4.36, 0] };
const D_ENG = { xa: LC.PILC, xb: LC.DRVC, xF: LC.FRONT, xR: LC.CPL }, D_TEN = { xa: LC.TRK[0], xb: LC.TRK[1], xF: LC.CPL, xR: LC.REAR };

// ── Geometry helpers ──
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);
const latheH = (pts, seg = 32) => G.merge(pts.slice(1).map((p, i) => lathe([pts[i], p], seg)));
const toX = g => g.rotateZ(-PI / 2), toZ = g => g.rotateX(PI / 2);
const cyl = (r, h, seg = 24, open = false) => new THREE.CylinderGeometry(r, r, h, seg, 1, open);
const rod = (a, b, r, seg = 10) => { const A = V(...a), d = V(...b).sub(A), Ln = d.length(), g = new THREE.CylinderGeometry(r, r, Ln, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const ext = (shape, depth, bevel = 0, cs = 12) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: cs });
const rectS = (S, x0, y0, x1, y1) => { S.moveTo(x0, y0); S.lineTo(x1, y0); S.lineTo(x1, y1); S.lineTo(x0, y1); S.lineTo(x0, y0); return S; };
const archS = (S, xc, yb, ytop, w) => { const r = w / 2; S.moveTo(xc - r, yb); S.lineTo(xc + r, yb); S.lineTo(xc + r, ytop - r); S.absarc(xc, ytop - r, r, 0, PI, false); S.lineTo(xc - r, yb); return S; };
const tubeG = (pts, r, seg = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .5), Math.max(8, pts.length * 4), r, seg, false);

// splitTris(geo, fn) → { key: BufferGeometry }: buckets the triangles of geo by fn(cx, cy, cz) of each triangle's centroid.
//   fn returns a bucket key, or null to drop the triangle. Position, normal and uv are kept.
export function splitTris(geo, fn) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, N = g.attributes.normal?.array, U = g.attributes.uv?.array, out = new Map();
  for (let i = 0, n = P.length / 9; i < n; i++) { const o = i * 9, k = fn((P[o] + P[o + 3] + P[o + 6]) / 3, (P[o + 1] + P[o + 4] + P[o + 7]) / 3, (P[o + 2] + P[o + 5] + P[o + 8]) / 3);
    if (k == null) continue; let b = out.get(k); if (!b) out.set(k, b = { p: [], n: [], u: [] });
    for (let j = 0; j < 9; j++) { b.p.push(P[o + j]); if (N) b.n.push(N[o + j]); } if (U) for (let j = 0; j < 6; j++) b.u.push(U[i * 6 + j]); }
  const res = {}; for (const [k, b] of out) { const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    if (N) ng.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); if (U) ng.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); res[k] = ng; }
  return res;
}

// Materials that props/loco.js builds with (memoised in kit/mat.js, so they can be compared by identity).
export const LM = ctx => ({ blue: M.paint('#12688c'), red: M.paint('#b8242a'), black: M.paint('#17181c', { rough: .45, coat: .35 }), brass: M.brass(), steel: M.steel(), copper: M.copper(),
  sand: M.matte('#dcc08a', .6), dark: M.matte('#14161a', .9), refl: M.matte('#d8d0c0', .4), coal: M.coal(), glass: M.glass(ctx) });

// splitLoco(ctx, Lo, { liv, remap, tyre }) → { engine, tender }: moves everything out of the loco.js group into two groups that share the SAME local frame,
//   so engine and tender can be placed separately on curves.
//   liv(key, cx, cy, cz, isTender, orig) → material | null, called for each triangle of the merged 'loco_<key>' meshes (null drops the triangle).
//   remap(material, part, kind) → material for instanced meshes (kind 'inst'), wheel meshes ('wheel') and the rest ('lid', 'headlightLens', 'headlightReflector', 'rod').
//   tyre(part) → material | null: the steel wheel meshes are split into the tyre (outer ring) and the rest (pins, hub caps); the tyre gets this material.
//   Lo.set() keeps working after the split.
export function splitLoco(ctx, Lo, { liv, remap = m => m, tyre = null } = {}) {
  const engine = new THREE.Group(), tender = new THREE.Group(); engine.name = 'xp_engine'; tender.name = 'xp_tender';
  const isT = (x, y) => (x < LC.TSPLIT && y < LC.ROOFY) || x < -4.03, STEEL = M.steel(), m4 = new THREE.Matrix4(), cache = new Map();
  const splitTyre = (o, mat) => { const g = o.geometry; let r = cache.get(g.uuid);
    if (!r) { let rm = 0; const P = g.attributes.position; for (let i = 0; i < P.count; i++) rm = Math.max(rm, Math.hypot(P.getX(i), P.getY(i))); r = splitTris(g, (x, y) => Math.hypot(x, y) > rm - .1 ? 'tyre' : 'rest'); cache.set(g.uuid, r); }
    const par = o.parent; if (r.tyre) { const a = new THREE.Mesh(r.tyre, mat); a.position.copy(o.position); a.quaternion.copy(o.quaternion); a.castShadow = a.receiveShadow = true; a.name = 'xp_tyre'; par.add(a); }
    if (r.rest) o.geometry = r.rest; else par.remove(o); };
  for (const ch of [...Lo.group.children]) {
    if (ch.isInstancedMesh) { const P = { e: [], t: [] };
      for (let i = 0; i < ch.count; i++) { ch.getMatrixAt(i, m4); P[isT(m4.elements[12], m4.elements[13]) ? 't' : 'e'].push(m4.clone()); }
      for (const p of ['e', 't']) if (P[p].length) { const im = new THREE.InstancedMesh(ch.geometry, remap(ch.material, p, 'inst'), P[p].length); P[p].forEach((mm, i) => im.setMatrixAt(i, mm));
        im.instanceMatrix.needsUpdate = true; im.castShadow = im.receiveShadow = true; (p === 't' ? tender : engine).add(im); }
      Lo.group.remove(ch);
    } else if (ch.isMesh && ch.name.startsWith('loco_')) { const key = ch.name.slice(5), mats = new Map();
      const parts = splitTris(ch.geometry, (x, y, z) => { const t = isT(x, y), m = liv(key, x, y, z, t, ch.material); if (!m) return null; mats.set(m.uuid, m); return (t ? 't' : 'e') + '|' + m.uuid; });
      for (const k in parts) { const [p, id] = k.split('|'), mesh = G.mesh(parts[k], mats.get(id)); mesh.name = 'xp_' + key + '_' + p; (p === 't' ? tender : engine).add(mesh); }
      Lo.group.remove(ch); ch.geometry.dispose();
    } else { const axle = ch.isGroup && ch.name !== 'sandLid', p = axle && ch.position.x < -4 ? 't' : 'e'; (p === 't' ? tender : engine).add(ch);
      const list = []; ch.traverse(o => { if (o.isMesh) list.push(o); });
      for (const o of list) { if (axle && o.material === STEEL && tyre) { const tm = tyre(p); if (tm) { splitTyre(o, tm); continue; } }
        o.material = remap(o.material, p, axle ? 'wheel' : (ch.name === 'sandLid' ? 'lid' : (o.name || 'rod'))); } }
  }
  return { engine, tender };
}

// fit(path, obj, sA, xa, xb): places obj (local +X forward) so that its local point (xa, 0, 0) lies on path(sA) and (xb, 0, 0) on path(sA - (xa - xb)). Returns { X, Y, Z, O } (world basis and origin).
const _Y = V(0, 1, 0), _m = new THREE.Matrix4();
export function fit(path, obj, sA, xa, xb) {
  const A = path(sA), B = path(sA - (xa - xb)), X = A.p.clone().sub(B.p).normalize(), up = (A.up ? A.up.clone() : _Y.clone()).add(B.up || _Y);
  const Y = up.sub(X.clone().multiplyScalar(up.dot(X))).normalize(), Z = X.clone().cross(Y), O = A.p.clone().add(B.p).multiplyScalar(.5).addScaledVector(X, -(xa + xb) / 2);
  _m.makeBasis(X, Y, Z); obj.quaternion.setFromRotationMatrix(_m); obj.position.copy(O); return { X, Y, Z, O };
}
// chain(path, obj, d, tgt, sCoup): places a vehicle d = { xa, xb, xF, xR } (bogie x, front and rear coupler x) so that its front coupler lands on the world point tgt
//   (the rear coupler of the vehicle ahead). sCoup = arc-length estimate of that point. Returns { f, sA, rear (world point of its own rear coupler), sRear (arc estimate) }.
export function chain(path, obj, d, tgt, sCoup) {
  let sA = sCoup - (d.xF - d.xa), f;
  for (let k = 0; k < 3; k++) { f = fit(path, obj, sA, d.xa, d.xb); const e = f.O.clone().addScaledVector(f.X, d.xF).sub(tgt).dot(f.X); if (Math.abs(e) < 2e-4) break; sA -= e; }
  return { f, sA, rear: f.O.clone().addScaledVector(f.X, d.xR), sRear: sA - (d.xa - d.xR) };
}

// glowSprite(ctx, { col, size, push, cone, order }) → { mesh, U, set(p, k, dir) }: soft additive halo that always faces the camera. size = world size in m.
//   push = metres toward the camera (the apparent size is kept) so the halo is not cut by the lamp body. cone > 0 fades the halo when the lamp axis dir points away
//   from the camera (pow(dot, cone)). set(p, k, dir): world position p, intensity k (hidden when k <= 0.001), lamp axis dir. The mesh lives in ctx.scene, in world space.
export function glowSprite(ctx, { col = [1, .8, .5], size = .8, push = .35, cone = 2, order = 9 } = {}) {
  const U = { uC: { value: V(0, -999, 0) }, uDir: { value: V(1, 0, 0) }, uCol: { value: new THREE.Color(...col) }, uK: { value: 0 }, uS: { value: size }, uPush: { value: push }, uCone: { value: cone } };
  const mat = additive(new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uC, uDir; uniform float uS, uPush, uCone, uK; varying vec2 vUv; varying float vA;
      void main(){ vec3 tc = cameraPosition - uC; float d = max(length(tc), 1e-3); tc /= d; float pu = min(uPush, d * .5); vec3 c = uC + tc * pu;
        vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += position.xy * uS * (1. - pu / d); gl_Position = projectionMatrix * mv; vUv = position.xy * 2.;
        vA = uK * (uCone > 0. ? pow(max(dot(tc, normalize(uDir)), 0.), uCone) : 1.); }`,
    fragmentShader: `uniform vec3 uCol; varying vec2 vUv; varying float vA; void main(){ float r2 = dot(vUv, vUv); if (r2 > 1.) discard;
        float a = (exp(-r2 * 5.) * .5 + exp(-r2 * 30.) * .9) * smoothstep(1., .6, r2); gl_FragColor = vec4(uCol * a * vA, 1.); }` }));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.castShadow = mesh.receiveShadow = false; ctx.scene.add(mesh);
  return { mesh, U, set(p, k, dir) { U.uC.value.copy(p); U.uK.value = k; if (dir) U.uDir.value.copy(dir); mesh.visible = k > 1e-3; } };
}

// grime(material, { rust, soot, seed, rustCol }) → clone of the material with object-space noise: soot darkens and mattes the paint, rust patches (more of them near the bottom) turn brown and rough. Meant for weathered engines.
const GN = `float gh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float gno(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
    return mix(mix(mix(gh(i), gh(i + vec3(1, 0, 0)), f.x), mix(gh(i + vec3(0, 1, 0)), gh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(gh(i + vec3(0, 0, 1)), gh(i + vec3(1, 0, 1)), f.x), mix(gh(i + vec3(0, 1, 1)), gh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  float gfb(vec3 p){ return gno(p) * .5 + gno(p * 2.03 + 1.7) * .3 + gno(p * 4.1 + 3.3) * .2; }`;
export function grime(base, { rust = .3, soot = .5, seed = 1, rustCol = [.17, .075, .035] } = {}) {
  return M.memo(`xpgrime_${base.uuid}_${rust}_${soot}_${seed}`, () => { const m = base.clone();
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { gRust: { value: rust }, gSoot: { value: soot }, gSeed: { value: seed }, gCol: { value: new THREE.Color(...rustCol) } });
      sh.vertexShader = 'varying vec3 vGP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGP = transformed;');
      sh.fragmentShader = 'uniform float gRust, gSoot, gSeed; uniform vec3 gCol; varying vec3 vGP;\n' + GN + '\n' + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float gn = gfb(vGP * 1.6 + gSeed), gm = gfb(vGP * 6.7 + gSeed * 2.3), low = 1. - smoothstep(.15, 1.9, vGP.y);
          float gr = smoothstep(.57, .8, gn * .62 + gm * .38 + low * .2) * gRust, gs = smoothstep(.3, .85, gm) * gSoot;
          diffuseColor.rgb = mix(diffuseColor.rgb * (1. - gs * .5), gCol * (.7 + gm * .6), gr);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .92, clamp(gr * 1.2 + gs * .55, 0., 1.));'); };
    m.customProgramCacheKey = () => `xpgrime${rust}_${soot}_${seed}`; return m; });
}

// ── Express livery ──
const CRIMSON = '#b81a20';   // slightly warmer than a pure crimson with only a light clear coat: under a blue night sky a glossy, bluer crimson turns magenta
const mx = ctx => M.memo('xp_mx', () => ({
  crimson: M.paint(CRIMSON, { rough: .34, coat: .5, coatRough: .16, env: 1.0, deep: .62 }),
  boiler: M.paint('#15161b', { rough: .2, coat: 1, coatRough: .05, env: 1.8, deep: 1 }),
  brass: M.brass(.18), wheel: M.paint('#c8202d', { rough: .3, coat: 1, deep: .7 }), tyre: M.paint('#ece6d9', { rough: .34, coat: .5, deep: .92 }),
  cream: M.paint('#f2e1ab', { rough: .32, coat: .8, deep: .92 }), cabWall: (() => { const m = M.paint('#a3202a', { rough: .4, coat: .5, deep: .6 }).clone(); m.emissive = new THREE.Color(1, .42, .18); m.emissiveIntensity = 0; return m; })(),
  lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }), refl: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }) }));

// Cab interior = props/cab.js without its shell: the cab.js walls and corner posts coincide with loco.js and would z-fight, so the loco.js inner liners stay as the cab's inner walls.
//   cabPart(key, x, y, z) classifies a loco.js triangle: 'liner' (gets the warm interior paint), 'drop' (removed: loco.js floor plate, firebox block and backhead cylinder,
//   because cab.js has its own at the same places) or null (unchanged).
export const cabPart = (k, x, y, z) => {
  if (k === 'dark') { if ((Math.abs(y - LC.FLOOR) < .03 && x > -3.64 && x < -1.22) || (x > -2.52 && x < -1.28 && y > 1.68 && y < 2.2 && Math.abs(z) < .67)) return 'drop';
    if ((x > LC.CABR - .05 && x < LC.CABF + .05 && Math.abs(z) > 1.25 && y > LC.FLOOR - .05) || (x > -1.33 && x < -1.28 && y > 1.5)) return 'liner'; }
  if (k === 'black' && x > -2.52 && x < -1.28 && y > LC.FLOOR + .02 && Math.hypot(y - LC.AY, z) < .78) return 'drop';
  return null;
};
export const dropCab = (k, x, y, z) => cabPart(k, x, y, z) === 'drop';

// ── Coach (crimson body, cream band, black clerestory roof, lit interior) ──
export const CO = { BL: 12.4, BW: 2.9, FLOOR: 1.26, SILL: 2.0, WTOP: 2.92, WALLT: 3.40, PLAT: .9, PLATR: 1.35, NW: 10, WW: .64, TRKX: 4.45, AXB: .76, RW: .42, CPL: .32, CY: .92, BOW: .12 };
CO.HL = CO.BL / 2; CO.HW = CO.BW / 2;
const WXc = i => -CO.HL + 1.0 + i * ((CO.BL - 2.0) / (CO.NW - 1));
const coachMats = ctx => M.memo('xp_coach', () => {
  const groove = M.bake(256, (u, v) => { const f = (u * 6) % 1, e = Math.min(f, 1 - f); return [1, 1, 1, .45 + .55 * M.sst(0, .07, e), .3]; }, { strength: 3.2, rep: [2, 2] });
  const crim = new THREE.Color(CRIMSON).multiplyScalar(.62);
  const lin = M.wood({ col: '#b8803f', boards: 5, tile: 1.1, worn: .08, seed: 21, gap: .012 }).clone(); lin.emissive = new THREE.Color(1, .6, .3); lin.emissiveMap = lin.map; lin.emissiveIntensity = 0;
  const emi = (col, e, o = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: .6, metalness: 0, emissive: new THREE.Color(...e), emissiveIntensity: 0, ...o });
  return {
    body: new THREE.MeshPhysicalMaterial({ color: crim, roughness: .34, clearcoat: .5, clearcoatRoughness: .16, envMapIntensity: 1.0, normalMap: groove.normalMap, normalScale: new THREE.Vector2(.8, .8) }),
    smooth: M.paint(CRIMSON, { rough: .34, coat: .5, coatRough: .16, env: 1.0, deep: .62 }), cream: M.paint('#f0e2be', { rough: .34, coat: .8, deep: .9 }), line: M.paint('#f2e1ab', { rough: .3, coat: .8, deep: .92 }),
    trim: M.wood({ col: '#7a3c1c', boards: 2, tile: .5, worn: .05, seed: 31, gap: .004 }), roof: M.paint('#1a1a1f', { rough: .62, coat: .2, deep: 1 }), dark: M.paint('#17181c', { rough: .45, coat: .35 }),
    iron: M.iron(.55), steel: M.steel(), brass: M.brass(.22), deck: M.timber('#6e5038'), floorIn: M.timber('#5a3a24'),
    liner: lin, ceil: emi('#efe0bc', [1, .8, .52], { roughness: .7 }), seat: emi('#6a2622', [.55, .16, .09], { roughness: .85 }),
    clere: emi('#1d2730', [1, .62, .3], { roughness: .15 }), door: emi('#1d2730', [1, .55, .24], { roughness: .12 }), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }),
    red: emi('#7a0d0d', [1, .07, .04], { roughness: .2 }), drum: emi('#f3efe6', [1, .95, .84], { roughness: .3 }),
    glass: ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#a9c2d0'), roughness: .05, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 2.2, transparent: true, opacity: .16, depthWrite: false })) };
});

// buildCoach(ctx, { obs }) → { group, axles, lamps, dims }. Meshes are merged into one mesh per material; clones share geometry and materials. obs: true builds the observation car.
export function buildCoach(ctx, { obs = false } = {}) {
  const K = coachMats(ctx), { BL, HL, BW, HW, FLOOR, SILL, WTOP, WALLT, PLAT, PLATR, NW, WW, TRKX, AXB, RW, CPL, CY, BOW } = CO, PR = obs ? PLATR : PLAT;
  const group = new THREE.Group(); group.name = obs ? 'xp_obs' : 'xp_coach';
  const parts = {}, add = (k, ...gs) => { (parts[k] ||= []).push(...gs); }, rb = (w, h, d, r = .012) => G.rbox(w, h, d, r);
  const holes = S => { for (let i = 0; i < NW; i++) S.holes.push(archS(new THREE.Path(), WXc(i), SILL, WTOP, WW)); return S; };
  // ── body sides: grooved crimson wall with arched windows, cream window band, smooth letter board, cream panel lining, brass edge lines ──
  const wall = ext(holes(rectS(new THREE.Shape(), -HL, FLOOR - .1, HL, WALLT)), .06);
  const band = ext(holes(rectS(new THREE.Shape(), -HL + .01, SILL - .16, HL - .01, WTOP + .1)), .012), board = ext(rectS(new THREE.Shape(), -HL + .01, WTOP + .1, HL - .01, WALLT - .03), .008);
  for (const s of SS) { add('body', wall.clone().translate(0, 0, s > 0 ? HW - .06 : -HW)); add('cream', band.clone().translate(0, 0, s > 0 ? HW : -HW - .012)); add('smooth', board.clone().translate(0, 0, s > 0 ? HW : -HW - .008));
    for (const y of [SILL - .16, WTOP + .1]) add('brass', rb(BL - .02, .022, .016, .005).translate(0, y, s * (HW + .014)));
    const y0 = FLOOR + .12, y1 = SILL - .3, z = s * (HW + .004);
    add('line', rb(BL - .3, .02, .012, .003).translate(0, y0, z), rb(BL - .3, .02, .012, .003).translate(0, y1, z), rb(.02, y1 - y0, .012, .003).translate(-HL + .15, (y0 + y1) / 2, z), rb(.02, y1 - y0, .012, .003).translate(HL - .15, (y0 + y1) / 2, z));
    add('dark', rb(BL + .04, .14, .05, .01).translate(0, FLOOR - .12, s * (HW - .01))); }
  // ── window frames (varnished wood), sills, upper sash with glass (the lower sash is open so the interior reads) ──
  { const fr = [], T = .05; for (let i = 0; i < NW; i++) { const f = archS(new THREE.Shape(), WXc(i), SILL - T, WTOP + T, WW + 2 * T); f.holes.push(archS(new THREE.Path(), WXc(i), SILL, WTOP, WW)); fr.push(ext(f, .045)); }
    const fg = G.merge(fr), gh = (WTOP - SILL) * .46, gl = [];
    for (const s of SS) { add('trim', fg.clone().translate(0, 0, s > 0 ? HW - .015 : -HW - .03));
      for (let i = 0; i < NW; i++) { add('trim', rb(WW + .14, .04, .07, .008).translate(WXc(i), SILL - .03, s * (HW + .03)), rb(WW, .035, .03, .005).translate(WXc(i), WTOP - gh, s * (HW - .03)));
        gl.push(new THREE.PlaneGeometry(WW, gh).rotateY(s > 0 ? 0 : PI).translate(WXc(i), WTOP - gh / 2, s * (HW - .03))); } }
    const gm = new THREE.Mesh(G.merge(gl), K.glass); gm.renderOrder = 3; gm.name = 'xp_glass'; group.add(gm); }
  // ── interior: warm wood liner, cream ceiling, plush benches, ceiling lamps, floor (emissive at night so the windows glow and the interior reads) ──
  { const lin = ext(holes(rectS(new THREE.Shape(), -HL + .07, FLOOR, HL - .07, WALLT - .02)), .02); for (const s of SS) add('liner', lin.clone().translate(0, 0, s > 0 ? HW - .085 : -HW + .065));
    add('ceil', rb(BL - .14, .03, BW - .2, .005).translate(0, WALLT - .03, 0)); add('floorIn', G.boxUV(rb(BL, .08, BW - .1).translate(0, FLOOR - .04, 0)));
    for (let i = 0; i < NW; i++) for (const s of SS) add('seat', rb(.5, .09, .86, .03).translate(WXc(i) - .12, FLOOR + .46, s * (HW - .55)), rb(.09, .62, .86, .03).translate(WXc(i) - .4, FLOOR + .78, s * (HW - .55)));
    for (let k = 0; k < 5; k++) { const x = -HL + 1.24 + k * 2.48; add('lamp', new THREE.SphereGeometry(.075, 16, 10).translate(x, WALLT - .17, 0)); add('brass', cyl(.03, .1, 10).translate(x, WALLT - .08, 0), cyl(.09, .02, 16).translate(x, WALLT - .1, 0)); } }
  // ── end walls (vertical boards), doors with lit windows ──
  for (const s of SS) { const x = s * (HL - .03); add('body', G.boxUV(rb(.06, WALLT - FLOOR + .1, BW - .02, .01).translate(x, (WALLT + FLOOR - .1) / 2, 0)));
    const xd = s * (HL + .012); add('smooth', rb(.04, 1.96, .8, .012).translate(xd, FLOOR + .98, 0)); add('trim', rb(.03, 2.04, .06, .008).translate(xd, FLOOR + 1.02, .43), rb(.03, 2.04, .06, .008).translate(xd, FLOOR + 1.02, -.43), rb(.03, .06, .92, .008).translate(xd, FLOOR + 2.03, 0));
    add('door', rb(.012, .56, .46, .004).translate(s * (HL + .036), FLOOR + 1.45, 0)); add('trim', rb(.02, .62, .52, .006).translate(s * (HL + .03), FLOOR + 1.45, 0));
    add('brass', new THREE.SphereGeometry(.035, 10, 8).translate(s * (HL + .06), FLOOR + 1.0, .28)); }
  // ── roof (low arch over body and platforms), clerestory with small lit windows and sloped end hoods ──
  { const RH = HW + .14, rise = .26, N = 14, sp = new THREE.Shape(), ry = z => WALLT + .03 + rise * (1 - (z / RH) ** 2); sp.moveTo(-RH, ry(-RH));
    for (let i = 1; i <= N; i++) { const z = -RH + i * 2 * RH / N; sp.lineTo(z, ry(z)); } for (let i = N; i >= 0; i--) { const z = -RH + i * 2 * RH / N; sp.lineTo(z, ry(z) - .05); }
    const x0 = -(HL + PR + .08), x1 = HL + PLAT + .08; add('roof', new THREE.ExtrudeGeometry(sp, { depth: x1 - x0, bevelEnabled: false }).rotateY(PI / 2).translate(x0, 0, 0));
    const cw = .66, cy0 = WALLT + rise - .02, ch = .3, CL = BL - .8; add('smooth', rb(CL, ch, cw * 2, .02).translate(0, cy0 + ch / 2, 0)); add('roof', rb(CL + .1, .06, cw * 2 + .22, .025).translate(0, cy0 + ch + .03, 0));
    for (const s of SS) for (let i = 0; i < 16; i++) add('clere', rb(.42, .15, .012, .004).translate(-CL / 2 + .5 + i * ((CL - 1.0) / 15), cy0 + ch * .52, s * (cw + .004)));
    for (const s of SS) { const xe = s * (s > 0 ? HL + PLAT - .1 : HL + PR - .1), xc = s * (CL / 2 + .05), hp = new THREE.Shape(); hp.moveTo(xc, cy0 - .02); hp.lineTo(xc, cy0 + ch + .06); hp.lineTo(xe, cy0 + .03); hp.lineTo(xe, cy0 - .02); hp.closePath();
      add('roof', ext(hp, cw * 2 + .2).translate(0, 0, -(cw + .1))); } }
  // ── platforms: deck, end beam, brass end railings (gate gap in the middle), steps, grab irons ──
  for (const s of SS) { const P = s > 0 ? PLAT : PR, rear = s < 0 && obs;
    add('deck', G.boxUV(rb(P, .09, BW - .2).translate(s * (HL + P / 2), FLOOR - .045, 0))); add('dark', rb(.16, .26, BW - .3, .02).translate(s * (HL + P - .08), FLOOR - .2, 0));
    if (!rear) { const xr = s * (HL + P - .05);
      for (const zs of SS) { const z0 = zs * .42, z1 = zs * (HW - .14);
        add('brass', rod([xr, FLOOR, z0], [xr, FLOOR + 1.04, z0], .022), rod([xr, FLOOR, z1], [xr, FLOOR + 1.04, z1], .022), rod([xr, FLOOR + 1.0, z0], [xr, FLOOR + 1.0, z1], .02),
          rod([xr, FLOOR + .55, z0], [xr, FLOOR + .55, z1], .012), rod([xr, FLOOR + .1, z0], [xr, FLOOR + .1, z1], .012));
        for (let k = 1; k < 9; k++) { const z = z0 + (z1 - z0) * k / 9; add('brass', rod([xr, FLOOR + .1, z], [xr, FLOOR + 1.0, z], .008, 6)); } } }
    const xs = rear ? -(HL + .3) : s * (HL + P / 2);
    for (const zs of SS) { add('deck', rb(.5, .05, .3).translate(xs, FLOOR - .36, zs * (HW + .02)), rb(.5, .05, .3).translate(xs, FLOOR - .68, zs * (HW + .14)));
      add('iron', rod([xs + .23, FLOOR - .05, zs * (HW - .02)], [xs + .23, FLOOR - .7, zs * (HW + .16)], .016), rod([xs - .23, FLOOR - .05, zs * (HW - .02)], [xs - .23, FLOOR - .7, zs * (HW + .16)], .016));
      add('brass', rod([s * (HL + .05), FLOOR + .3, zs * (HW + .05)], [s * (HL + .05), FLOOR + 1.7, zs * (HW + .05)], .018)); } }
  // ── underframe: sills, truss rods with queen posts, couplers ──
  for (const zs of SS) { add('dark', rb(BL + PLAT + PR, .2, .14, .015).translate((PLAT - PR) / 2, FLOOR - .2, zs * (HW - .28)));
    add('iron', tubeG([[-HL + .5, FLOOR - .28, zs * (HW - .3)], [-1.4, FLOOR - .72, zs * (HW - .3)], [1.4, FLOOR - .72, zs * (HW - .3)], [HL - .5, FLOOR - .28, zs * (HW - .3)]], .016, 6));
    for (const x of [-1.4, 1.4]) add('iron', rb(.05, .42, .05, .01).translate(x, FLOOR - .5, zs * (HW - .3))); }
  add('dark', rb(BL - 1, .14, BW - .9, .02).translate(0, FLOOR - .16, 0));
  for (const s of (obs ? [1] : SS)) { const xe = s * (HL + PLAT); add('iron', rb(CPL + .2, .14, .2, .02).translate(xe + s * (CPL + .2) / 2 - s * .1, CY, 0), rb(.12, .24, .3, .02).translate(xe + s * (CPL - .06), CY, 0)); }
  // ── trucks: bolster, side frames, journal boxes, springs; axles (group named 'axle', turned by the train's set()) ──
  const ZW = L.GAUGE / 2 + .0425, axles = [];
  // spoked coach wheels (8 spokes from the hub to the rim): a solid disc showed no rotation, so the wheels looked frozen while the train moved
  const spokes = Array.from({ length: 8 }, (_, i) => new THREE.BoxGeometry(RW - .17, .065, .06).translate((RW - .17) / 2 + .09, 0, 0).rotateZ(i * PI / 4));
  const wC = G.merge([toZ(cyl(.1, .16, 16)), toZ(latheH([[RW - .14, -.04], [RW - .05, -.04], [RW - .05, .04], [RW - .14, .04]], 32)), ...spokes]), wT = toZ(latheH([[RW - .05, -.055], [RW + .025, -.055], [RW + .025, -.035], [RW, -.02], [RW, .055], [RW - .05, .055]], 40));
  const axC = G.merge([wC.clone().translate(0, 0, ZW), wC.clone().rotateY(PI).translate(0, 0, -ZW), toZ(cyl(.06, 2 * ZW + .1, 12))]), axT = G.merge([wT.clone().translate(0, 0, ZW), wT.clone().rotateY(PI).translate(0, 0, -ZW)]);
  for (const tx of [-TRKX, TRKX]) { add('dark', rb(.32, .18, BW - .5, .02).translate(tx, .82, 0), rb(1.0, .1, BW - .9, .02).translate(tx, .66, 0));
    for (const zs of SS) { const z = zs * (ZW + .15); add('dark', rb(2.2, .16, .09, .02).translate(tx, .5, z), rb(2.0, .07, .08, .015).translate(tx, .3, z));
      for (const ax of [-AXB, AXB]) add('dark', rb(.26, .26, .15, .03).translate(tx + ax, RW, z));
      for (const dx of [-.3, -.1, .1, .3]) add('steel', cyl(.05, .2, 10).translate(tx + dx, .66, z)); }
    for (const ax of [-AXB, AXB]) { const a = new THREE.Group(); a.name = 'axle'; a.position.set(tx + ax, RW, 0); a.add(G.mesh(axC, K.dark), G.mesh(axT, K.steel)); group.add(a); axles.push(a); } }
  // ── observation end: curved brass railing, drum sign (no lettering), red tail lamps; glow points for the lamps ──
  const lamps = [];
  if (obs) { const xb = -(HL + PR) + .05, zr = HW - .12, Rcr = .36, pl = [], pts = [];
    pl.push([-(HL + .5), zr]); for (let k = 0; k <= 8; k++) { const a = k / 8 * PI / 2; pl.push([xb + Rcr - Rcr * Math.sin(a), zr - Rcr + Rcr * Math.cos(a)]); }
    const zi = zr - Rcr; for (let k = 1; k < 12; k++) { const z = zi - 2 * zi * k / 12; pl.push([xb - BOW * (1 - (z / zi) ** 2), z]); }
    for (let k = 0; k <= 8; k++) { const a = k / 8 * PI / 2; pl.push([xb + Rcr - Rcr * Math.cos(a), -zr + Rcr - Rcr * Math.sin(a)]); } pl.push([-(HL + .5), -zr]);
    for (const y of [1.0, .55, .1]) add('brass', tubeG(pl.map(([x, z]) => [x, FLOOR + y, z]), y > .9 ? .022 : .012, 8));
    let acc = 0; pts.push(pl[0]); for (let i = 1; i < pl.length; i++) { const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); acc += d; while (acc >= .11) { acc -= .11; const u = 1 - acc / d; pts.push([pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * u, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * u]); } }
    for (const [x, z] of pts) add('brass', rod([x, FLOOR + .1, z], [x, FLOOR + 1.0, z], .008, 6));
    for (const [x, z] of [pl[0], pl[pl.length - 1], pl[5], pl[pl.length - 6]]) add('brass', rod([x, FLOOR, z], [x, FLOOR + 1.05, z], .024), new THREE.SphereGeometry(.034, 12, 8).translate(x, FLOOR + 1.05, z));
    // drum sign: brass band, white face lit from inside, brass rim, two brackets to the railing
    const xd = xb - BOW - .085, yd = FLOOR + .62, R = .3; add('brass', toX(cyl(R, .13, 40)).translate(xd, yd, 0), new THREE.TorusGeometry(R, .022, 10, 48).rotateY(PI / 2).translate(xd - .066, yd, 0), new THREE.TorusGeometry(R - .045, .008, 8, 48).rotateY(PI / 2).translate(xd - .07, yd, 0),
      rod([xd + .03, yd + R, 0], [xb - BOW, FLOOR + 1.0, 0], .014), rod([xd + .03, yd - R, 0], [xb - BOW, FLOOR + .1, 0], .014));
    add('drum', new THREE.CircleGeometry(R - .012, 48).rotateY(-PI / 2).translate(xd - .067, yd, 0));
    lamps.push({ k: 'drum', p: V(xd - .2, yd, 0), d: V(-1, 0, 0) });
    // tail lamps at the upper corners of the rear wall (black body, brass cap, red lens facing rearward); small red marker lights on the end beam
    for (const zs of SS) { const lx = -(HL + .11), ly = WALLT - .5, lz = zs * (HW - .24);
      add('dark', rb(.16, .24, .16, .02).translate(lx, ly, lz), rb(.06, .06, .06, .01).translate(lx + .1, ly, lz)); add('brass', cyl(.06, .05, 12).translate(lx, ly + .145, lz), rod([lx, ly + .17, lz], [lx, ly + .24, lz], .012));
      add('red', new THREE.CircleGeometry(.06, 24).rotateY(-PI / 2).translate(lx - .082, ly, lz)); add('brass', new THREE.TorusGeometry(.064, .01, 8, 24).rotateY(PI / 2).translate(lx - .083, ly, lz));
      lamps.push({ k: 'tail', p: V(lx - .1, ly, lz), d: V(-1, 0, 0) });
      const mxp = -(HL + PR); add('red', new THREE.CircleGeometry(.045, 20).rotateY(-PI / 2).translate(mxp - .004, FLOOR - .2, zs * (HW - .45))); lamps.push({ k: 'mark', p: V(mxp - .05, FLOOR - .2, zs * (HW - .45)), d: V(-1, 0, 0) }); } }
  for (const k in parts) { const m = G.mesh(G.merge(parts[k]), K[k]); m.name = 'xp_' + k; if (k === 'drum' || k === 'red' || k === 'lamp' || k === 'clere' || k === 'door' || k === 'glass') m.castShadow = false; group.add(m); }
  const xF = HL + PLAT + CPL, rearMost = obs ? HL + PR + .23 : xF;   // observation car: rear-most point is the rear face of the drum sign
  return { group, axles, lamps, dims: { xa: TRKX, xb: -TRKX, xF, xR: obs ? -(HL + PR) : -xF, rearMost, L: xF + rearMost, floor: FLOOR, platform: obs ? V(-(HL + PR / 2), FLOOR, 0) : null } };
}

// ── Headlight cone in the night air (additive, soft edges, moving dust); child of the engine, placed at the lens ──
function headBeam(ctx, { len = 26, r0 = .2, r1 = 3.4 } = {}) {
  const U = { k: { value: 0 }, len: { value: len }, col: { value: new THREE.Color(1, .82, .55) }, time: ctx.U.time };
  const geo = new THREE.CylinderGeometry(r0, r1, len, 40, 1, true).translate(0, -len / 2, 0).rotateZ(PI / 2);
  const mesh = new THREE.Mesh(geo, additive(new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN, vV, vW; varying float vX; void main(){ vX = position.x; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float k, len, time; uniform vec3 col; varying vec3 vN, vV, vW; varying float vX;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float u = clamp(vX / len, 0., 1.), face = pow(abs(dot(normalize(vN), normalize(vV))), 2.2), along = pow(1. - u, 1.6) * smoothstep(0., .03, u);
        float dust = .7 + .5 * n(vec2(vW.x * 1.7 + vW.z * 1.3, vW.y * 1.1 - time * .3)); gl_FragColor = vec4(col * k * face * along * dust, 1.); }` })));
  mesh.renderOrder = 4; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; mesh.name = 'xp_beam';
  return { mesh, U };
}

// ═══ BUILD ═══
// build(ctx, { n = 4, parent }) → { group, set, length, anchors, vehicles, show, frame, loco, cab, engine, tender, coaches, obs, fx, dims }
//   n = number of ordinary coaches between the tender and the observation car. group is added to o.parent (default ctx.scene) and must stay at the identity transform,
//   because vehicles are placed in WORLD coordinates along the path.
// X.set({ s, path, t = 0, v = 0, smoke = 1, burst = null, burstAt = null, cocks = 0, night, lamps, headlight })
//   s = arc position (m) of the LOCOMOTIVE FRONT (pilot tip) on the path. path(s) → { p: Vector3 rail head on the axis, dir: unit travel direction, up?: Vector3 }.
//   Every vehicle sits on the path by its two bogie points (heading, pitch and curvature follow), the couplers are closed by iteration and the wheels turn with s.
//   t = time in seconds (drives the fire flicker and the puff timing). v = train speed (m/s): the smoke trails back by it (a pure function of the call, no state).
//   smoke = stack plume density 0…1+. burst = time (s, same clock as t) at which a big puff starts (about 1 s of emission, gone about 4 s later); burstAt = fixed world point to emit
//   the puff from instead of the stack. cocks = cylinder-cock steam 0…1.
//   night, lamps, headlight = light state; they default to ctx.U.night.value, ctx.U.lamps.value and max(lamps, .35 * night). Windows, interiors, lamps and headlight follow them.
// X.length = pilot tip → rear-most point of the observation car (m, straight track). The tail's arc position is about s - length.
// X.show(on) toggles the whole train including the world-space effects (smoke, glows). X.frame(name) → { X, Y, Z, O } (world basis and origin from the last set).
// X.anchors (world positions, from the last set()): cabStep() = top centre of the upper cab step on the right side (+Z when heading +X), where a person can stand;
//   grabIron(u = .5) = point on the vertical brass grab iron at the cab rear on that side (u 0 = bottom, y 1.9 … 1 = top, y 3.3); headlight() = lens centre; stack() = stack top;
//   obsPlatform() = centre of the observation car's rear platform floor; tail() = rear-most point; frame(name) → { X, Y, Z, O } for 'engine' | 'tender' | 'coach0…' | 'obs'.
export async function build(ctx, o = {}) {
  const n = o.n ?? 4, group = new THREE.Group(); group.name = 'express'; (o.parent || ctx.scene).add(group);
  const X = mx(ctx), LMM = LM(ctx), K = coachMats(ctx);
  // ── locomotive: loco.js with a crimson/black/brass livery, split into engine and tender ──
  const Lo = await LOCO.build(ctx, { seeThrough: true });
  const liv = (k, x, y, z, t, orig) => {
    const cp = cabPart(k, x, y, z); if (cp === 'drop') return null; if (cp === 'liner') return X.cabWall;
    if (k === 'blue') { if (t || x < -1.215) return X.crimson; if (Math.abs(x - LC.XT) < .46 && y > LC.AY + .45 && Math.abs(z) < .46) return X.brass; return X.boiler; }
    if (k === 'sand') return X.brass;
    if (k === 'refl') return X.refl;
    return orig; };
  const remap = (m, p, kind) => { if (m === LMM.blue) return kind === 'wheel' ? X.wheel : X.crimson; if (m === LMM.sand) return X.brass; if (kind === 'headlightLens') return X.lens; if (kind === 'headlightReflector') return X.refl; return m; };
  const { engine, tender } = splitLoco(ctx, Lo, { liv, remap, tyre: p => p === 'e' ? X.tyre : null });
  // cab interior (props/cab.js, same frame): crimson walls, fire and lamp. The loco roof stays; the cab.js roof and fall plate are off and the lettering plate is hidden
  const cab = await CAB.build(ctx, { roof: false, fireShadow: false, fallPlate: false });
  cab.group.traverse(m => { if (m.name === 'cab_blue' || m.name === 'cab_sandPlate') m.visible = false; });
  const fireL = cab.group.getObjectByName('cab_fireLight'), lampL = cab.group.getObjectByName('cab_lampLight'); fireL.distance = 2.2; lampL.distance = 2.0; engine.add(cab.group);   // the light stays in the cab (no shadows: it would light the tender through the walls)
  // cream lining: tender side panels and cab side panels
  { const lin = [], ln = (w, h, x, y, z) => lin.push(G.rbox(w, h, .008, .003).translate(x, y, z)), box = (x0, x1, y0, y1, z) => { ln(x1 - x0, .022, (x0 + x1) / 2, y0, z); ln(x1 - x0, .022, (x0 + x1) / 2, y1, z); ln(.022, y1 - y0, x0, (y0 + y1) / 2, z); ln(.022, y1 - y0, x1, (y0 + y1) / 2, z); };
    for (const s of SS) box(LC.T0 - LC.TA + .3, LC.T0 + LC.TA - .3, 1.44, 2.2, s * (LC.TB + .004));
    const tl = G.mesh(G.merge(lin), X.cream); tl.name = 'xp_lining_t'; tender.add(tl); lin.length = 0;
    for (const s of SS) for (const xc of [-1.86, -2.99]) box(xc - .42, xc + .42, 2.065 - .2, 2.065 + .2, s * (LC.CABW + .046));
    const cl = G.mesh(G.merge(lin), X.cream); cl.name = 'xp_lining_e'; engine.add(cl); }
  // headlight: spot light on the track ahead, glow halo, light cone in the air
  const spot = new THREE.SpotLight(new THREE.Color(1, .86, .64), 0, 75, .34, .7, 1.3); spot.position.set(4.42, LC.HY, 0); spot.target.position.set(30, .3, 0); spot.castShadow = false; engine.add(spot, spot.target);
  const beam = headBeam(ctx); beam.mesh.position.set(4.34, LC.HY, 0); engine.add(beam.mesh);
  const hGlow = glowSprite(ctx, { col: [1, .86, .62], size: 1.3, push: .45, cone: 1.6 });
  group.add(engine, tender);
  // ── coaches and the observation car ──
  const proto = buildCoach(ctx), obsC = buildCoach(ctx, { obs: true }), coaches = [];
  for (let i = 0; i < n; i++) { const g = i === 0 ? proto.group : proto.group.clone(true); g.name = 'xp_coach' + i; group.add(g); const ax = []; g.traverse(q => { if (q.name === 'axle') ax.push(q); }); coaches.push({ group: g, axles: ax, d: proto.dims }); }
  group.add(obsC.group);
  const tailGlows = obsC.lamps.map(l => ({ ...l, g: glowSprite(ctx, l.k === 'drum' ? { col: [1, .95, .85], size: .95, push: .3, cone: 1 } : { col: [1, .08, .05], size: l.k === 'tail' ? .62 : .4, push: .25, cone: 1.2 }) }));
  // ── smoke and steam (world-space plumes; positions and drift are set every frame) ──
  const SMK = { lit: [.66, .7, .84], dark: [.14, .15, .21] };
  const smoke = plume(ctx, { n: 46, life: 6.5, r0: .3, r1: 2.9, spread: .32, wind: [.25, .12, .15], ...SMK, dens: .62, back: 1.3, seed: 7 });
  const puff = plume(ctx, { n: 56, life: 3.4, r0: .7, r1: 4.4, spread: 1.1, wind: [.2, .35, .1], ...SMK, dens: .95, back: 1.3, seed: 11, grow: -1, from: 0 });
  const cockFx = SS.map((s, i) => plume(ctx, { n: 18, life: 1.6, r0: .1, r1: 1.1, spread: .18, wind: [0, .5, 0], lit: [1.2, 1.22, 1.32], dark: [.42, .45, .55], dens: 0, back: 1.6, seed: 31 + i }));
  const fx = [smoke.mesh, puff.mesh, ...cockFx.map(c => c.mesh), hGlow.mesh, ...tailGlows.map(l => l.g.mesh)];
  // ── vehicles and total length ──
  const D_CO = proto.dims, D_OBS = obsC.dims, vehicles = [{ name: 'engine', group: engine, d: D_ENG }, { name: 'tender', group: tender, d: D_TEN }, ...coaches.map((c, i) => ({ name: 'coach' + i, group: c.group, d: D_CO })), { name: 'obs', group: obsC.group, d: D_OBS }];
  const length = (LC.FRONT - LC.REAR) + n * D_CO.L + D_OBS.xF + D_OBS.rearMost;
  const frames = {}; let last = { s: 0, t: 0 };
  const wl = (g, p) => g.localToWorld(V(...p));
  function set({ s = 0, path, t = 0, v = 0, smoke: sk = 1, burst = null, burstAt = null, cocks = 0, night = null, lamps = null, headlight = null } = {}) {
    if (!path) return; last = { s, t };
    const ng = night ?? ctx.U.night.value, lp = lamps ?? ctx.U.lamps.value, hl = headlight ?? Math.max(lp, .35 * ng);
    // place: the engine by pilot truck and driver centre, then every vehicle by its bogies, with the coupler closed onto the vehicle ahead
    const sA = s - (LC.FRONT - LC.PILC); frames.engine = fit(path, engine, sA, D_ENG.xa, D_ENG.xb);
    let tgt = frames.engine.O.clone().addScaledVector(frames.engine.X, D_ENG.xR), sc = sA - (D_ENG.xa - D_ENG.xR);
    for (let i = 1; i < vehicles.length; i++) { const vh = vehicles[i], r = chain(path, vh.group, vh.d, tgt, sc); frames[vh.name] = r.f; tgt = r.rear; sc = r.sRear; }
    group.updateMatrixWorld(true);
    // wheels turn with s
    Lo.set({ wheel: s / LC.RD }); for (const c of coaches) for (const a of c.axles) a.rotation.z = -s / CO.RW; for (const a of obsC.axles) a.rotation.z = -s / CO.RW;
    const E = frames.engine, fw = E.X, up = E.Y;
    // headlight
    X.lens.color.setRGB(.9 + 15 * hl, .85 + 12.5 * hl, .7 + 8 * hl); X.refl.color.setRGB(.7 + 3.4 * hl, .64 + 2.7 * hl, .52 + 1.6 * hl);
    spot.intensity = 170 * hl * (.25 + .75 * ng); beam.U.k.value = .2 * hl * ng; hGlow.set(wl(engine, LC.LENS).addScaledVector(fw, .05), (.3 + 1.1 * ng) * hl, fw);
    // smoke: emitted at the stack and drifting back by the speed (exact for constant speed on straight track)
    const st = wl(engine, LC.STACK), drift = fw.clone().multiplyScalar(-v);
    smoke.set({ pos: st.toArray(), dir: up.clone().multiplyScalar(2.3).add(drift).toArray(), dens: .62 * sk });
    if (burst != null && t >= burst) { const a = t - burst, p0 = burstAt || st; puff.set({ pos: p0.toArray(), dir: up.clone().multiplyScalar(2.6).add(burstAt ? V(0, 0, 0) : drift).addScaledVector(fw, burstAt ? 1.5 : 0).toArray(), grow: a, from: a - 1.0, dens: .95 * Math.max(sk, .6) }); }
    else puff.set({ grow: -1, from: 0 });
    SS.forEach((sd, i) => { const p = wl(engine, [3.62, .72, sd * 1.02]), side = E.Z.clone().multiplyScalar(sd * 1.6); cockFx[i].set({ pos: p.toArray(), dir: side.addScaledVector(fw, .7).add(drift).addScaledVector(up, .25).toArray(), dens: .55 * cocks }); });
    // interiors and lamps (all coaches share the materials)
    const g = ng; K.liner.emissiveIntensity = 1.05 * g; K.ceil.emissiveIntensity = 1.5 * g; K.seat.emissiveIntensity = .55 * g; K.clere.emissiveIntensity = 3.2 * g; K.door.emissiveIntensity = 1.5 * g;
    K.lamp.color.setRGB(.9 + 9 * g, .85 + 6.6 * g, .7 + 3.4 * g); K.red.emissiveIntensity = .4 + 7 * lp; K.drum.emissiveIntensity = 1.25 * lp; X.cabWall.emissiveIntensity = .5 * ng;
    for (const l of tailGlows) { const p = obsC.group.localToWorld(l.p.clone()), d = frames.obs.X.clone().negate(); l.g.set(p, (l.k === 'drum' ? .28 : l.k === 'tail' ? 1.5 : 1.0) * lp * (.3 + .7 * ng), d); }
    // cab: the fire flickers (pure function of t), the lamp follows the night level
    const fl = .82 + .1 * Math.sin(t * 13.7) + .06 * Math.sin(t * 7.3 + 1.3) + .04 * Math.sin(t * 23.1 + .4); cab.set({ fire: clamp(fl), lamp: ng }); fireL.intensity *= 1 + 1.6 * ng; lampL.intensity *= 1 + .8 * ng;
    if (!vis) for (const m of fx) m.visible = false;
  }
  const anchors = {
    cabStep: () => wl(engine, LC.STEP), grabIron: (u = .5) => wl(engine, [LC.GRAB[0], LC.GRAB[1] + (LC.GRAB[2] - LC.GRAB[1]) * u, LC.GRAB[3]]),
    headlight: () => wl(engine, LC.LENS), stack: () => wl(engine, LC.STACK), obsPlatform: () => obsC.group.localToWorld(D_OBS.platform.clone()),
    tail: () => obsC.group.localToWorld(V(-D_OBS.rearMost, CO.FLOOR, 0)), frame: name => frames[name] };
  let vis = true; function show(on) { vis = !!on; group.visible = vis; for (const m of fx) m.visible = vis; }
  return { group, set, length, anchors, vehicles, show, frame: anchors.frame, loco: Lo, cab, engine, tender, coaches, obs: obsC, fx: { smoke, puff, cocks: cockFx, spot, beam, glow: hGlow },
    dims: { front: LC.FRONT, locoLen: LC.FRONT - LC.REAR, coachLen: D_CO.L, obsLen: D_OBS.xF + D_OBS.rearMost, n, width: CO.BW, coachRoof: CO.WALLT + .62 } };
}

// Demo entry point: delegates to a separate demo script that is not included in this kit (the import below fails unless you provide that file).
export async function demo(ctx) { return (await import('../film.js')).build(ctx); }
