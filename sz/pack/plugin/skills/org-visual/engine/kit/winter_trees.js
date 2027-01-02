// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/winter_trees.js: trees and forest kit for winter worlds (everything modeled in code, no textures): nordic spruce with snow pillows, a large spruce over the sniper's post,
// pine, frosted birch, snow-covered sapling, bush, fallen log, stump, granite boulder and a FOREST with three levels of detail (instanced).
// build(ctx) → K (the kit; repeated calls return the same one). Every function returns { group, … }: origin on the ground at the center, nothing is added to the scene.
//   K.spruce({ h = 10, seed = 1, snow = 1, lod = 0, rich = 99 }) → { group, tips, worldTips(), setShake(k), tris }     lod 0 hero · 1 mid · 2 far (baked colors); rich = number of tiers from the bottom with real branches (0 = cheap tree as in the forest)
//   K.hideTree({ h = 13.5, seed = 7, snow = 1, lowY = .95, reach = 3 }) → { group, tips, worldTips(), setShake(k), tris }   branch canopy roof over the sniper
//   K.pine({ h = 14, seed, snow, lod }) · K.birch({ h = 9, seed, snow, lod }) · K.sapling({ h = 1.6, seed, snow }) · K.bush({ r = 1.2, seed, snow })
//   K.log({ len = 4, r = .22, seed, snow }) (axis along X) · K.stump({ r = .3, h = .5, seed, snow }) · K.boulder({ r = 1, seed, snow, lee = .45 }) (lee = azimuth of the snow drift, radians from +X to +Z)
//   K.forest({ area, density, h, seed, near, rNear = 45, rMid = 170, spacing = 4.2, extra, avoid, snow = .8, band = 25, farShadow = false }) → { group, count, near: [instances], stats, update(t) }
//     near = { x, z } or an ARRAY of such points (the sniper's post and the hunter): the level of detail follows the nearest one. Level borders are scattered (rNear ± 6 m, rMid ± band), not a sharp circle. farShadow = far cones cast shadows.
//     density 0–1 on a grid with step `spacing`; inside dense forest (density > .85) slim spruces 12–24 m tall grow (height : width ≈ 4.5 : 1) with the crown starting at 35–50 % of the height and a bare trunk (kind 'spruceF'), at the edge shorter spruces, birches and saplings,
//     pines in clusters. snow = amount of snow on forest trees (0.6 = thin shelves, more dark; 0.8 = default, rounded pillows with a dark rim; 1 = heavy pillows like the hero). extra = [{ x, z, kind, h, seed, lod, snow, yaw }] additional trees,
//     avoid = [{ x, z, r }] tree-free spots. near = array of level-0 instances: { kind, x, y, z, h, yaw, scale, variant, tips: [world-space Vector3] }. update(t) = barely visible sway of nearby trees.
//   K.mats = { tree, snow, frond } (frond = needle-strip material, group 1 in meshes with needles) · K.C = palette (linear colors) · K.SN = the kit/winter_snow.js module
// tips = ends of the lowest branches in group coordinates (Vector3); worldTips() = the same in world space (after the group is placed).
// setShake(k): k −1…1 bends the branches (positive = down, at k = 1 the end of a 3 m branch moves 15–21 cm); a pure function of k, call it every frame (e.g. a damped swing after an impact).
// Spruce up close (K.spruce and K.hideTree, lod 0): every branch is a real branch (bough()): a main bark-covered rod, side twigs and needle clusters (frond(): strips on which a shader draws the needles; the needle shape is in the alpha and MSAA smooths the edges via alphaToCoverage),
// on top a rounded snow pillow with clumps hanging over the edge; the trunk has scaly relief bark, snow patches and dry lower twigs. Nearby forest trees (lod 0): branch = dark tongue hidden under the pillow (limb())
// + needle clusters around the rim. Mid level = lobed shelves (shelf()), far = cones with a jagged edge; all three levels get their snow from one shared material.
// Roof over the sniper (K.hideTree, three lowest tiers): the underside is not flat, under each branch there is a vault (10–32 cm higher at the trunk than at the end), everything hanging from the branch only softly approaches it and each cluster has its own floor;
// branch tips and the branch axis do not change, nothing goes lower than before (≥ 0.9 m above the snow).
// Snow: shared material from kit/winter_snow.js (snowMaterial(ctx, { ripple: .3, shadeTeal: .2, shadeGain: 2.6, shadeSat: 1 }): shade on trees is blue, not turquoise; the crease tint goes into attribute aSnow.x); a built-in fallback (warm light, soft transition into shade, glowing rim in backlight) is used if it fails.
// URL parameters (demo and debugging only): tr_back=0 (no forest outside the inner area), tr_dbl=1 (double-sided materials),
// tr_a2c = 2 (default: needle edges via alphaToCoverage; scene alpha on the 1 px needle edge .75–1) | 1 (same + exact alpha 1 via MAX blending, the world still renders ~20 % slower) | 0 (hard cutout: flickers in motion).
// Colors: PAL (sRGB hex, exported). Light belongs to the light states (world/states_winter.js); the module changes neither post nor exposure.
// demo: ?m=kit/winter_trees = the kit in a row on a snow plane (hero tree over the post, spruce, pine, birch, boulder, log, sapling, stump, bush, the three spruce LODs) and the forest on the
//   terrain of sets/winter_front.js (imported only by the demo). t = 0–3 sheet angles of the row (winter_gold) · 4–6 light strip (yard, grey, moon) · 7 the row in backlight · 8 the same in winter_day
//   · 9 under the branches of the tree over the post · 10 forest from the slope toward the sun · 11 out of the forest into the valley · 12 forest from above · 13 whole spruce · 14 spruce (day)
//   · 15 pine and birch · 16 small pieces · 17 boulder from 3.5 m · 18 levels of detail 0, 1, 2 · 19 at eye level inside the forest · 20 from the hunter's ridge · 21 like 9 with setShake(1)
//   · 22 tree over the post, close · 23 fallen log from 5.6 m (cut with growth rings) · 24 like 9 in winter_day
import * as THREE from 'three';
import { rng, fbm, clamp, sst, lerp } from '../core/util.js';
import * as SNOW from './winter_snow.js';

// ── palette (sRGB hex): needles, bark, birch, rock, wood ──
export const PAL = { snow: '#e9e7e4', spruce: '#2c4638', spruceDark: '#1c3028', spruceLight: '#4a6a4c', bark: '#5b473b', barkDark: '#3c2f28', pineBark: '#a4623c', birch: '#e6e0d4', birchMark: '#2b2724',
  twig: '#6a5446', dryGrass: '#c9b27a', granite: '#8a878c', graniteDark: '#5f5d63', log: '#8d6a4a', logEnd: '#c9a878', stockBirchLight: '#d29a5c', rust: '#9a5a30', crimsonDark: '#7f1a2a' };

const { sin, cos, PI, floor, round, min, max, abs, hypot, pow, exp, log, atan2 } = Math, TAU = PI * 2;
const RE_SIG = 'const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight';
const RE_ARGS = 'directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight';
const IS_SUN = 'step(.999, dot(directLight.direction, normalize((viewMatrix * vec4(uSun, 0.)).xyz)))';
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const h1 = n => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };
const WHITE = [1, 1, 1], SHADE = [.76, .84, 1.0], FROST = [.90, .95, 1.0];   // snow tint at vertices (multiplies the material color): light · crease · frost
const DEEP = [.66, .78, 1.0], SHK = k => mix3(WHITE, DEEP, clamp(k));       // snow shading 0–1 as the vertex tint (build() overwrites it into aSnow.x: 1 → .8)
// surface kind per vertex (aM): 0 needles · 1 bark · 2 birch · 3 wood cut (growth rings) · 4 granite · 5 baked snow · 6 smooth · 7 needle tuft
// 8 needle twig (strip: aUv = [length in m, −1…1 across]; the needle comb is drawn by the frond material, the strip is double-sided; triangles with aM = 8 go to group 1 in the mesh) · 9 scaly spruce bark up close (plates with relief)
const M_NEEDLE = 0, M_BARK = 1, M_BIRK = 2, M_RINGS = 3, M_ROCK = 4, M_SNOW = 5, M_PLAIN = 6, M_TUFT = 7, M_FROND = 8, M_SCALE = 9;

// ── mesh collector: position, color, aUv, aM, bend (for setShake), indices ──
class Geo {
  constructor() { this.p = []; this.c = []; this.u = []; this.m = []; this.b = []; this.i = []; this.mat = 0; this.bend = 0; }
  get tris() { return this.i.length / 3; }
  setN(i, n) { (this.nrm || (this.nrm = new Map())).set(i, n); }   // custom vertex normal (overrides the computed one)
  v(x, y, z, c, u = 0, w = 0) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); this.u.push(u, w); this.m.push(this.mat); this.b.push(this.bend); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // rings = index arrays of equal length; without flip: points across from left to right, stations going outward → faces up (tube: outward)
  sweep(rings, closed = false, flip = false) {
    for (let k = 0; k + 1 < rings.length; k++) { const A = rings[k], B = rings[k + 1], n = A.length, e = closed ? n : n - 1;
      for (let j = 0; j < e; j++) { const j1 = (j + 1) % n; if (flip) this.quad(A[j1], A[j], B[j], B[j1]); else this.quad(A[j], A[j1], B[j1], B[j]); } }
  }
  fan(ring, tip, closed = false, flip = false) { const n = ring.length, e = closed ? n : n - 1; for (let j = 0; j < e; j++) { const j1 = (j + 1) % n; if (flip) this.tri(ring[j1], ring[j], tip); else this.tri(ring[j], ring[j1], tip); } }
  // tube along points [[x, y, z]…]: rad = number, array or function (s, k); col = color or function (s, a, k); cap = tip length in multiples of the radius (0 = none); bend = function (k) of the bend
  tube(pts, rad, sides, col, { cap = 1, bend = null, rib = null } = {}) {   // rib(a01, k) = radius multiplier around the circumference (bark ribs)
    const m = pts.length - 1, rings = []; let ax = 0, ay = 0, az = 0, len = 0;
    for (let k = 0; k <= m; k++) {
      const p0 = pts[max(k - 1, 0)], p1 = pts[min(k + 1, m)]; let tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2]; const tl = hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      if (k === 0) { const rx = abs(ty) > .9 ? 1 : 0, ry = abs(ty) > .9 ? 0 : 1; ax = -tz * ry; ay = tz * rx; az = tx * ry - ty * rx; }
      else len += hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1], pts[k][2] - pts[k - 1][2]);
      const d = ax * tx + ay * ty + az * tz; ax -= tx * d; ay -= ty * d; az -= tz * d; const al = hypot(ax, ay, az) || 1; ax /= al; ay /= al; az /= al;
      const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax, s = k / m, r = typeof rad === 'function' ? rad(s, k) : Array.isArray(rad) ? rad[k] : rad, ring = [];
      if (bend) this.bend = bend(k);
      for (let j = 0; j < sides; j++) { const a = j / sides * TAU, rr = rib ? r * rib(j / sides, k) : r, cs = cos(a) * rr, sn = sin(a) * rr;
        ring.push(this.v(pts[k][0] + ax * cs + bx * sn, pts[k][1] + ay * cs + by * sn, pts[k][2] + az * cs + bz * sn, typeof col === 'function' ? col(s, j / sides, k) : col, 1 - abs(2 * j / sides - 1), len)); }
      rings.push(ring);
      if (k === m && cap) { const tip = this.v(pts[m][0] + tx * r * cap, pts[m][1] + ty * r * cap, pts[m][2] + tz * r * cap, typeof col === 'function' ? col(1, 0, m) : col, .5, len); this.fan(ring, tip, true); }
    }
    this.sweep(rings, true); return rings;
  }
  build(uv = false) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 1)); if (uv) { g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); const a = new Float32Array(this.p.length); for (let j = 0; j < this.m.length; j++) a[j * 3] = clamp((1 - this.c[j * 3]) / .34) * .8; g.setAttribute('aSnow', new THREE.Float32BufferAttribute(a, 3)); }   // kit/snow: crease shading 0–1 from the vertex tint
    let idx = this.i; if (this.m.includes(M_FROND)) { const a = [], b = []; for (let j = 0; j < idx.length; j += 3) { const t = this.m[idx[j]] === M_FROND ? b : a; t.push(idx[j], idx[j + 1], idx[j + 2]); }   // needle strips at the end of the indices: drawn with their own material (group 1)
      idx = a.concat(b); g.addGroup(0, a.length, 0); g.addGroup(a.length, b.length, 1); }
    g.setIndex(idx); g.computeVertexNormals(); if (this.nrm) { const n = g.attributes.normal.array; this.nrm.forEach((v, j) => { n[j * 3] = v[0]; n[j * 3 + 1] = v[1]; n[j * 3 + 2] = v[2]; }); }
    if (this.upN) { const n = g.attributes.normal.array; for (let j = 0; j < this.m.length; j++) if (this.m[j] === M_SNOW) { const x = n[j * 3], y = n[j * 3 + 1] + this.upN, z = n[j * 3 + 2], l = hypot(x, y, z) || 1; n[j * 3] = x / l; n[j * 3 + 1] = y / l; n[j * 3 + 2] = z / l; } }   // baked snow in the distance: normals tilted more upward (lights up like horizontal shelves)
    g.computeBoundingSphere(); if (this.b.some(x => x)) g.userData.bend = Float32Array.from(this.b); return g;
  }
}
// surface of revolution around the vertical axis: rows = [[r, y, color]…] bottom to top; lump(a01, i) = radius multiplier; off(i) = [dx, dz]; capTop = close the top
function lathe(G, cx, cz, rows, sides, { lump = null, off = null, rot = 0, capTop = false } = {}) {
  const rings = [];
  rows.forEach((rw, i) => { const ring = [], o = off ? off(i) : [0, 0];
    for (let j = 0; j < sides; j++) { const a = j / sides * TAU + rot, k = lump ? lump(j / sides, i) : 1; ring.push(G.v(cx + o[0] + cos(a) * rw[0] * k, rw[1], cz + o[1] + sin(a) * rw[0] * k, rw[2], 1 - abs(2 * j / sides - 1), rw[1])); }
    rings.push(ring); });
  G.sweep(rings, true, true);
  if (capTop) { const rw = rows[rows.length - 1], o = off ? off(rows.length - 1) : [0, 0]; G.fan(rings[rings.length - 1], G.v(cx + o[0], rw[1] + (capTop === true ? 0 : capTop), cz + o[1], rw[2], .5, rw[1]), true, true); }
  return rings;
}
// lumpy ellipsoid (tuft, snow cap, clump): c = center, rad = [rx, ry, rz], lat0…lat1, tuck = rim tucked under lat0, col(sinLat, lon, tuck)
function blob(G, c, rad, nu, nv, { lat0 = -PI / 2, lat1 = PI / 2, lump = .16, ph = 0, col, tuck = false, flat = .7 } = {}) {
  const rings = [];
  for (let i = tuck ? -1 : 0; i <= nv; i++) { const tk = i < 0, lat = tk ? lat0 - .22 : lerp(lat0, lat1, i / nv), cl = cos(lat), sl = sin(lat), ring = [];
    for (let j = 0; j < nu; j++) { const lon = j / nu * TAU, k = (1 + lump * (sin(lon * 2 + ph) * cos(lat * 2 + ph * 1.7) * .55 + sin(lon * 3 + ph * 2.3 + lat * 3) * .45)) * (tk ? .86 : 1);
      ring.push(G.v(c[0] + rad[0] * k * cl * cos(lon), c[1] + rad[1] * k * (sl < 0 ? sl * flat : sl), c[2] + rad[2] * k * cl * sin(lon), col(sl, lon, tk), j / nu * 4, lat)); if (cl < 1e-3) G.setN(ring[j], [0, sl, 0]); }   // pole: all vertices in one point, normal straight up / down (otherwise a star of facets)
    rings.push(ring); }
  G.sweep(rings, true, true); return rings;
}
// circular cut (growth rings): center c, axis T (where the cut faces), perpendicular axis A, fr = radius fractions from outside inward, cols = ring colors (the last = center)
function disc(G, c, T, A, r, sides, fr, cols, flip = false) {
  const B = [T[1] * A[2] - T[2] * A[1], T[2] * A[0] - T[0] * A[2], T[0] * A[1] - T[1] * A[0]], rings = [];
  fr.forEach((f, q) => { const ring = []; for (let j = 0; j < sides; j++) { const a = j / sides * TAU, cs = cos(a) * r * f, sn = sin(a) * r * f; ring.push(G.v(c[0] + A[0] * cs + B[0] * sn, c[1] + A[1] * cs + B[1] * sn, c[2] + A[2] * cs + B[2] * sn, cols[q], cos(a) * f, sin(a) * f)); } rings.push(ring); });
  G.sweep(rings, true, flip); G.fan(rings[rings.length - 1], G.v(c[0], c[1], c[2], cols[cols.length - 1], 0, 0), true, flip);
}

// ── branch axis: stations along the length (u, horizontal distance r, height yy, angle t, normal): rises at angle a0, droops by droop up to 70 % of the length, the end lifts by curl ──
function spine(len, a0, droop, curl, segs) {
  const st = [], ds = len / segs, th = u => a0 - droop * sst(0, .7, u) + curl * sst(.5, 1, u); let r = 0, yy = 0;
  for (let k = 0; k <= segs; k++) { const u = k / segs; if (k) { const tm = th(u - .5 / segs); r += cos(tm) * ds; yy += sin(tm) * ds; } const t = th(u); st.push({ u, r, yy, t, nx: -sin(t), ny: cos(t) }); }
  return st;
}

