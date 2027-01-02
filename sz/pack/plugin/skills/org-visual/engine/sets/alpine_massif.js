// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_massif.js: natural massif and cliff. A layer on top of sets/portal.js (that file is not edited).
// Technique: TERRACED HEIGHT FIELD. A continuous field F(x, z) is cut by layer levels B_k + V_k(x, z) + W(x, z) (cliff 0.5–3 m, massif 0.8–6.5 m): band = flat step with snow,
// level = vertical step with a profile (undercut, rounded chipped edge, snow cornice, thin muted ochre vein), icicles under the larger ledges.
// Field: inside the T1 outline of portal, a cliff up to ≈ 21 m (vertical face 80–90° = steep ramp with offset: Voronoi columns and fissures), behind it the massif (cone, shoulders, buttresses, gullies,
// benches of varying width); outside T1, shelves at 7.7 under the ledge and the upper portal niche (pier face up to 7.98 under the parapet), elsewhere the valley. The portal fronts and tunnels (from portal)
// are cut out, behind the ladder the face is flush at z = −11.99 (brackets, lamp plate), walls above the shelf start at 7.55 (below the niche floor and the ledge snow).
// Meshing: marching triangles on a 1.1 m grid (growing to 4 m outward) + a fine 0.37 m patch near the hook cameras with matching borders (no seams).
// Crown: 10 spires + 8 small ones (stack of rotated benches with grooves, snow on the ledges). Shafts: 7 stone mouths on the massif walls, W.vents[i].p and .n rewritten IN PLACE (s is kept).
// portal: hides the towers, tiers and T1 (portal.massif.*), the T1 cap (portal.cap), T1 icicles, spires and old shafts; portals, ledge, ladder, tracks, forest and lamps stay.
// Own material (baked limestone map and normal map), portal spruces on the lower steps, scree below the walls.
//   const MS = await (await import('./alpine_massif.js')).build(ctx, { W })   (right after the portal build; build(ctx) alone builds the portal first; legacy build(ctx, W) works)
//     → { group, W, heightAt(x, z), bandAt(x, z), crownTop, spires, vents, hidden, stats, CEN, cams }   cams = VIEWS by name: wide, crown, ladder, drone, lowPortal, alongMassif, face, foot
// Exterior, fixed placement in the portal world's coordinates (massif centre CEN = (−13, −100), crown top ≈ 100 m). Light: the portal's moonlit night (W.state({ shadow }) with the VIEWS' sh,
//   pack state moon, sky world/sky.js); it also works with the valley's dawn and day (sets/alpine_valley.js setLight). Life: the portal's lamps, ladder, tracks; add alpine_valley for the valley.
// Metres, Y up. Fully deterministic (seeded rng / noise), no Math.random or Date.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { rng, fbm, vnoise, hash2, sst, memo } = M;
const PI = Math.PI, TAU = PI * 2;
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ── dimensions ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export const CEN = [-13, -100];          // massif and crown centre (under the moon in view 2)
const T1TOP = 21.3;                      // top of the front wall (cliff around the portals, own rock; portal T1 = 21)
const SHELFY = 7.7, SHELF_TOP = 7.98;    // shelves under the ledge and the upper portal niche: field 7.7 (hidden under the gravel, snow and portal floor), face top 7.98
const HID = 21.5;                        // no shafts or scree on the cliff face (only on the massif above it)
const W_OUT = 2.95, LADDER_Z = -11.99;   // portal: ledge pier face from the track axis; face behind the ladder (brackets and lamp plate at z ≈ −12)
// palette: blue-grey limestone, occasional beige bench, thin muted ochre veins, white snow with a blue tint
const ROCK = ['#9aa1aa', '#a8adb4', '#8e959f', '#b4b7bb', '#a0a6ae', '#878f99', '#aeb0b2', '#959ca6', '#97a2b2', '#8b98ab'].map(lin);
const WARM = lin('#b3a796'), OCHRE = ['#c2a26c', '#b39261', '#cbab76', '#a98a5c'].map(lin), SNOW = lin('#eef3fb');

// ── LAYERS: levels B_k (0 = ground, no geometry). Cliff (up to 24 m): benches 0.4–3 m, massif: 0.8–6.5 m; ochre vein on about every third, never two in a row ───
const LV = (() => { const R = rng(74071), B = [-1.6], och = [0], tone = [0], warm = [0];
  let y = .4 + R() * .4, since = 2;
  while (y < 230) { B.push(y); const o = since >= 2 && R() < .38; och.push(o ? 1 : 0); since = o ? 0 : since + 1; tone.push(R()); warm.push(R() < .15 ? 1 : 0);
    const q = R(); y += y < 24 ? (q < .2 ? .5 + R() * .4 : q < .7 ? 1.0 + R() * 1.0 : 2.0 + R() * 1.2) : (q < .15 ? .8 + R() * .6 : q < .58 ? 2.0 + R() * 1.8 : 4.0 + R() * 2.5); }
  B.push(1e5); och.push(0); tone.push(0); warm.push(0);
  const A = B.map((b, k) => k === 0 || k === B.length - 1 ? 0 : .3 * Math.min(b - B[k - 1], B[k + 1] - b));   // level wave amplitude (nesting stays guaranteed)
  return { B, och, tone, warm, A, n: B.length }; })();
const Vk = (k, x, z) => LV.A[k] ? LV.A[k] * (vnoise(x * .03 + k * 17.31, z * .03 + k * 7.77) - .5) * 2 : 0;
// layer tilt and waviness (same tilt as the portal benches)
const Wst = (x, z) => -.021 * x + .011 * z + .42 * Math.sin(x * .041 + z * .017 + 1.3) + .24 * Math.sin(x * .113 - z * .062 + .4) + .9 * (fbm(x * .012 + 9.1, z * .012 + 3.3, 2) - .5) * 2;
const lvH = (k, x, z) => LV.B[k] + Vk(k, x, z) + Wst(x, z);         // height of step (band) k at a point

// ── T1 OUTLINE from portal (front wall, upper portal niche, ledge) ───────────────────────────────────────────────────────
// Chain: rounded left corner (−50, −24) → (−38, −12) → face z = −12 → (−6.6, −12) → left jamb of the upper portal Cc → inner ledge wall (W.plan + W.ledge.inner)
// past the end of the ledge. T1 polygon = chain + left wall x = −50 + back edge z = −165. Shelves (niche + ledge): front edge = face (−6.6 … xB) + pier face
// (2.95 m right of the axis) up to the end of the ledge, back edge = chain. Signed distance rasters: 0.5 m everywhere, 0.2 m near the hook cameras.
let OUT = null;
function sdRaster(segs, poly, bb, st, R, far) {
  const [x0, x1, z0, z1] = bb, NX = Math.round((x1 - x0) / st) + 1, NZ = Math.round((z1 - z0) / st) + 1, D = new Float32Array(NX * NZ).fill(R);
  for (const [ax, az, bx, bz] of segs) { const ux = bx - ax, uz = bz - az, ll = ux * ux + uz * uz || 1;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R - x0) / st)), i1 = Math.min(NX - 1, Math.ceil((Math.max(ax, bx) + R - x0) / st));
    const j0 = Math.max(0, Math.floor((Math.min(az, bz) - R - z0) / st)), j1 = Math.min(NZ - 1, Math.ceil((Math.max(az, bz) + R - z0) / st));
    for (let j = j0; j <= j1; j++) { const z = z0 + j * st; for (let i = i0; i <= i1; i++) { const x = x0 + i * st, t = clamp(((x - ax) * ux + (z - az) * uz) / ll, 0, 1), d = Math.hypot(x - ax - ux * t, z - az - uz * t), n = j * NX + i; if (d < D[n]) D[n] = d; } } }
  for (let j = 0; j < NZ; j++) { const z = z0 + j * st, xs = [];
    for (let k = 0, m = poly.length - 1; k < poly.length; m = k++) { const a = poly[k], b = poly[m]; if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b);
    for (let i = 0; i < NX; i++) { const x = x0 + i * st; let c = 0; for (const q of xs) if (q < x) c++; const n = j * NX + i, v = D[n] >= R - 1e-3 ? far : D[n]; D[n] = c & 1 ? v : -v; } }
  return { x0, z0, st, NX, NZ, D };
}
function sdAt(r, x, z) { const fx = (x - r.x0) / r.st, fz = (z - r.z0) / r.st; if (fx < 0 || fz < 0 || fx > r.NX - 1.001 || fz > r.NZ - 1.001) return null;
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, n = j * r.NX + i, D = r.D;
  return (D[n] * (1 - u) + D[n + 1] * u) * (1 - v) + (D[n + r.NX] * (1 - u) + D[n + r.NX + 1] * u) * v; }
