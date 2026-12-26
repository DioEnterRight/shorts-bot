// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/road_vehicles.js: town traffic v2: the passenger cars of props/cars.js plus a white panel van with a green stripe, a red-and-cream city bus, a light-blue scooter
// and four bicycles (city, ladies' with a basket, cargo bike, child's), clean stylised 3D. The one import a film needs for street traffic.
// car(ctx, kind, { color, parent }) → { group, kind, set({ wheel, lights, brake, steer, win }), anchors: { driver, window: { c, n, w, h }, front, rear }, dims: { L, W, H, wheelR } }
//   kind: 'hatch3', 'compact5', 'hatchY', 'estate' (forwarded to props/cars.js), 'van' (white panel van with a green stripe and a sliding door), 'bus' (red-and-cream two-axle city bus,
//   blank destination display, three doors on the right side), 'scooter' (light-blue step-through scooter; anchors add seat and bars, window = null).
//   set(): wheel = wheel rotation (rad, = distance driven / wheelR), lights 0–1 (head and tail lamps), brake 0–1 (brake lamps), steer = front wheel angle (rad, + = to the left),
//          win = the driver's window lowered 0–1 (van, bus). The scooter's steer turns the whole front (handlebar, shield, mudguard, front wheel) about the steering axis.
//   anchors (group-local): driver = the driver's head, window = the driver's window opening (c = centre, n = outward normal, w × h in m), front / rear = middle of the bumpers at 0.5 m.
// bike(ctx, kind, { color, parent }) → { group, set({ wheel, lean }) → { crank }, kind, anchors: { saddle, bars, pedal, crankLen }, dims: { L, wheelR } }
//   kind: 'city' (black, rear rack), 'ladies' (mint step-through, wicker basket), 'cargo' (blue box bike with a long front), 'kid' (red, small). wheel = rear wheel rotation (rad;
//   the front wheel follows by the radius ratio, the cranks turn at 0.45 × wheel and set() returns that angle for a rider's feet), lean = roll (rad, + = toward +Z).
// build(ctx, { kind, color }) = bike() for a bicycle kind, else car(). Geometry is built once per kind (cache) and shared by all copies; colour and lamp materials are per copy.
// Units and axes: metres; origin = ground under the middle of the vehicle, FRONT = +X, Y up, the driver's (left) side = −Z (traffic on the right). Wheels touch y = 0.
// Van and bus shape: a LOFT of horizontal rings (plan view at height y: front and rear are quarter superellipses, straight sides with a tumblehome, rounded into a crowned roof).
//   Windows, bumpers, strips, the dark window band and the cream roof are cells of one grid (glass recessed, bumpers raised); lamps, lines and small parts are projected by rays.
//   Van: 9 draw calls; bus: 10 (body paint, cream roof paint, trim, glass, driver's window, head lamps, tail lamps, chrome, tyres, rims).
// No maker names, badges, bus company names or route numbers: plain yellow number plates, a plain chrome disc on the van's grille, an empty dark destination display on the bus.
// demo: ?m=props/road_vehicles (world/showcase.js stage, front = +X; &k=van makes the van the sheet asset, default the bus)  t0–3 sheet · t4–6 light strip (yard, grey, moon)
//   · then the cameras of the original model sheet: t7 van front three-quarter (steer .25) · t8 van rear three-quarter (brake) · t9 bus right side · t10 bus front three-quarter (steer .2)
//   · t11 bus rear three-quarter (brake) · t12 scooter and the four bicycles · t13 all seven motor vehicles in a row · t14 traffic on the main street of sets/town.js in 'town_noon'
//   (bus, van, two cars, scooter, two bicycles; world/states_town.js). Before/after boards render t7–t13 with &st=studio (the studio of the original sheet).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as C2 from './cars.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const { G } = M, PI = Math.PI;
// paint colours of the kinds (sRGB hex)
export const PAL = { carWhite: '#ecebe6', busRed: '#b5161e', busCream: '#efe4c4', scooter: '#6fb4e8' };

// ── geometry helpers: everything as position + normal (+ vertex colour), so each material merges into one mesh ──
const col = h => new THREE.Color(h);
function clean(g, c) { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (c) { const cc = col(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return g; }
const merge = (list, c) => { const l = list.filter(Boolean).map(g => clean(g, c)); return l.length ? mergeGeometries(l, false) : null; };
// coloured trim pieces: [[geo, colour], …] → one geometry with vertex colours
const paintVC = list => list.length ? mergeGeometries(list.map(([g, c]) => clean(g, c)), false) : null;
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) => { const S = s == null ? [1, 1, 1] : Array.isArray(s) ? s : [s, s, s];
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(...S))); return g; };
const box = (w, h, d, r, x, y, z, rx, ry, rz) => at(G.rbox(w, h, d, r ?? Math.min(.02, w / 3, h / 3, d / 3)), x, y, z, rx, ry, rz);
const cyl = (r1, r2, h, x, y, z, rx = 0, ry = 0, rz = 0, n = 16) => at(new THREE.CylinderGeometry(r1, r2, h, n), x, y, z, rx, ry, rz);
const tube = (pts, r, n = 8) => G.tube(pts, r, n);
// polygon [[x, y, r], …] → THREE.Shape / Path with rounded corners (r = corner radius)
function rpath(pts, P = THREE.Shape) { const s = new P(), n = pts.length, V = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < n; i++) { const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], r = p[2] || 0;
    if (!r) { i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]); continue; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), p1 = V(p, a, Math.min(r, la * .48) / la), p2 = V(p, b, Math.min(r, lb * .48) / lb);
    i ? s.lineTo(...p1) : s.moveTo(...p1); s.quadraticCurveTo(p[0], p[1], ...p2); }
  s.closePath(); return s; }
// side profile (x, y) extruded across the width w (z = z0 ± w/2), edges rounded by b (the outline stays exactly on the profile); warp(v) bends the vertices before the smooth normals
function slab(shape, w, b = .05, { seg = 4, cs = 8, z0 = 0, warp } = {}) { const bt = Math.min(b, w / 2 - .001), d = Math.max(.001, w - 2 * bt);
  let g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: b > 0, bevelThickness: bt, bevelSize: b * .85, bevelOffset: -b * .85, bevelSegments: b > 0 ? seg : 1, curveSegments: cs, steps: 1 });
  g.translate(0, 0, z0 - d / 2); g.deleteAttribute('uv'); g.deleteAttribute('normal');
  if (warp) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); warp(v); p.setXYZ(i, v.x, v.y, v.z); } }
  g = mergeVertices(g, 1e-5); g.computeVertexNormals(); return g.toNonIndexed(); }

// ── materials (shared by all copies) ──
const trimMat = () => M.memo('veh_trim', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0, envMapIntensity: 1 }));
const rubber = () => M.memo('veh_rubber', () => new THREE.MeshStandardMaterial({ color: col('#1a1b1d'), roughness: .8, metalness: 0, envMapIntensity: .6 }));
const lampMat = (base, emi) => new THREE.MeshPhysicalMaterial({ color: col(base), roughness: .1, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.7, emissive: col(emi), emissiveIntensity: 0 });
const T = { blk: '#1c1d20', blk2: '#2a2b2f', seat: '#4b4d54', seatL: '#5c5f66', dash: '#26272b', plate: '#f2b90c', orange: '#ff8a1a', grey: '#8d9198', chrome: '#c9ccd2', green: '#1f8a3c', wick: '#b88447', brown: '#5a3a22', cream: '#efe6cc', white: '#e9e8e2' };

// ── wheel (scooter): tyre (rubber) + rim (steel) with holes and nuts (so the rotation reads); wheel axis = Z, outer face toward +Z ──
const wheelCache = new Map();
function wheelGeo(R, tw, hub = 'steel') { const k = R + '_' + tw + hub; if (wheelCache.has(k)) return wheelCache.get(k);
  const ri = R * .66, h = tw / 2, tire = G.lathe([[ri, -h * .92], [R * .9, -h], [R * .975, -h * .9], [R, -h * .6], [R, h * .6], [R * .975, h * .9], [R * .9, h], [ri, h * .92], [ri * .98, 0], [ri, -h * .92]], 36);
  // tyre profile: the tread runs from −Z to +Z → normals point out; the rim holes are dark discs in the rubber
  const holes = []; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .3; holes.push(at(new THREE.CylinderGeometry(R * .075, R * .075, .01, 12), Math.cos(a) * R * .44, Math.sin(a) * R * .44, h * .47, PI / 2)); }
  const rim = G.lathe([[R * .02, h * .5], [R * .16, h * .48], [R * .2, h * .42], [R * .3, h * .4], [R * .52, h * .5], [R * .6, h * .62], [ri * 1.02, h * .78], [ri * 1.02, -h * .7], [R * .2, -h * .3], [R * .02, -h * .3]].reverse(), 36);
  const nuts = []; for (let i = 0; i < 4; i++) { const a = i / 4 * PI * 2; nuts.push(at(new THREE.CylinderGeometry(R * .028, R * .028, .03, 6), Math.cos(a) * R * .24, Math.sin(a) * R * .24, h * .45, PI / 2)); }
  const g = { tire: merge([at(tire, 0, 0, 0, PI / 2), ...holes]), rim: merge([at(rim, 0, 0, 0, PI / 2), ...nuts]) }; wheelCache.set(k, g); return g; }

// ════ BOX VEHICLES v2 (van, bus): LOFT OF HORIZONTAL RINGS ════
// The ring at level v = plan view at height y: front and rear are quarter superellipses (depth aF / aR, exponent nF / nR), straight sides with a tumblehome tum(y); above yE the rounding into the crowned roof.
// Grid columns: front (φ), A pillar, sides at fixed x (window and door edges, wheel arches), rear (φ). Windows, bumpers, strips, the dark window band and the cream roof are cells of the grid
// (glass recessed, bumper raised), normals from the surface function. Lamps, lines and small parts are projected onto the surface by rays. The passenger kinds are built by props/cars.js.
const C2K = new Set(['hatch3', 'compact5', 'hatchY', 'estate']);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// polyline [[t, value, rounding], …] → function value(t)
function prof(pts) { const P = [[pts[0][0], pts[0][1]]], n = pts.length;
  for (let i = 1; i < n - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1], r = b[2] || 0; if (!r) { P.push([b[0], b[1]]); continue; }
    const la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), ta = Math.min(r, la * .5) / la, tc = Math.min(r, lc * .5) / lc;
    const p0 = [b[0] + (a[0] - b[0]) * ta, b[1] + (a[1] - b[1]) * ta], p2 = [b[0] + (c[0] - b[0]) * tc, b[1] + (c[1] - b[1]) * tc];
    for (let k = 0; k <= 10; k++) { const t = k / 10, u = 1 - t; P.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p2[1]]); } }
  P.push([pts[n - 1][0], pts[n - 1][1]]); P.sort((p, q) => p[0] - q[0]);
  return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[P.length - 1][0]) return P[P.length - 1][1];
    let lo = 0, hi = P.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m][0] <= x) lo = m; else hi = m; }
    const a = P[lo], b = P[hi]; return a[1] + (b[1] - a[1]) * (x - a[0]) / Math.max(1e-9, b[0] - a[0]); }; }
