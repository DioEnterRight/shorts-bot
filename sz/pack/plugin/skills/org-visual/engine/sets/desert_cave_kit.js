// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_cave_kit.js: kit of the desert cave set (sets/desert_cave.js; also used by the desert range). A geometry collector with vertex colours, a bevelled box, a boulder,
// a rock bed from an outline, a stalactite, procedural textures and materials (rock with triplanar relief in world axes, ground, wood) with a shared darkening inside the cave.
// makeMaterials(T, { org = [0, 0, 0], cave = true }): org = world origin of the set (the cave darkening is computed in set coordinates), cave = false switches the darkening off (other places).
import * as THREE from 'three';
import * as L from './desert_cave_layout.js';
import { fbm, hash2, clamp, lerp, sst, heightTex } from '../core/util.js';

export const C = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };   // sRGB hex -> linear components
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function smoothNormals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[c] += nx; n[c + 1] += ny; n[c + 2] += nz;
  }
  for (let i = 0; i < n.length; i += 3) { const k = 1 / (Math.hypot(n[i], n[i + 1], n[i + 2]) || 1); n[i] *= k; n[i + 1] *= k; n[i + 2] *= k; }
  return n;
}

// collector: everything is merged into one geometry (position, normal, colour, uv)
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.nv = 0; }
  vert(x, y, z, nx, ny, nz, r, g, b, u = 0, v = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(r, g, b); this.u.push(u, v); return this.nv++; }
  tri(a, b, c) { this.i.push(a, b, c); }
  // smooth mesh: pos (flat array), idx, col = [r,g,b] or a function (k, x, y, z, nx, ny, nz) -> [r,g,b]
  mesh(pos, idx, col, nor) {
    const n = nor || smoothNormals(pos, idx), base = this.nv, cnt = pos.length / 3, f = typeof col === 'function';
    for (let k = 0; k < cnt; k++) { const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2], c = f ? col(k, x, y, z, n[k * 3], n[k * 3 + 1], n[k * 3 + 2]) : col;
      this.p.push(x, y, z); this.n.push(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]); this.c.push(c[0], c[1], c[2]); this.u.push(0, 0); }
    for (let k = 0; k < idx.length; k++) this.i.push(base + idx[k]); this.nv += cnt;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}

