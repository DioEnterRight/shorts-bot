// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_range_kit.js: helper of sets/desert_range.js (desert test range and army base). Geometry (lathes, tubes, planks, plank walls, sandbags), terrain with a road,
// a stencil-lettering atlas and materials. Everything in LOCAL range coordinates: (0, 0, 0) = centre of the observation deck, +X east, +Z south; the set group is moved to o.origin.
// Exports: RANGE (deck size), PX (local anchors of the base), WIND, M4, at, box, tone, put, lathe, tube, rod, plank, wall, bag, bagWall, ROAD_PTS, spline, ROAD, lineDist, roadDist, YARDS, yardK,
//   groundH, groundCol, roadCol, buildTerrain, ribbon, REG, uvOf, makeAtlas(text), decal, decalPatch, makeMats(ctx, o), meshOf, COL, newKit, finishKit, sootify.
import * as THREE from 'three';
import * as L from './desert_cave_layout.js';
import { fbm, lerp, sst, clamp, hash2, heightTex, canvasTex } from '../core/util.js';
import { Geo, cbox, C, mul, mix3, makeTextures, makeMaterials } from './desert_cave_kit.js';
export { Geo, cbox, C, mul, mix3 };

// ── layout (local range coordinates) and light states ──
export const ORIGIN = [0, 0, 1500];                                                         // default world offset (the episode's place)
export const RANGE = { deck: { w: 5.5, d: 3.2, h: 0.6 } };                                   // observation deck: top of the platform y = 0.6
const _p = (x, y, z) => new THREE.Vector3(x, y, z);
export const PX = { deckMarks: [_p(-1.3, .6, .5), _p(.2, .6, .65), _p(1.6, .6, .45)], container: _p(0, 0, 27),   // three marks on the deck (looking south), the test container on its cradle
  fuelTank: _p(-24, 0, -38), hangar: _p(15, 0, -62), tower: _p(-7, 0, -72), barracks: _p(38, 0, -48), car: _p(9.5, 0, -21), flag: _p(-15, 0, -52) };   // the base north of the deck
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
// desert_range_dawn / desert_range_day: the episode's numbers (dawn: low sun in the south-east, backlight for cameras looking south; day: high sun from the east-north-east).
//   Pair with world/skies.js presets desert_dawn / desert_day and bake them under these names (desert_range_demo.js).
export const STATES_RANGE = {
  desert_range_dawn: { sun: D(0.62, 0.17, 0.77), col: [1.0, 0.80, 0.52], I: 4.8, env: 0.62, fog: ['#f0d6c2', 0.0025], night: 0.05, lamps: 0.1, sky: ['#4f7fd0', '#ffd7a6', '#7a6a5c'], clouds: 0.4,
    post: { ...L.POST_DESERT, rays: .6 }, tint: [1, 1, 1], label: 'desert dawn at the range: low gold sun from the south-east, long shadows' },
  desert_range_day: { sun: D(0.74, 0.40, -0.30), col: [1.0, 0.92, 0.78], I: 4.6, env: 1.3, fog: ['#b7c8de', 0.0018], night: 0, lamps: 0, sky: ['#2f66c8', '#a7c8ee', '#9b8566'], clouds: 0.4,
    post: { ...L.POST_DESERT, rays: 0 }, tint: [1, 1, 1], label: 'desert day at the range: sun from the east-north-east, blue sky' },
};
export const SKY_OF = { desert_range_dawn: 'desert_dawn', desert_range_day: 'desert_day' };
export function registerRangeStates(LL) { for (const [k, v] of Object.entries(STATES_RANGE)) if (!LL.STATES[k]) LL.STATES[k] = v; }
const PAL = L.PAL, _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
export const WIND = [.86, .5];                                       // wind direction (x, z): grass, flag, windsocks and smoke drift to the south-east
export const M4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
export const at = B => (x, y, z, ry, rx, rz) => B.clone().multiply(M4(x, y, z, ry, rx, rz));
export const box = (G, M, sx, sy, zParam, col, b = .012, o) => cbox(G, M, sx, sy, zParam, b, col, o);
export const tone = (c, R, a = .12) => mul(c, 1 - a + 2 * a * R());

