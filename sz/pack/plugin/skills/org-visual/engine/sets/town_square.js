// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/town_square.js: a small Dutch town around a crossroads that is (or becomes) a brick square; final-quality town (static, merged by material into about 30 draw calls).
// Units and axes: metres, Y up, y = 0 = road surface; the centre of the crossroads is the origin, the main street runs along X (east = +X), the side street along Z (south = +Z).
// Plan (constants in ./town_kit.js): the square ±SQ (25 m) between the facades, four street arms of width 2·ARM out to |axis| = ARM_LEN (70 m). In each quadrant an L-shaped block:
//   rows of narrow brick houses (stepped, bell and neck gables, saddle and cornice roofs). Facades are wall skins with REAL OPENINGS: windows and doors sit in reveals RV deep,
//   shops have deep shop windows (ground floor set back 1 m, unlit interior with goods and shelves), a slanted striped awning with a scalloped valance, a hanging sign (pictograms only:
//   bread, bicycle, cup; no lettering) and a wall lantern. Chimneys, downpipes, dormers, white gable copings, hoist beams. Block interiors = smaller buildings and yards with trees;
//   an outer ring of simple terraced blocks out to ±150 m, fields beyond (to ±1500 m). The module draws NO street surface inside ±72 m: use sets/town_crossing.js (before / after).
// Landmarks: the town hall with a bell tower (west side of the square, x = −SQ, z in [ARM, SQ], facing +X), a brown corner building with a glazed cafe and a terrace
//   (south-east corner of the square), a brick church with a green copper spire in the distance (−90, 0, −80). Trees, hedges and planters come from ./town_foliage.js.
import * as FOL from './town_foliage.js';
import * as THREE from 'three';
import * as TK from './town_kit.js';
import * as M from '../kit/mat.js';
import { canvasTex } from '../core/util.js';

const L = { ARM: TK.ARM, SQ: TK.SQ, ARM_LEN: TK.ARM_LEN, CURB: TK.CURB, PAL: TK.TOWN_PAL };
const { G } = M, { ARM, SQ, ARM_LEN: AL, PAL } = L, V3 = THREE.Vector3, PI = Math.PI;
const C = h => new THREE.Color(h), WHITE = new THREE.Color(1, 1, 1);
const brickC = h => C(h).multiplyScalar(1.08);      // the brick texture is light (about 0.85); the vertex colour compensates
const DQ = 12;                                       // depth of the houses facing the square and of the corner fill; houses facing the streets are 10–12 m deep
const TP = 1.2;                                      // roof pitch behind a gable (about 50°)
const HB = ['#a5442c', '#b8553a', '#8f3b2a', '#9a5a3c', '#c06a48'];   // house brick: red-orange to brown-red
const WALK = 40;                                     // reach of the change to a brick square: sidewalk items with |x| < 40 and |z| < 40 move down with set({ curbs })
let B = null, BM = null, Ck = null;                  // buckets by material (BM = movable sidewalk items inside the reach), colours (linear)
const walkAt = (x, z) => Math.abs(x) < WALK && Math.abs(z) < WALK ? [BM, 0] : [B, L.CURB];   // [buckets, foot y]
const RV = .17;                                      // wall skin thickness = depth of the window and door reveals
const TB = 1.5;                                      // brick texture tile in m
const TREE_U = 6.5;                                  // street trees: trunk distance from the arm axis (sidewalk 5.5–8.5)
let WK = 0, GREEN = null;                            // window counter (interior atlas), lists for ./town_foliage.js

// ── bucket: world-space geometry + vertex colour; world = texture tile length in m (UV from position) or 0 (own UV) ──
class Bk {
  constructor(mat, world = 0, cast = true) { this.mat = mat; this.world = world; this.cast = cast; this.P = []; this.N = []; this.U = []; this.K = []; }
  add(geo, m4, c = WHITE) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m4) g.applyMatrix4(m4);
    const p = g.attributes.position.array, n = g.attributes.normal.array, uv = g.attributes.uv?.array, vc = g.attributes.color?.array, k = this.world;
    for (let i = 0, m = p.length / 3; i < m; i++) {
      const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], nx = n[i * 3], ny = n[i * 3 + 1], nz = n[i * 3 + 2];
      this.P.push(x, y, z); this.N.push(nx, ny, nz);
      if (vc) this.K.push(vc[i * 3], vc[i * 3 + 1], vc[i * 3 + 2]); else this.K.push(c.r, c.g, c.b);
      if (k) { const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
        if (ax >= ay && ax >= az) this.U.push(z / k, y / k); else if (ay >= az) this.U.push(x / k, z / k); else this.U.push(x / k, y / k); }
      else this.U.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0);
    }
    g.dispose(); geo.dispose();
  }
  mesh() {
    if (!this.P.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.K, 3));
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, this.mat); m.castShadow = this.cast; m.receiveShadow = true; return m;
  }
}

// ── facade frame: local x along the facade (t), y up, z = normal (front); t = (nz, −nx), so the frame is right-handed ──
function frame(ox, oz, nx, nz) {
  const tx = nz, tz = -nx, b = new THREE.Matrix4().makeBasis(new V3(tx, 0, tz), new V3(0, 1, 0), new V3(nx, 0, nz)).setPosition(ox, 0, oz);
  return { ox, oz, tx, tz, nx, nz, b };
}
const sub = (F, x, z = 0, flip = 0) => { const ox = F.ox + F.tx * x + F.nx * z, oz = F.oz + F.tz * x + F.nz * z; return flip ? frame(ox, oz, -F.nx, -F.nz) : frame(ox, oz, F.nx, F.nz); };
const wp = (F, x, y, z) => [F.ox + F.tx * x + F.nx * z, y, F.oz + F.tz * x + F.nz * z];
const W0 = frame(0, 0, 0, 1);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3(1, 1, 1);
const mx = (F, x, y, z, rx = 0, ry = 0, rz = 0) => F.b.clone().multiply(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s));
const box = (bk, F, x0, x1, y0, y1, z0, z1, c, r = 0) => { const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  bk.add(r > 0 ? G.rbox(w, h, d, r) : new THREE.BoxGeometry(w, h, d), mx(F, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c); };
const rect = (bk, x0, x1, z0, z1, y, c) => bk.add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mx(W0, (x0 + x1) / 2, y, (z0 + z1) / 2, -PI / 2, 0, 0), c);
// planar polygon (fan), UV in metres: u along the first edge, v down the slope
function face(bk, F, pts, c) {
  const P = pts.map(p => new V3(...p)), e1 = P[1].clone().sub(P[0]).normalize(), nn = P[1].clone().sub(P[0]).cross(P[2].clone().sub(P[0])).normalize(), e2 = nn.clone().cross(e1);
  const pos = [], uv = [];
  for (let i = 1; i < P.length - 1; i++) for (const q of [P[0], P[i], P[i + 1]]) { const d = q.clone().sub(P[0]); pos.push(q.x, q.y, q.z); uv.push(d.dot(e1), d.dot(e2)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); bk.add(g, F.b, c);
}
// quads [a, b, c, d, [u0, v0, u1, v1]] in a local frame
function quads(bk, F, list, c) {
  const pos = [], uv = [];
  for (const [a, b, cc, d, [u0, v0, u1, v1]] of list) { pos.push(...a, ...b, ...cc, ...a, ...cc, ...d); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); bk.add(g, F.b, c);
}

// ── roofs ──
const TH = .14;
// saddle roof, ridge along local z (gable to the street): xL..xR, eaves yE, ridge height rise, from zF (front) to zB
function roofZ(bk, F, xL, xR, yE, rise, zF, zB, c, ov = 0, noCap = false) {
  const hw = (xR - xL) / 2, tp = rise / hw, p = Math.atan(tp), xm = (xL + xR) / 2, yR = yE + rise, Lz = zF - zB, zc = (zF + zB) / 2;
  for (const s of [-1, 1]) {
    const ex = xm + s * (hw + ov), ey = yE - ov * tp, S = Math.hypot(hw + ov, rise + ov * tp), nx = s * Math.sin(p), ny = Math.cos(p);
    bk.add(G.boxUV(new THREE.BoxGeometry(S, TH, Lz), { swap: true }), mx(F, (ex + xm) / 2 - nx * TH / 2, (ey + yR) / 2 - ny * TH / 2, zc, 0, 0, -s * p), c);
  }
  if (!noCap) bk.add(G.boxUV(new THREE.BoxGeometry(.2, .12, Lz)), mx(F, xm, yR, zc), c);
}
// saddle roof, ridge along local x (cornice house, eaves to the street): from zF (front) to zB, ov = eaves overhang
function roofX(bk, F, zF, zB, yE, rise, xL, xR, c, ov = 0, ovS = 0, noCap = false) {
  const hd = (zF - zB) / 2, tq = rise / hd, q = Math.atan(tq), zm = (zF + zB) / 2, yR = yE + rise, Lx = xR - xL + 2 * ovS, xc = (xL + xR) / 2;
  for (const s of [1, -1]) {
    const ez = zm + s * (hd + ov), ey = yE - ov * tq, S = Math.hypot(hd + ov, rise + ov * tq), nz = s * Math.sin(q), ny = Math.cos(q);
    bk.add(G.boxUV(new THREE.BoxGeometry(Lx, TH, S)), mx(F, xc, (ey + yR) / 2 - ny * TH / 2, (ez + zm) / 2 - nz * TH / 2, s * q, 0, 0), c);
  }
  if (!noCap) bk.add(G.boxUV(new THREE.BoxGeometry(Lx, .12, .2)), mx(F, xc, yR, zm), c);
}
const triShape = (a, b, h) => { const s = new THREE.Shape(); s.moveTo(a, 0); s.lineTo(b, 0); s.lineTo((a + b) / 2, h); s.closePath(); return s; };
// triangular gable wall in the xy plane, thickness z0..z1
const triZ = (bk, F, xL, xR, yE, rise, z0, z1, c) => bk.add(new THREE.ExtrudeGeometry(triShape(xL, xR, rise), { depth: z1 - z0, bevelEnabled: false }), mx(F, 0, yE, z0), c);
// triangular gable wall in the zy plane (ridge along x), thickness x0..x1
const triX = (bk, F, zF, zB, yE, rise, x0, x1, c) => bk.add(new THREE.ExtrudeGeometry(triShape(-zF, -zB, rise), { depth: x1 - x0, bevelEnabled: false }), mx(F, x0, yE, 0, 0, PI / 2, 0), c);

// ── gable outline (local x 0..w, y from the eaves); o = offset for the white coping ──
function gShape(type, w, R, o = 0) {
  const s = new THREE.Shape(), st = (x, y) => s.lineTo(x, y);
  if (type === 'step') {
    const n = w > 5.5 ? 4 : 3, xn = w / 2 - .45, sw = xn / n, ys = i => (i + 1) * sw * TP + .3, top = R + .45, caps = [];
    s.moveTo(0, 0);
    for (let i = 0; i < n; i++) { st(i * sw, ys(i)); st((i + 1) * sw, ys(i)); caps.push([i * sw, (i + 1) * sw, ys(i)], [w - (i + 1) * sw, w - i * sw, ys(i)]); }
    st(xn, top); st(w - xn, top); caps.push([xn, w - xn, top]);
    for (let i = n - 1; i >= 0; i--) { st(w - (i + 1) * sw, ys(i)); st(w - i * sw, ys(i)); }
    st(w, 0); s.closePath(); return { s, top, caps };
  }
  const yb = o > 0 ? .25 : 0; s.moveTo(-o, yb); if (!o) st(0, .25);
  if (type === 'bell') {
    const xn = .22 * w, Hb = xn * TP + .45, Hn = R + .15, top = Hn + .45;
    s.bezierCurveTo(-o, Hb * .8 + o, xn * .25 - o, Hb + o, xn - o, Hb + o); st(xn - o, Hn + o);
    s.quadraticCurveTo(w / 2, 2 * top - Hn + o, w - xn + o, Hn + o); st(w - xn + o, Hb + o);
    s.bezierCurveTo(w - xn * .25 + o, Hb + o, w + o, Hb * .8 + o, w + o, .25); if (!o) st(w, 0); s.closePath(); return { s, top };
  }
  const xn = .3 * w, sH = xn * TP + .3, Hn = R + .25, top = Hn + .7;
  st(-o, sH + o); st(xn - o, sH + o); st(xn - o, Hn + o); st(w / 2, top + o * 1.6); st(w - xn + o, Hn + o); st(w - xn + o, sH + o); st(w + o, sH + o); st(w + o, yb);
  s.closePath(); return { s, top };
}

// ── facade details ──
// wall skin with openings: x0..x1 × y0..y1 in frame F, thickness d (z1 − d .. z1); an opening [xa, ya, xb, yb] or with a half circle above yb [xa, ya, xb, yb, 1]
function skin(bk, F, x0, x1, y0, y1, holes, c, d = RV, z1 = 0) {
  const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
  for (const [xa, ya, xb, yb, arch] of holes) { const p = new THREE.Path(); p.moveTo(xa, ya); p.lineTo(xb, ya); p.lineTo(xb, yb);
    if (arch) p.absarc((xa + xb) / 2, yb, (xb - xa) / 2, 0, PI, false); else p.lineTo(xa, yb); p.closePath(); s.holes.push(p); }
  bk.add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }), mx(F, 0, 0, z1 - d), c);
}
// plane with UVs into the k-th column of an atlas
const atl = (w, h, k, n = 4) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, (k + .02 + u.getX(i) * .96) / n); return g; };
// vertex colour with a simple shade from the normal (unlit shop interiors)
const lit = (g, c, k = .34) => { const n = g.attributes.normal, a = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) { const s = 1 - k + k * (.5 + .5 * n.getY(i)); a[i * 3] = c.r * s; a[i * 3 + 1] = c.g * s; a[i * 3 + 2] = c.b * s; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// plane with a colour gradient from bottom (c0) to top (c1)
const grad = (g, c0, c1) => { const p = g.attributes.position, a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = p.getY(i) > 0 ? c1 : c0; a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// prism along a segment a → b in the facade plane (gable coping, raking cornice, handrail): width wd, depth z0..z1
function trim(bk, F, a, b, wd, z0, z1, c, y0 = 0) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-3) return;
  bk.add(new THREE.BoxGeometry(l + wd * .6, wd, z1 - z0), mx(F, (a[0] + b[0]) / 2, y0 + (a[1] + b[1]) / 2, (z0 + z1) / 2, 0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])), c);
}
// double-sided quads (awning canvas in a single-sided material)
const both = list => list.concat(list.map(([a, b, c, d, uv]) => [d, c, b, a, uv]));

