// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/town_crossing.js: the street surface of the town crossroads in BOTH states, the change driven by numbers 0–1 (use with sets/town_square.js; constants in ./town_kit.js).
// Before: asphalt (baked aggregate, patches, cracks, tyre tracks), manholes and gullies at the curb, red bike lanes with a white bicycle symbol every 12 m,
//   tiled sidewalks at +CURB, granite curbs of jointed pieces, tactile paving before the zebras, worn markings as tape, splitter islands with railings.
// After: terracotta herringbone brick (45°, 0.2 × 0.1 m): brick tone from 4 warm shades by world position (no repeat), sand joints, varying roughness;
//   a light granite band and a dark brick border at the facades, a granite threshold at the end of the brick in the arms; the island = a lawn with mowing stripes and an uneven edge,
//   a raised granite curb, a band of radial bricks with 24 fountain nozzles (steel plates in the paving, wet circles) and a sunk granite ring; the jets glow in backlight (bloom).
//   Square furniture (furn): 4 benches, 2 bike racks, 4 lamps, only in the square corners |x|, |z| 19–23.5 m (bicycles on the racks only with o.vehicles, see below).
// build(ctx, { origin = [0, 0, 0], rot = 0, vehicles }) → { group, set({ lines, curbs, brick, island, fount, t, furn }), anchors, cams, debug }; set is a pure function of its input (t = time in s, fountains only).
//   lines  markings peel off and roll up like tape (from the centre outward) and vanish;  curbs  railings, curbs, islands and beds sink, sidewalks drop (only to |axis| = 40)
//   brick  radius of the brick reveal from the centre (whole bricks);  island  the island grows;  fount  height of the jets;  furn  the square furniture grows (0 = none). Before = all 0, after = all 1.
// COLOUR: the brick is calibrated for both town_mid and town_gold (the albedo follows the sun height by itself); do not recolour it. Tuning: debug.U.uBrickK, uSpecK, uEnvK, uAmbK, uRoughK.
// anchors (world): { nozzles: [[x, y, z] ×24], islands: { E: [x, z], … }, brickY, curbTop, furn: { benches: [{ p, ry, len, seatY }], lamps: [{ p, h }], racks: [{ p, ry }], bikes: [{ p, ry, kind }] } }
import * as THREE from 'three';
import * as TK from './town_kit.js';
import * as M from '../kit/mat.js';
import { clamp, ease } from '../core/util.js';
const { G } = M, L = { ...TK, PAL: TK.TOWN_PAL };
let INV = null;                                                                          // world → crossing coordinates of the crossing being built (uniform)

const E = L.LANE + L.BIKE, F = L.ARM, S = L.SQ, A = L.ARM_LEN, RCO = 2.5, CW = .16;   // E = sidewalk edge, RCO = sidewalk corner radius, CW = curb width
const BR = 40, Y_LINE = .004, Y_BRICK = .007, RMAX = Math.hypot(BR, F) + .5;            // brick into the arms to |axis| = 40
const ARMS = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] };                           // arm axis (x, z); normal n = (−az, ax), the incoming lane is always pp < 0
const SPAN = .6, TH = .0192, R0 = .2;                                                    // tape: duration of one line (share of lines), layer thickness, roll core radius
const QUAD = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
const XB = [9.6, 11.6];                                                                  // 2 m bike crossing just before the stop line and the zebra (|axis|)
// colours: warm grey sidewalk, darker red bike lane, deep brick, natural grass
const WALK = '#ada497', WALK_D = '#8b8275', WALK_L = '#bfb6a8', BIKE_C = '#9a3a30', BRICK = '#a64a30', BRICK_BR = '#7c4a32', GRASS = '#5e8f3a', GRASS_D = '#4a7a2c';
// albedo multipliers (linear) measured on the image in town_mid light: on screen about asphalt #4a4e57, sidewalk #ada497, bike lane #9a3a30, brick #a64a30, grass #5e8f3a
const TINT = { road: [.55, .40, .15], walk: [.484, .505, .492], stone: [.484, .505, .492], brick: [.36, .36, .15], grass: [.54, .42, .39], bike: [.515, .625, .6] };   // the blue part is held by the haze and the post shadow tint

// ── GLSL: noise and a band with a smoothed edge ──
const GN = `
float cH(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cH(i), cH(i + vec2(1, 0)), f.x), mix(cH(i + vec2(0, 1)), cH(i + vec2(1, 1)), f.x), f.y); }
float cF(vec2 p){ return cN(p) * .55 + cN(p * 2.07 + 7.3) * .28 + cN(p * 4.13 + 3.1) * .17; }
float cBand(float x, float a, float b){ float w = fwidth(x) * .75 + 1e-4; return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }
`;
// island (curb RK0–RK1, band of radial bricks to R_ISLAND, granite ring of width GR), border at the facades (granite GW + dark brick CK)
const RK0 = 6.95, RK1 = 7.35, CRS = .23, GR = .36, GW = .30, CK = .21, Y_NOZ = .034;
// material with the position vWP in crossing coordinates (origin and rot removed): disc = code at the start (discard), col = after the colour map, rough = after the roughness map, nrm = after the normal map, spec = after the sky reflection, end = after the lights
function wpatch(mat, key, { uni = {}, head = '', disc = '', col = '', rough = '', nrm = '', spec = '', end = '' } = {}) {
  mat.customProgramCacheKey = () => 'townCrossing-' + key; const inv = INV;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni, { uInvT: inv });
    sh.vertexShader = 'uniform mat4 uInvT; varying vec3 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (uInvT * modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vWP;\n' + GN + head + '\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + disc)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + col)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + nrm)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectSpecular )\n' + spec + '\n#endif')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + end);
  };
  return mat;
}

