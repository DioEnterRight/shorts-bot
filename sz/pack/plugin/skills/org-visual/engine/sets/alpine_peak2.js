// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_peak2.js: SECOND MOUNTAIN, new look for the v1 world (alpine_valley). Replaces the alpine_valley dome (m2F/m2T, mesh alpine_valley.mtn2.rock) with a strong peak
// in the style of alpine_peak2_loop.js: alpine_massif layers (same seed), large benches with snow, vertical steps with fissures, darker stone, a spire crown, spruces
// on the benches, a ridge south to the southern hills and western foothills (the mountain is part of a range, not a lone hill on a plain).
// UNCHANGED (alpine_valley v1): the face with portals (block bx0…bx1 at zF = 122, built by alpine_valley), portals, hidden loop path2 (P2), lower track M2L, mountain outline at the face
// (north z ≈ 122–125 for x −95…−35, east as in v1 up to z 150), the express corridor |x| < 12 (z 150…380) stays clear. Rock cover over the tunnel vault ≥ 3 m (stats.check).
//   Normally built by sets/alpine_valley.js (V.mtn2), which also builds the portal face block with the portals and the tracks; a standalone build(ctx, { W }) puts the rock on flat ground y = 0
//   without the face block. const M2 = await build(ctx, { W | mats, groundY, fill, keepOut, portals })   (fill = { value } night fill light like M2FILL in alpine_valley)
//     keepOut = { pts: [[x, z]…] track axis (polyline, flat ends), r }: rock stays ≥ r − 0.2 m from the axis (steps at r + L / 40); alpine_valley passes axis T8 (upper track, shelf and viaduct)
//     portals = [{ p: [x, yFormation, z], out: [nx, nz], w, h, d }]: rock wraps the portal block (P9) (side faces, behind the block + 4.5 m above the top), nothing sticks out in front of the face or in the block footprint
//     → { group, heightAt(x, z) (rock, −2.5 outside), inside(x, z, margin = 0), xray: { box: Box3, face: { p, n } }, top, center, path2, SL2, spires, mat, stats, cams }
//   cams = VIEWS by name (northWest, face, upperPortal, viaduct, fromPortal), lit with alpine_valley setLight (day / moon). Exterior, fixed placement (summit ≈ (−66, 114, 200)).
//   Shared with sets/alpine_peaks.js: strata(S), terrace({ … }), rockMat(), spireGeo(), spruceGeo(), PAL.
// Metres, +X east, +Z south, Y up. Fully deterministic (seeded rng / noise), no Math.random or Date.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { rng, fbm, vnoise, hash2, sst, memo } = M;
const PI = Math.PI, TAU = PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smax = (a, b, k) => { const h = clamp(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h); };

// ── v1 (alpine_valley): face dimensions and hidden loop (copy of P2 only for the cover check and demo; alpine_valley supplies the train path) ───
export const MT2 = { cx: -62, cz: 188, axE: 52, axW: 100, az: 72, zF: 122, bx0: -58, bx1: -16, bTop: 21, bDepth: 15, xL: -31, xU: -40 };
const RT = .30, UPY = 8.0, CROWN = 6.3;                         // rail head, upper portal (portal.UPY), vault above the rail head
function planner(x0, z0, h0) {
  const segs = []; let x = x0, z = z0, h = h0, s = 0;
  const api = { segs,
    line(len) { segs.push({ k: 0, s0: s, len, x, z, h }); x += Math.cos(h) * len; z += Math.sin(h) * len; s += len; return api; },
    arc(R, turn) { const sg = Math.sign(turn), len = R * Math.abs(turn), cx = x - sg * R * Math.sin(h), cz = z + sg * R * Math.cos(h);
      segs.push({ k: 1, s0: s, len, x, z, h, R, sg, cx, cz }); h += turn; x = cx + sg * R * Math.sin(h); z = cz - sg * R * Math.cos(h); s += len; return api; },
    get s() { return s; },
    plan(q) { if (q <= 0) { const g = segs[0]; return { x: g.x + Math.cos(g.h) * q, z: g.z + Math.sin(g.h) * q, h: g.h }; }
      let lo = 0, hi = segs.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (segs[m].s0 <= q) lo = m; else hi = m - 1; }
      const g = segs[lo], u = q - g.s0; if (!g.k) return { x: g.x + Math.cos(g.h) * u, z: g.z + Math.sin(g.h) * u, h: g.h };
      const hh = g.h + g.sg * u / g.R; return { x: g.cx + g.sg * g.R * Math.sin(hh), z: g.cz - g.sg * g.R * Math.cos(hh), h: hh }; } };
  return api;
}
export function path2v1() {
  const P = planner(MT2.xL, MT2.zF, PI / 2); P.line(4).arc(12, PI / 2).line(9.4).arc(12.4, -1.5 * PI); P.line(4 + 12 + 12.4); const SL2 = P.s; P.line(40);
  const E = 15, GR = UPY / (SL2 - E);
  const path = s => { const q = P.plan(s), y = s <= 0 ? RT : s >= SL2 ? UPY + RT : s < E ? RT + GR * s * s / (2 * E) : s > SL2 - E ? UPY + RT - GR * (SL2 - s) ** 2 / (2 * E) : RT + GR * (E / 2 + s - E);
    return { p: V3(q.x, y, q.z), h: q.h }; };
  return { path, SL2, plan: P.plan };
}
const inBlock = (x, z, m = 0) => x > MT2.bx0 - m && x < MT2.bx1 + m && z > MT2.zF - m && z < MT2.zF + MT2.bDepth + m;
// v1 outline at the face (lobed ellipse from alpine_valley.m2F): e ≤ 1.04 = mountain
function eV1(x, z) { const ex = (x - MT2.cx) / (x > MT2.cx ? MT2.axE : MT2.axW), ez = (z - MT2.cz) / MT2.az, th = Math.atan2(ez, ex);
  const lobe = 1 + .06 * Math.sin(th * 3 + 1.1) + .045 * Math.sin(th * 7 + .3) + .24 * (fbm(Math.cos(th) * 1.6 + 4.2, Math.sin(th) * 1.6 + 2.3, 3) - .5); return Math.hypot(ex, ez) * lobe; }

// ── LAYERS: copy of alpine_massif (seed 74071) with scale S (distant peaks: thicker layers so the bands read even from a kilometre away) ────
const LV = (() => { const R = rng(74071), B = [-1.6], och = [0], tone = [0], warm = [0];
  let y = .4 + R() * .4, since = 2;
  while (y < 230) { B.push(y); const o = since >= 2 && R() < .38; och.push(o ? 1 : 0); since = o ? 0 : since + 1; tone.push(R()); warm.push(R() < .15 ? 1 : 0);
    const q = R(); y += y < 24 ? (q < .2 ? .5 + R() * .4 : q < .7 ? 1.0 + R() * 1.0 : 2.0 + R() * 1.2) : (q < .15 ? .8 + R() * .6 : q < .58 ? 2.0 + R() * 1.8 : 4.0 + R() * 2.5); }
  B.push(1e5); och.push(0); tone.push(0); warm.push(0);
  const A = B.map((b, k) => k === 0 || k === B.length - 1 ? 0 : .3 * Math.min(b - B[k - 1], B[k + 1] - b));
  return { B, och, tone, warm, A, n: B.length }; })();
