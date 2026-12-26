// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/town.js: a small Dutch town around a crossroads (static geometry, merged by material into about 25 draw calls).
// Units and axes: metres, Y up, y = 0 = road surface; the centre of the crossroads is the world origin, the main street runs along X (east = +X), the side street along Z (south = +Z).
// Plan: a square of ±SQ (25 m) between the facades and four street arms of width 2·ARM (facades at 8.5 m from the axis) out to |axis| = ARM_LEN (70 m).
// In each quadrant an L-shaped block: rows of narrow brick houses (stepped, bell and neck gables, saddle and cornice roofs); shops on the ground floor with striped awnings
// and hanging signs (pictograms only: bread, bicycle, cup; no lettering).
// Landmarks: the town hall with a bell tower (west side of the square, x = -SQ, z in [ARM, SQ], facing +X), a brown 1990s corner building with a glazed cafe and outdoor tables
// (south-east corner of the square), and a brick church with a green copper spire in the distance at (-90, 0, -80).
// Lime trees and lamps on the street sidewalks (|perpendicular| = 7.3) and in the square corners; block interiors = roofs and small yards with a tree;
// an outer ring of simple terraced blocks with yards and trees out to ±150 m, fields beyond (to ±1500 m).
// The module draws no street surface inside ±72 m (road, bike lanes, sidewalks, curbs): the film supplies its crossroads (sets/town_demo.js has a simple stand-in).
// API: build(ctx, { outer = true }) → { group, walk, set({ curbs }), anchors: { townHall, cafe, church } }; the group is added to ctx.scene. outer: false = no outer ring and fields.
//   anchors are world points [x, y, z]: townHall { pos (foot of the front, centre), face ([1, 0, 0]), clock (centre of the front clock), tower (tip of the spire), door (portal threshold) },
//   cafe { pos (outer corner), door, tables (table tops) }, church { pos (foot of the tower), top (top of the cross) }.
// Trees, lamps and cafe tables stand on the sidewalk (y = CURB); those within |x| < 40 and |z| < 40 are in the group walk, and set({ curbs: 0–1 }) moves them to y = CURB · curbs
//   (1 = raised sidewalk, 0 = a level square flush with the road).
// facadeRun(from [x, z], to [x, z], normal [nx, nz], options) (exported): a row of houses; the fronts face along the normal, the depth goes against it.
// Layout constants: core/layout.js of this engine has no crossroads layout, so this file defines and exports LAYOUT (lane widths, CURB, ARM, SQ, ARM_LEN), the town palette TOWN_PAL
//   and TOWN_SUN (direction to the sun used to shade the tree crowns: a high noon sun from the north-east), with the values the town was designed with.
// All randomness is seeded (deterministic). demo(ctx) at the end is a quick 4-view check; the framed gallery with a sunny light state is sets/town_demo.js.
import * as THREE from 'three';
import * as LE from '../core/layout.js';
// Crossroads layout (metres): each arm has a 7 m road (2 lanes of LANE, traffic on the right), a red bike lane of BIKE on both sides, then a sidewalk of WALK with a curb of height CURB.
// ARM = half width of an arm from the axis to the street facades; SQ = half size of the square between the facades; ARM_LEN = length of the arms from the centre.
export const LAYOUT = { LANE: 3.5, BIKE: 2.0, WALK: 3.0, CURB: .12, ARM: 3.5 + 2.0 + 3.0, SQ: 25, ARM_LEN: 70 };
// Town palette (sRGB hex), merged over the engine palette; the street colours are for a film's crossroads.
export const TOWN_PAL = { brownBrick: '#7a4a32', frame: '#f2efe6', door: '#2f6b45', roofSlate: '#3d434d', roofTile: '#b0482e', tower: '#f4f1ea', copper: '#5e9e86',
  asphalt: '#3b3d42', paint: '#eeeee8', bikeLane: '#a8483f', curb: '#b9b6ae', walk: '#c9c2b6', walkD: '#a9a296', brick: '#b8573a', grass: '#5f9a3c' };
// Direction TO the sun used to shade the lime crowns (the sun side is lighter): a high noon sun from the north-east.
export const TOWN_SUN = new THREE.Vector3(0.38, 1.15, -0.60).normalize();
const L = { ...LE, ...LAYOUT, PAL: { ...LE.PAL, ...TOWN_PAL }, SUN_DIR: TOWN_SUN };
import * as M from '../kit/mat.js';
import { canvasTex } from '../core/util.js';

const { G } = M, { ARM, SQ, ARM_LEN: AL, PAL } = L, V3 = THREE.Vector3, PI = Math.PI;
const C = h => new THREE.Color(h), WHITE = new THREE.Color(1, 1, 1);
const brickC = h => C(h).multiplyScalar(1.2);       // the brick texture is light (about 0.83); the vertex colour compensates
const DQ = 12;                                       // depth of the houses facing the square and of the corner fill; houses facing the streets are 10–12 m deep
const TP = 1.2;                                      // roof pitch behind a gable (about 50°)
const HB = ['#a5442c', '#b8553a', '#8f3b2a', '#9a5a3c', '#c06a48'];   // house brick: red-orange to brown-red
const WALK = 40;                                     // reach of the level-square change: sidewalk items with |x| < 40 and |z| < 40 move down with set({ curbs })
let B = null, BM = null, Ck = null;                  // buckets by material (BM = movable sidewalk items within that reach), colours (linear)
const walkAt = (x, z) => Math.abs(x) < WALK && Math.abs(z) < WALK ? [BM, 0] : [B, L.CURB];   // [buckets, foot y]

// ── bucket: world-space geometry + vertex colour; world = texture tile length in m (UV from position) or 0 (own UV) ─────────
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

// ── facade frame: local x along the facade (t), y up, z = normal (front); t = (nz, -nx) so the frame is right-handed ──────────
function frame(ox, oz, nx, nz) {
  const tx = nz, tz = -nx, b = new THREE.Matrix4().makeBasis(new V3(tx, 0, tz), new V3(0, 1, 0), new V3(nx, 0, nz)).setPosition(ox, 0, oz);
  return { ox, oz, tx, tz, nx, nz, b };
}
const sub = (F, x, z = 0, flip = 0) => { const ox = F.ox + F.tx * x + F.nx * z, oz = F.oz + F.tz * x + F.nz * z; return flip ? frame(ox, oz, -F.nx, -F.nz) : frame(ox, oz, F.nx, F.nz); };
const wp = (F, x, y, z) => [F.ox + F.tx * x + F.nx * z, y, F.oz + F.tz * x + F.nz * z];
const W0 = frame(0, 0, 0, 1);                        // world frame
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
// quads [a, b, c, d, [u0, v0, u1, v1]] in the local frame
function quads(bk, F, list, c) {
  const pos = [], uv = [];
  for (const [a, b, cc, d, [u0, v0, u1, v1]] of list) { pos.push(...a, ...b, ...cc, ...a, ...cc, ...d); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); bk.add(g, F.b, c);
}

// ── roofs ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const TH = .14;
// saddle roof, ridge along local z (gable to the street): xL..xR, eaves at yE, ridge height rise, from zF (front) to zB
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

// ── gable outline (local x 0..w, y from the eaves); o = offset for the white trim ───────────────────────────────────────────
function gShape(type, w, R, o = 0) {
  const s = new THREE.Shape(), st = (x, y) => s.lineTo(x, y);
  if (type === 'step') {                                   // stepped: steps above the roof line, white coping slabs
    const n = w > 5.5 ? 4 : 3, xn = w / 2 - .45, sw = xn / n, ys = i => (i + 1) * sw * TP + .3, top = R + .45, caps = [];
    s.moveTo(0, 0);
    for (let i = 0; i < n; i++) { st(i * sw, ys(i)); st((i + 1) * sw, ys(i)); caps.push([i * sw, (i + 1) * sw, ys(i)], [w - (i + 1) * sw, w - i * sw, ys(i)]); }
    st(xn, top); st(w - xn, top); caps.push([xn, w - xn, top]);
    for (let i = n - 1; i >= 0; i--) { st(w - (i + 1) * sw, ys(i)); st(w - i * sw, ys(i)); }
    st(w, 0); s.closePath(); return { s, top, caps };
  }
  const yb = o > 0 ? .25 : 0; s.moveTo(-o, yb); if (!o) st(0, .25);
  if (type === 'bell') {                                   // bell: convex shoulders, vertical neck, arched cap
    const xn = .22 * w, Hb = xn * TP + .45, Hn = R + .15, top = Hn + .45;
    s.bezierCurveTo(-o, Hb * .8 + o, xn * .25 - o, Hb + o, xn - o, Hb + o); st(xn - o, Hn + o);
    s.quadraticCurveTo(w / 2, 2 * top - Hn + o, w - xn + o, Hn + o); st(w - xn + o, Hb + o);
    s.bezierCurveTo(w - xn * .25 + o, Hb + o, w + o, Hb * .8 + o, w + o, .25); if (!o) st(w, 0); s.closePath(); return { s, top };
  }
  const xn = .3 * w, sH = xn * TP + .3, Hn = R + .25, top = Hn + .7;     // neck: shoulders, neck, triangular pediment
  st(-o, sH + o); st(xn - o, sH + o); st(xn - o, Hn + o); st(w / 2, top + o * 1.6); st(w - xn + o, Hn + o); st(w - xn + o, sH + o); st(w + o, sH + o); st(w + o, yb);
  s.closePath(); return { s, top };
}