// ── SPRUCE TIER as one lobed shelf: each branch is a lobe (finger) with its own length, droop and snow; snow = thick pillow with an overhang,
//    needles = green rim under the overhang, lobe tips and a dark underside. The same function builds the hero (M = 3–4 samples per half lobe) and the mid level (M = 1, low). ──
const FING = { 1: [1], 2: [1, .55], 3: [1, .2, .8], 4: [1, .3, .86, .34] };   // lobe outline: middle finger, notch, side finger
function shelf(G, S, o) {
  const { cx, cz, y0, rt, lobes, a0, droop, curl, sth, snow, th, hang, shadeR = 0, M = 3, low = false, C, tips = null, zigK = 1, tipDrop = .7, spikes = false } = o, n = lobes.length, rim = []; if (!n) return;
  const Ls = lobes.slice().sort((a, b) => a.az - b.az), minLen = min(...Ls.map(l => l.len)), sam = [];
  for (let j = 0; j < n; j++) { const a = Ls[j], b = Ls[(j + 1) % n], gap = j === n - 1 ? b.az + TAU - a.az : b.az - a.az, vm = a.az + gap * a.hw / (a.hw + b.hw);
    for (let s = 0; s < M; s++) sam.push([lerp(a.az, vm, s / M), s === 0 ? a : null, FING[M][s]]); for (let s = 0; s < M; s++) sam.push([lerp(vm, a.az + gap, s / M), null, s ? FING[M][M - s] : 0]); }
  const SR = low ? [[.05, .7, 0], [.62, 1.15, 0], [1, -.1, 1]] : [[.05, 1, 0], [.3, 1, 0], [.55, .96, 0], [.76, .86, 0], [.9, .8, 0], [.975, .5, 0], [1, -.12, 1]];
  const sr = SR.map(() => []), gr = (low ? [0, 0, 0] : [0, 0, 0, 0, 0, 0]).map(() => []);
  sam.forEach(([phi, axis, fing], si) => {
    let rho = 0, dmin = 9, wS = 0, A0 = 0, DR = 0, SN = 0, DY = 0, AMP = 0, dom = Ls[0], lat = 0;
    for (const l of Ls) { const dd = ((phi - l.az) % TAU + TAU + PI) % TAU - PI, d = abs(dd) / l.hw, f = d < 1 ? pow(1 - d * d, .5) : 0, w = pow(f, 1.5) + 1e-4 / (1 + d * d); dmin = min(dmin, d);
      wS += w; A0 += w * l.da; DR += w * l.dd; SN += w * l.sn; DY += w * l.dy; AMP += w * l.amp; if (l.len * f > rho) { rho = l.len * f; dom = l; lat = dd / l.hw; } }
    const rho0 = (low ? .7 : .5) * minLen * clamp(1.4 - .5 * dmin, .3, 1); if (rho < rho0) rho = rho0;
    const K = clamp((rho - rho0) / max(dom.len - rho0, .01)), st = spine(rho * 1.05, a0 + A0 / wS, max(.08, droop + DR / wS), curl, 6);
    const at = u => { const x = clamp(u, 0, 1) * 6, k = min(5, floor(x)), f = x - k, p = st[k], q = st[k + 1]; return [lerp(p.r, q.r, f), lerp(p.yy, q.yy, f)]; };
    const ca = cos(phi), sa = sin(phi), yb = y0 + DY / wS, zig = (fing * 2 - 1) * zigK, tkf = u => th * (1 - .5 * u), sn = clamp(snow * SN / wS, 0, 1.3), amp = AMP / wS;
    const T0 = sth * sn * (.2 + .8 * pow(K, 1.4)), prof = u => .6 + .52 * sin(PI * pow(clamp(u), .75)), cov = clamp(.5 + .38 * sn + .1 * K, .3, 1.03), bend = u => .055 * rho * pow(u, 1.7) * amp;
    const ao = r => sst(shadeR - .5, shadeR + .12, r), ec = at(cov);
    if (snow > .05) SR.forEach(([u, tf, bot], i) => { const p = bot ? ec : at(u * cov), r = bot ? p[0] * .985 : p[0] * (u > .95 ? 1.012 : 1), y = bot ? p[1] + tkf(1) * .3 - .03 - .2 * T0 : p[1] + tkf(u) + T0 * prof(u) * tf;
      const c = bot ? mul3(SHADE, .9) : mix3(mul3(SHADE, .93), WHITE, (u < .85 ? .25 + .75 * ao(r) : u < .95 ? 1 : .6) * (.72 + .28 * K)); S.bend = bend(u * cov);
      sr[i].push(S.v(cx + ca * r, yb + y, cz + sa * r, c, r, lat)); });
    const e1 = at(1), eu = at(.9 * cov), e8 = at(.8), e4 = at(.45), ext = (.05 + (low ? .15 : .26) * fing * pow(K, 1.5)) * dom.len, grv = (.06 + .05 * dom.len) * (.5 - K) * (low ? 0 : 1), hz = hang * (zigK ? .4 + .95 * fing : 1), aoG = lerp(.6, 1, ao(e1[0]));
    const cT = mul3(mix3(C.spruce, C.light, .25 + .35 * K), aoG), cTip = low ? mix3(C.spruce, C.light, .55 * K) : mix3(C.light, C.tip, K * K * fing), cF = mul3(mix3(C.spruce, C.light, .2), .8), cB = mul3(C.dark, .58);
    const gv = (i, r, y, c, u) => { G.bend = bend(u); gr[i].push(G.v(cx + ca * r, yb + y, cz + sa * r, c, r, lat)); }; G.mat = M_NEEDLE;
    const tr = e1[0] + ext * .78, ty = e1[1] - ext * tipDrop - hz * .3;
    if (low) { gv(0, eu[0], eu[1] + tkf(.9) * .9, cT, .9); gv(1, tr, ty - hz * .4, cTip, 1); gv(2, rt * .9, -.12 - .08 * rho, cB, 0); }
    else { gv(0, eu[0], eu[1] + tkf(.9) * .9, cT, .9); gv(1, e1[0] + .02, e1[1] + tkf(1) * .55, mix3(cT, cTip, .5), 1); gv(2, tr, ty, cTip, 1);
      gv(3, e8[0], e8[1] - tkf(.8) - hz + grv, mul3(cF, .75 + .45 * K), .8); gv(4, e4[0], e4[1] - tkf(.45) * 1.3 - hang * .25 + grv, mul3(cB, .8 + .5 * K), .45); gv(5, rt * .9, -.12 - .06 * rho, mul3(cB, .8), 0); }
    if (axis && tips) tips.push(new THREE.Vector3(cx + ca * tr, yb + ty, cz + sa * tr));
    if (spikes) rim.push([cx + ca * tr, yb + ty, cz + sa * tr, cx + ca * e8[0], yb + e8[1] - tkf(.8) - hz + grv, cz + sa * e8[0], ca, sa, bend(1), cTip]);
  });
  // needles along the outline (close-up tiers only): small pyramids between the tips and along the hanging rim
  if (spikes) for (let i = 0; i < rim.length; i++) { const A = rim[i], B = rim[(i + 1) % rim.length]; G.mat = M_NEEDLE; G.bend = A[8];
    for (let q = 0; q < 5; q++) { const lo = q > 2, t = lo ? (q - 2.5) : (q + .5) / 3, hh = h1(i * 7.3 + q * 1.7 + cx * 3), k = lo ? 3 : 0, b = [lerp(A[k], B[k], t), lerp(A[k + 1], B[k + 1], t) + .01, lerp(A[k + 2], B[k + 2], t)];
      let dx = lerp(A[6], B[6], t) * .72 + (hh - .5) * .5 * -A[7], dy = lo ? -.85 : -.5 - .3 * hh, dz = lerp(A[7], B[7], t) * .72 + (hh - .5) * .5 * A[6]; const dl = hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      let ux = -dz, uz = dx; const ul = hypot(ux, uz) || 1; ux /= ul; uz /= ul; const vx = dy * uz, vy = dz * ux - dx * uz, vz = -dy * ux, w = .022 + .012 * hh, len = .1 + .1 * hh, ids = [];
      for (const [cu, cv] of [[1, 0], [-.5, .87], [-.5, -.87]]) ids.push(G.v(b[0] + (ux * cu + vx * cv) * w, b[1] + vy * cv * w, b[2] + (uz * cu + vz * cv) * w, mul3(A[9], .7), 0, 0));
      const ap = G.v(b[0] + dx * len, b[1] + dy * len, b[2] + dz * len, mul3(A[9], 1.15), 0, 0); G.tri(ids[0], ids[1], ap); G.tri(ids[1], ids[2], ap); G.tri(ids[2], ids[0], ap); } }
  if (snow > .05) S.sweep(sr, true); G.sweep(gr, true);
}
// needle comb along the fan edge (tree over the sniper's post only): thin double-sided triangles. pts = edge points from root to tip, out = horizontal outward direction [x, z], bends = bend at the points
function needles(G, pts, out, bends, C, sd, nl = 1, step = .018) {
  G.mat = M_NEEDLE;
  for (let k = 0; k + 1 < pts.length; k++) { const A = pts[k], B = pts[k + 1], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L = hypot(d[0], d[1], d[2]) || 1, n = max(1, round(L / step)), tx = d[0] / L, ty = d[1] / L, tz = d[2] / L;
    for (let i = 0; i < n; i++) { const f = (i + .5) / n, hh = h1(sd + k * 13.7 + i * 1.31), h2 = h1(sd * 1.7 + k * 5.1 + i * 2.77), bx = A[0] + d[0] * f, by = A[1] + d[1] * f, bz = A[2] + d[2] * f;
      let dx = tx * .6 + out[0] * (.62 + .3 * hh), dy = ty * .6 - .18 - .3 * h2, dz = tz * .6 + out[1] * (.62 + .3 * hh); const dl = hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
      const ln = (.04 + .035 * h2) * nl, hb = .004, c0 = mul3(C.spruce, .8 + .3 * hh), c1 = mul3(C.tip, .85 + .3 * hh); G.bend = lerp(bends[k], bends[k + 1], f);
      for (let s = 0; s < 2; s++) { const a = G.v(bx - tx * hb, by - ty * hb, bz - tz * hb, c0, 0, 0), b = G.v(bx + tx * hb, by + ty * hb, bz + tz * hb, c0, 0, 0), t = G.v(bx + dx * ln, by + dy * ln, bz + dz * ln, c1, 0, 0); if (s) G.tri(b, a, t); else G.tri(a, b, t); } } }
}
// fan (side twig without snow): 4 stations × 4 vertices (edge, ridge, edge, underside) + tip
function finger(G, o) {
  const { x, y, z, az, len, w, a0, droop, curl, th, C, ao = 1, bend = 0, comb = false, sd = 0 } = o, ca = cos(az), sa = sin(az), st = spine(len, a0, droop, curl, 3), gr = [], eL = [], eR = [], wp = [.5, 1, .72, .22];
  st.forEach((p, k) => { const W = w * wp[k], tk = th * (1 - .5 * p.u), tipK = .35 + .65 * p.u, hg = .1 * len * sin(PI * min(1, p.u / .9)), P = (s, n, dy = 0) => [x + ca * (p.r + p.nx * n) - sa * s, y + p.yy + p.ny * n + dy, z + sa * (p.r + p.nx * n) + ca * s];
    const cT = mul3(mix3(C.spruce, C.light, .2 + .6 * tipK), ao), cE = mul3(mix3(C.spruce, C.light, .45 + .55 * tipK), lerp(.8, 1, ao)), cB = mix3(mul3(C.dark, .7), C.spruce, .5 * tipK), l = P(-W, -tk * .3, -hg), r = P(W, -tk * .3, -hg);
    G.mat = M_NEEDLE; G.bend = bend; gr.push([G.v(l[0], l[1], l[2], cE, p.u * len, -1), G.v(...P(0, tk), cT, p.u * len, 0), G.v(r[0], r[1], r[2], cE, p.u * len, 1), G.v(...P(0, -tk * .7, -hg * .3), cB, p.u * len, 0)]); eL.push(l); eR.push(r); });
  G.sweep(gr, true); const q = st[3], d = .1 * len, tp = [x + ca * (q.r + cos(q.t) * d), y + q.yy + sin(q.t) * d - .02 * len, z + sa * (q.r + cos(q.t) * d)];
  G.fan(gr[3], G.v(tp[0], tp[1], tp[2], C.tip, len * 1.1, 0), true);
  if (comb) { const b = [bend, bend, bend, bend, bend]; eL.push(tp); eR.push(tp); needles(G, eL, [sa, -ca], b, C, sd * 3.1 + 1, 1.6); needles(G, eR, [-sa, ca], b, C, sd * 3.1 + 2, 1.6); }
}
// ── SPRUCE BRANCH WITH PILLOW (one lobe of a tier): green tongue (ridge, shoulders, hanging edges, dark underside, tip) and on it a SEPARATE rounded snow pillow:
//    arched cross-section with an overhang past the needle edge and a tucked underside, thicker at the trunk, a rounded nose before the tip. Neighboring pillows interpenetrate: shaded valleys remain between them.
//    q = quality: 0 forest close-up · 1 hero · 2 roof over the sniper's post (more stations, fans with a needle comb, visible branch). Returns the tip point. ──
const LQ = [{ g: [0, .28, .55, .78, 1], s: [.04, .22, .42, .6, .76, .9, .985], np: 9 },
  { g: [0, .16, .34, .52, .68, .82, .93, 1], s: [.04, .16, .3, .46, .62, .76, .87, .94, .985], np: 9 },
  { g: [0, .12, .25, .38, .5, .62, .73, .83, .92, 1], s: [.04, .12, .22, .34, .46, .58, .69, .79, .87, .93, .97, .993], np: 11 }];
function limb(G, S, o) {
  const { x, y, z, az, len, w, a0, droop, curl, th, hang, sn = 1, sth = .2, sd = 0, q = 1, C, shadeU = 0, bend0 = 0, amp = 1, fingers = 0, comb = false, twig = false, lump = false, fdrop = .55, fmax = .75 } = o;
  const ca = cos(az), sa = sin(az), N = 10, st = spine(len, a0, droop, curl, N), Q = LQ[q], p1 = sd * 1.7, p3 = sd * 4.1 + .7;
  const at = u => { const f = clamp(u) * N, k = min(N - 1, floor(f)), t = f - k, a = st[k], b = st[k + 1]; return { r: lerp(a.r, b.r, t), yy: lerp(a.yy, b.yy, t), nx: lerp(a.nx, b.nx, t), ny: lerp(a.ny, b.ny, t), t: lerp(a.t, b.t, t) }; };
  const P = (p, s, n, dy = 0) => { const rr = p.r + p.nx * n; return [x + ca * rr - sa * s, y + p.yy + p.ny * n + dy, z + sa * rr + ca * s]; };
  const bendAt = u => bend0 + .055 * len * pow(u, 1.7) * amp, env = u => w * (.46 + .54 * sst(0, .34, u)), tkf = u => th * (1 - .5 * u), hf = u => hang * (.25 + .75 * pow(sin(PI * min(1, u / .92)), .7));
  const wg = u => env(u) * (q ? .8 : .42) * (1 - pow(sst(.5, 1.02, u), 1.6)) * (1 + .08 * sin(u * len * 5.2 + p1) * sst(.15, .4, u)), aoU = u => lerp(.55, 1, sst(shadeU - .3, shadeU + .12, u)), gr = [], eL = [], eR = [];
  for (const u of Q.g) { const p = at(u), W = wg(u), tk = tkf(u), hl = hf(u), ao = aoU(u), tipK = sst(.3, 1, u), ul = u * len;
    const cT = mul3(mix3(C.spruce, C.light, .35 * tipK), ao), cE = mul3(mix3(C.spruce, C.light, .15 + .5 * tipK), lerp(.8, 1, ao)), cB = mix3(mul3(C.dark, .62), C.spruce, .55 * tipK), pl = P(p, -W, -tk * .25, -hl), pr = P(p, W, -tk * .25, -hl);
    G.mat = M_NEEDLE; G.bend = bendAt(u);
    gr.push([G.v(pl[0], pl[1], pl[2], cE, ul, -1), G.v(...P(p, -W * .55, tk * .6, -hl * .3), cT, ul, -.55), G.v(...P(p, 0, tk), cT, ul, 0), G.v(...P(p, W * .55, tk * .6, -hl * .3), cT, ul, .55), G.v(pr[0], pr[1], pr[2], cE, ul, 1), G.v(...P(p, 0, -tk * .6, -hl * .25), cB, ul, 0)]);
    eL.push(pl); eR.push(pr); }
  G.sweep(gr, true);
  const pe = at(1), tp = P(pe, 0, 0), dt = .08 * len; tp[0] += ca * cos(pe.t) * dt; tp[1] += sin(pe.t) * dt - .02 * len; tp[2] += sa * cos(pe.t) * dt;
  G.bend = bendAt(1); G.fan(gr[gr.length - 1], G.v(tp[0], tp[1], tp[2], mix3(C.light, C.tip, .3), len * 1.08, 0), true);
  if (comb) { const b = Q.g.map(bendAt); b.push(bendAt(1)); eL.push(tp); eR.push(tp); needles(G, eL, [sa, -ca], b, C, sd + 1); needles(G, eR, [-sa, ca], b, C, sd + 2); }
  if (twig) { G.mat = M_BARK; const us = [0, .15, .32, .5, .66, .8];
    G.tube(us.map(u => P(at(u), 0, -tkf(u) * .62 - .02, -hf(u) * .25)), s => lerp(.03 + .012 * len, .013, s), 5, (s, a) => mul3(mix3(C.barkDark, C.bark, .3 + .5 * h1(a * 7 + sd)), .9), { cap: 1, bend: k => bendAt(us[k]) }); }
  // needle clusters along the edges and at the tip of the tongue (M_FROND): they hang obliquely outward and down from under the pillow. From afar a jagged dark rim, up close twigs with needles; the tongue below them stays as the dark core of the branch.
  { const nf = q ? 5 : 7, fw = q ? .085 : .105;   // q = 0 (forest tree): the tongue is only a narrow dark core, the branch outline is made by 14 clusters that go obliquely outward past the pillow edge (up close a branch with twigs, not a green paddle)
    for (let i = 0; i < nf; i++) for (const sg of [-1, 1]) { const hh = h1(sd * 5.9 + i * 3.7 + sg * 1.3), u = lerp(q ? .3 : .16, .92, (i + .2 + .6 * h1(sd * 3.3 + i * 7.1 + sg)) / nf), p = at(u), b = P(p, sg * (q ? env(u) * .7 * (1 - .6 * sst(.6, 1, u)) : wg(u) * .85), -tkf(u) * .15, -hf(u) * (q ? .6 : .3));
      const g = az + sg * (1.05 - .6 * u + .3 * (hh - .5)), dn = (q ? .5 : .3) + .45 * hh, l = q ? clamp((.42 + .3 * hh) * w + .14, .22, .8) * (1 - .2 * u) : clamp((env(u) - wg(u) * .85) * 1.1 + (.16 + .22 * hh) * w + .12, .28, .78);
      sprig(G, b, [cos(g) * cos(dn), -sin(dn), sin(g) * cos(dn)], l, fw * (.85 + .3 * hh), C, aoU(u), bendAt(u), hh, -1e9, false); }
    for (const k of q ? [-1, 0, 1] : [-.6, .6]) { const p = at(.93), hh = h1(sd * 2.3 + k * 1.7 + 4), g = az + k * .45, dn = .3 + .35 * hh;
      sprig(G, P(p, k * env(.93) * .12, 0, -hf(.93) * .5), [cos(g) * cos(dn), -sin(dn), sin(g) * cos(dn)], clamp(.4 * w + .14, .2, .7), fw, C, 1, bendAt(1), hh, -1e9, false); } }
  if (fingers) { const us = fingers > 2 ? [.3, .46, .62, .78] : fingers > 1 ? [.5, .74] : [.62];
    us.forEach((u, i) => { for (const sg of [-1, 1]) { const p = at(u), hh = h1(sd * 3.3 + i * 7.1 + sg), l2 = min(fmax, len * (.3 - .1 * u) * (.85 + .3 * hh) + .12), o2 = P(p, sg * wg(u) * .75, -tkf(u) * .2, -hf(u) * .7);
      finger(G, { x: o2[0], y: o2[1], z: o2[2], az: az + sg * (.55 + .35 * hh), len: l2, w: l2 * .16, a0: p.t - fdrop, droop: .35, curl: .5, th: th * .5, C, ao: aoU(u), bend: bendAt(u), comb, sd: sd + i * 3.1 + sg }); } }); }
  if (sn > .05 && S) { const uE = clamp(.74 + .16 * sn, .7, .92), sr = [], np = Q.np, PM = 2.05, sk = lerp(min(sn, 1.25), 1, sn < 1 ? .45 : 0);   // PM = 118°: the pillow edge is tucked under the overhang; the pillow covers the whole tongue except the tip (no green slab on top); with less snow (forest) it is thinner
    for (const v of Q.s) { const u = v * uE, p = at(u), e = v < .58 ? 1 : pow(max(0, 1 - pow((v - .58) / .42, 2)), .5), ul = u * len, lum = 1 + .13 * sin(ul * 2.7 + p3) + .07 * sin(ul * 5.3 + p1);
      const We = env(u), ws = We * 1.02 * (.9 + .1 * lum) * e, T = sth * sk * (.92 - .26 * u) * lum * (.3 + .7 * pow(e, .8)) * (.55 + .45 * sst(0, .12, v)), tk = tkf(u), hl = hf(u), sh = (1 - aoU(u)) * 1.6, ring = []; S.bend = bendAt(u);
      for (let i = 0; i < np; i++) { const ph = lerp(-PM, PM, i / (np - 1)), tuck = abs(ph) > PI / 2 + .01, s = ws * sin(ph) * (tuck ? .9 : 1), f2 = min(1.3, pow(s / We, 2));
        ring.push(S.v(...P(p, s, (tuck ? max(tk * (1 - 1.25 * f2) - .22 * T, -tk * .3) : tk * (1 - 1.25 * f2) + T * cos(ph)), -hl * f2), SHK(tuck ? .95 : max(sh, .5 * pow(abs(sin(ph)), 4))), ul, s / w)); }
      ring.push(S.v(...P(p, 0, tk * .1, -hl * .2), SHK(1), ul, 0)); sr.push(ring); }
    S.sweep(sr, true);
    const pn = at(uE), nz = P(pn, 0, tkf(uE) * .4), d = .035 * len; nz[0] += ca * cos(pn.t) * d; nz[1] += sin(pn.t) * d; nz[2] += sa * cos(pn.t) * d; S.bend = bendAt(uE); S.fan(sr[sr.length - 1], S.v(nz[0], nz[1], nz[2], SHK(.3), uE * len, 0), true);
    if (lump && sn > .6) { const u = (.42 + .26 * h1(sd * 1.3)) * uE, p = at(u), sg = h1(sd * 2.1) < .5 ? -1 : 1, r = env(u) * (.44 + .2 * h1(sd * 5.7)), c = P(p, sg * env(u) * .46, tkf(u) + sth * sk * .45, -hf(u) * .2); S.bend = bendAt(u);
      blob(S, c, [r, r * .6, r], 8, 4, { lat0: -.5, ph: sd, lump: .12, tuck: true, col: (sl, lon, tk) => SHK(tk ? .9 : sl < 0 ? .5 : 0) }); } }
  return tp;
}

