// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/atrium_kit.js: building kit of sets/atrium.js (headquarters atrium and lobby dressing).
// Exports: bbox (bevelled box), revolve (lathe around Y), cylG, tubeG, frustum, blobG (foliage clump), Soup (collects many parts into one mesh per material: vertex colours,
// UVs from world coordinates), texPair (procedural colour + normal maps), pnoise / pfbm (periodic noise), leafGeo (stylised 3D leaf), Leaves (instanced leaves with a colour
// per instance and a gentle sway), leafMaterial(U), fitText, small math helpers (V, M, C, mixc, tone, clamp, sst, lerp, hash, TAU, PLANE).
// Everything is a pure function of its input (hash / seeded rng), no Math.random or Date.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _p = V(), _s = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _a = V(), _b = V(), _c = V(), _n3 = new THREE.Matrix3();
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, zParam = 1) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, zParam));
export const C = h => new THREE.Color(h);
export const mixc = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
export const tone = (h, r, amt = .08) => new THREE.Color(h).multiplyScalar(1 + (r() - .5) * 2 * amt);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

// ── geometry ───────────────────────────────────────────────────────────────
const GC = new Map();
// box w x h x d (centred at the origin) bevelled by b on every edge; flat normals, the edge catches the light
export function bbox(w, h, d, b = .02) {
  b = Math.min(b, w * .45, h * .45, d * .45);
  const key = `b${w.toFixed(4)},${h.toFixed(4)},${d.toFixed(4)},${b.toFixed(4)}`; if (GC.has(key)) return GC.get(key);
  let g;
  if (b < 1e-4) g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  else {
    const P = [], N = [], x = w / 2, y = h / 2, z = d / 2, xi = x - b, yi = y - b, zi = z - b;
    const poly = pts => {
      const a = pts[0], q = pts[1], c = pts[2];
      let nx = (q[1] - a[1]) * (c[2] - a[2]) - (q[2] - a[2]) * (c[1] - a[1]), ny = (q[2] - a[2]) * (c[0] - a[0]) - (q[0] - a[0]) * (c[2] - a[2]), nz = (q[0] - a[0]) * (c[1] - a[1]) - (q[1] - a[1]) * (c[0] - a[0]);
      let cx = 0, cy = 0, cz = 0; for (const p of pts) { cx += p[0]; cy += p[1]; cz += p[2]; }
      if (nx * cx + ny * cy + nz * cz < 0) { pts = pts.slice().reverse(); nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { P.push(p[0], p[1], p[2]); N.push(nx, ny, nz); }
    };
    for (const s of [-1, 1]) {
      poly([[s * x, -yi, -zi], [s * x, yi, -zi], [s * x, yi, zi], [s * x, -yi, zi]]);
      poly([[-xi, s * y, -zi], [xi, s * y, -zi], [xi, s * y, zi], [-xi, s * y, zi]]);
      poly([[-xi, -yi, s * z], [xi, -yi, s * z], [xi, yi, s * z], [-xi, yi, s * z]]);
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      poly([[-xi, s * y, t * zi], [xi, s * y, t * zi], [xi, s * yi, t * z], [-xi, s * yi, t * z]]);
      poly([[s * x, -yi, t * zi], [s * x, yi, t * zi], [s * xi, yi, t * z], [s * xi, -yi, t * z]]);
      poly([[s * x, t * yi, -zi], [s * x, t * yi, zi], [s * xi, t * y, zi], [s * xi, t * y, -zi]]);
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (const u of [-1, 1]) poly([[s * x, t * yi, u * zi], [s * xi, t * y, u * zi], [s * xi, t * yi, u * z]]);
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  }
  GC.set(key, g); return g;
}
// lathe around the Y axis from a profile [[r, y], ...]; smooth = averaged normals (round), else sharp profile edges
export function revolve(prof, seg = 24, smooth = false) {
  const key = 'r' + seg + (smooth ? 's' : 'f') + prof.map(p => p[0].toFixed(3) + ':' + p[1].toFixed(3)).join(','); if (GC.has(key)) return GC.get(key);
  const n = prof.length, sn = [];
  for (let i = 0; i < n - 1; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
  const pn = prof.map((_, i) => { const a = sn[Math.max(0, i - 1)], b = sn[Math.min(n - 2, i)], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  const P = [], N = [], UV = [];
  for (let i = 0; i < n - 1; i++) {
    const n0 = smooth ? pn[i] : sn[i], n1 = smooth ? pn[i + 1] : sn[i];
    for (let j = 0; j < seg; j++) {
      const a0 = j / seg * TAU, a1 = (j + 1) / seg * TAU;
      for (const [k, a, nn, u] of [[i, a0, n0, j], [i, a1, n0, j + 1], [i + 1, a1, n1, j + 1], [i, a0, n0, j], [i + 1, a1, n1, j + 1], [i + 1, a0, n1, j]]) {
        const r = prof[k][0], s = Math.sin(a), c = Math.cos(a); P.push(r * s, prof[k][1], r * c); N.push(nn[0] * s, nn[1], nn[0] * c); UV.push(u / seg, k / (n - 1));
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  GC.set(key, g); return g;
}
// cylinder (Y axis, centred at the origin) bevelled by b
export const cylG = (r, len, seg = 20, b = 0) => revolve(b > 0 ? [[0, -len / 2], [r - b, -len / 2], [r, -len / 2 + b], [r, len / 2 - b], [r - b, len / 2], [0, len / 2]] : [[0, -len / 2], [r, -len / 2], [r, len / 2], [0, len / 2]], seg);
// tube (hollow cylinder) along Y
export const tubeG = (r0, r1, len, seg = 24) => revolve([[r0, -len / 2], [r1, -len / 2], [r1, len / 2], [r0, len / 2], [r0, -len / 2]], seg);
export const PLANE = new THREE.PlaneGeometry(1, 1);
// frustum (bottom w0 x d0, top w1 x d1), height h from y = 0
export function frustum(w0, d0, w1, d1, h, ox = 0, oz = 0) {
  const b = [[-w0 / 2, 0, -d0 / 2], [w0 / 2, 0, -d0 / 2], [w0 / 2, 0, d0 / 2], [-w0 / 2, 0, d0 / 2]], t = [[ox - w1 / 2, h, oz - d1 / 2], [ox + w1 / 2, h, oz - d1 / 2], [ox + w1 / 2, h, oz + d1 / 2], [ox - w1 / 2, h, oz + d1 / 2]];
  const P = [], N = [], cx = ox / 2, cy = h / 2, cz = oz / 2;
  const poly = pts => {
    const a = pts[0], q = pts[1], c = pts[2];
    let nx = (q[1] - a[1]) * (c[2] - a[2]) - (q[2] - a[2]) * (c[1] - a[1]), ny = (q[2] - a[2]) * (c[0] - a[0]) - (q[0] - a[0]) * (c[2] - a[2]), nz = (q[0] - a[0]) * (c[1] - a[1]) - (q[1] - a[1]) * (c[0] - a[0]);
    let mx = 0, my = 0, mz = 0; for (const p of pts) { mx += p[0] / pts.length; my += p[1] / pts.length; mz += p[2] / pts.length; }
    if (nx * (mx - cx) + ny * (my - cy) + nz * (mz - cz) < 0) { pts = pts.slice().reverse(); nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1;
    for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { P.push(...p); N.push(nx / l, ny / l, nz / l); }
  };
  poly(b); poly(t); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; poly([b[i], b[j], t[j], t[i]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
// foliage clump: noisy icosahedron, normals halfway to the radial direction (a round stylised volume)
export function blobG(r, seed, detail = 2, rough = .22, sm = .55) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + rough * (hash(v.x * 3.1 + seed, v.y * 2.7 + v.z * 1.9) - .5) * 2 + .08 * Math.sin(v.x * 7 + seed) * Math.cos(v.z * 6 + v.y * 5); v.multiplyScalar(r * k); v.y *= .82; p.setXYZ(i, v.x, v.y, v.z); }
  const m = g.index ? g.toNonIndexed() : g; m.computeVertexNormals();
  const pp = m.attributes.position, nn = m.attributes.normal;
  for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i).normalize(); _a.fromBufferAttribute(nn, i).lerp(v, sm).normalize(); nn.setXYZ(i, _a.x, _a.y, _a.z); }
  return m;
}

// ── part collector ───────────────────────────────────────────────────────────
// tile > 0: UVs from world coordinates (projected along the triangle normal, a tile of `tile` metres)
export class Soup {
  constructor(tile = 0) { this.P = []; this.N = []; this.C = []; this.U = []; this.tile = tile; this.n = 0; }
  add(g, m, c, uvr = null) {
    const P = g.attributes.position, Nn = g.attributes.normal, UVa = g.attributes.uv, I = g.index, n = I ? I.count : P.count, p0 = this.P.length / 3;
    _n3.getNormalMatrix(m);
    for (let i = 0; i < n; i++) {
      const k = I ? I.getX(i) : i;
      _a.fromBufferAttribute(P, k).applyMatrix4(m); _b.fromBufferAttribute(Nn, k).applyMatrix3(_n3).normalize();
      this.P.push(_a.x, _a.y, _a.z); this.N.push(_b.x, _b.y, _b.z); this.C.push(c.r, c.g, c.b);
      if (UVa && (uvr || !this.tile)) { const u = UVa.getX(k), v = UVa.getY(k); this.U.push(uvr ? uvr[0] + u * (uvr[2] - uvr[0]) : u, uvr ? uvr[1] + v * (uvr[3] - uvr[1]) : v); } else this.U.push(0, 0);
    }
    if (this.tile && !uvr) for (let t = p0; t < p0 + n; t += 3) this._wuv(t);
    this.n++; return this;
  }
  _wuv(t) {
    const P = this.P, i = t * 3;
    _b.set(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]); _c.set(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]);
    const n = _b.cross(_c), ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), k = 1 / this.tile;
    for (let j = 0; j < 3; j++) {
      const x = P[i + j * 3], y = P[i + j * 3 + 1], z = P[i + j * 3 + 2]; let u, v;
      if (ax >= ay && ax >= az) { u = -z * Math.sign(n.x); v = y; } else if (az >= ay) { u = x * Math.sign(n.z); v = y; } else { u = x; v = -z * Math.sign(n.y); }
      this.U[(t + j) * 2] = u * k; this.U[(t + j) * 2 + 1] = v * k;
    }
  }
  // box with the centre of its base at (x, y, z), rotated about Y by ry
  box(x, y, z, w, h, d, c, b = .015, ry = 0, rx = 0, rz = 0) { return this.add(bbox(w, h, d, b), M(x, y + h / 2, z, rx, ry, rz), c); }
  // box centred at (x, y, z)
  boxc(x, y, z, w, h, d, c, b = .015, ry = 0, rx = 0, rz = 0) { return this.add(bbox(w, h, d, b), M(x, y, z, rx, ry, rz), c); }
  // rod between points a, b (Vector3): round section of radius w (seg > 0) or square w x w
  rod(a, b, w, c, seg = 8) {
    const d = V().subVectors(b, a), len = d.length(); if (len < 1e-5) return this;
    _q.setFromUnitVectors(V(0, 1, 0), d.normalize()); const m = new THREE.Matrix4().compose(V().addVectors(a, b).multiplyScalar(.5), _q, V(1, len, 1));
    return this.add(seg ? cylG(w, 1, seg) : bbox(w, 1, w, 0), m, c);
  }
  mesh(mat, { cast = true, recv = true, name = '' } = {}) {
    if (!this.P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    g.computeBoundingSphere(); const o = new THREE.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = recv; o.name = name; return o;
  }
}

// ── leaves ────────────────────────────────────────────────────────────────────
// leaf in the XY plane: base at the origin, tip at +Y (length 1), normal +Z; folded along the midrib and slightly arched (a stylised 3D leaf)
export function leafGeo(kind = 'broad') {
  const key = 'leaf_' + kind; if (GC.has(key)) return GC.get(key);
  const W = { broad: .36, round: .62, blade: .09, heart: .5, frond: .2, long: .2 }[kind] || .3, NL = { broad: 6, long: 5, blade: 4, heart: 4, round: 4 }[kind] || 5, P = [], N = [];
  // outline: half width w(v) along the length v in [0, 1]
  const hw = v => kind === 'round' ? Math.sin(Math.PI * Math.pow(v, .8)) * W * .5 : kind === 'heart' ? Math.sin(Math.PI * Math.pow(v, .62)) * W * .5 * (1 - v * .25) : kind === 'blade' ? (1 - v) * W * .5 + .004 : Math.sin(Math.PI * Math.pow(v, .72)) * W * .5;
  const pt = (s, v) => { const w = hw(v) * s, fold = Math.abs(s) * hw(v) * (kind === 'blade' ? .2 : .55), arc = -v * v * (kind === 'blade' ? .35 : .18); return [w, v, -fold * 1.0 + arc]; };
  for (let i = 0; i < NL; i++) { const v0 = i / NL, v1 = (i + 1) / NL;
    for (const s of [-1, 1]) { const a = pt(0, v0), b = pt(s, v0), c = pt(s, v1), d = pt(0, v1); const quad = s > 0 ? [a, b, c, a, c, d] : [a, d, c, a, c, b]; for (const p of quad) P.push(...p); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  // normals halfway to +Z (soft leaf shading as in stylised games)
  const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) { _a.fromBufferAttribute(nn, i); if (_a.z < 0) _a.negate(); _a.lerp(V(0, 0, 1), .35).normalize(); nn.setXYZ(i, _a.x, _a.y, _a.z); }
  GC.set(key, g); return g;
}
// leaf collector: add(kind, x, y, z, yaw, elev, roll, length, width factor, colour, sway 0-1) -> meshes() = one InstancedMesh per leaf kind.
// yaw = direction of the tip in the xz plane (0 = +Z), elev = tilt of the tip above horizontal (rad), roll = turn about the midrib
const _qy = new THREE.Quaternion(), _qx = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _Y = V(0, 1, 0), _X = V(1, 0, 0);
export class Leaves {
  constructor() { this.L = {}; this.count = 0; }
  add(kind, x, y, z, yaw, elev, roll, len, wk, col, sway = 0) { (this.L[kind] || (this.L[kind] = [])).push([x, y, z, yaw, elev, roll, len, wk, col, sway]); this.count++; return this; }
  meshes(mat) {
    const out = [], m4 = new THREE.Matrix4();
    for (const [kind, arr] of Object.entries(this.L)) {
      const im = new THREE.InstancedMesh(leafGeo(kind), mat, arr.length), sw = new Float32Array(arr.length);
      arr.forEach(([x, y, z, yaw, elev, roll, len, wk, col, s], i) => {
        _qy.setFromAxisAngle(_Y, yaw); _qx.setFromAxisAngle(_X, Math.PI / 2 - elev); _qr.setFromAxisAngle(_Y, roll); _q.copy(_qy).multiply(_qx).multiply(_qr);
        m4.compose(_p.set(x, y, z), _q, _s.set(len * wk, len, len)); im.setMatrixAt(i, m4); im.setColorAt(i, this.sat ? col.clone().offsetHSL(0, this.sat, 0) : col); sw[i] = s; });
      im.geometry = im.geometry.clone(); im.geometry.setAttribute('aSway', new THREE.InstancedBufferAttribute(sw, 1));
      im.castShadow = true; im.receiveShadow = true; im.name = 'leaves_' + kind; im.computeBoundingSphere(); out.push(im);
    }
    return out;
  }
}
// leaf material: double-sided, matte; vertices sway gently (air conditioning), amplitude from the aSway attribute; a pure function of U.time
export function leafMaterial(U, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .72, metalness: 0, side: THREE.DoubleSide, ...o });
  m.onBeforeCompile = s => {
    s.uniforms.uTime = U.time;
    s.vertexShader = 'uniform float uTime;\nattribute float aSway;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
	vec3 ip = instanceMatrix[3].xyz;
	float sw = sin(uTime * 1.15 + ip.x * .8 + ip.z * .6 + ip.y * .3) * .6 + sin(uTime * 1.9 + ip.y * 1.7 + ip.x * .4) * .4;
	mvPosition.xz += aSway * sw * vec2(.03, .022);
#endif
	mvPosition = modelViewMatrix * mvPosition;
	gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'atriumLeaf';
  return m;
}

// ── procedural textures ───────────────────────────────────────────────────────
// fn(u, v) -> [height 0-1, r, g, b] (sRGB 0-255); returns { map, normalMap } (seamless if fn is periodic)
export function texPair(n, fn, strength = 2, aniso = 8) {
  const H = new Float32Array(n * n), cd = new Uint8ClampedArray(n * n * 4), nd = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = fn(x / n, y / n), i = y * n + x; H[i] = r[0]; cd[i * 4] = r[1]; cd[i * 4 + 1] = r[2]; cd[i * 4 + 2] = r[3]; cd[i * 4 + 3] = 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, l = H[y * n + (x + n - 1) % n], r = H[y * n + (x + 1) % n], u = H[((y + n - 1) % n) * n + x], d = H[((y + 1) % n) * n + x];
    const nx = (l - r) * strength, ny = (u - d) * strength, k = 1 / Math.hypot(nx, ny, 1);
    nd[i * 4] = (nx * k * .5 + .5) * 255; nd[i * 4 + 1] = (-ny * k * .5 + .5) * 255; nd[i * 4 + 2] = (k * .5 + .5) * 255; nd[i * 4 + 3] = 255;
  }
  const mk = (data, srgb) => { const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(cd, true), normalMap: mk(nd, false) };
}
// periodic value noise (period p cells) and fbm
export function pnoise(u, v, p, seed = 0) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(((a % p) + p) % p + seed * 17.3, ((b % p) + p) % p + seed * 5.1);
  return (h(xi, yi) * (1 - sx) + h(xi + 1, yi) * sx) * (1 - sy) + (h(xi, yi + 1) * (1 - sx) + h(xi + 1, yi + 1) * sx) * sy;
}
export const pfbm = (u, v, p, o = 4, seed = 0) => { let a = .5, s = 0, q = p; for (let i = 0; i < o; i++) { s += a * pnoise(u, v, q, seed + i); q *= 2; a *= .5; } return s / (1 - Math.pow(.5, o)); };
// text fitted to a width (measureText), returns the size used
export function fitText(g, text, x, y, maxW, size, font = 'CapFont', weight = '800', align = 'center', minSize = 6) {
  let s = size; g.font = `${weight} ${s}px ${font}`;
  while (g.measureText(text).width > maxW && s > minSize) { s -= 1; g.font = `${weight} ${s}px ${font}`; }
  g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x, y); return s;
}