// ── facade details ──────────────────────────────────────────────────────────────────────────────────────────────
// window: dark back, glass, white frame with a cross bar, sill, lintel
function win(F, x0, y0, w, h, o = {}) {
  const fc = o.fc || Ck.frame, t = .085, d = .075;
  box(B.back, F, x0, x0 + w, y0, y0 + h, -.02, .012, o.bc || Ck.back);
  box(B.glass, F, x0 + .02, x0 + w - .02, y0 + .02, y0 + h - .02, .028, .034);
  box(B.plain, F, x0 - .03, x0 + t - .03, y0 - .03, y0 + h + .03, 0, d, fc); box(B.plain, F, x0 + w - t + .03, x0 + w + .03, y0 - .03, y0 + h + .03, 0, d, fc);
  box(B.plain, F, x0 + t - .03, x0 + w - t + .03, y0 + h - t + .03, y0 + h + .03, 0, d, fc); box(B.plain, F, x0 + t - .03, x0 + w - t + .03, y0 - .03, y0 + t - .03, 0, d, fc);
  if (o.cross !== false) { const xm = x0 + w / 2, yt = y0 + h * .66; box(B.plain, F, xm - .03, xm + .03, y0, y0 + h, 0, .055, fc); box(B.plain, F, x0, x0 + w, yt - .03, yt + .03, 0, .055, fc); }
  if (o.sill !== false) box(B.plain, F, x0 - .1, x0 + w + .1, y0 - .1, y0 - .02, -.02, .17, Ck.frame);
  if (o.lintel) box(B.plain, F, x0 - .08, x0 + w + .08, y0 + h + .07, y0 + h + .2, -.02, .05, Ck.frame);
}
// flat window (distant and rear facades)
function flatWin(F, x, y, w, h) {
  B.plain.add(new THREE.PlaneGeometry(w + .18, h + .18), mx(F, x + w / 2, y + h / 2, .02), Ck.frame);
  B.back.add(new THREE.PlaneGeometry(w, h), mx(F, x + w / 2, y + h / 2, .035), Ck.back2);
  B.plain.add(new THREE.PlaneGeometry(.06, h), mx(F, x + w / 2, y + h / 2, .045), Ck.frame);
  B.plain.add(new THREE.PlaneGeometry(w, .06), mx(F, x + w / 2, y + h * .66, .046), Ck.frame);
}
// door with frame, transom light and step
function door(F, x0, w, h, c) {
  box(B.plain, F, x0 - .1, x0 + w + .1, 0, h + .62, -.02, .07, Ck.frame);
  box(B.paint, F, x0, x0 + w, .14, h, .07, .11, c, .015);
  box(B.paint, F, x0 + .14, x0 + w - .14, .45, h * .45, .11, .13, c, .01); box(B.paint, F, x0 + .14, x0 + w - .14, h * .52, h - .18, .11, .13, c, .01);
  box(B.back, F, x0, x0 + w, h + .08, h + .52, .07, .085, Ck.back); box(B.glass, F, x0, x0 + w, h + .08, h + .52, .09, .095);
  box(B.gold, F, x0 + w - .2, x0 + w - .12, h * .5, h * .5 + .08, .11, .16);
  box(B.plain, F, x0 - .2, x0 + w + .2, 0, .15, -.02, .42, Ck.stone, .015);
}
// striped awning: canvas, valance, side flaps (k = colour 0–2)
function awning(F, x0, x1, ya, P, k) {
  const yb = ya - P * .55, yv = yb - .26, u0 = x0 / .5, u1 = x1 / .5;
  quads(B.aw[k], F, [[[x0, ya, .1], [x1, ya, .1], [x1, yb, P], [x0, yb, P], [u0, 0, u1, 1]], [[x0, yb, P], [x1, yb, P], [x1, yv, P], [x0, yv, P], [u0, 0, u1, 1]],
    [[x0, ya, .1], [x0, yb, P], [x0, yv, P], [x0, yv, P], [0, 0, .5, 1]], [[x1, ya, .1], [x1, yb, P], [x1, yv, P], [x1, yv, P], [0, 0, .5, 1]]]);
}
// hanging sign at right angles to the facade: iron bracket, board with a pictogram on both sides (k: 0 bread, 1 bicycle, 2 cup)
function sign(F, x, k) {
  const y = 3.95;
  box(B.iron, F, x - .025, x + .025, y - .03, y + .03, -.05, 1.0);
  B.iron.add(G.tube([[x, y - .5, 0], [x, y - .26, .3], [x, y - .03, .62]], .018, 6), F.b);
  box(B.paint, F, x - .03, x + .03, y - .74, y - .08, .26, .94, Ck.signF, .01);
  for (const s of [1, -1]) B.sign[k].add(new THREE.PlaneGeometry(.58, .58), mx(F, x + s * .033, y - .41, .6, 0, s * PI / 2, 0));
}
// ground-floor shop: painted frame, shop window, glazed door, fascia board, awning, hanging sign
function shopFront(F, w, h0, o) {
  const fc = o.fc, L0 = o.doorLeft, dx0 = L0 ? .35 : w - 1.4, dx1 = dx0 + 1.05, wx0 = L0 ? 1.6 : .4, wx1 = L0 ? w - .4 : w - 1.6;
  box(B.paint, F, .2, w - .2, 0, h0 - .55, -.02, .06, fc);
  box(B.back, F, wx0, wx1, .62, h0 - .95, .05, .07, Ck.shopIn); box(B.glass, F, wx0, wx1, .62, h0 - .95, .08, .085);
  const nm = Math.floor((wx1 - wx0) / 1.6); for (let i = 1; i <= nm; i++) { const x = wx0 + (wx1 - wx0) * i / (nm + 1); box(B.paint, F, x - .04, x + .04, .62, h0 - .95, .06, .11, fc); }
  box(B.paint, F, wx0 - .03, wx1 + .03, .52, .62, .06, .17, fc, .01);
  box(B.paint, F, dx0, dx1, .06, h0 - .95, .06, .1, fc, .01); box(B.back, F, dx0 + .12, dx1 - .12, .45, h0 - 1.07, .1, .11, Ck.shopIn); box(B.glass, F, dx0 + .12, dx1 - .12, .45, h0 - 1.07, .115, .12);
  box(B.paint, F, .1, w - .1, h0 - .5, h0 - .02, -.02, .13, fc, .02);
  if (o.aw >= 0) awning(F, .3, w - .3, h0 - .62, o.street ? .95 : 1.25, o.aw);
  if (o.sign >= 0) sign(F, L0 ? w - .14 : .14, o.sign);
}
// windows on the side wall of a corner house (right: side x = w, otherwise x = 0)
function sideWins(F, w, D, nF, h0, right) {
  const p = right ? wp(F, w, 0, 0) : wp(F, 0, 0, -D), Fs = right ? frame(p[0], p[2], F.tx, F.tz) : frame(p[0], p[2], -F.tx, -F.tz);
  const n = Math.max(2, Math.floor((D - 1.2) / 2.7)), ww = 1.1;
  for (let f = 0; f < nF; f++) { const y0 = f === 0 ? 1.0 : h0 + (f - 1) * 2.85 + .5, hh = f === 0 ? 1.7 : 1.65;
    for (let i = 0; i < n; i++) win(Fs, D * (i + .5) / n - ww / 2, y0, ww, hh, { lintel: f > 0 }); }
}

