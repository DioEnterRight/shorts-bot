// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/winter_farm.js: a Finnish farmyard in winter, everything modelled in code (three.js r170), a pure function of time: a falu-red barn with hay loft and doors, rail fences,
// a hay sled, a sweep well, a log farmhouse 50 m down the road, frosted birches, spruce forest, sled and ski tracks, trodden paths, drifts and ice dust.
// Its own piece of terrain around FARM (default (0, −6000), away from the pack kitchen at z = −3000 and from sets/winter_front.js). Local coordinates (u, w) = (x − FARM.x, z − FARM.z),
// height farmH(u, w) (flat yard r < 14 m, gentle waves around); +X east (on the LEFT in the main camera view), +Z south (away from the camera).
// Light state `winter_farm` (world/states_winter.js): sun 13° above the horizon in the south-south-west. The cameras stand north of the yard and look south (into the light, sun off frame
//  on the right): the barn stands behind the farmer on the left, its gable with the doors is turned 38° to the west, so the sun arrives FROM BEHIND its right corner and the farmer stands
//  in a strip of light; shadows (barn, fence, birches, well sweep) fall obliquely toward the camera and to the left. The walls the camera sees are in shade: the red is held up by light
//  reflected from the snow (farm material).
// Interface:
//  build(ctx, { origin }) → { group, update(t), spots, cams, camsLocal, parts, ground(u, w), toWorld(v) }   group sits at (FARM.x, 0, FARM.z) and is added to ctx.scene;
//    origin = [x, z] moves the farm (then also ctx.setShadow({ cx: x, cz: z, half: 28 }) per shot and sky.setCenter(x, z) of world/sky_winter.js).
//    spots = { farmer, cow, officer, sled, hayTop, door, gate, well, house } (LOCAL { pos: Vector3, yaw }; toWorld(pos) → world) · cams = { main, wide, barn, fence, aerial, sunny, wellv } ([pos, look, fov] in world).
//  barn(ctx, o) · fence(ctx, { pts, ground }) · haySled(ctx, o) · well(ctx, o) · farmhouse(ctx, o) → { group, … }   origin on the ground at the centre, they add nothing to the scene
//  FARM, farmH(u, w), farmGround(u, w) (farmH sinking toward the far sky plane), farmForestK(u, w), LAY (yard layout) are exported. Snow and trees: kit/winter_snow.js, kit/winter_trees.js.
// demo: ?m=sets/winter_farm. t = 0–3 sheet: main, wide, barn three-quarter, overview from above (winter_farm) · 4–6 light strip (yard, grey, moon) on the wide view ·
//  7 … 14 the original views: 7 cams.main · 8 cams.wide · 9 barn three-quarter · 10 fence and sled · 11 overview from above · 12 = 7 in winter_day · 13 barn from the sunny side · 14 well and fence.
//  The pack hero stands at the farmer's spot for scale (characters come from the cast library).
// URL parameters (demo and debug only): farm_trees=0, farm_air=0, farm_bounce=<number>, farm_hide=barn,well,fences,sled,house.
import * as THREE from 'three';
import * as SNOW from '../kit/winter_snow.js';
import * as TREES from '../kit/winter_trees.js';
import { FARM_CENTER } from '../world/states_winter.js';
import { rng, fbm, clamp, lerp, sst } from '../core/util.js';

const { PI, sin, cos, tan, abs, sqrt, hypot, floor, ceil, round, min, max, pow, atan2 } = Math, TAU = PI * 2;
export const FARM = { ...FARM_CENTER };                                                   // world position of the farm (local origin = the farmer's spot)
// farm terrain in local coordinates (u, w): flat yard r < 14 m, gentle waves around
export function farmH(u, w) { return (fbm(u * .06 + 11, w * .06 + 5) - .5) * 1.6 * sst(12, 40, hypot(u, w)) + (fbm(u * .45 + 2, w * .45 + 8, 3) - .5) * .10; }
// palette (sRGB hex): falu red, trim, hay, wood, iron, stone
const PAL = { falu: '#9b3026', faluDark: '#74231c', trim: '#efe8dc', hay: '#d8b45c', hayDark: '#b08a3c', wood: '#8a6240', woodDark: '#5c3f29', woodLight: '#b08a62', wool: '#6f6e70', tin: '#9aa0a6',
  logEnd: '#c9a878', ironBlack: '#1d1e26', granite: '#8a878c', graniteDark: '#5f5d63', rust: '#9a5a30', crimsonDark: '#7f1a2a', log: '#8d6a4a', barkDark: '#3c2f28', snow: '#e9e7e4', spruce: '#2c4638', birch: '#e6e0d4' };
const L = { FARM, farmH, PAL };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const RE_SIG = 'const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight';
const RE_ARGS = 'directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight';
// surface kind per vertex (aM): 0 painted wood · 1 raw weathered wood · 2 hay · 3 log end (growth rings) · 4 stone, brick · 5 iron · 6 smooth
const M_PAINT = 0, M_WOOD = 1, M_HAY = 2, M_RINGS = 3, M_STONE = 4, M_IRON = 5, M_PLAIN = 6;

// ── palette (linear colors; base L.PAL, the red slightly lighter and less saturated: the post pass raises saturation) ──
const C = (() => { const P = L.PAL, c = lin; return {
  falu: mix3(c(P.falu), c('#a8493a'), .35), faluD: c(P.faluDark), trim: mul3(c(P.trim), .9), trimD: mul3(c(P.trim), .68),
  hay: c(P.hay), hayD: c(P.hayDark), hayL: mix3(c(P.hay), [1, .84, .46], .4),
  wood: c(P.wood), woodD: c(P.woodDark), woodL: c(P.woodLight), grey: mix3(c(P.wool), c(P.woodLight), .36), greyD: mix3(c(P.wool), c(P.woodDark), .5), greyL: mix3(c(P.tin), c(P.woodLight), .42),
  inner: mul3(c(P.woodDark), .6), end: c(P.logEnd), endL: mix3(c(P.logEnd), c(P.trim), .55), iron: c(P.ironBlack), stone: c(P.granite), stoneD: c(P.graniteDark),
  brick: mix3(c(P.rust), c(P.crimsonDark), .45), cabin: mix3(c(P.log), c(P.wool), .45), cabinD: mix3(c(P.barkDark), c(P.wool), .35), dark: [.014, .012, .011] }; })();

// ── mesh collector: position, color, aUv (along the grain, across; metres), aM (kind), aB (snow bounce 0–1.3, sky-light occlusion 0–1); M = part placement matrix ──
class Geo {
  constructor() { this.p = []; this.c = []; this.u = []; this.m = []; this.b = []; this.i = []; this.mat = M_PLAIN; this.bk = 1; this.oc = 1; this.M = null; }
  get tris() { return this.i.length / 3; }
  v(x, y, z, c, u = 0, w = 0) { const e = this.M; if (e) { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; x = X; y = Y; z = Z; }
    this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); this.u.push(u, w); this.m.push(this.mat); this.b.push(this.bk, this.oc); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  set(mat, bk = 1, oc = 1) { this.mat = mat; this.bk = bk; this.oc = oc; return this; }
  at(m4, fn) { const o = this.M; this.M = (o ? new THREE.Matrix4().fromArray(o).multiply(m4) : m4).elements.slice(); fn(); this.M = o; }
  index(g) { g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 1)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.b, 2)); return this.index(g); }
  buildSnow() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(this.c, 3)); return this.index(g); }   // vertex color = aSnow (occlusion, trampling, ice)
}
const TR = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V3(sx, 1, 1));
const colOf = (col, ...a) => typeof col === 'function' ? col(...a) : col;