// mesh in local coordinates -> G (smooth normals from the triangles); cols = [r,g,b] | array of colours | f(k, x, y, z)
export function put(G, M, pos, idx, cols) {
  const out = new Array(pos.length), e = M.elements, f = typeof cols === 'function', arr = Array.isArray(cols) && Array.isArray(cols[0]), cc = [];
  for (let k = 0; k < pos.length; k += 3) { const x = pos[k], y = pos[k + 1], z = pos[k + 2]; if (f) cc.push(cols(k / 3, x, y, z));
    out[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  G.mesh(out, idx, f ? k => cc[k] : arr ? k => cols[k] : cols);
}
// solid of revolution around the local Y axis: prof = [[r, y], ...] bottom to top (a doubled point = a sharp edge); col = [r,g,b] | f(i, j, r, y, angle); a0-a1 = sector
export function lathe(G, M, prof, seg, col, a0 = 0, a1 = 6.2832) {
  const full = a1 - a0 > 6.28, n = full ? seg : seg + 1, pos = [], idx = [], cols = [], f = typeof col === 'function';
  for (let i = 0; i < prof.length; i++) for (let j = 0; j < n; j++) { const a = a0 + (a1 - a0) * j / seg, r = prof[i][0], y = prof[i][1]; pos.push(Math.sin(a) * r, y, Math.cos(a) * r); cols.push(f ? col(i, j, r, y, a) : col); }
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < seg; j++) { const j2 = full ? (j + 1) % seg : j + 1, A = i * n + j, B = i * n + j2, D = (i + 1) * n + j, E = (i + 1) * n + j2; idx.push(A, B, E, A, E, D); }
  put(G, M, pos, idx, cols);
}
// tube along points [[x, y, z], ...] (rad = number or f(s)), flat ends
export function tube(G, M, pts, rad, seg, col, caps = true) {
  const m = pts.length - 1, pos = [], idx = [], T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), ref = new THREE.Vector3(), P = pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), ends = [];
  for (let k = 0; k <= m; k++) { T.subVectors(P[Math.min(k + 1, m)], P[Math.max(k - 1, 0)]).normalize(); ref.set(0, 1, 0); if (Math.abs(T.y) > .9) ref.set(1, 0, 0); A.crossVectors(ref, T).normalize(); B.crossVectors(T, A);
    const r = typeof rad === 'function' ? rad(k / m) : rad;
    for (let j = 0; j < seg; j++) { const a = j / seg * 6.2832, c = Math.cos(a) * r, s = Math.sin(a) * r; pos.push(P[k].x + A.x * c + B.x * s, P[k].y + A.y * c + B.y * s, P[k].z + A.z * c + B.z * s); }
    if (k === 0 || k === m) ends.push(pos.slice(k * seg * 3, (k + 1) * seg * 3)); }
  for (let k = 0; k < m; k++) for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg, a = k * seg + j, b = k * seg + j2, c = (k + 1) * seg + j2, d = (k + 1) * seg + j; idx.push(a, b, c, a, c, d); }
  put(G, M, pos, idx, col);
  if (caps) ends.forEach((ring, e) => { const p = ring.slice(), c = P[e ? m : 0], ix = []; p.push(c.x, c.y, c.z); for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg; if (e) ix.push(seg, j, j2); else ix.push(seg, j2, j); } put(G, M, p, ix, typeof col === 'function' ? col(0, c.x, c.y, c.z) : col); });
}
export const rod = (G, M, a, b, r, col, seg = 8, r2) => tube(G, M, [a, b], r2 === undefined ? r : s => lerp(r, r2, s), seg, col);