// ── bevelled box (96 vertices): faces with their own normals, bevelled edges and corners catch the light. M = Matrix4 (rotation + offset), col = [r,g,b] or f(x,y,z local).
//    o: { uo, vo } grain offset in uv, edge = brightening of the bevels, warp(p) = change of a local point (slanted cut, taper)
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
export function cbox(G, M, sx, sy, zParam, b, col, o = {}) {
  const h = [sx / 2, sy / 2, zParam / 2]; b = Math.min(b, h[0] * .45, h[1] * .45, h[2] * .45);
  const la = sx >= sy && sx >= zParam ? 0 : (sy >= zParam ? 1 : 2), a2 = (la + 1) % 3, a3 = (la + 2) % 3, uo = o.uo || 0, vo = o.vo || 0, edge = o.edge || 1.14;
  const cf = typeof col === 'function'; _nm.getNormalMatrix(M);
  const P = (s, f) => { const p = [s[0] * (h[0] - b), s[1] * (h[1] - b), s[2] * (h[2] - b)]; p[f] = s[f] * h[f]; return p; };
  const face = (pts, n, k) => {
    const a = pts[0], q = pts[1], r = pts[2], gx = (q[1] - a[1]) * (r[2] - a[2]) - (q[2] - a[2]) * (r[1] - a[1]), gy = (q[2] - a[2]) * (r[0] - a[0]) - (q[0] - a[0]) * (r[2] - a[2]), gz = (q[0] - a[0]) * (r[1] - a[1]) - (q[1] - a[1]) * (r[0] - a[0]);
    const flip = gx * n[0] + gy * n[1] + gz * n[2] < 0, ln = 1 / Math.hypot(n[0], n[1], n[2]);
    const ids = pts.map(p0 => { const c = cf ? col(p0[0], p0[1], p0[2]) : col, u = p0[la] + uo, v = p0[a2] + p0[a3] + vo, p = o.warp ? o.warp(p0.slice()) : p0;
      _v.set(p[0], p[1], p[2]).applyMatrix4(M); _n.set(n[0] * ln, n[1] * ln, n[2] * ln).applyMatrix3(_nm).normalize();
      return G.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, c[0] * k, c[1] * k, c[2] * k, u, v); });
    if (flip) ids.reverse();
    G.tri(ids[0], ids[1], ids[2]); if (ids.length === 4) G.tri(ids[0], ids[2], ids[3]);
  };
  for (let a = 0; a < 3; a++) { const b1 = (a + 1) % 3, b2 = (a + 2) % 3;
    for (const sg of [-1, 1]) { const n = [0, 0, 0]; n[a] = sg;                                   // faces
      face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const s = [0, 0, 0]; s[a] = sg; s[b1] = i; s[b2] = j; return P(s, a); }), n, 1); }
    for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) { const n = [0, 0, 0]; n[b1] = s1; n[b2] = s2;   // bevels of the edges along axis a
      const mk = (t, f) => { const s = [0, 0, 0]; s[a] = t; s[b1] = s1; s[b2] = s2; return P(s, f); };
      face([mk(-1, b1), mk(1, b1), mk(1, b2), mk(-1, b2)], n, edge); }
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) face([P([i, j, k], 0), P([i, j, k], 1), P([i, j, k], 2)], [i, j, k], edge);   // corners
}

// ── boulder: a welded icosphere, bumps (noise), chipped facets, a flattened bottom. o: { c: [x,y,z] centre, r: [rx,ry,rz], yaw, seed, detail, lump, chips, cut, col(x,y,z,ny,hRel) }
const _ico = {};
function ico(d) {
  if (_ico[d]) return _ico[d];
  const p = new THREE.IcosahedronGeometry(1, d).attributes.position.array, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.length; i += 3) { const k = Math.round(p[i] * 1e4) + ',' + Math.round(p[i + 1] * 1e4) + ',' + Math.round(p[i + 2] * 1e4); let j = map.get(k);
    if (j === undefined) { j = pos.length / 3; map.set(k, j); pos.push(p[i], p[i + 1], p[i + 2]); } idx.push(j); }
  return (_ico[d] = { pos, idx });
}
const n3 = (x, y, z, f, s) => (fbm(x * f + s, y * f + s * .37, 3) + fbm(y * f + s * 1.7, z * f + 4.1, 3) + fbm(z * f - s, x * f + 9.2, 3)) / 3;
export function blob(G, o) {
  const { pos, idx } = ico(o.detail ?? 5), n = pos.length / 3, out = new Array(pos.length), s = o.seed ?? 1, lump = o.lump ?? .3, cut = o.cut ?? .42, [rx, ry, rz] = o.r, cy = Math.cos(o.yaw || 0), sy = Math.sin(o.yaw || 0);
  const chips = []; for (let k = 0; k < (o.chips ?? 5); k++) { const a = hash2(s + k * 7.3, 1.7) * 6.283, e = (hash2(s + k * 3.1, 9.2) - .35) * 1.6, ce = Math.cos(e); chips.push([Math.cos(a) * ce, Math.sin(e), Math.sin(a) * ce, .72 + hash2(s + k, 4.4) * .2]); }
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; let r = 1 + lump * (n3(x, y, z, 1.25, s) - .5) * 2 + lump * .3 * (n3(x, y, z, 3.6, s + 11) - .5) * 2;
    for (const c of chips) { const d = x * c[0] + y * c[1] + z * c[2]; if (d * r > c[3]) r = c[3] / d; }
    let px = x * r * rx, py = Math.max(y * r, -cut) * ry, pz = z * r * rz;
    out[i * 3] = o.c[0] + px * cy + pz * sy; out[i * 3 + 1] = o.c[1] + py; out[i * 3 + 2] = o.c[2] - px * sy + pz * cy;
  }
  const y0 = o.c[1] - cut * ry, hh = (1 + cut) * ry;
  G.mesh(out, idx, (k, x, y, z, nx, ny) => o.col(x, y, z, ny, (y - y0) / hh));
}