const TB = { bump: '#232427', groove: '#0c0c0e', seal: '#101012', band: '#111215', liner: '#3d3f45', head: '#9a9b9d', floor: '#30323a', seat: '#4c5563', seatL: '#647081', dash: '#232428', blk: '#1b1c1f', plate: '#eeb50e', orange: '#f2811a', white: '#e4e2da', pole: '#d9a916', green: '#1e8c3e', press: '#d3d2cc' };
const bx = (w, h, d, r, ...p) => at(G.rbox(w, h, d, r, 1), ...p);
const tubeL = (pts, r, rad = 5, closed = false, k = 1) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', .5), Math.max(2, Math.round(pts.length * k)), r, rad, closed);
const lampMat2 = (base, emi) => new THREE.MeshPhysicalMaterial({ color: col(base), roughness: .08, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.8, emissive: col(emi), emissiveIntensity: 0 });
// wheel v2 (van, bus): tyre with a sidewall + steel rim with holes, hub and nuts; axis = Z, outer face toward +Z
const wheel2Cache = new Map();
function wheelGeo2(R, tw) { const k = R + '_' + tw; if (wheel2Cache.has(k)) return wheel2Cache.get(k);
  const ri = R * .6, h = tw / 2;
  const tire = G.lathe([[ri, -h * .84], [R * .72, -h * .97], [R * .86, -h], [R * .945, -h * .92], [R * .985, -h * .74], [R, -h * .5], [R, h * .5], [R * .985, h * .74], [R * .945, h * .92], [R * .86, h], [R * .72, h * .97], [ri, h * .84], [ri * .97, 0], [ri, -h * .84]], 28);
  const holes = []; for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + .2; holes.push(at(new THREE.CylinderGeometry(R * .052, R * .052, .008, 8), Math.cos(a) * R * .47, Math.sin(a) * R * .47, h * .55, PI / 2)); }
  const rim = G.lathe([[R * .005, h * .6], [R * .1, h * .6], [R * .135, h * .54], [R * .16, h * .44], [R * .3, h * .42], [R * .36, h * .48], [R * .47, h * .53], [R * .555, h * .47], [R * .58, h * .36], [ri * .99, h * .5], [ri * 1.035, h * .8], [ri * 1.04, h * .87], [ri * 1.0, h * .9], [ri * 1.0, -h * .8], [R * .2, -h * .3], [R * .005, -h * .3]].reverse(), 28);
  const nuts = []; for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .4; nuts.push(at(new THREE.CylinderGeometry(R * .03, R * .03, .03, 6), Math.cos(a) * R * .235, Math.sin(a) * R * .235, h * .43, PI / 2)); }
  const g = { tire: merge([at(tire, 0, 0, 0, PI / 2), ...holes]), rim: merge([at(rim, 0, 0, 0, PI / 2), ...nuts]) }; wheel2Cache.set(k, g); return g; }

// ── shape: ring ring(v), point ev(v, column), normal nrm(v, column). v ≤ yE: y = v; yE…yE+1: rounding into the roof; yE+1…yE+2: roof up to the ridge ──
function boxShape(s) { const W2 = s.W / 2, Ra = s.R + .065, fn = a => typeof a === 'number' ? () => a : prof(a), REL = .06;
  const fFr = prof(s.fr), fRr = prof(s.rr), fAF = fn(s.aF), fNF = fn(s.nF), fAR = fn(s.aR), fNR = fn(s.nR), fTum = prof(s.tum), fDA = fn(s.dA), yE = s.H - s.crown - s.rf, VT = yE + 2;
  const base = y => ({ y, w: W2 - fTum(y), xF: fFr(y), xR: fRr(y), aF: fAF(y), aR: fAR(y), nF: fNF(y), nR: fNR(y), dA: fDA(y) });
  const ring = v => { if (v <= yE) return base(v); const th = Math.min(1, v - yE) * PI / 2, c = 1 - Math.cos(th), o = base(yE + s.rf * Math.sin(th)); o.w -= s.fz * c; o.xF -= s.ffx * c; o.xR += s.frx * c;
    if (v > yE + 1) { const q = Math.max(0, VT - v), cF = o.xF - Math.max(o.w, o.aF), cR = o.xR + Math.max(o.w, o.aR); o.y += s.crown * (1 - q * q); o.xF = cF + (o.xF - cF) * q; o.xR = cR + (o.xR - cR) * q; o.w *= q; o.aF *= q; o.aR *= q; o.dA *= q; }
    return o; };
  const yLow = x => { let y = s.ysb; for (const a of s.ax) { const d = Math.abs(x - a) / Ra; if (d < 1) y = Math.max(y, s.ysb + (s.R + Ra - s.ysb) * Math.pow(1 - Math.pow(d, 2.3), 1 / 2.3)); } return y; };
  const flare = (x, y) => { let f = 0; for (const a of s.ax) { const d = Math.max(0, Math.hypot(x - a, y - s.R) - Ra); f = Math.max(f, Math.exp(-d * d / .0045)); } return f * (s.flare || 0); };
  const F5 = [.2, .4, .6, .8, 1], LV = [...s.lev, yE, ...F5.map(t => yE + t), ...F5.map(t => yE + 1 + t)];
  // fixed side columns: wheel arches, window and door edges, filler
  const st = []; for (const a of s.ax) { for (let k = 0; k <= 10; k++) st.push({ x: a + Ra * Math.cos(k * PI / 10), p: 8 }); st.push({ x: a + Ra * .99, p: 7 }, { x: a - Ra * .99, p: 7 }); }
  for (const x of s.xs) st.push({ x, p: 6 });
  let xHi = -9, xLo = 9; for (const y of s.lev) { const b = base(y); xHi = Math.max(xHi, b.xF - b.aF); xLo = Math.min(xLo, b.xR + b.aR); } st.push({ x: xHi, p: 1 }, { x: xLo, p: 1 });
  st.sort((a, b) => b.x - a.x); const X = [];
  for (const q of st) { if (q.x > xHi + 1e-6 || q.x < xLo - 1e-6) continue; const l = X.length - 1; if (l >= 0 && X[l].x - q.x < (q.p >= 6 && X[l].p >= 6 ? .003 : .012)) { if (q.p > X[l].p) X[l] = q; } else X.push(q); }
  const sx = [X[0].x]; for (let i = 1; i < X.length; i++) { const a = X[i - 1].x, b = X[i].x, n = Math.ceil((a - b) / (s.gap || .22)); for (let k = 1; k <= n; k++) sx.push(a + (b - a) * k / n); }
  const NF = s.NF || 10, NB = s.NB || 8, cols = [];
  for (let k = 0; k <= NF; k++) cols.push({ t: 0, f: k / NF });
  cols.push({ t: 1, rel: 0, x: 9 }, { t: 1, rel: 1, x: 9 });
  for (const x of sx) cols.push({ t: 2, x });
  for (let k = NB; k >= 0; k--) cols.push({ t: 3, f: k / NB, x: -9 });
  const sp = (f, n) => Math.pow(Math.max(0, f), 2 / n);
  // point [x, y, z, effective v] of the half z ≥ 0; arch = the wheel arch edge lifts low levels, lip = hem under the edge
  const ev = (v, k, arch = true, lip = false) => { const c = cols[k]; let R = ring(v), x, z;
    if (c.t === 1 || c.t === 2) { const side = Q => { const pil = Q.xF - Q.aF - Q.dA, rel = REL * Math.min(1, Q.dA / .04); return c.t === 1 ? pil - (c.rel ? rel : 0) : clamp(c.x, Q.xR + Q.aR, pil - rel); };
      x = side(R); if (arch && v <= yE) { const yl = yLow(x); if (v < yl) { v = yl; R = ring(v); x = side(R); } } z = R.w + flare(x, R.y); }
    else { const ph = c.f * PI / 2, fr = c.t === 0, a = fr ? R.aF : R.aR, n = fr ? R.nF : R.nR, dx = a * (1 - sp(Math.cos(ph), n)); x = fr ? R.xF - dx : R.xR + dx; z = R.w * sp(Math.sin(ph), n) + flare(x, R.y) * c.f ** 4; }
    let y = R.y; if (lip) { const kk = c.t === 1 || c.t === 2 ? 1 : c.f; y -= .015; z = Math.max(0, z - .04 * kk); if (c.t === 0) x -= .04 * (1 - kk); if (c.t === 3) x += .04 * (1 - kk); }
    return [x, y, z, v]; };
  const nrm = (v, k) => { if (v >= VT - 1e-6) return [0, 1, 0]; const p = ev(v, k), K = cols.length, h = .002;
    const nb = d => { for (let m = 1; ; m++) { const kk = k + d * m; if (kk < 0 || kk >= K) return null; const q = ev(v, kk); if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 1e-5) return q; } return null; };
    let A = nb(-1), B = nb(1); if (!A && !B) return null; if (!A) A = [B[0], B[1], -B[2]]; if (!B) B = [A[0], A[1], -A[2]];
    const C = ev(Math.min(VT, p[3] + h), k, false), D = ev(Math.max(s.ysb, p[3] - h), k, false), cx = C[0] - D[0], cy = C[1] - D[1], cz = C[2] - D[2], tx = B[0] - A[0], ty = B[1] - A[1], tz = B[2] - A[2];
    const nx = cy * tz - cz * ty, ny = cz * tx - cx * tz, nz = cx * ty - cy * tx, l = Math.hypot(nx, ny, nz); return l < 1e-10 ? null : [nx / l, ny / l, nz / l]; };
  return { W2, Ra, yE, VT, LV, cols, ev, nrm, yLow, fTum, fFr, fRr, base, ring }; }

// ── grid: levels (0 = hem) × ring girth (closed); cells → triangles [a, b, c, type, area, level, column] ──
// types: 0 paint, 1 bumper, 2 strip, 7 second paint (cream), 8 dark band; glass: 3 windscreen, 5 driver's window, ≥ 20 others. A glass corner cell is split along its diagonal (rounded window corner).
const isG = t => t === 3 || t === 5 || t >= 20;
function boxGrid(s) { const sh = boxShape(s), { cols, LV, ev, nrm } = sh, K = cols.length, NC = 2 * K - 2, NL = LV.length + 1, V = new Float32Array(NL * NC * 3), N = new Float32Array(NL * NC * 3), ok = new Uint8Array(NL * NC);
  for (let j = 0; j < NL; j++) { const lip = j === 0, v = LV[Math.max(0, j - 1)];
    for (let k = 0; k < K; k++) { const p = ev(v, k, true, lip), n = nrm(v, k); if (n && lip) { n[1] -= .8; const l = Math.hypot(n[0], n[1], n[2]); n[0] /= l; n[1] /= l; n[2] /= l; }
      for (const r of (k === 0 || k === K - 1) ? [k] : [k, NC - k]) { const o = (j * NC + r) * 3, sd = r === k ? 1 : -1; V[o] = p[0]; V[o + 1] = p[1]; V[o + 2] = p[2] * sd; if (n) { N[o] = n[0]; N[o + 1] = n[1]; N[o + 2] = n[2] * sd; ok[j * NC + r] = 1; } } } }
  return { s, sh, K, NC, NL, V, N, ok }; }
