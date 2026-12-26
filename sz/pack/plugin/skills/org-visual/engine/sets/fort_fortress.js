// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_fortress.js: FORTRESS EXTERIOR of the fort cluster: a stone fortress on a rock above a green valley (curtain walls with battlements, 4 round corner towers with slate cones and pennants,
// a gatehouse with a half-raised portcullis and a drawbridge on chains, a keep with a long banner, a half-timbered barracks, a well with a windlass, the way DOWN (steps into the rock) at the foot of the keep,
// the hill with grass, bushes, boulders and a dirt road winding down, far valley with fields, forests and blue mountains). Every block is real geometry (sets/fort_stone.js), the roofs are rows of slates.
// Units: metres, Y up. Local origin = centre of the courtyard at paving level (y = 0); +Z = south (gate, drawbridge, road), +X = east. Walls 34 x 34 m (wall axis at x, z = +-17).
// build(ctx, { origin = [0, 0, 0], sky = 'cumulus_day', grass = 56000 }) -> { group, origin, spots, cams, stateOf, view(name), shadowAt(), groundY(x, z), lantern, sky, banner, land, update(t) }.
//   The set adds itself to ctx.scene, loads the sky (world/skies.js preset, fallback world/sky_simple.js), bakes the sky light for its three states and leaves the state on fort_day. No o.rot
//   (the states' suns are chosen for this orientation). spots = { name: { pos: Vector3 (WORLD), yaw } } (guards on the walls, at the gate, in the courtyard, at the way down, on the keep).
//   cams (WORLD [x, y, z, tx, ty, tz, fov]): wide (whole fortress from the south-east), gate (gate from the road), yard (courtyard in backlight), stairsDown (the way down).
//   view(name) = camera + its light state (stateOf) + focal plane. groundY(x, z) = height of the hill (WORLD).
// Light states: fort_day (courtyard, sun from the north-east), fort_day_front (low south-west sun: side light outside, backlight and a sun beam through the gate in the courtyard),
//   fort_day_side (more side-on: towers with a lit and a shaded wall). Post: haze low in the valley (POST_HILLDAY). Sky: world/skies.js 'cumulus_day'.
// Demo: ?m=sets/fort_fortress (4 views: wide, gate, yard, stairsDown; &view=<name> pins one).
// Example: const f = await build(ctx); f.view('wide'); f.update(t);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as util from '../core/util.js';
import * as L from '../core/layout.js';
import { PAL, SUNS, originOf, camAt } from './fort_layout.js';
import { Blocks, wall, vault, ring, basis, pick, mats as stoneMats, C, STONE, FLOOR, LEDGE } from './fort_stone.js';
import { beam } from './fort_light.js';
import { wallLantern } from '../props/lantern.js';

const V3 = THREE.Vector3, PI = Math.PI, { sst, lerp, fbm, vnoise, clamp } = util, UP = new V3(0, 1, 0), v3 = (x, y, z) => new V3(x, y, z);
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// ── dimensions (m) ──────────────────────────────────────────────────────────
export const F = {
  half: 17, wt: 2.4, walk: 5.6, par: .95, mer: .85, base: -2.6, course: .62,
  tow: { R: 3.0, h: 10.4, roofR: 3.6, roofH: 7.4 },
  keep: { x0: -4, x1: 4, z0: -16.6, z1: -8.6, h: 20.5, pl: .35, plH: 2.3 },
  gate: { hw: 1.55, ys: 2.5, half: 2.35, tx1: 6.35, z0: 15.0, z1: 19.6, th: 9.6, mz0: 15.6, mz1: 18.8, mh: 7.4 },
  portal: { x0: 4.35, x1: 5.05, zc: -9.9, w: 3.2, h: 2.75, doorW: 1.5, doorH: 2.05, tread: .30, riser: .18 },
  barracks: { x0: -15.7, x1: -10.5, z0: -9, z1: 9, eave: 3.0, ridge: 5.5 },
  well: { x: -2, z: 5.5 },
};
const DAY_STATES = ['fort_day', 'fort_day_front', 'fort_day_side'];
const ROAD = [[0, 24.3], [-.5, 27.5], [-1.6, 31], [.5, 34.2], [6, 36.4], [12.5, 37.2], [20, 36.6], [26.5, 33.5], [31.5, 28], [35, 21], [37, 13]];   // road axis (x, z) from the end of the bridge down: a bend below the gate, then around the eastern slope
const MEAN = STONE.reduce((a, c) => a.add(c), new THREE.Color(0, 0, 0)).multiplyScalar(1 / STONE.length), ST = STONE.map(c => c.clone().lerp(MEAN, .3).lerp(C('#e3c88e'), .36));   // stone from the palette: less spread between the blocks, a little warmer
const QUOIN = ['#ddd4c1', '#e2dacb', '#d8cdb6'].map(C), SLATE = ['#5e6f8a', '#67799a', '#55657f', '#72839c', '#4f5f7a', '#62748c'].map(C);
const FL = FLOOR.map(c => c.clone().lerp(C('#d2b98a'), .14));                                           // paving a little warmer
const WOOD = [PAL.wood, '#7f5b3b', '#946a49', '#876040'].map(C), WOODD = [PAL.woodDark, '#654630'].map(C), PLASTER = ['#dcd2bc', '#d5c9b1'].map(C);
const OPT = { course: F.course, len: [.85, 1.5], depth: .5, gap: .036, jit: .018, r: .045 };

// ── collector of simple shapes with vertex colour (wood, iron, rope) ──────────────────────────────────────────
class Prims {
  constructor() { this.parts = []; }
  add(g, col, M) { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = new Float32Array(n * 3), k = typeof col === 'string' ? C(col) : col;
    for (let i = 0; i < n; i++) { c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a);
    g.clearGroups(); if (M) g.applyMatrix4(M); this.parts.push(g); return this; }
  box(sx, sy, zParam, x, y, z, col) { return this.add(new THREE.BoxGeometry(sx, sy, zParam), col, T(x, y, z)); }
  mesh(mat, name) { const m = new THREE.Mesh(mergeGeometries(this.parts, false), mat); m.castShadow = m.receiveShadow = true; m.name = name; this.parts.length = 0; return m; }
}