export function strata(S = 1, { ox = 0, oz = 0, lift = 0 } = {}) {
  const B = LV.B.map((b, k) => k === LV.n - 1 ? 1e5 : b * S);
  const Vk = (k, x, z) => LV.A[k] ? S * LV.A[k] * (vnoise((x + ox) / S * .03 + k * 17.31, (z + oz) / S * .03 + k * 7.77) - .5) * 2 : 0;
  const Wst = (x, z) => { const X = (x + ox) / S, Z = (z + oz) / S;
    return S * (-.021 * X + .011 * Z + .42 * Math.sin(X * .041 + Z * .017 + 1.3) + .24 * Math.sin(X * .113 - Z * .062 + .4) + .9 * (fbm(X * .012 + 9.1, Z * .012 + 3.3, 2) - .5) * 2) + lift; };
  return { S, B, n: LV.n, och: LV.och, tone: LV.tone, warm: LV.warm, Vk, Wst, lvH: (k, x, z) => B[k] + Vk(k, x, z) + Wst(x, z) };
}
// palette (as in alpine_peak2_loop: massif limestone → darker blue-grey stone), snow as in alpine_massif
const ROCK = ['#9aa1aa', '#a8adb4', '#8e959f', '#b4b7bb', '#a0a6ae', '#878f99', '#aeb0b2', '#959ca6', '#97a2b2', '#8b98ab'].map(lin);
const ROCKD = ROCK.map(c => mulc(mixc(c, lin('#6f7d94'), .3), .74));
export const PAL = { ROCK, ROCKD, WARM: lin('#b3a796'), OCHRE: ['#a8916a', '#9c875f', '#b09a70', '#94815c'].map(lin), SNOW: lin('#eef3fb'), SNOWC: lin('#f2f6fc'), FOREST: lin('#1d3a35') };
const { SNOW, SNOWC } = PAL;

// fissures (Voronoi, as in alpine_massif)
function crack(x, z, S = 7.5) {
  const X = x / S, Z = z / S, xi = Math.floor(X), zi = Math.floor(Z); let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = xi + i, cz = zi + j, px = cx + .12 + .76 * hash2(cx * 1.7, cz * 3.1), pz = cz + .12 + .76 * hash2(cx * 5.3 + 11, cz * .7 + 3), d = Math.hypot(X - px, Z - pz);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(cx + .5, cz + 9.5); } else if (d < d2) d2 = d; }
  return { e: (d2 - d1) * S, depth: .7 + .9 * id };
}
// ── GRID with variable step (fine in bands B = [[v0, v1, step]], growing outward by up to 3.6 m · maxK) ─────────────────────────────────────────
const stepAt = (v, B, mx) => { let h = 1e9; for (const [v0, v1, hh] of B) h = Math.min(h, hh + .12 * Math.max(0, v0 - v, v - v1)); return Math.min(h, mx); };
export const axisV = (a0, a1, B, mx = 3.6) => { const o = [a0]; let v = a0; while (v < a1 - 1e-6) { v = Math.min(a1, v + stepAt(v, B, mx)); o.push(+v.toFixed(4)); } return o; };

