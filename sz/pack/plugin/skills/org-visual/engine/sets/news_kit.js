// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/news_kit.js: building kit, layout and light states of the newspaper block (sets/news.js: street, newspaper building, press hall, newsroom).
// Units: metres, Y up, +X east, +Z south. All coordinates below are LOCAL to the block (sets/news.js moves the whole block to o.origin and turns it by o.rot).
// Layout (top view, north up):   z 12…16 north sidewalk · z 16…28 roadway along X (x −165…165) · z 28…32 south sidewalk
//   z 32…56 newspaper building x −26…26 (floors 0, 7, 11, 15, 19, roof 23): PRESS HALL on the ground floor (x −20…20, z 33…50, y 0…7, big windows to the street),
//   NEWSROOM on the first floor (x −24…24, z 33…54, y 7…11). North of the street: a park (x 18…62) and rows of houses; south: rows of houses beside the building.
// Exports: layout constants STREET, NEWS, PRESS, NEWSROOM, anchors ANCH, palette NEWS_PAL; light states news_day / news_eve / news_night (registered in
//   core/layout.js STATES at module load, post POST_NEWS, shadow SH_NEWS);
//   geometry: bbox (bevelled box), revolve (lathe), cyl, frustum, ribbon, blob (foliage clump), PLANE; Soup (collects many parts into one mesh per material,
//   colour per vertex, emission per channel); patchEm (emission channels: windows × U.night, lamps × U.lamps, module channels uK; interior bounce light uIn);
//   makeTextures (brick, stone, asphalt, paving, concrete floor, carpet, wood, grass, ceiling tiles, plaster); makeAtlas, fitText, greek (label atlas and text).
// Everything is a pure function of its inputs (seeded rng), no Math.random or Date.
import * as THREE from 'three';
import * as L from '../core/layout.js';

// ── layout of the block (local metres) ──────────────────────────────────────────
export const STREET = { z0: 12, z1: 32, walk: 4, x0: -400, x1: 400 };   // sidewalks z 12…16 and 28…32, roadway 16…28
export const NEWS = { x0: -26, x1: 26, z0: 32, z1: 56, floors: [0, 7, 11, 15, 19], roof: 23 };   // newspaper building; ground floor 7 m high (press hall)
export const PRESS = { x0: -20, x1: 20, z0: 33, z1: 50, y: 0, h: 7 };   // press hall
export const NEWSROOM = { x0: -24, x1: 24, z0: 33, z1: 54, y: 7, h: 4 };   // newsroom
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const ANCH = {
  newsSign: V3(0, NEWS.roof + 0.2, NEWS.z0 + 1.0),   // roof sign (reads from the north)
  press: V3(0, 0, 41.5),   // centre of the rotary press (cylinders along X); the folded papers leave at x ≈ −6 toward the street (−Z)
  headlineOut: V3(-6.5, 1.15, 36.2),   // where the headline sheet comes out onto the inspection desk
  journalist: V3(-7.2, 0, 37.0),   // a person behind the inspection desk
  frosted: { x: 14.0, y: NEWSROOM.y, z0: 44.0, z1: 48.0 },   // frosted glass of the meeting room in the newsroom (plane x = 14, faces −X)
  headlineWall: V3(-14.0, NEWSROOM.y + 1.6, 53.8),   // wall of pinned front pages in the newsroom (faces −Z)
  mapTable: V3(4.0, NEWSROOM.y, 45.0), mapW: 3.4, mapD: 2.3, mapH: 0.92,   // free floor in the newsroom for a map table (sets/map_table.js): centre on the floor, top along X
};
export const NEWS_PAL = {
  oak: '#c2a07a', oakLight: '#d4b690', oakDark: '#8a6a4a', walnut: '#5e3f2a', alu: '#b9bdc2', glass: '#9fc3c9', steel: '#2b2d31',
  plant: '#4c7a32', plantLight: '#7fae4a', pot: '#d8d2c6', amber: '#f2a93b', red: '#d6332b', paper: '#efe9dc', newsInk: '#1d1b19',
  brick: '#9b5a43', stoneNews: '#c9bba3', curb: '#b7b3aa', sidewalk: '#bdb6aa', accent: '#3fbf6a', accentDark: '#2f7d4a',
};