// window in a wall opening (the opening comes from skin): interior with curtains, glass, a white frame with glazing bars set in the reveal, stone sill, lintel
// o: zb = back plane (−RV; 0 = window in front of the wall), lint 'stone' | 'arch', bc brick colour, grid [vertical, horizontal], sill, sur = stone surround, hatch = colour of wooden shutters
const WSEQ = [0, 1, 2, 0, 3, 1, 0, 2];
function win(F, x0, y0, w, h, o = {}) {
  const fc = o.fc || Ck.frame, zb = o.zb ?? -RV, t = .065, zf = zb + .085, x1 = x0 + w, y1 = y0 + h, xm = x0 + w / 2, zw = zb + RV;
  if (o.hatch) { box(B.paint, F, x0 + t, x1 - t, y0 + t, y1 - t, zb + .01, zb + .05, o.hatch); box(B.back, F, xm - .012, xm + .012, y0 + t, y1 - t, zb + .05, zb + .054, Ck.back); }
  else {
    B.winIn.add(atl(w, h, WSEQ[WK++ % 8]), mx(F, xm, y0 + h / 2, zb + .02));
    B.glass.add(new THREE.PlaneGeometry(w - .04, h - .04), mx(F, xm, y0 + h / 2, zb + .05));
    const [nv, nh] = o.grid || [1, 0], bz = zf - .02;
    for (let i = 1; i <= nv; i++) { const x = x0 + w * i / (nv + 1); box(B.plain, F, x - .024, x + .024, y0 + t, y1 - t, zb + .02, bz, fc); }
    if (o.grid) for (let j = 1; j <= nh; j++) { const y = y0 + h * j / (nh + 1); box(B.plain, F, x0 + t, x1 - t, y - .024, y + .024, zb + .02, bz, fc); }
    else { const yt = y0 + h * .66; box(B.plain, F, x0 + t, x1 - t, yt - .03, yt + .03, zb + .02, bz + .01, fc); }
  }
  box(B.plain, F, x0, x0 + t, y0, y1, zb + .01, zf, fc); box(B.plain, F, x1 - t, x1, y0, y1, zb + .01, zf, fc);
  box(B.plain, F, x0 + t, x1 - t, y1 - t, y1, zb + .01, zf, fc); box(B.plain, F, x0 + t, x1 - t, y0, y0 + t, zb + .01, zf, fc);
  if (o.sill !== false) box(B.plain, F, x0 - .07, x1 + .07, y0 - .09, y0, zb + .01, zw + .075, Ck.sill);
  if (o.sur) { for (const x of [x0 - .15, x1]) box(B.plain, F, x, x + .15, y0 - .09, y1 + .16, zw - .02, zw + .035, Ck.sill); box(B.plain, F, x0, x1, y1, y1 + .16, zw - .02, zw + .035, Ck.sill);
    box(B.plain, F, xm - .1, xm + .1, y1 - .02, y1 + .24, zw - .02, zw + .06, Ck.sill); }
  else if (o.lint === 'stone') { box(B.plain, F, x0 - .1, x1 + .1, y1 + .02, y1 + .2, zw - .02, zw + .035, Ck.sill); box(B.plain, F, xm - .09, xm + .09, y1, y1 + .26, zw - .02, zw + .055, Ck.sill); }
  else if (o.lint === 'arch') quads(B.brickV, F, [[[x1, y1 + .01, zw + .02], [x1 + .07, y1 + .26, zw + .02], [x0 - .07, y1 + .26, zw + .02], [x0, y1 + .01, zw + .02], [.06 / 7, x1 / TB, .49 / 7, x0 / TB]]], o.bc.clone().multiplyScalar(.78));
}
// flat window (distant and rear facades)
function flatWin(F, x, y, w, h) {
  B.plain.add(new THREE.PlaneGeometry(w + .18, h + .18), mx(F, x + w / 2, y + h / 2, .02), Ck.frame);
  B.back.add(new THREE.PlaneGeometry(w, h), mx(F, x + w / 2, y + h / 2, .035), Ck.back2);
  B.plain.add(new THREE.PlaneGeometry(.06, h), mx(F, x + w / 2, y + h / 2, .045), Ck.frame);
  B.plain.add(new THREE.PlaneGeometry(w, .06), mx(F, x + w / 2, y + h * .66, .046), Ck.frame);
}
// door leaf: two panels, a brass knob and a letter slot
function leaf(F, x0, x1, y0, y1, z, c) {
  const h = y1 - y0, xm = (x0 + x1) / 2, cd = c.clone().multiplyScalar(.8);
  box(B.paint, F, x0, x1, y0, y1, z, z + .045, c);
  for (const [a, b] of [[y0 + .2, y0 + h * .42], [y0 + h * .5, y1 - .18]]) box(B.paint, F, x0 + .15, x1 - .15, a, b, z + .045, z + .062, cd, .008);
  B.gold.add(new THREE.SphereGeometry(.035, 8, 6), mx(F, x1 - .11, y0 + h * .46, z + .085)); box(B.gold, F, xm - .11, xm + .11, y0 + h * .452, y0 + h * .485, z + .045, z + .068);
}
// door in a wall opening [x0 − .08, .15, x0 + w + .08, h + .6]: white frame, leaf, fanlight, stone step
function door(F, x0, w, h, c) {
  const zb = -RV, x1 = x0 + w, yt = h + .6, xm = x0 + w / 2, ym = (h + .08 + yt - .07) / 2;
  for (const x of [x0 - .08, x1]) box(B.plain, F, x, x + .08, .15, yt, zb, zb + .12, Ck.frame);
  box(B.plain, F, x0, x1, h, h + .08, zb, zb + .12, Ck.frame); box(B.plain, F, x0, x1, yt - .07, yt, zb, zb + .12, Ck.frame);
  leaf(F, x0, x1, .15, h, zb + .03, c);
  B.winIn.add(atl(w, yt - h - .15, 3), mx(F, xm, ym, zb + .02)); B.glass.add(new THREE.PlaneGeometry(w, yt - h - .15), mx(F, xm, ym, zb + .05));
  box(B.plain, F, xm - .02, xm + .02, h + .08, yt - .07, zb + .03, zb + .09, Ck.frame);
  box(B.plain, F, x0 - .24, x1 + .24, 0, .15, zb, .4, Ck.stone, .015);
}
// striped awning: slanted canvas with side wedges, scalloped valance (one arc per stripe), cassette at the wall, front bar and arms (k = colour 0–2)
function awning(F, x0, x1, ya, P, k) {
  const z0 = .1, yb = ya - (P - z0) * .5, vh = .23, n = Math.max(2, Math.round((x1 - x0) / .26)), sw = (x1 - x0) / n, U = x => (x - x0) / (2 * sw), Q = [];
  Q.push([[x0, yb, P], [x1, yb, P], [x1, ya, z0], [x0, ya, z0], [0, 0, n / 2, 1]]);
  Q.push([[x0, yb, z0], [x0, yb, P], [x0, ya, z0], [x0, ya, z0], [.7, 0, .8, 1]], [[x1, yb, P], [x1, yb, z0], [x1, ya, z0], [x1, ya, z0], [.7, 0, .8, 1]]);
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { const xa = x0 + sw * (i + j / 6), xb = x0 + sw * (i + (j + 1) / 6), ba = yb - vh * (.5 + .5 * Math.sin(PI * j / 6)), bb = yb - vh * (.5 + .5 * Math.sin(PI * (j + 1) / 6));
    Q.push([[xa, ba, P], [xb, bb, P], [xb, yb, P], [xa, yb, P], [U(xa), 0, U(xb), 1]]); }
  quads(B.aw[k], F, Q);
  box(B.plain, F, x0 - .02, x1 + .02, ya - .05, ya + .06, .04, .14, Ck.frame);
  B.plain.add(new THREE.CylinderGeometry(.022, .022, x1 - x0, 6), mx(F, (x0 + x1) / 2, yb - .005, P - .02, 0, 0, PI / 2), Ck.frame);
  for (const x of [x0 + .03, x1 - .03]) box(B.iron, F, x - .014, x + .014, yb - .05, yb - .02, .05, P - .02);
}
// wall lantern: bracket with a strut, small roof, glazed body (y = body centre, z0 = wall plane)
function lantern(F, x, y, z0 = 0) {
  box(B.iron, F, x - .014, x + .014, y + .2, y + .228, z0, z0 + .34); box(B.iron, F, x - .04, x + .04, y + .1, y + .3, z0, z0 + .02);
  B.iron.add(new THREE.BoxGeometry(.02, .02, .3), mx(F, x, y + .11, z0 + .14, -.72, 0, 0));
  B.iron.add(new THREE.CylinderGeometry(.008, .008, .09, 4), mx(F, x, y + .165, z0 + .32));
  B.iron.add(new THREE.ConeGeometry(.125, .09, 6), mx(F, x, y + .1, z0 + .32));
  B.lampG.add(new THREE.CylinderGeometry(.088, .056, .2, 6), mx(F, x, y - .05, z0 + .32));
  B.iron.add(new THREE.CylinderGeometry(.06, .04, .035, 6), mx(F, x, y - .165, z0 + .32));
}
// goods in the shop window on a platform (k: 0 bakery, 1 bicycles, 2 cafe, else boxes and vases); unlit, shade from the normal
function goods(F, xa, xb, y, z, k, R) {
  const add = (g, c, x, yy, zz = 0, rx = 0, ry = 0, rz = 0) => B.shopIn.add(lit(g, c), mx(F, x, y + yy, z + zz, rx, ry, rz));
  const n = Math.max(2, Math.round((xb - xa) / (k === 1 ? 1.25 : .62))), it = Ck.items;
  for (let i = 0; i < n; i++) { const x = xa + (xb - xa) * (i + .5) / n, j = i % 2;
    if (k === 0) {
      if (j) { add(new THREE.SphereGeometry(.17, 10, 7).scale(1.3, .68, .9), Ck.bread[0], x, .11, 0, 0, R() - .5); add(new THREE.SphereGeometry(.12, 10, 7).scale(1.2, .7, .9), Ck.bread[1], x + .05, .27, -.02, 0, R() - .5); }
      else { add(new THREE.CylinderGeometry(.17, .13, .24, 10), Ck.basket, x, .12); for (const d of [-.07, 0, .07]) add(new THREE.CylinderGeometry(.036, .036, .58, 6), Ck.bread[d ? 0 : 1], x + d, .4, d * .4, .16, 0, d * 2.4); }
    } else if (k === 1) {
      const c = it[(i * 2 + 1) % it.length];
      for (const s of [-1, 1]) add(new THREE.TorusGeometry(.27, .02, 5, 18), Ck.tyre, x + s * .33, .29);
      for (const [a, b] of [[[-.33, .29], [-.1, .66]], [[-.1, .66], [.24, .64]], [[.24, .64], [.33, .29]], [[-.1, .66], [.02, .29]], [[.02, .29], [.24, .64]], [[-.33, .29], [.02, .29]]]) {
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]); add(new THREE.BoxGeometry(l, .028, .028), c, x + (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])); }
      add(new THREE.BoxGeometry(.16, .035, .07), Ck.tyre, x - .12, .72); add(new THREE.BoxGeometry(.04, .03, .34), Ck.tyre, x + .25, .76);
    } else if (k === 2) {
      if (j) { add(new THREE.CylinderGeometry(.02, .05, .28, 8), Ck.items[5], x, .14); add(new THREE.CylinderGeometry(.2, .2, .02, 16), Ck.items[5], x, .29); add(new THREE.CylinderGeometry(.15, .15, .11, 16), Ck.cake[i % 4 > 1 ? 1 : 0], x, .355); add(new THREE.SphereGeometry(.03, 8, 6), Ck.items[0], x, .425); }
      else for (const d of [-.11, 0, .11]) { const c = it[1 + Math.floor(R() * 3)]; add(new THREE.CylinderGeometry(.042, .042, .2, 8), c, x + d, .1, d ? 0 : .06); add(new THREE.CylinderGeometry(.016, .04, .1, 8), c, x + d, .25, d ? 0 : .06); }
    } else {
      if (j) { add(new THREE.CylinderGeometry(.03, .09, .34, 10), Ck.basket, x, .17); add(new THREE.CylinderGeometry(.09, .17, .2, 12), it[5], x, .43); }
      else { let yy = 0; for (let q = 0; q < 3; q++) { const s = .3 - q * .06, hh = .1 + R() * .08; add(new THREE.BoxGeometry(s, hh, s * .8), it[Math.floor(R() * 5)], x + (R() - .5) * .05, yy + hh / 2, 0, 0, (R() - .5) * .6); yy += hh; } }
    }
  }
}
// shop on the ground floor: white (or coloured) frame with pilasters as a skin with openings, fascia with cornice, shop window with interior and goods, door with fanlight, awning, sign, lantern
function shopFront(F, w, h0, o) {
  const L0 = o.doorLeft, sc = o.sc, bkS = o.scW ? B.plain : B.paint, yT = h0 - 1.0, dh = 2.1, dx0 = L0 ? .42 : w - 1.42, dx1 = dx0 + 1.0, wx0 = L0 ? dx1 + .4 : .42, wx1 = L0 ? w - .42 : dx0 - .4, xc = (wx0 + wx1) / 2, dm = (dx0 + dx1) / 2, zg = -.12, zi = -.97, R = o.R2;
  skin(bkS, F, 0, w, 0, h0 - .06, [[wx0, .66, wx1, yT], [dx0, .15, dx1, yT]], sc, .25, .05);
  box(B.plain, F, 0, dx0 - .14, 0, .13, -.1, .08, Ck.stone); box(B.plain, F, dx1 + .14, w, 0, .13, -.1, .08, Ck.stone);
  box(B.plain, F, wx0 + .08, wx1 - .08, .2, .56, .05, .065, Ck.riser);
  box(bkS, F, 0, w, h0 - .56, h0 - .06, -RV, .09, sc); box(bkS, F, -.02, w + .02, h0 - .1, h0, -RV, .2, sc, .02);
  box(B.paint, F, .4, w - .4, h0 - .49, h0 - .17, .09, .1, o.fc);
  // shop window: glass, sill, mullions
  B.glass.add(new THREE.PlaneGeometry(wx1 - wx0, yT - .66), mx(F, xc, (.66 + yT) / 2, zg));
  box(bkS, F, wx0 - .05, wx1 + .05, .6, .68, -.2, .11, sc);
  const nm = Math.floor((wx1 - wx0) / 1.9); for (let i = 1; i <= nm; i++) { const x = wx0 + (wx1 - wx0) * i / (nm + 1); box(bkS, F, x - .03, x + .03, .66, yT, zg - .02, zg + .04, sc); }
  box(bkS, F, wx0, wx1, yT - .5, yT - .45, zg - .02, zg + .04, sc);
  // interior: back wall, platform, shelves with goods
  const wl = Ck.shopW[o.wk];
  B.shopIn.add(grad(new THREE.PlaneGeometry(w - .5, h0 - .1), wl, wl.clone().multiplyScalar(.4)), mx(F, w / 2, (h0 - .1) / 2, zi));
  B.shopIn.add(lit(new THREE.BoxGeometry(wx1 - wx0 + .3, .64, .78), Ck.shopP), mx(F, xc, .32, -.58));
  for (const y of [1.5, 2.05]) { B.shopIn.add(lit(new THREE.BoxGeometry(wx1 - wx0 - .2, .04, .22), Ck.shopP), mx(F, xc, y, zi + .12));
    const ni = Math.floor((wx1 - wx0 - .4) / .3); for (let i = 0; i < ni; i++) { const hh = .14 + R() * .16; B.shopIn.add(lit(new THREE.BoxGeometry(.2, hh, .14), Ck.items[Math.floor(R() * 6)]), mx(F, wx0 + .25 + (wx1 - wx0 - .5) * (i + .5) / ni, y + .02 + hh / 2, zi + .12)); } }
  goods(F, wx0 + .25, wx1 - .25, .64, -.52, o.sign, R);
  // door
  leaf(F, dx0, dx1, .15, dh, -.17, o.dc);
  box(bkS, F, dx0, dx1, dh, dh + .07, -.2, -.1, sc);
  B.winIn.add(atl(1.0, yT - dh - .07, 3), mx(F, dm, (dh + .07 + yT) / 2, -.17)); B.glass.add(new THREE.PlaneGeometry(1.0, yT - dh - .07), mx(F, dm, (dh + .07 + yT) / 2, -.13));
  box(B.plain, F, dx0 - .12, dx1 + .12, 0, .15, -.2, .36, Ck.stone, .015);
  if (o.aw >= 0) awning(F, wx0 - .12, wx1 + .12, h0 - .6, o.street ? .95 : 1.2, o.aw);
  if (o.sign >= 0) sign(F, L0 ? w - .14 : .14, o.sign);
  if (o.lamp) lantern(F, dm, 3.02, .09);
  return [wx0, wx1];
}
// chimney: brick stack, stone slab, two clay pots
function chimney(F, x, z, yb, bc) {
  box(B.brick, F, x - .3, x + .3, yb - .7, yb + 1.2, z - .42, z + .42, bc); box(B.plain, F, x - .35, x + .35, yb + 1.2, yb + 1.3, z - .47, z + .47, Ck.stone);
  for (const d of [-.19, .19]) B.plaster.add(new THREE.CylinderGeometry(.085, .105, .3, 8), mx(F, x, yb + 1.45, z + d), Ck.pot);
}
// side wall of a corner house as a skin with windows (right: side x = w, else x = 0)
function sideWall(F, w, D, o, h0, Hw, right) {
  const p = right ? wp(F, w, 0, 0) : wp(F, 0, 0, -D), Fs = right ? frame(p[0], p[2], F.tx, F.tz) : frame(p[0], p[2], -F.tx, -F.tz);
  const n = Math.max(2, Math.floor((D - 1.2) / 2.7)), ww = 1.1, holes = [], wo = { lint: o.plaster ? 'stone' : o.lint, bc: o.bc };
  for (let f = 0; f < o.nF; f++) { const y0 = f === 0 ? 1.0 : h0 + (f - 1) * 2.85 + .5, hh = f === 0 ? 1.7 : 1.65;
    for (let i = 0; i < n; i++) { const x = D * (i + .5) / n - ww / 2; holes.push([x, y0, x + ww, y0 + hh]); win(Fs, x, y0, ww, hh, wo); } }
  skin(o.plaster ? B.plaster : B.brick, Fs, right ? RV : 0, right ? D : D - RV, 0, Hw, holes, o.plaster || o.bc);
  box(B.plain, Fs, 0, D, 0, .42, -.05, .04, Ck.stone);
}
// hanging sign perpendicular to the facade: iron arm, board with a pictogram on both sides (k: 0 bread, 1 bicycle, 2 cup)
function sign(F, x, k) {
  const y = 3.95;
  box(B.iron, F, x - .025, x + .025, y - .03, y + .03, -.05, 1.0);
  B.iron.add(G.tube([[x, y - .5, 0], [x, y - .26, .3], [x, y - .03, .62]], .018, 6), F.b);
  box(B.paint, F, x - .03, x + .03, y - .74, y - .08, .26, .94, Ck.signF, .01);
  for (const s of [1, -1]) B.sign[k].add(new THREE.PlaneGeometry(.58, .58), mx(F, x + s * .033, y - .41, .6, 0, s * PI / 2, 0));
}