function boxTris(g, typeOf) { const { NC, NL, V, N, ok } = g, tris = [], CT = new Int8Array((NL - 1) * NC);
  for (let j = 0; j < NL - 1; j++) for (let r = 0; r < NC; r++) CT[j * NC + r] = typeOf(j, r);
  const ct = (j, r) => j < 0 || j >= NL - 1 ? -1 : CT[j * NC + (r + NC) % NC];
  for (let j = 0; j < NL - 1; j++) for (let r = 0; r < NC; r++) { const a = j * NC + r, d = j * NC + (r + 1) % NC, b = a + NC, c = d + NC, t = ct(j, r);
    if (isG(t)) { const Lp = [a, b, c, d], nb = [[ct(j - 1, r), ct(j, r - 1)], [ct(j + 1, r), ct(j, r - 1)], [ct(j + 1, r), ct(j, r + 1)], [ct(j - 1, r), ct(j, r + 1)]], cut = [];
      nb.forEach((q, k) => { if (q[0] !== t && q[1] !== t) cut.push(k); });
      if (cut.length === 1) { const k = cut[0], q = nb[k], ot = q[0] >= 0 && !isG(q[0]) ? q[0] : q[1] >= 0 && !isG(q[1]) ? q[1] : 0;
        tris.push([Lp[(k + 3) % 4], Lp[k], Lp[(k + 1) % 4], ot, 0, j, r], [Lp[(k + 1) % 4], Lp[(k + 2) % 4], Lp[(k + 3) % 4], t, 0, j, r]); continue; } }
    tris.push([a, c, d, t, 0, j, r], [a, b, c, t, 0, j, r]); }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), acc = new Map(), key = v => Math.round(V[v * 3] * 2e4) + '_' + Math.round(V[v * 3 + 1] * 2e4) + '_' + Math.round(V[v * 3 + 2] * 2e4);
  for (const t of tris) { A.fromArray(V, t[0] * 3); B.fromArray(V, t[1] * 3).sub(A); C.fromArray(V, t[2] * 3).sub(A); B.cross(C); t[4] = B.length();
    for (let k = 0; k < 3; k++) { const kk = key(t[k]); let n = acc.get(kk); if (!n) acc.set(kk, n = [0, 0, 0]); n[0] += B.x; n[1] += B.y; n[2] += B.z; } }
  for (let v = 0; v < NL * NC; v++) if (!ok[v]) { const n = acc.get(key(v)) || [0, 1, 0], l = Math.hypot(n[0], n[1], n[2]) || 1; N[v * 3] = n[0] / l; N[v * 3 + 1] = n[1] / l; N[v * 3 + 2] = n[2] / l; }
  return tris; }