const segsOf = pts => { const o = []; for (let k = 0; k < pts.length - 1; k++) o.push([pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]]); return o; };
export function makeOutline(W) {
  const D2R = PI / 180, chain = [], inner = [], pier = [];
  for (let k = 0; k <= 12; k++) { const a = PI - k / 12 * PI / 2; chain.push([-38 + 12 * Math.cos(a), -24 + 12 * Math.sin(a)]); }
  chain.push([-6.6, -12]);
  let Cc, xB = 7.55, mouth = [1.5, -19.2], mdir = [Math.sin(40 * D2R), Math.cos(40 * D2R)];
  if (W?.plan && W.SL > 0 && W.ledge?.inner) {
    const P = W.plan, mo = P(W.SL), th = 40 * D2R; mouth = [mo.x, mo.z]; Cc = [mo.x - 4.9 * Math.cos(th), mo.z + 4.9 * Math.sin(th)];
    const sB = W.ledge.sB ?? W.SL + 8; xB = W.ledge.xB ?? xB;
    if (W.portals?.upper?.dir) { const d = W.portals.upper.dir, l = Math.hypot(d.x, d.z) || 1; mdir = [d.x / l, d.z / l]; }
    let sEnd = null;
    for (let s = W.SL; s < W.SL + 700; s += (s < W.SL + 60 ? .5 : 1)) { const q = P(s), w = W.ledge.inner(s), pt = [q.x + Math.sin(q.h) * w, q.z - Math.cos(q.h) * w]; inner.push([...pt, s]); if (sEnd === null && q.z <= -160) sEnd = s; if (pt[1] < -172) break; }
    sEnd = sEnd ?? W.SL + 300;
    for (let s = sB; s <= sEnd + 1e-6; s += (s < sB + 60 ? .5 : 1)) { const q = P(s); pier.push([q.x - Math.sin(q.h) * W_OUT, q.z + Math.cos(q.h) * W_OUT, s]); }
    OUT = { sEnd };
  } else {                                           // fallback without a world (tests): mouth (1.5, −19.2), arc R 30 → ledge z = −8.5, corner R 34 around (64, −42.5), side x = 98
    Cc = [-2.25, -16.05]; const ca = [24.48, -38.5];
    for (let k = 0; k <= 40; k++) { const a = (140 - k * 1.25) * D2R, rr = 25.5 + k / 40; inner.push([ca[0] + rr * Math.cos(a), ca[1] + rr * Math.sin(a)]); }
    for (let x = 25; x <= 64; x += 1) inner.push([x, -12]);
    for (let k = 1; k <= 48; k++) { const a = (90 - k * 1.875) * D2R; inner.push([64 + 30.5 * Math.cos(a), -42.5 + 30.5 * Math.sin(a)]); }
    for (let z = -43; z >= -173; z -= 1) inner.push([94.5, z]);
    for (let k = 0; k <= 30; k++) { const a = (122 - k * 1.07) * D2R; pier.push([ca[0] + 32.95 * Math.cos(a), ca[1] + 32.95 * Math.sin(a)]); }
    for (let x = 25; x <= 64; x += 1) pier.push([x, -5.55]);
    for (let k = 1; k <= 48; k++) { const a = (90 - k * 1.875) * D2R; pier.push([64 + 36.95 * Math.cos(a), -42.5 + 36.95 * Math.sin(a)]); }
    for (let z = -43; z >= -160; z -= 1) pier.push([100.95, z]);
    OUT = { sEnd: null };
  }
  chain.push(Cc, ...inner.map(p => [p[0], p[1]]));
  // T1 polygon and its boundary (including the left wall and back edge)
  const cIn = chain.filter(p => p[1] > -165), last = cIn[cIn.length - 1], t1poly = [[-50, -165], ...cIn, [last[0], -165]];
  const t1segs = [...segsOf(chain.filter(p => p[1] > -168)), [-50, -24, -50, -165], [last[0], -165, -50, -165]];
  // shelves: front edge (face under the niche + pier face) and polygon (back along the chain)
  const front = [[-6.6, -12], [xB, -12], ...pier.map(p => [p[0], p[1]])];
  const innerTo = inner.filter(p => p.length < 3 || p[2] <= (OUT.sEnd ?? 1e9) + 1e-6).map(p => [p[0], p[1]]);
  // shelf back edge pushed 4 m into T1 (the T1 face may be recessed by the offset; no trench may form between the shelf and the face)
  const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const back = [Cc, ...innerTo], backOff = back.map((p, i) => { const a = back[Math.max(0, i - 1)], b = back[Math.min(back.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
    let nx = -tz / l, nz = tx / l; if (!inPoly(t1poly, p[0] + nx * .6, p[1] + nz * .6)) { nx = -nx; nz = -nz; } return [p[0] + nx * 4, p[1] + nz * 4]; });
  const shpoly = [...front, ...backOff.slice().reverse()];
  const BBc = [-64, 112, -188, 4], BBf = [-15, 33, -27, 0];
  Object.assign(OUT, { chain, t1poly, front, shpoly, xB, mouth, mdir, Cc,
    fr: sdRaster(segsOf(chain), t1poly, BBc, .5, 26, 60),
    t1: sdRaster(t1segs, t1poly, BBc, .5, 12, 30), t1f: sdRaster(t1segs, t1poly, BBf, .2, 6, 15),
    sh: sdRaster(segsOf(front), shpoly, BBc, .5, 12, 30), shf: sdRaster(segsOf(front), shpoly, BBf, .2, 6, 15) });
  // portal fronts (from portal), nothing may be built inside: footprint in the portal's local axes + top
  const lo = W?.portals?.lower?.p ? [W.portals.lower.p.x, W.portals.lower.p.z] : [0, -12];
  const LA = [1, 0], LZ = [0, 1], UA = [mdir[1], -mdir[0]];
  OUT.ko = [{ o: lo, ax: LA, az: LZ, x0: -4.75, x1: 4.75, z0: -.55, z1: 1.25, y1: 9.7 }, { o: lo, ax: LA, az: LZ, x0: -3.5, x1: 3.5, z0: -11, z1: -.5, y1: 7.6 },
    { o: mouth, ax: UA, az: mdir, x0: -4.75, x1: 4.35, z0: -.55, z1: 1.25, y1: 17.75 }, { o: mouth, ax: UA, az: mdir, x0: -3.5, x1: 3.5, z0: -11, z1: -.5, y1: 15.6 }];
  OUT.ladder = { x0: 5.15, x1: Math.max(7.4, xB + .1) };
  return OUT;
}
const outFar = (x, z) => x > -50 && x < 94.5 && z < -12 && z > -165 ? 1 : -1;
export function dfr(x, z) { if (!OUT) makeOutline(null); return sdAt(OUT.fr, x, z) ?? outFar(x, z) * 60; }
function dT1(x, z) { if (!OUT) makeOutline(null); return sdAt(OUT.t1f, x, z) ?? sdAt(OUT.t1, x, z) ?? outFar(x, z) * 30; }
function dSh(x, z) { if (!OUT) makeOutline(null); return sdAt(OUT.shf, x, z) ?? sdAt(OUT.sh, x, z) ?? -30; }
const inT1 = (x, z) => dT1(x, z) > 0;
function koNear(x, z) { let w = 0; for (const k of OUT.ko) { const dx = x - k.o[0], dz = z - k.o[1], lx = dx * k.ax[0] + dz * k.ax[1], lz = dx * k.az[0] + dz * k.az[1];
  w = Math.max(w, sst(k.x0 - 1.8, k.x0 - .6, lx) * sst(k.x1 + 1.8, k.x1 + .6, lx) * sst(-4.5, -3, lz) * sst(3, 2, lz)); } return w; }   // at the portal front: face without offset
function koTop(x, z) { let y = -1e9; for (const k of OUT.ko) { const dx = x - k.o[0], dz = z - k.o[1], lx = dx * k.ax[0] + dz * k.ax[1], lz = dx * k.az[0] + dz * k.az[1];
  if (lx > k.x0 && lx < k.x1 && lz > k.z0 && lz < k.z1) y = Math.max(y, k.y1); } return y; }
// flat face without bumps: behind the ladder and lamp (brackets), by the lower portal wing
function flatZ(x, z) { const L = OUT.ladder, dz = sst(1.4, .7, Math.abs(z + 12));
  return Math.max(sst(L.x0 - .35, L.x0, x) * sst(L.x1 + .35, L.x1, x) * dz, sst(-6.7, -6.3, x) * sst(-4.4, -4.8, x) * dz * .85); }
const inLadder = (x, z) => x > OUT.ladder.x0 - .05 && x < OUT.ladder.x1 + .05 && Math.abs(z + 12) < .75;

// ── MASSIF FIELD ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const angN = (th, f, s, o = 3) => fbm(Math.cos(th) * f + s, Math.sin(th) * f + s * 1.37, o);   // smooth periodic function of the angle
const SHOULDERS = [                                   // [x, z, height, radius]
  [-6, -34, 7, 24],                                   // front shoulder (gentle)
  [-74, -84, 22, 32],                                 // left shoulder
  [50, -66, 15, 26],                                  // right shoulder above the ledge
  [-36, -46, 9, 15],                                  // left buttress at the front
  [78, -168, 42, 34],                                 // rear right shoulder (covers the rear T1 corner and the ledge end)
  [-88, -176, 26, 36],                                // rear left
  [8, -182, 20, 42],                                  // back
];
const GULLIES = [                                     // [angle (0 = +X, π/2 = front), half-width m, depth m of height, start r]
  [1.98, 5.5, 15, 34], [1.2, 4.5, 12, 40], [2.62, 6.5, 16, 30], [.5, 5, 13, 36], [3.3, 6, 14, 34], [-.4, 6, 12, 40],
];
function mound(x, z) {
  const dx = x - CEN[0], dz = z - CEN[1], r = Math.hypot(dx, dz), th = Math.atan2(dz, dx);
  const S = 1.24 + .08 * Math.cos(th) + .12 * Math.sin(th) + .14 * (angN(th, 1.6, 11.3) - .5);
  const Rt = 14 + 6 * angN(th, 1.3, 4.1), tw = r * .007;
  const b1 = (angN(th + tw, 1.9, 2.7, 3) - .5) * 2;                                  // large lobes (shoulders)
  const b2 = 1 - 2 * Math.abs((angN(th - tw * .7, 4.6, 8.9, 2) - .5) * 2);           // sharp buttresses (ridges along the fall line)
  const re = r * (1 - .22 * b1 - .1 * b2);
  let h = 106 - S * Math.max(0, re - Rt) + 8 * Math.max(0, 1 - (r / (Rt + 4)) ** 2);
  for (const [cx, cz, A, s] of SHOULDERS) h += A * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (s * s));
  for (const [ga, gw, gd, r0] of GULLIES) { let d = th - ga; d = Math.atan2(Math.sin(d), Math.cos(d)); h -= gd * Math.exp(-(((d * r) / gw) ** 2)) * sst(r0, r0 + 16, r); }
  h += 7 * (fbm(x * .021 + 3.1, z * .021 + 7.7, 4) - .5) * 2 + 2.4 * (fbm(x * .06 + 1.3, z * .06 + 4.4, 3) - .5) * 2;
  return h;
}
// benches: M → F piecewise linear. Walls everywhere have slope WALLC × cone slope (≈ 80°), benches (slope .05) get the rest of the width; their sum is fixed,
// noise sets the split between benches (a narrow ledge here, a wide terrace there) and bench heights shift slightly with the angle around the mountain (not rings).
const NBN = 6, WALLC = 4.4, BSL = .05, MT = 114, FT = 112, WTOT = (MT - FT / WALLC) / (1 - BSL / WALLC), WALLM = (MT - WTOT) / (NBN + 1);
function bench(m, x, z) {
  const th = Math.atan2(z - CEN[1], x - CEN[0]);
  const raw = []; let sr = 0; for (let i = 0; i < NBN; i++) { const v = .22 + 1.25 * sst(.32, .68, fbm(x * .0085 + i * 5.3, z * .0085 + i * 2.9, 3)); raw.push(v); sr += v; }
  const bw = 3 * (angN(th, 1.0, 3.3, 2) - .5) * 2, sh = bw / WALLC, mm = m + sh;            // angular shift only: benches rise slightly around the mountain (no basins)
  let f = 0, pm = 0;
  for (let i = 0; i <= NBN; i++) {
    if (i === NBN) { const d = mm - pm, k = WALLM * .5; return f + WALLC * Math.min(d, k) + 1.1 * Math.max(0, d - k) - WALLC * sh; }   // summit: a shorter wall, then a snow dome
    if (mm <= pm + WALLM) return f + WALLC * (mm - pm) - WALLC * sh;
    f += WALLC * WALLM; pm += WALLM; const w = raw[i] / sr * WTOT;
    if (mm <= pm + w) return f + BSL * (mm - pm) - WALLC * sh;
    f += BSL * w; pm += w;
  }
}
const cover = (x, z) => 24 * sst(-160, -164, z) * sst(-176, -170, z) * sst(-58, -54, x) * sst(100, 96, x);   // the T1 back edge (z = −165) must lie under the massif
// Voronoi fissures (plan view): e = F2 − F1 (0 on a cell border) → a notch in all stacked layers = a vertical fissure between columns
function crack(x, z, S = 7.5) {
  const X = x / S, Z = z / S, xi = Math.floor(X), zi = Math.floor(Z); let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = xi + i, cz = zi + j, px = cx + .12 + .76 * hash2(cx * 1.7, cz * 3.1), pz = cz + .12 + .76 * hash2(cx * 5.3 + 11, cz * .7 + 3), d = Math.hypot(X - px, Z - pz);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(cx + .5, cz + 9.5); } else if (d < d2) d2 = d; }
  const e = (d2 - d1) * S; return { e, depth: .7 + .9 * id };
}
// offset of vertical faces (cliff, ledge pier, niche walls): columns, fissures, slight waviness; + = recessed into the rock
function faceOff(x, z) {
  const c1 = crack(x + 3.3, z - 1.7, 4.4), c2 = crack(x - 21.1, z + 5.9, 1.8);
  return 1.05 * c1.depth * (1 - sst(0, .7, c1.e)) + .42 * (1 - sst(0, 2.3, c1.e)) + .28 * c2.depth * (1 - sst(0, .3, c2.e)) + .3 * (fbm(x * .12 + 3.1, z * .12 + 8.2, 3) - .5) * 2;
}
let PB = null;                                         // fine patch near the hook cameras (set by terrain)
const fineW = (x, z) => PB ? sst(PB.x0, PB.x0 + 2.5, x) * sst(PB.x1, PB.x1 - 2.5, x) * sst(PB.z0, PB.z0 + 2.5, z) * sst(PB.z1, PB.z1 - 2.5, z) : 0;
// whole field: inside T1 the cliff top (and the massif past a setback), outside T1 shelves / valley / massif flanks; vertical faces = steep ramps of width w (0.5 m near the cameras)
const FO = { f: 0, cw: 0, sh: 0, amp: 0 };
function field(x, z) {
  const fw = fineW(x, z), w = 1.7 - 1.2 * fw, off = faceOff(x, z) * (1 - flatZ(x, z)) * (1 - koNear(x, z));
  const Dt = dT1(x, z), Ds = dSh(x, z), Dfr = dfr(x, z), Fm = bench(mound(x, z), x, z);
  const tIn = sst(-w / 2, w / 2, Dt - off), tSh = sst(-w / 2, w / 2, Ds - off);
  const set = Math.max(2.6 + 5.4 * fbm(x * .045 + 2.2, z * .045 + 8.1, 3), 5.2 * sst(15, 11, Math.abs(x - 1.5)));
  let Fin = T1TOP + .45 * (fbm(x * .07 + 1.9, z * .07 + 6.2, 2) - .5) * 2;
  if (Dfr > set) Fin = Math.max(Fin, Math.min(Fm, 20.4 + 3.1 * (Dfr - set)));
  const wl = sst(-46, -54, x), wb = sst(-161, -167, z);
  const Fout = Math.min(Fm, -4 * (1 - wl) + (1.9 * (-14.5 - z) + 3 * (fbm(x * .05 + 4.4, z * .05 + 1.1, 2) - .5) * 2) * wl + 1e3 * wb);
  const Fmid = Fout + (SHELFY - Fout) * tSh;
  let f = Fmid + (Fin - Fmid) * tIn; const cv = cover(x, z); if (cv > 0) f = Math.max(f, cv);
  const ad = Math.abs(Dt - off), as = Math.abs(Ds - off);
  FO.f = f; FO.cw = Math.max(1 - sst(w * .5, w * .5 + 2.5, ad), (1 - sst(w * .5, w * .5 + 2.5, as)) * (1 - tIn)); FO.sh = tSh * (1 - tIn); FO.amp = Dfr > set + 2 ? 2.3 : .7;
  return FO;
}