// ── TERRACES (generalised alpine_peak2_loop.terrain): field F → layer bands ST → horizontal steps with snow + vertical steps with a profile; marching triangles ───
//   field(x, z) → [F, cw] (cw = 1: no fissures), rockCol(k, x, z) → rock colour, lodHi(x, z) → fine step profile, koTop(x, z) → ceiling of the cut-out volume (else −1e9)
//   cen = centre for UVs around the mountain, uvK = UV per metre, snowCol(x, z), tint(x, z, c) → c (aerial perspective of distant peaks)
export function terrace({ xs, zs, field, ST, rockCol, cen, lodHi = () => true, koTop = () => -1e9, uvK = 1.6, snowCol, tint = null }) {
  const now = () => globalThis.performance?.now?.() ?? 0, T0 = now(), S = ST.S;
  const NX = xs.length, NZ = zs.length, N = NX * NZ, F = new Float32Array(N), CW = new Float32Array(N), G = new Float32Array(N), lam = new Float32Array(N), K = new Int16Array(N), GX = new Float32Array(N), GZ = new Float32Array(N);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i, r = field(xs[i], zs[j]); F[n] = r[0]; CW[n] = r[1]; }
  const grad = (A, i, j) => { const i0 = Math.max(0, i - 1), i1 = Math.min(NX - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NZ - 1, j + 1);
    return [(A[j * NX + i1] - A[j * NX + i0]) / (xs[i1] - xs[i0]), (A[j1 * NX + i] - A[j0 * NX + i]) / (zs[j1] - zs[j0])]; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const g = grad(F, i, j); G[j * NX + i] = Math.hypot(g[0], g[1]); }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i, x = xs[i], z = zs[j], g = G[n], cw = CW[n]; let f = F[n];
    if (g > .7 && f > S && cw < .02) { const c = crack(x, z, 8.5 * S), c2 = crack(x + 37.1 * S, z - 11.3 * S, 3.4 * S), w = sst(.9, 2.4, g), gg = Math.min(g, 7), cwid = (.9 + .6 * fbm(x / S * .07 + 2, z / S * .07 + 5, 2)) * S;
      f -= gg * w * S * (c.depth * 1.6 * (1 - sst(0, cwid, c.e)) + .7 * (1 - sst(0, 3.4 * S, c.e)) + .4 * c2.depth * (1 - sst(0, .55 * S, c2.e)));
      f -= gg * w * S * .4 * (fbm(x / S * .16 + 7.7, z / S * .16 + 3.1, 2) - .5) * 2; }
    if (g < .75 && f > S && cw < .02) f += (1 - sst(.25, .75, g)) * 2.1 * S * (fbm(x / S * .085 + 4.4, z / S * .085 + 9.1, 3) - .48) * 2;   // benches: hummocks and small steps
    F[n] = f; }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i, x = xs[i], z = zs[j], l = F[n] - ST.Wst(x, z); lam[n] = l;
    let lo = 0, hi = ST.n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (ST.B[m] <= l) lo = m; else hi = m - 1; }
    let k = lo; if (k + 1 < ST.n - 1 && l >= ST.B[k + 1] + ST.Vk(k + 1, x, z)) k++; else if (k > 0 && l < ST.B[k] + ST.Vk(k, x, z)) k--; K[n] = Math.max(0, k); }
  const gcache = new Map(), gv = (n, k) => { const key = n * 256 + k; let v = gcache.get(key); if (v === undefined) { v = lam[n] - ST.B[k] - ST.Vk(k, xs[n % NX], zs[(n / NX) | 0]); gcache.set(key, v); } return v; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const g = grad(lam, i, j); GX[j * NX + i] = g[0]; GZ[j * NX + i] = g[1]; }
  const NXZ = n => [xs[n % NX], zs[(n / NX) | 0]];
  const P = [], Nn = [], Cc = [], U = [], Sn = [], I = [];
  let nv = 0;
  const vert = (x, y, z, nx, ny, nz, c, u, v, s) => { if (tint) c = tint(x, z, c); P.push(x, y, z); Nn.push(nx, ny, nz); Cc.push(c[0], c[1], c[2]); U.push(u, v); Sn.push(s); return nv++; };
  const snowC = snowCol || ((x, z) => mulc(SNOW, .955 + .05 * (fbm(x / S * .09 + 1.1, z / S * .09 + 2.2, 2) - .5) * 2));
  const risers = [], stats = { treads: 0, risers: 0, culled: 0 };
  const ochreAmt = (k, x, z) => ST.och[k] ? sst(.34, .52, fbm(x / S * .045 + k * 3.1, z / S * .045 + k * 1.7, 3)) : 0;
  function profile(e, Lk, hb, ht, hi) {
    const x = e.x, z = e.z, h = Math.max(.05, ht - hb);
    const rc = rockCol(Lk, x, z), ck = crack(x, z, 8.5 * S), ck2 = crack(x + 3.3 * S, z - 1.7 * S, 4.4 * S), rk = mulc(rc, (.7 + .3 * sst(.1 * S, 1.7 * S, ck.e)) * (.82 + .18 * sst(.04 * S, .7 * S, ck2.e)));
    const nU = fbm(x / S * .11 + Lk * 2.1, z / S * .11 + 7, 2), nL = fbm(x / S * .09 + 3, z / S * .09 + Lk * 1.9, 2), nE = vnoise(x / S * .2 + Lk, z / S * .2);
    const chip = sst(.6, .76, vnoise(x / S * 2.1 + Lk * 5.1, z / S * 2.1 - Lk * 2.7)), sAmt = .55 + .45 * sst(.3, .55, fbm(x / S * .06 + Lk * .37, z / S * .06 + 1.3, 3)) * (1 - chip * .7);
    const lip = (.03 + .15 * nL) * S * Math.min(1, h / (.8 * S)) * (1 - chip * 1.3);
    if (!hi) return { pp: [[0, hb, mulc(rk, .62), 0], [lip, ht - Math.min(.3 * S, h * .3), mixc(rk, SNOW, .3 * sAmt), .25 * sAmt], [0, ht, SNOW, 1]] };
    const deep = sst(.62, .8, nU), u = (.03 + .12 * nU + .38 * deep) * S * Math.min(1, h / (1.6 * S)), r = Math.min(.2 * S, .12 * h + .04 * S), em = (nE - .5) * .12 * S * Math.min(1, h / (1.2 * S));
    const y3 = hb + .5 * h, yTop = ht - r * 1.45, bo = (vnoise(x / S * .08 + Lk * 3.3, z / S * .08 - Lk * 1.1) - .5) * 2, body = (bo < 0 ? bo * .6 : bo * .22) * S;
    const pts = [[0, hb, mulc(rk, .66), 0], [body - u, hb, mulc(rk, body - u < -.25 * S ? .54 : .66), 0], [em + body - u * .3, y3, mulc(rk, .9 + body / S * .2), 0]];
    if (ST.och[Lk]) { const oa = ochreAmt(Lk, x, z) * .72 * sst(.5 * S, 1.0 * S, h), bw = clamp(.07 + .05 * h / S, .07, .2) * S, y1 = Math.max(y3 + .02, yTop - .05 * S), y0 = Math.max(y3 + .01, y1 - bw);
      const oc = mixc(rk, mulc(PAL.OCHRE[Lk % PAL.OCHRE.length], .88 + .16 * nE), oa), om = (em - u * .3) * .5 + lip * .35;
      pts.push([om, y0, mulc(rk, .95), 0], [om, y0, oc, 0], [lip * .7, y1, oc, 0], [lip * .7, y1, mulc(rk, 1.0), 0]); }
    pts.push([lip * .7, Math.max(yTop, pts[pts.length - 1][1]), mulc(rk, 1.0), 0], [lip, ht - r * .7, mixc(mulc(rk, 1.07), SNOW, .5 * sAmt), .45 * sAmt], [0, ht, SNOW, 1]);
    return { pp: pts };
  }
  function norm2(pp) { return pp.map((q, i) => { if (i === pp.length - 1 || i === 0) return [0, 1];
    let a = i - 1, b = i + 1; while (a > 0 && Math.hypot(pp[a][0] - q[0], pp[a][1] - q[1]) < 1e-5) a--; while (b < pp.length - 1 && Math.hypot(pp[b][0] - q[0], pp[b][1] - q[1]) < 1e-5) b++;
    const to = pp[b][0] - pp[a][0], ty = pp[b][1] - pp[a][1], l = Math.hypot(to, ty) || 1; return [ty / l, -to / l]; }); }
  const epc = new Map(), vmap = new Map(), pcache = new Map();
  const treadV = (key, x, z, k) => { let id = vmap.get(key); if (id === undefined) { id = vert(x, ST.lvH(k, x, z), z, 0, 1, 0, snowC(x, z), x * uvK, z * uvK, 1); vmap.set(key, id); } return id; };
  const ept = (eid, p, q, Lk) => { const key = eid * 256 + Lk; let e = epc.get(key); if (e) return e;
    const a = Math.min(p, q), b = Math.max(p, q), ga = gv(a, Lk), gb = gv(b, Lk), t = clamp(ga / (ga - gb), 0, 1), A = NXZ(a), Bq = NXZ(b);
    const x = A[0] + (Bq[0] - A[0]) * t, z = A[1] + (Bq[1] - A[1]) * t;
    let gxx = GX[a] + (GX[b] - GX[a]) * t, gzz = GZ[a] + (GZ[b] - GZ[a]) * t, gl = Math.hypot(gxx, gzz);
    if (gl < 1e-4) { gxx = gb - ga; gzz = 0; gl = Math.abs(gxx) || 1; }
    e = { x, z, nx: -gxx / gl, nz: -gzz / gl, key }; epc.set(key, e); return e; };
  function ptVerts(e, Lk, hb, ht, hi) {
    const key = e.key * 2 + (hi ? 1 : 0); let c = pcache.get(key); if (c) return c;
    const pp = profile(e, Lk, hb, ht, hi).pp, n2 = norm2(pp), th = Math.atan2(e.z - cen[1], e.x - cen[0]), rr = Math.hypot(e.x - cen[0], e.z - cen[1]), uu = th * Math.sqrt(60 * S * Math.max(rr, 8 * S));
    c = { pp, ids: pp.map((q, i) => vert(e.x + e.nx * q[0], q[1], e.z + e.nz * q[0], e.nx * n2[i][0], n2[i][1], e.nz * n2[i][0], q[2], (uu + q[0]) * uvK, q[1] * uvK, q[3])) };
    pcache.set(key, c); return c;
  }
  function riser(ea, eb, Lk) {
    const mx = (ea.x + eb.x) / 2, mz = (ea.z + eb.z) / 2, kt = koTop(mx, mz);
    let ha = ST.lvH(Lk - 1, ea.x, ea.z), hb2 = ST.lvH(Lk - 1, eb.x, eb.z); const ta = ST.lvH(Lk, ea.x, ea.z), tb = ST.lvH(Lk, eb.x, eb.z);
    if (Math.max(ta, tb) <= kt) { stats.culled++; return; }
    if (kt > -1e8) { ha = Math.max(ha, Math.min(ta - .05, kt - .5)); hb2 = Math.max(hb2, Math.min(tb - .05, kt - .5)); }
    const hi = lodHi(mx, mz), va = ptVerts(ea, Lk, ha, ta, hi), vb = ptVerts(eb, Lk, hb2, tb, hi);
    const sx = eb.x - ea.x, zParam = eb.z - ea.z, nx = ea.nx + eb.nx, nz = ea.nz + eb.nz, len = Math.hypot(sx, zParam); if (len < 1e-4) return;
    let A = va, B = vb; if (-zParam * nx + sx * nz < 0) { A = vb; B = va; }
    for (let i = 0; i < A.pp.length - 1; i++) { if (Math.abs(A.pp[i + 1][1] - A.pp[i][1]) + Math.abs(A.pp[i + 1][0] - A.pp[i][0]) < 1e-5 && Math.abs(B.pp[i + 1][1] - B.pp[i][1]) + Math.abs(B.pp[i + 1][0] - B.pp[i][0]) < 1e-5) continue;
      const a0 = A.ids[i], a1 = A.ids[i + 1], b0 = B.ids[i], b1 = B.ids[i + 1]; I.push(a0, b0, b1, a0, b1, a1); }
    stats.risers++; const nl = Math.hypot(nx, nz) || 1; risers.push({ x: mx, z: mz, nx: nx / nl, nz: nz / nl, hb: Math.max(ha, hb2), ht: Math.min(ta, tb), L: Lk, len });
  }
  const nodeKey = n => -(n + 1), keep = (cx, cz, k) => ST.lvH(k, cx, cz) > koTop(cx, cz);
  function tri(a, b, c, eab, ebc, eca) {
    const Ka = K[a], Kb = K[b], Kc = K[c], kmin = Math.min(Ka, Kb, Kc), kmax = Math.max(Ka, Kb, Kc);
    if (kmin === kmax) { if (kmin === 0) return; const [xa, za] = NXZ(a), [xb, zb] = NXZ(b), [xc, zc] = NXZ(c);
      if (!keep((xa + xb + xc) / 3, (za + zb + zc) / 3, kmin)) { stats.culled++; return; }
      I.push(treadV(nodeKey(a), xa, za, kmin), treadV(nodeKey(b), xb, zb, kmin), treadV(nodeKey(c), xc, zc, kmin)); stats.treads++; return; }
    const bnd = [], lv = {};
    const edge = (p, q, eid) => { bnd.push({ n: p, k: K[p] }); const kp = K[p], kq = K[q];
      if (kp < kq) for (let Lk = kp + 1; Lk <= kq; Lk++) { const e = ept(eid, p, q, Lk); bnd.push({ e, L: Lk }); (lv[Lk] = lv[Lk] || []).push(e); }
      else for (let Lk = kp; Lk > kq; Lk--) { const e = ept(eid, p, q, Lk); bnd.push({ e, L: Lk }); (lv[Lk] = lv[Lk] || []).push(e); } };
    edge(a, b, eab); edge(b, c, ebc); edge(c, a, eca);
    for (let k = Math.max(1, kmin); k <= kmax; k++) {
      const poly = []; for (const q of bnd) { if (q.n !== undefined) { if (q.k === k) poly.push(q); } else if (q.L === k || q.L === k + 1) poly.push(q); }
      if (poly.length < 3) continue;
      let cx = 0, cz = 0; const pos = poly.map(q => { const p = q.n !== undefined ? NXZ(q.n) : [q.e.x, q.e.z]; cx += p[0]; cz += p[1]; return p; }); cx /= poly.length; cz /= poly.length;
      if (!keep(cx, cz, k)) { stats.culled++; continue; }
      const id = poly.map((q, i) => q.n !== undefined ? treadV(nodeKey(q.n), pos[i][0], pos[i][1], k) : treadV((q.e.key * 2 + (q.L === k ? 1 : 0)) + 1e12, pos[i][0], pos[i][1], k));
      for (let i = 1; i < id.length - 1; i++) I.push(id[0], id[i], id[i + 1]); stats.treads++;
    }
    for (const Lk in lv) { const s = lv[Lk]; if (s.length === 2) riser(s[0], s[1], +Lk); }
  }
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const n00 = j * NX + i, n10 = n00 + 1, n01 = n00 + NX, n11 = n01 + 1, H0 = n00 * 3, V0 = n00 * 3 + 1, D0 = n00 * 3 + 2, H1 = n01 * 3, V1 = n10 * 3 + 1;
    if ((i + j) & 1) { tri(n00, n01, n11, V0, H1, D0); tri(n00, n11, n10, D0, V1, H0); } else { tri(n00, n01, n10, V0, D0, H0); tri(n10, n01, n11, D0, H1, V1); } }
  const cellOf = (arr, v) => { let lo = 0, hi = arr.length - 2; if (v <= arr[0]) return 0; if (v >= arr[hi + 1]) return hi; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; } return lo; };
  function bandAt(x, z) {
    if (x <= xs[0] || x >= xs[NX - 1] || z <= zs[0] || z >= zs[NZ - 1]) return 0;
    const i = cellOf(xs, x), j = cellOf(zs, z), u = clamp((x - xs[i]) / (xs[i + 1] - xs[i]), 0, 1), v = clamp((z - zs[j]) / (zs[j + 1] - zs[j]), 0, 1);
    const n00 = j * NX + i, n10 = n00 + 1, n01 = n00 + NX, n11 = n01 + 1;
    let t3, w; if ((i + j) & 1) { if (v >= u) { t3 = [n00, n01, n11]; w = [1 - v, v - u, u]; } else { t3 = [n00, n11, n10]; w = [1 - u, v, u - v]; } }
    else { if (u + v <= 1) { t3 = [n00, n01, n10]; w = [1 - u - v, v, u]; } else { t3 = [n10, n01, n11]; w = [1 - v, 1 - u, u + v - 1]; } }
    const kmin = Math.min(K[t3[0]], K[t3[1]], K[t3[2]]), kmax = Math.max(K[t3[0]], K[t3[1]], K[t3[2]]);
    let k = kmin; for (let Lk = kmin + 1; Lk <= kmax; Lk++) { const g = gv(t3[0], Lk) * w[0] + gv(t3[1], Lk) * w[1] + gv(t3[2], Lk) * w[2]; if (g >= 0) k = Lk; }
    return k;
  }
  const rockAt = (x, z) => { const k = bandAt(x, z); return k > 0 ? ST.lvH(k, x, z) : -1e9; };
  stats.grid = NX + '×' + NZ; stats.tris = I.length / 3; stats.verts = nv; stats.ms = Math.round(now() - T0);
  const geo = () => { const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(Sn, 1)); g.setIndex(I); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
  return { geo, risers, rockAt, bandAt, G: { xs, zs, NX, NZ, F, K }, stats };
}