// ── light states (registered once). The block was made with the plain look below (no split toning, no far haze) and a 100 m shadow window. ──
//   news_day: day, sun from behind the newspaper building (backlight on the street side), lamps half on · news_eve: evening, low warm sun from the west,
//   lit windows, lamps on, the roof sign glows · news_night: night, cool moonlight, everything lit. Interiors take the same sky light (setState(name, true)).
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
export const POST_NEWS = { aoRad: .7, aoStr: .7, bloom: .28, rays: 0, thr: 3.0, fogH: .035, fogY: 0, fogMax: .93, sat: 1.52, contrast: .36, sharp: .4, expo: 1.0, split: 0, vig: 0, lift: 0, cs: 0, farL: 0, tint: [1.03, 1.0, .965] };
export const SH_NEWS = { half: 50, cx: 0, cz: 30, dist: 110, near: 10, far: 210, bias: -.00025, normalBias: .035 };
if (!L.STATES.news_day) Object.assign(L.STATES, {
  news_day: { sun: D(0.35, 0.58, -0.74), col: [1.0, 0.93, 0.80], I: 4.2, env: 0.9, fog: ['#a9c0de', 0.0020], night: 0.0, lamps: 0.4, sky: ['#2f66c8', '#9cc3ee', '#6e6a62'], clouds: 0.5,
    post: POST_NEWS, shadow: SH_NEWS, puppet: { key: [1.0, .96, .90], amb: [.80, .86, 1.0] }, label: 'newspaper block, day: sun from behind the newspaper building, backlight on the street side' },
  news_eve: { sun: D(-0.80, 0.16, 0.58), col: [1.0, 0.72, 0.62], I: 1.8, env: 0.6, fog: ['#b9a0b4', 0.0022], night: 0.75, lamps: 1.0, sky: ['#34478c', '#eaa8a4', '#4a4650'], clouds: 0.35,
    post: POST_NEWS, shadow: SH_NEWS, puppet: { key: [1.0, .88, .80], amb: [.76, .78, .98] }, label: 'newspaper block, evening: low warm sun from the west, lit windows and lamps, roof sign on' },
  news_night: { sun: D(-0.3, 0.55, -0.78), col: [0.55, 0.65, 1.0], I: 0.35, env: 0.22, fog: ['#27324a', 0.0025], night: 1.0, lamps: 1.0, sky: ['#0b1430', '#2a3a66', '#16161c'], clouds: 0.25,
    post: POST_NEWS, shadow: SH_NEWS, puppet: { key: [.86, .90, 1.0], amb: [.66, .72, .92] }, label: 'newspaper block, night: weak cool moonlight, all windows and lamps lit' },
});

export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _p = V(), _s = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _a = V(), _b = V(), _c = V(), _n3 = new THREE.Matrix3();
// matrix: position, rotation (Euler XYZ), scale
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, zParam = 1) => new THREE.Matrix4().compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, zParam));
export const C = h => new THREE.Color(h);
export const tone = (h, r, amt = .08) => new THREE.Color(h).multiplyScalar(1 + (r() - .5) * 2 * amt);
export const mixc = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

// emission channels (w of the vertex attribute): 0 constant, 1 × U.night (windows, street lamps), 2 × U.lamps (interior), 3 × uK.x (red alarm light), 4/5 blink A/B, 6 × uK.w (sign bulbs)
export const CH = { CONST: 0, NIGHT: 1, LAMPS: 2, RED: 3, BLA: 4, BLB: 5, SIGN: 6 };
export const E = (h, k = 1, ch = 1) => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k, ch]; };