// plank: the front face in the local XY plane (centred at the origin, normal +Z) with bevelled edges; grain along the longer side
export function plank(G, M, w, h, col, o = {}) {
  const bv = Math.min(o.bev ?? .008, w * .3, h * .3), x1 = w / 2, y1 = h / 2, x0 = -x1, y0 = -y1, a0 = x0 + bv, a1 = x1 - bv, b0 = y0 + bv, b1 = y1 - bv, long = w >= h, uo = o.uo || 0, k = o.edge ?? 1.13; _nm.getNormalMatrix(M);
  const q = (p, n, kk) => { const i = p.map(a => { _v.set(a[0], a[1], a[2]).applyMatrix4(M); _n.set(n[0], n[1], n[2]).applyMatrix3(_nm).normalize(); return G.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, col[0] * kk, col[1] * kk, col[2] * kk, (long ? a[0] : a[1]) + uo, (long ? a[1] : a[0]) + uo * .37); }); G.tri(i[0], i[1], i[2]); G.tri(i[0], i[2], i[3]); };
  q([[a0, b0, 0], [a1, b0, 0], [a1, b1, 0], [a0, b1, 0]], [0, 0, 1], 1);
  q([[x0, y0, -bv], [x1, y0, -bv], [a1, b0, 0], [a0, b0, 0]], [0, -1, 1], k * .8); q([[a0, b1, 0], [a1, b1, 0], [x1, y1, -bv], [x0, y1, -bv]], [0, 1, 1], k);
  q([[x0, y0, -bv], [a0, b0, 0], [a0, b1, 0], [x0, y1, -bv]], [-1, 0, 1], k); q([[a1, b0, 0], [x1, y0, -bv], [x1, y1, -bv], [a1, b1, 0]], [1, 0, 1], k);
}
// plank wall: M = centre of the wall foot, +X along, +Y up, +Z out. o: pw plank width, vert (vertical / horizontal), col(i) plank colour, top(x) wall height at x,
// holes [[x0, y0, x1, y1]] openings, back = colour of the dark backing (joints), th backing thickness
export function wall(G, M, w, h, o = {}) {
  const pw = o.pw || .2, vert = o.vert !== false, gap = o.gap ?? .007, holes = o.holes || [], top = o.top || (() => h), R = o.R, A = at(M); let i = 0;
  if (o.back) { const cs = [-w / 2, w / 2, ...holes.flatMap(q => [q[0], q[2]])]; if (o.top) for (let x = -w / 2 + .5; x < w / 2; x += .5) cs.push(x); const cuts = [...new Set(cs.map(v => Math.round(v * 1000) / 1000))].sort((a, b) => a - b);
    for (let k = 0; k < cuts.length - 1; k++) { const xa = cuts[k], xb = cuts[k + 1], xm = (xa + xb) / 2, H = o.top ? Math.min(top(xa), top(xb)) - .012 : h, hs = holes.filter(q => xm > q[0] && xm < q[2]).sort((a, b) => a[1] - b[1]); let y = 0;
      for (const q of [...hs, [0, H, 0, H]]) { const y1 = Math.min(q[1], H); if (y1 - y > .02) box(G, A(xm, (y + y1) / 2, -.03), xb - xa, y1 - y, .04, o.back, .001); y = Math.max(y, q[3]); } } }
  const span = vert ? w : h; let s = -(vert ? w / 2 : 0);
  while (s < (vert ? w / 2 : h) - 1e-4) { const d = Math.min(pw * (R ? .82 + .36 * R() : 1), (vert ? w / 2 : h) - s), a = s, b = s + d, mid = (a + b) / 2; s = b; i++;
    const col = o.col ? o.col(i, mid) : [.5, .5, .5], uo = R ? R() * 5 : i * .37, zj = R ? R() * .006 : 0; let segs = [[vert ? 0 : -w / 2, vert ? Math.min(top(a + .01), top(b - .01)) : w / 2]];
    for (const q of holes) { const lo = vert ? q[0] : q[1], hi = vert ? q[2] : q[3]; if (mid <= lo || mid >= hi) continue; const c0 = vert ? q[1] : q[0], c1 = vert ? q[3] : q[2], nx = [];
      for (const [p, r] of segs) { if (c1 <= p || c0 >= r) { nx.push([p, r]); continue; } if (c0 - p > .03) nx.push([p, c0]); if (r - c1 > .03) nx.push([c1, r]); } segs = nx; }
    for (const [p, r] of segs) { if (r - p < .03) continue; if (vert) plank(G, A(mid, (p + r) / 2, zj), d - gap, r - p - gap * .5, col, { uo }); else plank(G, A((p + r) / 2, mid, zj), r - p - gap * .5, d - gap, col, { uo }); } }
  return span;
}
// sandbag: a rounded cushion (superellipsoid) with sagging ends; M = centre
const sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
export function bag(G, M, lx, ly, lz, col, seed = 1) {
  const nu = 12, nv = 6, pos = [], idx = [], cs = [], h = k => hash2(seed * 1.7 + k, seed * .31 + 3.3), tw = (h(1) - .5) * .12, dr = .1 + .12 * h(2);
  for (let i = 0; i <= nv; i++) for (let j = 0; j < nu; j++) { const th = -1.5708 + 3.1416 * i / nv, ph = j / nu * 6.2832, ce = sp(Math.cos(th), .62), x = sp(Math.sin(ph), .55) * ce, z = sp(Math.cos(ph), .7) * ce, y = sp(Math.sin(th), .62);
    pos.push(x * lx / 2, (y - dr * x * x * (1 + y) * .5 + tw * x * z) * ly / 2, z * lz / 2 * (1 + .08 * (h(3) - .5) * x)); cs.push(mul(col, (.74 + .2 * (y * .5 + .5) + .1 * hash2(i * 3.1 + seed, j * 1.3)) * (Math.abs(y) < .2 && Math.abs(x) > .85 ? .8 : 1))); }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const j2 = (j + 1) % nu, a = i * nu + j, b = i * nu + j2, d = (i + 1) * nu + j, e = (i + 1) * nu + j2; idx.push(a, b, e, a, e, d); }
  put(G, M, pos, idx, cs);
}
// sandbag wall: from (x0, z0) to (x1, z1), rows of bags, staggered bond; returns the height
export function bagWall(G, R, x0, z0, x1, z1, rows, col, y0 = 0, o = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(-(z1 - z0), x1 - x0), bl = o.bl || .62, bh = o.bh || .155, bd = o.bd || .33, ux = (x1 - x0) / len, uz = (z1 - z0) / len; let k = 0;
  for (let r = 0; r < rows; r++) { const n = Math.max(1, Math.round(len / bl) - (r % 2)), off = (len - n * bl) / 2 + (o.taper ? r * o.taper : 0), nn = o.taper ? Math.max(1, Math.round((len - 2 * r * o.taper) / bl) - (r % 2)) : n;
    for (let i = 0; i < nn; i++) { const s = (o.taper ? (len - nn * bl) / 2 : off) + (i + .5) * bl + (R() - .5) * .04, c = tone(col, R, .1);
      bag(G, M4(x0 + ux * s + (R() - .5) * .03, y0 + (r + .5) * bh * .93, z0 + uz * s + (R() - .5) * .03, yaw + (R() - .5) * .09, 0, (R() - .5) * .05), bl * (1.02 + .06 * R()), bh * 1.2, bd * (.94 + .12 * R()), c, ++k + r * 31 + x0 * 7 + z0 * 3); } }
  return y0 + rows * bh * .93;
}