// ── ROCK MATERIAL (alpine_massif: baked limestone, snow from aSnow) + uFill fill light (like M2FILL in alpine_valley: the north side of the mountain is shaded from both moon and sun) ───
function rockTex() { return memo('alpine_massif.rockTex', () => { const t = M.bake(512, (u, v) => {
    const big = M.pn(u, v, 3, 2.1), mid = M.pn(u, v, 8, 5.3), fine = M.pn(u, v, 24, 9.7), g = hash2(Math.floor(u * 512), Math.floor(v * 512));
    const lam = .5 + .5 * Math.sin((v * 20 + M.pn(u, v, 4, 3.3) * 2.4) * TAU), pit = sst(.7, .84, M.pn(u, v, 32, 7.1));
    const k = .92 + (big - .5) * .1 + (mid - .5) * .08 + (fine - .5) * .07 + (g - .5) * .035 - pit * .13 - sst(.85, 1, lam) * .025;
    const h = .5 + (big - .5) * .22 + (mid - .5) * .26 + (fine - .5) * .3 - pit * .36 + sst(.8, 1, lam) * .05;
    return [k * .99, k * .995, k, h]; }, { strength: 3.4 });
  for (const n of ['map', 'normalMap']) t[n].repeat.set(1 / 3, 1 / 3); return t; }); }