// ── polygons in plan [x, z] ──
export const polyArea = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return a / 2; };
export function clipPoly(poly, axis, val, keepGreater) {   // clipping by a half plane (Sutherland-Hodgman)
  const out = [], n = poly.length, ins = p => keepGreater ? p[axis] >= val : p[axis] <= val;
  for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], ia = ins(a), ib = ins(b);
    if (ia) out.push(a); if (ia !== ib) { const t = (val - a[axis]) / (b[axis] - a[axis]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return out;
}
export function resample(poly, step) {
  const n = poly.length, seg = []; let len = 0; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(d); len += d; }
  const m = Math.max(8, Math.round(len / step)), out = []; let i = 0, acc = 0;
  for (let k = 0; k < m; k++) { const s = k / m * len; while (i < n - 1 && acc + seg[i] < s) { acc += seg[i]; i++; } const f = seg[i] > 1e-9 ? (s - acc) / seg[i] : 0, a = poly[i], b = poly[(i + 1) % n]; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  return out;
}
export function chaikin(poly, it = 1) { for (let k = 0; k < it; k++) { const o = [], n = poly.length; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } poly = o; } return poly; }
export function polyNormals(poly) {   // unit normals pointing INSIDE at the vertices (for a positive area) and the corner scale
  const n = poly.length, out = [];
  for (let i = 0; i < n; i++) { const a = poly[(i + n - 1) % n], b = poly[i], c = poly[(i + 1) % n];
    let e1x = b[0] - a[0], e1z = b[1] - a[1], e2x = c[0] - b[0], e2z = c[1] - b[1]; const l1 = Math.hypot(e1x, e1z) || 1, l2 = Math.hypot(e2x, e2z) || 1;
    const n1x = -e1z / l1, n1z = e1x / l1, n2x = -e2z / l2, n2z = e2x / l2; let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    out.push([mx, mz, 1 / Math.max(.6, mx * n1x + mz * n1z)]); }
  return out;
}
export function orient(poly) { return polyArea(poly) < 0 ? poly.slice().reverse() : poly; }
export function insetPoly(poly, d) { poly = orient(poly); const N = polyNormals(poly); return poly.map((p, i) => [p[0] + N[i][0] * d * N[i][2], p[1] + N[i][1] * d * N[i][2]]); }