// ── narrow-fronted house (local: x 0..w, front z = 0, depth to −D) ──
function house(F, w, D, o) {
  const sh = o.shop, h0 = sh ? 3.6 : 3.2, hf = 2.85, Hw = h0 + (o.nF - 1) * hf + .3, bc = o.bc, rbk = o.slate ? B.slate : B.tile, rc = o.rc, R2 = o.R2;
  const wb = o.plaster ? B.plaster : B.brick, wc = o.plaster || bc, lint = o.plaster ? 'stone' : o.lint, xa = o.sideL ? RV : 0, xb = o.sideR ? w - RV : w, wo = { lint, bc }, L0 = o.doorLeft;
  // body behind the wall skin; a shop has its ground floor set back 1 m (a deep shop window)
  if (sh) { box(wb, F, xa, xb, h0 - .08, Hw, -D, -RV, wc); box(wb, F, xa, xb, 0, h0 - .08, -D, -1.0, wc); box(wb, F, xa, xa + .22, 0, h0 - .08, -1.0, -RV, wc); box(wb, F, xb - .22, xb, 0, h0 - .08, -1.0, -RV, wc); }
  else box(wb, F, xa, xb, 0, Hw, -D, -RV, wc);
  const holes = [], nW = w < 5.3 ? 2 : 3, mg = .5, gp = (w - 2 * mg) / nW, ww = Math.min(1.25, gp - .45);
  for (let f = 1; f < o.nF; f++) { const y0 = h0 + (f - 1) * hf + .5, hh = f === 1 ? 1.85 : 1.65;
    for (let i = 0; i < nW; i++) { const x = mg + gp * (i + .5) - ww / 2; holes.push([x, y0, x + ww, y0 + hh]); win(F, x, y0, ww, hh, wo); } }
  let gw;
  if (sh) gw = shopFront(F, w, h0, o);
  else {
    const dx = L0 ? .5 : w - 1.5, a = L0 ? 1.95 : .5, b = L0 ? w - .5 : w - 1.95; gw = [a, b];
    box(B.plain, F, 0, dx - .24, 0, .42, -.05, .04, Ck.stone); box(B.plain, F, dx + 1.24, w, 0, .42, -.05, .04, Ck.stone);
    door(F, dx, 1.0, 2.3, o.dc); holes.push([dx - .08, .15, dx + 1.08, 2.9]);
    if (b - a > 2.3) { const q = (b - a - .4) / 2; for (const x of [a, b - q]) { holes.push([x, .95, x + q, 2.7]); win(F, x, .95, q, 1.75, wo); } }
    else if (b - a > .9) { holes.push([a, .95, b, 2.7]); win(F, a, .95, b - a, 1.75, wo); }
    if (o.lamp) lantern(F, L0 ? 1.76 : w - 1.76, 2.4);
  }
  skin(wb, F, 0, w, sh ? h0 : 0, Hw, holes, wc);
  // downpipe at the edge of the house
  const px = o.sign >= 0 && sh && !L0 ? w - .1 : .1, py = sh ? h0 + .02 : .3;
  B.plain.add(new THREE.CylinderGeometry(.042, .042, Hw - .1 - py, 6), mx(F, px, (Hw - .1 + py) / 2, .055), Ck.zinc);
  let top;
  if (o.gable === 'cornice') {
    const tq = .84, rise = D / 2 * tq; top = rise;
    roofX(rbk, F, 0, -D, Hw, rise, 0, w, rc, .35, 0);
    triX(B.brick, F, 0, -D, Hw, rise, 0, .3, bc); triX(B.brick, F, 0, -D, Hw, rise, w - .3, w, bc);
    box(B.plain, F, 0, w, Hw - .46, Hw - .1, -.05, .1, Ck.frame); box(B.plain, F, -.02, w + .02, Hw - .12, Hw + .06, -.05, .34, Ck.frame, .02);
    for (let x = .14; x < w - .2; x += .34) box(B.plain, F, x, x + .15, Hw - .25, Hw - .12, .1, .21, Ck.frame);
    box(B.plain, F, 0, w, Hw + .03, Hw + .12, .3, .43, Ck.zinc);
    if (w > 4.6) { const zf = -1.1, yb = Hw + 1.1 * tq, Fd = sub(F, 0, zf), d0 = w / 2 - .95, d1 = w / 2 + .95;
      box(B.plain, F, d0, d1, yb - .4, yb + 1.55, -3.3, zf - RV, Ck.frame);
      skin(B.plain, Fd, d0, d1, yb - .4, yb + 1.55, [[w / 2 - .55, yb + .15, w / 2 + .55, yb + 1.3]], Ck.frame);
      box(rbk, F, d0 - .15, d1 + .15, yb + 1.55, yb + 1.68, -3.4, zf + .22, rc);
      win(Fd, w / 2 - .55, yb + .15, 1.1, 1.15, { sill: false }); }
    chimney(F, R2() < .5 ? .36 : w - .36, -D / 2 - .1, Hw + rise - .35, bc);
  } else {
    const R = w / 2 * TP, sad = o.gable === 'saddle', nar = sad && w < 4.7, gww = nar ? .7 : .9, ghh = nar ? .95 : 1.15, gx = w / 2 - gww / 2, gy = .45; top = R;
    const hole = () => { const p = new THREE.Path(); p.moveTo(gx, gy); p.lineTo(gx + gww, gy); p.lineTo(gx + gww, gy + ghh); p.lineTo(gx, gy + ghh); p.closePath(); return p; };
    roofZ(rbk, F, 0, w, Hw, R, sad ? .32 : -.2, -D - .25, rc, 0);
    triZ(B.brick, F, 0, w, Hw, R, -D, -D + .3, bc);
    if (sad) {
      const ts = triShape(0, w, R); ts.holes.push(hole());
      B.brick.add(new THREE.ExtrudeGeometry(ts, { depth: .3, bevelEnabled: false }), mx(F, 0, Hw, -.3), bc);
      const p = Math.atan(TP), S = Math.hypot(w / 2, R);
      for (const s of [-1, 1]) B.plain.add(new THREE.BoxGeometry(S + .1, .22, .06), mx(F, w / 2 + s * w / 4, Hw + R / 2 - .14, .35, 0, 0, -s * p), Ck.frame);
    } else {
      const gs = gShape(o.gable, w, R); top = gs.top; gs.s.holes.push(hole());
      B.brick.add(new THREE.ExtrudeGeometry(gs.s, { depth: .3, bevelEnabled: false, curveSegments: 10 }), mx(F, 0, Hw, -.3), bc);
      if (o.gable === 'step') gs.caps.forEach(([a, b, y]) => box(B.plain, F, a - .05, b + .05, Hw + y, Hw + y + .1, -.33, .07, Ck.frame));
      else {
        const pts = gs.s.getPoints(8), m = pts.length, e = .012;
        for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % m];
          if ((a.y < .26 && b.y < .26) || (a.x < e && b.x < e) || (a.x > w - e && b.x > w - e)) continue;
          trim(B.plain, F, [a.x, a.y], [b.x, b.y], .14, -.31, .06, Ck.frame, Hw); }
      }
      if (o.gable === 'bell') for (const x of [.21, w - .21]) { B.plain.add(new THREE.CylinderGeometry(.21, .21, .38, 16), mx(F, x, Hw + .44, -.12, PI / 2, 0, 0), Ck.frame);
        B.plain.add(new THREE.CylinderGeometry(.09, .09, .42, 12), mx(F, x, Hw + .44, -.12, PI / 2, 0, 0), Ck.sill); }
      if (o.gable === 'neck') {
        const xn = .3 * w, sH = xn * TP + .3, Hn = R + .25, rx = xn * .85, ry = Math.min(Hn - sH, 1.3) * .85;
        for (const r of [0, 1]) { const sp = new THREE.Shape(), cx = r ? w - xn : xn;
          sp.moveTo(cx, sH); sp.lineTo(cx + (r ? rx : -rx), sH); sp.absellipse(cx, sH, rx, ry, r ? 0 : PI, PI / 2, !r, 0); sp.closePath();
          B.plain.add(new THREE.ExtrudeGeometry(sp, { depth: .33, bevelEnabled: false, curveSegments: 12 }), mx(F, 0, Hw, -.28), Ck.frame); }
      }
      box(B.paint, F, w / 2 - .07, w / 2 + .07, Hw + top - .55, Hw + top - .4, -.1, .6, Ck.hoist);
      box(B.iron, F, w / 2 - .012, w / 2 + .012, Hw + top - .75, Hw + top - .55, .5, .524);
    }
    box(B.plain, F, .02, w - .02, Hw - .08, Hw + .08, -.05, .07, Ck.frame);
    win(F, gx, Hw + gy, gww, ghh, o.hatch && !sad && o.gable !== 'step' ? { hatch: o.dc } : { bc });
    const cxh = w * (R2() < .5 ? .27 : .73); chimney(F, cxh, -D * (.3 + R2() * .35), Hw + R * (1 - Math.abs(cxh - w / 2) / (w / 2)), bc);
  }
  const Fb = sub(F, w, -D, 1);
  for (let f = 1; f < o.nF; f++) for (let i = 0; i < 2; i++) flatWin(Fb, w * (i + .5) / 2 - .5, h0 + (f - 1) * hf + .6, 1.0, 1.5);
  return { Hw, h0, top: Hw + top, gw };
}