export function rockMat({ fill = null, key = 'alpine_peak2', env = 1.7, normal = .9 } = {}) { return memo(key + '.mat', () => {
  const rt = rockTex(), m = new THREE.MeshStandardMaterial({ map: rt.map, normalMap: rt.normalMap, vertexColors: true, roughness: .9, metalness: 0, envMapIntensity: env, normalScale: new THREE.Vector2(normal, normal) });
  const U = { uFill: fill || { value: 0 } };
  m.onBeforeCompile = sh => { sh.uniforms.uFill = U.uFill;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSnow;\nvarying float vSnow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = aSnow;');
    sh.fragmentShader = ('uniform float uFill;\n' + sh.fragmentShader).replace('#include <common>', '#include <common>\nvarying float vSnow;')
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n  vec4 sampledDiffuseColor = texture2D( map, vMapUv );\n  diffuseColor *= mix( sampledDiffuseColor, vec4( 1.0 ), vSnow * .85 );\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, .74, vSnow );')
      .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( 1.0 - .75 * vSnow );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uFill;'); };
  m.customProgramCacheKey = () => key + '.rock';
  m.userData.U = U; return m; }); }
// spire (like alpine_massif.spireGeo, darker stone): stack of rotated benches with grooves, snow on the ledges
export function spireGeo(x0, z0, yb, H, R0, seed, S = 1) {
  const R = rng(seed), NA = S > 1 ? 18 : 30, nfl = 4 + Math.floor(R() * 4), flPh = R() * TAU, flD = .13 + R() * .09, el = 1.12 + R() * .38, elA = R() * PI, twist = (R() - .5) * .9;
  const lob = [[2, .04 + R() * .06, R() * TAU], [3, .04 + R() * .07, R() * TAU], [5, R() * .05, R() * TAU]];
  const lean = [(R() - .5) * .2 * H, (R() - .5) * .2 * H], curl = (R() - .5) * .1 * H, cA = R() * TAU;
  const bumps = [[1.4 + R(), R() * TAU, .09 + R() * .08], [3.2 + R() * 2, R() * TAU, .05 + R() * .05]];
  const slabs = []; { let y = yb + (2.5 + R() * 3) * S, cr = 0, cx = 0, cz = 0; while (y < yb + H * .9) { cr += (R() - .5) * .5; cx += (R() - .5) * .4 * S; cz += (R() - .5) * .4 * S;
    slabs.push({ y, a: R() * TAU, s: .06 + R() * .11, rot: cr, dx: cx, dz: cz }); y += (2.6 + R() * 4.8) * S; } }
  const ys = []; for (let y = yb; y < yb + H - .6 * S; y += 1.5 * S) ys.push(y); for (const sl of slabs) ys.push(sl.y - .06 * S, sl.y + .2 * S); ys.sort((a, b) => a - b);
  const yy = ys.filter((y, i) => i === 0 || y - ys[i - 1] > .05 * S); yy.push(yb + H);
  const pos = [], col = [], uv = [], sn = [], idx = [], NR = yy.length, tone = .95 + R() * .12, base = mixc(ROCKD[Math.floor(R() * ROCKD.length)], lin('#8c97a8'), .3);
  for (let r = 0; r < NR; r++) { const y = yy[r], t = (y - yb) / H, tip = r === NR - 1;
    let rot = 0, ox = 0, oz = 0, seam = 0;
    for (const sl of slabs) { const k = sst(sl.y - .02 * S, sl.y + .2 * S, y); if (k > 0) { rot = sl.rot * k + rot * (1 - k); ox = sl.dx * k + ox * (1 - k); oz = sl.dz * k + oz * (1 - k); }
      seam = Math.max(seam, Math.exp(-(((y - sl.y + .22 * S) / (.28 * S)) ** 2))); }
    const taper = Math.pow(Math.max(0, 1 - Math.pow(t, 1.45)), .8) * (1 + bumps.reduce((acc, [f, ph, A]) => acc + A * Math.sin(TAU * f * t + ph), 0) * (1 - t * .6)), lt = Math.pow(t, 1.5);
    const cx = x0 + lean[0] * lt + Math.cos(cA) * curl * Math.sin(t * PI), cz = z0 + lean[1] * lt + Math.sin(cA) * curl * Math.sin(t * PI);
    for (let i = 0; i < NA; i++) { const a = i / NA * TAU;
      let st = 1; for (const sl of slabs) if (y > sl.y) st *= 1 - sl.s * sst(sl.y, sl.y + .2 * S, y) * (.15 + .85 * Math.max(0, Math.cos(a - sl.a)) ** 2);
      const ar = a + rot + twist * t, fl = sst(.15, 1, -Math.cos(nfl * (ar - flPh)));
      let rr = R0 * taper * st * (1 + lob.reduce((acc, [m, A, ph]) => acc + A * Math.cos(m * ar + ph), 0)) * (1 - flD * fl);
      rr *= 1 + .09 * (fbm(Math.cos(a) * 1.5 + seed, y / S * .06 + Math.sin(a) * 1.5, 3) - .5) * 2 + .04 * (fbm(Math.cos(a) * 4 + seed * .3, y / S * .25 + Math.sin(a) * 4, 2) - .5) * 2;
      const ex = Math.cos(a) * rr * el, ez = Math.sin(a) * rr, ca = Math.cos(elA), sa = Math.sin(elA);
      pos.push(tip ? cx + ox : cx + ox + ex * ca - ez * sa, y, tip ? cz + oz : cz + oz + ex * sa + ez * ca); uv.push(a * R0 * 1.6 / S, y * 1.6 / S);
      const k = tone * (.86 + .2 * fbm(a * 3 + seed, y / S * .03, 2)) * (1 - .3 * fl) * (1 - .3 * seam) * (.92 + .1 * t);
      col.push(base[0] * k, base[1] * k, base[2] * k); sn.push(0); }
  }
  for (let r = 0; r < NR - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = (r + 1) * NA + (i + 1) % NA, d = (r + 1) * NA + i; idx.push(a, c, b, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nr = g.attributes.normal, c2 = [];
  for (let i = 0; i < nr.count; i++) { const y = pos[i * 3 + 1]; sn[i] = sst(.48, .74, nr.getY(i)) * sst(yb + 2 * S, yb + 5 * S, y); c2.push(...mixc([col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], SNOW, sn[i])); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(sn, 1));
  return { geo: g, tip: V3(pos[(NR - 1) * NA * 3], yb + H, pos[(NR - 1) * NA * 3 + 2]) };
}
// spruce (like portal.spruceGeo): trunk, branch tiers with tips, snow on the tiers, height 1 (scaled per instance)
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
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeBoundingSphere(); return g; }
}
export function spruceGeo(seed, tiers, lobes, snowK) {
  const A = new Acc(), R = rng(seed), cN = [.02, .085, .035], cT = [.05, .16, .065], cU = [.01, .034, .018], cB = [.05, .035, .025];
  { const n = 7; for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2; A.quad([.024 * Math.cos(a0), 0, .024 * Math.sin(a0)], [.024 * Math.cos(a1), 0, .024 * Math.sin(a1)], [.012 * Math.cos(a1), .3, .012 * Math.sin(a1)], [.012 * Math.cos(a0), .3, .012 * Math.sin(a0)], [0, 0], [1, 0], [1, 1], [0, 1], cB, [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]); } }
  for (let t = 0; t < tiers; t++) { const f = t / tiers, yb = .12 + f * .8, rr = (.30 * Math.pow(1 - f, 1.0) + .03) * (.92 + R() * .16), hh = .09 + .07 * (1 - f), rot = R() * PI;
    const apex = [0, yb + hh, 0], M2 = lobes * 2, rim = [], in2 = [];
    for (let k = 0; k < M2; k++) { const a = k / M2 * PI * 2 + rot, tip = k % 2 === 0, r = rr * (tip ? 1 : .74) * (.9 + R() * .2); rim.push([Math.cos(a) * r, yb - (tip ? .045 : .015) * (.6 + rr * 3), Math.sin(a) * r]); in2.push([Math.cos(a) * r * .35, yb + .015, Math.sin(a) * r * .35]); }
    for (let k = 0; k < M2; k++) { const a = rim[k], b = rim[(k + 1) % M2], tipK = k % 2 === 0 ? 1 : 0;
      A.tri(apex, a, b, [0, 0], [1, 0], [0, 1], mixc(cN, cT, .3 + tipK * .4), [0, 1, 0]);
      A.quad(a, b, in2[(k + 1) % M2], in2[k], [0, 0], [1, 0], [1, 1], [0, 1], cU, [0, -1, 0]); }
    const sk = snowK * (.72 + R() * .12), sapex = [0, yb + hh + .004, 0];
    for (let k = 0; k < M2; k++) { const a = rim[k], b = rim[(k + 1) % M2], lift = (p, s) => [p[0] * s, apex[1] - (apex[1] - p[1]) * s + .006, p[2] * s];
      A.tri(sapex, lift(a, sk * (k % 2 ? .9 : 1)), lift(b, sk * (k % 2 ? 1 : .9)), [0, 0], [1, 0], [0, 1], SNOWC, [0, 1, 0]); } }
  { const y0 = .9, n = 6; for (let i = 0; i < n; i++) { const a0 = i / n * PI * 2, a1 = (i + 1) / n * PI * 2; A.tri([.035 * Math.cos(a0), y0, .035 * Math.sin(a0)], [.035 * Math.cos(a1), y0, .035 * Math.sin(a1)], [0, 1.0, 0], [0, 0], [1, 0], [.5, 1], i % 2 ? SNOWC : cT, [Math.cos(a0), .3, Math.sin(a0)]); } }
  return A.geo();
}

