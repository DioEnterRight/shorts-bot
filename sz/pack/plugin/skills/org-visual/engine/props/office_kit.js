// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/office_kit.js: shared helpers of the office props (props/office*.js; sets/hq.js uses mat, rbox and cyl). Materials (no grading, matte, small highlights),
// procedural textures (leather grain, brushed aluminium, walnut, fabric weave, fluting), geometry: a slab from a rounded shape with bevelled edges, a pillow (superellipsoid),
// a sweep along a curve with a variable cross-section, a thick shell from a parametric grid, lathe, merge. UVs are in metres (one texture fits every part).
// Exports: mat(color, rough, o) (cached MeshStandardMaterial), rbox(w, h, d, m, x, y, z, r, parent) (rounded box anchored at its base), cyl(rt, rb, h, m, x, y, z, seg, parent),
//   font(weight, px), V3, mesh(g, m, parent, {cast, recv}), at(), rrect(), slab(), rslab(), pillow(), projUV(), sweep(), rrectPts(), curve3(), shellGrid(), lathe(), tg(), merged(),
//   grainNormal(), brushedNormal(), weaveNormal(), walnutTex(), flutedNormal(), leather(), metal(), fabric(), wood(), fitText(), plus rng, clamp, canvasTex, hash2 from core/util.js.
// Deterministic (seeded noise only). Fonts: 'CapFont' (the pack caption font, see sets/hq_kit.js capFont) with a Helvetica fallback.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, canvasTex, hash2, vnoise } from '../core/util.js';
export { mergeGeometries, mergeVertices, RoundedBoxGeometry };

// ── simple helpers (sets/hq.js uses them too) ─
const _mats = {};
export const mat = (c, r = .7, o = {}) => { const k = c + r + JSON.stringify(o); return _mats[k] || (_mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o })); };
export function rbox(w, h, d, m, x = 0, y = 0, z = 0, r = .012, parent) {   // rounded box anchored at its base; casts and receives shadows
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), o = new THREE.Mesh(g, m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o;
}
export function cyl(rt, rb, h, m, x, y, z, seg = 16, parent) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o; }