// ── rock bed: outline -> a slab with rounded top and bottom edges (8 rings), top and bottom triangulated. col(ring, x, y, z) -> [r,g,b]; bulge(i, x, z) = bumps of the side (m)
const ARC = [[1, 0], [.5, .134], [.134, .5], [0, 1]];   // [inset / r, height / r] of a quarter circle
export function slab(G, poly, y0, y1, r, col, bulge) {
  poly = orient(poly); const N = polyNormals(poly), n = poly.length, rings = [];
  for (const [a, b] of ARC) rings.push([a * r, y0 + b * r]);
  rings.push([0, y0 + r + Math.min(.16, (y1 - y0 - 2 * r) * .45)]);                          // band above the bottom edge: a dark joint that shows from above as well
  for (let k = ARC.length - 1; k >= 0; k--) rings.push([ARC[k][0] * r, y1 - ARC[k][1] * r]);
  const pos = [], idx = [], ringOf = [];
  rings.forEach(([ins, y], k) => { for (let i = 0; i < n; i++) { const bu = bulge && k > 1 && k < 7 ? bulge(i, poly[i][0], poly[i][1], k) : 0, d = (ins - bu) * N[i][2]; pos.push(poly[i][0] + N[i][0] * d, y, poly[i][1] + N[i][1] * d); ringOf.push(k); } });
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, b = k * n + j, c = (k + 1) * n + j, d = (k + 1) * n + i; idx.push(a, c, b, a, d, c); }
  // direction of the side walls: the normal of the first triangle must point out (against N)
  { const a = idx[0] * 3, b = idx[1] * 3, c = idx[2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    if ((uy * vz - uz * vy) * N[0][0] + (ux * vy - uy * vx) * N[0][1] > 0) for (let t = 0; t < idx.length; t += 3) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; } }
  const cap = (k, up) => { const base = k * n, ct = []; for (let i = 0; i < n; i++) ct.push(new THREE.Vector2(pos[(base + i) * 3], pos[(base + i) * 3 + 2]));
    for (const t of THREE.ShapeUtils.triangulateShape(ct, [])) { const a = base + t[0], b = base + t[1], c = base + t[2];
      const ny = (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c * 3] - pos[a * 3]) - (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 2] - pos[a * 3 + 2]);
      if ((ny > 0) === up) idx.push(a, b, c); else idx.push(a, c, b); } };
  cap(rings.length - 1, true); cap(0, false);
  G.mesh(pos, idx, (k, x, y, z) => col(ringOf[k], x, y, z, k % n));
  return { poly, N };
}

// ── spike (stalactite): dir -1 hangs from the ceiling, +1 grows from the ground ──
export function spike(G, base, len, rad, dir, seed, col, sides = 8) {
  const pos = [], idx = [], K = 6, ph = hash2(seed, 3.3) * 6.283, bend = (hash2(seed, 8.1) - .5) * .22 * len;
  for (let k = 0; k <= K; k++) { const t = k === 0 ? -.16 : (k - 1) / (K - 1) * .93, rr = rad * (k === 0 ? 1.7 : Math.pow(1 - t, 1.2) * (1 + .22 * (hash2(seed + k, 5.5) - .5)) + .035);
    for (let i = 0; i < sides; i++) { const a = i / sides * 6.283 + ph + k * .21, w = 1 + .16 * (hash2(seed + i * 3.7, k * 1.3) - .5);
      pos.push(base[0] + Math.cos(a) * rr * w + bend * t * t * Math.cos(ph), base[1] + dir * t * len, base[2] + Math.sin(a) * rr * w + bend * t * t * Math.sin(ph)); } }
  pos.push(base[0] + bend * Math.cos(ph), base[1] + dir * len, base[2] + bend * Math.sin(ph));
  const flip = dir > 0;
  for (let k = 0; k < K; k++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, a = k * sides + i, b = k * sides + j, c = (k + 1) * sides + j, d = (k + 1) * sides + i; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); }
  const tip = (K + 1) * sides; for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, a = K * sides + i, b = K * sides + j; if (flip) idx.push(a, tip, b); else idx.push(a, b, tip); }
  G.mesh(pos, idx, (k, x, y, z, nx, ny) => col(x, y, z, Math.abs(y - base[1]) / len, ny));
}

// ── periodic noise for seamless textures ──
const pvn = (x, y, px, py) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = (i, j) => hash2(((i % px) + px) % px + 3.1, ((j % py) + py) % py + 57.7);
  return lerp(lerp(w(xi, yi), w(xi + 1, yi), u), lerp(w(xi, yi + 1), w(xi + 1, yi + 1), u), v); };