// ── narrow-fronted house (local: x 0..w, front at z = 0, depth to -D) ──────────────────────────────────────────────────────────
function house(F, w, D, o) {
  const sh = o.shop, h0 = sh ? 3.6 : 3.2, hf = 2.85, Hw = h0 + (o.nF - 1) * hf + .3, bc = o.bc, rbk = o.slate ? B.slate : B.tile, roofC = o.roofC;
  if (o.plaster) box(B.plaster, F, 0, w, 0, Hw, -D, 0, o.plaster, .03); else box(B.brick, F, 0, w, 0, Hw, -D, 0, bc, .03);   // plaster: cream body, brick gable
  const nW = w < 5.3 ? 2 : 3, mg = .5, gp = (w - 2 * mg) / nW, ww = Math.min(1.25, gp - .45);
  for (let f = 1; f < o.nF; f++) { const y0 = h0 + (f - 1) * hf + .5, hh = f === 1 ? 1.85 : 1.65;
    for (let i = 0; i < nW; i++) win(F, mg + gp * (i + .5) - ww / 2, y0, ww, hh, { lintel: true }); }
  if (sh) shopFront(F, w, h0, o);
  else {
    box(B.plain, F, 0, w, 0, .42, -.05, .04, Ck.stone);
    const L0 = o.doorLeft; door(F, L0 ? .45 : w - 1.45, 1.0, 2.3, o.dc);
    const a = L0 ? 1.85 : .5, b = L0 ? w - .5 : w - 1.85;
    if (b - a > 2.3) { const q = (b - a - .4) / 2; win(F, a, .95, q, 1.75, {}); win(F, b - q, .95, q, 1.75, {}); } else if (b - a > .9) win(F, a, .95, b - a, 1.75, {});
  }
  let top;
  if (o.gable === 'cornice') {                             // cornice house: ridge along the street, cornice, dormer
    const tq = .84, rise = D / 2 * tq; top = rise;
    roofX(rbk, F, 0, -D, Hw, rise, 0, w, roofC, .35, 0);
    triX(B.brick, F, 0, -D, Hw, rise, 0, .3, bc); triX(B.brick, F, 0, -D, Hw, rise, w - .3, w, bc);
    box(B.plain, F, 0, w, Hw - .32, Hw + .06, -.05, .34, Ck.frame, .02);
    if (w > 4.6) { const zf = -1.1, yb = Hw + 1.1 * tq;
      box(B.plain, F, w / 2 - .95, w / 2 + .95, yb - .4, yb + 1.55, -3.3, zf, Ck.frame, .02);
      box(rbk, F, w / 2 - 1.1, w / 2 + 1.1, yb + 1.55, yb + 1.68, -3.4, zf + .22, roofC);
      win(sub(F, 0, zf), w / 2 - .55, yb + .15, 1.1, 1.15, { sill: false }); }
  } else {
    const R = w / 2 * TP, sad = o.gable === 'saddle'; top = R;
    roofZ(rbk, F, 0, w, Hw, R, sad ? .32 : -.2, -D - .25, roofC, 0);
    triZ(B.brick, F, 0, w, Hw, R, -D, -D + .3, bc);
    if (sad) {                                             // plain gable with roof overhang and white bargeboards
      triZ(B.brick, F, 0, w, Hw, R, -.3, 0, bc);
      const p = Math.atan(TP), S = Math.hypot(w / 2, R);
      for (const s of [-1, 1]) B.plain.add(new THREE.BoxGeometry(S + .1, .22, .06), mx(F, w / 2 + s * w / 4, Hw + R / 2 - .14, .35, 0, 0, -s * p), Ck.frame);
    } else {
      const gs = gShape(o.gable, w, R); top = gs.top;
      B.brick.add(new THREE.ExtrudeGeometry(gs.s, { depth: .28, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 1, curveSegments: 10 }), mx(F, 0, Hw, -.26), bc);
      if (o.gable === 'step') gs.caps.forEach(([a, b, y]) => box(B.plain, F, a - .04, b + .04, Hw + y, Hw + y + .1, -.3, .1, Ck.frame, .015));
      else B.plain.add(new THREE.ExtrudeGeometry(gShape(o.gable, w, R, .11).s, { depth: .26, bevelEnabled: false, curveSegments: 10 }), mx(F, 0, Hw, -.27), Ck.frame);
      if (o.gable === 'neck') {                            // white scrolls in the shoulders of the neck gable
        const xn = .3 * w, sH = xn * TP + .3, Hn = R + .25, rx = xn * .85, ry = Math.min(Hn - sH, 1.3) * .85;
        for (const r of [0, 1]) { const sp = new THREE.Shape(), cx = r ? w - xn : xn;
          sp.moveTo(cx, sH); sp.lineTo(cx + (r ? rx : -rx), sH); sp.absellipse(cx, sH, rx, ry, r ? 0 : PI, PI / 2, !r, 0); sp.closePath();
          B.plain.add(new THREE.ExtrudeGeometry(sp, { depth: .3, bevelEnabled: false, curveSegments: 12 }), mx(F, 0, Hw, -.25), Ck.frame); }
      }
      box(B.paint, F, w / 2 - .07, w / 2 + .07, Hw + top - .55, Hw + top - .4, -.1, .6, Ck.hoist);   // hoist beam
    }
    box(B.plain, F, .02, w - .02, Hw - .08, Hw + .08, -.05, .12, Ck.frame, .02);
    win(sub(F, 0, .04), w / 2 - .45, Hw + .45, .9, 1.15, {});
  }
  const Fb = sub(F, w, -D, 1);                             // rear facade (flat windows)
  for (let f = 1; f < o.nF; f++) for (let i = 0; i < 2; i++) flatWin(Fb, w * (i + .5) / 2 - .5, h0 + (f - 1) * hf + .6, 1.0, 1.5);
  return { Hw, h0, top: Hw + top };
}

// split a length into house widths
function widths(len, R, lo = 4.5, hi = 7) {
  const n = Math.max(1, Math.round(len / ((lo + hi) / 2 + .05))), ws = Array.from({ length: n }, () => .8 + R() * .4), s = ws.reduce((a, b) => a + b, 0);
  return ws.map(w => w * len / s);
}
const GT = ['step', 'bell', 'neck', 'saddle', 'cornice'], GW = [.24, .2, .2, .14, .22];
const pick = (R, arr, w) => { let r = R() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && r > w[i]) r -= w[i++]; return arr[i]; };

// ── row of houses: from a to b (points [x, z] on the facade line), normal n; options: seed, D, shop (probability), street, corners, clear(x, z) ──
export function facadeRun(a, b, n, o = {}) {
  const t = [n[1], -n[0]], sa = a[0] * t[0] + a[1] * t[1], sb = b[0] * t[0] + b[1] * t[1], [p0, len] = sa < sb ? [a, sb - sa] : [b, sa - sb];
  const F = frame(p0[0], p0[1], n[0], n[1]), R = M.rng(o.seed ?? 1), ws = widths(len, R), out = [], near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .5;
  const pEnd = [p0[0] + t[0] * len, p0[1] + t[1] * len], cS = (o.corners || []).some(c => near(c, p0)), cE = (o.corners || []).some(c => near(c, pEnd));
  let x = 0, pc = -1, pg = '', pp = 1;
  ws.forEach((w, i) => {
    let ci; do ci = Math.floor(R() * 5); while (ci === pc); pc = ci;
    const pl = !pp && R() < .2; pp = pl;               // about every sixth house plastered (never two side by side)
    let g; do g = pick(R, GT, GW); while (g === pg); pg = g;
    const Fh = sub(F, x), slate = R() < (g === 'cornice' ? .5 : .35), doorLeft = R() < .4;
    const cfg = { gable: g, nF: R() < .5 ? 3 : 4, bc: brickC(HB[ci]), slate, roofC: slate ? C(PAL.roofSlate).multiplyScalar(.9 + R() * .2) : C(PAL.roofTile).multiplyScalar(.85 + R() * .25),
      shop: R() < (o.shop ?? .5), aw: R() < .85 ? Math.floor(R() * 3) : -1, sign: R() < .6 ? Math.floor(R() * 3) : -1, fc: Ck.shopF[Math.floor(R() * 4)], dc: Ck.doors[Math.floor(R() * 4)],
      doorLeft, street: o.street, plaster: pl ? (R() < .5 ? Ck.plasterC : Ck.plasterW) : null };
    if (cfg.sign >= 0 && o.clear) { const q = wp(Fh, doorLeft ? w - .14 : .14, 0, .6); if (!o.clear(q[0], q[2])) cfg.sign = -1; }
    const D = o.D ?? 10 + R() * 2, h = house(Fh, w, D, cfg);
    if (i === 0 && cS) sideWins(Fh, w, D, cfg.nF, h.h0, false);
    if (i === ws.length - 1 && cE) sideWins(Fh, w, D, cfg.nF, h.h0, true);
    out.push({ x, w, D, ...h }); x += w;
  });
  return { F, len, houses: out };
}