export const font = (w, px) => `${w} ${px}px CapFont, Helvetica, sans-serif`;
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function mesh(g, m, parent, { cast = true, recv = true } = {}) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; if (parent) parent.add(o); return o; }
export const at = (o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

// ── geometry ─────────────────────────────────────────────────────────────
// rounded rectangle (centre cx, cy) into a THREE.Shape or a Path (hole)
export function rrect(w, h, r, path = new THREE.Shape(), cx = 0, cy = 0) {
  r = Math.max(1e-5, Math.min(r, w / 2 - 1e-5, h / 2 - 1e-5)); const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2;
  path.moveTo(x0 + r, y0); path.lineTo(x1 - r, y0); path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false); path.lineTo(x1, y1 - r); path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  path.lineTo(x0 + r, y1); path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false); path.lineTo(x0, y0 + r); path.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false); return path;
}
// slab from a shape: the shape lies in the XZ plane (shape x -> X, shape y -> +Z), thickness H along Y (0 ... H); edges rounded by bev, the wall outline is exactly the shape
export function slab(shape, H, bev = .002, { seg = 2, curve = 8 } = {}) {
  const b = Math.max(0, Math.min(bev, H / 2 - 1e-5));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-5, H - 2 * b), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curve });
  g.rotateX(Math.PI / 2); g.translate(0, H - b, 0); return g;
}
// rounded box with smooth edges (a slab): w x h x d, anchored at its base
export const rslab = (w, h, d, r, bev = Math.min(.004, h / 3), o) => slab(rrect(w, d, r), h, bev, o);
// pillow: superellipsoid (e < 1 = boxier) with a bulge on top / bottom; centred at 0
export function pillow(w, h, d, { e = .3, ey = e, top = 0, bot = 0, ws = 40, hs = 24, front = 0 } = {}) {
  let g = new THREE.SphereGeometry(1, ws, hs); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
  const p = g.attributes.position, s = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  for (let i = 0; i < p.count; i++) {
    const fx = s(p.getX(i), e), fy = s(p.getY(i), ey), fz = s(p.getZ(i), e), k = (1 - fx * fx) * (1 - fz * fz), ky = (1 - fx * fx) * (1 - fy * fy);
    p.setXYZ(i, fx * w / 2, fy * h / 2 + (fy > 0 ? top * k * fy : bot * k * fy), fz * d / 2 + (fz < 0 ? -front * ky * -fz : 0));
  }
  g.computeVertexNormals(); projUV(g); return g;
}
// UVs by projection (metres): enough for isotropic textures (leather grain, fabric)
export function projUV(g, s = 1) { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); uv[i * 2] = (x + z * .62) * s; uv[i * 2 + 1] = (y + z * .47) * s; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
// sweep along a curve: rad(t) -> [rx, ry] (radii along the normal and binormal), wob(t, a) -> offset along the radius (wrinkles); analytic normals (no seam)
export function sweep(curve, n, rad, { radial = 14, caps = false, wob = null, closed = false, twist = 0, up = null, sq = 1 } = {}) {
  // up: a vector or a function t -> vector; the rx axis of the section points to its projection (otherwise parallel-transported frames). sq < 1 = boxier section
  const fr = curve.computeFrenetFrames(n, closed), pos = [], nor = [], uv = [], idx = [], P = new THREE.Vector3(), Np = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), L = curve.getLength();
  const pw = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  for (let i = 0; i <= n; i++) {
    const t = i / n; curve.getPointAt(closed ? t % 1 : t, P); const [rx, ry] = rad(t), k = Math.min(i, fr.normals.length - 1);
    if (up) { curve.getTangentAt(closed ? t % 1 : t, T); const u = typeof up === 'function' ? up(t) : up; N.copy(u).addScaledVector(T, -u.dot(T)); if (N.lengthSq() < 1e-8) N.copy(fr.normals[k]); N.normalize(); B.crossVectors(T, N); }
    else { N.copy(fr.normals[k]); B.copy(fr.binormals[k]); }
    for (let j = 0; j <= radial; j++) { const a = j / radial * Math.PI * 2 + twist, c = pw(Math.cos(a), sq), s = pw(Math.sin(a), sq), wv = wob ? wob(t, a) : 0, cn = pw(Math.cos(a), 2 - sq), sn = pw(Math.sin(a), 2 - sq);
      pos.push(P.x + (N.x * c * rx + B.x * s * ry) * (1 + wv), P.y + (N.y * c * rx + B.y * s * ry) * (1 + wv), P.z + (N.z * c * rx + B.z * s * ry) * (1 + wv));
      Np.set(N.x * cn * ry + B.x * sn * rx, N.y * cn * ry + B.y * sn * rx, N.z * cn * ry + B.z * sn * rx).normalize(); nor.push(Np.x, Np.y, Np.z); uv.push(t * L, j / radial * (rx + ry) * Math.PI); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = (i + 1) * (radial + 1) + j; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (caps) for (const [i, sgn] of [[0, -1], [n, 1]]) {   // flat caps at the ends
    const t = i / n; curve.getPointAt(t, P); const Tc = curve.getTangentAt(t).multiplyScalar(sgn), c0 = pos.length / 3; pos.push(P.x, P.y, P.z); nor.push(Tc.x, Tc.y, Tc.z); uv.push(0, 0);
    for (let j = 0; j <= radial; j++) { const q = (i * (radial + 1) + j) * 3; pos.push(pos[q], pos[q + 1], pos[q + 2]); nor.push(Tc.x, Tc.y, Tc.z); uv.push(0, 0); }
    for (let j = 0; j < radial; j++) sgn < 0 ? idx.push(c0, c0 + 2 + j, c0 + 1 + j) : idx.push(c0, c0 + 1 + j, c0 + 2 + j);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
// rounded rectangle as a closed curve in a plane (axes a, b) around the centre: points for curve3 (straight sides stay straight)
export function rrectPts(w, h, r, n = 6, map = (a, b) => [a, 0, b]) {
  const pts = [], cs = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI], [w / 2 - r, -h / 2 + r, Math.PI * 1.5]];
  for (const [cx, cy, a0] of cs) for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; pts.push(new THREE.Vector3(...map(cx + Math.cos(a) * r, cy + Math.sin(a) * r))); }
  return pts;
}
export const curve3 = (pts, closed = false, tension = .5) => new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new THREE.Vector3(...p)), closed, 'catmullrom', tension);
// thick shell from a parametric grid f(u, v, out) (mid surface), thickness thick (or a function (u, v)); the top side has the normal fu x fv
export function shellGrid(nu, nv, f, thick, { su = 1, sv = 1 } = {}) {
  const N = (nu + 1) * (nv + 1), M = new Float32Array(N * 3), Nn = new Float32Array(N * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, k = j * (nu + 1) + i; f(u, v, a); M[k * 3] = a.x; M[k * 3 + 1] = a.y; M[k * 3 + 2] = a.z;
    f(Math.min(1, u + e), v, b); f(Math.max(0, u - e), v, c); b.sub(c); f(u, Math.min(1, v + e), c); f(u, Math.max(0, v - e), d); c.sub(d); b.cross(c).normalize(); Nn[k * 3] = b.x; Nn[k * 3 + 1] = b.y; Nn[k * 3 + 2] = b.z;
  }
  const th = (i, j) => typeof thick === 'function' ? thick(i / nu, j / nv) : thick;
  const side = s => { const pos = new Float32Array(N * 3), uv = new Float32Array(N * 2);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * (nu + 1) + i, t = th(i, j) / 2 * s; for (let q = 0; q < 3; q++) pos[k * 3 + q] = M[k * 3 + q] + Nn[k * 3 + q] * t; uv[k * 2] = i / nu * su; uv[k * 2 + 1] = j / nv * sv; }
    const idx = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = j * (nu + 1) + i, B = A + 1, C = A + nu + 2, D = A + nu + 1; s > 0 ? idx.push(A, B, C, A, C, D) : idx.push(A, C, B, A, D, C); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const top = side(1), bot = side(-1), T = top.attributes.position.array, Bp = bot.attributes.position.array;
  const rim = [], ruv = [], ridx = [];   // rim band (sharp edges)
  const ring = []; for (let i = 0; i <= nu; i++) ring.push([i, 0]); for (let j = 1; j <= nv; j++) ring.push([nu, j]); for (let i = nu - 1; i >= 0; i--) ring.push([i, nv]); for (let j = nv - 1; j >= 1; j--) ring.push([0, j]);
  ring.forEach(([i, j], q) => { const k = (j * (nu + 1) + i) * 3; rim.push(T[k], T[k + 1], T[k + 2], Bp[k], Bp[k + 1], Bp[k + 2]); ruv.push(q * .01, 0, q * .01, .01); });
  const R = ring.length; for (let q = 0; q < R; q++) { const a0 = q * 2, a1 = ((q + 1) % R) * 2; ridx.push(a0, a0 + 1, a1, a1, a0 + 1, a1 + 1); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2)); rg.setIndex(ridx); rg.computeVertexNormals();
  return mergeGeometries([top, bot, rg]);
}
// lathe from a profile [[r, y], ...] (mug, pot, vase): LatheGeometry with UVs in metres
export function lathe(prof, seg = 40) { const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg); projUV(g); return g; }
// transformed copy of a geometry (to merge parts into one draw call)
export function tg(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, zParam = sx) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, zParam)); return g.clone().applyMatrix4(m);
}
export function merged(list, m, parent, o) { const gs = list.filter(Boolean).map(g => { const c = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(k)) c.deleteAttribute(k); if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; });
  return mesh(mergeGeometries(gs), m, parent, o); }