// split a length into house widths
function widths(len, R, lo = 4.5, hi = 7) {
  const n = Math.max(1, Math.round(len / ((lo + hi) / 2 + .05))), ws = Array.from({ length: n }, () => .8 + R() * .4), s = ws.reduce((a, b) => a + b, 0);
  return ws.map(w => w * len / s);
}
const GT = ['step', 'bell', 'neck', 'saddle', 'cornice'], GW = [.24, .2, .2, .14, .22];
const pick = (R, arr, w) => { let r = R() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && r > w[i]) r -= w[i++]; return arr[i]; };

// ── row of houses: from a to b (points [x, z] on the facade line), normal n; options: seed, D, shop (probability), street, corners, clear(x, z), green (planters and hedges) ──
export function facadeRun(a, b, n, o = {}) {
  const t = [n[1], -n[0]], sa = a[0] * t[0] + a[1] * t[1], sb = b[0] * t[0] + b[1] * t[1], [p0, len] = sa < sb ? [a, sb - sa] : [b, sa - sb];
  const F = frame(p0[0], p0[1], n[0], n[1]), R = M.rng(o.seed ?? 1), R2 = M.rng((o.seed ?? 1) * 977 + 5), ws = widths(len, R), out = [], near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .5;
  const pEnd = [p0[0] + t[0] * len, p0[1] + t[1] * len], cS = (o.corners || []).some(c => near(c, p0)), cE = (o.corners || []).some(c => near(c, pEnd));
  let x = 0, pc = -1, pg = '', pp = 1;
  ws.forEach((w, i) => {
    let ci; do ci = Math.floor(R() * 5); while (ci === pc); pc = ci;
    const pl = !pp && R() < .2; pp = pl;
    let g; do g = pick(R, GT, GW); while (g === pg); pg = g;
    const Fh = sub(F, x), slate = R() < (g === 'cornice' ? .5 : .35), doorLeft = R() < .4;
    const cfg = { gable: g, nF: R() < .5 ? 3 : 4, bc: brickC(HB[ci]), slate, rc: slate ? C(PAL.roofSlate).multiplyScalar(.9 + R() * .2) : Ck.tile.clone().multiplyScalar(.85 + R() * .25),
      shop: R() < (o.shop ?? .5), aw: R() < .85 ? Math.floor(R() * 3) : -1, sign: R() < .6 ? Math.floor(R() * 3) : -1, fc: Ck.shopF[Math.floor(R() * 4)], dc: Ck.doors[Math.floor(R() * 4)],
      doorLeft, street: o.street, plaster: pl ? (R() < .5 ? Ck.plasterC : Ck.plasterW) : null };

    Object.assign(cfg, { R2, sideL: i === 0 && cS, sideR: i === ws.length - 1 && cE, lint: R2() < .4 ? 'stone' : 'arch', lamp: R2() < .65, hatch: R2() < .5, scW: R2() < .86, wk: Math.floor(R2() * 4) });
    cfg.sc = cfg.scW ? Ck.frame : cfg.fc;
    if (cfg.sign >= 0 && o.clear) { const q = wp(Fh, doorLeft ? w - .14 : .14, 0, .6); if (!o.clear(q[0], q[2])) cfg.sign = -1; }
    const D = o.D ?? 10 + R() * 2, h = house(Fh, w, D, cfg), gm = (h.gw[0] + h.gw[1]) / 2;
    if (cfg.sideL) sideWall(Fh, w, D, cfg, h.h0, h.Hw, false);
    if (cfg.sideR) sideWall(Fh, w, D, cfg, h.h0, h.Hw, true);
    if (o.green) {
      if (cfg.shop) { if (R2() < .6) { const p = wp(Fh, gm, 0, .42); GREEN.planters.push({ x: p[0], z: p[2], ry: Math.atan2(-Fh.tz, Fh.tx) }); } }
      else if (h.gw[1] - h.gw[0] > 1.2) { const p = wp(Fh, h.gw[0] + .1, 0, .5), q = wp(Fh, h.gw[1] - .1, 0, .5); GREEN.hedges.push({ a: [p[0], p[2]], b: [q[0], q[2]], h: .75, w: .45 }); } }
    if (cfg.shop) GREEN.shops.push({ p: wp(Fh, gm, 2, 0), n: [Fh.nx, Fh.nz], aw: cfg.aw, sign: cfg.sign, white: cfg.scW });
    out.push({ x, w, D, ...h }); x += w;
  });
  return { F, len, houses: out };
}

// simple building (world axes): body + saddle or flat roof
function block(x0, x1, z0, z1, H, o) {
  const bc = o.bc; box(B.brick, W0, x0, x1, 0, H, z0, z1, bc);
  if (o.flat) { box(B.plain, W0, x0 + .25, x1 - .25, H, H + .05, z0 + .25, z1 - .25, Ck.flat); box(B.plain, W0, x0, x1, H, H + .35, z0, z0 + .25, Ck.stone); box(B.plain, W0, x0, x1, H, H + .35, z1 - .25, z1, Ck.stone);
    box(B.plain, W0, x0, x0 + .25, H, H + .35, z0, z1, Ck.stone); box(B.plain, W0, x1 - .25, x1, H, H + .35, z0, z1, Ck.stone); return; }
  const alongX = o.alongX ?? (x1 - x0 >= z1 - z0), tq = o.tp ?? .84, ov = o.ov ?? .3;
  if (alongX) { const rise = (z1 - z0) / 2 * tq; roofX(o.rbk, W0, z1, z0, H, rise, x0, x1, o.rc, ov, 0, o.noCap); triX(B.brick, W0, z1, z0, H, rise, x0, x0 + .25, bc); triX(B.brick, W0, z1, z0, H, rise, x1 - .25, x1, bc); }
  else { const rise = (x1 - x0) / 2 * tq; roofZ(o.rbk, W0, x0, x1, H, rise, z1 + ov, z0 - ov, o.rc, 0, o.noCap); triZ(B.brick, W0, x0, x1, H, rise, z0, z0 + .25, bc); triZ(B.brick, W0, x0, x1, H, rise, z1 - .25, z1, bc); }
}
const randCfg = R => { const sl = R() < .4; return { bc: brickC(HB[Math.floor(R() * 5)]), rbk: sl ? B.slate : B.tile, rc: sl ? C(PAL.roofSlate).multiplyScalar(.9 + R() * .2) : Ck.tile.clone().multiplyScalar(.85 + R() * .25) }; };
// wall frame of a box: d 0 = +X, 1 = −X, 2 = +Z, 3 = −Z → [frame, length]
const faceF = (x0, x1, z0, z1, d) => d === 0 ? [frame(x1, z1, 1, 0), z1 - z0] : d === 1 ? [frame(x0, z0, -1, 0), z1 - z0] : d === 2 ? [frame(x0, z1, 0, 1), x1 - x0] : [frame(x1, z0, 0, -1), x1 - x0];
function faceWins(F, len, H) { const nf = Math.floor((H - .6) / 2.9), nw = Math.max(1, Math.floor(len / 2.4));
  for (let f = 0; f < nf; f++) for (let i = 0; i < nw; i++) flatWin(F, len * (i + .5) / nw - .5, .9 + f * 2.9, 1.0, 1.5); }

// ── tree: only an entry in the list for ./town_foliage.js. o: kind 'lime' | 'young', h, r, s (scale → h = 8 · s), seed, sw = stands on the sidewalk (curb; inside the walk reach) ──
function tree(x, z, o = {}) {
  const wk = !!o.sw && Math.abs(x) < WALK && Math.abs(z) < WALK, kind = o.kind || 'lime', h = o.h ?? (kind === 'young' ? 5 : 8 * (o.s ?? 1));
  GREEN.trees.push({ x, z, y: o.sw && !wk ? L.CURB : 0, kind, h, r: o.r ?? (kind === 'young' ? undefined : h * .32), seed: o.seed, walk: wk });
}
// street lamp: post, lantern with a small roof (K = buckets, y0 = foot)
function lamp(x, z, K = B, y0 = 0) {
  K.iron.add(new THREE.CylinderGeometry(.16, .2, .5, 10), mx(W0, x, y0 + .25, z));
  K.iron.add(new THREE.CylinderGeometry(.055, .085, 4.2, 10), mx(W0, x, y0 + 2.1, z));
  K.iron.add(new THREE.CylinderGeometry(.17, .12, .1, 4), mx(W0, x, y0 + 4.2, z, 0, PI / 4, 0));
  K.lampG.add(new THREE.CylinderGeometry(.22, .15, .55, 4, 1), mx(W0, x, y0 + 4.5, z, 0, PI / 4, 0));
  K.iron.add(new THREE.ConeGeometry(.33, .28, 4), mx(W0, x, y0 + 4.92, z, 0, PI / 4, 0));
  K.iron.add(new THREE.SphereGeometry(.05, 8, 6), mx(W0, x, y0 + 5.1, z));
}

