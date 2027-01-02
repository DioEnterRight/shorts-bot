// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/outhouse.js: a fairy-tale Finnish outhouse (huussi) of thick vertical planks with a heart cut in the door, everything modelled in code (three.js r170), a pure function.
// Material language as sets/winter_farm.js (vertex color + per-pixel wood drawing + snow bounce). It stands on the OUTHOUSE pad of sets/winter_front.js (east slope, x 360, z 12),
// its door turned toward the muzzle of the sniper's rifle (P.rifle.muzzle), so a shot from the post goes through the heart.
// OUTHOUSE LOCAL FRAME: origin = centre of the footprint on the pad (y = 0 is the pad snow), +Z = out of the door (facing the muzzle), +X = right when looking from the sniper's post, +Y up.
//  The hinges are on the left (−X), the door opens outward (toward +Z) and to the left. The heart is in the middle of the door, its centroid 1.55 m above the pad; the bullet flies muzzle → heart centre.
// Interface:
//  await build(ctx, { seed, ground, rifle, lantern, snow, trees }) → { group, house, setDoor(rad), setCap(k), setSquash(k), setLantern(k), setHole(on), update(t),
//      heart: { pos, normal, toMuzzle } (world), anchors: { seat, wallHit, rifle, doorHinge, hingeAxis, door, paper, lantern, threshold, capLump } (world, Vector3),
//      line: { from, to, dir } (bullet path muzzle → heart → back wall), cams: { front, pov, interior, side, back, threeQ, wide, hole, heartIn, heartOut }, toWorld(v), toLocal(v), DIM }
//    group is placed in the world (OUTHOUSE, turned toward the muzzle) and is NOT in the scene: the caller adds it. ground = a kit/winter_snow terrain() object or a height function
//    (default groundH of sets/winter_front.js). rifle = a 91/30 rifle leaning on the wall; lantern = the lantern of props/winter_gear.js inside; trees = spruces uphill behind it.
//    setDoor(rad): 0 closed, 105° = 1.833 rad open (negative does nothing). setCap(k) 0–1: the snow lump slides off the roof above the door, falls and splats to the right in front of the door.
//    setSquash(k) −1…1: squash (k > 0) / stretch (k < 0) of the whole outhouse toward the heel, volume is preserved. setLantern(k) 0–1: lantern inside (flame, light inside, glow of the heart).
//    setHole(on): a hole with a stuck bullet (props/cartridge.js) and splinters in the back wall (anchors.wallHit). All are pure functions of the argument.
//  terrain(ctx, { rings }) → winter snow terrain with a fine centre at the outhouse (pad without wind relief): for close-ups (the main world has a 1.6–5 m step near the outhouse).
//  place() → { x, z, yaw, out } · SUN_SIDE (Vector3): the winter_gold sun turned 32° toward the south: lights the door from the side. sideSun(deg) → Vector3.
// demo: ?m=sets/outhouse (class B sheet). t = 0–3 sheet angles (winter_gold; t = 2 is the set's own camera from behind, cams.back) · 4–6 light strip (yard, grey, moon) · 7 front view from the bullet path 3 m in front of the door ·
//  8 three-quarter with side sun · 9 door at 105°, interior through the open door · 10 hole with the bullet in the back wall · 11 heart from outside, close · 12 action: squash + snow slide + open door ·
//  13 front view in winter_day · 14 overview on the slope (24 m along the bullet path). URL (demo only): oh_hub=1 builds sets/winter_front.js around it.
import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import * as FRONT from './winter_front.js';
import * as SNOW from '../kit/winter_snow.js';
import * as TREES from '../kit/winter_trees.js';
import { STATES_WINTER } from '../world/states_winter.js';
import { rng, fbm, clamp, lerp, sst } from '../core/util.js';
// palette (sRGB hex): weathered wood, trim, rifle stock and steel, leather, snow
const PAL = { wood: '#8a6240', woodDark: '#5c3f29', woodLight: '#b08a62', logEnd: '#c9a878', trim: '#efe8dc', stockSoviet: '#7b4127', gunSteel: '#32373f', gunSteelLight: '#5a616c', leather: '#6b4a30', snow: '#e9e7e4' };
// world layout used here (sets/winter_front.js, world/states_winter.js)
const L = { PAL, OUTHOUSE: FRONT.OUTHOUSE, P: FRONT.P, groundH: FRONT.groundH, STATES: { gold: STATES_WINTER.winter_gold } };

const { PI, sin, cos, tan, abs, sqrt, hypot, floor, ceil, round, min, max, pow, atan2, exp } = Math, TAU = PI * 2;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const bump = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const RE_SIG = 'const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight';
const RE_ARGS = 'directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight';

// ── dimensions (m, local frame) ──
export const DIM = { W: 1.16, D: 1.10, eave: 1.88, ridge: 2.24, t: .024, ovS: .15, ovG: .17, roofT: .026,
  ow: .666, oy0: .07, oy1: 1.87, dw: .652, dh: 1.775, dy0: .078, dT: .024, heartY: 1.55, heartW: .152,
  benchH: .45, benchD: .47, holeR: .118, floorY: .07, capT: .30 };
const TANP = (DIM.ridge - DIM.eave) / (DIM.W / 2);                         // roof slope (≈ 32°)
const roofTop = x => DIM.ridge - abs(x) * TANP;                             // top of the roof boards above point x
const roofUnder = x => roofTop(x) - DIM.roofT / cos(atan2(TANP, 1)) - .004;  // underside of the roof boards

// surface kind per vertex (aM): 0 painted wood (falu) · 1 raw weathered wood · 2 fresh wood (cut, splinters) · 3 iron · 4 paper · 5 smooth · 6 darkness (hole)
const M_PAINT = 0, M_WOOD = 1, M_CUT = 2, M_IRON = 3, M_PAPER = 4, M_PLAIN = 5, M_DARK = 6;
// aB = (snow bounce, sky light, lantern light): outside, inside, bench shadow
const B_OUT = [1, 1, 0], B_IN = [.18, .16, 1], B_EDGE = [.6, .55, .7], B_DEEP = [.05, .05, .6];

// ── palette (linear; the post pass raises saturation × 1.4, hence muted) ──
const C = (() => { const P = L.PAL, c = lin; return {
  falu: mix3(c('#7c3027'), c('#6d5550'), .18), faluD: c('#55221c'), faluF: mix3(c('#7c3027'), c('#8a7a78'), .5),
  grey: c('#7a7f87'), greyD: c('#585c64'), greyL: c('#9a9fa7'),
  weath: mix3(c('#74614f'), c('#7c7974'), .6), weathD: mix3(c('#58483b'), c('#5e5b57'), .55),   // grey-brown boards, not yellow-brown
   door: c('#66707c'), doorD: c('#545b65'), doorL: c('#848c97'),
  wood: c(P.wood), woodD: c(P.woodDark), woodL: c(P.woodLight), inner: mix3(mix3(c(P.wood), c(P.woodDark), .55), c('#5b5650'), .55), cut: c(P.logEnd), cutL: mix3(c(P.logEnd), c(P.trim), .45),
  iron: c('#24221f'), ironL: c('#3a3733'), paper: c('#d8cfbc'), dark: [.012, .010, .009], frost: c('#dfe6ee'), stock: mix3(c(P.stockSoviet), c('#5c4a44'), .62), stockD: mul3(c(P.stockSoviet), .6),
  steel: c(P.gunSteel), steelL: c(P.gunSteelLight), leather: c(P.leather), copper: c('#b0744e') }; })();

