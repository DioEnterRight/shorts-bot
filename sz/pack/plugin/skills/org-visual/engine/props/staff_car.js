// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/staff_car.js: a 1942 army staff sedan, brand new and gift-wrapped: olive paint, a white star on both front doors, a red plate with two white stars on the front bumper,
// a red ribbon around the body and along the back, a big bow on the roof and a paper "NEW" tag swinging on a string over the driver's side. Optional burnt state (after an explosion).
// Proportions follow a cartoon model sheet (short and tall): 4.2 m bumper to bumper, 1.80 m wide, roof 1.78 m (the bow to about 2.3 m).
// build(ctx, { pos, yaw, burnt, parent }) → { group, update(t), set({ burnt }), anchors, standYaw, dims, makeWheel(), parts }
//   pos [x, y, z] or Vector3 and yaw (rad) place the group; parent = Object3D to add it to (default ctx.scene; null = not added).
//   set({ burnt }): 0 = new, 1 = after an explosion (soot blends in continuously; at 0.5 the glass and the left front wheel go, the bonnet lifts, the body sags and tilts, the bumper drops,
//          the bow slumps and the tag shows its charred version).
//   update(t): the tag swings in the wind, the bow tails flutter (pure function of t; call it every frame when the car is on screen).
//   anchors (group-local Vector3): bumper (under the front bumper, left of the plate: a point to hang something small), stand (beside the driver's front door, where a figure stands
//          facing the car; standYaw = its facing for cast/figure.js stand() in the car frame: π/2, i.e. toward +Z; in the world π/2 − group.rotation.y), star (centre of the star on the
//          driver's front door), wheelFL (hub of the left front wheel, the one missing when burnt), bow (the knot of the bow), hood (centre of the bonnet: a source for smoke).
//   makeWheel() → a new loose wheel (Group, not in the scene; axis = its local Y, hub cap toward +Y, radius dims.wheelR), for a wheel rolling away.
//   dims: L, W, H (roof), axF / axR (x of the front / rear axle), track (half track, z of the wheel centres), wheelR.
// Units and axes: metres; origin = ground under the middle of the car, FRONT = +X, Y up, the driver's (left) side = −Z, like props/cars.js. The model is built in its own frame
//   (front = −Z, left = −X) inside the group 'staff_car_frame', turned by −π/2; the shape constants below are in that build frame (z along the car).
// Shape: lofts of superellipse sections (body tub with the bonnet, a cabin with a raked two-piece windscreen, four separate wings); the windows are real openings (alpha from a distance
//   field painted in surface space); the ribbon is the convex hull of the section pulled tight. Textures are painted in code (no image files); the soot is a shader patch (uniform uBurnt).
// The plate stars and door stars are plain five-pointed stars; no maker name or badge anywhere.
// demo: ?m=props/staff_car (world/showcase.js stage, front = +X)  t0–3 sheet · t4–6 light strip (yard, grey, moon) · t7–13 the original turntable sheet (the car turns, the camera stays;
//   yaw / pitch: t7 142° / 13°, t8 90° / 3° side, t9 180° / 3° front, t10 −38° / 15° rear three-quarter, t11 0° / 80° top, t12 and t13 = t7 and t10 burnt)
//   · t14 burnt, front three-quarter in the sheet state · t15 the "NEW" tag close-up (car turned by π, tag side toward the camera). Before/after boards render t7–t13 with &st=studio (the studio of the original sheet).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ── geometry and texture helpers (lofts of superellipses, surface-space painting, distance fields, hull, soot shader) ──
const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// smooth curve through keys [[t, value], …] without overshoot (monotone cubic Hermite)
function curve(keys) {
  const n = keys.length, x = keys.map(k => k[0]), y = keys.map(k => k[1]), d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return t => { if (t <= x[0]) return y[0]; if (t >= x[n - 1]) return y[n - 1]; let i = 0; while (t > x[i + 1]) i++;
    const h = x[i + 1] - x[i], s = (t - x[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * y[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * y[i + 1] + (s3 - s2) * h * m[i + 1]; };
}
// rounded end of a loft: scale of the section at distance d from the end (radius R, e = fullness of the nose)
const capF = (d, R, e = 2.6) => d >= R ? 1 : d <= 0 ? 0 : Math.pow(1 - Math.pow(1 - d / R, e), 1 / e);
// loft stations: dense at both ends (quadratic), even in the middle
function stations(z0, z1, R0, R1, n0, nMid, n1) { const o = [];
  for (let k = 0; k < n0; k++) o.push(z0 + R0 * (k / n0) * (k / n0));
  for (let k = 0; k <= nMid; k++) o.push(lerp(z0 + R0, z1 - R1, k / nMid));
  for (let k = n1 - 1; k >= 0; k--) o.push(z1 - R1 * (k / n1) * (k / n1));
  return o; }

// superellipse S = { w, ym, yt, yb, pT, pB }: half girth from the bottom centre over the right side (+x) to the top centre, h + 1 points evenly by length
function seHalf(S, h, dense = 220) {
  const X = new Float64Array(dense + 1), Y = new Float64Array(dense + 1), A = new Float64Array(dense + 1);
  for (let i = 0; i <= dense; i++) { const a = -PI / 2 + i / dense * PI, c = Math.max(Math.cos(a), 0), s = Math.sin(a), e = 2 / (s >= 0 ? S.pT : S.pB);
    X[i] = S.w * Math.pow(c, e); Y[i] = s >= 0 ? S.ym + (S.yt - S.ym) * Math.pow(s, e) : S.ym - (S.ym - S.yb) * Math.pow(-s, e);
    A[i] = i ? A[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) : 0; }
  const out = []; let k = 0;
  for (let j = 0; j <= h; j++) { const t = A[dense] * j / h; while (k < dense - 1 && A[k + 1] < t) k++; const f = A[k + 1] > A[k] ? clamp((t - A[k]) / (A[k + 1] - A[k])) : 0; out.push([lerp(X[k], X[k + 1], f), lerp(Y[k], Y[k + 1], f)]); }
  out[0][0] = 0; out[h][0] = 0; return out;
}
// whole closed ring from the half: 2h + 1 points [x, y] (first = last = bottom centre), counter-clockwise seen from behind (+z)
function seRing(S, h) { const a = seHalf(S, h), o = a.slice(); for (let j = h - 1; j >= 0; j--) o.push([-a[j][0], a[j][1]]); return o; }
// x of the superellipse at height y (side)
function seX(S, y) { const up = y >= S.ym, hh = up ? S.yt - S.ym : S.ym - S.yb, p = up ? S.pT : S.pB, t = Math.abs(y - S.ym) / Math.max(hh, 1e-6); return t >= 1 ? 0 : S.w * Math.pow(1 - Math.pow(t, p), 1 / p); }
// height of the top of the superellipse at x (or −1e9 outside it)
function seTop(S, x) { const t = Math.abs(x) / Math.max(S.w, 1e-6); return t >= 1 ? -1e9 : S.ym + (S.yt - S.ym) * Math.pow(1 - Math.pow(t, S.pT), 1 / S.pT); }

// grid of m × n points (Float32Array m·n·3) → geometry with uv (u = i / (m − 1), v = j / (n − 1)); seam = the first and last column are the same point
function gridGeo(P, m, n, { flip = false, seam = false } = {}) {
  const g = new THREE.BufferGeometry(), uv = new Float32Array(m * n * 2), idx = new Uint32Array((m - 1) * (n - 1) * 6); let k = 0;
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { uv[(i * n + j) * 2] = i / (m - 1); uv[(i * n + j) * 2 + 1] = j / (n - 1); }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
    if (flip) { idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; } else { idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c; } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  if (seam) { const N = g.attributes.normal; for (let i = 0; i < m; i++) { const a = i * n, b = a + n - 1, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
  return g;
}
// list of point rows [[x, y, z], …] → Float32Array for gridGeo
function rowsToP(rows) { const m = rows.length, n = rows[0].length, P = new Float32Array(m * n * 3); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const p = rows[i][j]; P[(i * n + j) * 3] = p[0]; P[(i * n + j) * 3 + 1] = p[1]; P[(i * n + j) * 3 + 2] = p[2]; } return P; }
// copy of a geometry moved along its normals (inner shell, bonnet over the body)
function offsetGeo(g, d) { const o = g.clone(), p = o.attributes.position, n = o.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d); p.needsUpdate = true; return o; }

// texture painted in surface space: for every texel the point (x, y, z) is interpolated from the grid and fn(x, y, z, fi, fj, out) writes RGBA 0–255
function paintGrid(P, m, n, W, H, fn) {
  const data = new Uint8ClampedArray(W * H * 4), o = [0, 0, 0, 255];
  for (let py = 0; py < H; py++) { const fj = (py + .5) / H * (n - 1), j0 = Math.min(n - 2, Math.floor(fj)), tj = fj - j0;
    for (let px = 0; px < W; px++) { const fi = (px + .5) / W * (m - 1), i0 = Math.min(m - 2, Math.floor(fi)), ti = fi - i0;
      const a = (i0 * n + j0) * 3, b = a + 3, c = a + n * 3, d = c + 3, w00 = (1 - ti) * (1 - tj), w01 = (1 - ti) * tj, w10 = ti * (1 - tj), w11 = ti * tj;
      o[3] = 255; fn(P[a] * w00 + P[b] * w01 + P[c] * w10 + P[d] * w11, P[a + 1] * w00 + P[b + 1] * w01 + P[c + 1] * w10 + P[d + 1] * w11, P[a + 2] * w00 + P[b + 2] * w01 + P[c + 2] * w10 + P[d + 2] * w11, fi, fj, o);
      const q = (py * W + px) * 4; data[q] = o[0]; data[q + 1] = o[1]; data[q + 2] = o[2]; data[q + 3] = o[3]; } }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// signed distance to the polygon V = [[x, y], …] (negative inside)
function sdPoly(px, py, V) { let d = (px - V[0][0]) ** 2 + (py - V[0][1]) ** 2, s = 1;
  for (let i = 0, j = V.length - 1; i < V.length; j = i++) { const ex = V[j][0] - V[i][0], ey = V[j][1] - V[i][1], wx = px - V[i][0], wy = py - V[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey)), bx = wx - ex * t, by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by); const c1 = py >= V[i][1], c2 = py < V[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; }
  return s * Math.sqrt(d); }
const starPts = (cx, cy, R, r = R * .4, rot = 0) => { const o = []; for (let i = 0; i < 10; i++) { const a = rot + PI / 2 + i * PI / 5, q = i % 2 ? r : R; o.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); } return o; };
// convex hull of points [[x, y], …], counter-clockwise
function hull(pts) { const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up); }
// polyline [[a, b], …] → n points evenly by length + unit normals to the right of the direction (outward for a counter-clockwise loop)
function resample(pl, n) { const A = [0]; for (let i = 1; i < pl.length; i++) A.push(A[i - 1] + Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]));
  const o = []; let k = 0; for (let j = 0; j < n; j++) { const t = A[A.length - 1] * j / (n - 1); while (k < pl.length - 2 && A[k + 1] < t) k++; const f = clamp((t - A[k]) / Math.max(A[k + 1] - A[k], 1e-9)); o.push([lerp(pl[k][0], pl[k + 1][0], f), lerp(pl[k][1], pl[k + 1][1], f)]); }
  const nr = o.map((p, i) => { const a = o[Math.max(0, i - 1)], b = o[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; });
  return { pts: o, nrm: nr }; }