function quadGeo(quads) { const pos = []; for (const q of quads) if (q) { const [a, b, c, d] = q; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  if (!pos.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); return geo; }
// strip along a curve on the surface (points + surface normals), width w (number or array)
function ribbon(pts, nrm, w) { const pos = [], nor = [], n = pts.length, Lf = [], Rt = []; if (n < 2) return null;
  for (let k = 0; k < n; k++) { const t = pts[Math.min(n - 1, k + 1)].clone().sub(pts[Math.max(0, k - 1)]), sd = nrm[k].clone().cross(t).setLength(Math.max(1e-4, (Array.isArray(w) ? w[k] : w) / 2)); Lf.push(pts[k].clone().add(sd)); Rt.push(pts[k].clone().sub(sd)); }
  for (let k = 0; k < n - 1; k++) for (const [p, nn] of [[Lf[k], nrm[k]], [Rt[k], nrm[k]], [Rt[k + 1], nrm[k + 1]], [Lf[k], nrm[k]], [Rt[k + 1], nrm[k + 1]], [Lf[k + 1], nrm[k + 1]]]) { pos.push(p.x, p.y, p.z); nor.push(nn.x, nn.y, nn.z); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return geo; }

// ── KINDS (m). fr / rr = profile of the front and rear x(y), aF / nF / aR / nR = plan rounding, tum = tumblehome of the sides, dA = A-pillar width, rf / fz / ffx / frx = rounding into the roof,
//    lev = ring heights (features: bumper, strip, bottom and top of the windows), xs = fixed side x (window and door edges), type(c) = cell type, parts(B) = the kind's parts ──
const WL = [[-4.85, -3.65], [-3.55, -2.35], [-2.25, -1.05], [-.95, .25], [.35, 1.55], [1.65, 2.85], [2.95, 3.8]], WR = [[-4.85, -3.65], [-3.55, -2.35], [-2.25, -1.1], [.4, 1.55], [1.65, 2.85], [2.95, 3.45]], DR = [[3.55, 4.85], [-1.0, .3]];
const BX = {
  van: { L: 5.9, W: 2.0, H: 2.5, R: .34, tw: .21, ax: [-1.8, 2.0], ysb: .3, color: PAL.carWhite, deep: .86, hd: [.6, 1.8], zdk: .48, linX: .1, crown: .03, rf: .14, fz: .11, ffx: .25, frx: .05, flare: .016,
    fr: [[.3, 2.86], [.42, 2.95, .05], [.72, 2.95, .03], [.98, 2.93, .08], [1.1, 2.84, .08], [1.27, 2.34, .07], [2.14, 1.44, .1], [2.47, .82]], rr: [[.3, -2.9], [.5, -2.95, .05], [2.47, -2.93]],
    aF: [[.3, .42], [1.05, .42], [1.27, .26], [2.47, .26]], nF: [[.3, 3.2], [1.05, 3.2], [1.27, 3], [2.47, 3]], aR: .14, nR: 4, dA: [[.3, 0], [1.15, 0], [1.27, .04], [2.47, .04]],
    tum: [[.3, .04], [.55, .006, .12], [1.0, 0, .3], [1.22, .012, .2], [2.47, .1]],
    lev: [.3, .4, .5, .62, .68, .72, .8, .88, .94, .99, 1.04, 1.08, 1.12, 1.17, 1.22, 1.27, 1.32, 1.45, 1.65, 1.85, 2.05, 2.1, 2.14, 2.18, 2.22, 2.26, 2.3], xs: [.3, .35, -1.365, 1.565, -2.235, -2.55],
    type(c, Ra) { const Z = c.zone;
      if (c.top) return 0;
      if (Z === 'F' && c.kf < 8 && c.inY(1.27, 2.14)) return 3;
      if (Z === 'S' && c.inX(.3, 9) && c.inY(1.22, 2.1)) return c.sd < 0 ? 5 : 20;
      if (c.yb <= .724 && (Z === 'F' || Z === 'P' || (Z === 'S' && c.xb >= 2.0 + Ra - .01))) return 1;
      if (c.yb <= .624 && (Z === 'R' || c.xa <= -2.546)) return 1;
      if (Z === 'S' && c.inY(.5, .68) && (c.inX(-1.365, 1.565) || c.inX(-2.55, -2.235))) return 2;
      return 0; },
    parts: vanParts },
  bus: { L: 10.5, W: 2.5, H: 3.0, R: .48, tw: .28, ax: [-2.45, 2.85], ysb: .32, color: PAL.busRed, cap: PAL.busCream, hd: [4.55, 1.72], zdk: .6, crown: .04, rf: .2, fz: .16, ffx: .16, frx: .12, flare: .012, bumpCol: '#6f1a1c',
    fr: [[.32, 5.19], [.5, 5.25, .06], [1.2, 5.25, .3], [2.96, 5.11]], rr: [[.32, -5.2], [.5, -5.25, .06], [2.96, -5.22]], aF: .32, nF: 4.5, aR: .3, nR: 5, dA: 0,
    tum: [[.32, .03], [.6, 0, .15], [1.3, 0, .3], [2.96, .045]],
    lev: [.32, .42, .47, .55, .75, .95, 1.1, 1.2, 1.25, 1.3, 1.4, 1.45, 1.7, 1.75, 2.0, 2.25, 2.45, 2.5, 2.6],
    xs: [...[...WL, ...WR, [3.95, 4.9]].flatMap(([a, b]) => [a, a + .05, b - .05, b]), ...DR.flatMap(([a, b]) => { const m = (a + b) / 2; return [a, a + .07, a + .12, m - .085, m - .035, m + .035, m + .085, b - .12, b - .07, b]; }), 3.85, -4.9],
    type(c) { const Z = c.zone, e = 1e-6;
      if (c.top || c.ya >= 2.6 - e) return 7;
      if (Z === 'R') return c.kr < 6 && c.inY(1.7, 2.5) ? 21 : c.ya >= 1.3 - e ? 7 : c.yb <= .55 + e ? 1 : 0;
      if (Z === 'F' || Z === 'P') return Z === 'F' && c.kf < 8 && c.inY(1.25, 2.5) ? 3 : c.ya >= 1.2 - e ? 8 : c.yb <= .55 + e ? 1 : 0;
      if (c.sd > 0) for (let i = 0; i < DR.length; i++) { const [a, b] = DR[i], m = (a + b) / 2; if (!c.inX(a, b)) continue;
        if (c.inY(.42, 2.5)) { if (c.inX(a + .07, m - .035)) return 22 + i * 2; if (c.inX(m + .035, b - .07)) return 23 + i * 2; } return 8; }
      if (c.sd < 0 && c.inX(3.95, 4.9) && c.inY(1.25, 2.5)) return 5;
      if (c.ya >= 1.3 - e) { const W = c.sd < 0 ? WL : WR; if (c.inY(1.4, 2.5)) for (let i = 0; i < W.length; i++) if (c.inX(W[i][0], W[i][1])) return 30 + i; return 8; }
      if (c.xb >= 3.85 - .004 && c.ya >= 1.2 - e) return 8;
      if (c.yb <= .55 + e && (c.xb >= 4.9 - .004 || c.xa <= -4.9 + .004)) return 1;
      return 0; },
    parts: busParts },
};

// ── geometry of a kind (once per kind, copies share it) ──
const boxCache = new Map();
function boxGeo(kind) { if (boxCache.has(kind)) return boxCache.get(kind);
  const s = BX[kind], g = boxGrid(s), { sh, K, NC, NL, V, N } = g, { cols, LV, yE, Ra } = sh, W2 = s.W / 2, xF = s.L / 2, xR = -xF, NV = NL * NC;
  const typeOf = (j, r) => { const jj = Math.max(1, j), kc = r < K - 1 ? r : NC - r - 1, c0 = cols[kc], c1 = cols[kc + 1], ya = LV[jj - 1], yb = LV[jj], xa = c0.x ?? 9, xb = c1.x ?? 9;
    const t = s.type({ ya, yb, top: yb > yE + 1e-9, sd: r < K - 1 ? 1 : -1, zone: c1.t === 0 ? 'F' : c0.t === 0 ? 'P' : c0.t === 3 ? 'R' : 'S', kf: kc, kr: K - 2 - kc, xa, xb,
      inY: (lo, hi) => ya >= lo - .004 && yb <= hi + .004 && yb <= yE + 1e-9, inX: (lo, hi) => xb >= lo - .004 && xa <= hi + .004 }, Ra);
    return j === 0 ? (isG(t) || t === 2 ? 0 : t) : t; };
  const tris = boxTris(g, typeOf), by = f => tris.filter(t => f(t[3])), em = new Map(), ek = (a, b) => a < b ? a * NV + b : b * NV + a;
  const vtx = (v, off = 0) => { const o = v * 3; return [V[o] + N[o] * off, V[o + 1] + N[o + 1] * off, V[o + 2] + N[o + 2] * off]; };
  const triGeo = (list, off = 0, rev = false) => { const pos = [], nor = [], k = rev ? -1 : 1;
    for (const t of list) { if (t[4] < 1e-9) continue; for (const q of rev ? [0, 2, 1] : [0, 1, 2]) { const v = t[q]; pos.push(...vtx(v, off)); nor.push(N[v * 3] * k, N[v * 3 + 1] * k, N[v * 3 + 2] * k); } }
    if (!pos.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return geo; };
  tris.forEach((t, ti) => { for (let k = 0; k < 3; k++) { const key = ek(t[k], t[(k + 1) % 3]); let e = em.get(key); if (!e) em.set(key, e = []); e.push(ti); } });
  const border = pred => { const out = []; tris.forEach((t, ti) => { if (!pred(t[3])) return; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], o = em.get(ek(a, b)).find(x => x !== ti);
    if (o != null && !pred(tris[o][3]) && Math.hypot(V[a * 3] - V[b * 3], V[a * 3 + 1] - V[b * 3 + 1], V[a * 3 + 2] - V[b * 3 + 2]) > 1e-5) out.push([a, b, t[(k + 2) % 3]]); } }); return out; };
  const wall = (ed, p, q) => quadGeo(ed.map(([a, b]) => [vtx(a, p), vtx(a, q), vtx(b, q), vtx(b, p)]));
  const seal = (ed, lv, w) => quadGeo(ed.map(([a, b, c]) => { const pa = V3(...vtx(a, lv)), pb = V3(...vtx(b, lv)), d = V3(...vtx(c, lv)).sub(pa), e = pb.clone().sub(pa); d.addScaledVector(e, -d.dot(e) / e.lengthSq());
    if (d.lengthSq() < 1e-12) return null; d.setLength(w); return [pa.toArray(), pb.toArray(), pb.clone().add(d).toArray(), pa.clone().add(d).toArray()]; }));
  const P = [triGeo(by(t => t === 0))], P2 = [triGeo(by(t => t === 7))], TR = [], GL = [], CH = [], LF = [], LR = [], bc = s.bumpCol || TB.bump;
  // bumpers and strips (raised), dark band, glass (recessed) with seal and reveal, inner side of the body
  TR.push([triGeo(by(t => t === 1), .012), bc], [wall(border(t => t === 1), .012, 0), bc], [triGeo(by(t => t === 2), .01), TB.bump], [wall(border(t => t === 2), .01, 0), TB.bump], [triGeo(by(t => t === 8)), TB.band]);
  GL.push(triGeo(by(t => isG(t) && t !== 5), -.008)); const DW = triGeo(by(t => t === 5), -.008), bd = border(isG);
  TR.push([wall(bd, -.03, 0), TB.seal], [seal(bd, -.003, .016), TB.seal]);
  const lin = tris.filter(t => !isG(t[3]) && t[5] >= 1 && (s.linX == null || V[t[0] * 3] >= s.linX));
  TR.push([triGeo(lin.filter(t => LV[t[5]] <= yE + 1e-9), -.03, true), TB.liner], [triGeo(lin.filter(t => LV[t[5]] > yE + 1e-9), -.03, true), TB.head]);
  // ray onto the body surface (front faces only) → { p, n, t }
  const HT = tris.filter(t => t[4] > 1e-9);
  const hit = (o, d) => { let bt = 1e9, res = null; const [ox, oy, oz] = o, [dx, dy, dz] = d;
    for (const t of HT) { const a = t[0] * 3, b = t[1] * 3, c = t[2] * 3, e1x = V[b] - V[a], e1y = V[b + 1] - V[a + 1], e1z = V[b + 2] - V[a + 2], e2x = V[c] - V[a], e2y = V[c + 1] - V[a + 1], e2z = V[c + 2] - V[a + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det < 1e-12) continue;
      const tx = ox - V[a], ty = oy - V[a + 1], tz = oz - V[a + 2], uu = (tx * px + ty * py + tz * pz) / det; if (uu < -1e-6 || uu > 1 + 1e-6) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, vv = (dx * qx + dy * qy + dz * qz) / det; if (vv < -1e-6 || uu + vv > 1 + 1e-6) continue;
      const tt = (e2x * qx + e2y * qy + e2z * qz) / det; if (tt > 0 && tt < bt) { bt = tt; res = { i: [a, b, c], w: [1 - uu - vv, uu, vv] }; } }
    if (!res) return null; const n = V3(0, 0, 0); res.i.forEach((a, k) => { n.x += N[a] * res.w[k]; n.y += N[a + 1] * res.w[k]; n.z += N[a + 2] * res.w[k]; });
    return { p: V3(ox + dx * bt, oy + dy * bt, oz + dz * bt), n: n.normalize(), t: bt }; };
  // decal on the surface: superellipse (half axes hw × hh, ex = squareness) projected along dir around the point aim; bulge = lens convexity
  const decal = (aim, dir, hw, hh, { ex = 2, lift = .004, bulge = .01, rings = 4, segs = 24, rot = 0 } = {}) => {
    const d = V3(...dir).normalize(), a1 = V3(0, 1, 0).cross(d).normalize(), a2 = d.clone().cross(a1), o = V3(...aim).addScaledVector(d, -1.5), h0 = hit(o.toArray(), d.toArray()); if (!h0) return null;
    const pts = [h0.p.clone().addScaledVector(h0.n, lift).addScaledVector(d, -bulge)], ring = [], cr = Math.cos(rot), sr = Math.sin(rot), idx = [];
    for (let k = 1; k <= rings; k++) for (let m = 0; m < segs; m++) { const th = m / segs * PI * 2, c = Math.cos(th), sn = Math.sin(th), rr = (Math.abs(c) ** ex + Math.abs(sn) ** ex) ** (-1 / ex) * k / rings, a = hw * rr * c, b = hh * rr * sn;
      const q = o.clone().addScaledVector(a1, a * cr - b * sr).addScaledVector(a2, a * sr + b * cr), h = hit(q.toArray(), d.toArray()), p = h ? h.p.addScaledVector(h.n, lift) : q.addScaledVector(d, h0.t);
      p.addScaledVector(d, -bulge * (1 - (k / rings) ** 2)); pts.push(p); if (k === rings) ring.push(p.toArray()); }
    for (let m = 0; m < segs; m++) idx.push(0, 1 + (m + 1) % segs, 1 + m);
    for (let k = 1; k < rings; k++) for (let m = 0; m < segs; m++) { const a = 1 + (k - 1) * segs + m, b = 1 + (k - 1) * segs + (m + 1) % segs; idx.push(a, b, b + segs, a, b + segs, a + segs); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => p.toArray()), 3)); geo.setIndex(idx); geo.computeVertexNormals(); return { geo, ring, c: h0 }; };
  // part stuck onto the surface: +X axis of the geometry → normal
  const stick = (geo, h, lift = 0) => { if (!h) return null; const x = h.n.clone(), z = x.clone().cross(Math.abs(x.y) > .99 ? V3(1, 0, 0) : V3(0, 1, 0)).normalize(), y = z.clone().cross(x);
    geo.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(h.p.x + x.x * lift, h.p.y + x.y * lift, h.p.z + x.z * lift)); return geo; };
  // line on the surface from rays [[origin, direction], …]; where a ray misses (wheel arch) the line breaks
  const lineOn = (rays, w, c, lift = .003) => { let pts = [], nr = [], ws = []; const flush = () => { if (pts.length > 1) TR.push([ribbon(pts, nr, Array.isArray(w) ? ws : w), c]); pts = []; nr = []; ws = []; };
    rays.forEach(([o, d], i) => { const h = hit(o, d); if (!h) return flush(); pts.push(h.p.addScaledVector(h.n, lift)); nr.push(h.n); ws.push(Array.isArray(w) ? w[i] : w); }); flush(); };
  const sub = (pts, stp = .08) => { const o = [pts[0]]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / stp)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };
  const sRay = (sd, x, y) => [[x, y, sd * (W2 + 1)], [0, 0, -sd]], hS = (sd, x, y) => hit(...sRay(sd, x, y)), hF = (y, z = 0) => hit([xF + 1, y, z], [-1, 0, 0]), hR = (y, z = 0) => hit([xR - 1, y, z], [1, 0, 0]);
  const sLine = (sd, xy, w, c, lift) => lineOn(sub(xy).map(([x, y]) => sRay(sd, x, y)), w, c, lift);
  const fLine = (zy, w, c, lift) => lineOn(sub(zy).map(([z, y]) => [[xF + 1, y, z], [-1, 0, 0]]), w, c, lift), rLine = (zy, w, c, lift) => lineOn(sub(zy).map(([z, y]) => [[xR - 1, y, z], [1, 0, 0]]), w, c, lift);
  const mz = (v, sd) => [v[0], v[1], v[2] * sd], zSide = y => W2 - sh.fTum(y);
  // wheel housings (double-sided), underbody
  const zw = W2 - s.tw / 2 - .03, zi = zw - s.tw / 2 - .06, wq = [], fl = [], dbl = q => [q, [q[0], q[3], q[2], q[1]]];
  for (const ax of s.ax) for (const sd of [1, -1]) { const n = 16, aR = Ra + .012, bR = s.R + Ra - s.ysb + .012, zn = sd * zi, arc = [];
    for (let k = 0; k <= n; k++) { const f = PI * k / n, c = Math.cos(f), y = s.ysb + .004 + bR * Math.sin(f) ** (2 / 2.3); arc.push([ax + aR * Math.sign(c) * Math.abs(c) ** (2 / 2.3), y, sd * (zSide(y) - .03)]); }
    for (let k = 0; k < n; k++) { const a = arc[k], b = arc[k + 1]; wq.push(...dbl([a, b, [b[0], b[1], zn], [a[0], a[1], zn]]), ...dbl([[ax, s.R, zn], [a[0], a[1], zn], [b[0], b[1], zn], [ax, s.R - .001, zn]])); } }
  const plate = (x0, x1, y, z, up) => { const q = [[x0, y, -z], [x0, y, z], [x1, y, z], [x1, y, -z]]; fl.push(up ? [q[0], q[3], q[2], q[1]] : q); };
  { const xe = [xF - .5, s.ax[1] + Ra + .03, s.ax[1] - Ra - .03, s.ax[0] + Ra + .03, s.ax[0] - Ra - .03, xR + .2]; for (let i = 0; i < 5; i++) plate(xe[i], xe[i + 1], s.ysb + .02, i % 2 ? zi : W2 - .09, false); }
  TR.push([quadGeo(wq), '#0d0d0f'], [quadGeo(fl), '#131417']);
  const B = { s, sh, W2, xF, xR, Ra, TR, P, P2, GL, CH, LF, LR, hit, decal, stick, lineOn, sLine, fLine, rLine, sRay, hS, hF, hR, mz, zSide, zd: -(W2 - .03) * s.zdk, plateUp: (x0, x1, y, z) => { const q = [[x0, y, -z], [x0, y, z], [x1, y, z], [x1, y, -z]]; TR.push([quadGeo([[q[0], q[3], q[2], q[1]]]), TB.floor]); } };
  s.parts(B);
  // driver's window: anchor and lowering axis
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const t of tris) if (t[3] === 5 && t[4] > 1e-9) for (let k = 0; k < 3; k++) { const o = t[k] * 3; x0 = Math.min(x0, V[o]); x1 = Math.max(x1, V[o]); y0 = Math.min(y0, V[o + 1]); y1 = Math.max(y1, V[o + 1]); }
  const yM = (y0 + y1) / 2, slope = (sh.fTum(y1) - sh.fTum(y0)) / (y1 - y0), piv = [0, y0 - .004, -zSide(y0)], tilt = Math.atan(slope); if (DW) { DW.translate(-piv[0], -piv[1], -piv[2]); DW.rotateX(-tilt); }
  const win = { c: V3((x0 + x1) / 2, yM, -(zSide(yM) - .008)), n: V3(0, slope, -1).normalize(), w: x1 - x0, h: y1 - y0 };
  const out = { s, paint: merge(P), paint2: merge(P2), trim: paintVC(TR.filter(e => e && e[0])), glass: merge(GL), dwin: DW, piv, tilt, lf: merge(LF), lr: merge(LR), chrome: merge(CH), wh: wheelGeo2(s.R, s.tw), win, zd: B.zd, zw };
  boxCache.set(kind, out); return out; }