// ── GRID: 1 m step in the camera band, growing to 4 m outward; a fine 0.25 m patch near the hook cameras with matching borders ─────────
function axis(a0, a1, f0, f1, h, g = 1.1, hmax = 4) {
  const o = []; for (let v = f0; v <= f1 + 1e-9; v += h) o.push(+v.toFixed(4));
  for (let v = f0, s = h; v > a0; ) { s = Math.min(hmax, s * g); v -= s; o.unshift(v); }
  for (let v = o[o.length - 1], s = h; v < a1; ) { s = Math.min(hmax, s * g); v += s; o.push(v); }
  return o;
}
const refine = (a, i0, i1, m) => { const o = []; for (let i = i0; i < i1; i++) for (let k = 0; k < m; k++) o.push(a[i] + (a[i + 1] - a[i]) * k / m); o.push(a[i1]); return o; };
function makeGrid(xs, zs, conf) {
  const NX = xs.length, NZ = zs.length, N = NX * NZ;
  const F = new Float32Array(N), CW = new Float32Array(N), SHW = new Float32Array(N), AMP = new Float32Array(N), G = new Float32Array(N), lam = new Float32Array(N), K = new Int16Array(N), GX = new Float32Array(N), GZ = new Float32Array(N);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i, r = field(xs[i], zs[j]); F[n] = r.f; CW[n] = r.cw; SHW[n] = r.sh; AMP[n] = r.amp; }
  const grad = (A, i, j) => { const i0 = Math.max(0, i - 1), i1 = Math.min(NX - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NZ - 1, j + 1);
    return [(A[j * NX + i1] - A[j * NX + i0]) / (xs[i1] - xs[i0]), (A[j1 * NX + i] - A[j0 * NX + i]) / (zs[j1] - zs[j0])]; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const g = grad(F, i, j); G[j * NX + i] = Math.hypot(g[0], g[1]); }
  // fissures and bumps only on the massif (cliff faces have their own offset), not on the shelf
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i, x = xs[i], z = zs[j], g = G[n], cw = CW[n];
    let f = F[n];
    if (g > .7 && f > 1 && cw < .02 && SHW[n] < .01) { const c = crack(x, z, 8.5), c2 = crack(x + 37.1, z - 11.3, 3.4), w = sst(.9, 2.4, g) * (1 - cw), gg = Math.min(g, 7), cwid = .9 + .6 * fbm(x * .07 + 2, z * .07 + 5, 2);
      f -= gg * w * (c.depth * 1.6 * (1 - sst(0, cwid, c.e)) + .7 * (1 - sst(0, 3.4, c.e)) + .4 * c2.depth * (1 - sst(0, .55, c2.e)));
      f -= gg * w * .4 * (fbm(x * .16 + 7.7, z * .16 + 3.1, 2) - .5) * 2; }
    if (g < .75 && f > 1 && SHW[n] < .01 && cw < .02) f += (1 - sst(.25, .75, g)) * AMP[n] * (1 - cw) * (fbm(x * .085 + 4.4, z * .085 + 9.1, 3) - .48) * 2;   // benches: hummocks and small steps
    const cv = cover(x, z); F[n] = cv > 0 ? Math.max(f, cv) : f; }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i, x = xs[i], z = zs[j], l = F[n] - Wst(x, z); lam[n] = l;
    let lo = 0, hi = LV.n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (LV.B[m] <= l) lo = m; else hi = m - 1; }
    let k = lo; if (k + 1 < LV.n - 1 && l >= LV.B[k + 1] + Vk(k + 1, x, z)) k++; else if (k > 0 && l < LV.B[k] + Vk(k, x, z)) k--; K[n] = Math.max(0, k); }
  const gcache = new Map(), bnd = new Map();
  const gv = (n, k) => { const b = bnd.get(n); if (b) { const M2 = conf.main, a0 = M2.gv(b[0], k); return a0 + (M2.gv(b[1], k) - a0) * b[2]; }
    const key = n * 256 + k; let v = gcache.get(key); if (v === undefined) { v = lam[n] - LV.B[k] - Vk(k, xs[n % NX], zs[(n / NX) | 0]); gcache.set(key, v); } return v; };
  if (conf) {                                          // patch border = linear between main grid nodes (contours meet exactly)
    const M2 = conf.main, m = conf.m;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { if (i > 0 && i < NX - 1 && j > 0 && j < NZ - 1) continue; const n = j * NX + i;
      const ci = conf.I0 + i / m, cj = conf.J0 + j / m, ia = Math.floor(ci + 1e-9), ja = Math.floor(cj + 1e-9), fi = ci - ia, fj = cj - ja;
      let a, b, t; if (fi > 1e-6) { a = ja * M2.NX + ia; b = a + 1; t = fi; } else if (fj > 1e-6) { a = ja * M2.NX + ia; b = a + M2.NX; t = fj; } else { a = b = ja * M2.NX + ia; t = 0; }
      bnd.set(n, [a, b, t]); lam[n] = M2.lam[a] + (M2.lam[b] - M2.lam[a]) * t; GX[n] = M2.GX[a] + (M2.GX[b] - M2.GX[a]) * t; GZ[n] = M2.GZ[a] + (M2.GZ[b] - M2.GZ[a]) * t;
      const k0 = Math.min(M2.K[a], M2.K[b]), k1 = Math.max(M2.K[a], M2.K[b]); let k = k0; for (let L = k0 + 1; L <= k1; L++) if (gv(n, L) >= 0) k = L; K[n] = k; } }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const n = j * NX + i; if (bnd.has(n)) continue; const g = grad(lam, i, j); GX[n] = g[0]; GZ[n] = g[1]; }
  return { xs, zs, NX, NZ, K, GX, GZ, lam, gv, NXZ: n => [xs[n % NX], zs[(n / NX) | 0]] };
}