// ── masonry ──────────────────────────────────────────────────────────────────
// vertical face of blocks between points a -> b (in the plane of the face), normal N outward, height y0..y1; hole = { a: [x, z], b: [x, z], y0, y1 } leaves an opening
function face(B, ax, az, bx, bz, N, y0, y1, o = {}) {
  const U = new V3().crossVectors(UP, N), A = v3(ax, y0, az), Bp = v3(bx, y0, bz), O = Bp.clone().sub(A).dot(U) > 0 ? A : Bp, Lu = A.distanceTo(Bp), { hole, ...rest } = o; let cut = null;
  if (hole) { const u0 = v3(hole.a[0], y0, hole.a[1]).sub(O).dot(U), u1 = v3(hole.b[0], y0, hole.b[1]).sub(O).dot(U), ua = Math.min(u0, u1), ub = Math.max(u0, u1);
    cut = (v0, v1) => { const y = y0 + (v0 + v1) / 2; return y > hole.y0 && y < hole.y1 ? [[0, ua], [ub, Lu]] : [[0, Lu]]; }; }
  wall(B, { O, V: UP, N, Lu, Lv: y1 - y0, cols: ST, ...OPT, ...rest, cut });
}
// quoins (alternately long and short side) 4 cm in front of the face: corner (cx, cz), sx / zParam = +-1 outward direction
function quoins(B, cx, cz, sx, zParam, y0, y1, { long = 1.15, short = .64, proud = .04, course = F.course } = {}) {
  const rows = Math.max(1, Math.round((y1 - y0) / course)), h = (y1 - y0) / rows;
  for (let i = 0; i < rows; i++) { const a = i % 2 ? long : short, b = i % 2 ? short : long;
    B.box(T(cx + sx * (proud - a / 2), y0 + (i + .5) * h, cz + zParam * (proud - b / 2)), a, h - .03, b, pick(QUOIN, B.rnd), .05); }
}
// prism of blocks (square tower, keep): 4 faces + quoins; o.S / o.N / o.E / o.W = options of a face (false = leave out)
function prism(B, x0, x1, z0, z1, y0, y1, o = {}) {
  const q = o.quoin === false ? 0 : .6, c = o.course ? { course: o.course } : {};
  if (o.S !== false) face(B, x0 + q, z1, x1 - q, z1, v3(0, 0, 1), y0, y1, { ...c, ...o.S }); if (o.N !== false) face(B, x0 + q, z0, x1 - q, z0, v3(0, 0, -1), y0, y1, { ...c, ...o.N });
  if (o.E !== false) face(B, x1, z0 + q, x1, z1 - q, v3(1, 0, 0), y0, y1, { ...c, ...o.E }); if (o.W !== false) face(B, x0, z0 + q, x0, z1 - q, v3(-1, 0, 0), y0, y1, { ...c, ...o.W });
  if (q) for (const [sx, zParam] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) quoins(B, sx > 0 ? x1 : x0, zParam > 0 ? z1 : z0, sx, zParam, y0, y1, c);
}
// merlons of a battlement along a -> b (axis of the parapet), bottom y
function merlons(B, ax, az, bx, bz, y, { pitch = 2.1, k = .56, h = F.mer, t = .52 } = {}) {
  const A = v3(ax, y + h / 2, az), D = v3(bx - ax, 0, bz - az), Lt = D.length(), n = Math.max(1, Math.round(Lt / pitch)), p = Lt / n; D.normalize(); const N = v3(-D.z, 0, D.x);
  for (let i = 0; i < n; i++) B.box(basis(D, UP, N, A.clone().addScaledVector(D, (i + .5) * p)), p * k, h, t, pick(ST, B.rnd), .05);
}
// battlement of a square tower: 4 corner merlons + merlons along the sides
function battlement(B, x0, x1, z0, z1, y, pitch = 1.6, c = .9) {
  for (const x of [x0 + c / 2, x1 - c / 2]) for (const z of [z0 + c / 2, z1 - c / 2]) B.box(T(x, y + F.mer / 2, z), c, F.mer, c, pick(ST, B.rnd), .05);
  const g = c + .5, o = { pitch, k: .62 };
  merlons(B, x0 + g, z1 - .26, x1 - g, z1 - .26, y, o); merlons(B, x0 + g, z0 + .26, x1 - g, z0 + .26, y, o); merlons(B, x1 - .26, z0 + g, x1 - .26, z1 - g, y, o); merlons(B, x0 + .26, z0 + g, x0 + .26, z1 - g, y, o);
}
// round masonry: courses of blocks around the circumference with a bond (straight blocks touch on the outer face), centre (cx, cz), face radius R
function roundCourses(B, cx, cz, R, y0, y1, { n = 14, depth = .5, gap = .036, cols = ST, r = .045, course = F.course, fill = 1 } = {}) {
  const rows = Math.max(1, Math.round((y1 - y0) / course)), h = (y1 - y0) / rows;
  for (let i = 0; i < rows; i++) { const w = []; let s = 0, a = (i % 2) * PI / n + B.rnd() * .25; for (let k = 0; k < n; k++) { w.push(.75 + B.rnd() * .5); s += w[k]; }
    for (let k = 0; k < n; k++) { const da = w[k] / s * 2 * PI, am = a + da / 2, N = v3(Math.cos(am), 0, Math.sin(am)), U = v3(Math.sin(am), 0, -Math.cos(am)), Ra = R + (B.rnd() - .5) * .03;
      B.box(basis(U, UP, N, v3(cx, y0 + (i + .5) * h, cz).addScaledVector(N, Ra - depth / 2)), 2 * Ra * Math.tan(da / 2) * fill - gap, h - gap, depth, pick(cols, B.rnd), r); a += da; } }
}
// narrow window (arrow slit): dark filling + stone surround in front of the face; p = centre on the face, N = normal
function slit(B, P, p, N, w = .42, h = 1.25) {
  const U = new V3().crossVectors(UP, N), M = (du, dy, dn) => basis(U, UP, N, p.clone().addScaledVector(U, du).addScaledVector(N, dn).setY(p.y + dy));
  P.add(new THREE.BoxGeometry(w, h, .1), '#14161d', M(0, 0, .0));
  B.box(M(0, -h / 2 - .09, .03), w + .5, .18, .22, LEDGE[0], .03); B.box(M(0, h / 2 + .11, .03), w + .5, .22, .22, LEDGE[1], .03);
  for (const s of [-1, 1]) B.box(M(s * (w / 2 + .1), 0, .02), .2, h, .2, pick(QUOIN, B.rnd), .03);
}

// ── slates: rows of slates on a surface P(u, v) (v = 0 eaves, 1 ridge); the lower edge of each slate is lifted over the row below ───────────────────────
function slateGeo(P, rows, colsOf, { lip = .05, seed = 1, closed = false } = {}) {
  const rnd = util.rng(seed), pos = [], nor = [], col = [], n = new V3(), e1 = new V3(), e2 = new V3(), m = new V3(), dn = new V3();
  const quad = (a, b, c, d, k, ref) => { n.crossVectors(e1.subVectors(b, a), e2.subVectors(d, a)); if (n.lengthSq() < 1e-12) n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)); n.normalize(); const fl = n.dot(ref) < 0; if (fl) n.negate();
    for (const p of fl ? [a, d, c, a, c, b] : [a, b, c, a, c, d]) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(k.r, k.g, k.b); } };
  for (let j = 0; j < rows; j++) { const k = colsOf(j), off = (j % 2) * .5 + rnd() * .3, v0 = j / rows, v1 = Math.min(1, (j + 1.12) / rows);
    for (let i = closed ? 0 : -1; i < k; i++) { let u0 = (i + off) / k, u1 = (i + 1 + off) / k; if (!closed) { u0 = clamp(u0); u1 = clamp(u1); if (u1 - u0 < 1e-5) continue; }
      const a0 = P(u0, v0), b0 = P(u1, v0), c = P(u1, v1), d = P(u0, v1); m.crossVectors(e1.subVectors(b0, a0), e2.subVectors(d, a0)).normalize(); if (m.y < 0) m.negate();
      const lz = lip * (.7 + rnd() * .6), a = a0.clone().addScaledVector(m, lz), b = b0.clone().addScaledVector(m, lz), kc = pick(SLATE, rnd).clone().multiplyScalar(.88 + rnd() * .24);
      quad(a, b, c, d, kc, UP); quad(a, b, b0, a0, kc.clone().multiplyScalar(.5), dn.subVectors(a0, d)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const coneRoof = (R, H, seed) => { const rows = 12, rad = v => R * ((1 - v) + .09 * Math.pow(1 - v, 6));
  return slateGeo((u, v) => v3(rad(v) * Math.cos(u * 2 * PI), H * v, rad(v) * Math.sin(u * 2 * PI)), rows, j => Math.max(5, Math.round(2 * PI * rad(j / rows) / .62)), { seed, closed: true }); };

// ── banners (generic heraldry: crimson field, darker middle panel, gold lines and a gold crown; no national colours) ──────────────────────────────────────────────────────────────────
function bannerTex() {
  return util.canvasTex(256, 768, (g, w, h) => { g.fillStyle = PAL.crimson; g.fillRect(0, 0, w, h); g.fillStyle = PAL.crimsonDark; g.fillRect(w * .3, 0, w * .4, h); g.fillStyle = PAL.gold; g.fillRect(w * .285, 0, w * .02, h); g.fillRect(w * .695, 0, w * .02, h);
    g.strokeStyle = PAL.gold; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
    const cx = w / 2, cy = 255; g.fillStyle = PAL.gold; g.strokeStyle = '#8a6a1c'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(cx - 62, cy + 40); g.lineTo(cx - 74, cy - 30); g.lineTo(cx - 36, cy + 4); g.lineTo(cx, cy - 54); g.lineTo(cx + 36, cy + 4); g.lineTo(cx + 74, cy - 30); g.lineTo(cx + 62, cy + 40); g.closePath(); g.fill(); g.stroke();
    g.fillRect(cx - 64, cy + 40, 128, 18); g.strokeRect(cx - 64, cy + 40, 128, 18);
    for (const [dx, dy] of [[-74, -30], [0, -54], [74, -30]]) { g.beginPath(); g.arc(cx + dx, cy + dy - 7, 10, 0, 7); g.fill(); g.stroke(); } });
}
// long banner on a wall (swallow tail at the bottom), gentle waving; origin = centre of the top edge
function makeBanner(w, h) {
  const g = new THREE.PlaneGeometry(w, h, 8, 24).translate(0, -h / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = -p.getY(i) / h; if (v > .86) p.setY(i, p.getY(i) + (v - .86) / .14 * w * .42 * (1 - Math.abs(p.getX(i)) / (w / 2))); }
  const base = p.array.slice(), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: bannerTex(), roughness: .9, metalness: 0, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.name = 'banner';
  return { mesh: m, update(t) { for (let i = 0; i < p.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], v = -y / h; p.setZ(i, (Math.sin(y * 1.5 + t * 1.5) * .07 + Math.sin(x * 3.1 + y * .8 - t * 2.2) * .03) * v); } p.needsUpdate = true; g.computeVertexNormals(); } };
}
// small triangular pennant on a pole; origin = point on the pole, flies toward +X
function makePennant(mat, ph) {
  const w = 1.55, h = .66, g = new THREE.PlaneGeometry(w, h, 12, 2).translate(w / 2, 0, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - .9 * p.getX(i) / w));
  const base = p.array.slice(), m = new THREE.Mesh(g, mat); m.castShadow = true; m.name = 'pennant';
  return { mesh: m, update(t) { for (let i = 0; i < p.count; i++) { const x = base[i * 3], k = x / w; p.setZ(i, Math.sin(x * 4.4 - t * 7 + ph) * .13 * k + Math.sin(x * 2.1 - t * 3.1 + ph * 2) * .06 * k); p.setY(i, base[i * 3 + 1] - .10 * k * k + Math.sin(t * 2.3 + ph) * .03 * k); }
    p.needsUpdate = true; g.computeVertexNormals(); } };
}
// chain of links between a -> b with a sag
function chain(P, a, b, sag, col) {
  const n = Math.round(a.distanceTo(b) / .15), at = t => { const p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); return p; }, q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = at(t), dir = at(t + .01).sub(p).normalize();
    P.add(new THREE.TorusGeometry(.06, .017, 6, 10).scale(1, 1.45, 1), col, new THREE.Matrix4().makeRotationFromQuaternion(q.setFromUnitVectors(UP, dir)).multiply(new THREE.Matrix4().makeRotationY(i % 2 ? PI / 2 : 0)).setPosition(p)); }
}