// ── van parts: lamps, grille, wipers, mirrors, door gaps, handles, green stripe, rear doors, cab ──
function vanParts(B) { const { s, TR, P, CH, LF, LR, decal, stick, lineOn, sLine, fLine, rLine, sRay, hS, hF, hR, mz, zSide, zd, W2, xR } = B, gr = TB.groove;
  for (const sd of [1, -1]) {
    const hp = mz([2.75, .9, .7], sd), hd = mz([-1, -.08, -.55], sd), a = decal(hp, hd, .24, .115, { ex: 2.3, bulge: .014, rings: 5, segs: 28, rot: sd * .28 }); if (a) { LF.push(a.geo); TR.push([tubeL(a.ring, .006, 4, true), TB.blk]); }
    const pj = decal(mz([2.78, .9, .64], sd), hd, .062, .062, { bulge: .01, lift: .012, rings: 2, segs: 18 }); if (pj) { TR.push([pj.geo, '#8f959d']); CH.push(tubeL(pj.ring, .006, 4, true)); }
    const am = decal(mz([2.66, .95, .88], sd), mz([-.8, -.08, -.8], sd), .05, .04, { ex: 2.6, bulge: .006, lift: .012, rings: 2, segs: 16 }); if (am) TR.push([am.geo, TB.orange]);
    const fg = decal(mz([3.2, .56, .74], sd), mz([-1, 0, -.3], sd), .05, .05, { bulge: .006, lift: .017, rings: 2, segs: 16 }); if (fg) TR.push([fg.geo, '#c9ccd2']);
    const vt = decal(mz([2.6, 1.6, .36], sd), [-.2, -1, 0], .12, .035, { ex: 4, bulge: 0, lift: .003, rings: 2, segs: 20 }); if (vt) TR.push([vt.geo, gr]);
    const o = decal(mz([2.52, .8, .95], sd), mz([-.5, 0, -1], sd), .05, .028, { ex: 3, bulge: .004, rings: 2, segs: 16 }); if (o) TR.push([o.geo, TB.orange]);
    const b = decal(mz([-2.9, 1.2, .95], sd), mz([1, 0, -.45], sd), .06, .3, { ex: 4, bulge: .006 }); if (b) { LR.push(b.geo); TR.push([tubeL(b.ring, .005, 4, true), TB.blk]); }
    const w = decal(mz([-2.9, 1.2, .95], sd), mz([1, 0, -.45], sd), .05, .055, { ex: 4, bulge: .006, lift: .008, rings: 2, segs: 16 }); if (w) TR.push([w.geo, TB.white]);
    // mirror on an arm, indicator on the wing
    const zm = sd * (W2 + .17); TR.push([bx(.09, .3, .17, .04, 1.95, 1.48, zm, 0, -sd * .15, 0), TB.blk], [bx(.05, .05, .2, .02, 1.99, 1.39, sd * (W2 + .06)), TB.blk]); CH.push(bx(.006, .24, .13, .003, 1.902, 1.48, zm, 0, -sd * .15, 0));
    // gaps: front door, sliding door, its rail; handles; pressed panels
    sLine(sd, [[.25, .36], [.25, 2.17], [1.0, 2.17]], .008, gr); sLine(sd, [[1.585, .36], [1.62, 1.0], [1.97, 1.21]], .008, gr);
    sLine(sd, [[.2, .36], [.2, 2.2], [-1.12, 2.2], [-1.12, .72]], .008, gr); sLine(sd, [[-2.5, 1.32], [-1.16, 1.32]], .022, '#3a3b3f');
    for (const x of [.44, .02]) TR.push([stick(bx(.03, .04, .15, .012), hS(sd, x, 1.1), .004), TB.blk]);
    for (const [xa, xb, ya, yb] of [[-2.62, -1.3, 1.45, 2.12], [-.95, .03, 1.45, 2.1]]) sLine(sd, [[xa + .08, ya], [xb - .08, ya], [xb, ya + .08], [xb, yb - .08], [xb - .08, yb], [xa + .08, yb], [xa, yb - .08], [xa, ya + .08], [xa + .08, ya]], .008, TB.press, .002);
    // green stripe: straight from the rear, tapering to a point at the front
    { const rays = [], ws = []; for (let x = -2.78; x <= 1.62; x += .07) { const t = Math.max(0, (x - .5) / 1.12); rays.push(sRay(sd, x, 1.0 - .05 * t * t)); ws.push(.065 * (1 - t ** 1.5) + .004); } lineOn(rays, ws, TB.green, .0035); }
  }
  // grille, plain chrome disc (no mark), intake, number plates, wipers, gutter under the windscreen
  const g1 = decal([3.2, .9, 0], [-1, 0, 0], .44, .1, { ex: 5, bulge: 0, lift: .004, rings: 2, segs: 32 }); if (g1) TR.push([g1.geo, gr]);
  for (const y of [.855, .9, .945]) fLine([[-.39, y], [.39, y]], .012, '#50535a', .006);
  CH.push(stick(cyl(.055, .055, .012, 0, 0, 0, 0, 0, PI / 2, 18), hF(.9), .009));
  const g2 = decal([3.2, .57, 0], [-1, 0, 0], .5, .05, { ex: 5, bulge: 0, lift: .015, rings: 2, segs: 32 }); if (g2) TR.push([g2.geo, gr]);
  for (const y of [.555, .585]) fLine([[-.45, y], [.45, y]], .009, '#3c3e43', .017);
  TR.push([stick(bx(.014, .112, .5, .004), hF(.42), .018), TB.plate], [stick(bx(.014, .112, .5, .004), hR(.82, -.42), .005), TB.plate]);
  fLine([[-.84, 1.07], [.84, 1.07]], .008, gr); fLine([[-.88, 1.255], [.88, 1.255]], .05, gr, .004);
  for (const zy of [[[-.82, 1.31], [-.45, 1.36], [-.08, 1.43]], [[.02, 1.31], [.38, 1.36], [.74, 1.43]]]) { const pts = zy.map(([z, y]) => { const h = hF(y, z); return h && h.p.addScaledVector(h.n, .012).toArray(); }).filter(Boolean); if (pts.length > 1) TR.push([tubeL(pts, .009, 5, false, 2), TB.blk]); }
  // rear doors: gaps, handle, lock, third brake lamp, exhaust
  rLine([[0, .66], [0, 2.26]], .009, gr); rLine([[-.84, .66], [-.84, 2.26], [.84, 2.26], [.84, .66], [-.84, .66]], .008, gr);
  for (const [za, zb] of [[-.76, -.08], [.08, .76]]) rLine([[za + .06, 1.42], [zb - .06, 1.42], [zb, 1.48], [zb, 2.1], [zb - .06, 2.16], [za + .06, 2.16], [za, 2.1], [za, 1.48], [za + .06, 1.42]], .012, TB.press, .002);
  TR.push([stick(bx(.03, .17, .05, .012), hR(1.1, .07), .004), TB.blk]); CH.push(stick(cyl(.035, .035, .012, 0, 0, 0, 0, 0, PI / 2, 14), hR(1.3, -.1), .004), cyl(.028, .028, .2, xR + .12, s.ysb - .02, -.5, 0, 0, PI / 2, 10));
  LR.push(stick(bx(.02, .035, .32, .008), hR(2.3), .004));
  // cab: floor, bulkhead, seats, dashboard, steering wheel
  B.plateUp(2.3, .2, .6, .9);
  TR.push([bx(.04, 1.6, 1.7, .02, .2, 1.4, 0), TB.dash], [bx(.5, .14, .48, .05, .72, .98, zd), TB.seatL], [bx(.13, .72, .48, .05, .44, 1.38, zd, 0, 0, .12), TB.seatL], [bx(.1, .2, .26, .04, .37, 1.86, zd), TB.seat],
    [bx(.5, .14, .95, .05, .72, .98, .42), TB.seatL], [bx(.13, .72, .95, .05, .44, 1.38, .42, 0, 0, .12), TB.seatL], [bx(.1, .2, .26, .04, .37, 1.86, .2), TB.seat], [bx(.1, .2, .26, .04, .37, 1.86, .66), TB.seat],
    [bx(.62, .3, 1.8, .08, 1.86, 1.1, 0), TB.dash], [bx(.2, .1, .4, .04, 1.6, 1.27, zd), TB.dash], [cyl(.02, .028, .3, 1.44, 1.24, zd, 0, 0, PI / 2 - .5, 8), TB.blk]);
  const sw = new THREE.TorusGeometry(.19, .018, 6, 24); sw.rotateY(-PI / 2); sw.rotateZ(-.5); sw.translate(1.3, 1.32, zd); TR.push([sw, TB.blk]); }