// ── mesh collector: position, normal (optionally fixed), color, aUv (along the grain, across; m), aM (kind), aB (bounce, sky, lantern) ──
class Geo {
  constructor() { this.p = []; this.n = []; this.f = []; this.c = []; this.u = []; this.m = []; this.b = []; this.i = []; this.mat = M_WOOD; this.bk = B_OUT; }
  get tris() { return this.i.length / 3; }
  set(mat, bk) { this.mat = mat; if (bk) this.bk = bk; return this; }
  v(x, y, z, c, u = 0, w = 0, n = null, mat = this.mat, bk = this.bk) {
    this.p.push(x, y, z); if (n) { this.n.push(n[0], n[1], n[2]); this.f.push(1); } else { this.n.push(0, 1, 0); this.f.push(0); }
    this.c.push(c[0], c[1], c[2]); this.u.push(u, w); this.m.push(mat); this.b.push(bk[0], bk[1], bk[2]); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  warp(fn, from = 0) { const p = this.p, v = [0, 0, 0]; for (let k = from * 3; k < p.length; k += 3) { v[0] = p[k]; v[1] = p[k + 1]; v[2] = p[k + 2]; fn(v); p[k] = v[0]; p[k + 1] = v[1]; p[k + 2] = v[2]; } }
  build() {
    const g = new THREE.BufferGeometry(), nv = this.p.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 1)); g.setAttribute('aB', new THREE.Float32BufferAttribute(this.b, 3));
    g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeVertexNormals();
    const N = g.attributes.normal; for (let k = 0; k < nv; k++) if (this.f[k]) N.setXYZ(k, this.n[k * 3], this.n[k * 3 + 1], this.n[k * 3 + 2]);
    g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
  buildSnow() { const g = new THREE.BufferGeometry(), nv = this.p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}
const colOf = (col, ...a) => typeof col === 'function' ? col(...a) : col;
// adds finished geometry (position + normal) with matrix M; color / kind / aB / uv as a constant or a function of the local point (x, y, z, nx, ny, nz)
function addGeom(G, geo, M, { col = [.5, .5, .5], mat, bk, uv } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(M), v = V3(), n = V3(), base = G.p.length / 3;
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); const a = [v.x, v.y, v.z, n.x, n.y, n.z]; v.applyMatrix4(M); n.applyMatrix3(nm).normalize();
    const t = uv ? uv(...a) : [a[1], a[0]]; G.v(v.x, v.y, v.z, colOf(col, ...a), t[0], t[1], [n.x, n.y, n.z], mat === undefined ? G.mat : colOf(mat, ...a), bk === undefined ? G.bk : colOf(bk, ...a)); }
  for (let i = 0; i < P.count; i += 3) G.tri(base + i, base + i + 1, base + i + 2);
  if (g !== geo) g.dispose(); geo.dispose();
}
// board = extruded outline [[a, y] …] (in the board plane) to depth d with bevel b; the front face is at z = d, the back at z = 0. holes = [[[a, y] …] …]
function slab(pts, d, b = .004, holes = [], curve = 3, tess = 0) {
  const S = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const h of holes) S.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const bt = min(b, d * .3), g = new THREE.ExtrudeGeometry(S, { depth: d - 2 * bt, bevelEnabled: bt > 0, bevelThickness: bt, bevelSize: bt, bevelOffset: -bt, bevelSegments: 2, curveSegments: curve, steps: 1 });
  g.translate(0, 0, bt); return tess > 0 ? new TessellateModifier(tess, 8).modify(g) : g;   // tess: longest edge (m), so that the nonlinear wall bend also works inside the board
}
// wall / board basis: axis a (horizontal along the wall), y up, n = outward normal; origin o = point on the face at a = 0, y = 0. Right-handed: a × y = n
const basis = (o, a, n, depth = 0) => { const A = V3(...a), Y = V3(0, 1, 0), Nn = V3(...n); return new THREE.Matrix4().makeBasis(A, Y, Nn).setPosition(o[0] - n[0] * depth, o[1] - n[1] * depth, o[2] - n[2] * depth); };
// vertical outline line with intermediate points (for the wall bend)
const vline = (a, y0, y1, step = .3) => { const n = max(1, ceil(abs(y1 - y0) / step)); return seq(n + 1, k => [a, lerp(y0, y1, k / n)]); };
// tube along points (fittings, icicles, hinges): rad = number | fn(s); col = color | fn(s, angle)
function tube(G, pts, rad, sides, col, { ref = [0, 1, 0], capA = true, capB = true } = {}) {
  const m = pts.length - 1, rings = [];
  for (let k = 0; k <= m; k++) { const q0 = pts[max(k - 1, 0)], q1 = pts[min(k + 1, m)]; let tx = q1[0] - q0[0], ty = q1[1] - q0[1], tz = q1[2] - q0[2]; const tl = hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    let d = ref[0] * tx + ref[1] * ty + ref[2] * tz, ax = ref[0] - tx * d, ay = ref[1] - ty * d, az = ref[2] - tz * d, al = hypot(ax, ay, az);
    if (al < 1e-3) { const e = abs(tx) < .9 ? [1, 0, 0] : [0, 0, 1]; d = e[0] * tx + e[1] * ty + e[2] * tz; ax = e[0] - tx * d; ay = e[1] - ty * d; az = e[2] - tz * d; al = hypot(ax, ay, az); }
    ax /= al; ay /= al; az /= al; const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax, s = k / m, r = typeof rad === 'function' ? rad(s) : rad, ring = [];
    for (let j = 0; j < sides; j++) { const a = j / sides * TAU, cs = cos(a), sn = sin(a); ring.push(G.v(pts[k][0] + (ax * cs + bx * sn) * r, pts[k][1] + (ay * cs + by * sn) * r, pts[k][2] + (az * cs + bz * sn) * r, colOf(col, s, j / sides), s, a * r)); }
    rings.push(ring); }
  for (let k = 0; k < m; k++) for (let j = 0; j < sides; j++) { const j1 = (j + 1) % sides; G.quad(rings[k][j], rings[k][j1], rings[k + 1][j1], rings[k + 1][j]); }
  const cap = (k, sg) => { const c = G.v(pts[k][0], pts[k][1], pts[k][2], colOf(col, k ? 1 : 0, 0), k ? 1 : 0, 0); for (let j = 0; j < sides; j++) { const j1 = (j + 1) % sides; if (sg > 0) G.tri(c, rings[k][j], rings[k][j1]); else G.tri(c, rings[k][j1], rings[k][j]); } };
  if (capA) cap(0, -1); if (capB) cap(m, 1);
}
// lumpy ellipsoid (snow clump): aSnow (occlusion of the underside) in the color
function blob(G, c, rad, nu, nv, { lat0 = -PI / 2, lump = .15, ph = 0, flat = 1, dark = .4 } = {}) {
  const rings = [];
  for (let i = 0; i <= nv; i++) { const lat = lerp(lat0, PI / 2, i / nv), cl = cos(lat), sl = sin(lat), ring = [];
    for (let j = 0; j < nu; j++) { const lon = j / nu * TAU, k = 1 + lump * (sin(lon * 2 + ph) * cos(lat * 2 + ph * 1.7) * .45 + sin(lon * 3 + ph * 2.3 + lat * 3) * .3 + (fbm(cos(lon) * 1.6 + ph, sin(lon) * 1.6 + lat * 1.4 + ph * 3, 3) - .5) * 1.2);
      ring.push(G.v(c[0] + rad[0] * k * cl * cos(lon), c[1] + rad[1] * k * (sl < 0 ? sl * flat : sl), c[2] + rad[2] * k * cl * sin(lon), [dark * (1 - bump((sl + .2) / .6)), 0, 0])); }
    rings.push(ring); }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const j1 = (j + 1) % nu; G.quad(rings[i][j1], rings[i][j], rings[i + 1][j], rings[i + 1][j1]); }
}
// surface from parameters f(u, v, i, j) → [x, y, z, aSnow]
function surf(G, nu, nv, f, closedU = false) {
  const cu = closedU ? nu : nu + 1, ids = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) { const p = f(i / nu, j / nv, i, j); ids.push(G.v(p[0], p[1], p[2], p[3] || [0, 0, 0])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = ids[j * cu + i], b = ids[j * cu + (i + 1) % cu], c = ids[(j + 1) * cu + i], d = ids[(j + 1) * cu + (i + 1) % cu]; G.tri(a, c, b); G.tri(b, c, d); }
}
// icicle: wavy cone pointing down
function icicle(I, x, y, z, len, r, ph = 0) { tube(I, seq(6, k => [x + .0025 * sin(k * 1.7 + ph), y - len * k / 5, z + .0025 * cos(k * 2.1 + ph)]), s => r * pow(1 - s, 1.35) * (1 + .22 * sin(s * 11 + ph)) + .0012, 7, s => mix3([.80, .88, .98], [.46, .64, .90], pow(s, .6)), { ref: [1, 0, 0], capA: false }); }

// ── heart: classic curve, area centroid at the origin, width DIM.heartW ──
const HEART = (() => { const n = 160, raw = seq(n, i => { const t = i / n * TAU; return [16 * pow(sin(t), 3), 13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)]; });
  let A = 0, cx = 0, cy = 0; for (let i = 0; i < n; i++) { const a = raw[i], b = raw[(i + 1) % n], w = a[0] * b[1] - b[0] * a[1]; A += w; cx += (a[0] + b[0]) * w; cy += (a[1] + b[1]) * w; } cy /= 3 * A;
  const k = DIM.heartW / 32, pts = raw.map(p => [p[0] * k, (p[1] - cy) * k]);
  return { pts, k, cy, tip: [0, (-17 - cy) * k], notch: [0, (5 - cy) * k], top: (11.6 - cy) * k, half: n / 2 }; })();
// distance of a point from the heart outline (to recognise the cut faces)
const heartDist = (x, y) => { let d = 1e9; const P = HEART.pts; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)); d = min(d, hypot(x - a[0] - dx * t, y - a[1] - dy * t)); } return d; };

// ── materials ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// Outhouse wood: vertex color + per-pixel drawing (grain, worn falu paint, growth rings on the cut, frost near the ground) and three extra lights:
//  SNOW BOUNCE (as the farm: surfaces facing sideways and down), SKY LIGHT damped inside (aB.y), LANTERN inside as a custom term in the shader (aB.z): no three.js point light,
//  so the warm light does not pass through the wall onto the snow in front of the door and nothing extra is drawn into the shadow map.
const MATS = new WeakMap();
function mats(ctx) {
  let M = MATS.get(ctx); if (M) return M;
  const uB = { value: new THREE.Color() }, uLamp = { value: V3(0, -1e4, 0) }, uLampC = { value: new THREE.Color(0, 0, 0) };
  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, metalness: 0 }); wood.customProgramCacheKey = () => 'oh-outhouse'; wood.name = 'outhouse';
  wood.onBeforeCompile = sh => { sh.uniforms.uOhB = uB; sh.uniforms.uOhLamp = uLamp; sh.uniforms.uOhLampC = uLampC;
    sh.vertexShader = 'attribute float aM; attribute vec2 aUv; attribute vec3 aB; uniform vec3 uOhLamp; varying float vM; varying vec2 vU; varying vec3 vBk, vLampV, vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = aM; vU = aUv; vBk = aB; vLampV = (viewMatrix * vec4(uOhLamp, 1.)).xyz; vWp = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = /* glsl */`uniform vec3 uOhB, uOhLampC; varying float vM; varying vec2 vU; varying vec3 vBk, vLampV, vWp;
      float oh21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float ohn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(oh21(i), oh21(i + vec2(1., 0.)), f.x), mix(oh21(i + vec2(0., 1.)), oh21(i + vec2(1., 1.)), f.x), f.y); }
      ` + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      { vec2 fw = fwidth(vU); float fd = smoothstep(.9, .15, fw.y * 55.);
        float g1 = ohn(vec2(vU.x * 1.3, vU.y * 48.)) * .55 + ohn(vec2(vU.x * 3.7 + 4.1, vU.y * 120.)) * .3 + ohn(vec2(vU.x * 9. + 1.3, vU.y * 260.)) * .15;   // grain along the board
        float ln = smoothstep(.62, .78, ohn(vec2(vU.x * .9 + 7.7, vU.y * 34. + .6 * sin(vU.x * 2.3 + vU.y * 9.)))) * fd;                                 // dark growth rings (lines)
        if (vM < .5) {                                                      // painted wood (falu): worn paint showing grey wood through, vertical streaks
          float wr = smoothstep(.60, .86, ohn(vec2(vU.x * 1.1 + 3.1, vU.y * 9. + 1.7)) * .7 + ohn(vec2(vU.x * 6. + 9., vU.y * 30.)) * .3);
          float l = dot(diffuseColor.rgb, vec3(.3, .55, .15)); vec3 bare = vec3(l) * vec3(1.05, 1.0, .96) + .035;
          diffuseColor.rgb = mix(diffuseColor.rgb, bare, wr * .6); diffuseColor.rgb *= 1. + fd * .20 * (g1 - .5) - .16 * ln * wr;
          diffuseColor.rgb *= 1. - .06 * smoothstep(.55, .9, ohn(vec2(vU.y * 22., vU.x * .7)));
        } else if (vM < 1.5) {                                              // raw weathered wood: strong grain and lines
          diffuseColor.rgb *= 1. + fd * .42 * (g1 - .5) - .30 * ln;
        } else if (vM < 2.5) {                                              // fresh wood (heart cut, splinters)
          diffuseColor.rgb *= 1. + fd * .16 * (g1 - .5);
        } else if (vM < 3.5) { diffuseColor.rgb *= .88 + .24 * ohn(vU * 90.); }   // wrought iron
        else if (vM < 4.5) {                                                // paper: lines of print
          float row = step(.45, fract(vU.x * 95.)) * step(.2, ohn(vec2(floor(vU.x * 95.), floor(vU.y * 40.)))) * step(.08, fract(vU.y * 9.5)); diffuseColor.rgb *= 1. - .42 * row * fd;
        } }`).replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
      { reflectedLight.indirectDiffuse *= vBk.y; reflectedLight.indirectSpecular *= vBk.y;
        vec3 upV = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); reflectedLight.indirectDiffuse += uOhB * ((.5 - .5 * dot(normal, upV)) * vBk.x) * BRDF_Lambert(material.diffuseColor);
        if (vBk.z > 0.) { vec3 Lv = vLampV - geometryPosition; float d2 = dot(Lv, Lv), nl = dot(normal, Lv * inversesqrt(d2));
          float irr = (max(nl, 0.) * .82 + .18 * clamp(nl * .5 + .5, 0., 1.)) / (d2 + .02);
          reflectedLight.directDiffuse += uOhLampC * irr * vBk.z * BRDF_Lambert(material.diffuseColor); } }`); };
  wood.onBeforeRender = () => { uB.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity * max(ctx.sunDir.y, 0) * (ctx.sun.visible ? 1 : 0) * .86); uB.value.b *= .92; };
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55 }); steel.name = 'outhouse:steel';
  const leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0, side: THREE.DoubleSide }); leather.name = 'outhouse:leather';
  const ice = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .12, metalness: 0, emissive: '#5f86b4', emissiveIntensity: .16, envMapIntensity: 1.8 }); ice.name = 'outhouse:ice';
  const glowTex = ctx.util.canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,232,178,1)'); gr.addColorStop(.25, 'rgba(255,168,74,.94)'); gr.addColorStop(.6, 'rgba(240,100,30,.40)'); gr.addColorStop(1, 'rgba(220,70,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const additive = m => { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };
  const glowIn = additive(new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(3.6, 2.05, .85), opacity: 1, side: THREE.FrontSide })); glowIn.name = 'outhouse:glowIn';
  const glowOut = additive(new THREE.MeshBasicMaterial({ map: glowTex, color: new THREE.Color(1.0, .58, .24), opacity: .3, side: THREE.DoubleSide })); glowOut.name = 'outhouse:glowOut';
  const snowFallback = new THREE.MeshStandardMaterial({ color: L.PAL.snow, roughness: .92, metalness: 0, side: THREE.DoubleSide });
  M = { wood, steel, leather, ice, glowIn, glowOut, uB, uLamp, uLampC, snowFallback, shadowOnly: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }) };
  MATS.set(ctx, M); return M;
}

// foreign material (paper) gets the lantern light and the damped sky light like the wood inside (double-sided: |n · l|)
function lampify(ctx, m, bk = B_IN) { const M = mats(ctx);
  m.onBeforeCompile = sh => { sh.uniforms.uOhLamp = M.uLamp; sh.uniforms.uOhLampC = M.uLampC;
    sh.vertexShader = 'uniform vec3 uOhLamp; varying vec3 vLampV;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLampV = (viewMatrix * vec4(uOhLamp, 1.)).xyz;');
    sh.fragmentShader = 'uniform vec3 uOhLampC; varying vec3 vLampV;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { reflectedLight.indirectDiffuse *= ${bk[1].toFixed(3)}; reflectedLight.indirectSpecular *= ${bk[1].toFixed(3)}; vec3 Lv = vLampV - geometryPosition; float d2 = dot(Lv, Lv), nl = dot(normal, Lv * inversesqrt(d2));
        reflectedLight.directDiffuse += uOhLampC * ((abs(nl) * .82 + .18) / (d2 + .02)) * ${bk[2].toFixed(3)} * BRDF_Lambert(material.diffuseColor); }`); };
  m.customProgramCacheKey = () => 'oh-lamp-' + bk.join(','); return m; }