// ── town hall: west side of the square (x = −SQ, z in [ARM, SQ]), facing +X. Brick, white stone quoins and cornices, tall white windows in surrounds,
//    a central projection with a pediment and clock, a double stair to the portal, a hipped slate roof, a white bell tower with an open belfry and a copper cap ──
function townHall() {
  const w = SQ - ARM, D = DQ, F = frame(-SQ, SQ, 1, 0), bc = brickC('#a8492f'), Hw = 10.4, cx = w / 2, sl = C(PAL.roofSlate), yL = 1.2;
  const ra = cx - 3.2, rb = cx + 3.2, Fr = sub(F, 0, .5), so = { sur: 1, grid: [1, 3] }, hl = [], hs = [];
  // body, wing skins with windows, central projection
  box(B.brick, F, 0, w - RV, 0, Hw, -D, -RV, bc);
  for (const x of [1.0, 3.1, w - 2.3, w - 4.4]) { hl.push([x, 2.0, x + 1.3, 4.7], [x, 6.0, x + 1.3, 9.0]); win(F, x, 2.0, 1.3, 2.7, so); win(F, x, 6.0, 1.3, 3.0, so); }
  skin(B.brick, F, 0, w, 0, Hw, hl, bc);
  box(B.brick, F, ra, rb, 0, Hw, 0, .5 - RV, bc);
  skin(B.brick, Fr, ra, rb, 0, Hw, [[cx - 1.0, yL, cx + 1.0, 3.75, 1], [cx - .75, 6.0, cx + .75, 9.2], [ra + .55, 6.0, ra + 1.45, 8.8], [rb - 1.45, 6.0, rb - .55, 8.8], [ra + .55, 2.0, ra + 1.45, 4.5], [rb - 1.45, 2.0, rb - .55, 4.5]], bc);
  win(Fr, cx - .75, 6.0, 1.5, 3.2, so);
  for (const x of [ra + .55, rb - 1.45]) { win(Fr, x, 6.0, .9, 2.8, { sur: 1, grid: [0, 3] }); win(Fr, x, 2.0, .9, 2.5, { sur: 1, grid: [0, 2] }); }
  // side wall toward the main street (local x = w)
  const p = wp(F, w, 0, 0), Fs = frame(p[0], p[2], F.tx, F.tz);
  for (const x of [1.6, 4.2, 6.8, 9.4]) { hs.push([x, 2.0, x + 1.3, 4.7], [x, 6.0, x + 1.3, 9.0]); win(Fs, x, 2.0, 1.3, 2.7, so); win(Fs, x, 6.0, 1.3, 3.0, so); }
  skin(B.brick, Fs, RV, D, 0, Hw, hs, bc);
  // plinth, string course, frieze and main cornice (they run around the projection and the side wall)
  const band = (y0, y1, q, c) => { box(B.plain, F, -.02, ra, y0, y1, -.05, q, c); box(B.plain, F, rb, w + q, y0, y1, -.05, q, c); box(B.plain, F, ra - q, rb + q, y0, y1, -.05, .5 + q, c); box(B.plain, Fs, 0, D, y0, y1, -.05, q, c); };
  band(0, 1.1, .07, Ck.stone); band(5.2, 5.42, .09, Ck.sill); band(Hw - .5, Hw - .12, .1, Ck.sill); band(Hw - .12, Hw + .08, .34, Ck.sill);
  // white stone quoins (alternating long and short blocks)
  const quoin = (Fq, x, s) => { for (let i = 0, y = 1.1; y < Hw - .95; y += .48, i++) { const l = i % 2 ? .34 : .58; box(B.plain, Fq, s > 0 ? x : x - l, s > 0 ? x + l : x, y + .03, y + .45, -.03, .035, Ck.sill); } };
  quoin(F, 0, 1); quoin(F, w, -1); quoin(Fr, ra, 1); quoin(Fr, rb, -1); quoin(Fs, 0, 1); quoin(Fs, D, -1);
  // hipped slate roof
  const yE = Hw - .05, ov = .35, rise = D / 2 + ov, yR = yE + rise, zm = -D / 2, r0 = -ov + rise, r1 = w + ov - rise;
  face(B.slate, F, [[-ov, yE, ov], [w + ov, yE, ov], [r1, yR, zm], [r0, yR, zm]], sl);
  face(B.slate, F, [[w + ov, yE, -D - ov], [-ov, yE, -D - ov], [r0, yR, zm], [r1, yR, zm]], sl);
  face(B.slate, F, [[-ov, yE, -D - ov], [-ov, yE, ov], [r0, yR, zm]], sl);
  face(B.slate, F, [[w + ov, yE, ov], [w + ov, yE, -D - ov], [r1, yR, zm]], sl);
  B.slate.add(G.boxUV(new THREE.BoxGeometry(r1 - r0 + .2, .14, .24)), mx(F, (r0 + r1) / 2, yR, zm), sl);
  // pediment of the projection: brick tympanum with the clock, white raking cornices, a small roof into the main roof
  const ph = 2.5, pa = ra - .34, pb = rb + .34, yc = Hw + .95;
  B.brick.add(new THREE.ExtrudeGeometry(triShape(ra, rb, 2.1), { depth: .3, bevelEnabled: false }), mx(F, 0, Hw + .08, .2), bc);
  trim(B.plain, F, [pa, 0], [cx, ph], .22, .1, .84, Ck.sill, Hw - .06); trim(B.plain, F, [cx, ph], [pb, 0], .22, .1, .84, Ck.sill, Hw - .06);
  roofZ(B.slate, F, pa, pb, Hw + .12, ph, .8, -4.6, sl, 0);
  B.plain.add(new THREE.CylinderGeometry(.86, .86, .06, 40), mx(F, cx, yc, .52, PI / 2, 0, 0), Ck.sill);
  B.clock.add(new THREE.CircleGeometry(.76, 48), mx(F, cx, yc, .58));
  B.gold.add(new THREE.SphereGeometry(.13, 12, 8), mx(F, cx, Hw + ph + .32, .5));
  // portal: double door, half-round fanlight, stone surround with a keystone
  const dz = -RV, yA = 3.75;
  for (const s of [-1, 1]) { const xa = s < 0 ? cx - 1.0 : cx + .01, xb = xa + .99; box(B.paint, Fr, xa, xb, yL, yA - .08, dz + .03, dz + .08, Ck.doorW);
    for (const [a, b] of [[yL + .22, yL + 1.0], [yL + 1.15, yA - .3]]) box(B.paint, Fr, xa + .16, xb - .16, a, b, dz + .08, dz + .1, Ck.doorW.clone().multiplyScalar(.75), .01);
    B.gold.add(new THREE.SphereGeometry(.045, 10, 8), mx(Fr, cx + s * .12, yL + 1.08, dz + .12)); box(B.plain, Fr, cx + s * 1.0 + (s < 0 ? -.2 : 0), cx + s * 1.0 + (s < 0 ? 0 : .2), yL, yA, -.02, .05, Ck.sill); }
  box(B.plain, Fr, cx - 1.0, cx + 1.0, yA - .08, yA + .03, dz + .02, dz + .13, Ck.sill);
  B.back.add(new THREE.CircleGeometry(1.0, 20, 0, PI), mx(Fr, cx, yA, dz + .02), Ck.fan); B.glass.add(new THREE.CircleGeometry(1.0, 20, 0, PI), mx(Fr, cx, yA, dz + .05));
  for (const a of [PI / 4, PI / 2, 3 * PI / 4]) B.plain.add(new THREE.BoxGeometry(.045, .95, .05), mx(Fr, cx + Math.cos(a) * .5, yA + Math.sin(a) * .5, dz + .06, 0, 0, a - PI / 2), Ck.sill);
  for (let i = 0; i < 12; i++) { const a0 = i / 12 * PI, a1 = (i + 1) / 12 * PI; trim(B.plain, Fr, [cx + Math.cos(a0) * 1.1, Math.sin(a0) * 1.1], [cx + Math.cos(a1) * 1.1, Math.sin(a1) * 1.1], .2, -.02, .05, Ck.sill, yA); }
  box(B.plain, Fr, cx - .13, cx + .13, yA + .95, yA + 1.32, -.02, .09, Ck.sill);
  // double stair: landing before the portal, flights along the facade, railing, a small door under the landing
  const lx = 1.5, tr = .3, rs = yL / 7, z0 = .5, zs = 1.8, z1 = 2.0;
  box(B.brick, F, cx - lx, cx + lx, 0, yL - .1, z0, z1, bc); box(B.plain, F, cx - lx - .03, cx + lx + .03, yL - .1, yL, z0, z1 + .04, Ck.stone, .015);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) { const xa = cx + s * (lx + (5 - i) * tr), xb = xa + s * tr; box(B.plain, F, Math.min(xa, xb), Math.max(xa, xb), 0, (i + 1) * rs, z0, zs, Ck.stone); }
    trim(B.iron, F, [cx + s * (lx + 1.8), rs + .95], [cx + s * lx, yL + .95], .045, zs - .08, zs - .035, WHITE);
    for (let i = 0; i < 6; i += 2) { const x = cx + s * (lx + (5 - i) * tr + tr / 2); box(B.iron, F, x - .016, x + .016, (i + 1) * rs, (i + 1) * rs + .95, zs - .074, zs - .042); }
    for (const x of [cx + s * lx, cx + s * .5]) box(B.iron, F, x - .018, x + .018, yL, yL + .95, z1 - .08, z1 - .044);
  }
  box(B.iron, F, cx - lx, cx + lx, yL + .93, yL + .975, z1 - .085, z1 - .04); box(B.iron, F, cx - lx, cx + lx, yL + .45, yL + .48, z1 - .075, z1 - .05);
  box(B.plain, F, cx - .52, cx + .52, 0, .98, z1, z1 + .03, Ck.sill); box(B.paint, F, cx - .42, cx + .42, .02, .9, z1 + .03, z1 + .055, Ck.doors[0]);
  for (const [xa, xb] of [[.7, cx - lx - 2.4], [cx + lx + 2.4, w - .7]]) { const a = wp(F, xa, 0, .8), b = wp(F, xb, 0, .8); GREEN.hedges.push({ a: [a[0], a[2]], b: [b[0], b[2]], h: .9, w: .55 }); }
  // bell tower on the ridge: white base with clocks, belfry (piers, arches, railing, bell), copper cap, finial with a ball
  const hbx = 1.25, y0 = yR - 1.0, y1 = yR + 2.5, yl = y1 + .25, hb = 1.05, yt = yl + 2.45, ao = hb - .38;
  box(B.plain, F, cx - hbx, cx + hbx, y0, y1, zm - hbx, zm + hbx, Ck.tower);
  box(B.plain, F, cx - hbx - .18, cx + hbx + .18, y1, yl, zm - hbx - .18, zm + hbx + .18, Ck.tower, .03);
  box(B.plain, F, cx - hbx - .06, cx + hbx + .06, y1 - .5, y1 - .36, zm - hbx - .06, zm + hbx + .06, Ck.tower);
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) { box(B.plain, F, cx + sx * hbx - .16, cx + sx * hbx + .16, y0, y1, zm + zParam * hbx - .16, zm + zParam * hbx + .16, Ck.tower);
    const px = cx + sx * (hb - .19), pz = zm + zParam * (hb - .19); box(B.plain, F, px - .19, px + .19, yl, yt, pz - .19, pz + .19, Ck.tower); }
  for (let k = 0; k < 4; k++) { const a = k * PI / 2, sx = Math.sin(a), zParam = Math.cos(a), tx = Math.cos(a), tz = -Math.sin(a), d = hb - .19;
    B.clock.add(new THREE.CircleGeometry(.66, 32), mx(F, cx + sx * (hbx + .03), yR + 1.1, zm + zParam * (hbx + .03), 0, a, 0));
    const as = new THREE.Shape(); as.moveTo(-ao, 0); as.lineTo(-ao, .7); as.lineTo(ao, .7); as.lineTo(ao, 0); as.absellipse(0, 0, ao, .5, 0, PI, false); as.closePath();
    B.plain.add(new THREE.ExtrudeGeometry(as, { depth: .3, bevelEnabled: false, curveSegments: 10 }), mx(F, cx + sx * (hb - .34), yt - .7, zm + zParam * (hb - .34), 0, a, 0), Ck.tower);
    for (const y of [yl + .12, yl + .8]) B.plain.add(new THREE.BoxGeometry(2 * ao, .07, .1), mx(F, cx + sx * d, y, zm + zParam * d, 0, a, 0), Ck.tower);
    for (const u of [-.42, -.14, .14, .42]) B.plain.add(new THREE.BoxGeometry(.07, .62, .07), mx(F, cx + sx * d + tx * u, yl + .46, zm + zParam * d + tz * u, 0, a, 0), Ck.tower); }
  B.gold.add(G.lathe([[.04, .62], [.12, .6], [.2, .5], [.25, .3], [.31, .12], [.4, 0], [.36, 0]], 20), mx(F, cx, yl + 1.15, zm));
  box(B.paint, F, cx - hb + .1, cx + hb - .1, yl + 1.78, yl + 1.9, zm - .07, zm + .07, Ck.hoist);
  box(B.plain, F, cx - hb - .2, cx + hb + .2, yt, yt + .25, zm - hb - .2, zm + hb + .2, Ck.tower, .03);
  B.copper.add(G.lathe([[1.24, 0], [1.22, .15], [1.1, .55], [.86, .95], [.56, 1.28], [.33, 1.48], [.2, 1.7], [.25, 1.82], [.16, 1.95], [0, 2.25]], 28), mx(F, cx, yt + .25, zm));
  const yd = yt + 2.5;
  B.iron.add(new THREE.CylinderGeometry(.02, .05, 1.5, 6), mx(F, cx, yd + .7, zm));
  B.gold.add(new THREE.SphereGeometry(.15, 14, 10), mx(F, cx, yd + .3, zm)); B.gold.add(new THREE.BoxGeometry(.6, .07, .025), mx(F, cx, yd + 1.25, zm));
  return { pos: wp(F, cx, 0, .5), face: [1, 0, 0], clock: wp(F, cx, yc, .58), tower: wp(F, cx, yd + 1.45, zm), door: wp(F, cx, yL, 1.3) };
}