// ── procedural textures (deterministic) ────────────────────────────────
const _tex = {};
function dataTex(n, data, srgb, rep) { const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
function normalFromHeight(n, H, strength) {
  const nd = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, l = H[y * n + (x + n - 1) % n], r = H[y * n + (x + 1) % n], u = H[((y + n - 1) % n) * n + x], d = H[((y + 1) % n) * n + x];
    const nx = (l - r) * strength, ny = (u - d) * strength, k = 1 / Math.hypot(nx, ny, 1); nd[i * 4] = (nx * k * .5 + .5) * 255; nd[i * 4 + 1] = (-ny * k * .5 + .5) * 255; nd[i * 4 + 2] = (k * .5 + .5) * 255; nd[i * 4 + 3] = 255; }
  return nd;
}
// periodic Worley noise (F1, F2) on a K x K grid
function worley(n, K, seed) {
  const R = rng(seed), px = new Float32Array(K * K), py = new Float32Array(K * K); for (let i = 0; i < K * K; i++) { px[i] = R(); py[i] = R(); }
  const F = new Float32Array(n * n * 2);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * K, v = y / n * K, ci = Math.floor(u), cj = Math.floor(v); let f1 = 9, f2 = 9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = ((ci + di) % K + K) % K, jj = ((cj + dj) % K + K) % K, q = jj * K + ii, dx = ci + di + px[q] - u, dy = cj + dj + py[q] - v, dd = Math.hypot(dx, dy); if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd; }
    F[(y * n + x) * 2] = f1; F[(y * n + x) * 2 + 1] = f2; }
  return F;
}
// leather grain: rounded pebbles separated by creases + fine noise; normal map, rep repeats per metre
export function grainNormal(rep = 18, strength = 2.4) {
  const key = 'grain' + rep + strength; if (_tex[key]) return _tex[key];
  const n = 256, F = worley(n, 26, 7), H = new Float32Array(n * n), G = worley(n, 61, 9);
  for (let i = 0; i < n * n; i++) { const a = 1 - Math.exp(-(F[i * 2 + 1] - F[i * 2]) * 5.5), b = 1 - Math.exp(-(G[i * 2 + 1] - G[i * 2]) * 7); H[i] = a * .7 + b * .3; }
  return (_tex[key] = dataTex(n, normalFromHeight(n, H, strength), false, rep));
}
// brushed metal: fine streaks along U
export function brushedNormal(rep = 6, strength = 1.2) {
  const key = 'brush' + rep + strength; if (_tex[key]) return _tex[key];
  const n = 512, H = new Float32Array(n * n), R = rng(21), rowA = Float32Array.from({ length: n }, () => R()), rowB = Float32Array.from({ length: n * 4 }, () => R());
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = x / n * 4, c0 = Math.floor(c), f = c - c0, b = rowB[y * 4 + c0] * (1 - f) + rowB[y * 4 + (c0 + 1) % 4] * f; H[y * n + x] = rowA[y] * .6 + b * .4; }
  return (_tex[key] = dataTex(n, normalFromHeight(n, H, strength), false, rep));
}
// fabric (plain weave + fuzz): normal map
export function weaveNormal(rep = 30, strength = 1.6) {
  const key = 'weave' + rep + strength; if (_tex[key]) return _tex[key];
  const n = 256, H = new Float32Array(n * n), K = 32;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * K, v = y / n * K, cu = Math.floor(u), cv = Math.floor(v), over = (cu + cv) % 2 === 0;
    const a = Math.sin((u - cu) * Math.PI), b = Math.sin((v - cv) * Math.PI); H[y * n + x] = (over ? a * .55 + b * .2 : b * .55 + a * .2) + vnoise(x * .37, y * .37) * .25; }
  return (_tex[key] = dataTex(n, normalFromHeight(n, H, strength), false, rep));
}
// walnut: long wavy grain along X, pores, wide bands (boards); colour map 1 x 1 m
export function walnutTex(base = '#4a3326', { seed = 5, lite = 0 } = {}) {
  const key = 'walnut' + base + seed + lite; if (_tex[key]) return _tex[key];
  const t = canvasTex(1024, 1024, (g, W, H) => {
    const R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let b = 0; b < 7; b++) { const y = R() * H, h = 60 + R() * 180, l = R() < .5; g.fillStyle = l ? `rgba(150,105,70,${.05 + R() * .07 + lite})` : `rgba(20,10,5,${.06 + R() * .08})`; g.fillRect(0, y, W, h); g.fillRect(0, y - H, W, h); }
    for (let k = 0; k < 520; k++) { const y0 = R() * H, amp = 2 + R() * 9, per = W / (1 + Math.floor(R() * 4)), ph = R() * 6.28, dark = R() < .7, lw = .6 + R() * 2.2;
      g.strokeStyle = dark ? `rgba(18,9,4,${.08 + R() * .2})` : `rgba(170,125,85,${.05 + R() * .1})`; g.lineWidth = lw;
      for (const oy of [0, -H, H]) { if (y0 + oy < -20 || y0 + oy > H + 20) continue; g.beginPath(); for (let x = 0; x <= W; x += 8) { const y = y0 + oy + Math.sin(x / per * 6.2832 + ph) * amp + Math.sin(x / per * 12.566 + ph * 2) * amp * .3; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(12,6,2,${.12 + R() * .25})`; g.fillRect(R() * W, R() * H, 2 + R() * 7, 1); }
    // cathedral figure: a few nested arches (concentric grain) with low contrast
    for (let c = 0; c < 5; c++) { const cx = R() * W, cy = R() * H, len = 160 + R() * 260; for (let r = 0; r < 9; r++) { g.strokeStyle = `rgba(20,10,5,${.06 + R() * .06})`; g.lineWidth = 1.2; g.beginPath(); for (let s = -1; s <= 1.001; s += .05) { const x = cx + s * (len + r * 14), y = cy + (s * s) * (26 + r * 9) - r * 7; s > -1 ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }
  }, { repeat: true });
  return (_tex[key] = t);
}
// fluting of cabinet doors: normal map of vertical half cylinders, period 1/K
export function flutedNormal(K = 40, strength = 3) {
  const key = 'flute' + K + strength; if (_tex[key]) return _tex[key];
  const n = 256, H = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const f = (x / n * 8) % 1; H[y * n + x] = Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)); }
  const t = dataTex(n, normalFromHeight(n, H, strength), false, 1); t.repeat.set(K / 8, 1); return (_tex[key] = t);
}

// ── materials ─────────────────────────────────────────────────────────────
// leather (cognac, black): grain + a slight sheen (roughness .45-.55)
export function leather(color, { rough = .5, ns = .55, rep = 18, env = 1 } = {}) { return new THREE.MeshStandardMaterial({ color, roughness: rough, normalMap: grainNormal(rep), normalScale: new THREE.Vector2(ns, ns), envMapIntensity: env }); }
export function metal(color, { rough = .35, metal: mt = .9, brushed = false, rep = 6, ns = .25 } = {}) { const o = { color, roughness: rough, metalness: mt }; if (brushed) { o.normalMap = brushedNormal(rep); o.normalScale = new THREE.Vector2(ns, ns); } return new THREE.MeshStandardMaterial(o); }
export function fabric(color, { rough = .92, ns = .7, rep = 30 } = {}) { return new THREE.MeshStandardMaterial({ color, roughness: rough, normalMap: weaveNormal(rep), normalScale: new THREE.Vector2(ns, ns) }); }
export function wood(base, { rough = .48, seed = 5, rep = 1, lite = 0 } = {}) { const t = walnutTex(base, { seed, lite }).clone(); t.needsUpdate = true; t.repeat.set(rep, rep); return new THREE.MeshStandardMaterial({ map: t, roughness: rough }); }

// text in a box: shrinks the font until it fits the width
export function fitText(g, s, x, y, maxW, w = 700, px = 40, align = 'left') { let p = px; g.font = font(w, p); while (g.measureText(s).width > maxW && p > 6) { p -= 1; g.font = font(w, p); } g.textAlign = align; g.fillText(s, x, y); g.textAlign = 'left'; return p; }
export { rng, clamp, canvasTex, hash2 };