// ── NEEDLE TWIG (M_FROND): two crossed double-sided strips along points pts (horizontal and vertical), 2 × w wide. The needles (comb slanted toward the tip, lighter ends) are drawn by the shader
//    which cuts out the gaps between them: from below and above the horizontal strip shows (needles to the sides), from the side the vertical one. c1 → c2 = color from root to tip, bend(q) = bend for setShake,
//    yMin = lowest allowed height, tip = tip length in multiples of w, wk(q) = width multiplier along the length. ──
function frond(G, pts, w, c1, c2, hh, bend, yMin = -1e9, { tip = 1, wk = null, vert = true, roll = 0 } = {}) {   // roll = rotation of the horizontal strip around the twig axis (the single strip of a cheap cluster is then visible from the side and from below)
  const P = pts.slice(), m0 = P.length - 1, e = P[m0], d = P[m0 - 1], dl = hypot(e[0] - d[0], e[1] - d[1], e[2] - d[2]) || 1;
  if (tip) P.push([e[0] + (e[0] - d[0]) / dl * w * tip, e[1] + (e[1] - d[1]) / dl * w * tip, e[2] + (e[2] - d[2]) / dl * w * tip]);
  const m = P.length - 1, u0 = hh * 41.7, us = .84 + .32 * h1(hh * 91.3 + 2.7), H = [], V = [], y0 = yMin, cr = cos(roll), sr = sin(roll); let acc = 0; G.mat = M_FROND;   // us = each strip's own needle spacing (two overlapping strips do not make moire)
  for (let k = 0; k <= m; k++) { const p0 = P[max(k - 1, 0)], p1 = P[min(k + 1, m)], p = P[k]; let tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2]; const tl = hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let ax = -tz, az = tx; const al = hypot(ax, az) || 1; ax /= al; az /= al; const bx = ty * az, by = tz * ax - tx * az, bz = -ty * ax;
    if (k) acc += hypot(p[0] - P[k - 1][0], p[1] - P[k - 1][1], p[2] - P[k - 1][2]);
    const q = min(1, k / m0), ww = w * (k > m0 ? .16 : wk ? wk(q) : 1 - .45 * q * q), c = mix3(c1, c2, q), u = acc * us + u0; G.bend = bend(q);
    const wx = (ax * cr + bx * sr) * ww, wy = by * sr * ww, wz = (az * cr + bz * sr) * ww, nH = [bx * cr - ax * sr, by * cr, bz * cr - az * sr];
    const a = G.v(p[0] - wx, max(y0, p[1] - wy), p[2] - wz, c, u, -1), b = G.v(p[0] + wx, max(y0, p[1] + wy), p[2] + wz, c, u, 1); G.setN(a, nH); G.setN(b, nH); H.push([a, b]);
    // the vertical strip may go 3.5 cm below the floor: a twig at the floor is not just a line from the side
    if (vert) { const cv = G.v(p[0] - bx * ww, max(y0 - .035, p[1] - by * ww), p[2] - bz * ww, c, u * 1.11 + .0027, -1), dv = G.v(p[0] + bx * ww, max(y0 - .035, p[1] + by * ww), p[2] + bz * ww, c, u * 1.11 + .0027, 1); G.setN(cv, [ax, 0, az]); G.setN(dv, [ax, 0, az]); V.push([cv, dv]); } }
  for (const S of vert ? [H, V] : [H]) for (let k = 0; k < m; k++) { const A = S[k], B = S[k + 1]; G.quad(A[0], A[1], B[1], B[0]); G.quad(A[0], B[0], B[1], A[1]); }
}
// ── NEEDLE CLUSTER (end of a twig): short curved twig with needles. b = root, d = direction (unit), w = needle length, yMin = lowest allowed height (the cluster levels out before it) ──
function sprig(G, b, d, len, w, C, ao, bend, hh, yMin = -1e9, vert = true) {   // vert = false: cheap cluster for the forest (one strip, two segments, tapered to a tip)
  yMin = min(yMin, b[1] - .012);   // the cluster floor is never above its root (otherwise the strip would lift it and it would lie in the air like a flat dash)
  const sag = .26 + .26 * hh, drop = (sag - d[1]) * len, kd = drop > 0 && b[1] - drop < yMin ? max(0, b[1] - yMin) / drop : 1, pts = [];
  for (let k = 0; k <= 2; k++) { const q = k / 2; pts.push([b[0] + d[0] * len * q, b[1] + (d[1] * len * q - sag * len * q * q) * kd, b[2] + d[2] * len * q]); }
  frond(G, pts, w, mul3(mix3(C.dark, C.spruce, .45 + .35 * hh), ao), mul3(mix3(C.spruce, C.light, .4 + .45 * hh), lerp(.85, 1, ao)), hh, () => bend, yMin, vert ? {} : { vert, tip: 0, wk: q => 1 - .6 * q * q, roll: (hh < .5 ? -1 : 1) * (.5 + .5 * h1(hh * 7.3 + 1.9)) });
}
// ── BRANCH OF THE TREE OVER THE SNIPER'S POST (the camera sees it up close, from the side and from below): visible main branch with bark, from it side twigs with needles to the sides and forward that droop toward the end,
//    on them needle clusters (sprig) to the sides and down; on top a SEPARATE snow pillow: flatter top, rounded shoulders, rounded edge tucked under itself, edge cut into lobes (clumps over the side twigs, shaded valleys between them),
//    clumps hang over the edge and clusters stick out from under it. dens = density of side twigs (1 = lowest tiers), dipK = edge droop, yMin = nothing goes below this height (the hero lies under the tree). Returns the tip point (like limb()).
function bough(G, S, o) {
  const { x, y, z, az, len, w, a0, droop, curl, th, sn = 1, sth = .2, sd = 0, C, shadeU = 0, amp = 1, dens = 1, yMin = -1e9, dipK = 1 } = o, fine = dens > .9;
  const ca = cos(az), sa = sin(az), N = 12, st = spine(len, a0, droop, curl, N), R = rng(floor(sd * 9173) + 77), p1 = sd * 1.7, p3 = sd * 4.1 + .7, wv = .02 * len * (.6 + .8 * h1(sd * 2.9)), wf = 4.5 + 3 * h1(sd * 6.1);
  const at = u => { const f = clamp(u) * N, k = min(N - 1, floor(f)), t = f - k, a = st[k], b = st[k + 1];   // sw = slight sideways waving of the axis (the branch is not a straight beam); zero at the trunk and at the tip
    return { u: clamp(u), r: lerp(a.r, b.r, t), yy: lerp(a.yy, b.yy, t), nx: lerp(a.nx, b.nx, t), ny: lerp(a.ny, b.ny, t), t: lerp(a.t, b.t, t), sw: wv * sin(u * wf + p1) * sst(0, .2, u) * (1 - sst(.7, 1, u)) }; };
  // the roof underside is not flat: under each branch there is a vault that is 10–32 cm higher than yMin at the trunk and returns to it toward the branch end (different for each branch; never above the branch axis). The branch axis and its tip follow yMin only.
  const VL = yMin > -1e8, rise = VL ? .1 + .22 * h1(sd * 1.9) : 0, tup = VL ? .07 * h1(sd * 4.3 + 2.1) : 0, flo = u => VL ? max(yMin, min(yMin + tup + rise * (1 - u * u), y + at(u).yy - .07)) : yMin;
  const P = (p, s, n, dy = 0, lo = yMin) => { const rr = p.r + p.nx * n, ss = s + p.sw; return [x + ca * rr - sa * ss, max(lo, y + p.yy + p.ny * n + dy), z + sa * rr + ca * ss]; };
  // soft floor for everything hanging from the branch (side twigs, rim and snow clumps): whatever would drop below the vault only approaches it smoothly (knee km), so twigs at the floor do not lie in one plane like pressed on glass
  const PS = (p, s, n, dy = 0, km = .12, off = 0) => { const q = P(p, s, n, dy, -1e9); if (VL) { const lo = flo(p.u) + off, d = q[1] - lo; q[1] = lo + (d >= km ? d : km * exp((d - km) / km)); } return q; };
  const bendAt = u => .055 * len * pow(clamp(u, 0, 1.15), 1.7) * amp, tkf = u => th * (1 - .5 * u), aoU = u => lerp(.55, 1, sst(shadeU - .3, shadeU + .12, u));
  const outl = u => w * (.4 + .6 * sst(0, .3, u)) * (1 - .82 * pow(clamp(u), 2.3));                                       // twig outline: widens over the first third, tapers to a tip toward the end
  const room = u => max(0, y + at(u).yy - flo(u) - .1), dip = (s, u) => min(room(u), dipK * (.07 + .2 * outl(u)) * pow(min(1.3, abs(s) / max(outl(u), .05)), 1.7));   // twig edges hang lower than the axis (weight of snow), at most down to the vault floor
  // main branch: thick at the trunk, tapers quickly; dark bark
  const us = [0, .07, .16, .27, .39, .52, .65, .78, .9, 1]; G.mat = M_SCALE;
  G.tube(us.map(u => P(at(u), 0, -tkf(u) * .3)), s => lerp(.014 + .0075 * len, .007, pow(s, .62)), fine ? 10 : 7, (s, a, k) => mul3(mix3(C.barkDark, C.bark, .25 + .6 * h1(k * 3.1 + floor(a * 7) * 1.7 + sd)), 1.35 * (1 - .22 * sin(a * TAU))), { cap: 1, bend: k => bendAt(us[k]) });
  // side twigs: thin rod with needles, slightly curved toward the branch tip and drooping; on it clusters to the sides and down
  const nS = max(3, round(len * .84 * dens / .3)), sgap = fine ? .095 : .14;
  for (let i = 0; i < nS; i++) for (const sg of [-1, 1]) {
    const u = .07 + .85 * (i + (sg > 0 ? .5 : 0) + (R() - .5) * .35) / nS, beta = lerp(1.25, .72, u) + (R() - .5) * .22, W = outl(u) * (.86 + .28 * R()), l2 = clamp(W / sin(beta), .16, 1.7), du = l2 * cos(beta) / len, ao = aoU(u), hs = R(), sag = .1 * l2 * R(), dk = .78 + .22 * h1(sd * 7.7 + i * 3.1 + sg * 1.7), fS = min(flo(u), flo(u + du));
    const pt = q => { const uu = u + du * (.55 * q + .45 * q * q), s = sg * W * (1.3 * q - .3 * q * q); return PS(at(uu), s, -tkf(uu) * .3, -dip(s, uu) * dk - (.03 + sag) * q * q, .1 + .08 * hs); }, sp = [0, .25, .5, .75, 1].map(pt), bq = q => bendAt(u + du * q), rs = s => lerp(.015, .005, s) * (.8 + .4 * min(1, l2));
    const cA = mul3(mix3(C.dark, C.spruce, .5), ao), cB = mul3(mix3(C.spruce, C.light, .35 + .4 * hs), lerp(.8, 1, ao)), cW = mul3(mix3(C.barkDark, C.bark, .5), 1.5 * lerp(.7, 1, ao));
    G.mat = M_PLAIN; G.tube(sp, rs, 4, (s, a) => mul3(mix3(cW, cA, s), 1 - .25 * sin(a * TAU)), { cap: 1.5, bend: k => bq(k / 4) });
    frond(G, sp, .036 + .014 * hs, cA, cB, hs, bq, fS, { wk: q => .55 + .45 * sst(0, .25, q) - .35 * q * q });
    const n2 = clamp(round(l2 / sgap), 1, 11), a2 = atan2(sp[4][2] - sp[3][2], sp[4][0] - sp[3][0]);
    for (let j = 0; j < n2; j++) for (const s2 of [-1, 1]) { const q = (j + .6 + (R() - .5) * .3) / (n2 + .4), g = a2 + s2 * (.5 + .55 * R()), dn = .35 + .6 * R(), l3 = (fine ? .12 + .12 * R() : .14 + .14 * R()) * (1 - .3 * q) * (.8 + .35 * min(1, l2));
      sprig(G, pt(q), [cos(g) * cos(dn), -sin(dn), sin(g) * cos(dn)], l3, .029 + .012 * R(), C, ao, bq(q), R(), fS + .14 * R()); }   // each cluster has its own floor (0–14 cm above the vault): needle ends do not lie in one plane
    sprig(G, sp[4], [cos(a2) * .86, -.5, sin(a2) * .86], .14 + .08 * R(), .034, C, ao, bq(1), R(), fS + .1 * h1(sd * 3.7 + i * 1.3 + sg)); }
  // needles and clusters directly on the main branch (sides and underside), so it is not a bare beam from below
  { const um = [.3, .42, .54, .66, .78, .9, 1]; frond(G, um.map(u => P(at(u), 0, -tkf(u) * .3)), .042, mul3(mix3(C.dark, C.spruce, .5), aoU(.4)), mix3(C.spruce, C.light, .5), h1(sd * 3.3), q => bendAt(lerp(.3, 1, q)), yMin, { tip: 0, wk: q => .8 + .2 * q, vert: false });   // horizontal strip only: a vertical one would make a dotted "zipper" on a lit branch
    for (let i = 0, nU = round(len * (fine ? 9 : 5.5)); i < nU; i++) { const u = .1 + .84 * (i + R()) / nU, sg = i % 2 ? 1 : -1, g = az + sg * (.45 + 1.1 * R()), dn = .5 + .7 * R();
      sprig(G, P(at(u), sg * .015, -tkf(u) * .3 - .01), [cos(g) * cos(dn), -sin(dn), sin(g) * cos(dn)], (.12 + .14 * R()) * (1 - .3 * u), .03 + .012 * R(), C, aoU(u), bendAt(u), R(), flo(u) + .14 * R()); } }
  // branch tip: three clusters in a fan
  const pe = at(1), tp = P(pe, 0, 0), dt = .08 * len; tp[0] += ca * cos(pe.t) * dt; tp[1] += sin(pe.t) * dt - .02 * len; tp[2] += sa * cos(pe.t) * dt;
  { const b = P(at(.97), 0, -tkf(1) * .3), dv = [tp[0] - b[0], tp[1] - b[1], tp[2] - b[2]], dl = hypot(...dv) || 1;
    sprig(G, b, dv.map(v => v / dl), dl, .038, C, 1, bendAt(1), .2, yMin); for (const s2 of [-1, 1]) { const g = az + s2 * .6; sprig(G, b, [cos(g) * .9, -.42, sin(g) * .9], dl * .8, .034, C, 1, bendAt(1), R(), yMin + .07 * h1(sd * 9.1 + s2)); } }
  // snow pillow: edge cut into clumps; the clumps overhang the needle edge and their rim hangs below the branch plane (from below and the side a rounded overhang with its own shadow is visible), notches between them with clusters sticking out
  if (sn > .05 && S) { const uE = clamp(.56 + .32 * sn, .5, .9), sk = min(sn, 1.25), NS = fine ? 32 : 16, np = fine ? 25 : 15, PM = 2.05, TK = PM - PI / 2, sr = [], pL = R() * TAU, pR = R() * TAU, lam = .58 + .22 * R(), lof = u => flo(u) - .02; let cl = 0;
    for (let k = 0; k <= NS; k++) { const v = lerp(.03, .995, k / NS), u = v * uE, p = at(u), ul = u * len, e = v < .6 ? 1 : pow(max(0, 1 - pow((v - .6) / .4, 2)), .5), lob = 1 + .14 * sin(ul * 4.9 + p3) + .07 * sin(ul * 10.7 + p1), nk = sst(.12, .3, v);
      const We = outl(u), T = sth * sk * (.95 - .3 * u) * lob * (.3 + .7 * pow(e, .8)) * (.5 + .5 * sst(0, .1, v)), cs = .08 * We * sin(ul * 2.9 + p1) * e, sh = (1 - aoU(u)) * 1.6, rm = room(u), ring = []; S.bend = bendAt(u); cl = cs;   // rm: spot above the roof floor (at the floor the rim does not hang, otherwise the floor would cut it flat)
      for (let i = 0; i < np; i++) { const ph = lerp(-PM, PM, i / (np - 1)), aph = abs(ph), tuck = aph > PI / 2 + .01, sp = sin(ph), sc = .5 + .5 * cos(TAU * ul / lam + (sp > 0 ? pR : pL)), ws = We * (.92 + nk * (.2 * (1 - sc) - .24 * sc)) * e;   // sc = 1 in the notch between clumps, 0 at the middle of a clump
        const s = cs + ws * sp, hT = T * (1 - .3 * sc * pow(abs(sp), 1.5)) * (tuck ? .26 * (1 - (aph - PI / 2) / TK) : .26 + .74 * pow(max(0, cos(ph)), .62)), hg = nk * (1 - sc) * e * min(.09, .03 + .2 * T) * sst(1.0, PI / 2 + .2, aph) * sst(0, .2, rm);
        ring.push(S.v(...PS(p, s, .02 + hT, -dip(s, u) - hg, .08, -.02), SHK(tuck ? .55 + .4 * (aph - PI / 2) / TK : max(sh, .5 * pow(abs(sp), 4), .4 * sc * sp * sp)), ul, s / w)); }
      { const wb = We * .5 * e, ah = (.025 + .1 * T) * e;   // underside of the pillow: soft vault over the branch (not a flat slab), in shade
        for (const [f, hk] of [[1, .45], [0, 1], [-1, .45]]) ring.push(S.v(...PS(p, cs + f * wb, .012 + ah * hk, -dip(cs + f * wb, u) * .5, .08, -.02), SHK(1), ul, f * .5)); }
      sr.push(ring); }
    S.sweep(sr, true);
    const pn = at(uE), nz = P(pn, cl, tkf(uE) * .2 + .03, 0, lof(uE)), d = .035 * len; nz[0] += ca * cos(pn.t) * d; nz[1] += sin(pn.t) * d; nz[2] += sa * cos(pn.t) * d; S.bend = bendAt(uE); S.fan(sr[sr.length - 1], S.v(nz[0], nz[1], nz[2], SHK(.3), uE * len, 0), true);
    const nb = 2 + (R() < .5 ? 1 : 0), s0 = R() < .5 ? 1 : -1;                                                               // clumps on top near the pillow edge
    for (let b = 0; b < nb; b++) { const u = (.2 + .62 * (b + R() * .8) / nb) * uE, p = at(u), sg = b % 2 ? s0 : -s0, We = outl(u), r = clamp(We * (.26 + .14 * R()), .13, .38), s = sg * We * (.52 + .2 * R()), c = PS(p, s, .03 + sth * sk * .2, -dip(s, u), .08, -.02), sh = (1 - aoU(u)) * 1.6; S.bend = bendAt(u);
      blob(S, c, [r * 1.15, r * .6, r], fine ? 26 : 18, fine ? 12 : 8, { lat0: -.45, ph: sd + b * 2.3, lump: .08, tuck: true, col: (sl, lon, tk) => SHK(tk ? .7 : lerp(.38, sh, sst(-.45, .3, sl))) }); }   // clump base only slightly darker: the clump grows out of the pillow, it is not a stone placed on top
    const nh = fine ? 4 : 2 + (R() < .5 ? 1 : 0);                                                                             // clumps hanging over the edge (fully round, underside in shade): this is the snow visible from under the tree
    for (let b = 0; b < nh; b++) { const u = (.24 + .66 * (b + R() * .7) / nh) * uE, p = at(u), sg = (b + (s0 > 0 ? 1 : 0)) % 2 ? 1 : -1, We = outl(u), r = clamp(We * (.16 + .1 * R()), .07, .19), s = sg * We * (.9 + .2 * R()), c = P(p, s, .01, -dip(s, u) - r * .25, lof(u) + r * (1 + .5 * h1(sd * 7.3 + b))), sh = (1 - aoU(u)) * 1.6; S.bend = bendAt(u);
      blob(S, c, [r * (1.05 + .3 * R()), r * .9, r], fine ? 24 : 16, fine ? 12 : 8, { ph: sd + b * 3.7, lump: .08, flat: .9, col: sl => SHK(lerp(.85, sh, sst(-.7, .45, sl))) }); } }
  return tp;
}