// simple building (world axes): body + saddle roof or flat roof
function block(x0, x1, z0, z1, H, o) {
  const bc = o.bc; box(B.brick, W0, x0, x1, 0, H, z0, z1, bc);
  if (o.flat) { box(B.plain, W0, x0 + .25, x1 - .25, H, H + .05, z0 + .25, z1 - .25, Ck.flat); box(B.plain, W0, x0, x1, H, H + .35, z0, z0 + .25, Ck.stone); box(B.plain, W0, x0, x1, H, H + .35, z1 - .25, z1, Ck.stone);
    box(B.plain, W0, x0, x0 + .25, H, H + .35, z0, z1, Ck.stone); box(B.plain, W0, x1 - .25, x1, H, H + .35, z0, z1, Ck.stone); return; }
  const alongX = o.alongX ?? (x1 - x0 >= z1 - z0), tq = o.tp ?? .84, ov = o.ov ?? .3;
  if (alongX) { const rise = (z1 - z0) / 2 * tq; roofX(o.rbk, W0, z1, z0, H, rise, x0, x1, o.roofC, ov, 0, o.noCap); triX(B.brick, W0, z1, z0, H, rise, x0, x0 + .25, bc); triX(B.brick, W0, z1, z0, H, rise, x1 - .25, x1, bc); }
  else { const rise = (x1 - x0) / 2 * tq; roofZ(o.rbk, W0, x0, x1, H, rise, z1 + ov, z0 - ov, o.roofC, 0, o.noCap); triZ(B.brick, W0, x0, x1, H, rise, z0, z0 + .25, bc); triZ(B.brick, W0, x0, x1, H, rise, z1 - .25, z1, bc); }
}
const randCfg = R => { const sl = R() < .4; return { bc: brickC(HB[Math.floor(R() * 5)]), rbk: sl ? B.slate : B.tile, roofC: sl ? C(PAL.roofSlate).multiplyScalar(.9 + R() * .2) : C(PAL.roofTile).multiplyScalar(.85 + R() * .25) }; };
// frame of a box wall: d 0 = +X, 1 = -X, 2 = +Z, 3 = -Z → [frame, length]
const faceF = (x0, x1, z0, z1, d) => d === 0 ? [frame(x1, z1, 1, 0), z1 - z0] : d === 1 ? [frame(x0, z0, -1, 0), z1 - z0] : d === 2 ? [frame(x0, z1, 0, 1), x1 - x0] : [frame(x1, z0, 0, -1), x1 - x0];
function faceWins(F, len, H) { const nf = Math.floor((H - .6) / 2.9), nw = Math.max(1, Math.floor(len / 2.4));
  for (let f = 0; f < nf; f++) for (let i = 0; i < nw; i++) flatWin(F, len * (i + .5) / nw - .5, .9 + f * 2.9, 1.0, 1.5); }