// ── road (axis in local coordinates [x, z]): from the base yard through the gate past the deck to the south and on to the horizon ──
export const ROAD_PTS = [[-7, -66], [-5, -58], [-4, -45], [-4, -27], [-4.6, -13], [-6.2, 0], [-7.5, 18], [-7.5, 40], [-4, 70], [6, 110], [24, 170], [52, 260], [90, 400], [150, 640], [260, 1000], [420, 1500]];
export function spline(pts, step) {   // Catmull-Rom, samples about every step metres -> [[x, z], ...]
  const P = pts.slice(); P.unshift([2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]]); P.push([2 * P[P.length - 1][0] - P[P.length - 2][0], 2 * P[P.length - 1][1] - P[P.length - 2][1]]); const out = [];
  for (let i = 1; i < P.length - 2; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], d = P[i + 2], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / (typeof step === 'function' ? step(b) : step)));
    for (let k = 0; k < n; k++) { const t = k / n, f = j => .5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t * t * t); out.push([f(0), f(1)]); } }
  out.push(P[P.length - 2]); return out;
}
export const ROAD = spline(ROAD_PTS, b => Math.hypot(b[0], b[1]) < 130 ? .7 : Math.hypot(b[0], b[1]) < 420 ? 3 : 14);
export function lineDist(line, x, z) { let d = 1e18; for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz + 1e-9)), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, q = ex * ex + ez * ez; if (q < d) d = q; } return Math.sqrt(d); }
const ROAD_NEAR = ROAD.filter((p, i) => Math.hypot(p[0], p[1]) < 135).filter((p, i) => i % 3 === 0);
export const roadDist = (x, z) => Math.abs(x) > 150 || Math.abs(z) > 150 ? 99 : lineDist(ROAD_NEAR, x, z);