// ── SPRUCE: the recipe (tier heights, lobes = branches) is shared by all levels of detail ──
// o: snow, forest (forest spruce: slim 4–5 : 1, crown from 35–50 % of the height, bare trunk), slim 0–1 (narrower free-standing tree), lowY, reach, tiers, roof + rich (tree over the sniper's post), q (hero quality 0 | 1)
function spruceSpec(h, seed, o = {}) {
  const R = rng(seed * 7919 + 13), snow = o.snow ?? 1, F = !!o.forest, slim = o.slim ?? 0;
  const y0 = o.lowY ?? h * (F ? .35 + .15 * R() : .09 + .05 * R()), y1 = h - clamp(.07 * h, .35, .9) - .1 * R(), reach = o.reach ?? h * (F ? .085 + .025 * R() : lerp(.165, .115, slim) + .035 * R());
  const n = o.tiers || clamp(round(2.6 + (y1 - y0) * 1.1 + (R() - .5) * 1.2), 6, 14), rb = (.05 + h * .0175) * (o.rbK ?? 1), la = R() * TAU, lean = (.008 + .022 * R()) * h, w0 = R() * TAU, w1 = R() * TAU, gap = (y1 - y0) / n, skip = F ? .15 : .08;
  const trunk = y => { const v = clamp(y / h), k = v * v * lean, w = sin(v * 5 + w0) * .012 * h * v * (1 - v) * 2; return [cos(la) * k + cos(w1) * w, sin(la) * k + sin(w1) * w, rb * (1 - .9 * pow(v, .85)) + rb * .45 * exp(-max(y, 0) / .22)]; };
  const tiers = []; let ph = R() * TAU;
  for (let i = 0; i < n; i++) { const v = i / (n - 1), roof = o.roof && i < 2, y = y0 + (y1 - y0) * (1 - pow(1 - v, 1.25)) + (i > 0 && i < n - 1 && !o.roof ? (R() - .5) * .5 * gap * (1 - .6 * v) : 0);   // tiers get denser toward the top
    const len = ((reach - .1) * pow(1 - v, .74) + .3) * (roof || i === 0 ? 1 : .88 + .26 * R()), nf = clamp(round(lerp(7.6, 4.6, v) + (R() - .5) * 1.2), 4, 8), lobes = []; ph += 2.4 + R();
    for (let j = 0; j < nf; j++) { const r = [R(), R(), R(), R(), R(), R(), R(), R()]; if (!roof && i > 0 && i < n - 1 && r[0] < skip) continue; const slid = r[4] < .1 && !roof;
      lobes.push({ az: ((ph + (j + (r[1] - .5) * .4) * TAU / nf) % TAU + TAU) % TAU, len: len * (roof ? .93 + .1 * r[2] : .82 + .34 * r[2]), hw: PI / nf * (1.02 + .34 * r[7]), dy: (r[3] - .5) * .24 * gap, sn: slid ? .35 : .85 + .35 * r[4], sd: r[5] * 100, da: (r[6] - .5) * .18, dd: (r[0] - .5) * (roof ? .1 : .34), amp: .7 + .5 * r[2] }); }
    const T = { v, y, len, nf, lobes, a0: lerp(F ? .02 : .1, .28, pow(v, 1.4)), droop: lerp(F ? 1.15 : .9, .55, v) * (.5 + .5 * min(snow, 1.1)), curl: lerp(.34, .25, v), sth: .15 + .3 * len / (reach + .2), th: .06 + .03 * len, hang: .08 + .09 * len };
    if (o.roof && i === 0) Object.assign(T, { a0: .36, droop: .6, curl: .3, hang: .08 }); if (o.roof && i === 1) Object.assign(T, { a0: .12, droop: .52, curl: .4, hang: .16 });   // roof over the sniper: the lowest branches almost horizontal, needle underside ≥ 0.6 m above the snow
    tiers.push(T); }
  tiers.forEach((T, i) => { T.shadeR = tiers[i + 1] ? tiers[i + 1].len * .85 : 0; });
  return { h, seed, n, y0, y1, reach, rb, trunk, tiers, snow, roof: !!o.roof, rich: o.rich || 0, q: o.q ?? 1, forest: F };
}
// top: with a cap it is a rounded cone of snow settling on the highest tiers (no bare pole); the green tip ends under the snow and shares an axis with the cap (tilted with the trunk).
// Free-standing tree (hero): 70 % of trees have a cap, 0.8–1.15 m tall. Forest tree: half have a cap, lower (0.45–0.85 m) and of varying width and tilt, so the forest does not look like a row of identical white candles.
// Without a cap a thin green tip with two clumps. Some trees have a second clump at the cap base, some a bent top.
function spruceTop(C, sp, G, S, sides) {
  const { h, trunk, snow, seed } = sp, R = rng(seed * 31 + 7), tn = sp.tiers, t3 = tn[max(0, tn.length - 3)], t2 = tn[max(0, tn.length - 2)], kind = R(), pa = R() * TAU, lp = R() * TAU, hi = sides > 7, nr = hi ? 10 : 5;
  const wood = sp.forest || sp.q === 0, r1 = R(), r2 = R(), r3 = R(), cap = snow > .05 && S && kind > (wood ? .66 : .3), yb = cap ? max(t2.y + .04, h - (wood ? .3 + .35 * r1 : .8 + .35 * r1)) : h - clamp(h * .06, .3, .7), ct = h - yb, bn = (kind > .8 ? .3 : .04 + .14 * r2) * ct;
  const ax = y => { const t = trunk(min(y, h)), k = clamp((y - yb) / ct), b = bn * k * k; return [t[0] + cos(pa) * b, t[1] + sin(pa) * b]; };
  const gt = cap ? h - .06 : h + .12, rows = [[.3 * t3.len, t3.y - .1], [.26 * t2.len + .02, t2.y - .05], [.05 + .0012 * h, sp.y1 + .06], [.03, h - .12], [.01, gt]].filter((r, i, a) => i === 0 || r[1] > a[i - 1][1]);
  G.bend = 0; if (S) S.bend = 0; G.mat = M_NEEDLE; lathe(G, 0, 0, rows.map((r, i) => [r[0], r[1], i < 2 ? mul3(C.spruce, .8) : r[1] > h - .2 ? C.light : C.spruce]), max(4, sides - 5), { off: i => ax(rows[i][1]) });
  if (cap) { const cr = clamp(.5 * t2.len, .18, .5) * (wood ? .72 + .4 * r3 : .9 + .2 * r3), rw = [[cr * .72, yb - .06, SHK(.9)]];
    for (let i = 0; i < nr; i++) { const v = i / (nr - 1); rw.push([cr * (v < .1 ? lerp(1, 1.06, v / .1) : 1.06 * pow(1 - (v - .1) / .9, .65) * (1 + .14 * sin(v * 9 + lp))) + .015, yb + ct * 1.02 * v, SHK(v < .08 ? .5 : 0)]); }
    lathe(S, 0, 0, rw, sides, { lump: (a, i) => 1 + (i < nr ? .12 : 0) * sin(a * TAU * 3 + lp + i * .8), off: i => ax(rw[i][1]), capTop: .012 });
    if (kind < .55) { const a2 = R() * TAU, b = ax(yb); blob(S, [b[0] + cos(a2) * cr * .8, yb + .04, b[1] + sin(a2) * cr * .8], [cr * .75, cr * .6, cr * .75], hi ? 8 : 5, 3, { lat0: -.4, ph: lp, lump: .12, tuck: hi, col: (sl, lon, tk) => SHK(tk ? .9 : sl < .1 ? .4 : 0) }); } }
  else if (snow > .05 && S) for (let i = 0; i < 2; i++) { const yy = h - ct * (.8 - .5 * i), b = ax(yy), r = ct * (.24 - .08 * i); blob(S, [b[0], yy, b[1]], [r, r * .7, r], hi ? 8 : 5, 3, { lat0: -.5, ph: lp + i, lump: .15, col: sl => SHK(sl < 0 ? .7 : 0) }); }
  return lp;
}
function spruceHero(C, sp) {
  const G = new Geo(), S = new Geo(), { h, trunk, tiers, rb, snow, seed, q: Q0 } = sp, tips = [], R = rng(seed * 53 + 1), RT = sp.rich > 0, NT = RT ? 30 : Q0 ? 16 : 10, rp = R() * TAU, cs = Q0 ? 8 : 6, nrb = RT ? 5 : 7, kb = RT ? 2.3 : 1.3;
  G.mat = M_BARK; const tp = [], tr = []; for (let j = 0; j <= NT; j++) { const y = -.5 + (sp.y1 + .5) * pow(j / NT, RT ? 1.6 : 1.3), t = trunk(y); tp.push([t[0], y, t[1]]); tr.push(t[2]); }
  G.mat = RT ? M_SCALE : M_BARK; if (RT) G.tube(tp, tr, 24, (s, a, k) => mul3(mix3(C.barkDark, C.bark, clamp(.15 + 1.5 * fbm(a * 9 + seed, tp[k][1] * 1.3 + rp, 3) - .3)), kb * (.72 + .28 * sst(0, .7, tp[k][1])) * (.9 + .2 * h1(k * 3.7 + floor(a * 12) * 1.7 + seed))),   // tree up close: rounded trunk with soft waviness and root flares at the ground; the bark plates and their relief are drawn by the shader
    { cap: 0, rib: (a, k) => 1 + .035 * sin(a * TAU * nrb + k * .3 + rp) + .02 * sin(a * TAU * 3 - k * .5 + rp) + .16 * pow(sin(a * TAU * 2.5 + rp) * .5 + .5, 2) * (1 - sst(.05, .7, tp[k][1])) });
  else if (!Q0) { G.mat = M_SCALE; G.tube(tp, tr, 12, (s, a, k) => mul3(mix3(C.barkDark, C.bark, clamp(.15 + 1.4 * fbm(cos(a * TAU) * 1.3 + seed, sin(a * TAU) * 1.3 + tp[k][1] * 1.1 + rp, 2))), 2.1 * (.68 + .32 * sst(0, .7, tp[k][1]))),   // forest tree up close: rounded trunk (12 sides) with scaly bark from the shader and root flares
    { cap: 0, rib: (a, k) => 1 + .03 * sin(a * TAU * 5 + k * .4 + rp) + .14 * pow(sin(a * TAU * 2.5 + rp) * .5 + .5, 2) * (1 - sst(.05, .7, tp[k][1])) }); }
  else G.tube(tp, tr, 14, (s, a, k) => mul3(mix3(C.barkDark, C.bark, .2 + .8 * h1(k * 3.7 + floor(a * nrb) * 1.7 + seed)), kb * (.55 + .4 * sst(0, .6, tp[k][1])) * (.74 + .4 * (sin(a * TAU * nrb + k * .8 + rp) * .5 + .5))),
    { cap: 0, rib: (a, k) => 1 + (.1 * sin(a * TAU * nrb + k * .8 + rp) + .05 * sin(a * TAU * 3 - k * .5 + rp)) * (1 - .6 * clamp(tp[k][1] / h * 1.6)) });   // bark ribs in the geometry
  if (RT) for (let i = 0, nd = sp.roof ? 14 : 9; i < nd; i++) { const y = .42 + 3.0 * (i + R()) / nd, t = trunk(y), az = R() * TAU, l = .3 + .6 * R(), e = -.3 + .5 * R(), ct = mul3(mix3(mix3(C.barkDark, C.twig, .6), FROST, .08 * R()), 1.25 + .3 * R());   // dry lower twigs on the trunk (thin, branching, no needles, gray with lichen)
    const kx = (R() - .5) * .16 * l, ky = (R() - .5) * .1 * l, pts = [0, .28, .55, .8, 1].map((u, j) => [t[0] + cos(az) * (t[2] * .7 + l * u) - sin(az) * kx * (j % 2), y + sin(e) * l * u - .16 * l * u * u + ky * (j % 2), t[1] + sin(az) * (t[2] * .7 + l * u) + cos(az) * kx * (j % 2)]); G.mat = M_PLAIN; G.bend = 0; G.tube(pts, q => lerp(.021, .005, q), 5, ct, { cap: 1 });
    if (snow > .05) { const r = .026 + .022 * h1(i * 7.1 + seed), f = .1 + .25 * h1(i * 3.3 + seed); S.bend = 0; blob(S, [lerp(pts[0][0], pts[1][0], f) + cos(az) * t[2] * .3, lerp(pts[0][1], pts[1][1], f) + r * .55, lerp(pts[0][2], pts[1][2], f) + sin(az) * t[2] * .3], [r * 1.5, r, r * 1.5], 10, 5, { lat0: -.6, ph: i * 1.7, lump: .14, col: sl => SHK(sl < -.1 ? .6 : .05) }); }   // snow clump in the twig axil
    for (let f = 0, nf = 1 + (R() < .7 ? 1 : 0) + (R() < .3 ? 1 : 0); f < nf; f++) { const b = pts[1 + f], a2 = az + (R() < .5 ? 1 : -1) * (.5 + .5 * R()), l2 = l * (.3 + .3 * R()), e2 = -.4 + .6 * R(); G.tube([0, .5, 1].map(u => [b[0] + cos(a2) * l2 * u, b[1] + sin(e2) * l2 * u - .05 * u * u, b[2] + sin(a2) * l2 * u]), q => lerp(.009, .003, q), 3, ct, { cap: 1 }); }
 }
  tiers.forEach((T, i) => { const t = trunk(T.y), rich = i < sp.rich, low = i < 2;
    for (const l of T.lobes) { const lq = rich ? 2 : (Q0 || low) && l.len > 1.1 ? 1 : 0, w = min(.46 * l.len, .72 * l.hw * l.len);
      const e = rich ? bough(G, S, { x: t[0], y: T.y + l.dy, z: t[1], az: l.az, len: l.len, w, a0: T.a0 + l.da, droop: max(.08, T.droop + l.dd), curl: T.curl, th: T.th, sn: snow * l.sn, sth: T.sth, sd: l.sd, C, shadeU: T.shadeR / l.len, amp: l.amp,
        dens: sp.roof && i < 2 ? 1 : lerp(.62, .42, T.v), yMin: sp.roof && i < 3 ? sp.y0 + .04 : -1e9, dipK: sp.roof && i === 0 ? .55 : i === 1 ? .9 : 1 })   // tree over the sniper's post: real branches with twigs and clusters (camera up close and from below)
        : limb(G, S, { x: t[0], y: T.y + l.dy, z: t[1], az: l.az, len: l.len, w, a0: T.a0 + l.da, droop: max(.08, T.droop + l.dd), curl: T.curl, th: T.th, hang: T.hang, sn: snow * l.sn, sth: T.sth, sd: l.sd, q: lq, C, shadeU: T.shadeR / l.len, amp: l.amp,
        fingers: 0, comb: false, twig: low && l.len > 1.3, lump: lq > 0 && l.sd > 45, fdrop: sp.roof && low ? .12 : .55, fmax: sp.roof && low ? .55 : .75 });   // roof over the sniper: fans do not hang below the branch (the hero lies under the tree)
      if (i === 0) tips.push(new THREE.Vector3(e[0], e[1], e[2])); }
    const sm = spine(T.len, T.a0, T.droop, T.curl, 4)[2];
    if (!rich) { G.mat = M_NEEDLE; G.bend = 0; const cd = mul3(C.dark, .6), rc = sm.r * 1.05, yr = T.y + sm.yy - T.th * .6;   // tier core: dark cone under the branches hides the trunk between tiers (not on the tree over the sniper's post: light shines through between the branches)
      lathe(G, t[0], t[1], [[t[2] * .8, yr - .1 - .12 * T.len, cd], [rc * .62, yr - .06 - .05 * T.len, cd], [rc, yr, mul3(C.spruce, .8)], [rc * .5, T.y + max(sm.yy, 0) * .6 - T.th * .3, cd], [t[2] * .9, T.y + T.th * .5, cd]], cs, { rot: i * 1.3, lump: a => 1 + .12 * sin(a * TAU * 3 + i) }); }
    if (snow > .05 && rich && i >= 3) { const rc = min(T.len * .3, .5); S.bend = 0; blob(S, [t[0], T.y + T.th * .3, t[1]], [rc, T.sth * min(snow, 1.1) * .55 + .05, rc], 9, 4, { lat0: -.15, ph: i * 2.1 + seed, lump: .14, col: sl => SHK(.55 + .3 * (1 - sl)) }); }
    if (snow > .05 && !rich) { const rc = min(T.len * .42, T.shadeR ? T.shadeR * 1.05 : T.len * .42); S.bend = 0;   // snow collar at the trunk (in the shade of the higher tier); not on the tree over the sniper's post (from below it would be a dome)
      blob(S, [t[0], T.y + T.th * .4, t[1]], [rc, T.sth * min(snow, 1.1) * .7 + .05, rc], cs, 3, { lat0: -.15, ph: i * 2.1 + seed, lump: .14, col: sl => SHK(.55 + .3 * (1 - sl)) }); } });
  if (!sp.rich) { const ya = tiers[0].y - .12, pts = [], rr = [], cd = mul3(mix3(C.dark, C.spruce, .3), .75);   // sleeve of dark needles around the trunk in the crown of a forest tree: no bare pole between tiers
    for (let j = 0; j <= 7; j++) { const yy = lerp(ya, sp.y1 - .05, j / 7), t = trunk(yy), v = clamp((yy - sp.y0) / (sp.y1 - sp.y0)); pts.push([t[0], yy, t[1]]); rr.push(t[2] + .05 + .1 * sp.reach * pow(1 - v, .8) * (j ? 1 : .35)); }
    G.mat = M_NEEDLE; G.bend = 0; G.tube(pts, rr, cs, (s, a) => mul3(cd, .85 + .4 * h1(a * 7 + seed)), { cap: 0 }); }
  if (sp.y0 > 1.7) for (let i = 0; i < 5; i++) { const y = .8 + (sp.y0 - 1) * R(), t = trunk(y), az = R() * TAU, l = .25 + .45 * R(), e = -.2 + .5 * R(); G.mat = M_PLAIN; G.bend = 0;
    G.tube([0, .5, 1].map(u => [t[0] + cos(az) * (t[2] * .6 + l * u), y + sin(e) * l * u - .05 * u * u, t[1] + sin(az) * (t[2] * .6 + l * u)]), q => lerp(.028, .012, q), 4, mul3(C.barkDark, .9), { cap: .4 }); }   // dry stubs on the bare trunk of a forest spruce
  if (snow > .05 && RT) { const wa = R() * TAU, NQ = 12; S.bend = 0;   // tree up close: snow blown into the bark on the windward side = many small irregular clumps (outline broken by noise, edge fades into the bark), not white leaflets
    for (let i = 0, np = sp.roof ? 34 : 18; i < np; i++) { const wind = i % 5 < 4, y0 = .2 + 3.0 * pow(R(), 1.5), a0 = wind ? wa + (R() - .5) * (1.1 + .5 * y0) : R() * TAU, hw = (.026 + .05 * R() * R()) * (wind ? 1 : .7), hh = hw * (.75 + .9 * R()), tk = .012 + .55 * hw * R(), ph = R() * TAU, rows = [];
      for (let k = 0; k <= NQ; k++) { const v = (2 * k / NQ - 1) * 1.25, row = [];
        for (let j = 0; j <= NQ; j++) { const u = (2 * j / NQ - 1) * 1.25, th = atan2(v, u), e = 1 - (u * u + v * v) * (1 + .3 * sin(th * 3 + ph) + .15 * sin(th * 5 - ph)) - 1.5 * (fbm(u * 1.9 + ph * 7, v * 1.9 + ph * 3, 2) - .5), yy = y0 + v * hh, t = trunk(yy), a = a0 + u * hw / t[2], d = t[2] - .004 + tk * (e > 0 ? pow(e, .7) : 1.4 * max(e, -1));   // past the edge the patch flows smoothly under the bark
          row.push(S.v(t[0] + cos(a) * d, yy, t[1] + sin(a) * d, SHK(lerp(.55, .05, clamp(e * 1.5)) + (v < 0 ? -.25 * v : 0)), u, v)); }
        rows.push(row); }
      S.sweep(rows, false, true); } }
  else if (snow > .05 && Q0 && sp.y0 > .7) { const wa = R() * TAU, yt = min(sp.y0 * .85, 4.5), sr = [];   // snow blown onto the windward side of the trunk (in patches)
    for (let k = 0; k <= 8; k++) { const y = .22 + (yt - .22) * k / 8, t = trunk(y), tk = .05 * clamp(2.6 * fbm(y * 2.6 + seed, 3.1) - .9) * min(1, 4 * (k / 8) * (1 - k / 8) + .25), ring = [];
      for (let j = 0; j < 5; j++) { const a = wa + (j / 4 - .5) * 1.15, d = j === 0 || j === 4 || tk < .004 ? -.03 : tk * (j === 2 ? 1 : .72); ring.push(S.v(t[0] + cos(a) * (t[2] * 1.12 + d), y, t[1] + sin(a) * (t[2] * 1.12 + d), SHK(j === 2 ? .05 : .4), a, y)); }
      sr.push(ring); }
    S.bend = 0; S.sweep(sr, false, true); }
  const lp = spruceTop(C, sp, G, S, Q0 ? 11 : 7);
  // snow mound at the base: shallow edge blends into the ground, the outer ring goes underground (hides the contact even on a slope)
  if (snow > .05) { const k = sp.roof ? .62 : clamp(.5 + sp.reach * .16, .55, .8); S.bend = 0;
    lathe(S, 0, 0, [[rb + 2.5 * k, -.5, WHITE], [rb + 1.95 * k, -.06, WHITE], [rb + 1.4 * k, .02, WHITE], [rb + .95 * k, .09, WHITE], [rb + .55 * k, .17, SHK(.25)], [rb + .22, .25, SHK(.6)], [rb * .7, .3, SHK(.8)]], Q0 ? 20 : 12,
      { lump: (a, i) => 1 + (.13 * sin(a * TAU * 3 + lp) + .07 * sin(a * TAU * 5 + i)) * (i < 5 ? 1 : .4) }); }
  return { G, S, tips };
}
// mid level: tier = one lobed shelf (one sample per half lobe) with at most 6 lobes from the same recipe
function spruceMid(C, sp) {
  const G = new Geo(), S = new Geo(), { h, trunk, tiers, snow } = sp;
  G.mat = M_BARK; const ys = [-.4, h * .28, h * .6, h * .96]; G.tube(ys.map(y => { const t = trunk(y); return [t[0], y, t[1]]; }), ys.map(y => trunk(y)[2]), 5, (s, a) => mul3(mix3(C.barkDark, C.bark, .3 + .5 * h1(a * 9)), .8), { cap: 0 });
  tiers.forEach((T, i) => { const t = trunk(T.y), src = T.lobes.slice().sort((a, b) => a.az - b.az), nl = min(src.length, T.len > 1 ? 6 : 5), lobes = [];
    for (let j = 0; j < nl; j++) { const l = src[floor(j * src.length / nl)]; if (l && !lobes.includes(l)) lobes.push({ ...l, hw: PI / nl * 1.18, len: l.len * .85 }); }   // the shelf has tips beyond the branch end: with .85 the width of the mid tree comes out the same as the near one
    shelf(G, S, { cx: t[0], cz: t[1], y0: T.y, rt: t[2], lobes, a0: T.a0, droop: T.droop, curl: T.curl, sth: T.sth * 1.5 * (.5 + .5 * min(snow, 1.1)), snow, th: T.th, hang: T.hang, shadeR: T.shadeR, M: 1, low: true, C, zigK: 0 }); });
  { const pts = [], rr = []; for (let j = 0; j <= 3; j++) { const yy = lerp(tiers[0].y - .1, sp.y1 - .05, j / 3), t = trunk(yy), v = clamp((yy - sp.y0) / (sp.y1 - sp.y0)); pts.push([t[0], yy, t[1]]); rr.push(t[2] + .05 + .1 * sp.reach * pow(1 - v, .8) * (j ? 1 : .35)); }
    G.mat = M_NEEDLE; G.bend = 0; G.tube(pts, rr, 5, mul3(C.dark, .6), { cap: 0 }); }   // sleeve of dark needles around the trunk in the crown
  spruceTop(C, sp, G, S, 6);
  return { G, S, tips: [] };
}
// far: 4–6 cones with a jagged drooping edge: snow on top from the shared material (tone as the mid level), under it a narrow dark green rim and a dark tier underside (baked colors);
// some trees have a green tip instead of a white one. A forest spruce has a three-sided trunk under the high crown. Up to ≈ 125 triangles.
function spruceFar(C, sp) {
  const G = new Geo(), { h, tiers, snow, seed, y0, trunk } = sp, n = tiers.length, nc = clamp(round(n * .5), 4, 6), sides = 5, S = snow > .05 ? new Geo() : null, R = rng(seed * 71 + 3), bare = R() < .35;
  const cG = C.spruce, cE = mix3(C.spruce, C.light, .4), cU = mul3(C.dark, .7);
  if (y0 > 1.5) { G.mat = M_PLAIN; const t0 = trunk(0), t1 = trunk(y0 + 1); G.tube([[t0[0], -.4, t0[1]], [t1[0], y0 + 1, t1[1]]], [t0[2] * 1.1, t1[2] * 1.1], 3, mul3(C.barkDark, .9), { cap: 0 }); }
  const yr = c => { const T = tiers[min(n - 1, floor(c * n / nc))]; return T.y - T.len * .42; };
  for (let c = 0; c < nc; c++) { const T0 = tiers[floor(c * n / nc)], top = c === nc - 1, yb = yr(c), ya = top ? h + (bare ? -.3 : .12) : lerp(yb, yr(c + 1), 1.4), rim = T0.len * (.92 + .16 * R()), rot = c * 1.3 + seed + R() * 2, ax = trunk(yb);
    const ring = (T, r, y, col, mat, jag) => { const out = []; T.mat = mat; for (let j = 0; j < sides; j++) { const a = j / sides * TAU + rot, k = 1 + jag * ((j % 2 ? .2 : -.2) + .16 * (h1(seed + c * 5 + j * 3.1) - .5)); out.push(T.v(ax[0] + cos(a) * r * k, y - (k - 1) * r * .7, ax[1] + sin(a) * r * k, col, 0, 0)); } return out; };
    const wf = clamp(.54 + .3 * clamp(snow), .5, .86), ym = lerp(ya, yb, wf) + .08 * rim, m2 = ring(G, rim * (wf + .02), ym - .05, cG, M_PLAIN, .6), r1 = ring(G, rim, yb, cE, M_PLAIN, 1);
    if (S) S.fan(ring(S, rim * wf, ym, SHK(.2), 0, .6), S.v(ax[0], ya, ax[1], WHITE, 0, 0), true, true); else { const m1 = ring(G, rim * wf, ym, cG, M_PLAIN, .6); G.fan(m1, G.v(ax[0], ya, ax[1], cG, 0, 0), true, true); }
    G.mat = M_PLAIN; G.sweep([r1, m2], true, true);
    G.fan(ring(G, rim * .96, yb + .01, mix3(cU, C.spruce, .4), M_PLAIN, 1), G.v(ax[0], yb - rim * .18, ax[1], cU, 0, 0), true); }
  if (bare) { const t = trunk(h), sp3 = []; G.mat = M_PLAIN; for (let j = 0; j < 3; j++) sp3.push(G.v(t[0] + cos(j * 2.1 + seed) * .16, h - .75, t[1] + sin(j * 2.1 + seed) * .16, cG, 0, 0)); G.fan(sp3, G.v(t[0], h + .3, t[1], cE, 0, 0), true, true); }
  return { G, S, tips: [] };
}