// ── bus parts: lamps, destination display, wipers, mirrors, gaps, roof hatches, interior (floor, seats, poles, driver's cab) ──
function busParts(B) { const { s, TR, CH, LF, LR, decal, stick, sLine, fLine, rLine, hS, hF, hR, mz, zd, W2, xR } = B, gr = TB.groove;
  for (const sd of [1, -1]) {
    for (const z of [.9, .7]) { const a = decal(mz([5.6, .8, z], sd), [-1, 0, 0], .065, .065, { bulge: .012, rings: 3, segs: 18 }); if (a) { LF.push(a.geo); CH.push(tubeL(a.ring, .007, 4, true)); } }
    const o = decal(mz([5.3, .8, 1.3], sd), mz([-.75, 0, -1], sd), .05, .04, { ex: 3, bulge: .005, rings: 2, segs: 16 }); if (o) TR.push([o.geo, TB.orange]);
    const b = decal(mz([-5.6, 1.0, 1.06], sd), mz([1, 0, -.2], sd), .06, .17, { ex: 4, bulge: .008 }); if (b) { LR.push(b.geo); TR.push([tubeL(b.ring, .005, 4, true), TB.blk]); }
    const c = decal(mz([-5.6, 1.0, 1.06], sd), mz([1, 0, -.2], sd), .05, .05, { ex: 4, bulge: .008, lift: .008, rings: 2, segs: 16 }); if (c) TR.push([c.geo, TB.orange]);
    // mirror on an arm, skirt line, panel gaps, side marker lamps
    TR.push([tubeL([[5.1, 2.52, sd * 1.2], [5.3, 2.5, sd * 1.4], [5.34, 2.25, sd * 1.46]], .016, 5, false, 3), TB.blk], [bx(.07, .42, .2, .03, 5.34, 2.05, sd * 1.46), TB.blk]); CH.push(bx(.006, .36, .16, .003, 5.302, 2.05, sd * 1.46));
    const segs = sd > 0 ? [[-4.9, -1.02], [.32, 3.53]] : [[-4.9, 4.9]]; for (const [a, b2] of segs) sLine(sd, [[a, .75], [b2, .75]], .012, gr);
    for (const x of sd > 0 ? [-3.5, 1.9] : [-3.5, -.6, 1.9, 3.85]) sLine(sd, [[x, .36], [x, 1.28]], .007, gr);
    for (const x of [-4.6, .1, 4.3]) if (sd < 0 || x < 3) TR.push([stick(bx(.012, .03, .07, .005), hS(sd, x, .86), .002), TB.orange]);
  }
  // destination display (blank), number plates, wipers, rear engine grille, rear display
  TR.push([bx(.11, .3, 1.62, .03, 5.095, 2.75, 0), TB.blk], [bx(.012, .21, 1.48, .004, 5.152, 2.75, 0), '#1d2026'], [bx(.07, .2, .52, .02, xR + .05, 2.72, .5), TB.blk]);
  TR.push([stick(bx(.014, .112, .5, .004), hF(.44), .018), TB.plate], [stick(bx(.014, .112, .5, .004), hR(.8), .005), TB.plate]);
  for (const zy of [[[-1.0, 1.29], [-.45, 1.36], [.1, 1.5]], [[.12, 1.29], [.62, 1.36], [1.08, 1.5]]]) { const pts = zy.map(([z, y]) => { const h = hF(y, z); return h && h.p.addScaledVector(h.n, .014).toArray(); }).filter(Boolean); if (pts.length > 1) TR.push([tubeL(pts, .011, 5, false, 2), TB.blk]); }
  for (const y of [.98, 1.05, 1.12]) rLine([[-.55, y], [.55, y]], .03, gr);
  rLine([[-.8, .62], [-.8, 1.24], [.8, 1.24], [.8, .62]], .008, gr);
  // roof: two hatches and the air-conditioning unit
  for (const x of [2.3, -1.2]) TR.push([bx(.9, .07, .8, .03, x, 2.99, 0), '#d2c9ad']); TR.push([bx(1.7, .14, 1.5, .05, -3.5, 3.01, 0), '#cbc3a8']);
  // interior: floor, paired seats, rear bench, yellow poles and grab rails, driver's cab
  B.plateUp(5.0, -5.0, .4, 1.15);
  const seat = (x, z, w = .82) => TR.push([bx(.42, .1, w, .04, x + .2, .86, z), TB.seat], [bx(.1, .66, w, .05, x, 1.2, z, 0, 0, .1), TB.seatL], [bx(.3, .42, w * .6, .02, x + .2, .61, z), TB.dash]);
  for (const x of [-4.2, -3.4, -2.6, -1.8, -1.0, -.2, .6, 1.4, 2.2, 3.0]) seat(x, -.76); for (const x of [-4.2, -3.4, -2.6, -1.8, .9, 1.7, 2.5, 3.05]) seat(x, .76);
  TR.push([bx(.45, .1, 2.1, .04, -4.72, .95, 0), TB.seat], [bx(.1, .7, 2.1, .05, -4.96, 1.3, 0), TB.seatL]);
  const pole = (x, z) => TR.push([cyl(.02, .02, 2.22, x, 1.51, z, 0, 0, 0, 6), TB.pole]);
  for (const [a, b] of DR) for (const x of [a, (a + b) / 2, b]) pole(x, .98); for (const x of [-3.4, -1.8, .6, 2.2]) { pole(x - .06, -.33); pole(x - .06, .33); }
  for (const z of [-.33, .33]) TR.push([cyl(.018, .018, 8.2, -.5, 2.42, z, 0, 0, PI / 2, 6), TB.pole]);
  for (const [a, b] of DR) { const m = (a + b) / 2; for (const [u, v] of [[a + .14, m - .1], [b - .14, m + .1]]) TR.push([rod([u, .95, W2 - .1], [v, 1.5, W2 - .1], .014), TB.pole]); }
  TR.push([bx(.46, .12, .5, .05, 4.55, 1.0, zd), TB.seat], [bx(.12, .7, .5, .05, 4.3, 1.38, zd, 0, 0, .1), TB.seatL], [bx(.1, .2, .28, .04, 4.24, 1.82, zd), TB.seat], [bx(.4, .58, .5, .03, 4.5, .68, zd), TB.dash],
    [bx(.3, .46, 2.2, .08, 5.0, .99, 0), TB.dash], [bx(.04, 1.5, .95, .02, 3.9, 1.35, -.74), TB.dash], [cyl(.022, .03, .3, 4.93, 1.2, zd, 0, 0, PI / 2 - 1.0, 8), TB.blk]);
  const sw = new THREE.TorusGeometry(.23, .02, 6, 24); sw.rotateY(-PI / 2); sw.rotateZ(-1.0); sw.translate(4.86, 1.3, zd); TR.push([sw, TB.blk]); }