export const pfbm = (u, v, px, py, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * pvn(u * px, v * py, px, py); px *= 2; py *= 2; a *= .5; } return s; };
// pebbles / pits: N x N cells, at most one bump per cell; returns a height 0-1
const cells = (u, v, N, dens, rmin, rmax, seed) => { const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); let h = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ci = xi + di, cj = yi + dj, wi = ((ci % N) + N) % N, wj = ((cj % N) + N) % N; if (hash2(wi + seed, wj * 1.7 + 3.3) > dens) continue;
    const px = ci + .2 + .6 * hash2(wi * 3.1 + seed, wj + 7.7), py = cj + .2 + .6 * hash2(wi + 1.9, wj * 2.3 + seed), r = lerp(rmin, rmax, hash2(wi * 5.3, wj + seed * 1.3)), sq = hash2(wi + 8.8, wj * 4.1 + seed) * .5 + .75;
    const d2 = ((x - px) * (x - px) * sq + (y - py) * (y - py) / sq) / (r * r); if (d2 < 1) h = Math.max(h, Math.pow(1 - d2, .6) * (.6 + .4 * hash2(wi + seed * 2.1, wj + 1.1))); }
  return h; };

export function makeTextures() {
  // ground up close (tile 2.4 m): sand ripples, pebbles of two sizes, grain
  const gDet = heightTex(1024, (u, v) => {
    const rp = .5 + .5 * Math.sin(6.2832 * (11 * v + .32 * Math.sin(6.2832 * (2 * u + .3)) + .2 * Math.sin(6.2832 * (5 * u + v) + 1.3)));
    const pb = cells(u, v, 13, .46, .1, .3, 1), gr = cells(u, v, 44, .5, .14, .36, 9), gn = pfbm(u, v, 24, 24, 3);
    return clamp(.26 + .15 * rp * (.35 + .65 * pfbm(u, v, 4, 4, 2)) + .1 * gn + .2 * gr * (1 - pb) + .62 * pb);
  }, 3.4);
  // ground from afar (tile 19 m): soft patches and wind-blown streaks
  const gMac = heightTex(256, (u, v) => clamp(.15 + .55 * pfbm(u, v, 5, 5, 4) + .3 * pfbm(u + .3, v, 2, 9, 3)), 1.6);
  // rock side (tile 5 x 2.5 m): horizontal bands of the beds, thin grooves, pits, a few vertical cracks
  const lines = [[.13, .9, 1.1], [.31, .6, 3.2], [.52, 1.0, 5.4], [.68, .5, .4], [.86, .8, 2.2]], cracks = [[.21, .1, .62, 2.0], [.57, .4, .98, 4.1], [.83, 0, .45, .7]];
  const rSide = heightTex(512, (u, v) => {
    let h = .52 + .36 * (pfbm(u, v, 3, 26, 4) - .5) * 2 + .16 * (pfbm(u, v, 9, 9, 3) - .5) * 2;
    for (const [lv, dep, ph] of lines) { let dv = v - lv - .012 * Math.sin(6.2832 * 2 * u + ph) - .006 * Math.sin(6.2832 * 7 * u + ph * 2); dv -= Math.round(dv); h -= .5 * dep * Math.exp(-dv * dv / (.0055 * .0055)) * (.45 + .55 * pfbm(u + lv, v, 6, 2, 2)); }
    for (const [cu, v0, v1, ph] of cracks) { let du = u - cu - .012 * Math.sin(6.2832 * 3 * v + ph) - .005 * Math.sin(6.2832 * 11 * v + ph); du -= Math.round(du); h -= .6 * Math.exp(-du * du / (.0028 * .0028)) * sst(v0, v0 + .06, v) * sst(v1, v1 - .06, v); }
    return clamp(h - .3 * cells(u, v, 16, .22, .12, .3, 4));
  }, 3.0);
  // rock top and boulders (tile 3 m): pits and soft bumps
  const rTop = heightTex(512, (u, v) => clamp(.58 + .3 * (pfbm(u, v, 5, 5, 4) - .5) * 2 - .34 * cells(u, v, 15, .3, .1, .3, 6) - .2 * cells(u, v, 40, .25, .15, .35, 8)), 2.6);
  // wood: grain along u (0.8 x 0.2 m), cracks and knots
  const wood = heightTex(512, (u, v) => {
    let h = .5 + .34 * (pfbm(u, v, 3, 34, 3) - .5) * 2 + .09 * Math.sin(6.2832 * (v * 7 + .5 * pfbm(u, v, 2, 3, 2)));
    for (const [cv, u0, u1] of [[.18, .05, .5], [.47, .4, .95], [.76, .15, .7], [.9, .6, 1.0]]) { let dv = v - cv - .01 * Math.sin(6.2832 * 2 * u + cv * 9); dv -= Math.round(dv); h -= .55 * Math.exp(-dv * dv / (.007 * .007)) * sst(u0, u0 + .05, u) * sst(u1, u1 - .05, u); }
    return clamp(h);
  }, 2.4);
  for (const t of [gDet, gMac, rSide, rTop, wood]) { t.map.anisotropy = 16; t.normalMap.anisotropy = 16; }
  return { gDet, gMac, rSide, rTop, wood };
}