// ── shared kits (kit/snow, props/gear, props/cartridge) ──
const KITS = new WeakMap();
const has = async p => { try { return (await fetch(p + '.js', { method: 'HEAD' })).ok; } catch (e) { return false; } };
export async function prep(ctx) {
  if (KITS.has(ctx)) return KITS.get(ctx);
  const K = { SN: SNOW, GEAR: null, CART: null, TREES }, load = async p => { try { return await import(p); } catch (e) { return null; } };
  K.GEAR = await load('../props/winter_gear.js'); K.CART = await load('../props/cartridge.js');
  KITS.set(ctx, K); return K;
}
function snowMat(ctx) {
  const K = KITS.get(ctx) || {}, M = mats(ctx); if (K.snowM) return K.snowM; let m = null;
  try { if (K.SN && K.SN.snowMaterial) { m = K.SN.snowMaterial(ctx, { ripple: .12 }); m.side = THREE.DoubleSide; } } catch (e) { m = null; }
  m = m || M.snowFallback; if (KITS.has(ctx)) K.snowM = m; return m;
}
function snowMesh(ctx, S, name, cast = true) {
  const m = new THREE.Mesh(S.buildSnow(), snowMat(ctx)); m.receiveShadow = true; m.castShadow = false; m.name = name;
  if (cast) { const p = new THREE.Mesh(m.geometry, mats(ctx).shadowOnly); p.position.y = -.02; p.castShadow = true; p.name = name + ':shadow'; m.add(p); }
  return m;
}
const woodMesh = (ctx, G, name, mat) => { const m = new THREE.Mesh(G.build(), mat || mats(ctx).wood); m.castShadow = m.receiveShadow = true; m.name = name; return m; };
function capOf(ctx, o) {
  const K = KITS.get(ctx) || {};
  if (K.SN && K.SN.cap) { try { return K.SN.cap(ctx, { mat: snowMat(ctx), ...o }).group; } catch (e) { console.warn('outhouse: snow cap failed: ' + (e && e.message)); } }
  const S = new Geo(), { w = 1, d = .5, t = .12, base = () => 0 } = o, n = 30;
  surf(S, n, n, (u, v) => { const x = (u - .5) * (w + t * .5), z = (v - .5) * (d + t * .5), e = min(1 - abs(u * 2 - 1), 1 - abs(v * 2 - 1)), k = sst(0, .22, e); return [x, base(clamp(x, -w / 2, w / 2), clamp(z, -d / 2, d / 2)) + t * (k * (.8 + .4 * fbm(x * 1.3 + 5, z * 1.3, 2)) - .25 * (1 - k)), z, [.4 * (1 - k), 0, 0]]; });
  const g = new THREE.Group(); g.add(snowMesh(ctx, S, 'snowCap')); return g;
}

// ── position and rotation of the outhouse in the world: door facing the muzzle of the sniper's rifle ──
export function place() {
  const O = L.OUTHOUSE || { x: 360, z: 12 }, mz = L.P.rifle.muzzle, dx = mz[0] - O.x, dz = mz[2] - O.z, dl = hypot(dx, dz);
  return { x: O.x, z: O.z, yaw: atan2(dx / dl, dz / dl), out: [dx / dl, dz / dl] };
}
export function sideSun(deg = 32) { const s = L.STATES.gold.sun, r = hypot(s.x, s.z), a = atan2(s.z, s.x) - deg * PI / 180; return V3(r * cos(a), s.y, r * sin(a)).normalize(); }
export const SUN_SIDE = sideSun(32);

