// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_valley.js: the VALLEY around the corkscrew massif (river, old line on Big Hill, camp, yard, second mountain, station PASS) for the example film's valley views.
// A layer ON TOP of sets/portal.js and sets/alpine_massif.js (those are not edited). The portal ground (near mesh and distant ring) is reshaped at runtime only where the valley changes it
// (river, Big Hill, camp, yard, track corridors): elsewhere the vertices stay byte-for-byte identical, so the hook (the corkscrew face) does not change. Portal trees and boulders in the river,
// on the tracks, in the yard and in the camp are hidden; the rest on reshaped ground are set to the new height (alpine_massif does the same).
// Exterior, fixed placement: it lives in the portal world's coordinates (+X east, +Z south toward the valley, the massif face at z = −12); move the camera, not the world.
// Life and dressing: lamps with light, cabins with lit windows, a water tower, signals and semaphores, bridges, turnouts, the wreck; add sets/alpine_dress.js (banks, drifts, telegraph line,
// fences, camp / yard / river props) and sets/alpine_peaks.js (terraced peaks on the far south and east horizons) for the full look (both used in the demos).
//
//   const V = await build(ctx, { W })   (W = portal build(ctx); alpine_massif build(ctx, { W }) runs BEFORE it; build(ctx) alone builds both first; legacy build(ctx, W) works) → API:
//   group, W, cams: { drone, river, campLane, pass, oldLine, secondMountain, yard, gradePost, wreck, dawnPortal } (VIEWS: camera + light + shadow window per view), and:
//   oldLine: { path(s) → { p, dir, up }, len, sTop, sBottom, sCurve, sJunction, sBridge: [s0, s1], at(x), plan(s), grade, xTop }
//     s = metres along the track from the west end (south bank, x ≈ −262) UPHILL: south bank z ≈ 85 → R 80 curve → bridge over the river (heading NE) → R 50 curve → junction with the
//     hook track (sJunction: x = −10, z = 16) → hook track (portal, z = 16, no rails built here) → sBottom (x = 125, start of the climb) → sTop (saddle x ≈ 618, y ≈ 60) → −3 % to x = 720.
//     p = rail head, dir = travel direction UPHILL (downhill = −dir), up = track normal. Grade 13 % (4.5 % on the signs), easements 30 and 40 m.
//     sCurve = where the runaway train (running DOWNHILL) leaves the R 50 curve (27° into the curve); wreck.fly = its point and flight direction. at(x) = rail head for x ≥ −10 (to place a locomotive).
//   river: { y: −1.2, z: 45, zAt(x), halfWidth(x), x0, x1 }   water y = −1.2; axis z ≈ 45 in front of the corkscrew (~47.5 at the yard, bends southeast beyond x = 200), water surface ~19 m wide
//   wreck: { p, yaw, roll, group, fly: { p, dir } }   old 4-4-0 on its side in the river (library A props/old_loco if present, else the pack's props/loco.js; rust, snow, ice floes); front points along (cos yaw, 0, −sin yaw)
//   mtn2:  { group, path2(s), SL2, portals2: { lower: { p, dir }, upper: { p, dir } }, center, top, heightAt(x, z), inside(x, z, margin), xray: { box, face }, lowerTrack(s), upper }
//     mountain = sets/alpine_peak2.js (a peak with a crown of spires instead of the v1 dome; rock ≥ 4.7 m from the T8 axis, wraps portal P9; steep() for the forest stays on the v1 dome because of the hook)
//     path2 like portal.path: s = 0 face of the lower portal (x = −31, z = 122, +Z inward), SL2 = face of the upper one (x = −40, y = 8.3, −Z outward). Lasso: straight 4 m, 90° right
//     (R 12), straight toward −X, 270° left (R 12.4), straight north to the upper mouth; the train passes over itself. lowerTrack(s): S-curve (R 30) from the lower portal to the express line x = 0 (z ≈ 67).
//   yard:  { track(x, i) → Vector3, z: [23.5, 28, 32.5], x0, x1: [3 ends], heavyFront: Vector3 (x = −62, z = 28), heavyDir }
//   pass:  { p, s, track(s), dir, station, view: { pos, look } }   station PASS at the corner of the ledge around the corkscrew's right shoulder (R 34 curve, 40° from its start), y = 8.3:
//     track(s) = W.path(W.SL + s) (s = 0 at the upper portal face), s = station distance from the upper portal; view = drone above the station looking down at the upper portal.
//   camp:  { lane(u) → Vector3, normal, dir, side, width, len, cabins: [{ p, yaw }] }   lane at x = −110 from z = +4 (u = 0, y = 0) north to z = −40 (u = 1, y = 8.8), grade 20 %
//   setLight(name = 'moon' | 'dawn' | 'day', u = .5, { shadow }) → light state, sky dome and environment light; u moves the sun along the state's arc (dawn 2° → 12°, day 18° → 32°;
//     moon ignores u). shadow = a name from V.shadows or { cx, cy, cz, half, dist }.   groundY(x, z) = valley height (second mountain included).
//   Light: 'moon' = the portal's moonlit night (pack state moon, sky world/sky.js); 'dawn' / 'day' = pack states dawn / day with the sky presets snow_dawn / snow_day of world/skies.js
//   (fallback without the sky library: world/sky_simple.js presets dawn / mid). sky = that sky module. Far views (drone): ctx.setRange(.5, 6000).
//   Example: const V = await (await import('./alpine_valley.js')).build(ctx, { W }); V.setLight('day', .5, { shadow: 'camp' }); ctx.setCam(...)
// Units: metres, Y up. Deterministic (seeded rng), no Math.random or Date.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as LT from '../kit/letter.js';
import { plume } from '../kit/steam.js';
import { groundY as portalY, OLD_Z, RT, UPY, XING, X2, makePath } from './portal.js';
const { rng, fbm, hash2, sst, memo } = M;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, D2R = PI / 180, Y1 = V3(0, 1, 0);
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k], mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u;

// ── geometry (as in portal): triangle collector with flat normals, vertex colours and UVs in metres; slab with a bevelled edge ─────────────────────────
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
  get count() { return this.p.length / 3; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
}
function inset(P, c) { const n = P.length, out = [];
  for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], d = P[(i + 1) % n];
    let e0u = b[0] - a[0], e0v = b[1] - a[1]; const l0 = Math.hypot(e0u, e0v) || 1; e0u /= l0; e0v /= l0;
    let e1u = d[0] - b[0], e1v = d[1] - b[1]; const l1 = Math.hypot(e1u, e1v) || 1; e1u /= l1; e1v /= l1;
    const k = Math.max(1 + e0v * e1v + e0u * e1u, .35), mu = (e0v + e1v) / k, mv = (-e0u - e1u) / k; out.push([b[0] - c * mu, b[1] - c * mv]); }
  return out; }
function slab(A, poly, d, c, o, U, V, N, col, uvo = [0, 0]) {
  let P = poly, ar = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1]; } if (ar < 0) P = P.slice().reverse();
  const n = P.length, cc = c > 0 ? Math.min(c, d * .5) : 0, I = cc > 0 ? inset(P, cc) : P;
  const W = (q, w) => [o.x + U.x * q[0] + V.x * q[1] + N.x * w, o.y + U.y * q[0] + V.y * q[1] + N.y * w, o.z + U.z * q[0] + V.z * q[1] + N.z * w];
  const NN = [N.x, N.y, N.z], tr = THREE.ShapeUtils.triangulateShape(I.map(q => new THREE.Vector2(q[0], q[1])), []);
  for (const t of tr) A.tri(W(I[t[0]], d), W(I[t[1]], d), W(I[t[2]], d), [I[t[0]][0] + uvo[0], I[t[0]][1] + uvo[1]], [I[t[1]][0] + uvo[0], I[t[1]][1] + uvo[1]], [I[t[2]][0] + uvo[0], I[t[2]][1] + uvo[1]], col, NN);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, p0 = P[i], p1 = P[j], eu = p1[0] - p0[0], ev = p1[1] - p0[1], el = Math.hypot(eu, ev); if (el < 1e-5) continue;
    const nu = ev / el, nv = -eu / el, ex = [U.x * nu + V.x * nv, U.y * nu + V.y * nv, U.z * nu + V.z * nv], vert = Math.abs(ev) > Math.abs(eu);
    const uf = (q, w) => vert ? [w + uvo[0], q[1] + uvo[1]] : [q[0] + uvo[0], w + uvo[1]];
    if (cc > 0) { const q0 = I[i], q1 = I[j], e2 = [(ex[0] + NN[0]) * .7071, (ex[1] + NN[1]) * .7071, (ex[2] + NN[2]) * .7071];
      A.quad(W(q0, d), W(q1, d), W(p1, d - cc), W(p0, d - cc), uf(q0, d), uf(q1, d), uf(p1, d - cc), uf(p0, d - cc), col, e2); }
    A.quad(W(p0, d - cc), W(p1, d - cc), W(p1, 0), W(p0, 0), uf(p0, d - cc), uf(p1, d - cc), uf(p1, 0), uf(p0, 0), col, ex); }
}
const colorize = (geo, c = [1, 1, 1]) => { const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; };
const boxG = (w, h, d, x, y, z, c = [1, 1, 1], ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return colorize(g, c); };
const cylG = (r0, r1, h, x, y, z, c = [1, 1, 1], seg = 10) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); g.translate(x, y, z); return colorize(g, c); };
// box from point a to point b (cross-section w across × h up)
function beamG(a, b, w, h, c = [1, 1, 1], up = Y1) { const d = b.clone().sub(a), len = d.length(), X = d.divideScalar(len);
  let U = up.clone().addScaledVector(X, -up.dot(X)); if (U.lengthSq() < 1e-6) U = V3(1, 0, 0).addScaledVector(X, -X.x); U.normalize(); const Z = X.clone().cross(U);
  const g = new THREE.BoxGeometry(len, h, w); g.applyMatrix4(new THREE.Matrix4().makeBasis(X, U, Z).setPosition(a.clone().add(b).multiplyScalar(.5))); return colorize(g, c); }

// ── TRACK PLAN: straight / arc segments (as in portal.makePath). h = heading angle from +X toward +Z; arc turn > 0 right (h grows), < 0 left ──────────────────
function planner(x0, z0, h0) {
  const segs = []; let x = x0, z = z0, h = h0, s = 0;
  const api = { segs,
    line(len) { segs.push({ k: 0, s0: s, len, x, z, h }); x += Math.cos(h) * len; z += Math.sin(h) * len; s += len; return api; },
    arc(R, turn) { const sg = Math.sign(turn), len = R * Math.abs(turn), cx = x - sg * R * Math.sin(h), cz = z + sg * R * Math.cos(h);
      segs.push({ k: 1, s0: s, len, x, z, h, R, sg, cx, cz }); h += turn; x = cx + sg * R * Math.sin(h); z = cz - sg * R * Math.cos(h); s += len; return api; },
    get s() { return s; }, get x() { return x; }, get z() { return z; }, get h() { return h; },
    plan(q) { if (q <= 0) { const g = segs[0]; return { x: g.x + Math.cos(g.h) * q, z: g.z + Math.sin(g.h) * q, h: g.h }; }
      let lo = 0, hi = segs.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].s0 <= q) lo = m; else hi = m - 1; }
      const g = segs[lo], u = q - g.s0;
      if (!g.k) return { x: g.x + Math.cos(g.h) * u, z: g.z + Math.sin(g.h) * u, h: g.h };
      const hh = g.h + g.sg * u / g.R; return { x: g.cx + g.sg * g.R * Math.sin(hh), z: g.cz - g.sg * g.R * Math.cos(hh), h: hh }; } };
  return api;
}
// distance of a point from the plan (segments s0 ∈ [sMin, sMax]) → { d, s }
function distPlan(P, x, z, sMin = -1e9, sMax = 1e9) {
  let best = 1e9, bs = 0;
  for (const g of P.segs) { if (g.s0 > sMax || g.s0 + g.len < sMin) continue; let d, s;
    if (!g.k) { const tx = Math.cos(g.h), tz = Math.sin(g.h), u = clamp((x - g.x) * tx + (z - g.z) * tz, 0, g.len); d = Math.hypot(x - g.x - tx * u, z - g.z - tz * u); s = g.s0 + u; }
    else { const th0 = g.h - g.sg * PI / 2; let da = Math.atan2(z - g.cz, x - g.cx) - th0; da = Math.atan2(Math.sin(da), Math.cos(da)); let u = g.sg * da * g.R; if (u < 0 && g.len > PI * g.R) u += 2 * PI * g.R;
      if (u >= 0 && u <= g.len) { d = Math.abs(Math.hypot(x - g.cx, z - g.cz) - g.R); s = g.s0 + u; }
      else { const pa = P.plan(g.s0), pb = P.plan(g.s0 + g.len), a = Math.hypot(x - pa.x, z - pa.z), b = Math.hypot(x - pb.x, z - pb.z); d = Math.min(a, b); s = a < b ? g.s0 : g.s0 + g.len; } }
    if (d < best) { best = d; bs = s; } }
  return { d: best, s: bs };
}

