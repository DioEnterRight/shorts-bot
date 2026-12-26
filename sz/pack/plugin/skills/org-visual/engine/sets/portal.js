// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/portal.js: example "set" module. A snowy limestone mountain with two railway tunnel portals, an iron ladder, a ledge, ventilation shafts,
// a spruce forest, lamps, a moonlit sky and a snow valley, all built procedurally (deterministic: seeded rng, no Math.random or Date).
// Usage: const W = await build(ctx, { sky }) in a film module, then W.state({ shadow }) and place the camera in the valley (+Z) looking toward -Z at the wall.
// Exports: build(ctx, o), makePath(), and the layout constants FACE_Z, RT, UPY, LEDGE_Z, OLD_Z, RE, LADDER, XING, X2, T1TOP.
// W.path(s) returns the train path, W.moon aims the moon disc, W.state({ shadow, rim, lamps }) switches the shadow rig and light levels.
// Units: metres, Y up, valley floor y = 0 at the wall, rail head = formation + L.RAIL_TOP (0.30).
//
// The mountain is natural limestone (not a fortress): all rock is built from horizontal beds 0.45-6 m thick with thin ochre veins (global layers, slightly tilted and wavy, so the bands
// run across the whole massif), split by vertical fissures into rounded columns with broken, chipped edges; plus overhangs with icicles, gullies, snow on every ledge and scree below the gullies.
// Front wall T1 (face at z = -12, top at 21 m) with two stone portals stacked one above the other (lower one at x = 0, y = 0; upper one with its rail head at 8.3, turned 40° toward +X +Z), an iron ladder
// with hoops at x = +6, and a ledge with a parapet and railing. Above it stands a cluster of 11 towers of different heights (each stepped back by sector; the left and rear ones reach the ground), and on the tallest (92 m)
// a crown of 12 jagged spires (continuous rock spikes with bed grooves). Also: 7 ventilation shafts in a rising spiral, a snowy valley, a spruce forest, an old track at z = +16, lamps and distant mountains.
// All randomness comes from seeded rng, so the result is identical on every run.
// API:  const W = await build(ctx, { sky })  → { group, path(s), SL, ladder, vents, portals, oldLine, moon, state(o), groundY, ledge, lamps, sky, plan, massif, stats, lin, mats, rim, crown, shadows }   (o.sky = optional pre-built sky module)
//   path(s) → { p (rail head on the axis), dir (unit travel direction), up }: s = metres along the plan view, 0 = face of the lower portal, s < 0 = valley in front (z = -12 - s), SL = 110 = face of the upper portal.
//     The hidden loop (s 0…SL) is a lasso: straight 4 m toward -Z, 90° left (R 12), straight toward -X, 270° right (R 12.4: north → east → south), straight toward +Z, 40° left into the mouth.
//     Beyond the mouth the same R = 30 m arc continues (50° left) to the ledge at z = -8.5, straight along +X to x = 64, 90° left around the right shoulder (R 34), then straight toward -Z.
//   ladder: { rungs: [Vector3 centre of each rung], top (point on the landing where the hero steps off), foot (base of the ladder on the snow), normal (pointing out of the wall), spacing, railW (half gauge of the side rails, 0.22), railTop (top of the handrails = top rung + 1.0) }
//   vents: [{ p (centre of the shaft mouth on the face), n (face normal), s (path distance at which the locomotive is under the shaft), d (horizontal distance from the path axis), on (wall or tower) }]
//   portals: { lower: { p, dir }, upper: { p, dir } } (p = rail head in the plane of the mouth, dir = travel direction OUT of the mountain at the upper portal, INTO it at the lower one)
//   oldLine: { at(x) → Vector3 rail head on the axis, z } · moon: { dir (Vector3 pointing TOWARD the moon, can change at runtime), aim(pos, target), sizeDeg(d) } · state({ shadow, rim, lamps })
//   massif: { T1TOP, towers: [{ k, x, z, r0, y0, H, rTop, prof(angle, y) → radius }], crownTop }
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
const { rng, fbm, hash2, sst, memo } = M;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, D2R = PI / 180;
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ── layout constants ────────────────────────────────────────────────────────────────────────────────────
export const FACE_Z = -12, RT = L.RAIL_TOP, UPY = 8.0, LEDGE_Z = -8.5, OLD_Z = 16, RE = 30;   // RE = radius of the exit arc from the upper portal (design rule: R >= 25)
export const LADDER = { x: 6, z: -11.7, y0: .3, y1: 8.3, n: 28 };
// Track layout: crossing X3 (x = 0 × z = 16, right angle) = square ±XING.h; the rails, frogs, guard rails and long ties inside it are drawn by a separate valley module that is not part of this kit,
// and so is switch X2 on x = 0 (branch of a lower line, S-curve R 30), which lies between z = X2.z0 (switch point) and X2.z1 (end of switch). These values must agree with that module (checked in stats).
export const XING = { x: 0, z: OLD_Z, h: 2.4 };
export const X2 = (() => { const zc = L.GAUGE / 2 + .036, R = 30, xL = -31, zF = 122, th = Math.acos(1 - (0 - xL) / 60), z0 = zF - 2 - 2 * R * Math.sin(th), uF = R * Math.acos(1 - 2 * zc / R); return { z0, z1: z0 + uF + 4.5, uF, R }; })();
export const T1TOP = 21;                                             // top of the front wall with the loop (terrace T1); the towers of the massif rise above it
const OW = 2.7, SPR = 3.9, RO = 3.45, FT = .62;                      // portal: half width of the opening, springing height of the arch, outer radius of the vault, depth of the face blocks
const W_IN0 = 4.5, W_IN1 = 3.5, W_OUT = 2.95, W_PAR = 2.45;          // ledge: inner wall distance from the axis (at the mouth → on the ledge), face of the pier, inner side of the parapet

// ── geometry: triangle accumulator with flat normals, vertex colours and UVs in metres ──────────────────
class Acc {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
  tri(a, b, c, ua, ub, uc, col, ex) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    if (ex && nx * ex[0] + ny * ex[1] + nz * ex[2] < 0) { const t = b; b = c; c = t; const tu = ub; ub = uc; uc = tu; nx = -nx; ny = -ny; nz = -nz; }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]); this.c.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
  }
  quad(a, b, c, d, ua, ub, uc, ud, col, ex) { this.tri(a, b, c, ua, ub, uc, col, ex); this.tri(a, c, d, ua, uc, ud, col, ex); }
  tri3(a, b, c, ua, ub, uc, ca, cb, cc, ex) {                         // same, with a colour per vertex
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    if (ex && nx * ex[0] + ny * ex[1] + nz * ex[2] < 0) { let t = b; b = c; c = t; t = ub; ub = uc; uc = t; t = cb; cb = cc; cc = t; nx = -nx; ny = -ny; nz = -nz; }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    this.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]); this.c.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
  }
  quad3(a, b, c, d, ua, ub, uc, ud, ca, cb, cc, cd, ex) { this.tri3(a, b, c, ua, ub, uc, ca, cb, cc, ex); this.tri3(a, c, d, ua, uc, ud, ca, cc, cd, ex); }
  get count() { return this.p.length / 3; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
}
// inward (mitre) offset of a CCW polygon by c
function inset(P, c) { const n = P.length, out = [];
  for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], d = P[(i + 1) % n];
    let e0u = b[0] - a[0], e0v = b[1] - a[1]; const l0 = Math.hypot(e0u, e0v) || 1; e0u /= l0; e0v /= l0;
    let e1u = d[0] - b[0], e1v = d[1] - b[1]; const l1 = Math.hypot(e1u, e1v) || 1; e1u /= l1; e1v /= l1;
    const k = Math.max(1 + e0v * e1v + e0u * e1u, .35), mu = (e0v + e1v) / k, mv = (-e0u - e1u) / k; out.push([b[0] - c * mu, b[1] - c * mv]); }
  return out; }
// SLAB: extrudes polygon poly [[u, v]…] lying in the plane (U, V) along N from 0 (back) to d (front); front edges are chamfered by c (they catch the light). col = linear colour, uvo = UV offset (m)
function slab(A, poly, d, c, o, U, V, N, col, uvo = [0, 0], back = false) {
  let P = poly, ar = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) P = P.slice().reverse();
  const n = P.length, cc = c > 0 ? Math.min(c, d * .5) : 0, I = cc > 0 ? inset(P, cc) : P;
  const W = (q, w) => [o.x + U.x * q[0] + V.x * q[1] + N.x * w, o.y + U.y * q[0] + V.y * q[1] + N.y * w, o.z + U.z * q[0] + V.z * q[1] + N.z * w];
  const NN = [N.x, N.y, N.z], tr = THREE.ShapeUtils.triangulateShape(I.map(q => new THREE.Vector2(q[0], q[1])), []);
  for (const t of tr) A.tri(W(I[t[0]], d), W(I[t[1]], d), W(I[t[2]], d), [I[t[0]][0] + uvo[0], I[t[0]][1] + uvo[1]], [I[t[1]][0] + uvo[0], I[t[1]][1] + uvo[1]], [I[t[2]][0] + uvo[0], I[t[2]][1] + uvo[1]], col, NN);
  if (back) { const nb = [-NN[0], -NN[1], -NN[2]]; for (const t of tr) A.tri(W(P[t[0]], 0), W(P[t[1]], 0), W(P[t[2]], 0), [0, 0], [1, 0], [0, 1], col, nb); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, p0 = P[i], p1 = P[j], eu = p1[0] - p0[0], ev = p1[1] - p0[1], el = Math.hypot(eu, ev); if (el < 1e-5) continue;
    const nu = ev / el, nv = -eu / el, ex = [U.x * nu + V.x * nv, U.y * nu + V.y * nv, U.z * nu + V.z * nv], vert = Math.abs(ev) > Math.abs(eu);
    const uf = (q, w) => vert ? [w + uvo[0], q[1] + uvo[1]] : [q[0] + uvo[0], w + uvo[1]];
    if (cc > 0) { const q0 = I[i], q1 = I[j], e2 = [(ex[0] + NN[0]) * .7071, (ex[1] + NN[1]) * .7071, (ex[2] + NN[2]) * .7071];
      A.quad(W(q0, d), W(q1, d), W(p1, d - cc), W(p0, d - cc), uf(q0, d), uf(q1, d), uf(p1, d - cc), uf(p0, d - cc), col, e2); }
    A.quad(W(p0, d - cc), W(p1, d - cc), W(p1, 0), W(p0, 0), uf(p0, d - cc), uf(p1, d - cc), uf(p1, 0), uf(p0, 0), col, ex); }
}
// polyline in plan view [[x, z]…] with arc length: at(u) → { x, z, tx, tz, nx, nz }; the normal (−tz, tx) points OUT (outlines run so that the mountain is on the left)
function pl(pts) { const P = pts.map(p => [p[0], p[1]]), cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = cum[cum.length - 1];
  const at = u => { u = Math.max(0, Math.min(len, u)); let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= u) lo = m; else hi = m; }
    const f = (u - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo]), x = P[lo][0] + (P[hi][0] - P[lo][0]) * f, z = P[lo][1] + (P[hi][1] - P[lo][1]) * f;
    let tx = P[hi][0] - P[lo][0], tz = P[hi][1] - P[lo][1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; return { x, z, tx, tz, nx: -tz, nz: tx }; };
  return { P, cum, len, at }; }
const arcPts = (cx, cz, R, a0, a1, step = 1.2) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * R / step)), o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push([cx + R * Math.cos(a), cz + R * Math.sin(a)]); } return o; };

// ── textures (baked once) ───────────────────────────────────────────────────────────────────────────────
const rep = (t, k) => { for (const n of ['map', 'normalMap', 'roughnessMap']) if (t[n]) t[n].repeat.set(1 / k, 1 / k); return t; };
const rockTex = () => memo('rock74', () => rep(M.bake(512, (u, v) => {
  const big = M.pn(u, v, 3, 1.3), mid = M.pn(u, v, 9, 4.1), fine = hash2(Math.floor(u * 512), Math.floor(v * 512)), blot = M.pn(u, v, 5, 7.7), lump = M.pn(u, v, 6, 3.3);
  const crack = 1 - sst(0, .022, Math.abs(M.pn(u, v, 4, 11.1) - .5)), pit = sst(.68, .8, M.pn(u, v, 20, 9.3));
  const k = .8 + (big - .5) * .24 + (mid - .5) * .16 + (blot - .5) * .14 + (fine - .5) * .07 - pit * .16 - crack * .3;
  return [k * .985, k * .99, k, .5 + big * .3 + lump * .35 + mid * .2 - pit * .3 - crack * .4 + fine * .04, .86 + pit * .08]; }, { strength: 4.2, rough: true }), 3.0));
const graniteTex = () => memo('gran74', () => rep(M.bake(256, (u, v) => { const sp = hash2(Math.floor(u * 256), Math.floor(v * 256)), m = M.pn(u, v, 5, 2.2), f = M.pn(u, v, 17, 5.5);
  const k = .80 + m * .12 + (f - .5) * .12 + (sp > .93 ? -.16 : sp < .05 ? .10 : 0); return [k, k * .985, k * .97, .5 + m * .3 + f * .2, .78]; }, { strength: 1.6, rough: true }), 1.4));
const ashlarTex = () => memo('ashlar74', () => rep(M.bake(512, (u, v) => {
  const row = Math.floor(v * 4), fv = v * 4 - row, uu = u * 2 + (row % 2) * .5, col = Math.floor(uu), fu = uu - col, id = hash2(((col % 2) + 2) % 2 + row * 7.1, row * 3.3);
  const e = Math.min(fu * 1.2, (1 - fu) * 1.2, fv * .6, (1 - fv) * .6), bev = sst(0, .04, e), mortar = e < .014, n = M.pn(u, v, 8, 3.1);
  const k = mortar ? .30 : (.66 + id * .24 + (n - .5) * .14) * (.8 + .2 * bev); return [k, k * .975, k * .95, mortar ? 0 : .35 + .55 * bev + n * .1, .9]; }, { strength: 4.5, rough: true }), 2.4));
const snowTex = () => memo('snow74', () => rep(M.bake(256, (u, v) => { const a = M.pn(u, v, 4, 1.1), b = M.pn(u, v, 13, 6.3), g = hash2(Math.floor(u * 256), Math.floor(v * 256));
  const k = .95 + (a - .5) * .05 + (g - .5) * .03; return [k * .985, k * .99, k, a * .7 + b * .3, .78]; }, { strength: 1.4, rough: true }), 5));
const ballastTex = () => memo('ballast74', () => { const pal = L.PAL.ballast.map(M.rgb), N = 48;
  return rep(M.bake(512, (u, v) => { const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ((xi + i) % N + N) % N, cy = ((yi + j) % N + N) % N, px = xi + i + .15 + .7 * hash2(cx, cy), py = yi + j + .15 + .7 * hash2(cx + 31, cy + 17), d = Math.hypot(x - px, y - py);
      if (d < d1) { d2 = d1; d1 = d; id = hash2(cx + 5, cy + 9); } else if (d < d2) d2 = d; }
    const edge = sst(0, .22, d2 - d1), c = mulc(pal[Math.floor(id * pal.length) % pal.length], (.75 + .4 * hash2(id * 91, id * 37)) * (.62 + .38 * edge));
    const sn = sst(.46, .62, M.pn(u, v, 5, 8.8) * .75 + (1 - edge) * .42), cc = mixc(c, [.93, .95, .98], sn);
    return [cc[0], cc[1], cc[2], edge * (1 - d1 * .6) * (1 - sn * .6) + sn * .45, .9]; }, { strength: 4, rough: true }), 2.2); });