// ── lime tree: trunk with branches, crown of lumps of different sizes (irregular outline); sun side light saturated green, underside and inside darker
//    o: s scale, det detail, y foot, kx/kz crown squash, dx/dz crown offset, bk buckets, few = fewer lumps (yards, outer ring)
function tree(x, z, o = {}) {
  const K = o.bk || B, R = M.rng(o.seed ?? (Math.abs(Math.round(x * 131 + z * 71)) + 7)), s = o.s ?? 1, det = o.det ?? 2, y0 = o.y ?? 0, kx = o.kx ?? 1, kz = o.kz ?? 1;
  const h = (2.9 + R() * .6) * s, cr = (2.3 + R() * .5) * s, cx = x + (o.dx || 0), cz = z + (o.dz || 0), cy = y0 + h + cr * .72, tint = .92 + R() * .16;
  const sun = L.SUN_DIR, sl = Math.hypot(sun.x, sun.z), sx = sun.x / sl, zParam = sun.z / sl;
  K.bark.add(new THREE.CylinderGeometry(.1 * s, .16 * s, h + cr * .4, 7), mx(W0, x, y0 + (h + cr * .4) / 2, z));
  const lumps = [[0, cr * .1, 0, cr * .6, det], [0, cr * .55, 0, cr * .4, det]], nm = o.few ? 5 : 8, ns = o.few ? 3 : 7;
  for (let i = 0; i < nm; i++) { const a = i / nm * 2 * PI + R() * .7, rr = cr * (.42 + R() * .2); lumps.push([Math.cos(a) * rr, (R() - .35) * cr * .7, Math.sin(a) * rr, cr * (.38 + R() * .16), det]); }
  for (let i = 0; i < ns; i++) { const a = R() * 2 * PI, rr = cr * (.72 + R() * .22); lumps.push([Math.cos(a) * rr, (R() - .3) * cr * .8, Math.sin(a) * rr, cr * (.2 + R() * .12), Math.max(1, det - 1)]); }
  for (let i = 2; i < 5; i++) { const [ox, oy, oz] = lumps[i]; K.bark.add(G.tube([[x, y0 + h - .3, z], [cx + ox * .55 * kx, cy + oy * .5, cz + oz * .55 * kz]], .06 * s, 5), null); }
  for (const [ox, oy, oz, lr, dt] of lumps) {
    const lx = cx + ox * kx, ly = cy + oy, lz = cz + oz * kz, dep = .84 + .16 * Math.min(1, Math.hypot(ox, oz) / cr);
    const g = new THREE.IcosahedronGeometry(lr, dt), p = g.attributes.position, nn = g.attributes.normal, col = new Float32Array(p.count * 3);
    for (let j = 0; j < p.count; j++) {
      const px = p.getX(j), py = p.getY(j), pz = p.getZ(j), nx = px / lr, ny = py / lr, nz = pz / lr, d = 1 + .3 * (M.vnoise(nx * 2.3 + lx * .7, nz * 2.3 + ny * 1.9 + lz * .7) - .5);
      const wy = ly + py * d; p.setXYZ(j, lx + px * kx * d, wy, lz + pz * kz * d); nn.setXYZ(j, nx, ny, nz);
      const tt = M.sst(-.55, .8, ny * .55 + (wy - cy) / cr * .5 + (nx * sx + nz * zParam) * .3), c = Ck.leafB.clone().lerp(Ck.leafT, tt).multiplyScalar(tint * dep);
      col[j * 3] = c.r; col[j * 3 + 1] = c.g; col[j * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); K.crown.add(g, null);
  }
}
// street lamp: post, lantern with a cap (K = buckets, y0 = foot)
function lamp(x, z, K = B, y0 = 0) {
  K.iron.add(new THREE.CylinderGeometry(.16, .2, .5, 10), mx(W0, x, y0 + .25, z));
  K.iron.add(new THREE.CylinderGeometry(.055, .085, 4.2, 10), mx(W0, x, y0 + 2.1, z));
  K.iron.add(new THREE.CylinderGeometry(.17, .12, .1, 4), mx(W0, x, y0 + 4.2, z, 0, PI / 4, 0));
  K.lampG.add(new THREE.CylinderGeometry(.22, .15, .55, 4, 1), mx(W0, x, y0 + 4.5, z, 0, PI / 4, 0));
  K.iron.add(new THREE.ConeGeometry(.33, .28, 4), mx(W0, x, y0 + 4.92, z, 0, PI / 4, 0));
  K.iron.add(new THREE.SphereGeometry(.05, 8, 6), mx(W0, x, y0 + 5.1, z));
}

// ── town hall: west side of the square (x = -SQ, z in [ARM, SQ]), facing +X; bell tower on the ridge, clock in the gable of the central bay ───────
function townHall() {
  const w = SQ - ARM, D = DQ, F = frame(-SQ, SQ, 1, 0), bc = brickC('#a04630'), Hw = 10.4, cx = w / 2, sl = C(PAL.roofSlate);
  box(B.brick, F, 0, w, 0, Hw, -D, 0, bc, .03);
  box(B.plain, F, 0, w, 0, .85, -.06, .08, Ck.stone, .02);
  box(B.plain, F, 0, w, 4.55, 4.8, -.05, .1, Ck.frame, .02);
  box(B.plain, F, -.1, w + .1, Hw - .4, Hw + .05, -.1, .32, Ck.frame, .03);
  // hipped slate roof
  const yE = Hw - .05, ov = .35, rise = D / 2 + ov, yR = yE + rise, zm = -D / 2, r0 = -ov + rise, r1 = w + ov - rise;
  face(B.slate, F, [[-ov, yE, ov], [w + ov, yE, ov], [r1, yR, zm], [r0, yR, zm]], sl);
  face(B.slate, F, [[w + ov, yE, -D - ov], [-ov, yE, -D - ov], [r0, yR, zm], [r1, yR, zm]], sl);
  face(B.slate, F, [[-ov, yE, -D - ov], [-ov, yE, ov], [r0, yR, zm]], sl);
  face(B.slate, F, [[w + ov, yE, ov], [w + ov, yE, -D - ov], [r1, yR, zm]], sl);
  B.slate.add(G.boxUV(new THREE.BoxGeometry(r1 - r0 + .2, .14, .24)), mx(F, (r0 + r1) / 2, yR, zm), sl);
  // windows of the wings
  for (const x of [1.0, 3.1, w - 2.3, w - 4.4]) { win(F, x, 1.35, 1.3, 2.6, { lintel: true }); win(F, x, 5.5, 1.3, 2.9, { lintel: true }); }
  // projecting central bay with a stepped gable and clock
  const ra = cx - 3.2, rb = cx + 3.2, Fr = sub(F, 0, .5), gs = gShape('step', 6.4, 3.2 * TP);
  box(B.brick, F, ra, rb, 0, Hw, -.4, .5, bc, .03);
  box(B.plain, F, ra - .02, rb + .02, 0, .85, .4, .58, Ck.stone, .02);
  box(B.plain, F, ra - .05, rb + .05, 4.55, 4.8, .4, .6, Ck.frame, .02);
  box(B.plain, F, ra - .1, rb + .1, Hw - .4, Hw + .05, .3, .8, Ck.frame, .03);
  B.brick.add(new THREE.ExtrudeGeometry(gs.s, { depth: .28, bevelEnabled: true, bevelThickness: .02, bevelSize: .02, bevelSegments: 1 }), mx(F, ra, Hw, .2), bc);
  gs.caps.forEach(([a, b, y]) => box(B.plain, F, ra + a - .04, ra + b + .04, Hw + y, Hw + y + .1, .14, .58, Ck.frame, .015));
  roofZ(B.slate, F, ra, rb, Hw, 3.2 * TP, .2, -4.5, sl, 0);
  B.plain.add(new THREE.CircleGeometry(1.05, 48), mx(F, cx, Hw + 2.0, .535), Ck.frame);
  B.clock.add(new THREE.CircleGeometry(.88, 48), mx(F, cx, Hw + 2.0, .55));
  B.gold.add(new THREE.SphereGeometry(.12, 12, 8), mx(F, cx, Hw + gs.top + .22, .35));
  // portal, steps, window above the portal
  box(B.plain, Fr, cx - 1.45, cx + 1.45, .45, 4.05, -.05, .12, Ck.frame, .02);
  box(B.paint, Fr, cx - 1.1, cx + 1.1, .45, 3.1, .12, .16, Ck.doors[0], .015); box(B.paint, Fr, cx - .03, cx + .03, .45, 3.1, .16, .18, Ck.doors[0]);
  box(B.back, Fr, cx - 1.1, cx + 1.1, 3.22, 3.9, .12, .135, Ck.back); box(B.glass, Fr, cx - 1.1, cx + 1.1, 3.22, 3.9, .14, .145);
  for (const [y, d] of [[.15, 1.3], [.3, .9], [.45, .5]]) box(B.plain, Fr, cx - 2.0 + (1.3 - d) * .4, cx + 2.0 - (1.3 - d) * .4, y - .15, y, -.05, d, Ck.stone, .015);
  win(Fr, cx - .75, 5.5, 1.5, 3.0, { lintel: true }); win(Fr, ra + .5, 5.5, .8, 2.6, { lintel: true }); win(Fr, rb - 1.3, 5.5, .8, 2.6, { lintel: true });
  // side wall facing the main street (local x = w)
  const p = wp(F, w, 0, 0), Fs = frame(p[0], p[2], F.tx, F.tz);
  for (const x of [1.6, 4.2, 6.8, 9.4]) { win(Fs, x, 1.35, 1.3, 2.6, { lintel: true }); win(Fs, x, 5.5, 1.3, 2.9, { lintel: true }); }
  // slim white bell tower on the ridge: square base, octagonal lantern, copper onion dome, spike with a ball
  const tb = 2.7, y0 = yR - 1.0, y1 = yR + 3.0, yl = y1 + .22;
  box(B.plain, F, cx - tb / 2, cx + tb / 2, y0, y1, zm - tb / 2, zm + tb / 2, Ck.tower, .03);
  box(B.plain, F, cx - tb / 2 - .15, cx + tb / 2 + .15, y1, yl, zm - tb / 2 - .15, zm + tb / 2 + .15, Ck.tower, .03);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2; B.back.add(new THREE.BoxGeometry(.8, 1.5, .04), mx(F, cx + Math.sin(a) * (tb / 2 + .01), y1 - 1.05, zm + Math.cos(a) * (tb / 2 + .01), 0, a, 0), Ck.back);
    B.clock.add(new THREE.CircleGeometry(.42, 32), mx(F, cx + Math.sin(a) * (tb / 2 + .02), yR + .55, zm + Math.cos(a) * (tb / 2 + .02), 0, a, 0)); }
  B.plain.add(new THREE.CylinderGeometry(1.0, 1.0, 2.4, 8), mx(F, cx, yl + 1.2, zm, 0, PI / 8, 0), Ck.tower);
  for (let k = 0; k < 8; k++) { const a = k * PI / 4; B.back.add(new THREE.BoxGeometry(.42, 1.5, .06), mx(F, cx + Math.sin(a) * .93, yl + 1.25, zm + Math.cos(a) * .93, 0, a, 0), Ck.back); }
  B.plain.add(new THREE.CylinderGeometry(1.15, 1.15, .2, 8), mx(F, cx, yl + 2.5, zm, 0, PI / 8, 0), Ck.tower);
  B.copper.add(G.lathe([[1.08, 0], [1.02, .35], [.78, .85], [.42, 1.25], [.22, 1.55], [.16, 1.85], [.0, 2.05]], 24), mx(F, cx, yl + 2.6, zm));
  B.iron.add(new THREE.CylinderGeometry(.025, .06, 1.5, 6), mx(F, cx, yl + 5.4, zm));
  B.gold.add(new THREE.SphereGeometry(.16, 14, 10), mx(F, cx, yl + 5.0, zm));
  B.gold.add(new THREE.BoxGeometry(.7, .08, .03), mx(F, cx, yl + 5.95, zm));
  return { pos: wp(F, cx, 0, .5), face: [1, 0, 0], clock: wp(F, cx, Hw + 2.0, .55), tower: wp(F, cx, yl + 6.15, zm), door: wp(Fr, cx, .45, .2) };
}

