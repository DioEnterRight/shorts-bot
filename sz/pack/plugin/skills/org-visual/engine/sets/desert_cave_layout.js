// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_cave_layout.js: layout contract of the desert cave place (sets/desert_cave.js, sets/desert_flora.js) and the desert light states of this cluster.
// Units: metres, Y up, +X east, +Z south, LOCAL coordinates of the cave set (the set group is moved to o.origin; default = the original (0, 0, 0)).
// (0, 0, 0) = the hero mark on the stone path. Plan (seen from above, north up):
//   z = -45  ┌──────── LIMESTONE MASSIF (stacks of beds STACKS, top about 11 m) ────────┐
//   z = -35  │  end of the cave tunnel                                                   │
//            │  TUNNEL (axis x = -4.2, width 10.6, height 7.2, stalactites at the mouth) │
//   z = -14  └── MOUTH (arch) ──────────┬──── smaller rock stacks beside the mouth ───────┘
//            a stone path (PATH) runs from the south to the mouth, low wooden fences on both sides, golden dry grass, agaves, prickly pears
//   z =   0        * hero mark (0, 0, 0)
//   z =  +7   guard SHACK (x = -4.4, west of the path, door toward the path, a lantern)        boulders, shrubs
//   z = +16   start of the path; further south open desert (mesas in haze come from the sky backdrop)
// Light (backlight): the main cameras stand NORTH of the hero mark (at or inside the cave) and look SOUTH: at dusk the sun is low in the south-west, at dawn in the south-east,
//   the moon in the south. Shadows run toward the camera, rock and grass edges glow, the distance sits in haze.
// Exports: MARK, PATH_W, PATH_PTS, CAVE, SHACK, STACKS, PATH, PATH_S, PATH_LEN, pathAt(s), pathDist(x, z), caveHalfWidth(y), groundH(x, z), stackLayers(M), stackOutline(M, y, k),
//   rockTop(x, z), P (anchors), PAL (desert palette), POST_DESERT, STATES_CAVE + registerCaveStates(L) (states desert_cave_dusk | _night | _predawn | _dawn).
import * as THREE from 'three';
import { rng, clamp, lerp, sst, fbm } from '../core/util.js';

// ── places ────────────────────────────────────────────────────────────────
export const MARK = new THREE.Vector3(0, 0, 0);
export const PATH_W = 2.3;
export const PATH_PTS = [[1.9, 16], [1.3, 9], [0.5, 4], [0, 0], [-0.7, -4], [-2.2, -8.5], [-3.5, -13], [-4.2, -18], [-4.5, -26], [-4.5, -36]];   // [x, z] from the south to the cave
export const CAVE = { xc: -4.2, w: 10.6, h: 7.2, zFront: -14.0, zBack: -35.0 };          // arch of the mouth (half ellipse) and the tunnel
export const SHACK = { x: -4.4, z: 7.0, yaw: -1.2, w: 3.4, d: 2.6, wall: 2.15, rise: 0.78, eave: 0.55, gable: 0.35 };   // yaw: the front wall (door) faces the path (east to north-east)
export const STACKS = [   // stacks of limestone beds: centre (cx, cz), half axes, top, base, shift and shrink per metre of height, bed thickness. The main massif has the cave.
  { name: 'main', cx: -8.0, cz: -30.0, ax: 20.0, az: 15.0, top: 11.2, base: -1.2, dx: -.6, dax: -.62, daz: -.45, seed: 7, cave: true, th: [.8, 1.9] },
  { name: 'left', cx: -13.5, cz: -14.0, ax: 5.2, az: 4.2, top: 5.4, base: -1.0, dx: -.25, dax: -.55, daz: -.45, seed: 23, cave: false, th: [.6, 1.3] },
  { name: 'right', cx: 4.2, cz: -16.2, ax: 3.6, az: 3.4, top: 4.6, base: -1.0, dx: .2, dax: -.5, daz: -.45, seed: 31, cave: false, th: [.6, 1.2] },
  { name: 'terrace', cx: 13.0, cz: -22.0, ax: 7.5, az: 6.0, top: 3.4, base: -1.0, dx: 0, dax: -1.2, daz: -1.0, seed: 43, cave: false, th: [.55, 1.1] },
];