// ── TERRAIN: field → bands → steps (snow) and levels (vertical steps with a profile), icicles under the larger ledges ───────────
export function terrain(o = {}) {
  const now = () => globalThis.performance?.now?.() ?? 0, T0 = now();
  if (!OUT) makeOutline(null);
  const step = o.step ?? 1.1, MF = o.m ?? 3;
  const xs = axis(-152, 118, -74, 97, step), zs = axis(-252, 4, -106, -3, step);
  const near = (a, v) => { let b = 0; for (let i = 1; i < a.length; i++) if (Math.abs(a[i] - v) < Math.abs(a[b] - v)) b = i; return b; };
  const I0 = near(xs, -12), I1 = near(xs, 30), J0 = near(zs, -20.5), J1 = near(zs, -3);
  PB = { x0: xs[I0], x1: xs[I1], z0: zs[J0], z1: zs[J1] };
  const G1 = makeGrid(xs, zs, null), G2 = makeGrid(refine(xs, I0, I1, MF), refine(zs, J0, J1, MF), { main: G1, I0, J0, m: MF });
  const inPatch = (x, z) => x > PB.x0 && x < PB.x1 && z > PB.z0 && z < PB.z1;

  // output (indexed): position, normal, colour, uv, snow; icicles separate
  const P = [], Nn = [], Cc = [], U = [], Sn = [], I = [], IP = [], IN = [];
  let nv = 0; const vert = (x, y, z, nx, ny, nz, c, u, v, s) => { P.push(x, y, z); Nn.push(nx, ny, nz); Cc.push(c[0], c[1], c[2]); U.push(u, v); Sn.push(s); return nv++; };
  const snowCol = (x, z) => { const k = .955 + .05 * (fbm(x * .09 + 1.1, z * .09 + 2.2, 2) - .5) * 2; return mulc(SNOW, k); };
  const risers = [], stats = { treads: 0, risers: 0, culled: 0, icicles: 0 };
  const rockCol = (k, x, z) => { const t = LV.tone[k]; let c = ROCK[Math.floor(t * ROCK.length) % ROCK.length]; if (LV.warm[k]) c = mixc(c, WARM, .45);
    return mulc(c, 1.08 * (.9 + .2 * ((t * 7.31) % 1)) * (.88 + .24 * fbm(x * .07 + k * 1.3, z * .07 - k * .7, 3))); };
  const ochreAmt = (k, x, z) => LV.och[k] ? sst(.34, .52, fbm(x * .045 + k * 3.1, z * .045 + k * 1.7, 3)) : 0;
  const lodHi = (x, z) => z > -64 && x > -62 && x < (z > -16 ? 46 : 60);
  // top step of the shelf: the pier face and the cliff under the niche reach below the parapet and the portal floor (7.98)
  const shelfTop = (x, z, L, ht) => ht < SHELF_TOP && ht > SHELF_TOP - 3.6 && lvH(L + 1, x, z) > SHELFY + .02 && Math.abs(dSh(x, z)) < 1.6 && dT1(x, z) < -.6;
  // level profile at point e: [o (out), y, colour, snow]; bottom hb, top ht. The point count is fixed per (level, LOD) so neighbouring segments share vertices.
  const shelfBack = (x, z) => dSh(x, z) - faceOff(x, z) * (1 - flatZ(x, z)) * (1 - koNear(x, z)) > 1.2;     // point is on the back wall of the shelf (not on the pier face)
  function profile(e, L, hb0, ht0, hi) {
    const x = e.x, z = e.z, kf = 1 - .7 * flatZ(x, z), ht = shelfTop(x, z, L, ht0) ? SHELF_TOP : ht0, hb = hb0 < 7.55 && ht > 7.6 && shelfBack(x, z) ? 7.55 : hb0, h = Math.max(.05, ht - hb);
    const rc = rockCol(L, x, z), ck = crack(x, z, 8.5), ck2 = crack(x + 3.3, z - 1.7, 4.4), fz = flatZ(x, z), open = (.7 + .3 * sst(.1, 1.7, ck.e)) * (.82 + .18 * sst(.04, .7, ck2.e)) * (1 - .38 * fz * (1 - sst(.03, .32, ck2.e))), rk = mulc(rc, open);
    const nU = fbm(x * .11 + L * 2.1, z * .11 + 7, 2), nL = fbm(x * .09 + 3, z * .09 + L * 1.9, 2), nE = vnoise(x * .2 + L, z * .2);
    const chip = sst(.6, .76, vnoise(x * 2.1 + L * 5.1, z * 2.1 - L * 2.7)) * kf;                         // chipped edge (chunks ~0.5 m)
    const sAmt = .55 + .45 * sst(.3, .55, fbm(x * .06 + L * .37, z * .06 + 1.3, 3)) * (1 - chip * .7);   // snow cornice on every bench
    const lip = (.03 + .15 * nL) * Math.min(1, h / .8) * (1 - chip * 1.3) * kf;
    if (!hi) return { pp: [[0, hb, mulc(rk, .62), 0], [lip, ht - Math.min(.3, h * .3), mixc(mulc(rk, 1.0), SNOW, .3 * sAmt), .25 * sAmt], [0, ht, SNOW, 1]], lip, ov: 0, r: .1 };
    const deep = sst(.62, .8, nU), u = (.03 + .12 * nU + .38 * deep) * Math.min(1, h / 1.6) * kf, r = Math.min(.2, .12 * h + .04), em = (nE - .5) * .12 * Math.min(1, h / 1.2) * kf;
    const y3 = hb + .5 * h, yTop = ht - r * 1.45;
    const bo = (vnoise(x * .08 + L * 3.3, z * .08 - L * 1.1) - .5) * 2, body = (bo < 0 ? bo * .6 : bo * .22) * kf;   // bench alternately recessed or protruding
    const pts = [[0, hb, mulc(rk, .66), 0], [body - u, hb, mulc(rk, body - u < -.25 ? .54 : .66), 0], [em + body - u * .3, y3, mulc(rk, .9 + body * .2), 0]];
    if (LV.och[L]) {                                  // thin muted ochre vein below the edge (sharp edges = doubled points), broken up by noise
      const oa = ochreAmt(L, x, z) * .72 * sst(.5, 1.0, h), bw = clamp(.07 + .05 * h, .07, .2), y1 = Math.max(y3 + .02, yTop - .05), y0 = Math.max(y3 + .01, y1 - bw);
      const oc = mixc(rk, mulc(OCHRE[L % OCHRE.length], .88 + .16 * nE), oa), om = (em - u * .3) * .5 + lip * .35;
      pts.push([om, y0, mulc(rk, .95), 0], [om, y0, oc, 0], [lip * .7, y1, oc, 0], [lip * .7, y1, mulc(rk, 1.0), 0]);
    }
    pts.push([lip * .7, Math.max(yTop, pts[pts.length - 1][1]), mulc(rk, 1.0), 0], [lip, ht - r * .7, mixc(mulc(rk, 1.07), SNOW, .5 * sAmt), .45 * sAmt], [0, ht, SNOW, 1]);
    return { pp: pts, lip, ov: lip - Math.min(0, body - u), r };
  }
  function norm2(pp) { return pp.map((q, i) => { if (i === pp.length - 1 || i === 0) return [0, 1];
    let a = i - 1, b = i + 1; while (a > 0 && Math.hypot(pp[a][0] - q[0], pp[a][1] - q[1]) < 1e-5) a--; while (b < pp.length - 1 && Math.hypot(pp[b][0] - q[0], pp[b][1] - q[1]) < 1e-5) b++;
    const to = pp[b][0] - pp[a][0], ty = pp[b][1] - pp[a][1], l = Math.hypot(to, ty) || 1; return [ty / l, -to / l]; }); }
  // icicle: five-sided cone under the ledge
  function icicle(x, y, z, l, rad, tilt) { const ax = x + tilt, az = z + tilt * .6, ay = y - l;
    for (let k = 0; k < 5; k++) { const a0 = k / 5 * TAU, a1 = (k + 1) / 5 * TAU, p0 = [x + rad * Math.cos(a0), y, z + rad * Math.sin(a0)], p1 = [x + rad * Math.cos(a1), y, z + rad * Math.sin(a1)], am = (a0 + a1) / 2;
      IP.push(...p0, ax, ay, az, ...p1); const nx = Math.cos(am), nz = Math.sin(am); IN.push(nx, .15, nz, nx * .3, -.9, nz * .3, nx, .15, nz); } stats.icicles++; }

  function emit(Gd, skip) {
    const { xs: gx, zs: gz, NX, NZ, K, GX, GZ, gv, NXZ } = Gd, epc = new Map(), vmap = new Map(), pcache = new Map();
    const treadV = (key, x, z, k) => { let id = vmap.get(key); if (id === undefined) { const y = lvH(k, x, z); id = vert(x, y, z, 0, 1, 0, snowCol(x, z), x * 1.6, z * 1.6, 1); vmap.set(key, id); } return id; };
    const ept = (eid, p, q, L) => { const key = eid * 256 + L; let e = epc.get(key); if (e) return e;
      const a = Math.min(p, q), b = Math.max(p, q), ga = gv(a, L), gb = gv(b, L), t = clamp(ga / (ga - gb), 0, 1), A = NXZ(a), Bq = NXZ(b);
      let x = A[0] + (Bq[0] - A[0]) * t, z = A[1] + (Bq[1] - A[1]) * t;
      let gxx = GX[a] + (GX[b] - GX[a]) * t, gzz = GZ[a] + (GZ[b] - GZ[a]) * t, gl = Math.hypot(gxx, gzz);
      if (gl < 1e-4) { gxx = gb - ga; gzz = 0; gl = Math.abs(gxx) || 1; }
      let nx = -gxx / gl, nz = -gzz / gl;
      if (inLadder(x, z) && LV.B[L] < SHELFY + 1.5) { z = LADDER_Z; nx = 0; nz = 1; }                       // flat vertical face behind the ladder
      e = { x, z, nx, nz, key }; epc.set(key, e); return e; };
    function ptVerts(e, L, hb, ht, hi) {
      const key = e.key * 2 + (hi ? 1 : 0); let c = pcache.get(key); if (c) return c;
      const pr = profile(e, L, hb, ht, hi), pp = pr.pp, n2 = norm2(pp), th = Math.atan2(e.z - CEN[1], e.x - CEN[0]), rr = Math.hypot(e.x - CEN[0], e.z - CEN[1]), uu = th * Math.sqrt(60 * Math.max(rr, 8));
      c = { pp, lip: pr.lip, ov: pr.ov, r: pr.r, ids: pp.map((q, i) => vert(e.x + e.nx * q[0], q[1], e.z + e.nz * q[0], e.nx * n2[i][0], n2[i][1], e.nz * n2[i][0], q[2], (uu + q[0]) * 1.6, q[1] * 1.6, q[3])) };
      pcache.set(key, c); return c;
    }
    function riser(ea, eb, L) {
      const mx = (ea.x + eb.x) / 2, mz = (ea.z + eb.z) / 2;
      const ha = lvH(L - 1, ea.x, ea.z), ta = lvH(L, ea.x, ea.z), hb2 = lvH(L - 1, eb.x, eb.z), tb = lvH(L, eb.x, eb.z);
      if (Math.max(ta, tb) <= koTop(mx, mz) || (Math.max(ta, tb) <= 7.6 && shelfBack(mx, mz))) { stats.culled++; return; }   // behind the portal front, below the niche floor
      const hi = lodHi(mx, mz), va = ptVerts(ea, L, ha, ta, hi), vb = ptVerts(eb, L, hb2, tb, hi);
      const sx = eb.x - ea.x, zParam = eb.z - ea.z, nx = ea.nx + eb.nx, nz = ea.nz + eb.nz, len = Math.hypot(sx, zParam);
      let A = va, B = vb; if (-zParam * nx + sx * nz < 0) { A = vb; B = va; }          // geometric normal pointing out of the rock
      for (let i = 0; i < A.pp.length - 1; i++) { if (Math.abs(A.pp[i + 1][1] - A.pp[i][1]) + Math.abs(A.pp[i + 1][0] - A.pp[i][0]) < 1e-5 && Math.abs(B.pp[i + 1][1] - B.pp[i][1]) + Math.abs(B.pp[i + 1][0] - B.pp[i][0]) < 1e-5) continue;
        if (len < 1e-4) continue; const a0 = A.ids[i], a1 = A.ids[i + 1], b0 = B.ids[i], b1 = B.ids[i + 1]; I.push(a0, b0, b1, a0, b1, a1); }
      stats.risers++;
      const nl = Math.hypot(nx, nz) || 1, h = Math.min(ta, tb) - Math.max(ha, hb2);
      if (hi) risers.push({ x: mx, z: mz, nx: nx / nl, nz: nz / nl, hb: Math.max(ha, hb2), ht: Math.min(ta, tb), L, len });
      // icicles under the larger ledges (near the hook cameras)
      const ov = (va.ov + vb.ov) / 2;
      if (hi && ov > .17 && h > .55 && fineW(mx, mz) > .5 && !inLadder(mx, mz) && koTop(mx, mz) < 0 && flatZ(mx, mz) < .2) {
        const n = Math.max(1, Math.round(len / .2)), pIc = sst(.2, .45, ov) * .55;
        for (let k = 0; k < n; k++) { const hs = hash2(mx * 13.1 + k * 7.7, mz * 9.3 + L * 3.1); if (hs > pIc) continue;
          const t = clamp((k + .5) / n + (hash2(k * 3.3 + L, mx * 2.1) - .5) * .5 / n, 0, 1), px = ea.x + sx * t, pz = ea.z + zParam * t, enx = ea.nx + (eb.nx - ea.nx) * t, enz = ea.nz + (eb.nz - ea.nz) * t;
          const lipT = va.lip + (vb.lip - va.lip) * t, rT = va.r + (vb.r - va.r) * t, y0 = ta + (tb - ta) * t - rT * .7 - .015, hs2 = hash2(px * 5.7, pz * 4.1 + L);
          const l = (.06 + .5 * hs2 * hs2) * sst(.15, .45, ov) * Math.min(1, h / 1.1) + .04;
          icicle(px + enx * lipT * .8, y0, pz + enz * lipT * .8, l, .014 + l * .055, (hash2(px, pz) - .5) * .03); } }
    }
    const nodeKey = n => -(n + 1);
    function tri(a, b, c, eab, ebc, eca) {
      const Ka = K[a], Kb = K[b], Kc = K[c], kmin = Math.min(Ka, Kb, Kc), kmax = Math.max(Ka, Kb, Kc);
      const keep = (cx, cz, k) => { const y = lvH(k, cx, cz); if (y <= koTop(cx, cz)) return false; if (y < 8.3 && dSh(cx, cz) > .7 && dT1(cx, cz) < -.7) return false; return true; };   // behind the portal; inside of the shelf (covered by portal)
      if (kmin === kmax) { if (kmin === 0) return; const [xa, za] = NXZ(a), [xb, zb] = NXZ(b), [xc, zc] = NXZ(c);
        if (!keep((xa + xb + xc) / 3, (za + zb + zc) / 3, kmin)) { stats.culled++; return; }
        I.push(treadV(nodeKey(a), xa, za, kmin), treadV(nodeKey(b), xb, zb, kmin), treadV(nodeKey(c), xc, zc, kmin)); stats.treads++; return; }
      const bnd = [], lv = {};
      const edge = (p, q, eid) => { bnd.push({ n: p, k: K[p] }); const kp = K[p], kq = K[q];
        if (kp < kq) for (let L = kp + 1; L <= kq; L++) { const e = ept(eid, p, q, L); bnd.push({ e, L }); (lv[L] = lv[L] || []).push(e); }
        else for (let L = kp; L > kq; L--) { const e = ept(eid, p, q, L); bnd.push({ e, L }); (lv[L] = lv[L] || []).push(e); } };
      edge(a, b, eab); edge(b, c, ebc); edge(c, a, eca);
      for (let k = Math.max(1, kmin); k <= kmax; k++) {
        const poly = []; for (const q of bnd) { if (q.n !== undefined) { if (q.k === k) poly.push(q); } else if (q.L === k || q.L === k + 1) poly.push(q); }
        if (poly.length < 3) continue;
        let cx = 0, cz = 0; const pos = poly.map(q => { const p = q.n !== undefined ? NXZ(q.n) : [q.e.x, q.e.z]; cx += p[0]; cz += p[1]; return p; }); cx /= poly.length; cz /= poly.length;
        if (!keep(cx, cz, k)) { stats.culled++; continue; }
        const id = poly.map((q, i) => q.n !== undefined ? treadV(nodeKey(q.n), pos[i][0], pos[i][1], k) : treadV((q.e.key * 2 + (q.L === k ? 1 : 0)) + 1e12, pos[i][0], pos[i][1], k));
        for (let i = 1; i < id.length - 1; i++) I.push(id[0], id[i], id[i + 1]); stats.treads++;
      }
      for (const L in lv) { const s = lv[L]; if (s.length === 2) riser(s[0], s[1], +L); }
    }
    for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { if (skip && skip(i, j)) continue;
      const n00 = j * NX + i, n10 = n00 + 1, n01 = n00 + NX, n11 = n01 + 1, H0 = n00 * 3, V0 = n00 * 3 + 1, D0 = n00 * 3 + 2, H1 = n01 * 3, V1 = n10 * 3 + 1;
      if ((i + j) & 1) { tri(n00, n01, n11, V0, H1, D0); tri(n00, n11, n10, D0, V1, H0); }
      else { tri(n00, n01, n10, V0, D0, H0); tri(n10, n01, n11, D0, H1, V1); } }
  }
  emit(G1, (i, j) => i >= I0 && i < I1 && j >= J0 && j < J1); stats.mainTris = I.length / 3;
  emit(G2, null); stats.patchTris = I.length / 3 - stats.mainTris;
  // band and surface height at a point (linear within the grid triangle, like the mesh)
  const cellOf = (arr, v) => { let lo = 0, hi = arr.length - 2; if (v <= arr[0]) return 0; if (v >= arr[hi + 1]) return hi; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; } return lo; };
  function bandAt(x, z) {
    const Gd = inPatch(x, z) ? G2 : G1, { xs: gx, zs: gz, NX, K, gv } = Gd;
    const i = cellOf(gx, x), j = cellOf(gz, z), u = clamp((x - gx[i]) / (gx[i + 1] - gx[i]), 0, 1), v = clamp((z - gz[j]) / (gz[j + 1] - gz[j]), 0, 1);
    const n00 = j * NX + i, n10 = n00 + 1, n01 = n00 + NX, n11 = n01 + 1;
    let tri3, w; if ((i + j) & 1) { if (v >= u) { tri3 = [n00, n01, n11]; w = [1 - v, v - u, u]; } else { tri3 = [n00, n11, n10]; w = [1 - u, v, u - v]; } }
    else { if (u + v <= 1) { tri3 = [n00, n01, n10]; w = [1 - u - v, v, u]; } else { tri3 = [n10, n01, n11]; w = [1 - v, 1 - u, u + v - 1]; } }
    const kmin = Math.min(K[tri3[0]], K[tri3[1]], K[tri3[2]]), kmax = Math.max(K[tri3[0]], K[tri3[1]], K[tri3[2]]);
    let k = kmin; for (let L = kmin + 1; L <= kmax; L++) { const g = gv(tri3[0], L) * w[0] + gv(tri3[1], L) * w[1] + gv(tri3[2], L) * w[2]; if (g >= 0) k = L; }
    return k;
  }
  function heightAt(x, z) { const k = bandAt(x, z); return k > 0 ? lvH(k, x, z) : 0; }
  stats.grid = G1.NX + '×' + G1.NZ + ' + ' + G2.NX + '×' + G2.NZ; stats.tris = I.length / 3; stats.iceTris = IP.length / 9; stats.verts = nv; stats.levels = LV.n; stats.ms = Math.round(now() - T0);
  return { P, Nn, Cc, U, Sn, I, IP, IN, risers, heightAt, bandAt, lvH, stats, PB };
}