// ── corner building with a cafe (south-east corner of the square): brown brick, glazed ground floor round the corner with an interior, dark awnings, white windows and balconies with railings,
//    a flat roof with a parapet; terrace: round tables, wicker chairs, two cream parasols ──
function cafe() {
  const bc = brickC(PAL.brownBrick), Hc = 10.6, a = SQ - 10, E = SQ + DQ, hG = 3.6, PK = 1.4, len = 10;
  box(B.brick, W0, SQ + RV, E, hG, Hc, a, E, bc); box(B.brick, W0, a, SQ + RV, hG, Hc, SQ + RV, E, bc);
  box(B.brick, W0, SQ + PK, E, 0, hG, a, E, bc); box(B.brick, W0, a, SQ + PK, 0, hG, SQ + PK, E, bc);
  box(B.plain, W0, SQ + .3, E - .3, Hc, Hc + .04, a + .3, E - .3, Ck.flat); box(B.plain, W0, a + .3, SQ + .3, Hc, Hc + .04, SQ + .3, E - .3, Ck.flat);
  for (const [x0, x1, z0, z1] of [[SQ, SQ + .3, a, SQ], [E - .3, E, a, E], [SQ, E, a, a + .3], [a, E, E - .3, E], [a, SQ, SQ, SQ + .3], [a, a + .3, SQ, E]]) {
    box(B.brick, W0, x0, x1, Hc, Hc + .7, z0, z1, bc); box(B.plain, W0, x0 - .04, x1 + .04, Hc + .7, Hc + .8, z0 - .04, z1 + .04, Ck.stone); }
  // on the roof: stair exit and air-conditioning units
  box(B.brick, W0, 30.5, 34, Hc, Hc + 2.7, 29.5, 32.5, bc); box(B.plain, W0, 30.4, 34.1, Hc + 2.7, Hc + 2.82, 29.4, 32.6, Ck.alu);
  box(B.paint, W0, 30.9, 31.9, Hc + .1, Hc + 2.2, 29.42, 29.5, Ck.alu);
  for (const [x, z] of [[28, 20], [28, 22.2], [19, 31]]) { box(B.plain, W0, x - .6, x + .6, Hc, Hc + .9, z - .45, z + .45, Ck.stone, .03); B.iron.add(new THREE.CylinderGeometry(.3, .3, .05, 16), mx(W0, x, Hc + .92, z)); }
  const fr = [frame(SQ, a, -1, 0), frame(SQ, SQ, 0, -1)];
  const balcony = (F, xc, y) => { box(B.plain, F, xc - .85, xc + .85, y - .14, y - .02, 0, .7, Ck.stone);
    box(B.iron, F, xc - .85, xc + .85, y + .93, y + .97, .66, .7); for (const s of [-1, 1]) box(B.iron, F, xc + s * .85 - .02, xc + s * .85 + .02, y + .93, y + .97, 0, .7);
    for (let i = 0; i <= 8; i++) { const x = xc - .83 + 1.66 * i / 8; box(B.iron, F, x - .012, x + .012, y - .02, y + .93, .67, .69); }
    for (const s of [-1, 1]) for (const z of [.23, .45]) box(B.iron, F, xc + s * .84 - .012, xc + s * .84 + .012, y - .02, y + .93, z - .012, z + .012); };
  const dark = (F, x0, x1, ya, P) => { const yb = ya - P * .45, z0 = .08;
    quads(B.plaster, F, both([[[x0, yb, P], [x1, yb, P], [x1, ya, z0], [x0, ya, z0], [0, 0, 1, 1]], [[x0, yb - .2, P], [x1, yb - .2, P], [x1, yb, P], [x0, yb, P], [0, 0, 1, 1]],
      [[x0, yb, z0], [x0, yb, P], [x0, ya, z0], [x0, ya, z0], [0, 0, 1, 1]], [[x1, yb, P], [x1, yb, z0], [x1, ya, z0], [x1, ya, z0], [0, 0, 1, 1]]]), Ck.awD);
    for (const x of [x0 + .03, x1 - .03]) box(B.iron, F, x - .014, x + .014, yb - .05, yb - .02, .05, P - .02); };
  fr.forEach((F, fi) => {
    const hs = [], xm = len / 2 + (fi ? -PK / 2 : PK / 2), R = M.rng(91 + fi);
    for (const y of [4.6, 7.6]) [1.25, 3.75, 6.25, 8.75].forEach((xc, i) => {
      if ((i + fi) % 2 === 0) { hs.push([xc - .6, y, xc + .6, y + 2.3]); win(F, xc - .6, y, 1.2, 2.3, { grid: [1, 1], sill: false, lint: 'stone' }); balcony(F, xc, y); }
      else { hs.push([xc - .6, y + .75, xc + .6, y + 2.3]); win(F, xc - .6, y + .75, 1.2, 1.55, { lint: 'stone' }); } });
    skin(B.brick, F, 0, len, hG, Hc, hs, bc);
    // ground floor: plinth, glazing in dark frames, fascia with a stone cornice, dark awnings, a sign with a cup
    box(B.plain, F, 0, len, 0, .25, -.3, .04, Ck.stone);
    B.glass.add(new THREE.PlaneGeometry(len - .1, 3.0), mx(F, len / 2, 1.75, -.1));
    for (let i = 0; i <= 6; i++) { const x = Math.min(len - .06, Math.max(.06, len * i / 6)); box(B.plain, F, x - .06, x + .06, .25, 3.3, -.16, 0, Ck.alu); }
    box(B.plain, F, 0, len, 2.62, 2.7, -.14, -.02, Ck.alu); box(B.plain, F, 0, len, 3.25, hG + .05, -RV, .08, Ck.alu); box(B.plain, F, 0, len, hG + .05, hG + .15, -RV, .14, Ck.stone);
    dark(F, .4, 4.75, 3.2, 1.2); dark(F, 5.25, 9.6, 3.2, 1.2);
    sign(F, fi ? len - .14 : .14, 2);
    // interior (unlit): wall, floor, counter or tables, shelves with bottles, pendant lamps
    B.shopIn.add(grad(new THREE.PlaneGeometry(len + PK, hG), Ck.cafeIn, Ck.cafeIn.clone().multiplyScalar(.45)), mx(F, xm, hG / 2, -PK + .02));
    B.shopIn.add(lit(new THREE.PlaneGeometry(len + PK, PK), Ck.shopP, 0), mx(F, xm, .03, -PK / 2, -PI / 2, 0, 0));
    if (!fi) { B.shopIn.add(lit(new THREE.BoxGeometry(5, 1.05, .5), Ck.counter), mx(F, 3.4, .55, -PK + .5)); B.shopIn.add(lit(new THREE.BoxGeometry(5.1, .05, .58), Ck.items[5]), mx(F, 3.4, 1.1, -PK + .5));
      B.shopIn.add(lit(new THREE.BoxGeometry(.55, .45, .4), Ck.steel), mx(F, 1.6, 1.35, -PK + .5)); B.shopIn.add(lit(new THREE.CylinderGeometry(.2, .2, .1, 16), Ck.cake[0]), mx(F, 4.6, 1.18, -PK + .5)); }
    else for (const x of [3, 6]) { B.shopIn.add(lit(new THREE.CylinderGeometry(.36, .36, .04, 16), Ck.items[5]), mx(F, x, .75, -.75)); B.shopIn.add(lit(new THREE.CylinderGeometry(.04, .04, .74, 6), Ck.counter), mx(F, x, .37, -.75)); }
    for (const y of [1.75, 2.25]) { B.shopIn.add(lit(new THREE.BoxGeometry(len - 2, .04, .2), Ck.counter), mx(F, len / 2, y, -PK + .13));
      for (let i = 0; i < 22; i++) { const hh = .2 + R() * .12; B.shopIn.add(lit(new THREE.BoxGeometry(.08, hh, .08), Ck.items[Math.floor(R() * 5)]), mx(F, 1.3 + (len - 2.6) * i / 21, y + .02 + hh / 2, -PK + .13)); } }
    for (const x of [2, 5, 8]) { B.shopIn.add(new THREE.SphereGeometry(.13, 10, 8), mx(F, x, 2.55, -.7), Ck.glow); B.shopIn.add(lit(new THREE.CylinderGeometry(.008, .008, .9, 4), Ck.counter), mx(F, x, 3.1, -.7)); }
    const q = wp(F, fi ? len - .9 : .9, 0, .45); GREEN.planters.push({ x: q[0], z: q[2], ry: Math.atan2(-F.tz, F.tx) });
  });
  // terrace: tables with marble tops, wicker chairs, two parasols
  const T = [[16.3, 22.2], [19.3, 22.2], [22.2, 22.2], [22.2, 19.3], [22.2, 16.3], [19, 19]], R = M.rng(77);
  const leg = (x, z) => new THREE.CylinderGeometry(.017, .017, .45, 6).translate(x, .225, z);
  const chair = G.merge([leg(-.17, -.17), leg(.17, -.17), leg(-.17, .17), leg(.17, .17), new THREE.CylinderGeometry(.22, .22, .05, 14).translate(0, .465, 0),
    new THREE.BoxGeometry(.3, .36, .03).translate(0, .72, -.21), new THREE.BoxGeometry(.17, .36, .03).rotateY(-.75).translate(-.2, .72, -.15), new THREE.BoxGeometry(.17, .36, .03).rotateY(.75).translate(.2, .72, -.15),
    new THREE.CylinderGeometry(.014, .014, .26, 5).translate(-.15, .6, -.2), new THREE.CylinderGeometry(.014, .014, .26, 5).translate(.15, .6, -.2)]);
  T.forEach(([x, z], ti) => {
    BM.iron.add(new THREE.CylinderGeometry(.035, .035, .72, 8), mx(W0, x, .36, z)); BM.iron.add(new THREE.CylinderGeometry(.24, .26, .04, 16), mx(W0, x, .02, z));
    BM.plain.add(new THREE.CylinderGeometry(.38, .38, .035, 24), mx(W0, x, .74, z), Ck.marble);
    const n = R() < .5 ? 2 : 3, a0 = R() * 6.28;
    for (let i = 0; i < n; i++) { const an = a0 + i * 2 * PI / n, px = x + Math.cos(an) * .66, pz = z + Math.sin(an) * .66, ry = Math.atan2(-Math.cos(an), -Math.sin(an));
      BM.plain.add(chair.clone(), mx(W0, px, 0, pz, 0, ry, 0), Ck.rattan); }
    if (ti === 1 || ti === 3) { const ox = 0, oz = 0;
      BM.iron.add(new THREE.CylinderGeometry(.27, .29, .09, 16), mx(W0, x + ox, .045, z + oz)); BM.plain.add(new THREE.CylinderGeometry(.024, .024, 2.5, 8), mx(W0, x + ox, 1.3, z + oz), Ck.wood);
      BM.plain.add(new THREE.ConeGeometry(1.3, .42, 8), mx(W0, x + ox, 2.37, z + oz, 0, PI / 8, 0), Ck.cream); BM.plain.add(new THREE.CylinderGeometry(1.3, 1.3, .12, 8, 1, true), mx(W0, x + ox, 2.1, z + oz, 0, PI / 8, 0), Ck.cream);
      BM.plain.add(new THREE.SphereGeometry(.04, 8, 6), mx(W0, x + ox, 2.6, z + oz), Ck.wood); }
  });
  chair.dispose();
  return { pos: [SQ, 0, SQ], door: wp(fr[1], 5, 0, 0), tables: T.map(([x, z]) => [x, .74 + L.CURB, z]) };
}

// ── church in the distance: brick tower with a copper spire, nave to the north ──
function church() {
  const cx = -90, cz = -80, s = 7.6, H = 31, bc = brickC('#8a3a2c'), h = s / 2;
  box(B.brick, W0, cx - h, cx + h, 0, H, cz - h, cz + h, bc, .05);
  for (const y of [1.0, 12, 21.5]) box(B.plain, W0, cx - h - .12, cx + h + .12, y - .22, y, cz - h - .12, cz + h + .12, Ck.stone, .02);
  box(B.plain, W0, cx - h - .3, cx + h + .3, H - .1, H + .4, cz - h - .3, cz + h + .3, Ck.stone, .03);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2, F = frame(cx + Math.sin(a) * h, cz + Math.cos(a) * h, Math.sin(a), Math.cos(a));
    for (const dx of [-1.3, 1.3]) { box(B.back, F, dx - .5, dx + .5, 24, 28.6, -.1, .02, Ck.back); box(B.plain, F, dx - .65, dx + .65, 23.75, 24, -.05, .15, Ck.stone);
      B.plain.add(new THREE.CircleGeometry(.5, 16, 0, PI), mx(F, dx, 28.6, .02), Ck.back); }
    B.plain.add(new THREE.CircleGeometry(1.45, 40), mx(F, 0, 18.2, .03), Ck.stone); B.clock.add(new THREE.CircleGeometry(1.25, 40), mx(F, 0, 18.2, .05));
    win(F, -.5, 5.5, 1.0, 3.4, { zb: 0 }); }
  const r = h / Math.cos(PI / 8) * .97;
  B.copper.add(new THREE.ConeGeometry(r, 23, 8, 1), mx(W0, cx, H + .4 + 11.5, cz, 0, PI / 8, 0));
  B.gold.add(new THREE.SphereGeometry(.35, 16, 12), mx(W0, cx, H + 23.6, cz)); B.gold.add(new THREE.BoxGeometry(.12, 1.6, .12), mx(W0, cx, H + 24.6, cz)); B.gold.add(new THREE.BoxGeometry(.9, .12, .12), mx(W0, cx, H + 24.9, cz));
  const x0 = cx - 6.5, x1 = cx + 6.5, z0 = cz - h - 26, z1 = cz - h + .5;
  block(x0, x1, z0, z1, 12, { bc, rbk: B.slate, rc: C(PAL.roofSlate), alongX: false, tp: 1.15, ov: .4 });
  for (const [F, n] of [[frame(x0, z0, -1, 0), 0], [frame(x1, z1, 1, 0), 1]]) for (let i = 0; i < 5; i++) win(F, 2.6 + i * 4.7, 3.0, 1.5, 6.0, { zb: 0 });
  rect(B.grass, -110, -78, -110, -78, .03, Ck.lawn);
  for (const [x, z] of [[-104, -86], [-80, -96], [-103, -104], [-80, -106]]) tree(x, z, { det: 1, s: 1.1, few: 1 });
  return { pos: [cx, 0, cz], top: [cx, H + 25.4, cz] };
}