// surface from the actual mesh triangles (not the analytic vH; meshes without offset or rotation): buckets of CS metres over the plan. flag(mesh, a, b, c) → triangle flag.
// top(x, z, live) → highest height above the point (live = unflagged triangles only), −1e9 if nothing is above it
function triSampler(meshes, X0, Z0, X1, Z1, CS = 8, flag = null) {
  const bx = Math.max(1, Math.ceil((X1 - X0) / CS)), bz = Math.max(1, Math.ceil((Z1 - Z0) / CS)), B = Array.from({ length: bx * bz }, () => []), T = [];
  for (const mesh of meshes) { if (!mesh) continue; const P = mesh.geometry.attributes.position, I = mesh.geometry.index ? mesh.geometry.index.array : null, nt = (I ? I.length : P.count) / 3;
    for (let t = 0; t < nt; t++) { const a = I ? I[3 * t] : 3 * t, b = I ? I[3 * t + 1] : 3 * t + 1, c = I ? I[3 * t + 2] : 3 * t + 2, ax = P.getX(a), az = P.getZ(a), qx = P.getX(b), qz = P.getZ(b), cx = P.getX(c), cz = P.getZ(c);
      const x0 = Math.min(ax, qx, cx), x1 = Math.max(ax, qx, cx), z0 = Math.min(az, qz, cz), z1 = Math.max(az, qz, cz); if (x1 < X0 || x0 > X1 || z1 < Z0 || z0 > Z1) continue;
      const k = T.length / 10; T.push(ax, P.getY(a), az, qx, P.getY(b), qz, cx, P.getY(c), cz, flag ? flag(mesh, a, b, c) : 0);
      for (let i = Math.max(0, Math.floor((x0 - X0) / CS)); i <= Math.min(bx - 1, Math.floor((x1 - X0) / CS)); i++) for (let j = Math.max(0, Math.floor((z0 - Z0) / CS)); j <= Math.min(bz - 1, Math.floor((z1 - Z0) / CS)); j++) B[j * bx + i].push(k); } }
  return (x, z, live = false) => { const i = Math.floor((x - X0) / CS), j = Math.floor((z - Z0) / CS); if (i < 0 || j < 0 || i >= bx || j >= bz) return -1e9; let best = -1e9;
    for (const k of B[j * bx + i]) { const o = k * 10; if (live && T[o + 9]) continue; const ax = T[o], az = T[o + 2], qx = T[o + 3], qz = T[o + 5], cx = T[o + 6], cz = T[o + 8], d = (qz - cz) * (ax - cx) + (cx - qx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
      const u = ((qz - cz) * (x - cx) + (cx - qx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue;
      const y = u * T[o + 1] + v * T[o + 4] + w * T[o + 7]; if (y > best) best = y; } return best; };
}
// ── OLD LINE (Big Hill): climb profile from x = 125 (end of the hook track) ─────────────────────────────────────────────────────────────────────────
export const X_BOT = 125, CLIMB = { G: .13, E1: 30, U2: 460.3, E2: 40, G2: -.03 };
const _yU2 = CLIMB.G * CLIMB.E1 / 2 + CLIMB.G * (CLIMB.U2 - CLIMB.E1), _yE = _yU2 + CLIMB.G * CLIMB.E2 + (CLIMB.G2 - CLIMB.G) * CLIMB.E2 / 2;
export const U_TOP = CLIMB.U2 + CLIMB.E2 * CLIMB.G / (CLIMB.G - CLIMB.G2);   // summit (saddle) measured from the start of the climb
export const climbY = u => { const { G, E1, U2, E2, G2 } = CLIMB; return u <= 0 ? 0 : u < E1 ? G * u * u / (2 * E1) : u < U2 ? G * E1 / 2 + G * (u - E1) : u < U2 + E2 ? _yU2 + G * (u - U2) + (G2 - G) * (u - U2) ** 2 / (2 * E2) : _yE + G2 * (u - U2 - E2); };
const climbG = u => { const { G, E1, U2, E2, G2 } = CLIMB; return u <= 0 ? 0 : u < E1 ? G * u / E1 : u < U2 ? G : u < U2 + E2 ? G + (G2 - G) * (u - U2) / E2 : G2; };
const OL = (() => {
  const L1 = 122.5, A1 = 40 * D2R, R1 = 80, LB = 60, R2 = 50, x0 = -10 - (L1 + (R1 + R2) * Math.sin(A1) + LB * Math.cos(A1)), z0 = OLD_Z + (R1 + R2) * (1 - Math.cos(A1)) + LB * Math.sin(A1);
  const P = planner(x0, z0, 0); P.line(L1).arc(R1, -A1); const sB0 = P.s; P.line(LB); const sB1 = P.s; P.arc(R2, A1); const sJ = P.s;
  P.line(X_BOT - P.x); const sBot = P.s; P.line(720 - X_BOT); const len = P.s;
  const yAt = s => RT + climbY(s - sBot), gAt = s => climbG(s - sBot);
  const path = s => { const q = P.plan(s), g = gAt(s), dir = V3(Math.cos(q.h), g, Math.sin(q.h)).normalize(), up = V3(0, 1, 0).addScaledVector(dir, -dir.y).normalize(); return { p: V3(q.x, yAt(s), q.z), dir, up }; };
  return { P, path, yAt, sB0, sB1, sJ, sBot, sTop: sBot + U_TOP, sCurve: sJ - R2 * 27 * D2R, len, R2 };
})();

// ── RIVER ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const RIVER = { y: -1.2, hw: 9.2, bank: 2.4, x0: -440, x1: 440 };
export const riverZ = x => 45 + 3.2 * sst(30, 90, -x) + .7 * Math.sin(x * .021 + 1.3) + (x > 200 ? .0016 * (x - 200) ** 2 : 0);
const riverDZ = x => riverZ(x + .5) - riverZ(x - .5);
export const riverHW = x => RIVER.hw + .7 * Math.sin(x * .043 + 2.1);
const riverD = (x, z) => Math.abs(z - riverZ(x)) / Math.sqrt(1 + riverDZ(x) ** 2);
function riverCut(x, z) {
  if (x < RIVER.x0 - 60 || x > RIVER.x1 + 60) return 1e9;
  const d = riverD(x, z), hw = riverHW(x), endK = Math.max(0, RIVER.x0 - x, x - RIVER.x1) * 1.5;   // beyond the ends the riverbed rises
  let c; if (d < hw) c = RIVER.y - .15 - 1.5 * (1 - (d / hw) ** 2); else if (d < hw + RIVER.bank) c = RIVER.y - .15 + 1.35 * sst(hw, hw + RIVER.bank, d); else c = (d - hw - RIVER.bank) * .85;
  return c + endK;
}

// ── VALLEY TERRAIN: portal ground + Big Hill + camp + yard + track corridors, the river cuts its bed ─────────────────────────────────────────────────────────────
function hillY(x, z) {   // Big Hill slope: the track climbs it eastward; it rises to the north and falls south to the river (rises toward the saddle)
  const base = climbY(x - X_BOT), dz = z - OLD_Z, a = Math.abs(dz), n1 = fbm(x * .018 + 7.1, z * .018 + 3.3, 3) - .5, n2 = fbm(x * .006 + 1.7, z * .006 + 9.1, 3) - .5;
  let h; if (dz < 0) h = base + a * (.06 + .17 * sst(110, 220, x) + .1 * n2); else h = Math.max(base - a * (.5 - .85 * sst(360, 580, x)), 0);
  h += (n1 * 8 + n2 * 14) * sst(8, 45, a);
  return base + (h - base) * sst(3.4, 10, a);
}
export const CAMP = { x: -110, z0: 4, z1: -40, g: .2, w: 8 };
function campY(x, z) { const r = Math.max(0, CAMP.z0 - z), y = r <= 44 ? CAMP.g * r : 8.8 + (r - 44) * .12; return y + .3 * (fbm(x * .07 + 3, z * .07 + 9, 2) - .5) * sst(5, 9, Math.abs(x - CAMP.x)); }
// second mountain and its tracks (the corridors need the plan)
const M2FILL = { value: .22 };   // night fill light for the second mountain (its north side is shadowed from both moon and sun)
export const MT2 = { cx: -62, cz: 188, axE: 52, axW: 100, az: 72, H: 76, zF: 122, bx0: -58, bx1: -16, bTop: 21, bDepth: 15, xL: -31, xU: -40 };
const M2L = (() => { const th = Math.acos(1 - (0 - MT2.xL) / 60), P = planner(MT2.xL, MT2.zF, -PI / 2); P.line(2).arc(30, th).arc(30, -th); const sMerge = P.s; P.line(30); P.sMerge = sMerge; return P; })();
const P2 = (() => { const P = planner(MT2.xL, MT2.zF, PI / 2); P.line(4).arc(12, PI / 2).line(9.4).arc(12.4, -1.5 * PI); P.line(4 + 12 + 12.4); const SL2 = P.s; P.line(40); P.SL2 = SL2; return P; })();
function corridors(x, z, h) {
  if (x > -300 && x < 0 && z > -8 && z < 108) { const q = distPlan(OL.P, x, z, -5, OL.sJ + 5); if (q.d < 10) h *= sst(3.4, 10, q.d); }
  { const g0 = OL.P.segs[0]; if (x > g0.x - 16.5 && x <= g0.x + 1 && Math.abs(z - g0.z) < 10) h *= sst(3.4, 10, Math.abs(z - g0.z)); }   // fix: corridor reaches the back of the portal P6 block (it used to end 1.6 m before the face)
  if (x > 95 && x < 797.5 && Math.abs(z - OLD_Z) < 10) { const f = climbY(x - X_BOT); h = f + (h - f) * sst(3.4, 10, Math.abs(z - OLD_Z)); }   // fix: up to 797.5 (back of the P7 block; was 760, track 760-787 was underground)
  if (z > 150 && z < 388.3 && Math.abs(x) < 12) h *= sst(3.4, 12, Math.abs(x));   // fix: up to 388.3 (back of the P5 block; was 380, ground stood in the tunnel 2.5 m behind the face)
  if (x > -48 && x < 10 && z > 50 && z < 128) { const q = distPlan(M2L, x, z, -1, 1e9); if (q.d < 10) h *= sst(3.4, 10, q.d); }
  return h;
}
export function vH(x, z) {
  let h = portalY(x, z);
  const wb = sst(95, 150, x) * (1 - sst(780, 920, x)) * sst(-280, -170, z) * sst(330, 230, z); if (wb > 0) h += (hillY(x, z) - h) * wb;
  const wr = sst(772, 802, x) * (1 - sst(900, 960, x)) * (1 - sst(40, 110, Math.abs(z - OLD_Z))); if (wr > 0) h += 26 * wr;   // fix: ridge beyond the saddle, portal P7 is set into the slope (was a free-standing block on the plain)
  const wc = sst(-182, -152, x) * sst(-62, -80, x) * sst(17, 7, z) * sst(-125, -90, z); if (wc > 0) h += (campY(x, z) - h) * wc;
  const wy = sst(-280, -262, x) * sst(-36, -46, x) * sst(13, 19, z) * sst(41, 37, z); if (wy > 0) h *= 1 - wy;
  h = corridors(x, z, h);
  return Math.min(h, riverCut(x, z));
}

// ── SECOND MOUNTAIN: terraced field (a lighter alpine_massif: beds, snowy benches, vertical risers), darker and wider, no spires; the portal face is an extruded block ───
const M2B = (() => { const R = rng(7419), b = [-1e4, 0]; let y = 0; while (y < 150) { y += 2.6 + R() * 3.8; b.push(y); } b.push(1e4); return b; })();
function m2F(x, z) {
  const ex = (x - MT2.cx) / (x > MT2.cx ? MT2.axE : MT2.axW), ez = (z - MT2.cz) / MT2.az, th = Math.atan2(ez, ex);
  const lobe = 1 + .06 * Math.sin(th * 3 + 1.1) + .045 * Math.sin(th * 7 + .3) + .24 * (fbm(Math.cos(th) * 1.6 + 4.2, Math.sin(th) * 1.6 + 2.3, 3) - .5);
  const e = Math.hypot(ex, ez) * lobe; if (e > 1.04) return -3;
  const ridge = 1 - 2 * Math.abs(fbm(x * .02 + 3.3, z * .02 + 1.1, 3) - .5);
  let F = MT2.H * (1 - Math.pow(Math.min(e, 1), 1.65)) + 7 * (fbm(x * .028 + 2, z * .028 + 5, 3) - .5) * 2 + 10 * ridge - 2 + 9 + 10 * fbm(Math.cos(th) * 2.1 + 8, Math.sin(th) * 2.1 + 1, 2);
  F *= sst(1.0, .985, e);
  const bx = sst(MT2.bx0 + 2, MT2.bx0 + 8, x) * sst(MT2.bx1 - 1, MT2.bx1 - 4, x);
  if (bx > 0 && z < MT2.zF + .3) F *= 1 - bx * sst(MT2.zF + .3, MT2.zF - .5, z);
  if (x > MT2.bx0 + .4 && x < MT2.bx1 - .4 && z > MT2.zF + .4 && z < MT2.zF + MT2.bDepth - .4) F = Math.min(F, MT2.bTop - 4);
  return F;
}
function m2T(F, x, z) { const w = 1.1 * (fbm(x * .018 + 3, z * .018 + 8, 2) - .5) * 2, f = F + w;
  let lo = 0, hi = M2B.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (M2B[m] <= f) lo = m; else hi = m; }
  const b0 = M2B[lo], b1 = M2B[hi], t = (f - b0) / (b1 - b0); return { y: Math.max(.05, b0 + (b1 - b0) * sst(.5, .93, t) - w), k: lo }; }
export const m2H = (x, z) => { const F = m2F(x, z); return F > 0 ? m2T(F, x, z).y : -2.5; };
const groundY0 = (x, z) => { const h = vH(x, z); if (x < -175 || x > 0 || z < 105 || z > 272) return h;
  if (x > MT2.bx0 && x < MT2.bx1 && z > MT2.zF && z < MT2.zF + MT2.bDepth) return MT2.bTop; return Math.max(h, m2H(x, z)); };   // v1 dome: only steep() when planting the forest (hook)
let m2Rock = null;   // sets/alpine_peak2.js heightAt (the new second mountain); set by build in step 6
export const groundY = (x, z) => { if (!m2Rock) return groundY0(x, z); const h = vH(x, z); if (x < -255 || x > 0 || z < 105 || z > 440) return h;
  if (x > MT2.bx0 && x < MT2.bx1 && z > MT2.zF && z < MT2.zF + MT2.bDepth) return MT2.bTop; return Math.max(h, m2Rock(x, z)); };

// ── colours and materials ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const SNOWC = lin('#f2f6fc'), SN = lin('#eef3fb'), RK = lin('#6d7a8f'), FO = lin('#1d3a35'), GRAV = lin('#8e8984'), GRAN = lin('#a2a3a6'), SOOT = lin('#c3c7cf');
const ROCKB = ['#8e959f', '#9aa1aa', '#878f99', '#a0a6ae', '#959ca6'].map(lin);
const ROCK2 = ['#5f6876', '#68717f', '#59616e', '#717a87', '#646d7b', '#6c7380'].map(lin), OCH2 = ['#8a7457', '#7f6a4f', '#937b5c'].map(lin), SNOW2 = lin('#e8eef8');
const vmats = ctx => memo('alpine_valley.mats', () => ({
  water: new THREE.MeshStandardMaterial({ color: '#0b5560', roughness: .3, metalness: 0, envMapIntensity: .75 }),
  ice: new THREE.MeshStandardMaterial({ color: '#eaf3fb', roughness: .42, metalness: 0, envMapIntensity: 1.2 }),
  shore: new THREE.MeshStandardMaterial({ color: '#e2edf8', roughness: .3, metalness: 0, envMapIntensity: 1.3, vertexColors: true }),
  timber: M.timber('#5e4632', { tile: 1.2, worn: .4, seed: 7 }), logs: M.timber('#7a5a3c', { tile: 1.4, worn: .3, seed: 9 }), plank: M.wood({ col: '#7d6145', boards: 6, tile: 2.2, worn: .4, seed: 4 }),
  roof: M.wood({ col: '#4a3a2e', boards: 10, tile: 2.4, worn: .5, seed: 6 }), dark: M.matte('#2a2420', .9), red: M.matte('#b5262b', .7), cream: M.matte('#e9dcbc', .8),
  win: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.5, .62) }), truss: M.iron(.55), m2: null,
}));