// van / bus: one copy of a kind. Child order: paint, (second paint), trim, glass, driver's window, head lamps, tail lamps, chrome, tyres, rims.
function boxCar(ctx, kind, { color, parent } = {}) { const C = boxGeo(kind), s = C.s, group = new THREE.Group(); group.name = 'car_' + kind;
  group.add(G.mesh(C.paint, M.paint(color || s.color, s.deep ? { deep: s.deep } : undefined)));
  if (C.paint2) group.add(G.mesh(C.paint2, M.paint(s.cap, { deep: .8 })));
  group.add(G.mesh(C.trim, trimMat()));
  const gl = M.glass(ctx), glass = G.mesh(C.glass, gl), dwin = G.mesh(C.dwin, gl, ...C.piv, C.tilt); glass.castShadow = dwin.castShadow = false; group.add(glass, dwin);
  const lfm = lampMat2('#e9e7e0', '#fff0d8'), lrm = lampMat2('#8e0d10', '#ff1206'); group.add(G.mesh(C.lf, lfm), G.mesh(C.lr, lrm), G.mesh(C.chrome, M.steel(.22)));
  const tire = new THREE.InstancedMesh(C.wh.tire, rubber(), 4), rim = new THREE.InstancedMesh(C.wh.rim, M.steel(.3), 4);
  for (const m of [tire, rim]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
  const zw = C.zw, WH = [[s.ax[1], zw, 1], [s.ax[1], -zw, 1], [s.ax[0], zw, 0], [s.ax[0], -zw, 0]];
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  function set({ wheel = 0, lights = 0, brake = 0, steer = 0, win = 0 } = {}) {
    WH.forEach(([x, z, fr], i) => { const left = z < 0; q.setFromAxisAngle(Y, (fr ? steer : 0) + (left ? PI : 0)).multiply(q2.setFromAxisAngle(Z, left ? wheel : -wheel));
      mx.compose(p.set(x, s.R, z), q, one); tire.setMatrixAt(i, mx); rim.setMatrixAt(i, mx); });
    tire.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true;
    lfm.emissiveIntensity = lights * 7; lrm.emissiveIntensity = lights * .6 + brake * 2.2;
    dwin.scale.y = Math.max(.002, 1 - Math.min(1, Math.max(0, win))); }
  set(); (parent === undefined ? ctx.scene : parent)?.add(group);
  return { group, set, kind, dims: { L: s.L, W: s.W, H: s.H, wheelR: s.R },
    anchors: { driver: new THREE.Vector3(s.hd[0], s.hd[1], C.zd), window: { c: C.win.c.clone(), n: C.win.n.clone(), w: C.win.w, h: C.win.h }, front: new THREE.Vector3(s.L / 2, .5, 0), rear: new THREE.Vector3(-s.L / 2, .5, 0) } }; }

// car by kind: passenger kinds → props/cars.js, van and bus → loft of rings, scooter
export function car(ctx, kind = 'hatch3', { color, parent } = {}) {
  if (C2K.has(kind)) return C2.car(ctx, kind, { color, parent });
  if (kind === 'scooter') return scooter(ctx, { color, parent });
  if (!BX[kind]) throw new Error(`props/road_vehicles.js: unknown kind '${kind}' (cars: ${[...C2K, ...Object.keys(BX), 'scooter'].join(', ')}; bicycles: bike(ctx, ${Object.keys(BK).map(k => `'${k}'`).join(' | ')}))`);
  return boxCar(ctx, kind, { color, parent }); }

// ── SCOOTER (light blue, step-through): body + steering (pivot on the steering axis), 0.22 m wheels ──
const SC = { L: 1.85, W: .7, H: 1.18, R: .22, tw: .11, ax: [-.66, .66], piv: [.44, 1.0], hd: [-.3, 1.58] };
let scCache = null;
function scooterGeo() { if (scCache) return scCache; const s = SC, P = [], TR = [], SP = [], ST = [], LF = [], LR = [], [px, py] = s.piv;
  P.push(slab(rpath([[-.95, .42, .1], [-.9, .63, .18], [-.55, .76, .2], [-.12, .7, .12], [-.06, .5, .1], [-.2, .3, .08], [-.75, .28, .12]]), .5, .13, { seg: 5, cs: 10 }));   // rear engine cover
  P.push(box(.52, .07, .36, .025, .13, .27, 0)); TR.push([box(.46, .012, .3, .004, .13, .31, 0), T.blk2]);                              // floor + rubber mat
  P.push(slab(rpath([[.3, .26, .04], [.42, .24, .05], [.53, .9, .06], [.45, .97, .04]]), .42, .07, { seg: 4 }));                           // leg shield
  TR.push([box(.6, .1, .3, .05, -.48, .81, 0, 0, 0, .04), T.blk], [cyl(.035, .035, .34, -.68, .24, .2, 0, 0, PI / 2), T.grey], [box(.012, .1, .17, .004, -.955, .47, 0), T.plate]);
  LR.push(box(.05, .06, .13, .015, -.93, .62, 0, 0, 0, -.5));
  // steering (coordinates relative to the pivot): handlebar head with the lamp, column, mudguard, wheel arm, grips, mirrors
  const sp = geo => geo.translate(-px, -py, 0);
  SP.push(sp(box(.22, .12, .38, .05, .44, 1.0, 0)), sp(cyl(.04, .04, .22, .5, .86, 0, 0, 0, .27)),
    sp(slab(rpath([...Array(9)].map((_, i) => { const a = .3 + i / 8 * 2.4; return [.66 + Math.cos(a) * .31, .22 + Math.sin(a) * .31, 0]; }).concat([...Array(9)].map((_, i) => { const a = 2.7 - i / 8 * 2.4; return [.66 + Math.cos(a) * .26, .22 + Math.sin(a) * .26, 0]; }))), .17, .05, { seg: 3 })));
  ST.push([sp(box(.05, .26, .04, .015, .62, .34, .08, 0, 0, .27)), T.blk], [sp(cyl(.012, .012, .6, .42, 1.02, 0, PI / 2)), T.chrome], [sp(cyl(.02, .02, .11, .42, 1.02, .3, PI / 2)), T.blk], [sp(cyl(.02, .02, .11, .42, 1.02, -.3, PI / 2)), T.blk]);
  for (const sd of [1, -1]) ST.push([sp(cyl(.006, .006, .2, .4, 1.12, sd * .25, sd * .2)), T.chrome], [sp(cyl(.045, .045, .015, .39, 1.22, sd * .27, 0, 0, PI / 2)), T.chrome]);
  const hl = G.lathe([[0, -.02], [.075, -.02], [.075, .012], [.045, .03], [0, .034]], 24); hl.rotateZ(-PI / 2); LF.push(sp(hl.translate(.545, 1.0, 0)));
  scCache = { s, paint: merge(P), trim: paintVC(TR), lr: merge(LR), sPaint: merge(SP), sTrim: paintVC(ST), lf: merge(LF), wh: wheelGeo(s.R, s.tw) }; return scCache; }

function scooter(ctx, { color, parent } = {}) { const C = scooterGeo(), s = C.s, group = new THREE.Group(); group.name = 'scooter';
  const paint = M.paint(color || PAL.scooter), lfm = lampMat('#e9e7e0', '#fff0d8'), lrm = lampMat('#8e0d10', '#ff2216');
  group.add(G.mesh(C.paint, paint), G.mesh(C.trim, trimMat()), G.mesh(C.lr, lrm));
  const steerG = new THREE.Group(); steerG.position.set(s.piv[0], s.piv[1], 0); steerG.add(G.mesh(C.sPaint, paint), G.mesh(C.sTrim, trimMat()), G.mesh(C.lf, lfm)); group.add(steerG);
  const tire = new THREE.InstancedMesh(C.wh.tire, rubber(), 2), rim = new THREE.InstancedMesh(C.wh.rim, M.steel(.28), 2);
  for (const m of [tire, rim]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
  const axis = new THREE.Vector3(s.ax[1] - s.piv[0], s.R - s.piv[1], 0).normalize(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), mx = new THREE.Matrix4(), m2 = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), pv = new THREE.Vector3(s.piv[0], s.piv[1], 0);
  function set({ wheel = 0, lights = 0, brake = 0, steer = 0 } = {}) {
    q.setFromAxisAngle(axis, -steer); steerG.quaternion.copy(q);
    q2.setFromAxisAngle(Z, -wheel); mx.compose(new THREE.Vector3(s.ax[0], s.R, 0), q2, one); tire.setMatrixAt(0, mx); rim.setMatrixAt(0, mx);
    m2.compose(new THREE.Vector3(s.ax[1] - pv.x, s.R - pv.y, 0), q2, one); mx.compose(pv, q, one).multiply(m2); tire.setMatrixAt(1, mx); rim.setMatrixAt(1, mx);
    tire.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true; lfm.emissiveIntensity = lights * 7; lrm.emissiveIntensity = lights * .8 + brake * 5; }
  set(); (parent === undefined ? ctx.scene : parent)?.add(group);
  return { group, set, kind: 'scooter', dims: { L: s.L, W: s.W, H: s.H, wheelR: s.R },
    anchors: { driver: new THREE.Vector3(...s.hd, 0), seat: new THREE.Vector3(-.45, .87, 0), bars: new THREE.Vector3(.42, 1.02, 0), window: null, front: new THREE.Vector3(s.L / 2, .5, 0), rear: new THREE.Vector3(-s.L / 2, .5, 0) } }; }

// ── BICYCLES: tube frame (paint), trim (vertex colours), steel (handlebar, rack, seat post), cranks (they turn), spoked wheels (InstancedMesh) ──
//   r = [R rear, R front], ax = [x of the rear axle, x of the front axle], bb = crank centre, st = top of the seat tube, ht = [top, bottom] of the head tube, sad = saddle, bars = grips
const BK = {
  city: { r: [.35, .35], ax: [-.56, .56], bb: [-.06, .28], st: [-.25, .86], ht: [[.38, .92], [.44, .68]], sad: [-.3, .99], bars: [.24, 1.07], color: '#232327', fender: 'paint', guard: T.blk, rack: 1, frame: 'diamond' },
  ladies: { r: [.35, .35], ax: [-.56, .56], bb: [-.06, .28], st: [-.25, .86], ht: [[.4, .9], [.45, .68]], sad: [-.3, .97], bars: [.26, 1.05], color: '#7fcfb4', fender: 'paint', guard: T.cream, basket: 1, frame: 'step' },
  cargo: { r: [.34, .25], ax: [-1.0, 1.1], bb: [-.55, .28], st: [-.74, .88], ht: [[-.18, .96], [-.12, .78]], sad: [-.79, 1.0], bars: [-.34, 1.08], color: '#2a5bc4', fender: 'paint', guard: T.blk, frame: 'cargo' },
  kid: { r: [.21, .21], ax: [-.37, .37], bb: [-.03, .18], st: [-.16, .55], ht: [[.25, .6], [.28, .47]], sad: [-.19, .63], bars: [.17, .73], color: '#d42a2a', fender: 'paint', guard: T.blk, frame: 'diamond', small: 1 },
};
// wire / tube between two points
const rod = (a, b, r, n = 6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...A.add(B).multiplyScalar(.5).toArray()); return g; };
const bwCache = new Map();
function bikeWheel(R) { if (bwCache.has(R)) return bwCache.get(R);
  const sp = []; for (let i = 0; i < 28; i++) { const a = i / 28 * PI * 2, b = a + (i % 2 ? .35 : -.35), z = i % 2 ? .032 : -.032; sp.push(rod([Math.cos(b) * .022, Math.sin(b) * .022, z], [Math.cos(a) * (R - .045), Math.sin(a) * (R - .045), 0], .0016, 4)); }
  const g = { tire: merge([new THREE.TorusGeometry(R - .019, .019, 8, 48)]), rim: merge([new THREE.TorusGeometry(R - .042, .009, 6, 48), cyl(.022, .022, .09, 0, 0, 0, PI / 2), ...sp]) };
  bwCache.set(R, g); return g; }