// ── geometry ───────────────────────────────────────────────────────────────
const GC = new Map();
// box w × h × d with a bevel b on every edge (flat normals: the edge catches the light)
export function bbox(w, h, d, b = .02) {
  b = Math.min(b, w * .45, h * .45, d * .45);
  const key = `b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${b.toFixed(4)}`; if (GC.has(key)) return GC.get(key);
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
// solid of revolution around Y from a profile [[r, y], …] (from the bottom: centre → out → up → centre). smooth = normals averaged along the profile (tyre), else sharp profile edges.
// UV: u = angle / 2π, v = index of the profile point / (n − 1)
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
// cylinder (axis Y) with a bevel b on the edges
export const cyl = (r, len, seg = 20, b = 0) => revolve(b > 0 ? [[0, -len / 2], [r - b, -len / 2], [r, -len / 2 + b], [r, len / 2 - b], [r - b, len / 2], [0, len / 2]] : [[0, -len / 2], [r, -len / 2], [r, len / 2], [0, len / 2]], seg);
export const PLANE = new THREE.PlaneGeometry(1, 1);                       // unit plane (normal +Z), UV 0–1
// frustum (bottom w0 × d0, top w1 × d1 shifted by (ox, oz)), height h; flat faces (car cabin, small roof, hopper)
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
// ribbon (paper web, tape) along a polyline pts (Vector3), width w in the direction side (Vector3); v = length / vLen + v0
export function ribbon(pts, side, w, vLen = 1, v0 = 0) {
  const P = [], N = [], UV = []; let acc = v0 * vLen; const h = side.clone().normalize().multiplyScalar(w / 2);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), d = V().subVectors(b, a).normalize(), n = V().crossVectors(d, h).normalize();
    const va = acc / vLen, vb = (acc + len) / vLen; acc += len;
    const A0 = V().subVectors(a, h), A1 = V().addVectors(a, h), B0 = V().subVectors(b, h), B1 = V().addVectors(b, h);
    for (const [p, u, v] of [[A0, 0, va], [A1, 1, va], [B1, 1, vb], [A0, 0, va], [B1, 1, vb], [B0, 0, vb]]) { P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); UV.push(u, v); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); return g;
}
// low-poly foliage clump: an icosahedron deformed by noise, smooth normals (soft volume), vertex colour from a dark base to a light top
export function blob(r, seed, detail = 2, rough = .22) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + rough * (hash(v.x * 3.1 + seed, v.y * 2.7 + v.z * 1.9) - .5) * 2 + .08 * Math.sin(v.x * 7 + seed) * Math.cos(v.z * 6 + v.y * 5); v.multiplyScalar(r * k); v.y *= .82; p.setXYZ(i, v.x, v.y, v.z); }
  const m = g.index ? g.toNonIndexed() : g; m.computeVertexNormals();
  // softening: normals bent away from the centre (the rounded look of stylised trees)
  const pp = m.attributes.position, nn = m.attributes.normal;
  for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i).normalize(); _a.fromBufferAttribute(nn, i).lerp(v, .55).normalize(); nn.setXYZ(i, _a.x, _a.y, _a.z); }
  return m;
}