// ── materials ───────────────────────────────────────────────────────────────────────────────────────────
function makeMats(ctx) { return memo('mats74', () => { const rt = rockTex(), gt = graniteTex(), at = ashlarTex(), st = snowTex(), bt = ballastTex();
  const std = o => new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });
  return {
    rock: std({ map: rt.map, normalMap: rt.normalMap, roughnessMap: rt.roughnessMap, vertexColors: true, normalScale: new THREE.Vector2(1.15, 1.15), envMapIntensity: 1.0 }),
    granite: std({ map: gt.map, normalMap: gt.normalMap, roughnessMap: gt.roughnessMap, vertexColors: true, normalScale: new THREE.Vector2(.8, .8), envMapIntensity: 1.0 }),
    ashlar: std({ map: at.map, normalMap: at.normalMap, roughnessMap: at.roughnessMap, vertexColors: true, normalScale: new THREE.Vector2(1.2, 1.2), envMapIntensity: .9 }),
    snow: std({ color: '#f3f6fc', map: st.map, normalMap: st.normalMap, roughness: .8, vertexColors: true, envMapIntensity: 1.15, normalScale: new THREE.Vector2(.7, .7) }),
    snowP: std({ color: '#f3f6fc', map: st.map, normalMap: st.normalMap, roughness: .8, envMapIntensity: 1.15, normalScale: new THREE.Vector2(.7, .7) }),
    ground: std({ color: '#f1f5fb', map: st.map, normalMap: st.normalMap, roughness: .84, vertexColors: true, envMapIntensity: 1.1, normalScale: new THREE.Vector2(.8, .8) }),
    ice: new THREE.MeshStandardMaterial({ color: '#d8e6f6', roughness: .12, metalness: 0, envMapIntensity: 1.6, emissive: new THREE.Color('#9fbbe0'), emissiveIntensity: .08 }),
    bed: std({ map: bt.map, normalMap: bt.normalMap, roughnessMap: bt.roughnessMap, normalScale: new THREE.Vector2(1.1, 1.1), envMapIntensity: .9 }),
    tie: M.wood({ col: '#4b3a2c', boards: 1, tile: 1, worn: .45, seed: 3, gap: .002 }),
    railSide: new THREE.MeshStandardMaterial({ color: new THREE.Color('#3e2c25'), roughness: .62, metalness: .65, envMapIntensity: .9 }),
    railHead: M.steel(.16), iron: M.iron(.42), ironRough: M.iron(.6),
    glow: M.lampGlow(1), glowSoft: M.lampGlow(.6),
    black: new THREE.MeshBasicMaterial({ color: new THREE.Color(.004, .005, .007), side: THREE.DoubleSide }),
    tree: std({ vertexColors: true, roughness: .9, envMapIntensity: .9 }),
    far: std({ vertexColors: true, roughness: .95, envMapIntensity: .9 }),
    boulder: std({ vertexColors: true, roughness: .9, envMapIntensity: 1, flatShading: true }),
  }; }); }
const SNOWC = lin('#f2f6fc'), SNOWB = lin('#dfe8f6');
// palette: blue-grey limestone (neutral base, the moon adds the blue), the odd beige block, saturated ochre veins, white snow
const ROCK = ['#9aa1aa', '#a8adb4', '#8e959f', '#b4b7bb', '#a0a6ae', '#878f99', '#aeb0b2', '#959ca6'].map(lin), WARM = lin('#b3a796'), OCHRE = ['#e8903a', '#d47c30', '#eea654', '#dc8842'].map(lin), GRAN = lin('#a2a3a6');

// ── TRAIN PATH ──────────────────────────────────────────────────────────────────────────────────────────
// plan view: straight / arc segments starting at the lower portal (0, −12), heading −Z. h = heading angle from +X toward +Z. Arc: turn > 0 = right (h increases), < 0 = left.
export function makePath() {
  const segs = []; let x = 0, z = FACE_Z, h = -PI / 2, s = 0;
  const line = len => { segs.push({ k: 0, s0: s, len, x, z, h }); x += Math.cos(h) * len; z += Math.sin(h) * len; s += len; };
  const arc = (R, turn) => { const sg = Math.sign(turn), len = R * Math.abs(turn), cx = x - sg * R * Math.sin(h), cz = z + sg * R * Math.cos(h);
    segs.push({ k: 1, s0: s, len, x, z, h, R, sg, cx, cz }); h += turn; x = cx + sg * R * Math.sin(h); z = cz - sg * R * Math.cos(h); s += len; };
  // upper portal mouth: x = 1.5; the exit arc of radius RE, turned 50° toward +X, ends on the ledge at z = −8.5 → arc centre (cex, cez); the south branch of the loop runs along x = cex − RE
  const zm = LEDGE_Z - RE * (1 - Math.cos(50 * D2R)), cex = 1.5 + RE * Math.sin(50 * D2R), cez = zm - RE * Math.cos(50 * D2R), xL3 = cex - RE;
  const a = 4, r1 = 12, target = 110;                                                        // lasso: loop length SL = 110 m (a 6-car train of 119.7 m overlaps itself)
  const k0 = a + r1 * PI / 2 + 1.5 * PI * (xL3 + r1) + (cez - FACE_Z + a + 2 * r1 + xL3) + RE * 40 * D2R, k1 = 2 + 1.5 * PI;
  const c = (target - k0) / k1, r2 = xL3 + r1 + c, d = cez - FACE_Z + a + r1 + r2;
  line(a); arc(r1, -PI / 2); line(c); arc(r2, 1.5 * PI); line(d); arc(RE, -40 * D2R);
  const SL = s, mouth = { x, z, h };
  arc(RE, -50 * D2R); const sLedge = s; line(64 - x); const sCorner = s; arc(34, -PI / 2); const sSide = s; line(1e4);
  const plan = s => { if (s < 0) return { x: 0, z: FACE_Z - s, h: -PI / 2, k: 0 };
    let lo = 0, hi = segs.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].s0 <= s) lo = m; else hi = m - 1; }
    const g = segs[lo], u = s - g.s0;
    if (!g.k) return { x: g.x + Math.cos(g.h) * u, z: g.z + Math.sin(g.h) * u, h: g.h, k: 0 };
    const hh = g.h + g.sg * u / g.R; return { x: g.cx + g.sg * g.R * Math.sin(hh), z: g.cz - g.sg * g.R * Math.cos(hh), h: hh, k: g.sg / g.R }; };
  // profile: rail head rises 0.30 → 8.30 within the loop, climb with 15 m transition curves (steepest 5.5 %)
  const E = 15, GR = UPY / (SL - E);
  const yAt = s => s <= 0 ? RT : s >= SL ? UPY + RT : s < E ? RT + GR * s * s / (2 * E) : s > SL - E ? UPY + RT - GR * (SL - s) ** 2 / (2 * E) : RT + GR * (E / 2 + s - E);
  const ySl = s => s <= 0 || s >= SL ? 0 : s < E ? GR * s / E : s > SL - E ? GR * (SL - s) / E : GR;
  const path = s => { const q = plan(s), g = ySl(s), dir = V3(Math.cos(q.h), g, Math.sin(q.h)).normalize(), up = V3(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
    return { p: V3(q.x, yAt(s), q.z), dir, up }; };
  return { path, plan, yAt, SL, segs, mouth, ce: [cex, cez], sLedge, sCorner, sSide, loop: { a, r1, c, r2, d } };
}

// ── MASSIF BEDS (shared by the wall, the towers and the spires) ─────────────────────────────────────────
// Beds 0.45-6 m thick with thin ochre veins 0.16-0.44 m between them (softer, set back). Boundaries are parallel, slightly tilted (1.2° toward +X, 0.6° toward −Z) and wavy surfaces,
// so the bands run across the wall, towers and spires alike. Protruding hard beds (overhangs with icicles) are chosen by each wall separately, so that no ring forms around the mountain.
const TX = -.021, TZ = .011;
const wav = (x, z) => .42 * Math.sin(x * .041 + z * .017 + 1.3) + .24 * Math.sin(x * .113 - z * .062 + .4);
const BEDS = (() => { const R = rng(7401), b = []; let y = -3, since = 0;
  while (y < 190) { let h, kind = 'r';
    if (since >= 2 && R() < .4) { h = .34 + R() * .44; kind = 'o'; since = 0; }
    else { const q = R(); h = q < .24 ? .6 + R() * .7 : q < .72 ? 1.4 + R() * 2.2 : 3.6 + R() * 2.4; since++; }
    b.push({ y, h, kind, ci: Math.floor(R() * 997) }); y += h; }
  b.push({ y, h: 99, kind: 'r', ci: 0 }); return b; })();
const hn = (x, z) => (fbm(x * .19 + 5.1, z * .19 + 2.7, 3) - .5) * 2, BAMP = k => .3 + .22 * Math.sin(k * .83);   // small waviness of the boundaries (beds are not ruler-straight)
const bedB = (k, x, z) => { const kk = Math.max(0, Math.min(BEDS.length - 1, k)); return BEDS[kk].y + TX * x + TZ * z + wav(x, z) + hn(x, z) * BAMP(kk); };      // bottom of bed k at point (x, z)
const bedAt = (y, x, z) => { const yy = y - TX * x - TZ * z - wav(x, z) - hn(x, z) * .3; let lo = 0, hi = BEDS.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (BEDS[m].y <= yy) lo = m; else hi = m - 1; } return lo; };
const bedCol = (k, R) => { const b = BEDS[k]; if (b.kind === 'o') return mulc(OCHRE[(b.ci + Math.floor(R() * 2)) % OCHRE.length], .9 + R() * .2);
  const c = ROCK[(b.ci + Math.floor(R() * 3)) % ROCK.length]; return mulc(R() < .16 ? mixc(c, WARM, .55) : c, .86 + R() * .24); };

// BED PRISM: a horizontal slab with outline poly [[x, z]…] (any orientation), bottom yb(x, z), top yt(x, z); top edges chamfered by ct, bottom edges by cb (rounded, chipped edges catch
// the moonlight), colour col, lower rim darkened to ao (depth between beds). bottom = also build the underside (overhangs are seen from below). cn(x, y, z) = optional colour modulation, bul = side bulge (cushion look).
function prism(A, poly, yb, yt, ct, cb, col, ao = .78, bottom = true, cn = null, bul = 0) {
  // repeated points (a block end with radius 0 repeats its corner) are dropped first: a repeated corner turned the chamfer inset into a bow-tie
  let P = poly.filter((p, i) => { const q = poly[(i + poly.length - 1) % poly.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-5; }); const n = P.length; if (n < 3) return 0;
  let ar = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; }
  if (Math.abs(ar) < 1e-4) return 0; if (ar < 0) P = P.slice().reverse();
  const It = ct > 0 ? inset(P, ct) : P, Ib = cb > 0 ? inset(P, cb) : P, V = (p, y) => [p[0], y, p[1]];
  const yB = P.map(p => yb(p[0], p[1])), yT = P.map((p, i) => Math.max(yt(p[0], p[1]), yB[i] + .04));
  const cB0 = mulc(col, ao), cM0 = mulc(col, .5 + ao * .5), cT0 = mulc(col, 1.04), K = cn ? (c, p) => mulc(c, cn(p[0], p[1], p[2])) : c => c;
  let cum = 0;
  const NV = bul > 0 ? P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l0 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l1 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const nx = (p[1] - a[1]) / l0 + (b[1] - p[1]) / l1, nz = -(p[0] - a[0]) / l0 - (b[0] - p[0]) / l1, l = Math.hypot(nx, nz) || 1; return [nx / l, nz / l, .55 + .9 * hash2(p[0] * 3.1 + 7.7, p[1] * 2.7 - 1.3)]; }) : null;
  const ring = (i, y0, y1, t) => { const p = P[i], y = y0 + (y1 - y0) * t; if (!NV || t <= 0 || t >= 1) return [p[0], y, p[1]]; const s = bul * Math.min(4, y1 - y0) * Math.sin(PI * t) * NV[i][2]; return [p[0] + NV[i][0] * s, y, p[1] + NV[i][1] * s]; };
  const nb = NV ? 3 : 1;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[i], b = P[j], dx = b[0] - a[0], dz = b[1] - a[1], Le = Math.hypot(dx, dz); if (Le < 1e-5) continue;
    const ox = dz / Le, oz = -dx / Le, u0 = cum, u1 = cum + Le; cum = u1;
    const ta = Math.min(ct, (yT[i] - yB[i]) * .45), tb = Math.min(ct, (yT[j] - yB[j]) * .45), ba = Math.min(cb, (yT[i] - yB[i]) * .3), bb = Math.min(cb, (yT[j] - yB[j]) * .3);
    const a1 = V(a, yB[i] + ba), b1 = V(b, yB[j] + bb), a2 = V(a, yT[i] - ta), b2 = V(b, yT[j] - tb);
    for (let q = 0; q < nb; q++) { const t0 = q / nb, t1 = (q + 1) / nb, A0 = ring(i, a1[1], a2[1], t0), B0 = ring(j, b1[1], b2[1], t0), B1 = ring(j, b1[1], b2[1], t1), A1 = ring(i, a1[1], a2[1], t1);
      const c0 = mixc(cM0, col, t0), c1 = mixc(cM0, col, t1); A.quad3(A0, B0, B1, A1, [u0, A0[1]], [u1, B0[1]], [u1, B1[1]], [u0, A1[1]], K(c0, A0), K(c0, B0), K(c1, B1), K(c1, A1), [ox, 0, oz]); }
    if (ct > 0) { const p = It[i], q = It[j], a3 = V(p, yt(p[0], p[1])), b3 = V(q, yt(q[0], q[1])); A.quad3(a2, b2, b3, a3, [u0, a2[1]], [u1, b2[1]], [u1, b3[1] + ct], [u0, a3[1] + ct], K(col, a2), K(col, b2), K(cT0, b3), K(cT0, a3), [ox * .7, .7, oz * .7]); }
    if (cb > 0) { const p = Ib[i], q = Ib[j], a0 = V(p, yb(p[0], p[1])), b0 = V(q, yb(q[0], q[1])); A.quad3(a0, b0, b1, a1, [u0, a0[1] - cb], [u1, b0[1] - cb], [u1, b1[1]], [u0, a1[1]], K(cB0, a0), K(cB0, b0), K(cM0, b1), K(cM0, a1), [ox * .7, -.7, oz * .7]); } }
  const tri = Q => THREE.ShapeUtils.triangulateShape(Q.map(q => new THREE.Vector2(q[0], q[1])), []);
  for (const t of tri(It)) { const p = It[t[0]], q = It[t[1]], r = It[t[2]], P0 = V(p, yt(p[0], p[1])), P1 = V(q, yt(q[0], q[1])), P2 = V(r, yt(r[0], r[1])); A.tri3(P0, P1, P2, p, q, r, K(cT0, P0), K(cT0, P1), K(cT0, P2), [0, 1, 0]); }
  if (bottom) for (const t of tri(Ib)) { const p = Ib[t[0]], q = Ib[t[1]], r = Ib[t[2]]; A.tri3(V(p, yb(p[0], p[1])), V(q, yb(q[0], q[1])), V(r, yb(r[0], r[1])), p, q, r, cB0, cB0, cB0, [0, -1, 0]); }
  return n;
}
// outer edge of a block: points [u, f] from u0 to u1; ends rounded by r0 / r1 (fissures), middle bulged by bul (rounded column), chip jitter jit, and occasionally a broken-out piece
function edgeUF(R, u0, u1, f, r0, r1, bul, jit, step, wv = null) {
  const W = u1 - u0; r0 = Math.min(r0, W * .4); r1 = Math.min(r1, W * .4);
  const out = [], n0 = r0 > .25 ? 3 : r0 > .02 ? 2 : 1, n1 = r1 > .25 ? 3 : r1 > .02 ? 2 : 1, mid = Math.max(1, Math.round((W - r0 - r1) / step));
  const chip = R() < .3 ? [u0 + r0 + R() * (W - r0 - r1) * .7, .3 + R() * 1.2, .1 + R() * .28] : null;
  for (let i = 0; i < n0; i++) { const a = i / n0 * PI / 2; out.push([u0 + r0 * (1 - Math.cos(a)), f - r0 * (1 - Math.sin(a)) + (i ? (R() - .5) * jit : 0)]); }
  for (let i = 0; i <= mid; i++) { const t = i / mid, u = u0 + r0 + t * (W - r0 - r1); let ff = f + bul * Math.pow(Math.sin(PI * t), .7);
    if (i > 0 && i < mid) ff += (R() - .5) * 2 * jit; if (wv) ff += wv(u); if (chip && u > chip[0] && u < chip[0] + chip[1]) ff -= chip[2]; out.push([u, ff]); }
  for (let i = n1 - 1; i >= 0; i--) { const a = i / n1 * PI / 2; out.push([u1 - r1 * (1 - Math.cos(a)), f - r1 * (1 - Math.sin(a)) + (i ? (R() - .5) * jit : 0)]); }
  return out;
}
const mottle = (x, y, z) => .78 + .3 * fbm(x * .09 + y * .05 + 3.3, z * .09 - y * .04 + 1.7, 3) + .26 * (fbm(x * .42 + y * .31, z * .42 - y * .23, 2) - .5) + .1 * (hash2(Math.floor(x * 1.7 + y * .9), Math.floor(z * 1.7 - y * 1.3)) - .5);
const icicle = (I, R, x, y, z, r, l) => { const n = 5, tx = (R() - .5) * .08 * l, tz = (R() - .5) * .08 * l;
  for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2;
    I.tri([x + r * Math.cos(a0), y, z + r * Math.sin(a0)], [x + r * Math.cos(a1), y, z + r * Math.sin(a1)], [x + tx, y - l, z + tz], [0, 0], [1, 0], [.5, 1], [1, 1, 1], [Math.cos((a0 + a1) / 2), .1, Math.sin((a0 + a1) / 2)]); } };