const bkCache = new Map();
function bikeGeo(kind) { if (bkCache.has(kind)) return bkCache.get(kind);
  const b = BK[kind], P = [], TR = [], ST = [], CR = [], WD = [], tr = b.small ? .015 : .019, [xr, xf] = b.ax, [Rr, Rf] = b.r, [bx, by] = b.bb, [sx, sy] = b.st, [ht, hb] = b.ht, v3 = (p, z = 0) => [p[0], p[1], z];
  const T2 = (pts, r = tr) => P.push(tube(pts, r));
  // frame
  T2([v3(b.bb), v3(b.st)]); T2([v3(ht, 0), v3(hb, 0)], tr * 1.25);
  if (b.frame === 'diamond') { T2([v3([sx, sy - .03]), v3([ht[0] + .01, ht[1] - .03])]); T2([v3(b.bb), v3([hb[0] - .01, hb[1] + .02])]); }
  if (b.frame === 'step') { T2([v3([ht[0] + .01, ht[1] - .05]), [.12, .42, 0], v3(b.bb)]); T2([v3([hb[0], hb[1] + .02]), [.16, .34, 0], [bx + .05, by + .01, 0]]); }
  for (const z of [-.05, .05]) { T2([[bx, by, z * .4], [xr, Rr, z]], tr * .7); T2([[sx, sy - .04, z * .3], [xr, Rr, z]], tr * .7); }
  if (b.frame === 'cargo') { T2([v3([sx, sy - .04]), v3([ht[0], ht[1] - .06])], tr * 1.2); T2([v3(b.bb), [-.1, .3, 0], [-.02, .2, 0]], tr * 1.3);
    for (const z of [-.2, .2]) T2([[-.04, .2, z * .5], [.05, .19, z], [.86, .19, z], [.95, .24, z * .5]], tr); T2([[.95, .24, 0], [1.0, .64, 0]], tr * 1.3);
    // long front fork of the box bike
    for (const z of [-.05, .05]) T2([[1.0, .62, z * .6], [1.08, .4, z], [xf, Rf, z]], tr * .8);
    WD.push(box(.8, .018, .62, .004, .4, .23, 0), box(.8, .5, .018, .004, .4, .47, .3), box(.8, .5, .018, .004, .4, .47, -.3), box(.018, .5, .62, .004, .0, .47, 0), box(.018, .5, .62, .004, .8, .47, 0));
    ST.push(rod([-.12, .78, 0], [-.1, .3, 0], .012)); }
  else for (const z of [-.05, .05]) T2([[hb[0], hb[1] - .02, z * .6], [xf - .03, Rf + .12, z], [xf, Rf, z]], tr * .75);
  // mudguards (paint), saddle, seat post, handlebar, grips, chain guard, rack, basket
  const fen = (x, R, a0, a1) => P.push(at(new THREE.TorusGeometry(R + .03, .02, 6, 28, a1 - a0), x, R, 0, 0, 0, a0, [1, 1, 1.9]));
  fen(xr, Rr, .25, 2.9); if (b.frame !== 'cargo') fen(xf, Rf, .15, 2.4); else fen(xf, Rf, .3, 2.5);
  const [ax_, ay_] = b.sad; ST.push(rod([sx, sy - .05, 0], [ax_ + .02, ay_ - .03, 0], .013));
  TR.push([box(.15, .07, .2, .03, ax_ - .04, ay_, 0), T.brown], [box(.14, .05, .08, .02, ax_ + .08, ay_ + .005, 0), T.brown]);
  const [rx_, ry_] = b.bars, hx = ht[0], hy = ht[1]; ST.push(rod([hx, hy - .02, 0], [hx - .01, hy + .1, 0], .014), tube([[rx_, ry_, -.29], [hx - .07, ry_ + .01, -.2], [hx - .02, hy + .1, 0], [hx - .07, ry_ + .01, .2], [rx_, ry_, .29]], .011));
  for (const z of [-.29, .29]) TR.push([cyl(.017, .017, .11, rx_ - .03, ry_, z, 0, 0, PI / 2), T.blk]);
  TR.push([slab(rpath([[bx + .1, by + .1, .09], [bx + .1, by - .09, .09], [xr - .05, Rr - .05, .05], [xr - .05, Rr + .06, .05]]), .05, .015, { seg: 2, z0: .075 }), b.guard]);
  if (b.rack) { for (const z of [-.08, .08]) ST.push(rod([-.28, .8, z], [-.76, .8, z], .008), rod([-.72, .8, z], [xr, Rr, z * .8], .007)); for (const x of [-.32, -.5, -.68]) ST.push(rod([x, .8, -.08], [x, .8, .08], .007)); }
  if (b.basket) { const cx = xf + .08, cy = .9; TR.push([box(.3, .012, .34, .004, cx, cy - .1, 0), T.wick], [box(.3, .2, .012, .004, cx, cy, .17), T.wick], [box(.3, .2, .012, .004, cx, cy, -.17), T.wick], [box(.012, .2, .34, .004, cx - .15, cy, 0), T.wick], [box(.012, .2, .34, .004, cx + .15, cy, 0), T.wick]);
    for (let i = 0; i < 4; i++) TR.push([box(.32, .014, .36, .007, cx, cy - .07 + i * .055, 0), T.brown]); ST.push(rod([cx, cy - .11, 0], [xf, Rf, 0], .008), rod([hx, hy - .04, 0], [cx - .12, cy - .1, 0], .008)); }
  // cranks: chainring, arms, pedals (centre on the crank axis)
  const cl = b.small ? .12 : .17; CR.push([new THREE.TorusGeometry(b.small ? .07 : .1, .008, 6, 32).translate(0, 0, .06), T.grey], [cyl(.025, .025, .14, 0, 0, 0, PI / 2), T.grey],
    [box(.025, cl, .015, .006, 0, cl / 2, .085), T.grey], [box(.025, cl, .015, .006, 0, -cl / 2, -.085), T.grey], [box(.09, .022, .07, .006, 0, cl, .13), T.blk], [box(.09, .022, .07, .006, 0, -cl, -.13), T.blk]);
  const out = { b, paint: merge(P), trim: paintVC(TR), steel: merge(ST), crank: paintVC(CR), wood: WD.length ? G.boxUV(merge(WD)) : null, w: [bikeWheel(Rr), Rr === Rf ? null : bikeWheel(Rf)] };
  bkCache.set(kind, out); return out; }

export function bike(ctx, kind = 'city', { parent, color } = {}) { const C = bikeGeo(kind), b = C.b, group = new THREE.Group(), body = new THREE.Group(); group.name = 'bike_' + kind; group.add(body);
  body.add(G.mesh(C.paint, M.paint(color || b.color)), G.mesh(C.trim, trimMat()), G.mesh(C.steel, M.steel(.3)));
  if (C.wood) body.add(G.mesh(C.wood, M.wood({ col: '#b98a58', boards: 6, seed: 3, tile: 1 })));
  const crank = G.mesh(C.crank, trimMat()); crank.position.set(b.bb[0], b.bb[1], 0); body.add(crank);
  const W = [], mk = (g, n) => { const t = new THREE.InstancedMesh(g.tire, rubber(), n), r = new THREE.InstancedMesh(g.rim, M.steel(.25), n); for (const m of [t, r]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; body.add(m); } return [t, r]; };
  if (C.w[1]) W.push([mk(C.w[0], 1), 0, b.ax[0], b.r[0]], [mk(C.w[1], 1), 0, b.ax[1], b.r[1]]); else { const m = mk(C.w[0], 2); W.push([m, 0, b.ax[0], b.r[0]], [m, 1, b.ax[1], b.r[1]]); }
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  function set({ wheel = 0, lean = 0 } = {}) { body.rotation.x = lean;
    for (const [[t, r], i, x, R] of W) { mx.compose(p.set(x, R, 0), q.setFromAxisAngle(Z, -wheel * b.r[0] / R), one); t.setMatrixAt(i, mx); r.setMatrixAt(i, mx); t.instanceMatrix.needsUpdate = r.instanceMatrix.needsUpdate = true; }
    const cr = -wheel * .45; crank.rotation.z = cr; return { crank: cr }; }
  set(); (parent === undefined ? ctx.scene : parent)?.add(group);
  const [sx, sy] = b.sad;
  return { group, set, kind, dims: { L: b.ax[1] + b.r[1] - b.ax[0] + b.r[0], wheelR: b.r[0] },
    anchors: { saddle: new THREE.Vector3(sx, sy + .04, 0), bars: new THREE.Vector3(b.bars[0], b.bars[1], 0), pedal: new THREE.Vector3(b.bb[0], b.bb[1], 0), crankLen: b.small ? .12 : .17 } }; }

export async function build(ctx, { kind = 'bus', color, parent } = {}) { return BK[kind] ? bike(ctx, kind, { color, parent }) : car(ctx, kind, { color, parent }); }

// ── demo: ?m=props/road_vehicles on the sheet stage (world/showcase.js); views listed in the header ──
// The views after the strip reproduce the original model sheet (same placement, same cameras). In the studio (&st=studio) they also match the studio of that sheet (a fair
// before/after): no hemisphere fill, the AO radius of its cove.
// The town view builds sets/town.js (without its outer ring) and the stand-in crossroads of sets/town_demo.js; both stay hidden in the other views.
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'); await import('../world/states_town.js');
  const town = await (await import('../sets/town.js')).build(ctx, { outer: false }), road = (await import('../sets/town_demo.js')).streets(ctx);
  const van = car(ctx, 'van'), bus = car(ctx, 'bus'), hero = ctx.Q.get('k') === 'van' ? van : bus;
  const rowK = ['hatch3', 'compact5', 'hatchY', 'estate', 'van', 'bus', 'scooter'], rowP = [[-.35, 7.26], [-.43, 4.53], [-.27, 1.82], [-.85, -.94], [-1.45, -3.91], [-3.75, -7.26], [1.2, 9.3]];
  const row = rowK.map(k => car(ctx, k));
  const bk = [['kid', .3, 2.6], ['ladies', -.4, 1.3], ['scooter', .4, 0], ['city', -.3, -1.4], ['cargo', .2, -2.8]].map(([k, x, z]) => ({ v: k === 'scooter' ? car(ctx, k) : bike(ctx, k), x, z }));
  const all = [van, bus, ...row, ...bk.map(b => b.v)];
  const reset = () => { for (const o of all) { o.group.visible = o === hero; o.group.position.set(0, 0, 0); o.group.rotation.set(0, 0, 0); } van.set({ wheel: .4 }); bus.set({ wheel: .4 });
    row.forEach((c, k) => c.set({ wheel: k * .7 })); bk.forEach((b, k) => b.v.set({ wheel: k * .9 })); town.group.visible = road.visible = false; if (S?.ground) S.ground.visible = true; };
  let S = null;
  const sheetLight = () => { if (S && ctx.state() === 'studio') { S.hemi.intensity = 0; ctx.post.P.aoRad = .48; } };   // the original sheet's studio: no fill, AO of its size-3 cove
  const show = (list, fn) => () => { sheetLight(); hero.group.visible = false; for (const o of list) o.group.visible = true; fn?.(); };
  const V = (pos, look, fov, set, extra) => ({ pos, look, fov, set, ...extra });
  // traffic on the main street of the town (east = +X, eastbound lane z = +1.75, westbound z = −1.75, bike lanes at |z| = 4.5), camera on the south sidewalk looking west
  const traffic = () => { town.group.visible = road.visible = true; if (S.ground) S.ground.visible = false;
    const put = (o, x, z, west, st) => { o.group.visible = true; o.group.position.set(x, 0, z); o.group.rotation.y = west ? PI : 0; o.set(st); };
    put(bus, 41, 1.75, 0, { wheel: 2.1 }); put(van, 48, -1.75, 1, { wheel: 1.3 }); put(row[0], 53.5, 1.75, 0, { wheel: .6, brake: 1 }); put(row[1], 33, -1.75, 1, { wheel: 3.2 });
    put(row[6], 57.5, 1.1, 0, { wheel: 1.7, steer: .05 }); put(bk[3].v, 55, 4.5, 0, { wheel: 2.4 }); put(bk[1].v, 45, -4.5, 1, { wheel: 1.1 }); };
  const views = [
    V([10.4, 2.3, 11.2], [.1, 1.15, 0], 40, show([van], () => van.set({ wheel: .4, steer: .25 }))), V([-10.8, 2.6, -10.8], [-.1, 1.15, 0], 40, show([van], () => van.set({ wheel: .4, brake: 1 }))),
    V([0, 1.7, 28.5], [0, 1.5, 0], 40, show([bus])), V([17.5, 3, 14.5], [.6, 1.5, 0], 40, show([bus], () => bus.set({ wheel: .4, steer: .2 }))),
    V([-17.5, 3, -14.5], [-.6, 1.5, 0], 40, show([bus], () => bus.set({ wheel: .4, brake: 1 }))),
    V([-1, 4.2, 11], [0, .5, 0], 30, show(bk.map(b => b.v), () => bk.forEach(b => b.v.group.position.set(b.x, 0, b.z)))),
    V([4, 8, 22], [-2, .9, 0], 40, show(row, () => row.forEach((c, i) => c.group.position.set(rowP[i][0], 0, rowP[i][1])))),
    V([63, 1.7, 6.4], [40, 2.4, -1.5], 50, traffic, { state: 'town_noon', shadow: { cx: 46, cz: 0, half: 30, dist: 160 } })];
  S = await showcase(ctx, hero.group, { front: 'x', fit: .8, views, onView: reset });
  reset(); return S;
}