// box: centre, size; u runs along the longest edge
function box(G, cx, cy, cz, sx, sy, zParam, col, uo = 0) {
  const h = [sx / 2, sy / 2, zParam / 2], c0 = [cx, cy, cz], la = sx >= sy && sx >= zParam ? 0 : sy >= zParam ? 1 : 2;
  for (let a = 0; a < 3; a++) for (const sg of [-1, 1]) { const b = (a + 1) % 3, d = (a + 2) % 3, ua = a === la ? b : la, va = a === la ? d : (b === la ? d : b), ids = [];
    for (const [s1, s2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[a] = sg * h[a]; p[b] = s1 * h[b]; p[d] = s2 * h[d]; ids.push(G.v(c0[0] + p[0], c0[1] + p[1], c0[2] + p[2], colOf(col, p, a, sg), p[ua] + uo, p[va])); }
    if (sg > 0) G.quad(ids[0], ids[1], ids[2], ids[3]); else G.quad(ids[3], ids[2], ids[1], ids[0]); }
}
// prism between two points: cross-section w (perpendicular to the axis and to `up`) × h (in the plane of the axis and `up`)
function beam(G, p0, p1, w, h, col, { up = [0, 1, 0], uo = 0, ext = 0 } = {}) {
  let dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2]; const len = hypot(dx, dy, dz) || 1e-6; dx /= len; dy /= len; dz /= len;
  let sx = dy * up[2] - dz * up[1], sy = dz * up[0] - dx * up[2], zParam = dx * up[1] - dy * up[0], sl = hypot(sx, sy, zParam); if (sl < 1e-4) { sx = 0; sy = 0; zParam = 1; sl = 1; } sx /= sl; sy /= sl; zParam /= sl;   // side = axis × up
  const tx = sy * dz - zParam * dy, ty = zParam * dx - sx * dz, tz = sx * dy - sy * dx;                                                                                                              // top = side × axis
  G.at(new THREE.Matrix4().set(dx, tx, sx, (p0[0] + p1[0]) / 2, dy, ty, sy, (p0[1] + p1[1]) / 2, dz, tz, zParam, (p0[2] + p1[2]) / 2, 0, 0, 0, 1), () => box(G, 0, 0, 0, len + 2 * ext, h, w, col, uo));
}
// hexahedron from two quads a, b (same corner order); uv(p) → [u, v]
function hexa(G, a, b, col, uv = p => [p[1], p[0] + p[2]]) {
  const face = q => { const ids = q.map(p => { const t = uv(p); return G.v(p[0], p[1], p[2], colOf(col, p), t[0], t[1]); }); G.quad(ids[0], ids[1], ids[2], ids[3]); };
  face([a[3], a[2], a[1], a[0]]); face(b); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face([a[i], a[j], b[j], b[i]]); }
}
// tube along points: rad = number | fn(s, k); col = color | fn(s, angle 0–1, k) (may set G.mat / G.bk / G.oc before the vertex); ref = direction the angle is measured from;
// capA / capB = null | 'tip' (point) | [rim, ring, centre] of a flat end with growth rings
function tube(G, pts, rad, sides, col, { ref = [0, 1, 0], capA = null, capB = null, uo = 0 } = {}) {
  const m = pts.length - 1, rings = [], F = []; let len = 0;
  for (let k = 0; k <= m; k++) {
    const q0 = pts[max(k - 1, 0)], q1 = pts[min(k + 1, m)]; let tx = q1[0] - q0[0], ty = q1[1] - q0[1], tz = q1[2] - q0[2]; const tl = hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let d = ref[0] * tx + ref[1] * ty + ref[2] * tz, ax = ref[0] - tx * d, ay = ref[1] - ty * d, az = ref[2] - tz * d, al = hypot(ax, ay, az);
    if (al < 1e-3) { const e = abs(tx) < .9 ? [1, 0, 0] : [0, 0, 1]; d = e[0] * tx + e[1] * ty + e[2] * tz; ax = e[0] - tx * d; ay = e[1] - ty * d; az = e[2] - tz * d; al = hypot(ax, ay, az); }
    ax /= al; ay /= al; az /= al; const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax;
    if (k) len += hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]);
    const s = k / m, r = typeof rad === 'function' ? rad(s, k) : rad, ring = [];
    for (let j = 0; j < sides; j++) { const a = j / sides * TAU, cs = cos(a), sn = sin(a), c = colOf(col, s, j / sides, k);
      ring.push(G.v(pts[k][0] + (ax * cs + bx * sn) * r, pts[k][1] + (ay * cs + by * sn) * r, pts[k][2] + (az * cs + bz * sn) * r, c, len + uo, a * r)); }
    rings.push(ring); F.push([tx, ty, tz, ax, ay, az, bx, by, bz, r]);
  }
  for (let k = 0; k < m; k++) for (let j = 0; j < sides; j++) { const j1 = (j + 1) % sides; G.quad(rings[k][j], rings[k][j1], rings[k + 1][j1], rings[k + 1][j]); }
  const cap = (k, cols, sg) => { if (!cols) return; const f = F[k], P = pts[k], r = f[9];
    if (cols === 'tip') { const c = G.v(P[0] + f[0] * r * sg * .9, P[1] + f[1] * r * sg * .9, P[2] + f[2] * r * sg * .9, colOf(col, k ? 1 : 0, 0, k), k ? len + uo : uo, 0);
      for (let j = 0; j < sides; j++) { const j1 = (j + 1) % sides; if (sg > 0) G.tri(c, rings[k][j], rings[k][j1]); else G.tri(c, rings[k][j1], rings[k][j]); } return; }
    const om = G.mat; G.mat = M_RINGS; const rr = [1, .8].map((q, qi) => { const ring = []; for (let j = 0; j < sides; j++) { const a = j / sides * TAU, cs = cos(a), sn = sin(a);
      ring.push(G.v(P[0] + (f[3] * cs + f[6] * sn) * r * q, P[1] + (f[4] * cs + f[7] * sn) * r * q, P[2] + (f[5] * cs + f[8] * sn) * r * q, cols[qi], cs * q, sn * q)); } return ring; });
    const c = G.v(P[0], P[1], P[2], cols[2] || cols[1], 0, 0);
    for (let j = 0; j < sides; j++) { const j1 = (j + 1) % sides; if (sg > 0) { G.quad(rr[0][j], rr[0][j1], rr[1][j1], rr[1][j]); G.tri(c, rr[1][j], rr[1][j1]); } else { G.quad(rr[0][j1], rr[0][j], rr[1][j], rr[1][j1]); G.tri(c, rr[1][j1], rr[1][j]); } }
    G.mat = om; };
  cap(0, capA, -1); cap(m, capB, 1); return rings;
}
// prism along a path (sled runner, batten): cross-section w (along `side`) × h; col = color | fn(s, wall)
function sweepRect(G, pts, w, h, col, { side = [0, 0, 1], uo = 0 } = {}) {
  const m = pts.length - 1, K = [], Ls = [0]; let len = 0;
  for (let k = 0; k <= m; k++) { const q0 = pts[max(k - 1, 0)], q1 = pts[min(k + 1, m)]; let tx = q1[0] - q0[0], ty = q1[1] - q0[1], tz = q1[2] - q0[2]; const tl = hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let nx = side[1] * tz - side[2] * ty, ny = side[2] * tx - side[0] * tz, nz = side[0] * ty - side[1] * tx; const nl = hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const hw = (typeof w === 'function' ? w(k / m) : w) / 2, hh = (typeof h === 'function' ? h(k / m) : h) / 2, P = pts[k];
    if (k) { len += hypot(P[0] - pts[k - 1][0], P[1] - pts[k - 1][1], P[2] - pts[k - 1][2]); Ls.push(len); }
    K.push([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [P[0] + side[0] * hw * a + nx * hh * b, P[1] + side[1] * hw * a + ny * hh * b, P[2] + side[2] * hw * a + nz * hh * b])); }
  for (let f = 0; f < 4; f++) { const i0 = f, i1 = (f + 1) % 4; let pa = -1, pb = -1;
    for (let k = 0; k <= m; k++) { const c = colOf(col, k / m, f), a = G.v(...K[k][i0], c, Ls[k] + uo, 0), b = G.v(...K[k][i1], c, Ls[k] + uo, .06); if (k) G.quad(pa, a, b, pb); pa = a; pb = b; } }
  for (const k of [0, m]) { const c = colOf(col, k ? 1 : 0, 4), ids = K[k].map(p => G.v(p[0], p[1], p[2], c, 0, 0)); G.quad(ids[0], ids[1], ids[2], ids[3]); }
}
// lumpy ellipsoid (hay, snow clump, stone): col(x, y, z, sinLat, lon) in local coordinates from the centre
function blob(G, c, rad, nu, nv, col, { lat0 = -PI / 2, lat1 = PI / 2, lump = .15, ph = 0, flat = 1 } = {}) {
  const rings = [];
  for (let i = 0; i <= nv; i++) { const lat = lerp(lat0, lat1, i / nv), cl = cos(lat), sl = sin(lat), ring = [];
    for (let j = 0; j < nu; j++) { const lon = j / nu * TAU, k = 1 + lump * (sin(lon * 2 + ph) * cos(lat * 2 + ph * 1.7) * .45 + sin(lon * 3 + ph * 2.3 + lat * 3) * .3 + (fbm(cos(lon) * 1.6 + ph, sin(lon) * 1.6 + lat * 1.4 + ph * 3, 3) - .5) * 1.2);
      const x = rad[0] * k * cl * cos(lon), y = rad[1] * k * (sl < 0 ? sl * flat : sl), z = rad[2] * k * cl * sin(lon);
      ring.push(G.v(c[0] + x, c[1] + y, c[2] + z, col(x, y, z, sl, lon), lon * (rad[0] + rad[2]) * .5, y)); }
    rings.push(ring); }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const j1 = (j + 1) % nu; G.quad(rings[i][j1], rings[i][j], rings[i + 1][j], rings[i + 1][j1]); }
  return rings;
}
// surface from parameters f(u, v, i, j) → [x, y, z, color | aSnow]; closedU = closed in the u direction
function surf(G, nu, nv, f, closedU = false) {
  const cu = closedU ? nu : nu + 1, ids = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) { const p = f(i / nu, j / nv, i, j); ids.push(G.v(p[0], p[1], p[2], p[3] || [0, 0, 0], p[4] || 0, p[5] || 0)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = ids[j * cu + i], b = ids[j * cu + (i + 1) % cu], c = ids[(j + 1) * cu + i], d = ids[(j + 1) * cu + (i + 1) % cu]; G.tri(a, c, b); G.tri(b, c, d); }
}
// points around a rounded rectangle (uniformly) with the outward normal
function roundRect(hx, hz, rr, n) {
  const sx = hx - rr, zParam = hz - rr, per = 4 * (sx + zParam) + TAU * rr, out = [], segs = [[sx, -zParam, sx, zParam, 1, 0], [sx, zParam, -sx, zParam, 0, 1], [-sx, zParam, -sx, -zParam, -1, 0], [-sx, -zParam, sx, -zParam, 0, -1]];
  for (let i = 0; i < n; i++) { let s = i / n * per, done = false;
    for (let k = 0; k < 4 && !done; k++) { const [ax, az, ex, ez, qx, qz] = segs[k], len = hypot(ex - ax, ez - az);
      if (s <= len) { const f = len ? s / len : 0; out.push({ x: lerp(ax, ex, f) + qx * rr, z: lerp(az, ez, f) + qz * rr, nx: qx, nz: qz }); done = true; break; } s -= len;
      const al = PI / 2 * rr; if (s <= al) { const a = atan2(qz, qx) + s / rr; out.push({ x: ex + cos(a) * rr, z: ez + sin(a) * rr, nx: cos(a), nz: sin(a) }); done = true; break; } s -= al; }
    if (!done) out.push({ x: sx + rr, z: -zParam, nx: 1, nz: 0 }); }
  return out;
}