// ── TRACK (as in portal.track): gravel with snow, ties with snow, rails, snow banks; lift = raise (joins the hook track without z-fighting) ───────────────
function track(g, mats, pathFn, s0, s1, o = {}) {
  const step = o.step || .5, lift = o.lift || 0, ST = []; for (let s = s0; s < s1 - 1e-6; s += step) ST.push(s); ST.push(s1);
  const F = ST.map(s => { const q = pathFn(s), r = V3(-q.dir.z, 0, q.dir.x).normalize(), u = r.clone().cross(q.dir).normalize(); return { s, p: q.p, d: q.dir, r, u, f: q.p.clone().addScaledVector(u, -RT + lift) }; });
  const W = (F_, rr, hh) => [F_.f.x + F_.r.x * rr + F_.u.x * hh, F_.f.y + F_.r.y * rr + F_.u.y * hh, F_.f.z + F_.r.z * rr + F_.u.z * hh];
  const sweep = (A, prof, col, gap, ex = 'up') => { for (let i = 0; i < F.length - 1; i++) { const a = F[i], b = F[i + 1]; if (gap && (gap(a) || gap(b))) continue;
      for (let j = 0; j < prof.length - 1; j++) { const pa = prof[j], pb = prof[j + 1]; if (Math.abs(pa[0] - pb[0]) < 1e-4 && ex === 'up') continue;
        const e = ex === 'up' ? [a.u.x, a.u.y, a.u.z] : (() => { const nr = pb[1] - pa[1], nh = -(pb[0] - pa[0]); const ln = Math.hypot(nr, nh) || 1;
          const vr = (pa[0] + pb[0]) / 2 - ex[0], vh = (pa[1] + pb[1]) / 2 - ex[1], sgn = ex === 'ccw' ? 1 : (nr * vr + nh * vh) < 0 ? -1 : 1; return [(a.r.x * nr + a.u.x * nh) * sgn / ln, (a.r.y * nr + a.u.y * nh) * sgn / ln, (a.r.z * nr + a.u.z * nh) * sgn / ln]; })();
        A.quad(W(a, ...pa), W(b, ...pa), W(b, ...pb), W(a, ...pb), [a.s, pa[0]], [b.s, pa[0]], [b.s, pb[0]], [a.s, pb[0]], col, e); } } };
  const mesh = (A, mat, cast = true) => { const m = new THREE.Mesh(A.geo(), mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  { const A = new Acc(); sweep(A, [[2.75, -.07], [1.65, .13], [-1.65, .13], [-2.75, -.07]], [1, 1, 1], o.bedGap ? F_ => o.bedGap(F_.p, F_.s) : null); mesh(A, mats.bed, false); }
  if (o.banks !== false) { const A = new Acc(), bg = F_ => (o.bankGap && o.bankGap(F_.p, F_.s)), bgR = F_ => bg(F_) || (o.bankGapR && o.bankGapR(F_.p, F_.s)), bgL = F_ => bg(F_) || (o.bankGapL && o.bankGapL(F_.p, F_.s));
    if (o.bankSide !== -1) sweep(A, [[3.6, -.14], [3.05, .1], [2.6, .2], [2.28, .11], [2.0, .02]], SNOWC, bgR); if (o.bankSide !== 1) sweep(A, [[-2.0, .02], [-2.28, .11], [-2.6, .2], [-3.05, .1], [-3.6, -.14]], SNOWC, bgL); mesh(A, mats.snow, false); }
  { const hw = .036, bw = .07, web = .009, H = RT - .16, prof = [[bw, 0], [bw, .012], [web, .03], [web, H - .04], [hw, H - .028], [hw, H - .004], [hw - .006, H], [-hw + .006, H], [-hw, H - .004], [-hw, H - .028], [-web, H - .04], [-web, .03], [-bw, .012], [-bw, 0]];
    const A = new Acc(), Hh = new Acc(), rg = o.railGap ? F_ => o.railGap(F_.p, F_.s) : null;
    for (const sd of [-1, 1]) { const zc = sd * (L.GAUGE / 2 + .036); sweep(A, prof.map(p => [p[0] + zc, p[1] + .16]), [1, 1, 1], rg, 'ccw'); sweep(Hh, [[zc + hw - .009, .16 + H + .0012], [zc - hw + .009, .16 + H + .0012]], [1, 1, 1], rg); }
    mesh(A, mats.railSide); mesh(Hh, mats.railHead, false); }
  { const R = rng(o.seed || 5), list = [], snowL = []; for (let s = s0 + .3; s < s1; s += .6) { const q = pathFn(s + (R() - .5) * .03); if (o.tieGap && o.tieGap(q.p, s)) continue; const r = V3(-q.dir.z, 0, q.dir.x).normalize(), u = r.clone().cross(q.dir).normalize();
      const m = new THREE.Matrix4().makeBasis(q.dir, u, r).setPosition(q.p.clone().addScaledVector(u, -RT + .06 + lift)); list.push({ m, k: .75 + R() * .45 });
      if (R() < (o.tieSnow ?? .6)) { const len = 1.2 + R() * 1.2, off = (R() - .5) * (2.4 - len); snowL.push(new THREE.Matrix4().makeBasis(q.dir, u, r).setPosition(q.p.clone().addScaledVector(u, -RT + .175 + lift).addScaledVector(r, off)).multiply(new THREE.Matrix4().makeScale(1, .7 + R() * .8, len / 2.2))); } }
    if (list.length) { const tg = M.G.boxUV(M.G.rbox(.235, .2, 2.6, .02, 1)), ti = new THREE.InstancedMesh(tg, mats.tie, list.length), c = new THREE.Color();
      list.forEach((t, i) => { ti.setMatrixAt(i, t.m); ti.setColorAt(i, c.setScalar(t.k)); }); ti.castShadow = ti.receiveShadow = true; g.add(ti); }
    if (snowL.length) { const sg = M.G.rbox(.2, .04, 2.2, .018, 2), si = new THREE.InstancedMesh(sg, mats.snowP, snowL.length); snowL.forEach((m, i) => si.setMatrixAt(i, m)); si.receiveShadow = true; g.add(si); } }
  return F;
}
// ── TURNOUT (ported from v2): switch blades, closure rails, frog (V point and wing rails), guard rails, long ties, shared bed, switch stand with lever.
//    A(u), B(u) → { p, dir } pointing toward the frog, u = 0 at the blade points (both pieces overlap there); sb = side of branch B (+1 = right of A). Within the turnout it alone draws
//    the rails: adjacent track() pieces start at u = 0 (shared track) and at u = len (each branch). o.stand = 'A' | 'B' | false: stand on the outer side of branch A / B. ──
const ZC = L.GAUGE / 2 + .036, RAILP = (() => { const hw = .036, bw = .07, web = .009, H = RT - .16;
  return { H, hw, prof: [[bw, 0], [bw, .012], [web, .03], [web, H - .04], [hw, H - .028], [hw, H - .004], [hw - .006, H], [-hw + .006, H], [-hw, H - .004], [-hw, H - .028], [-web, H - .04], [-web, .03], [-bw, .012], [-bw, 0]] }; })();
const frameAt = (leg, u, lat = 0, lift = 0) => { const q = leg(u), r = V3(-q.dir.z, 0, q.dir.x).normalize(), up = r.clone().cross(q.dir).normalize();
  return { s: u, p: q.p, d: q.dir, r, u: up, f: q.p.clone().addScaledVector(up, -RT + lift).addScaledVector(r, lat) }; };
function sweepF(A, F, prof, col, ex = 'up') {
  const Wp = (F_, rr, hh) => [F_.f.x + F_.r.x * rr + F_.u.x * hh, F_.f.y + F_.r.y * rr + F_.u.y * hh, F_.f.z + F_.r.z * rr + F_.u.z * hh];
  for (let i = 0; i < F.length - 1; i++) { const a = F[i], b = F[i + 1], PA = typeof prof === 'function' ? prof(a) : prof, PB = typeof prof === 'function' ? prof(b) : prof;
    for (let j = 0; j < PA.length - 1; j++) { const pa = PA[j], pb = PA[j + 1], qa = PB[j], qb = PB[j + 1]; if (Math.abs(pa[0] - pb[0]) < 1e-4 && ex === 'up') continue;
      const e = ex === 'up' ? [a.u.x, a.u.y, a.u.z] : (() => { const nr = pb[1] - pa[1], nh = -(pb[0] - pa[0]), ln = Math.hypot(nr, nh) || 1, vr = (pa[0] + pb[0]) / 2 - ex[0], vh = (pa[1] + pb[1]) / 2 - ex[1], sg = ex === 'ccw' ? 1 : (nr * vr + nh * vh) < 0 ? -1 : 1;
        return [(a.r.x * nr + a.u.x * nh) * sg / ln, (a.r.y * nr + a.u.y * nh) * sg / ln, (a.r.z * nr + a.u.z * nh) * sg / ln]; })();
      A.quad(Wp(a, ...pa), Wp(b, ...qa), Wp(b, ...qb), Wp(a, ...pb), [a.s, pa[0]], [b.s, qa[0]], [b.s, qb[0]], [a.s, pb[0]], col, e); } } }
const sepAt = (A, B, u, sb) => { const a = A(u), b = B(u); return sb * ((b.p.x - a.p.x) * -a.dir.z + (b.p.z - a.p.z) * a.dir.x) / Math.hypot(a.dir.x, a.dir.z); };
const bisect = (f, lo, hi, n = 40) => { for (let i = 0; i < n; i++) { const m = (lo + hi) / 2; if (f(m)) lo = m; else hi = m; } return (lo + hi) / 2; };
export function turnoutLen(A, B, sb, tail = 4.5) { const uF = bisect(u => sepAt(A, B, u, sb) < 2 * ZC, .5, 120); return { uF, len: uF + tail }; }
const put2 = (g, mat, geo, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
function turnout(g, mats, VM, A, B, o) {
  const sb = o.sb, { uF, len } = turnoutLen(A, B, sb), uT = bisect(u => sepAt(A, B, u, sb) < 2 * ZC - .12, .5, uF), Lb = o.Lb || 6.5, lift = o.lift || 0, fl = .12, fx = .34;
  const cA = o.set === 'B' ? .182 : .072, cB = o.set === 'B' ? .072 : .182;
  const us = (u0, u1, st = .25) => { const n = Math.max(1, Math.ceil((u1 - u0) / st)), o2 = []; for (let i = 0; i <= n; i++) o2.push(u0 + (u1 - u0) * i / n); return o2; };
  const mesh = (acc, mat, cast = true) => { const m = new THREE.Mesh(acc.geo(), mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const RA = new Acc(), RH = new Acc(), { H, hw, prof } = RAILP, rp = prof.map(p => [p[0], p[1] + .16]), hp = [[hw - .009, .16 + H + .0012], [-hw + .009, .16 + H + .0012]];
  const rail = (leg, u0, u1, lat) => { if (u1 - u0 < .05) return; const F = us(u0, u1).map(u => frameAt(leg, u, lat(u), lift)); sweepF(RA, F, rp, [1, 1, 1], 'ccw'); sweepF(RH, F, hp, [1, 1, 1]); };
  const fla = (u, a, b) => u <= a ? 0 : u >= b ? 1 : sst(a, b, u);
  rail(A, 0, len, () => -sb * ZC); rail(B, 0, len, () => sb * ZC);                                     // stock rails (outer rails of both routes)
  rail(A, 0, Lb, u => sb * (ZC - cA * (1 - u / Lb))); rail(B, 0, Lb, u => -sb * (ZC - cB * (1 - u / Lb)));   // switch blades (A closed when set to A)
  rail(A, Lb, uT, () => sb * ZC); rail(B, Lb, uT, () => -sb * ZC);                                     // closure rails
  rail(B, uT, uF + 3.2, u => -sb * (ZC - fl - (fx - fl) * fla(u, uF + 2.2, uF + 3.2)));                  // frog wing rails beside the point
  rail(A, uT, uF + 3.2, u => sb * (ZC - fl - (fx - fl) * fla(u, uF + 2.2, uF + 3.2)));
  rail(A, uF, len, () => sb * ZC); rail(B, uF, len, () => -sb * ZC);                                   // frog point (V)
  const chk = u => fl + (fx - fl) * (1 - fla(u, uF - 3, uF - 2.2) + fla(u, uF + 2.2, uF + 3));
  rail(A, uF - 3, uF + 3, u => -sb * (ZC - chk(u))); rail(B, uF - 3, uF + 3, u => sb * (ZC - chk(u)));   // guard rails
  mesh(RA, mats.railSide); mesh(RH, mats.railHead, false);
  { const F = us(0, len, .5).map(u => { const fr = frameAt(A, u, 0, lift); fr.sp = Math.max(0, sepAt(A, B, u, sb)); return fr; }), Ab = new Acc();   // shared gravel bed
    sweepF(Ab, F, fr => sb > 0 ? [[2.75 + fr.sp, -.07], [1.65 + fr.sp, .13], [-1.65, .13], [-2.75, -.07]] : [[2.75, -.07], [1.65, .13], [-1.65 - fr.sp, .13], [-2.75 - fr.sp, -.07]], [1, 1, 1]); mesh(Ab, mats.bed, false);
    const As = new Acc(), bkR = [[3.6, -.14], [3.05, .1], [2.6, .2], [2.28, .11], [2.0, .02]], bkL = [[-2.0, .02], [-2.28, .11], [-2.6, .2], [-3.05, .1], [-3.6, -.14]];
    const side = (leg, sd) => sweepF(As, us(0, len, .5).map(u => frameAt(leg, u, 0, lift)), sd > 0 ? bkR : bkL, SNOWC);
    side(A, -sb); side(B, sb); mesh(As, mats.snow, false); }
  { const R = rng(o.seed || 71), list = [], snowL = []; for (let u = .3; u < len; u += .6) { const fr = frameAt(A, u, 0, lift), sp = Math.max(0, sepAt(A, B, u, sb)), Lt = 2.6 + sp;
      list.push({ m: new THREE.Matrix4().makeBasis(fr.d, fr.u, fr.r).setPosition(fr.f.clone().addScaledVector(fr.u, .06).addScaledVector(fr.r, sb * sp / 2)).multiply(new THREE.Matrix4().makeScale(1, 1, Lt / 2.6)), k: .75 + R() * .45 });
      if (R() < .45) { const l2 = .8 + R() * 1.2, off = (R() - .5) * (Lt - l2 - .4) + sb * sp / 2; snowL.push(new THREE.Matrix4().makeBasis(fr.d, fr.u, fr.r).setPosition(fr.f.clone().addScaledVector(fr.u, .175).addScaledVector(fr.r, off)).multiply(new THREE.Matrix4().makeScale(1, .7 + R() * .6, l2 / 2.2))); } }
    const ti = new THREE.InstancedMesh(M.G.boxUV(M.G.rbox(.235, .2, 2.6, .02, 1)), mats.tie, list.length), c = new THREE.Color(); list.forEach((t, i) => { ti.setMatrixAt(i, t.m); ti.setColorAt(i, c.setScalar(t.k)); });
    ti.castShadow = ti.receiveShadow = true; g.add(ti);
    if (snowL.length) { const si = new THREE.InstancedMesh(M.G.rbox(.2, .04, 2.2, .018, 2), mats.snowP, snowL.length); snowL.forEach((m, i) => si.setMatrixAt(i, m)); si.receiveShadow = true; g.add(si); } }
  if (o.stand !== false) { const onB = o.stand === 'B', L_ = onB ? B : A, sd = onB ? sb : -sb;                                    // switch stand with target and lever
    const fr = frameAt(L_, 1.3, sd * 2.35, lift), at = (dr, dy, dd = 0) => fr.f.clone().addScaledVector(fr.r, dr).addScaledVector(fr.u, dy).addScaledVector(fr.d, dd), ad = V3(fr.d.x, 0, fr.d.z).normalize();
    const B_ = new THREE.Group(); g.add(B_); const add = (geo, mat, p, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); m.castShadow = cast; m.receiveShadow = true; B_.add(m); return m; };
    add(new THREE.BoxGeometry(.9, .28, .5), VM.timber, at(0, .1)); add(new THREE.BoxGeometry(.16, 1.25, .16), mats.iron, at(0, .82));
    const tgt = add(new THREE.CylinderGeometry(.3, .3, .05, 18), VM.red, at(0, 1.62)); tgt.quaternion.setFromUnitVectors(V3(0, 1, 0), ad);
    const rim = add(new THREE.TorusGeometry(.3, .025, 6, 18), mats.iron, at(0, 1.62)); rim.lookAt(at(0, 1.62).add(ad));
    const lv = add(new THREE.BoxGeometry(.06, .06, .95), mats.iron, at(sd * .45, 1.0)); lv.lookAt(at(sd * .45, 1.0).add(V3(0, .6, 0)).addScaledVector(fr.r, sd * .7));
    put2(g, mats.iron, beamG(at(-sd * .2, .14, -.6), at(-sd * (2.35 + ZC + .1), .14, -.6), .05, .05)); }
  return { uF, uT, len, sb, toe: A(0).p.clone(), frog: frameAt(A, uF, sb * ZC).f.clone().add(V3(0, RT, 0)) };
}
// lantern (as in portal): on a bracket or a post; build adds the light (lamps)
function lantern(mats, { post = false, h = 4.3 } = {}) {
  const g = new THREE.Group(), add = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const by = post ? h : 0;
  add(new THREE.BoxGeometry(.24, .34, .24), mats.glow, 0, by, 0, false);
  for (const [sx, zParam] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(new THREE.BoxGeometry(.035, .4, .035), mats.iron, sx * .125, by, zParam * .125);
  add(new THREE.BoxGeometry(.32, .05, .32), mats.iron, 0, by - .2, 0); add(new THREE.BoxGeometry(.3, .04, .3), mats.iron, 0, by + .19, 0);
  { const c = add(new THREE.ConeGeometry(.25, .2, 4), mats.iron, 0, by + .31, 0); c.rotation.y = PI / 4; }
  if (post) { add(new THREE.CylinderGeometry(.065, .1, h - .2, 10), mats.iron, 0, (h - .2) / 2, 0); add(new THREE.CylinderGeometry(.16, .2, .45, 10), mats.iron, 0, .22, 0); add(new THREE.BoxGeometry(.5, .04, .04), mats.iron, 0, h - .32, 0); }
  else { add(new THREE.BoxGeometry(.045, .045, .62), mats.iron, 0, by + .5, -.31); add(new THREE.BoxGeometry(.04, .3, .04), mats.iron, 0, by + .36, 0); add(new THREE.BoxGeometry(.16, .3, .03), mats.iron, 0, by + .45, -.62); }
  return { group: g, by };
}
// ── PORTAL (copy of the portal.portal look: ashlar blocks, semicircular arch with keystone, cornice with snow and icicles; no wing walls). Local: origin = centre of the mouth on the formation, face z = 0, outward +Z ──
const OW = 2.7, SPR = 3.9, RO = 3.45, FT = .62;
function portalFace(mats, { FWL = 4.9, FWR = 4.9, seed = 1 } = {}) {
  const g = new THREE.Group(), A = new Acc(), S = new Acc(), I = new Acc(), R = rng(seed), X = V3(1, 0, 0), Y = V3(0, 1, 0), Z = V3(0, 0, 1);
  const gc = () => { const k = .74 + R() * .26; return [GRAN[0] * k, GRAN[1] * k * (1 + (R() - .5) * .03), GRAN[2] * k * (1 + (R() - .5) * .05)]; };   // slightly darker than the corkscrew
  const stone = (poly, z0, z1, ch = .045) => slab(A, poly, z1 - z0, ch, V3(0, 0, z0), X, Y, Z, gc(), [R() * 5, R() * 5]);
  const snowXZ = (x0, x1, z0, z1, y, th, ch = .5) => slab(S, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], th, th * ch, V3(0, y, 0), X, Z, Y, mulc(SNOWC, .97 + R() * .05), [0, 0]);
  const RO2 = RO + .02, ringX = y => { const dy = y - SPR; return dy >= RO2 ? 0 : Math.sqrt(RO2 * RO2 - dy * dy); }, KG = .36;
  const courses = [[0, .6, .72]]; for (let i = 0; i < 5; i++) courses.push([.6 + i * .66, 1.26 + i * .66, FT]); for (let i = 0; i < 6; i++) courses.push([SPR + i * .65, SPR + .65 + i * .65, FT]);
  for (const [yb, yt, fr] of courses) for (const side of [-1, 1]) { const xe = side < 0 ? FWL : FWR, above = yb >= SPR - 1e-6, kg = yt > SPR + RO - .45 ? KG : 0; let x = OW;
    if (above) { const xin = Math.max(ringX(yb), ringX(yt), kg), w = .7 + R() * .5, xo = Math.min(xe, xin + w), pts = [];
      for (let i = 0; i <= 5; i++) { const y = yb + (yt - yb) * i / 5; pts.push([Math.max(ringX(y), kg), y]); }
      stone([[xo, yb], [xo, yt], ...pts.reverse()].map(p => [p[0] * side, p[1]]), 0, fr + (R() - .5) * .03); x = xo + .02; }
    while (x < xe - .25) { let w = .8 + R() * .75; if (xe - (x + w) < .45) w = xe - x; const x1 = Math.min(xe, x + w);
      stone([[x * side, yb + .012], [x1 * side, yb + .012], [x1 * side, yt - .012], [x * side, yt - .012]], 0, fr + (R() - .5) * .035); x = x1 + .02; } }
  const NV = 17; for (let i = 0; i < NV; i++) { const key = i === 8, a0 = i * PI / NV + .006, a1 = (i + 1) * PI / NV - .006, am = (a0 + a1) / 2, ro = key ? 3.82 : RO, ri = OW;
    const P2_ = (r, a) => [r * Math.cos(a), SPR + r * Math.sin(a)];
    const poly = key ? [P2_(ri, a0), P2_(ri, am), P2_(ri, a1), [P2_(RO, a1)[0], SPR + ro], [P2_(RO, a0)[0], SPR + ro]] : [P2_(ri, a0), P2_(ri, am), P2_(ri, a1), P2_(ro, a1), P2_(ro, am), P2_(ro, a0)];
    stone(poly, 0, key ? .84 : .71, .05); if (key) snowXZ(P2_(RO, a1)[0] + .02, P2_(RO, a0)[0] - .02, .62, .86, SPR + ro, .06, .4); }
  for (const s of [-1, 1]) { const xs = [(OW - .1) * s, (OW + 1.3) * s].sort((a, b) => a - b); stone([[xs[0], 3.6], [xs[1], 3.6], [xs[1], 3.9], [xs[0], 3.9]], 0, .8, .04); snowXZ(xs[0] + .02, xs[1] - .02, .62, .82, 3.9, .06, .4); }
  stone([[-FWL - .1, 7.8], [FWR + .1, 7.8], [FWR + .1, 8.05], [-FWL - .1, 8.05]], 0, .86, .04);
  stone([[-FWL - .24, 8.05], [FWR + .24, 8.05], [FWR + .24, 8.36], [-FWL - .24, 8.36]], 0, 1.02, .055);
  snowXZ(-FWL - .2, FWR + .2, .84, 1.04, 8.36, .08, .45);
  { let x = -FWL; while (x < FWR - .3) { let w = 1.0 + R() * .6; if (FWR - x - w < .5) w = FWR - x; stone([[x + .01, 8.37], [x + w - .01, 8.37], [x + w - .01, 8.96], [x + .01, 8.96]], 0, .84 + (R() - .5) * .03); x += w; } }
  snowXZ(-FWL - .1, FWR + .1, -.1, 1.0, 8.96, .26, .55);
  { const ic = (x, y, z, r, l) => { const n = 6; for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2;
      I.tri([x + r * Math.cos(a0), y, z + r * Math.sin(a0)], [x + r * Math.cos(a1), y, z + r * Math.sin(a1)], [x, y - l, z], [0, 0], [1, 0], [.5, 1], [1, 1, 1], [Math.cos((a0 + a1) / 2), .1, Math.sin((a0 + a1) / 2)]); } };
    for (let x = -FWL - .15; x < FWR + .15; x += .16 + R() * .3) { const l = R() < .25 ? .45 + R() * .5 : .1 + R() * .3; ic(x, 8.06, .96, .03 + l * .05, l); } }
  { const sh = new THREE.Shape(); sh.moveTo(-FWL, 0); sh.lineTo(-OW - .04, 0); sh.lineTo(-OW - .04, SPR); sh.absarc(0, SPR, OW + .04, PI, 0, true); sh.lineTo(OW + .04, 0); sh.lineTo(FWR, 0); sh.lineTo(FWR, 7.85); sh.lineTo(-FWL, 7.85); sh.lineTo(-FWL, 0);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: false, curveSegments: 24 }); bg.translate(0, 0, -.32); g.add(new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ color: '#2a2e36', roughness: .95 }))); }
  const mk = (acc, mat, cast = true) => { const m = new THREE.Mesh(acc.geo(), mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  mk(A, mats.granite); mk(S, mats.snow); mk(I, mats.ice, false);
  return g;
}
// straight tunnel lining (local like the portal: mouth z = 0, inward −Z), darkens with depth, black wall at the end
function liningStraight(mats, len) {
  const A = new Acc(), prof = [[OW + .02, 0]], n = 22; for (let i = 0; i <= n; i++) { const a = i / n * PI; prof.push([(OW + .02) * Math.cos(a), SPR + (OW + .02) * Math.sin(a)]); } prof.push([-(OW + .02), 0]);
  const N = Math.ceil(len / .6); for (let i = 0; i < N; i++) { const za = -i * len / N, zb = -(i + 1) * len / N, k = .1 + .9 * Math.exp(-(i + .5) * len / N / 3.2);
    for (let j = 0; j < prof.length - 1; j++) { const pa = prof[j], pb = prof[j + 1], mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], ex = [-mid[0], SPR * .6 - mid[1], 0];
      A.quad([pa[0], pa[1], za], [pa[0], pa[1], zb], [pb[0], pb[1], zb], [pb[0], pb[1], za], [za, j], [zb, j], [zb, j + 1], [za, j + 1], mulc([.95, .93, .9], k), ex); }
    A.quad([OW, .005, za], [OW, .005, zb], [-OW, .005, zb], [-OW, .005, za], [za, 0], [zb, 0], [zb, 5], [za, 5], mulc([.32, .3, .28], k), [0, 1, 0]); }
  const g = new THREE.Group(), m = new THREE.Mesh(A.geo(), mats.ashlar); m.receiveShadow = true; g.add(m);
  const cap = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(prof.map(p => new THREE.Vector2(p[0], p[1]))), 12), mats.black); cap.position.z = -len + .02; g.add(cap);
  return g;
}

// named cameras (world coordinates [x, y, z, tx, ty, tz, fov]) with their light (setLight name, u = sun position on the state's arc) and shadow window (V.shadows);
// the first four are the asset-sheet views; moon = screen point (u, v) of the moon disc in night views; range = camera near / far for the far views
export const VIEWS = [
  { name: 'drone', light: 'day', u: .6, sh: 'valley', c: [-560, 285, 150, 150, 0, 30, 50], range: [.5, 6000] },
  { name: 'river', light: 'moon', sh: 'river', c: [-6, 17, 3, -68, -2, 44, 60], moon: [.78, .08] },
  { name: 'campLane', light: 'day', u: .5, sh: 'camp', c: [-108, 3.4, 13, -111, 8.5, -30, 55] },
  { name: 'pass', light: 'day', u: .5, sh: 'pass', c: [150, 55, 50, 62, 8, -16, 50] },
  { name: 'oldLine', light: 'moon', sh: 'hill', c: [505, 84, 25, 110, 0, 16, 50], moon: [.22, .08] },
  { name: 'secondMountain', light: 'moon', sh: 'mtn2', c: [-34, 15, 24, -40, 23, 150, 64], moon: [.8, .07] },
  { name: 'yard', light: 'moon', sh: 'yard', c: [-56, 2.4, 25.8, -112, 1.4, 27.6, 55] },
  { name: 'gradePost', light: 'moon', sh: 'hill', c: [342, 28.5, 25, 318, 25.5, 16, 50] },
  { name: 'wreck', light: 'moon', sh: 'river', c: [-56, 6, 29, -74, -1, 42, 55], moon: [.2, .08] },
  { name: 'dawnPortal', light: 'dawn', u: .55, sh: 'portal', c: [30, 14, 18, 2, 14, -16, 64] },
];