// ── 1990s corner building (south-east corner of the square): brown brick, glazed cafe, ribbon windows, flat roof, outdoor tables ─────
function cafe() {
  const bc = brickC(PAL.brownBrick), Hc = 10.6, a = SQ - 10, E = SQ + DQ;
  box(B.brick, W0, SQ, E, 0, Hc, a, E, bc, .03); box(B.brick, W0, a, SQ, 0, Hc, SQ, E, bc, .03);
  box(B.plain, W0, SQ + .3, E - .3, Hc, Hc + .04, a + .3, E - .3, Ck.flat); box(B.plain, W0, a + .3, SQ + .3, Hc, Hc + .04, SQ + .3, E - .3, Ck.flat);
  for (const [x0, x1, z0, z1] of [[SQ, SQ + .3, a, SQ], [E - .3, E, a, E], [SQ, E, a, a + .3], [a, E, E - .3, E], [a, SQ, SQ, SQ + .3], [a, a + .3, SQ, E]]) {
    box(B.brick, W0, x0, x1, Hc, Hc + .7, z0, z1, bc); box(B.plain, W0, x0 - .03, x1 + .03, Hc + .7, Hc + .78, z0 - .03, z1 + .03, Ck.alu); }
  // on the roof: stair exit and air-conditioning units
  box(B.brick, W0, 30.5, 34, Hc, Hc + 2.7, 29.5, 32.5, bc, .03); box(B.plain, W0, 30.4, 34.1, Hc + 2.7, Hc + 2.82, 29.4, 32.6, Ck.alu);
  box(B.paint, W0, 30.9, 31.9, Hc + .1, Hc + 2.2, 29.42, 29.5, Ck.alu, .01);
  for (const [x, z] of [[28, 20], [28, 22.2], [19, 31]]) { box(B.plain, W0, x - .6, x + .6, Hc, Hc + .9, z - .45, z + .45, Ck.stone, .03); B.iron.add(new THREE.CylinderGeometry(.3, .3, .05, 16), mx(W0, x, Hc + .92, z)); }
  const fr = [frame(SQ, a, -1, 0), frame(SQ, SQ, 0, -1)], len = 10;
  for (const F of fr) {
    box(B.plain, F, 0, len, 0, .25, -.05, .06, Ck.stone);
    box(B.back, F, .1, len - .1, .25, 3.55, -.02, .03, Ck.cafeIn); box(B.glass, F, .1, len - .1, .25, 3.55, .05, .055);
    for (let i = 0; i <= 6; i++) { const x = Math.min(len - .05, Math.max(.05, len * i / 6)); box(B.plain, F, x - .05, x + .05, .25, 3.6, 0, .1, Ck.alu); }
    box(B.plain, F, 0, len, 2.85, 2.93, 0, .09, Ck.alu); box(B.plain, F, 0, len, 3.55, 3.65, 0, .1, Ck.alu);
    box(B.plain, F, 0, len, 3.75, 3.9, 0, 1.7, Ck.alu, .02);
    for (const y of [5.0, 8.1]) {
      box(B.back, F, .45, len - .45, y, y + 1.65, -.02, .02, Ck.back); box(B.glass, F, .45, len - .45, y, y + 1.65, .04, .045);
      for (let i = 0; i <= 5; i++) { const x = .45 + (len - .9) * i / 5; box(B.plain, F, x - .04, x + .04, y, y + 1.65, 0, .07, Ck.alu); }
      box(B.plain, F, .4, len - .4, y - .1, y, -.02, .12, Ck.alu); box(B.plain, F, .4, len - .4, y + 1.65, y + 1.72, 0, .07, Ck.alu);
    }
  }
  box(B.plain, fr[1], 1.05, 2.15, 3.97, 5.07, -.02, .04, Ck.alu); B.sign[2].add(new THREE.PlaneGeometry(1.0, 1.0), mx(fr[1], 1.6, 4.52, .045));
  // tables with chairs
  const T = [[16.3, 22.2], [19.3, 22.2], [22.2, 22.2], [22.2, 19.3], [22.2, 16.3], [19, 19]], R = M.rng(77);
  const leg = (x, y, z) => new THREE.CylinderGeometry(.016, .016, y, 6).translate(x, y / 2, z);
  const chI = G.merge([leg(-.17, .45, -.17), leg(.17, .45, -.17), leg(-.17, .45, .17), leg(.17, .45, .17), leg(-.17, .9, -.19), leg(.17, .9, -.19)]);
  const chS = G.merge([new THREE.CylinderGeometry(.22, .22, .04, 16).translate(0, .47, 0), new THREE.BoxGeometry(.38, .3, .03).translate(0, .74, -.2)]);
  for (const [x, z] of T) {
    BM.iron.add(new THREE.CylinderGeometry(.035, .035, .72, 8), mx(W0, x, .36, z)); BM.iron.add(new THREE.CylinderGeometry(.24, .26, .04, 16), mx(W0, x, .02, z));
    BM.plain.add(new THREE.CylinderGeometry(.38, .38, .035, 24), mx(W0, x, .74, z), Ck.marble);
    const n = R() < .5 ? 2 : 3, a0 = R() * 6.28;
    for (let i = 0; i < n; i++) { const an = a0 + i * 2 * PI / n, px = x + Math.cos(an) * .66, pz = z + Math.sin(an) * .66, ry = Math.atan2(-Math.cos(an), -Math.sin(an));
      BM.iron.add(chI, mx(W0, px, 0, pz, 0, ry, 0)); BM.plain.add(chS, mx(W0, px, 0, pz, 0, ry, 0), Ck.rattan); }
  }
  return { pos: [SQ, 0, SQ], door: wp(fr[1], 5, 0, 0), tables: T.map(([x, z]) => [x, .74 + L.CURB, z]) };
}

// ── church in the distance: brick tower with a copper spire, nave to the north────────────────────────────────────────────────────
function church() {
  const cx = -90, cz = -80, s = 7.6, H = 31, bc = brickC('#8a3a2c'), h = s / 2;
  box(B.brick, W0, cx - h, cx + h, 0, H, cz - h, cz + h, bc, .05);
  for (const y of [1.0, 12, 21.5]) box(B.plain, W0, cx - h - .12, cx + h + .12, y - .22, y, cz - h - .12, cz + h + .12, Ck.stone, .02);
  box(B.plain, W0, cx - h - .3, cx + h + .3, H - .1, H + .4, cz - h - .3, cz + h + .3, Ck.stone, .03);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2, F = frame(cx + Math.sin(a) * h, cz + Math.cos(a) * h, Math.sin(a), Math.cos(a));
    for (const dx of [-1.3, 1.3]) { box(B.back, F, dx - .5, dx + .5, 24, 28.6, -.1, .02, Ck.back); box(B.plain, F, dx - .65, dx + .65, 23.75, 24, -.05, .15, Ck.stone);
      B.plain.add(new THREE.CircleGeometry(.5, 16, 0, PI), mx(F, dx, 28.6, .02), Ck.back); }
    B.plain.add(new THREE.CircleGeometry(1.45, 40), mx(F, 0, 18.2, .03), Ck.stone); B.clock.add(new THREE.CircleGeometry(1.25, 40), mx(F, 0, 18.2, .05));
    win(F, -.5, 5.5, 1.0, 3.4, {}); }
  const r = h / Math.cos(PI / 8) * .97;
  B.copper.add(new THREE.ConeGeometry(r, 23, 8, 1), mx(W0, cx, H + .4 + 11.5, cz, 0, PI / 8, 0));
  B.gold.add(new THREE.SphereGeometry(.35, 16, 12), mx(W0, cx, H + 23.6, cz)); B.gold.add(new THREE.BoxGeometry(.12, 1.6, .12), mx(W0, cx, H + 24.6, cz)); B.gold.add(new THREE.BoxGeometry(.9, .12, .12), mx(W0, cx, H + 24.9, cz));
  const x0 = cx - 6.5, x1 = cx + 6.5, z0 = cz - h - 26, z1 = cz - h + .5;
  block(x0, x1, z0, z1, 12, { bc, rbk: B.slate, roofC: C(PAL.roofSlate), alongX: false, tp: 1.15, ov: .4 });
  for (const [F, n] of [[frame(x0, z0, -1, 0), 0], [frame(x1, z1, 1, 0), 1]]) for (let i = 0; i < 5; i++) win(F, 2.6 + i * 4.7, 3.0, 1.5, 6.0, {});
  rect(B.grass, -110, -78, -110, -78, .03, Ck.lawn);
  for (const [x, z] of [[-104, -86], [-80, -96], [-103, -104], [-80, -106]]) tree(x, z, { det: 1, s: 1.1, few: 1 });
  return { pos: [cx, 0, cz], top: [cx, H + 25.4, cz] };
}