// ── part collector ───────────────────────────────────────────────────────────
// tile > 0: UV from world coordinates (projected along the triangle normal, one tile = `tile` metres) for textured materials
export class Soup {
  constructor(tile = 0) { this.P = []; this.N = []; this.C = []; this.U = []; this.E = []; this.tile = tile; this.e = false; this.n = 0; }
  add(g, m, c, e = null, uvr = null) {
    const P = g.attributes.position, Nn = g.attributes.normal, UVa = g.attributes.uv, I = g.index, n = I ? I.count : P.count, p0 = this.P.length / 3;
    _n3.getNormalMatrix(m); const ee = e || [0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const k = I ? I.getX(i) : i;
      _a.fromBufferAttribute(P, k).applyMatrix4(m); _b.fromBufferAttribute(Nn, k).applyMatrix3(_n3).normalize();
      this.P.push(_a.x, _a.y, _a.z); this.N.push(_b.x, _b.y, _b.z); this.C.push(c.r, c.g, c.b); this.E.push(ee[0], ee[1], ee[2], ee[3]);
      if (UVa && (uvr || !this.tile)) { const u = UVa.getX(k), v = UVa.getY(k); this.U.push(uvr ? uvr[0] + u * (uvr[2] - uvr[0]) : u, uvr ? uvr[1] + v * (uvr[3] - uvr[1]) : v); } else this.U.push(0, 0);
    }
    if (e) this.e = true;
    if (this.tile && !uvr) for (let t = p0; t < p0 + n; t += 3) this._wuv(t);
    this.n++; return this;
  }
  _wuv(t) {
    const P = this.P, i = t * 3;
    _a.set(P[i], P[i + 1], P[i + 2]); _b.set(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]); _c.set(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]);
    const n = _b.cross(_c), ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), k = 1 / this.tile;
    for (let j = 0; j < 3; j++) {
      const x = P[i + j * 3], y = P[i + j * 3 + 1], z = P[i + j * 3 + 2]; let u, v;
      if (ax >= ay && ax >= az) { u = -z * Math.sign(n.x); v = y; } else if (az >= ay) { u = x * Math.sign(n.z); v = y; } else { u = x; v = -z * Math.sign(n.y); }
      this.U[(t + j) * 2] = u * k; this.U[(t + j) * 2 + 1] = v * k;
    }
  }
  box(x, y, z, w, h, d, c, b = .02, e = null, ry = 0, rx = 0, rz = 0) { return this.add(bbox(w, h, d, b), M(x, y, z, rx, ry, rz), c, e); }
  // beam / rod between points a, b (Vector3) with a w × w section (round section when seg > 0: radius w)
  rod(a, b, w, c, seg = 8, e = null) {
    const d = V().subVectors(b, a), len = d.length(); if (len < 1e-5) return this;
    _q.setFromUnitVectors(V(0, 1, 0), d.normalize()); const m = new THREE.Matrix4().compose(V().addVectors(a, b).multiplyScalar(.5), _q, V(1, len, 1));
    return this.add(seg ? cyl(w, 1, seg) : bbox(w, 1, w, 0), m, c, e);
  }
  mesh(mat, { cast = true, recv = true, name = '' } = {}) {
    if (!this.P.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2));
    if (this.e) g.setAttribute('aEm', new THREE.Float32BufferAttribute(this.E, 4));
    g.computeBoundingSphere(); const o = new THREE.Mesh(g, mat); o.castShadow = cast; o.receiveShadow = recv; o.name = name; return o;
  }
}