// bristly needle tuft (pine up close): n short three-sided pyramids spread over an ellipsoid (center c, radii rad), tip outward and slightly up; from a dark root to a light tip. yCut = above this direction height (−1…1) there are no pyramids (snow sits there).
function spikes(G, c, rad, n, L, wr, c0, c1, R, yCut = 2) {
  G.mat = M_NEEDLE; G.bend = 0;
  for (let i = 0; i < n; i++) { const yy = 1 - 2 * (i + .5) / n, rr = Math.sqrt(max(0, 1 - yy * yy)), a = i * 2.39996 + R() * .6; let dx = rr * cos(a), dy = yy + (R() - .5) * .25, dz = rr * sin(a); const l0 = hypot(dx, dy, dz) || 1; dx /= l0; dy /= l0; dz /= l0;
    const h1r = R(), h2r = R(), h3r = R(); if (dy > yCut) continue;
    const b = [c[0] + dx * rad[0] * .74, c[1] + dy * rad[1] * .74, c[2] + dz * rad[2] * .74]; let ex = dx + (h1r - .5) * .5, ey = dy + .28 + (h2r - .5) * .4, ez = dz + (h3r - .5) * .5; const el = hypot(ex, ey, ez) || 1; ex /= el; ey /= el; ez /= el;
    let ux = -ez, uz = ex; const ul = hypot(ux, uz) || 1; ux /= ul; uz /= ul; const vx = ey * uz, vy = ez * ux - ex * uz, vz = -ey * ux, ln = L * (.7 + .6 * h1r), w = wr * (.8 + .4 * h2r), sh = (.7 + .4 * (dy * .5 + .5)) * (.85 + .3 * h3r), ids = [];
    for (let k = 0; k < 3; k++) { const t = k * 2.0944 + h1r * 6, cs = cos(t) * w, sn = sin(t) * w; ids.push(G.v(b[0] + ux * cs + vx * sn, b[1] + vy * sn, b[2] + uz * cs + vz * sn, mul3(c0, sh), 0, 0)); }
    const ap = G.v(b[0] + ex * ln, b[1] + ey * ln, b[2] + ez * ln, mul3(c1, sh), ln, 0); G.tri(ids[0], ids[1], ap); G.tri(ids[1], ids[2], ap); G.tri(ids[2], ids[0], ap); }
}
// ── PINE: tall bare trunk (gray-brown plates below, orange bark above), crown of tufts with snow caps ──
function makePine(C, h, seed, snow, lod) {
  const G = new Geo(), S = new Geo(), R = rng(seed * 9173 + 5), rb = .07 + h * .0125, la = R() * TAU, bn = .035 * h, cy0 = h * (.6 + .06 * R());
  const ax = y => { const v = y / h; return [cos(la) * bn * v * v + sin(v * 4 + la) * .012 * h * v, sin(la) * bn * v * v + cos(v * 3.3 + la) * .012 * h * v]; };
  const sides = [10, 6, 4][lod], nst = [14, 6, 3][lod], tp = [], tr = [];
  for (let j = 0; j <= nst; j++) { const y = -.5 + (h * .93 + .5) * j / nst, v = clamp(y / h), a = ax(max(y, 0)); tp.push([a[0], y, a[1]]); tr.push(rb * (1 - .55 * pow(v, 1.1)) * (1 - .62 * sst(cy0 / h, .95, v)) + rb * .4 * exp(-max(y, 0) / .25)); }
  G.mat = lod === 2 ? M_PLAIN : M_BARK;
  G.tube(tp, tr, sides, (s, a, k) => { const v = clamp(tp[k][1] / h), o = sst(.06, .26, v); return mul3(mix3(mix3(C.barkDark, C.bark, .2 + .8 * h1(k * 2.3 + a * 13 + seed)), mix3(C.pine, C.pineLight, h1(k * 5.1 + a * 7)), o), .85 + .2 * o); }, { cap: 1 });
  if (lod === 0) for (let i = 0; i < 4; i++) { const y = h * (.24 + .3 * R()), a = ax(y), az = R() * TAU, l = .3 + .5 * R(), e = .1 + .5 * R(); G.mat = M_PLAIN;
    G.tube([0, .5, 1].map(u => [a[0] + cos(az) * l * u, y + sin(e) * l * u, a[1] + sin(az) * l * u]), s => lerp(.03, .018, s), 4, mul3(C.barkDark, .85), { cap: .3 }); }
  const clumps = [], nl = [8, 5, 2][lod];
  for (let i = 0; i < nl; i++) { const v = nl > 1 ? i / (nl - 1) : .5, y = lerp(cy0, h * .9, v) + (R() - .5) * .3, az = i * 2.4 + R() * .9, len = h * lerp(.22, .1, v) * (.8 + .4 * R()), el = lerp(.12, .7, v) + (R() - .5) * .2, c = ax(y), pts = [];
    for (let k = 0; k <= 4; k++) { const u = k / 4, e = el + .35 * u; pts.push([c[0] + cos(az) * len * u * cos(e), y + len * u * sin(e), c[1] + sin(az) * len * u * cos(e)]); }
    if (lod < 2) { G.mat = M_BARK; G.tube(pts, s => lerp(rb * .36, .035, s), lod ? 4 : 6, (s, a) => mul3(mix3(C.pine, C.barkDark, .25 + .3 * s), .8 + .2 * h1(a * 5 + i)), { cap: 0 }); }
    const cr = h * (.08 + .035 * R()) * lerp(1.15, .82, v); clumps.push({ p: pts[4], r: cr, ph: R() * TAU });
    if (lod < 2 && len > 1.7) clumps.push({ p: [pts[2][0], pts[2][1] + .25, pts[2][2]], r: h * (.058 + .02 * R()), ph: R() * TAU });
    if (lod === 0) for (let q = 0; q < 2; q++) { const a2 = az + (q ? 1 : -1) * (1.1 + .6 * R()), d = cr * (.75 + .3 * R()); clumps.push({ p: [pts[4][0] + cos(a2) * d, pts[4][1] + (R() - .6) * cr * .5, pts[4][2] + sin(a2) * d], r: cr * (.5 + .2 * R()), ph: R() * TAU, sat: true }); } }
  const at = ax(h * .94); clumps.push({ p: [at[0], h * .94, at[1]], r: h * .1, ph: R() * TAU });
  const nu = [12, 6, 5][lod], nv = [6, 3, 3][lod], cP1 = mul3(C.pineDark, 1.2), cP2 = mul3(mix3(C.pineGreen, C.light, .25), 1.5), tuft = (sl, lon, ph) => mul3(mix3(mul3(C.pineDark, 1.6), C.pineGreen, sst(-.6, .5, sl)), .85 + .3 * h1(lon * 3 + ph));
  clumps.forEach((cl, ci) => { const r = cl.r, R2 = rng(seed * 131 + ci * 17 + 3), nl2 = cl.sat ? 1 : [3, 2, 1][lod], c0 = [cl.p[0], cl.p[1] + r * .22, cl.p[2]];   // tuft = several rounded clumps; up close each is a bristly ball of short pyramids (needle bundles) on a dark core, with a rounded snow cap on top
    for (let q = 0; q < nl2; q++) { const a = q * 2.1 + cl.ph, d = q ? r * (.5 + .2 * R2()) : 0, rr = q ? r * (.52 + .16 * R2()) : r * (nl2 > 1 ? .8 : 1), c = [c0[0] + cos(a) * d, c0[1] + (q ? (R2() - .6) * r * .4 : r * .08), c0[2] + sin(a) * d], rad = lod ? [rr, rr * .7, rr * .95] : [rr, rr * .82, rr * .95];
      G.mat = lod === 2 ? M_PLAIN : M_TUFT; blob(G, c, lod ? rad : rad.map(v => v * .74), nu, nv, { ph: cl.ph + q, lump: .16, flat: .8, col: (sl, lon) => mul3(tuft(sl, lon, cl.ph + q), lod ? 1 : .6) });
      if (lod === 0) spikes(G, c, rad, clamp(round(125 * rr * rr), 70, 250), .17 + rr * .21, .04 + rr * .045, cP1, cP2, R2, snow > .05 ? .62 : 2);
      if (snow > .05 && (q === 0 || c[1] > c0[1])) { const tk = (.16 + .1 * h1(cl.ph + q)) * snow * min(1, rr / .7);
        if (lod === 0) { blob(S, [c[0], c[1] + rad[1] * .42, c[2]], [rad[0] * .8 + tk * .3, rad[1] * .42 + tk * 1.2, rad[2] * .78 + tk * .3], 16, 7, { lat0: -.3, ph: cl.ph + q, lump: .2, tuck: true, flat: .5, col: (sl, lon, t) => SHK(t ? .9 : lerp(.6, 0, sst(-.3, .35, sl))) });   // thick rounded cap with an overhang + a smaller clump beside it (lobed outline)
          const a3 = cl.ph * 3 + q, r3 = rad[0] * .45; blob(S, [c[0] + cos(a3) * rad[0] * .5, c[1] + rad[1] * .36, c[2] + sin(a3) * rad[2] * .5], [r3, r3 * .6 + tk * .6, r3], 12, 5, { lat0: -.3, ph: cl.ph + q + 2, lump: .16, tuck: true, flat: .5, col: (sl, lon, t) => SHK(t ? .9 : lerp(.6, 0, sst(-.3, .35, sl))) }); }
        else blob(S, [c[0], c[1] + rad[1] * .35, c[2]], [rad[0] * .9 + tk * .3, rad[1] * .62 + tk, rad[2] * .9 + tk * .3], nu, lod === 2 ? 2 : max(3, nv - 1), { lat0: .22, ph: cl.ph + q, lump: .13, tuck: lod < 2, col: (sl, lon, t) => SHK(t ? .9 : lerp(.55, 0, sst(.25, .75, sl))) }); } } });
  return { G, S, tips: clumps.map(c => new THREE.Vector3(c.p[0], c.p[1], c.p[2])) };
}

// ── Birch: white bark with dark marks and eyes near the branches, steep branches, fine branching outward and up, frost beads at the tips (no snow pillows) ──
function makeBirch(C, h, seed, snow, lod) {
  const G = new Geo(), S = lod < 2 ? new Geo() : null, R = rng(seed * 6131 + 3), rb = .045 + h * .0085, la = R() * TAU, ln = .05 * h, w0 = R() * TAU, frost = snow > .05 ? 1 : .4;
  const ax = y => { const v = clamp(y / h); return [cos(la) * ln * pow(v, 1.6) + sin(v * 6 + w0) * .01 * h * v, sin(la) * ln * pow(v, 1.6) + cos(v * 5 + w0) * .01 * h * v]; };
  const sides = [8, 5, 3][lod], nst = [12, 5, 2][lod], tp = [], tr = [], tw = s => mix3(C.twig, FROST, (.6 + .3 * s) * frost);
  for (let j = 0; j <= nst; j++) { const y = -.4 + (h * .92 + .4) * j / nst, a = ax(max(y, 0)), v = clamp(y / h); tp.push([a[0], y, a[1]]); tr.push(rb * (1 - .82 * v) + rb * .35 * exp(-max(y, 0) / .2) + .008); }
  G.mat = lod === 2 ? M_PLAIN : M_BIRK;
  G.tube(tp, tr, sides, (s, a, k) => { const v = clamp(tp[k][1] / h); return mix3(mix3(mul3(C.mark, 1.2), C.birch, sst(.01, .16, v + .06 * h1(a * 9 + k))), mix3(C.twig, FROST, .35), sst(.7, .95, v)); }, { cap: 1 });
  const nl = [13, 7, 5][lod], tips = [];
  for (let i = 0; i < nl; i++) { const v = i / (nl - 1), y = h * lerp(.3, .88, v) + (R() - .5) * .25, az = i * 2.4 + R(), len = h * lerp(.36, .15, v) * (.8 + .4 * R()), el = lerp(.7, 1.15, v) + (R() - .5) * .2, c = ax(y), pts = [], nk = lod ? 3 : 5;
    for (let k = 0; k <= nk; k++) { const u = k / nk, e = el - .28 + .5 * u, rr = len * (u - .12 * u * u); pts.push([c[0] + cos(az) * rr * cos(e), y + rr * sin(e), c[1] + sin(az) * rr * cos(e)]); }
    G.mat = M_PLAIN; G.tube(pts, s => lerp(rb * .36, .012, s), lod === 0 ? 5 : 3, s => lod === 2 ? mix3(C.twig, FROST, .25 + .45 * s) : mix3(mix3(C.birch, C.twig, sst(.05, .4, s)), FROST, (.2 + .45 * s) * frost), { cap: 1 });
    tips.push(new THREE.Vector3(pts[nk][0], pts[nk][1], pts[nk][2]));
    if (lod === 0) blob(G, [pts[0][0], pts[0][1] - .03, pts[0][2]], [rb * .55 + .02, rb * .4 + .015, rb * .55 + .02], 6, 3, { ph: i, lump: .1, col: () => mul3(C.mark, 1.1) });   // dark eye under a branch
    if (lod === 2) continue;
    const ns = lod ? 3 : 6;
    for (let q = 0; q < ns; q++) { const u = lerp(.3, 1, (q + R() * .6) / ns), k = min(nk - 1, floor(u * nk)), f = u * nk - k, b = [0, 1, 2].map(d => lerp(pts[k][d], pts[k + 1][d], f)), a2 = az + (q % 2 ? 1 : -1) * (.5 + .7 * R()), e2 = el - .35 - .3 * R(), l2 = len * (.46 - .2 * u) * (.8 + .4 * R()), sp = [];
      for (let m = 0; m <= 3; m++) { const uu = m / 3, e = e2 - .3 * uu * uu; sp.push([b[0] + cos(a2) * l2 * uu * cos(e), b[1] + l2 * uu * sin(e), b[2] + sin(a2) * l2 * uu * cos(e)]); }
      G.mat = M_PLAIN; G.tube(sp, s => lerp(.012, lod ? .007 : .005, s), 3, tw, { cap: lod ? 1 : 0 });
      if (lod === 0) for (let w = 0, nw = 4 + floor(R() * 2); w < nw; w++) { const uw = .2 + .8 * (w + R() * .5) / nw, kk = min(2, floor(uw * 3)), ff = uw * 3 - kk, s0 = [0, 1, 2].map(d => lerp(sp[kk][d], sp[kk + 1][d], ff));
        const a3 = a2 + (w % 2 ? 1 : -1) * (.4 + .8 * R()), e3 = .15 + .6 * R(), lw = .12 + .18 * R(), dx = cos(a3) * cos(e3) * lw, dz = sin(a3) * cos(e3) * lw, dy = sin(e3) * lw, e = [s0[0] + dx, s0[1] + dy - .1 * lw, s0[2] + dz];
        G.tube([s0, [s0[0] + dx * .55, s0[1] + dy * .62, s0[2] + dz * .55], e], s => lerp(.007, .004, s), 3, s => mix3(C.twig, FROST, (.75 + .2 * s) * frost), { cap: 0 });   // twigs 0.12–0.3 m outward and up with a slight arc
        if (snow > .05 && R() < .45) { const pr = .016 + .012 * R(); blob(S, [e[0], e[1] + pr * .3, e[2]], [pr, pr * .8, pr], 5, 2, { lat0: -.6, ph: w, lump: .1, col: sl => SHK(sl < 0 ? .5 : .1) }); } } }   // frost bead at the end
    if (lod === 0 && snow > .05 && R() < .6) blob(S, [pts[0][0] + cos(az) * .06, pts[0][1] + .07, pts[0][2] + sin(az) * .06], [.1, .07, .1], 8, 3, { lat0: -.3, ph: i, lump: .12, col: sl => SHK(sl < .2 ? .6 : 0) }); }
  return { G, S, tips };
}