// ── path: dense polyline of the axis (Catmull-Rom), length along the axis, distance of a point from the axis ──
function catmull(pts, n = 24) { const P = pts.map(p => new THREE.Vector2(p[0], p[1])); P.unshift(P[0].clone().multiplyScalar(2).sub(P[1])); P.push(P[P.length - 1].clone().multiplyScalar(2).sub(P[P.length - 2])); const out = [];
  for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < n; k++) { const t = k / n, a = P[i - 1], b = P[i], c = P[i + 1], d = P[i + 2];
    out.push(new THREE.Vector2(.5 * (2 * b.x + (-a.x + c.x) * t + (2 * a.x - 5 * b.x + 4 * c.x - d.x) * t * t + (-a.x + 3 * b.x - 3 * c.x + d.x) * t * t * t), .5 * (2 * b.y + (-a.y + c.y) * t + (2 * a.y - 5 * b.y + 4 * c.y - d.y) * t * t + (-a.y + 3 * b.y - 3 * c.y + d.y) * t * t * t))); }
  out.push(P[P.length - 2]); return out; }
export const PATH = catmull(PATH_PTS);                                  // Vector2(x, z)
export const PATH_S = (() => { const s = [0]; for (let i = 1; i < PATH.length; i++) s.push(s[i - 1] + PATH[i].distanceTo(PATH[i - 1])); return s; })();
export const PATH_LEN = PATH_S[PATH_S.length - 1];
// point of the axis and the unit tangent (direction from the south toward the cave)
export function pathAt(s) { s = clamp(s, 0, PATH_LEN - 1e-6); let i = 0; while (i < PATH_S.length - 2 && PATH_S[i + 1] <= s) i++; const f = (s - PATH_S[i]) / Math.max(PATH_S[i + 1] - PATH_S[i], 1e-9);
  const p = PATH[i].clone().lerp(PATH[i + 1], f), t = PATH[i + 1].clone().sub(PATH[i]).normalize(); return { x: p.x, z: p.y, tx: t.x, tz: t.y }; }
export function pathDist(x, z) { let d = 1e9; for (let i = 0; i < PATH.length; i += 2) { const dx = x - PATH[i].x, dz = z - PATH[i].y, q = dx * dx + dz * dz; if (q < d) d = q; } return Math.sqrt(d); }
export const caveHalfWidth = y => { const k = clamp(y / CAVE.h); return CAVE.w / 2 * Math.sqrt(1 - k * k); };   // half width of the mouth arch at height y