// ── materials ────────────────────────────────────────────────────────────────
// emission per vertex channel (aEm) + optional warm interior bounce light uIn (stands in for the indirect light the sky PMREM does not give indoors)
export const NPOOL = 48;
export function patchEm(m, U, K, key, interior = false, pools = false) {
  m.onBeforeCompile = s => {
    s.uniforms.uNight = U.night; s.uniforms.uLamps = U.lamps; s.uniforms.uK = K.uK; s.uniforms.uIn = K.uIn;
    if (pools) { s.uniforms.uPool = K.uPool; s.uniforms.uPoolC = K.uPoolC; }
    if (interior) { s.uniforms.uEnvIn = K.uEnvIn; s.fragmentShader = 'uniform vec3 uEnvIn;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n\tiblIrradiance *= uEnvIn;\n\t#ifdef USE_ENVMAP\n\tradiance *= uEnvIn;\n\t#endif'); }
    s.vertexShader = 'attribute vec4 aEm;\nvarying vec4 vEm;\n' + (pools ? 'varying vec3 vWPn;\n' : '') + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvEm = aEm;' + (pools ? '\n\tvWPn = (modelMatrix * vec4(transformed, 1.)).xyz;' : ''));
    s.fragmentShader = 'uniform float uNight, uLamps;\nuniform vec4 uK;\nuniform vec3 uIn;\nvarying vec4 vEm;\n' + (pools ? `uniform vec4 uPool[${NPOOL}];\nuniform vec3 uPoolC;\nvarying vec3 vWPn;\n` : '') + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	{ float ch = vEm.w; float k = ch < .5 ? 1. : ch < 1.5 ? uNight : ch < 2.5 ? uLamps : ch < 3.5 ? uK.x : ch < 4.5 ? uK.y : ch < 5.5 ? uK.z : uK.w;
	  totalEmissiveRadiance += vEm.rgb * k;${interior ? ' totalEmissiveRadiance += diffuseColor.rgb * uIn;' : ''}${pools ? `
	  if (uNight > .01) { float pl = 0.; for (int i = 0; i < ${NPOOL}; i++) { vec4 p = uPool[i]; vec2 d = vWPn.xz - p.xy; pl += p.w * exp(-dot(d, d) / (p.z * p.z)); } totalEmissiveRadiance += diffuseColor.rgb * uPoolC * pl * uNight; }` : ''} }`);
  };
  m.customProgramCacheKey = () => 'newsEm_' + key + (interior ? '_in' : '') + (pools ? '_pl' : '');
  return m;
}
// procedural texture: fn(u, v) → [height 0–1, r, g, b] (sRGB 0–255); returns { map, normalMap } (seamless when fn is periodic)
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
// periodic value noise (period p cells) and fbm from it
export function pnoise(u, v, p, seed = 0) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash(((a % p) + p) % p + seed * 17.3, ((b % p) + p) % p + seed * 5.1);
  return (h(xi, yi) * (1 - sx) + h(xi + 1, yi) * sx) * (1 - sy) + (h(xi, yi + 1) * (1 - sx) + h(xi + 1, yi + 1) * sx) * sy;
}
export const pfbm = (u, v, p, o = 4, seed = 0) => { let a = .5, s = 0, q = p; for (let i = 0; i < o; i++) { s += a * pnoise(u, v, q, seed + i); q *= 2; a *= .5; } return s / (1 - Math.pow(.5, o)); };
const rgbOf = (h, k = 1) => { const c = new THREE.Color(h); c.convertLinearToSRGB(); return [c.r * 255 * k, c.g * 255 * k, c.b * 255 * k]; };   // hex → sRGB 0–255 (through the linear colour, to match the palette)

// surface textures (n px per tile; the tile size in metres is in Soup(tile))
export function makeTextures(PAL) {
  const T = {};
  // BRICK: tile 0.9 m = 4 bricks × 12 courses (half bond), deep dark joint, every brick its own tone
  const brickC = rgbOf('#ffffff');
  T.brick = texPair(512, (u, v) => {
    const ry = v * 12, row = Math.floor(ry), fy = ry - row, rx = u * 4 + (row % 2) * .5, ci = Math.floor(rx), fx = rx - ci;
    const d = Math.min(Math.min(fx, 1 - fx) * .225, Math.min(fy, 1 - fy) * .075), hb = sst(.0035, .0085, d);
    const id = hash(((ci % 4) + 4) % 4, row), id2 = hash(row * 3.1, ((ci % 4) + 4) % 4 + 7), n = pnoise(u, v, 64, 3) * .5 + pnoise(u, v, 128, 4) * .5;
    let k = .84 + id * .26 - (id2 > .86 ? .2 : 0) + (n - .5) * .12;
    const mort = .62 + (n - .5) * .1;
    const kk = lerp(mort, k, hb), tint = lerp(1, .95 + id2 * .1, hb);
    return [hb * .9 + n * .1, brickC[0] * kk * tint, brickC[1] * kk, brickC[2] * kk * (2 - tint)];
  }, 3.2);
  // STONE: blocks 1.2 × 0.6 m (tile 2.4 m), V joint, fine grain, block tone ±6 %
  T.stone = texPair(512, (u, v) => {
    const ry = v * 4, row = Math.floor(ry), fy = ry - row, rx = u * 2 + (row % 2) * .5, ci = Math.floor(rx), fx = rx - ci;
    const d = Math.min(Math.min(fx, 1 - fx) * 1.2, Math.min(fy, 1 - fy) * .6), hb = sst(.004, .03, d);
    const id = hash(((ci % 2) + 2) % 2 + 11, row), n = pnoise(u, v, 96, 5) * .45 + pnoise(u, v, 24, 6) * .35 + pnoise(u, v, 256, 7) * .2;
    const k = lerp(.55, .9 + id * .14 + (n - .5) * .16, hb);
    return [hb * .85 + n * .15, 255 * k, 255 * k, 255 * k];
  }, 2.6);
  // ASPHALT: tile 2 m, fine aggregate grain (light and dark dots), faint stains
  T.asphalt = texPair(512, (u, v) => {
    const big = pnoise(u, v, 6, 9) * .6 + pnoise(u, v, 20, 10) * .4, cell = 220, cx = Math.floor(u * cell), cy = Math.floor(v * cell), h1 = hash(cx * .37 + 1.3, cy * .71 + 2.9), h2 = hash(cx * 1.13 + 5.1, cy * .29 + 7.7);
    const fx = u * cell - cx - .5, fy = v * cell - cy - .5, dot = 1 - sst(.18, .42, Math.hypot(fx, fy));
    let k = .86 + (big - .5) * .16 + (pnoise(u, v, 180, 11) - .5) * .2;
    if (h1 > .8) k += .3 * dot; else if (h1 < .14) k -= .3 * dot;
    return [.5 + (h1 > .82 ? .5 * dot : 0) - (h1 < .1 ? .3 * dot : 0) + h2 * .1, 255 * k * .99, 255 * k * .98, 255 * k];
  }, 1.6);
  // SIDEWALK PAVING: concrete slabs 1.5 m (tile 3 m = 2 × 2), 1.2 cm joint, slab tone, fine noise and small pebbles
  T.paving = texPair(512, (u, v) => {
    const rx = u * 2, ry = v * 2, ci = Math.floor(rx), ri = Math.floor(ry), fx = rx - ci, fy = ry - ri;
    const d = Math.min(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy)) * 1.5, hb = sst(.004, .012, d), id = hash(ci + 21, ri + 3);
    const n = pnoise(u, v, 48, 12) * .4 + pnoise(u, v, 160, 13) * .4 + pnoise(u, v, 12, 14) * .2, sp = hash(Math.floor(u * 300) + .5, Math.floor(v * 300) + .3);
    const k = lerp(.5, .9 + id * .1 + (n - .5) * .14 + (sp > .93 ? .07 : 0) - (sp < .04 ? .07 : 0), hb);
    return [hb * .8 + n * .2, 255 * k, 255 * k, 255 * k];
  }, 2.4);
  // CONCRETE FLOOR of the hall: tile 4 m, mottling, saw-cut joints every 4 m, oil stains
  T.floor = texPair(512, (u, v) => {
    const n = pnoise(u, v, 5, 15) * .5 + pnoise(u, v, 17, 16) * .3 + pnoise(u, v, 70, 17) * .2, d = Math.min(u, 1 - u, v, 1 - v) * 4, hb = sst(.003, .008, d);
    const st = sst(.55, .75, pnoise(u + .3, v + .1, 7, 18)) * .08;
    const sp = hash(Math.floor(u * 400) + .3, Math.floor(v * 400) + .9), k = lerp(.55, .9 + (n - .5) * .26 - st + (sp > .96 ? .06 : 0) - (sp < .03 ? .06 : 0), hb);
    return [hb * .9 + n * .1, 255 * k, 255 * k, 255 * k];
  }, 1.4);
  // CARPET: 0.5 m squares turned alternately (tile 1 m), fibre
  T.carpet = texPair(256, (u, v) => {
    const ci = Math.floor(u * 2), ri = Math.floor(v * 2), alt = (ci + ri) % 2, f = alt ? u : v, g = alt ? v : u;
    const fib = pnoise(f * 1, g * 1, 128, 19) * .5 + Math.sin(f * 2 * TAU * 40 + pnoise(u, v, 16, 20) * 4) * .25 + .25;
    const d = Math.min(u * 2 - ci, 1 - (u * 2 - ci), v * 2 - ri, 1 - (v * 2 - ri)), hb = sst(.0, .02, d);
    const k = .72 + fib * .28 - (1 - hb) * .3 + (hash(ci + 40, ri + 41) - .5) * .16 + (Math.sin((alt ? u : v) * TAU * 12) > .6 ? .05 : 0);
    return [fib * .6 + hb * .4, 255 * k, 255 * k, 255 * k];
  }, 1.2);
  // WOOD: tile 1 m, fine grain along u (almost smooth wood)
  T.wood = texPair(256, (u, v) => {
    const w = pnoise(u, v * .5, 8, 21), g = Math.sin((v * 22 + w * 3.5) * TAU) * .5 + .5, fine = pnoise(u, v, 128, 22);
    const k = .9 + g * .07 + (fine - .5) * .06;
    return [g * .5 + fine * .2, 255 * k, 255 * k * .98, 255 * k * .96];
  }, 1.0);
  // GRASS: tile 2 m, fine blades (light and dark dots), large patches
  T.grass = texPair(256, (u, v) => {
    const n = pnoise(u, v, 8, 30) * .5 + pnoise(u, v, 32, 31) * .3 + pnoise(u, v, 128, 32) * .2, b = hash(Math.floor(u * 256) + .1, Math.floor(v * 256) + .7);
    const k = .8 + (n - .5) * .3 + (b > .78 ? .14 : 0) - (b < .16 ? .12 : 0);
    return [n * .5 + b * .5, 255 * k * .96, 255 * k, 255 * k * .86];
  }, 2.2);
  // CEILING: 0.6 m tiles (tile 1.2 m) with a groove, fine perforation and stains of the acoustic board
  T.ceil = texPair(512, (u, v) => {
    const fx = (u * 2) % 1, fy = (v * 2) % 1, d = Math.min(fx, 1 - fx, fy, 1 - fy) * .6, hb = sst(.002, .007, d);
    const sp = hash(Math.floor(u * 300) + .2, Math.floor(v * 300) + .6), n = pnoise(u, v, 40, 33) * .6 + pnoise(u, v, 160, 34) * .4;
    const k = lerp(.62, .95 + (n - .5) * .1 - (sp > .9 ? .1 : 0), hb);
    return [hb * .8 + (sp > .9 ? 0 : .2), 255 * k, 255 * k, 255 * k];
  }, 2.0);
  // PLASTER / CONCRETE PANELS (neighbour facades, interior): tile 3 m, fine noise, a horizontal joint every 1.5 m
  T.plaster = texPair(256, (u, v) => {
    const n = pnoise(u, v, 24, 23) * .5 + pnoise(u, v, 96, 24) * .3 + pnoise(u, v, 6, 25) * .2, fy = (v * 2) % 1, d = Math.min(fy, 1 - fy) * 1.5, hb = sst(.003, .01, d);
    const sp = hash(Math.floor(u * 260) + .4, Math.floor(v * 260) + .2), k = lerp(.66, .92 + (n - .5) * .16 - (sp > .94 ? .06 : 0), hb);
    return [hb * .7 + n * .3, 255 * k, 255 * k, 255 * k];
  }, 1.6);
  return T;
}

// ── label and screen atlas (many small canvases in one) ───────────────────────────────
export function makeAtlas(W = 2048, H = 2048) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  let x = 0, y = 0, rowH = 0; const pad = 4;
  return {
    g, W, H,
    // draws a w × h px rectangle with draw(g, w, h) and returns its UV rectangle [u0, v0, u1, v1] (v top = top edge of the canvas)
    add(w, h, draw) {
      if (x + w + pad > W) { x = 0; y += rowH + pad; rowH = 0; }
      if (y + h > H) { console.warn('news atlas: full'); return [0, 0, .001, .001]; }
      g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
      const r = [(x + .5) / W, 1 - (y + h - .5) / H, (x + w - .5) / W, 1 - (y + .5) / H]; x += w + pad; rowH = Math.max(rowH, h); return r;
    },
    tex() { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; },
  };
}
// text fitted to a width: shrinks the font until it fits (measureText)
export function fitText(g, text, x, y, maxW, size, font = 'Georgia', weight = 'bold', align = 'center', minSize = 6) {
  let s = size; g.font = `${weight} ${s}px ${font}`;
  while (g.measureText(text).width > maxW && s > minSize) { s -= 1; g.font = `${weight} ${s}px ${font}`; }
  g.textAlign = align; g.fillText(text, x, y); return s;
}
// lines of "greeked" text (grey words), deterministic
export function greek(g, R, x, y, w, h, lh = 12, col = 'rgba(40,38,36,.78)', th = .52) {
  g.fillStyle = col;
  for (let yy = y; yy + lh * th <= y + h; yy += lh) {
    let xx = x; const last = yy + lh * 2 > y + h || R() < .06;
    const end = last ? x + w * (.3 + R() * .5) : x + w;
    while (xx < end - 4) { const ww = Math.min(end - xx, lh * (.8 + R() * 3.6)); g.fillRect(xx, yy, ww, lh * th); xx += ww + lh * .45; }
  }
}