// ── CROWN SPIRES ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// bench stack: each bench has its own slightly rotated and shifted cross-section (lobes + vertical grooves), the radius shrinks irregularly with height to a sharp tip;
// at bench borders a narrow ledge on one side only (snow), a dark joint below it. Noise displaces the surface so the spire does not look lathe-turned.
export const SPIRES = [                                // [dx, dz from CEN, height, base radius]; last 8 = small spires at the feet
  [0, -3, 62, 11.5], [-11, 3, 50, 9.4], [10, 1, 54, 9.8], [-21, 9, 34, 7.6], [20, 8, 38, 8.0], [-7, 13, 28, 7.0], [8, 15, 25, 6.4], [3, -16, 44, 8.8], [-15, -11, 40, 8.4], [16, -12, 31, 7.4],
  [-25, 0, 18, 4.6], [25, -2, 15, 4.2], [-2, 19, 14, 4.4], [14, 18, 12, 3.8], [-17, 17, 16, 4.4], [-9, -20, 20, 5.0], [21, -15, 17, 4.6], [-24, -9, 22, 5.2],
];
function spireGeo(x0, z0, yb, H, R0, seed) {
  const R = rng(seed), NA = 34, nfl = 4 + Math.floor(R() * 4), flPh = R() * TAU, flD = .13 + R() * .09, el = 1.12 + R() * .38, elA = R() * PI, twist = (R() - .5) * .9;
  const lob = [[2, .04 + R() * .06, R() * TAU], [3, .04 + R() * .07, R() * TAU], [5, R() * .05, R() * TAU]];
  const lean = [(R() - .5) * .2 * H, (R() - .5) * .2 * H], curl = (R() - .5) * .1 * H, cA = R() * TAU;
  const bumps = [[1.4 + R(), R() * TAU, .09 + R() * .08], [3.2 + R() * 2, R() * TAU, .05 + R() * .05]];
  const slabs = []; { let y = yb + 2.5 + R() * 3, cr = 0, cx = 0, cz = 0; while (y < yb + H * .9) { cr += (R() - .5) * .5; cx += (R() - .5) * .4; cz += (R() - .5) * .4;
    slabs.push({ y, a: R() * TAU, s: .06 + R() * .11, rot: cr, dx: cx, dz: cz }); y += 2.6 + R() * 4.8; } }
  const ys = []; for (let y = yb; y < yb + H - .6; y += 1.5) ys.push(y); for (const sl of slabs) ys.push(sl.y - .06, sl.y + .2); ys.sort((a, b) => a - b);
  const yy = ys.filter((y, i) => i === 0 || y - ys[i - 1] > .05); yy.push(yb + H);
  const pos = [], col = [], uv = [], sn = [], idx = [], NR = yy.length, tone = .95 + R() * .12, base = mixc(ROCK[Math.floor(R() * ROCK.length)], lin('#a9b3c4'), .3);
  for (let r = 0; r < NR; r++) { const y = yy[r], t = (y - yb) / H, tip = r === NR - 1;
    let rot = 0, ox = 0, oz = 0, seam = 0;
    for (const sl of slabs) { const k = sst(sl.y - .02, sl.y + .2, y); if (k > 0) { rot = sl.rot * k + rot * (1 - k); ox = sl.dx * k + ox * (1 - k); oz = sl.dz * k + oz * (1 - k); }
      seam = Math.max(seam, Math.exp(-(((y - sl.y + .22) / .28) ** 2))); }
    const taper = Math.pow(Math.max(0, 1 - Math.pow(t, 1.45)), .8) * (1 + bumps.reduce((acc, [f, ph, A]) => acc + A * Math.sin(TAU * f * t + ph), 0) * (1 - t * .6)), lt = Math.pow(t, 1.5);
    const cx = x0 + lean[0] * lt + Math.cos(cA) * curl * Math.sin(t * PI), cz = z0 + lean[1] * lt + Math.sin(cA) * curl * Math.sin(t * PI);
    for (let i = 0; i < NA; i++) { const a = i / NA * TAU;
      let st = 1; for (const sl of slabs) if (y > sl.y) st *= 1 - sl.s * sst(sl.y, sl.y + .2, y) * (.15 + .85 * Math.max(0, Math.cos(a - sl.a)) ** 2);
      const ar = a + rot + twist * t, fl = sst(.15, 1, -Math.cos(nfl * (ar - flPh)));
      let rr = R0 * taper * st * (1 + lob.reduce((acc, [m, A, ph]) => acc + A * Math.cos(m * ar + ph), 0)) * (1 - flD * fl);
      rr *= 1 + .09 * (fbm(Math.cos(a) * 1.5 + seed, y * .06 + Math.sin(a) * 1.5, 3) - .5) * 2 + .04 * (fbm(Math.cos(a) * 4 + seed * .3, y * .25 + Math.sin(a) * 4, 2) - .5) * 2;
      const ex = Math.cos(a) * rr * el, ez = Math.sin(a) * rr, ca = Math.cos(elA), sa = Math.sin(elA);
      pos.push(tip ? cx + ox : cx + ox + ex * ca - ez * sa, y, tip ? cz + oz : cz + oz + ex * sa + ez * ca); uv.push(a * R0 * 1.6, y * 1.6);
      const k = tone * (.86 + .2 * fbm(a * 3 + seed, y * .03, 2)) * (1 - .3 * fl) * (1 - .3 * seam) * (.92 + .1 * t);
      col.push(base[0] * k, base[1] * k, base[2] * k); sn.push(0); }
  }
  for (let r = 0; r < NR - 1; r++) for (let i = 0; i < NA; i++) { const a = r * NA + i, b = r * NA + (i + 1) % NA, c = (r + 1) * NA + (i + 1) % NA, d = (r + 1) * NA + i; idx.push(a, c, b, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nr = g.attributes.normal, c2 = [];
  for (let i = 0; i < nr.count; i++) { const y = pos[i * 3 + 1]; sn[i] = sst(.48, .74, nr.getY(i)) * sst(yb + 2, yb + 5, y); c2.push(...mixc([col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], SNOW, sn[i])); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(sn, 1));
  return { geo: g, tip: new THREE.Vector3(pos[(NR - 1) * NA * 3], yb + H, pos[(NR - 1) * NA * 3 + 2]) };
}

// ── MATERIAL: own limestone (baked map and normal map: grain, pits, fine laminae, hairline cracks), snow from the aSnow attribute ──────────────────
function rockTex() { return memo('alpine_massif.rockTex', () => { const t = M.bake(512, (u, v) => {
    const big = M.pn(u, v, 3, 2.1), mid = M.pn(u, v, 8, 5.3), fine = M.pn(u, v, 24, 9.7), g = hash2(Math.floor(u * 512), Math.floor(v * 512));
    const lam = .5 + .5 * Math.sin((v * 20 + M.pn(u, v, 4, 3.3) * 2.4) * TAU), pit = sst(.7, .84, M.pn(u, v, 32, 7.1));
    const k = .92 + (big - .5) * .1 + (mid - .5) * .08 + (fine - .5) * .07 + (g - .5) * .035 - pit * .13 - sst(.85, 1, lam) * .025;
    const h = .5 + (big - .5) * .22 + (mid - .5) * .26 + (fine - .5) * .3 - pit * .36 + sst(.8, 1, lam) * .05;
    return [k * .99, k * .995, k, h]; }, { strength: 3.4 });
  for (const n of ['map', 'normalMap']) t[n].repeat.set(1 / 3, 1 / 3); return t; }); }
function rockMat() { return memo('alpine_massif.mat', () => {
  const rt = rockTex(), m = new THREE.MeshStandardMaterial({ map: rt.map, normalMap: rt.normalMap, vertexColors: true, roughness: .9, metalness: 0, envMapIntensity: 1.7, normalScale: new THREE.Vector2(.9, .9) });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSnow;\nvarying float vSnow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = aSnow;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSnow;')
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n  vec4 sampledDiffuseColor = texture2D( map, vMapUv );\n  diffuseColor *= mix( sampledDiffuseColor, vec4( 1.0 ), vSnow * .85 );\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( roughness, .74, vSnow );')
      .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( 1.0 - .75 * vSnow );');
  };
  m.customProgramCacheKey = () => 'alpine_massif_c';
  return m; }); }
const iceMat = () => memo('alpine_massif.ice', () => new THREE.MeshStandardMaterial({ color: '#d6e4f5', roughness: .14, metalness: 0, envMapIntensity: 1.6, emissive: new THREE.Color('#9fbbe0'), emissiveIntensity: .08 }));

// ── SHAFT MOUTH: stone arch (granite), dark opening with a lining, snow cap; p = opening centre on the face, n = outward ─────────────
function ventGeo(Ag, Ad, As, c, n, seed) {
  const R = rng(seed), t = [n.z, 0, -n.x], Y = [0, 1, 0], ri = 1.1, jh = 1.35, ro = 1.72, base = [c[0], c[1] - 1.25, c[2]], STONE = lin('#bdb6aa');
  const P = (u, v, o) => [base[0] + t[0] * u + n.x * o, base[1] + v, base[2] + t[2] * u + n.z * o];
  const prism = (A, poly, of, ob, col) => {                      // polygon in the face plane (u, v), extruded from o = of (front) to ob (back into the rock)
    const fr = poly.map(([u, v]) => P(u, v, of)), bk = poly.map(([u, v]) => P(u, v, ob));
    A.face(fr, [n.x, 0, n.z], col, poly);
    for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length, du = poly[j][0] - poly[i][0], dv = poly[j][1] - poly[i][1], l = Math.hypot(du, dv) || 1;
      const sn = [t[0] * dv / l, -du / l, t[2] * dv / l]; A.face([fr[i], bk[i], bk[j], fr[j]], sn, mulc(col, .92), [[0, 0], [0, of - ob], [l, of - ob], [l, 0]]); } };
  const st = (poly, d) => { const k = .86 + R() * .22; prism(Ag, poly, .26 + d * .1, -.9, mulc(STONE, k)); };
  st([[-ro - .1, -.3], [ro + .1, -.3], [ro + .1, 0], [-ro - .1, 0]], 1);
  st([[-ro, 0], [-ri, 0], [-ri, jh], [-ro, jh]], 0); st([[ri, 0], [ro, 0], [ro, jh], [ri, jh]], 0);
  for (let k = 0; k < 7; k++) { const a0 = k / 7 * PI + .012, a1 = (k + 1) / 7 * PI - .012, kk = k === 3 ? .2 : 0, Q = (r, a) => [r * Math.cos(a), jh + r * Math.sin(a)];
    st([Q(ri, a0), Q(ri, a1), Q(ro + kk, a1), Q(ro + kk, a0)], k === 3 ? 1.4 : .6); }
  // dark opening: back plate and lining (short tunnel)
  const hole = [[-ri, 0], [ri, 0], [ri, jh], ...[...Array(11)].map((_, k) => { const a = (k + 1) / 12 * PI; return [ri * Math.cos(a), jh + ri * Math.sin(a)]; }), [-ri, jh]];
  Ad.face(hole.map(([u, v]) => P(u, v, -.85)).reverse(), [n.x, 0, n.z], [.02, .022, .028], hole);
  for (let i = 0; i < hole.length; i++) { const j = (i + 1) % hole.length, a = hole[i], b = hole[j];
    Ad.face([P(a[0], a[1], .2), P(b[0], b[1], .2), P(b[0], b[1], -.86), P(a[0], a[1], -.86)], [0, 0, 0], [.06, .065, .075], [[0, 0], [1, 0], [1, 1], [0, 1]], true); }
  // snow on top of the arch
  const sy = jh + ro + .23; As.face([P(-ro - .1, sy, .42), P(ro + .1, sy, .42), P(ro + .1, sy + .12, -.25), P(-ro - .1, sy + .12, -.25)], [0, 1, 0], SNOW, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  As.face([P(-ro - .1, sy - .14, .45), P(ro + .1, sy - .14, .45), P(ro + .1, sy, .42), P(-ro - .1, sy, .42)], [n.x, 0, n.z], SNOW, [[0, 0], [1, 0], [1, 1], [0, 1]]);
}
class Acc {                                                        // flat faces with colour, uv and snow (for shaft mouths)
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.s = []; }
  face(pts, nrm, col, uv, auto = false, snow = 0) {
    let nx = nrm[0], ny = nrm[1], nz = nrm[2];
    const a = pts[0], b = pts[1], c = pts[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx, gl = Math.hypot(gx, gy, gz) || 1;
    if (auto) { nx = gx / gl; ny = gy / gl; nz = gz / gl; } else if (gx * nx + gy * ny + gz * nz < 0) pts = [...pts].reverse(), uv = uv && [...uv].reverse();
    for (let i = 1; i < pts.length - 1; i++) for (const k of [0, i, i + 1]) { const q = pts[k]; this.p.push(q[0], q[1], q[2]); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); const w = uv?.[k] || [0, 0]; this.u.push(w[0], w[1]); this.s.push(snow || (col === SNOW ? 1 : 0)); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(this.s, 1)); g.computeBoundingSphere(); return g; }
}