// ── terrain: the path falls gently toward the cave and further down in the tunnel; bumps off the path, low swells in the distance ──
export function groundH(x, z) {
  const d = pathDist(x, z), n = -z;   // n = how far north
  let h = -0.03 * clamp(n, 0, 18) - 0.07 * clamp(n - 15, 0, 30);
  const off = sst(1.3, 3.2, d);
  h += off * (fbm(x * .22 + 31, z * .22 + 17) - .5) * .55 + off * (fbm(x * .9 + 5, z * .9 + 9) - .5) * .09;
  h += sst(22, 60, Math.hypot(x, z - 6)) * (fbm(x * .035 + 3, z * .035 + 7) - .45) * 5.0;
  return h + sst(1.0, 2.4, d) * 0.05;
}
// ── stacks of beds: outline of a bed at height y (a super-ellipse that shrinks and shifts with height, with a wavy edge); the same for everyone who needs it ──
export function stackLayers(M) { const R = rng(M.seed * 977 + 5), out = []; let y = M.base, k = 0; while (y < M.top) { const th = lerp(M.th[0], M.th[1], R()); out.push({ y0: y, y1: y + th, k }); y += th; k++; } return out; }
export function stackOutline(M, y, k, n = 84) {
  const R = rng(M.seed * 100 + k * 13 + 1), yy = Math.max(y - M.base, 0), cx = M.cx + M.dx * yy + (R() - .5) * 1.4, cz = M.cz + (R() - .5) * 1.0, ax = Math.max(M.ax + M.dax * yy, 1.2), az = Math.max(M.az + M.daz * yy, 1.0);
  const ph = [], amp = []; for (let i = 0; i < 5; i++) { ph.push(R() * 6.283); amp.push(.5 + R() * .9); } const grow = -.07 + R() * .15, pts = [];
  for (let i = 0; i < n; i++) { const th = i / n * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), r = 1 / Math.pow(Math.pow(Math.abs(c) / ax, 2.6) + Math.pow(Math.abs(s) / az, 2.6), 1 / 2.6);
    const w = 1 + grow + .05 * amp[0] * Math.sin(2 * th + ph[0]) + .04 * amp[1] * Math.sin(3 * th + ph[1]) + .028 * amp[2] * Math.sin(5 * th + ph[2]) + .018 * amp[3] * Math.sin(9 * th + ph[3]) + .009 * amp[4] * Math.sin(17 * th + ph[4]);
    pts.push([cx + c * r * w, cz + s * r * w]); }
  return pts;   // [x, z]; the south (front) side has z > cz
}
// height of the rock top at (x, z), or null where there is no rock (ledges for plants and bats). The cave tunnel does not count (inside the arch there is ground).
let _stk = null;
const _inPoly = (pts, x, z) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export function rockTop(x, z) {
  if (!_stk) _stk = STACKS.map(M => stackLayers(M).map(l => ({ ...l, pts: stackOutline(M, (l.y0 + l.y1) / 2, l.k), cave: M.cave })));
  let top = null;
  for (const layers of _stk) for (const l of layers) { if (!_inPoly(l.pts, x, z)) continue;
    if (l.cave && z < CAVE.zFront + 6 && z > CAVE.zBack && Math.abs(x - CAVE.xc) < caveHalfWidth(l.y0 + .25 * (l.y1 - l.y0)) + .3 && l.y0 < CAVE.h - .3) continue;   // the bed is cut away in the tunnel
    if (top === null || l.y1 > top) top = l.y1; }
  return top;
}

// ── anchors (local) ──
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const P = {
  mark: V(0, 0, 0),                          // feet of the hero on the path
  caveMouth: V(CAVE.xc, 3.0, CAVE.zFront),   // centre of the mouth (kept free of stalactites: a swarm can fly out here)
  caveCam: V(CAVE.xc + .1, 1.9, -30.5),      // camera inside the tunnel looking out to the south at the mark: nothing but edge stalactites blocks that view
  shackDoor: V(SHACK.x + 1.6, 0, SHACK.z - .3),
  lantern: V(SHACK.x + 1.75, 1.6, SHACK.z + .9),   // lantern on a hook by the door (lit in dusk and night)
  eaveLine: [V(SHACK.x + 1.75, 1.9, SHACK.z - 1.9), V(SHACK.x + 1.75, 1.9, SHACK.z + 1.9)],   // rough line of the front eave (exact points: spots.eaves)
};

// ── palette (sRGB hex). Families: limestone, desert, shack wood, plants, lantern. Material colours slightly less saturated: the post raises saturation x 1.5 ──
export const PAL = {
  limestone: '#d8cbb2', limestoneWarm: '#e4d5b8', limestoneShade: '#a89a84', limestoneJoint: '#6f6557', caveDark: '#0b0d1e', caveWall: '#3a3440',
  sand: '#d2b98f', sandDark: '#b89b72', sandLight: '#e2cda6', pebble: '#9c8a70', pathStone: '#c9bfae', pathStoneDark: '#a99f90', dirt: '#b3976f',
  wood: '#8a7361', woodDark: '#62503f', woodLight: '#a58d76', shingle: '#6f5442', shingleDark: '#4f3a2c', iron: '#2a2826', lanternGlow: '#ffc66a',
  grassBase: '#6a4c1e', grassMid: '#d9a640', grassTip: '#f6d27c', agave: '#5f9186', agaveLight: '#8fbcae', agaveDark: '#3d6660', yucca: '#7f9a52', yuccaDark: '#51683a', yuccaTrunk: '#7a6248',
  pear: '#6f9a55', pearDark: '#4f7340', pearFruit: '#c0465a', ocotillo: '#7b8a4e', ocotilloBloom: '#d3513f', creosote: '#8b9368', barrel: '#6b9156',
};