// ── shared darkening inside the cave (sky light does not shade itself in the tunnel). uCave = (xc, half axis x, half axis y, ceiling y), uCaveZ = (z of the face at the ground, slope of the face per metre of height, length of the transition, inside brightness)
export const caveU = { uCave: { value: new THREE.Vector4(L.CAVE.xc, L.CAVE.w / 2 + 1.6, L.CAVE.h + 1.3, 7.5) }, uCaveZ: { value: new THREE.Vector4(L.CAVE.zFront - 1.2, -.45, 5, .035) }, uCaveCol: { value: new THREE.Color(L.PAL.caveDark).multiplyScalar(.8) } };
const CAVE_PARS = `uniform vec4 uCave, uCaveZ; uniform vec3 uCaveCol, uOrg; uniform float uCaveOn; varying vec3 vWPos; varying vec3 vWNrm;
float caveK(vec3 pw){ vec3 p = pw - uOrg; float ex = (p.x - uCave.x) / uCave.y, ey = max(p.y, 0.) / uCave.z; float ins = 1. - smoothstep(.84, 1., sqrt(ex * ex + ey * ey));
  float s = 1. - smoothstep(0., uCaveZ.z, (uCaveZ.x + uCaveZ.y * clamp(p.y, 0., uCave.w)) - p.z); return uCaveOn * ins * (1. - s * s * s); }
`;
const CAVE_OUT = `{ float ck = caveK(vWPos); outgoingLight = mix(outgoingLight, outgoingLight * uCaveZ.w + uCaveCol, ck); }
#include <opaque_fragment>`;
export function caveKjs(x, y, z) { const u = caveU.uCave.value, w = caveU.uCaveZ.value, ex = (x - u.x) / u.y, ey = Math.max(y, 0) / u.z; const s = 1 - sst(0, w.z, (w.x + w.y * clamp(y, 0, u.w)) - z); return (1 - sst(.84, 1, Math.hypot(ex, ey))) * (1 - s * s * s); }

function patch(mat, key, pars, albedo, normal) {
  mat.customProgramCacheKey = () => 'desert_' + key;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, caveU, mat.userData.u || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWNrm;').replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef USE_INSTANCING
        vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz; vWNrm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
      #else
        vWPos = (modelMatrix * vec4(transformed, 1.)).xyz; vWNrm = normalize(mat3(modelMatrix) * objectNormal);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CAVE_PARS + pars)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + albedo)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal)
      .replace('#include <opaque_fragment>', CAVE_OUT);
  };
  return mat;
}