// target points of the shafts (in s order): from lower left across the front to upper right
const VENT_AIM = [[-14, 26], [-20, 34], [-12, 42], [-3, 50], [6, 58], [13, 67], [17, 77]];
// named cameras (world coordinates, [x, y, z, tx, ty, tz, fov]); the first four are the asset-sheet views; sh = portal shadow preset, moon = screen point (u, v) of the moon disc
export const VIEWS = [
  { name: 'wide', c: [4, 6, 32, -5, 33, -40, 64], sh: 'wide', moon: [.47, .075] },
  { name: 'crown', c: [21, 3.4, 15, 17, 30, -27, 60], sh: 'ledge', moon: [.3, .1] },
  { name: 'ladder', c: [9, 6.5, -3.5, 4, 8, -12, 55], sh: 'near', moon: null },
  { name: 'drone', c: [78, 96, 138, 0, 30, -38, 50], sh: 'wide', moon: null },
  { name: 'lowPortal', c: [-1.1, 1.0, -1.2, 1.3, 5.9, -12, 74], sh: 'near', moon: [.40, .10] },
  { name: 'alongMassif', c: [10.6, 5.0, -4.6, -5, 21, -32, 66], sh: 'near', moon: [.56, .09] },
  { name: 'face', c: [27, 3.6, 21.5, 3, 14.5, -14, 58], sh: 'valley', moon: [.36, .1] },
  { name: 'foot', c: [9, 2, -4, 4, 3, -12, 55], sh: 'near', moon: null },
];
const CAMS_VIEW = Object.fromEntries(VIEWS.map(v => [v.name, v.c]));