// trodden areas (yards): ellipses [x, z, rx, rz]
export const YARDS = [[0, -.4, 5.2, 4.2], [0, 27, 3.2, 2.8], [-24, -37, 7.5, 5.5], [15, -44, 12, 9], [15, -62, 11, 13], [-7, -70, 6.5, 6.5], [38, -44, 11, 5], [41, -55, 11, 5], [9.5, -21, 4, 4.5], [-5, -40, 6, 16], [-33, -60, 4, 4], [-15, -52, 2.6, 2.6], [27, -37, 4.5, 4.5]];
export const yardK = (x, z) => { let k = 0; const w = (fbm(x * .35 + 7, z * .35 + 2, 2) - .5) * .5; for (const y of YARDS) { const d = Math.hypot((x - y[0]) / y[2], (z - y[1]) / y[3]) + w; if (d < 1.25) k = Math.max(k, 1 - sst(.6, 1.25, d)); } return k; };
// terrain height: flat near the action (up to 110 m), then low swells, at the edge it dips below the far sky plain (y = -1.6)
export function groundH(x, z) { const r = Math.hypot(x, z + 20), far = sst(110, 420, r); return (fbm(x * .09 + 3, z * .09 + 8, 2) - .5) * .014 * (1 - far) + far * (fbm(x * .011 + 5, z * .011 + 2, 3) - .5) * 3.0 - 1.8 * sst(900, 1650, r); }
const des = (c, k) => { const l = c[0] * .3 + c[1] * .6 + c[2] * .1; return mix3(c, [l, l, l], k); };
const sand = mul(C(PAL.sand), .84), sandD = mul(C(PAL.sandDark), .84), sandL = mul(C(PAL.sandLight), .84), dirt = mul(des(C(PAL.dirt), .1), .84);
export function groundCol(x, z) {
  let c = mix3(sand, sandL, .25 + .75 * sst(.3, .7, fbm(x * .06 + 11, z * .06 + 3))); c = mix3(c, sandD, .5 * sst(.48, .7, fbm(x * .21 + 40, z * .21 + 7, 3)));
  if (Math.abs(x) < 70 && z > -95 && z < 45) c = mix3(c, mul(dirt, .86), .55 * yardK(x, z));
  return mul(c, .95 + .1 * fbm(x * .24 + 5, z * .24 + 1, 2));
}
export const roadCol = (x, z, u, k = 1, hw = 2.3) => {   // u = offset from the axis (m): two worn ruts, a lighter middle; at the edge of the band (|u| = hw) always exactly the terrain colour
  const e = (fbm(x * .8 + 3, z * .8 + 9, 2) - .5) * .12 * hw, body = 1 - sst(.55 * hw, .92 * hw, Math.abs(u) + e), rut = Math.exp(-Math.pow((Math.abs(u) - .78) / .2, 2)) * Math.min(1, body * 1.5), mid = Math.exp(-u * u / .12);
  let c = mix3(groundCol(x, z), mul(dirt, .9), body * .62 * k * (hw > 2 ? 1 : .45)); c = mix3(c, mul(dirt, .5), rut * (.62 + .25 * fbm(x * 1.7, z * 1.7, 2)) * k); return mix3(c, sandL, mid * .16 * body * k); };