// ── SAPLING almost entirely under snow: pointed cone of three tiers of rounded pillows. Each tier is a wreath of lobes that overhangs the lower one (shadow under the overhang), the top tier narrows to a tip;
//    under each wreath a row of short plump light-green twig ends sticks out obliquely downward. low = cheap shape for the forest (fewer sides, no ends). ──
const SAP_T = [[0, 1, .7], [.2, .935, .62], [.4, .83, .42], [.6, .69, .12], [.78, .53, 0], [.92, .36, 0], [1.02, .18, 0], [1.045, .03, .05], [1.0, -.1, .32], [.9, -.17, .72], [.75, -.17, .95]];   // tier profile: [fraction of radius (0 top under the higher wreath, 1 edge), height above the edge, shade]
const SAP_C = [[0, 1, 0], [.2, .988, 0], [.33, .955, 0], [.42, .89, 0], [.48, .79, 0], [.55, .65, 0], [.66, .5, 0], [.82, .34, 0], [.96, .18, .02], [1.035, .04, .06], [1.01, -.08, .32], [.91, -.17, .75], [.75, -.17, .95]];   // top tier: rounded tip → neck → wreath
function makeSapling(C, h, seed, snow, low = false) {
  const G = new Geo(), S = new Geo(), R = rng(seed * 4513 + 11), la = R() * TAU, lean = .07 * h * R(), sn = snow > .05, T = sn ? S : G, sides = low ? 12 : 48;
  const off = y => { const t = clamp(y / h); return [cos(la) * lean * t * t, sin(la) * lean * t * t]; }, r0 = h * (.34 + .05 * R()), RK = [1, .71 + .05 * R(), .44 + .05 * R()], YK = [.085, .33 + .03 * R(), .57 + .03 * R()];
  const cA = mul3(mix3(C.spruce, C.light, .5), 1.25), cB = mul3(mix3(C.tip, C.pineGreen, .7), 1.8); G.bend = 0; S.bend = 0; if (!sn) G.mat = M_NEEDLE;
  for (let k = 0; k < 3; k++) { const top = k === 2, rr = r0 * RK[k], yr = h * YK[k], yt = top ? h * .97 : h * YK[k + 1] - .012 * h, rt = top ? .012 * h : r0 * RK[k + 1] * .56, nl = [6, 5, 4][k] + (R() < .4 ? 1 : 0), pk = R() * TAU, A = (.2 + .08 * R()) * (low ? .3 : 1), dq = .06 * h * RK[k] * (low ? .3 : 1);
    const lobe = a => .5 + .5 * cos(a * nl + pk + .5 * sin(a * 2 + pk));   // 1 at the middle of a lobe, 0 in the notch between lobes (lobes are not equally wide)
    const rings = (top ? SAP_C : SAP_T).map(([fr, fy, shd]) => { const ring = [], yb = yr + (fy >= 0 ? (yt - yr) * fy : fy * rr * .45), o = off(yb);
      for (let j = 0; j < sides; j++) { const a = j / sides * TAU, f = lobe(a), rad = lerp(rt, rr, fr) * (1 - A * (1 - f) * sst(.25, .95, fr)) * (1 + .05 * sin(a * 3 + pk * 2) * fr);
        ring.push(T.v(o[0] + cos(a) * rad, yb - dq * f * sst(.6, 1, fr), o[1] + sin(a) * rad, sn ? SHK(max(shd, .4 * (1 - f) * sst(.4, 1, fr))) : mul3(C.spruce, 1 - .4 * shd), a * rad, yb)); }
      return ring; });
    T.sweep(rings, true); if (top) { const o = off(yt); T.fan(rings[0], T.v(o[0], yt + .006 * h, o[1], sn ? WHITE : C.light, 0, yt), true, true); }
    for (let j = 0, nf = low ? 0 : nl * 2 + 1; j < nf; j++) { const a = (j + .5 * (R() - .5)) / nf * TAU, f = lobe(a), rad = rr * (1 - A * (1 - f)) * .93, yb = yr - .07 * rr - dq * f * .8, o = off(yb), dn = .45 + .45 * R(), L = h * (.085 + .04 * R()) * (.75 + .35 * RK[k]), wr = h * (.02 + .007 * R()), g = a + (R() - .5) * .5;
      const dx = cos(g) * cos(dn), dy = -sin(dn), dz = sin(g) * cos(dn), b = [o[0] + cos(a) * rad - dx * L * .25, yb - dy * L * .25, o[1] + sin(a) * rad - dz * L * .25];   // twig end: short plump tongue obliquely outward and down, from a darker root (hidden under the wreath) to a light-green tip
      G.mat = M_NEEDLE; G.tube([0, .35, .7, 1].map(q => [b[0] + dx * L * q, b[1] + dy * L * q - .1 * L * q * q, b[2] + dz * L * q]), [wr * .6, wr, wr * .82, wr * .34], 6, s2 => mix3(cA, cB, sst(.15, .8, s2)), { cap: 1.6 }); } }
  if (sn) lathe(S, 0, 0, [[r0 * 1.5, -.3, WHITE], [r0 * 1.2, -.03, WHITE], [r0 * 1.0, .03 * h, WHITE], [r0 * .84, .07 * h, SHK(.5)], [r0 * .6, .1 * h, SHK(.9)]], sides, { lump: (a, i) => 1 + .08 * sin(a * TAU * 3 + la) + .05 * sin(a * TAU * 5 + i) });   // low snow mound under the bottom wreath
  return { G, S, tips: [] };
}
// ── BUSH (bare willow rods) with snow clumps ──
function makeBush(C, r, seed, snow) {
  const G = new Geo(), S = new Geo(), R = rng(seed * 3323 + 17), n = 28 + floor(R() * 8), tips = [];
  if (snow > .05) blob(S, [0, -.06, 0], [r * .6, .2 + .1 * r, r * .55], 12, 4, { lat0: -.25, ph: R() * 9, lump: .22, col: sl => sl < .25 ? mul3(SHADE, .98) : WHITE });
  for (let i = 0; i < n; i++) { const az = R() * TAU, el = .95 + .5 * R(), len = r * (.95 + .7 * R()), b0 = R() * r * .24, ab = R() * TAU, pts = [], sag = .35 + .5 * R();
    for (let k = 0; k <= 5; k++) { const u = k / 5, e = el - sag * u * u, rr = len * u; pts.push([cos(ab) * b0 + cos(az) * rr * cos(e) * (1 - .15 * u), rr * sin(e) * (1 - .1 * u) - .05, sin(ab) * b0 + sin(az) * rr * cos(e) * (1 - .15 * u)]); }
    G.mat = M_PLAIN; G.tube(pts, s => lerp(.021, .007, s), 4, s => mix3(mul3(C.twig, .9), C.osier, sst(.05, .6, s)), { cap: 1 }); tips.push(new THREE.Vector3(...pts[5]));
    for (const u of [.42 + .15 * R(), .68 + .15 * R()]) { const k = floor(u * 5), f = u * 5 - k, b = [0, 1, 2].map(d => lerp(pts[k][d], pts[k + 1][d], f)), a2 = az + (R() - .5) * 2.2, l2 = len * (.22 + .2 * R()), e2 = el - .2 - .5 * R();
      G.tube([0, .5, 1].map(q => [b[0] + cos(a2) * l2 * q * cos(e2), b[1] + l2 * q * sin(e2 - .3 * q), b[2] + sin(a2) * l2 * q * cos(e2)]), s => lerp(.009, .005, s), 3, s => mix3(C.twig, C.osier, .4 + .6 * s), { cap: 1 });
      if (snow > .05 && R() < .7) { const q = .055 + .07 * R(); blob(S, [b[0], b[1] + q * .5, b[2]], [q * 1.3, q, q * 1.3], 10, 5, { lat0: -.7, ph: R() * 9, lump: .12, col: sl => SHK(sl < -.1 ? .6 : 0) }); } }
    if (snow > .05 && R() < .6) { const q = .06 + .07 * R(), e = pts[4 + (R() < .5 ? 1 : 0)]; blob(S, [e[0], e[1] + q * .4, e[2]], [q * 1.4, q, q * 1.4], 10, 5, { lat0: -.7, ph: R() * 9, lump: .12, col: sl => SHK(sl < -.1 ? .6 : 0) });
      for (let w = 0; w < 2; w++) { const kk = 1 + floor(R() * 3), pr = .02 + .016 * R(), b = pts[kk]; blob(S, [b[0], b[1] + pr * .6, b[2]], [pr * 1.2, pr, pr * 1.2], 6, 3, { lat0: -.6, ph: w, lump: .1, col: sl => SHK(sl < 0 ? .5 : 0) }); } } }
  return { G, S, tips };
}

// ── FALLEN LOG: warm ribbed bark with a longitudinal crack, cuts with growth rings, stubs to the sides, on top a pillow of snow clumps with an overhang, shallow drifts at the sides (axis along X) ──
function makeLog(C, len, r, seed, snow) {
  const G = new Geo(), S = new Geo(), R = rng(seed * 2741 + 23), N = 12, cy = r * .95, p0 = R() * TAU, bw = .03 * len, pts = [], rr = [];
  const ax = x => [x, cy + .02 * sin(x * 1.3 + p0), bw * sin(x / len * 2.2 + p0) * (1 - pow(2 * x / len, 2))], rad = x => r * (1 - .1 * (x / len + .5)) * (1 + .05 * sin(x * 4.1 + p0));
  for (let k = 0; k <= N; k++) { const x = -len / 2 + len * k / N; pts.push(ax(x)); rr.push(rad(x)); }
  const cb0 = mul3(mix3(C.barkDark, C.log, .55), 1.35), cb1 = mul3(mix3(mix3(C.bark, C.log, .7), C.pine, .08), 1.45), crack = a => abs(a - .93) < .04;
  G.mat = M_BARK; G.tube(pts, rr, 16, (s, a, k) => mul3(mix3(cb0, cb1, .2 + .8 * h1(k * 3.1 + floor(a * 8) * 2.3 + seed)), crack(a) ? .4 : .8 + .3 * (sin(a * TAU * 8 + k * .6 + p0) * .5 + .5)), { cap: 0, rib: (a, k) => 1 + .05 * sin(a * TAU * 8 + k * .6 + p0) - (crack(a) ? .12 : 0) });
  const ring = [mul3(C.barkDark, .9), mul3(C.barkDark, 1.3), mul3(C.logEnd, 1.12), mul3(C.logEnd, 1.05), mul3(C.logEnd, .95), mix3(C.logEnd, C.log, .5)];
  G.mat = M_RINGS; const dT = (a, b) => { const d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = hypot(d[0], d[1], d[2]); return d.map(v => v / l); };
  disc(G, pts[N], dT(pts[N], pts[N - 1]), [0, 1, 0], rr[N] * 1.03, 16, [1, .9, .86, .55, .25], ring); disc(G, pts[0], dT(pts[0], pts[1]), [0, 1, 0], rr[0] * 1.03, 16, [1, .9, .86, .55, .25], ring);
  for (let i = 0; i < 3; i++) { const x = (R() - .5) * len * .7, a = ax(x), an = (i % 2 ? 1 : -1) * (1.0 + .45 * R()), l = .28 + .22 * R(), d = [.25 * (R() - .5), cos(an), sin(an)], rs = .035 + .02 * R(); G.mat = M_BARK;   // branch stubs to the sides
    const e = [a[0] + d[0] * (rad(x) + l), a[1] + d[1] * (rad(x) + l), a[2] + d[2] * (rad(x) + l)]; G.tube([[a[0], a[1], a[2]], e], [rs * 1.25, rs], 6, mul3(cb0, .9), { cap: 0 });
    G.mat = M_RINGS; disc(G, e, d, [1, 0, 0], rs, 6, [1, .6], [mul3(C.barkDark, 1.2), C.logEnd, C.logEnd]); }
  if (snow > .05) { const sr = [], x0 = -len / 2 + .12, x1 = len / 2 - .1, M = 30, pa = R() * TAU, pb = R() * TAU, PR = [[-1.2, -1, .95], [-1.19, -.2, .85], [-1.15, .3, .65], [-1.02, .68, .3], [-.82, .84, .08], [-.5, .95, 0], [0, 1, 0], [.5, .95, 0], [.82, .84, .08], [1.02, .68, .3], [1.15, .3, .65], [1.19, -.2, .85], [1.2, -1, .95]];
    for (let k = 0; k <= M; k++) { const u = k / M, x = lerp(x0, x1, u), a = ax(x), rl = rad(x), e = pow(min(sst(0, .1, u), sst(1, .9, u)), .6), T = (.2 + .12 * r / .22) * snow * (.5 + .62 * pow(abs(sin(x * 2.6 + pa)), .8)) * (.2 + .8 * e), hw = (.82 + .14 * sin(x * 3.7 + pb)) * (.45 + .55 * e), ring2 = [];
      for (const [al, tf, sh] of PR) { const an = al * hw, dr = tf < 0 ? -.02 : T * tf + .01; ring2.push(S.v(a[0], a[1] + cos(an) * (rl + dr), a[2] + sin(an) * (rl + dr) + (abs(al) > 1 ? Math.sign(al) * T * .22 : 0), SHK(sh), x, al)); }   // the pillow edge overhangs the side of the log
      sr.push(ring2); }
    S.sweep(sr); for (const [k, d] of [[0, -1], [M, 1]]) { const x = lerp(x0, x1, k / M), a = ax(x), i = S.v(a[0] + d * .07, a[1] + rad(x) * .98, a[2], WHITE, x, 0); S.fan(sr[k], i, false, d < 0); }
    for (let i = 0; i < 3; i++) { const x = lerp(x0 + .35, x1 - .35, (i + .2 + .6 * R()) / 3), a = ax(x), q = (.2 + .1 * R()) * pow(r / .22, .6) * min(1, snow);   // clumps on top
      blob(S, [x, a[1] + rad(x) + q * .3, a[2] + (R() - .5) * r * .7], [q * 1.3, q * .68, q], 18, 8, { lat0: -.35, ph: R() * 9, lump: .12, tuck: true, col: (sl, lon, tk) => SHK(tk ? .9 : sl < 0 ? .45 : 0) }); }
    for (const sg of [-1, 1]) { const dr = [], pc = R() * TAU;   // drifts at the sides: sink into the ground at the ends, the outer edge goes shallowly underground
      for (let k = 0; k <= 11; k++) { const u = k / 11, x = lerp(-len / 2 - .6, len / 2 + .6, u), a = ax(clamp(x, -len / 2, len / 2)), e = pow(min(sst(0, .22, u), sst(1, .78, u)), .7), dw = (sg > 0 ? .6 : .38) * (.7 + .5 * sin(x * 1.7 + pc)) * (.15 + .85 * e) + .05, rl = r, hh = cy * (sg > 0 ? .5 : .32) * e, z0 = a[2] + sg * rl * .7;
        dr.push([S.v(x, hh, z0, SHK(.5), x, 0), S.v(x, hh * .85, z0 + sg * (.3 * rl + .12 * dw), WHITE, x, .2), S.v(x, hh * .4, z0 + sg * (.3 * rl + .5 * dw), WHITE, x, .5), S.v(x, .02 * e, z0 + sg * (.3 * rl + dw), WHITE, x, .8), S.v(x, -.08, z0 + sg * (.3 * rl + 1.7 * dw), WHITE, x, .9), S.v(x, -.4, z0 + sg * (.3 * rl + 2.4 * dw), WHITE, x, 1)]); }
      S.sweep(dr, false, sg < 0); } }
  return { G, S, tips: [] };
}
// ── STUMP with a snow cap ──
function makeStump(C, r, h, seed, snow) {
  const G = new Geo(), S = new Geo(), R = rng(seed * 1877 + 29), ph = R() * TAU, lump = (a, i) => 1 + (i < 2 ? .16 : .05) * sin(a * TAU * 5 + ph) + .04 * sin(a * TAU * 9 + i);
  const sb0 = mix3(C.barkDark, C.log, .4), sb1 = mix3(C.bark, C.log, .65);
  G.mat = M_BARK; lathe(G, 0, 0, [[r * 1.6, -.3, mul3(sb0, .8)], [r * 1.42, 0, sb0], [r * 1.12, .12, mix3(sb0, sb1, .5)], [r, h * .62, sb1], [r * .97, h, mix3(sb1, sb0, .3)]], 14, { lump });
  G.mat = M_RINGS; disc(G, [0, h, 0], [0, 1, 0], [1, 0, 0], r * .97, 14, [1, .9, .86, .55, .25], [mul3(C.barkDark, .9), mul3(C.barkDark, 1.3), C.logEnd, mul3(C.logEnd, .93), mul3(C.logEnd, .86), mix3(C.logEnd, C.log, .6)]);
  if (snow > .05) { const tk = (.2 + .3 * r) * snow, ox = (R() - .5) * r * .2, oz = (R() - .5) * r * .2;
    lathe(S, ox, oz, [[r * .9, h - .015, SHADE], [r * 1.1, h + .01, mul3(SHADE, .95)], [r * 1.16, h + tk * .42, mix3(SHADE, WHITE, .75)], [r * .92, h + tk * .86, WHITE], [r * .5, h + tk * 1.02, WHITE], [r * .1, h + tk * 1.06, WHITE]], 14, { lump: (a, i) => 1 + .07 * sin(a * TAU * 3 + ph) + .04 * sin(a * TAU * 7 + i), capTop: true });
    lathe(S, 0, 0, [[r * 2.9, -.4, WHITE], [r * 2.3, -.05, WHITE], [r * 1.75, .06, WHITE], [r * 1.36, .15, mix3(SHADE, WHITE, .6)], [r * 1.12, .2, SHADE]], 14, { lump: (a, i) => 1 + .2 * sin(a * TAU * 2 + ph) + .1 * sin(a * TAU * 5 + i) }); }
  return { G, S, tips: [] };
}