// ── materials ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// Farm material: vertex color + per-pixel drawing by kind (wood grain, worn paint, hay straws, growth rings) and two extra light terms:
//  SNOW BOUNCE: surfaces facing sideways and down get warm light reflected from sunlit snow (color × sun strength × sin of sun elevation × aB.x); without it a wall in backlight is grey-blue.
//  HAY in backlight glows along the edge (light shining through the straws). aB.y damps sky light inside the barn and under shelters (the three.js environment light does not cast shadow).
const MATS = new WeakMap();
function mats(ctx) {
  let M = MATS.get(ctx); if (M) return M;
  const uB = { value: new THREE.Color() }, BK = ctx.Q.has('farm_bounce') ? +ctx.Q.get('farm_bounce') : 1.0;
  const farm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, side: THREE.DoubleSide }); farm.customProgramCacheKey = () => 'wf-farm'; farm.name = 'farm';
  farm.onBeforeCompile = sh => { sh.uniforms.uFarmB = uB;
    sh.vertexShader = 'attribute float aM; attribute vec2 aUv, aB; varying float vM; varying vec2 vU, vBk;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM; vU = aUv; vBk = aB;');
    sh.fragmentShader = /* glsl */`uniform vec3 uFarmB; varying float vM; varying vec2 vU, vBk;
      float fh21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fh21(i), fh21(i + vec2(1., 0.)), f.x), mix(fh21(i + vec2(0., 1.)), fh21(i + vec2(1., 1.)), f.x), f.y); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      { float k = 1.; vec2 fw = fwidth(vU);
        if (vM < .5) {                                                   // painted wood: fine grain along u, paint worn in places
          float fd = smoothstep(.9, .2, fw.y * 60.), g = fvn(vec2(vU.x * 1.6, vU.y * 60.)) * .65 + fvn(vec2(vU.x * 5., vU.y * 150.)) * .35, wr = smoothstep(.60, .86, fvn(vec2(vU.x * .7 + 3.1, vU.y * 7. + 1.7)));
          k = 1. + fd * .24 * (g - .5); float l = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(1.22, 1.1, 1.) + .012, wr * .22);
        } else if (vM < 1.5) {                                           // raw weathered wood: strong grain
          float fd = smoothstep(.9, .2, fw.y * 50.), g = fvn(vec2(vU.x * 1.2, vU.y * 50.)) * .6 + fvn(vec2(vU.x * 4., vU.y * 130.)) * .4; k = 1. + fd * .44 * (g - .5);
        } else if (vM < 2.5) {                                           // hay: straws
          float fd = smoothstep(1.2, .3, fw.y * 70.), g = fvn(vec2(vU.x * 9., vU.y * 70.)) * .6 + fvn(vec2(vU.x * 23. + 7., vU.y * 160.)) * .4; k = mix(1., .76 + .5 * g, fd);
        } else if (vM < 3.5) {                                           // log end: growth rings
          float r = length(vU), ring = sin((r * 8. + .9 * fvn(vU * 3.)) * 6.2832) * .5 + .5; k = 1. - .20 * smoothstep(.3, .9, ring) * smoothstep(.6, .15, (fw.x + fw.y) * 8.) * step(r, .92);
        } else if (vM < 4.5) { k = .86 + .28 * fvn(vU * 7.); }           // stone, brick
        diffuseColor.rgb *= k; }`).replace('#include <lights_physical_pars_fragment>', /* glsl */`#include <lights_physical_pars_fragment>
      void RE_Direct_Farm( ${RE_SIG} ) {
        RE_Direct_Physical( ${RE_ARGS} );
        if (vM > 1.5 && vM < 2.5) { float nl = dot(geometryNormal, directLight.direction), back = clamp(dot(-geometryViewDir, directLight.direction), 0., 1.), rim = pow(1. - clamp(dot(geometryNormal, geometryViewDir), 0., 1.), 2.);
          reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * material.diffuseColor * ((clamp((nl + .7) / 1.7, 0., 1.) - clamp(nl, 0., 1.)) * .8 + 1.5 * rim * (.12 + .88 * back * back)); }
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Farm`).replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      { reflectedLight.indirectDiffuse *= vBk.y; reflectedLight.indirectSpecular *= vBk.y;
        vec3 upV = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); reflectedLight.indirectDiffuse += uFarmB * ((.5 - .5 * dot(normal, upV)) * vBk.x) * BRDF_Lambert(material.diffuseColor); }`); };
  farm.onBeforeRender = () => { uB.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity * max(ctx.sunDir.y, 0) * (ctx.sun.visible ? 1 : 0) * .86 * BK); uB.value.b *= .92; };
  // frosted window (barn) and glowing window (house): 2D canvas
  const frost = ctx.util.canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#232c40'; g.fillRect(0, 0, w, h); const R = rng(77);
    for (let i = 0; i < 520; i++) { const a = R() * TAU, d = pow(R(), .45) * 86, x = 64 + cos(a) * d * 1.05, y = 64 + sin(a) * d * 1.05, s = 2 + R() * 9; g.fillStyle = `rgba(${200 + R() * 40 | 0},${222 + R() * 25 | 0},246,${.05 + .32 * sst(26, 70, d)})`; g.beginPath(); g.ellipse(x, y, s, s * (.3 + R() * .5), R() * PI, 0, TAU); g.fill(); } });
  const glow = ctx.util.canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(34, 40, 3, 32, 34, 42); gr.addColorStop(0, '#fff0c0'); gr.addColorStop(.5, '#f2b458'); gr.addColorStop(1, '#a86420'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,40,20,.5)'; g.fillRect(0, 44, w, 20); });
  M = { farm, uB,
    glass: new THREE.MeshStandardMaterial({ map: frost, roughness: .45, metalness: 0 }),
    lit: new THREE.MeshStandardMaterial({ map: glow, emissiveMap: glow, emissive: new THREE.Color(2.6, 1.7, .8), roughness: .6, metalness: 0 }),
    ice: new THREE.MeshStandardMaterial({ color: '#cfe2f2', roughness: .4, metalness: 0, emissive: '#7fa6cc', emissiveIntensity: .45 }),
    snowFallback: new THREE.MeshStandardMaterial({ color: L.PAL.snow, roughness: .92, metalness: 0, side: THREE.DoubleSide }),
    shadowOnly: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }) };
  MATS.set(ctx, M); return M;
}

// ── shared kits (kit/snow, kit/trees) ──
const KITS = new WeakMap();
export async function prep(ctx) {
  if (KITS.has(ctx)) return KITS.get(ctx);
  const K = { SN: SNOW, TK: null };
  if (ctx.Q.get('farm_trees') !== '0') { try { K.TK = await TREES.build(ctx); } catch (e) { console.warn('winter_farm: kit/winter_trees failed: ' + (e && e.message)); K.TK = null; } }
  KITS.set(ctx, K); return K;
}
// snow material for the small farm parts (one shared, double-sided): from the kit, otherwise a substitute
function snowMat(ctx) {
  const K = KITS.get(ctx) || {}, M = mats(ctx); if (K.snowM) return K.snowM; let m = null;
  try { if (K.SN && K.SN.snowMaterial) { m = K.SN.snowMaterial(ctx, { ripple: .12 }); m.side = THREE.DoubleSide; } } catch (e) { m = null; }
  m = m || M.snowFallback; if (KITS.has(ctx)) K.snowM = m; return m;
}
// snow mesh from Geo: the shadow is cast by an invisible copy shifted down (low-sun snow does not stripe itself with its own shadow)
function snowMesh(ctx, S, name, cast = true) {
  const m = new THREE.Mesh(S.buildSnow(), snowMat(ctx)); m.receiveShadow = true; m.castShadow = false; m.name = name;
  if (cast) { const p = new THREE.Mesh(m.geometry, mats(ctx).shadowOnly); p.position.y = -.02; p.castShadow = true; p.name = name + ':shadow'; m.add(p); }
  return m;
}
const woodMesh = (ctx, G, name) => { const m = new THREE.Mesh(G.build(), mats(ctx).farm); m.castShadow = m.receiveShadow = true; m.name = name; return m; };
// snow cushion from the kit (kit/snow cap) or a substitute loaf; origin = centre of the footprint on top of the thing
function capOf(ctx, o) {
  const K = KITS.get(ctx) || {};
  if (K.SN && K.SN.cap) { try { return K.SN.cap(ctx, o).group; } catch (e) { console.warn('winter_farm: snow cap failed: ' + (e && e.message)); } }
  const S = new Geo(), { w = 1, d = .5, t = .12, base = () => 0 } = o, n = 26;
  surf(S, n, n, (u, v) => { const x = (u - .5) * (w + t * .5), z = (v - .5) * (d + t * .5), e = min(1 - abs(u * 2 - 1), 1 - abs(v * 2 - 1)), k = sst(0, .22, e); return [x, base(clamp(x, -w / 2, w / 2), clamp(z, -d / 2, d / 2)) + t * (k * (.8 + .4 * fbm(x * 1.3 + 5, z * 1.3, 2)) - .25 * (1 - k)), z, [.4 * (1 - k), 0, 0]]; });
  const g = new THREE.Group(); g.add(snowMesh(ctx, S, 'snowCap')); return g;
}
// snow roller along points (snow on a pole, on the sweep): thickness rad(s), ends pointed
const pillow = (S, pts, rad, sides = 6) => tube(S, pts, rad, sides, (s, a) => [cos(a * TAU) < -.25 ? .5 : 0, 0, 0], { ref: [0, 1, 0], capA: 'tip', capB: 'tip' });
// icicle: wavy cone pointing down
function icicle(I, x, y, z, len, r, ph = 0) { tube(I, seq(5, k => [x + .01 * sin(k * 1.7 + ph), y - len * k / 4, z + .01 * cos(k * 2.1 + ph)]), s => r * (1 - s) * (1 + .25 * sin(s * 9 + ph)) + .002, 6, [1, 1, 1], { ref: [1, 0, 0], capB: 'tip' }); }
// hay pile: lumpy loaf + straws sticking out of the surface (they glow in backlight); shade(x, y, z) → brightness multiplier (dusk inside the barn)
function hayHeap(G, R, { c, rad, nu = 22, nv = 11, lump = .22, strands = 220, shade = null, lat0 = -.3, flat = .45, oc = 1 }) {
  const ph = R() * TAU; G.set(M_HAY, 1, oc);
  blob(G, c, rad, nu, nv, (x, y, z, sl) => { const k = shade ? shade(c[0] + x, c[1] + y, c[2] + z) : 1, v = clamp(.5 + .9 * (fbm(x * 2.6 + ph, z * 2.6 + y * 2, 3) - .5) + .2 * sl); return mul3(mix3(C.hayD, C.hay, v), k * (.86 + .28 * v)); }, { lat0, lump, ph, flat });
  for (let i = 0; i < strands; i++) { const lat = lerp(lat0 + .12, PI / 2, pow(R(), .7)), lon = R() * TAU, cl = cos(lat), sl = sin(lat), nx = cl * cos(lon), nz = cl * sin(lon);
    const px = c[0] + rad[0] * nx, py = c[1] + rad[1] * (sl < 0 ? sl * flat : sl), pz = c[2] + rad[2] * nz, ln = .09 + .2 * R(), w = .005 + .006 * R();
    let dx = nx * .7 + (R() - .5) * 1.1, dy = sl * .5 + (R() - .62) * .9, dz = nz * .7 + (R() - .5) * 1.1; const dl = hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
    const k = shade ? shade(px, py, pz) : 1, col = mul3(mix3(C.hay, C.hayL, R()), k * (.9 + .3 * R())), a = G.v(px + dz * w, py, pz - dx * w, col, 0, 0), b = G.v(px - dz * w, py, pz + dx * w, col, 0, .012), d = G.v(px + dx * ln, py + dy * ln, pz + dz * ln, col, ln, .006); G.tri(a, b, d); }
  G.set(M_PLAIN);
}
// scattered hay straws on the snow around a point (flat tufts just above the ground)
function hayLitter(G, R, cx, cz, rad, n, gy = () => 0) {
  G.set(M_HAY); for (let i = 0; i < n; i++) { const a = R() * TAU, d = rad * pow(R(), .6), x = cx + cos(a) * d, z = cz + sin(a) * d, y = gy(x, z) + .012 + .02 * R(), an = R() * TAU, ln = .08 + .16 * R(), w = .006 + .005 * R(), col = mul3(mix3(C.hay, C.hayL, R()), .85 + .3 * R());
    const p = G.v(x - sin(an) * w, y, z + cos(an) * w, col, 0, 0), q = G.v(x + sin(an) * w, y, z - cos(an) * w, col, 0, .012), e = G.v(x + cos(an) * ln, y + .02 * R(), z + sin(an) * ln, col, ln, .006); G.tri(p, q, e); }
  G.set(M_PLAIN);
}

// ── LOG WALL: a row of logs from a to b (wall axes in plan), out = outward normal [x, z]; ys = axis heights; cuts = cut-outs { s0, s1, y0, y1 } (door, window).
//   The outer half of a log is painted (kind), the inner is raw dark wood; darker at the top and bottom (gaps between logs); the ends past the corner are light (endC). ──
function logWall(G, R, { a, b, out, ys, r = .122, ext = .24, cuts = [], sides = 10, colOut, colOut2 = null, colIn, endC, cutC, kind = M_PAINT, step = 1.1, wob = 1 }) {
  const dx = b[0] - a[0], dz = b[1] - a[1], len = hypot(dx, dz), tx = dx / len, tz = dz / len, ref = [out[0], 0, out[1]];
  ys.forEach((y, i) => {
    let segs = [[-ext, len + ext, 1, 1]];
    for (const c of cuts) if (y > c.y0 && y < c.y1) segs = segs.flatMap(q => c.s1 <= q[0] || c.s0 >= q[1] ? [q] : [[q[0], c.s0, q[2], 0], [c.s1, q[1], 0, q[3]]].filter(e => e[1] - e[0] > .04));
    const tint = .84 + .3 * R(), hue = R(), rr = r * (.95 + .09 * R()), yo = (R() - .5) * .014 * wob, ph = R() * TAU, uo = R() * 9;
    const base = mul3(mix3(colOut, colOut2 || colOut, hue * .55), tint * (i === 0 ? .8 : 1)), inn = mul3(colIn, .75 + .4 * R());
    for (const [s0, s1, e0, e1] of segs) { const n = max(1, round((s1 - s0) / step)), pts = [];
      for (let k = 0; k <= n; k++) { const s = lerp(s0, s1, k / n), wv = .011 * wob * sin(s * 1.9 + ph); pts.push([a[0] + tx * s + out[0] * wv, y + yo + .007 * wob * sin(s * 2.6 + ph * 2), a[1] + tz * s + out[1] * wv]); }
      tube(G, pts, q => rr * (1 + .04 * wob * sin(lerp(s0, s1, q) * 3.3 + ph)), sides, (q, a01) => { const an = a01 * TAU, o = cos(an), g = 1 - .45 * pow(abs(sin(an)), 2.4);
        if (o > -.1) { G.set(kind, 1, 1); return mul3(base, g); } G.set(M_WOOD, .15, .3); return mul3(inn, g); }, { ref, capA: e0 ? endC : cutC, capB: e1 ? endC : cutC, uo }); }
  });
  G.set(M_PLAIN);
}
// snow skirt around the building footprint (snow blown against the wall): H(p) → height at the wall at a point of the outline, gy = ground height in local coordinates
function skirt(S, R, hx, hz, H, gy, n = 150) {
  const ring = roundRect(hx, hz, .16, n), o1 = R() * 40, o2 = R() * 40, nq = 7;
  surf(S, n, nq, (u, v, i) => { const b = ring[i % n], hh = max(0, H(b)), wd = .45 + 1.9 * hh, q = v, d = -.05 + wd * q, x = b.x + b.nx * d, z = b.z + b.nz * d;
    const lum = 1 + .5 * (fbm(x * 1.5 + o1, z * 1.5 + o2, 3) - .5), y = gy(x, z) + (v >= 1 ? -.03 : hh * lum * pow(1 - q, 1.7) + .01); return [x, y, z, [.3 * pow(1 - q, 3), 0, 0]]; }, true);
}

// ── BARN: a small log building painted red, white log ends, white trim around the doors and the small window, a gable of vertical boards with a hayloft hatch,
//   double doors ajar with hay inside, gable roof with a thick snow cushion and icicles, snow blown against the walls, ladder, woodpile. ──
//   Local coordinates: the gable with the doors is at z = −len / 2 and faces −Z; the roof ridge runs along Z. o.ground(x, z) = ground height relative to the origin (for the snow skirt). ──
export function barn(ctx, o = {}) {
  const { w = 4.4, len = 5.8, courses = 10, dy = .21, r = .122, pitch = 33, doorX = -.35, doorW = 1.5, open = [1.2, 1.0], seed = 7, snow = 1, ground = null, extras = true } = o;
  const R = rng(seed * 7919 + 3), G = new Geo(), S = new Geo(), I = new Geo(), group = new THREE.Group(); group.name = 'barn';
  const hw = w / 2, hl = len / 2, tp = tan(pitch * PI / 180), ove = .42, ovg = .46, gy = ground || (() => 0), tv = .085, xe = hw + ove;
  const yg = i => .105 + i * dy, ysd = i => .21 + i * dy, topG = yg(courses - 1) + r, topS = ysd(courses - 1) + r, yUnder = x => topS + .012 + (hw - abs(x)) * tp, yRt = yUnder(0) + tv, yEt = yUnder(xe) + tv;
  const dBot = yg(0) + r, dTop = yg(courses - 1) - r, d0 = doorX - doorW / 2, d1 = doorX + doorW / 2, wx0 = 1.0, wx1 = 1.58, wy0 = yg(4) + r - .015, wy1 = yg(8) - r + .015, zF = -hl - r;
  const endC = [mul3(C.falu, .62), C.endL, mul3(C.endL, .88)], cutC = [C.woodD, C.woodD, C.woodD], W = { colOut: C.falu, colOut2: C.faluD, colIn: C.inner, endC, cutC, r };
  logWall(G, R, { ...W, a: [-hw, -hl], b: [hw, -hl], out: [0, -1], ys: seq(courses, yg), cuts: [{ s0: d0 + hw, s1: d1 + hw, y0: yg(0) + .05, y1: yg(courses - 1) - .05 }, { s0: wx0 + hw, s1: wx1 + hw, y0: yg(4) + .05, y1: yg(8) - .05 }] });
  logWall(G, R, { ...W, a: [hw, hl], b: [-hw, hl], out: [0, 1], ys: seq(courses, yg) });
  logWall(G, R, { ...W, a: [hw, -hl], b: [hw, hl], out: [1, 0], ys: seq(courses, ysd) });
  logWall(G, R, { ...W, a: [-hw, hl], b: [-hw, -hl], out: [-1, 0], ys: seq(courses, ysd) });
  const red = () => mul3(mix3(C.falu, C.faluD, .5 * R()), .82 + .3 * R());
  // gables: vertical boards (every other one set forward) with a slanted cut under the roof, a white horizontal trim below
  for (const sg of [-1, 1]) { const zf = sg * (hl + r * .5); let x = -hw - .1; G.set(M_PAINT);
    while (x < hw + .1) { const x1 = min(x + .13 + .07 * R(), hw + .1), za = zf + sg * (R() < .5 ? .018 : 0), zb = za + sg * .024, yb = topG - .03 - .03 * R(), c = red(), xa = x + .004, xb = x1 - .004;
      hexa(G, [[xa, yb, za], [xb, yb, za], [xb, yUnder(xb) - .004, za], [xa, yUnder(xa) - .004, za]], [[xa, yb, zb], [xb, yb, zb], [xb, yUnder(xb) - .004, zb], [xa, yUnder(xa) - .004, zb]], c, p => [p[1] + xa * 7, p[0]]); x = x1; }
    box(G, 0, topG + .02, zf + sg * .05, w + .34, .085, .03, C.trim, R() * 5); }
  // hayloft hatch in the gable: boards, battens along Z, white frame
  { const z = zF - .01, y0 = topG + .15, y1 = y0 + .76, hh = .35; G.set(M_PAINT);
    for (let k = 0; k < 4; k++) box(G, -hh + (k + .5) * hh / 2, (y0 + y1) / 2, z, hh / 2 - .006, y1 - y0, .026, red(), R() * 5);
    for (const y of [y0 + .11, y1 - .11]) box(G, 0, y, z - .022, 2 * hh - .03, .075, .018, C.trim, R() * 5);
    beam(G, [-hh + .04, y0 + .15, z - .022], [hh - .04, y1 - .15, z - .022], .018, .07, C.trim);
    for (const sx of [-1, 1]) box(G, sx * (hh + .045), (y0 + y1) / 2, z + .004, .085, y1 - y0 + .17, .034, C.trim, R() * 5);
    for (const y of [y0 - .042, y1 + .042]) box(G, 0, y, z + .004, 2 * hh + .17, .085, .034, C.trim, R() * 5);
    G.set(M_IRON); box(G, hh - .08, (y0 + y1) / 2, z - .04, .05, .09, .012, C.iron); }
  // door frame: white jambs and lintel, reveal, threshold
  G.set(M_PAINT); for (const x of [d0 - .07, d1 + .07]) box(G, x, (dBot + dTop) / 2 + .02, zF - .012, .15, dTop - dBot + .12, .034, C.trim, R() * 5);
  box(G, doorX, dTop + .075, zF - .014, doorW + .42, .16, .038, C.trim, R() * 5); box(G, doorX, dTop + .165, zF - .03, doorW + .5, .03, .08, C.trimD);
  for (const x of [d0 + .012, d1 - .012]) box(G, x, (dBot + dTop) / 2, -hl, .028, dTop - dBot, 2 * r + .02, C.trimD, R() * 5);
  G.set(M_WOOD); box(G, doorX, dBot + .012, -hl, doorW, .03, 2 * r + .06, C.greyD, R() * 5);
  // door leaves: boards + white battens along Z on both sides + strap hinges; open = [left (at +X), right (at −X)] in radians
  const leaf = () => { const wl = doorW / 2 - .012, hl2 = dTop - dBot - .03, n = 5, pw = wl / n; G.set(M_PAINT);
    for (let k = 0; k < n; k++) box(G, (k + .5) * pw, hl2 / 2, 0, pw - .006, hl2 - (k % 2) * .014, .03, red(), R() * 5);
    for (const sg of [-1, 1]) { const zz = sg * .026; box(G, wl / 2, hl2 - .2, zz, wl - .04, .1, .022, C.trim, R() * 5); box(G, wl / 2, .2, zz, wl - .04, .1, .022, C.trim, R() * 5); beam(G, [.06, .27, zz], [wl - .06, hl2 - .27, zz], .022, .095, C.trim); }
    G.set(M_IRON); for (const y of [.2, hl2 - .2]) box(G, .16, y, -.042, .32, .034, .008, C.iron); };
  G.at(TR(d1 - .012, dBot + .02, zF - .03, -open[0], 0, 0, -1), leaf); G.at(TR(d0 + .012, dBot + .02, zF - .03, open[1]), leaf);
  // small gable window: white frame, muntins, frosted glass
  { const xm = (wx0 + wx1) / 2, ym = (wy0 + wy1) / 2, ww = wx1 - wx0, wh = wy1 - wy0, z = zF - .012; G.set(M_PAINT);
    for (const sx of [-1, 1]) box(G, xm + sx * (ww / 2 + .04), ym, z, .085, wh + .17, .034, C.trim, R() * 5);
    for (const sy of [-1, 1]) box(G, xm, ym + sy * (wh / 2 + .04), z, ww + .17, .085, .034, C.trim, R() * 5);
    box(G, xm, ym - wh / 2 - .09, z - .02, ww + .24, .028, .07, C.trimD); box(G, xm, ym, -hl - .04, .028, wh, .03, C.trim); box(G, xm, ym, -hl - .04, ww, .028, .03, C.trim);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), mats(ctx).glass); gl.position.set(xm, ym, -hl - .02); gl.rotation.y = PI; group.add(gl); }
  // interior: dark floor, hay pile behind the doors (light at the doors, darkening toward the back), hay over the threshold
  G.set(M_WOOD, .1, .2); box(G, 0, .12, 0, w - 2 * r, .04, len - 2 * r, C.dark);
  const shade = (x, y, z) => lerp(1, .22, sst(-hl + .1, -hl + 2.4, z));
  hayHeap(G, R, { c: [doorX - .15, .16, -hl + 1.15], rad: [1.25, 1.05, 1.15], shade, strands: 260, oc: .55, lump: .28 });
  hayHeap(G, R, { c: [doorX + .1, dBot - .02, zF - .12], rad: [.62, .13, .38], strands: 70, lat0: 0, nu: 14, nv: 5, lump: .35 });
  hayLitter(G, R, doorX + .1, zF - .7, 1.0, 90, (x, z) => gy(x, z) + .02);
  // roof: two boards with an overhang, white gable trim, eave boards, truss ends in the gable, rafter ends under the eave
  for (const sg of [-1, 1]) { const z0 = -hl - ovg, z1 = hl + ovg; G.set(M_WOOD, 1.25, .7);
    hexa(G, [[0, yRt - tv, z0], [sg * xe, yEt - tv, z0], [sg * xe, yEt - tv, z1], [0, yRt - tv, z1]], [[0, yRt, z0], [sg * xe, yEt, z0], [sg * xe, yEt, z1], [0, yRt, z1]], p => mul3(C.greyD, .75 + .2 * fbm(p[2] * 3, p[0] * 9, 2)), p => [p[0] * 1.2, p[2]]);
    G.set(M_PAINT); for (const z of [z0 - .016, z1 + .016]) beam(G, [-sg * .03, yRt - .06, z], [sg * (xe + .03), yEt - .06, z], .032, .15, C.trim, { uo: R() * 5 });
    G.set(M_WOOD, 1.15, .85); beam(G, [sg * (xe + .012), yEt - .07, z0], [sg * (xe + .012), yEt - .07, z1], .13, .026, C.grey, { up: [sg, 0, 0], uo: R() * 5 });
    for (let k = 0; k < 9; k++) { const z = lerp(-hl + .2, hl - .2, k / 8); beam(G, [sg * (hw + .06), yUnder(hw + .06) - .05, z], [sg * (xe - .03), yUnder(xe - .03) - .05, z], .05, .085, mul3(C.grey, .8 + .3 * R()), { uo: R() * 5 }); } }
  G.set(M_WOOD, 1.1, .85); for (const [x, y] of [[0, yUnder(0) - .13], [-1.3, yUnder(1.3) - .13], [1.3, yUnder(1.3) - .13]]) for (const sg of [-1, 1]) { const c = mul3(C.grey, .9);
    tube(G, [[x, y, sg * (hl - .1)], [x, y, sg * (hl + ovg - .07)]], .078, 9, c, { ref: [0, 1, 0], capB: [mul3(c, .8), C.endL, C.end] }); }
  // snow: thick cushion on the roof (from the kit), icicles at the eaves, snow skirt around the walls (cleared at the doors, clumps along the sides of the path)
  if (snow > 0) { const rho = .32, cap = capOf(ctx, { w: 2 * xe + .08, d: len + 2 * ovg + .08, t: .40 * snow, seed: seed + 3, round: .08, overhang: .17, sag: .11, base: (x, z) => -(sqrt(x * x + rho * rho) - rho) * tp }); cap.position.set(0, yRt, 0); group.add(cap);
    const ic = (sg, z, ln) => icicle(I, sg * (xe + .12 + .05 * R()), yEt - .02 - .07 * R(), z, ln, .012 + .012 * R(), R() * 6);
    for (let k = 0; k < 9; k++) ic(-1, lerp(-hl - ovg + .1, -hl + 1.5, pow(R(), 1.4)), .1 + .36 * R()); for (let k = 0; k < 7; k++) ic(-1, lerp(-hl + 1.6, hl + ovg, R()), .08 + .22 * R());
    for (let k = 0; k < 12; k++) ic(1, lerp(-hl - ovg + .1, hl + ovg - .1, R()), .08 + .3 * R());
    const o1 = R() * 30;
    skirt(S, R, hw + r, hl + r, b => { const front = b.nz < -.5, dd = front ? abs(b.x - doorX) : 9, f = sst(.7, 1.15, dd), bank = front ? .2 * max(0, 1 - abs(dd - 1.1) / .35) : 0;
      return (.2 + .26 * fbm(b.x * .6 + o1, b.z * .6 + 3, 2) + (b.nx > .5 ? .16 : 0) + (b.nz > .5 ? .1 : 0)) * (.05 + .95 * f) * snow + bank; }, gy);
    for (const x of [wx0 + .29]) pillow(S, [[x - .34, wy0 - .07, zF - .05], [x, wy0 - .06, zF - .055], [x + .34, wy0 - .07, zF - .05]], () => .035, 6);
    pillow(S, [[d0 - .22, dTop + .2, zF - .05], [doorX, dTop + .21, zF - .055], [d1 + .22, dTop + .2, zF - .05]], s => .03 + .012 * sin(s * 9), 6); }
  // extras: ladder to the hayloft, woodpile by the east wall with snow, wooden bucket, snow shovel
  if (extras) { G.set(M_WOOD);
    const lx = 1.95, p0 = [lx, gy(lx, zF - 1.0), zF - 1.0], p1 = [lx - .1, topG + .9, zF - .1], nr = 9;
    for (const sg of [-1, 1]) beam(G, add3(p0, [.24 * sg, 0, 0]), add3(p1, [.24 * sg, 0, 0]), .04, .06, mul3(C.grey, .85 + .25 * R()), { up: [0, 0, -1], uo: R() * 5 });
    for (let k = 1; k < nr; k++) { const q = lerp3(p0, p1, k / nr); tube(G, [add3(q, [-.27, 0, 0]), add3(q, [.27, 0, 0])], .017, 6, mul3(C.greyL, .8 + .3 * R()), { ref: [0, 1, 0] }); if (snow > 0 && k < nr - 1) pillow(S, [add3(q, [-.2, .022, 0]), add3(q, [0, .026, 0]), add3(q, [.2, .022, 0])], () => .017, 5); }
    const wz0 = -.9, wz1 = 1.7, wx = hw + r + .05, rows = 6; for (let j = 0; j < rows; j++) { let z = wz0 + .04 * R(); while (z < wz1) { const rr = .05 + .035 * R(), y = gy(wx, z) + .08 + j * .135 + .02 * R(), c = mul3(mix3(lin(L.PAL.birch), C.woodL, R()), .7 + .3 * R()), ln = .42 + .06 * R();
      tube(G, [[wx - .02, y, z + rr], [wx + ln, y, z + rr]], rr, 7, (s, a) => (a > .3 && a < .7 ? mul3(C.woodL, .9) : c), { ref: [0, 1, 0], capB: [mul3(C.woodL, .8), C.endL, C.end] }); z += 2 * rr + .008; } }
    if (snow > 0) { const cp = capOf(ctx, { w: .5, d: wz1 - wz0 + .1, t: .13, seed: seed + 9, round: .5 }); cp.position.set(wx + .22, gy(wx, 0) + .1 + rows * .135, (wz0 + wz1) / 2); group.add(cp); }
    for (const x of [wx + .49]) for (const z of [wz0 - .06, wz1 + .06]) beam(G, [x, gy(x, z) - .1, z], [x, gy(x, z) + 1.05, z], .05, .05, C.greyD);
    const bx = d0 - .75, bz = zF - .32, by = gy(bx, bz) + .02;   // bucket by the doors
    surf(G, 12, 3, (u, v) => { const a = u * TAU, rr = .13 + .03 * v, c = mul3(mix3(C.woodL, C.grey, .5 + .5 * sin(a * 6)), (v > .25 && v < .4) || v > .9 ? .35 : .9); return [bx + cos(a) * rr, by + v * .27, bz + sin(a) * rr, c, v * .27, a * .13]; }, true);
    G.set(M_IRON); tube(G, seq(7, k => { const a = k / 6 * PI; return [bx + cos(a) * .15, by + .27 + sin(a) * .12, bz]; }), .006, 5, C.iron);
    G.set(M_WOOD); const sx = d1 + .95, zParam = zF - .14; beam(G, [sx, gy(sx, zParam) + .02, zParam - .22], [sx + .04, 1.45, zParam + .02], .032, .032, C.greyL, { up: [1, 0, 0] }); box(G, sx - .01, gy(sx, zParam) + .2, zParam - .2, .3, .36, .02, mul3(C.grey, .9), R() * 3); }
  group.add(woodMesh(ctx, G, 'barn:wood')); if (S.tris) group.add(snowMesh(ctx, S, 'barn:snow', false));
  if (I.tris) { const im = new THREE.Mesh(I.build(), mats(ctx).ice); im.castShadow = false; im.name = 'barn:ice'; group.add(im); }
  return { group, door: V3(doorX, dBot, zF), doorW, ridge: yRt, eave: yEt, half: [hw, hl], tris: G.tris + S.tris + I.tris };
}

// ── FENCE (riukuaita): pairs of posts tied with withies, split rails stacked diagonally between them; snow rollers on the rails, caps on the posts, drifts at the feet.
//   pts = [[x, z], …] in group coordinates, ground(x, z) = ground height, h = height of the top rail, rise = rise of the rails, lod 1 = fewer parts (fence in the distance). ──
export function fence(ctx, o = {}) {
  const { pts, ground = () => 0, h = 1.7, seed = 1, step = 1.15, rise = .34, gap = .52, snow = 1, lod = 0 } = o;
  const R = rng(seed * 4447 + 11), G = new Geo(), S = new Geo(), group = new THREE.Group(); group.name = 'fence';
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], 0, p[1])), false, 'centripetal'), Ltot = curve.getLength(), P = s => { const u = clamp(s / Ltot), p = curve.getPointAt(u), t = curve.getTangentAt(u); return [p.x, p.z, t.x, t.z]; };
  const n = max(1, round(Ltot / step)), posts = [], grey = () => mul3(mix3(C.grey, R() < .5 ? C.greyD : C.greyL, R()), .78 + .4 * R());
  for (let k = 0; k <= n; k++) { const [x, z, tx, tz] = P(k / n * Ltot), nx = -tz, nz = tx, y0 = ground(x, z); posts.push([x, z]);
    for (const sg of [-1, 1]) { const hh = h + .1 + .3 * R(), lx = (R() - .5) * .08, lz = (R() - .5) * .08, off = .052 + .012 * R(), bx = x + nx * off * sg + tx * (R() - .5) * .06, bz = z + nz * off * sg + tz * (R() - .5) * .06, c = grey();
      G.set(M_WOOD); tube(G, [[bx, y0 - .12, bz], [bx + lx * .5, y0 + hh * .5, bz + lz * .5], [bx + lx, y0 + hh, bz + lz]], q => .032 - .009 * q, lod ? 5 : 7, c, { ref: [tx, 0, tz], capB: [mul3(c, .85), C.endL, C.end], uo: R() * 5 });
      if (snow > 0) blob(S, [bx + lx, y0 + hh + .01, bz + lz], [.055, .05 + .035 * R(), .055], 7, 4, (px, py, pz, sl) => [sl < .1 ? .4 : 0, 0, 0], { lat0: -.6, lump: .2, ph: R() * 6 }); }
    G.set(M_WOOD); for (const yb of [.42, .93, 1.43]) { const yy = y0 + yb * h / 1.7 + (R() - .5) * .08, loop = seq(9, q => { const an = q / 8 * TAU; return [x + nx * cos(an) * .1 + tx * sin(an) * .045, yy + .012 * sin(an * 2), z + nz * cos(an) * .1 + tz * sin(an) * .045]; });
      if (!lod) tube(G, loop, .011, 5, mul3(C.woodD, .6 + .3 * R())); }
    if (snow > 0) blob(S, [x, y0 - .03, z], [.3 + .12 * R(), .1 + .06 * R(), .3 + .12 * R()], 9, 4, () => [0, 0, 0], { lat0: 0, lump: .3, ph: R() * 6 }); }
  const span = (h - .1) / rise;   // horizontal length of a rail from the ground to the top
  for (let s0 = -span + gap * R(); s0 < Ltot - .7; s0 += gap * (.85 + .3 * R())) {
    const sa = max(s0, 0), sb = min(s0 + span * (.97 + .1 * R()), Ltot), ln = sb - sa; if (ln < .7) continue;
    const m = max(2, ceil(ln / .8)), rb = .033 + .008 * R(), rt = .017 + .005 * R(), kR = rise * (.96 + .08 * R()), lat = (R() - .5) * .024, c = grey(), ph = R() * 6, rail = [];
    for (let k = 0; k <= m; k++) { const s = lerp(sa, sb, k / m), [x, z, tx, tz] = P(s); rail.push([x - tz * lat, ground(x, z) + .03 + (s - s0) * kR + .012 * sin(s * 1.3 + ph), z + tx * lat]); }
    const rr = q => lerp(rb, rt, clamp((lerp(sa, sb, q) - s0) / span)), ec = [mul3(c, .8), C.endL, C.end];
    G.set(M_WOOD); tube(G, rail, rr, lod ? 5 : 6, c, { capA: ec, capB: ec, uo: R() * 9 });
    if (snow > 0) { const at = q => { const f = clamp(q) * m, i = min(m - 1, floor(f)); return lerp3(rail[i], rail[i + 1], f - i); }; let q0 = .05 + .08 * R();
      while (q0 < .96) { const q1 = min(.985, q0 + (.1 + .3 * R()) * (4.8 / ln)), np = max(2, ceil((q1 - q0) * ln / (lod ? .5 : .24))), y0 = at(q0)[1] - ground(at(q0)[0], at(q0)[2]);
        if (y0 > .14 && (q1 - q0) * ln > .12) pillow(S, seq(np + 1, k => { const q = lerp(q0, q1, k / np), p = at(q); return [p[0], p[1] + rr(q) * .8 + .012, p[2]]; }), s => (rr(lerp(q0, q1, s)) * .95 + .016 + .008 * sin(s * 13 + ph)) * (.45 + .55 * pow(sin(PI * clamp(s, .02, .98)), .45)), lod ? 5 : 6);
        q0 = q1 + (.015 + .06 * R()) * (4.8 / ln); } }
  }
  group.add(woodMesh(ctx, G, 'fence:wood')); if (S.tris) group.add(snowMesh(ctx, S, 'fence:snow'));
  return { group, length: Ltot, posts, tris: G.tris + S.tris };
}

// ── HAY SLED: two runners with curved noses, posts, crossbars, a slatted basket of battens and four stakes, a loose hay pile (load 0–1), shafts lying in the snow.
//   Local coordinates: front toward +X, length ~2.5 m (4.6 m with shafts), width 1.1 m; top of the hay at load .7 ≈ 1.5 m. ──
export function haySled(ctx, o = {}) {
  const { load = .7, seed = 3, shafts = true, snow = 1, ground = () => 0 } = o, R = rng(seed * 331 + 5), G = new Geo(), S = new Geo(), group = new THREE.Group(); group.name = 'haySled';
  const wd = () => mul3(mix3(C.grey, R() < .5 ? C.woodL : C.greyD, .25 + .5 * R()), .8 + .35 * R());
  for (const zParam of [-.38, .38]) { const pts = []; for (let k = 0; k <= 6; k++) pts.push([lerp(-1.22, .68, k / 6), .048, zParam]); for (let k = 1; k <= 9; k++) { const a = k / 9 * 2.2; pts.push([.68 + .46 * sin(a), .048 + .46 * (1 - cos(a)), zParam]); }
    const c = wd(); G.set(M_WOOD); sweepRect(G, pts, .058, s => .09 - .03 * sst(.55, 1, s), (s, f) => f === 2 ? mul3(C.iron, 1.6) : c, { uo: R() * 5 });
    for (const x of [-.92, -.1, .58]) box(G, x, .235, zParam, .055, .29, .06, wd(), R() * 5);
    if (snow > 0) pillow(S, [[.86, .5, zParam], [1.0, .68, zParam], [1.07, .82, zParam]], s => .03 + .012 * sin(s * 3), 5); }
  G.set(M_WOOD); for (const x of [-.92, -.1, .58]) box(G, x, .41, 0, .075, .07, 1.04, wd(), R() * 5);
  for (const zParam of [-.47, .47]) box(G, -.16, .47, zParam, 2.16, .06, .055, wd(), R() * 5);
  for (let k = 0; k < 5; k++) box(G, -.16, .455, lerp(-.36, .36, k / 4), 2.1, .022, .15, wd(), R() * 5);
  for (const sx of [-1.12, .78]) for (const zParam of [-.5, .5]) beam(G, [sx, .4, zParam], [sx + (sx < 0 ? -.07 : .07), 1.22, zParam * 1.1], .05, .05, wd(), { uo: R() * 5 });
  for (const zParam of [-1, 1]) for (const y of [.7, .98]) beam(G, [-1.16 - (y - .4) * .085, y, zParam * (.5 + (y - .4) * .06) + zParam * .03], [.82 + (y - .4) * .085, y, zParam * (.5 + (y - .4) * .06) + zParam * .03], .02, .085, wd(), { uo: R() * 5 });
  for (const y of [.7, .98]) beam(G, [-1.19 - (y - .4) * .085, y, -.52 - (y - .4) * .06], [-1.19 - (y - .4) * .085, y, .52 + (y - .4) * .06], .02, .085, wd(), { up: [0, 1, 0], uo: R() * 5 });
  if (shafts) for (const zParam of [-1, 1]) { const c = wd(), a = [.72, .3, zParam * .36], b = [2.0, ground(2.0, zParam * .5) + .1, zParam * .52], e = [3.35, ground(3.35, zParam * .62) + .045, zParam * .62]; G.set(M_WOOD);
    tube(G, [a, lerp3(a, b, .5), b, lerp3(b, e, .5), e], s => .034 - .012 * s, 7, c, { capB: [mul3(c, .8), C.endL, C.end], uo: R() * 5 });
    if (snow > 0) pillow(S, [lerp3(b, e, .1), lerp3(b, e, .5), lerp3(b, e, .92)].map(p => add3(p, [0, .03, 0])), () => .03, 5); }
  if (load > 0) { const hz = .5 + .12 * load, top = .46 + 1.05 * load;
    hayHeap(G, R, { c: [-.3 + .1 * load, .47, 0], rad: [.98 + .2 * load, top - .47, hz], nu: 26, nv: 12, lump: .26, strands: 330, lat0: 0 });
    hayHeap(G, R, { c: [.45, .47, .05], rad: [.5, .28 + .2 * load, .46], nu: 16, nv: 7, lump: .35, strands: 90, lat0: 0 });
    hayLitter(G, R, -.2, 0, 1.7, 110, ground); }
  if (snow > 0) for (const zParam of [-.38, .38]) blob(S, [-.2, ground(-.2, zParam) - .03, zParam], [1.25, .075, .13], 14, 3, () => [.15, .4, 0], { lat0: 0, lump: .3, ph: R() * 6 });
  group.add(woodMesh(ctx, G, 'sled:wood')); if (S.tris) group.add(snowMesh(ctx, S, 'sled:snow', false));
  return { group, top: V3(-.25, .46 + 1.05 * load, 0), tris: G.tris + S.tris };
}

// ── WELL WITH SWEEP: log curb (origin at its centre), forked post at distance `reach` on +X, sweep with a counterweight (long end above the curb, raised by `tilt` rad),
//   pole with a wooden bucket, snow on the curb and the sweep, ice and icicles by the curb. ──
export function well(ctx, o = {}) {
  const { tilt = .5, seed = 5, snow = 1, ground = () => 0 } = o, R = rng(seed * 733 + 1), G = new Geo(), S = new Geo(), I = new Geo(), group = new THREE.Group(); group.name = 'well';
  const longA = 4.85, shortA = 2.25, reach = longA * cos(tilt) + .2, piv = [reach, 3.6, 0], grey = () => mul3(mix3(C.grey, R() < .5 ? C.greyD : C.greyL, R()), .8 + .35 * R());
  const hc = .5, rl = .085, W = { colOut: C.grey, colOut2: C.greyD, colIn: mul3(C.greyD, .5), endC: [mul3(C.grey, .7), C.endL, C.end], cutC: [C.woodD, C.woodD, C.woodD], r: rl, ext: .17, kind: M_WOOD, sides: 8, step: .7 };
  logWall(G, R, { ...W, a: [-hc, -hc], b: [hc, -hc], out: [0, -1], ys: seq(4, i => .09 + i * .17) }); logWall(G, R, { ...W, a: [hc, hc], b: [-hc, hc], out: [0, 1], ys: seq(4, i => .09 + i * .17) });
  logWall(G, R, { ...W, a: [hc, -hc], b: [hc, hc], out: [1, 0], ys: seq(4, i => .175 + i * .17) }); logWall(G, R, { ...W, a: [-hc, hc], b: [-hc, -hc], out: [-1, 0], ys: seq(4, i => .175 + i * .17) });
  G.set(M_PLAIN, 0, .1); box(G, 0, .34, 0, 2 * hc - .12, .02, 2 * hc - .12, [.012, .02, .035]);
  G.set(M_WOOD); for (let k = 0; k < 3; k++) box(G, -.36 + k * .19, .79, 0, .18, .03, 1.3, grey(), R() * 5);
  // post with a fork and a pin
  const tc = grey(); tube(G, [[reach, ground(reach, 0) - .15, 0], [reach + .03, 1.5, 0], [reach, 2.95, 0]], s => .115 - .03 * s, 9, tc, { ref: [1, 0, 0], uo: R() * 5 });
  for (const zParam of [-1, 1]) tube(G, [[reach, 2.85, zParam * .03], [reach, 3.3, zParam * .15], [reach + .02, 3.95, zParam * .19]], s => .07 - .02 * s, 8, tc, { ref: [1, 0, 0], capB: [mul3(tc, .8), C.endL, C.end], uo: R() * 5 });
  G.set(M_IRON); tube(G, [[reach, 3.6, -.25], [reach, 3.6, .25]], .018, 6, C.iron, { ref: [0, 1, 0] });
  // sweep: thick end with the counterweight down, thin end up over the curb
  const dir = [-cos(tilt), sin(tilt), 0], butt = add3(piv, dir, -shortA), tip = add3(piv, dir, longA), sc = grey(), sw = seq(9, k => { const q = k / 8, p = lerp3(butt, tip, q); return [p[0], p[1] - .1 * pow(max(q - .32, 0) / .68, 2), p[2]]; });
  G.set(M_WOOD); tube(G, sw, s => .078 - .043 * s, 9, sc, { ref: [0, 1, 0], capA: [mul3(sc, .8), C.endL, C.end], capB: [mul3(sc, .8), C.endL, C.end], uo: R() * 5 });
  const cw = add3(butt, dir, .5), cc = mul3(C.greyD, .9); tube(G, [add3(cw, dir, -.4), add3(cw, dir, .4)].map(p => add3(p, [0, -.17, 0])), .13, 10, cc, { ref: [0, 1, 0], capA: [mul3(cc, .8), C.endL, C.end], capB: [mul3(cc, .8), C.endL, C.end] });
  G.set(M_IRON); for (const q of [-.25, .25]) { const p = add3(cw, dir, q); tube(G, seq(9, k => { const a = k / 8 * TAU; return [p[0], p[1] - .08 + cos(a) * .2, p[2] + sin(a) * .15]; }), .012, 5, C.iron); }
  G.set(M_STONE); blob(G, add3(butt, [0, -.42, 0]), [.2, .17, .19], 10, 7, (x, y) => mul3(mix3(C.stone, C.stoneD, .5 - y * 2), 1.2), { lump: .3, ph: 2 });
  G.set(M_IRON); tube(G, [add3(butt, [0, -.06, 0]), add3(butt, [0, -.27, 0])], .01, 5, C.iron);
  // pole with a bucket
  const tp2 = sw[8], by = .98, pole = seq(5, k => [tp2[0] + .02 * sin(k), lerp(tp2[1] - .12, by + .42, k / 4), tp2[2]]); G.set(M_WOOD); tube(G, pole, .019, 6, grey(), { ref: [1, 0, 0], uo: R() * 5 });
  G.set(M_IRON); tube(G, seq(9, k => { const a = k / 8 * TAU; return [tp2[0] + cos(a) * .05, tp2[1] - .07 + sin(a) * .07, tp2[2]]; }), .008, 5, C.iron);
  tube(G, seq(7, k => { const a = k / 6 * PI; return [tp2[0] + cos(a) * .16, by + .3 + sin(a) * .13, tp2[2]]; }), .007, 5, C.iron);
  G.set(M_WOOD); surf(G, 14, 4, (u, v) => { const a = u * TAU, rr = .14 + .035 * v, c = mul3(mix3(C.woodL, C.grey, .5 + .5 * sin(a * 7)), (v > .2 && v < .34) || v > .86 ? .32 : .95); return [tp2[0] + cos(a) * rr, by + v * .3, tp2[2] + sin(a) * rr, c, v * .3, a * .14]; }, true);
  G.set(M_PLAIN, .3, .3); surf(G, 14, 1, (u, v) => { const a = u * TAU; return [tp2[0] + cos(a) * .13 * v, by + .05, tp2[2] + sin(a) * .13 * v, C.dark]; }, true);
  if (snow > 0) { for (const [ax, az, bx, bz] of [[-hc - .1, -hc, hc + .1, -hc], [-hc - .1, hc, hc + .1, hc], [hc, -hc - .1, hc, hc + .1]]) pillow(S, seq(6, k => [lerp(ax, bx, k / 5), .09 + 3 * .17 + rl + .03 + (ax === bx ? .085 : 0), lerp(az, bz, k / 5)]), s => .07 + .02 * sin(s * 7 + ax), 7);
    let q = .36; while (q < .95) { const q1 = min(.97, q + .08 + .2 * R()), a = lerp3(butt, tip, q), b = lerp3(butt, tip, q1), rr = .078 - .043 * (q + q1) / 2, sag = t => -.1 * pow(max(t - .32, 0) / .68, 2);
      pillow(S, seq(5, k => { const t = lerp(q, q1, k / 4), p = lerp3(a, b, k / 4); return [p[0], p[1] + sag(t) + rr * .8 + .012, p[2]]; }), s => (rr * .9 + .02) * (.5 + .5 * pow(sin(PI * clamp(s, .03, .97)), .5)), 6); q = q1 + .03 + .08 * R(); }
    pillow(S, [add3(cw, dir, -.36), cw, add3(cw, dir, .36)].map(p => add3(p, [0, -.04, 0])), () => .09, 7); blob(S, [reach, 3.36, 0], [.11, .07, .12], 8, 4, () => [0, 0, 0], { lat0: -.3, lump: .2 });
    const o1 = R() * 20; skirt(S, R, hc + rl, hc + rl, b => .1 + .12 * fbm(b.x * 1.4 + o1, b.z * 1.4, 2) - (b.nx < -.5 ? .1 : 0), ground, 60);
    blob(S, [reach, ground(reach, 0) - .04, 0], [.5, .16, .5], 12, 4, () => [0, 0, 0], { lat0: 0, lump: .3, ph: 4 });
    surf(S, 22, 5, (u, v) => { const a = u * TAU, rr = (.75 + .28 * sin(a * 3 + 1) + .15 * sin(a * 5)) * v, x = -hc - .55 + cos(a) * rr * .8, z = .1 + sin(a) * rr; return [x, ground(x, z) + .012 * (1 - v * v) + .004, z, [0, .5 * (1 - v), 1 - .8 * v * v]]; }, true);   // frozen spilled water
    for (let k = 0; k < 6; k++) icicle(I, -hc - rl - .02, .09 + 3 * .17 + .02, lerp(-.4, .4, R()), .1 + .22 * R(), .012 + .01 * R(), R() * 6); icicle(I, tp2[0] + .1, by + .02, tp2[2] + .05, .16, .014, 1); }
  group.add(woodMesh(ctx, G, 'well:wood')); if (S.tris) group.add(snowMesh(ctx, S, 'well:snow'));
  if (I.tris) { const im = new THREE.Mesh(I.build(), mats(ctx).ice); im.name = 'well:ice'; group.add(im); }
  return { group, reach, upright: V3(reach, 0, 0), bucket: V3(tp2[0], by, tp2[2]), tip: V3(...tp2), tris: G.tris + S.tris + I.tris };
}

// chimney smoke: instanced puffs facing the camera, position is a pure function of ctx.U.time; origin = chimney mouth
function smoke(ctx, { n = 18, wind = [1, 0, .25], life = 10 } = {}) {
  const g = new THREE.InstancedBufferGeometry(), R = rng(91), aS = []; for (let i = 0; i < n; i++) aS.push((i + R() * .6) / n, .85 + .3 * R(), .8 + .5 * R(), R());
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(aS), 4)); g.instanceCount = n;
  const uC = { value: new THREE.Color(1, .9, .78) }, m = ctx.keepAlpha(new THREE.ShaderMaterial({ depthWrite: false, uniforms: { uTime: ctx.U.time, uWind: { value: V3(...wind) }, uLife: { value: life }, uCol: uC },
    vertexShader: /* glsl */`attribute vec4 aS; uniform float uTime, uLife; uniform vec3 uWind; varying vec2 vQ; varying float vA;
      void main(){ float ph = fract(uTime / uLife * aS.y + aS.x), age = ph * uLife; vec3 p = vec3(0., age * (1.25 - .05 * age), 0.) + uWind * (pow(age, 1.4) * .16);
        p.xz += vec2(sin(age * .9 + aS.w * 40.), cos(age * .7 + aS.w * 23.)) * (.05 + .05 * age); float size = (.22 + .26 * age) * aS.z; vA = smoothstep(0., .06, ph) * (1. - smoothstep(.4, 1., ph));
        vec4 mv = modelViewMatrix * vec4(p, 1.); mv.xy += position.xy * size; gl_Position = projectionMatrix * mv; vQ = position.xy; }`,
    fragmentShader: 'uniform vec3 uCol; varying vec2 vQ; varying float vA; void main(){ float a = smoothstep(1., .15, length(vQ)); gl_FragColor = vec4(uCol * (.8 + .2 * vQ.y), a * a * vA * .5); }' }));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.name = 'smoke';
  mesh.onBeforeRender = () => { const k = ctx.sun.intensity / 6; uC.value.setRGB(.5 + .6 * ctx.sun.color.r * k, .5 + .5 * ctx.sun.color.g * k, .55 + .42 * ctx.sun.color.b * k); };
  return mesh;
}

// ── HOUSE (in the distance): log cabin of grey-brown logs, white window frames with light inside, door with a small roof, brick chimney with smoke, snow on the roof.
//   Local coordinates: the front with the door and windows at z = −d / 2 faces −Z, ridge along X. ──
export function farmhouse(ctx, o = {}) {
  const { w = 8.2, d = 5.6, courses = 12, dy = .22, seed = 9, snow = 1, smoke: withSmoke = true, ground = () => 0 } = o, R = rng(seed * 577 + 9), G = new Geo(), S = new Geo(), group = new THREE.Group(); group.name = 'farmhouse';
  const hw = w / 2, hd = d / 2, r = .125, tp = tan(36 * PI / 180), ov = .5, yg = i => .11 + i * dy, ysd = i => .22 + i * dy, topG = yg(courses - 1) + r, topS = ysd(courses - 1) + r, zF = -hd - r, lit = mats(ctx).lit;
  const yUnder = z => topG + .012 + (hd - abs(z)) * tp, ze = hd + ov, yRt = yUnder(0) + .09, yEt = yUnder(ze) + .09;
  const wins = [[-.4, 1.0, .8, .9], [2.5, 1.0, .8, .9]], door = [-2.6, .95, 2.0], cuts = [...wins.map(q => ({ s0: q[0] - q[2] / 2 + hw, s1: q[0] + q[2] / 2 + hw, y0: q[1], y1: q[1] + q[3] })), { s0: door[0] - door[1] / 2 + hw, s1: door[0] + door[1] / 2 + hw, y0: .2, y1: door[2] }];
  const W = { colOut: C.cabin, colOut2: C.cabinD, colIn: C.dark, endC: [mul3(C.cabin, .7), C.endL, C.end], cutC: [C.woodD, C.woodD, C.woodD], r, kind: M_WOOD, sides: 7, step: 4, wob: .6 };
  logWall(G, R, { ...W, a: [-hw, -hd], b: [hw, -hd], out: [0, -1], ys: seq(courses, yg), cuts }); logWall(G, R, { ...W, a: [hw, hd], b: [-hw, hd], out: [0, 1], ys: seq(courses, yg) });
  const sideCut = [{ s0: d / 2 - .4, s1: d / 2 + .4, y0: 1.0, y1: 1.9 }];
  logWall(G, R, { ...W, a: [hw, -hd], b: [hw, hd], out: [1, 0], ys: seq(courses, ysd), cuts: sideCut }); logWall(G, R, { ...W, a: [-hw, hd], b: [-hw, -hd], out: [-1, 0], ys: seq(courses, ysd), cuts: sideCut });
  G.set(M_WOOD, .05, .15); box(G, 0, 1.3, 0, w - .3, 2.4, d - .3, C.dark);   // dark core (nothing can be seen through the openings)
  // gables (on the ±X sides): vertical boards
  for (const sg of [-1, 1]) { const xf = sg * (hw + r * .5); let z = -hd - .1; G.set(M_WOOD);
    while (z < hd + .1) { const z1 = min(z + .16 + .08 * R(), hd + .1), c = mul3(mix3(C.cabin, C.cabinD, R()), .8 + .3 * R()), xa = xf, xb = xf + sg * .025, yb = topS - .03;
      hexa(G, [[xa, yb, z], [xa, yb, z1], [xa, yUnder(z1), z1], [xa, yUnder(z), z]], [[xb, yb, z], [xb, yb, z1], [xb, yUnder(z1), z1], [xb, yUnder(z), z]], c, p => [p[1] + z * 5, p[2]]); z = z1; } }
  for (const sg of [-1, 1]) { const x0 = -hw - ov, x1 = hw + ov; G.set(M_WOOD, 1.2, .7);
    hexa(G, [[x0, yRt - .09, 0], [x0, yEt - .09, sg * ze], [x1, yEt - .09, sg * ze], [x1, yRt - .09, 0]], [[x0, yRt, 0], [x0, yEt, sg * ze], [x1, yEt, sg * ze], [x1, yRt, 0]], mul3(C.greyD, .8), p => [p[2], p[0]]);
    G.set(M_PAINT); for (const x of [x0 - .016, x1 + .016]) beam(G, [x, yRt - .06, -sg * .03], [x, yEt - .06, sg * (ze + .03)], .034, .16, C.trim); }
  // windows: white frames, muntins, light inside
  const win = (cx, y0, ww, wh, face) => { const pl = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), lit); G.set(M_PAINT);
    if (face === 0) { const z = zF - .012; for (const sx of [-1, 1]) box(G, cx + sx * (ww / 2 + .045), y0 + wh / 2, z, .1, wh + .2, .035, C.trim); for (const sy of [-1, 1]) box(G, cx, y0 + wh / 2 + sy * (wh / 2 + .045), z, ww + .2, .1, .035, C.trim);
      box(G, cx, y0 + wh / 2, -hd - .05, .035, wh, .03, C.trim); box(G, cx, y0 + wh * .62, -hd - .05, ww, .035, .03, C.trim); pl.position.set(cx, y0 + wh / 2, -hd - .03); pl.rotation.y = PI; }
    else { const x = face * (hw + r + .012); for (const zParam of [-1, 1]) box(G, x, y0 + wh / 2, cx + zParam * (ww / 2 + .045), .035, wh + .2, .1, C.trim); for (const sy of [-1, 1]) box(G, x, y0 + wh / 2 + sy * (wh / 2 + .045), cx, .035, .1, ww + .2, C.trim);
      box(G, face * (hw + .05), y0 + wh / 2, cx, .03, wh, .035, C.trim); pl.position.set(face * (hw + .03), y0 + wh / 2, cx); pl.rotation.y = face * PI / 2; }
    group.add(pl); };
  wins.forEach(q => win(q[0], q[1], q[2], q[3], 0)); win(0, 1.0, .8, .9, 1); win(0, 1.0, .8, .9, -1);
  // door and the small roof above it
  G.set(M_PAINT); for (let k = 0; k < 5; k++) box(G, door[0] - door[1] / 2 + (k + .5) * door[1] / 5, 1.1, -hd - .02, door[1] / 5 - .006, 1.8, .03, mul3(mix3(C.falu, C.faluD, R()), .8 + .25 * R()), R() * 5);
  for (const sx of [-1, 1]) box(G, door[0] + sx * (door[1] / 2 + .05), 1.1, zF - .012, .11, 1.95, .035, C.trim); box(G, door[0], 2.06, zF - .012, door[1] + .32, .12, .035, C.trim);
  G.set(M_WOOD); for (const sx of [-1, 1]) beam(G, [door[0] + sx * .78, ground(door[0], zF - 1.1) - .1, zF - 1.1], [door[0] + sx * .78, 2.2, zF - 1.1], .09, .09, mul3(C.cabin, .9));
  for (const sx of [-1, 1]) hexa(G, [[door[0], 2.75, zF + .1], [door[0] + sx * 1.05, 2.25, zF + .1], [door[0] + sx * 1.05, 2.25, zF - 1.3], [door[0], 2.75, zF - 1.3]], [[door[0], 2.82, zF + .1], [door[0] + sx * 1.05, 2.32, zF + .1], [door[0] + sx * 1.05, 2.32, zF - 1.3], [door[0], 2.82, zF - 1.3]], mul3(C.greyD, .85), p => [p[2], p[0]]);
  // chimney
  const chx = 1.3, chz = .35, chy = yRt + .95; G.set(M_STONE); box(G, chx, (topG + chy) / 2, chz, .62, chy - topG, .62, p => mul3(C.brick, .8 + .35 * fbm(p[0] * 9 + p[2] * 7, p[1] * 14, 2))); box(G, chx, chy + .04, chz, .74, .09, .74, mul3(C.brick, .7));
  G.set(M_PLAIN, 0, .1); box(G, chx, chy + .09, chz, .36, .02, .36, C.dark);
  if (snow > 0) { const rho = .4, cap = capOf(ctx, { w: w + 2 * ov + .08, d: 2 * ze + .08, t: .42 * snow, seed: seed + 1, round: .07, overhang: .18, sag: .12, base: (x, z) => -(sqrt(z * z + rho * rho) - rho) * tp }); cap.position.set(0, yRt, 0); group.add(cap);
    const pc = capOf(ctx, { w: 2.2, d: 1.5, t: .2, seed: seed + 2, round: .2, base: (x, z) => -abs(x) * .47 }); pc.position.set(door[0], 2.82, zF - .6); group.add(pc);
    for (const [ax, az, bx, bz] of [[-.3, -.3, .3, -.3], [.3, -.3, .3, .3], [.3, .3, -.3, .3], [-.3, .3, -.3, -.3]]) pillow(S, [[chx + ax, chy + .12, chz + az], [chx + (ax + bx) / 2, chy + .13, chz + (az + bz) / 2], [chx + bx, chy + .12, chz + bz]], () => .07, 6);
    const o1 = R() * 30; skirt(S, R, hw + r, hd + r, b => (.28 + .3 * fbm(b.x * .5 + o1, b.z * .5, 2)) * (b.nz < -.5 && abs(b.x - door[0]) < 1 ? .1 : 1), ground, 120); }
  group.add(woodMesh(ctx, G, 'house:wood')); if (S.tris) group.add(snowMesh(ctx, S, 'house:snow', false));
  let sm = null; if (withSmoke) { sm = smoke(ctx); sm.position.set(chx, chy + .12, chz); group.add(sm); }
  return { group, chimney: V3(chx, chy + .1, chz), smoke: sm, tris: G.tris + S.tris };
}

// ── YARD LAYOUT (local coordinates around L.FARM; the sniper stands at the origin) ─────────────────────────────────────────
const BETA = 38 * PI / 180, BW = 4.4, BL = 5.8;                                             // rotation of the barn (the gable with the doors faces 38° west of north), its width and length
export const LAY = (() => { const n = [-sin(BETA), -cos(BETA)], t = [-cos(BETA), sin(BETA)], xf = -.35, df = 2.35;   // the sniper: 0.35 m left of the gable centre (the doors are 0.35 m to the right), 2.35 m in front of the wall axis
  const O = [-xf * t[0] - df * n[0], -xf * t[1] - df * n[1]], Bc = [O[0] - BL / 2 * n[0], O[1] - BL / 2 * n[1]], b2w = (x, z) => [Bc[0] + x * cos(BETA) + z * sin(BETA), Bc[1] - x * sin(BETA) + z * cos(BETA)];
  const SUN = [-.531, .848];                                                               // direction TOWARD the sun in plan (state farm); shadows fall the opposite way and are 4.4× longer than the object
  return { n, t, O, Bc, b2w, SUN, sled: [1.65, -1.37], sledDir: [.871, .491], cow: [-1.59, .95], crib: [-3.9, 1.8], wellDir: [.6, .8], gate: [-4.05, 6.5], house: [-1.5, 52], officer: [-3.0, 5.0] }; })();
const sdBox = (x, z, hx, hz) => { const qx = abs(x) - hx, qz = abs(z) - hz; return hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0); };
const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); return hypot(x - ax - dx * t, z - az - dz * t); };
// farm ground height: L.farmH, far from the yard it sinks toward the distant sky plane (−24 m) so the terrain edge does not hang above it
export const farmGround = (u, w) => L.farmH(u, w) - 24 * sst(230, 430, hypot(u, w));
// forest density: spruce forest to the east and south-east (behind the barn) and a distant ring; free are the yard, the strip toward the sun (trees would shade the yard), the road to the house and the field to the west
export function farmForestK(x, z) {
  const r = hypot(x, z), p = .848 * x + .531 * (z + 2), q = -.531 * x + .848 * (z + 2);
  let k = max(sst(1.5, 6, x - 2.5) * .96, sst(74, 96, r));
  k *= sst(0, 4.5, sdBox(x - 1.5, z + 1, 10.5, 10.5) - 4.5);                                                       // yard
  k *= 1 - sst(-13.5, -10.5, p) * (1 - sst(6.5, 9.5, p)) * sst(-14, -10, q) * (1 - sst(70, 78, q));                 // strip toward the sun
  k *= sst(3.6, 6, min(segDist(x, z, -4.05, 6.5, -3.4, 16), segDist(x, z, -3.4, 16, -2.2, 46))) * sst(0, 3, sdBox(x + 2, z - 27, 4.2, 20));   // road to the house and the line of sight from the camera
  k *= sst(11, 15, hypot(x - LAY.house[0], z - LAY.house[1]));                                                     // clearing around the house
  return clamp(k);
}

// ── FARM: terrain, barn, fences, sled, well, house, birches and forest, tracks, ice dust ──────────────────────────────────
export async function build(ctx, opts = {}) {
  if (opts.origin) { FARM.x = opts.origin[0]; FARM.z = opts.origin[1]; }
  const K = await prep(ctx), { SN, TK } = K, { Q } = ctx, group = new THREE.Group(); group.name = 'farm'; group.position.set(L.FARM.x, 0, L.FARM.z); ctx.scene.add(group);
  const parts = {}, upd = [], H = farmGround; let gy = H, ter = null;
  // terrain (snow kit) or a substitute mesh
  if (SN && SN.terrain) { try { ter = SN.terrain(ctx, { h: H, cx: 0, cz: 0, rings: [[18, .2], [54, .6], [162, 2.4], [440, 9.6]] }); gy = ter.hAt || H; group.add(ter.group);
    const A = ter.mesh.geometry.attributes.aSnow, Pp = ter.mesh.geometry.attributes.position, dp = LAY.b2w(-.35, -BL / 2 - .7);   // trampled snow: in front of the doors, around the sled, by the well
    for (let i = 0; i < Pp.count; i++) { const x = Pp.getX(i), z = Pp.getZ(i); if (abs(x) > 9 || abs(z) > 9) continue; const nz = .4 * (fbm(x * 1.3 + 4, z * 1.3 + 9, 3) - .5);
      const d = min(segDist(x, z, dp[0], dp[1], 0, .1) - .9, hypot(x - LAY.sled[0], z - LAY.sled[1]) - 1.5, hypot(x - LAY.crib[0], z - LAY.crib[1]) - 1.3, segDist(x, z, dp[0], dp[1], LAY.crib[0], LAY.crib[1]) - .35) + nz;
      const k = .75 * (1 - sst(-.1, .6, d)); if (k > 0) A.setY(i, max(A.getY(i), k)); } A.needsUpdate = true; } catch (e) { console.warn('winter_farm: snow terrain failed: ' + (e && e.message)); ter = null; gy = H; } }
  if (!ter) { const S = new Geo(), n = 150, ax = i => { const q = i / n * 2 - 1; return Math.sign(q) * (abs(q) * 30 + pow(abs(q), 4) * 410); }; surf(S, n, n, (u, v, i, j) => { const x = ax(i), z = ax(j); return [x, H(x, z), z, [0, 0, 0]]; }); group.add(snowMesh(ctx, S, 'farm:terrain', false)); }
  parts.terrain = ter; const yAt = (x, z) => gy(x, z), put = (g, x, z, ry = 0, dy = 0) => { g.position.set(x, yAt(x, z) + dy, z); g.rotation.y = ry; group.add(g); return g; };
  const rel = (cx, cz, ry) => (x, z) => yAt(cx + x * cos(ry) + z * sin(ry), cz - x * sin(ry) + z * cos(ry)) - yAt(cx, cz);   // ground height in the part's local coordinates
  // barn
  parts.barn = barn(ctx, { ground: rel(LAY.Bc[0], LAY.Bc[1], BETA) }); put(parts.barn.group, LAY.Bc[0], LAY.Bc[1], BETA, -.02);
  // hay sled
  const sry = atan2(LAY.sledDir[0], LAY.sledDir[1]) - PI / 2; parts.sled = haySled(ctx, { ground: rel(LAY.sled[0], LAY.sled[1], sry) }); put(parts.sled.group, LAY.sled[0], LAY.sled[1], sry);
  // well: curb right of the cow, post with the sweep by the right corner of the barn (in the camera view the sweep rises obliquely toward the sun)
  const wry = -atan2(LAY.wellDir[1], LAY.wellDir[0]); parts.well = well(ctx, { ground: rel(LAY.crib[0], LAY.crib[1], wry) }); put(parts.well.group, LAY.crib[0], LAY.crib[1], wry);
  // fences: rear one from the barn wall to the gate (behind the cow in the camera view), from the gate around the west side of the yard, east one from the barn to the north
  const fa = LAY.b2w(-BW / 2 - .18, .62 * BL - BL / 2), fb = LAY.b2w(BW / 2 + .2, -.2 * BL);
  parts.fences = [fence(ctx, { pts: [fa, [-.6, 6.15], [-1.8, 6.35], [-2.8, 6.45]], ground: yAt, seed: 1 }), fence(ctx, { pts: [[-5.3, 6.6], [-7.6, 6.5], [-10, 5.6], [-12.2, 3.5], [-13.3, .4], [-13.5, -4], [-12.7, -8.6]], ground: yAt, seed: 2 }),
    fence(ctx, { pts: [fb, [5.9, -.8], [6.4, -4.2], [5.9, -8], [4.2, -11.4]], ground: yAt, seed: 3 })]; parts.fences.forEach(f => group.add(f.group));
  // house 60 m away at the end of the road from the gate, between the forest and the field
  parts.house = farmhouse(ctx, { ground: rel(LAY.house[0], LAY.house[1], .1) }); put(parts.house.group, LAY.house[0], LAY.house[1], .1, -.03);
  // trees: frosted birches (hero ones by the gate and behind the barn), spruce forest behind the barn and to the east, distant ring
  if (TK && TK.forest) { try { const B = (x, z, h, seed, e = {}) => ({ x, z, kind: 'birch', h, seed, snow: 1, ...e });
      parts.forest = TK.forest({ area: { x0: -150, x1: 150, z0: -150, z1: 150 }, density: farmForestK, h: H, seed: 77, near: { x: 0, z: 2 }, rNear: 26, rMid: 80, snow: .75,
        extra: [B(-1.9, 8.9, 10, 31, { lod: 0 }), B(-6.9, 9.0, 9.5, 32, { lod: 0 }), B(-5.0, 10.6, 10.5, 33, { lod: 0 }), B(4.6, 12.6, 11, 34, { lod: 0 }), B(9.6, 10.4, 9, 35, { lod: 0 }), B(-8, 47, 9, 36), B(5, 46, 8.5, 37), B(-15.5, 4.5, 8, 38, { lod: 0 }), B(8.5, -7, 8.5, 39, { lod: 0 }),
          { x: -7.2, z: 44, kind: 'spruce', h: 9, seed: 41 }, { x: 6.5, z: 55, kind: 'spruce', h: 12, seed: 42 }, { x: -9, z: 58, kind: 'spruce', h: 11, seed: 43 }] });
      group.add(parts.forest.group); if (parts.forest.update) upd.push(t => parts.forest.update(t));
      for (const [x, z, s] of [[-3.6, 7.3, 1], [-8.6, 7.4, 2], [-11.2, 5.6, 3], [7.4, -2.5, 4]]) { const a = TK.bush({ r: .8 + .2 * (s % 2), seed: s }); put(a.group, x, z, s, -.04); }
      for (const [x, z, s] of [[-14.6, 1.5, 1], [-6.2, 12.5, 2], [2.2, 10.6, 3]]) { const a = TK.sapling({ h: 1.3 + .2 * s, seed: s }); put(a.group, x, z, s, -.04); }
    } catch (e) { console.warn('winter_farm: forest failed: ' + (e && e.message)); parts.forest = null; } }
  if (!parts.forest && Q.get('farm_trees') !== '0') { const G = new Geo(), R = rng(5); G.set(M_PLAIN);   // substitute forest: cones
    for (let i = 0; i < 700; i++) { const x = (R() - .5) * 240, z = (R() - .5) * 240; if (R() > farmForestK(x, z)) continue; const h = 7 + 8 * R(), y = H(x, z), c = mul3(lin(L.PAL.spruce), .7 + .5 * R());
      for (let k = 0; k < 4; k++) { const y0 = y + h * (.12 + .2 * k), rr = h * (.2 - .04 * k), tip = G.v(x, y0 + h * .34, z, mul3(lin(L.PAL.snow), .9)), ring = seq(7, j => G.v(x + cos(j / 7 * TAU) * rr, y0, z + sin(j / 7 * TAU) * rr, c)); for (let j = 0; j < 7; j++) G.tri(ring[j], tip, ring[(j + 1) % 7]); } }
    if (G.tris) group.add(woodMesh(ctx, G, 'farm:forest')); }
  // tracks: sled from the house through the gate to the sled (in an arc in front of the sniper), skis from the north, trodden paths from the doors to the well, to the sled and to the sniper
  if (SN && SN.tracks && ter) { try { const dp = LAY.b2w(-.35, -BL / 2 - .75), T = (pts, kind) => { const t = SN.tracks(ctx, { pts, kind, h: ter }); group.add(t.group); return t; }, sr = [LAY.sled[0] - 1.25 * LAY.sledDir[0], LAY.sled[1] - 1.25 * LAY.sledDir[1]];
      parts.tracks = [T([[-2.3, 44], [-2.8, 30], [-3.6, 15], [-4.05, 6.5], [-3.5, 3.0], [-2.7, .1], [-1.5, -1.9], [-.1, -2.35], sr], 'sled'), T([[-10, -48], [-5.2, -24], [-2.7, -12], [-1.95, -6.6], [-1.3, -3.7]], 'ski'),
        T([dp, [-.35, 1.55], [-1.7, 1.95], [-2.9, 2.0], [LAY.crib[0] + .85, LAY.crib[1] + .1]], 'boots'), T([dp, [.95, .5], [1.25, -.55]], 'boots'), T([dp, [.25, .95], [.02, .2]], 'boots'), T([[-4.4, 7.4], [-4.1, 6.2], [-3.3, 5.2]], 'boots')];
    } catch (e) { console.warn('winter_farm: tracks failed: ' + (e && e.message)); } }
  // drifts (kit): a field of wind-blown ridges in the left foreground, a rounded drift by the west fence
  if (SN && SN.drift && ter) { try { for (const [x, z, w, d, h, kind, yaw, seed] of [[3.6, -5.2, 3.6, 2.4, .16, 'ripple', .5, 4], [-7.5, -3.2, 3.2, 2.0, .38, 'mound', 2.2, 2], [-9.4, 4.2, 2.6, 1.7, .34, 'mound', .4, 6]]) group.add(SN.drift(ctx, { w, d, h, seed, kind, ground: ter, pos: [x, z], yaw }).group); } catch (e) { console.warn('winter_farm: drifts failed: ' + (e && e.message)); } }
  // ice dust in the beams (the kit computes positions in the WORLD: the box is in world coordinates)
  if (SN && SN.iceDust && Q.get('farm_air') !== '0') { try { const a = SN.iceDust(ctx, { box: [L.FARM.x - 7, .15, L.FARM.z - 9, L.FARM.x + 6, 4.6, L.FARM.z + 7], n: 2200 }); group.add(a.group); parts.air = a; if (a.update) upd.push(t => a.update(t)); } catch (e) { parts.air = null; } }
  // places (local coordinates, yaw: 0 = toward +Z, PI / 2 = toward +X) and cameras
  const sp = (x, z, yaw, dy = 0) => ({ pos: V3(x, yAt(x, z) + dy, z), yaw }), dpt = LAY.b2w(-.35, -BL / 2 - .2);
  const spots = { farmer: sp(0, 0, PI), cow: sp(LAY.cow[0], LAY.cow[1], atan2(.978, -.208)), officer: sp(LAY.officer[0], LAY.officer[1], atan2(-LAY.officer[0], -LAY.officer[1])), sled: sp(LAY.sled[0], LAY.sled[1], atan2(LAY.sledDir[0], LAY.sledDir[1])),
    hayTop: { pos: parts.sled.top.clone().applyMatrix4(parts.sled.group.updateMatrix() || parts.sled.group.matrix), yaw: 0 }, door: sp(dpt[0], dpt[1], atan2(LAY.n[0], LAY.n[1])), gate: sp(LAY.gate[0], LAY.gate[1], 0), well: sp(LAY.crib[0], LAY.crib[1], 0), house: sp(LAY.house[0], LAY.house[1], PI) };
  const camsLocal = { main: [[-1.14, 1.25, -5.38], [-.25, 1.1, .3], 48], wide: [[-2.4, 2.6, -10.0], [-.5, 1.1, .7], 50], barn: [[6.6, 2.1, -5.4], [2.3, 1.75, 2.6], 44], fence: [[-6.4, 1.5, 3.6], [.6, .8, -.6], 46], aerial: [[-15, 25, -27], [-.5, 0, 5], 38], sunny: [[-8.6, 1.9, 2.2], [1.6, 1.7, 4.4], 44], wellv: [[-7.2, 1.6, -1.6], [-2.2, 2.3, 4.6], 50] };
  const toW = a => [a[0] + L.FARM.x, a[1], a[2] + L.FARM.z], cams = {}; for (const k in camsLocal) cams[k] = [toW(camsLocal[k][0]), toW(camsLocal[k][1]), camsLocal[k][2]];
  if (Q.get('farm_hide')) for (const k of Q.get('farm_hide').split(',')) { const o = parts[k]; if (Array.isArray(o)) o.forEach(q => { q.group.visible = false; }); else if (o && o.group) o.group.visible = false; }   // debug: farm_hide=barn,well,fences,sled,house,forest
  return { group, spots, cams, camsLocal, parts, ground: yAt, toWorld: v => v.clone().add(group.position), update(t) { for (const f of upd) f(t); } };
}

// ── DEMO ── (views: see the header)
export async function demo(ctx) {
  const F = await build(ctx), { showcase } = await import('../world/showcase.js'), c = F.cams;
  // the pack hero at the farmer's spot, facing the camera (scale reference)
  const R6 = await import('../cast/figure.js'), { CAST } = await import('../cast/costumes.js'), hero = R6.make(ctx, CAST.hero), at = F.toWorld(F.spots.farmer.pos);
  const sh = { cx: FARM.x, cz: FARM.z, half: 28, dist: 110 }, v = (state, cam) => ({ state, pos: cam[0], look: cam[1], fov: cam[2], shadow: sh });
  const views = [v('winter_farm', c.main), v('winter_farm', c.wide), v('winter_farm', c.barn), v('winter_farm', c.fence), v('winter_farm', c.aerial), v('winter_day', c.main), v('winter_farm', c.sunny), v('winter_farm', c.wellv)];
  const box = new THREE.Box3(new THREE.Vector3(FARM.x - 14, -.5, FARM.z - 12), new THREE.Vector3(FARM.x + 8, 9, FARM.z + 12));
  const sc = await showcase(ctx, F.group, { state: 'winter_farm', box, ground: false, figure: false, views });
  const sheet = [views[0], views[1], views[2], views[4]];
  for (let i = 0; i < 4; i++) sc.views[i] = { ...sheet[i] };
  for (let i = 4; i < 7; i++) sc.views[i] = { ...views[1], state: sc.views[i].state };
  return { ...sc, farm: F, update(t) { sc.update(t); for (const k in sc.sky) sc.sky[k]?.setCenter?.(FARM.x, FARM.z); ctx.setFocus(10, { max: 0 });
    const cp = ctx.camera.position, S = R6.stand(hero.G ?? CAST.hero.G, [at.x, at.y, at.z], Math.atan2(cp.z - at.z, cp.x - at.x), t, { seed: 3 }); hero.draw({ ...S, E: R6.expr('smile') }, { t }); F.update(t); } };
}