// ═══ BUILD ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
export async function build(ctx, o = {}) {
  const K = await prep(ctx), M = mats(ctx), { seed = 56, ground = null, rifle: wantRifle = true, lantern: wantLantern = true, snow = 1, trees: wantTrees = true } = o;
  const R = rng(seed * 7919 + 13), D = DIM, hw = D.W / 2, hd = D.D / 2, t = D.t, pl = place();
  const gH = ground ? (ground.hAt ? (x, z) => ground.hAt(x, z) : ground) : L.groundH, y0 = gH(pl.x, pl.z);
  const group = new THREE.Group(); group.name = 'outhouse'; group.position.set(pl.x, y0, pl.z); group.rotation.y = pl.yaw; group.updateMatrixWorld(true);
  const house = new THREE.Group(); house.name = 'outhouse:house'; group.add(house);
  const tilt = new THREE.Group(); tilt.name = 'outhouse:tilt'; tilt.rotation.z = -.024; tilt.rotation.x = .006; house.add(tilt);   // fairy-tale tilt of the whole structure (≈ 1°)
  const toW = (x, y, z, from = group) => { from.updateMatrixWorld(true); return V3(x, y, z).applyMatrix4(from.matrixWorld); };
  const gyL = (x, z) => { const v = V3(x, 0, z).applyMatrix4(group.matrixWorld); return gH(v.x, v.z) - y0; };   // ground height in outhouse-local coordinates
  const G = new Geo(), S = new Geo(), I = new Geo(), ST = new Geo(), LE = new Geo();
  const faded = () => R() < .22 ? .55 + .35 * R() : R() * .25;
  // one wall board: [a0, a1] on a wall with basis B, y from yb to the top top(a) (a function: gable) or a number, kind: paint or raw wood
  const wallBoard = (B, a0, a1, yb, top, { kind = M_WOOD, base = null, inner = C.inner, dz = 0, rot = 0, depth = t, bkOut = B_OUT } = {}) => {
    if (!base) base = R() < .3 ? C.weathD : C.weath;
    const tp = typeof top === 'function' ? top : () => top, am = (a0 + a1) / 2, pts = [];
    pts.push([a0, yb + .012 * (R() - .5)], [a1, yb + .012 * (R() - .5)]);
    pts.push(...vline(a1, yb, tp(a1)).slice(1, -1)); if (a0 < 0 && a1 > 0 && typeof top === 'function') pts.push([a1, tp(a1)], [0, tp(0)], [a0, tp(a0)]); else pts.push([a1, tp(a1)], [a0, tp(a0)]); pts.push(...vline(a0, tp(a0), yb).slice(1, -1));
    const yc = 1, cr = cos(rot), sr = sin(rot), P2 = pts.map(([a, y]) => [am + (a - am) * cr - (y - yc) * sr, yc + (a - am) * sr + (y - yc) * cr]);
    const fade = kind === M_PAINT ? faded() : 0, tint = .86 + .26 * R(), hue = R(), uo = R() * 9;
    const outC = mul3(kind === M_PAINT ? mix3(mix3(base, C.faluD, hue * .45), C.faluF, fade) : mix3(base, R() < .5 ? C.greyD : C.greyL, hue * .32), tint), inC = mul3(inner, .78 + .36 * R());
    addGeom(G, slab(P2, depth, .0042, [], 3, .17), new THREE.Matrix4().multiplyMatrices(B, new THREE.Matrix4().makeTranslation(0, 0, dz)), {
      col: (x, y, z, nx, ny, nz) => { const fr = .35 * (1 - sst(.02, .3, y)) * (nz > -.5 ? 1 : .2); return mix3(nz > .5 ? mul3(outC, 1 - .1 * (1 - sst(0, .5, y))) : nz < -.5 ? inC : mul3(outC, .5), C.frost, fr); },
      mat: (x, y, z, nx, ny, nz) => nz < -.5 ? M_WOOD : nz > .5 ? kind : M_WOOD, bk: (x, y, z, nx, ny, nz) => nz < -.5 ? B_IN : nz > .5 ? bkOut : B_EDGE, uv: (x, y) => [y + uo, x - am] });
  };
  const FRONT = basis([0, 0, hd], [1, 0, 0], [0, 0, 1], t), BACK = basis([0, 0, -hd], [-1, 0, 0], [0, 0, -1], t), RIGHT = basis([hw, 0, 0], [0, 0, -1], [1, 0, 0], t), LEFT = basis([-hw, 0, 0], [0, 0, 1], [-1, 0, 0], t);
  const gable = a => roofUnder(a), eaveTop = roofUnder(hw) - .01;
  // a row of boards from a0 to a1 (widths 0.11–0.17 m, gaps 3–6 mm)
  const run = (B, a0, a1, yb, top, opt) => { let a = a0; while (a < a1 - .03) { let w = .115 + .055 * R(); if (a1 - (a + w) < .07) w = a1 - a; const g = .003 + .003 * R(); wallBoard(B, a + g / 2, a + w - g / 2, yb, top, { rot: (R() - .5) * .016, dz: (R() - .5) * .006, ...opt }); a += w; } };
  // ── walls: front (door), back, sides ──
  const ox = D.ow / 2, cw = .078;
  run(FRONT, -hw, -ox, -.04, gable); run(FRONT, ox, hw, -.04, gable);
  run(FRONT, -ox, ox, D.oy1 + .002, gable);
  run(BACK, -hw, hw, -.04, gable);
  run(RIGHT, -hd + t, hd - t, -.04, eaveTop); run(LEFT, -hd + t, hd - t, -.04, eaveTop);
  const wallEnd = G.p.length / 3;
  // door frame (grey boards around the opening on the face) and threshold
  const FR = basis([0, 0, hd + .024], [1, 0, 0], [0, 0, 1], .024), grey = () => mul3(mix3(C.grey, R() < .5 ? C.greyD : C.greyL, R() * .6), .85 + .25 * R()), trimOpt = { mat: M_WOOD, bk: B_OUT };
  const trim = (pts, M4, c, depth = .024, b = .004) => { const uo = R() * 9; addGeom(G, slab(pts, depth, b), M4, { col: (x, y, z, nx, ny, nz) => mix3(nz > .5 ? c : mul3(c, .9), C.frost, .3 * (1 - sst(.02, .25, y))), ...trimOpt, uv: (x, y) => [y + uo, x] }); };
  trim([[-ox - cw, .02], [-ox, .02], ...vline(-ox, .02, D.oy1 + .075).slice(1), [-ox - cw, D.oy1 + .075]], FR, grey());
  trim([[ox, .02], [ox + cw, .02], ...vline(ox + cw, .02, D.oy1 + .075).slice(1), [ox, D.oy1 + .075]], FR, grey());
  trim([[-ox - cw - .02, D.oy1], [ox + cw + .02, D.oy1], [ox + cw + .02, D.oy1 + .085], [-ox - cw - .02, D.oy1 + .085]], new THREE.Matrix4().multiplyMatrices(FR, new THREE.Matrix4().makeTranslation(0, 0, .002)), grey(), .026);
  for (const sx of [-1, 1, 0]) { const uo = R() * 9, z0 = hd - t - .014, dz2 = t + .015, c = mul3(grey(), .82);   // reveal: boards at the sides and above the opening (wood shows in the gap by the door, not the interior)
    const pts = sx ? (sx > 0 ? [[ox - .002, D.oy0], [ox + .014, D.oy0], [ox + .014, D.oy1 + .014], [ox - .002, D.oy1 + .014]] : [[-ox - .014, D.oy0], [-ox + .002, D.oy0], [-ox + .002, D.oy1 + .014], [-ox - .014, D.oy1 + .014]]) : [[-ox, D.oy1 - .002], [ox, D.oy1 - .002], [ox, D.oy1 + .014], [-ox, D.oy1 + .014]];
    addGeom(G, slab(pts, dz2, .003), new THREE.Matrix4().makeTranslation(0, 0, z0), { col: c, mat: M_WOOD, bk: B_EDGE, uv: (a, y) => sx ? [y + uo, a] : [a + uo, y] }); }
  { const uo = R() * 9; addGeom(G, slab([[-.04, -ox - .01], [.10, -ox - .01], [.10, ox + .01], [-.04, ox + .01]], .045, .005), new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0)).setPosition(0, D.oy0 - .045, hd - .06), { col: mul3(C.greyD, .9), mat: M_WOOD, bk: B_EDGE, uv: (x, y) => [y + uo, x] }); }   // threshold
  // ── interior: corner posts, runners, tie beams, rafters, back wall lining, floor, bench with a hole, lid ──
  G.set(M_WOOD, B_IN); const raw = () => mul3(C.inner, .8 + .4 * R()), beam = (x0, y0, z0, x1, y1, z1, sx, sy, b = .006) => { const p0 = V3(x0, y0, z0), p1 = V3(x1, y1, z1), d = p1.clone().sub(p0), len = d.length(); d.normalize();
      const up = abs(d.y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0), s = V3().crossVectors(d, up).normalize(), u = V3().crossVectors(s, d).normalize(), uo = R() * 9, c = raw();
      addGeom(G, slab([[-sx / 2, 0], [sx / 2, 0], [sx / 2, len], [-sx / 2, len]], sy, b), new THREE.Matrix4().makeBasis(s, d, u).setPosition(p0.clone().addScaledVector(u, -sy / 2)), { col: c, mat: M_WOOD, bk: B_IN, uv: (x, y) => [y + uo, x] }); };
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) beam(sx * (hw - t - .03), 0, zParam * (hd - t - .03), sx * (hw - t - .03), zParam > 0 ? D.oy1 + .06 : eaveTop - .02, zParam * (hd - t - .03), .06, .06);
  for (const y of [.14, 1.0, 1.76]) for (const sx of [-1, 1]) beam(sx * (hw - t - .02), y, -hd + t + .06, sx * (hw - t - .02), y, hd - t - .06, .055, .04);
  for (const y of [.14, D.oy1 + .03]) for (const sx of [-1, 1]) beam(sx * (ox + .005), y, hd - t - .02, sx * (hw - t - .06), y, hd - t - .02, .05, .04);
  for (const zParam of [-1, 1]) beam(-hw + t, eaveTop - .05, zParam * (hd - t - .04), hw - t, eaveTop - .05, zParam * (hd - t - .04), .07, .05);
  for (const sx of [-1, 1]) for (const z of [-hd + .05, 0, hd - .05]) beam(0, roofUnder(0) - .045, z, sx * (hw + .02), roofUnder(hw + .02) - .045, z, .05, .06);
  { const z0 = -hd + t, nb = 9; for (let k = 0; k < nb; k++) { const y = D.benchH + .02 + k * .156, h = .161 + .004 * R(); if (y > eaveTop - .1) break; const uo = R() * 9, c = mul3(mix3(C.inner, C.wood, .35), .8 + .38 * R());
      addGeom(G, slab([[-hw + t, 0], [hw - t, 0], [hw - t, h], [-hw + t, h]], .018, .004, [], 3, .22), new THREE.Matrix4().makeTranslation((R() - .5) * .004, y, z0 + (k % 2) * .0012), { col: c, mat: M_WOOD, bk: B_IN, uv: (x, y) => [x + uo, y] }); } }
  // floor: boards front to back, slightly above the snow, sticking out at the front like a step
  const FLAT = new THREE.Matrix4().makeBasis(V3(1, 0, 0), V3(0, 0, -1), V3(0, 1, 0));   // horizontal board: outline (a, b) → (x = a, z = −b), thickness upward
  { let x = -hw + .01; while (x < hw - .02) { const w = .10 + .04 * R(), x1 = min(x + w, hw - .01), uo = R() * 9, c = mul3(mix3(C.inner, C.greyD, .3), .75 + .35 * R());
      addGeom(G, slab([[x + .003, -(hd + .02 + .02 * R())], [x1 - .003, -(hd + .02)], [x1 - .003, hd], [x + .003, hd]], .025, .004), FLAT.clone().setPosition(0, D.floorY - .025, 0), { col: c, mat: M_WOOD, bk: B_IN, uv: (a, b) => [b + uo, a] }); x = x1; } }
  // bench: top board with a round opening, front wall of boards, the opening is dark below
  const zB = -hd + t + .018, zF = zB + D.benchD, holeZ = zB + .26, zc = (zB + zF) / 2, hb = -(holeZ - zc);
  { const hole = seq(40, i => { const a = -i / 40 * TAU; return [D.holeR * cos(a), hb + D.holeR * sin(a)]; }), hz = (zF - zB) / 2;
    addGeom(G, slab([[-hw + t, -hz - .01], [hw - t, -hz - .01], [hw - t, hz + .03], [-hw + t, hz + .03]], .03, .005, [hole], 12), FLAT.clone().setPosition(0, D.benchH - .03, zc),
      { col: (x, y, z, nx, ny, nz) => abs(nz) < .5 && hypot(x, y - hb) < D.holeR + .006 ? mul3(C.wood, .7) : mul3(mix3(C.wood, C.inner, .4), 1.05), mat: M_WOOD, bk: B_IN, uv: (a, b) => [a, b] });
    for (let k = 0; k < 3; k++) { const y = .05 + k * .127, uo = R() * 9; addGeom(G, slab([[-hw + t, 0], [hw - t, 0], [hw - t, .122], [-hw + t, .122]], .022, .004), new THREE.Matrix4().makeTranslation(0, y, zF), { col: mul3(C.inner, .8 + .3 * R()), mat: M_WOOD, bk: B_IN, uv: (x, y) => [x + uo, y] }); }
    G.set(M_DARK, B_DEEP); surf(G, 24, 3, (u, v) => { const a = u * TAU, r = D.holeR * (1 - .08 * v); return [r * cos(a), D.benchH - .03 - v * .32, holeZ + r * sin(a), C.dark]; }, true);
    // lid of the hole (lies on the bench on the right)
    G.set(M_WOOD, B_IN); addGeom(G, slab(seq(28, i => { const a = i / 28 * TAU; return [.135 * cos(a), .135 * sin(a)]; }), .022, .005, [], 8), FLAT.clone().setPosition(hw - t - .2, D.benchH, holeZ + .04), { col: mul3(C.wood, .9), mat: M_WOOD, bk: B_IN, uv: (a, b) => [a, b] });
    beam(hw - t - .2 - .05, D.benchH + .022, holeZ + .04, hw - t - .2 + .05, D.benchH + .022, holeZ + .04, .03, .028); }
  // ── roof: boards along the ridge on both sides, gable trim, eave boards ──
  const ze0 = -hd - D.ovG, ze1 = hd + D.ovG, xe = hw + D.ovS;
  for (const sg of [-1, 1]) { const nn = hypot(1, TANP), A = V3(sg / nn, -TANP / nn, 0), Yl = V3(0, 0, -sg), Nn = V3().crossVectors(A, Yl), sl = xe * nn, O = V3(0, DIM.ridge, 0).addScaledVector(Nn, -DIM.roofT), BR = new THREE.Matrix4().makeBasis(A, Yl, Nn);
    let s = 0; while (s < sl - .02) { const w = min(.15 + .03 * R(), sl - s), uo = R() * 9, c = mul3(mix3(C.greyD, C.grey, R() * .6), .75 + .25 * R()), lift = .004 * R(), inside = s + w < (hw - .02) * nn;
      addGeom(G, slab([[s, ze0 - .012 * R()], [s + w - .004, ze0 - .012 * R()], [s + w - .004, ze1 + .012 * R()], [s, ze1 + .012 * R()]], D.roofT, .004, [], 3, .26), BR.clone().setPosition(O.x, O.y + lift, O.z),
        { col: (x, y, z, nx, ny, nz) => nz < -.5 ? mul3(c, .8) : c, mat: M_WOOD, bk: (x, y, z, nx, ny, nz) => nz < -.5 ? (inside ? B_IN : [.9, .55, 0]) : B_OUT, uv: (x, y) => [y + uo, x] });
      s += w; }
    // gable trim (front and back): board along the roof edge in the gable plane, top 2 cm above the roof
    for (const fz of [1, -1]) { const z = fz * (ze1 + .014), len = (xe + .03) * nn, U = V3(sg * TANP / nn, 1 / nn, 0), c = mul3(grey(), .92), uo = R() * 9;
      const sb = fz * sg, Bm = new THREE.Matrix4().makeBasis(A, U.clone().multiplyScalar(sb), V3(0, 0, fz)), yy = sb > 0 ? [-.088, .018] : [-.018, .088];   // A × U = (0, 0, sg): the sign of the y axis fixes the handedness
      addGeom(G, slab([[0, yy[0]], [len, yy[0]], [len, yy[1]], [0, yy[1]]], .024, .005), Bm.setPosition(0, DIM.ridge + .01, z).multiply(new THREE.Matrix4().makeTranslation(0, 0, -.014)), { col: c, mat: M_WOOD, bk: B_OUT, uv: (x, y) => [x + uo, y] }); }
    { const c = mul3(C.greyD, .95), uo = R() * 9; addGeom(G, slab([[ze0, -.10], [ze1, -.10], [ze1, .01], [ze0, .01]], .024, .004), new THREE.Matrix4().makeBasis(V3(0, 0, -sg), V3(0, 1, 0), V3(sg, 0, 0)).setPosition(sg * (xe + .004), roofTop(xe) - .004, 0), { col: c, mat: M_WOOD, bk: B_OUT, uv: (x, y) => [x + uo, y] }); } }
  // ── bend: narrowing toward the roof, slight belly of the walls (only away from the door), ridge sags a little ──
  const depthScaleAt = y => 1 - .03 * clamp(y / D.ridge) + .02 * sin(PI * clamp(y / D.eave));   // depth bend of the wall at height y (same as in the bend below)
  const warpFn = v => { const y = v[1], ty = clamp(y / D.ridge), kx = sst(.36, .55, abs(v[0])), sx = 1 + (-.05 * ty + .05 * sin(PI * clamp(y / D.eave)) * (y < D.eave ? 1 : 0)) * kx, zParam = depthScaleAt(y);
    v[0] *= sx; v[2] *= zParam; if (y > D.eave) v[1] -= .03 * (1 - pow(v[2] / (hd + D.ovG), 2)) * sst(D.eave, D.ridge, y); };
  G.warp(warpFn);
  void wallEnd;
  const body = woodMesh(ctx, G, 'outhouse:body'); tilt.add(body);
  // ── door: own group with the hinge axis; boards with a heart (heart halves in the two middle boards), battens along Z outside, hinges, handle ──
  const DG = new Geo(), dw = D.dw, dh = D.dh, dT = D.dT, hingeX = -dw / 2, door = new THREE.Group(); door.name = 'outhouse:door'; door.position.set(hingeX, D.dy0, hd + .006); tilt.add(door);
  const hY = D.heartY - D.dy0, hX = dw / 2, nP = 4, pw = dw / nP, dcol = () => mul3(mix3(C.door, R() < .5 ? C.doorD : C.doorL, R() * .45), .9 + .2 * R());
  const DM = new THREE.Matrix4().makeTranslation(0, 0, -dT);
  const heartL = HEART.pts.slice(HEART.half).concat([HEART.pts[0]]), heartR = HEART.pts.slice(0, HEART.half + 1);
  const doorBoard = (pts, c) => { const uo = R() * 9; addGeom(DG, slab(pts, dT, .0035, [], 6), DM, { col: (x, y, z, nx, ny, nz) => { const hd2 = heartDist(x - hX, y - hY); if (hd2 < .006 && abs(nz) < .6) return C.cut; return mix3(nz > .5 ? c : nz < -.5 ? mul3(mix3(c, C.inner, .4), .88) : mul3(c, .5), C.frost, .25 * (1 - sst(.0, .22, y))); },   // back of the door also grey (open door next to the wall)
    mat: (x, y, z, nx, ny, nz) => heartDist(x - hX, y - hY) < .006 && abs(nz) < .6 ? M_CUT : M_WOOD, bk: (x, y, z, nx, ny, nz) => heartDist(x - hX, y - hY) < .006 && abs(nz) < .6 ? [.4, .35, 1] : nz < -.5 ? [.35, .45, .5] : nz > .5 ? B_OUT : B_EDGE, uv: (x, y) => [y + uo, x] }); };
  const halfL = heartL.filter(p => p[0] < -.0035), halfR = heartR.filter(p => p[0] > .0035);   // points right at the gap left out (clean bevel without sharp spikes)
  for (let k = 0; k < nP; k++) { const a0 = k * pw + .0015, a1 = (k + 1) * pw - .0015, c = dcol();
    if (k === 1) doorBoard([[a0, 0], [a1, 0], [a1, hY + HEART.tip[1]], ...halfL.map(p => [hX + p[0] - .0015, hY + p[1]]), [a1, hY + HEART.notch[1]], ...vline(a1, hY + HEART.notch[1], dh).slice(1), [a0, dh], ...vline(a0, dh, 0).slice(1, -1)], c);
    else if (k === 2) doorBoard([[a0, 0], [a1, 0], ...vline(a1, 0, dh).slice(1), [a0, dh], ...vline(a0, dh, hY + HEART.notch[1]).slice(1), ...halfR.map(p => [hX + p[0] + .0015, hY + p[1]]), [a0, hY + HEART.tip[1]]], c);
    else doorBoard([[a0, 0], [a1, 0], ...vline(a1, 0, dh).slice(1), [a0, dh], ...vline(a0, dh, 0).slice(1, -1)], c); }
  // battens along Z (outside): top, bottom, diagonal from the hinges up to the latch
  const railC = dcol(), rT = .022, yR1 = hY + HEART.top + .035, yR0 = .10, rH = .09;
  const rail = (pts, c) => { const uo = R() * 9; addGeom(DG, slab(pts, rT, .004), new THREE.Matrix4().makeTranslation(0, 0, 0), { col: (x, y, z, nx, ny, nz) => nz > .5 ? c : mul3(c, .88), mat: M_WOOD, bk: B_OUT, uv: (x, y) => [x + uo, y] }); };
  rail([[.025, yR1], [dw - .025, yR1], [dw - .025, yR1 + rH], [.025, yR1 + rH]], railC); rail([[.025, yR0], [dw - .025, yR0], [dw - .025, yR0 + rH], [.025, yR0 + rH]], mul3(railC, .97));
  { const bw = .085, ya = yR0 + rH, yb = yR1, xa0 = .075, xb0 = dw - .075, ang = atan2(yb - ya, xb0 - xa0), hwx = bw / sin(ang) / 2, xa = xa0 + hwx, xb = xb0 - hwx;
    const uo = R() * 9, L2 = hypot(xb - xa, yb - ya), ux = (xb - xa) / L2, uy = (yb - ya) / L2;
    addGeom(DG, slab([[xa - hwx, ya], [xa + hwx, ya], [xb + hwx, yb], [xb - hwx, yb]], rT, .004), new THREE.Matrix4(), { col: (x, y, z, nx, ny, nz) => nz > .5 ? mul3(railC, 1.04) : mul3(railC, .9), mat: M_WOOD, bk: B_OUT, uv: (x, y) => [x * ux + y * uy + uo, -x * uy + y * ux] }); }
  // hinges: two black strap hinges on the battens + a roller on the axis; counterpart on the frame
  DG.set(M_IRON, B_OUT); for (const y of [yR1 + rH / 2, yR0 + rH / 2]) { const ir = mul3(C.iron, .9 + .2 * R());
    addGeom(DG, slab([[-.012, -.017], [.20, -.012], [.235, 0], [.20, .012], [-.012, .017]], .005, .0012), new THREE.Matrix4().makeTranslation(0, y, rT), { col: ir, mat: M_IRON, bk: B_OUT, uv: (x, y) => [x * 3, y * 3] });
    tube(DG, [[-.004, y - .045, rT * .5], [-.004, y + .045, rT * .5]], .011, 10, ir, { ref: [1, 0, 0] });
    for (const x of [.03, .12, .19]) tube(DG, [[x, y, rT + .004], [x, y, rT + .008]], .005, 6, mul3(C.ironL, 1.1), { ref: [1, 0, 0] }); }
  // handle (wooden, on two pegs) at the free edge
  DG.set(M_WOOD, B_OUT); { const hxp = dw - .075, hy = .95 - D.dy0; tube(DG, [[hxp, hy - .07, .045], [hxp + .004, hy, .05], [hxp, hy + .07, .045]], .013, 8, mul3(C.greyD, 1.05), { ref: [1, 0, 0] });
    for (const s of [-1, 1]) tube(DG, [[hxp, hy + s * .065, 0], [hxp, hy + s * .065, .045]], .009, 7, mul3(C.greyD, 1), { ref: [1, 0, 0] }); }
  const doorMesh = woodMesh(ctx, DG, 'outhouse:doorLeaf'); door.add(doorMesh);
  // hinge counterparts on the frame and a wooden pivoting latch on the right
  const HG = new Geo(); HG.set(M_IRON, B_OUT);
  for (const y of [D.dy0 + yR1 + rH / 2, D.dy0 + yR0 + rH / 2]) addGeom(HG, slab([[-.06, -.016], [.0, -.016], [.0, .016], [-.06, .016]], .005, .0012), new THREE.Matrix4().makeTranslation(-ox - .006, y, hd + .026), { col: C.iron, mat: M_IRON, bk: B_OUT });
  HG.set(M_WOOD, B_OUT); addGeom(HG, slab([[-.07, -.018], [.07, -.018], [.07, .018], [-.07, .018]], .022, .005), new THREE.Matrix4().makeRotationZ(1.38).setPosition(ox + .035, 1.02, hd + .026), { col: mul3(C.greyL, 1.05), mat: M_WOOD, bk: B_OUT, uv: (x, y) => [x, y] });   // latch turned vertical (unlatched)
  tube(HG, [[ox + .035, 1.02, hd + .046], [ox + .035, 1.02, hd + .056]], .007, 6, C.iron, { ref: [1, 0, 0] });
  tilt.add(woodMesh(ctx, HG, 'outhouse:hardware'));
  // ── heart glow: a plane just behind the door (visible only through the heart opening) + a soft halo outside ──
  const glowIn = new THREE.Mesh(new THREE.PlaneGeometry(.25, .25), M.glowIn.clone()); glowIn.position.set(hingeX + hX, D.heartY, hd - t - .012); glowIn.renderOrder = 3; glowIn.name = 'outhouse:heartGlowIn'; tilt.add(glowIn);
  const glowOut = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), M.glowOut.clone()); glowOut.position.set(hingeX + hX, D.heartY, hd + .05); glowOut.renderOrder = 4; glowOut.name = 'outhouse:heartGlowOut'; tilt.add(glowOut);
  // ── lantern on the left wall (props/gear, otherwise a substitute); its light = a custom material term (uLamp) ──
  let lantern = null; const lampAt = V3(-hw + t + .16, 1.30, hd - .30);
  if (wantLantern) { try { if (K.GEAR && K.GEAR.lantern) { lantern = K.GEAR.lantern(ctx, { I: 0, shadow: false, lit: 1 }); if (lantern.light) { lantern.light.visible = false; lantern.light.intensity = 0; } if (lantern.halo) lantern.halo.scale.setScalar(.2); } } catch (e) { console.warn('outhouse: lantern failed: ' + (e && e.message)); lantern = null; }
    if (!lantern) { const g = new THREE.Group(), body2 = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, .22, 10), new THREE.MeshStandardMaterial({ color: '#4a4f55', roughness: .5, metalness: .4 })), flame = new THREE.Mesh(new THREE.SphereGeometry(.018, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6, 2.4) }));
      body2.position.y = .11; flame.position.y = .1; g.add(body2, flame); lantern = { group: g, flame, set(k) { flame.visible = k > .02; }, update() {} }; }
    lantern.group.position.copy(lampAt).add(V3(0, -.12, 0)); lantern.group.rotation.y = .4; tilt.add(lantern.group);
    const HK = new Geo(), wx = -hw + t, yh = lampAt.y + .26; HK.set(M_IRON, B_IN);   // forged L-shaped bracket from the wall, a hook at the end for the lantern handle
    tube(HK, [[wx - .005, yh - .08, lampAt.z], [wx + .02, yh - .02, lampAt.z], [wx + .06, yh, lampAt.z], [lampAt.x + .004, yh, lampAt.z], [lampAt.x + .012, yh + .022, lampAt.z]], .0045, 7, C.iron, { ref: [0, 0, 1] });
    tilt.add(woodMesh(ctx, HK, 'outhouse:hook')); }
  // ── nail with newspaper scraps (right inner wall) ──
  const paperAt = V3(.26, 1.16, -hd + t + .026); let paperMesh = null;
  { const tex = ctx.util.canvasTex(256, 256, (g, w, h) => { const Rr = rng(seed + 5); g.fillStyle = '#e4dccb'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(40,36,32,.85)'; g.font = 'bold 30px serif'; g.fillText('ФРОНТ', 14, 40);
      for (let y = 58; y < h; y += 9) { let x = 10; while (x < w - 10) { const l = 10 + Rr() * 40; g.fillStyle = `rgba(50,46,42,${.35 + .3 * Rr()})`; g.fillRect(x, y, l, 4); x += l + 5; } if (Rr() < .12) y += 8; } });
    const pm = lampify(ctx, new THREE.MeshStandardMaterial({ map: tex, roughness: .9, metalness: 0, side: THREE.DoubleSide }), B_IN); const geos = [];
    for (let k = 0; k < 5; k++) { const s = .115 + .02 * R(), g = new THREE.PlaneGeometry(s, s, 4, 4), P = g.attributes.position, U = g.attributes.uv, ou = R() * .5, ovv = R() * .5;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); P.setZ(i, .012 * sin((x + s / 2) / s * PI) * (y + s / 2) / s + .002 * k); U.setXY(i, ou + U.getX(i) * .45, ovv + U.getY(i) * .45); }
      g.translate(.0, -s / 2 + .01, 0); g.rotateZ((R() - .5) * .5 + (k - 2) * .08); g.translate((R() - .5) * .01, 0, 0); g.computeVertexNormals(); geos.push(g); }
    const pg = new THREE.Group(); geos.forEach(g => { const m = new THREE.Mesh(g, pm); m.castShadow = m.receiveShadow = true; pg.add(m); }); pg.position.copy(paperAt); pg.rotation.y = 0; pg.name = 'outhouse:paper'; tilt.add(pg); paperMesh = pg;
    const NG = new Geo(); NG.set(M_IRON, B_IN); tube(NG, [[paperAt.x, paperAt.y + .006, paperAt.z - .01], [paperAt.x, paperAt.y + .012, paperAt.z + .03]], .0028, 6, C.ironL, { ref: [0, 1, 0] }); tilt.add(woodMesh(ctx, NG, 'outhouse:nail')); }
  // ── hit point in the back wall: hole, splinters, stuck bullet (switchable) ──
  const hitGroup = new THREE.Group(); hitGroup.name = 'outhouse:hit'; hitGroup.visible = false; tilt.add(hitGroup);
  // ── snow: cap on the roof (kit/snow cap), lump ready to slide, icicles, drifts by the walls ──
  const capT = D.capT * snow * 1.36, rho = .28;
  const cap = capOf(ctx, { w: 2 * xe + .1, d: ze1 - ze0 + .12, t: capT, seed: seed + 3, round: .34, overhang: capT * .52, sag: capT * .38, base: (x, z) => -(sqrt(x * x + rho * rho) - rho) * TANP - .03 * (1 - pow(z / (hd + D.ovG), 2)) });
  cap.position.set(0, DIM.ridge + .004, 0); cap.name = 'outhouse:cap'; tilt.add(cap);
  const lumpG = new Geo(); blob(lumpG, [0, 0, 0], [.13, .085, .11], 16, 9, { lat0: -.5, lump: .25, ph: R() * 6, dark: .35 });
  const lump = snowMesh(ctx, lumpG, 'outhouse:capLump', true); const lumpPivot = new THREE.Group(); lumpPivot.add(lump); tilt.add(lumpPivot);
  const lump0 = V3(.16, DIM.ridge + capT * .58, hd + .05), lumpLand = V3(.36, 0, hd + .58);
  for (const sg of [-1, 1]) { const zs = [ze0 + .07, ze0 + .17, ze0 + .30, -.12 + .1 * R(), .25 + .1 * R(), ze1 - .28, ze1 - .15, ze1 - .06]; zs.forEach((z, k) => { const corner = k < 2 || k > 5, ln = (corner ? .14 + .2 * R() : .05 + .12 * R()); icicle(I, sg * (xe + .05 + .03 * R()), roofTop(xe) + .035, z, ln + .04, (corner ? .020 : .013) + .008 * R(), R() * 6); }); }
  for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { const x = xe - .06 - .14 * k - .04 * R(); icicle(I, sx * x, roofTop(x) + .035, ze1 + .06, (k === 0 ? .2 : .1) + .12 * R(), (k === 0 ? .018 : .012) + .006 * R(), R() * 6); }
  const iceMesh = new THREE.Mesh(I.build(), M.ice); iceMesh.castShadow = false; iceMesh.receiveShadow = true; iceMesh.name = 'outhouse:icicles'; tilt.add(iceMesh);
  // ── rifle leaning right of the door (91/30 bolt-action rifle without scope) ──
  let rifleObj = null; if (wantRifle) { rifleObj = mosin(ctx, R); rifleObj.group.position.set(.585, .03, hd + .052); rifleObj.group.rotation.set(0, 0, PI / 2 + .145, 'XYZ'); tilt.add(rifleObj.group); rifleObj.group.updateMatrixWorld(true); rifleObj.sling(rifleObj.group); }
  // ── ground (not squashed): snow blown against the walls, trodden path, drifts, clumps ──
  const groundG = new THREE.Group(); groundG.name = 'outhouse:ground'; group.add(groundG);
  { const SK = new Geo(), o1 = R() * 30, n = 170, ring = roundRect(hw + .02, hd + .02, .14, n);
    surf(SK, n, 8, (u, v, i) => { const b = ring[i % n], hx0 = -D.ow / 2, swing = b.z > hd - .25 && hypot(b.x - hx0, b.z - hd) < D.dw + .12, door = swing || (b.nz > .5 && abs(b.x) < .36) ? 1 : b.nz > .5 ? 1 - sst(.36, .62, abs(b.x)) : 0, base = (.20 + .22 * fbm(b.x * 2.2 + o1, b.z * 2.2 + 3, 2) + (b.nz < -.5 ? .17 : 0) + (b.nx > .5 ? .06 : 0)) * snow;
      const hh = lerp(base, .015, door), wd = .32 + 1.7 * hh, q = v, d = -.04 + wd * q, x = b.x + b.nx * d, z = b.z + b.nz * d, lum = 1 + .45 * (fbm(x * 2.5 + o1, z * 2.5 + 9, 3) - .5);
      return [x, gyL(x, z) + (v >= 1 ? -.03 : hh * lum * pow(1 - q, 1.6) + .008), z, [.32 * pow(1 - q, 3), door * .5, 0]]; }, true);
    groundG.add(snowMesh(ctx, SK, 'outhouse:skirt', false)); }
  const SN = K.SN, gObj = ground && ground.hAt ? ground : gH;
  if (SN && SN.tracks) { try { const pth = [[0, hd + .25], [.05, hd + 1.0], [.45, hd + 1.9], [1.5, hd + 2.7], [3.2, hd + 3.0], [5.6, hd + 2.4], [8.5, hd + .9], [11.5, -.8]].map(([x, z]) => { const v = toW(x, 0, z); return [v.x, v.z]; }); groundG.add(SN.tracks(ctx, { pts: pth, kind: 'boots', h: gObj, lift: .012 }).group); } catch (e) { console.warn('outhouse: tracks failed: ' + (e && e.message)); } }
  if (SN && SN.drift) { try { for (const [x, z, w, d, h, yaw, s] of [[-.95, -.55, 1.6, 1.0, .42, .4, 4], [1.0, -.75, 1.4, .9, .34, 2.6, 6], [-1.8, 1.4, 1.2, .8, .22, 1.2, 8]]) { const v = toW(x, 0, z); const dr = SN.drift(ctx, { w, d, h, seed: s, kind: 'mound', ground: gObj, pos: [v.x, v.z], yaw: yaw - pl.yaw }); groundG.add(dr.group); } } catch (e) { console.warn('outhouse: drift failed: ' + (e && e.message)); } }
  if (SN && SN.lumps) { try { const c = toW(.2, 0, hd + 1.1); groundG.add(SN.lumps(ctx, { area: { x: c.x, z: c.z, r: 1.6 }, n: 16, ground: gObj, seed: seed + 2, avoid: [{ x: c.x, z: c.z, r: .55 }] }).group); } catch (e) { console.warn('outhouse: lumps failed: ' + (e && e.message)); } }
  // spruces behind the outhouse (uphill): dark background in the POV and in the front view; the kit forest (L.forestK) has none there, the outhouse has a clearing of r ≈ 7 m
  let treeG = null; if (wantTrees) { try { const TK = K.TREES && K.TREES.build ? await K.TREES.build(ctx) : null; if (TK && TK.spruce) { treeG = new THREE.Group(); treeG.name = 'outhouse:trees'; group.add(treeG);
      for (const [x, z, h, s2, lod] of [[-3.4, -10.5, 10.5, 61, 0], [2.4, -13.2, 12.5, 62, 0], [6.2, -9.2, 9.0, 63, 0], [-7.8, -15.5, 13, 64, 1], [.6, -19.5, 11, 65, 1], [9.8, -16.5, 12, 66, 1], [-11.5, -9.6, 9.5, 67, 1], [-5.2, -22, 14, 68, 1]]) {
        const tr = TK.spruce({ h, seed: s2, snow: .55, lod, rich: 0 }), w = toW(x, 0, z); tr.group.position.copy(group.worldToLocal(V3(w.x, gH(w.x, w.z) - .05, w.z))); tr.group.rotation.y = s2 * 1.7; treeG.add(tr.group); } } } catch (e) { console.warn('outhouse: smreky failed: ' + (e && e.message)); treeG = null; } }
  // drifts and tracks are laid in the world (kit/snow): move them from world coordinates into the ground group
  for (const ch of [...groundG.children]) if (ch.name !== 'outhouse:skirt' && ch.name !== 'outhouse:trees') { group.updateMatrixWorld(true); const m = new THREE.Matrix4().copy(group.matrixWorld).invert(); ch.updateMatrix(); ch.applyMatrix4(m); }

  // ── anchors and bullet path ──
  group.updateMatrixWorld(true);
  const heartLocal = V3(hingeX + hX, D.heartY, hd + .006), heartPos = toW(heartLocal.x, heartLocal.y, heartLocal.z, tilt), heartIn = toW(heartLocal.x, heartLocal.y, hd - t, tilt);
  const normal = heartPos.clone().sub(heartIn).normalize(), muzzle = V3(...L.P.rifle.muzzle), dir = heartPos.clone().sub(muzzle).normalize();
  const zLin = (-hd + t + .018) * depthScaleAt(D.heartY - .03), backPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(toW(0, 0, 1, tilt).sub(toW(0, 0, 0, tilt)).normalize(), toW(0, 1, zLin, tilt));
  const wallHit = new THREE.Ray(heartPos.clone(), dir).intersectPlane(backPlane, V3()) || toW(0, D.heartY - .03, zLin, tilt);
  const wallHitL = tilt.worldToLocal(wallHit.clone());
  // hole and bullet (local coordinates tilt): a SMALL clean hole, a thin ring of fresh wood, a few splinters at the edge and a protruding bullet
  //  (enlarged BS× for readability from 4 m; ~45 % of its length sticks out of the wall, base toward the door). No star and no "sticker".
  { const HG2 = new Geo(), dirL = tilt.worldToLocal(wallHit.clone().add(dir)).sub(wallHitL).normalize(), Rh = rng(seed + 77), BS = 2.4, hr = .0042 * BS;
    const ring = seq(22, i => { const a = (i + .3 * (Rh() - .5)) / 22 * TAU, sp = (i % 5 === 2) ? .006 + .005 * Rh() : 0, r = hr + .0035 + .0025 * Rh() + sp; return [r * cos(a), r * sin(a)]; });
    HG2.set(M_CUT, B_IN); addGeom(HG2, slab(ring, .0025, .0008, [seq(16, i => { const a = -i / 16 * TAU; return [hr * cos(a), hr * sin(a)]; })]), new THREE.Matrix4().makeTranslation(wallHitL.x, wallHitL.y, wallHitL.z - .0012),
      { col: (x, y) => mix3(mul3(C.woodD, .5), C.cutL, sst(hr, hr + .006, hypot(x, y))), mat: M_CUT, bk: [.3, .3, 1], uv: (x, y) => [x * 3, y * 3] });
    HG2.set(M_DARK, B_DEEP); surf(HG2, 14, 1, (u, v) => { const a = u * TAU; return [wallHitL.x + hr * cos(a), wallHitL.y + hr * sin(a), wallHitL.z - v * .03, C.dark]; }, true);
    HG2.set(M_CUT, B_IN); for (let k = 0; k < 5; k++) { const a = (k + .5 * Rh()) / 5 * TAU, r0 = hr + .002, cx = wallHitL.x + r0 * cos(a), cy = wallHitL.y + r0 * sin(a), l = .009 + .01 * Rh(), w = .0016 + .0012 * Rh(), out = .35 + .4 * Rh();
      const tipP = [cx + cos(a) * l * cos(out), cy + sin(a) * l * cos(out), wallHitL.z + l * sin(out)], p = [[cx - sin(a) * w, cy + cos(a) * w, wallHitL.z + .0005], tipP, [cx + sin(a) * w, cy - cos(a) * w, wallHitL.z + .0005]], c = mul3(C.cutL, .9 + .25 * Rh());
      for (const sgn of [1, -1]) { const nz = [0, 0, sgn], i0 = HG2.v(...p[0], c, 0, 0, nz), i1 = HG2.v(...p[1], c, 0, 0, nz), i2 = HG2.v(...p[2], c, 0, 0, nz); if (sgn > 0) HG2.tri(i0, i1, i2); else HG2.tri(i0, i2, i1); } }
    hitGroup.add(woodMesh(ctx, HG2, 'outhouse:hole'));
    let bul = null; try { if (K.CART && K.CART.bullet) { bul = K.CART.bullet(ctx, { fired: true }); } } catch (e) { console.warn('outhouse: props/cartridge bullet failed: ' + (e && e.message)); bul = null; }
    if (!bul) { const prof = [[0, 0], [.0039, 0], [.00395, .012], [.0037, .019], [.0028, .025], [.0012, .0295], [0, .030]], g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 20); g.rotateX(PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#b0744e', roughness: .32, metalness: .9 })); m.castShadow = true; const gg = new THREE.Group(); gg.add(m); bul = { group: gg, mesh: null, base: true }; }
    const bg = bul.group, BLn = .028 * BS; bg.scale.setScalar(BS); bg.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    bg.position.copy(wallHitL).addScaledVector(dirL, bul.base ? -.45 * BLn : .05 * BLn); bg.quaternion.setFromUnitVectors(V3(0, 0, 1), dirL); hitGroup.add(bg); }
  const seat = toW(0, D.benchH + .005, holeZ * depthScaleAt(D.benchH), tilt), threshold = toW(0, D.oy0, hd + .03, tilt), doorC = toW(hingeX + dw / 2, D.dy0 + dh / 2, hd + .03, tilt);
  const hingeAxis = toW(hingeX, D.dy0, hd + .006, tilt).sub(toW(hingeX, D.dy0 + 1, hd + .006, tilt)).negate().normalize();
  const anchors = { seat, wallHit: wallHit.clone(), rifle: rifleObj ? rifleObj.group.getWorldPosition(V3()) : null, doorHinge: toW(hingeX, D.dy0, hd + .006, tilt), hingeAxis, door: doorC, threshold, paper: toW(paperAt.x, paperAt.y, paperAt.z, tilt), lantern: toW(lampAt.x, lampAt.y, lampAt.z, tilt), capLump: toW(lump0.x, lump0.y, lump0.z, tilt), heartIn };
  // ── cameras [position, target, fov] in the world ──
  const cw2 = (x, y, z) => toW(x, y, z).toArray();
  const eye = V3(L.P.rifle.butt[0] - .05, L.P.rifle.butt[1] + .085, L.P.rifle.butt[2]);   // shooter's eye above the stock (approximate; the exact position comes from cast/prone.js eyeW)
  const front3 = heartPos.clone().addScaledVector(dir, -3.0);
  const cams = {
    front: [front3.toArray(), toW(0, 1.24, 0).toArray(), 60],                  // 3 m in front of the door on the bullet path (heart height)
    pov: [eye.toArray(), heartPos.clone().addScaledVector(V3(0, -1, 0), 0).toArray(), 21],   // from the sniper's post through the sights (fov 21°)
    interior: [cw2(.95, 1.38, hd + 2.25), cw2(-.12, .92, -.12), 48],         // through the open door inside
    threeQ: [cw2(2.5, 1.62, hd + 3.1), cw2(.05, 1.22, .05), 46], side: [cw2(3.6, 1.35, .25), cw2(0, 1.1, 0), 40], back: [cw2(-.9, 2.1, -3.7), cw2(0, 1.15, 0), 42],
    wide: [heartPos.clone().addScaledVector(dir, -24).add(V3(0, 1.2, 0)).toArray(), toW(0, 1.0, 0).toArray(), 30],
    hole: [tilt.localToWorld(wallHitL.clone().add(V3(-.30, .07, .25))).toArray(), wallHit.toArray(), 34],
    heartIn: [toW(.12, 1.38, -.22, tilt).toArray(), toW(hingeX + hX, D.heartY, hd, tilt).toArray(), 40],
    heartOut: [heartPos.clone().addScaledVector(normal, .62).add(V3(0, .02, 0)).toArray(), heartPos.toArray(), 36] };
  // ── animations (pure functions of the argument) ──
  let doorA = 0, lampK = 1;
  const setDoor = a => { doorA = clamp(a, 0, 3.05); door.rotation.y = -doorA; const f = 1 - sst(.04, .3, doorA); glowIn.material.opacity = lampK * f; glowOut.material.opacity = .3 * lampK * f; glowIn.visible = glowOut.visible = lampK * f > .002; };
  const setLantern = k => { lampK = clamp(k, 0, 2); if (lantern) lantern.set(lampK); M.uLampC.value.setRGB(1.0, .70, .44).multiplyScalar(2.1 * lampK); tilt.updateMatrixWorld(true); M.uLamp.value.copy(tilt.localToWorld(lampAt.clone())); setDoor(doorA); };
  const setSquash = k => { const sy = 1 - .09 * k, sxz = 1 / sqrt(max(sy, .2)); house.scale.set(sxz, sy, sxz); };
  const setCap = k => { k = clamp(k); lump.visible = true; const s1 = .32, s2 = .82;
    if (k <= s1) { const q = k / s1, d = .16 * q * q; lumpPivot.position.set(lump0.x + .01 * q, lump0.y - d * .45, lump0.z + d); lumpPivot.rotation.set(.5 * q * q, 0, 0); lump.scale.set(1, 1, 1); }
    else if (k <= s2) { const q = (k - s1) / (s2 - s1), a = lump0.clone().add(V3(.01, -.072, .16)); lumpPivot.position.set(lerp(a.x, lumpLand.x, q), lerp(a.y, gyL(lumpLand.x, lumpLand.z) + .05, q * q), lerp(a.z, lumpLand.z, pow(q, .8))); lumpPivot.rotation.set(.5 + 2.6 * q, .4 * q, .7 * q); lump.scale.set(1, 1, 1); }
    else { const q = (k - s2) / (1 - s2), sp = 1 - .55 * bump(q * 1.6) ; lumpPivot.position.set(lumpLand.x, gyL(lumpLand.x, lumpLand.z) + .03 * sp, lumpLand.z); lumpPivot.rotation.set(3.1, .4, .7); lump.scale.set(1 + .45 * (1 - sp), sp, 1 + .45 * (1 - sp)); } };
  const setHole = on => { hitGroup.visible = !!on; };
  setDoor(0); setLantern(1); setSquash(0); setCap(0);
  const stats = { tris: 0 }; group.traverse(m => { if (m.isMesh && m.geometry.index) stats.tris += m.geometry.index.count / 3; else if (m.isMesh) stats.tris += m.geometry.attributes.position.count / 3; });
  return { group, house, tilt, door, DIM, setDoor, setCap, setSquash, setLantern, setHole, heart: { pos: heartPos, normal, toMuzzle: dir.clone().negate(), local: heartLocal }, anchors, cams, stats,
    line: { from: muzzle, to: wallHit.clone(), dir: dir.clone(), heart: heartPos.clone() }, parts: { body, door, cap, lump, ice: iceMesh, rifle: rifleObj, lantern, paper: paperMesh, hit: hitGroup, ground: groundG, glowIn, glowOut, trees: treeG },
    toWorld: v => v.clone().applyMatrix4(group.matrixWorld), toLocal: v => group.worldToLocal(v.clone()),
    update(t) { if (lantern && lantern.update) lantern.update(t, lampK); } };
}