// noise for landscape surfaces in the shader (value noise + 4 octaves)
const GLN = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= .5; } return s; }`;
// ── HILL: height field with broken rock facets on steep places, grass on flatter ones and a dirt road along the south-east ridge ────────────
const sup = (x, z) => Math.sqrt(Math.sqrt(x * x * x * x + z * z * z * z));                          // 'square' radius (17 on the wall axis, 20.2 in the corner)
function makeLand(sm) {
  const N = 220, S = 121, cs = 2 * S / N, n1 = N + 1, rnd = util.rng(5521);
  const base = (x, z) => {
    const d = sup(x, z), a = fbm(x * .035 + 3.1, z * .035 + 7.7, 3) - .5, b = fbm(x * .11 + 11.3, z * .11 + 5.2, 3) - .5, sp = Math.max(Math.exp(-Math.pow((Math.atan2(x, z) - .45) / .70, 2)) * sst(4, 22, z), 1.12 * sst(16, 9, Math.abs(x - 3)) * sst(47, 39, z) * (z > 0 ? 1 : 0)), t = d - (24.4 + a * 3.5);
    let h = -.55 - .28 * sst(18.4, 23.5, d) + b * .3 * sst(19, 23, d);
    h -= 1.7 * sst(18.5, 19.7, z) * sst(24.2, 22.6, z) * sst(8.5, 5, Math.abs(x));                 // moat under the drawbridge
    if (t > 0) { const kS = 1 - .8 * sp, u = t / (8.5 + b * 5);                                     // cliff in two steps with a ledge, then a slope; milder on the ridge (sp)
      h -= (17 + a * 12) * kS * (.5 * sst(0, .42, u) + .5 * sst(.58, 1, u)) + Math.max(0, t - 5) * lerp(.68, .30 + .75 * sst(40, 80, t), Math.min(sp, 1)) * (1 + a * .5); }
    const vy = -62 + 12 * (fbm(x * .004 + 1.3, z * .004 + 8.1, 3) - .5), k = h - vy; return vy + .5 * (k + Math.sqrt(k * k + 9));   // soft valley floor
  };
  const cv = new THREE.CatmullRomCurve3(ROAD.map(([x, z]) => v3(x, 0, z))), RS = cv.getSpacedPoints(Math.round(cv.getLength() * 2)); let ry = RS.map(p => base(p.x, p.z));   // samples of the axis every 0.5 m
  for (let k = 0; k < 4; k++) ry = ry.map((_, i) => { let s = 0; for (let j = -8; j <= 8; j++) s += ry[clamp(i + j, 0, ry.length - 1)]; return s / 17; });
  ry = ry.map((y, i) => lerp(-.52, y, sst(0, 10, i))); for (let i = 1; i < ry.length; i++) ry[i] = Math.min(ry[i], ry[i - 1] - .02);
  const inRoad = (x, z) => z > 4 && z < 46 && x > -11 && x < 46;
  const road = (x, z) => { let b = 1e9, bi = 0; for (let i = 0; i < RS.length; i++) { const dx = x - RS[i].x, dz = z - RS[i].z, d = dx * dx + dz * dz; if (d < b) { b = d; bi = i; } } return [Math.sqrt(b), bi]; };
  const H = (x, z) => { let h = base(x, z); if (inRoad(x, z)) { const [d, i] = road(x, z); if (d < 8) h = lerp(h, ry[i], sst(7.5, 2.3, d) * (Math.abs(x) < 9 ? sst(22.6, 24.4, z) : 1)); } return h; };
  const A = () => new Float32Array(n1 * n1), X = A(), Y = A(), Z = A(), RW = A(), RD = A(), NX = A(), NY = A(), NZ = A(), CR = A(), CG = A(), CB = A();
  const g1 = C('#5f9539'), g2 = C('#7cab45'), g3 = C('#4c8232'), dirt = C('#b59768'), dirt2 = C('#9a7c52'), tc = new THREE.Color(), td = new THREE.Color();
  for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) { const q = j * n1 + i, ed = i === 0 || j === 0 || i === N || j === N, e = .8;
    const x = -S + i * cs + (ed ? 0 : (rnd() - .5) * cs * .6), z = -S + j * cs + (ed ? 0 : (rnd() - .5) * cs * .6), h = H(x, z);
    const gx = (H(x + e, z) - H(x - e, z)) / (2 * e), gz = (H(x, z + e) - H(x, z - e)) / (2 * e), il = 1 / Math.hypot(gx, 1, gz), rd = inRoad(x, z) ? road(x, z)[0] : 99;
    const rw = sst(.66, 1.1, Math.hypot(gx, gz) + (fbm(x * .21 + 9, z * .21 + 2, 2) - .45) * .55) * sst(20.5, 23, sup(x, z)) * sst(2.2, 4.5, rd);
    const big = Math.abs(fbm(x * .33 + 5, z * .33 + 1, 3) - .45) * 2, rid = 1 - Math.abs(vnoise(x * .55 + 1.7, z * .42 + 4.2) - .5) * 2;
    X[q] = x; Z[q] = z; Y[q] = h + rw * (big * .7 + Math.pow(rid, 2.5) * .45 + rnd() * .3 - .6) * 1.7; RW[q] = rw; RD[q] = rd; NX[q] = -gx * il; NY[q] = il; NZ[q] = -gz * il;
    const f = fbm(x * .07 + 2, z * .07 + 9, 3); tc.copy(g3).lerp(g1, sst(.3, .5, f)).lerp(g2, sst(.5, .72, f)).lerp(g3, rw * .7);
    CR[q] = tc.r; CG[q] = tc.g; CB[q] = tc.b; }
  const pos = [], nor = [], col = [], uv = [], aRd = [], aRk = [], ra = C(PAL.rock).lerp(C('#a89b8a'), .3), rb = C(PAL.rockDark).lerp(C('#8a7f72'), .35), rc = C(PAL.rockLight).lerp(C('#c4b8a6'), .3), n = new V3(), e1 = new V3(), e2 = new V3(), ins = q => Math.max(Math.abs(X[q]), Math.abs(Z[q])) < 15.5;
  const tri = (a, b, c) => { if (ins(a) && ins(b) && ins(c)) return;                                 // inside the walls there is paving
    const rock = (RW[a] + RW[b] + RW[c]) / 3 > .42;
    if (rock) { n.crossVectors(e1.set(X[b] - X[a], Y[b] - Y[a], Z[b] - Z[a]), e2.set(X[c] - X[a], Y[c] - Y[a], Z[c] - Z[a])).normalize(); const up = n.y * .5 + .5; tc.copy(rb).lerp(ra, sst(.15, .6, up + (rnd() - .5) * .5)).lerp(rc, sst(.62, .95, up) * .65); }
    for (const q of [a, b, c]) { pos.push(X[q], Y[q], Z[q]); uv.push(X[q] / 9, Z[q] / 9); aRd.push(RD[q]); aRk.push(rock ? 1 : 0); if (rock) { nor.push(n.x, n.y, n.z); col.push(tc.r, tc.g, tc.b); } else { nor.push(NX[q], NY[q], NZ[q]); col.push(CR[q], CG[q], CB[q]); } } };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1; if ((i + j) % 2) { tri(a, c, d); tri(a, d, b); } else { tri(a, c, b); tri(b, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aRoad', new THREE.Float32BufferAttribute(aRd, 1)); g.setAttribute('aRock', new THREE.Float32BufferAttribute(aRk, 1));
  // hill surface per pixel: patchy grass with sunlit spots, the road with an uneven edge,
  // a lighter worn middle, ruts, pebbles and grass tufts, rock with grain and moss (patterns in local space, so they stay the same when the set moves)
  const hm = new THREE.MeshStandardMaterial({ vertexColors: true, map: sm.paint, roughness: 1, metalness: 0 });
  hm.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRoad, aRock; varying float vRoad, vRock; varying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = aRoad; vRock = aRock; vWp = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRoad, vRock; varying vec3 vWp;\n' + GLN).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vWp.xz; float n1 = fb(p * .16 + 3.), n2 = fb(p * .9 + 11.), n3 = vn(p * 7.), n4 = vn(p * 23.);
        if (vRock > .5) { diffuseColor.rgb *= .82 + .32 * n2 + .1 * (n4 - .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .26, .07), smoothstep(.52, .7, n1) * .6); }
        else { vec3 g = diffuseColor.rgb * (.74 + .56 * n1); g = mix(g, g * vec3(1.3, 1.14, .6), smoothstep(.55, .8, n2) * .5); g *= .9 + .2 * n3;
          float d = vRoad + (n2 - .5) * 1.3 + (n3 - .5) * .5, road = smoothstep(2.25, 1.55, d);
          vec3 dirt = mix(vec3(.30, .19, .085), vec3(.47, .33, .16), fb(p * .55 + 5.)); dirt = mix(dirt, dirt * 1.3, smoothstep(1.3, .2, vRoad) * .6);
          dirt *= 1. - .24 * smoothstep(.22, 0., abs(vRoad - .62)); dirt *= .88 + .24 * n3; dirt = mix(dirt, dirt * .55, smoothstep(.8, .9, n4) * .7);
          road *= 1. - .85 * smoothstep(.6, .72, fb(p * 1.6 + 9.)) * smoothstep(.15, .9, vRoad);
          diffuseColor.rgb = mix(g, dirt, road); } }`); };
  const mesh = new THREE.Mesh(g, hm); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'hill';
  const bary = (p, q, r, x, z) => { const x1 = X[q] - X[p], z1 = Z[q] - Z[p], x2 = X[r] - X[p], z2 = Z[r] - Z[p], det = x1 * z2 - x2 * z1, px = x - X[p], pz = z - Z[p], u = (px * z2 - x2 * pz) / det, v = (x1 * pz - px * z1) / det;
    return u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6 ? Y[p] + u * (Y[q] - Y[p]) + v * (Y[r] - Y[p]) : null; };
  const gy = (x, z) => { const i0 = clamp(Math.floor((x + S) / cs), 0, N - 1), j0 = clamp(Math.floor((z + S) / cs), 0, N - 1);                    // height exactly on the mesh (grass, bushes, figures)
    for (let j = Math.max(0, j0 - 1); j <= Math.min(N - 1, j0 + 1); j++) for (let i = Math.max(0, i0 - 1); i <= Math.min(N - 1, i0 + 1); i++) { const a = j * n1 + i, b = a + 1, c = a + n1, d = c + 1;
      for (const [p, q, r] of (i + j) % 2 ? [[a, c, d], [a, d, b]] : [[a, c, b], [b, c, d]]) { const y = bary(p, q, r, x, z); if (y !== null) return y; } }
    return H(x, z); };
  const info = (x, z) => { const q = clamp(Math.round((z + S) / cs), 0, N) * n1 + clamp(Math.round((x + S) / cs), 0, N); return { rock: RW[q], road: RD[q], ny: NY[q] }; };
  const roadAt = m => { const i = clamp(Math.round(m * 2), 0, RS.length - 1); return [RS[i].x, gy(RS[i].x, RS[i].z), RS[i].z]; };   // point on the road axis m metres from the bridge
  return { mesh, gy, info, H, S, roadAt, RS };
}
// distance: valley, green hills and blue mountains (a ring from the edge of the hill to the horizon; post adds the haze)
function makeFar(land) {
  const rings = 36, segs = 144, pos = [], col = [], idx = [], gA = C('#6a9a46'), gB = C('#55813b'), gC = C('#3f6a3c'), mA = C('#35549a'), mB = C('#4f6fae'), t = new THREE.Color();
  for (let k = 0; k <= rings; k++) { const r = 104 * Math.pow(1.1, k); for (let s = 0; s < segs; s++) { const a = s / segs * 2 * PI, x = r * Math.cos(a), z = r * Math.sin(a);
    const hills = sst(170, 560, r) * fbm(x * .0028 + 4, z * .0028 + 2, 4) * 115, rid = 1 - Math.abs(2 * fbm(x * .0009 + 7, z * .0009 + 3, 4) - 1), km = sst(1000, 2000, r), mt = km * (40 + 175 * Math.pow(rid, 1.6));
    const y = (r < 180 ? land.H(x, z) : -62 + 12 * (fbm(x * .004 + 1.3, z * .004 + 8.1, 3) - .5)) + hills + mt - 2.2 * sst(190, 125, r);
    pos.push(x, y, z); t.copy(gB).lerp(gA, sst(.35, .6, fbm(x * .012 + 5, z * .012 + 1, 3))).lerp(gC, sst(250, 700, r) * .8).lerp(mA, sst(450, 1300, r) * .55).lerp(mB.clone().lerp(mA, sst(60, 190, mt)), sst(.2, .65, km)); col.push(t.r, t.g, t.b);
    if (k < rings) { const a0 = k * segs + s, a1 = k * segs + (s + 1) % segs, b0 = a0 + segs, b1 = a1 + segs; idx.push(a0, a1, b0, a1, b1, b0); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  fm.onBeforeCompile = sh => {   // far landscape per pixel: islands of forest with crown grain, field plots on the valley floor, grey rock ridges of the mountains (local space)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying float vNy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = transformed; vNy = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying float vNy;\n' + GLN).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vWp.xz; float r = length(p), f1 = fb(p * .0045 + 3.), f2 = fb(p * .021 + 9.), f3 = vn(p * .11), f4 = vn(p * .33); vec3 c = diffuseColor.rgb;
        float forest = smoothstep(.49, .58, f1) * smoothstep(1700., 800., r) * smoothstep(110., 170., r);
        c = mix(c, c * vec3(.46, .66, .42) * (.72 + .56 * f3) * (.84 + .32 * f4), forest * .92);
        vec2 q = vec2(p.x * .8 + p.y * .6, -p.x * .6 + p.y * .8) / vec2(58., 36.); q += .5 * vn(q * .7); vec2 ci = floor(q), fq = fract(q); float hh = h21(ci), h2 = h21(ci + 7.3);
        vec3 field = (hh < .33 ? vec3(.36, .42, .07) : (hh < .66 ? vec3(.13, .30, .05) : vec3(.46, .36, .13))) * (.8 + .4 * h2);
        field *= .82 + .18 * step(.5, fract(fq.y * (5. + 6. * h2)));   // rows on a field
        field = mix(field * .55, field, smoothstep(0., .07, fq.x) * smoothstep(1., .93, fq.x) * smoothstep(0., .09, fq.y) * smoothstep(1., .91, fq.y));
        c = mix(c, field, smoothstep(.95, .99, vNy) * (1. - forest) * smoothstep(200., 330., r) * smoothstep(1400., 850., r) * .85);
        c = mix(c, vec3(.20, .22, .28) * (.75 + .5 * f2), smoothstep(80., 140., vWp.y) * (.5 + .5 * smoothstep(.8, .55, vNy)) * .85);
        diffuseColor.rgb = c * (.88 + .24 * f2); }`); };
  const m = new THREE.Mesh(g, fm); m.receiveShadow = true; m.name = 'far'; return m;
}
// grass: instanced tufts of blades (dark foot, light tip, normals up = soft light like the ground), waving in the vertex shader from ctx.U.time
function makeGrass(ctx, land, count) {
  const rnd = util.rng(5531), pos = [], nor = [], col = [], c0 = C('#356323'), c1 = C('#57982f'), c2 = C('#8fc04e'), cl = [c0, c1, c1.clone().lerp(c2, .6), c2], lv = [0, .4, .75, 1];
  for (let b = 0; b < 4; b++) { const a = b / 4 * 2 * PI + rnd() * .9, ox = Math.cos(a), oz = Math.sin(a), tw = rnd() * 1.4 - .7, wx = -oz * Math.cos(tw) + ox * Math.sin(tw), wz = ox * Math.cos(tw) + oz * Math.sin(tw), hh = .55 + rnd() * .35, lean = .16 + rnd() * .24;
    const P = (v, s) => [ox * (.05 + lean * v * v) + wx * .085 * (1 - v * .8) * s, hh * v, oz * (.05 + lean * v * v) + wz * .085 * (1 - v * .8) * s], nn = v3(ox * .4, 1, oz * .4).normalize();
    const put = (p, k) => { pos.push(...p); nor.push(nn.x, nn.y, nn.z); col.push(cl[k].r, cl[k].g, cl[k].b); };
    for (let k = 0; k < 3; k++) { const A = P(lv[k], -1), B = P(lv[k], 1), Cq = P(lv[k + 1], 1), D = P(lv[k + 1], -1);
      if (k < 2) { put(A, k); put(B, k); put(Cq, k + 1); put(A, k); put(Cq, k + 1); put(D, k + 1); } else { put(A, k); put(B, k); put(P(1, 0), 3); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => { sh.uniforms.uTime = ctx.U.time;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float gk = position.y * position.y * 1.5; vec2 gp = instanceMatrix[3].xz;
        transformed.x += gk * .11 * sin(uTime * 1.7 + gp.x * .31 + gp.y * .23); transformed.z += gk * .07 * sin(uTime * 2.3 + gp.y * .37 - gp.x * .11);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };   // both sides of a blade are lit the same
  const im = new THREE.InstancedMesh(g, mat, count), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3(), p = new V3(), k = new THREE.Color(); let n = 0;
  for (let i = 0; i < count * 16 && n < count; i++) { const x = (rnd() * 2 - 1) * 78, z = -46 + rnd() * 128, d = sup(x, z);
    if (d < 18.6 || Math.hypot(Math.abs(x) - F.half, Math.abs(z) - F.half) < 3.7 || (Math.abs(x) < 6.6 && z > 15 && z < 20.2) || (Math.abs(x) < 2.1 && z > 18 && z < 25.4)) continue;
    const it = land.info(x, z), dens = (d < 34 || it.road < 15 ? 1 : lerp(.4, .08, sst(34, 78, d))) * (z < -22 ? .4 : 1);
    if (it.rock > .3 || it.road < 2.25 || it.ny < .62 || rnd() > dens) continue;
    const sc = (.55 + rnd() * .5) * (1 + 1.1 * sst(42, 78, d) * (it.road < 15 ? 0 : 1)); p.set(x, land.gy(x, z) - .03, z); q.setFromAxisAngle(UP, rnd() * 2 * PI); s.set(sc, sc * (.8 + rnd() * .6), sc);
    im.setMatrixAt(n, M.compose(p, q, s)); im.setColorAt(n, k.setRGB(.84 + rnd() * .32, .9 + rnd() * .2, .78 + rnd() * .3)); n++; }
  im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.receiveShadow = true; im.name = 'grass'; return im;
}
// bushes (clusters of low balls) and boulders (broken facets) on the slopes and by the road
function makeScatter(land) {
  const rnd = util.rng(5541), parts = [], lo = C('#2f5c24'), hi = C('#73a23e'), t = new THREE.Color(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3(), G = new THREE.Group();
  for (let i = 0; i < 9; i++) { const r = .26 + rnd() * .3, ig = new THREE.IcosahedronGeometry(r, 2), ip = ig.attributes.position; for (let j = 0; j < ip.count; j++) { const x = ip.getX(j), y = ip.getY(j), z = ip.getZ(j), k = 1 + .22 * (fbm(x * 9 + i, z * 9 + y * 7, 2) - .5) * 2; ip.setXYZ(j, x * k, y * k, z * k); } ig.computeVertexNormals();
    parts.push(ig.scale(1, .8 + rnd() * .3, 1).translate((rnd() - .5) * 1.0, r * .7 + rnd() * .45, (rnd() - .5) * 1.0)); }   // bumpy clumps of leaves
  const bg = mergeGeometries(parts, false), bp = bg.attributes.position, bc = new Float32Array(bp.count * 3); bg.deleteAttribute('uv');
  for (let i = 0; i < bp.count; i++) { t.copy(lo).lerp(hi, sst(.1, 1.0, bp.getY(i))); bc[i * 3] = t.r; bc[i * 3 + 1] = t.g; bc[i * 3 + 2] = t.b; } bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const rg = new THREE.IcosahedronGeometry(1, 1), rp = rg.attributes.position, rcl = new Float32Array(rp.count * 3), ra = C(PAL.rock), rb = C(PAL.rockDark), rl = C(PAL.rockLight); rg.deleteAttribute('uv');
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), k = 1 + (util.hash2(Math.round(x * 50) + Math.round(z * 50) * 3.1, Math.round(y * 50)) - .5) * .5; rp.setXYZ(i, x * k, y * k * .8, z * k); }
  rg.computeVertexNormals(); for (let i = 0; i < rp.count; i += 3) { t.copy(rb).lerp(ra, rnd()).lerp(rl, rnd() * .5); for (let j = 0; j < 3; j++) { rcl[(i + j) * 3] = t.r; rcl[(i + j) * 3 + 1] = t.g; rcl[(i + j) * 3 + 2] = t.b; } } rg.setAttribute('color', new THREE.BufferAttribute(rcl, 3));
  const bushMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  bushMat.onBeforeCompile = sh => {   // leaf drawing: light and dark leaves in two scales (the bushes are not smooth balls)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOp;\n' + GLN).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 p = vOp.xz * 9. + vOp.y * 7.; float l1 = vn(p), l2 = vn(p * 2.7 + 3.); diffuseColor.rgb *= .62 + .55 * smoothstep(.3, .7, l1) + .25 * (l2 - .5); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.25, .7), smoothstep(.72, .86, l2) * .6); }`); };
  const bushes = new THREE.InstancedMesh(bg, bushMat, 170), rocks = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0, flatShading: true }), 60);
  for (const [im, kind] of [[bushes, 0], [rocks, 1]]) { let n = 0; for (let i = 0; i < 6000 && n < im.count; i++) { const x = (rnd() * 2 - 1) * 70, z = -40 + rnd() * 115, d = sup(x, z), it = land.info(x, z);
      if (d < 21.5 || it.road < 3.4 || (kind ? it.rock > .7 : it.rock > .45) || it.ny < .5 || rnd() > (d < 45 || it.road < 14 ? 1 : .35)) continue;
      const sc = kind ? .45 + rnd() * rnd() * 1.9 : .65 + rnd() * .9; p.set(x, land.gy(x, z) - (kind ? sc * .3 : .08), z); q.setFromEuler(e.set(kind ? rnd() * .6 : 0, rnd() * 2 * PI, kind ? rnd() * .6 : 0)); s.set(sc, sc * (kind ? .7 + rnd() * .4 : .8 + rnd() * .4), sc * (.8 + rnd() * .4));
      im.setMatrixAt(n, M.compose(p, q, s)); im.setColorAt(n, kind ? t.setScalar(.85 + rnd() * .3) : (rnd() < .25 ? t.setRGB(1.3, 1.2, .62) : t.setRGB(.8 + rnd() * .35, .9 + rnd() * .2, .8 + rnd() * .3))); n++; }
    im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.name = kind ? 'boulders' : 'bushes'; G.add(im); }
  return G;
}