// ── baked textures ──
// asphalt 2 m on 1024 px (2 mm/px): stones 6–19 mm in a dark binder
function asphaltTex() {
  const base = M.rgb(L.PAL.asphalt), n = 1024, cell = 8, g = n / cell, hs = (x, y, k) => M.hash2(x * 1.37 + k * 17.1, y * 1.91 + k * 5.3);
  return M.bake(n, (u, v) => {
    const px = u * n, py = v * n, cx = Math.floor(px / cell), cy = Math.floor(py / cell); let best = 9, bb = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = (cx + i + g) % g, Y = (cy + j + g) % g;
      const ox = (cx + i + hs(X, Y, 1)) * cell, oy = (cy + j + hs(X, Y, 2)) * cell, r = 1.6 + hs(X, Y, 3) * 3.2, d = Math.hypot(px - ox, py - oy) / r;
      if (d < 1 && d < best) { best = d; bb = hs(X, Y, 4); } }
    const fine = M.hash2(Math.floor(px) + .5, Math.floor(py) + .5);
    if (best < 1) { const c = M.mul(base, .95 + bb * .75 + fine * .06); return [c[0] * 1.03, c[1], c[2] * (.92 + bb * .06), .45 + .55 * Math.sqrt(1 - best * best), .7 + fine * .1]; }
    const c = M.mul(base, .68 + fine * .1); return [c[0] * 1.03, c[1], c[2] * .94, .22 + fine * .08, .92];
  }, { rep: [.5, .5], rough: true, strength: 1.5 });
}
// concrete tiles 0.3 m: 10 × 10 on 3 m, warm grey, a tone per tile (darker / lighter / warmer / cooler), 1 cm bevel, joint
function tileTex() {
  const base = M.rgb(WALK), dark = M.rgb(WALK_D), lite = M.rgb(WALK_L), joint = M.mul(dark, .6), n = 1024, N = 10, P = n / N;
  return M.bake(n, (u, v) => {
    const X = u * N, Y = v * N, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, e = Math.min(fx, 1 - fx, fy, 1 - fy) * P;
    const h = M.hash2(ix + 3.1, iy + 7.7), h2 = M.hash2(ix + 11.3, iy + 1.9), sp = M.hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), m = M.pn(u, v, 20, 3);
    let c = h < .78 ? M.mixc(base, dark, h * .7) : M.mixc(base, lite, (h - .78) * 4);
    c = M.mul([c[0] * (1 + (h2 - .5) * .06), c[1], c[2] * (1 - (h2 - .5) * .06)], .94 + m * .1 + sp * .05);
    if (e < 1.4) return [...M.mixc(joint, c, e / 1.4 * .3), 0, .95];
    return [c[0], c[1], c[2], Math.min(1, e / 3.5) * (.88 + m * .12), .82 + sp * .08];
  }, { rep: [1 / 3, 1 / 3], rough: true, strength: 2 });
}
// fine-grained stone (curb, granite), 1 m
function stoneTex(hex, n = 512) {
  const b = M.rgb(hex);
  return M.bake(n, (u, v) => { const sp = M.hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), m = M.pn(u, v, 10, 5), k = sp > .94 ? .8 : sp < .04 ? 1.12 : 1;
    const c = M.mul(b, (.93 + m * .12) * k); return [c[0], c[1], c[2], m * .5 + sp * .12, .6 + m * .15]; }, { rough: true, strength: .9 });
}
// herringbone brick: 32 × 32 units of 0.1 m = 3.2 m on 1024 px; a brick is 2 × 1 units, joint about 7 mm. The map is NOT a colour (linear mask):
// R = face pattern (0.5 = neutral), G = joint, B = worn edge. The shader gives the brick tone from the world position; height = bevel plus a slight tilt of every brick (varied gloss).
function brickTex() {
  const n = 1024, U = 32, P = n / U, w = x => ((x % U) + U) % U, sm = x => x * x * (3 - 2 * x);
  const t = M.bake(n, (u, v) => {
    const X = u * U, Y = v * U, cx = Math.floor(X), cy = Math.floor(Y), d = (((cx - cy) % 4) + 4) % 4;
    let x0 = cx, y0 = cy, bw = 2, bh = 1; if (d === 1) x0 = cx - 1; else if (d === 2) { y0 = cy - 1; bw = 1; bh = 2; } else if (d === 3) { bw = 1; bh = 2; }
    const lx = X - x0, ly = Y - y0, e = Math.min(lx, bw - lx, ly, bh - ly) * P, kx = w(x0), ky = w(y0);
    const id = M.hash2(kx + .37, ky + .71), id2 = M.hash2(kx * 1.3 + 4.1, ky * .7 + 2.3), id3 = M.hash2(kx * .9 + 8.3, ky * 1.7 + 5.9);
    const sp = M.hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), m = M.pn(u, v, 64, 2), m2 = M.pn(u, v, 20, 7);
    if (e < 1.15) return [.5, 1, 0, .04 + sp * .1, .97];
    const ed = clamp((e - 1.15) / 3.4), wear = (1 - sm(ed)) * (.35 + .65 * id3) + (m2 > .62 ? (m2 - .62) * 1.6 : 0);
    let f = .5 + (m - .5) * .55 + (sp - .5) * .2 + (m2 - .5) * .22; if (sp > .988) f -= .22; else if (sp < .01) f += .2;
    const h = .12 + .62 * sm(ed) + (id - .5) * 1.1 * (lx / bw - .5) + (id2 - .5) * 1.1 * (ly / bh - .5) + (id3 - .5) * .12 + (m - .5) * .1 + (sp - .5) * .035;
    return [clamp(f), 0, clamp(wear), h, clamp(.6 + id2 * .22 - .07 * sm(ed) + (m - .5) * .12 + (sp - .5) * .06)];
  }, { rough: true, strength: 2.2 });
  t.map.colorSpace = THREE.NoColorSpace; t.map.needsUpdate = true; return t;
}
// grass: 2 m on 1024 px (2 mm/px), blades as short vertical and slanted strokes; mowing and the edge are drawn by the shader in world space
function grassTex() {
  const b = M.rgb(GRASS), d = M.rgb(GRASS_D), n = 1024;
  return M.bake(n, (u, v) => { const x = Math.floor(u * n), y = Math.floor(v * n), b1 = M.hash2((x >> 1) + .5, Math.floor((y + (x >> 1) * 3) / 7) + .5), b2 = M.hash2(Math.floor((x + y) / 6) + 31.5, ((x - y + n) >> 1) + .5);
    const m = M.pn(u, v, 12, 8), f = M.pn(u, v, 48, 3), bl = b1 * .55 + b2 * .45, c = M.mul(M.mixc(b, d, .12 + m * .34 + bl * .24), .93 + f * .14);
    return [c[0], c[1], c[2], bl * .7 + f * .3, .9 + bl * .06]; }, { rep: [.5, .5], rough: true, strength: 1.8 });
}
// tactile paving 0.6 m (2 × 2 tiles of 0.3 m, studs every 6 cm)
function tactileTex() {
  const b = M.rgb('#d2ccbd'), n = 512;
  return M.bake(n, (u, v) => { const X = u * 10, Y = v * 10, r = Math.hypot(X - Math.floor(X) - .5, Y - Math.floor(Y) - .5), fx = (u * 2) % 1, fy = (v * 2) % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy) * n / 2;
    const sp = M.hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), m = M.pn(u, v, 12, 4), dome = r < .34 ? Math.sqrt(1 - (r / .34) ** 2) : 0;
    if (e < 1.5) return [...M.mul(b, .55), 0, .95];
    const c = M.mul(b, (.9 + m * .12 + sp * .05) * (dome > 0 ? 1.05 : .97)); return [c[0], c[1], c[2], .25 + dome * .7, dome > 0 ? .6 : .85]; }, { rep: [1 / .6, 1 / .6], rough: true, strength: 2.6 });
}
// manhole cover (cast iron): frame, gap, lid with studs and two holes; circle UV 0–1
function manholeTex() {
  const n = 256, iron = [.19, .175, .165];
  return M.bake(n, (u, v) => { const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y), sp = M.hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), m = M.pn(u, v, 6, 9);
    const rust = M.mixc(iron, [.26, .17, .12], m * .6), col = (k, h, ro) => [rust[0] * k, rust[1] * k, rust[2] * k, h, ro];
    if (r > .985) return [.1, .1, .1, .3, .9];
    if (r > .9) return col(1.05 + sp * .1, .7, .6);
    if (r > .86) return col(.25, 0, .95);
    if (Math.hypot(Math.abs(x) - .56, y) < .07) return col(.12, 0, .95);
    if (r > .74 && r < .8) return col(1.25, .9, .45);
    const gx = x * 6.5 + 100, gy = y * 6.5 + 100, stud = Math.max(Math.abs(gx - Math.floor(gx) - .5), Math.abs(gy - Math.floor(gy) - .5)) < .3 && r < .72;
    return stud ? col(1.3 + sp * .1, .95, .42) : col(.8 + sp * .1, .45, .75); }, { rough: true, strength: 2.4 });
}
// street gully: cast-iron frame and a slotted grate
function gullyTex() {
  const n = 256, iron = [.18, .17, .16];
  return M.bake(n, (u, v) => { const sp = M.hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), k = .9 + sp * .15, fr = Math.min(u, 1 - u) < .05 || Math.min(v, 1 - v) < .08, s = (u * 9) % 1;
    if (fr) return [iron[0] * k * 1.1, iron[1] * k * 1.1, iron[2] * k * 1.1, .8, .55];
    if (s > .28 && s < .72 && v > .14 && v < .86 && Math.abs(v - .5) > .03) return [.015, .015, .015, 0, .95];
    return [iron[0] * k, iron[1] * k, iron[2] * k, .65, .6]; }, { rough: true, strength: 2.4 });
}

// ── shapes ──
const arc = (cx, cz, r, a0, a1, k = 12) => Array.from({ length: k + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
const shapeOf = pts => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
function extr(pts, y0, y1, bev = 0) {
  const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: y1 - y0 - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0 + bev, 0); return g;
}
function flat(pts, y) { const g = new THREE.ShapeGeometry(shapeOf(pts)); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; }
const mirror = (pts, sx, zParam) => pts.map(([x, z]) => [x * sx, z * zParam]);
function cyl(p0, p1, r, seg = 10) {
  const v0 = new THREE.Vector3(...p0), d = new THREE.Vector3(...p1).sub(v0), len = d.length(), g = new THREE.CylinderGeometry(r, r, len, seg, 1);
  g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...p0); return g;
}
// stadium (splitter island) in arm coordinates: axis os0–os1, half width hw, returns world points
function stadium(a, os0, os1, hw) {
  const n = [-a[1], a[0]], W = (os, pp) => [a[0] * os + n[0] * pp, a[1] * os + n[1] * pp], c0 = os0 + hw, c1 = os1 - hw, p = [];
  for (let i = 0; i <= 12; i++) { const t = -Math.PI / 2 + Math.PI * i / 12; p.push(W(c1 + Math.cos(t) * hw, Math.sin(t) * hw)); }
  for (let i = 0; i <= 12; i++) { const t = Math.PI / 2 + Math.PI * i / 12; p.push(W(c0 + Math.cos(t) * hw, Math.sin(t) * hw)); }
  return p;
}