// points around a rounded rectangle (uniformly) with the outward normal
function roundRect(hx, hz, rr, n) {
  const sx = hx - rr, zParam = hz - rr, per = 4 * (sx + zParam) + TAU * rr, out = [], segs = [[sx, -zParam, sx, zParam, 1, 0], [sx, zParam, -sx, zParam, 0, 1], [-sx, zParam, -sx, -zParam, -1, 0], [-sx, -zParam, sx, -zParam, 0, -1]];
  for (let i = 0; i < n; i++) { let s = i / n * per, done = false;
    for (let k = 0; k < 4 && !done; k++) { const [ax, az, ex, ez, qx, qz] = segs[k], len = hypot(ex - ax, ez - az);
      if (s <= len) { const f = len ? s / len : 0; out.push({ x: lerp(ax, ex, f) + qx * rr, z: lerp(az, ez, f) + qz * rr, nx: qx, nz: qz }); done = true; break; } s -= len;
      const al = PI / 2 * rr; if (s <= al) { const a = atan2(qz, qx) + s / rr; out.push({ x: ex + cos(a) * rr, z: ez + sin(a) * rr, nx: cos(a), nz: sin(a) }); done = true; break; } s -= al; }
    if (!done) out.push({ x: sx + rr, z: -zParam, nx: 1, nz: 0 }); }
  return out;
}