// ROCK RING (wall or tower): beds (global layers) × blocks between fissures. Fissures run through a whole group of beds (3–18 m), which gives rounded columns; some fissures continue
// into the next group (long cracks), some are gullies (wide, with a recessed fill). A soft snow cushion lies on every exposed ledge, and icicles hang under the overhangs.
//   G = { len, closed, pos(u, f) → [x, z] (f = how far the face stands in front of the ring, m), back(u0, u1, fb) → points of the back edge from u1 to u0 }
//   o = { seed, y0, y1, f(u, y), lim(u, y) → [lo, hi]?, w: [min, max] column width, gH: [min, max] group height, dep, step, jit, bul, rc, gully, colAmp, bedAmp,
//         ovh (fraction of protruding beds), snowTop (snow width on the top bed; ≥ 50 = the whole top), ice (0–1), skip(u, y, p)?, forced: [u…] (gullies), endR: [r0, r1], crag (0–1) }
//   → { q(u, y) → face offset f (null outside), terr: [[x, y, z, width]…] (wide snowy ledges: spots for trees), gul: [[x, z]…] (gully feet), n (number of blocks) }
function rockRing(A, S, I, G, o) {
  const R = rng(o.seed), R2 = rng(o.seed * 7 + 3), L = G.len, step = o.step ?? 1, jit = o.jit ?? .08, dep = o.dep ?? 4, w0 = o.w[0], w1 = o.w[1], rc = o.rc ?? .35, colAmp = o.colAmp ?? .35, bedAmp = o.bedAmp ?? .12;
  let kLo = 1e9, kHi = -1; for (let i = 0; i <= 24; i++) { const p = G.pos(L * i / 24, 0); kLo = Math.min(kLo, bedAt(o.y0, p[0], p[1])); kHi = Math.max(kHi, bedAt(o.y1 + (o.crag ? 3.2 : 0), p[0], p[1])); }
  const protAt = k => BEDS[k].kind === 'r' && BEDS[k].h < 2.8 && hash2(k * 1.37 + o.seed, o.seed * .71) < (o.ovh ?? .1) ? .28 + hash2(k + .5, o.seed + .3) * .42 : 0;
  const groups = []; for (let k = kLo; k <= kHi; ) { const gh = o.gH[0] + R() * (o.gH[1] - o.gH[0]); let h = 0, kb = k; while (kb <= kHi && h < gh) { h += Math.min(BEDS[kb].h, 6); kb++; } groups.push([k, kb - 1]); k = kb; }
  const beds = new Map(), add = (k, b) => { if (!beds.has(k)) beds.set(k, []); beds.get(k).push(b); };
  const wrapU = u => G.closed ? ((u % L) + L) % L : u;
  let prevJ = [], n = 0; const gul = []; const R1 = R;
  for (const [ka, kb] of groups) {
    const J = [];
    for (const u of o.forced || []) J.push({ u: wrapU(u), g: true, f: true });
    for (const j of prevJ) if (!j.f && j.e === undefined && R() < (o.persist ?? .25)) J.push({ u: wrapU(j.u + (R() - .5) * .25), g: j.g && R() < .6 });
    for (let u = -R() * w1; u < L; ) { u += Math.exp(Math.log(w0) + R() * Math.log(w1 / w0)); if (u < L - w0 * .4 || G.closed) J.push({ u: wrapU(u), g: R() < (o.gully ?? .08) }); }
    J.sort((a, b) => (b.f ? 1 : 0) - (a.f ? 1 : 0) || a.u - b.u);
    const keep = []; for (const j of J) { const dd = q => { const d = Math.abs(q.u - j.u); return G.closed ? Math.min(d, L - d) : d; }; if (!keep.some(q => dd(q) < w0 * .55)) keep.push(j); }
    keep.sort((a, b) => a.u - b.u);
    const js = G.closed ? keep : [{ u: 0, e: 0 }, ...keep.filter(j => j.u > .4 && j.u < L - .4), { u: L, e: 1 }];
    for (const j of js) if (j.e === undefined) { j.gap = j.g ? .45 + R() * .8 : .03 + R() * .05; j.r = j.g ? .9 + R() * .9 : rc * (.3 + R() * .9); }
    const blocks = [], nbk = G.closed ? js.length : js.length - 1;
    for (let i = 0; i < nbk; i++) { const ja = js[i], jb = G.closed ? js[(i + 1) % js.length] : js[i + 1];
      const ua = ja.u + (ja.e === 0 ? 0 : ja.gap / 2), ub = (G.closed && i === js.length - 1 ? jb.u + L : jb.u) - (jb.e === 1 ? 0 : jb.gap / 2);
      // a piece narrower than 0.45 m between two fissures (or a fissure and the end of the wall) is still built, as a thin column with its own random stream
      // (so every other block keeps its exact shape). Dropping it left an open slot into the hollow massif.
      if (ub - ua < .45) { if (ub - ua > .02) blocks.push({ ua, ub, ra: 0, rb: 0, col: (R2() - .5) * 2 * colAmp, bul: 0, crag: 0, thin: true }); continue; }
      blocks.push({ ua, ub, ra: ja.e === 0 ? (o.endR?.[0] ?? 0) : ja.r, rb: jb.e === 1 ? (o.endR?.[1] ?? 0) : jb.r, col: (R() - .5) * 2 * colAmp + (R() < .07 ? .5 + R() * .6 : 0),
        bul: (o.bul ?? .22) * (.3 + R()), crag: o.crag && R() < o.crag ? (o.cragLo && R() < .45 ? -o.cragLo * (.3 + R() * .7) : .6 + R() * 2.4) : 0 }); }
    for (const j of js) if (j.g) { const hw = j.r * .75 + j.gap / 2; blocks.push({ ua: j.u - hw, ub: j.u + hw, ra: .25, rb: .25, col: -(1.0 + R() * 1.4), bul: .1, fill: true, crag: 0 });
      if (o.y0 < .5 && ka === groups[0][0]) gul.push(G.pos(j.u, o.f(j.u, 1) - .6)); }
    for (let k = ka; k <= kb; k++) for (const b of blocks) {
      const R = b.thin ? R2 : R1;
      const um = (b.ua + b.ub) / 2, pm = G.pos(um, 0), x = pm[0], z = pm[1], yTopB = o.y1 + b.crag;
      const bk = bedB(k, x, z), bk1 = bedB(k + 1, x, z); if (bk1 <= o.y0 + .3 || bk >= yTopB - .3) continue;
      const first = bk <= o.y0 + .3, last = bk1 >= yTopB - .3, y0 = o.y0;
      const ybF = first ? () => y0 : (xx, zz) => Math.max(y0 + .02, bedB(k, xx, zz)), ytF = last ? () => yTopB : (xx, zz) => Math.min(yTopB, bedB(k + 1, xx, zz));
      const yc0 = first ? y0 : bk, yc1 = last ? yTopB : bk1, ym = (yc0 + yc1) / 2;
      if (o.skip && o.skip(um, ym, pm)) continue;
      const sb = o.stepBack ?? .12, rel = (k - ka) - (kb - ka) / 2;
      let f = o.f(um, ym) + b.col + (R() - .5) * 2 * bedAmp - sb * rel * (.6 + R() * .8) + protAt(k) + (BEDS[k].kind === 'o' ? -.04 - R() * .06 : 0);
      if (o.lim) { const l = o.lim(um, ym); if (l) f = Math.max(l[0], Math.min(l[1], f)); }
      const wa = o.wav ?? 0, wsd = o.seed * .131 + k * .37, E = edgeUF(R, b.ua, b.ub, f, b.ra, b.rb, b.bul, jit, step, wa > 0 ? u => wa * (fbm(u * .32 + wsd, wsd * .7, 2) - .5) * 2 : null); let fmin = 1e9; for (const e of E) fmin = Math.min(fmin, e[1]); const fb = fmin - dep;
      const th = yc1 - yc0, ct = BEDS[k].kind === 'o' ? .05 : Math.min(o.ctMax ?? .42, .07 + th * .085) * (.75 + R() * .5);
      prism(A, [...E.map(e => G.pos(e[0], e[1])), ...G.back(b.ua, b.ub, fb)], ybF, ytF, ct, ct * .62, bedCol(k, R), .62, true, mottle, BEDS[k].kind === 'o' ? 0 : (o.cush ?? .06) * (.6 + R() * .8)); n++;
      add(k, { ua: b.ua, ub: b.ub, E, fb, ybF, ytF, last, fill: !!b.fill, ct, R });
    }
    prevJ = keep;
  }
  const fAt = (k, u) => { const L2 = beds.get(k); if (!L2) return -1e9; let best = -1e9; u = wrapU(u);
    for (const b of L2) { let uu = u; if (G.closed && uu < b.ua) uu += L; if (uu < b.ua || uu > b.ub) continue; const E = b.E;
      for (let i = 0; i < E.length - 1; i++) if (uu >= E[i][0] && uu <= E[i + 1][0]) { const t = (uu - E[i][0]) / Math.max(1e-6, E[i + 1][0] - E[i][0]), f = E[i][1] + (E[i + 1][1] - E[i][1]) * t; if (f > best) best = f; break; } }
    return best; };
  // snow on exposed ledges (a cushion with strongly chamfered edges); wide ledges are remembered for trees
  const terr = [], full = (o.snowTop ?? 0) >= 50;
  for (const [k, L2] of beds) for (const b of L2) {
    const R = b.R;
    const E = b.E, ex = E.map(e => b.last ? (o.snowTop ?? 0) : e[1] - fAt(k + 1, e[0]));
    let i = 0; while (i < E.length) { if (ex[i] < .1) { i++; continue; } let j = i; while (j + 1 < E.length && ex[j + 1] >= .1) j++;
      if (j > i) { const run = E.slice(i, j + 1), er = ex.slice(i, j + 1), em = Math.max(...er);
        const outer = run.map(e => G.pos(e[0], e[1] + .035));
        const inner = b.last && full ? G.back(run[run.length - 1][0], run[0][0], b.fb) : run.map((e, q) => G.pos(e[0], Math.max(b.fb + .05, e[1] - Math.max(.12, er[q] + .25)))).reverse();
        const th = Math.min(.62, .12 + Math.min(em, 2.5) * .22) * (.85 + R() * .3);
        prism(S, [...outer, ...inner], (x, z) => b.ytF(x, z) - .03, (x, z) => b.ytF(x, z) + th, th * .7, 0, mulc(SNOWC, .95 + R() * .07), 1, true);
        if (em > 2.5 && !(b.last && full)) { const mid = run[Math.floor(run.length / 2)], p = G.pos(mid[0], mid[1] - Math.min(em, 12) * .5); terr.push([p[0], b.ytF(p[0], p[1]), p[1], Math.min(em, 12)]); } }
      i = j + 1; } }
  // icicles: under protruding beds (overhang above the bed below) and occasionally from the snow edge of a wide ledge
  if (o.ice > 0) for (const [k, L2] of beds) for (const b of L2) { if (b.fill) continue; const E = b.E, R = b.R;
    for (let i = 0; i < E.length - 1; i++) { const e = E[i], ov = e[1] - fAt(k - 1, e[0] + .01), ex = b.last ? 0 : e[1] - fAt(k + 1, e[0]);
      const segL = Math.hypot(E[i + 1][0] - e[0], E[i + 1][1] - e[1]), cnt = Math.round(segL / .22);
      for (let c = 0; c < cnt; c++) { const t = (c + R()) / Math.max(1, cnt), u = e[0] + (E[i + 1][0] - e[0]) * t, ff = e[1] + (E[i + 1][1] - e[1]) * t;
        if (ov > .18 && R() < o.ice) { const p = G.pos(u, ff - b.ct * .4), l = R() < .3 ? .35 + R() * .5 : .08 + R() * .25; icicle(I, R, p[0], b.ybF(p[0], p[1]) + .03, p[1], .025 + l * .045, l); }
        else if (ex > .5 && R() < o.ice * .22) { const p = G.pos(u, ff + .05), l = .1 + R() * .35; icicle(I, R, p[0], b.ytF(p[0], p[1]) + .02, p[1], .02 + l * .04, l); } } } }
  const q = (u, y) => { const p = G.pos(u, 0), k = bedAt(y, p[0], p[1]); for (const kk of [k, k + 1, k - 1]) { const f = fAt(kk, u); if (f > -1e8) return f; } return null; };
  return { q, terr, gul, n };
}

// MASSIF TOWER around (x, z): sectors of 38–78° (pillars) have their own setbacks at different heights (no concentric rings), sector boundaries are gullies; radius r0 at the foot (+ sector lobe), rTop at the top.
function towerProf(T) {
  const R = rng(T.seed), r0 = T.r0, secs = []; let a = R() * 2 * PI; const aEnd = a + 2 * PI;
  while (a < aEnd - .3) { let w = (26 + R() * 34) * D2R; if (aEnd - (a + w) < .4) w = aEnd - a; secs.push({ a0: a, a1: a + w }); a += w; }
  const span = T.H - T.y0, foot = T.foot ?? 5, sd = T.seed * .37;
  for (const s of secs) { const n = Math.max(1, Math.round(span / (9 + R() * 10))), wts = [...Array(n)].map(() => .25 + R() * R() * 1.6), tw = wts.reduce((p, q) => p + q, 0);
    s.lobe = (R() - .35) * T.lobe * 1.7; s.ys = []; s.dr = []; let y = T.y0 + foot;
    for (let i = 0; i < n; i++) { y += (span - foot) / n * (.5 + R() * .9); s.ys.push(Math.min(T.H - 2.5, y)); s.dr.push(wts[i] / tw); } }
  const secOf = th => { const t = ((th - secs[0].a0) % (2 * PI) + 2 * PI) % (2 * PI) + secs[0].a0; for (const s of secs) if (t >= s.a0 && t < s.a1) return s; return secs[secs.length - 1]; };
  const rB = th => r0 * (1 + .8 * (fbm(Math.cos(th) * 1.3 + sd, Math.sin(th) * 1.3 + sd * 1.3, 3) - .5) + .12 * Math.sin(2 * th + sd));      // wavy (non-circular) plan
  const dA = sd * 2.1, dM = T.drift ?? 4.5;                                                                                              // the tower centre drifts with height (not a cylinder)
  const prof = (th, y) => { const s = secOf(th); let fr = 1; for (let i = 0; i < s.ys.length; i++) if (y > s.ys[i]) fr -= s.dr[i];
    const q = (y - T.y0) / span, dr = dM * sst(0, 1, q) * Math.cos(th - dA - q * 1.3);
    return Math.max(3, T.rTop + (rB(th) + s.lobe - T.rTop) * Math.max(0, fr) - .02 * (y - T.y0) + dr); };
  const G = { len: 2 * PI * r0, closed: true, pos: (u, f) => { const t = u / r0; return [T.x + (r0 + f) * Math.cos(t), T.z + (r0 + f) * Math.sin(t)]; }, back: () => [[T.x, T.z]] };
  return { ...T, secs, prof, G };
}
function towerBuild(A, S, I, T, hidden) {
  return rockRing(A, S, I, T.G, { seed: T.seed * 13 + 5, y0: T.y0, y1: T.H, f: (u, y) => T.prof(u / T.r0, y) - T.r0, forced: T.secs.map(s => s.a0 * T.r0), w: T.w || [9, 22], gH: [7, 18],
    step: T.step || 1.3, jit: .05, bul: .15, rc: .35, gully: .07, colAmp: .6, bedAmp: .3, stepBack: .3, wav: .55, ovh: .14, snowTop: 1e3, ice: T.ice || 0, dep: 6, ctMax: .42, crag: .1, cush: .07, persist: .3, skip: hidden ? (u, y) => hidden(T, u / T.r0, y) : null });
}