// ── markings: tape definitions ──
// { o: start [x, z], d: rolling direction, len, pieces: [[s0, s1, width0, width1]], off: time offset }
// lines from |axis| = 40 outward are fixed (off = 9, they never roll up): the street beyond the brick stays a normal street
function lineDefs() {
  const out = [], R = M.rng(631), offOf = d => d >= BR - 1e-6 ? 9 : .3 * clamp((d - 9) / 31) + .1 * R();
  for (const k of ['E', 'W', 'S', 'N']) {
    const a = ARMS[k], n = [-a[1], a[0]], W = (os, pp) => [a[0] * os + n[0] * pp, a[1] * os + n[1] * pp];
    for (let os = 25; os + 3 <= A + 1e-6; os += 6) out.push({ o: W(os, 0), d: a, len: 3, pieces: [[0, 3, .12, .12]], off: offOf(os) });
    for (const pp of [-L.LANE, L.LANE]) for (const [s0, s1] of [[16, 28], [28, 40], [40, 55], [55, 70]]) out.push({ o: W(s0, pp), d: a, len: s1 - s0, pieces: [[0, s1 - s0, .15, .15]], off: offOf(s0) });
    out.push({ o: W(L.STOP, 0), d: [-n[0], -n[1]], len: E, pieces: [[0, E, .3, .3]], off: offOf(L.STOP) });
    const zl = L.ZEBRA[1] - L.ZEBRA[0];
    for (let j = -5; j <= 5; j++) out.push({ o: W(L.ZEBRA[0], j), d: a, len: zl, pieces: [[0, zl, .5, .5]], off: offOf(L.ZEBRA[0]) + .02 * (j + 5) / 10 });   // zebra
    for (const os of [XB[0] + .06, XB[1] - .06]) for (let j = 0; j < 11; j++) out.push({ o: W(os, -E + j + .25), d: n, len: .5, pieces: [[0, .5, .12, .12]], off: offOf(os) + .03 * j / 10 });   // okraje cyklopriechodu
    for (const os of [17.4, 32, 46]) { const pp = os < L.ISLAND[1] ? -(L.LANE + L.ISLAND_W / 2) / 2 : -L.LANE / 2;
      out.push({ o: W(os + 4.2, pp), d: [-a[0], -a[1]], len: 4.2, pieces: [[0, 2.9, .16, .16], [2.9, 4.2, .62, 0]], off: offOf(os) }); }
  }
  return out;
}
// bicycle symbol as tape pieces: u = across the lane, v = along the driving direction (stretched ×1.5 like real markings); each piece returns the bounds [lo, hi] across for s
function bikeGlyph() {
  const SV = 1.5, pcs = [];
  const poly = pts => { const ss = pts.map(p => p[1] * SV), s0 = Math.min(...ss), s1 = Math.max(...ss);
    return { s0, s1, f: s => { let lo = 1e9, hi = -1e9;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], sa = a[1] * SV, sb = b[1] * SV;
        if (Math.abs(sa - sb) < 1e-9) { if (Math.abs(s - sa) < 1e-6) { lo = Math.min(lo, a[0], b[0]); hi = Math.max(hi, a[0], b[0]); } }
        else if ((s - sa) * (s - sb) <= 1e-12) { const uu = a[0] + (b[0] - a[0]) * clamp((s - sa) / (sb - sa)); lo = Math.min(lo, uu); hi = Math.max(hi, uu); } }
      return lo > hi ? [0, 0] : [lo, hi]; } }; };
  const bar = (a, b, t = .05) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * t / 2, ny = dx / l * t / 2; pcs.push(poly([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]])); };
  const ring = (cu, cv, R, r) => { for (const sg of [-1, 1]) pcs.push({ s0: (cv - R) * SV, s1: (cv + R) * SV, f: s => { const y = s / SV - cv, o = Math.sqrt(Math.max(0, R * R - y * y)), i = Math.abs(y) < r ? Math.sqrt(r * r - y * y) : 0; return sg < 0 ? [cu - o, cu - i] : [cu + i, cu + o]; } }); };
  ring(-.29, .2, .2, .148); ring(.29, .2, .2, .148);
  const RH = [-.29, .2], FH = [.29, .2], BB = [-.03, .2], ST = [-.115, .47], HT = [.195, .49];
  bar(RH, BB); bar(BB, [-.13, .52]); bar(ST, HT); bar(BB, [.19, .455]); bar(RH, ST); bar([.185, .56], FH); bar([-.21, .535], [-.05, .535], .045); bar([.12, .585], [.27, .6], .04);
  return { len: .96, pieces: pcs };
}
function lineDefs2() {
  const out = lineDefs(), gl = bikeGlyph(), R = M.rng(6312), pp0 = L.LANE + L.BIKE / 2;
  for (const k of ['E', 'W', 'S', 'N']) { const a = ARMS[k], n = [-a[1], a[0]], W = (os, pp) => [a[0] * os + n[0] * pp, a[1] * os + n[1] * pp];
    for (const os of [17.5, 29.5, 41.5, 53.5, 65.5]) for (const sg of [-1, 1]) { const off = os >= BR - 1e-6 ? 9 : .3 * clamp((os - 9) / 31) + .1 * R();
      out.push(sg < 0 ? { o: W(os + gl.len, -pp0), d: [-a[0], -a[1]], len: gl.len, pieces: gl.pieces, off } : { o: W(os, pp0), d: a, len: gl.len, pieces: gl.pieces, off }); } }
  return out;
}
// tape piece: an array [s0, s1, width0, width1] (band around the axis) or { s0, s1, f(s) → [lo, hi] } (any shape sliced along s)
function lineGeo(defs) {
  const P = [], N = [], OR = [], D = [], LN = [], O = [], I = []; let vi = 0;
  for (const l of defs) { const nx = -l.d[1], nz = l.d[0];
    for (const pc of l.pieces) { const fn = !Array.isArray(pc), s0 = fn ? pc.s0 : pc[0], s1 = fn ? pc.s1 : pc[1], k = Math.max(1, Math.ceil((s1 - s0) / (fn ? .025 : .04)));
      for (let i = 0; i <= k; i++) { const s = s0 + (s1 - s0) * i / k; let lo, hi; if (fn) [lo, hi] = pc.f(s); else { hi = (pc[2] + (pc[3] - pc[2]) * i / k) / 2; lo = -hi; }
        for (const w of [lo, hi]) { P.push(l.o[0] + l.d[0] * s + nx * w, Y_LINE, l.o[1] + l.d[1] * s + nz * w); N.push(0, 1, 0); OR.push(l.o[0], l.o[1]); D.push(l.d[0], l.d[1]); LN.push(l.len); O.push(l.off); }
        if (i < k) I.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
        vi += 2; } } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aOrig', new THREE.Float32BufferAttribute(OR, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 2));
  g.setAttribute('aL', new THREE.Float32BufferAttribute(LN, 1)); g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I); return g;
}
// ── square furniture (furn): all InstancedMesh, the motion is a pure function of furn ──
// a bicycle of the vehicles module merged by material (wheels unpacked from instances); the paint is white and the instance gives its colour
function bakeBike(ctx, kind, VH) {
  const b = VH.bike(ctx, kind, { parent: null }); b.set({ wheel: .3 }); b.group.updateMatrixWorld(true);
  const pm = b.group.children[0].children[0].material, by = new Map(), m4 = new THREE.Matrix4();
  b.group.traverse(o => { if (!o.isMesh) return; const n = o.isInstancedMesh ? o.count : 1, vc = !!o.material.vertexColors;
    for (let i = 0; i < n; i++) { let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); if (o.isInstancedMesh) { o.getMatrixAt(i, m4); g.applyMatrix4(m4); } g.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k) && !(vc && k === 'color')) g.deleteAttribute(k);
      const cnt = g.attributes.position.count; if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
      if (vc) { const c = g.attributes.color, a = new Float32Array(cnt * 3).fill(1); if (c) for (let j = 0; j < cnt; j++) { a[j * 3] = c.getX(j); a[j * 3 + 1] = c.getY(j); a[j * 3 + 2] = c.getZ(j); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
      if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); } });
  return [...by].map(([mat, list]) => ({ geo: G.merge(list), mat: mat === pm ? M.paint('#ffffff') : mat, paint: mat === pm }));
}
function furniture(ctx, group, galv, VH) {
  const all = [], IMn = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.visible = false; group.add(o); all.push(o); return o; };
  // bench: 4 oak slats on two black flat-steel frames
  const BL = 1.9, BY = .445, slat = [], frame = [];
  for (let i = 0; i < 4; i++) slat.push(G.boxUV(G.rbox(BL, .042, .1, .008).translate(0, BY, (i - 1.5) * .112), { swap: true }));
  for (const sx of [-1, 1]) { const x = sx * .78; frame.push(G.rbox(.06, .012, .46, .004).translate(x, BY - .027, 0), G.rbox(.06, .012, .46, .004).translate(x, .006, 0));
    for (const zParam of [-1, 1]) frame.push(G.rbox(.06, BY - .021, .012, .004).translate(x, (BY - .021) / 2, zParam * .224)); }
  const benchW = IMn(G.merge(slat), M.wood({ col: '#b98850', boards: 2, tile: .224, worn: .2, seed: 11, gap: .004, n: 512 }), 4), benchF = IMn(G.merge(frame), M.paint('#17181b', { rough: .5, coat: .3 }), 4);
  // lamp: slim conical post with a foot, conical diffuser and a flat hat
  const lampG = G.merge([G.lathe([[.1, 0], [.1, .03], [.075, .05], [.075, .95], [.06, 1.0], [.048, 1.04], [.04, 4.25], [.05, 4.27], [.05, 4.33]], 20), G.lathe([[.3, 4.545], [.33, 4.56], [.33, 4.585], [.24, 4.64], [0, 4.66]], 28)]);
  const lampM = new THREE.MeshStandardMaterial({ color: '#80868d', metalness: .7, roughness: .42 }), difM = new THREE.MeshStandardMaterial({ color: '#f1ede2', roughness: .4, emissive: new THREE.Color('#fff0cf'), emissiveIntensity: .1, side: THREE.DoubleSide });
  const lampP = IMn(lampG, lampM, 4), lampH = IMn(G.lathe([[.052, 4.33], [.3, 4.55]], 28), difM, 4);
  // rack: 3 steel hoops with feet, bicycles lean on it from both sides
  const hoop = []; for (const z of [-.8, 0, .8]) { hoop.push(G.tube([[-.42, -.02, z], [-.42, .35, z], [-.42, .66, z], [-.38, .78, z], [-.27, .82, z], [0, .82, z], [.27, .82, z], [.38, .78, z], [.42, .66, z], [.42, .35, z], [.42, -.02, z]], .024, 10));
    for (const x of [-.42, .42]) hoop.push(new THREE.CylinderGeometry(.052, .052, .008, 16).translate(x, .004, z)); }
  const rackI = IMn(G.merge(hoop), galv, 2);
  // layout: only the square corners |x|, |z| 19–23.5 m. A bench and a lamp in every corner, a rack with bicycles in the south-east and north-west corners
  const benches = [], lamps = [], racks = [], bikes = [], COL = ['#232327', '#a8342b', '#2d5a88', '#7fcfb4', '#d2a02c', '#e6e2d8', '#3a6b4c'];
  QUAD.forEach(([sx, zParam], qi) => { benches.push({ p: [sx * 20.7, 0, zParam * 22.9], ry: 0, len: BL, seatY: BY + .021, ord: qi }); lamps.push({ p: [sx * 19.35, 0, zParam * 23.1], h: 4.66, ord: qi + .4 }); });
  const SLOT = [[[-.8, -1, 0, 'city'], [0, -1, 1, 'ladies'], [0, 1, 0, 'city'], [.8, 1, 1, 'ladies']], [[-.8, 1, 1, 'ladies'], [0, -1, 0, 'city'], [.8, -1, 1, 'city']]];
  [[1, 1], [-1, -1]].forEach(([sx, zParam], ri) => { const p = [sx * 22.3, 0, zParam * 20.2]; racks.push({ p, ry: 0, ord: ri * 2 + .2 });
    SLOT[ri].forEach(([hz, side, dir, kind], bi) => bikes.push({ p: [p[0] + (bi % 2 ? .07 : -.05), 0, p[2] + hz + side * .17], ry: dir ? Math.PI : 0, lean: -side * .1 * (dir ? -1 : 1), kind, col: COL[(ri * 4 + bi) % COL.length], ord: ri * 2 + .5 + bi * .15 })); });
  const kinds = []; if (VH && VH.bike) for (const kind of ['city', 'ladies']) { const list = bikes.filter(b => b.kind === kind); let baked = null; try { baked = bakeBike(ctx, kind, VH); } catch (e) { console.warn('town_crossing: bicycles skipped (' + e.message + ')'); }
    if (baked) kinds.push({ list, parts: baked.map(({ geo, mat, paint }) => { const o = IMn(geo, mat, list.length); if (paint) list.forEach((b, i) => o.setColorAt(i, new THREE.Color(b.col))); return o; }) }); }
  if (!kinds.length) bikes.length = 0;
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(); let last = -1;
  const back = k => { k = clamp(k); const c = 1.70158; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
  const put = (im, i, p, ry, rx, s, dy = 0) => { s = Math.max(s, 1e-4); im.setMatrixAt(i, mx.compose(v.set(p[0], p[1] + dy, p[2]), q.setFromEuler(e.set(rx, ry, 0, 'YXZ')), sc.set(s, s, s))); };
  // furn 0–1: pieces pop out of the ground corner by corner (bench, rack, bicycles), lamps grow from under the paving
  function set(f) { if (f === last) return; last = f; const on = f > .001; for (const o of all) o.visible = on; if (!on) return;
    const K = ord => clamp((f - ord / 3.6 * .55) / .45);
    benches.forEach((b, i) => { const s = back(K(b.ord)); put(benchW, i, b.p, b.ry, 0, s); put(benchF, i, b.p, b.ry, 0, s); });
    lamps.forEach((l, i) => { const k = K(l.ord), dy = -4.75 * (1 - back(k)); put(lampP, i, l.p, 0, 0, k > 0 ? 1 : 0, dy); put(lampH, i, l.p, 0, 0, k > 0 ? 1 : 0, dy); });
    racks.forEach((r, i) => put(rackI, i, r.p, r.ry, 0, back(K(r.ord))));
    for (const { list, parts } of kinds) list.forEach((b, i) => { const s = back(K(b.ord)); for (const o of parts) put(o, i, b.p, b.ry, b.lean, s); });
    for (const o of all) o.instanceMatrix.needsUpdate = true; }
  return { set, meshes: all, anchors: { benches: benches.map(({ p, ry, len, seatY }) => ({ p, ry, len, seatY })), lamps: lamps.map(({ p, h }) => ({ p, h })), racks: racks.map(({ p, ry }) => ({ p, ry })), bikes: bikes.map(({ p, ry, kind }) => ({ p, ry, kind })) } };
}
// tape in the shader: the part s < r is wound into a spiral (radius grows by TH per turn), the roll travels along the line; at the end it shrinks and vanishes
const ROLL = `uniform float uLines; attribute vec2 aOrig; attribute vec2 aD; attribute float aL; attribute float aO; varying vec2 vFl;
void roll(vec3 p, out vec3 P, out vec3 Nn) {
  vec2 n2 = vec2(-aD.y, aD.x), rel = p.xz - aOrig; float s = dot(rel, aD), w = dot(rel, n2);
  float q = clamp((uLines - aO) / ${SPAN}, 0., 1.), pe = smoothstep(0., .8, q), vz = smoothstep(.8, 1., q);
  float r = aL * pe, b = ${TH} / 6.2831853, R0 = ${R0};
  float phT = (sqrt(R0 * R0 + 2. * b * r) - R0) / b, Rout = R0 + b * phT, al = s, h = 0.; Nn = vec3(0., 1., 0.);
  if (s < r) { float phS = (sqrt(R0 * R0 + 2. * b * s) - R0) / b, Rs = R0 + b * phS, th = phT - phS;
    al = r - Rs * sin(th); h = Rout - Rs * cos(th); Nn = vec3(aD.x * sin(th), cos(th), aD.y * sin(th)); }
  vec3 Q = vec3(aOrig.x + aD.x * al + n2.x * w, p.y + h, aOrig.y + aD.y * al + n2.y * w);
  vec3 C = vec3(aOrig.x + aD.x * r, p.y + Rout + vz * .3, aOrig.y + aD.y * r);
  P = C + (Q - C) * (1. - vz);
}
`;
function lineMats(U) {
  const m = new THREE.MeshStandardMaterial({ color: L.PAL.paint, roughness: .5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.customProgramCacheKey = () => 'townCrossing-lines';
  m.onBeforeCompile = sh => { sh.uniforms.uLines = U.uLines;
    sh.vertexShader = ROLL + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 _rp; vec3 objectNormal; roll(position, _rp, objectNormal); vFl = position.xz;').replace('#include <begin_vertex>', 'vec3 transformed = _rp;');
    sh.fragmentShader = 'varying vec2 vFl;\n' + GN + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= (.86 + .14 * cF(vFl * 6.)) * mix(.6, 1., smoothstep(.3, .5, cF(vFl * 2.6 + 4.) + .22 * cN(vFl * 38.)));'); };
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  dm.customProgramCacheKey = () => 'townCrossing-linesD';
  dm.onBeforeCompile = sh => { sh.uniforms.uLines = U.uLines; sh.vertexShader = ROLL + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed; vec3 _nn; roll(position, transformed, _nn); vFl = position.xz;'); };
  return [m, dm];
}

// ── BUILD ──
export async function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'townCrossing'; ctx.scene.add(group);
  const O = o.origin || [0, 0, 0], ROT = o.rot || 0; group.position.set(O[0], O[1], O[2]); group.rotation.y = ROT; group.updateMatrixWorld(true);
  INV = { value: new THREE.Matrix4().copy(group.matrixWorld).invert() }; const inv = INV;
  const VH = o.vehicles ? (typeof o.vehicles === 'string' ? await ctx.optional(o.vehicles) : o.vehicles) : null;
  const U = { uLines: { value: 0 }, uBrick: { value: 0 }, uWet: { value: 0 }, uRmax: { value: RMAX }, uBikeK: { value: new THREE.Vector3() } };
  const ca = new THREE.Color(L.PAL.asphalt), cb = new THREE.Color(BIKE_C); U.uBikeK.value.set(cb.r / ca.r * TINT.bike[0], cb.g / ca.g * TINT.bike[1], cb.b / ca.b * TINT.bike[2]);
  const flatMesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; return m; };

  // ── BEFORE: road (a cross with rounded inner corners) + bike lanes, tracks and patches in the shader ──
  const at = asphaltTex();
  const road = wpatch(new THREE.MeshStandardMaterial({ map: at.map, normalMap: at.normalMap, roughnessMap: at.roughnessMap, roughness: 1, envMapIntensity: .8 }), 'road', {
    uni: { uBikeK: U.uBikeK }, head: 'uniform vec3 uBikeK; float trk(float p, float c){ return 1. - smoothstep(.12, .3, abs(p - c)); }',
    col: `vec2 w = vWP.xz, a = abs(w); float pa = min(a.x, a.y), oa = max(a.x, a.y);
      float fo = fwidth(oa) * .75 + 1e-4, fp = fwidth(pa) * .75 + 1e-4;
      float bike = max(cBand(pa, ${L.LANE.toFixed(2)}, ${E.toFixed(2)}) * smoothstep(${L.ZEBRA[1].toFixed(2)} - fo, ${L.ZEBRA[1].toFixed(2)} + fo, oa),
                       cBand(oa, ${XB[0].toFixed(2)}, ${XB[1].toFixed(2)}) * (1. - smoothstep(${E.toFixed(2)} - fp, ${E.toFixed(2)} + fp, pa)));
      vec3 c = diffuseColor.rgb; c = mix(c, c * uBikeK, bike);
      float tx = (trk(a.y, .95) + trk(a.y, 2.55)) * step(a.y, 3.5) * mix(.45, 1., smoothstep(4., 12., a.x));
      float tz = (trk(a.x, .95) + trk(a.x, 2.55)) * step(a.x, 3.5) * mix(.45, 1., smoothstep(4., 12., a.y));
      float tr = clamp(max(tx, tz), 0., 1.) * (.55 + .45 * cN(w * .35)); c *= 1. - .34 * tr;
      float bx = max(a.x, a.y) - 9.3, fb = fwidth(bx) + 1e-4; c *= mix(.86, 1., smoothstep(-fb, fb, bx)); c *= 1. - .45 * (1. - smoothstep(.015, .015 + fb * 1.5, abs(bx)));
      vec2 kg = floor(w / 9.), kl = w - (kg + .5) * 9.; float kh = cH(kg + 11.7), ka = kh * 31.4, kd = abs(dot(kl, vec2(-sin(ka), cos(ka))) - .35 * sin(dot(kl, vec2(cos(ka), sin(ka))) * 1.7 + kh * 9.));
      float kf = fwidth(kd) + 1e-4; c *= 1. - .5 * step(kh, .4) * (1. - smoothstep(.012, .012 + kf * 1.5, kd)) * step(length(kl), 3.6);
      float oil = exp(-pow((pa - 1.75) / .38, 2.)) * smoothstep(9., 13., oa) * (1. - smoothstep(17., 30., oa)) * step(pa, 3.5); c *= 1. - .16 * oil * (.5 + .5 * cN(w * 1.3));
      vec2 g = floor(w / 7.), gc = (g + .5) * 7.; float ph = cH(g + 3.7);
      if (ph < .3 && oa > 4.) { vec2 hs = vec2(.6 + cH(g + 9.1) * 2.2, .5 + cH(g + 1.3) * 1.6), ctr = gc + (vec2(cH(g + 5.5), cH(g + 8.2)) - .5) * (7. - 2. * hs - .4);
        vec2 dd = abs(w - ctr) - hs; float sd = max(dd.x, dd.y), f2 = fwidth(sd) + 1e-4;
        c *= mix(1., ph < .15 ? .8 : 1.12, 1. - smoothstep(-f2, f2, sd)); c *= 1. - .5 * (1. - smoothstep(.02, .02 + f2 * 1.5, abs(sd))); }
      c *= 1. - .14 * smoothstep(5.05, 5.5, pa) * step(pa, 5.5) * step(9., oa);
      c *= (.9 + .16 * cF(w * .05)) * (.95 + .1 * cN(w * .7)); diffuseColor.rgb = c; float _tr = tr;`,
    rough: 'roughnessFactor = clamp(roughnessFactor - .16 * _tr - .06 * bike, .35, 1.);' });
  road.color.setRGB(...TINT.road);
  const rp = []; QUAD.forEach(([sx, zParam]) => { const piece = mirror([[A, E], ...arc(E + RCO, E + RCO, RCO, -Math.PI / 2, -Math.PI), [E, A]], sx, zParam); rp.push(...(sx * zParam < 0 ? piece.reverse() : piece)); });
  group.add(flatMesh(flat(rp, 0), road));

  // ── BEFORE: sidewalks (slabs down to −0.4 m, top +CURB), corners to the facades, curbs, beds. Inside |axis| = 40 they sink, beyond 40 they stay (gFix: a normal street) ──
  const tt = tileTex();
  const tiles = wpatch(new THREE.MeshStandardMaterial({ map: tt.map, normalMap: tt.normalMap, roughnessMap: tt.roughnessMap, roughness: 1, envMapIntensity: .7 }), 'tiles',
    { col: 'diffuseColor.rgb *= (.9 + .16 * cF(vWP.xz * .07)) * (.95 + .1 * cN(vWP.xz * .8));' });
  const ct = stoneTex(L.PAL.curb), curbM = wpatch(new THREE.MeshStandardMaterial({ map: ct.map, normalMap: ct.normalMap, roughnessMap: ct.roughnessMap, roughness: 1, envMapIntensity: .8 }), 'curb', {
    col: `vec2 aa = abs(vWP.xz); float jd = .5, ji = 0.;
      if (aa.y > 5.3 && aa.y < 5.8 && aa.x > 8.) { jd = fract(vWP.x); ji = floor(vWP.x); } else if (aa.x > 5.3 && aa.x < 5.8 && aa.y > 8.) { jd = fract(vWP.z); ji = floor(vWP.z) + 57.; }
      else if (aa.x < 8.05 && aa.y < 8.05) { float ca = atan(8. - aa.y, 8. - aa.x) / 1.5707963 * 8.; jd = fract(ca); ji = floor(ca) + 131.; }
      float fj = fwidth(jd) + 1e-4; diffuseColor.rgb *= (1. - .5 * (1. - smoothstep(.004, .004 + fj * 1.5, min(jd, 1. - jd)))) * (.92 + .16 * cH(vec2(ji, sign(vWP.x) + 2. * sign(vWP.z))));` });
  const it = stoneTex(L.PAL.walkD), isleTop = new THREE.MeshStandardMaterial({ map: it.map, normalMap: it.normalMap, roughnessMap: it.roughnessMap, roughness: 1 });
  tiles.color.setRGB(...TINT.walk); curbM.color.setRGB(...TINT.stone); isleTop.color.setRGB(...TINT.stone);
  const gWalk = new THREE.Group(), gCurb = new THREE.Group(), gBed = new THREE.Group(), gRail = new THREE.Group(), gFix = new THREE.Group(); group.add(gWalk, gCurb, gBed, gRail, gFix);
  const plat = [], platF = [], curb = [], curbF = [], bedRim = [], bedTop = [], shrub = [], cb2 = L.CURB + .012;
  for (const [sx, zParam] of QUAD) {
    plat.push(extr(mirror([[E, E + RCO], [E, BR], [F, BR], [F, S], [S, S], [S, F], [BR, F], [BR, E], ...arc(E + RCO, E + RCO, RCO, -Math.PI / 2, -Math.PI).slice(0, -1)], sx, zParam), -.4, L.CURB));
    platF.push(extr(mirror([[BR, E], [A, E], [A, F], [BR, F]], sx, zParam), -.4, L.CURB), extr(mirror([[E, BR], [F, BR], [F, A], [E, A]], sx, zParam), -.4, L.CURB));
    const o = [[BR, E - .01], ...arc(E + RCO, E + RCO, RCO + .01, -Math.PI / 2, -Math.PI), [E - .01, BR]], i = [[BR, E + CW], ...arc(E + RCO, E + RCO, RCO - CW, -Math.PI / 2, -Math.PI), [E + CW, BR]];
    curb.push(extr(mirror([...o, ...i.reverse()], sx, zParam), -.3, cb2, .012));
    curbF.push(extr(mirror([[BR + .02, E - .01], [A, E - .01], [A, E + CW], [BR + .02, E + CW]], sx, zParam), -.3, cb2, .012), extr(mirror([[E - .01, BR + .02], [E + CW, BR + .02], [E + CW, A], [E - .01, A]], sx, zParam), -.3, cb2, .012));
    // beds at the facades of a corner: along x = S and z = S
    for (const [cx, cz, w, d] of [[S - 1.3, (F + S) / 2, 1.4, 5], [(F + S) / 2, S - 1.3, 5, 1.4]]) {
      const X = cx * sx, Z = cz * zParam; bedRim.push(G.boxUV(G.rbox(w, .5, d, .03)).translate(X, L.CURB + .03, Z)); bedTop.push(new THREE.BoxGeometry(w - .24, .05, d - .24).translate(X, L.CURB + .26, Z));
      const R = M.rng(Math.round(X * 7 + Z * 13 + 400)); const long = d > w;
      for (let k = 0; k < 3; k++) { const s = (k - 1) * 1.45 + (R() - .5) * .3, r = .38 + R() * .14; shrub.push(new THREE.IcosahedronGeometry(r, 2).scale(1, .78, 1).translate(X + (long ? 0 : s), L.CURB + .3 + r * .55, Z + (long ? s : 0))); }
    }
  }
  const platM = G.mesh(G.merge(plat), tiles); platM.castShadow = false; gWalk.add(platM);
  const platFM = G.mesh(G.merge(platF), tiles); platFM.castShadow = false; gFix.add(platFM, G.mesh(G.merge(curbF), curbM));
  gCurb.add(G.mesh(G.merge(curb), curbM));
  const bedG = new THREE.MeshStandardMaterial({ color: GRASS, roughness: .95 }), shrubM = new THREE.MeshStandardMaterial({ color: '#3f6e2a', roughness: .8 }); bedG.color.multiply(new THREE.Color().setRGB(...TINT.grass)); shrubM.color.multiply(new THREE.Color().setRGB(...TINT.grass));
  gBed.add(G.mesh(G.merge(bedRim), curbM), G.mesh(G.merge(bedTop), bedG), G.mesh(G.merge(shrub), shrubM));

  // ── BEFORE: splitter islands, striped bollards at the nose, galvanised railings ──
  const isleO = [], isleI = [], rails = [], bW = [], bK = [], islands = {};
  for (const [k, a] of Object.entries(ARMS)) {
    const [i0, i1] = L.ISLAND, hw = L.ISLAND_W / 2, n = [-a[1], a[0]], W = (os, pp, y) => [a[0] * os + n[0] * pp, y, a[1] * os + n[1] * pp];
    islands[k] = [a[0] * (i0 + i1) / 2, a[1] * (i0 + i1) / 2];
    isleO.push(extr(stadium(a, i0, i1, hw), -.3, .15, .02)); isleI.push(extr(stadium(a, i0 + .16, i1 - .16, hw - .16), -.3, .158));
    const rx = hw - .13, y1 = 1.12, posts = 5, p0 = i0 + .95, p1 = i1 - .45;
    for (const s of [-1, 1]) {
      rails.push(cyl(W(p0, s * rx, y1), W(p1, s * rx, y1), .028), cyl(W(p0, s * rx, .62), W(p1, s * rx, .62), .02));
      for (let j = 0; j < posts; j++) { const os = p0 + (p1 - p0) * j / (posts - 1); rails.push(cyl(W(os, s * rx, .1), W(os, s * rx, y1 + .02), .026)); }
    }
    const bp = W(i0 + .42, 0, 0);
    for (let j = 0; j < 5; j++) (j % 2 ? bK : bW).push(new THREE.CylinderGeometry(.085, .085, .18, 20).translate(bp[0], .155 + .09 + j * .18, bp[2]));
    bK.push(new THREE.SphereGeometry(.085, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(bp[0], .155 + .9, bp[2]));
  }
  gCurb.add(G.mesh(G.merge(isleO), curbM), G.mesh(G.merge(isleI), isleTop));
  const galv = new THREE.MeshStandardMaterial({ color: '#b9bec4', metalness: .85, roughness: .42, envMapIntensity: 1.2 });
  gRail.add(G.mesh(G.merge(rails), galv), G.mesh(G.merge(bW), M.paint('#efefea')), G.mesh(G.merge(bK), M.paint('#1b1c1f')));

  // ── BEFORE: markings (tape) ──
  const [lineM, lineD] = lineMats(U), lines = new THREE.Mesh(lineGeo(lineDefs2()), lineM);
  lines.customDepthMaterial = lineD; lines.castShadow = true; lines.receiveShadow = true; lines.frustumCulled = false; group.add(lines);

  // ── BEFORE: tactile paving before the zebras (drops with the sidewalk), manholes and gullies at the curb (they lie below the brick level) ──
  const pOff = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };
  const tct = tactileTex(), tactM = new THREE.MeshStandardMaterial({ map: tct.map, normalMap: tct.normalMap, roughnessMap: tct.roughnessMap, roughness: 1 }); tactM.color.setRGB(...TINT.stone);
  const mht = manholeTex(), mhM = new THREE.MeshStandardMaterial({ map: mht.map, normalMap: mht.normalMap, roughnessMap: mht.roughnessMap, roughness: 1, metalness: .35, ...pOff });
  const glt = gullyTex(), glM = new THREE.MeshStandardMaterial({ map: glt.map, normalMap: glt.normalMap, roughnessMap: glt.roughnessMap, roughness: 1, metalness: .35, ...pOff });
  const tac = [], mhG = [], gul = [], zl = L.ZEBRA[1] - L.ZEBRA[0], zc = (L.ZEBRA[0] + L.ZEBRA[1]) / 2;
  for (const a of Object.values(ARMS)) { const n = [-a[1], a[0]], ry = Math.atan2(-a[1], a[0]), W = (os, pp, y) => [a[0] * os + n[0] * pp, y, a[1] * os + n[1] * pp];
    for (const sg of [-1, 1]) {
      tac.push(G.boxUV(new THREE.BoxGeometry(zl, .03, .6)).rotateY(ry).translate(...W(zc, sg * (E + CW + .32), L.CURB - .011)));
      for (const os of [19.5, 33.5, 47.5, 61.5]) gul.push(new THREE.PlaneGeometry(.5, .32).rotateX(-Math.PI / 2).rotateY(ry).translate(...W(os, sg * (E - .2), .003)));
    } }
  [[28, 1.75], [-33, -1.75], [-1.75, 30], [1.75, -27], [52, 1.75], [-1.75, 58], [-55, -1.75], [2.3, -2.6], [-5.5, 1.4]].forEach(([x, z], i) => mhG.push(new THREE.CircleGeometry(.33, 40).rotateX(-Math.PI / 2).rotateY(i * 1.3).translate(x, .003, z)));
  const tacM = G.mesh(G.merge(tac), tactM); tacM.castShadow = false; gWalk.add(tacM); group.add(flatMesh(G.merge(mhG), mhM), flatMesh(G.merge(gul), glM));

  // ── AFTER: brick (square ±SQ + arms to 40), revealed brick by brick from a uniform. Brick tone, borders, granite, wet circles and gloss are in the shader; the material colour stays (1, 1, 1) ──
  const bt = brickTex(), f2 = x => x.toFixed(4), RI = L.R_ISLAND, RF = L.R_FOUNT, V3 = (x, y, z) => ({ value: new THREE.Vector3(x, y, z) });
  // calibration on the image: brick albedo, joint, granite, tint of direct gloss / sky reflection / ambient light, roughness factor
  Object.assign(U, { uBrickK: V3(.195, .0555, .0234), uJoint: V3(.30, .215, .12), uGran: V3(.33, .32, .28), uSpecK: V3(1, .6, .34), uEnvK: V3(.7, .5, .36), uAmbK: V3(1, 1, 1), uRoughK: { value: 1 }, uSunI: { value: 1 },
    uBrickG: V3(.329, .150, .079), uAmbG: V3(1, 1.1, 1.35), uGrassG: V3(1.9, 1.55, .95) });
  const brickM = wpatch(new THREE.MeshStandardMaterial({ map: bt.map, normalMap: bt.normalMap, roughnessMap: bt.roughnessMap, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 'brick', {
    uni: { uBrick: U.uBrick, uWet: U.uWet, uRmax: U.uRmax, uBrickK: U.uBrickK, uJoint: U.uJoint, uGran: U.uGran, uSpecK: U.uSpecK, uEnvK: U.uEnvK, uAmbK: U.uAmbK, uRoughK: U.uRoughK, uBrickG: U.uBrickG, uAmbG: U.uAmbG, uSunDir: ctx.U.sunDir },
    head: `uniform float uBrick, uWet, uRmax, uRoughK; uniform vec3 uBrickK, uJoint, uGran, uSpecK, uEnvK, uAmbK, uBrickG, uAmbG, uSunDir;
      vec3 bTone(float h, float j){ vec3 t = h < .46 ? vec3(1.) : h < .68 ? vec3(1.16, 1.30, 1.22) : h < .87 ? vec3(.86, .68, .66) : vec3(.66, .56, .62); return t * (.9 + .2 * j); }
      float jl(float d, float w, float f){ return (1. - smoothstep(w - f, w + f, abs(d))) * min(1., w / f); }`,
    disc: `vec2 q = vec2(vWP.x + vWP.z, vWP.z - vWP.x) * 7.0710678, c = floor(q), o = c, zParam = vec2(2., 1.); float d = mod(c.x - c.y, 4.);
      if (d > .5 && d < 1.5) o = c - vec2(1., 0.); else if (d > 1.5 && d < 2.5) { o = c - vec2(0., 1.); zParam = vec2(1., 2.); } else if (d > 2.5) zParam = vec2(1., 2.);
      vec2 bq = (o + zParam * .5) * .1, bw = vec2(bq.x - bq.y, bq.x + bq.y) * .70710678; float bd = length(bw), bh = cH(o + vec2(.31, .77));
      float jag = (cN(bw / max(bd, .01) * 2.2 + 5.) - .5) * 1.6;
      float rv = mix(-5., uRmax + 5., uBrick) - (bd + jag - bh * .45 - step(.985, bh) * (bh - .985) * 110.); if (rv < 0.) discard;`,
    col: `vec2 aa = abs(vWP.xz); float fd = 1e3, fa = 0.;
      if (aa.x <= ${S}.01 && aa.y <= ${S}.01) {
        if (aa.y > ${F}) { fd = ${S}. - aa.x; fa = vWP.z; } else { fd = length(vec2(${S}. - aa.x, ${F} - aa.y)); fa = (vWP.x + vWP.z) * .7; }
        float d2 = aa.x > ${F} ? ${S}. - aa.y : length(vec2(${F} - aa.x, ${S}. - aa.y)); if (d2 < fd) { fd = d2; fa = aa.x > ${F} ? vWP.x : (vWP.x - vWP.z) * .7; }
      } else if (aa.y <= ${F}) { fd = ${F} - aa.y; fa = vWP.x; } else { fd = ${F} - aa.x; fa = vWP.z; }
      float px = length(fwidth(vWP.xz)) * .7 + 1e-5, rr = length(vWP.xz), an = atan(vWP.z, vWP.x), lod = 1. - smoothstep(.04, .13, px);
      vec3 tx = sampledDiffuseColor.rgb, tavg = vec3(.964, .948, .934); float h1 = cH(o + vec2(7.13, 3.71)), h2 = cH(o + vec2(1.37, 9.19)), jm = tx.g, flatN = 0.;
      vec3 alb = mix(tavg, bTone(h1, h2), lod) * (.56 + .88 * tx.r); alb = mix(alb, alb * vec3(1.12, 1.14, 1.2), tx.b * .5);
      if (rr > ${f2(RK1)} && rr < ${f2(RI)}) {
        float rc = (rr - ${f2(RK1)}) / ${f2(CRS)}, ci = floor(rc), nb = floor(6.2831853 * (${f2(RK1)} + (ci + .5) * ${f2(CRS)}) / .108), tt = an / 6.2831853 * nb + ci * .5, bi = floor(tt), ft = fract(tt), fc = fract(rc);
        alb = mix(tavg, bTone(cH(vec2(bi, ci) + .37), cH(vec2(bi, ci) + 5.1)), lod) * (.84 + .32 * cF(vWP.xz * 23.));
        jm = max(jl(min(ft, 1. - ft) * 6.2831853 * rr / nb, .0035, px), jl(min(fc, 1. - fc) * ${f2(CRS)}, .0035, px)); flatN = 1.; }
      float gold = 1. - smoothstep(.3, .7, uSunDir.y); vec3 bk = mix(uBrickK, uBrickG, gold); alb *= bk;
      float ck = (1. - smoothstep(-px, px, fd - ${f2(GW + CK)})) * smoothstep(-px, px, fd - ${f2(GW)});
      if (ck > 0.) { float cb = fa / .105, cf = fract(cb); vec3 ca = bk * vec3(.56, .5, .68) * (.8 + .4 * cH(vec2(floor(cb), 2.3))) * (.86 + .28 * cF(vWP.xz * 23.));
        alb = mix(alb, ca, ck); jm = mix(jm, max(jl(min(cf, 1. - cf) * .105, .0035, px), max(jl(fd - ${f2(GW)}, .004, px), jl(fd - ${f2(GW + CK)}, .004, px))), ck); flatN = max(flatN, ck); }

      float ed = ${BR}. - max(aa.x, aa.y), gzF = 1. - smoothstep(-px, px, fd - ${f2(GW)}), gzI = smoothstep(-px, px, rr - ${f2(RI)}) * (1. - smoothstep(-px, px, rr - ${f2(RI + GR)})), gzE = 1. - smoothstep(-px, px, ed - .4);
      float gz = max(gzF, max(gzI, gzE)), gs = gzI > .5 ? an * 64. / 6.2831853 : (gzE > gzF ? min(aa.x, aa.y) : fa) / .75, gf = fract(gs), gsc = gzI > .5 ? 6.2831853 * rr / 64. : .75;
      float gj = max(jl(min(gf, 1. - gf) * gsc, .003, px), max(max(jl(rr - ${f2(RI)}, .004, px), jl(rr - ${f2(RI + GR)}, .004, px)), jl(ed - .4, .004, px)));
      vec3 ga = uGran * (.9 + .2 * cF(vWP.xz * 6.)) * (.93 + .14 * cH(vec2(floor(gs), 1.7))) * (.94 + .12 * cN(vWP.xz * 70.) * lod);
      alb = mix(alb, ga, gz); jm = mix(jm, gj, gz); alb = mix(alb, mix(uJoint, vec3(.11, .1, .095), gz), jm);
      alb *= (.93 + .13 * cF(vWP.xz * .055)) * (.965 + .07 * cN(vWP.xz * .6)) * mix(.86, 1., smoothstep(.25, 2.2, fd));
      alb = mix(alb, alb * vec3(1.05, .93, .84), .55 * smoothstep(.42, .72, cF(vWP.xz * .17 + 9.)) * (1. - gz));

      float ai = floor(an / .2617994 + .5) * .2617994, dn = length(vWP.xz - vec2(cos(ai), sin(ai)) * ${f2(RF)}), wn = cN(vWP.xz * 2.1 + 3.), wn2 = cN(vWP.xz * 7.3);
      float wet = uWet * max(1. - smoothstep(.38 + .28 * wn, .66 + .42 * wn + .12 * wn2, dn), .3 * (1. - smoothstep(.15, .9 + .5 * wn, abs(rr - ${f2(RF)}))) * smoothstep(.4, .62, .5 * wn + .5 * wn2));
      alb *= mix(1., .64, wet);
      diffuseColor.rgb = diffuse * alb * mix(.78, 1., smoothstep(0., .45, rv));`,
    rough: `float rb = roughnessFactor * uRoughK * (.93 + .14 * h2);
      rb = mix(rb, .78 * uRoughK, flatN * (1. - jm)); rb = mix(rb, .5, gz * (1. - jm)); rb = mix(rb, .95, jm * max(flatN, gz));
      roughnessFactor = clamp(mix(rb, .2, wet * (1. - .5 * jm)), .08, 1.);`,
    nrm: 'normal = normalize(mix(normal, nonPerturbedNormal, clamp(max(max(flatN, gz), wet * .6), 0., 1.)));',
    end: `float gw = max(gz, wet);
      reflectedLight.directSpecular *= mix(uSpecK, vec3(1.), gw); reflectedLight.indirectSpecular *= mix(mix(uEnvK, vec3(.85), gz), vec3(.5, .42, .36), wet); reflectedLight.indirectDiffuse *= mix(mix(uAmbK, uAmbG, gold), vec3(1.), gz);` });
  const bp = [[BR, -F], [BR, F], [S, F], [S, S], [F, S], [F, BR], [-F, BR], [-F, S], [-S, S], [-S, F], [-BR, F], [-BR, -F], [-S, -F], [-S, -S], [-F, -S], [-F, -BR], [F, -BR], [F, -S], [S, -S], [S, -F]];
  const bg = flat(bp, Y_BRICK), pa = bg.attributes.position, buv = new Float32Array(pa.count * 2);
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); buv[i * 2] = (x + z) * 7.0710678 / 32; buv[i * 2 + 1] = (z - x) * 7.0710678 / 32; }
  bg.setAttribute('uv', new THREE.BufferAttribute(buv, 2));
  const brick = flatMesh(bg, brickM); group.add(brick);
  road.color.multiplyScalar(1.5); U.uBikeK.value.multiplyScalar(1 / 1.5);

  // ── AFTER: island: lawn (mowing and an uneven edge in the shader), raised granite curb of jointed pieces, steel nozzle plates in the paving ──
  const gIsle = new THREE.Group(); group.add(gIsle);
  const RM = RK0 + .12, gt = grassTex();
  const grass = wpatch(new THREE.MeshStandardMaterial({ map: gt.map, normalMap: gt.normalMap, roughnessMap: gt.roughnessMap, roughness: 1 }), 'grass', {
    uni: { uGrassG: U.uGrassG, uSunDir: ctx.U.sunDir }, head: 'uniform vec3 uGrassG, uSunDir;',
    disc: `float gr = length(vWP.xz), gan = atan(vWP.z, vWP.x); if (gr > ${f2(RK0 + .035)} + .07 * cN(vec2(gan * 40., 1.3)) + .035 * cN(vec2(gan * 160., 7.1))) discard;`,
    col: `vec2 gw = vWP.xz; float st = mix(smoothstep(-.14, .14, sin(dot(gw, vec2(.94, .34)) * 3.6)), .72, smoothstep(5.8, 5.95, gr));
      vec3 gc = diffuseColor.rgb * mix(.92, 1.08, st) * (.9 + .2 * cF(gw * .8)) * (.95 + .1 * cN(gw * 5.));
      diffuseColor.rgb = mix(gc, gc * vec3(1.16, 1.05, .78), .4 * smoothstep(.5, .78, cF(gw * .37 + 3.))) * mix(vec3(1.), uGrassG, 1. - smoothstep(.3, .7, uSunDir.y));` });
  const prof = []; for (let i = 0; i <= 24; i++) { const r = RM * (1 - i / 24); prof.push([r, .128 + .34 * (1 - Math.pow(r / RM, 2.2))]); }
  const mg = G.lathe(prof, 128), mp = mg.attributes.position, muv = new Float32Array(mp.count * 2);
  for (let i = 0; i < mp.count; i++) { muv[i * 2] = mp.getX(i); muv[i * 2 + 1] = mp.getZ(i); } mg.setAttribute('uv', new THREE.BufferAttribute(muv, 2));
  const mound = G.mesh(mg, grass); mound.castShadow = false; grass.color.setRGB(...TINT.grass);
  const gtx = stoneTex(L.PAL.granite), granite = wpatch(new THREE.MeshStandardMaterial({ map: gtx.map, normalMap: gtx.normalMap, roughnessMap: gtx.roughnessMap, roughness: 1 }), 'granite', {
    col: `float ka = atan(vWP.z, vWP.x) * 44. / 6.2831853, kf = fract(ka), kp = length(fwidth(vWP.xz)) * .7 + 1e-5, kd = min(kf, 1. - kf) * 6.2831853 * length(vWP.xz) / 44.;
      diffuseColor.rgb *= (.93 + .14 * cH(vec2(floor(ka), 4.1))) * (1. - .55 * (1. - smoothstep(.004 - kp, .004 + kp, kd)) * min(1., .004 / kp));` });
  const lg = G.lathe([[RK1, -.22], [RK1, .095], [RK1 - .022, .12], [RK0 + .022, .12], [RK0, .095], [RK0, -.22]], 160), lp = lg.attributes.position, luv = new Float32Array(lp.count * 2);
  for (let i = 0; i < lp.count; i++) { luv[i * 2] = lp.getX(i); luv[i * 2 + 1] = lp.getZ(i); } lg.setAttribute('uv', new THREE.BufferAttribute(luv, 2));
  const lip = G.mesh(lg, granite); granite.color.setRGB(...TINT.stone);
  const nozzles = [], noz = [];
  for (let i = 0; i < 24; i++) { const an = i / 24 * Math.PI * 2, x = Math.cos(an) * RF, z = Math.sin(an) * RF; nozzles.push([x, Y_NOZ, z]);
    const parts = [G.rbox(.4, .014, .4, .004).translate(0, .012, 0), new THREE.CylinderGeometry(.062, .072, .012, 24).translate(0, .024, 0), new THREE.CylinderGeometry(.02, .027, .016, 16).translate(0, .036, 0)];
    for (const [bx, bz] of QUAD) parts.push(new THREE.CylinderGeometry(.013, .013, .006, 8).translate(bx * .16, .021, bz * .16));
    for (const p of parts) noz.push(p.rotateY(-an).translate(x, 0, z)); }
  const nozM = G.mesh(G.merge(noz), M.steel(.34)); gIsle.add(mound, lip, nozM);

  // ── AFTER: fountains: clear core and sheath (InstancedMesh with shear), a spray crown and foam on top, falling drops, foam, rings and splashes at the foot.
  //    In backlight (looking toward the sun) the core and drops shine in the sun colour above the bloom threshold = sparkle ──
  const glint = (m, k) => { m.customProgramCacheKey = () => 'townCrossing-water' + k;
    m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uSunDir: ctx.U.sunDir, uSunCol: { value: ctx.sun.color }, uSunI: U.uSunI });
      sh.fragmentShader = 'uniform vec3 uSunDir, uSunCol; uniform float uSunI;\n' + sh.fragmentShader
        .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n diffuseColor.a *= .3 + .7 * pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.6);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n float wg = pow(max(dot(normalize(-vViewPosition), normalize((viewMatrix * vec4(uSunDir, 0.)).xyz)), 0.), 5.);
          totalEmissiveRadiance += uSunCol * uSunI * wg * ${k.toFixed(2)}; diffuseColor.a = min(1., diffuseColor.a + wg * ${(k * .4).toFixed(2)});`); }; return m; };
  const wmat = (op, em, k, side = THREE.FrontSide) => glint(ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#f4fbff', emissive: new THREE.Color('#bfe4f8'), emissiveIntensity: em, roughness: .06, metalness: 0, opacity: op, depthWrite: false, side })), k);
  const water = wmat(.85, .6, .7), sheath = wmat(.3, .4, .12), spray = wmat(.2, .4, .1, THREE.DoubleSide), dropM = wmat(.85, .55, .6);
  const foamM = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#f6fcff', emissive: new THREE.Color('#bfe4f8'), emissiveIntensity: .55, roughness: .3, opacity: .75, depthWrite: false }));
  const ripM = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const jetGeo = (r0, r1, k) => { const g = new THREE.CylinderGeometry(r1, r0, 1, 14, 24, true).translate(0, .5, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = 1 + k * (Math.sin(y * 23 + Math.atan2(p.getZ(i), p.getX(i)) * 2) * .5 + Math.sin(y * 41) * .5) + .9 * k * y * y; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
  const IM = (g, m, n = 24) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; group.add(o); return o; };
  const jets = IM(jetGeo(.024, .017, .12), water), jets2 = IM(jetGeo(.052, .04, .24), sheath), umb = IM(G.lathe([[.13, -.2], [.115, -.1], [.08, -.03], [.04, .008], [0, .015]], 24), spray);
  jets2.castShadow = true;
  const ico = new THREE.IcosahedronGeometry(1, 2), foamT = IM(ico, foamM), foamB = IM(ico, foamM), rip = IM(new THREE.RingGeometry(.88, 1, 40).rotateX(-Math.PI / 2), ripM, 48);
  const ND = 40, NB = 10, drops = IM(new THREE.SphereGeometry(1, 6, 4), dropM, 24 * ND), FX = [jets, jets2, umb, foamT, foamB, rip, drops];
  const DR = M.rng(1963), dP = Array.from({ length: 24 * ND }, (_, k) => k % ND < ND - NB ? { ph: DR(), an: DR() * Math.PI * 2, vr: .2 + DR() * .65, vy: .3 + DR() * 1.0, zParam: .008 + DR() * .011 }
    : { ph: DR(), an: DR() * Math.PI * 2, vr: .15 + DR() * .35, vy: .5 + DR() * .7, zParam: .006 + DR() * .006, base: true });
  const mtx = new THREE.Matrix4(), col = new THREE.Color();

  // ── AFTER: square furniture ──
  const FU = furniture(ctx, group, galv, VH);

  // ── state ──
  function set({ lines: ln = 0, curbs = 0, brick: bk = 0, island = 0, fount = 0, t = 0, furn = 0 } = {}) {
    ln = clamp(ln); curbs = clamp(curbs); bk = clamp(bk); island = clamp(island); fount = clamp(fount);
    group.updateMatrixWorld(true); inv.value.copy(group.matrixWorld).invert();
    U.uLines.value = ln; U.uSunI.value = ctx.sun.intensity; FU.set(clamp(furn));
    const sink = (g, D, a, b) => { const k = ease(clamp((curbs - a) / (b - a))); g.position.y = -D * k; g.visible = k < .999; };
    sink(gRail, 1.45, 0, .7); sink(gBed, 1.4, .1, .9); sink(gCurb, .47, .15, 1);
    gWalk.position.y = -L.CURB * ease(clamp((curbs - .1) / .45));
    U.uBrick.value = bk; brick.visible = bk > .001; U.uWet.value = clamp(fount * 2.5) * Math.min(1, bk * 4);
    const ie = ease(island), dn = -.05 * (1 - ie); gIsle.visible = ie > .001; lip.position.y = -.14 * (1 - ie); nozM.position.y = dn; mound.scale.set(.9 + .1 * ie, Math.max(.001, ie), .9 + .1 * ie);
    const on = fount > .002 && ie > .3; for (const o of FX) o.visible = on; if (!on) return;
    const y0 = Y_NOZ + dn, yl = .016, fo = Math.min(1, fount * 3);
    for (let i = 0; i < 24; i++) { const [x, , z] = nozzles[i], h = 1.5 * fount * (1 + .035 * Math.sin(t * 5.1 + i * 2.3)), shx = .05 * Math.sin(t * 2.7 + i * 1.7) * fount + .02 * Math.sin(t * 6.3 + i), shz = .05 * Math.sin(t * 2.3 + i * 2.9) * fount;
      mtx.set(1, shx, 0, x, 0, h, 0, y0, 0, shz, 1, z, 0, 0, 0, 1); jets.setMatrixAt(i, mtx); jets2.setMatrixAt(i, mtx);
      const us = (.5 + .4 * fount) * (1 + .06 * Math.sin(t * 7.3 + i)); umb.setMatrixAt(i, mtx.makeScale(us, us, us).setPosition(x + shx, y0 + h, z + shz));
      const fr = .022 + .016 * fount; foamT.setMatrixAt(i, mtx.makeScale(fr * 1.4, fr, fr * 1.4).setPosition(x + shx, y0 + h + .01, z + shz));
      const fb = (.12 + .04 * Math.sin(t * 9 + i * 1.3)) * fo; foamB.setMatrixAt(i, mtx.makeScale(fb, fb * .3, fb).setPosition(x, yl, z));
      for (let k = 0; k < 2; k++) { const a = ((t * .8 + k * .5 + i * .37) % 1 + 1) % 1, r = (.1 + .2 * a) * fo; rip.setMatrixAt(i * 2 + k, mtx.makeScale(r, 1, r).setPosition(x, yl + .003, z)); rip.setColorAt(i * 2 + k, col.setScalar(.07 * (1 - a) * fo)); }
      for (let j = 0; j < ND; j++) { const p = dP[i * ND + j], s = p.zParam * fo;
        if (p.base) { const Tf = 2 * p.vy / 9.8, tau = (((t / Tf + p.ph) % 1) + 1) % 1 * Tf;
          drops.setMatrixAt(i * ND + j, mtx.makeScale(s, s, s).setPosition(x + Math.cos(p.an) * p.vr * tau, yl + p.vy * tau - 4.9 * tau * tau, z + Math.sin(p.an) * p.vr * tau)); continue; }
        const top = y0 + h, Tf = (p.vy + Math.sqrt(p.vy * p.vy + 19.6 * h)) / 9.8, tau = (((t / Tf + p.ph) % 1) + 1) % 1 * Tf, dy = p.vy * tau - 4.9 * tau * tau, st = 1.1 + .16 * Math.abs(p.vy - 9.8 * tau);
        drops.setMatrixAt(i * ND + j, mtx.makeScale(s, s * st, s).setPosition(x + shx + Math.cos(p.an) * p.vr * tau, Math.max(yl, top + dy), z + shz + Math.sin(p.an) * p.vr * tau)); } }
    for (const o of FX) o.instanceMatrix.needsUpdate = true; rip.instanceColor.needsUpdate = true;
  }
  set({});
  const W = p => { const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(group.matrixWorld); return [v.x, v.y, v.z]; }, W2 = p => { const q = W([p[0], 0, p[1]]); return [q[0], q[2]]; };
  const fa = FU.anchors, furnW = { benches: fa.benches.map(b => ({ ...b, p: W(b.p), ry: b.ry + ROT })), lamps: fa.lamps.map(l => ({ ...l, p: W(l.p) })), racks: fa.racks.map(r => ({ ...r, p: W(r.p), ry: r.ry + ROT })), bikes: fa.bikes.map(b => ({ ...b, p: W(b.p), ry: b.ry + ROT })) };
  const anchors = { nozzles: nozzles.map(W), islands: Object.fromEntries(Object.entries(islands).map(([k, v]) => [k, W2(v)])), brickY: Y_BRICK + O[1], curbTop: L.CURB + O[1], furn: furnW };
  const cams = {}; for (const [k, c] of Object.entries(CAMS)) cams[k] = [...W(c.slice(0, 3)), ...W(c.slice(3, 6)), c[6]];
  return { group, set, anchors, cams, debug: { U, mats: { road, tiles, brickM, grass, curbM, granite, isleTop }, furn: FU.meshes } };
}

// local cameras [x, y, z, tx, ty, tz, fov]: before from above, before at eye height from the north-east sidewalk, after from the north-west, after at eye height toward the sun,
// a nozzle close up, asphalt + zebra + curb close up, a bench and a rack
export const CAMS = { top: [32, 30, 32, 0, 0, 0, 50], eye: [14, 1.6, -14, 0, 1, 0, 60], after: [-22, 6, 18, 0, 1, 0, 55], afterEye: [24.3, 1.6, 23.6, 1.3, .7, 13.8, 68],
  nozzle: [7.95, .8, 6.65, 5.73, .5, 5.73, 50], curb: [20.6, 1.15, -8.3, 15.2, 0, -4.2, 56], bench: [15.0, 1.6, 15.5, 21.3, 1.2, 21.8, 62] };
export const BEFORE = { lines: 0, curbs: 0, brick: 0, island: 0, fount: 0, furn: 0 }, AFTER = { lines: 1, curbs: 1, brick: 1, island: 1, fount: 1, furn: 1 };

// demo ?m=sets/town_crossing: the surface alone with plain blocks to the facades (the full place is sets/town_square_demo.js).
//   views: 0 before from above · 1 before at eye height from the north-east sidewalk · 2 halfway (all 0.5) from above · 3 after (town_mid) · 4 after at eye height toward the sun (town_gold)
//   · 5 nozzle close up (town_gold) · 6 asphalt, zebra and curb close up (town_mid) · 7 bench and rack (town_gold). ?xs=brick:.4,furn:.5 overrides the state.
export async function demo(ctx) {
  const sky = await TK.townSky(ctx, ['town_mid', 'town_gold']);
  // only for the demo: a ground and plain house blocks to the facades
  const gnd = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2).translate(0, -.03, 0), M.matte('#8e9384', .95)); gnd.receiveShadow = true; ctx.scene.add(gnd);
  const blk = []; for (const [sx, zParam] of QUAD) for (const [x0, x1, z0, z1] of [[S, 62, F, S], [F, S, S, 62], [S, 62, S, 62]]) blk.push(new THREE.BoxGeometry(x1 - x0, 7, z1 - z0).translate(sx * (x0 + x1) / 2, 3.5, zParam * (z0 + z1) / 2));
  ctx.scene.add(G.mesh(G.merge(blk), M.matte('#d6cfc2', .9)));
  const X = await build(ctx, { vehicles: ctx.Q.get('veh') || null }), c3 = c => [c.slice(0, 3), c.slice(3, 6), c[6]];
  const V = [{ li: 'town_mid', cam: c3(CAMS.top), st: BEFORE }, { li: 'town_mid', cam: c3(CAMS.eye), st: BEFORE }, { li: 'town_mid', cam: c3(CAMS.top), st: { lines: .6, curbs: .5, brick: .5, island: .5, fount: .3, furn: .5 } },
    { li: 'town_mid', cam: c3(CAMS.after), st: AFTER }, { li: 'town_gold', cam: c3(CAMS.afterEye), st: AFTER }, { li: 'town_gold', cam: c3(CAMS.nozzle), st: AFTER },
    { li: 'town_mid', cam: c3(CAMS.curb), st: BEFORE }, { li: 'town_gold', cam: c3(CAMS.bench), st: AFTER }];
  const kv = name => (ctx.Q.get(name) || '').split(',').filter(Boolean).map(s => s.split(':'));
  const cs = Object.fromEntries(kv('xs').map(([k, v]) => [k, +v])), li = ctx.Q.get('xl');
  let cur = '';
  return { dur: V.length, X, update(t) { const v = V[Math.max(0, Math.min(V.length - 1, Math.floor(t + 1e-4)))], l = li || v.li;
    if (l !== cur) { cur = l; sky.use(l); }
    X.set({ ...v.st, ...cs, t }); ctx.setCam(...v.cam); } };
}