// ── 91/30 BOLT-ACTION RIFLE without scope (leaning on the wall): local +X toward the muzzle, +Y sights, +Z right side (bolt handle); origin = centre of the butt ──
function mosin(ctx, R) {
  const M = mats(ctx), WG = new Geo(), GST = new Geo(), LG = new Geo(), BY = .085, len = 1.232, group = new THREE.Group(); group.name = 'outhouse:rifle';
  const stockC = (x, y, z, nx, ny, nz) => mul3(C.stock, (.85 + .25 * fbm(x * 9 + 3, y * 30 + z * 20, 3)) * (1 + .12 * ny));
  const prof = [[0, -.066], [.12, -.026], [.22, .010], [.30, .022], [.345, .034], [.40, .040], [.50, .040], [.53, .044], [.62, .046], [.80, .050], [1.0, .054], [1.03, .060], [1.03, BY - .006], [.62, BY - .006], [.53, BY - .02], [.37, BY - .022], [.34, BY - .016], [.27, .068], [.12, .064], [0, .058]];
  addGeom(WG, slab(prof, .044, .009, [], 4), new THREE.Matrix4().makeTranslation(0, 0, -.022), { col: stockC, mat: M_CUT, bk: B_OUT, uv: (x, y) => [x, y] });
  { const hg = new THREE.CylinderGeometry(.0175, .0175, .36, 14, 1, false, PI, PI); hg.rotateZ(-PI / 2); hg.translate(.80, BY, 0); addGeom(WG, hg, new THREE.Matrix4(), { col: stockC, mat: M_CUT, bk: B_OUT, uv: (x, y) => [x, y] }); }
  const st = (g, c = C.steel) => addGeom(GST, g, new THREE.Matrix4(), { col: (x, y, z, nx, ny) => mul3(c, .9 + .25 * ny), mat: M_IRON, bk: B_OUT });
  const cylX = (r0, r1, x0, x1, n = 16) => { const g = new THREE.CylinderGeometry(r1, r0, x1 - x0, n); g.rotateZ(-PI / 2); g.translate((x0 + x1) / 2, BY, 0); return g; };
  st(cylX(.0125, .0098, .52, len)); st(cylX(.0176, .0176, .375, .525, 18)); st(cylX(.0098, .0098, .30, .38, 12), C.steelL); st(cylX(.0125, .0125, .285, .302, 12));
  { const g = new THREE.BoxGeometry(.006, .125, .046); g.translate(-.003, 0, 0); st(g, C.steelL); }
  { const g = new THREE.BoxGeometry(.09, .034, .030); g.translate(.45, .026, 0); st(g); }
  { const pts = [[.405, .036, 0], [.402, .012, 0], [.38, .002, 0], [.352, .006, 0], [.342, .026, 0]]; tube(GST, pts, .0035, 6, C.steel, { ref: [0, 0, 1] }); }
  tube(GST, [[.395, BY, .012], [.395, BY - .004, .045], [.395, BY - .008, .066]], .0042, 8, C.steelL, { ref: [1, 0, 0] });
  { const g = new THREE.SphereGeometry(.0115, 12, 9); g.translate(.395, BY - .009, .072); st(g, C.steelL); }
  for (const x of [.735, .975]) { const g = new THREE.CylinderGeometry(.0215, .0215, .016, 18); g.scale(1, 1, .92); g.rotateZ(-PI / 2); g.translate(x, BY - .012, 0); st(g, C.steelL); }
  { const g = new THREE.BoxGeometry(.07, .016, .026); g.translate(.62, BY + .016, 0); st(g); }
  { const g = new THREE.TorusGeometry(.0105, .0026, 6, 16); g.rotateY(PI / 2); g.translate(len - .018, BY + .014, 0); st(g); const p = new THREE.BoxGeometry(.012, .012, .004); p.translate(len - .018, BY + .008, 0); st(p); }
  const wood = woodMesh(ctx, WG, 'outhouse:rifleStock'), steel = woodMesh(ctx, GST, 'outhouse:rifleSteel', M.steel); group.add(wood, steel);
  // sling: when hung it hangs from the hole in the forestock to the hole in the stock, downward (in the world)
  const sling = parent => { const A = V3(.80, .052, 0), B = V3(.20, -.004, 0), up = V3(0, 1, 0), pm = parent.matrixWorld.clone().invert(), down = up.clone().transformDirection(pm).negate(), out = V3(0, 0, 1), N = 25;
    const pts = seq(N, k => { const s = k / (N - 1), p = A.clone().lerp(B, s), b = sin(PI * s); p.addScaledVector(down, .05 * b); p.addScaledVector(V3(0, -1, 0), .085 * pow(b, .8) * (1 + .25 * s)); p.addScaledVector(out, .014 * b); return p; });
    pts.forEach((p, k) => { const d = pts[min(k + 1, N - 1)].clone().sub(pts[max(k - 1, 0)]).normalize(), s2 = V3().crossVectors(d, out).normalize(), c = mul3(C.leather, .92 + .12 * sin(k * 1.7)), tw = .0035 * sin(k * .6);
      LG.v(p.x + s2.x * .015, p.y + s2.y * .015, p.z + s2.z * .015 + tw, c, k * .05, 0); LG.v(p.x - s2.x * .015, p.y - s2.y * .015, p.z - s2.z * .015 - tw, c, k * .05, .03); });
    for (let k = 0; k < N - 1; k++) LG.quad(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1);
    const sm = woodMesh(ctx, LG, 'outhouse:rifleSling', M.leather); group.add(sm); };
  return { group, len, sling, anchors: { butt: V3(0, 0, 0), muzzle: V3(len, BY, 0) } };
}