export function makeMaterials(T, o = {}) {
  const SU = () => ({ uOrg: { value: new THREE.Vector3(...(o.org || [0, 0, 0])) }, uCaveOn: { value: o.cave === false ? 0 : 1 } });
  // rock: triplanar relief and a painted variation in world axes; the colour comes from the vertices
  const rock = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .93, metalness: 0 });
  rock.userData.u = { ...SU(), uSN: { value: T.rSide.normalMap }, uSC: { value: T.rSide.map }, uTN: { value: T.rTop.normalMap }, uTC: { value: T.rTop.map }, uRS: { value: new THREE.Vector4(1 / 5, 1 / 2.5, 1 / 3, .95) } };
  patch(rock, 'cave-rock', `uniform sampler2D uSN, uSC, uTN, uTC; uniform vec4 uRS; vec3 rkW; vec3 rkP;`, `
    { vec3 wn = normalize(vWNrm); rkW = pow(abs(wn), vec3(4.)); rkW /= (rkW.x + rkW.y + rkW.z);
      vec2 ux = vWPos.zy * uRS.xy, uz = vWPos.xy * uRS.xy, uy = vWPos.xz * uRS.z;
      vec2 gx = texture2D(uSN, ux).xy * 2. - 1., gz = texture2D(uSN, uz).xy * 2. - 1., gy = texture2D(uTN, uy).xy * 2. - 1.;
      rkP = rkW.x * vec3(0., -gx.y, gx.x) + rkW.z * vec3(gz.x, -gz.y, 0.) + rkW.y * vec3(gy.x, 0., -gy.y);
      float cg = texture2D(uSC, ux).r * rkW.x + texture2D(uSC, uz).r * rkW.z + texture2D(uTC, uy).r * rkW.y;
      diffuseColor.rgb *= mix(.5, 1.08, smoothstep(.24, .6, cg)); }`, `
    { vec3 wn = normalize(normalize(vWNrm) + rkP * uRS.w); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }`);
  // ground: two relief scales from above, pebbles darker and greyer, the detail fades with distance
  const ground = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .96, metalness: 0 });
  ground.userData.u = { ...SU(), uGN: { value: T.gDet.normalMap }, uGC: { value: T.gDet.map }, uMN: { value: T.gMac.normalMap }, uMC: { value: T.gMac.map }, uGS: { value: new THREE.Vector4(1 / 2.4, 1 / 19, 1.1, .55) } };
  patch(ground, 'cave-ground', `uniform sampler2D uGN, uGC, uMN, uMC; uniform vec4 uGS; vec3 gdP;`, `
    { vec2 g1 = vWPos.xz * uGS.x, g2 = vWPos.zx * uGS.y + .31; float nf = 1. - .8 * smoothstep(14., 60., length(vWPos - cameraPosition));
      vec2 a = texture2D(uGN, g1).xy * 2. - 1., b = texture2D(uMN, g2).xy * 2. - 1.; float c1 = texture2D(uGC, g1).r, c2 = texture2D(uMC, g2).r;
      gdP = vec3(a.x, 0., -a.y) * uGS.z * nf + vec3(-b.y, 0., b.x) * uGS.w;
      float peb = smoothstep(.52, .7, c1) * nf;
      diffuseColor.rgb *= mix(1., mix(.8, 1.06, smoothstep(.3, .5, c1)), nf) * mix(.86, 1.1, c2);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.33))) * vec3(.92, .88, .82) * 1.12, peb * .75); }`, `
    { vec3 wn = normalize(normalize(vWNrm) + gdP); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz); }`);
  // wood: grain through uv (map + normalMap), colour from the vertices
  T.wood.map.repeat.set(1 / .8, 1 / .2); T.wood.normalMap.repeat.set(1 / .8, 1 / .2);
  const wood = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.6, 1.6, 1.6), vertexColors: true, roughness: .88, metalness: 0, map: T.wood.map, normalMap: T.wood.normalMap, normalScale: new THREE.Vector2(.6, .6) });
  const iron = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.PAL.iron), roughness: .62, metalness: .55 });
  const dark = new THREE.MeshBasicMaterial({ color: new THREE.Color('#06070d') });
  return { rock, ground, wood, iron, dark };
}