// ── outer ring behind the blocks: simple terraced houses around square blocks with a yard and trees───────────────────────
function simpleRun(a, b, n, D, R) {
  const t = [n[1], -n[0]], sa = a[0] * t[0] + a[1] * t[1], sb = b[0] * t[0] + b[1] * t[1], [p0, len] = sa < sb ? [a, sb - sa] : [b, sa - sb];
  if (len < 4.5) return; const F = frame(p0[0], p0[1], n[0], n[1]); let x = 0;
  for (const w of widths(len, R, 5, 7.5)) {
    const Fh = sub(F, x), nF = R() < .45 ? 3 : 2, H = nF * 2.9 + .4, c = randCfg(R), gf = R() < .3;
    box(B.brick, Fh, 0, w, 0, H, -D, 0, c.bc);
    if (gf) { const rs = w / 2 * 1.1; roofZ(c.rbk, Fh, 0, w, H, rs, .25, -D - .25, c.roofC, 0, true); triZ(B.brick, Fh, 0, w, H, rs, -.25, 0, c.bc); triZ(B.brick, Fh, 0, w, H, rs, -D, -D + .25, c.bc); }
    else { const rs = D / 2 * .8; roofX(c.rbk, Fh, 0, -D, H, rs, 0, w, c.roofC, .3, 0, true); triX(B.brick, Fh, 0, -D, H, rs, 0, .25, c.bc); triX(B.brick, Fh, 0, -D, H, rs, w - .25, w, c.bc); }
    const nw = Math.max(1, Math.floor(w / 2.2)), Fb = sub(Fh, w, -D, 1);
    for (let f = 0; f < nF; f++) for (let i = 0; i < nw; i++) { const xx = w * (i + .5) / nw - .5, y = .9 + f * 2.9; flatWin(Fh, xx, y, 1.0, 1.45); flatWin(Fb, xx, y, 1.0, 1.45); }
    x += w;
  }
}
function outerRing() {
  const IV = [[-150, -118], [-110, -78], [-70, -40], [-32, -12], [12, 32], [40, 70], [78, 110], [118, 150]];
  for (const [xa, xb] of IV) for (const [za, zb] of IV) {
    if (Math.max(-xa, xb) <= 70 && Math.max(-za, zb) <= 70) continue;          // inner blocks
    if (xa === -110 && za === -110) continue;                                    // church
    const R = M.rng(1000 + (xa + 200) * 7 + (za + 200) * 13), D = Math.min(9, Math.min(xb - xa, zb - za) / 2 - 1.5);
    simpleRun([xa, za], [xb, za], [0, -1], D, R); simpleRun([xa, zb], [xb, zb], [0, 1], D, R);
    simpleRun([xa, za + D], [xa, zb - D], [-1, 0], D, R); simpleRun([xb, za + D], [xb, zb - D], [1, 0], D, R);
    rect(B.grass, xa + D, xb - D, za + D, zb - D, .03, Ck.lawn);
    const iw = xb - xa - 2 * D - 4, id = zb - za - 2 * D - 4, nt = iw > 3 && id > 3 ? 1 + Math.min(2, Math.floor(iw * id / 160)) : 0;
    for (let i = 0; i < nt; i++) tree(xa + D + 2 + R() * iw, za + D + 2 + R() * id, { det: 1, s: .8 + R() * .3, few: 1 });
  }
  // ground of the ring (streets) and the fields outside the town; inside, the film's crossroads surface covers it
  for (const [x0, x1, z0, z1] of [[-160, 160, -160, -72], [-160, 160, 72, 160], [-160, -72, -72, 72], [72, 160, -72, 72]]) rect(B.grass, x0, x1, z0, z1, -.03, Ck.road);
  rect(B.grass, -1500, 1500, -1500, 1500, -.08, Ck.field);
}

// ── block interior: lawn under the block, corner fill, cells = building or small yard with a tree───────────────────────────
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

// ── materials and textures──────────────────────────────────────────────────────────────────────────────────────
function signTex(k) {
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#f0e3c0'; g.fillRect(0, 0, w, w); g.strokeStyle = '#22392c'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, w - 16); g.lineCap = g.lineJoin = 'round';
    if (k === 0) {            // bread
      g.fillStyle = '#b8742e'; g.strokeStyle = '#5a3414'; g.lineWidth = 8; g.beginPath(); g.ellipse(128, 140, 88, 52, 0, 0, 2 * PI); g.fill(); g.stroke();
      g.strokeStyle = '#ecc27a'; g.lineWidth = 9; for (const x of [-40, 0, 40]) { g.beginPath(); g.moveTo(128 + x - 14, 116); g.lineTo(128 + x + 14, 164); g.stroke(); }
    } else if (k === 1) {     // bicycle
      g.strokeStyle = '#1e2a33'; g.lineWidth = 9; for (const x of [72, 184]) { g.beginPath(); g.arc(x, 160, 42, 0, 2 * PI); g.stroke(); }
      g.strokeStyle = '#b32a22'; g.beginPath(); g.moveTo(72, 160); g.lineTo(122, 160); g.lineTo(104, 98); g.closePath(); g.moveTo(104, 98); g.lineTo(168, 104); g.lineTo(122, 160);
      g.moveTo(168, 104); g.lineTo(184, 160); g.moveTo(168, 104); g.lineTo(162, 82); g.lineTo(186, 80); g.stroke();
      g.strokeStyle = '#1e2a33'; g.beginPath(); g.moveTo(90, 92); g.lineTo(118, 92); g.stroke();
    } else {                  // cup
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
    g.fillStyle = '#d9b45a'; g.beginPath(); g.arc(c, c, 128, 0, 2 * PI); g.fill(); g.fillStyle = '#1d2b4f'; g.beginPath(); g.arc(c, c, 112, 0, 2 * PI); g.fill();
    g.strokeStyle = g.fillStyle = '#e8c870'; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; g.lineWidth = i % 3 ? 6 : 11; g.beginPath(); g.moveTo(c + Math.sin(a) * 90, c - Math.cos(a) * 90); g.lineTo(c + Math.sin(a) * 106, c - Math.cos(a) * 106); g.stroke(); }
    const hand = (a, l, wd) => { g.lineWidth = wd; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l); g.stroke(); };
    hand(10.17 / 12 * 2 * PI, 58, 11); hand(2 / 12 * 2 * PI, 86, 7); g.beginPath(); g.arc(c, c, 9, 0, 2 * PI); g.fill(); });
}
function makeMats(ctx) {
  // brick: R = brick tone, G = mortar tone, B = mortar mask (shader: brick × house colour, mortar light grey-beige without the house colour); 18 courses of 7.3 cm, brick 22 cm
  const brickT = M.bake(512, (u, v) => { const r = Math.floor(v * 18), fv = v * 18 - r, bu = u * 6 + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, h = M.hash2(bi % 6, r), h2 = M.hash2(bi % 6 + 17, r * 3 + 5);
    const mo = fv < .19 || fu < .055, t = (.8 + h * .17) * (h2 > .9 ? .8 : 1); return [t, .8 + h2 * .2, mo ? 1 : 0, mo ? .15 : .62 + h * .06, .85]; }, { strength: 1.6 });
  const tileT = M.bake(256, (u, v) => { const r = Math.floor(v * 3), fv = v * 3 - r, bu = u * 4, bi = Math.floor(bu), fu = bu - bi, h = M.hash2(bi % 4, r + 7);
    const wave = .5 + .5 * Math.sin(fu * 2 * PI), lap = M.sst(0, .2, fv), t = (.84 + h * .12) * (.8 + .2 * lap) * (.93 + .07 * wave); return [t, t * .98, t * .96, wave * .35 + lap * .5, .7]; }, { strength: 2.0 });
  const slateT = M.bake(256, (u, v) => { const r = Math.floor(v * 5), fv = v * 5 - r, bu = u * 4 + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, h = M.hash2(bi % 4, r + 3);
    const edge = fu < .03 || fv < .08, t = (.86 + h * .14) * (edge ? .72 : 1) * (.9 + .1 * M.sst(0, .3, fv)); return [t, t, t * 1.02, edge ? .3 : .6 + fv * .1, .55]; }, { strength: 1.6 });
  const std = o => new THREE.MeshStandardMaterial(o);
  const brickMat = std({ map: brickT.map, normalMap: brickT.normalMap, vertexColors: true, roughness: .86, envMapIntensity: .55, normalScale: new THREE.Vector2(.8, .8) });
  brickMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader
    .replace('#include <map_fragment>', 'vec4 bTx = texture2D( map, vMapUv ); diffuseColor.rgb *= bTx.r;')
    .replace('#include <color_fragment>', 'diffuseColor.rgb = mix( diffuseColor.rgb * vColor, vec3( .66, .63, .57 ) * bTx.g, bTx.b );'); };
  const awT = ['#c8352b', '#2f7a4a', '#2b5aa8'].map(c => canvasTex(64, 8, (g, w, h) => { g.fillStyle = '#f3eee3'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, w / 2, h); }, { repeat: true }));
  B = {
    brick: new Bk(brickMat, 1.32),
    plaster: new Bk(std({ vertexColors: true, roughness: .88, envMapIntensity: .5 })),
    tile: new Bk(std({ map: tileT.map, normalMap: tileT.normalMap, vertexColors: true, roughness: .7, envMapIntensity: .6 })),
    slate: new Bk(std({ map: slateT.map, normalMap: slateT.normalMap, vertexColors: true, roughness: .62, envMapIntensity: .45 })),
    plain: new Bk(std({ vertexColors: true, roughness: .55, envMapIntensity: .7 })),
    back: new Bk(std({ vertexColors: true, roughness: .9, envMapIntensity: .3 }), 0, false),
    glass: new Bk(M.glass(ctx), 0, false),
    paint: new Bk(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .38, clearcoat: .7, clearcoatRoughness: .15, envMapIntensity: 1 })),
    aw: awT.map(map => new Bk(std({ map, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .5 }))),
    sign: [0, 1, 2].map(k => new Bk(std({ map: signTex(k), roughness: .6 }), 0, false)),
    clock: new Bk(std({ map: clockTex(), roughness: .4, metalness: .2 }), 0, false),
    iron: new Bk(M.iron(.45)),
    lampG: new Bk(std({ color: C('#f1ead2'), roughness: .25, emissive: C('#3a3428') }), 0, false),
    crown: new Bk(std({ vertexColors: true, roughness: .92, envMapIntensity: .5 })),
    bark: new Bk(M.matte('#5a4a3c', .9)),
    grass: new Bk(std({ vertexColors: true, roughness: .95, envMapIntensity: .4 }), 0, false),
    copper: new Bk(std({ color: C(PAL.copper), roughness: .5, metalness: .25, envMapIntensity: 1 })),
    gold: new Bk(M.brass(.25)),
  };
  BM = { crown: new Bk(B.crown.mat), bark: new Bk(B.bark.mat), iron: new Bk(B.iron.mat), lampG: new Bk(B.lampG.mat, 0, false), plain: new Bk(B.plain.mat) };
  Ck = { frame: C(PAL.frame), stone: C('#a8a39a'), back: C('#1b222b'), back2: C('#262c35'), shopIn: C('#5b4636'), cafeIn: C('#7a5a40'), flat: C('#6b6a66'), hoist: C('#2c3b30'),
    signF: C('#22392c'), plasterC: C('#efe6d2'), plasterW: C('#f5f2ea'), alu: C('#3d434b'), tower: C(PAL.tower), marble: C('#e9e5dc'), rattan: C('#b98a52'), lawn: C('#5f9a3c'), road: C('#6f6e69'), field: C('#6d8f48'),
    leafT: C('#6fa04a'), leafB: C('#3d6a34'), doors: [C(PAL.door), C('#2a4f86'), C('#24302b'), C('#6b2226')], shopF: [C('#22392c'), C('#253a63'), C('#5e1f22'), C('#24272c')] };
}