// ── terrain with a fine centre at the outhouse (kit/snow terrain): pad without wind relief ──
export async function terrain(ctx, { rings = [[7, .1], [22, .3], [80, 1.2], [720, 5]], h = L.groundH } = {}) {
  const K = await prep(ctx); if (!K.SN || !K.SN.terrain) return null; const pl = place(), cH = FRONT.calm;
  return K.SN.terrain(ctx, { h, cx: pl.x, cz: pl.z, rings, calm: (x, z) => max(cH(x, z), 1 - sst(2.2, 3.6, hypot(x - pl.x, z - pl.z))) });
}

// ═══ DEMO ═══ (views: see the header)
export async function demo(ctx) {
  const { scene, Q } = ctx; let H = null;
  if (Q.get('oh_hub') === '1') { try { H = await FRONT.build(ctx, { sky: false }); } catch (e) { console.warn('outhouse demo: winter_front failed: ' + (e && e.message)); H = null; } }
  const ter = await terrain(ctx); if (ter) scene.add(ter.group);
  const O = await build(ctx, { ground: ter || undefined }); scene.add(O.group);
  let air = null; try { const c = O.group.position; air = SNOW.iceDust(ctx, { box: [c.x - 7, c.y + .1, c.z - 7, c.x + 7, c.y + 4.5, c.z + 7], n: 900, seed: 41 }); scene.add(air.group); } catch (e) { air = null; }
  const gold = STATES_WINTER.winter_gold.sun.clone(), c = O.cams, DOOR = 1.833, p = O.group.position;
  const V = [{ c: 'front' }, { c: 'threeQ', side: 1 }, { c: 'interior', door: DOOR, side: 1 }, { c: 'hole', door: DOOR, hole: 1, side: 1 }, { c: 'heartOut', side: 1 },
    { c: 'front', door: DOOR, cap: .62, squash: .55, side: 1 }, { c: 'front', st: 'winter_day' }, { c: 'wide', far: 1, side: 1 }];
  const views = V.map(v => ({ ...v, state: v.st || 'winter_gold', pos: c[v.c][0], look: c[v.c][1], fov: c[v.c][2] }));
  const { showcase } = await import('../world/showcase.js');
  const box = new THREE.Box3().setFromObject(O.house || O.group);
  const sc = await showcase(ctx, O.group, { state: 'winter_gold', box, ground: false, views, front: 'z', fit: .8,
    onView: (i, v) => { O.setDoor(v.door || 0); O.setLantern(1); O.setHole(!!v.hole); O.setCap(v.cap || 0); O.setSquash(v.squash || 0); } });
  // the showcase computes its angles around the box with the model's +Z as front; the outhouse group is turned toward the muzzle, so the sheet angles are rotated with it
  const yaw = O.group.rotation.y, cy = Math.cos(yaw), sy = Math.sin(yaw), ctr = box.getCenter(V3());
  for (let i = 0; i < 7; i++) { const v = sc.views[i], d = V3(...v.pos).sub(ctr), x = d.x * cy + d.z * sy, z = -d.x * sy + d.z * cy; const px = ctr.x + x, pz = ctr.z + z, gy = (ter && ter.hAt ? ter.hAt(px, pz) : FRONT.groundH(px, pz)) + 2.2; v.pos = [px, max(ctr.y + d.y, gy), pz]; }   // uphill (behind) the slope rises: keep the camera above the snow
  { const k = c.back; Object.assign(sc.views[2], { pos: k[0], look: k[1], fov: k[2] }); }   // rear angle: the set's own camera from the slope (an orbit angle there lands in the uphill spruces)
  // shadow map around the outhouse at its real height (the pad lies ~8 m below y = 0 on the slope)
  const shadowAt = (half, dist, dx = 0) => { const cam = ctx.sun.shadow.camera, R2 = half * 2.2 + 40, near = max(1, dist - R2), far = dist + R2;
    Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near, far }); cam.updateProjectionMatrix();
    ctx.sun.target.position.set(p.x + dx, p.y + 1, p.z); ctx.sun.position.copy(ctx.sunDir).multiplyScalar(dist).add(ctx.sun.target.position); ctx.sun.target.updateMatrixWorld(); ctx.sun.updateMatrixWorld(); };
  return { ...sc, O, update(t) { sc.update(t); const i = clamp(floor(t + 1e-6), 0, sc.views.length - 1), v = sc.views[i];
    if (v.state === 'winter_gold') { const sd = v.side ? SUN_SIDE : gold; ctx.sunDir.copy(sd); ctx.U.sunDir.value.copy(sd); ctx.post.P.sunDir.copy(sd); }
    if (v.state === 'winter_gold' || v.state === 'winter_day') shadowAt(v.far ? 40 : 9, v.far ? 160 : 60, v.far ? -4 : 0);
    if (v.c === 'hole' || v.c === 'heartOut') ctx.setFocus(V3(...v.look), { range: .12, max: 6 }); else if (v.c) ctx.setFocus(V3(...v.look), { range: 2.5, max: 5 });
    if (H) H.update(t); if (air) air.update(t); O.update(t); } };
}