// ── GRANITE BOULDER: polyhedron of a few large flat faces (top, six sides, three slanted bevels) with a narrow worn edge, each face has its own gray tone; on top a thick rounded snow cap with an overhang,
//    a drift on the lee side and a small stone beside it. Shape = sphere clipped by planes through a soft maximum (EX = edge sharpness); the cap sits on a rounded version of the same shape so it does not copy the edges. ──
function makeBoulder(C, r0, seed, snow, lee) {
  const G = new Geo(), S = new Geo(), R = rng(seed * 1297 + 31), yk = .8;
  const rock = (ox, oz, r, NU, NV, capK) => { const pl = [], cy = r * .34, a0 = R() * TAU, add = (a, e, d) => pl.push([cos(e) * cos(a), sin(e), cos(e) * sin(a), r * d]);
    add(R() * TAU, 1.05 + .3 * R(), .68 + .1 * R()); for (let i = 0; i < 5; i++) add(a0 + (i + (R() - .5) * .8) / 5 * TAU, -.05 + .5 * R(), .72 + .24 * R()); for (let i = 0; i < 4; i++) add(a0 + (i + R()) / 4 * TAU, .6 + .55 * R(), .78 + .16 * R());
    for (let i = 0; i < 4; i++) add(a0 + 1 + (i + R()) / 4 * TAU, -.25 - .45 * R(), .8 + .18 * R());   // top (tilted), five sides, four slanted faces above and four undercut below (not round at the ground)
    let face = 0, edge = 0, N = [0, 1, 0]; const rad = (dx, dy, dz, EX) => { let mx = 1 / (1.3 * r), m2 = 0, s = pow(mx * r, EX), nx = dx * s, ny = dy * s, nz = dz * s; face = 0;
      pl.forEach((p, i) => { const t = max(dx * p[0] + dy * p[1] + dz * p[2], .04) / p[3]; if (t > mx) { m2 = mx; mx = t; face = i + 1; } else if (t > m2) m2 = t; const w = pow(t * r, EX); s += w; nx += p[0] * w; ny += p[1] * w; nz += p[2] * w; }); edge = pow(m2 / mx, 14); ny /= yk; const nl = hypot(nx, ny, nz) || 1; N = [nx / nl, ny / nl, nz / nl]; return r * pow(s, -1 / EX); };
    const surf = (lat, lon, EX = 64) => { const cl = cos(lat), dx = cl * cos(lon), dy = sin(lat), dz = cl * sin(lon), q = rad(dx, dy, dz, EX); return [ox + dx * q, cy + dy * q * yk, oz + dz * q]; };
    G.mat = M_ROCK; const rings = [];
    for (let i = 0; i <= NV; i++) { const lat = lerp(-PI / 2, PI / 2, i / NV), ring = [];
      for (let j = 0; j < NU; j++) { const lon = j / NU * TAU, p = surf(lat, lon), n = fbm((p[0] - ox) * 2.1 / r + 7 + seed, (p[2] - oz) * 2.1 / r + p[1] * 1.7 / r + 3);
        const vi = G.v(p[0], p[1], p[2], mul3(mix3(C.graniteDark, C.granite, clamp(n * 1.3)), (.74 + .4 * clamp(N[1] * .8 + .5)) * (.66 + .6 * h1(face * 7.7 + seed)) * (1 + .35 * edge)), (p[0] - ox) / r, (p[2] - oz) / r + p[1] / r); G.setN(vi, N); ring.push(vi); }
      rings.push(ring); }
    G.sweep(rings, true, true);
    if (snow > .05) { const pa = R() * TAU, tk = .34 * pow(r, .75) * snow * capK, latc = lon => .66 + .13 * sin(lon * 2 + pa) + .07 * sin(lon * 5 + pa * 2), sr = [], NS = 10;   // cap on the top only: thick rounded pillow, the edge overhangs and is tucked under
      for (let i = -1; i <= NS; i++) { const ring = [];
        for (let j = 0; j < NU; j++) { const lon = j / NU * TAU, lc = latc(lon), u = max(i, 0) / NS, lat = i < 0 ? lc - .13 : lerp(lc, PI / 2, u), cl = cos(lat), dx = cl * cos(lon), dy = sin(lat), dz = cl * sin(lon), qt = rad(dx, dy, dz, 64), q = i < 0 ? qt : max(qt, rad(dx, dy, dz, 5));
          const T = i < 0 ? -.012 : tk * (.3 + .7 * pow(sst(0, .45, u), .6)) * (1 + .14 * sin(lon * 3 + pa) * cl), out = i < 0 ? -.03 * r : .13 * r * pow(1 - u, 2) * (1 + .3 * sin(lon * 4 + pa * 3));
          const vi = S.v(ox + dx * q + cl * cos(lon) * out, cy + dy * q * yk + T, oz + dz * q + cl * sin(lon) * out, SHK(i < 0 ? .9 : i === 0 ? .55 : i === 1 ? .12 : 0), lon, lat); if (cl < 1e-3) S.setN(vi, [0, 1, 0]); ring.push(vi); }
        sr.push(ring); }
      S.sweep(sr, true, true); } };
  rock(0, 0, r0, 64, 40, 1); const a2 = lee + PI * (.62 + .5 * R()); rock(cos(a2) * r0 * 1.12, sin(a2) * r0 * 1.12, r0 * .27, 24, 14, .8);
  if (snow > .05) { const r = r0, ca = cos(lee), sa = sin(lee), dr = [], MS = 9;   // drift: teardrop from the boulder downwind
    for (let k = 0; k <= MS; k++) { const u = k / MS, d = r * (.15 + 2.5 * u), hw = r * (.82 * (1 - pow(u, 1.5)) + .1), hh = r * .46 * pow(1 - u, 1.25) * snow, ring = [];
      for (let j = 0; j <= 6; j++) { const s = (j / 3 - 1), sy = pow(max(0, 1 - s * s), .75), yy = hh * sy - .12 * (1 - sy) - (abs(s) === 1 ? .25 : 0), ss = s * hw * (abs(s) === 1 ? 1.25 : 1); ring.push(S.v(ca * d - sa * ss, yy, sa * d + ca * ss, SHK(sy < .35 ? .25 : 0), d, s)); }
      dr.push(ring); }
    S.sweep(dr); const e = r * 2.85; S.fan(dr[MS], S.v(ca * e, -.2, sa * e, WHITE, e, 0)); }
  return { G, S, tips: [] };
}
// ── materials ──
// frond = false: tree material (bark, needles in faces, wood, granite, baked far faces) without cutouts. frond = true: needle-strip material (M_FROND): the needle shape is set by alpha and MSAA smooths the edges via alphaToCoverage
// (soft edges without transparency and without sorting; a hard cutout via discard flickered when the camera moved). Two materials, because alphaToCoverage on the whole forest costs a third of the frame time.
function treeMaterial(ctx, sunC, dbl, frond = false) {
  const a2c = frond ? +(ctx.Q.get('tr_a2c') ?? 2) : 0, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, side: dbl ? THREE.DoubleSide : THREE.FrontSide, alphaToCoverage: a2c > 0 }); m.customProgramCacheKey = () => frond ? 'wt-frond' + a2c : 'wt-tree';
  // alphaToCoverage: the fragment alpha decides how many MSAA samples the pixel covers. Into the scene alpha channel (puppet mask: 1 = world) max(alpha, what was there) = 1 is written.
  if (a2c === 1) Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  m.onBeforeCompile = sh => { sh.uniforms.uSunC = sunC; sh.uniforms.uSun = ctx.U.sunDir;
    sh.vertexShader = 'attribute float aM; attribute vec2 aUv; varying float vM; varying vec2 vU;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM; vU = aUv;');
    sh.fragmentShader = /*  glsl */`uniform vec3 uSunC, uSun; varying float vM; varying vec2 vU; vec2 tBumpD = vec2(0.);
      float th21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      const float BOUNCE = .85;
      float tvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(th21(i), th21(i + vec2(1., 0.)), f.x), mix(th21(i + vec2(0., 1.)), th21(i + vec2(1., 1.)), f.x), f.y); }
      // needle comb coverage 0–1 (soft edge 1 px wide): q = position in spacings, fq = pixel size in spacings, av = 0 twig axis … 1 strip edge, fa = pixel size across.
      // A needle and a gap are always at least 1.4 px (below that they would flicker); each needle has its own length and a slightly different slope (two overlapping strips do not make a regular grid).
      float tNdl(float q, float fq, float av, float fa, float sd, out float hs) {
        float id = floor(q); hs = th21(vec2(id + sd, 3.7)); float h2 = th21(vec2(id + sd, 9.1)), ln = .62 + .38 * hs;
        float wd = min(max(mix(.38, .16, clamp(av / ln, 0., 1.)), .7 * fq), max(.5 - .7 * fq, .25)), d = abs(fract(q) - .5 - (h2 - .5) * .24 * av);
        return (1. - smoothstep(wd - fq * .5, wd + fq * .5, d)) * (1. - smoothstep(ln - fa, ln + fa, av)); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', /*  glsl */`#include <color_fragment>
      { float k = 1.; vec2 fw = fwidth(vU);
        ${frond ? /*  glsl */`{                                           // needle twig: comb slanted toward the tip; dense needles without gaps near the axis, a narrower solid strip from afar
          float av = abs(vU.y), sd = step(0., vU.y) * 37., q = (vU.x - av * .026) / .0098, f0 = fwidth(q), fa = fwidth(vU.y) * .6, hA, hB;
          float l = clamp(log2(f0 / .26) / 1.585, 0., 2.), l0 = min(floor(l), 1.), bl = smoothstep(.25, .85, l - l0), s0 = l0 > .5 ? 3. : 1.;   // comb density 1 → 1/3 → 1/9 smoothly (blend of two neighbors), not in a jump
          float cov = mix(tNdl(q / s0, f0 / s0, av, fa, sd, hA), tNdl(q / (s0 * 3.) + 7.3, f0 / (s0 * 3.), av, fa, sd + 11., hB), bl), hs = mix(hA, hB, bl);
          float core = 1. - smoothstep(.10, .17, av), fill = 1. - smoothstep(.24, .40, av), far = smoothstep(.36, .6, f0 / 9.);
          float al = mix(max(cov, fill), 1. - smoothstep(.62 - fa, .62 + fa, av), far);
          if (al < ${a2c ? '.004' : '.5'}) discard;
          diffuseColor.a = ${a2c ? 'al' : '1.'};                                             // the needle edge is smoothed by MSAA (alphaToCoverage): coverage 0–1 → number of pixel samples, no hard cutout
          k = mix(.6, 1.22, smoothstep(.12, 1., av)) * (.86 + .28 * hs);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .075, .05), core * .75 * (1. - far)); }` : /*  glsl */`
        if (vM > 8.5) {                                                  // spruce bark up close: scaly plates (cells) with dark gaps, each plate has its own tone and relief; from afar only longitudinal bands
          float n = tvn(vec2(vU.x * 9., vU.y * 2.4)) * .6 + tvn(vec2(vU.x * 21., vU.y * 6.5)) * .4, fade = smoothstep(1.1, .3, max(fw.x * 30., fw.y * 8.5));
          k = 1. + smoothstep(1.4, .3, fw.x * 21.) * (n - .5) * .7;
          if (fade > .01) { vec2 p = vec2(vU.x * 30. + 1.4 * tvn(vec2(vU.y * 2.3, vU.x * 3.)), vU.y * 8.5 + 1.2 * tvn(vec2(vU.x * 9., vU.y * 1.9 + 3.))), ip = floor(p), fp = fract(p); float d1 = 9., d2 = 9., cid = 0.;
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); float d = length(g + vec2(th21(ip + g), th21(ip + g + 17.3)) - fp); if (d < d1) { d2 = d1; d1 = d; cid = th21(ip + g + 5.1); } else if (d < d2) d2 = d; }
            float crack = smoothstep(.02, .2, d2 - d1), hgt = crack * (.7 + .3 * cid) + .3 * (n - .5);
            k = mix(k, (.62 + .38 * crack) * (.82 + .36 * cid) * (.84 + .38 * n), fade);
            diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.93, .99, 1.07), vec3(1.08, 1., .88), cid), fade * .8);
            tBumpD = vec2(dFdx(hgt), dFdy(hgt)) * (.007 * fade); }
        } else if (vM < .5) {                                            // needles: rows of twigs slanted toward the tip + soft blotches
          float ph = vU.x * 9. - abs(vU.y) * 2.4 + 2.2 * tvn(vU * vec2(1.7, 2.3)), s = sin(ph * 6.2832) * .5 + .5; s = s * s * (3. - 2. * s);
          k = 1. + smoothstep(.5, .12, fw.x * 9. + fw.y * 2.4) * .07 * (s - .55) + .22 * (tvn(vU * vec2(2.6, 2.2)) - .5) + .12 * (tvn(vU * vec2(7.3, 6.1) + 3.) - .5);
        } else if (vM < 1.5) {                                           // bark: longitudinal plates
          float n = tvn(vec2(vU.x * 9., vU.y * 2.4)) * .6 + tvn(vec2(vU.x * 21., vU.y * 6.5)) * .4;
          k = 1. + smoothstep(1.4, .3, fw.x * 21.) * (n - .5) * .7;
        } else if (vM < 2.5) {                                           // birch: dark horizontal dashes and blotches
          float row = floor(vU.y * 11.), n = tvn(vec2(vU.x * 2.6 + row * 3.7, row * 1.3)), f = fract(vU.y * 11.);
          float dash = smoothstep(.60, .70, n) * smoothstep(.5, .1 + .32 * tvn(vec2(row * 7.1, vU.x * 3.)), abs(f - .5)) + smoothstep(.74, .80, tvn(vec2(vU.x * 1.6 + 5., vU.y * 1.7)));
          k = 1. - .7 * clamp(dash, 0., 1.) * smoothstep(1.2, .25, fw.y * 11.);
        } else if (vM < 3.5) {                                           // wood cut: growth rings
          float r = length(vU) * 17. + 1.3 * tvn(vU * 3.), ring = sin(r * 6.2832) * .5 + .5;
          k = 1. - .26 * smoothstep(.3, .9, ring) * smoothstep(.7, .2, (fw.x + fw.y) * 17.) * step(length(vU), .87);
        } else if (vM < 4.5) {                                           // granite: large soft blotches
          k = .9 + .2 * tvn(vU * 3.3) + .1 * (tvn(vU * 11.) - .5) + .1 * (tvn(vU * 43.) - .5) * smoothstep(.5, .1, fw.x * 43.);
        } else if (vM > 6.5) {                                           // pine needle tuft
          k = .82 + .36 * tvn(vU * vec2(5., 4.));
        }`}
        diffuseColor.rgb *= k; }`).replace('#include <normal_fragment_begin>', /*  glsl */`#include <normal_fragment_begin>
      if (vM > 8.5) { if (tBumpD.x != 0. || tBumpD.y != 0.) {                         // bark plate relief from the pattern height (side light draws on it)
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (tBumpD.x * r1 + tBumpD.y * r2)); } }
      else if (vM > 7.5) { if (dot(normal, vViewPosition) < 0.) normal = -normal; }                 // the twig strip is double-sided: normal always toward the eye`).replace('#include <lights_physical_pars_fragment>', /*  glsl */`#include <lights_physical_pars_fragment>
      void RE_Direct_Tree( ${RE_SIG} ) {
        RE_Direct_Physical( ${RE_ARGS} );
        float back = clamp(dot(-geometryViewDir, directLight.direction), 0., 1.), rim = pow(1. - clamp(dot(geometryNormal, geometryViewDir), 0., 1.), 2.6);
        float sn = step(4.5, vM) * step(vM, 5.5), tr = mix((vM < .5 || (vM > 6.5 && vM < 8.5)) ? .3 : .12, .16, sn);
        vec3 lr = mix(directLight.color, uSunC, ${IS_SUN} * .2);
        reflectedLight.directDiffuse += lr * RECIPROCAL_PI * (material.diffuseColor * mix(vec3(1.05, 1.1, .8), vec3(1.), sn) + .012) * tr * min(rim * (.08 + .92 * back * back), .6);
        if (vM > 7.5 && vM < 8.5) reflectedLight.directDiffuse += directLight.color * RECIPROCAL_PI * material.diffuseColor * vec3(1.1, 1.18, .68) * (.55 * max(dot(-geometryNormal, directLight.direction), 0.));   // sun shines through thin needles (a back-lit twig glows yellow-green)
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Tree`).replace('#include <lights_fragment_end>', /*  glsl */`#include <lights_fragment_end>
      { vec3 wn = inverseTransformDirection(normal, viewMatrix);                                   // warm bounce from lit snow: most on faces turned down (underside of branches), half on vertical ones (trunk), none on horizontal ones facing up
        reflectedLight.indirectDiffuse += material.diffuseColor * RECIPROCAL_PI * uSunC * (max(uSun.y, 0.) * BOUNCE) * clamp(.5 - .6 * wn.y, 0., 1.) * (1. - step(4.5, vM) * step(vM, 5.5)) * (1. - .65 * step(5.5, vM) * step(vM, 6.5));   // baked far faces (M_PLAIN) take less bounce: tier undersides stay dark and the tree in haze reads as a striped conifer
        if (vM > 3.5 && vM < 4.5) { float il = dot(reflectedLight.indirectDiffuse, vec3(.2126, .7152, .0722)); reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, vec3(il), .55); } }   // granite in shade: less saturated sky light (otherwise the stone is dark blue)`); };
  m.onBeforeRender = () => { sunC.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity); };
  return m;
}
function fallbackSnow(ctx, sunC, dbl) {
  const m = new THREE.MeshStandardMaterial({ color: PAL.snow, vertexColors: true, roughness: .93, metalness: 0, side: dbl ? THREE.DoubleSide : THREE.FrontSide }); m.customProgramCacheKey = () => 'wt-tree-snow';
  m.onBeforeCompile = sh => { sh.uniforms.uSunC = sunC; sh.uniforms.uSun = ctx.U.sunDir;
    sh.fragmentShader = 'uniform vec3 uSunC, uSun;\n' + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', /*  glsl */`#include <lights_physical_pars_fragment>
      void RE_Direct_Snow( ${RE_SIG} ) {
        RE_Direct_Physical( ${RE_ARGS} );
        float nl = dot(geometryNormal, directLight.direction), wrap = clamp((nl + .5) / 1.5, 0., 1.) - clamp(nl, 0., 1.);
        float back = clamp(dot(-geometryViewDir, directLight.direction), 0., 1.), rim = pow(1. - clamp(dot(geometryNormal, geometryViewDir), 0., 1.), 2.2);
        vec3 lr = mix(directLight.color, uSunC, ${IS_SUN} * .3);
        reflectedLight.directDiffuse += RECIPROCAL_PI * material.diffuseColor * (directLight.color * wrap * .5 + lr * rim * rim * (.04 + .96 * back * back) * .22);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Snow`); };
  m.onBeforeRender = () => { sunC.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity); };
  return m;
}

const KITS = new WeakMap();
export async function build(ctx) {
  if (KITS.has(ctx)) return KITS.get(ctx);
  const { Q } = ctx, sunC = { value: new THREE.Color().copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity) }, dbl = Q.get('tr_dbl') === '1';
  const SN = SNOW;
  const tree = treeMaterial(ctx, sunC, dbl), frondM = treeMaterial(ctx, sunC, dbl, true), matOf = geo => geo.groups.length ? [tree, frondM] : tree; let snow = null;
  try { if (SN && SN.snowMaterial) snow = SN.snowMaterial(ctx, { ripple: .3, shadeTeal: .2, shadeGain: 2.6, shadeSat: 1.0 }); } catch (e) { console.warn('kit/winter_trees: snowMaterial failed, using the fallback snow: ' + e.message); }
  if (!snow || !snow.isMaterial) snow = fallbackSnow(ctx, sunC, dbl);
  const sc = snow.color ? [snow.color.r, snow.color.g, snow.color.b] : lin(PAL.snow);
  const teal = c => [c[0] * .95, c[1] * 1.4, c[2] * 2.4], desat = (c, k) => { const l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; return c.map(v => lerp(l, v, k)); };   // spruce needles toward blue-green; pine stays greener
  const C = { spruce: teal(lin(PAL.spruce)), dark: teal(lin(PAL.spruceDark)), light: desat(teal(lin(PAL.spruceLight)), .68), tip: mul3(desat(teal(lin(PAL.spruceLight)), .68), 1.25), bark: desat(mul3(lin(PAL.bark), 1.2), .7), barkDark: desat(mul3(lin(PAL.barkDark), 1.2), .7), pine: mul3(lin(PAL.pineBark), 1.2), pineLight: mix3(lin(PAL.pineBark), lin(PAL.stockBirchLight), .35),
    pineDark: mix3(lin(PAL.spruceDark), lin(PAL.spruce), .4), pineGreen: mix3(lin(PAL.spruceLight), lin(PAL.dryGrass), .1), birch: lin(PAL.birch), mark: lin(PAL.birchMark), twig: lin(PAL.twig), osier: mul3(mix3(lin(PAL.rust), lin(PAL.crimsonDark), .45), 1.15),
    granite: (g => [g[0] * 1.3, g[1] * 1.27, g[2] * 1.24])(lin(PAL.granite)), graniteDark: (g => [g[0] * 1.28, g[1] * 1.25, g[2] * 1.22])(lin(PAL.graniteDark)), log: lin(PAL.log), logEnd: lin(PAL.logEnd), snow: sc };
  const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };
  const asset = (p, lod = 0) => { const group = new THREE.Group(), ms = []; let tris = 0;
    if (p.G && p.G.tris) { const geo = p.G.build(), m = mesh(geo, matOf(geo)); if (lod > 1) m.castShadow = false; ms.push(m); tris += p.G.tris; } if (p.S && p.S.tris) { ms.push(mesh(p.S.build(true), snow)); tris += p.S.tris; }
    group.add(...ms); let base = null;
    let lastK = 0; const setShake = k => { if (k === lastK) return; lastK = k; if (!base) base = ms.map(m => m.geometry.attributes.position.array.slice());
      ms.forEach((m, i) => { const b = m.geometry.userData.bend; if (!b) return; const pa = m.geometry.attributes.position, a = pa.array, s = base[i]; for (let j = 0, n = b.length; j < n; j++) a[j * 3 + 1] = s[j * 3 + 1] - k * b[j]; pa.needsUpdate = true; }); };
    const tips = p.tips || [], worldTips = () => { group.updateWorldMatrix(true, false); return tips.map(v => v.clone().applyMatrix4(group.matrixWorld)); };
    return { group, tips, worldTips, setShake, tris }; };
  const make = (kind, h, seed, lod, snowK = 1, wood = false, rich = 0) => kind === 'spruce' || kind === 'spruceF' ? (sp => lod === 0 ? spruceHero(C, sp) : lod === 1 ? spruceMid(C, sp) : spruceFar(C, sp))(spruceSpec(h, seed, { snow: snowK, forest: kind === 'spruceF', q: wood ? 0 : 1, slim: wood ? .5 : 0, rich }))
    : kind === 'pine' ? makePine(C, h, seed, snowK, lod) : kind === 'birch' ? makeBirch(C, h, seed, snowK, lod) : makeSapling(C, h, seed, snowK, lod > 0);

  // ── FOREST ──
  const POOL = { spruce: [[4.2, 18], [6, 11], [7.5, 12], [9, 13], [10.5, 14], [12, 15], [13.5, 16], [15, 17]], spruceF: [[14, 51], [16, 52], [18, 53], [20, 54], [22, 55], [24, 56]], pine: [[12, 21], [14.5, 22]], birch: [[8, 31], [10, 32]], sapling: [[1.6, 41], [1.6, 42], [1.9, 43]] }, pools = {};
  const pool = (kind, lod, sk) => pools[kind + lod + '_' + sk] || (pools[kind + lod + '_' + sk] = POOL[kind].filter((v, i, a) => lod < 2 || a.length < 3 || i % 2 === 1).map(([h, sd]) => { const p = make(kind, h, sd, lod, sk, true); return { h, G: p.G && p.G.tris ? p.G.build() : null, S: p.S && p.S.tris ? p.S.build(true) : null, tips: p.tips || [] }; }));
  const instOK = snow.isMeshStandardMaterial || snow.isMeshPhysicalMaterial || snow.isMeshLambertMaterial || snow.isMeshPhongMaterial, snowI = instOK ? snow : fallbackSnow(ctx, sunC, dbl);
  function forest({ area, density, h: hf, seed = 1, near = { x: 0, z: 0 }, rNear = 45, rMid = 170, spacing = 4.2, extra = [], avoid = [], snow: fs = .8, band = 25, farShadow = false, mantle = 12, farSnow = .9 }) {
    const group = new THREE.Group(), items = {}, nearList = [], sp = spacing, M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), AX = new THREE.Vector3(), col = new THREE.Color(), YA = new THREE.Vector3(0, 1, 0); let count = 0;
    const nears = Array.isArray(near) ? near : [near], castFar = !!farShadow;
    const plant = (kind, x, z, ht, R, e = {}) => { const dist = min(...nears.map(p => hypot(x - p.x, z - p.z))), dj = dist + (R() - .5) * (dist > (rNear + rMid) / 2 ? 2 * band : 12), lod = e.lod ?? (dj < rNear ? 0 : dj < rMid ? 1 : 2), sk = e.snow ?? (kind === 'sapling' ? 1 : lod === 2 ? max(fs, farSnow) : lod === 1 ? max(fs, lerp(fs, farSnow, .6)) : fs), pl = pool(kind, lod, sk); let vi = 0, best = 1e9;
      pl.forEach((p, i) => { const s = abs(log(ht / p.h)) + R() * .2; if (s < best) { best = s; vi = i; } });
      const key = kind + lod + '_' + sk + '_' + vi, it = items[key] || (items[key] = { kind, lod, p: pl[vi], list: [] });
      const o = { kind, x, y: hf(x, z) - .06, z, h: ht, s: ht / pl[vi].h, wk: .9 + .22 * R(), yaw: e.yaw ?? R() * TAU, la: R() * TAU, lean: (kind === 'birch' ? .07 : .03) * R(), ph: R() * TAU, tint: .84 + .3 * R(), hue: R(), variant: vi }; it.list.push(o); count++; if (lod === 0) nearList.push(o); };
    for (let ci = Math.ceil(area.x0 / sp); (ci + 1) * sp <= area.x1; ci++) for (let cj = Math.ceil(area.z0 / sp); (cj + 1) * sp <= area.z1; cj++) {
      const R = rng(((ci * 73856093) ^ (cj * 19349663) ^ (seed * 83492791)) >>> 0), x = (ci + .5 + (R() - .5) * .78) * sp, z = (cj + .5 + (R() - .5) * .78) * sp, d = density(x, z);
      if (R() >= d || avoid.some(a => hypot(x - a.x, z - a.z) < a.r) || extra.some(e => hypot(x - e.x, z - e.z) < 2.6)) continue;
      const edge = d < .55, pn = fbm(x * .023 + 17.3, z * .023 + 5.1), r1 = R(), r2 = R(), hn = fbm(x * .035 + 3.7, z * .035 + 9.2); let kind = 'spruce', ht = 5 + 10 * clamp((hn - .22) * 1.9 + (r2 - .5) * .5);
      if (edge && r1 < .28) { kind = 'sapling'; ht = 1.1 + 1.2 * r2; } else if (edge && r1 < .5) ht = 2.4 + 4.5 * r2; else if (edge && r1 < .66) { kind = 'birch'; ht = 6.5 + 4 * r2; }
      else if (pn > .66 && r1 < .3 + (pn - .66) * 4) { kind = 'pine'; ht = 11 + 4.5 * r2; } else if (!edge && r1 > .965) { kind = 'birch'; ht = 8 + 3 * r2; } else if (edge) ht *= lerp(.72, 1, d / .55);
      if (kind === 'spruce' && d > .85) { const r9 = R(), deep = mantle <= 0 || min(density(x + mantle, z), density(x - mantle, z), density(x, z + mantle), density(x, z - mantle)) > .8;
        if (deep) { if (r9 < .9) { kind = 'spruceF'; ht = 12 + 12 * clamp((hn - .22) * 1.9 + (r2 - .5) * .5); } }   // inside dense forest: crown high, bare trunk
        else ht = 9.5 + 6.5 * clamp((hn - .22) * 1.9 + (r2 - .5) * .5); }                                           // forest mantle (within `mantle` meters of the edge, clearing or pass): spruces with the crown down to the ground, hiding the bare trunks behind them from afar
      plant(kind, x, z, ht, R); }
    for (const e of extra) plant(e.kind || 'spruce', e.x, e.z, e.h || 10, rng((e.seed || 1) * 977 + 5), e);
    const mat4 = (o, t) => { const sw = t === undefined ? 0 : .003 * (sin(t * .8 + o.ph) + .45 * sin(t * 2.1 + o.ph * 1.9)); q.setFromAxisAngle(YA, o.yaw); q2.setFromAxisAngle(AX.set(cos(o.la), 0, sin(o.la)), o.lean); q.premultiply(q2);
      if (sw) { q2.setFromAxisAngle(AX.set(.8, 0, .6), sw); q.premultiply(q2); } return M.compose(V.set(o.x, o.y, o.z), q, SC.set(o.s * o.wk, o.s, o.s * o.wk)); };
    const stats = { tris: 0, draws: 0, lod: [0, 0, 0], trisLod: [0, 0, 0] }, sway = [];
    for (const k in items) { const it = items[k], n = it.list.length, ims = [];
      if (it.p.G) ims.push(new THREE.InstancedMesh(it.p.G, matOf(it.p.G), n)); if (it.p.S) ims.push(new THREE.InstancedMesh(it.p.S, snowI, n));
      it.list.forEach((o, i) => { mat4(o); for (const im of ims) im.setMatrixAt(i, M); const t = it.lod === 2 ? .94 + .1 * o.hue : o.tint, hk = it.lod === 2 ? 0 : .12; if (it.p.G) ims[0].setColorAt(i, col.setRGB(t * (1 - hk / 2 + hk * o.hue), t, t * (1 + hk / 2 - hk * o.hue)));
        if (it.lod === 0) { o.tips = it.p.tips.map(v => v.clone().applyMatrix4(M)); o.scale = o.s; } });
      for (const im of ims) { im.castShadow = it.lod < 2 || castFar; im.receiveShadow = it.lod < 2; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); im.name = 'forest:' + k; group.add(im);
        const tr = im.geometry.index.count / 3 * n; stats.tris += tr; stats.trisLod[it.lod] += tr; stats.draws++; }
      stats.lod[it.lod] += n; if (it.lod === 0) sway.push({ it, ims }); }
    return { group, count, near: nearList, stats, update(t) { for (const s of sway) { s.it.list.forEach((o, i) => { mat4(o, t); for (const im of s.ims) im.setMatrixAt(i, M); }); for (const im of s.ims) im.instanceMatrix.needsUpdate = true; } } };
  }

  const K = { C, SN, mats: { tree, snow, frond: frondM },
    spruce: ({ h = 10, seed = 1, snow: s = 1, lod = 0, rich = 99 } = {}) => asset(make('spruce', h, seed, lod, s, false, lod === 0 ? rich : 0), lod),
    hideTree: ({ h = 13.5, seed = 7, snow: s = 1, lowY = .95, reach = 3 } = {}) => asset(spruceHero(C, spruceSpec(h, seed, { snow: s, lowY, reach: reach - .1, roof: true, rich: 14, tiers: 14, rbK: .82 }))),
    pine: ({ h = 14, seed = 1, snow: s = 1, lod = 0 } = {}) => asset(makePine(C, h, seed, s, lod), lod),
    birch: ({ h = 9, seed = 1, snow: s = 1, lod = 0 } = {}) => asset(makeBirch(C, h, seed, s, lod), lod),
    sapling: ({ h = 1.6, seed = 1, snow: s = 1 } = {}) => asset(makeSapling(C, h, seed, s)),
    bush: ({ r = 1.2, seed = 1, snow: s = 1 } = {}) => asset(makeBush(C, r, seed, s)),
    log: ({ len = 4, r = .22, seed = 1, snow: s = 1 } = {}) => asset(makeLog(C, len, r, seed, s)),
    stump: ({ r = .3, h = .5, seed = 1, snow: s = 1 } = {}) => asset(makeStump(C, r, h, seed, s)),
    boulder: ({ r = 1, seed = 1, snow: s = 1, lee = .45 } = {}) => asset(makeBoulder(C, r, seed, s, lee)),
    forest };
  KITS.set(ctx, K); return K;
}

// ── DEMO ── (views: see the header)
const axis = (lo, hi, a, b, st) => { const out = []; for (let x = a; x <= b + 1e-6; x += st) out.push(x); let s = st, x = out[out.length - 1]; while (x < hi) { s *= 1.3; x = min(hi, x + s); out.push(x); } s = st; x = a; while (x > lo) { s *= 1.3; x = max(lo, x - s); out.unshift(x); } return out; };
function ground(mat, xs, zs, hf) {
  const p = [], c = [], idx = [], nz = zs.length;
  for (const x of xs) for (const z of zs) { p.push(x, hf(x, z), z); c.push(1, 1, 1); }
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < nz; j++) { const a = i * nz + j; idx.push(a, a + 1, a + nz + 1, a, a + nz + 1, a + nz); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m;
}

export async function demo(ctx) {
  await import('../world/states_winter.js'); const F = await import('../sets/winter_front.js'); SNOW.useWorld(F.WORLD);
  const K = await build(ctx), { scene, Q } = ctx, t0 = performance.now();
  const studio = new THREE.Group(), world = new THREE.Group(); scene.add(studio, world);
  // place as in a studio: flat snow plane with gentle waves, dunes farther out
  const sh = (x, z) => { const d = hypot(x - 4, z); return (fbm(x * .05 + 3, z * .05 + 7) - .5) * 1.8 * sst(30, 75, d) + (fbm(x * .16, z * .16 + 4, 2) - .5) * .05 + sst(70, 190, d) * 7 * fbm(x * .011 + 9, z * .011); };
  let gmat = K.mats.snow; try { if (K.SN && K.SN.snowMaterial) gmat = K.SN.snowMaterial(ctx); } catch (e) { gmat = K.mats.snow; }   // ground: shared snow with ripples, otherwise the pillow material
  studio.add(ground(gmat, axis(-420, 420, -36, 46, .8), axis(-420, 420, -40, 30, .8), sh));
  const put = (a, x, z, ry = 0) => { a.group.position.set(x, sh(x, z) - .02, z); a.group.rotation.y = ry; studio.add(a.group); return a; };
  const hide = put(K.hideTree({}), -11, -6.6); put(K.spruce({ seed: 3 }), -8, -1.6); put(K.pine({ seed: 2 }), -12, 2.8); put(K.birch({ seed: 4 }), -9, 7.3);
  put(K.boulder({ seed: 2 }), 12, -3.2); put(K.log({ seed: 1 }), 12.6, 2.5, PI / 2 + .22); put(K.sapling({ seed: 1 }), 20, -2.8); put(K.stump({}), 20.3, -1.2); put(K.bush({ seed: 1 }), 20, 2.3);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.75, 10), new THREE.MeshStandardMaterial({ color: '#8a8d92', roughness: .7 })); pole.position.set(20.2, sh(20.2, .35) + .875, .35); pole.castShadow = true; studio.add(pole);
  for (let l = 0; l < 3; l++) put(K.spruce({ seed: 3, lod: l }), -8, -24 - l * 5.5);
  // world: the terrain and forest of sets/winter_front.js (F.forestK)
  const gy = F.groundH, gs = (x, z) => (gy(x - .8, z - .8) + gy(x + .8, z - .8) + gy(x - .8, z + .8) + gy(x + .8, z + .8) + 2 * gy(x, z)) / 6;   // smoothed terrain (a 1.6 m mesh would sample tiny bumps into stripes)
  world.add(ground(gmat, axis(-260, 700, -130, 150, 1.6), axis(-320, 320, -100, 100, 1.6), gs));
  const inner = { x0: -120, x1: 120, z0: -90, z1: 90 }, near = { x: F.HIDE.x, z: F.HIDE.z }, avoid = [{ x: -20, z: 0, r: 2.3 }, { x: 26.4, z: 7.6, r: 3.4 }, { x: 21.8, z: 9.7, r: 3.4 }, { x: 17, z: 11.8, r: 3.2 }, { x: 12.5, z: 13.8, r: 3 }];   // camera spots of views 10 and 11
  const fo = K.forest({ area: inner, density: F.forestK, h: gy, seed: 56, near, avoid, extra: [{ x: -16.2, z: -2.0, h: 11, seed: 3 }, { x: -12.6, z: 2.7, h: 9, seed: 5 }] }); world.add(fo.group);
  let back = null; if (Q.get('tr_back') !== '0') { back = K.forest({ area: { x0: -260, x1: 560, z0: -320, z1: 320 }, density: (x, z) => x > inner.x0 && x < inner.x1 && z > inner.z0 && z < inner.z1 ? 0 : F.forestK(x, z), h: gy, seed: 56, near: [near, { x: F.HUNTER.x, z: F.HUNTER.z }] }); world.add(back.group); }
  const ht = K.hideTree({ h: F.P.hideTree.h }); ht.group.position.set(F.P.hideTree.pos[0], gy(F.P.hideTree.pos[0], F.P.hideTree.pos[2]) - .03, F.P.hideTree.pos[2]); world.add(ht.group);
  F.P.frameTrees.forEach((f, i) => { const a = K.spruce({ h: f.h, seed: 20 + i }); a.group.position.set(f.pos[0], gy(f.pos[0], f.pos[2]) - .05, f.pos[2]); world.add(a.group); });
  window.TREES = { K, fo, back, hide, ht, stats: { forest: fo.stats, back: back && back.stats, count: fo.count, backCount: back && back.count, nearN: fo.near.length, buildMs: Math.round(performance.now() - t0) } };
  const hx = -11, hz = -6.6, S0 = { cx: 4, cz: -4, half: 34, dist: 110 }, S1 = { cx: 0, cz: 0, half: 80, dist: 160 };
  const v = (zone, state, cam, o = {}) => ({ zone, state, pos: cam[0], look: cam[1], fov: cam[2], shadow: zone ? S1 : S0, ...o });
  const views = [
    v(0, 'winter_gold', [[40, 7, 0], [-10, 2.4, 0], 38]),
    v(0, 'winter_day', [[40, 7, 0], [-10, 2.4, 0], 38]),
    v(0, 'winter_gold', [[hx + 5.35, sh(hx + 5.35, hz - 1.65) + .5, hz - 1.65], [hx, 2.2, hz + .2], 50]),
    v(1, 'winter_gold', [[30, gy(30, 6) + 1.5, 6], [-8, 7, 23], 52]),
    v(1, 'winter_gold', [[-20, gy(-20, 0) + 1.6, 0], [30, -5.5, 2], 56]),
    v(1, 'winter_gold', [[120, 40, 80], [0, 0, 0], 40]),
    v(0, 'winter_gold', [[9.5, 3.2, 1.2], [-8, 5.1, -1.6], 36]),
    v(0, 'winter_day', [[9.5, 3.2, 1.2], [-8, 5.1, -1.6], 36]),
    v(0, 'winter_gold', [[11, 4.5, 5.2], [-10.5, 7.2, 5], 44]),
    v(0, 'winter_gold', [[33.5, 3.4, -.2], [20, .7, -.2], 40]),
    v(0, 'winter_gold', [[13.6, 1.5, 2.2], [12.1, .7, -3.1], 46]),
    v(0, 'winter_gold', [[25, 4.5, -29.5], [-8, 5, -29.5], 46]),
    v(1, 'winter_gold', [[-34, gy(-34, 12) + 1.6, 12], [-80, 7, 31], 56]),
    v(1, 'winter_gold', [[F.HUNTER.x + 16, gy(F.HUNTER.x + 16, F.HUNTER.z + 5) + 2.6, F.HUNTER.z + 5], [F.HUNTER.x - 60, -10, F.HUNTER.z - 6], 44]),
    v(0, 'winter_gold', [[hx + 5.35, sh(hx + 5.35, hz - 1.65) + .5, hz - 1.65], [hx, 2.2, hz + .2], 50], { shake: 1 }),
    v(1, 'winter_gold', [[13, gy(13, 2.5) + 1.7, 2.5], [-2.6, 4.6, -2.6], 52]),
    v(0, 'winter_gold', [[15.7, 1.5, 7.3], [12.5, .32, 2.5], 44]),
    v(0, 'winter_day', [[hx + 5.35, sh(hx + 5.35, hz - 1.65) + .5, hz - 1.65], [hx, 2.2, hz + .2], 50]),
  ];
  const { showcase } = await import('../world/showcase.js');
  const box = new THREE.Box3(new THREE.Vector3(-13.5, -.1, -8), new THREE.Vector3(14, 12, 8.5));   // the kit pieces seen from +X (big trees in a column at x ≈ −10, small pieces in front at x 12–20; the LOD row and the plane are outside the box)
  let shk = 0;
  const sc = await showcase(ctx, studio, { state: 'winter_gold', box, ground: false, front: 'x', fit: .6, views,
    onView: (i, w) => { const z = w.zone || 0; studio.visible = z === 0; world.visible = z === 1; const k = w.shake || 0; if (k !== shk) { shk = k; hide.setShake(k); } } });
  return { ...sc, update(t) { sc.update(t); fo.update(t); if (back) back.update(t); } };
}