// ── ring behind the blocks: simple terraced houses around square blocks with a yard and trees ──
function simpleRun(a, b, n, D, R) {
  const t = [n[1], -n[0]], sa = a[0] * t[0] + a[1] * t[1], sb = b[0] * t[0] + b[1] * t[1], [p0, len] = sa < sb ? [a, sb - sa] : [b, sa - sb];
  if (len < 4.5) return; const F = frame(p0[0], p0[1], n[0], n[1]); let x = 0;
  for (const w of widths(len, R, 5, 7.5)) {
    const Fh = sub(F, x), nF = R() < .45 ? 3 : 2, H = nF * 2.9 + .4, c = randCfg(R), gf = R() < .3;
    box(B.brick, Fh, 0, w, 0, H, -D, 0, c.bc);
    if (gf) { const rs = w / 2 * 1.1; roofZ(c.rbk, Fh, 0, w, H, rs, .25, -D - .25, c.rc, 0, true); triZ(B.brick, Fh, 0, w, H, rs, -.25, 0, c.bc); triZ(B.brick, Fh, 0, w, H, rs, -D, -D + .25, c.bc); }
    else { const rs = D / 2 * .8; roofX(c.rbk, Fh, 0, -D, H, rs, 0, w, c.rc, .3, 0, true); triX(B.brick, Fh, 0, -D, H, rs, 0, .25, c.bc); triX(B.brick, Fh, 0, -D, H, rs, w - .25, w, c.bc); }
    const nw = Math.max(1, Math.floor(w / 2.2)), Fb = sub(Fh, w, -D, 1);
    for (let f = 0; f < nF; f++) for (let i = 0; i < nw; i++) { const xx = w * (i + .5) / nw - .5, y = .9 + f * 2.9; flatWin(Fh, xx, y, 1.0, 1.45); flatWin(Fb, xx, y, 1.0, 1.45); }
    x += w;
  }
}
function outerRing() {
  const IV = [[-150, -118], [-110, -78], [-70, -40], [-32, -12], [12, 32], [40, 70], [78, 110], [118, 150]];
  for (const [xa, xb] of IV) for (const [za, zb] of IV) {
    if (Math.max(-xa, xb) <= 70 && Math.max(-za, zb) <= 70) continue;
    if (xa === -110 && za === -110) continue;                                    // kostol
    const R = M.rng(1000 + (xa + 200) * 7 + (za + 200) * 13), D = Math.min(9, Math.min(xb - xa, zb - za) / 2 - 1.5);
    simpleRun([xa, za], [xb, za], [0, -1], D, R); simpleRun([xa, zb], [xb, zb], [0, 1], D, R);
    simpleRun([xa, za + D], [xa, zb - D], [-1, 0], D, R); simpleRun([xb, za + D], [xb, zb - D], [1, 0], D, R);
    rect(B.grass, xa + D, xb - D, za + D, zb - D, .03, Ck.lawn);
    const iw = xb - xa - 2 * D - 4, id = zb - za - 2 * D - 4, nt = iw > 3 && id > 3 ? 1 + Math.min(2, Math.floor(iw * id / 160)) : 0;
    for (let i = 0; i < nt; i++) tree(xa + D + 2 + R() * iw, za + D + 2 + R() * id, { det: 1, s: .8 + R() * .3, few: 1 });
  }
  // ground of the ring (streets) and fields beyond the town; the crossroads surface covers it inside
  for (const [x0, x1, z0, z1] of [[-160, 160, -160, -72], [-160, 160, 72, 160], [-160, -72, -72, 72], [72, 160, -72, 72]]) rect(B.grass, x0, x1, z0, z1, -.03, Ck.road);
  rect(B.grass, -1500, 1500, -1500, 1500, -.08, Ck.field);
}

// ── block interior: lawn under the block, corner fill, cells = a building or a small yard with a tree ──
function fillBlock(sx, zParam, R, skipCorner) {
  const W = (u0, u1, w0, w1) => [Math.min(sx * u0, sx * u1), Math.max(sx * u0, sx * u1), Math.min(zParam * w0, zParam * w1), Math.max(zParam * w0, zParam * w1)];
  rect(B.grass, ...W(SQ + .3, AL, ARM + .3, AL), .03, Ck.lawn); rect(B.grass, ...W(ARM + .3, SQ + .3, SQ + .3, AL), .03, Ck.lawn);
  if (!skipCorner) { const [x0, x1, z0, z1] = W(SQ, SQ + DQ, SQ, SQ + DQ); block(x0, x1, z0, z1, 10.5 + R() * 1.5, { ...randCfg(R), alongX: R() < .5 }); }
  const cells = [], E = SQ + DQ, U1 = [E, 48, 59, AL], W1 = [ARM + DQ, 30.4, 40.3, 50.2, 60.1, AL], U2 = [ARM + DQ, 28.75, E], W2 = [E, 48, 59, AL];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) cells.push([U1[i], U1[i + 1], W1[j], W1[j + 1]]);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) cells.push([U2[i], U2[i + 1], W2[j], W2[j + 1]]);
  for (const [u0, u1, w0, w1] of cells) {
    const [x0, x1, z0, z1] = W(u0, u1, w0, w1);
    if (R() < .64) {
      const ins = () => R() < .5 ? 0 : .4 + R() * 1.2, bx0 = x0 + ins(), bx1 = x1 - ins(), bz0 = z0 + ins(), bz1 = z1 - ins(), H = 5.8 + R() * 4;
      block(bx0, bx1, bz0, bz1, H, { ...randCfg(R), flat: R() < .18, noCap: true });
      if (u1 >= AL - .1) faceWins(...faceF(bx0, bx1, bz0, bz1, sx > 0 ? 0 : 1), H);
      if (w1 >= AL - .1) faceWins(...faceF(bx0, bx1, bz0, bz1, zParam > 0 ? 2 : 3), H);
    } else {
      tree((x0 + x1) / 2 + (R() - .5) * 3, (z0 + z1) / 2 + (R() - .5) * 3, { det: 1, s: .85 + R() * .25, few: 1 });
      if (R() < .5) { const px = x0 + 1.2, pz = z0 + 1.2; box(B.brick, W0, px, px + 2.6, 0, 2.3, pz, pz + 2.2, brickC(HB[3])); box(B.plain, W0, px - .1, px + 2.7, 2.3, 2.4, pz - .1, pz + 2.3, Ck.flat); }
    }
  }
}