// ── MOUNTAIN FIELD: peak (cone with shoulders, buttresses and gullies), ridge south to the southern hills, western foothills; benches; outline and face as in v1 ───
export const CEN = [-66, 200];                     // summit
const angN = (th, f, s, o = 3) => fbm(Math.cos(th) * f + s, Math.sin(th) * f + s * 1.37, o);
const SHOULDERS = [                                // [x, z, height (mound units), radius]
  [-46, 150, 24, 17],                              // north shoulder above the hidden loop (cover, backdrop of the face)
  [-84, 152, 14, 15],                              // north-west buttress next to the face
  [-118, 196, 22, 24],                             // west shoulder (toward the foothills)
  [-30, 192, 12, 13],                              // east shoulder (stays < −14 above the corridor)
  [-86, 250, 18, 18],                              // south-west shoulder = start of the ridge
];
const GULLIES = [[-1.05, 4.5, 9, 30], [-2.2, 5, 10, 34], [.35, 4.5, 9, 28], [2.45, 5, 11, 30], [1.55, 4, 8, 32], [-.45, 4, 7, 26]];   // [angle (0 = +X, π/2 = south), half-width, depth, start r]
const TOPM = 100;
function mound(x, z) {
  const dx = x - CEN[0], dz = z - CEN[1], ax = dx > 0 ? dx * 1.42 : dx, r = Math.hypot(ax, dz < 0 ? dz * .8 : dz), th = Math.atan2(dz, dx);   // east steeper (corridor), north longer (toward the face)
  const S = 1.3 + .08 * Math.cos(th + .6) + .12 * (angN(th, 1.6, 31.3) - .5);
  const Rt = 10 + 5 * angN(th, 1.3, 24.1), tw = r * .007;
  const b1 = (angN(th + tw, 1.9, 22.7, 3) - .5) * 2, b2 = 1 - 2 * Math.abs((angN(th - tw * .7, 4.6, 28.9, 2) - .5) * 2);
  const re = r * (1 - .24 * b1 - .14 * b2);
  let h = TOPM - S * Math.max(0, re - Rt) + 7 * Math.max(0, 1 - (r / (Rt + 4)) ** 2) - 1.8 * Math.max(0, r - 64) * (dz > 0 ? 1 : .35);
  for (const [cx, cz, A, s] of SHOULDERS) h += A * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (s * s));
  for (const [ga, gw, gd, r0] of GULLIES) { let d = th - ga; d = Math.atan2(Math.sin(d), Math.cos(d)); h -= gd * Math.exp(-(((d * r) / gw) ** 2)) * sst(r0, r0 + 16, r); }
  return h + 6 * (fbm(x * .021 + 13.1, z * .021 + 17.7, 4) - .5) * 2 + 2.2 * (fbm(x * .06 + 11.3, z * .06 + 14.4, 3) - .5) * 2;
}
// ridges: polyline [x, z, ridge height], flanks ~1.2 / m; the south ridge drops to the southern hills (portal ground is 30–60 m there), western foothills
const RIDGES = [
  { pts: [[-80, 236, 74], [-90, 282, 66], [-100, 326, 62], [-112, 372, 60], [-124, 414, 58]], side: 1.15 },
  { pts: [[-124, 206, 58], [-160, 222, 52], [-196, 246, 50], [-226, 268, 46]], side: 1.25 },
];
function ridgeM(x, z) { let best = -1e9;
  for (const R of RIDGES) for (let i = 0; i < R.pts.length - 1; i++) { const [ax, az, ah] = R.pts[i], [bx, bz, bh] = R.pts[i + 1], ex = bx - ax, ez = bz - az;
    const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), d = Math.hypot(x - ax - ex * t, z - az - ez * t);
    best = Math.max(best, ah + (bh - ah) * t - R.side * d * (1 + .3 * (fbm(x * .05 + 3.7, z * .05 + 8.2, 2) - .5) * 2)); }
  return best + 3.5 * (fbm(x * .04 + 5.5, z * .04 + 2.2, 3) - .5) * 2; }