// terrain: a fine grid near the action, coarser toward the edges. Returns { mesh, hAt(x, z) } (hAt = height of the mesh, bilinear)
export function buildTerrain(mat) {
  const ax = [], az = [], st = .45; for (let x = -64; x <= 64.01; x += st) ax.push(x); for (let z = -100; z <= 50.01; z += st) az.push(z);
  const grow = (a, lim) => { let s = st, v = a[a.length - 1]; while (v < lim) { s *= 1.2; v += s; a.push(v); } s = st; v = a[0]; while (v > -lim) { s *= 1.2; v -= s; a.unshift(v); } };
  grow(ax, 1750); grow(az, 1750);
  const nx = ax.length, nz = az.length, pos = new Float32Array(nx * nz * 3), col = new Float32Array(nx * nz * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6), H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const X = ax[i], Z = az[j], k = (j * nx + i) * 3, h = groundH(X, Z), c = groundCol(X, Z); H[j * nx + i] = h; pos[k] = X; pos[k + 1] = h; pos[k + 2] = Z; col[k] = c[0]; col[k + 1] = c[1]; col[k + 2] = c[2]; }
  let q = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'rangeTerrain';
  const find = (a, v) => { let lo = 0, hi = a.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= v) lo = m; else hi = m - 1; } return lo; };
  const hAt = (x, z) => { const i = find(ax, x), j = find(az, z), fx = clamp((x - ax[i]) / (ax[i + 1] - ax[i])), fz = clamp((z - az[j]) / (az[j + 1] - az[j])); return lerp(lerp(H[j * nx + i], H[j * nx + i + 1], fx), lerp(H[(j + 1) * nx + i], H[(j + 1) * nx + i + 1], fx), fz); };
  return { mesh, hAt };
}
// band on the ground along a line (road, wheel tracks): G gets a mesh coloured colFn(x, z, u); width 2 x hw, nu cross segments
export function ribbon(G, line, hw, nu, hAt, colFn, lift = .014) {
  const n = line.length, base = G.nv;
  for (let i = 0; i < n; i++) { const a = line[Math.max(i - 1, 0)], b = line[Math.min(i + 1, n - 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l, r = Math.hypot(line[i][0], line[i][1]);
    for (let j = 0; j <= nu; j++) { const u = (j / nu * 2 - 1) * hw, x = line[i][0] + px * u, z = line[i][1] + pz * u, c = colFn(x, z, u, i / (n - 1)); G.vert(x, hAt(x, z) + lift + r * .00012, z, 0, 1, 0, c[0], c[1], c[2]); } }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < nu; j++) { const a = base + i * (nu + 1) + j, b = a + 1, c = a + nu + 1, d = c + 1; G.tri(a, b, c); G.tri(b, d, c); }
}

// ── lettering: one canvas (atlas) of stencil lettering; REG = regions [x, y, w, h] in pixels ──
const AW = 2048, AH = 1024;
export const REG = { fuel: [8, 8, 1000, 300], bats: [8, 320, 860, 280], two: [1030, 8, 260, 400], nosmoke: [8, 620, 640, 380], army: [670, 620, 900, 300], star: [1310, 8, 300, 300], danger: [1310, 330, 420, 200], fire: [1640, 8, 380, 150], bat2: [900, 420, 380, 180] };
export const uvOf = name => { const r = REG[name]; return [r[0] / AW, 1 - (r[1] + r[3]) / AH, (r[0] + r[2]) / AW, 1 - r[1] / AH]; };   // [u0, v0 (bottom), u1, v1 (top)]
function stencil(g, txt, r, color, { pad = 14, font = '900 100px "Arial Black", "Helvetica Neue", Arial, sans-serif', track = .06, cut = true, bg = null } = {}) {
  g.save(); g.font = font; g.textBaseline = 'alphabetic'; const ws = [...txt].map(ch => g.measureText(ch).width), tw = ws.reduce((a, b) => a + b, 0) + track * 100 * (txt.length - 1), m = g.measureText('H'), capH = m.actualBoundingBoxAscent || 72;
  const s = Math.min((r[2] - 2 * pad) / tw, (r[3] - 2 * pad) / capH), y0 = r[1] + (r[3] + capH * s) / 2; let x = r[0] + (r[2] - tw * s) / 2; g.fillStyle = color;
  [...txt].forEach((ch, i) => { g.save(); g.translate(x, y0); g.scale(s, s); g.fillText(ch, 0, 0);
    if (cut && ch !== ' ' && ch !== '.') { if (bg) g.fillStyle = bg; else g.globalCompositeOperation = 'destination-out'; if ('TIY1'.includes(ch)) g.fillRect(-2, -capH * .34, ws[i] + 4, capH * .075); else if (ch === '2') g.fillRect(-2, -capH * .52, ws[i] + 4, capH * .07); else g.fillRect(ws[i] * .5 - capH * .04, -capH - 6, capH * .08, capH + 12); }
    g.restore(); x += (ws[i] + track * 100) * s; }); g.restore();
}
// t.sign = text of the gate sign board ('RESTRICTED AREA'), t.label = stencil on the test container ('TEST')
export function makeAtlas(t = {}) {
  return canvasTex(AW, AH, g => { g.clearRect(0, 0, AW, AH);
    stencil(g, 'FUEL', REG.fuel, '#191816'); stencil(g, t.label || 'TEST', REG.bats, '#d6ae3c'); stencil(g, '2', REG.two, '#1b1a18'); stencil(g, t.label || 'TEST', REG.bat2, '#d6ae3c');
    const board = (r, bg, edge) => { g.fillStyle = edge; g.fillRect(r[0], r[1], r[2], r[3]); g.fillStyle = bg; g.fillRect(r[0] + 12, r[1] + 12, r[2] - 24, r[3] - 24); };
    board(REG.nosmoke, '#efe7d6', '#b3301f'); stencil(g, 'NO', [REG.nosmoke[0], REG.nosmoke[1] + 14, REG.nosmoke[2], 180], '#b3301f', { pad: 26, bg: '#efe7d6' }); stencil(g, 'SMOKING', [REG.nosmoke[0], REG.nosmoke[1] + 180, REG.nosmoke[2], 180], '#b3301f', { pad: 30, bg: '#efe7d6' });
    board(REG.army, '#e9dfc6', '#2c3324'); stencil(g, t.sign || 'RESTRICTED AREA', REG.army, '#22261c', { pad: 44, bg: '#e9dfc6' });
    board(REG.danger, '#b3301f', '#efe7d6'); stencil(g, 'DANGER', REG.danger, '#f2ead8', { pad: 34, cut: false });
    board(REG.fire, '#b3301f', '#b3301f'); stencil(g, 'FIRE', REG.fire, '#f2ead8', { pad: 22, bg: '#b3301f' });
    // (region 'star' stays empty: no insignia)
  }, { aniso: 16 });
}
// flat label with an atlas region: centre in M, XY plane, normal +Z
export function decal(G, M, w, h, name, k = 1) {
  const [u0, v0, u1, v1] = uvOf(name); _nm.getNormalMatrix(M); _n.set(0, 0, 1).applyMatrix3(_nm).normalize();
  const i = [[-w / 2, -h / 2, u0, v0], [w / 2, -h / 2, u1, v0], [w / 2, h / 2, u1, v1], [-w / 2, h / 2, u0, v1]].map(p => { _v.set(p[0], p[1], 0).applyMatrix4(M); return G.vert(_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, k, k, k, p[2], p[3]); });
  G.tri(i[0], i[1], i[2]); G.tri(i[0], i[2], i[3]);
}
// label on any surface: fn(s, t) -> [x, y, z, nx, ny, nz] for s, t in 0-1 (s to the right, t up), ns x nt segments; keep(s, t) = false skips a segment
export function decalPatch(G, fn, ns, nt, name, k = 1, keep = null) {
  const [u0, v0, u1, v1] = Array.isArray(name) ? name : uvOf(name), id = [];
  for (let j = 0; j <= nt; j++) for (let i = 0; i <= ns; i++) { const p = fn(i / ns, j / nt); id.push(G.vert(p[0], p[1], p[2], p[3], p[4], p[5], k, k, k, lerp(u0, u1, i / ns), lerp(v0, v1, j / nt))); }
  for (let j = 0; j < nt; j++) for (let i = 0; i < ns; i++) { if (keep && !keep((i + .5) / ns, (j + .5) / nt)) continue; const a = id[j * (ns + 1) + i], b = a + 1, c = id[(j + 1) * (ns + 1) + i], d = c + 1; G.tri(a, b, d); G.tri(a, d, c); }
}

// ── materials ──
const RE_SIG = 'const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight';
const NOISE3 = 'float rkH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float rkN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(rkH(i), rkH(i + vec3(1, 0, 0)), f.x), mix(rkH(i + vec3(0, 1, 0)), rkH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(rkH(i + vec3(0, 0, 1)), rkH(i + vec3(1, 0, 1)), f.x), mix(rkH(i + vec3(0, 1, 1)), rkH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }';
function mottle(m, key, amt = .2) {   // subtle painted colour variation in local coordinates (no plastic single-colour paint)
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPl = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl; ' + NOISE3).replace('#include <color_fragment>', `#include <color_fragment>\n{ float n = rkN(vPl * 2.1) * .55 + rkN(vPl * 8.3) * .3 + rkN(vPl * 31.) * .15; diffuseColor.rgb *= ${(1 - amt / 2).toFixed(3)} + ${amt.toFixed(3)} * n; }`); };
  return m;
}
export function makeMats(ctx, o = {}) {
  const T = makeTextures(), CM = makeMaterials(T, { cave: false }), CM2 = makeMaterials(T, { cave: false }), U = ctx.U;
  const ground = CM.ground, overlay = CM2.ground; for (const m of [ground, overlay]) m.userData.u.uGS.value.set(1 / 1.5, 1 / 19, .55, .55); overlay.polygonOffset = true; overlay.polygonOffsetFactor = -2; overlay.polygonOffsetUnits = -2;
  const paint = mottle(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }), 'desert_range_paint');
  const metal = mottle(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .85 }), 'desert_range_metal', .1);
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .25 });
  // corrugated iron: wave relief through uv (u = across the waves in metres), colour from the vertices
  const ct = heightTex(64, u => .5 + .5 * Math.sin(u * 6.2832), 1.4); for (const t of [ct.map, ct.normalMap]) { t.repeat.set(1 / .19, 1); t.anisotropy = 16; }
  const corr = mottle(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: .1, map: ct.map, normalMap: ct.normalMap, normalScale: new THREE.Vector2(1.5, 1.5), side: THREE.DoubleSide }), 'desert_range_corr', .24);
  const dark = new THREE.MeshBasicMaterial({ color: new THREE.Color('#05060a') });
  const atlas = makeAtlas({ sign: o.sign, label: o.label });
  const decalM = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, alphaTest: .5, roughness: .9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide });
  // cloth (flag, windsock): waving in the vertex shader from U.time; aW = (distance from the pole, amplitude, phase)
  const cloth = map => { const m = new THREE.MeshStandardMaterial({ map: map || null, vertexColors: true, roughness: .92, metalness: 0, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'desert_range_cloth' + (map ? 1 : 0);
    m.onBeforeCompile = sh => { sh.uniforms.uTime = U.time; sh.vertexShader = 'uniform float uTime; attribute vec3 aW;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ float ph = aW.x * 6.5 - uTime * 7. + aW.z; objectNormal = normalize(objectNormal + vec3(-aW.y * aW.x * 5. * cos(ph), 0., 0.) * abs(objectNormal.z)); }')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float ph = aW.x * 6.5 - uTime * 7. + aW.z, w = aW.x * aW.y; transformed.z += w * sin(ph) + .5 * w * sin(ph * .43 + 1.3); transformed.y += .35 * w * sin(ph * .7 + 2.) - .28 * aW.x * aW.x * aW.y * (1.5 + sin(uTime * 1.3 + aW.z)); }'); };
    return m; };
  // plants: leaf edges glow in the backlight (simplified from sets/desert_flora.js)
  const sunC = { value: new THREE.Color() }, refresh = () => { sunC.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity); };
  const plant = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0, side: THREE.DoubleSide }); plant.customProgramCacheKey = () => 'desert_range_plant';
  plant.onBeforeCompile = sh => { sh.uniforms.uSunC = sunC;
    sh.fragmentShader = 'uniform vec3 uSunC;\n' + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
      void RE_Direct_RPlant( ${RE_SIG} ) { RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        float back = clamp(dot(-geometryViewDir, directLight.direction), 0., 1.), rim = pow(1. - clamp(dot(geometryNormal, geometryViewDir), 0., 1.), 2.4);
        reflectedLight.directDiffuse += mix(directLight.color, uSunC, .6) * RECIPROCAL_PI * (material.diffuseColor * vec3(1.25, 1.1, .7) + vec3(.02)) * (.36 * back * back + .6 * rim * (.15 + .85 * back)) * step(1., directLight.color.r + directLight.color.g); }
      #undef RE_Direct
      #define RE_Direct RE_Direct_RPlant`); };
  return { T, ground, overlay, wood: CM.wood, rock: CM.rock, iron: CM.iron, paint, metal, glass, corr, dark, decalM, atlas, cloth, plant, sunC, refresh, RE_SIG };
}
// mesh from G into the group
export const meshOf = (group, G, mat, name, cast = true, recv = true) => { const m = new THREE.Mesh(G.build(), mat); m.castShadow = cast; m.receiveShadow = recv; m.name = name; group.add(m); return m; };