// CROWN SPIRE: one continuous rock spike (not a stack of discs): an irregular cross-section that changes, twists and shifts smoothly with height, grooves at bed boundaries,
// ochre bands following the layers, snow on upward-facing facets (ledges in the grooves and on the shoulders), a broken sharp tip. Returns the tip point.
function needle(A, x0, z0, yb0, H, R0, seed) {
  const R = rng(seed), nv = 11, ang = R() * PI * 2, el = 1 + R() * .35, sd = seed * .71, shp = [...Array(nv)].map(() => .68 + R() * .55), cache = new Map();
  const colK = k => { if (!cache.has(k)) cache.set(k, bedCol(k, R)); return cache.get(k); };
  const prof = t => (1 - .14 * t) * (1 - sst(.5, 1.0, t) * .97) * (1 + .09 * Math.sin(t * 9 + sd) + .06 * Math.sin(t * 23 + sd * 2));
  const ys = []; for (let y = yb0; y < yb0 + H - .2; y += .55) ys.push(y); ys.push(yb0 + H);
  const rings = ys.map(yy => { const t = (yy - yb0) / H, k = bedAt(yy, x0, z0), d0 = yy - bedB(k, x0, z0), d1 = bedB(k + 1, x0, z0) - yy;
    const gr = 1 - .11 * (Math.exp(-((d0 / .25) ** 2)) + Math.exp(-((d1 / .25) ** 2))), r = R0 * prof(t) * gr;
    const cx = x0 + (fbm(t * 2.2 + sd, sd, 2) - .5) * 3.5 * t, cz = z0 + (fbm(sd + 3, t * 2.2 + sd, 2) - .5) * 3.5 * t, tw = ang + t * .7, ct = Math.cos(tw), st = Math.sin(tw);
    const pts = shp.map((s, i) => { const a = i / nv * 2 * PI, rr = r * s * (1 + .26 * (fbm(Math.cos(a) * 1.4 + sd + yy * .06, Math.sin(a) * 1.4 + yy * .045, 2) - .5) * 2), ex = Math.cos(a) * rr * el, ez = Math.sin(a) * rr;
      return [cx + ex * ct - ez * st, yy, cz + ex * st + ez * ct]; });
    return { pts, k, c: [cx, yy, cz] }; });
  for (let j = 0; j < rings.length - 1; j++) { const a = rings[j], b = rings[j + 1], ca = colK(a.k), cb = colK(b.k);
    for (let i = 0; i < nv; i++) { const i2 = (i + 1) % nv, p0 = a.pts[i], p1 = a.pts[i2], p2 = b.pts[i2], p3 = b.pts[i];
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const ox = (p0[0] + p1[0]) / 2 - a.c[0], oz = (p0[2] + p1[2]) / 2 - a.c[2]; if (nx * ox + nz * oz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const snow = ny > .5 ? SNOWC : null, u0 = i * .9, u1 = (i + 1) * .9;
      A.quad3(p0, p1, p2, p3, [u0, p0[1]], [u1, p1[1]], [u1, p2[1]], [u0, p3[1]], snow || mulc(ca, mottle(...p0)), snow || mulc(ca, mottle(...p1)), snow || mulc(cb, mottle(...p2)), snow || mulc(cb, mottle(...p3)), [ox, 0, oz]); } }
  const L = rings[rings.length - 1], tip = [L.c[0] + (R() - .5) * .4, L.c[1] + .5 + R() * .7, L.c[2] + (R() - .5) * .4];
  for (let i = 0; i < nv; i++) { const p0 = L.pts[i], p1 = L.pts[(i + 1) % nv], ox = (p0[0] + p1[0]) / 2 - L.c[0], oz = (p0[2] + p1[2]) / 2 - L.c[2];
    A.tri(p0, p1, tip, [0, 0], [1, 0], [.5, 1], colK(L.k), [ox, .3, oz]); }
  return V3(tip[0], tip[1], tip[2]);
}
// snow cap on top of a step: outline polygon (+ back side), inset by ins
function capMesh(pts, y, ins, mat) { const P = pl(pts), q = pts.map((p, i) => { const a = P.at(P.cum[i]); return [p[0] - a.nx * ins, p[1] - a.nz * ins]; });
  const sh = new THREE.Shape(q.map(p => new THREE.Vector2(p[0], -p[1]))), g = new THREE.ShapeGeometry(sh, 1); g.rotateX(-PI / 2); g.translate(0, y, 0);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m; }

// ── PORTAL (local coordinates: origin = centre of the mouth on the formation, rock face z = 0, outward +Z, x to the right when looking into the tunnel) ────
function portal(ctx, mats, o) {
  const g = new THREE.Group(), A = new Acc(), S = new Acc(), I = new Acc(), R = rng(o.seed), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1);
  const FWL = o.FWL, FWR = o.FWR, gc = () => { const k = .84 + R() * .28; return [GRAN[0] * k, GRAN[1] * k * (1 + (R() - .5) * .03), GRAN[2] * k * (1 + (R() - .5) * .05)]; };
  const stone = (poly, z0, z1, ch = .045) => slab(A, poly, z1 - z0, ch, V3(0, 0, z0), X, Y, Z, gc(), [R() * 5, R() * 5]);
  const snowXZ = (x0, x1, z0, z1, y, th, ch = .5) => slab(S, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], th, th * ch, V3(0, y, 0), X, Z, Y, mulc(SNOWC, .97 + R() * .05), [0, 0], true);
  const RO2 = RO + .02, ringX = y => { const dy = y - SPR; return dy >= RO2 ? 0 : Math.sqrt(RO2 * RO2 - dy * dy); }, KG = .36;
  // courses of blocks: plinth 0–0.6, five courses up to the springing at 3.9, six above it up to the ledge at 7.8
  const courses = [[0, .6, .72]]; for (let i = 0; i < 5; i++) courses.push([.6 + i * .66, 1.26 + i * .66, FT]); for (let i = 0; i < 6; i++) courses.push([SPR + i * .65, SPR + .65 + i * .65, FT]);
  for (const [yb, yt, fr] of courses) for (const side of [-1, 1]) { const xe = side < 0 ? FWL : FWR, above = yb >= SPR - 1e-6, kg = yt > SPR + RO - .45 ? KG : 0;
    let x = OW;
    if (above) { const xin = Math.max(ringX(yb), ringX(yt), kg), w = .7 + R() * .5, xo = Math.min(xe, xin + w), pts = [];
      for (let i = 0; i <= 5; i++) { const y = yb + (yt - yb) * i / 5; pts.push([Math.max(ringX(y), kg) + .0, y]); }
      const poly = [[xo, yb], [xo, yt], ...pts.reverse()]; stone(poly.map(p => [p[0] * side, p[1]]), 0, fr + (R() - .5) * .03); x = xo + .02; }
    while (x < xe - .25) { let w = .8 + R() * .75; if (xe - (x + w) < .45) w = xe - x; const x1 = Math.min(xe, x + w);
      stone([[x * side, yb + .012], [x1 * side, yb + .012], [x1 * side, yt - .012], [x * side, yt - .012]], 0, fr + (R() - .5) * .035); x = x1 + .02; } }
  // vault: 17 voussoirs, the keystone taller and protruding
  const NV = 17; for (let i = 0; i < NV; i++) { const key = i === 8, a0 = i * PI / NV + .006, a1 = (i + 1) * PI / NV - .006, am = (a0 + a1) / 2, ro = key ? 3.82 : RO, ri = OW;
    const P2 = (r, a) => [r * Math.cos(a), SPR + r * Math.sin(a)];
    const poly = key ? [P2(ri, a0), P2(ri, am), P2(ri, a1), [P2(RO, a1)[0], SPR + ro], [P2(RO, a0)[0], SPR + ro]] : [P2(ri, a0), P2(ri, am), P2(ri, a1), P2(ro, a1), P2(ro, am), P2(ro, a0)];
    stone(poly, 0, key ? .84 : .71, .05); if (key) snowXZ(P2(RO, a1)[0] + .02, P2(RO, a0)[0] - .02, .62, .86, SPR + ro, .06, .4); }
  // springing ledges (impost courses) and plinth
  for (const s of [-1, 1]) { const xs = [(OW - .1) * s, (OW + 1.3) * s].sort((a, b) => a - b); stone([[xs[0], 3.6], [xs[1], 3.6], [xs[1], 3.9], [xs[0], 3.9]], 0, .8, .04); snowXZ(xs[0] + .02, xs[1] - .02, .62, .82, 3.9, .06, .4); }
  // main cornice (two steps), parapet, coping slabs and snow
  stone([[-FWL - .1, 7.8], [FWR + .1, 7.8], [FWR + .1, 8.05], [-FWL - .1, 8.05]], 0, .86, .04);
  stone([[-FWL - .24, 8.05], [FWR + .24, 8.05], [FWR + .24, 8.36], [-FWL - .24, 8.36]], 0, 1.02, .055);
  snowXZ(-FWL - .2, FWR + .2, .84, 1.04, 8.36, .08, .45);
  { let x = -FWL; while (x < FWR - .3) { let w = 1.0 + R() * .6; if (FWR - x - w < .5) w = FWR - x; stone([[x + .01, 8.37], [x + w - .01, 8.37], [x + w - .01, 8.96], [x + .01, 8.96]], 0, .84 + (R() - .5) * .03); x += w; } }
  { let x = -FWL - .05; while (x < FWR + .05 - .2) { let w = 1.2 + R() * .7; if (FWR + .05 - x - w < .6) w = FWR + .05 - x; slab(A, [[x + .01, -.05], [x + w - .01, -.05], [x + w - .01, .94], [x + .01, .94]], .16, .03, V3(0, 8.96, 0), X, Z, Y, gc(), [R() * 4, 0], true);
      snowXZ(x - .02, x + w + .02, -.1, 1.0, 9.12, .18 + R() * .14, .55); x += w; } }
  // icicles under the cornice
  { const ic = (x, y, z, r, l) => { const n = 6, tilt = (R() - .5) * .06; for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2;
      I.tri([x + r * Math.cos(a0), y, z + r * Math.sin(a0)], [x + r * Math.cos(a1), y, z + r * Math.sin(a1)], [x + tilt, y - l, z + tilt * .5], [0, 0], [1, 0], [.5, 1], [1, 1, 1], [Math.cos((a0 + a1) / 2), .1, Math.sin((a0 + a1) / 2)]); } };
    for (let x = -FWL - .15; x < FWR + .15; x += .16 + R() * .3) { const l = R() < .25 ? .45 + R() * .5 : .1 + R() * .3; ic(x, 8.06, .96, .03 + l * .05, l); }
    for (let x = -FWL; x < FWR; x += .35 + R() * .5) { const l = .08 + R() * .22; ic(x, 7.81, .8, .025 + l * .05, l); } }
  // wing (left side only): an angled battered wall with a sloping top, coping slabs and snow, ending in a pier
  if (o.wingL) { const ang = 30 * D2R, U = V3(-Math.cos(ang), 0, Math.sin(ang)), Nn = V3(Math.sin(ang), 0, Math.cos(ang)), base = V3(-FWL + .1, 0, .32), LW = 6.2, h0 = 7.6, h1 = 2.2, top = a => h0 + (h1 - h0) * a / LW;
    for (let yb = 0; yb < h0 - .1; yb += .65) { const yt = yb + .65; let a = .05; const amax = Math.min(LW, (h0 - yb) / (h0 - h1) * LW);
      while (a < amax - .1) { let w = .8 + R() * .7; if (amax - a - w < .4) w = amax - a; const a1 = Math.min(amax, a + w), t0 = top(a), t1 = top(a1), y1 = Math.min(yt, t0) - .01;
        const poly = t1 >= yt ? [[a, yb + .012], [a1, yb + .012], [a1, yt - .012], [a, yt - .012]] : t0 >= yt ? [[a, yb + .012], [a1, yb + .012], [a1, t1], [a + (h0 - (yt) - (h0 - t0)) * 0 + (yt - t0) / (t1 - t0) * (a1 - a), yt - .012], [a, yt - .012]] : [[a, yb + .012], [a1, yb + .012], [a1, t1], [a, t0]];
        if (y1 > yb + .05) slab(A, poly, .8, .04, base.clone().addScaledVector(Nn, -.4), U, Y, Nn, gc(), [R() * 4, 0], true); a = a1 + .02; } }
    for (let a = 0; a < LW - .05; ) { let w = 1.2 + R() * .4; if (LW - a - w < .5) w = LW - a; const a1 = a + w, t0 = top(a), t1 = top(a1);
      slab(A, [[a, t0], [a1, t1], [a1, t1 + .26], [a, t0 + .26]], 1.0, .03, base.clone().addScaledVector(Nn, -.5), U, Y, Nn, gc(), [R() * 4, 0]);
      slab(S, [[a - .02, t0 + .26], [a1 + .02, t1 + .26], [a1 + .02, t1 + .26 + .22], [a - .02, t0 + .26 + .22]], 1.06, .1, base.clone().addScaledVector(Nn, -.52), U, Y, Nn, mulc(SNOWC, .97 + R() * .05), [0, 0]); a = a1; }
    const pe = base.clone().addScaledVector(U, LW + .35); slab(A, [[-.4, -.4], [.4, -.4], [.4, .4], [-.4, .4]], h1 + .55, .05, V3(pe.x, 0, pe.z), X, Z, Y, gc(), [0, 0]);
    snowXZ(pe.x - .46, pe.x + .46, pe.z - .46, pe.z + .46, h1 + .55, .24, .55); }
  // dark backing behind the blocks (the joints must not be see-through)
  { const sh = new THREE.Shape(); sh.moveTo(-FWL, 0); sh.lineTo(-OW - .04, 0); sh.lineTo(-OW - .04, SPR); sh.absarc(0, SPR, OW + .04, PI, 0, true); sh.lineTo(OW + .04, 0); sh.lineTo(FWR, 0); sh.lineTo(FWR, 7.85); sh.lineTo(-FWL, 7.85); sh.lineTo(-FWL, 0);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: false, curveSegments: 24 }); bg.translate(0, 0, -.32); const m = new THREE.Mesh(bg, mats.rock); m.material = new THREE.MeshStandardMaterial({ color: '#2a2e36', roughness: .95 }); g.add(m); }
  const mk = (acc, mat, cast = true) => { const m = new THREE.Mesh(acc.geo(), mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  mk(A, mats.granite); mk(S, mats.snow); mk(I, mats.ice, false);
  return { group: g, stats: A.count + S.count + I.count };
}
// tunnel lining (first ~9 m behind the mouth): a stone vault with a floor along the path, darkening with depth, ending in a black wall. s0 = mouth, s1 = inner end
export function lining(mats, path, s0, s1) {
  const A = new Acc(), prof = [], n = 26; prof.push([OW + .02, 0]); for (let i = 0; i <= n; i++) { const a = i / n * PI; prof.push([(OW + .02) * Math.cos(a), SPR + (OW + .02) * Math.sin(a)]); } prof.push([-(OW + .02), 0]);
  const cum = [0]; for (let i = 1; i < prof.length; i++) cum.push(cum[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));
  const N = Math.ceil(Math.abs(s1 - s0) / .5), fr = []; for (let i = 0; i <= N; i++) { const s = s0 + (s1 - s0) * i / N, q = path(s), r = V3(-q.dir.z, 0, q.dir.x).normalize(), f = q.p.clone().addScaledVector(q.up, -RT); fr.push({ s, f, r, u: q.up, dep: Math.abs(s - s0) }); }
  const P = (F, p) => [F.f.x + F.r.x * p[0] + F.u.x * p[1], F.f.y + F.r.y * p[0] + F.u.y * p[1], F.f.z + F.r.z * p[0] + F.u.z * p[1]];
  for (let i = 0; i < N; i++) { const a = fr[i], b = fr[i + 1], ka = .1 + .9 * Math.exp(-a.dep / 3.2), kb = .1 + .9 * Math.exp(-b.dep / 3.2);
    for (let j = 0; j < prof.length - 1; j++) { const pm = [(prof[j][0] + prof[j + 1][0]) / 2, (prof[j][1] + prof[j + 1][1]) / 2], cx = P(a, [0, SPR * .6]), mm = P(a, pm), ex = [cx[0] - mm[0], cx[1] - mm[1], cx[2] - mm[2]];
      A.quad(P(a, prof[j]), P(b, prof[j]), P(b, prof[j + 1]), P(a, prof[j + 1]), [a.dep, cum[j]], [b.dep, cum[j]], [b.dep, cum[j + 1]], [a.dep, cum[j + 1]], mulc([.95, .93, .9], (ka + kb) / 2), ex); }
    const fl = [[OW + .02, .005], [-(OW + .02), .005]]; A.quad(P(a, fl[0]), P(b, fl[0]), P(b, fl[1]), P(a, fl[1]), [a.dep, 0], [b.dep, 0], [b.dep, 5], [a.dep, 5], mulc([.32, .3, .28], (ka + kb) / 2), [a.u.x, a.u.y, a.u.z]); }
  const m = new THREE.Mesh(A.geo(), mats.ashlar); m.receiveShadow = true;
  const e = fr[N], sh = new THREE.Shape(prof.map(p => new THREE.Vector2(p[0], p[1]))), cg = new THREE.ShapeGeometry(sh, 12), cap = new THREE.Mesh(cg, mats.black);
  const dIn = e.f.clone().sub(fr[N - 1].f).normalize(); cap.matrixAutoUpdate = false; cap.matrix.makeBasis(e.r, e.u, dIn.clone().negate()).setPosition(e.f.clone().addScaledVector(dIn, .02));
  const grp = new THREE.Group(); grp.add(m, cap); return { group: grp, frames: fr };
}

// ── LAMP (lantern): on a wall bracket (wall) or on a post (post). Returns { group, light, glass (the glowing part) } ────
function lantern(ctx, mats, { post = false, h = 4.3, I = 10, dist = 22 } = {}) {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const by = post ? h : 0;                                                    // height of the glass centre above the origin
  // body: square lantern with an iron frame, glowing glass, a roof and a finial ball
  add(new THREE.BoxGeometry(.24, .34, .24), mats.glow, 0, by, 0, false);
  for (const [sx, zParam] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(new THREE.BoxGeometry(.035, .4, .035), mats.iron, sx * .125, by, zParam * .125);
  add(new THREE.BoxGeometry(.32, .05, .32), mats.iron, 0, by - .2, 0); add(new THREE.BoxGeometry(.3, .04, .3), mats.iron, 0, by + .19, 0);
  { const c = add(new THREE.ConeGeometry(.25, .2, 4), mats.iron, 0, by + .31, 0); c.rotation.y = PI / 4; } add(new THREE.SphereGeometry(.045, 12, 8), mats.iron, 0, by + .44, 0);
  if (post) { add(new THREE.CylinderGeometry(.065, .1, h - .2, 12), mats.iron, 0, (h - .2) / 2, 0); add(new THREE.CylinderGeometry(.16, .2, .45, 12), mats.iron, 0, .22, 0);
    add(new THREE.BoxGeometry(.5, .04, .04), mats.iron, 0, h - .32, 0); add(new THREE.TorusGeometry(.12, .015, 6, 16, PI), mats.iron, 0, h - .55, 0); }
  else { add(new THREE.BoxGeometry(.045, .045, .62), mats.iron, 0, by + .5, -.31); add(new THREE.BoxGeometry(.04, .3, .04), mats.iron, 0, by + .36, 0);
    { const t = add(new THREE.TorusGeometry(.17, .016, 6, 16, PI / 2), mats.iron, 0, by + .33, -.45); t.rotation.y = PI / 2; } add(new THREE.BoxGeometry(.16, .3, .03), mats.iron, 0, by + .45, -.62); }
  const light = new THREE.PointLight(new THREE.Color(1.0, .64, .32), I, dist, 2); light.position.set(0, by, post ? 0 : .12); light.castShadow = false; g.add(light);
  return { group: g, light, I, by };
}

// ── LADDER with hoops, brackets and a landing. The side rails (half gauge RAILW = 0.22 m) extend 1.0 m above the top rung: handrails the climber holds when stepping off ────
export const RAILW = .22;
function ladder(ctx, mats, faceOff) {
  const g = new THREE.Group(), x0 = LADDER.x, zr = LADDER.z, hw = RAILW, rungs = [], sp = (LADDER.y1 - LADDER.y0) / (LADDER.n - 1);
  const ir = mats.iron, add = (geo, mat = ir, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const box = (x, y, z, w, h, d) => { const b = add(new THREE.BoxGeometry(w, h, d)); b.position.set(x, y, z); return b; };
  const top = LADDER.y1 + 1.0;
  for (const s of [-1, 1]) box(x0 + s * hw, top / 2, zr, .018, top, .07);                                       // two strips (side rails) up to 1.0 m above the top rung
  for (let i = 0; i < LADDER.n; i++) { const y = LADDER.y0 + i * sp; rungs.push(V3(x0, y, zr)); const r = add(new THREE.CylinderGeometry(.017, .017, 2 * hw, 10)); r.rotation.z = PI / 2; r.position.set(x0, y, zr); }
  // wall brackets every ~1.5 m: flat steel from the side rail to the face, plus a base plate with bolts
  for (let y = .9; y < LADDER.y1; y += 1.48) for (const s of [-1, 1]) { const zf = FACE_Z + faceOff(x0 + s * hw, y), L2 = Math.max(.05, zr - .035 - zf);
    box(x0 + s * (hw + .02), y, zf + L2 / 2, .014, .06, L2); box(x0 + s * (hw + .02), y, zf + .006, .14, .16, .012);
    for (const dy of [-.05, .05]) { const b = add(new THREE.CylinderGeometry(.013, .013, .03, 6)); b.rotation.x = PI / 2; b.position.set(x0 + s * (hw + .02), y + dy, zf + .02); } }
  // hoops from 2.5 m up: centre 0.36 m in front of the rungs, passing through the side rails; five vertical straps
  const cz = zr + .36, Rr = Math.hypot(hw, .36), a0 = Math.atan2(zr - cz, -hw), a1 = Math.atan2(zr - cz, hw);
  const hoopAng = []; { let s0 = a0, s1 = a1; if (s1 > s0) s1 -= 2 * PI; hoopAng.push(s0, s1); }
  const yH = []; for (let y = 2.5; y <= top + .01; y += .95) yH.push(y); if (yH[yH.length - 1] < top - .2) yH.push(top);
  for (const y of yH) { const pts = []; for (let i = 0; i <= 20; i++) { const a = hoopAng[0] + (hoopAng[1] - hoopAng[0]) * i / 20; pts.push(V3(x0 + Rr * Math.cos(a), y, cz + Rr * Math.sin(a))); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .012, 6, false)); }
  for (let k = 1; k <= 5; k++) { const a = hoopAng[0] + (hoopAng[1] - hoopAng[0]) * k / 6, b = box(x0 + Rr * Math.cos(a), (yH[0] + top) / 2, cz + Rr * Math.sin(a), .03, top - yH[0], .012); b.rotation.y = -a; }
  // exit: the handrails run 1.0 m above the top rung and bend backward (gooseneck) toward a grating on the ledge behind the top of the ladder; railing along the sides of the grating
  const yl = UPY + .17, zA = FACE_Z - .04, zB = FACE_Z - .95, zm2 = (zA + zB) / 2;
  box(x0, yl - .025, zm2, 1.2, .05, zA - zB); for (let i = 0; i < 9; i++) box(x0 - .55 + i * .1375, yl + .002, zm2, .012, .012, zA - zB);
  for (const s of [-1, 1]) { const xs = x0 + s * hw; box(xs, top, (zr + zB) / 2, .018, .07, zr - zB + .04); box(xs, (yl + top) / 2, zB + .02, .018, top - yl, .07);
    box(x0 + s * .6, yl + .55, zA - .03, .04, 1.1, .04); box(x0 + s * .6, yl + .55, zB + .03, .04, 1.1, .04); box(x0 + s * .6, yl + 1.08, zm2, .035, .035, zA - zB); box(x0 + s * .6, yl + .55, zm2, .025, .025, zA - zB); }
  return { group: g, rungs, spacing: sp, top: V3(x0, yl, zm2), foot: V3(x0, 0, zr + .45), normal: V3(0, 0, 1), railW: hw, railTop: top };
}

// ── TRACK along any path function (gravel with snow, ties with snow, flat-bottom rails, snow banks) ─────
//   o.breaks: [s] extra frames (exact ends of gaps), o.tieHide(p): the tie is not drawn but still consumes the same random numbers (so all other ties stay byte-for-byte identical),
//   o.bankGapR / o.bankGapL (p, s): cut-out of the snow bank on the right / left side only, relative to the travel direction
function track(g, mats, pathFn, s0, s1, o = {}) {
  const step = o.step || .5, ST = []; for (let s = s0; s < s1 - 1e-6; s += step) ST.push(s); ST.push(s1);
  if (o.breaks) { for (const b of o.breaks) if (b > s0 + 1e-6 && b < s1 - 1e-6 && !ST.some(v => Math.abs(v - b) < 1e-6)) ST.push(b); ST.sort((a, b) => a - b); }
  const F = ST.map(s => { const q = pathFn(s), r = V3(-q.dir.z, 0, q.dir.x).normalize(), u = r.clone().cross(q.dir).normalize(); return { s, p: q.p, d: q.dir, r, u, f: q.p.clone().addScaledVector(u, -RT), cr: o.clipR ? o.clipR(s, q.p, r) : 9, cl: o.clipL ? o.clipL(s, q.p, r) : 9 }; });
  const W = (F_, rr, hh) => [F_.f.x + F_.r.x * rr + F_.u.x * hh, F_.f.y + F_.r.y * rr + F_.u.y * hh, F_.f.z + F_.r.z * rr + F_.u.z * hh];
  const sweep = (A, prof, col, gap, ex = 'up') => { for (let i = 0; i < F.length - 1; i++) { const a = F[i], b = F[i + 1]; if (gap && (gap(a) || gap(b))) continue;
      const cp = (F_, p) => [Math.max(-F_.cl, Math.min(F_.cr, p[0])), p[1]];
      for (let j = 0; j < prof.length - 1; j++) { const pa = cp(a, prof[j]), pb = cp(a, prof[j + 1]), qa = cp(b, prof[j]), qb = cp(b, prof[j + 1]); if (Math.abs(pa[0] - pb[0]) < 1e-4 && Math.abs(qa[0] - qb[0]) < 1e-4 && (ex === 'up' || ex === 'down')) continue;
        const e = ex === 'up' ? [a.u.x, a.u.y, a.u.z] : ex === 'down' ? [-a.u.x, -a.u.y, -a.u.z] : (() => { const nr = prof[j + 1][1] - prof[j][1], nh = -(prof[j + 1][0] - prof[j][0]), cx = ex; const ln = Math.hypot(nr, nh) || 1; const sx = cx[0], sy = cx[1];
          let vr = (pa[0] + pb[0]) / 2 - sx, vh = (pa[1] + pb[1]) / 2 - sy; const sgn = cx === 'ccw' ? 1 : (nr * vr + nh * vh) < 0 ? -1 : 1; return [(a.r.x * nr + a.u.x * nh) * sgn / ln, (a.r.y * nr + a.u.y * nh) * sgn / ln, (a.r.z * nr + a.u.z * nh) * sgn / ln]; })();
        A.quad(W(a, ...pa), W(b, ...qa), W(b, ...qb), W(a, ...pb), [a.s, pa[0]], [b.s, qa[0]], [b.s, qb[0]], [a.s, pb[0]], col, e); } } };
  const mesh = (A, mat, cast = true) => { const m = new THREE.Mesh(A.geo(), mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  // gravel bed
  { const A = new Acc(); sweep(A, [[2.75, -.07], [1.65, .13], [-1.65, .13], [-2.75, -.07]], [1, 1, 1], o.bedGap); sweep(A, [[-2.75, -.07], [2.75, -.07]], [1, 1, 1], o.bedGap, 'down'); mesh(A, mats.bed, false); }
  // snow banks along the sides
  if (o.banks !== false) { const A = new Acc(), bg = F_ => (o.bankGap && o.bankGap(F_.p, F_.s)), bgR = F_ => bg(F_) || (o.bankGapR && o.bankGapR(F_.p, F_.s)), bgL = F_ => bg(F_) || (o.bankGapL && o.bankGapL(F_.p, F_.s));
    sweep(A, [[3.6, -.14], [3.05, .1], [2.6, .2], [2.28, .11], [2.0, .02]], SNOWC, bgR); sweep(A, [[-2.0, .02], [-2.28, .11], [-2.6, .2], [-3.05, .1], [-3.6, -.14]], SNOWC, bgL); mesh(A, mats.snow, false); }
  // rails: side (rusty) and polished head
  { const hw = .036, bw = .07, web = .009, H = RT - .16, prof = [[bw, 0], [bw, .012], [web, .03], [web, H - .04], [hw, H - .028], [hw, H - .004], [hw - .006, H], [-hw + .006, H], [-hw, H - .004], [-hw, H - .028], [-web, H - .04], [-web, .03], [-bw, .012], [-bw, 0]];
    const A = new Acc(), Hh = new Acc(), rg = F_ => o.railGap && o.railGap(F_.p);
    for (const sd of [-1, 1]) { const zc = sd * (L.GAUGE / 2 + .036); sweep(A, prof.map(p => [p[0] + zc, p[1] + .16]), [1, 1, 1], rg, 'ccw'); sweep(Hh, [[zc + hw - .009, .16 + H + .0012], [zc - hw + .009, .16 + H + .0012]], [1, 1, 1], rg); }
    mesh(A, mats.railSide); mesh(Hh, mats.railHead, false); }
  // ties (every 0.6 m) and snow on them
  { const R = rng(o.seed || 5), list = [], snowL = []; for (let s = s0 + .3; s < s1; s += .6) { const q = pathFn(s + (R() - .5) * .03); if (o.tieGap && o.tieGap(q.p)) continue; const r = V3(-q.dir.z, 0, q.dir.x).normalize(), u = r.clone().cross(q.dir).normalize();
      const hide = !!(o.tieHide && o.tieHide(q.p)), m = new THREE.Matrix4().makeBasis(q.dir, u, r).setPosition(q.p.clone().addScaledVector(u, -RT + .06)), kk = .75 + R() * .45; if (!hide) list.push({ m, k: kk });
      if (R() < (o.tieSnow ?? .6)) { const len = 1.2 + R() * 1.2, off = (R() - .5) * (2.4 - len), sm = (
        new THREE.Matrix4().makeBasis(q.dir, u, r).setPosition(q.p.clone().addScaledVector(u, -RT + .175).addScaledVector(r, off)).multiply(new THREE.Matrix4().makeScale(1, .7 + R() * .8, len / 2.2))); if (!hide) snowL.push(sm); } }
    const tg = M.G.boxUV(M.G.rbox(.235, .2, 2.6, .02, 1)), ti = new THREE.InstancedMesh(tg, mats.tie, list.length), c = new THREE.Color();
    list.forEach((t, i) => { ti.setMatrixAt(i, t.m); ti.setColorAt(i, c.setScalar(t.k)); }); ti.castShadow = ti.receiveShadow = true; g.add(ti);
    if (snowL.length) { const sg = M.G.rbox(.2, .04, 2.2, .018, 2), si = new THREE.InstancedMesh(sg, mats.snowP, snowL.length); snowL.forEach((m, i) => si.setMatrixAt(i, m)); si.receiveShadow = true; g.add(si); } }
  return F;
}

// ── SPRUCE (unit height 1): tiers of drooping branches with a lobed rim, snow on top of each tier ───────
function spruceGeo(seed, tiers, lobes, snowK) {
  const A = new Acc(), R = rng(seed), cN = [.02, .085, .035], cT = [.05, .16, .065], cU = [.01, .034, .018], cB = [.05, .035, .025];
  { const n = 7; for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2; A.quad([.024 * Math.cos(a0), 0, .024 * Math.sin(a0)], [.024 * Math.cos(a1), 0, .024 * Math.sin(a1)], [.012 * Math.cos(a1), .3, .012 * Math.sin(a1)], [.012 * Math.cos(a0), .3, .012 * Math.sin(a0)], [0, 0], [1, 0], [1, 1], [0, 1], cB, [Math.cos(a0), 0, Math.sin(a0)]); } }
  for (let t = 0; t < tiers; t++) { const f = t / tiers, yb = .12 + f * .8, rr = (.30 * Math.pow(1 - f, 1.0) + .03) * (.92 + R() * .16), hh = .09 + .07 * (1 - f), rot = R() * PI;
    const apex = [0, yb + hh, 0], M2 = lobes * 2, rim = [], in2 = [];
    for (let k = 0; k < M2; k++) { const a = k / M2 * PI * 2 + rot, tip = k % 2 === 0, r = rr * (tip ? 1 : .74) * (.9 + R() * .2); rim.push([Math.cos(a) * r, yb - (tip ? .045 : .015) * (.6 + rr * 3), Math.sin(a) * r]); in2.push([Math.cos(a) * r * .35, yb + .015, Math.sin(a) * r * .35]); }
    for (let k = 0; k < M2; k++) { const a = rim[k], b = rim[(k + 1) % M2], tipK = k % 2 === 0 ? 1 : 0;
      A.tri(apex, a, b, [0, 0], [1, 0], [0, 1], mixc(cN, cT, .3 + tipK * .4), [0, 1, 0]);
      A.quad(a, b, in2[(k + 1) % M2], in2[k], [0, 0], [1, 0], [1, 1], [0, 1], cU, [0, -1, 0]); }
    // snow: a smaller skirt just above the needles, lobes matching the branches
    const sk = snowK * (.72 + R() * .12), sapex = [0, yb + hh + .004, 0];
    for (let k = 0; k < M2; k++) { const a = rim[k], b = rim[(k + 1) % M2], lift = (p, s) => [p[0] * s, apex[1] - (apex[1] - p[1]) * s + .006, p[2] * s];
      A.tri(sapex, lift(a, sk * (k % 2 ? .9 : 1)), lift(b, sk * (k % 2 ? 1 : .9)), [0, 0], [1, 0], [0, 1], SNOWC, [0, 1, 0]); } }
  { const y0 = .9, n = 6; for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2; A.tri([.035 * Math.cos(a0), y0, .035 * Math.sin(a0)], [.035 * Math.cos(a1), y0, .035 * Math.sin(a1)], [0, 1.0, 0], [0, 0], [1, 0], [.5, 1], i % 2 ? SNOWC : cT, [Math.cos(a0), .3, Math.sin(a0)]); } }
  return A.geo();
}

// ── GROUND: valley height (snow) and the surrounding mountains ──────────────────────────────────────────
const VC = [15, 70], VA = [250, 230];
function flatMask(x, z) {
  let k = 1;
  if (z > -14 && z < 220) k = Math.min(k, sst(4, 10, Math.abs(x)));                              // lower track
  if (x > -90 && x < 140) k = Math.min(k, sst(4, 10, Math.abs(z - OLD_Z)));                        // old track
  if (z < 3 && x > -14 && x < 30) k = Math.min(k, sst(3, 6, Math.max(z - 3 + 6, -14 - x + 6, x - 30 + 6) + 6) * 0);   // in front of the portals and the ladder: flat
  return Math.max(0, k);
}
export function groundY(x, z) {
  const e = Math.hypot((x - VC[0]) / VA[0], (z - VC[1]) / VA[1]); let h = 0;
  if (e > .7) { const n1 = fbm(x * .0035 + 3.3, z * .0035 + 9.1, 4), rg = 1 - Math.abs(2 * fbm(x * .0016 + 40, z * .0016 + 7, 5) - 1), n2 = fbm(x * .0011 + 5, z * .0011 + 2, 3);
    h += sst(.7, 1.2, e) * (5 + 55 * n1) + sst(1.3, 3.2, e) * (30 + 280 * rg * rg * (.45 + .9 * n2)); }
  if (z < FACE_Z - .5 && x > -92 && x < 104) return h * 0;                                          // under the massif
  const fm = flatMask(x, z); h += (fbm(x * .045 + 1.3, z * .045 + 7.7, 3) - .5) * 1.3 * fm * (1 - sst(.7, 1.0, e) * 0);
  if (z < -6.5 && z > FACE_Z - .5) h += .9 * sst(-7, -11.6, z) * Math.min(sst(9, 14, x) + sst(-12, -17, x), 1);           // snow drift at the foot of the wall (not at the portals and the ladder)
  if (x > 24 && x < 104 && z < -1.5 && z > -5.6) h += .8 * sst(-1.5, -5.4, z);                     // snow drift at the ledge pier
  return Math.max(h, 0);
}

// ── MAIN BUILD ──────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const T0 = performance.now(), g = new THREE.Group(); g.name = 'portal'; ctx.scene.add(g);
  const mats = makeMats(ctx), PATH = makePath(), { path, SL, plan } = PATH, stats = {};
  const mesh = (geo, mat, cast = true, parent = g) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
  const left = s => { const h = plan(s).h; return [Math.sin(h), -Math.cos(h)]; }, right = s => { const h = plan(s).h; return [-Math.sin(h), Math.cos(h)]; };
  const sArcEnd = PATH.sLedge, wIn = s => W_IN1 + (W_IN0 - W_IN1) * (1 - sst(SL, sArcEnd, s));
  const sEnd = PATH.sSide + 160 - 42.5;                                                             // the ledge ends at the side of the massif at z ≈ −160
  // start of the ledge pier: where the tie ends (1.3 m to the right of the axis) pass in front of the face z = −12
  let sB = SL; for (let s = SL; s < SL + 40; s += .05) { const q = plan(s), r = right(s); if (q.z + r[1] * 1.3 > FACE_Z) { sB = s; break; } }
  const xB = plan(sB).x + right(sB)[0] * 1.3 - .25;
  // ── outlines of T1 (front wall with the loop, top at T1TOP): left part curved backward into the left towers, face z = −12 with the portals, a cut-out above the lower portal toward the upper one, the ledge ────
  const offsetPts = (s0, s1, w, side, step = 1) => { const o2 = []; for (let s = s0; s <= s1 + 1e-6; s += step) { const q = plan(s), v = side > 0 ? right(s) : left(s), ww = typeof w === 'function' ? w(s) : w; o2.push([q.x + v[0] * ww, q.z + v[1] * ww]); } return o2; };
  const th = 40 * D2R, mx = PATH.mouth.x, mz = PATH.mouth.z, toW = (lx, lz) => [mx + lx * Math.cos(th) + lz * Math.sin(th), mz - lx * Math.sin(th) + lz * Math.cos(th)];
  const Cc = toW(-4.9, 0), Dd = toW(W_IN0, 0), sSplit = PATH.sLedge + 10;
  const inner = offsetPts(SL, sEnd, wIn, -1, 1), outer = offsetPts(sB, sEnd, W_OUT, 1, 1);
  const innerN = offsetPts(SL, sSplit, wIn, -1, .5), innerF = offsetPts(sSplit - 1, sEnd, wIn, -1, 1.5), pierN = [[xB, FACE_Z], ...offsetPts(sB, sSplit, W_OUT, 1, .5)], pierF = offsetPts(sSplit - 1, sEnd, W_OUT, 1, 1.5);
  const T1L = [[-50, -150], ...[...Array(25)].map((_, i) => [-50, -145 + i * 5]).filter(p => p[1] < -24.5), [-50, -24], ...arcPts(-38, -24, 12, PI, PI / 2).slice(1), [-24, FACE_Z]];
  const A1 = new Acc(), S1 = new Acc(), I1 = new Acc(); let nb = 0;
  const plRing = pts => { const P = pl(pts); return { len: P.len, closed: false, pos: (u, f) => { const a = P.at(u); return [a.x + a.nx * f, a.z + a.nz * f]; },
    back: (u0, u1, fb) => { const n = Math.max(1, Math.ceil((u1 - u0) / 2.5)), o2 = []; for (let i = 0; i <= n; i++) { const a = P.at(u1 - (u1 - u0) * i / n); o2.push([a.x + a.nx * fb, a.z + a.nz * fb]); } return o2; } }; };
  const faceF = (amp, wl, sd) => (u, y) => (fbm(u / wl + sd, y * .06 + sd * .3, 3) - .5) * 2 * amp - .012 * y;
  const NEAR = { w: [3.5, 10], gH: [4, 11], persist: .5, step: .55, jit: .03, rc: .22, bul: .08, colAmp: .22, bedAmp: .14, stepBack: .15, wav: .3, ovh: .18, ice: .7, gully: .05, dep: 3.5, ctMax: .34 };
  const MID = { w: [5, 14], gH: [6, 15], persist: .45, step: .9, jit: .04, rc: .3, bul: .12, colAmp: .35, bedAmp: .2, stepBack: .2, wav: .4, ovh: .12, ice: .12, gully: .08, dep: 4, ctMax: .42 };
  const FAR = { w: [6, 15], gH: [6, 16], persist: .4, step: 1.3, jit: .05, rc: .35, bul: .15, colAmp: .45, bedAmp: .25, stepBack: .24, wav: .45, ovh: .1, ice: 0, gully: .08, dep: 4.5, ctMax: .45 };
  const rings = {}, face = (key, pts, o2) => { const G = plRing(pts), r = rockRing(A1, S1, I1, G, o2); nb += r.n; r.G = G; rings[key] = r; return r; };
  face('T1L', T1L, { ...FAR, seed: 11, y0: 0, y1: T1TOP, f: faceF(.7, 14, 1), snowTop: .7, crag: .25 });
  face('T1N', [[-24, FACE_Z], [-6.6, FACE_Z]], { ...NEAR, seed: 12, y0: 0, y1: T1TOP, f: faceF(.35, 9, 2), snowTop: .7, crag: .2 });
  face('low', [[-6.6, FACE_Z], [-4.96, FACE_Z]], { ...NEAR, w: [.7, 1.6], seed: 13, y0: 0, y1: UPY, f: () => -.05, snowTop: .5, ice: .3, wav: 0, cush: .03 });
  face('right', [[4.96, FACE_Z], [xB, FACE_Z]], { ...NEAR, w: [.8, 2.2], seed: 14, y0: 0, y1: UPY, f: () => -.04, gully: 0, snowTop: .5, wav: 0, bul: 0, cush: 0, jit: .015, stepBack: .04,
    lim: u => { const x = 4.96 + u; return x > 5.0 && x < 7.0 ? [-.12, .03] : [-.2, .12]; } });
  face('pierN', pierN, { ...NEAR, seed: 15, y0: 0, y1: UPY, f: faceF(.25, 8, 3), snowTop: 0, lim: () => [-.45, .35] });
  face('pierF', pierF, { ...MID, seed: 16, y0: 0, y1: UPY, f: faceF(.35, 10, 4), snowTop: 0, lim: () => [-.5, .4] });
  face('notch', [[-6.6, FACE_Z], Cc], { ...NEAR, seed: 17, y0: UPY, y1: T1TOP, f: faceF(.3, 6, 5), snowTop: .7, crag: .2 });
  face('above', [Cc, Dd], { ...NEAR, w: [1.2, 3.2], seed: 18, y0: UPY + 9.25, y1: T1TOP, f: () => -.05, snowTop: .7, crag: .25, ice: .4 });
  face('innerN', innerN, { ...NEAR, seed: 19, y0: UPY, y1: T1TOP, f: faceF(.35, 8, 6), lim: (u, y) => y < UPY + 6 ? [-1, .5] : null, snowTop: .7, crag: .25 });
  face('innerF', innerF, { ...MID, seed: 20, y0: UPY, y1: T1TOP, f: faceF(.5, 11, 7), lim: (u, y) => y < UPY + 6 ? [-1, .55] : null, snowTop: .7, crag: .3 });
  const faceAt = (x, y) => rings.right.q(Math.max(0, Math.min(xB - 4.96, x - 4.96)), y) ?? -.05;            // face at the ladder (f relative to z = −12)
  // top of T1 (snow terrace) and the bed (y = 8) behind the face at the portals
  const capPts = [...T1L, [-6.6, FACE_Z], Cc, ...inner, [inner[inner.length - 1][0], -165], [-50, -165]];
  g.add(capMesh(capPts, T1TOP + .02, .3, mats.snowP));
  { const zf = FACE_Z - .12, grey = n => new THREE.Float32BufferAttribute(new Array(n * 3).fill(.5), 3);
    const box = (x0, x1, z0, z1) => { const bx = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.0, z1 - z0), mats.rock); bx.geometry.setAttribute('color', grey(bx.geometry.attributes.position.count)); bx.position.set((x0 + x1) / 2, UPY - .5, (z0 + z1) / 2); bx.receiveShadow = true; g.add(bx);
      const sb = new THREE.Mesh(M.G.rbox(x1 - x0 + .02, .16, z1 - z0 + .1, .06, 2), mats.snowP); sb.position.set((x0 + x1) / 2, UPY + .03, (z0 + z1) / 2 + .05); sb.receiveShadow = true; g.add(sb); };
    box(-6.75, xB + .1, zf - 22, zf); box(-4.9, 4.9, zf - .5, FACE_Z); }
  { const A = new Acc(); for (let s = sB - 1.5; s < sEnd; s += 1) { const s2 = Math.min(sEnd, s + 1), P = (ss, w) => { const q = plan(ss), v = w > 0 ? right(ss) : left(ss), a = Math.abs(w); return [q.x + v[0] * a, UPY + .05, q.z + v[1] * a]; };
      A.quad(P(s, -wIn(s) - .4), P(s2, -wIn(s2) - .4), P(s2, W_PAR + .02), P(s, W_PAR + .02), [s, 0], [s2, 0], [s2, 6], [s, 6], SNOWC, [0, 1, 0]);
      // underside too: the sheet overhangs the wall above the ladder, and a camera on the ladder looked through it
      A.quad(P(s, -wIn(s) - .4), P(s2, -wIn(s2) - .4), P(s2, W_PAR + .02), P(s, W_PAR + .02), [s, 0], [s2, 0], [s2, 6], [s, 6], SNOWC, [0, -1, 0]); } mesh(A.geo(), mats.snow, false); }
  // ── parapet and iron railing at the edge of the ledge ──
  { const A = new Acc(), S = new Acc(), R = rng(31); let s = sB - .2;
    while (s < sEnd - .5) { const s2 = Math.min(sEnd, s + 1.2 + R() * .6), qa = plan(s), qb = plan(s2), ra = right(s), rb = right(s2);
      const pa = [qa.x + ra[0] * W_PAR, qa.z + ra[1] * W_PAR], pb = [qb.x + rb[0] * W_PAR, qb.z + rb[1] * W_PAR]; let ux = pb[0] - pa[0], uz = pb[1] - pa[1]; const Lc = Math.hypot(ux, uz); ux /= Lc; uz /= Lc;
      const U = V3(ux, 0, uz), Nn = V3(-uz, 0, ux), Y = V3(0, 1, 0), k = .86 + R() * .26, col = [GRAN[0] * k, GRAN[1] * k, GRAN[2] * k];
      slab(A, [[0, 0], [Lc - .02, 0], [Lc - .02, .5], [0, .5]], W_OUT - W_PAR, .04, V3(pa[0], UPY, pa[1]), U, Y, Nn, col, [s, 0], true);
      slab(A, [[-.01, -.07], [Lc - .01, -.07], [Lc - .01, W_OUT - W_PAR + .07], [-.01, W_OUT - W_PAR + .07]], .14, .03, V3(pa[0], UPY + .5, pa[1]), U, Nn, Y, col, [s, 0], true);
      slab(S, [[-.03, -.1], [Lc + .01, -.1], [Lc + .01, W_OUT - W_PAR + .1], [-.03, W_OUT - W_PAR + .1]], .17 + R() * .1, .09, V3(pa[0], UPY + .64, pa[1]), U, Nn, Y, mulc(SNOWC, .97 + R() * .05), [0, 0], true); s = s2; }
    mesh(A.geo(), mats.granite); mesh(S.geo(), mats.snow);
    const ir = mats.iron, wr = (W_PAR + W_OUT) / 2;
    for (let s = sB + .5; s < sEnd; s += 2.0) { const q = plan(s), r = right(s), p = mesh(new THREE.BoxGeometry(.05, .62, .05), ir); p.position.set(q.x + r[0] * wr, UPY + .64 + .31, q.z + r[1] * wr); }
    for (const yy of [UPY + 1.22, UPY + .95]) { const pts = []; for (let s = sB + .5; s <= Math.min(sEnd, PATH.sSide + 30); s += 2) { const q = plan(s), r = right(s); pts.push(V3(q.x + r[0] * wr, yy, q.z + r[1] * wr)); }
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, yy > UPY + 1.1 ? .028 : .018, 6, false), ir); } }
  // ── MASSIF ABOVE THE WALL: a cluster of limestone towers of different heights, each with its own setbacks by sector; together they form an asymmetric massif with pillars, shoulders and gullies.
  //    The left and rear towers reach the ground, the others stand on terrace T1. The tallest (main, 92 m) carries the crown of spires. ──
  const TW = [
    { k: 'main', x: -4, z: -92, r0: 34, y0: 20.5, H: 92, rTop: 23, lobe: 4, seed: 101 },
    { k: 'prow', x: -6, z: -50, r0: 22, y0: 20.5, H: 66, rTop: 12, lobe: 3, seed: 102 },
    { k: 'fl', x: -34, z: -42, r0: 22, y0: 20.5, H: 50, rTop: 13, lobe: 3, seed: 103 },
    { k: 'far_l', x: -62, z: -36, r0: 22, y0: 0, H: 34, rTop: 15, lobe: 4, seed: 104 },
    { k: 'l', x: -46, z: -86, r0: 30, y0: 0, H: 76, rTop: 16, lobe: 4, seed: 105 },
    { k: 'fr', x: 24, z: -44, r0: 20, y0: 20.5, H: 44, rTop: 12, lobe: 3, seed: 106 },
    { k: 'r', x: 36, z: -88, r0: 26, y0: 20.5, H: 68, rTop: 14, lobe: 4, seed: 107 },
    { k: 'far_r', x: 66, z: -76, r0: 22, y0: 20.5, H: 30, rTop: 14, lobe: 3, seed: 108 },
    { k: 'back', x: -4, z: -132, r0: 30, y0: 0, H: 82, rTop: 16, lobe: 4, seed: 109, w: [7, 15], step: 2 },
    { k: 'bl', x: -42, z: -128, r0: 24, y0: 0, H: 56, rTop: 13, lobe: 3, seed: 110, w: [7, 15], step: 2 },
    { k: 'br', x: 34, z: -128, r0: 24, y0: 0, H: 60, rTop: 13, lobe: 3, seed: 111, w: [7, 15], step: 2 },
  ].map(towerProf);
  const insideT1 = (x, z) => z < -13 && z > -160 && x > -49 && (x < 64 ? true : z < -42.5 ? x < 93.5 : Math.hypot(x - 64, z + 42.5) < 29.5);
  const hiddenIn = (T, x, y, z, m) => { if (y < T1TOP - .6 && insideT1(x, z)) return true;
    for (const U of TW) if (U !== T && y > U.y0 + .3 && y < U.H - .6) { const d = Math.hypot(x - U.x, z - U.z); if (d < U.prof(Math.atan2(z - U.z, x - U.x), y) - m) return true; } return false; };
  const hidden = (T, a, y) => { const r = T.prof(a, y); return hiddenIn(T, T.x + r * Math.cos(a), y, T.z + r * Math.sin(a), 1.6); };
  const towers = {}; for (const T of TW) { const r = towerBuild(A1, S1, I1, T, hidden); nb += r.n; towers[T.k] = { T, ring: r }; }
  mesh(A1.geo(), mats.rock); mesh(S1.geo(), mats.snow); mesh(I1.geo(), mats.ice, false); stats.blocks = nb; stats.rockTris = A1.count / 3 | 0; stats.snowTris = S1.count / 3 | 0;
  // ── SPIRE CROWN on top of the main tower: 12 spires of different heights (tallest in the middle), continuous spikes with bed grooves and snow on the ledges, the moon behind them ────
  const crown = { x: -3, z: -95, y: 92 };
  const SP = [[0, -4, 62, 6.4], [-10, 2, 47, 5.0], [7, 3, 53, 5.4], [-18, 9, 31, 4.3], [17, 5, 37, 4.7], [-4, 12, 25, 4.0], [9, 13, 21, 3.7], [3, -14, 41, 5.1], [-14, -8, 34, 4.5], [14, -11, 28, 4.3], [-7, -18, 23, 3.9], [-23, -2, 19, 3.6]];
  let crownTop = null;
  { const A = new Acc(), Tm = towers.main.T; SP.forEach(([dx, dz, H, R0], i) => { let x = crown.x + dx, z = crown.z + dz;               // the foot of a spire must stand on the plateau of the main tower
      for (let it = 0; it < 24 && Math.hypot(x - Tm.x, z - Tm.z) + R0 * 1.3 + 1.5 > Tm.prof(Math.atan2(z - Tm.z, x - Tm.x), crown.y - 2); it++) { x = Tm.x + (x - Tm.x) * .9; z = Tm.z + (z - Tm.z) * .9; }
      const tip = needle(A, x, z, crown.y - 2.5, H + 1, R0, 400 + i); if (i === 0) crownTop = tip; });
    mesh(A.geo(), mats.rock); stats.spireTris = A.count / 3 | 0; }
  // ── PORTALS and tunnel lining ──
  const lowerP = portal(ctx, mats, { FWL: 4.9, FWR: 4.9, wingL: true, seed: 51 }); lowerP.group.position.set(0, 0, FACE_Z); g.add(lowerP.group);
  const upperP = portal(ctx, mats, { FWL: 4.9, FWR: W_IN0, wingL: false, seed: 52 }); upperP.group.position.set(mx, UPY, mz); upperP.group.rotation.y = th; g.add(upperP.group);
  const linL = lining(mats, path, 0, 9.5), linU = lining(mats, path, SL, SL - 9.5); g.add(linL.group, linU.group);
  // ── TRACKS ──
  const trackG = new THREE.Group(); g.add(trackG);
  // x = 0: inside the square of crossing X3 and in switch X2 the track is drawn by the valley module (rails, bed and ties are simply left out here; ties via tieHide so the others stay the same)
  const inX3 = p => Math.abs(p.z - XING.z) < XING.h - 1e-6, inX2 = p => p.z > X2.z0 + 1e-6 && p.z < X2.z1 - 1e-6;
  track(trackG, mats, path, -190, 9.3, { seed: 7, bankGap: p => p.z < FACE_Z + 1.2 || Math.abs(p.z - OLD_Z) < 3.8 || inX2(p), bankGapL: p => p.z > X2.z1 - .1 && p.z < X2.z1 + 7,
    railGap: p => inX3(p) || inX2(p), bedGap: F_ => inX2(F_.p), tieHide: p => inX3(p) || inX2(p), breaks: [FACE_Z - XING.z - XING.h, FACE_Z - XING.z + XING.h, FACE_Z - X2.z1, FACE_Z - X2.z0] });
  track(trackG, mats, path, SL - 9.3, sEnd, { seed: 8, step: .5,
    clipR: (s, p, r) => s < SL + .2 ? 2.62 : s < sB ? Math.max(1.4, (FACE_Z - .05 - p.z) / Math.max(r.z, .05)) : W_PAR - .02,
    clipL: (s, p) => s < SL + .2 ? 2.62 : wIn(s) - .15, bankGap: (p, s) => s < SL + .8, tieSnow: .55 });
  const oldPath = s => ({ p: V3(s, RT, OLD_Z), dir: V3(1, 0, 0), up: V3(0, 1, 0) });
  // z = 16 from the connection x = −10 eastward (the former siding to the west up to x = −75 is gone: a switch to the yard sits at the connection, drawn by the valley module); the call still starts at −75 so the ties to the east stay the same
  track(trackG, mats, oldPath, -75, 125, { seed: 9, step: 1, railGap: p => p.x < -10 || Math.abs(p.x) < XING.h - 1e-6, tieGap: p => Math.abs(p.x) < 1.45, tieHide: p => p.x < -10 || Math.abs(p.x) < XING.h,
    bedGap: F_ => F_.p.x < -10 || Math.abs(F_.p.x) < 2.75 - 1e-6, bankGap: p => p.x < -10 || Math.abs(p.x) < 3.8, breaks: [-10, -2.75, -XING.h, XING.h, 2.75], tieSnow: .7 });
  // ── LADDER ──
  const LD = ladder(ctx, mats, (x, y) => faceAt(x, y) - .02); g.add(LD.group);
  // ── LAMPS ──
  const lamps = [], addLamp = (pos, rotY, opt, kind) => { const l = lantern(ctx, mats, opt); l.group.position.copy(pos); l.group.rotation.y = rotY; g.add(l.group); lamps.push({ kind, light: l.light, I: l.I, p: l.group.localToWorld(V3(0, l.by, 0)) }); return l; };
  addLamp(V3(-3.8, 4.55, FACE_Z + FT + .62), 0, { I: 9, dist: 20 }, 'portalLower');
  { const p = toW(3.62, FT + .62); addLamp(V3(p[0], UPY + 4.55, p[1]), th, { I: 9, dist: 20 }, 'portalUpper'); }
  addLamp(V3(LADDER.x + .95, 5.6, FACE_Z + .62), 0, { I: 7, dist: 16 }, 'ladder');
  for (const z of [7, 30, 54]) addLamp(V3(-4.5, 0, z), 0, { post: true, I: 12, dist: 22 }, 'post');
  for (const x of [-24, 42, 74]) addLamp(V3(x, 0, OLD_Z + 4.6), PI, { post: true, I: 12, dist: 22 }, 'post');
  for (const [lin, side] of [[linL, -1], [linU, 1]]) { const F = lin.frames[Math.round(lin.frames.length * .42)], p = F.f.clone().addScaledVector(F.r, side * (OW - .25)).addScaledVector(F.u, 3.1);
    const l = new THREE.PointLight(new THREE.Color(1, .6, .3), 4, 9, 2); l.position.copy(p); g.add(l); lamps.push({ kind: 'tunnel', light: l, I: 4, p });
    const gl = new THREE.Mesh(new THREE.BoxGeometry(.16, .26, .16), mats.glow); gl.position.copy(p).addScaledVector(F.r, side * .12); g.add(gl); }
  // ── VENTILATION SHAFTS: 7 stone mouths in a rising spiral from bottom left across the left flank and the face to the top right (visible from the opening shots taken from the +Z side).
  //    s = path distance when the locomotive passes under the shaft: every 15 m of the loop (8 … 98), so the smoke puffs follow each other like the train in the loop; d = horizontal distance from the path (slanted shaft) ──
  const vents = [];
  { const A = new Acc(), S = new Acc(), Bk = new Acc();
    // [wall or tower, x (wall) / angle in degrees (tower), y, suggested s]
    const defs = [['T1N', -14, 12.5, 8], ['far_l', 62, 24, 23], ['fl', 150, 36, 38], ['fl', 102, 46.5, 53], ['prow', 78, 59, 68], ['main', 100, 80, 83], ['main', 62, 86, 98]];
    const fMax = (q, u, y) => { let m = -1e9; for (let yy = y - 1.6; yy <= y + 2.1; yy += .35) for (const du of [-1.2, 0, 1.2]) { const f = q(u + du, yy); if (f !== null) m = Math.max(m, f); } return m > -1e8 ? m : 0; };
    for (const [key, xa, y, sd] of defs) { let pc, n;
      if (key === 'T1N') { const u = xa + 24, f = fMax(rings.T1N.q, u, y); pc = V3(xa, y, FACE_Z + f); n = V3(0, 0, 1); }
      else { const { T, ring } = towers[key], a = xa * D2R, u = a * T.r0, f = fMax(ring.q, u, y), r = T.r0 + f; pc = V3(T.x + r * Math.cos(a), y, T.z + r * Math.sin(a)); n = V3(Math.cos(a), 0, Math.sin(a)); }
      const t = V3(n.z, 0, -n.x), Y = V3(0, 1, 0), o2 = pc.clone().addScaledVector(Y, -1.2).addScaledVector(n, .02), R = rng(600 + vents.length);
      const st = (poly, d, ch = .05) => { const k = .82 + R() * .25; slab(A, poly, d, ch, o2, t, Y, n, [GRAN[0] * k * .95, GRAN[1] * k * .97, GRAN[2] * k], [R() * 3, 0]); };
      const w = 1.05, jh = 1.35, ri = w, ro = w + .55;
      st([[-ro, -.3], [ro, -.3], [ro, 0], [-ro, 0]], .42); st([[-ro, 0], [-ri, 0], [-ri, jh], [-ro, jh]], .32); st([[ri, 0], [ro, 0], [ro, jh], [ri, jh]], .32);
      for (let k = 0; k < 7; k++) { const a0 = k / 7 * PI + .01, a1 = (k + 1) / 7 * PI - .01, P2 = (r, aa) => [r * Math.cos(aa), jh + r * Math.sin(aa)]; st([P2(ri, a0), P2(ri, a1), P2(ro + (k === 3 ? .18 : 0), a1), P2(ro + (k === 3 ? .18 : 0), a0)], k === 3 ? .42 : .34); }
      slab(Bk, [[-ri, 0], [ri, 0], [ri, jh], ...[...Array(9)].map((_, k) => [ri * Math.cos((k + 1) / 10 * PI), jh + ri * Math.sin((k + 1) / 10 * PI)]), [-ri, jh]], .05, 0, o2.clone().addScaledVector(n, .06), t, Y, n, [0, 0, 0]);
      slab(S, [[-ro - .05, 0], [ro + .05, 0], [ro + .05, .5], [-ro - .05, .5]], .2, .1, o2.clone().addScaledVector(Y, jh + ro + .02).addScaledVector(n, -.08), t, n, Y, SNOWC, [0, 0], true);
      const p = pc.clone().addScaledVector(n, .05);
      const q = plan(sd), dv = Math.hypot(q.x - p.x, q.z - p.z);
      vents.push({ p, n, s: sd, d: +dv.toFixed(1), on: key }); }
    mesh(A.geo(), mats.granite); mesh(S.geo(), mats.snow); mesh(Bk.geo(), new THREE.MeshStandardMaterial({ color: '#07080b', roughness: 1, vertexColors: true }), false); }
  vents.sort((a, b) => a.s - b.s);
  // ── GROUND: near mesh (variable step) + distant ring of mountains ───────────────────────────────────────
  { const xs = [], zs = []; for (let x = -60; x <= 110; x += .8) xs.push(x); for (let x = -60, st = .8; x > -430; ) { st *= 1.065; x -= st; xs.unshift(x); } for (let x = 110, st = .8; x < 450; ) { st *= 1.065; x += st; xs.push(x); }
    for (let z = -14; z <= 70; z += .8) zs.push(z); for (let z = -14, st = .8; z > -340; ) { st *= 1.065; z -= st; zs.unshift(z); } for (let z = 70, st = .8; z < 450; ) { st *= 1.065; z += st; zs.push(z); }
    const NX = xs.length, NZ = zs.length, pos = new Float32Array(NX * NZ * 3), uv = new Float32Array(NX * NZ * 2), col = new Float32Array(NX * NZ * 3), idx = [], H = new Float32Array(NX * NZ);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = groundY(xs[i], zs[j]);
    const sn = lin('#eef3fb'), rk = lin('#6d7a8f'), fo = lin('#1d3a35');
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, x = xs[i], z = zs[j], h = H[k], i0 = Math.max(0, i - 1), i1 = Math.min(NX - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NZ - 1, j + 1);
      const slope = Math.hypot((H[j * NX + i1] - H[j * NX + i0]) / (xs[i1] - xs[i0]), (H[j1 * NX + i] - H[j0 * NX + i]) / (zs[j1] - zs[j0]));
      pos[k * 3] = x; pos[k * 3 + 1] = h - (i === 0 || j === 0 || i === NX - 1 || j === NZ - 1 ? 2 : 0); pos[k * 3 + 2] = z; uv[k * 2] = x; uv[k * 2 + 1] = z;
      const n = fbm(x * .06 + 2, z * .06 + 5, 3), forest = h > 6 && h < 230 ? sst(.5, .62, fbm(x * .012 + 4, z * .012 + 1, 3)) * (1 - sst(.55, .9, slope)) * .85 : 0;
      let c = mulc(sn, .93 + n * .1); c = mixc(c, mulc(fo, .9 + n * .3), forest); c = mixc(c, rk, sst(.65, 1.1, slope) * .85);
      col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
      if (i < NX - 1 && j < NZ - 1) idx.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); tg.setIndex(idx); tg.computeVertexNormals();
    const gm = mesh(tg, mats.ground, false); gm.frustumCulled = false; stats.ground = NX + '×' + NZ;
    const x0 = xs[0], x1 = xs[NX - 1], z0 = zs[0], z1 = zs[NZ - 1], NA = 512, rr = []; for (let r = 380, st = 9; r < 3700; st *= 1.03, r += st) rr.push(r);
    const NR = rr.length, fp = new Float32Array(NA * NR * 3), fc = new Float32Array(NA * NR * 3), fi = [];
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = i / NA * PI * 2, x = VC[0] + Math.cos(a) * rr[j], z = VC[1] + Math.sin(a) * rr[j], k = j * NA + i, din = Math.min(x - x0, x1 - x, z - z0, z1 - z), h = groundY(x, z);
      fp[k * 3] = x; fp[k * 3 + 1] = din > 25 ? h - 14 : h - (din > 0 ? .8 : 0) - (j === NR - 1 ? 300 : 0); fp[k * 3 + 2] = z;
      const ns = fbm(x * .004 + 7, z * .004 + 3, 4), snowLine = 150 + ns * 120, hs = h, rock = sst(.5, .9, Math.abs(groundY(x + 6, z) - groundY(x - 6, z)) / 12 + Math.abs(groundY(x, z + 6) - groundY(x, z - 6)) / 12);
      let c = hs > snowLine ? mulc(sn, .95) : mixc(mulc(fo, 1.1 + ns * .4), mulc(sn, .9), sst(snowLine - 70, snowLine, hs) * .7 + .15); c = mixc(c, rk, rock * .8);
      fc[k * 3] = c[0]; fc[k * 3 + 1] = c[1]; fc[k * 3 + 2] = c[2];
      if (j < NR - 1) { const i2 = (i + 1) % NA, k2 = j * NA + i2; fi.push(k, k2, k + NA, k2, k2 + NA, k + NA); } }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fc, 3)); fg.setIndex(fi); fg.computeVertexNormals();
    const fm = mesh(fg, mats.far, false); fm.frustumCulled = false; fm.receiveShadow = false; }
  // ── FOREST: snowy spruces (instances, 3 shapes × 2 levels of detail): dense at the foot of the wall on both sides of the portals, on the ledges, on terrace T1 and on the tower shoulders,
  //    a forest in the valley toward the camera; the corridor of the opening shots (portals, ladder, view from the old track to the ledge) stays free ──
  { const geos = [spruceGeo(1, 9, 6, .82), spruceGeo(2, 8, 5, .9), spruceGeo(3, 10, 6, .74)], geosF = [spruceGeo(4, 5, 4, .85), spruceGeo(5, 4, 4, .9)], R = rng(1905), near = [[], [], []], far = [[], []];
    const ledgeS = []; for (let s = sB - 4; s <= sEnd; s += 1.5) { const q = plan(s), r = right(s); ledgeS.push([q.x, q.z, r[0], r[1]]); }
    const pierOff = (x, z) => { let best = 1e9, off = 1e9; for (const [px, pz, rx, rz] of ledgeS) { const d = Math.hypot(x - px, z - pz); if (d < best) { best = d; off = (x - px) * rx + (z - pz) * rz; } } return best < 12 ? off : 1e9; };
    const inM = (x, z, m = 2.5) => { if (z < FACE_Z + m && x > -50 && x < 96) return true; if (x > 0 && z < 4 && pierOff(x, z) < W_OUT + m) return true;
      for (const T of TW) if (T.y0 < 1 && Math.hypot(x - T.x, z - T.z) < T.prof(Math.atan2(z - T.z, x - T.x), 1) + m) return true; return false; };
    const fk = (x, z) => { if (inM(x, z)) return 0;
      if (Math.abs(x) < 10 && z < 230) return 0; if (Math.abs(z - OLD_Z) < 8 && x > -95 && x < 140) return 0;
      if (x > -12 && x < 36 && z < 13) return 0; if (x > 8 && x < 40 && z < 28) return 0;
      const n = fbm(x * .018 + 3.1, z * .018 + 1.7, 3), foot = z < 8 ? Math.max(sst(-11, -17, x), sst(36, 42, x)) * (1 - sst(-8, 8, z) * .5) : 0;
      const side = Math.max(sst(16, 32, -x), sst(42, 62, x)), deep = sst(45, 95, z);
      return Math.min(1, Math.max(foot * (.8 + .2 * sst(.3, .6, n)), side * (.5 + .5 * sst(.34, .6, n)), deep * sst(.40, .58, n), sst(.57, .66, n) * .75)); };
    const put = (x, z, big, y = null, hk = 1) => { const yy = y ?? groundY(x, z), H = (big ? 11 + R() * 14 : 5 + R() * 6) * hk, w = H * (.48 + R() * .14), d = Math.hypot(x - 8, z - 8);
      const m = new THREE.Matrix4().compose(V3(x, yy - .3, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), R() * PI * 2), V3(w, H, w)), k = .85 + R() * .3;
      if (d < 170) near[Math.floor(R() * 3)].push({ m, k }); else far[Math.floor(R() * 2)].push({ m, k }); };
    for (let z = -170; z < 330; z += 4.6) for (let x = -280; x < 320; x += 4.6) { const xx = x + (R() - .5) * 4.2, zz = z + (R() - .5) * 4.2, k = fk(xx, zz); if (k > 0 && R() < k) put(xx, zz, R() > .1, null, zz < 8 && xx > 30 && xx < 64 ? .55 : 1); }
    for (let z = -330; z < 440; z += 9) for (let x = -430; x < 450; x += 9) { if (x > -282 && x < 322 && z > -172 && z < 332) continue; const xx = x + (R() - .5) * 8, zz = z + (R() - .5) * 8, h = groundY(xx, zz);
      if (h > 230 || (zz < FACE_Z && xx > -100 && xx < 110)) continue; if (R() < .55 * sst(.42, .58, fbm(xx * .012 + 4, zz * .012 + 1, 3))) put(xx, zz, true); }
    // on the massif ledges (wide exposed ledges), on the tower shoulders and on terrace T1 (a few metres behind the edge so they peek over the wall)
    const towHide = (own, x, y, z) => TW.some(U => U !== own && y > U.y0 + .3 && y < U.H - .3 && Math.hypot(x - U.x, z - U.z) < U.prof(Math.atan2(z - U.z, x - U.x), y) - .5);
    const allTerr = [...Object.values(rings).flatMap(r => r.terr.map(t => [...t, null])), ...Object.values(towers).flatMap(t => t.ring.terr.map(q => [...q, t.T]))];
    for (const [x, y, z, e, own] of allTerr) if (R() < Math.min(.85, e * .12) && !towHide(own, x, y + 1, z)) { const H = Math.min(4 + R() * 6, e * 1.6), w = H * .55;
      near[Math.floor(R() * 3)].push({ m: new THREE.Matrix4().compose(V3(x, y - .15, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), R() * 6.3), V3(w, H, w)), k: .9 }); }
    for (const T of TW) if (T.H < 70) { const nT = Math.round(T.rTop * .5); for (let i = 0; i < nT; i++) { const a = R() * 2 * PI, rr = Math.sqrt(R()) * (T.rTop - 2.5), x = T.x + rr * Math.cos(a), z = T.z + rr * Math.sin(a);
      if (hiddenIn(T, x, T.H + 1, z, 0)) continue; const H = 5 + R() * 7, w = H * .55; near[Math.floor(R() * 3)].push({ m: new THREE.Matrix4().compose(V3(x, T.H + .05, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), R() * 6.3), V3(w, H, w)), k: .9 }); } }
    const P0 = pl(capPts), inCap = (x, z) => { let c = false; for (let i = 0, j = capPts.length - 1; i < capPts.length; j = i++) { const a = capPts[i], b = capPts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    for (let i = 0; i < 260; i++) { const x = -48 + R() * 140, z = -14 - R() * 26; if (!inCap(x, z)) continue;
      let dmin = 1e9; for (let u = 0; u < P0.len; u += 2) { const a = P0.at(u); dmin = Math.min(dmin, Math.hypot(a.x - x, a.z - z)); } if (dmin < 3 || dmin > 16) continue;
      if (hiddenIn(null, x, T1TOP + 1, z, 0)) continue; const H = 6 + R() * 8, w = H * .55; near[Math.floor(R() * 3)].push({ m: new THREE.Matrix4().compose(V3(x, T1TOP - .1, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), R() * 6.3), V3(w, H, w)), k: .9 }); }
    const inst = (geo, list, cast) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mats.tree, list.length), c = new THREE.Color(); list.forEach((t, i) => { m.setMatrixAt(i, t.m); m.setColorAt(i, c.setScalar(t.k)); }); m.castShadow = cast; m.receiveShadow = true; g.add(m); };
    near.forEach((l, i) => inst(geos[i], l, true)); far.forEach((l, i) => inst(geosF[i], l, false)); stats.trees = near.reduce((a, l) => a + l.length, 0) + '+' + far.reduce((a, l) => a + l.length, 0); }
  // ── SCREE and BOULDERS with snow: fans below the gullies, a belt of rubble at the foot of the wall (not at the portals and the ladder), boulders in the valley ──
  { const R = rng(77), geos = [0, 1, 2].map(v => { const ge = new THREE.IcosahedronGeometry(1, 2), p = ge.attributes.position, c = [];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (fbm(x * 1.6 + v * 7, y * 1.6 + z * 1.3 + v, 3) - .5) * .8; p.setXYZ(i, x * k * 1.15, Math.max(y * k * .72, -.25), z * k); }
      ge.computeVertexNormals(); const nr = ge.attributes.normal; for (let i = 0; i < p.count; i++) { const s = sst(.35, .6, nr.getY(i) + (hash2(i * .37, v) - .5) * .25), cc = mixc(ROCK[(i + v) % ROCK.length], SNOWC, s); c.push(...mulc(cc, s > .5 ? 1 : .85)); }
      ge.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return ge; }), lists = [[], [], []];
    const inM2 = (x, z) => (z < FACE_Z - .3 && x > -50 && x < 96) || TW.some(T => T.y0 < 1 && Math.hypot(x - T.x, z - T.z) < T.prof(Math.atan2(z - T.z, x - T.x), .5) - .8);
    const spots = [], fan = (x, z, nx, nz, n, rad) => { for (let i = 0; i < n; i++) { const a = (R() - .5) * 1.6, d = Math.sqrt(R()) * rad, ca = Math.cos(a), sa = Math.sin(a); spots.push([x + (nx * ca - nz * sa) * d, z + (nz * ca + nx * sa) * d, .25 + R() * R() * 1.3]); } };
    for (const r of Object.values(rings)) for (const [x, z] of r.gul) fan(x, z, 0, 1, 14, 6);
    for (const { T, ring } of Object.values(towers)) if (T.y0 < 1) for (const [x, z] of ring.gul) { const a = Math.atan2(z - T.z, x - T.x); fan(x, z, Math.cos(a), Math.sin(a), 16, 7); }
    for (let i = 0; i < 60; i++) { const x = -48 + R() * 36, z = FACE_Z + .8 + R() * 3; spots.push([x, z, .2 + R() * R() * 1.1]); }
    for (let i = 0; i < 40; i++) { const x = 36 + R() * 28, z = -5.2 + R() * 2.5; spots.push([x, z, .2 + R() * R() * .8]); }
    for (let i = 0; i < 40; i++) { const x = -150 + R() * 300, z = 20 + R() * 160; if (Math.abs(x) < 12 || Math.abs(z - OLD_Z) < 8) continue; spots.push([x, z, .5 + R() * R() * 2.2]); }
    for (const [x, z, s] of spots) { if (x > -12 && x < 14 && z < 10) continue; if (Math.abs(x) < 9 && z > FACE_Z) continue; if (inM2(x, z)) continue; const y = groundY(x, z);
      lists[Math.floor(R() * 3)].push(new THREE.Matrix4().compose(V3(x, y + s * .1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * 6.3, (R() - .5) * .3)), V3(s, s, s * (.8 + R() * .5)))); }
    lists.forEach((l, i) => { if (!l.length) return; const m = new THREE.InstancedMesh(geos[i], mats.boulder, l.length); l.forEach((mm, j) => m.setMatrixAt(j, mm)); m.castShadow = m.receiveShadow = true; g.add(m); }); }
  // ── SKY, MOON, BACKLIGHT, STATE ──
  const MOON = V3(-.06, .78, -.62).normalize();
  const sky = o.sky || await (await import('../world/sky.js')).build(ctx, { moonDir: MOON }); if (sky.U && sky.U.uMoon) sky.U.uMoon.value = MOON;
  const rim = new THREE.DirectionalLight(new THREE.Color(.7, .8, 1.0), .7); rim.castShadow = false; ctx.scene.add(rim, rim.target);
  ctx.preRender.push(() => { rim.position.copy(ctx.camera.position).addScaledVector(MOON, 100); rim.target.position.copy(ctx.camera.position); rim.updateMatrixWorld(); rim.target.updateMatrixWorld();
    const k = ctx.U.lamps.value; for (const l of lamps) l.light.intensity = l.I * k * lampGain; });
  let lampGain = 1;
  const moon = { dir: MOON, aim(pos, target) { MOON.copy(target).sub(pos).normalize(); return MOON; }, sizeDeg(d) { if (sky.U && sky.U.uMoonR) sky.U.uMoonR.value = d * D2R; }, crownTop };
  if (crownTop) moon.aim(V3(4, 6, 32), crownTop.clone().add(V3(-4, 30, 0)));
  const SHADOWS = { wide: { cx: 2, cy: 40, cz: -45, half: 100, dist: 340 }, valley: { cx: 8, cy: 6, cz: -2, half: 60, dist: 220 }, near: { cx: 4, cy: 5, cz: -10, half: 24, dist: 160 }, ledge: { cx: 26, cy: 8, cz: -6, half: 32, dist: 180 } };
  const state = (p = {}) => { ctx.setState('moon', false, true); sky.set(p.sky || 'moon'); if (ctx.envs.moon) ctx.scene.environment = ctx.envs.moon;
    const sh = typeof p.shadow === 'string' ? SHADOWS[p.shadow] : p.shadow; if (sh) { ctx.setShadow(sh); const sun = ctx.sun; sun.target.position.y = sh.cy || 0; sun.position.copy(ctx.sunDir).multiplyScalar(sh.dist).add(sun.target.position); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); }
    if (p.rim !== undefined) rim.intensity = p.rim; if (p.lamps !== undefined) lampGain = p.lamps; };
  ctx.setState('moon', false, true); sky.set('moon'); sky.bake('moon', L.STATES.moon.env); state({ shadow: 'wide' });
  // ── API ──
  const portals = { lower: { p: path(0).p, dir: path(0).dir }, upper: { p: path(SL).p, dir: path(SL).dir } };
  const oldLine = { z: OLD_Z, at: x => V3(x, RT, OLD_Z) };
  stats.ms = Math.round(performance.now() - T0); stats.SL = +SL.toFixed(3); stats.mouth = [+mx.toFixed(3), +mz.toFixed(3)]; stats.sB = +sB.toFixed(2); stats.xB = +xB.toFixed(2); stats.loop = PATH.loop;
  return { lin: { lower: linL, upper: linU }, mats, group: g, path, SL, plan, ladder: { rungs: LD.rungs, top: LD.top, foot: LD.foot, normal: LD.normal, spacing: LD.spacing, railW: LD.railW, railTop: LD.railTop }, vents, portals, oldLine, moon, state, groundY,
    massif: { T1TOP, towers: TW.map(T => ({ k: T.k, x: T.x, z: T.z, r0: T.r0, y0: T.y0, H: T.H, rTop: T.rTop, prof: T.prof })), crownTop },
    ledge: { y: UPY, z: LEDGE_Z, sStart: PATH.sLedge, sB, xB, inner: s => wIn(s), parapet: W_PAR }, lamps, sky, rim, crown, stats, shadows: SHADOWS };
}