export function mound2(x, z) { return smax(mound(x, z), ridgeM(x, z), 7); }
// benches (like alpine_massif.bench): mound → field piecewise linear; walls WALLC × mound slope, benches slope BSL, widths from noise; benches rise and fall around the mountain
const NBN = 7, WALLC = 4.4, BSL = .05, MT = 100, FTOP = 98, WTOT = (MT - FTOP / WALLC) / (1 - BSL / WALLC), WALLM = (MT - WTOT) / (NBN + 1);
function bench(m, x, z) {
  const th = Math.atan2(z - CEN[1], x - CEN[0]);
  const raw = []; let sr = 0; for (let i = 0; i < NBN; i++) { const v = .22 + 1.25 * sst(.32, .68, fbm(x * .0085 + i * 5.3 + 40, z * .0085 + i * 2.9 + 40, 3)); raw.push(v); sr += v; }
  const sh = 6 * (angN(th, 1.3, 13.3, 2) - .5) * 2 / WALLC, mm = m + sh;
  let f = 0, pm = 0;
  for (let i = 0; i <= NBN; i++) {
    if (i === NBN) { const d = mm - pm, k = WALLM * .5; return f + WALLC * Math.min(d, k) + 1.1 * Math.max(0, d - k) - WALLC * sh; }
    if (mm <= pm + WALLM) return f + WALLC * (mm - pm) - WALLC * sh;
    f += WALLC * WALLM; pm += WALLM; const w = raw[i] / sr * WTOT;
    if (mm <= pm + w) return f + BSL * (mm - pm) - WALLC * sh;
    f += BSL * w; pm += w;
  }
}
// field: benches from the mound, then the v1 outline at the face, the express corridor, the ridge end; nothing in front of the face, below the block top in its footprint (alpine_valley builds the block)
function field(x, z) {
  let f = bench(mound2(x, z), x, z), cw = 0;
  if (z < 158) { const w = sst(140, 158, z); f *= w + (1 - w) * sst(1.04, .985, eV1(x, z)); }                       // at the face: v1 outline
  f *= sst(-12.5, -18.5, x);                                                                        // express corridor (|x| < 12) and the lower track stay clear
  f *= sst(436, 408, z) * sst(-252, -228, x);                                                     // end of the ridge and foothills (they sink into the portal ground)
  const bx = sst(MT2.bx0 + 2, MT2.bx0 + 8, x) * sst(MT2.bx1 - 1, MT2.bx1 - 4, x);
  if (bx > 0 && z < MT2.zF + .3) f *= 1 - bx * sst(MT2.zF + .3, MT2.zF - .5, z);                    // nothing in front of the face
  if (inBlock(x, z, -.4)) { f = Math.min(f, MT2.bTop - 4); cw = 1; }                               // under the face block (hidden)
  if (inBlock(x, z, 3)) cw = Math.max(cw, .5);                                                     // no fissures beside the block
  return [f, cw];
}