// colours (linear components) and geometry collectors by material
export const COL = { wd: C(PAL.wood), wdD: C(PAL.woodDark), wdL: C(PAL.woodLight), olive: C('#5d6341'), oliveD: C('#454a30'), oliveL: C('#737a52'), sandGrey: C('#bab29d'), red: C('#a8392a'), concrete: C('#a49e92'), burlap: C('#b9a279'),
  black: C('#1b1a19'), white: C('#e8e3d4'), steel: C('#6c6d6d'), cream: C('#cdc2a2'), tar: C('#3d3934'), canvas: C('#8b8764'), card: C('#b18f63'), galv: C('#9d998c'), rust: C('#8a6248'), soot: C('#121110'), hangar: C('#a69e8a'), door: C('#7c8068') };
export const newKit = R => ({ W: new Geo(), P: new Geo(), M: new Geo(), C: new Geo(), G: new Geo(), D: new Geo(), K: new Geo(), R });
export function finishKit(K, group, mats, name, cast = true) {
  const add = (G, mat, tag, c = cast, r = true) => G.nv ? meshOf(group, G, mat, name + tag, c, r) : null;
  return { wood: add(K.W, mats.wood, 'Wood'), paint: add(K.P, mats.paint, 'Paint'), metal: add(K.M, mats.metal, 'Metal'), corr: add(K.C, mats.corr, 'Corr'), glass: add(K.G, mats.glass, 'Glass'), decal: add(K.D, mats.decalM, 'Decal', false), dark: add(K.K, mats.dark, 'Dark', true, false) };
}
// blackening of finished geometry: fn(x, y, z) -> 0-1 share of soot (local set coordinates)
export function sootify(G, fn, to = COL.soot) { for (let k = 0; k < G.nv; k++) { const s = clamp(fn(G.p[k * 3], G.p[k * 3 + 1], G.p[k * 3 + 2])); if (s <= 0) continue; for (let j = 0; j < 3; j++) G.c[k * 3 + j] = lerp(G.c[k * 3 + j], to[j], s); } }