// ── light states of the cave place. sun = direction TO the sun (or the moon); col / I = colour and strength; env = sky-light strength; fog = haze colour and density;
//    night 0-1 = lit windows; lamps 0-1 = the lantern; sky = zenith / horizon / ground (sRGB) for a dome; post = the episode look (rays = sun rays in the air); tint = multiplier for puppet cards.
//    Pair with world/skies.js presets desert_dusk / desert_night / desert_predawn / desert_dawn and bake the preset under the state name (see desert_cave_demo.js).
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
export const POST_DESERT = { aoRad: .7, aoStr: .7, bloom: .28, thr: 3.0, fogH: .035, fogY: 0, fogMax: .93, sat: 1.52, contrast: .36, sharp: .4, expo: 1.0, split: 0, vig: 0, lift: 0, cs: 0,
  farL: 0, farA: 0, fogInt: 0, uwDen: 0, caust: 0, dofMax: 0, rays: 0, tint: [1.03, 1.0, .965] };
const post = rays => ({ ...POST_DESERT, rays });
export const STATES_CAVE = {
  desert_cave_dusk: { sun: D(-0.36, 0.13, 0.92), col: [1.0, 0.56, 0.30], I: 4.2, env: 0.6, fog: ['#d6c7da', 0.0050], night: 0.6, lamps: 1.0, sky: ['#2c2f7a', '#f29a6a', '#4a3a4e'], clouds: 0.45, post: post(.55), tint: [.97, .93, .96],
    label: 'desert dusk, sun low in the south-west: backlight, long shadows toward the camera, orange horizon, violet zenith' },
  desert_cave_night: { sun: D(0.25, 0.55, 0.80), col: [0.44, 0.58, 1.0], I: 2.4, env: 0.95, fog: ['#6b80a1', 0.0040], night: 1.0, lamps: 1.0, sky: ['#070c2c', '#2c4288', '#11121e'], clouds: 0.2, post: post(.12), tint: [.72, .76, .95],
    label: 'desert night, moon in the south: blue, stars, warm lantern' },
  desert_cave_predawn: { sun: D(0.62, -0.03, 0.78), col: [1.0, 0.75, 0.55], I: 0.0, env: 1.1, fog: ['#cbbfd6', 0.0040], night: 0.5, lamps: 0.7, sky: ['#27418a', '#f0b9a0', '#4c4656'], clouds: 0.4, post: post(0), tint: [.9, .9, .97],
    label: 'before dawn: the south-east horizon turns pale' },
  desert_cave_dawn: { sun: D(0.62, 0.17, 0.77), col: [1.0, 0.80, 0.52], I: 4.8, env: 0.62, fog: ['#f0d6c2', 0.0025], night: 0.05, lamps: 0.1, sky: ['#4f7fd0', '#ffd7a6', '#7a6a5c'], clouds: 0.4, post: post(.6), tint: [1, 1, 1],
    label: 'desert dawn, sun low in the south-east: a golden beam from the left, long shadows' },
};
export const SKY_OF = { desert_cave_dusk: 'desert_dusk', desert_cave_night: 'desert_night', desert_cave_predawn: 'desert_predawn', desert_cave_dawn: 'desert_dawn' };   // matching world/skies.js presets
export function registerCaveStates(L) { for (const [k, v] of Object.entries(STATES_CAVE)) if (!L.STATES[k]) L.STATES[k] = v; }