// track axis as a polyline: plan distance; points beyond the first and last point (flat ends) = far
function polyDist(pts) {
  const sg = []; let b0 = 1e9, b1 = 1e9, b2 = -1e9, b3 = -1e9;
  for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], ex = bx - ax, ez = bz - az; sg.push([ax, az, ex, ez, ex * ex + ez * ez || 1e-9]);
    b0 = Math.min(b0, ax, bx); b1 = Math.min(b1, az, bz); b2 = Math.max(b2, ax, bx); b3 = Math.max(b3, az, bz); }
  const nL = sg.length - 1;
  return (x, z) => { if (x < b0 - 15 || x > b2 + 15 || z < b1 - 15 || z > b3 + 15) return 1e9;
    let best = 1e9, cap = false;
    for (let i = 0; i <= nL; i++) { const [ax, az, ex, ez, L2] = sg[i], t0 = ((x - ax) * ex + (z - az) * ez) / L2, t = clamp(t0, 0, 1), d = Math.hypot(x - ax - ex * t, z - az - ez * t);
      if (d < best) { best = d; cap = (i === 0 && t0 < 0) || (i === nL && t0 > 1); } }
    return cap ? 1e9 : best; };                                                                                   // nearest is the end point = past the end (flat end)
}
// named cameras (world coordinates [x, y, z, tx, ty, tz, fov]) in the valley world, with the valley light (alpine_valley setLight) and shadow window; the first four are the sheet views
export const VIEWS = [
  { name: 'northWest', light: 'day', u: .5, sh: { cx: -60, cy: 30, cz: 200, half: 160, dist: 520 }, c: [-300, 170, 40, -75, 40, 240, 50] },
  { name: 'face', light: 'day', u: .5, sh: 'mtn2', c: [-30, 16, 62, -40, 16, 135, 52] },
  { name: 'upperPortal', light: 'day', u: .5, sh: { cx: -160, cy: 15, cz: 170, half: 60, dist: 260 }, c: [-150, 30, 136, -167, 15, 181, 50] },
  { name: 'viaduct', light: 'moon', sh: 'mtn2', c: [-40, 36, 62, -118, 10, 128, 50], moon: [.75, .08] },
  { name: 'fromPortal', light: 'moon', sh: 'mtn2', c: [8.2, 12.7, -7, -34.01, 11.68, 107.58, 54], moon: [.8, .07] },
];
// ── BUILD ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const T0 = performance.now(), g = new THREE.Group(); g.name = 'alpine_peak2'; ctx.scene.add(g);
  const mats = o.mats || o.W?.mats; if (!mats) throw new Error('alpine_peak2: pass o.W (the portal world) or o.mats (its materials)');
  const groundY = o.groundY || (() => 0), ST = strata(1, { lift: .1 }), stats = {};
  const rockCol = (k, x, z) => { const t = ST.tone[k], ci = Math.floor(t * ROCK.length) % ROCK.length; let c = mulc(ROCKD[ci], .66); if (ST.warm[k] || t < .16) c = mixc(c, mulc(PAL.OCHRE[k % 4], .6), .42);   // darker stone, warm bands as in v1
    return mulc(c, 1.08 * (.9 + .2 * ((t * 7.31) % 1)) * (.88 + .24 * fbm(x * .07 + k * 1.3, z * .07 - k * .7, 3))); };
  const KO = o.keepOut ? { d: polyDist(o.keepOut.pts), r: o.keepOut.r ?? 4.9 } : null;
  const PW = (o.portals || []).map(q => { const l = Math.hypot(q.out[0], q.out[1]) || 1, ox = q.out[0] / l, oz = q.out[1] / l; return { x: q.p[0], y: q.p[1], z: q.p[2], ox, oz, tx: -oz, tz: ox, w: q.w ?? 20, h: q.h ?? 13, d: q.d ?? 11 }; });
  const fieldX = (x, z) => { let [f, cw] = field(x, z);
    for (const P of PW) { const dx = x - P.x, dz = z - P.z, la = Math.abs(dx * P.tx + dz * P.tz), ld = -(dx * P.ox + dz * P.oz);    // ld > 0 = behind the face (into the hill)
      if (la > P.w / 2 + 45 || ld < -30 || ld > P.d + 50) continue;
      const wrap = P.y + P.h + 4.5 - .85 * Math.max(0, la - P.w / 2 - 1.2) - .5 * Math.max(0, ld - P.d - 1.5) - 2.2 * Math.max(0, -ld - 1.5);
      f = smax(f, wrap, 3);
      if (la <= P.w / 2 + .4 && ld >= -.8 && ld <= P.d + .5) { f = Math.min(f, P.y + P.h - 2.8); cw = 1; }                // in the block footprint, below its top (hidden)
      else if (la <= P.w / 2 + 1.6 && ld < -.8 && ld > -14) { f = Math.min(f, -1); cw = 1; } }                            // nothing in front of the portal face
    if (KO) { const d = KO.d(x, z); if (d < KO.r + 3) { f = Math.min(f, 40 * (d - KO.r)); if (d < KO.r + 1.5) cw = 1; } }   // track axis: vertical cut ≥ r
    return [f, cw]; };
  const xs = axisV(-252, -12, [[-186, -14, 1.05]]), zs = axisV(112, 436, [[114, 292, 1.05]]);
  const TR = terrace({ xs, zs, field: fieldX, ST, rockCol, cen: CEN, lodHi: (x, z) => z < 250 && x > -140 });
  stats.terrain = TR.stats;
  const heightAt = (x, z) => { const y = TR.rockAt(x, z); return y > -1e8 ? y : -2.5; };
  const mat = rockMat({ fill: o.fill || null, env: 1.1 });
  { const rock = new THREE.Mesh(TR.geo(), mat); rock.name = 'alpine_peak2.rock'; rock.castShadow = false; rock.receiveShadow = true; rock.frustumCulled = false; g.add(rock); }
  // ── summit and spire crown ──
  const Gd = TR.G; let sx = CEN[0], zParam = CEN[1], sf = -1e9;
  for (let j = 0; j < Gd.NZ; j++) for (let i = 0; i < Gd.NX; i++) { const x = Gd.xs[i], z = Gd.zs[j]; if (Math.hypot(x - CEN[0], z - CEN[1]) > 24) continue; const f = Gd.F[j * Gd.NX + i]; if (f > sf) { sf = f; sx = x; zParam = z; } }
  const SP = [[0, 0, 15.5, 6.6], [-8, 5, 13, 5.2], [8, -4, 14, 5.6], [3, 11, 10, 4.2], [-6, -9, 11, 4.4], [13, 7, 7.5, 3.3], [-13, -1, 8.5, 3.5], [7, -13, 6.5, 2.9], [-14, 10, 6, 2.7]];
  const spires = []; let top = null;
  { const gs = []; SP.forEach(([dx, dz, H, R0], i) => { const x = sx + dx, z = zParam + dz; let hmin = 1e9; for (let a = 0; a < 8; a++) hmin = Math.min(hmin, heightAt(x + Math.cos(a * PI / 4) * R0 * .8, z + Math.sin(a * PI / 4) * R0 * .8));
      const h0 = heightAt(x, z), yb = Math.max(Math.min(hmin, h0 - 4), h0 - 12) - 1, s = spireGeo(x, z, yb, H + 3.5, R0 * .84, 3900 + i * 37); gs.push(s.geo); spires.push({ x, z, yb, H: H + 3.5, tip: s.tip }); if (!top || s.tip.y > top.y) top = s.tip; });
    const sm = new THREE.Mesh(M.G.merge(gs), mat); sm.name = 'alpine_peak2.spires'; sm.castShadow = false; sm.receiveShadow = true; g.add(sm); }
  // ── spruces on the benches (same tree as the portal forest), not on the ridge above the corridor and not near the face ──
  let nT = 0;
  if (o.trees !== false) { const geos = [spruceGeo(1, 9, 6, .82), spruceGeo(2, 8, 5, .9), spruceGeo(3, 10, 6, .74)], R = rng(7462), lists = geos.map(() => []), off = [...Array(7)].map((_, k) => k ? [Math.cos(k / 6 * TAU) * 1.7, Math.sin(k / 6 * TAU) * 1.7] : [0, 0]);
    for (let z = 116; z < 430; z += 2.2) for (let x = -248; x < -16; x += 2.2) { const xx = x + (R() - .5) * 2, zz = z + (R() - .5) * 2, cl = fbm(xx * .03 + 15.5, zz * .03 + 11.7, 3), pr = R();
      if (pr > .07 + sst(.42, .62, cl) * .8) continue; if (inBlock(xx, zz, 6)) continue;
      const k = TR.bandAt(xx, zz); if (k < 2) continue; if (off.some(([ox, oz]) => TR.bandAt(xx + ox, zz + oz) !== k)) continue;
      const y = ST.lvH(k, xx, zz); if (y < 4 || y > 88 || y < groundY(xx, zz) + 1.5) continue;
      if (spires.some(s => Math.hypot(s.x - xx, s.z - zz) < 9)) continue;
      const H = 5 + R() * 6.5 * (1 - sst(30, 70, y) * .5), w = H * (.5 + R() * .12);
      lists[Math.floor(R() * lists.length)].push(new THREE.Matrix4().compose(V3(xx, y - .2, zz), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), R() * TAU), V3(w, H, w))); }
    lists.forEach((l, i) => { if (!l.length) return; const m = new THREE.InstancedMesh(geos[i], mats.tree, l.length), c = new THREE.Color(); l.forEach((mm, j) => { m.setMatrixAt(j, mm); m.setColorAt(j, c.setScalar(.85 + R() * .3)); });
      m.name = 'alpine_peak2.trees' + i; m.castShadow = false; m.receiveShadow = true; g.add(m); nT += l.length; }); }
  // ── cover check of the hidden loop: rock (or the face block) above the vault on the axis and ±3.5 m to the sides ──
  const P2 = path2v1(); let coverMin = 1e9, coverAt = null;
  for (let s = 0; s <= P2.SL2; s += .5) { const q = P2.path(s), nx = -Math.sin(q.h), nz = Math.cos(q.h);
    for (const off2 of [0, -3.5, 3.5]) { const x = q.p.x + nx * off2, z = q.p.z + nz * off2; if (z < MT2.zF + .3) continue; const h = inBlock(x, z) ? MT2.bTop - 1.6 : Math.max(heightAt(x, z), -2.5), c = h - (q.p.y + CROWN);
      if (c < coverMin) { coverMin = c; coverAt = [s, x, z].map(v => +v.toFixed(1)); } } }
  // ── rock clearance check from the track axis (keepOut): smallest distance where rock sticks out above the ground (groundY) ──
  let clr = null; if (KO) { const P = o.keepOut.pts; clr = 1e9;
    for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let u = 0; u < 1; u += .25) { const cx = ax + (bx - ax) * u, cz = az + (bz - az) * u;
        for (const sd of [-1, 1]) for (let dd = 0; dd <= 6; dd += .05) { const x = cx + nx * dd * sd, z = cz + nz * dd * sd; if (heightAt(x, z) > groundY(x, z) + .05) { if (dd < clr) clr = dd; break; } } } }
    clr = +clr.toFixed(2); }
  // ── API ──
  const inside = (x, z, margin = 0) => { if (TR.bandAt(x, z) > 0) return true; if (margin <= 0) return false;
    for (let a = 0; a < 8; a++) if (TR.bandAt(x + Math.cos(a * PI / 4) * margin, z + Math.sin(a * PI / 4) * margin) > 0) return true; return false; };
  const bbM = [1e9, 1e9, -1e9, -1e9]; for (let j = 0; j < Gd.NZ; j++) for (let i = 0; i < Gd.NX; i++) { if (Gd.K[j * Gd.NX + i] < 1) continue; const x = Gd.xs[i], z = Gd.zs[j]; bbM[0] = Math.min(bbM[0], x); bbM[1] = Math.min(bbM[1], z); bbM[2] = Math.max(bbM[2], x); bbM[3] = Math.max(bbM[3], z); }
  const xray = { box: new THREE.Box3(V3(bbM[0] - 2, -5, Math.min(100, bbM[1] - 2)), V3(Math.max(20, bbM[2] + 2), (top?.y ?? 110) + 3, bbM[3] + 2)), face: { p: V3(-35, 0, MT2.zF), n: V3(0, 0, -1) } };
  Object.assign(stats, { bbox: bbM.map(v => +v.toFixed(1)), summitField: +sf.toFixed(1), top: top ? [top.x, top.y, top.z].map(v => +v.toFixed(1)) : null, trees: nT,
    check: { coverMin: +coverMin.toFixed(2), coverAt, ok: coverMin >= 3, keepOutMin: clr }, tris: TR.stats.tris, ms: Math.round(performance.now() - T0) });
  console.log('alpine_peak2', JSON.stringify({ cover: stats.check, summit: stats.summitField, top: stats.top, bbox: stats.bbox, trees: nT, tris: stats.tris, ms: stats.ms }));
  return { group: g, heightAt, inside, xray, top, center: V3(CEN[0], 0, CEN[1]), path2: P2.path, SL2: P2.SL2, spires, mat, stats, cams: Object.fromEntries(VIEWS.map(v => [v.name, v.c])) };
}
export async function demo(ctx) { return (await import('./alpine_peak2_demo.js')).demo(ctx); }