// rounding the corners of a closed polygon (Chaikin)
function chaikin(pl, it = 3) { let p = pl; for (let k = 0; k < it; k++) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } p = o; } return p; }

// soot: adds the uniform uBurnt to a material (0 = new, 1 = burnt): blotchy blackening in the part's coordinates, matte surface
function sootify(m, uB, amt = 1, bias = 0) {
  m.onBeforeCompile = sh => { sh.uniforms.uBurnt = uB;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCarP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCarP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vCarP; uniform float uBurnt;
      float sH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float sN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(sH(i), sH(i + vec3(1, 0, 0)), f.x), mix(sH(i + vec3(0, 1, 0)), sH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(sH(i + vec3(0, 0, 1)), sH(i + vec3(1, 0, 1)), f.x), mix(sH(i + vec3(0, 1, 1)), sH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float sF(vec3 p){ return .55 * sN(p) + .28 * sN(p * 2.1 + 3.7) + .17 * sN(p * 4.3 + 9.1); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      if (uBurnt > 0.) { float sn = sF(vCarP * 2.4), sk = smoothstep(.30, .56, sn + ${bias.toFixed(2)} + (vCarP.y - .8) * .28 * ${bias > 0 ? '0.' : '1.'} - vCarP.z * .09);
        vec3 soot = mix(vec3(.016, .015, .014), vec3(.085, .075, .068), sF(vCarP * 9.));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * .20 + soot * .5, soot, sk), uBurnt * ${amt.toFixed(2)}); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .96, uBurnt);');
  };
  m.customProgramCacheKey = () => 'carSoot' + amt.toFixed(2) + '_' + bias.toFixed(2); return m;
}

// build-frame dimensions (front = −Z): length, width, roof, z of the front / rear axle, half track, wheel radius, z of the ribbon
const DIM = { len: 4.2, wid: 1.80, roof: 1.78, zF: -1.375, zR: 1.11, track: .72, R: .36, zRibbon: .08 };
// the same in the group frame (front = +X): see the header
export const DIMS = { L: 4.2, W: 1.80, H: 1.78, axF: 1.375, axR: -1.11, track: .72, wheelR: .36 };
const OL = [93, 88, 66], hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

// ── body shape (functions of the station z, build frame) ──
const zN = -1.88, zT = 1.96;
const tubW = curve([[-1.88, .33], [-1.6, .46], [-1.25, .62], [-1.0, .74], [-.8, .78], [.9, .78], [1.3, .74], [1.7, .62], [1.96, .46]]);
const tubT = curve([[-1.88, 1.16], [-1.5, 1.19], [-1.15, 1.215], [-.86, 1.235], [-.5, 1.22], [.9, 1.22], [1.3, 1.08], [1.7, .86], [1.96, .66]]);
const tubM = curve([[-1.88, .66], [-1.4, .64], [1.1, .64], [1.96, .54]]);
const tubB = curve([[-1.88, .40], [-1.5, .30], [1.4, .30], [1.96, .38]]);
const tubPT = curve([[-1.88, 2.7], [-1.25, 2.8], [-.9, 3.8], [-.55, 5], [.9, 5], [1.4, 3.4], [1.96, 2.6]]);
const tubS = z => { const f = Math.min(capF(z - zN, .22, 4), capF(zT - z, .26)), ym = tubM(z); return { w: tubW(z) * f, ym, yt: ym + (tubT(z) - ym) * f, yb: ym - (ym - tubB(z)) * f, pT: tubPT(z), pB: 5 }; };
// cabin: station s; at the front the ring plane leans back (windscreen), further back it straightens; at the rear the roof falls as a fastback
const s0 = -.84, sE = 1.98, yRef = 1.22, k0 = .70;
const ghK = s => k0 * (1 - sst(s0 + .05, -.02, s));
const ghT = curve([[-.84, 1.70], [-.45, 1.755], [0, 1.78], [.45, 1.775], [.84, 1.72], [1.26, 1.555], [1.47, 1.39], [1.68, 1.205], [1.8, 1.06], [1.89, .90], [1.98, .70]]);
const ghW = curve([[-.84, .725], [0, .735], [.8, .73], [1.3, .68], [1.7, .57], [1.98, .44]]);
const ghM = curve([[-.84, 1.14], [.8, 1.14], [1.3, .95], [1.7, .72], [1.98, .56]]);
const ghB = curve([[-.84, .9], [.8, .9], [1.3, .68], [1.98, .42]]);
const ghS = (s, shrink = 0) => { const f = capF(sE - s, .28), ym = ghM(s); return { w: (ghW(s) - shrink) * f, ym, yt: ym + (ghT(s) - shrink - ym) * f, yb: ym - (ym - ghB(s)) * f, pT: 4.0, pB: 2.2 }; };
const ghZ = (s, y) => s + ghK(s) * Math.max(y - yRef, 0);
const topY = (x, z) => Math.max(seTop(ghS(z), x), seTop(tubS(z), x));   // top of the car above the point (x, z); valid behind the windscreen (z > −0.1)
// windows in side view (z, y): polygons shrunk by the corner radius WR; rear window in rear view (x, y)
const WIN = [[[-.65, 1.31], [-.445, 1.59], [-.2, 1.61], [-.075, 1.605], [-.075, 1.31]], [[.195, 1.31], [.195, 1.605], [.50, 1.595], [.72, 1.545], [.72, 1.31]], [[.875, 1.31], [.875, 1.51], [1.04, 1.455], [1.19, 1.36], [1.19, 1.31]]], WR = .04;
const RW = [[-.30, 1.365], [.30, 1.365], [.27, 1.515], [-.27, 1.515]];
const winSd = (z, y) => Math.min(sdPoly(z, y, WIN[0]), sdPoly(z, y, WIN[1]), sdPoly(z, y, WIN[2])) - WR;

const H2 = 72, NR = 2 * H2 + 1;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(p[0], 1e-5), p[1])), seg);
const tube = (pts, r, seg = 64, rs = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(...p)), closed, 'centripetal'), seg, r, rs, closed);