// ── BUILD ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  // o = the portal world itself (legacy call build(ctx, W)) or { W }; without it the portal set is built here first
  const W = o.group && o.path ? o : o.W || await (await import('./portal.js')).build(ctx);
  const T0 = performance.now(), g = new THREE.Group(); g.name = 'alpine_massif'; (W?.group?.parent || ctx.scene).add(g);
  const mats = W?.mats || {}; makeOutline(W);
  const TR = terrain(), stats = { terrain: TR.stats };
  const mat = rockMat();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(TR.P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(TR.Nn, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(TR.Cc, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(TR.U, 2)); geo.setAttribute('aSnow', new THREE.Float32BufferAttribute(TR.Sn, 1)); geo.setIndex(TR.I); geo.computeBoundingSphere();
  const rock = new THREE.Mesh(geo, mat); rock.name = 'alpine_massif.rock'; rock.castShadow = rock.receiveShadow = true; g.add(rock);
  if (TR.IP.length) { const ig = new THREE.BufferGeometry(); ig.setAttribute('position', new THREE.Float32BufferAttribute(TR.IP, 3)); ig.setAttribute('normal', new THREE.Float32BufferAttribute(TR.IN, 3)); ig.computeBoundingSphere();
    const ice = new THREE.Mesh(ig, iceMat()); ice.name = 'alpine_massif.icicles'; ice.castShadow = false; ice.receiveShadow = true; g.add(ice); }
  const heightAt = TR.heightAt;
  // ── spire crown ──
  const spires = []; let tris = TR.stats.tris + TR.stats.iceTris, crownTop = null;
  { const gs = []; SPIRES.forEach(([dx, dz, H, R0], i) => { const x = CEN[0] + dx * .72, z = CEN[1] + dz * .72; let hmin = 1e9; for (let a = 0; a < 8; a++) hmin = Math.min(hmin, heightAt(x + Math.cos(a * PI / 4) * R0 * .8, z + Math.sin(a * PI / 4) * R0 * .8));
      const yb = Math.max(Math.min(hmin, heightAt(x, z) - 4), heightAt(x, z) - 12) - 1, s = spireGeo(x, z, yb, H + 3.5, R0 * .84, 900 + i * 37); gs.push(s.geo); spires.push({ x, z, yb, H: H + 3.5, tip: s.tip }); if (!crownTop || s.tip.y > crownTop.y) crownTop = s.tip; });
    const sg = M.G.merge(gs); const sm = new THREE.Mesh(sg, mat); sm.name = 'alpine_massif.spires'; sm.castShadow = sm.receiveShadow = true; g.add(sm); tris += sg.attributes.position.count / 3; }
  // ── portal: hide the whole old massif (front wall T1 + towers + tiers), spires, old shafts, the T1 snow cap and T1 icicles; our own rock replaces them ──
  const hidden = [];
  if (W?.group) {
    const kids = [...W.group.children], oldV = (W.vents || []).map(v => v.p.clone()), hide = (c, nm) => { c.name = c.name || nm; c.visible = false; hidden.push(c.name); };
    for (const c of kids) { if (!c.isMesh || c.isInstancedMesh) continue; const ge = c.geometry; if (!ge?.attributes?.position) continue; ge.computeBoundingBox(); const bb = ge.boundingBox;
      const isRock = c.material === mats.rock || c.material === mats.snow || c.material === mats.ice, kind = c.material === mats.rock ? 'rock' : c.material === mats.snow ? 'snow' : 'ice';
      if (isRock && bb.min.y > 60) { hide(c, 'portal.crown.' + kind); continue; }
      if (isRock && bb.max.y > 31 && bb.min.y < 12) { hide(c, 'portal.massif.' + kind); continue; }
      if (c.material === mats.ice && bb.max.y < 31) { hide(c, 'portal.t1.ice'); continue; }
      if (c.material === mats.snowP && bb.max.y - bb.min.y < .3 && bb.min.y > 19 && bb.max.x - bb.min.x > 60) { hide(c, 'portal.cap'); continue; }
      const black = c.material?.color && c.material.color.getHex() === 0x07080b;
      const nearVents = oldV.length && (() => { const p = ge.attributes.position; for (let i = 0; i < p.count; i += 3) { let ok = false; for (const v of oldV) if (Math.hypot(p.getX(i) - v.x, p.getY(i) - v.y, p.getZ(i) - v.z) < 4.2) { ok = true; break; } if (!ok) return false; } return true; })();
      if (nearVents && (black || c.material === mats.granite || c.material === mats.snow)) hide(c, 'portal.vents.' + (black ? 'dark' : c.material === mats.granite ? 'stone' : 'snow'));
    }
    // portal trees that stood on the towers and terraces of the old T1 wall (they would now float in the air or stick out of the rock)
    const TWS = W.massif?.towers || [], onTower = (x, y, z) => TWS.some(T => y > T.y0 - .5 && y < T.H + 2 && Math.hypot(x - T.x, z - T.z) < (T.prof ? T.prof(Math.atan2(z - T.z, x - T.x), Math.min(y, T.H - .5)) : T.r0) + 1.5);
    let dropped = 0; const m4 = new THREE.Matrix4(), pp = new THREE.Vector3(), qq = new THREE.Quaternion(), ss = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const c of kids) { if (!c.isInstancedMesh || c.material !== mats.tree) continue; let ch = false;
      for (let i = 0; i < c.count; i++) { c.getMatrixAt(i, m4); m4.decompose(pp, qq, ss); if (ss.y < 1e-3) continue;
        const mine = TR.bandAt(pp.x, pp.z) > 0, h = heightAt(pp.x, pp.z), dt = dT1(pp.x, pp.z);
        let bad = false;
        if (pp.y < 20.2) { if (pp.y > .3 && Math.abs(dt) < 8) bad = Math.abs(h - pp.y) > .5;                    // on the terraces of the old T1 wall
          else bad = mine && dt < 0 && h > pp.y + 1.5; }                                                          // forest at the foot: buried by the new rock
        else if (mine || dt > 0 || onTower(pp.x, pp.y, pp.z)) bad = Math.abs(h - pp.y) > (dt > 0 && h < 23 ? .8 : .6);   // forest on the surrounding hills stays
        if (bad) { c.setMatrixAt(i, zero); dropped++; ch = true; } }
      if (ch) { c.instanceMatrix.needsUpdate = true; c.computeBoundingSphere?.(); } }
    stats.treesDropped = dropped;
  }
  // ── new shaft mouths on high steps, rising spiral; W.vents rewritten in place ──
  const vents = [];
  { const Ag = new Acc(), Ad = new Acc(), As = new Acc(), used = [];
    const list = W?.vents?.length ? [...W.vents].sort((a, b) => a.s - b.s) : VENT_AIM.map((_, i) => ({ p: new THREE.Vector3(), n: new THREE.Vector3(), s: 8 + i * 15 }));
    const CAMS = [[4, 6, 32], [21, 3.4, 15], [10.6, 5, -4.6]];          // views 2, 4, 1 of portal_demo
    const seen = (p, c) => { const dx = p[0] - c[0], dy = p[1] - c[1], dz = p[2] - c[2], L = Math.hypot(dx, dz);
      for (let d = 2; d < L - 2.2; d += .7) { const t = d / L; if (heightAt(c[0] + dx * t, c[2] + dz * t) > c[1] + dy * t + .15) return false; } return true; };
    list.forEach((v, i) => { const [tx, ty] = VENT_AIM[Math.min(i, VENT_AIM.length - 1)], cand = [];
      for (const r of TR.risers) { const h = r.ht - r.hb; if (h < 4.25 || r.nz < .4 || r.len < .25) continue; if (inT1(r.x, r.z) && r.hb < HID) continue;
        const yc = clamp(ty, r.hb + 1.65, r.ht - 2.6); if (r.ht - 2.6 < r.hb + 1.65) continue;
        if (used.some(u => Math.hypot(u[0] - r.x, u[1] - yc) < 9)) continue;
        const sc = Math.abs(r.x - tx) + Math.abs(yc - ty) * 1.4 + (1 - r.nz) * 6; if (sc < 30) cand.push({ r, yc, sc }); }
      cand.sort((a, b) => a.sc - b.sc); let best = null;
      for (const c of [...cand.filter(c => c.sc < 13).slice(0, 120), ...cand.filter(c => c.sc >= 13).slice(0, 80)]) { const { r, yc } = c, p = [r.x + r.nx * 1.2, yc, r.z + r.nz * 1.2];
        if (TR.bandAt(r.x + r.nx * 1.6, r.z + r.nz * 1.6) !== r.L - 1 || TR.bandAt(r.x - r.nx * .7, r.z - r.nz * .7) !== r.L) continue;   // wall stays flat next to the mouth too
        const tx2 = -r.nz, tz2 = r.nx; if ([-1.8, 1.8].some(o => TR.bandAt(r.x + tx2 * o - r.nx * .7, r.z + tz2 * o - r.nz * .7) !== r.L || TR.bandAt(r.x + tx2 * o + r.nx * 1.4, r.z + tz2 * o + r.nz * 1.4) !== r.L - 1)) continue;
        const vis = CAMS.slice(0, 2).filter(cm => (r.nx * (cm[0] - r.x) + r.nz * (cm[2] - r.z)) > 0 && seen(p, cm)).length; if (!vis) continue;
        best = c; break; }
      if (!best && cand.length) best = cand[0];
      if (!best) return; const { r, yc } = best; used.push([r.x, yc]);
      const c = [r.x, yc, r.z], n = { x: r.nx, z: r.nz }; ventGeo(Ag, Ad, As, c, n, 640 + i);
      const p = new THREE.Vector3(r.x + r.nx * .05, yc, r.z + r.nz * .05), nn = new THREE.Vector3(r.nx, 0, r.nz);
      if (v.p) v.p.copy(p); else v.p = p; if (v.n) v.n.copy(nn); else v.n = nn;
      if (W?.plan) { const q = W.plan(v.s); v.d = +Math.hypot(q.x - p.x, q.z - p.z).toFixed(1); } v.on = 'alpine_massif'; vents.push(v); });
    const granite = mats.granite || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
    const mk = (A, m, name, cast = true) => { if (!A.p.length) return; const me = new THREE.Mesh(A.geo(), m); me.name = name; me.castShadow = cast; me.receiveShadow = true; g.add(me); tris += A.p.length / 9; };
    mk(Ag, granite, 'alpine_massif.vents.stone'); mk(Ad, new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 1, envMapIntensity: .2 }), 'alpine_massif.vents.dark', false); mk(As, mat, 'alpine_massif.vents.snow');
    stats.vents = vents.length; }
  // ── spruces on the lower steps (same tree as the portal forest) ──
  { const tg = W?.group ? W.group.children.filter(c => c.isInstancedMesh && c.material === mats.tree && c.count > 30).map(c => c.geometry).slice(0, 3) : [];
    if (tg.length) { const R = rng(7419), lists = tg.map(() => []), off = [...Array(7)].map((_, k) => k ? [Math.cos(k / 6 * TAU) * 1.7, Math.sin(k / 6 * TAU) * 1.7] : [0, 0]);
      for (let z = -104; z < -14; z += 2.1) for (let x = -92; x < 92; x += 2.1) { const xx = x + (R() - .5) * 1.9, zz = z + (R() - .5) * 1.9, cl = fbm(xx * .03 + 5.5, zz * .03 + 1.7, 3), pr = R();
        if (pr > .08 + sst(.42, .62, cl) * .82) continue;
        const k = TR.bandAt(xx, zz); if (k < 2) continue; const y = TR.lvH(k, xx, zz); if (y < 22.5 || y > 92 || (inT1(xx, zz) && y < HID)) continue;
        if (off.some(([ox, oz]) => TR.bandAt(xx + ox, zz + oz) !== k)) continue;
        if (vents.some(v => Math.hypot(v.p.x - xx, v.p.z - zz) < 6 && v.p.y > y - 2)) continue;   // a tree must not hide a shaft mouth
        const H = 5 + R() * 6.5 * (1 - sst(40, 80, y) * .5), w = H * (.5 + R() * .12);
        lists[Math.floor(R() * lists.length)].push(new THREE.Matrix4().compose(new THREE.Vector3(xx, y - .2, zz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * TAU), new THREE.Vector3(w, H, w))); }
      let nT = 0; lists.forEach((l, i) => { if (!l.length) return; const m = new THREE.InstancedMesh(tg[i], mats.tree, l.length), c = new THREE.Color(); l.forEach((mm, j) => { m.setMatrixAt(j, mm); m.setColorAt(j, c.setScalar(.85 + R() * .3)); });
        m.name = 'alpine_massif.trees' + i; m.castShadow = m.receiveShadow = true; g.add(m); nT += l.length; }); stats.trees = nT; } }
  // ── scree: boulder fans below walls and gullies, larger at the massif foot (instances, portal boulder look) ──
  { const R = rng(7433), geos = [0, 1, 2].map(v => { const ge = new THREE.IcosahedronGeometry(1, 1), p = ge.attributes.position, c = [];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (fbm(x * 1.6 + v * 7, y * 1.6 + z * 1.3 + v, 3) - .5) * .8; p.setXYZ(i, x * k * 1.15, Math.max(y * k * .7, -.25), z * k); }
      ge.computeVertexNormals(); const nr = ge.attributes.normal; for (let i = 0; i < p.count; i++) { const sv = sst(.35, .62, nr.getY(i) + (hash2(i * .37, v) - .5) * .25); c.push(...mulc(mixc(ROCK[(i + v) % ROCK.length], SNOW, sv), sv > .5 ? 1 : .82)); }
      ge.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return ge; }), lists = [[], [], []];
    const q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const r of TR.risers) { const h = r.ht - r.hb, toe = r.L <= 2, pr = (toe ? .12 : .12 * Math.min(1, h / 4)) * sst(.38, .6, fbm(r.x * .05 + 3.3, r.z * .05 + 8.8, 2));
      if (R() > pr) continue; const n = toe ? 5 + Math.floor(R() * 6) : 3 + Math.floor(R() * 5);
      for (let k = 0; k < n; k++) { const d = .5 + R() * R() * (toe ? 6 : 3), o = (R() - .5) * (toe ? 6 : 3.5), x = r.x + r.nx * d - r.nz * o, z = r.z + r.nz * d + r.nx * o;
        const kb = TR.bandAt(x, z); if (kb >= r.L || kb < 1 || [[.6, 0], [-.6, 0], [0, .6], [0, -.6]].some(([ox, oz]) => TR.bandAt(x + ox, z + oz) !== kb)) continue;   // on a flat step below a wall (also a few steps lower)
        const y = heightAt(x, z); if (inT1(x, z) && y < HID) continue;
        if (y < 8.4 && dSh(x, z) > -.8) continue; if (y - 1.2 <= koTop(x, z)) continue;                  // not on the hidden shelf (niche, ledge) and not above the tunnels
        const zParam = (toe ? .45 + R() * R() * 1.6 : .22 + R() * R() * .75) * (1 - d / 9); lists[Math.floor(R() * 3)].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + zParam * .05, z), q.setFromEuler(e.set(0, R() * 6.3, (R() - .5) * .3)), new THREE.Vector3(zParam, zParam, zParam * (.8 + R() * .5)))); } }
    const bm = mats.boulder || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true }); let nb = 0;
    lists.forEach((l, i) => { if (!l.length) return; const m = new THREE.InstancedMesh(geos[i], bm, l.length); l.forEach((mm, j) => m.setMatrixAt(j, mm)); m.name = 'alpine_massif.scree' + i; m.castShadow = m.receiveShadow = true; g.add(m); nb += l.length; tris += l.length * 80; });
    stats.scree = nb; }
  // ── moon and crown: top of the highest spire; moon behind the crown from view 2 (camera P2) ──
  if (W?.moon && crownTop) { if (W.moon.crownTop?.copy) W.moon.crownTop.copy(crownTop); else W.moon.crownTop = crownTop.clone();
    if (W.massif) { if (W.massif.crownTop?.copy) W.massif.crownTop.copy(crownTop); else W.massif.crownTop = crownTop.clone(); }
    if (W.crown) Object.assign(W.crown, { x: CEN[0], z: CEN[1], y: heightAt(CEN[0], CEN[1]) });
    W.moon.aim?.(new THREE.Vector3(4, 6, 32), crownTop.clone().add(new THREE.Vector3(-1.5, 4, 0))); }
  stats.tris = Math.round(tris); stats.ms = Math.round(performance.now() - T0);
  const api = { group: g, W, heightAt, bandAt: TR.bandAt, crownTop, spires, vents, hidden, stats, CEN, cams: CAMS_VIEW };
  if (W) W.alpineMassif = api;
  return api;
}

export async function demo(ctx) { return (await import('./alpine_massif_demo.js')).demo(ctx); }