// ── materials and textures ──
function signTex(k) {
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#f0e3c0'; g.fillRect(0, 0, w, w); g.strokeStyle = '#22392c'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, w - 16); g.lineCap = g.lineJoin = 'round';
    if (k === 0) {            // chlieb
      g.fillStyle = '#b8742e'; g.strokeStyle = '#5a3414'; g.lineWidth = 8; g.beginPath(); g.ellipse(128, 140, 88, 52, 0, 0, 2 * PI); g.fill(); g.stroke();
      g.strokeStyle = '#ecc27a'; g.lineWidth = 9; for (const x of [-40, 0, 40]) { g.beginPath(); g.moveTo(128 + x - 14, 116); g.lineTo(128 + x + 14, 164); g.stroke(); }
    } else if (k === 1) {     // bicykel
      g.strokeStyle = '#1e2a33'; g.lineWidth = 9; for (const x of [72, 184]) { g.beginPath(); g.arc(x, 160, 42, 0, 2 * PI); g.stroke(); }
      g.strokeStyle = '#b32a22'; g.beginPath(); g.moveTo(72, 160); g.lineTo(122, 160); g.lineTo(104, 98); g.closePath(); g.moveTo(104, 98); g.lineTo(168, 104); g.lineTo(122, 160);
      g.moveTo(168, 104); g.lineTo(184, 160); g.moveTo(168, 104); g.lineTo(162, 82); g.lineTo(186, 80); g.stroke();
      g.strokeStyle = '#1e2a33'; g.beginPath(); g.moveTo(90, 92); g.lineTo(118, 92); g.stroke();
    } else {
      g.fillStyle = '#ffffff'; g.strokeStyle = '#2a2a2a'; g.lineWidth = 7; g.beginPath(); g.ellipse(128, 196, 84, 16, 0, 0, 2 * PI); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(70, 112); g.lineTo(186, 112); g.quadraticCurveTo(184, 188, 128, 188); g.quadraticCurveTo(72, 188, 70, 112); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.arc(192, 140, 20, -PI / 2, PI / 2); g.stroke();
      g.fillStyle = '#6b3b1c'; g.beginPath(); g.ellipse(128, 114, 54, 7, 0, 0, 2 * PI); g.fill();
      g.strokeStyle = '#8a8a8a'; g.lineWidth = 6; for (const x of [104, 128, 152]) { g.beginPath(); g.moveTo(x, 98); g.bezierCurveTo(x - 12, 82, x + 12, 66, x, 50); g.stroke(); }
    }
  });
}
function clockTex() {
  return canvasTex(256, 256, (g, w) => { const c = w / 2;
    g.fillStyle = '#b89a4a'; g.beginPath(); g.arc(c, c, 128, 0, 2 * PI); g.fill(); g.fillStyle = '#23262e'; g.beginPath(); g.arc(c, c, 121, 0, 2 * PI); g.fill();
    g.fillStyle = '#f5f1e6'; g.beginPath(); g.arc(c, c, 106, 0, 2 * PI); g.fill(); g.strokeStyle = g.fillStyle = '#1c1d22'; g.lineCap = 'butt';
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; g.lineWidth = i % 3 ? 6 : 13; g.beginPath(); g.moveTo(c + Math.sin(a) * 76, c - Math.cos(a) * 76); g.lineTo(c + Math.sin(a) * 98, c - Math.cos(a) * 98); g.stroke(); }
    g.lineCap = 'round'; const hand = (a, l, wd) => { g.lineWidth = wd; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l); g.stroke(); };
    hand(10.17 / 12 * 2 * PI, 50, 13); hand(2 / 12 * 2 * PI, 80, 8); g.beginPath(); g.arc(c, c, 11, 0, 2 * PI); g.fill(); });
}
// window interior atlas (4 columns): curtains at the sides · one curtain and a flower · a blind · a dark room with lamplight
function winTex() {
  return canvasTex(512, 256, (g, W, H) => { const cw = W / 4;
    for (let k = 0; k < 4; k++) { const x = k * cw, gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#3a4350'); gr.addColorStop(1, '#666b72'); g.fillStyle = gr; g.fillRect(x, 0, cw, H);
      g.save(); g.beginPath(); g.rect(x, 0, cw, H); g.clip();
      const cur = (s, wd) => { const e = s < 0 ? x : x + cw, d = -s; g.fillStyle = '#f6f1e6'; g.beginPath(); g.moveTo(e, 0); g.lineTo(e + d * cw * wd, 0); g.quadraticCurveTo(e + d * cw * wd * .95, H * .5, e + d * cw * wd * .38, H * .7);
        g.lineTo(e + d * cw * wd * .5, H); g.lineTo(e, H); g.closePath(); g.fill(); g.strokeStyle = '#cfc7b6'; g.lineWidth = 2;
        for (const f of [.3, .6]) { g.beginPath(); g.moveTo(e + d * cw * wd * f, 0); g.quadraticCurveTo(e + d * cw * wd * f * .95, H * .5, e + d * cw * wd * f * .4, H * .7); g.stroke(); } };
      if (k === 0) { cur(-1, .36); cur(1, .36); }
      else if (k === 1) { cur(-1, .5); g.fillStyle = '#b5603c'; g.fillRect(x + cw * .62, H * .86, cw * .2, H * .14); g.fillStyle = '#5c8f45'; for (const [a, b, r] of [[.72, .78, .13], [.64, .72, .09], [.8, .7, .1]]) { g.beginPath(); g.arc(x + cw * a, H * b, cw * r, 0, 2 * PI); g.fill(); } }
      else if (k === 2) { g.fillStyle = '#efe6cf'; g.fillRect(x, 0, cw, H * .46); g.fillStyle = '#cdbf9f'; g.fillRect(x, H * .44, cw, H * .025); g.fillRect(x + cw * .49, H * .46, 2, H * .1); }
      else { const rg = g.createRadialGradient(x + cw * .5, H * .34, 2, x + cw * .5, H * .34, cw * .75); rg.addColorStop(0, 'rgba(255,214,140,.85)'); rg.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = rg; g.fillRect(x, 0, cw, H);
        g.fillStyle = '#f3dba6'; g.beginPath(); g.moveTo(x + cw * .36, H * .4); g.lineTo(x + cw * .64, H * .4); g.lineTo(x + cw * .57, H * .27); g.lineTo(x + cw * .43, H * .27); g.closePath(); g.fill(); }
      g.restore(); } });
}
function makeMats(ctx) {
  // brick: R = brick tone, G = joint tone, B = joint mask (shader: brick × house colour, joint light grey-beige without the house colour); 20 courses × 7 bricks per tile TB (course 7.5 cm, brick 21 cm)
  const brickT = M.bake(512, (u, v) => { const r = Math.floor(v * 20), fv = v * 20 - r, bu = u * 7 + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, h = M.hash2(bi % 7, r), h2 = M.hash2(bi % 7 + 17, r * 3 + 5);
    const mo = fv < .14 || fu < .045, t = Math.min(1, (.76 + h * .2) * (h2 > .9 ? .8 : h2 < .08 ? 1.12 : 1)); return [t, .82 + h2 * .18, mo ? 1 : 0, mo ? .12 : .62 + h * .08, .85]; }, { strength: 1.8 });
  const tileT = M.bake(256, (u, v) => { const r = Math.floor(v * 3), fv = v * 3 - r, bu = u * 4, bi = Math.floor(bu), fu = bu - bi, h = M.hash2(bi % 4, r + 7);
    const wave = .5 + .5 * Math.sin(fu * 2 * PI), lap = M.sst(0, .2, fv), t = (.84 + h * .12) * (.8 + .2 * lap) * (.93 + .07 * wave); return [t, t * .98, t * .96, wave * .35 + lap * .5, .7]; }, { strength: 2.0 });
  const slateT = M.bake(256, (u, v) => { const r = Math.floor(v * 5), fv = v * 5 - r, bu = u * 4 + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, h = M.hash2(bi % 4, r + 3);
    const edge = fu < .03 || fv < .08, t = (.86 + h * .14) * (edge ? .72 : 1) * (.9 + .1 * M.sst(0, .3, fv)); return [t, t, t * 1.02, edge ? .3 : .6 + fv * .1, .55]; }, { strength: 1.6 });
  const std = o => new THREE.MeshStandardMaterial(o);
  const brickMat = std({ map: brickT.map, normalMap: brickT.normalMap, vertexColors: true, roughness: .86, envMapIntensity: .55, normalScale: new THREE.Vector2(.9, .9) });
  brickMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader
    .replace('#include <map_fragment>', 'vec4 bTx = texture2D( map, vMapUv ); diffuseColor.rgb *= bTx.r;')
    .replace('#include <color_fragment>', 'diffuseColor.rgb = mix( diffuseColor.rgb * vColor, vec3( .60, .55, .47 ) * bTx.g, bTx.b );'); };
  const awT = ['#c8603c', '#3b8757', '#4f86c6'].map(c => canvasTex(64, 8, (g, w, h) => { g.fillStyle = '#f3eee3'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w / 2, h); }, { repeat: true }));
  B = {
    brick: new Bk(brickMat, TB), brickV: new Bk(brickMat, 0, false),
    plaster: new Bk(std({ vertexColors: true, roughness: .88, envMapIntensity: .5 })),
    tile: new Bk(std({ map: tileT.map, normalMap: tileT.normalMap, vertexColors: true, roughness: .7, envMapIntensity: .6 })),
    slate: new Bk(std({ map: slateT.map, normalMap: slateT.normalMap, vertexColors: true, roughness: .62, envMapIntensity: .45 })),
    plain: new Bk(std({ vertexColors: true, roughness: .55, envMapIntensity: .7 })),
    back: new Bk(std({ vertexColors: true, roughness: .9, envMapIntensity: .3 }), 0, false),
    winIn: new Bk(std({ map: winTex(), roughness: .85, envMapIntensity: .3, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 0, false),
    shopIn: new Bk(new THREE.MeshBasicMaterial({ vertexColors: true }), 0, false),
    glass: new Bk(M.glass(ctx), 0, false),
    paint: new Bk(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: 1 })),
    aw: awT.map(map => new Bk(std({ map, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .5 }))),
    sign: [0, 1, 2].map(k => new Bk(std({ map: signTex(k), roughness: .6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 0, false)),
    clock: new Bk(std({ map: clockTex(), roughness: .4, metalness: .1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 0, false),
    iron: new Bk(M.iron(.45)),
    lampG: new Bk(std({ color: C('#f1ead2'), roughness: .25, emissive: C('#3a3428') }), 0, false),
    grass: new Bk(std({ vertexColors: true, roughness: .95, envMapIntensity: .4 }), 0, false),
    copper: new Bk(std({ color: C(PAL.copper), roughness: .5, metalness: .25, envMapIntensity: 1 })),
    gold: new Bk(M.brass(.25)),
  };
  BM = { iron: new Bk(B.iron.mat), lampG: new Bk(B.lampG.mat, 0, false), plain: new Bk(B.plain.mat) };
  Ck = { frame: C(PAL.frame), sill: C('#e4dfd2'), stone: C('#a8a39a'), riser: C('#77736d'), zinc: C('#7f868e'), pot: C('#b5603c'), back: C('#1b222b'), back2: C('#262c35'), fan: C('#3b4654'), cafeIn: C('#b08a5c'), flat: C('#6b6a66'), hoist: C('#2c3b30'),
    signF: C('#22392c'), plasterC: C('#efe6d2'), plasterW: C('#f5f2ea'), alu: C('#3d434b'), awD: C('#383b41'), tower: C(PAL.tower), marble: C('#e9e5dc'), rattan: C('#b98a52'), wood: C('#8a6a48'), cream: C('#efe6cf'), doorW: C('#5e3d22'),
    lawn: C('#5f9a3c'), road: C('#6f6e69'), field: C('#6d8f48'), doors: [C(PAL.door), C('#2a4f86'), C('#24302b'), C('#6b2226')], shopF: [C('#22392c'), C('#253a63'), C('#5e1f22'), C('#24272c')],
    shopW: [C('#8f7652'), C('#6f8278'), C('#8c6a52'), C('#857f72')], shopP: C('#6e563c'), counter: C('#4a3424'), steel: C('#aab0b8'), bread: [C('#d39a4c'), C('#b9772f')], basket: C('#8a6234'), tyre: C('#23252a'), cake: [C('#f0c8cf'), C('#6b4228')],
    items: [C('#b5523f'), C('#3f8580'), C('#c79a45'), C('#5c8050'), C('#4d6fa5'), C('#e6dfcf')], tile: C('#b04c22'), glow: new THREE.Color(2.6, 2.0, 1.1) };
}

// ── build ──
export async function build(ctx, opts = {}) {
  makeMats(ctx); WK = 0; GREEN = { trees: [], hedges: [], planters: [], shops: [] };
  const group = new THREE.Group(); group.name = 'town';
  // street trees and lamps (first: the hanging signs avoid them). Trees stand near the curb (TREE_U) so the crown stays off the facade; lamps stay at 7.3
  const TREES = [], LAMPS = [];
  for (const sg of [-1, 1]) for (const sd of [-1, 1]) {
    for (let a = 31; a <= 67; a += 12) { TREES.push([sg * a, sd * TREE_U]); TREES.push([sd * TREE_U, sg * a]); }
    for (let a = 37; a <= 61; a += 12) { LAMPS.push([sg * a, sd * 7.3]); LAMPS.push([sd * 7.3, sg * a]); }
  }
  const clear = (x, z) => TREES.every(t => Math.hypot(t[0] - x, t[1] - z) > 2.7) && LAMPS.every(l => Math.hypot(l[0] - x, l[1] - z) > 1.2);
  TREES.forEach(([x, z], i) => tree(x, z, { h: 7.6 + ((i * 7) % 5) * .15, r: 2.2, sw: 1 }));
  for (const [x, z] of LAMPS) lamp(x, z, ...walkAt(x, z));
  // four L-shaped blocks (NE, NW, SW, SE)
  [[1, -1], [-1, -1], [-1, 1], [1, 1]].forEach(([sx, zParam], qi) => {
    const P = (u, w) => [sx * u, zParam * w], R = M.rng(101 + qi * 37), isCafe = sx > 0 && zParam > 0, isHall = sx < 0 && zParam > 0, e = isCafe ? SQ - 10 : SQ;
    if (!isHall) facadeRun(P(SQ, ARM), P(SQ, e), [-sx, 0], { seed: 11 + qi, D: DQ, shop: .85, corners: [P(SQ, ARM)], clear, green: 1 });
    facadeRun(P(ARM, SQ), P(e, SQ), [0, -zParam], { seed: 23 + qi, D: DQ, shop: .85, corners: [P(ARM, SQ)], clear, green: 1 });
    facadeRun(P(SQ + DQ, ARM), P(AL, ARM), [0, -zParam], { seed: 37 + qi, shop: .45, street: 1, corners: [P(AL, ARM)], clear });
    facadeRun(P(ARM, SQ + DQ), P(ARM, AL), [-sx, 0], { seed: 53 + qi, shop: .45, street: 1, corners: [P(ARM, AL)], clear });
    fillBlock(sx, zParam, R, isCafe);
    // square corners: young trees with a grate and a lamp (NE: room for a truck; SE: the cafe tables; SW: the view to the town hall)
    const T = isCafe ? [[11.5, 22], [22, 11.5]] : isHall ? [[11.5, 22], [18, 22.5]] : [[22, 22], [11.5, 22], [22, 11.5]];
    T.forEach(([u, w], i) => tree(sx * u, zParam * w, { kind: 'young', seed: 500 + qi * 10 + i, sw: 1 }));
    if (!(sx > 0 && zParam < 0)) lamp(sx * 14, zParam * 14, ...walkAt(sx * 14, zParam * 14));
  });
  const anchors = { townHall: townHall(), cafe: cafe(), church: church() };
  if (opts.outer !== false) outerRing();
  for (const k in B) for (const b of [].concat(B[k])) { const m = b.mesh(); if (m) { m.name = 'town_' + k; group.add(m); } }
  // sidewalk items inside the reach of the change (|x| < 40 and |z| < 40): foot y = CURB · curbs (1 = raised sidewalk BEFORE, 0 = level brick square)
  const walk = new THREE.Group(); walk.name = 'townWalk'; group.add(walk);
  for (const k in BM) { const m = BM[k].mesh(); if (m) { m.name = 'townWalk_' + k; walk.add(m); } }
  // greenery: trees (foliage handles walk through curbs), hedges and planters of the square move with the walk group
  const fol = await FOL.build(ctx, { trees: GREEN.trees, parent: group });
  const folW = await FOL.build(ctx, { hedges: GREEN.hedges, planters: GREEN.planters, parent: walk });
  const set = (st = {}) => { const c = Math.min(1, Math.max(0, st.curbs ?? 1)); walk.position.y = L.CURB * c; walk.updateMatrixWorld(true); fol.set({ curbs: c, t: st.t }); folW.set({ t: st.t }); };
  // placement: the town is built in its own coordinates; origin and rot move the whole group
  const O = opts.origin || [0, 0, 0], ROT = opts.rot || 0;
  group.position.set(O[0], O[1], O[2]); group.rotation.y = ROT; group.updateMatrixWorld(true);
  const W = p => { const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(group.matrixWorld); return [v.x, v.y, v.z]; };
  const WA = a => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Array.isArray(v) && Array.isArray(v[0]) ? v.map(W) : Array.isArray(v) && k !== 'face' ? W(v) : v]));
  const anchorsW = { townHall: WA(anchors.townHall), cafe: WA(anchors.cafe), church: WA(anchors.church) };
  anchorsW.townHall.face = [Math.cos(ROT), 0, -Math.sin(ROT)];
  const cams = {};
  for (const [k, c] of Object.entries(CAMS)) cams[k] = [...W(c.slice(0, 3)), ...W(c.slice(3, 6)), c[6]];
  set({ curbs: opts.curbs ?? 1 }); ctx.scene.add(group);
  let tris = 0, draws = 0; group.traverse(m => { if (m.isMesh) { draws++; tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } });
  return { group, walk, set, anchors: anchorsW, cams, debug: { shops: GREEN.shops, draws, tris: Math.round(tris), trees: GREEN.trees.length, foliage: fol.stats } };
}

// local cameras [x, y, z, tx, ty, tz, fov] (build() returns them in world coordinates as cams): wide high view, town hall from the north-east corner, cafe terrace, east street
export const CAMS = { wide: [35, 30, 35, 0, 0, 0, 50], hall: [12, 1.6, -12, -25, 6, 14, 62], cafe: [9.5, 1.7, 11, 22.5, 3.6, 22, 62], street: [40, 1.7, 3, 0, 4, 0, 60],
  top: [0, 75, 18, 0, 0, 0, 55], row: [-9.5, 1.6, 13.5, -19, 5.2, 25, 62], hallFront: [5, 1.7, 21, -25, 10.6, 16.75, 60], goldArm: [46, 1.7, 1.2, -25, 8, 7, 58] };

// demo ?m=sets/town_square: the buildings alone on a plain grey ground (the street surface is sets/town_crossing.js; the full place with both is sets/town_square_demo.js).
//   views: 0 wide high · 1 town hall from the north-east corner · 2 shop window with awning (5 m) · 3 cafe terrace · 4 from above · 5 east street · 6 south row of shops · 7 town hall front · 8 east arm toward the west in town_gold
export async function demo(ctx) {
  const { townSky } = await import('./town_kit.js'), sky = await townSky(ctx, ['town_mid', 'town_gold'], { hemi: false });
  ctx.scene.add(new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .38));
  const g = new THREE.Mesh(new THREE.PlaneGeometry(144, 144), new THREE.MeshStandardMaterial({ color: C('#8a8a86'), roughness: .9 })); g.rotation.x = -PI / 2; g.receiveShadow = true; ctx.scene.add(g);
  const town = await build(ctx, { outer: !ctx.Q.has('tnoout') }), dbg = town.debug;
  const sp = dbg.shops.filter(s => s.n[1] < -.5 && s.aw >= 0 && s.white), s5 = sp.find(s => s.sign >= 0 && Math.abs(s.p[0]) < 25) || sp.find(s => s.sign >= 0) || sp[0] || { p: [48, 2, 8.5] };
  const c7 = (c, s, st) => ({ c: c.slice(0, 3), l: c.slice(3, 6), f: c[6], s, st });
  const V = [c7(CAMS.wide), c7(CAMS.hall), { c: [s5.p[0] + 1.8, 1.55, s5.p[2] - 5], l: [s5.p[0] - .2, 1.95, s5.p[2]], f: 52, s: [s5.p[0], s5.p[2] - 10] }, c7(CAMS.cafe, [15, 15]),
    c7(CAMS.top), c7(CAMS.street), c7(CAMS.row, [-15, 15]), c7(CAMS.hallFront, [-12, 12]), c7(CAMS.goldArm, null, 'town_gold')];
  const pin = ctx.Q.get('view'), pv = pin != null ? (Object.keys(CAMS).indexOf(pin) >= 0 ? Object.keys(CAMS).indexOf(pin) : +pin) : -1;
  let cur = 'town_mid';
  return { dur: V.length, update(t) { const v = V[pv >= 0 ? pv : Math.max(0, Math.min(V.length - 1, Math.floor(t + 1e-4)))], st = v.st || 'town_mid';
    if (st !== cur) { cur = st; sky.use(st); }
    ctx.setShadowCenter(...(v.s || [0, 0])); town.set({ curbs: 0, t }); ctx.setCam(v.c, v.l, v.f); } };
}