export async function build(ctx, { pos = [0, 0, 0], yaw = 0, burnt = 0, parent } = {}) {
  const G = new THREE.Group(), frame = new THREE.Group(), body = new THREE.Group(), wheels = new THREE.Group(); G.name = 'staff_car'; frame.name = 'staff_car_frame';
  frame.rotation.y = -PI / 2; frame.add(body, wheels); G.add(frame);   // build frame (front = −Z) → group frame (front = +X)
  const uB = { value: 0 }, paints = [];
  const M = (g, m, par = body, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; par.add(o); return o; };
  const paint = o => { const m = sootify(new THREE.MeshPhysicalMaterial({ roughness: .46, metalness: 0, clearcoat: .5, clearcoatRoughness: .24, ...o }), uB); paints.push(m); return m; };
  const std = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

  // ── BODY TUB + BONNET: one loft from nose to tail ──
  const zs = stations(zN, zT, .22, .26, 18, 112, 16), mT = zs.length;
  const tubP = rowsToP(zs.map(z => seRing(tubS(z), H2).map(p => [p[0], p[1], z]))), tubGeo = gridGeo(tubP, mT, NR, { seam: true });
  const iL0 = zs.findIndex(z => z >= -1.80), iL1 = zs.findIndex(z => z >= -.90), qL = Math.round(.27 * H2), star = starPts(-.36, .78, .23);
  const tubMap = paintGrid(tubP, mT, NR, 2048, 1024, (x, y, z, fi, fj, o) => {
    let r = OL[0], g = OL[1], b = OL[2]; const ax = Math.abs(x);
    if (fi > iL0 + .6 && fi < iL1 - .6 && Math.abs(fj - H2) < qL - .6) { r = 20; g = 19; b = 17; }   // engine bay under the bonnet
    else if (y > 1.12 && ax < .715 && z > -.74 && z < 1.25) { r = 40; g = 37; b = 30; }             // cabin floor (dark interior)
    else if (ax > .45 && y < 1.3) {
      let k = 1; for (const z0 of [-.78, .08, .80]) k = Math.min(k, sst(.003, .006, Math.abs(z - z0)));
      const s = 1 - sst(-.002, .002, sdPoly(z, y, star)), sh = (.5 + .5 * k) * (.93 + .07 * sst(.3, .62, y));
      r = lerp(r * sh, 238, s); g = lerp(g * sh, 236, s); b = lerp(b * sh, 226, s); }
    o[0] = r; o[1] = g; o[2] = b; });
  const mTub = paint({ map: tubMap }), mPaint = paint({ color: hex(OL), side: THREE.DoubleSide });
  M(tubGeo, mTub);
  // bonnet: the top band of the tub from the grille to the windscreen, 4 mm above it, hinged at the glass (lifted when burnt)
  const lid = new THREE.Group(), hinge = V3(0, tubT(zs[iL1]), zs[iL1]); lid.position.copy(hinge); body.add(lid);
  { const tg = tubGeo.attributes, rows = []; for (let i = iL0; i <= iL1; i++) { const row = []; for (let j = H2 - qL; j <= H2 + qL; j++) { const k = i * NR + j; row.push([tg.position.getX(k) + tg.normal.getX(k) * .004 - hinge.x, tg.position.getY(k) + tg.normal.getY(k) * .004 - hinge.y, tg.position.getZ(k) + tg.normal.getZ(k) * .004 - hinge.z]); } rows.push(row); }
    M(gridGeo(rowsToP(rows), rows.length, rows[0].length), mPaint, lid);
    M(tube(zs.slice(iL0 + 1, iL1).filter((z, i) => i % 3 === 0).map(z => [0, tubS(z).yt + .012 - hinge.y, z - hinge.z]), .011, 60, 8), std('#a39e84', .4, { metalness: .3 }), lid); }

  // ── CABIN: loft with a raked front ring, windows = openings, dark lining and glass inside ──
  const gs = [s0, s0, ...stations(s0 + .05, sE, 0, .28, 0, 96, 16)], mG = gs.length;
  const ghP = rowsToP(gs.map((s, i) => seRing(ghS(s, i === 0 ? .014 : 0), H2).map(p => [p[0], p[1], ghZ(s, p[1]) + (i === 1 ? .02 : 0)]))), ghGeo = gridGeo(ghP, mG, NR, { seam: true });
  const ghMap = paintGrid(ghP, mG, NR, 1536, 1024, (x, y, z, fi, fj, o) => {
    let sd = 1; if (y > 1.2 && y < 1.72) { if (Math.abs(x) > .3 && z > -.85) sd = winSd(z, y); if (z > 1.0) sd = Math.min(sd, sdPoly(x, y, RW) - .035); }
    const gk = sst(-.002, .003, sd) * (1 - sst(.012, .016, sd)), ln = Math.min(sst(.003, .006, Math.abs(z - .80)), sst(.003, .006, Math.abs(z - .08))), sh = lerp(1, .5 + .5 * ln, y < 1.68 && Math.abs(x) > .3 ? 1 : 0);
    o[0] = lerp(OL[0] * sh, 24, gk); o[1] = lerp(OL[1] * sh, 25, gk); o[2] = lerp(OL[2] * sh, 21, gk); o[3] = clamp(.5 + sd / .03) * 255; });
  const mGh = paint({ map: ghMap, alphaTest: .5 });
  M(ghGeo, mGh);
  M(offsetGeo(ghGeo, -.022), std('#3d3b2f', .9, { map: ghMap, alphaTest: .5, side: THREE.BackSide }), body, false);
  const mGlass = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#10181a', roughness: .06, metalness: 0, opacity: .78, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4 }));
  const glass = []; { const o = M(offsetGeo(ghGeo, -.011), mGlass, body, false); o.receiveShadow = false; o.renderOrder = 3; glass.push(o); }
  // windscreen: a flat frame in the plane of the front ring with two openings, panes and seals
  { const windshieldZ = y => ghZ(s0, y), S0 = ghS(s0, .014), S1 = ghS(s0, .078), yb = 1.17, yp = 1.285;
    const half = seHalf(S0, 70).filter(p => p[1] >= yb), out = [[half[0][0], yb], ...half]; for (let i = half.length - 2; i >= 0; i--) out.push([-half[i][0], half[i][1]]); out.push([-half[0][0], yb]);
    const dens = pl => { const o = []; for (let i = 0; i < pl.length; i++) { const a = pl[i], b = pl[(i + 1) % pl.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .035)); for (let k = 0; k < n; k++) o.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]); } return o; };
    const ph = seHalf(S1, 70).filter(p => p[1] >= yp && p[0] >= .022), pane = chaikin(dens([[.022, yp], [ph[0][0], yp], ...ph, [.022, ph[ph.length - 1][1]]]), 2);
    const sh = new THREE.Shape(out.map(p => new THREE.Vector2(p[0], p[1]))), to3 = (g, dz) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, -p.getX(i), y, windshieldZ(y) + dz); } g.computeVertexNormals(); return g; };
    for (const sx of [1, -1]) sh.holes.push(new THREE.Path(pane.map(p => new THREE.Vector2(p[0] * sx, p[1]))));
    M(to3(new THREE.ShapeGeometry(sh), 0), mPaint);
    for (const sx of [1, -1]) { const g = to3(new THREE.ShapeGeometry(new THREE.Shape(pane.map(p => new THREE.Vector2(p[0] * sx, p[1])))), .012), o = M(g, mGlass, body, false); o.receiveShadow = false; o.renderOrder = 3; glass.push(o);
      M(tube(pane.filter((p, i) => i % 2 === 0).map(p => [p[0] * sx, p[1], windshieldZ(p[1]) - .003]), .0085, 140, 6, true), std('#1b1c18', .7)); } }
  // drip rail over the windows + belt moulding under them (highlight lines on the side)
  const ghPt = (z, y, sx) => { let a = s0, b = sE; for (let k = 0; k < 28; k++) { const m = (a + b) / 2; if (ghZ(m, y) < z) a = m; else b = m; } const s = (a + b) / 2; return [sx * seX(ghS(s), y), y, z]; };
  for (const sx of [1, -1]) { const dr = [], bl = []; for (let i = 0; i <= 40; i++) { const z = lerp(-.50, 1.0, i / 40), y = lerp(1.675, 1.69, sst(-.5, -.1, z)) - .30 * Math.pow(sst(.5, 1.5, z), 1.5), p = ghPt(z, y, sx); p[0] += sx * .006; dr.push(p); }
    M(tube(dr, .0095, 120, 8), mPaint);
    for (let i = 0; i <= 30; i++) { const z = lerp(-.86, 1.3, i / 30), y = 1.215 - .2 * Math.pow(sst(.7, 1.4, z), 2); bl.push([sx * (Math.max(seX(tubS(z), y), seX(ghS(Math.max(z, s0)), y)) + .004), y, z]); }
    M(tube(bl, .011, 120, 8), mPaint); }

  // ── WINGS: a dome over each wheel, the outer edge follows the wheel cut-out and has a rolled lip ──
  const arch = (z, zc, lo) => { const d = z - zc, Ra = .455; return Math.abs(d) < Ra ? Math.max(lo, DIM.R + Math.sqrt(Ra * Ra - d * d)) : lo; };
  function fender(sx, F) {
    const zf = stations(F.z0, F.z1, F.R0, F.R1, 14, 46, 10), NS = 44, rows = [], lip = [], e = 2 / 2.4;
    for (const z of zf) { const f = Math.min(capF(z - F.z0, F.R0, 3.4), capF(F.z1 - z, F.R1, 2.3)), hc = F.hc(z), xc = F.xc(z), wx = F.wx(z), y0 = Math.max(hc - F.drop, .33);
      const sec = q => { if (q <= .8) { const ph = q / .8 * PI, c = Math.cos(ph), s = Math.sin(ph); return [xc - wx * Math.sign(c) * Math.pow(Math.abs(c), e), y0 + (hc - y0) * Math.pow(s, e)]; } const t = (q - .8) / .2; return [xc + wx - .03 * t * t, lerp(y0, .29, t)]; };
      const yl = F.yl(z); let qa = .4, qb = 1; for (let k = 0; k < 30; k++) { const qm = (qa + qb) / 2; if (sec(qm)[1] > yl) qa = qm; else qb = qm; }
      const qs = (qa + qb) / 2, row = []; for (let j = 0; j < NS; j++) { const [x, y] = sec(qs * j / (NS - 1)); row.push([sx * (F.cx + f * (x - F.cx)), F.yC + f * (y - F.yC), z]); }
      rows.push(row); if (f > .45) lip.push([row[NS - 1][0] + sx * .004, row[NS - 1][1] + .004, z]); }
    M(gridGeo(rowsToP(rows), rows.length, NS, { flip: sx > 0 }), mPaint); M(tube(lip, .014, 160, 8), mPaint);
  }
  const FF = { z0: -2.03, z1: -.05, R0: .34, R1: .10, yC: .66, cx: .655, drop: .44, hc: curve([[-2.03, .88], [-1.8, .92], [-1.45, .95], [-1.1, .885], [-.8, .70], [-.5, .50], [-.25, .40], [-.05, .365]]),
    xc: curve([[-2.03, .645], [-1.1, .655], [-.75, .72], [-.3, .815], [-.05, .825]]), wx: curve([[-2.03, .255], [-1.1, .245], [-.75, .18], [-.3, .085], [-.05, .075]]), yl: z => arch(z, DIM.zF, z < DIM.zF ? .40 : .335) };
  const FR = { z0: .42, z1: 2.0, R0: .32, R1: .22, yC: .58, cx: .70, drop: .42, hc: curve([[.42, .76], [.8, .85], [1.11, .875], [1.45, .82], [1.8, .68], [2.0, .56]]),
    xc: curve([[.42, .72], [1.2, .72], [1.6, .705], [2.0, .67]]), wx: curve([[.42, .18], [1.2, .18], [1.6, .16], [2.0, .125]]), yl: z => arch(z, DIM.zR, z < DIM.zR ? .335 : lerp(.36, .46, sst(1.5, 1.95, z))) };
  for (const sx of [1, -1]) { fender(sx, FF); fender(sx, FR); }

  // ── running boards, underbody, brake drums ──
  const mRubber = std('#1b1b1c', .88), mDark = std('#15160f', .9, { side: THREE.DoubleSide }), mIron = sootify(std('#34332e', .7, { metalness: .3 }), uB, .6);
  const mKhaki = sootify(std('#a39e84', .42, { metalness: .28 }), uB, .85);
  for (const sx of [1, -1]) { M(new RoundedBoxGeometry(.22, .075, 1.75, 3, .02).translate(sx * .79, .30, -.075), sootify(std('#2a2b24', .8), uB, .7));
    M(new RoundedBoxGeometry(.012, .03, 1.4, 2, .005).translate(sx * .899, .318, -.075), mKhaki); }
  M(new THREE.BoxGeometry(1.2, .06, 3.4).translate(0, .27, 0), mDark);
  for (const sx of [1, -1]) for (const z of [DIM.zF, DIM.zR]) { M(new THREE.CylinderGeometry(.125, .125, .09, 28).rotateZ(PI / 2).translate(sx * (DIM.track - .075), DIM.R, z), mIron); M(new THREE.CylinderGeometry(.03, .03, .5, 12).rotateZ(PI / 2).translate(sx * (DIM.track - .3), DIM.R, z), mIron); }

  // ── WHEELS: tyre (rounded profile with grooves), steel rim in body colour, domed hub cap ──
  const rb = .218, tyreG = (() => { const pr = [], rc = (DIM.R + rb) / 2, hr = (DIM.R - rb) / 2, n = 150, e = 2 / 3.0; for (let i = 0; i <= n; i++) { const a = -PI + .3 + i / n * (TAU - .6), c = Math.cos(a), s = Math.sin(a); let r = rc + hr * Math.sign(c) * Math.pow(Math.abs(c), e); const y = .1 * Math.sign(s) * Math.pow(Math.abs(s), e);
      if (c > .55) for (const gy of [-.062, -.022, .022, .062]) r -= .011 * (1 - sst(.003, .008, Math.abs(y - gy))); pr.push([r, y]); } return lathe(pr, 64); })();
  const rimG = lathe([[rb + .012, .05], [rb + .015, .082], [rb + .004, .091], [rb - .012, .086], [rb - .034, .064], [.155, .048], [.128, .05], [.112, .062]], 56);
  const capG = (() => { const pr = [[.118, .058], [.112, .066]]; for (let i = 1; i <= 10; i++) { const a = i / 10 * PI / 2; pr.push([.108 * Math.cos(a), .066 + .05 * Math.sin(a)]); } return lathe(pr, 48); })();
  const mCap = sootify(new THREE.MeshPhysicalMaterial({ color: '#8d8b6c', roughness: .3, metalness: .35, clearcoat: .4, clearcoatRoughness: .2 }), uB), wheelList = [];
  for (const sx of [-1, 1]) for (const z of [DIM.zF, DIM.zR]) { const w = new THREE.Group(); w.position.set(sx * DIM.track, DIM.R, z); w.rotation.z = sx > 0 ? -PI / 2 : PI / 2; wheels.add(w); wheelList.push(w);
    M(tyreG, mRubber, w); M(rimG, mPaint, w); M(capG, mCap, w); M(new THREE.CircleGeometry(rb + .02, 40).rotateX(PI / 2).translate(0, -.07, 0), mDark, w); }
  const wheelFL = wheelList[0];
  const makeWheel = () => { const w = new THREE.Group(); M(tyreG, mRubber, w); M(rimG, mPaint, w); M(capG, mCap, w); M(new THREE.CircleGeometry(rb + .02, 40).rotateX(PI / 2).translate(0, -.07, 0), mDark, w); return w; };   // loose wheel: axis = local Y, hub cap toward +Y, radius DIM.R

  // ── BUMPERS with overriders, the plate with two stars ──
  const bumpers = [];
  for (const [zb, dir] of [[-2.10, 1], [2.10, -1]]) { const b = new THREE.Group(); b.position.set(0, .42, zb); body.add(b); bumpers.push(b);
    const pts = []; for (let i = 0; i <= 24; i++) { const x = lerp(-.92, .92, i / 24); pts.push([x, 0, dir * .22 * Math.pow(Math.abs(x) / .92, 3)]); }
    const g = tube(pts, .027, 90, 14); g.scale(1, 1.9, 1); { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const x = n.getX(i), y = n.getY(i) / 1.9, z = n.getZ(i), l = Math.hypot(x, y, z); n.setXYZ(i, x / l, y / l, z / l); } }
    M(g, mKhaki, b);
    for (const sx of [1, -1]) { M(new THREE.SphereGeometry(.027, 14, 10).scale(1, 1.9, 1).translate(sx * .92, 0, dir * .22), mKhaki, b); M(new THREE.CapsuleGeometry(.03, .13, 6, 14).translate(sx * .33, .012, -dir * .028), mKhaki, b);
      M(new THREE.BoxGeometry(.05, .04, .3).translate(sx * .47, -.01, dir * .17), mIron, b); } }
  { const t = ctx.util.canvasTex(512, 220, (c, w, h) => { c.fillStyle = '#b3261f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9e2d2'; c.lineWidth = 9; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#f2ede2';
      for (const cx of [w * .31, w * .69]) { c.beginPath(); starPts(cx, h * .5, 62, 25).forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], h - p[1])); c.closePath(); c.fill(); } });
    const mp = sootify(std('#8f2019', .5), uB, .8), mf = sootify(std('#ffffff', .45, { map: t }), uB, .8);
    M(new THREE.BoxGeometry(.36, .155, .014), [mp, mp, mp, mp, mp, mf], bumpers[0]).position.set(0, -.05, -.042); }

  // ── GRILLE: curved horizontal slats in body colour, dark backing, centre bar ──
  { const gz = (x, y) => -1.975 + .07 * Math.pow(clamp((y - .46) / .5), 1.5) + .09 * (x / .42) ** 2, sxAt = y => lerp(.385, .41, clamp((y - .5) / .42)), L_ = [[], []], NB = 7;
    for (let i = 0; i < NB; i++) { const y = .505 + i * .069, sx = sxAt(y), pts = []; for (let k = 0; k <= 16; k++) { const x = lerp(-sx, sx, k / 16); pts.push([x, y, gz(x, y) - .02]); } M(tube(pts, .019, 48, 10), mKhaki); L_[0].push([-sx, y, gz(sx, y) - .016]); L_[1].push([sx, y, gz(sx, y) - .016]); }
    for (const l of L_) M(tube([[l[0][0], .455, l[0][2] + .004], ...l, [l[NB - 1][0], .965, l[NB - 1][2] + .004]], .02, 40, 8), mPaint);
    { const pts = []; for (let k = 0; k <= 12; k++) { const x = lerp(-.41, .41, k / 12); pts.push([x, .972, gz(x, .972) - .014]); } M(tube(pts, .024, 40, 8), mPaint); }
    { const pts = []; for (let k = 0; k <= 10; k++) { const y = lerp(.45, .985, k / 10); pts.push([0, y, gz(0, y) - .04]); } M(tube(pts, .022, 30, 8), mKhaki); }
    const rows = []; for (let i = 0; i <= 12; i++) { const y = lerp(.44, .985, i / 12), sx = sxAt(y) + .012, row = []; for (let k = 0; k <= 16; k++) { const x = lerp(-sx, sx, k / 16); row.push([x, y, gz(x, y) + .008]); } rows.push(row); }
    M(gridGeo(rowsToP(rows), 13, 17, { flip: true }), mDark);
    const ap = []; for (let i = 0; i <= 6; i++) { const row = []; for (let k = 0; k <= 32; k++) { const x = lerp(-.6, .6, k / 32); row.push([x, lerp(.34, .82, i / 6), -1.875 + .3 * Math.pow(Math.abs(x) / .85, 3.5)]); } ap.push(row); }
    M(gridGeo(rowsToP(ap), 7, 33, { flip: true }), mPaint); }   // apron between the wings under the grille

  // ── HEAD LAMPS: teardrop pods on the wings, bezel, domed lens; tail lamps; door handles; side mirror ──
  const mLens = new THREE.MeshStandardMaterial({ color: '#cfcdc0', roughness: .16, emissive: '#fff0c4', emissiveIntensity: .03 }), lenses = [];
  for (const sx of [1, -1]) { const h = new THREE.Group(); h.position.set(sx * .64, .755, -1.99); body.add(h);
    { const pr = [[0, -.36]]; for (let i = 1; i <= 16; i++) { const t = -.36 + .36 * i / 16; pr.push([.114 * Math.sqrt(1 - (t / .36) ** 2), t]); } pr.push([.114, .012]); M(lathe(pr, 40).rotateX(-PI / 2), mPaint, h); }
    M(lathe([[.114, .008], [.119, .022], [.11, .036], [.096, .032], [.094, .016]], 40).rotateX(-PI / 2), mKhaki, h);
    { const pr = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; pr.push([.096 * Math.cos(a), .02 + .015 * Math.sin(a)]); } lenses.push(M(lathe(pr, 40).rotateX(-PI / 2), mLens, h)); } }
  const mTail = sootify(std('#a3251d', .3), uB, .8);
  for (const sx of [1, -1]) { M(new THREE.SphereGeometry(.036, 16, 12).scale(1, 1.25, .7).translate(sx * .69, .62, 1.992), mTail); M(new THREE.TorusGeometry(.038, .008, 8, 20).scale(1, 1.25, 1).translate(sx * .69, .62, 1.982), mKhaki);
    for (const z of [-.10, .68]) { const y = 1.0, x = sx * (seX(tubS(z), y) + .022); M(new THREE.CapsuleGeometry(.0105, .085, 4, 10).rotateX(PI / 2).translate(x, y, z), mKhaki); for (const dz of [-.035, .035]) M(new THREE.CylinderGeometry(.007, .009, .024, 8).rotateZ(PI / 2).translate(x - sx * .011, y, z + dz), mKhaki); } }
  { const p = ghPt(-.74, 1.32, -1); M(tube([[p[0] + .01, 1.29, -.76], [p[0] - .05, 1.32, -.78], [p[0] - .085, 1.365, -.79]], .008, 16, 8), mKhaki);
    M(lathe([[0, -.012], [.058, -.012], [.064, 0], [.058, .012], [0, .012]], 28).rotateX(PI / 2).translate(p[0] - .088, 1.38, -.79), mKhaki); }

  // ── INTERIOR: seats, dashboard, steering wheel (only hinted through the dark glass) ──
  { const mSeat = sootify(std('#7d654a', .8), uB, .9), mWheel = std('#2a2622', .5);
    M(new RoundedBoxGeometry(1.26, .52, .16, 4, .06).rotateX(.16).translate(0, 1.22, -.10), mSeat); M(new RoundedBoxGeometry(1.22, .5, .17, 4, .06).rotateX(.2).translate(0, 1.20, .93), mSeat);
    M(new RoundedBoxGeometry(1.3, .12, .2, 3, .04).translate(0, 1.265, -.67), std('#4a4636', .7));
    const sw = new THREE.Group(); sw.position.set(-.36, 1.38, -.45); sw.rotation.x = -1.02; body.add(sw); M(new THREE.TorusGeometry(.165, .013, 10, 40), mWheel, sw);
    for (let i = 0; i < 3; i++) M(new THREE.CylinderGeometry(.008, .008, .165, 6).translate(0, .0825, 0).rotateZ(i * TAU / 3 + PI), mWheel, sw);
    M(new THREE.CylinderGeometry(.016, .016, .3, 8).rotateX(PI / 2).translate(0, 0, -.15), mWheel, sw); }

  // ── RIBBON around the body (pulled tight = convex hull of the section), band along the back, BOW, TAG ──
  const mRed = sootify(new THREE.MeshPhysicalMaterial({ color: '#b3271e', roughness: .5, sheen: .5, sheenRoughness: .4, sheenColor: '#ff8a70', side: THREE.DoubleSide }), uB, .92, .2), zr = DIM.zRibbon, RW_ = .17, NK = 7;
  { const sl = z => { const hl = hull([...seRing(tubS(z), 40), ...seRing(ghS(z), 40), [.90, .262], [.90, .338], [-.90, .262], [-.90, .338]]); let i0 = 0; hl.forEach((p, i) => { if (p[0] > hl[i0][0] + 1e-9 || (Math.abs(p[0] - hl[i0][0]) < 1e-9 && p[1] < hl[i0][1])) i0 = i; });
      return resample([[.72, .25], ...hl.slice(i0), ...hl.slice(0, i0), [-.72, .25]], 170); }, S3 = [sl(zr - RW_ / 2), sl(zr), sl(zr + RW_ / 2)], rows = [];
    for (let i = 0; i < 170; i++) { const row = []; for (let k = 0; k < NK; k++) { const f = k / (NK - 1), a = f < .5 ? 0 : 1, t = f * 2 - a, A = S3[a], B = S3[a + 1], off = .006 + .006 * (1 - (2 * f - 1) ** 2), nx = lerp(A.nrm[i][0], B.nrm[i][0], t), ny = lerp(A.nrm[i][1], B.nrm[i][1], t);
        row.push([lerp(A.pts[i][0], B.pts[i][0], t) + nx * off, lerp(A.pts[i][1], B.pts[i][1], t) + ny * off, zr + (f - .5) * RW_]); } rows.push(row); }
    M(gridGeo(rowsToP(rows), 170, NK, { flip: true }), mRed); }
  { const rows = [], zl = []; for (let z = zr; z < 1.968; z += .016) zl.push(z);
    const prof = x => { const p = zl.map(z => [z, topY(x, z)]); p.push([1.99, .60], [1.998, .50], [1.998, .34]); return p; }, c = prof(0);   // normals from the direction of the centre line only
    const cn = c.map((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; return [-dy / l, dz / l]; });
    for (let k = 0; k < NK; k++) { const f = k / (NK - 1), x = (f - .5) * RW_, p = prof(x), off = .007 + .006 * (1 - (2 * f - 1) ** 2); p.forEach((q, i) => { (rows[i] = rows[i] || []).push([x, q[1] + cn[i][1] * off, q[0] + cn[i][0] * off]); }); }
    M(gridGeo(rowsToP(rows), rows.length, NK, { flip: true }), mRed); }
  const bow = new THREE.Group(), bowY = topY(0, zr) + .085; bow.position.set(0, bowY, zr); body.add(bow);
  { const A = .56, B = .50, ps = .56, NT = 56;
    for (const sx of [1, -1]) { const rows = []; for (let i = 0; i <= NT; i++) { const t = i / NT, a = A * Math.sin(PI * t), b = B / 2 * Math.sin(TAU * t), da = A * PI * Math.cos(PI * t), db = B * PI * Math.cos(TAU * t), dl = Math.hypot(da, db) || 1, na = -db / dl, nb = da / dl, w = .14 + .20 * Math.pow(Math.sin(PI * t), .8), row = [];
        for (let k = 0; k < NK; k++) { const f = k / (NK - 1), off = .016 * (1 - (2 * f - 1) ** 2) - (f - .5) * w * .42 * Math.sin(PI * t), aa = a + na * off + .035, bb = b + nb * off; row.push([sx * (aa * Math.cos(ps) - bb * Math.sin(ps)), aa * Math.sin(ps) + bb * Math.cos(ps), (f - .5) * w]); } rows.push(row); }
      M(gridGeo(rowsToP(rows), NT + 1, NK, { flip: sx < 0 }), mRed, bow); }
    M(new THREE.SphereGeometry(1, 24, 16).scale(.11, .085, .125).translate(0, .012, 0), mRed, bow); }
  // bow tails: two bands lie on the roof slanting back, the notched ends flutter (function of time)
  const tails = [];
  for (const sx of [1, -1]) { const NTL = 18, NL = 5, P = new Float32Array(NTL * NL * 3), g = gridGeo(P, NTL, NL, { flip: sx > 0 }), d = [sx * .55, .835], pp = [-sx * .835, .55]; M(g, mRed); tails.push({ g, P, NTL, NL, d, pp, sx }); }
  const tailPose = t => { for (const T of tails) { for (let i = 0; i < T.NTL; i++) for (let k = 0; k < T.NL; k++) { const f = k / (T.NL - 1) - .5, s = Math.min(i / (T.NTL - 1) * .52, .52 - (i === T.NTL - 1 ? .07 * (1 - Math.abs(f) * 2) : 0)), x = T.sx * .04 + T.d[0] * s + T.pp[0] * f * .14, z = zr + .05 + T.d[1] * s + T.pp[1] * f * .14;
        const y = topY(x, z) + .022 + .05 * Math.exp(-((s / .09) ** 2)) + (.012 + .02 * (s / .52) ** 2 * (1 - uB.value)) * (1 + Math.sin(TAU * 1.35 * t - s * 11 + T.sx * 1.3 + f * 1.5)) * (s / .52); const q = (i * T.NL + k) * 3; T.P[q] = x; T.P[q + 1] = y; T.P[q + 2] = z; }
      T.g.attributes.position.needsUpdate = true; T.g.computeVertexNormals(); } };
  // tag: a string from the knot over the roof edge down the left side, the paper "NEW" tag swings about its hanging point
  const mString = std('#cbbd9c', .8), tagPivot = V3(0, 0, 0), tag = new THREE.Group(), tagNew = new THREE.Group(), tagBurnt = new THREE.Group();
  { const zt = zr - .135, S = ghS(zt), hp = seHalf(S, 60).filter(p => p[1] >= 1.62), pl = resample(hp.map(p => [-p[0], p[1]]).reverse(), 24);   // from the top of the roof down the left side
    const pts = [[0, bowY - .03, zr - .06], ...pl.pts.map((p, i) => [p[0] + pl.nrm[i][0] * .007, p[1] + pl.nrm[i][1] * .007, zt])].map(p => V3(...p));
    tagPivot.copy(pts[pts.length - 1]).add(V3(-.022, -.005, 0)); pts.push(tagPivot.clone()); M(tube(pts, .0035, 80, 6), mString, body, false);
    tag.position.copy(tagPivot); tag.rotation.order = 'ZXY'; body.add(tag); M(new THREE.CylinderGeometry(.003, .003, .10, 6).translate(0, -.05, 0), mString, tag, false);
    const face = new THREE.Group(); face.rotation.y = -PI / 2; face.position.y = -.10; tag.add(face); face.add(tagNew, tagBurnt);
    const TW = .29, TH = .60, outline = c => { c.moveTo(-TW / 2 + .07, .04); c.lineTo(TW / 2 - .07, .04); c.lineTo(TW / 2, -.025); c.lineTo(TW / 2, .04 - TH + .014); c.absarc(TW / 2 - .014, .04 - TH + .014, .014, 0, -PI / 2, true); c.lineTo(-TW / 2 + .014, .04 - TH); c.absarc(-TW / 2 + .014, .04 - TH + .014, .014, -PI / 2, -PI, true); c.lineTo(-TW / 2, -.025); c.closePath(); return c; };
    const sh = outline(new THREE.Shape()); { const h = new THREE.Path(); h.absarc(0, 0, .014, 0, TAU, true); sh.holes.push(h); }
    const mPaper = std('#e6dcc0', .9); M(new THREE.ExtrudeGeometry(sh, { depth: .004, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -.002), mPaper, tagNew);
    M(new THREE.TorusGeometry(.02, .005, 8, 20).translate(0, 0, .003), std('#9a7a50', .6), tagNew);
    const draw = (c, w, h, burn) => { const R = ctx.util.rng(77), X = x => (x / TW + .5) * w, Y = y => (.04 - y) / TH * h; c.clearRect(0, 0, w, h); c.save(); c.beginPath();
      if (burn) { c.moveTo(0, 0); c.lineTo(w, 0); let y = h * .50; c.lineTo(w, y); for (let x = w; x >= 0; x -= w / 22) { y = h * (.47 + .12 * R() + .10 * (1 - x / w)); c.lineTo(x, y); } c.closePath(); c.clip(); c.beginPath(); }
      const o = { moveTo: (x, y) => c.moveTo(X(x), Y(y)), lineTo: (x, y) => c.lineTo(X(x), Y(y)), absarc: (x, y, r, a0, a1) => c.arc(X(x), Y(y), r / TW * w, -a0, -a1, false), closePath: () => c.closePath() }; outline(o); c.clip();
      c.fillStyle = '#e9dfc4'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,96,60,.55)'; c.lineWidth = w * .022; c.beginPath(); outline(o); c.stroke();
      c.translate(w / 2, h * .56); c.rotate(PI / 2); c.fillStyle = '#17161a'; c.font = `900 ${Math.round(w * .56)}px "Arial Black", "Helvetica Neue", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NEW', 0, w * .02); c.restore();
      if (burn) { const g = c.createLinearGradient(0, h * .2, 0, h * .66); g.addColorStop(0, 'rgba(60,34,14,0)'); g.addColorStop(.55, 'rgba(70,38,14,.75)'); g.addColorStop(1, 'rgba(12,9,7,1)'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over'; } };
    const tN = ctx.util.canvasTex(320, 662, (c, w, h) => draw(c, w, h, false)), tB = ctx.util.canvasTex(320, 662, (c, w, h) => draw(c, w, h, true));
    const pg = new THREE.PlaneGeometry(TW, TH).translate(0, .04 - TH / 2, 0);
    M(pg.clone().translate(0, 0, .0034), std('#ffffff', .9, { map: tN, alphaTest: .5 }), tagNew, false);
    M(pg, std('#ffffff', .95, { map: tB, alphaTest: .5, side: THREE.DoubleSide }), tagBurnt); }

  // ── states, time ──
  let B = -1;
  function set({ burnt = 0 } = {}) { const b = clamp(burnt), on = b >= .5; if (b === B) return; B = b; uB.value = b;
    for (const m of paints) m.clearcoat = .5 * (1 - b); mCap.clearcoat = .4 * (1 - b); mCap.metalness = lerp(.35, .1, b); mRed.sheen = .5 * (1 - b); mLens.emissiveIntensity = on ? 0 : .03; mLens.color.set(on ? '#3a362c' : '#cfcdc0');
    for (const o of glass) o.visible = !on; wheelFL.visible = !on; tagNew.visible = !on; tagBurnt.visible = on;
    lid.rotation.set(on ? .86 : 0, 0, on ? .07 : 0); body.rotation.set(on ? -.047 : 0, 0, on ? .105 : 0); body.position.y = on ? -.045 : 0;
    bumpers[0].rotation.z = on ? -.09 : 0; bumpers[0].position.y = on ? .39 : .42; bow.scale.set(1, on ? .72 : 1, 1); bow.rotation.z = on ? .14 : 0; tailPose(0); }
  function update(t) { const a = -.58 + .10 * Math.sin(TAU * .45 * t) + .035 * Math.sin(TAU * 1.07 * t + 1.1), on = B >= .5;
    tag.rotation.set(on ? -.12 : a, on ? .25 : .13 * Math.sin(TAU * .62 * t + .5), -.30 + (on ? 0 : .03 * Math.sin(TAU * .45 * t + 1.7)));
    bow.rotation.x = on ? 0 : .025 * Math.sin(TAU * .8 * t + .4); tailPose(t); }
  set({ burnt }); update(0);

  G.position.copy(pos.isVector3 ? pos : V3(...pos)); G.rotation.y = yaw; (parent === undefined ? ctx.scene : parent)?.add(G); G.updateMatrixWorld(true);
  const A = (x, y, z) => V3(-z, y, x);   // build frame → group frame
  const anchors = { bumper: A(-.56, .368, -2.045), stand: A(-1.6, 0, -.36), star: A(-.8, .78, -.36), wheelFL: A(-DIM.track - .09, DIM.R, DIM.zF), bow: A(0, bowY, zr), hood: A(0, 1.2, -1.4) };
  return { group: G, update, set, anchors, standYaw: PI / 2, dims: DIMS, makeWheel, parts: { frame, body, wheels, lid, bow, tag, wheelFL } };
}

// ── demo: ?m=props/staff_car on the sheet stage (world/showcase.js); views listed in the header ──
// t7–t13 reproduce the original turntable sheet: the camera stands at +Z (16.5 m, fov 27, aimed at 1 m height) and the car turns. In the studio (&st=studio) they also match the
// studio of that sheet (a fair before/after): no hemisphere fill, the AO radius of its 4.6 m cove. The tag swings with the time of the original stills (t − 7).
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const car = await build(ctx, { parent: null }), d = 16.5, ty = 1.0;
  let S = null; const sheetLight = () => { if (S && ctx.state() === 'studio') { S.hemi.intensity = 0; ctx.post.P.aoRad = .736; } };
  const turn = [[142, 13], [90, 3], [180, 3], [-38, 15], [0, 80], [142, 13, 1], [-38, 15, 1]].map(([yaw, pitch, burnt = 0]) => { const p = pitch * PI / 180;
    return { pos: [0, ty + Math.sin(p) * d, Math.cos(p) * d], look: [0, ty, 0], fov: 27, set: () => { sheetLight(); car.group.rotation.y = yaw * PI / 180 + PI / 2; car.set({ burnt }); } }; });
  // features: the burnt car from the front three-quarter; the tag close-up with the car turned by π, so the driver's side (tag) faces the camera and the sheet sun
  const views = [...turn, { pos: [8.6, 2.6, 8.4], look: [0, .75, 0], fov: 34, set: () => car.set({ burnt: 1 }) },
    { pos: [-.9, 1.75, 3.0], look: [-.06, 1.4, .72], fov: 34, set: () => { car.group.rotation.y = PI; } }];
  S = await showcase(ctx, car.group, { front: 'x', views, onView: () => { car.group.rotation.y = 0; car.set({ burnt: 0 }); } });
  return { ...S, update(t) { S.update(t); car.update(t >= 7 && t < 14 ? t - 7 : t); } };
}