// ── BUILD ────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const { scene } = ctx, OR = originOf(o, 'fortress'), G = new THREE.Group(), sm = stoneMats(), Gt = F.gate, K = F.keep, Pt = F.portal, Bk = F.barracks, Hh = F.half; G.name = 'fortFortress'; G.position.set(...OR); scene.add(G);
  const BF = new Blocks(5501, { seg: 1, r: .045, wear: .16 }), BN = new Blocks(5502, { seg: 2, r: .035, wear: .2 }), BP = new Blocks(5503, { seg: 1, r: .05, wear: .12 }), BW = new Blocks(5504, { seg: 1, r: .014, wear: .10 });
  const PW = new Prims(), PI_ = new Prims(), core = [], roofs = [], flags = [];
  const addCore = (x0, x1, y0, y1, z0, z1) => core.push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  const paintMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }), ironMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .3 });
  const slateMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, side: THREE.DoubleSide }), flagMat = new THREE.MeshStandardMaterial({ color: PAL.crimson, roughness: .9, metalness: 0, side: THREE.DoubleSide });
  const woodMat = sm.block.clone(); woodMat.normalScale = new THREE.Vector2(.35, .35); woodMat.roughness = .84;
  const paving = (x1, z0, Lu, Lv, y, cut = null, o = {}) => wall(BP, { O: v3(x1, y, z0), V: v3(0, 0, 1), N: UP, Lu, Lv, course: .6, len: [.5, .95], depth: .16, gap: .03, jit: .006, cols: FL, r: .05, cut, ...o });   // paving: courses run from x1 toward -X

  // curtain walls: outer face with parapet and merlons, inner face with a kerb, wall walk, core
  const curtain = (N, s0, s1) => { const D = v3(-N.z, 0, N.x), o = Hh + F.wt / 2, i = Hh - F.wt / 2, at = (off, s) => [N.x * off + D.x * s, N.z * off + D.z * s];
    face(BF, ...at(o, s0), ...at(o, s1), N, F.base, F.walk + F.par); face(BF, ...at(i, s0), ...at(i, s1), N.clone().negate(), -.45, F.walk + .40);
    merlons(BF, ...at(o - .26, s0 + .2), ...at(o - .26, s1 - .2), F.walk + F.par);
    const w = at(i + .5, s0); wall(BP, { O: v3(w[0], F.walk, w[1]), V: N, N: UP, Lu: s1 - s0, Lv: F.wt - 1, course: .7, len: [.7, 1.25], depth: .2, gap: .03, jit: .006, cols: FL, r: .035 });
    const c = at(Hh, (s0 + s1) / 2), g = new THREE.BoxGeometry(s1 - s0 + .6, F.walk - .1 - F.base + 4, F.wt - .5); g.applyMatrix4(basis(D, UP, N, v3(c[0], (F.walk - .1 + F.base - 4) / 2, c[1]))); core.push(g); };
  const sE = Hh - 2.2; for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (const [a, b] of nz === 1 ? [[-sE, -Gt.tx1 + .12], [Gt.tx1 - .12, sE]] : [[-sE, sE]]) curtain(v3(nx, 0, nz), a, b);

  // corner towers: plinth, shaft, cornice, merlons under the roof, slate cone, pole with a pennant
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, zParam], ti) => { const x = sx * Hh, z = zParam * Hh, W = F.tow, R = W.R, yR = W.h + 1.2;
    roundCourses(BF, x, z, R + .2, F.base - .7, .52, { n: 15 }); roundCourses(BF, x, z, R, .52, W.h, { n: 14 }); roundCourses(BF, x, z, R + .24, W.h, W.h + .5, { n: 16, cols: LEDGE, course: .5 });
    roundCourses(BF, x, z, R + .2, W.h + .5, W.h + 1.5, { n: 10, course: 1.0, fill: .58, gap: 0 });
    core.push(new THREE.CylinderGeometry(R - .3, R - .3, W.h + 1.4 - F.base + 6, 24).translate(x, (W.h + 1.4 + F.base - 6) / 2, z));
    roofs.push(coneRoof(W.roofR, W.roofH, 31 + ti).translate(x, yR, z)); const top = yR + W.roofH;
    PW.add(new THREE.CylinderGeometry(.035, .05, 2.3, 8), PAL.ironBlack, T(x, top + .95, z)).add(new THREE.SphereGeometry(.1, 12, 8), PAL.gold, T(x, top + 2.1, z)).add(new THREE.ConeGeometry(.34, .5, 12), '#4f5f7a', T(x, top + .05, z));
    const f = makePennant(flagMat, ti * 1.7); f.mesh.position.set(x, top + 1.62, z); f.mesh.rotation.y = -.25 + ti * .06; G.add(f.mesh); flags.push(f); });

  // gatehouse: two square towers, a middle with an arch (voussoirs, vault of the passage), portcullis, drawbridge on chains
  for (const s of [-1, 1]) { const x0 = s > 0 ? Gt.half : -Gt.tx1, x1 = s > 0 ? Gt.tx1 : -Gt.half;
    prism(BF, x0, x1, Gt.z0, Gt.z1, F.base, Gt.th + F.par); battlement(BF, x0, x1, Gt.z0, Gt.z1, Gt.th + F.par, 1.5);
    paving(x1 - .5, Gt.z0 + .5, x1 - x0 - 1, Gt.z1 - Gt.z0 - 1, Gt.th); addCore(x0 + .25, x1 - .25, F.base - 4, Gt.th - .1, Gt.z0 + .25, Gt.z1 - .25);
    slit(BF, PW, v3((x0 + x1) / 2, 6.0, Gt.z1), v3(0, 0, 1)); }
  const ro = Gt.hw + .55, archCut = y0 => (v0, v1) => { const yb = y0 + v0 - Gt.ys, yt = y0 + v1 - Gt.ys, Lu = 2 * Gt.half; if (y0 + (v0 + v1) / 2 < -.1) return [[0, Lu]];
    const w = yt <= 0 ? Gt.hw : Math.max(yt < ro ? Math.sqrt(ro * ro - yt * yt) : 0, yb < Gt.hw ? Math.sqrt(Gt.hw * Gt.hw - Math.max(yb, 0) ** 2) + .1 : 0); return w > .05 ? [[0, Gt.half - w], [Gt.half + w, Lu]] : [[0, Lu]]; };
  wall(BF, { O: v3(-Gt.half, F.base, Gt.mz1), V: UP, N: v3(0, 0, 1), Lu: 2 * Gt.half, Lv: Gt.mh + F.par - F.base, cols: ST, ...OPT, cut: archCut(F.base) });
  wall(BF, { O: v3(Gt.half, -.62, Gt.mz0), V: UP, N: v3(0, 0, -1), Lu: 2 * Gt.half, Lv: Gt.mh + .4 + .62, cols: ST, ...OPT, cut: archCut(-.62) });
  ring(BF, { cx: 0, cy: Gt.ys, rIn: Gt.hw, rOut: ro, n: 11, z: Gt.mz1 - .44, depth: .5, key: { i: 5, extra: .14, proud: .05 }, cols: LEDGE, bevel: .03 });
  ring(BF, { cx: 0, cy: Gt.ys, rIn: Gt.hw, rOut: ro, n: 11, z: Gt.mz0 - .06, depth: .5, cols: LEDGE, bevel: .03 });
  vault(BF, { cx: 0, cy: Gt.ys, R: Gt.hw, z0: Gt.mz0 + .5, z1: Gt.mz1 - .5, n: 9, depth: .4, len: [.8, 1.3], gap: .03, r: .04, cols: ST });
  for (const s of [-1, 1]) { face(BF, s * Gt.hw, Gt.mz0 + .5, s * Gt.hw, Gt.mz1 - .5, v3(-s, 0, 0), -.3, Gt.ys); addCore(s > 0 ? Gt.hw + .3 : -Gt.half - .25, s > 0 ? Gt.half + .25 : -Gt.hw - .3, F.base - 4, Gt.ys + Gt.hw + .45, Gt.mz0 + .25, Gt.mz1 - .25); }
  addCore(-Gt.half - .25, Gt.half + .25, Gt.ys + Gt.hw + .45, Gt.mh - .1, Gt.mz0 + .25, Gt.mz1 - .25); merlons(BF, -Gt.half + .35, Gt.mz1 - .26, Gt.half - .35, Gt.mz1 - .26, Gt.mh + F.par, { pitch: 1.35, k: .6 });
  paving(Gt.half, Gt.mz0 + .5, 2 * Gt.half, Gt.mz1 - Gt.mz0 - 1, Gt.mh); paving(Gt.hw, 15.85, 2 * Gt.hw, Gt.mz1 + .1 - 15.85, 0);
  { const z = Gt.mz1 - .85, y0 = 2.25, y1 = 5.0;                                                     // portcullis half raised: points at 2.25 m
    for (let i = 0; i < 9; i++) { const x = -1.36 + i * .34; PI_.box(.075, y1 - y0, .06, x, (y0 + y1) / 2, z, PAL.ironDark).add(new THREE.ConeGeometry(.058, .24, 4), PAL.ironDark, new THREE.Matrix4().makeRotationX(PI).setPosition(x, y0 - .12, z)); }
    for (let j = 0; j < 7; j++) PI_.box(2.95, .07, .05, 0, y0 + .2 + j * .42, z + .03, PAL.iron); }
  const bridge = new THREE.Group(), bl = 5.7, bang = Math.atan2(.36, bl), bEnd = v3(0, -.05 - (bl - .7) * Math.sin(bang) + .1, Gt.mz1 + .1 + (bl - .7) * Math.cos(bang)); bridge.position.set(0, -.05, Gt.mz1 + .1); bridge.rotation.x = bang; G.add(bridge);
  { const BB = new Blocks(5505, { seg: 1, r: .014, wear: .10 }), n = 19, pw = bl / n;
    for (let i = 0; i < n; i++) BB.box(T((BB.rnd() - .5) * .05, 0, (i + .5) * pw), 3.3 + BB.rnd() * .08, .1, pw - .014, pick(WOOD, BB.rnd), .014);
    for (const s of [-1, 1]) { BB.box(T(s * 1.56, .11, bl / 2), .13, .13, bl, WOODD[0], .02); BB.box(T(s * .95, -.16, bl / 2), .2, .22, bl - .1, WOODD[1], .02); }
    bridge.add(BB.mesh(woodMat, 'bridgeDeck')); const pi = new Prims(); for (const z of [.5, bl / 2, bl - .7]) pi.box(3.36, .025, .1, 0, .062, z, PAL.ironDark); for (const s of [-1, 1]) pi.add(new THREE.TorusGeometry(.09, .022, 6, 12), PAL.ironDark, new THREE.Matrix4().makeRotationY(PI / 2).setPosition(s * 1.5, .16, bl - .7)); bridge.add(pi.mesh(ironMat, 'bridgeIron')); }
  for (const s of [-1, 1]) { chain(PI_, v3(s * 1.28, 5.05, Gt.mz1 + .06), v3(s * 1.5, bEnd.y + .06, bEnd.z), .22, C(PAL.ironDark)); PI_.box(.24, .24, .1, s * 1.28, 5.08, Gt.mz1 + .03, PAL.ironBlack); }

  // keep: plinth with a cornice, shaft with quoins and arrow slits, corbelled battlement, banner on the south face
  const zc = Pt.zc, dw = Pt.doorW / 2, door = { a: [K.x1 + K.pl, zc - dw], b: [K.x1 + K.pl, zc + dw], y0: -1, y1: 9 };
  prism(BF, K.x0 - K.pl, K.x1 + K.pl, K.z0, K.z1 + K.pl, -.4, K.plH, { N: false, E: { hole: door } });
  prism(BF, K.x0 - K.pl - .06, K.x1 + K.pl + .06, K.z0, K.z1 + K.pl + .06, K.plH, K.plH + .32, { N: false, quoin: false, course: .32, S: { cols: LEDGE }, E: { cols: LEDGE }, W: { cols: LEDGE } });
  prism(BF, K.x0, K.x1, K.z0, K.z1, K.plH + .32, K.h); prism(BF, K.x0 - .3, K.x1 + .3, K.z0 - .3, K.z1 + .3, K.h, K.h + .5 + F.par); battlement(BF, K.x0 - .3, K.x1 + .3, K.z0 - .3, K.z1 + .3, K.h + .5 + F.par, 1.6);
  paving(K.x1 - .2, K.z0 + .2, K.x1 - K.x0 - .4, K.z1 - K.z0 - .4, K.h + .5);
  addCore(K.x0 + .25, K.x1 - .25, 2.5, K.h + .4, K.z0 + .25, K.z1 - .25); addCore(K.x0 - .1, 2.2, -5, 2.5, K.z0 + .25, K.z1 + .1); addCore(2.2, K.x1 + .3, -5, 2.5, K.z0 + .25, zc - dw - .02); addCore(2.2, K.x1 + .3, -5, 2.5, zc + dw + .02, K.z1 + .1);
  for (const s of [-1, 1]) for (const y of [8.6, 13.2]) slit(BF, PW, v3(s > 0 ? K.x1 : K.x0, y, K.z1 - 2.4 - (y > 10 ? 2.6 : 0)), v3(s, 0, 0)); for (const x of [-2.6, 2.6]) slit(BF, PW, v3(x, 6.2, K.z1), v3(0, 0, 1));
  const banner = makeBanner(2.15, 6.5); banner.mesh.position.set(0, 15.35, K.z1 + .2); G.add(banner.mesh);
  PW.add(new THREE.CylinderGeometry(.045, .045, 2.9, 10).rotateZ(PI / 2), PAL.brassDark, T(0, 15.42, K.z1 + .22)); for (const s of [-1, 1]) PW.add(new THREE.SphereGeometry(.09, 10, 8), PAL.gold, T(s * 1.47, 15.42, K.z1 + .22)).box(.06, .06, .3, s * 1.2, 15.42, K.z1 + .1, PAL.ironBlack);

  // WAY DOWN: a low portal of big blocks in front of the east face of the plinth, lintel, cornice, kerbs, steps going down under the keep into darkness, a lantern
  { const ch = Pt.doorH / 4, pw = Pt.w / 2, xm = (Pt.x0 + Pt.x1) / 2, dx = Pt.x1 - Pt.x0;
    for (const s of [-1, 1]) for (let i = -3; i < 4; i++) { const z = zc + s * (dw + pw) / 2, y = (i + .5) * ch;
      BN.box(T(xm + (i % 2 ? .02 : 0), y, z), dx + (i % 2 ? .04 : 0), ch - .03, pw - dw + (i % 2 ? .03 : 0), pick(i % 2 ? QUOIN : ST, BN.rnd), .04); }
    BN.box(T(xm + .03, Pt.doorH + .225, zc), dx + .1, .43, Pt.w + .12, LEDGE[0], .05);
    for (let i = 0; i < 3; i++) BN.box(T(xm + .06, Pt.h - .125, zc + (i - 1) * (Pt.w + .2) / 3), dx + .2, .25, (Pt.w + .2) / 3 - .02, pick(QUOIN, BN.rnd), .04);
    for (const s of [-1, 1]) BN.box(T(Pt.x1 + .34, -.22, zc + s * (dw + .15)), .68, 1.1, .3, pick(LEDGE, BN.rnd), .04);
    for (let k = 0; k < 10; k++) BN.box(T(Pt.x1 + 2 * Pt.tread - (k + .5) * Pt.tread, -(k + 1) * Pt.riser - .25, zc), Pt.tread - .012, .5, Pt.doorW - .02, pick(FLOOR, BN.rnd).clone().multiplyScalar(k < 3 ? 1 : Math.max(.05, 1 - (k - 2) * .17)), .02);
    const dark = new THREE.Mesh(new THREE.BoxGeometry(1.75, 5.2, Pt.doorW - .01), new THREE.MeshBasicMaterial({ color: 0x020305, side: THREE.BackSide })); dark.position.set(3.125, -.2, zc); dark.name = 'stairDark'; G.add(dark); }
  const lantern = wallLantern(ctx, { I: 1.6 }); lantern.group.position.set(Pt.x1 + .085, 2.42, zc + dw + .42); G.add(lantern.group);

  // courtyard: paving (leaves out the keep, the portal with the steps and the barracks), a grout plate with a hole above the steps
  { const rects = [[K.x0 - K.pl, K.x1 + K.pl, -Hh, K.z1 + K.pl], [Pt.x0, Pt.x1, zc - Pt.w / 2, zc + Pt.w / 2], [Pt.x1, Pt.x1 + .68, zc - dw - .3, zc + dw + .3], [-Hh, Bk.x1, Bk.z0 - .1, Bk.z1 + .1]], o = Hh - F.wt / 2;
    const h = 2 * o / Math.round(2 * o / .6);
    paving(o, -o, 2 * o, 2 * o, 0, (v0, v1) => { const za = -o + v0, zb = -o + v1; let sp = [[-o, o]];
      for (const [x0, x1, z0, z1] of rects) if (zb > z0 + .01 && za < z1 - .01) sp = sp.flatMap(([a, b]) => x1 <= a || x0 >= b ? [[a, b]] : [[a, Math.min(b, x0)], [Math.max(a, x1), b]].filter(([p, q]) => q - p > .05));
      return sp.map(([a, b]) => [o - b, o - a]).reverse(); });
    for (const [x0, x1, z0, z1] of rects) { const xa = Math.max(x0, -o), xb = Math.min(x1, o), zb = -o + Math.floor((z0 + o) / h + 1e-6) * h, zt = -o + Math.ceil((z1 + o) / h - 1e-6) * h;
      if (z0 > -o && z0 - zb > .06) paving(xb, zb, xb - xa, z0 - zb, 0, null, { course: 1 }); if (z1 < o && zt - z1 > .06) paving(xb, z1, xb - xa, zt - z1, 0, null, { course: 1 }); }
    const sh = new THREE.Shape(); sh.moveTo(-o - .1, -o - .1); sh.lineTo(o + .1, -o - .1); sh.lineTo(o + .1, o + .1); sh.lineTo(-o - .1, o + .1); sh.closePath();
    const hl = new THREE.Path(); hl.moveTo(2.0, -zc - dw - .01); hl.lineTo(Pt.x1 + 2 * Pt.tread + .01, -zc - dw - .01); hl.lineTo(Pt.x1 + 2 * Pt.tread + .01, -zc + dw + .01); hl.lineTo(2.0, -zc + dw + .01); hl.closePath(); sh.holes.push(hl);
    const plate = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-PI / 2), sm.mortar); plate.position.y = -.09; plate.receiveShadow = true; plate.name = 'yardGrout'; G.add(plate);
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(2 * Gt.half, 3.4).rotateX(-PI / 2), sm.mortar); pg.position.set(0, -.09, 17.4); pg.receiveShadow = true; G.add(pg); }

  // barracks: plastered walls in a timber frame, windows, door, gabled slate roof
  { const xf = Bk.x1, xc = (Bk.x0 + Bk.x1) / 2, w = Bk.x1 - Bk.x0, len = Bk.z1 - Bk.z0, bay = len / 6;
    BW.box(T(xc, Bk.eave / 2, 0), w, Bk.eave, len, PLASTER[0], .03);
    for (let i = 0; i <= 6; i++) BW.box(T(xf + .03, Bk.eave / 2, Bk.z0 + i * bay), .26, Bk.eave, .26, pick(WOODD, BW.rnd), .02);
    BW.box(T(xf + .02, .12, 0), .2, .24, len, WOODD[0], .02); BW.box(T(xf + .03, Bk.eave - .13, 0), .24, .26, len + .2, WOODD[1], .02);
    for (let i = 0; i < 6; i++) { const z = Bk.z0 + (i + .5) * bay;
      if (i % 3 === 2) { BW.box(T(xf + .02, 1.07, z), .1, 2.1, 1.1, pick(WOOD, BW.rnd), .015); for (const s of [-1, 1]) BW.box(T(xf + .05, 1.1, z + s * .62), .16, 2.2, .14, WOODD[0], .02); BW.box(T(xf + .05, 2.24, z), .16, .16, 1.42, WOODD[1], .02); PI_.box(.05, .05, .16, xf + .09, 1.05, z + .36, PAL.ironBlack); }
      else { PW.box(.06, 1.0, .9, xf + .01, 1.75, z, '#232a3a'); for (const s of [-1, 1]) { BW.box(T(xf + .04, 1.75, z + s * .5), .14, 1.2, .12, pick(WOOD, BW.rnd), .02); BW.box(T(xf + .04, 1.75 + s * .55, z), .14, .12, 1.12, pick(WOOD, BW.rnd), .02); } BW.box(T(xf + .045, 1.75, z), .06, 1.0, .05, WOOD[0], .01); BW.box(T(xf + .045, 1.75, z), .06, .05, .9, WOOD[0], .01); } }
    const rise = Bk.ridge - Bk.eave, hw = w / 2, ov = .5, ye = Bk.eave - ov * rise / hw, tri = new THREE.Shape(); tri.moveTo(-hw, 0); tri.lineTo(hw, 0); tri.lineTo(0, rise); tri.closePath();
    for (const s of [-1, 1]) { const zz = s > 0 ? Bk.z1 - .2 : Bk.z0; BW.add(new THREE.ExtrudeGeometry(tri, { depth: .2, bevelEnabled: false }), T(xc, Bk.eave, zz), PLASTER[1]);
      const zo = s > 0 ? Bk.z1 + .04 : Bk.z0 - .04; BW.box(T(xc, Bk.eave + rise / 2 - .1, zo), .2, rise - .1, .12, WOODD[0], .02); BW.box(T(xc, Bk.eave + .1, zo), w, .2, .12, WOODD[1], .02);
      for (const e of [-1, 1]) BW.box(new THREE.Matrix4().makeRotationZ(-e * Math.atan2(rise, hw)).setPosition(xc + e * (hw + ov) / 2, (ye + Bk.ridge) / 2 - .04, zo + s * .22), Math.hypot(hw + ov, Bk.ridge - ye), .2, .1, WOODD[1], .02);
      roofs.push(slateGeo((u, v) => v3(xc + s * (hw + ov) * (1 - v), ye + (Bk.ridge - ye) * v, Bk.z0 - .45 + (len + .9) * u), 9, () => 34, { seed: 41 + s })); }
    PW.box(.3, .16, len + 1.0, xc, Bk.ridge + .04, 0, '#4f5f7a'); }

  // well: stone ring, posts, windlass with a crank, rope, bucket
  { const { x, z } = F.well; roundCourses(BN, x, z, .95, 0, .84, { n: 9, depth: .34, course: .28, r: .03, gap: .025 }); roundCourses(BN, x, z, 1.0, .84, .98, { n: 9, depth: .42, course: .14, cols: LEDGE, r: .03, gap: .02 });
    const wt = new THREE.Mesh(new THREE.CircleGeometry(.66, 24).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#141c28', roughness: .25, metalness: 0 })); wt.position.set(x, .5, z); G.add(wt);
    for (const s of [-1, 1]) BW.box(T(x + s * 1.1, 1.2, z), .15, 2.4, .15, pick(WOODD, BW.rnd), .02); BW.box(T(x, 2.44, z), 2.6, .15, .18, WOODD[0], .02);
    PW.add(new THREE.CylinderGeometry(.1, .1, 2.05, 12).rotateZ(PI / 2), WOOD[1], T(x, 1.62, z)).add(new THREE.CylinderGeometry(.13, .13, .5, 12).rotateZ(PI / 2), PAL.ash, T(x - .1, 1.62, z)).add(new THREE.CylinderGeometry(.012, .012, .62, 6), PAL.ash, T(x - .1, 1.22, z + .12));
    PW.box(.04, .36, .05, x + 1.24, 1.46, z, PAL.ironBlack).add(new THREE.CylinderGeometry(.022, .022, .26, 8).rotateZ(PI / 2), PAL.ironBlack, T(x + 1.36, 1.3, z));
    PW.add(new THREE.CylinderGeometry(.17, .14, .3, 12, 1, true), WOOD[2], T(x - .1, .78, z + .12)).add(new THREE.CircleGeometry(.14, 12).rotateX(-PI / 2), WOODD[0], T(x - .1, .66, z + .12));
    for (const y of [.7, .86]) PI_.add(new THREE.TorusGeometry(.165, .012, 6, 16).rotateX(PI / 2), PAL.ironDark, T(x - .1, y, z + .12)); }

  // merging the meshes
  const stone = BF.mesh(sm.block, 'fortStone'), near = BN.mesh(sm.block, 'fortNear'), floor = BP.mesh(sm.floor, 'fortFloor'), wood = BW.mesh(woodMat, 'fortWood'); paintMat.side = THREE.DoubleSide;
  const coreM = new THREE.Mesh(mergeGeometries(core, false), sm.mortar); coreM.castShadow = coreM.receiveShadow = true; coreM.name = 'fortCore';
  const roofM = new THREE.Mesh(mergeGeometries(roofs, false), slateMat); roofM.castShadow = roofM.receiveShadow = true; roofM.name = 'fortRoofs';
  G.add(stone, near, floor, wood, coreM, roofM, PW.mesh(paintMat, 'fortPaint'), PI_.mesh(ironMat, 'fortIron'));

  // hill, distance, grass, bushes
  const land = makeLand(sm); G.add(land.mesh, makeFar(land), makeGrass(ctx, land, o.grass ?? 56000), makeScatter(land));
  // sky (world/skies.js preset, by default 'cumulus_day'; without the library the pack sky world/sky_simple.js) and a weak warm hemisphere fill
  const Skies = await ctx.optional('world/skies'), sky = Skies ? await Skies.build(ctx, { preset: o.sky || 'cumulus_day', backdrop: false }) : await (await import('../world/sky_simple.js')).build(ctx, { state: 'mid' });
  const fill = new THREE.HemisphereLight(0xffeccf, 0xcdb48a, .3); fill.name = 'fortFill'; G.add(fill);

  // light: three day states that differ only in the sun: fort_day (courtyard views), fort_day_front / fort_day_side (views from outside, low south-west sun); the sky light is baked once per state
  // sun beam through the gate into the courtyard (visible with the fort_day_front sun): cross-section = the part of the inner gate opening that the 3.2 m deep passage lets through
  const gs = SUNS.front, gt = gs.clone().negate(), gp = (F.gate.mz1 - F.gate.mz0) / gs.z, gyT = F.gate.ys + F.gate.hw * .8 - gs.y * gp, gz = F.gate.mz0 - .05;
  const gateBeam = beam(ctx, { quad: [v3(Math.max(-F.gate.hw, -F.gate.hw - gs.x * gp) + .08, .05, gz), v3(F.gate.hw - .08, .05, gz), v3(F.gate.hw - .08, gyT, gz), v3(Math.max(-F.gate.hw, -F.gate.hw - gs.x * gp) + .08, gyT, gz)], travel: gt, len: gyT / gs.y + .4, col: [1, .86, .62], k: .5, soft: .3, fade: .5 });
  G.add(gateBeam.mesh);
  for (const st of DAY_STATES) { ctx.setState(st, false, true); sky.bake(st); }
  const shadowAt = () => ctx.setShadowCenter(OR[0], OR[2] + 8);
  const applyState = name => { const day = DAY_STATES.includes(name); sky.dome.visible = day; if (!day) return; ctx.defaultDome.visible = false; shadowAt(); gateBeam.mesh.visible = name === 'fort_day_front'; lantern.set(L.STATES[name].lamps); };
  ctx.onState.push(applyState); ctx.setState('fort_day', false, true);

  // marks for puppets and cameras (local, converted to WORLD below)
  const gy = land.gy, sp = (x, y, z, yaw) => ({ pos: v3(x, y, z).add(G.position), yaw }), wz = Hh, eyeG = (x, z, h) => [x, gy(x, z) + h, z];
  const spots = {
    wallS1: sp(-10.5, F.walk, wz, 0), wallS2: sp(10.5, F.walk, wz, 0), wallE: sp(wz, F.walk, -3, PI / 2), wallW: sp(-wz, F.walk, 4, -PI / 2), wallN: sp(9, F.walk, -wz, PI), gateTop: sp(0, Gt.mh, 17.4, 0),
    gateOutL: sp(-2.5, gy(-2.5, 25.8), 25.8, 0), gateOutR: sp(2.5, gy(2.5, 25.8), 25.8, 0), gateInL: sp(-2.5, 0, 14.0, PI), gateInR: sp(2.5, 0, 14.0, PI),
    yardPost: sp(Pt.x1 + .55, 0, zc + Pt.w / 2 + .75, PI / 2), stairsTop: sp(Pt.x1 + 1.85, 0, zc - 1.3, -2.2), stairsIn: sp(Pt.x1 - .45, -4 * Pt.riser, zc, -PI / 2),
    yard1: sp(3.5, 0, -1.5, .6), yard2: sp(6.5, 0, 3.5, -2.4), yard3: sp(-5.5, 0, 9.5, 2.2), well: sp(F.well.x + 1.5, 0, F.well.z + .9, -2.1), barracksDoor: sp(Bk.x1 + .9, 0, Bk.z0 + 2.5 * (Bk.z1 - Bk.z0) / 6, PI / 2), keepTop: sp(0, K.h + .5, K.z1 - 1.2, 0),
  };
  const CAMS = {
    wide: [[28, 19.5, 62], [.6, 6.6, 2], 64],                     // whole fortress from the south-east over the road
    gate: [eyeG(-2.8, 36, 1.8), [-.4, 3.6, 19.2], 68],            // the gate close up from behind the bend of the road
    yard: [[11, 3.0, -15.2], [1.33, 1.2, -.02], 72],              // courtyard: the way down at the foot of the keep on the right, the well, the gate far away (backlight)
    stairsDown: [[12.6, 2.5, -5.6], [Pt.x1 - .05, .5, zc], 46],   // medium shot of the way down
  };
  const stateOf = { wide: 'fort_day_side', gate: 'fort_day_side', yard: 'fort_day_front', stairsDown: 'fort_day_front' };
  // focal plane per camera: [point, half depth of the sharp zone (m), largest blur (px)]
  const FOCUS = { wide: [[0, 8, 4], 26, 7], gate: [[0, 3, 19], 9, 7], yard: [[2, 1.5, -6], 9, 6], stairsDown: [[4.7, 1.2, -9.9], 3.5, 6] };
  const cams = Object.fromEntries(Object.entries(CAMS).map(([k, v]) => [k, camAt(OR, v)]));
  const view = name => { const c = cams[name]; if (!c) return; ctx.setState(stateOf[name] || 'fort_day'); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); const f = FOCUS[name]; if (f) ctx.setFocus(v3(...f[0]).add(G.position), { range: f[1], max: f[2] }); };
  return { group: G, origin: OR, spots, cams, stateOf, view, shadowAt, groundY: (x, z) => gy(x - OR[0], z - OR[2]) + OR[1], lantern, sky, banner, land,
    update(t) { for (const f of flags) f.update(t); banner.update(t); sky.update(t); } };
}

// demo: 4 views (wide, gate, yard, stairsDown) without people; &view=<name> pins one camera
export async function demo(ctx) {
  const f = await build(ctx), names = ['wide', 'gate', 'yard', 'stairsDown'], pin = ctx.Q.get('view');
  return { dur: names.length, update(t) { f.view(pin && f.cams[pin] ? pin : names[Math.min(names.length - 1, Math.max(0, Math.floor(t + 1e-6)))]); f.update(t); } };
}