// ── BUILD ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  // o = the portal world itself (legacy call build(ctx, W)) or { W, massif }; without them the portal set and the massif layer are built here first
  let W = o.group && o.path ? o : o.W;
  if (!W) { W = await (await import('./portal.js')).build(ctx); if (o.massif !== false) await (await import('./alpine_massif.js')).build(ctx, { W }); }
  const T0 = performance.now(), stats = {}, mats = W.mats;
  if (!mats) throw new Error('alpine_valley: W must be the result of sets/portal.js build()');
  const VM = vmats(ctx), g = new THREE.Group(); g.name = 'alpine_valley'; ctx.scene.add(g);
  const BK = new Map(), put = (mat, geo) => { if (!BK.has(mat)) BK.set(mat, []); BK.get(mat).push(geo); };
  const flush = (parent = g) => { for (const [mat, list] of BK) { if (!list.length) continue; const m = new THREE.Mesh(M.G.merge(list), mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); } BK.clear(); };
  const TANK = { x: -150, z: 14.0 }, lamps = [], plumes = [], PATCHES = [], GROUND = [], HOOK_KEEP = (x, z) => false;   // HOOK_KEEP: trees in the hook shots do not move (hook lock)
  const addLamp = (pos, rotY, { post = true, h = 4.3, I = 10, dist = 22, light = true } = {}, parent = g) => { const l = lantern(mats, { post, h }); l.group.position.copy(pos); l.group.rotation.y = rotY; parent.add(l.group);
    if (light) { const pl = new THREE.PointLight(new THREE.Color(1.0, .64, .32), I, dist, 2); pl.position.copy(pos).add(V3(0, l.by, 0)); pl.castShadow = false; parent.add(pl); lamps.push({ light: pl, I }); } return l; };
  const steep = (x, z, r = 2) => Math.hypot(groundY0(x + r, z) - groundY0(x - r, z), groundY0(x, z + r) - groundY0(x, z - r)) / (2 * r);   // v1 dome (the forest does not move)
  // ── NETWORK: registry of track pieces, turnouts, the diamond crossing, buffer stops and portals for a debug map (VL.net) ──
  const NETL = { pieces: [], turnouts: [], diamonds: [], buffers: [], portals: [], hiddenEnds: [] }, reg = (id, name, file, fn, s0, s1, o = {}) => NETL.pieces.push({ id, name, file, fn, s0, s1, ...o });
  const TR = (id, name, fn, s0, s1, o = {}) => { track(g, mats, fn, s0, s1, o); reg(id, name, 'sets/alpine_valley.js track()', fn, s0, s1, { route: o.route || id }); };
  const straightLeg = (p0, d) => { const dd = d.clone().setY(0).normalize(); return u => ({ p: p0.clone().addScaledVector(dd, u).setY(p0.y), dir: dd.clone() }); };
  const revLeg = (fn, s0) => u => { const q = fn(s0 - u); return { p: q.p, dir: q.dir.clone().negate() }; };
  // tunnel portal at the end of a track: ashlar face (portalFace), lining, rock block with an arched opening set into the slope. p = rail head at the face, out = OUTWARD direction
  const portalAt = (id, name, p, out, { w = 18, h = 14, d = 10, y0 = -3, seed = 1, piece = '' } = {}) => {
    const o2 = V3(out.x, 0, out.z).normalize(), grp = new THREE.Group(); grp.position.set(p.x, p.y - RT, p.z); grp.rotation.y = Math.atan2(o2.x, o2.z); g.add(grp);
    grp.add(portalFace(mats, { seed })); grp.add(liningStraight(mats, d - .1));
    const R = rng(seed + 7), sh = new THREE.Shape(); sh.moveTo(-w / 2, y0); sh.lineTo(w / 2, y0); let x = w / 2; const top = [];
    while (x > -w / 2 + .5) { top.push([x, h + (R() - .5) * 2.6]); x -= 2.2 + R() * 3; } top.push([-w / 2, h - 1]); for (const [tx, ty] of top) sh.lineTo(tx, ty); sh.lineTo(-w / 2, y0);
    const hp = new THREE.Path(); hp.moveTo(-OW - .04, -.02); hp.lineTo(OW + .04, -.02); hp.lineTo(OW + .04, SPR); hp.absarc(0, SPR, OW + .04, 0, PI, false); hp.lineTo(-OW - .04, -.02); sh.holes.push(hp);
    const eg = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 18 }); eg.translate(0, 0, -d - .3);
    const pp = eg.attributes.position, cc = new Float32Array(pp.count * 3); for (let i = 0; i < pp.count; i++) { const y = pp.getY(i), xx = pp.getX(i), k = Math.floor((y + 1.3 * Math.sin(xx * .11)) / 2.7) + seed, c = mulc(k % 4 === 1 ? OCH2[((k % 3) + 3) % 3] : ROCKB[((k * 5) % ROCKB.length + ROCKB.length) % ROCKB.length], .9 + .2 * hash2(k, 3)); cc.set(c, i * 3); }
    eg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const bm = new THREE.Mesh(eg, mats.granite); bm.castShadow = true; bm.receiveShadow = true; grp.add(bm);
    for (const [y1, x0b, x1b] of [[h - 2.2, -w / 2 + .6, w / 2 - .6], [10.6, -w / 2 + .8, -5.6], [10.6, 5.6, w / 2 - .8]]) if (y1 < h - 1.4) { const sn = new THREE.Mesh(boxG(x1b - x0b, .3, .9, (x0b + x1b) / 2, y1, -.75), mats.snowP); sn.receiveShadow = true; grp.add(sn); }
    grp.updateMatrixWorld(true); NETL.portals.push({ id, name, p: p.clone(), dir: o2.clone().negate(), dirMeaning: 'into the mountain', piece }); return grp; };

  // ── 1. PORTAL GROUND: reshaped in place (offset by vH − portal ground), new colours and normals only where the ground changed ──
  { const near = W.group.children.find(c => c.isMesh && c.material === mats.ground), far = W.group.children.find(c => c.isMesh && c.material === mats.far);
    let mod = 0;
    const recolor = (x, z, h, sl, base) => { const n = fbm(x * .06 + 2, z * .06 + 5, 3); let c = base || mulc(SN, .93 + n * .1);
      const forest = h > 6 && h < 230 ? sst(.5, .62, fbm(x * .012 + 4, z * .012 + 1, 3)) * (1 - sst(.55, .9, sl)) * .85 : 0; c = mixc(c, mulc(FO, .9 + n * .3), forest); c = mixc(c, RK, sst(.65, 1.1, sl) * .85);
      if (x > RIVER.x0 - 60 && x < RIVER.x1 + 60) { const d = riverD(x, z), hw = riverHW(x); if (d < hw + 1.6) c = mixc(c, mulc(GRAV, .85 + n * .3), (1 - sst(hw + .2, hw + 1.6, d)) * (.45 + .4 * sst(.4, .7, fbm(x * .2, z * .2, 2)))); }
      if (x > -268 && x < -40 && z > 18 && z < 37) c = mixc(c, SOOT, .25 + .15 * n);
      if (Math.abs(x - CAMP.x) < 3.2 && z < CAMP.z0 + 6 && z > CAMP.z1 - 6) c = mixc(c, mulc(SOOT, .97), .5 * (1 - sst(1.6, 3.2, Math.abs(x - CAMP.x))));
      return c; };
    for (const [mesh, isFar] of [[near, false], [far, true]]) { if (!mesh) continue; const ge = mesh.geometry, P = ge.attributes.position, C = ge.attributes.color; let any = false;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); if (x < -480 || x > 960 || z < -300 || z > 420) continue;
        const h0 = portalY(x, z), h1 = vH(x, z), dh = h1 - h0; if (Math.abs(dh) < 1e-4) continue;
        P.setY(i, P.getY(i) + dh); any = true; mod++;
        const sl = Math.hypot(vH(x + 1.5, z) - vH(x - 1.5, z), vH(x, z + 1.5) - vH(x, z - 1.5)) / 3, c = recolor(x, z, h1, sl, isFar ? null : null); C.setXYZ(i, c[0], c[1], c[2]); }
      if (any) { P.needsUpdate = true; C.needsUpdate = true; ge.computeVertexNormals(); ge.computeBoundingSphere(); } }
    // ── 1b. GROUND PATCHES. The portal ground mesh has a variable step (0.8 m at the corkscrew, 13 m at x = −262, 19 m at z = 377) and beyond x = 466 only the distant ring remains
    //    (10 to 20 m): track corridors and portal faces got lost in it (yard track ends and portals P5, P6 under snow, the Big Hill track floating from x = 451, underground at P7).
    //    Patch: coarse-mesh triangles fully inside the rectangle are dropped and a fine mesh (step st) following vH covers the hole; within BL metres of the hole edge its height smoothly
    //    blends into the original coarse surface (no step, no gap), and it overlaps the edge by two cells, 3 cm above it.
    const patch = (name, dx0, dz0, dx1, dz1, st = 2, BL = 12, hmod = null) => { const X0 = dx0 - 2 * st, Z0 = dz0 - 2 * st, nx = Math.ceil((dx1 - dx0) / st) + 5, nz = Math.ceil((dz1 - dz0) / st) + 5, N = nx * nz, dead = new Map();
      for (const mesh of [near, far]) { if (!mesh) continue; const P = mesh.geometry.attributes.position, ins = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); ins[i] = x > dx0 && x < dx1 && z > dz0 && z < dz1 ? 1 : 0; } dead.set(mesh, ins); }
      const top = triSampler([near, far], X0, Z0, X0 + (nx - 1) * st, Z0 + (nz - 1) * st, 8, (m, a, b, c) => { const d = dead.get(m); return d[a] && d[b] && d[c] ? 1 : 0; });
      for (const mesh of [near, far]) { if (!mesh) continue; const I = mesh.geometry.index.array, d = dead.get(mesh), keep = []; for (let t = 0; t < I.length; t += 3) if (!(d[I[t]] && d[I[t + 1]] && d[I[t + 2]])) keep.push(I[t], I[t + 1], I[t + 2]); if (keep.length !== I.length) mesh.geometry.setIndex(keep); }
      const HA = new Float32Array(N), DS = new Float32Array(N), pos = new Float32Array(N * 3), uv = new Float32Array(N * 2), col = new Float32Array(N * 3), idx = [], D1 = st, D2 = st * 1.4142;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + i * st, z = Z0 + j * st, k = j * nx + i, ha = top(x, z), hs = top(x, z, true); HA[k] = ha; DS[k] = (hs > -1e8 && hs >= ha - 3) || i === 0 || j === 0 || i === nx - 1 || j === nz - 1 ? 0 : 1e6; }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let d = DS[k]; if (i > 0) d = Math.min(d, DS[k - 1] + D1); if (j > 0) { d = Math.min(d, DS[k - nx] + D1); if (i > 0) d = Math.min(d, DS[k - nx - 1] + D2); if (i < nx - 1) d = Math.min(d, DS[k - nx + 1] + D2); } DS[k] = d; }
      for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let d = DS[k]; if (i < nx - 1) d = Math.min(d, DS[k + 1] + D1); if (j < nz - 1) { d = Math.min(d, DS[k + nx] + D1); if (i < nx - 1) d = Math.min(d, DS[k + nx + 1] + D2); if (i > 0) d = Math.min(d, DS[k + nx - 1] + D2); } DS[k] = d; }
      const hole = new Uint8Array(N); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { let h = 0; for (let b = Math.max(0, j - 2); b <= Math.min(nz - 1, j + 2) && !h; b++) for (let a = Math.max(0, i - 2); a <= Math.min(nx - 1, i + 2); a++) if (DS[b * nx + a] > 0) { h = 1; break; } hole[j * nx + i] = h; }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = X0 + i * st, z = Z0 + j * st, k = j * nx + i, v0 = vH(x, z), hv = hmod ? hmod(x, z, v0) : v0, base = HA[k] > -1e8 ? HA[k] + (hv - v0) : hv, w = sst(st, BL, DS[k]);   // hmod also shifts the edge height (otherwise the edge would jump back to the original coarse-mesh height)
        pos[k * 3] = x; pos[k * 3 + 1] = base + (hv - base) * w + .03 + .03 * sst(0, 3 * st, DS[k]); pos[k * 3 + 2] = z; uv[k * 2] = x; uv[k * 2 + 1] = z;
        const sl = Math.hypot(vH(x + 1.5, z) - vH(x - 1.5, z), vH(x, z + 1.5) - vH(x, z - 1.5)) / 3, c = recolor(x, z, hv, sl, null); col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
        if (i < nx - 1 && j < nz - 1 && (hole[k] || hole[k + 1] || hole[k + nx] || hole[k + nx + 1])) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3)); pg.setIndex(idx); pg.computeVertexNormals();
      const pm = new THREE.Mesh(pg, mats.ground); pm.castShadow = false; pm.receiveShadow = true; pm.name = 'alpine_valley.patch.' + name; g.add(pm); PATCHES.push(pm); return pm; };
    patch('west', -302, 4, -240, 106, 1.5);     // yard track ends (buffer stops x = −262.3) and portal P6 (−267, 85)
    patch('south', -36, 330, 36, 440, 1.5);     // portal P5 (0, 377.5)
    // Big Hill: near-mesh seam (x = 466), saddle, portal P7 (787, 16). The distant portal ring (mats.far) has its triangles facing down, so it cannot be seen from above:
    // beyond x = 466 this patch is the ONLY ground. So it covers the whole hill past the ridge (x ≈ 900–960): in the old line view a smaller patch (to x = 830, z = −34…66) left
    // a hole to the sky south of it and a stepped edge against the sky above portal P7. To the north and south (beyond the forest, trees only at z = −155…161) the hill falls smoothly
    // to 20 m, so the jagged patch edge stays hidden behind the near terrain and forest, and the silhouette is the ridge and its spurs.
    patch('east', 436, -300, 1004, 300, 2, 12, (x, z, h) => { const T = sst(-160, -292, z) + sst(165, 292, z), kx = sst(470, 560, x); return h + (20 - h) * T * kx; });
    GROUND.push(near, far);
    stats.groundMod = mod; }

  // ── 2. RIVER: water surface, ice edges, ice floes ──
  { const pos = [], idx = [], uv = []; let k = 0;
    for (let x = RIVER.x0; x <= RIVER.x1 + 1e-6; x += 2) { const zc = riverZ(x), hw = riverHW(x) + .6, dz = riverDZ(x), nx = -dz / Math.sqrt(1 + dz * dz), nz = 1 / Math.sqrt(1 + dz * dz);
      pos.push(x - nx * hw, RIVER.y, zc - nz * hw, x + nx * hw, RIVER.y, zc + nz * hw); uv.push(x * .1, (zc - hw) * .1, x * .1, (zc + hw) * .1); if (k) idx.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2); k++; }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setIndex(idx); wg.computeVertexNormals();
    const wm = new THREE.Mesh(wg, VM.water); wm.receiveShadow = true; wm.name = 'alpine_valley.water'; g.add(wm);
    // ice edges: a strip along both banks (irregular width)
    const A = new Acc(); for (const sd of [-1, 1]) for (let x = RIVER.x0; x < RIVER.x1; x += 2) { const f = (xx, w) => { const zc = riverZ(xx), hw = riverHW(xx); return [xx, RIVER.y + .035, zc + sd * (hw - w)]; };
      const w0 = .5 + 2.2 * sst(.35, .75, fbm(x * .05 + sd * 7, 3.1, 3)), w1 = .5 + 2.2 * sst(.35, .75, fbm((x + 2) * .05 + sd * 7, 3.1, 3)), e0 = f(x, -.4), e1 = f(x + 2, -.4), i0 = f(x, w0), i1 = f(x + 2, w1);
      A.quad(e0, e1, i1, i0, [0, 0], [1, 0], [1, 1], [0, 1], mulc([1, 1, 1], .93 + .07 * hash2(x, sd)), [0, 1, 0]); }
    const sm = new THREE.Mesh(A.geo(), VM.shore); sm.receiveShadow = true; g.add(sm);
    stats.water = k; }

  // ── 3. OLD LINE: west part (south bank, curve, bridge, R 50 curve to the junction), climb up Big Hill, 4.5 % signs, poles, lamps, saddle ──
  const sBr = (() => { let a = null, b = null; for (let s = OL.sB0 - 15; s <= OL.sB1 + 15; s += .25) { const q = OL.P.plan(s); if (riverCut(q.x, q.z) < -.2) { if (a === null) a = s; b = s; } } return [a - 3.2, b + 3.2]; })();
  // junction x = −10 (z = 16 → R 50 curve) = turnout TJ: branch A = main line (curve west to the bridge), branch B = straight west along z = 16 = yard track (turnout fan in part 7)
  const legJA = revLeg(OL.path, OL.sJ), legJB = straightLeg(V3(-10, RT, OLD_Z), V3(-1, 0, 0)), sbJ = Math.sign(sepAt(legJA, legJB, 12, 1)) || 1, TJ = turnout(g, mats, VM, legJA, legJB, { sb: sbJ, seed: 70, set: 'A', stand: 'B' });
  NETL.turnouts.push({ id: 'TJ', toe: TJ.toe, frog: TJ.frog, len: TJ.len, legs: ['TJ_A', 'TJ_B'] });
  reg('TJ_A', 'junction turnout TJ: old line leg (R 50 arc)', 'sets/alpine_valley.js turnout()', legJA, 0, TJ.len, { turnout: 'TJ', route: 'oldLine' }); reg('TJ_B', 'junction turnout TJ: yard leg (z = 16 west)', 'sets/alpine_valley.js turnout()', legJB, 0, TJ.len, { turnout: 'TJ', route: 'yard' });
  track(g, mats, OL.path, 0, OL.sJ - TJ.len, { seed: 31, lift: .002, bankGap: (p, s) => s > sBr[0] - 1 && s < sBr[1] + 1, [sbJ > 0 ? 'bankGapL' : 'bankGapR']: (p, s) => s > OL.sJ - TJ.len - 22 });
  reg('T5', 'old line west: south bank, R 80, Pratt bridge, R 50 to turnout TJ', 'sets/alpine_valley.js:track(OL.path 0..)', OL.path, 0, OL.sJ - TJ.len, { route: 'oldLine' });
  TR('T5w', 'old line west end into tunnel P6', OL.path, -17, 0, { seed: 36, route: 'oldLine' });
  portalAt('P6', 'old line west tunnel', OL.path(-5).p, V3(1, 0, 0), { w: 20, h: 15, d: 11, seed: 63, piece: 'T5w' });
  const sHillEnd = OL.len + 67;                                                                     // beyond the saddle −3 % to x ≈ 787, tunnel P7 under the mountain to the east
  track(g, mats, OL.path, OL.sBot, sHillEnd + 10, { seed: 32, tieSnow: .7 }); reg('T6', 'old line: Big Hill, summit, tunnel P7', 'sets/alpine_valley.js:track(OL.path sBot..)', OL.path, OL.sBot, sHillEnd + 10, { route: 'oldLine' });
  portalAt('P7', 'Big Hill east tunnel', OL.path(sHillEnd).p, V3(-1, 0, 0), { w: 22, h: 15, d: 11, y0: -4, seed: 64, piece: 'T6' });
  // bridge: two truss spans (Pratt) on stone abutments and a pier
  { const q0 = OL.path(sBr[0]), dir = q0.dir.clone().setY(0).normalize(), r = V3(-dir.z, 0, dir.x), O = q0.p.clone().setY(0), Wp = (u, y, w) => O.clone().addScaledVector(dir, u).addScaledVector(r, w).setY(y);
    const Lt = sBr[1] - sBr[0], Ls = Lt / 2, np = 5, Lp = Ls / np, yb = -.32, yt = 5.0, ws = 2.6, IRON = VM.truss, ST = mats.granite, gs = mulc(GRAN, .82);
    for (let k = 0; k < 2; k++) { const u0 = k * Ls;
      for (const sd of [-1, 1]) { const w = sd * ws;
        put(IRON, beamG(Wp(u0, yb, w), Wp(u0 + Ls, yb, w), .3, .42)); put(IRON, beamG(Wp(u0 + Lp, yt, w), Wp(u0 + Ls - Lp, yt, w), .34, .36));
        put(IRON, beamG(Wp(u0, yb, w), Wp(u0 + Lp, yt, w), .3, .34)); put(IRON, beamG(Wp(u0 + Ls, yb, w), Wp(u0 + Ls - Lp, yt, w), .3, .34));
        for (let i = 1; i < np; i++) put(IRON, beamG(Wp(u0 + i * Lp, yb, w), Wp(u0 + i * Lp, yt, w), .2, .2));
        for (let i = 1; i < np - 1; i++) { const a = i < np / 2 ? i : i + 1, b = i < np / 2 ? i + 1 : i; put(IRON, beamG(Wp(u0 + a * Lp, yt, w), Wp(u0 + b * Lp, yb, w), .15, .15)); }
        put(mats.snowP, beamG(Wp(u0 + Lp, yt + .22, w), Wp(u0 + Ls - Lp, yt + .22, w), .4, .09)); }
      for (let i = 1; i < np; i++) put(IRON, beamG(Wp(u0 + i * Lp, yt, -ws), Wp(u0 + i * Lp, yt, ws), .16, .2));
      for (let i = 0; i <= np; i++) put(IRON, beamG(Wp(u0 + i * Lp, yb - .08, -ws - .2), Wp(u0 + i * Lp, yb - .08, ws + .2), .22, .3));
      for (const w of [-.95, .95]) put(IRON, beamG(Wp(u0, yb + .02, w), Wp(u0 + Ls, yb + .02, w), .18, .36)); }
    put(ST, beamG(Wp(Ls - 1.2, -2.0, 0), Wp(Ls + 1.2, -2.0, 0), 7.2, 3.2, gs)); put(mats.snowP, beamG(Wp(Ls - 1.25, -.36, 0), Wp(Ls + 1.25, -.36, 0), 7.3, .12));
    for (const [ua, ub] of [[-4.2, .3], [Lt - .3, Lt + 4.2]]) put(ST, beamG(Wp(ua, -1.8, 0), Wp(ub, -1.8, 0), 7.8, 3.4, gs));
    stats.bridge = [+sBr[0].toFixed(1), +sBr[1].toFixed(1)]; }
  // buffer stop (end of a yard track)
  const bufferStop = (p, dir) => { const r = V3(-dir.z, 0, dir.x), at = (u, y, w) => p.clone().addScaledVector(dir, u).addScaledVector(r, w).setY(p.y + y);
    put(VM.timber, beamG(at(0, .85, -1.25), at(0, .85, 1.25), .32, .36)); for (const w of [-.75, .75]) { put(VM.timber, beamG(at(0, 0, w), at(0, 1.05, w), .26, .26)); put(VM.timber, beamG(at(0, .9, w), at(1.6, -.05, w), .2, .2)); }
    put(VM.red, beamG(at(-.19, .85, -.9), at(-.19, .85, .9), .08, .3)); put(mats.snowP, beamG(at(0, 1.08, -1.3), at(0, 1.08, 1.3), .4, .1)); };
  // ── 3b. DIAMOND CROSSING X3 (x = 0 × z = 16, right angle; portal leaves the rails out here): rails broken by flangeways, 4 cast-iron frogs, guard rails
  //        with flared ends, long ties; semaphore signals on all 4 approaches (z = 16 clear, x = 0 stop) and a two-storey signal box in the NE quadrant ──
  { const cx = XING.x, cz = XING.z, h = XING.h, RA = new Acc(), RH = new Acc(), { H, hw, prof } = RAILP, rp = prof.map(p => [p[0], p[1] + .16]), hp = [[hw - .009, .16 + H + .0012], [-hw + .009, .16 + H + .0012]];
    const Lz = u => ({ p: V3(cx, RT, cz - h + u), dir: V3(0, 0, 1) }), Lx = u => ({ p: V3(cx - h + u, RT, cz), dir: V3(1, 0, 0) });
    const seg = (leg, u0, u1, lat) => { if (u1 - u0 < .02) return; const n = Math.max(1, Math.ceil((u1 - u0) / .25)), F = []; for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; F.push(frameAt(leg, u, lat(u))); }
      sweepF(RA, F, rp, [1, 1, 1], 'ccw'); sweepF(RH, F, hp, [1, 1, 1]); };
    const C0 = ZC - .21, C1 = ZC + .09, PCS = [[0, h - C1], [h - C0, h + C0], [h + C1, 2 * h]];       // flangeways: where the rail (±ZC) and guard rail (±(ZC − 0.12)) of the other track run
    for (const leg of [Lz, Lx]) for (const sd of [-1, 1]) { for (const [a, b] of PCS) seg(leg, a, b, () => sd * ZC);
      const gl = u => sd * (ZC - .12 - .16 * (1 - sst(.15, .8, u)) - .16 * sst(2 * h - .8, 2 * h - .15, u)); for (const [a, b] of PCS) seg(leg, Math.max(.15, a), Math.min(2 * h - .15, b), gl); }
    const rm = (acc, mat, cast = true) => { const m = new THREE.Mesh(acc.geo(), mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); }; rm(RA, mats.railSide); rm(RH, mats.railHead, false);
    const yT = 0;                                                                                      // formation (top of tie = rail foot = yT + 0.16)
    for (const sx of [-1, 1]) for (const zParam of [-1, 1]) { const X = cx + sx * ZC, Z = cz + zParam * ZC;     // frogs: cast-iron plate + 4 wedge fillers between the flangeways
      put(mats.iron, boxG(.86, .05, .86, X, yT + .185, Z)); for (const qx of [-1, 1]) for (const qz of [-1, 1]) put(mats.iron, boxG(.2, .085, .2, X + qx * .2, yT + .245, Z + qz * .2));
      for (const [bx, bz] of [[.4, 0], [-.4, 0], [0, .4], [0, -.4]]) put(mats.iron, boxG(.07, .05, .07, X + bx, yT + .235, Z + bz)); }
    { const R = rng(77), n = 12, ti = new THREE.InstancedMesh(M.G.boxUV(M.G.rbox(.235, .2, 2.6, .02, 1)), mats.tie, n), c = new THREE.Color(), Lt = 2 * h + 1.3;   // long ties across x = 0
      for (let i = 0; i < n; i++) { const z = cz - h + .15 + (2 * h - .3) * i / (n - 1), mtx = new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(0, 1, 0), V3(-1, 0, 0)).setPosition(cx, .06, z).multiply(new THREE.Matrix4().makeScale(1, 1, Lt / 2.6));
        ti.setMatrixAt(i, mtx); ti.setColorAt(i, c.setScalar(.72 + R() * .3)); }
      ti.castShadow = ti.receiveShadow = true; g.add(ti);
      for (const sx of [-1, 1]) put(VM.timber, boxG(.24, .2, 2 * h - .1, cx + sx * (h + .35), .06, cz));                  // longitudinal edge beams
      for (const [x, z, w, d] of [[-1.6, cz - 1.7, .9, .5], [1.7, cz + 1.5, .7, .45], [-1.5, cz + 1.9, 1.1, .4], [1.3, cz - 2.0, .6, .5]]) put(mats.snowP, boxG(w, .06, d, cx + x, .2, z)); }
    // semaphore signal (USA, around 1890): stone base, mast, ladder with platform, red arm with a white stripe, spectacle and lamp; toTrain = direction toward the train, armDir = away from the track
    const SEMM = { red: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, .26, .14) }), green: new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, 2.1, .85) }) };
    const semaphore = (base, toTrain, armDir, { hgt = 6.6, clear = false, cast = true } = {}) => {
      const G = new THREE.Group(); G.name = 'alpine_valley.semaphore'; g.add(G); const fw = toTrain.clone().setY(0).normalize(), a = armDir.clone().setY(0).normalize();
      const P = (da, dy, df) => base.clone().addScaledVector(a, da).add(V3(0, dy, 0)).addScaledVector(fw, df);
      const add = (geo, mat, cs = cast) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cs; m.receiveShadow = true; G.add(m); return m; };
      add(beamG(P(0, -.4, 0), P(0, .3, 0), .6, .6, mulc(GRAN, .85)), mats.granite); add(beamG(P(0, .29, 0), P(0, .33, 0), .66, .66), mats.snowP, false);
      add(beamG(P(0, .3, 0), P(0, hgt, 0), .22, .22, mulc([1, 1, 1], .9)), VM.timber); add(beamG(P(0, hgt, 0), P(0, hgt + .16, 0), .3, .3), mats.iron);
      { const c = add(new THREE.ConeGeometry(.12, .34, 8), mats.iron); c.position.copy(P(0, hgt + .33, 0)); }
      const yl = hgt - 1.25; for (const w of [-.2, .2]) add(beamG(P(w - .02, .4, -.2), P(w - .02, yl, -.2), .04, .04), mats.iron);          // ladder behind the mast
      for (let y = .7; y < yl; y += .36) add(beamG(P(-.22, y, -.2), P(.18, y, -.2), .03, .03), mats.iron, false);
      add(beamG(P(-.45, yl, -.25), P(.45, yl, -.25), .55, .05), mats.iron); add(beamG(P(-.45, yl + .5, -.5), P(.45, yl + .5, -.5), .03, .03), mats.iron, false);
      const piv = P(.14, hgt - .7, .14), ang = clear ? -60 * D2R : 0, X = a.clone().multiplyScalar(Math.cos(ang)).add(V3(0, Math.sin(ang), 0)).normalize();
      add(beamG(piv, piv.clone().addScaledVector(X, 1.55), .05, .27), VM.red); add(beamG(piv.clone().addScaledVector(X, 1.12).addScaledVector(fw, .03), piv.clone().addScaledVector(X, 1.3).addScaledVector(fw, .03), .01, .28), VM.cream, false);
      const sp = piv.clone().addScaledVector(X, -.2); add(beamG(sp.clone().addScaledVector(fw, -.02), sp.clone().addScaledVector(fw, .02), .34, .3), mats.iron);   // spectacle
      { const lamp = add(new THREE.BoxGeometry(.3, .36, .3), mats.iron); lamp.position.copy(P(-.05, hgt - .72, -.14)); const ln = add(new THREE.CircleGeometry(.075, 14), clear ? SEMM.green : SEMM.red, false); ln.position.copy(P(-.05, hgt - .72, .02)); ln.lookAt(ln.position.clone().add(fw));
        const ln2 = add(new THREE.CircleGeometry(.09, 14), clear ? SEMM.green : SEMM.red, false); ln2.position.copy(sp.clone().addScaledVector(fw, .03)); ln2.lookAt(ln2.position.clone().add(fw)); }
      return G; };
    const gy = (x, z) => vH(x, z);
    semaphore(V3(cx - 2.85, gy(cx - 2.85, cz - 3.9), cz - 3.9), V3(0, 0, -1), V3(-1, 0, 0), { cast: false });   // x = 0, approach from the corkscrew (no shadow: hook)
    semaphore(V3(cx - 2.85, gy(cx - 2.85, cz + 10.5), cz + 10.5), V3(0, 0, 1), V3(-1, 0, 0));                   // x = 0, approach from the bridge (z ≥ 26: shadow clear of the bottom of the hook frame); on the WEST side: in the heavy train view the camera runs along the train from the east and the mast would cross the cars
    semaphore(V3(cx - 6.6, gy(cx - 6.6, cz + 2.85), cz + 2.85), V3(-1, 0, 0), V3(0, 0, 1));                     // z = 16, approach from the junction
    semaphore(V3(cx + 21, gy(cx + 21, cz - 2.85), cz - 2.85), V3(1, 0, 0), V3(0, 0, -1), { clear: true });      // z = 16, approach from Big Hill: clear
    // signal box (two-storey wooden cabin, windows all around upstairs, snowy hip roof, chimney, outside stairs)
    { const bx = 25, bz = 7.4, by = vH(bx, bz), w = 3.6, d = 3.2, h1 = 2.7, h2 = 2.5, ry = 0;                     // NE quadrant: out of the hook and out of the derailment view
      put(mats.granite, boxG(w + .3, .4, d + .3, bx, by + .1, bz, mulc(GRAN, .8))); put(VM.plank, boxG(w, h1, d, bx, by + .3 + h1 / 2, bz)); put(VM.timber, boxG(w + .16, .16, d + .16, bx, by + .3 + h1, bz));
      put(VM.plank, boxG(w + .2, h2, d + .2, bx, by + .38 + h1 + h2 / 2, bz)); const yw = by + .38 + h1 + h2 * .55;
      for (const [nx, nz, len] of [[1, 0, d], [-1, 0, d], [0, 1, w], [0, -1, w]]) { const n = 3; for (let i = 0; i < n; i++) { const t = (i + .5) / n - .5, x = bx + nx * ((w + .2) / 2 + .02) + (nz ? t * len * .86 : 0), z = bz + nz * ((d + .2) / 2 + .02) + (nx ? t * len * .86 : 0);
          put(VM.win, boxG(nx ? .05 : len * .24, 1.0, nx ? len * .24 : .05, x, yw, z)); put(VM.timber, boxG(nx ? .08 : len * .28, .1, nx ? len * .28 : .08, x + nx * .02, yw - .56, z + nz * .02)); } }
      put(VM.dark, boxG(.05, 1.95, .9, bx - w / 2 - .02, by + .3 + .98, bz + .6)); put(VM.win, boxG(.05, .6, .55, bx - w / 2 - .02, by + .3 + 1.55, bz - .8));
      { const rg = new THREE.ConeGeometry(Math.hypot(w, d) / 2 + .55, 1.5, 4, 1); rg.rotateY(PI / 4); rg.scale(1, 1, (d + .9) / (w + .9)); rg.translate(bx, by + .38 + h1 + h2 + .75, bz); put(VM.roof, colorize(rg));
        const sg = new THREE.ConeGeometry(Math.hypot(w, d) / 2 + .5, 1.3, 4, 1); sg.rotateY(PI / 4); sg.scale(1, 1, (d + .9) / (w + .9)); sg.translate(bx, by + .38 + h1 + h2 + .9, bz); put(mats.snowP, colorize(sg)); }
      put(mats.granite, boxG(.5, 1.6, .5, bx + .9, by + h1 + h2 + 1.5, bz - .5, mulc([.62, .36, .3], 1))); put(mats.snowP, boxG(.58, .1, .58, bx + .9, by + h1 + h2 + 2.32, bz - .5));
      for (let i = 0; i < 9; i++) { const t = i / 8, y = by + .3 + t * (h1 + .05), z = bz - d / 2 - .55 + 0, x = bx + w / 2 - .4 - t * (w - .9); put(VM.timber, boxG(.32, .06, .9, x, y, z - .05)); }
      put(VM.timber, beamG(V3(bx + w / 2 - .3, by + .3, bz - d / 2 - .95), V3(bx - w / 2 + .6, by + .38 + h1, bz - d / 2 - .95), .06, .14));
      put(VM.timber, boxG(1.3, .1, 1.1, bx - w / 2 + .45, by + .3 + h1 + .02, bz - d / 2 - .55));
      NETL.cabin = V3(bx, by, bz); }
    NETL.diamonds.push({ id: 'X3', p: V3(cx, RT, cz), half: h, pieces: ['T2', 'T4'], kind: '90 deg diamond crossing (4 frogs, guard rails, long timbers, 4 home signals, cabin)' }); }
  // 4.5 % grade signs: dark board with cream lettering on a post, turned down the line and toward the camera side (+Z)
  await LT.ready();
  const gradeTex = (() => { const cv = LT.canvas(512, 320), c = cv.getContext('2d'); LT.planks(c, 0, 0, 512, 320, { col: '#3b291c', n: 4, seed: 7 });
    LT.type(c, '4.5 %', 256, 172, { size: 150, fill: '#f1e4c2', fill2: '#d8c497', line: '#1a120c', lw: .04, drop: .45, sheen: .15, wear: .15 });
    c.strokeStyle = '#1a120c'; c.lineWidth = 12; c.strokeRect(6, 6, 500, 308); return LT.tex(cv); })();
  const grades = [];
  for (const gx of [165, 330]) { const q = OL.path(OL.sBot + gx - X_BOT), base = V3(gx, 0, OLD_Z + 3.4); base.y = Math.max(vH(base.x, base.z), q.p.y - RT - .05);
    put(VM.timber, boxG(.18, 2.9, .18, base.x, base.y + 1.4, base.z)); put(mats.snowP, boxG(.26, .1, .26, base.x, base.y + 2.87, base.z));
    const b = LT.board({ w: 1.3, h: .82, d: .07, map: gradeTex, edge: VM.timber, both: true }); b.position.set(base.x, base.y + 2.35, base.z); b.rotation.y = -.35; g.add(b);   // facing the camera side (+Z), slightly down the line
    grades.push(base); }
  // telegraph poles along the climb (north side) and wires
  { const poles = []; for (let x = 140; x <= 705; x += 46) { const z = OLD_Z - 4.6, y = vH(x, z); poles.push(V3(x, y, z)); put(VM.timber, cylG(.11, .14, 7.6, x, y + 3.6, z, [1, 1, 1], 8));
      put(VM.timber, boxG(.13, .13, 1.7, x, y + 7.0, z)); for (const w of [-.7, -.25, .25, .7]) put(VM.cream, cylG(.04, .05, .14, x, y + 7.13, z + w, [1, 1, 1], 6)); }
    const lp = []; for (let i = 0; i < poles.length - 1; i++) for (const w of [-.7, -.25, .25, .7]) { const a = poles[i].clone().add(V3(0, 7.2, w)), b = poles[i + 1].clone().add(V3(0, 7.2, w));
      for (let k = 0; k < 10; k++) { const t0 = k / 10, t1 = (k + 1) / 10, s0 = a.clone().lerp(b, t0), s1 = a.clone().lerp(b, t1); s0.y -= .9 * 4 * t0 * (1 - t0); s1.y -= .9 * 4 * t1 * (1 - t1); lp.push(s0.x, s0.y, s0.z, s1.x, s1.y, s1.z); } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#202126' }))); }
  for (const x of [190, 300, 410, 520]) addLamp(V3(x, vH(x, OLD_Z + 4.6), OLD_Z + 4.6), PI, { I: 11, dist: 24 });
  // saddle: water tower and watchman's hut
  const waterTower = (x, z, y = vH(x, z), ry = 0) => { const at = (dx, dy, dz) => V3(x + dx * Math.cos(ry) + dz * Math.sin(ry), y + dy, z - dx * Math.sin(ry) + dz * Math.cos(ry));
    for (const [sx, zParam] of [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]]) put(VM.timber, beamG(at(sx * 1.15, 0, zParam * 1.15), at(sx * .95, 5.6, zParam * .95), .3, .3));
    for (const yy of [1.8, 3.8]) for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) put(VM.timber, beamG(at(a[0] * 1.6, yy, a[1] * 1.6), at(b[0] * 1.6, yy, b[1] * 1.6), .14, .18));
    put(VM.timber, boxG(4.2, .3, 4.2, at(0, 5.7, 0).x, y + 5.7, at(0, 5.7, 0).z)); const c = at(0, 0, 0);
    put(VM.plank, cylG(2.15, 2.15, 3.3, c.x, y + 7.5, c.z, [1, 1, 1], 18)); for (const yy of [6.4, 7.5, 8.6]) put(VM.truss, cylG(2.19, 2.19, .1, c.x, y + yy, c.z, [1, 1, 1], 18));
    { const cg = new THREE.ConeGeometry(2.45, 1.3, 18); cg.translate(c.x, y + 9.8, c.z); put(VM.roof, colorize(cg)); const sg = new THREE.ConeGeometry(2.3, 1.05, 18); sg.translate(c.x, y + 9.95, c.z); put(mats.snowP, colorize(sg)); }
    put(VM.truss, beamG(at(0, 7.0, 2.1), at(0, 5.2, 3.6), .22, .22)); };
  const hut = (x, z, ry, { w = 3.2, d = 3.8, h = 2.6, y = vH(x, z) } = {}) => { const c = Math.cos(ry), s = Math.sin(ry);
    put(VM.plank, boxG(w, h, d, x, y + h / 2, z, [1, 1, 1], ry)); const rg = new THREE.BufferGeometry(), hh = 1.1, ov = .35;
    const v = [[-w / 2 - ov, h, -d / 2 - ov], [w / 2 + ov, h, -d / 2 - ov], [0, h + hh, -d / 2 - ov], [-w / 2 - ov, h, d / 2 + ov], [w / 2 + ov, h, d / 2 + ov], [0, h + hh, d / 2 + ov]];
    const tris = [[0, 5, 2], [0, 3, 5], [2, 4, 1], [2, 5, 4], [0, 2, 1], [3, 4, 5]], p = []; for (const t of tris) for (const i of t) { const [a, b, cc] = v[i]; p.push(x + a * c + cc * s, y + b, z - a * s + cc * c); }
    rg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rg.computeVertexNormals(); rg.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(p.length / 3 * 2).fill(0), 2)); colorize(rg); put(mats.snowP, rg);
    put(VM.dark, boxG(.9, 1.9, .08, x + (d / 2 + .02) * s, y + .95, z + (d / 2 + .02) * c, [1, 1, 1], ry)); put(VM.win, boxG(.6, .55, .06, x + (w / 2 + .02) * c, y + 1.5, z - (w / 2 + .02) * s, [1, 1, 1], ry + PI / 2)); };
  const topX = X_BOT + U_TOP; waterTower(topX - 12, OLD_Z + 8); hut(topX + 18, OLD_Z - 7.5, 0);

  // ── 4. EXPRESS LINE: bridge over the river at x = 0 (low, stone, three segmental arches) and the track south from z = 178 (where portal ends) to z = 340 ──
  { const zc = riverZ(0), hw = riverHW(0), zN = zc - hw - 1.0, zS = zc + hw + 1.0, nA = 3, pw = 1.5, span = (zS - zN - (nA - 1) * pw) / nA, yT = -.09, yB = -3.4, ySp = -1.3, rise = .62;
    const sh = new THREE.Shape(); sh.moveTo(zN - 4, yT); sh.lineTo(zS + 4, yT); sh.lineTo(zS + 4, yB); sh.lineTo(zS, yB);
    let z = zS; for (let i = 0; i < nA; i++) { sh.lineTo(z, ySp); for (let k = 1; k <= 12; k++) { const t = k / 12; sh.lineTo(z - span * t, ySp + rise * Math.sin(PI * t)); } z -= span; sh.lineTo(z, yB); if (i < nA - 1) { sh.lineTo(z - pw, yB); z -= pw; } }
    sh.lineTo(zN - 4, yB); sh.lineTo(zN - 4, yT);
    const bw = 7.6, eg = new THREE.ExtrudeGeometry(sh, { depth: bw, bevelEnabled: false, curveSegments: 12 }); eg.applyMatrix4(new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(0, 1, 0), V3(-1, 0, 0)).setPosition(bw / 2, 0, 0));
    put(mats.ashlar, colorize(eg, mulc(GRAN, 1.02)));
    for (const sd of [-1, 1]) { put(mats.granite, boxG(.4, .8, zS - zN + 8, sd * 3.55, yT + .4, (zN + zS) / 2, mulc(GRAN, .95))); put(mats.snowP, boxG(.5, .12, zS - zN + 8.1, sd * 3.55, yT + .86, (zN + zS) / 2)); }
    track(g, mats, W.path, -352, -190, { seed: 33 }); }
  // x = 0 in the south: the cutting continues to z ≈ 378, ending at tunnel P5 (ashlar block face across the whole cutting); the extension has its own seed (the old track stays the same)
  TR('T1s', 'x = 0 line south end into tunnel P5', W.path, -399.5, -352, { seed: 37, route: 'W.path' });
  portalAt('P5', 'x = 0 line south tunnel', W.path(-389.5).p, V3(0, 0, -1), { w: 26, h: 16, d: 11, seed: 66, piece: 'T1s' });
  { const PT = makePath(), sEnd = PT.sSide + 160 - 42.5, SLc = W.SL;                                   // portal track pieces and hidden loops into the registry
    reg('T1', 'x0_south (x = 0 line, z 178 -> 340)', 'sets/alpine_valley.js:track(W.path -352..-190)', W.path, -352, -190, { route: 'W.path' });
    reg('T2a', 'portal_valley south: x = 0, z 178 -> turnout X2', 'sets/portal.js:track(path -190..9.3)', W.path, -190, -12 - X2.z1, { route: 'W.path' });
    reg('T2', 'portal_valley north: turnout X2 -> diamond X3 -> lower portal P1', 'sets/portal.js:track(path -190..9.3)', W.path, -12 - X2.z0, 9.3, { route: 'W.path' });
    reg('T3', 'portal_ledge: upper portal, ledge round the right shoulder', 'sets/portal.js:track(path SL-9.3..sEnd)', W.path, SLc - 9.3, sEnd, { route: 'W.path' });
    reg('T4', 'portal_z16: z = 16 from turnout TJ east to Big Hill', 'sets/portal.js:track(oldPath)', s => ({ p: V3(s, RT, OLD_Z), dir: V3(1, 0, 0) }), -10, 125, { route: 'z16' });
    reg('H1', 'cork_spiral (hidden in the Corkscrew)', '(not built)', W.path, 0, SLc, { hidden: true, route: 'W.path' });
    // ledge: beyond its end (z = −160) another 3.5 m on a stone pier into tunnel P8 in the massif spur
    TR('T3x', 'ledge end into tunnel P8', W.path, sEnd, sEnd + 14, { seed: 39, banks: false, tieSnow: .4, route: 'W.path' });
    const pq = W.path(sEnd + 3.5); portalAt('P8', 'ledge north tunnel (massif spur)', pq.p, V3(0, 0, 1), { w: 16, h: 15, d: 12, y0: -8.6, seed: 67, piece: 'T3x' });
    put(mats.granite, boxG(8.6, 8.2, 3.7, pq.p.x, (UPY - .2) / 2 - .1, pq.p.z + 1.85, mulc(GRAN, .8))); put(mats.snowP, boxG(8.7, .12, 3.7, pq.p.x, UPY - .12, pq.p.z + 1.85)); }

  // ── 5. WRECK in the river: props/oldloco (optional) on its side, rust, snow, ice floes, wooden cross on the bank ──
  const der = OL.path(OL.sCurve), flyDir = der.dir.clone().negate().setY(0).normalize();
  const WRECK = { p: V3(-73, RIVER.y, 41.6), yaw: Math.atan2(-flyDir.z, flyDir.x), roll: -1.42, group: null, fly: { p: der.p.clone(), dir: flyDir } };
  { const WG = new THREE.Group(); WG.name = 'alpine_valley.wreck'; g.add(WG); const inner = new THREE.Group(); WG.add(inner);
    // the old 4-4-0 of library A (props/old_loco, optional); without it the pack's props/loco.js (same 4-4-0 engine) lies in the river
    const { grime } = await import('../props/express.js'), OM = await ctx.optional('props/old_loco');
    const O = OM ? await OM.build(ctx, { parent: inner }) : await (await import('../props/loco.js')).build(ctx, { parent: inner });
    if (OM) O.set({ s: 0, t: 0, smoke: 0, fire: 0, lamp: 0, headlight: 0 });
    for (const f of [O.fx?.smoke, O.fx?.wisp, O.fx?.glow]) if (f?.mesh) f.mesh.visible = false;
    const rust = new Map(), DARK = new THREE.MeshStandardMaterial({ color: '#1b1716', roughness: .9 });
    inner.traverse(m => { if (m.isLight) { m.visible = false; return; } if (!m.isMesh || Array.isArray(m.material)) return; const mt = m.material;
      if (mt.isMeshStandardMaterial) { if (!rust.has(mt)) rust.set(mt, grime(mt, { rust: .92, soot: .45, seed: 13, rustCol: [.2, .085, .04] })); m.material = rust.get(mt); } else if (mt.isMeshBasicMaterial) m.material = DARK; });
    inner.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(inner), cen = bb.getCenter(V3(0, 0, 0)); inner.position.sub(cen);
    WG.rotation.set(WRECK.roll, WRECK.yaw + PI, 0, 'YXZ'); WG.position.copy(WRECK.p).add(V3(0, .3, 0)); WG.updateMatrixWorld(true);
    const wb = new THREE.Box3().setFromObject(WG), fwd = V3(Math.cos(WRECK.yaw), 0, -Math.sin(WRECK.yaw)), R = rng(77);
    for (let i = 0; i < 9; i++) { const t = (i / 8 - .5) * (wb.max.x - wb.min.x + wb.max.z - wb.min.z) * .42, p = WRECK.p.clone().addScaledVector(fwd, t); p.y = wb.max.y - .25 - R() * .25;
      const sg = new THREE.SphereGeometry(1, 10, 6); sg.scale(1.1 + R() * .8, .22 + R() * .12, .7 + R() * .4); sg.rotateY(WRECK.yaw + (R() - .5) * .4); sg.translate(p.x, p.y, p.z); put(mats.snowP, colorize(sg)); }
    WRECK.group = WG; WRECK.box = wb;
    const cx = -70, cz = riverZ(-70) - riverHW(-70) - RIVER.bank - .8, cy = vH(cx, cz); put(VM.timber, boxG(.16, 1.7, .16, cx, cy + .8, cz)); put(VM.timber, boxG(.9, .14, .14, cx, cy + 1.25, cz)); put(mats.snowP, boxG(.95, .06, .2, cx, cy + 1.35, cz)); }
  // ice floes: flat hexagons along the whole river, denser near the banks and around the wreck
  { const R = rng(4517), list = []; const add = (x, off, s, tilt = 0) => { const zc = riverZ(x), hw = riverHW(x); if (Math.abs(off) > hw - s * .7) return; const z = zc + off;
      if (Math.abs(x) < 4.6) return;
      if (distPlan(OL.P, x, z, sBr[0] - 2, sBr[1] + 2).d < 4.4) return;
      list.push(new THREE.Matrix4().compose(V3(x, RIVER.y + .02 + tilt * .25, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt * (R() - .5) * .5, R() * 6.28, tilt * (R() - .5) * .5)), V3(s * (.8 + R() * .6), 1, s * (.6 + R() * .5)))); };
    for (let i = 0; i < 170; i++) { const x = RIVER.x0 + R() * (RIVER.x1 - RIVER.x0), hw = riverHW(x), off = (R() < .55 ? (R() < .5 ? -1 : 1) * (hw - .8 - R() * 3.5) : (R() - .5) * 2 * hw); add(x, off, .7 + R() * 1.9); }
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = 3 + R() * 7, x = WRECK.p.x + Math.cos(a) * d, z = WRECK.p.z + Math.sin(a) * d; add(x, z - riverZ(x), .8 + R() * 1.6, 1); }
    const ig = new THREE.CylinderGeometry(1, 1, .24, 6), im = new THREE.InstancedMesh(ig, VM.ice, list.length), c = new THREE.Color(); list.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.setRGB(.92 + .08 * hash2(i, 1), .96, 1)); });
    im.castShadow = true; im.receiveShadow = true; im.name = 'alpine_valley.ice'; g.add(im); stats.ice = list.length; }

  // ── 6. SECOND MOUNTAIN: terraced field, face with two stacked portals (extruded block with tunnels), lower track via an S-curve to the express line, upper balcony with a buffer stop ──
  // axis of the upper track T8 (defined here: the second mountain alpine_peak2 goes around it and wraps portal P9)
  const P8 = planner(MT2.xU, MT2.zF - 6.2, -PI / 2); P8.arc(26, -.75 * PI).line(20).arc(80, 18 * D2R).line(30).arc(40, -65 * D2R).line(40);
  const S8P = 182, y8 = s => { const u = s - 100, G = .03; return UPY + RT + (u <= 0 ? 0 : u < 15 ? G * u * u / 30 : G * (7.5 + u - 15)); }, g8 = s => { const u = s - 100; return u <= 0 ? 0 : u < 15 ? .03 * u / 15 : .03; };
  const path8 = s => { const q = P8.plan(s), gr = g8(s), dir = V3(Math.cos(q.h), gr, Math.sin(q.h)).normalize(), up = V3(0, 1, 0).addScaledVector(dir, -dir.y).normalize(); return { p: V3(q.x, y8(s), q.z), dir, up }; };
  const m2 = new THREE.Group(); m2.name = 'alpine_valley.mtn2'; g.add(m2);
  let M2N = null;   // new second mountain (sets/alpine_peak2.js): peak with a crown of spires, ridge to the south, foothills; rock ≥ 4.7 m from the T8 axis, wraps portal P9
  {
    VM.m2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0, map: mats.rock.map, normalMap: mats.rock.normalMap, normalScale: new THREE.Vector2(.9, .9), envMapIntensity: .95 });
    VM.m2.onBeforeCompile = sh => { sh.uniforms.uFill = M2FILL; sh.fragmentShader = 'uniform float uFill;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uFill;'); };
    VM.m2.customProgramCacheKey = () => 'alpine_valley.m2fill';
    const kp = []; for (let s = 0; s <= S8P + 11 + 1e-6; s += 1) { const q = P8.plan(s); kp.push([q.x, q.z]); }
    const q9 = path8(S8P);
    M2N = await (await import('./alpine_peak2.js')).build(ctx, { groundY: vH, mats, fill: M2FILL, keepOut: { pts: kp, r: 4.9 }, portals: [{ p: [q9.p.x, q9.p.y - RT, q9.p.z], out: [-q9.dir.x, -q9.dir.z], w: 20, h: 13, d: 11 }] });
    m2.add(M2N.group); m2Rock = M2N.heightAt; stats.mtn2 = M2N.stats.check; }
  // face: block with an uneven top and two arched openings (tunnels), rock beds in vertex colour, snow ledges, portals, lining, lamps
  { const { bx0, bx1, zF, bTop, bDepth, xL, xU } = MT2, R = rng(912), sh = new THREE.Shape(); sh.moveTo(bx0, -.5); sh.lineTo(bx1, -.5); let x = bx1, top = [];
    while (x > bx0 + .5) { const y = bTop + (R() - .5) * 3.2; top.push([x, y]); x -= 3 + R() * 4; } top.push([bx0, bTop - 1]); for (const [tx, ty] of top) sh.lineTo(tx, ty); sh.lineTo(bx0, -.5);
    for (const [hx, hy] of [[xL, 0], [xU, UPY]]) { const hp = new THREE.Path(); hp.moveTo(hx - OW - .04, hy - .02); hp.lineTo(hx + OW + .04, hy - .02); hp.lineTo(hx + OW + .04, hy + SPR); hp.absarc(hx, hy + SPR, OW + .04, 0, PI, false); hp.lineTo(hx - OW - .04, hy - .02); sh.holes.push(hp); }
    const eg = new THREE.ExtrudeGeometry(sh, { depth: bDepth, bevelEnabled: false, curveSegments: 18 }); eg.translate(0, 0, zF);
    const pp = eg.attributes.position, cc = new Float32Array(pp.count * 3); for (let i = 0; i < pp.count; i++) { const y = pp.getY(i), xx = pp.getX(i), k = Math.floor((y + 1.3 * Math.sin(xx * .11)) / 2.7), c = mulc(k % 4 === 1 ? OCH2[((k % 3) + 3) % 3] : ROCKB[((k * 5) % ROCKB.length + ROCKB.length) % ROCKB.length], .9 + .2 * hash2(k, 3)); cc.set(c, i * 3); }
    eg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const bm = new THREE.Mesh(eg, VM.m2); bm.castShadow = false; bm.receiveShadow = true; bm.name = 'alpine_valley.mtn2.face'; m2.add(bm);
    for (let i = 0; i < top.length - 1; i++) put(mats.snowP, beamG(V3(top[i][0], top[i][1] + .16, zF + bDepth / 2 + .2), V3(top[i + 1][0], top[i + 1][1] + .16, zF + bDepth / 2 + .2), bDepth - .9, .36));   // fix: snow on top of the face block (was a bare grey 42 × 15 m area between snowy benches)
    for (const [y0, x0b, x1b] of [[bTop - 1.6, bx0 + .5, bx1 - .5], [18.4, bx0 + .8, bx1 - .8], [13.6, bx0 + .8, xU - 5.3], [13.6, xU + 5.3, bx1 - .8], [9.6, bx0 + .8, xU - 5.3], [9.6, xL + 5.3, bx1 - .8], [4.8, xL + 5.3, bx1 - .8]])
      { put(mats.snowP, boxG(x1b - x0b, .32, 1.0, (x0b + x1b) / 2, y0, zF - .4)); put(VM.m2rock || mats.granite, boxG(x1b - x0b, .5, .7, (x0b + x1b) / 2, y0 - .4, zF - .25, mulc(ROCKB[1], .8))); }
    for (let i = 0; i < 6; i++) { const xx = bx0 + 4 + i * 8.5 + R() * 3; if (Math.abs(xx - xL) < 6 || Math.abs(xx - xU) < 6) continue; put(mats.snowP, boxG(.18, 4 + R() * 6, .15, xx, 2 + R() * 10, zF - .1, [.85, .88, .95])); }
    for (const [hx, hy, sd] of [[xL, 0, 61], [xU, UPY, 62]]) { const pf = portalFace(mats, { seed: sd }); pf.position.set(hx, hy, zF); pf.rotation.y = PI; m2.add(pf);
      const ln = liningStraight(mats, bDepth - .1); ln.position.set(hx, hy, zF); ln.rotation.y = PI; m2.add(ln);
      addLamp(V3(hx + 3.8, hy + 4.55, zF - FT - .62), PI, { post: false, I: 9, dist: 20 }, m2); }
    }
  const path2 = s => { const SL2 = P2.SL2, E = 15, GR = UPY / (SL2 - E), q = P2.plan(s);
    const y = s <= 0 ? RT : s >= SL2 ? UPY + RT : s < E ? RT + GR * s * s / (2 * E) : s > SL2 - E ? UPY + RT - GR * (SL2 - s) ** 2 / (2 * E) : RT + GR * (E / 2 + s - E);
    const gs = s <= 0 || s >= SL2 ? 0 : s < E ? GR * s / E : s > SL2 - E ? GR * (SL2 - s) / E : GR, dir = V3(Math.cos(q.h), gs, Math.sin(q.h)).normalize(), up = V3(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
    return { p: V3(q.x, y, q.z), dir, up }; };
  const lowerTrack = s => { const q = M2L.plan(s); return { p: V3(q.x, RT, q.z), dir: V3(Math.cos(q.h), 0, Math.sin(q.h)), up: V3(0, 1, 0) }; };
  // lower track: turnout X2 at x = 0 (blade points z = X2.z0, branch = S-curve M2L R 30), then T7 to the lower portal
  const legXA = straightLeg(V3(0, RT, X2.z0), V3(0, 0, 1)), legXB = revLeg(lowerTrack, M2L.sMerge), sbX = Math.sign(sepAt(legXA, legXB, 9, 1)) || 1, TX2 = turnout(g, mats, VM, legXA, legXB, { sb: sbX, seed: 72, set: 'A', stand: 'A' });
  stats.x2 = { dz0: +(M2L.plan(M2L.sMerge).z - X2.z0).toFixed(6), dLen: +(TX2.len - (X2.z1 - X2.z0)).toFixed(6) };   // portal X2 must match (0, 0)
  NETL.turnouts.push({ id: 'TX2', toe: TX2.toe, frog: TX2.frog, len: TX2.len, legs: ['TX2_A', 'TX2_B'] });
  reg('TX2_A', 'turnout X2: x = 0 leg', 'sets/alpine_valley.js turnout()', legXA, 0, TX2.len, { turnout: 'TX2', route: 'x0' }); reg('TX2_B', 'turnout X2: mtn2 lower line leg (R 30)', 'sets/alpine_valley.js turnout()', legXB, 0, TX2.len, { turnout: 'TX2', route: 'm2lower' });
  track(g, mats, lowerTrack, -14, M2L.sMerge - TX2.len, { seed: 34, bankGap: (p, s) => s < .5, [sbX > 0 ? 'bankGapR' : 'bankGapL']: (p, s) => s > M2L.sMerge - TX2.len - 8 });
  reg('T7', 'm2_lower: mtn2 lower portal, S-curve R 30 to turnout X2', 'sets/alpine_valley.js:track(lowerTrack)', lowerTrack, -14, M2L.sMerge - TX2.len, { route: 'lowerTrack' });
  // upper track T8: straight 6.2 m out of the upper portal (path2), then on a stone shelf around the second mountain's face: R 26 135° left (to the SW), along the NW flank, R 80 right, R 40 left
  // south into the side valley between the mountain and the west slope, 3 % climb from s = 100, tunnel P9 (s = 182) behind the mountain's west shoulder (no camera sees it)
  track(g, mats, path2, P2.SL2 - 14, P2.SL2 + 6.2, { seed: 35, banks: false, tieSnow: .3 });
  reg('T8', 'm2_upper: mtn2 upper portal (path2)', 'sets/alpine_valley.js:track(path2)', path2, P2.SL2 - 14, P2.SL2 + 6.2, { route: 'path2' });
  reg('H2', 'm2_spiral (hidden in mtn2)', '(not built)', path2, 0, P2.SL2, { hidden: true, route: 'path2' });
  NETL.portals.push({ id: 'P1', name: 'Corkscrew lower portal', p: W.portals.lower.p.clone(), dir: W.portals.lower.dir.clone(), dirMeaning: 'into the mountain' },
    { id: 'P2', name: 'Corkscrew upper portal', p: W.portals.upper.p.clone(), dir: W.portals.upper.dir.clone(), dirMeaning: 'out of the mountain' },
    { id: 'P3', name: 'mtn2 lower portal', p: path2(0).p.clone(), dir: path2(0).dir.clone(), dirMeaning: 'into the mountain' }, { id: 'P4', name: 'mtn2 upper portal', p: path2(P2.SL2).p.clone(), dir: path2(P2.SL2).dir.clone(), dirMeaning: 'out of the mountain' });
  TR('T8s', 'mtn2 upper line: stone shelf round the north-west face into tunnel P9', path8, 0, S8P + 10, { seed: 38, tieSnow: .5, route: 'p8' });
  portalAt('P9', 'mtn2 upper line south-west tunnel (behind the mountain)', path8(S8P).p, path8(S8P).dir.clone().negate(), { w: 20, h: 13, d: 11, y0: -5, seed: 65, piece: 'T8s' });
  // stone shelf under T8 (from the upper portal face to where the ground reaches the formation): where high (> 5 m), a stone viaduct with semicircular arches (7 m span,
  // 2 m piers), elsewhere a solid ashlar wall; cornice, parapets, snow. Vertical faces on both sides (the inner one by the rock disappears into the mountain)
  { const sh8 = s => s < 0 ? path2(P2.SL2 + 6.2 + s) : path8(s), A = new Acc(), S = new Acc(), WT = 4.2, LA = 7, LP = 2, PER = LA + LP, SA0 = -6.2, ST = [];
    for (let s = SA0; s <= S8P + 1e-6; s += .5) ST.push(+s.toFixed(3));   // fix: the shelf runs up to the portal P9 face (was to s = 176: the last 6 m of bed hung unsupported)
    const fr = s => { const q = sh8(s), r = V3(-q.dir.z, 0, q.dir.x).normalize(), f = q.p.y - RT - .06, d = V3(q.dir.x, 0, q.dir.z).normalize();
      const gs = sd => { let m = 1e9, M = -1e9; for (const w of [WT - 1.2, WT, WT + 1.2]) { const y = groundY(q.p.x + r.x * w * sd, q.p.z + r.z * w * sd); m = Math.min(m, y); M = Math.max(M, y); } return [m, M]; };
      const [mL, ML] = gs(-1), [mR, MR] = gs(1); return { s, p: q.p, r, d, f, bL: mL - .9, bR: mR - .9, gHi: Math.max(ML, MR) }; };
    const arch = new Map(); for (let k = 0; SA0 + k * PER < 176; k++) { const c = fr(SA0 + k * PER + LP + LA / 2), ys = c.f - 1.0 - LA / 2; if (ys > c.gHi + 1.2) arch.set(k, ys); }
    const F = ST.map(s => { const o = fr(s), k = Math.floor((s - SA0 + 1e-6) / PER), u = s - SA0 - k * PER; o.k = k; o.u = u;
      if (arch.has(k) && u >= LP - 1e-6) { const ys = arch.get(k), dx = u - LP - LA / 2; o.ys = ys; o.yA = ys + Math.sqrt(Math.max(0, LA * LA / 4 - dx * dx)); } return o; });
    const Pt = (F_, lat, y) => [F_.p.x + F_.r.x * lat, y, F_.p.z + F_.r.z * lat], col = mulc(GRAN, .95), uv = (F_, y) => [F_.s * .5, y * .5];
    for (let i = 0; i < F.length - 1; i++) { const a = F[i], b = F[i + 1], inA = a.yA !== undefined && b.yA !== undefined && a.k === b.k;
      for (const sd of [-1, 1]) { const ba = sd < 0 ? a.bL : a.bR, bb = sd < 0 ? b.bL : b.bR; if (a.f - ba < .5 && b.f - bb < .5) continue; const n = [a.r.x * sd, 0, a.r.z * sd], L_ = sd * WT;
        const ya = inA ? a.yA : ba, yb = inA ? b.yA : bb; A.quad(Pt(a, L_, ya), Pt(b, L_, yb), Pt(b, L_, b.f - .35), Pt(a, L_, a.f - .35), uv(a, ya), uv(b, yb), uv(b, b.f - .35), uv(a, a.f - .35), col, n);
        const c0 = Pt(a, sd * (WT + .18), a.f - .35), c1 = Pt(b, sd * (WT + .18), b.f - .35), c2 = Pt(b, sd * (WT + .18), b.f + .02), c3 = Pt(a, sd * (WT + .18), a.f + .02);    // cornice
        A.quad(c0, c1, c2, c3, [a.s * .5, 0], [b.s * .5, 0], [b.s * .5, .2], [a.s * .5, .2], mulc(GRAN, .82), n); A.quad(Pt(a, L_, a.f - .35), Pt(b, L_, b.f - .35), c1, c0, [0, 0], [1, 0], [1, .1], [0, .1], mulc(GRAN, .8), [0, -1, 0]);
        const pi = sd * (WT - .32), po = sd * (WT + .14), ph = .78, p0 = Pt(a, po, a.f), p1 = Pt(b, po, b.f), p2 = Pt(b, po, b.f + ph), p3 = Pt(a, po, a.f + ph), i0 = Pt(a, pi, a.f), i1 = Pt(b, pi, b.f), i2 = Pt(b, pi, b.f + ph), i3 = Pt(a, pi, a.f + ph);
        A.quad(p0, p1, p2, p3, [a.s * .5, 0], [b.s * .5, 0], [b.s * .5, .4], [a.s * .5, .4], mulc(GRAN, .9), n); A.quad(i0, i1, i2, i3, [a.s * .5, 0], [b.s * .5, 0], [b.s * .5, .4], [a.s * .5, .4], mulc(GRAN, .86), [-n[0], 0, -n[2]]);
        S.quad(i3, i2, p2, p3, [0, 0], [1, 0], [1, 1], [0, 1], SNOWC, [0, 1, 0]); }
      if (inA) A.quad(Pt(a, -WT, a.yA), Pt(b, -WT, b.yA), Pt(b, WT, b.yA), Pt(a, WT, a.yA), uv(a, -WT), uv(b, -WT), uv(b, WT), uv(a, WT), mulc(GRAN, .7), [0, -1, 0]);   // arch soffit
      const t0 = Pt(a, -WT + .3, a.f), t1 = Pt(b, -WT + .3, b.f), t2 = Pt(b, WT - .3, b.f), t3 = Pt(a, WT - .3, a.f); S.quad(t0, t1, t2, t3, [0, 0], [1, 0], [1, 1], [0, 1], mulc(SNOWC, .96), [0, 1, 0]); }
    for (const o of F) if (o.ys !== undefined && Math.abs(o.u - LP) < 1e-3) { const gb = Math.min(o.bL, o.bR);   // pier side faces in the opening (arch start faces forward, end faces back)
      A.quad(Pt(o, -WT, gb), Pt(o, WT, gb), Pt(o, WT, o.ys), Pt(o, -WT, o.ys), [0, gb * .5], [4, gb * .5], [4, o.ys * .5], [0, o.ys * .5], col, [o.d.x, 0, o.d.z]); }
    for (const [k, ys] of arch) { const sE = SA0 + (k + 1) * PER; if (sE > 176) continue; const o = fr(sE), gb = Math.min(o.bL, o.bR); A.quad(Pt(o, -WT, gb), Pt(o, WT, gb), Pt(o, WT, ys), Pt(o, -WT, ys), [0, 0], [4, 0], [4, 1], [0, 1], col, [-o.d.x, 0, -o.d.z]); }
    const wm = new THREE.Mesh(A.geo(), mats.ashlar); wm.castShadow = true; wm.receiveShadow = true; wm.name = 'alpine_valley.shelf8'; g.add(wm);
    const sm = new THREE.Mesh(S.geo(), mats.snow); sm.receiveShadow = true; g.add(sm); stats.shelf8 = { tris: A.count / 3 | 0, arches: arch.size }; }

  // ── 7. YARD: three tracks along X (z = 23.5 / 28 / 32.5), buffer stops only at the west; at the east a fan: the track from turnout TJ (z = 16) via an R 40 curve onto a 15.8° diagonal,
  //        from it turnouts TD1 (→ z = 23.5) and TD2 (→ z = 28), the diagonal itself curves into z = 32.5. All turnouts R 40 with a 15.8° frog. ──
  const YZ = [23.5, 28, 32.5], YX0 = -262, RY = 40, THY = Math.acos(1 - 2 * ZC / RY);   // R 40 frog angle (the branch B curve ends exactly at the frog)
  const pfP = P => s => { const q = P.plan(s); return { p: V3(q.x, RT, q.z), dir: V3(Math.cos(q.h), 0, Math.sin(q.h)), up: V3(0, 1, 0) }; };
  const YLP = planner(-10, OLD_Z, PI); YLP.line(TJ.len + .5).arc(RY, -THY); const zD1 = YZ[0] - RY * (1 - Math.cos(THY)); YLP.line((zD1 - YLP.z) / Math.sin(THY)); const sD1 = YLP.s;
  YLP.line(4.5 / Math.sin(THY)); const sD2 = YLP.s; YLP.line(4.5 / Math.sin(THY)).arc(RY, THY); const sY3 = YLP.s, xY3 = YLP.x; YLP.line(YLP.x - YX0); const sYE = YLP.s, YL = pfP(YLP);
  const brP = (s0) => { const q = YLP.plan(s0), P = planner(q.x, q.z, q.h); P.arc(RY, THY); P.line(P.x - YX0); return P; };
  const B1P = brP(sD1), B2P = brP(sD2), B1 = pfP(B1P), B2 = pfP(B2P);
  const TD1 = turnout(g, mats, VM, s => YL(sD1 + s), B1, { sb: Math.sign(sepAt(s => YL(sD1 + s), B1, 9, 1)) || 1, seed: 37 * 2, set: 'A', stand: 'A' });
  const TD2 = turnout(g, mats, VM, s => YL(sD2 + s), B2, { sb: Math.sign(sepAt(s => YL(sD2 + s), B2, 9, 1)) || 1, seed: 75, set: 'A', stand: 'A' });
  for (const [id, T, s0, Bf, nm] of [['TD1', TD1, sD1, B1, 'z = 23.5'], ['TD2', TD2, sD2, B2, 'z = 28']]) { NETL.turnouts.push({ id, toe: T.toe, frog: T.frog, len: T.len, legs: [id + '_A', id + '_B'] });
    reg(id + '_A', `yard turnout ${id}: ladder leg`, 'sets/alpine_valley.js turnout()', s => YL(s0 + s), 0, T.len, { turnout: id, route: 'yard' }); reg(id + '_B', `yard turnout ${id}: leg to ${nm}`, 'sets/alpine_valley.js turnout()', Bf, 0, T.len, { turnout: id, route: 'yard' }); }
  TR('YL1', 'yard lead: turnout TJ -> R 40 -> ladder to TD1', YL, TJ.len, sD1, { seed: 44, tieSnow: .45, bankGapL: (p, s) => s < TJ.len + 16, route: 'yardLead' });
  TR('YL2', 'yard ladder between TD1 and TD2', YL, sD1 + TD1.len, sD2, { seed: 45, tieSnow: .45, bankSide: -1, route: 'yardLead' });
  TR('T11', 'yard track z = 32.5 (ladder end, R 40)', YL, sD2 + TD2.len, sYE, { seed: 42, tieSnow: .45, bankSide: -1, route: 'yardLead' });
  TR('T9', 'yard track z = 23.5', B1, TD1.len, B1P.s, { seed: 40, tieSnow: .45, bankSide: 1, route: 'yard9' });
  TR('T10', 'yard track z = 28', B2, TD2.len, B2P.s, { seed: 41, tieSnow: .45, banks: false, route: 'yard10' });
  YZ.forEach((z, i) => { bufferStop(V3(YX0 - .3, 0, z), V3(-1, 0, 0)); NETL.buffers.push({ id: 'B' + (i + 1), at: `yard z = ${z} west end`, file: 'sets/alpine_valley.js bufferStop()', p: V3(YX0 - .3, 0, z), dir: V3(-1, 0, 0) }); });
  const YX1 = [B1P.segs[1].x, B2P.segs[1].x, xY3];
  stats.yard = { thetaDeg: +(THY / D2R).toFixed(2), D1: [+YL(sD1).p.x.toFixed(1), +YL(sD1).p.z.toFixed(2)], D2: [+YL(sD2).p.x.toFixed(1), +YL(sD2).p.z.toFixed(2)], x1: YX1.map(v => +v.toFixed(1)), gaps: [+(sD2 - sD1 - TD1.len).toFixed(2), +(sY3 - RY * THY - sD2 - TD2.len).toFixed(2)] };
  { const tx = TANK.x, tz = TANK.z; let ty = vH(tx, tz); for (const [sx, zParam] of [[-1.84, -1.84], [1.84, -1.84], [1.84, 1.84], [-1.84, 1.84]]) ty = Math.min(ty, vH(tx + sx, tz + zParam));
    waterTower(tx, tz, ty, PI / 2); }   // yard water tower moved from (−96, 17.2) to the west of the yard, TANK (−150, 14.0): at the old spot and at (−76, 17.3) it stood in the camera view up the camp lane. Not z = 17.3: the alpine_dress telegraph wires (z 16.7 to 18.3, y 5.7 to 7.5, x −190 to −136)
    //   would pass through the tank, and a yard lamp stands at (−150, 19.6); at z = 14.0 the tank is 0.47 m from the wires. The nearest track axis T9 (z = 23.5) is 9.5 m from the centre; trees within 6.2 m are skipped (exclNew)
  hut(-180, 16.8, PI / 2, { w: 5, d: 9, h: 3.4 }); hut(-128, 17.5, 0, { w: 2.6, d: 2.8, h: 2.4 });
  for (const x of [-80, -150, -215]) addLamp(V3(x, 0, 19.6), 0, { I: 10, dist: 22 });

  // ── 8. CAMP: steep lane (20 %) to the north, log cabins on both sides, lamps, chimney smoke ──
  const cabins = [];
  { const LG = new THREE.CylinderGeometry(.17, .17, 1, 9), logs = []; const R = rng(2207);
    const cabin = (cx, cz, yaw, w = 6.4, d = 7.2, smoke = false) => { const c = Math.cos(yaw), s = Math.sin(yaw), L2W = (lx, ly, lz) => V3(cx + lx * c + lz * s, ly, cz - lx * s + lz * c);
      let ymax = -1e9, ymin = 1e9; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) { const p = L2W(a * w / 2, 0, b * d / 2), y = vH(p.x, p.z); ymax = Math.max(ymax, y); ymin = Math.min(ymin, y); }
      const fy = ymax + .3, ph = fy - ymin + .4, base = L2W(0, 0, 0); put(mats.granite, boxG(w + .5, ph, d + .5, base.x, fy - ph / 2, base.z, mulc(GRAN, .78), yaw));
      const Q = new THREE.Quaternion(), qY = new THREE.Quaternion().setFromAxisAngle(Y1, yaw), qX = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), PI / 2), qZ = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), PI / 2);
      for (let k = 0; k < 8; k++) { const y = fy + .17 + k * .34;
        for (const sd of [-1, 1]) { logs.push(new THREE.Matrix4().compose(L2W(0, y, sd * d / 2), Q.copy(qY).multiply(qX), V3(1, w + .7, 1)));
          logs.push(new THREE.Matrix4().compose(L2W(sd * w / 2, y + .17, 0), Q.copy(qY).multiply(qZ), V3(1, d + .7, 1))); } }
      const wt = fy + 2.75, rh = (w / 2) * Math.tan(36 * D2R), ov = .45;
      for (const sd of [-1, 1]) { const gg = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rh)]), eg = new THREE.ExtrudeGeometry(gg, { depth: .3, bevelEnabled: false });
        eg.translate(0, 0, -.15); const p = L2W(0, wt, sd * d / 2); eg.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(Y1, yaw), V3(1, 1, 1))); put(VM.logs, colorize(eg)); }
      const half = (w / 2 + ov) / Math.cos(36 * D2R);
      for (const sd of [-1, 1]) { const mid = L2W(sd * (w / 4 + ov / 2), 0, 0); const q = new THREE.Quaternion().setFromAxisAngle(Y1, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), -sd * 36 * D2R));
        const rg = new THREE.BoxGeometry(half, .16, d + 2 * ov); rg.applyMatrix4(new THREE.Matrix4().compose(V3(mid.x, wt + rh / 2 - ov * Math.tan(36 * D2R) / 2 + .05, mid.z), q, V3(1, 1, 1))); put(VM.roof, colorize(rg));
        const sg = new THREE.BoxGeometry(half + .1, .3, d + 2 * ov + .1), nr = Y1.clone().applyQuaternion(q); sg.applyMatrix4(new THREE.Matrix4().compose(V3(mid.x, wt + rh / 2 - ov * Math.tan(36 * D2R) / 2 + .05, mid.z).addScaledVector(nr, .22), q, V3(1, 1, 1))); put(mats.snowP, colorize(sg)); }
      const door = L2W(0, fy + 1.0, d / 2 + .2); put(VM.dark, boxG(1.0, 2.0, .1, door.x, door.y, door.z, [1, 1, 1], yaw));
      for (const sx of [-1.85, 1.85]) { const wp = L2W(sx, fy + 1.55, d / 2 + .2); put(VM.win, boxG(.72, .62, .06, wp.x, wp.y, wp.z, [1, 1, 1], yaw)); put(VM.timber, boxG(.9, .1, .14, wp.x, wp.y - .36, wp.z, [1, 1, 1], yaw)); }
      { const wp = L2W(w / 2 + .2, fy + 1.55, -.8); put(VM.win, boxG(.62, .58, .06, wp.x, wp.y, wp.z, [1, 1, 1], yaw + PI / 2)); }
      const ch = L2W(-w / 2 + .9, 0, -d / 4); put(mats.granite, boxG(.7, rh + 2.2, .7, ch.x, wt + (rh + 2.2) / 2 - .3, ch.z, mulc(GRAN, .7), yaw)); put(mats.snowP, boxG(.8, .14, .8, ch.x, wt + rh + 1.95, ch.z, [1, 1, 1], yaw));
      { const pp = L2W(0, fy, d / 2 + 1.0); put(VM.plank, boxG(w + .6, .14, 1.6, pp.x, fy - .05, pp.z, [1, 1, 1], yaw)); for (const sx of [-1, 1]) { const ps = L2W(sx * (w / 2 + .1), 0, d / 2 + 1.6); put(VM.timber, boxG(.18, 2.5, .18, ps.x, fy + 1.2, ps.z)); } }
      if (smoke) plumes.push(plume(ctx, { pos: [ch.x, wt + rh + 2.1, ch.z], dir: [.15, 1.0, .05], n: 18, life: 7, r0: .22, r1: 2.4, spread: .3, wind: [.22, .05, .12], lit: [1.15, 1.12, 1.15], dark: [.5, .52, .62], dens: .32, back: 1.2, seed: 70 + cabins.length }));
      cabins.push({ p: V3(cx, fy, cz), yaw }); };
    for (const [k, z] of [[0, .8], [1, -11.4], [2, -23.6], [3, -35.8]]) { cabin(CAMP.x - 9.6, z, PI / 2, 6.4, 7.2, k % 2 === 0); cabin(CAMP.x + 9.6, z - 5, -PI / 2, 6.4, 7.2, k === 1); }
    cabin(CAMP.x - 24, -6, PI / 2, 5.6, 6.6); cabin(CAMP.x + 25, -24, -PI / 2, 5.6, 6.6, true); cabin(CAMP.x + 1, -54, 0, 7, 8, true);
    const lm = new THREE.InstancedMesh(LG, VM.logs, logs.length); logs.forEach((m, i) => lm.setMatrixAt(i, m)); lm.castShadow = lm.receiveShadow = true; lm.name = 'alpine_valley.camp.logs'; g.add(lm);
    for (const z of [-4, -28]) addLamp(V3(CAMP.x + 4.2, vH(CAMP.x + 4.2, z), z), 0, { I: 9, dist: 20, h: 3.8 });
    stats.cabins = cabins.length; }

  // ── 9. STATION PASS at the corner of the ledge around the corkscrew's right shoulder ──
  let PASS;
  { let sC0 = W.ledge.sStart; for (let s = W.ledge.sStart; s < W.ledge.sStart + 220; s += .1) if (W.plan(s).x >= 63.999) { sC0 = s; break; }
    const sP = sC0 + 34 * 40 * D2R, q = W.path(sP), dir = q.dir.clone().setY(0).normalize(), r = V3(-dir.z, 0, dir.x), f = q.p.clone().setY(q.p.y - RT);
    const at = (u, y, w) => f.clone().addScaledVector(dir, u).addScaledVector(r, w).setY(f.y + y), hAt = (x, z) => Math.max(vH(x, z), W.alpineMassif ? W.alpineMassif.heightAt(x, z) : 0);
    // wooden platform on posts over the drop (3.1 – 9.6 m from the axis), hut, flag, lamp, blank sign
    const d0 = 3.15, d1 = 9.6, u0 = -5, u1 = 5; put(VM.plank, beamG(at(u0, -.12, (d0 + d1) / 2), at(u1, -.12, (d0 + d1) / 2), d1 - d0, .24)); put(mats.snowP, beamG(at(u0, .03, (d0 + d1) / 2 + .2), at(u1, .03, (d0 + d1) / 2 + .2), d1 - d0 - .6, .08));
    for (const u of [u0 + .3, 0, u1 - .3]) for (const w of [d0 + .3, d1 - .3]) { const top = at(u, -.24, w), gy = hAt(top.x, top.z); if (top.y - gy > .3) put(VM.timber, beamG(V3(top.x, gy - .3, top.z), top, .28, .28)); }
    for (const w of [d0 + .3, d1 - .3]) { const a = at(u0 + .3, -.4, w), b = at(u1 - .3, -.4, w); put(VM.timber, beamG(V3(a.x, Math.max(hAt(a.x, a.z), a.y - 4.5), a.z), b, .16, .16)); }
    put(VM.timber, beamG(at(u0, .55, d1 - .05), at(u1, .55, d1 - .05), .1, .1)); for (const u of [u0, 0, u1]) put(VM.timber, boxG(.1, 1.1, .1, at(u, .5, d1 - .05).x, f.y + .5, at(u, .5, d1 - .05).z));
    const hc = at(-.6, 0, 6.9); hut(hc.x, hc.z, Math.atan2(r.x, r.z) + PI, { w: 4.0, d: 3.2, h: 2.7, y: f.y });
    const fp = at(3.8, 0, 8.6); put(VM.truss, cylG(.06, .08, 7, fp.x, f.y + 3.5, fp.z, [1, 1, 1], 8));
    { const fg = new THREE.PlaneGeometry(1.5, .95, 10, 4), pa = fg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + .75; pa.setZ(i, .12 * Math.sin(x * 4.2) * x); pa.setX(i, x); }
      fg.computeVertexNormals(); const fm = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: '#b5262b', roughness: .75, side: THREE.DoubleSide })); fm.position.set(fp.x, f.y + 6.4, fp.z); fm.rotation.y = Math.atan2(-dir.z, dir.x) + .5; fm.castShadow = true; g.add(fm); }
    addLamp(at(-4.2, 0, 3.6), 0, { I: 9, dist: 20, h: 3.6 });
    const sb = (() => { const cv = LT.canvas(512, 128), c = cv.getContext('2d'); LT.paper(c, 0, 0, 512, 128, { col: '#efe3c4', seed: 5 }); c.strokeStyle = '#2a1c10'; c.lineWidth = 8; c.strokeRect(10, 10, 492, 108); return LT.tex(cv); })();
    const sbd = LT.board({ w: 2.4, h: .6, d: .06, map: sb, edge: VM.timber, both: true }), sp = at(2.0, 0, 3.6); sbd.position.set(sp.x, f.y + 2.3, sp.z); sbd.rotation.y = Math.atan2(r.x, r.z) + PI; g.add(sbd);
    for (const du of [-1.0, 1.0]) { const pp = at(2.0 + du, 0, 3.6); put(VM.timber, boxG(.12, 2.6, .12, pp.x, f.y + 1.2, pp.z)); }
    const view = { pos: at(-12, 26, 26), look: W.path(W.SL).p.clone().add(V3(0, 2, 0)) };
    PASS = { p: q.p.clone(), s: sP - W.SL, dir: q.dir.clone(), track: s => W.path(W.SL + s), station: hc, view }; }

  // ── 9b. RETAINING WALL UNDER THE LEDGE: from the corner at PASS to portal P8 the portal ledge slab hung 8 m above the ground; the alpine_massif rock does not reach under the ledge's outer edge
  //     (only fragments of risers remain there). Ashlar wall 2.83 m from the axis (slab edge at 2.95) from the ground up to the slab, with a cross face at the start of the corner running in to the rock.
  //     Where the massif rock stands in front of the wall, the wall is skipped. The front ledge (z = −8.5, hook view) stays unchanged.
  { let sC0 = W.ledge.sStart; for (let s = W.ledge.sStart; s < W.ledge.sStart + 220; s += .1) if (W.plan(s).x >= 63.999) { sC0 = s; break; }
    const s0 = sC0 + 2, s1 = sC0 + 34 * PI / 2 + 117.5 + 3.4, WL = 2.83, A = new Acc(), col = mulc(GRAN, .95), F = [];
    for (let s = s0; s < s1 + 1; s += 1) { const q = W.path(Math.min(s, s1)), d = V3(q.dir.x, 0, q.dir.z).normalize(), r = V3(-d.z, 0, d.x), x = q.p.x + r.x * WL, z = q.p.z + r.z * WL;
      let gb = 1e9; for (const o of [0, .8, 1.6]) gb = Math.min(gb, vH(x + r.x * o, z + r.z * o)); const rock = W.alpineMassif && W.alpineMassif.heightAt ? W.alpineMassif.heightAt(x + r.x * .8, z + r.z * .8) : 0;
      F.push({ s: Math.min(s, s1), x, z, r, d, top: q.p.y - RT - .02, bot: gb - .9, skip: rock > q.p.y - RT - .6 }); }
    for (let i = 0; i < F.length - 1; i++) { const a = F[i], b = F[i + 1]; if ((a.skip && b.skip) || a.top - a.bot < .4 || b.s - a.s < 1e-3) continue;
      A.quad([a.x, a.bot, a.z], [b.x, b.bot, b.z], [b.x, b.top, b.z], [a.x, a.top, a.z], [a.s * .5, a.bot * .5], [b.s * .5, b.bot * .5], [b.s * .5, b.top * .5], [a.s * .5, a.top * .5], col, [a.r.x, 0, a.r.z]); }
    { const a = F[0], xi = a.x - a.r.x * 7, zi = a.z - a.r.z * 7; A.quad([xi, a.bot, zi], [a.x, a.bot, a.z], [a.x, a.top, a.z], [xi, a.top, zi], [0, a.bot * .5], [3.5, a.bot * .5], [3.5, a.top * .5], [0, a.top * .5], col, [-a.d.x, 0, -a.d.z]); }
    const wm = new THREE.Mesh(A.geo(), mats.ashlar); wm.castShadow = true; wm.receiveShadow = true; wm.name = 'alpine_valley.ledgeWall'; g.add(wm); stats.ledgeWall = { s0: +s0.toFixed(1), s1: +s1.toFixed(1), quads: A.count }; }
  // ── 10. PORTAL TREES and BOULDERS: removed from the river, tracks, yard and camp, elsewhere moved to the new height; new forest on Big Hill, the south bank, around the camp and on the second mountain's benches ──
  const excl = (x, z) => {
    if (x > RIVER.x0 - 30 && x < RIVER.x1 + 30 && riverD(x, z) < riverHW(x) + RIVER.bank + 1.8) return true;
    if (x > -290 && x < 2 && z > -8 && z < 108 && distPlan(OL.P, x, z, -5, OL.sJ + 5).d < 7.5) return true;
    if (x > 95 && x < 760 && Math.abs(z - OLD_Z) < 8) return true;
    if (Math.abs(x) < 8 && z > 150 && z < 380) return true;
    if (x > -50 && x < 10 && z > 48 && z < 132 && distPlan(M2L, x, z, -1, 1e9).d < 7.5) return true;
    if (x > -270 && x < -38 && z > 13 && z < 40) return true;
    if (x > -140 && x < -80 && z > -62 && z < 13) return true;
    if (x > MT2.bx0 - 12 && x < 8 && z > 55 && z < MT2.zF + MT2.bDepth + 2) return true;
    if (Math.hypot(x - PASS.station.x, z - PASS.station.z) < 28) return true;
    if (Math.abs(x - topX) < 40 && Math.abs(z - OLD_Z) < 22) return true;
    return false; };
  // newer tracks (T8 shelf, tunnel extensions): portal trees removed there; the new forests skip them only at planting time (same random numbers, the other trees stay in place)
  const exclNew = (x, z) => (x < -36 && x > -200 && z > 84 && z < 200 && distPlan(P8, x, z, -1, S8P + 12).d < 7.5) || (x > 755 && x < 805 && Math.abs(z - OLD_Z) < 12) || (x > 86 && x < 110 && z > -180 && z < -156)
    || (Math.abs(x) < 14 && z > 370 && z < 395) || (x < -255 && x > -285 && Math.abs(z - 85) < 12) || (x > -255 && x < -8 && z > 108 && z < 440 && M2N.inside(x, z, 2))
    || Math.hypot(x - TANK.x, z - TANK.z) < 6.2;
  { const m4 = new THREE.Matrix4(), pp = V3(0, 0, 0), qq = new THREE.Quaternion(), ss = V3(0, 0, 0), zero = new THREE.Matrix4().makeScale(0, 0, 0); let moved = 0, dropped = 0;
    for (const c of W.group.children) { if (!c.isInstancedMesh || (c.material !== mats.tree && c.material !== mats.boulder)) continue; const tree = c.material === mats.tree; let ch = false;
      for (let i = 0; i < c.count; i++) { c.getMatrixAt(i, m4); m4.decompose(pp, qq, ss); if (ss.y < 1e-3) continue; const h0 = portalY(pp.x, pp.z), dy = pp.y - h0;
        if (tree ? Math.abs(dy + .3) > .3 : Math.abs(dy) > ss.y * .5 + .3) continue;                       // stands on the massif rock, not on the portal ground
        if (excl(pp.x, pp.z) || exclNew(pp.x, pp.z)) { c.setMatrixAt(i, zero); dropped++; ch = true; continue; }
        const h1 = vH(pp.x, pp.z); if (Math.abs(h1 - h0) < .05) continue;
        if (tree && steep(pp.x, pp.z) > .85) { c.setMatrixAt(i, zero); dropped++; ch = true; continue; }
        pp.y = h1 + dy; m4.compose(pp, qq, ss); c.setMatrixAt(i, m4); moved++; ch = true; }
      if (ch) { c.instanceMatrix.needsUpdate = true; c.computeBoundingSphere?.(); } }
    stats.trees0 = { moved, dropped }; }
  const inMassif = (x, z, y) => !!(W.alpineMassif && W.alpineMassif.heightAt && W.alpineMassif.heightAt(x, z) > y + .5);   // fix: 22 valley trees stood inside the massif rock (tops sticking out of the rock)
  { const ims = W.group.children.filter(c => c.isInstancedMesh && c.material === mats.tree && c.castShadow), geos = ims.map(m => m.geometry), lists = geos.map(() => []), R = rng(3331);
    const plant = (x, z, big = true, y = null) => { const yy = y ?? groundY(x, z), H = (big ? 10 + R() * 13 : 5 + R() * 6), w = H * (.46 + R() * .14), li = lists[Math.floor(R() * lists.length)];
      const m = new THREE.Matrix4().compose(V3(x, yy - .3, z), new THREE.Quaternion().setFromAxisAngle(Y1, R() * 6.3), V3(w, H, w)), k = .82 + R() * .3; if (!exclNew(x, z) && !inMassif(x, z, yy)) li.push({ m, k }); };
    const field = (xa, xb, za, zb, stp, thr, fq = .014) => { for (let z = za; z < zb; z += stp) for (let x = xa; x < xb; x += stp) { const xx = x + (R() - .5) * stp * .9, zz = z + (R() - .5) * stp * .9;
      const n = fbm(xx * fq + 4.4, zz * fq + 1.9, 3); if (n < thr || R() > .78) continue; if (excl(xx, zz) || m2F(xx, zz) > 0) continue; if (steep(xx, zz) > .7) continue; plant(xx, zz, R() > .15); } };
    field(135, 700, -150, 9, 6.5, .47); field(135, 560, 23, 150, 7, .5); field(-262, -12, 58, 118, 7, .5); field(-175, -62, -75, 14, 6, .47); field(-262, -150, -40, 12, 7, .5); field(-30, 95, 60, 160, 8, .55);
    let n = 0; lists.forEach((l, i) => { if (!l.length) return; const im = new THREE.InstancedMesh(geos[i], mats.tree, l.length), c = new THREE.Color(); l.forEach((t, j) => { im.setMatrixAt(j, t.m); im.setColorAt(j, c.setScalar(t.k)); });
      im.castShadow = im.receiveShadow = true; im.name = 'alpine_valley.trees' + i; g.add(im); n += l.length; }); stats.trees = n; }
  // ── 10b. TREES ON THE ACTUAL SURFACE: the foot is measured on the ground triangles (near and distant mesh, patches), not on vH. On the coarse mesh 215 trees floated
  //    above the ground (median 0.4 m, max 2.7 m). Only trees on valley ground whose foot is less than 0.1 m below the surface or more than 1.5 m below it are moved; the rest stay.
  { const S = triSampler([...GROUND, ...PATCHES], -445, -350, 835, 480, 8), m4 = new THREE.Matrix4(), pp = V3(0, 0, 0), qq = new THREE.Quaternion(), ss = V3(0, 0, 0); let snapped = 0;
    for (const c of [...W.group.children, ...g.children]) { if (!c.isInstancedMesh || c.material !== mats.tree) continue; let ch = false;
      for (let i = 0; i < c.count; i++) { c.getMatrixAt(i, m4); m4.decompose(pp, qq, ss); if (ss.y < 1e-3) continue; if (Math.abs(pp.y + .3 - vH(pp.x, pp.z)) > .35) continue;   // not on valley ground (massif rock, second mountain benches)
        if (HOOK_KEEP(pp.x, pp.z)) continue; const sy = S(pp.x, pp.z); if (sy < -1e8) continue; const gap = pp.y - sy; if (gap < -.1 && gap > -1.5) continue;
        pp.y = sy - .3; m4.compose(pp, qq, ss); c.setMatrixAt(i, m4); ch = true; snapped++; }
      if (ch) { c.instanceMatrix.needsUpdate = true; c.computeBoundingSphere?.(); } }
    stats.treesSnapped = snapped; }
  // the portal lamp by the x = 0 track (−4.5, 54) stood 1.2 m above the water once the river was cut: stone pier beside the bridge from the riverbed to the post foot
  put(mats.ashlar, boxG(1.5, 3.3, 1.5, -4.5, -1.67, 54, mulc(GRAN, 1.02))); put(mats.snowP, boxG(1.62, .1, 1.62, -4.5, .02, 54));

  flush();

  // ── 11. LIGHT: dawn and day sky (the sky module), baked environment light, lamps and windows per ctx.U.lamps / night ──
  // sky: world/skies.js presets snow_dawn / snow_day (winter cumulus over snow ground); without the library the pack's sky_simple presets dawn / mid
  const SKM = await ctx.optional('world/skies'), SKYP = SKM ? { dawn: 'snow_dawn', day: 'snow_day' } : { dawn: 'dawn', day: 'mid' };
  const SKY = SKM ? await SKM.build(ctx, { preset: 'snow_day', follow: false }) : await (await import('../world/sky_simple.js')).build(ctx, { state: 'mid' });
  { const env0 = ctx.scene.environment; ctx.scene.environment = null;
    for (const nm of ['dawn', 'day']) { ctx.setState(nm, false, true); SKY.set(SKYP[nm]); ctx.scene.environment = null; SKY.bake(nm, L.STATES[nm].env); ctx.scene.environment = null; }
    ctx.scene.environment = env0; W.state({ shadow: 'wide' }); }
  ctx.preRender.push(() => { const k = ctx.U.lamps.value, nt = ctx.U.night.value; for (const l of lamps) l.light.intensity = l.I * k; const w = .12 + .88 * Math.max(nt, k * .8); VM.win.color.setRGB(2.4 * w, 1.5 * w, .62 * w); });
  const ARCS = { dawn: { el: [2, 12], az: 21.9, I: [6.2, 7.8], col: u => [1.0, lerp(.56, .76, u), lerp(.30, .52, u)], rim: .22, fill: .05 }, day: { el: [18, 32], az: 30.5, I: [6.0, 6.6], col: () => [1.0, .95, .88], rim: 0, fill: .02 } };
  const SHADOWS = { cork: { cx: 2, cy: 40, cz: -45, half: 100, dist: 340 }, valley: { cx: 40, cy: 20, cz: 40, half: 420, dist: 1000 }, hill: { cx: 260, cy: 25, cz: 16, half: 170, dist: 520 },
    river: { cx: -45, cy: 0, cz: 32, half: 60, dist: 240 }, mtn2: { cx: -55, cy: 30, cz: 150, half: 110, dist: 420 }, yard: { cx: -85, cy: 2, cz: 28, half: 40, dist: 200 },
    camp: { cx: -110, cy: 5, cz: -18, half: 48, dist: 220 }, pass: { cx: 60, cy: 15, cz: -25, half: 95, dist: 340 }, portal: { cx: 2, cy: 10, cz: -14, half: 40, dist: 220 } };
  const putShadow = sh => { ctx.setShadow(sh); const sun = ctx.sun; sun.target.position.y = sh.cy || 0; sun.position.copy(ctx.sunDir).multiplyScalar(sh.dist).add(sun.target.position); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); };
  function setLight(name = 'moon', u = .5, { shadow = null } = {}) {
    const night = !(name in ARCS); W.sky.dome.visible = night; SKY.dome.visible = !night;
    if (night) { W.state({ rim: .7, lamps: 1 }); M2FILL.value = .22; }
    else { ctx.setState(name, false, true); const A = ARCS[name], el = lerp(A.el[0], A.el[1], u) * D2R, az = A.az * D2R, d = V3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
      ctx.sunDir.copy(d); ctx.U.sunDir.value.copy(d); ctx.post.P.sunDir.copy(d); ctx.sun.color.setRGB(...A.col(u)); ctx.sun.intensity = lerp(A.I[0], A.I[1], u);
      SKY.set(SKYP[name]); W.rim.intensity = A.rim; M2FILL.value = A.fill; if (ctx.envs[name]) { ctx.scene.environment = ctx.envs[name]; ctx.scene.environmentIntensity = L.STATES[name].env; } }
    const sh = typeof shadow === 'string' ? SHADOWS[shadow] : shadow; if (sh) putShadow(sh); else { const si = ctx.shadowInfo(); ctx.sun.position.copy(ctx.sunDir).multiplyScalar(si.dist).add(ctx.sun.target.position); ctx.sun.updateMatrixWorld(); }
  }

  // ── API ──
  const oldLine = { path: OL.path, plan: OL.P.plan, len: OL.len, sTop: OL.sTop, sBottom: OL.sBot, sCurve: OL.sCurve, sJunction: OL.sJ, sBridge: sBr, grade: CLIMB.G, xTop: topX, grades,
    at: x => V3(x, RT + climbY(x - X_BOT), OLD_Z) };
  const river = { y: RIVER.y, z: 45, zAt: riverZ, halfWidth: riverHW, x0: RIVER.x0, x1: RIVER.x1 };
  const mtn2 = { group: m2, path2, SL2: P2.SL2, lowerTrack, sMerge: M2L.sMerge, portals2: { lower: { p: path2(0).p, dir: path2(0).dir }, upper: { p: path2(P2.SL2).p, dir: path2(P2.SL2).dir } },
    center: M2N.center, top: M2N.top, heightAt: M2N.heightAt, inside: M2N.inside, xray: M2N.xray };
  const yard = { track: (x, i = 1) => V3(x, RT, YZ[Math.max(0, Math.min(2, i))]), z: YZ, x0: YX0, x1: YX1, heavyFront: V3(-100, RT, 28), heavyDir: V3(1, 0, 0), lead: YL, turnouts: ['TJ', 'TD1', 'TD2'] };
  const laneN = V3(0, 1, CAMP.g).normalize(), laneD = V3(0, CAMP.g, -1).normalize();
  const camp = { lane: u => { const z = CAMP.z0 + (CAMP.z1 - CAMP.z0) * u; return V3(CAMP.x, vH(CAMP.x, z), z); }, normal: laneN, dir: laneD, side: V3(1, 0, 0), width: CAMP.w, len: Math.hypot(CAMP.z0 - CAMP.z1, 8.8), cabins };
  stats.ms = Math.round(performance.now() - T0); stats.sTop = +OL.sTop.toFixed(1); stats.yTop = +OL.yAt(OL.sTop).toFixed(2); stats.SL2 = +P2.SL2.toFixed(2); stats.pass = +PASS.s.toFixed(1);
  mtn2.upper = { path: path8, sPortal: 182 };
  const api = { group: g, W, oldLine, river, wreck: WRECK, mtn2, yard, pass: PASS, camp, setLight, groundY, shadows: SHADOWS, sky: SKY, lamps, stats, net: NETL, cams: Object.fromEntries(VIEWS.map(v => [v.name, v.c])) };
  return api;
}

export async function demo(ctx) { return (await import('./alpine_valley_demo.js')).demo(ctx); }