// ── build ────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, opts = {}) {
  makeMats(ctx);
  const group = new THREE.Group(); group.name = 'town';
  // street trees and lamps (first, so the hanging signs avoid them)
  const TREES = [], LAMPS = [];
  for (const sg of [-1, 1]) for (const sd of [-1, 1]) {
    for (let a = 31; a <= 67; a += 12) { TREES.push([sg * a, sd * 7.3, 0, -sd]); TREES.push([sd * 7.3, sg * a, 1, -sd]); }
    for (let a = 37; a <= 61; a += 12) { LAMPS.push([sg * a, sd * 7.3]); LAMPS.push([sd * 7.3, sg * a]); }
  }
  const clear = (x, z) => TREES.every(t => Math.hypot(t[0] - x, t[1] - z) > 1.9) && LAMPS.every(l => Math.hypot(l[0] - x, l[1] - z) > 1.2);
  for (const [x, z, ax, s] of TREES) { const [bk, y] = walkAt(x, z); tree(x, z, ax ? { kx: .65, dx: s * .9, bk, y } : { kz: .65, dz: s * .9, bk, y }); }
  for (const [x, z] of LAMPS) lamp(x, z, ...walkAt(x, z));
  // four L-shaped blocks (NE, NW, SW, SE)
  [[1, -1], [-1, -1], [-1, 1], [1, 1]].forEach(([sx, zParam], qi) => {
    const P = (u, w) => [sx * u, zParam * w], R = M.rng(101 + qi * 37), isCafe = sx > 0 && zParam > 0, isHall = sx < 0 && zParam > 0, e = isCafe ? SQ - 10 : SQ;
    if (!isHall) facadeRun(P(SQ, ARM), P(SQ, e), [-sx, 0], { seed: 11 + qi, D: DQ, shop: .85, corners: [P(SQ, ARM)], clear });
    facadeRun(P(ARM, SQ), P(e, SQ), [0, -zParam], { seed: 23 + qi, D: DQ, shop: .85, corners: [P(ARM, SQ)], clear });
    facadeRun(P(SQ + DQ, ARM), P(AL, ARM), [0, -zParam], { seed: 37 + qi, shop: .45, street: 1, corners: [P(AL, ARM)], clear });
    facadeRun(P(ARM, SQ + DQ), P(ARM, AL), [-sx, 0], { seed: 53 + qi, shop: .45, street: 1, corners: [P(ARM, AL)], clear });
    fillBlock(sx, zParam, R, isCafe);
    // square corners: lime trees and a lamp (NE: room left free for a parked vehicle; SE: cafe tables; SW: clear view of the town hall)
    const T = isCafe ? [[11.5, 22], [22, 11.5]] : isHall ? [[11.5, 22], [18, 22.5]] : [[22, 22], [11.5, 22], [22, 11.5]];
    T.forEach(([u, w], i) => { const [bk, y] = walkAt(sx * u, zParam * w); tree(sx * u, zParam * w, { seed: 500 + qi * 10 + i, bk, y }); });
    if (!(sx > 0 && zParam < 0)) lamp(sx * 14, zParam * 14, ...walkAt(sx * 14, zParam * 14));
  });
  const anchors = { townHall: townHall(), cafe: cafe(), church: church() };
  if (opts.outer !== false) outerRing();
  for (const k in B) for (const b of [].concat(B[k])) { const m = b.mesh(); if (m) { m.name = 'town_' + k; group.add(m); } }
  // sidewalk items within reach (|x| < 40 and |z| < 40): foot y = L.CURB · curbs (1 = raised sidewalk, 0 = level square flush with the road)
  const walk = new THREE.Group(); walk.name = 'townWalk'; group.add(walk);
  for (const k in BM) { const m = BM[k].mesh(); if (m) { m.name = 'townWalk_' + k; walk.add(m); } }
  const set = (st = {}) => { const c = Math.min(1, Math.max(0, st.curbs ?? 1)); walk.position.y = L.CURB * c; walk.updateMatrixWorld(true); };
  set({ curbs: 1 }); ctx.scene.add(group);
  return { group, walk, set, anchors };
}

// demo: ?m=sets/town (4 views: from above, town hall, from the east street, high oblique); a plain grey plane stands in for the streets
export async function demo(ctx) {
  ctx.setState('hillrace', false, true);
  const sky = await (await import('../world/sky_simple.js')).build(ctx); sky.set('summer'); sky.bake('hillrace'); ctx.setState('hillrace', false, true);
  ctx.scene.add(new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .38));
  const g = new THREE.Mesh(new THREE.PlaneGeometry(144, 144), new THREE.MeshStandardMaterial({ color: C('#8a8a86'), roughness: .9 })); g.rotation.x = -PI / 2; g.receiveShadow = true; ctx.scene.add(g);
  await build(ctx);
  const V = [[[0, 75, 18], [0, 0, 0], 55], [[12, 1.6, -12], [-25, 6, 14], 62], [[40, 1.7, 3], [0, 4, 0], 60], [[35, 30, 35], [0, 0, 0], 50]];
  const go = t => { const v = V[Math.max(0, Math.min(3, Math.floor(t + 1e-4)))]; ctx.setCam(...v); };
  go(0); return { dur: 4, update: go };
}
