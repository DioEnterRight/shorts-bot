// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/harbour.js: a 1930s harbour place: a long timber jetty (every plank its own geometry: chamfered edges, gaps, butt joints on the joists, grain, knots, cracks and nails in a
// 2048² texture) on piles with bracing, bollards, coiled ropes and an iron ladder; an open shed on the jetty with a workshop inside (bench, tools, canvas rolls, paint tins, lamp);
// a flag mast with a line of signal pennants; the south shore with rocks. Across the water to the north: a shipyard with a slipway cut, ways and keel blocks, scaffolding, two lattice
// tower cranes, halls and a chimney; a fitting-out quay with fenders, a big portal crane with its hook and a pontoon; a small town with a church; hills with fields and woods in the haze.
// There is no water here: the place sits on the sea of sets/sea.js (world(ctx, 'sea_day', { shallow: HARBOUR_SHALLOW }) gives the turquoise shallows around the jetty).
// Units: metres, Y up, water level y = 0, +X east, -Z north. Origin = the jetty: deck x -18…16, z -4…44, top y 1.4 (JETTY); the shed SHED; the north shore at z = SHORE_Z (-345).
// build(ctx, { lod = 0, seed = 1 }) → { group, set({ t, wave }), anchors, parts, DIMS }   (group is NOT added to the scene)
//   set: t = time (the pennants flutter, the crane hook sways), wave 0-1 = a launch wave lifting and rocking the pontoon
//   anchors (Vector3 in the group frame): slip = middle of a ship on the slipway (bow +X turned by quayYaw: a 251 m battleship such as props/bismarck.js fits the cut), quay = middle of
//     the same ship at the fitting-out quay after a stern-first launch run of SLIP.slide (200 m), quayYaw = heading at both, pontoon = deck centre of the pontoon, craneHook = hook block at the
//     end of the portal crane jib, flagTop = top of the flag mast, shedFront = middle of the shed opening on the deck, ladder = top of the iron ladder
//   parts: deck, joists, stringers, piles, posts, braces, kerb, bollards, southShore, shoreW, yard, shoreE, hills, trees, quayWall, town, pontoon, hook, slipGroup, quayGroup, flags …
//   Exports: JETTY, SHED, SHORE_Z, SLIP = { pos, yaw, slide } (layout), DIMS.
// Materials: kit/mat.js timber, wood, paint, matte, plus baked plank, facade, hall-brick, corrugated-iron and concrete textures; colours in vertex colours. No names, signs or emblems.
// Light: world/states_sea.js (sea_day is the harbour morning). demo(ctx): with the battleship of props/bismarck.js and the biplane of props/swordfish.js (parked on the jetty)
//   t = 0 the jetty toward the shipyard (ship on the slipway), 1 jetty and shed close, from the shore end, 2 from the water at the fitting-out quay (pontoon, ship moored), 3 plan view
//   from 820 m, 4-6 view 0 in sea_grey, sea_storm, sea_dawn, 7 low view along the moored ship's bow under the portal crane, 8 the biplane on the jetty (service finish),
//   9 the jetty planks from 1.5 m. Views 0-3 and 7-9 are the reference views of the before/after board.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { G } = M, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// layout of the place (exported): the jetty deck (top y), the open shed on it, the line of the north shore, the slipway (middle of a ship on it, its heading, launch run)
export const JETTY = { x0: -18, x1: 16, z0: -4, z1: 44, y: 1.4 }, SHED = { x0: -18, x1: -9, z0: 0, z1: 11, h: 5.2 }, SHORE_Z = -345;
export const SLIP = { pos: V(151, 0, -400), yaw: .876, slide: 200 };
const TH = SLIP.yaw, CT = Math.cos(TH), ST = Math.sin(TH);
const SLIP0 = SLIP.pos.clone(), QUAY = SLIP.pos.clone().add(V(-CT, 0, ST).multiplyScalar(SLIP.slide));   // ship on the slipway and at the fitting-out quay (launched stern first)
const GY = 2.5, FR = -560;
const hillY = (x, z) => { const d = FR - z; if (d <= 0) return GY; const n = M.fbm(x / 520 + 3, z / 520, 4), r = M.fbm(x / 260, z / 260 + 9, 3); return GY + sst(0, 420, d) * (24 + 85 * n + 30 * r) + sst(900, 2200, d) * 60 * M.fbm(x / 900, 2, 3); };                                                                                                  // height of the north shore
const PONT = { x: 100, z: 70, w: 12, d: 6, top: 1.0 };                                                         // pontoon in the frame of the ship at the quay (ahead of its bow)
const CRANE = { x: 28, z: -30.6, piv: [14, 4], boom: 64.2, ang: 54.1 * PI / 180 };                              // portal crane on the quay (frame of the ship at the quay): the jib end hangs over the starboard bridge wing of a 251 m ship
export const DIMS = { jetty: [34, 48], plank: [.22, .30, .06], shed: [9, 11, 5.2], pontoon: [PONT.w, PONT.d], quay: [255, 20], slipBerth: [222, 48], craneTip: 68.5, shoreY: GY };

// ── geometry from triangles with flat normals, UV and vertex colour ───────────────────────────────────────────────
class Acc {
  constructor() { this.p = []; this.u = []; this.c = []; }
  tri(a, b, c, ua, ub, uc, col) { this.p.push(...a, ...b, ...c); this.u.push(...ua, ...ub, ...uc); for (let i = 0; i < 3; i++) this.c.push(...col); }
  quad(a, b, c, d, uv, col) { this.tri(a, b, c, uv[0], uv[1], uv[2], col); this.tri(a, c, d, uv[0], uv[2], uv[3], col); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g; }
}
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
// box with UV in metres (dominant normal axis) and vertex colour, turned by yaw about Y, into an Acc
function boxAcc(A, cx, cy, cz, w, h, d, col, yaw = 0, uvs = 1) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], X = w / 2, Y = h / 2, Z = d / 2;
  const f = (a, b, cc, dd, ax) => { const uv = [a, b, cc, dd].map(p => ax === 'x' ? [p[2] / uvs, p[1] / uvs] : ax === 'y' ? [p[0] / uvs, p[2] / uvs] : [p[0] / uvs, p[1] / uvs]);
    A.quad(P(...a), P(...b), P(...cc), P(...dd), uv, col); };
  f([X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z], 'x'); f([-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z], 'x');
  f([-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z], 'y'); f([-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z], 'y');
  f([-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z], 'z'); f([X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z], 'z');
}
// house with a gable roof: walls (facade UV 4 x 3 m) into W, roof into R; ridge along the longer side
function houseAcc(W, R, x, z, w, d, h, rh, yaw, wc, rc) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (a, y, b) => [x + a * c + b * s, y, z - a * s + b * c], X = w / 2, Z = d / 2, o = .35;
  const wall = (a0, b0, a1, b1, len) => W.quad(P(a0, GY - .5, b0), P(a1, GY - .5, b1), P(a1, GY + h, b1), P(a0, GY + h, b0), [[0, 0], [len / 4, 0], [len / 4, (h + .5) / 3], [0, (h + .5) / 3]], wc);
  wall(-X, Z, X, Z, w); wall(X, -Z, -X, -Z, w); wall(X, Z, X, -Z, d); wall(-X, -Z, -X, Z, d);
  const t = GY + h, r = t + rh, g0 = [0, 0], g1 = [d / 4, 0], g2 = [d / 8, rh / 3];
  W.tri(P(X, t, Z), P(X, t, -Z), P(X, r, 0), g0, g1, g2, wc); W.tri(P(-X, t, -Z), P(-X, t, Z), P(-X, r, 0), g0, g1, g2, wc);
  R.quad(P(-X - o, t - .2, Z + o), P(X + o, t - .2, Z + o), P(X + o, r, 0), P(-X - o, r, 0), [[0, 0], [1, 0], [1, 1], [0, 1]], rc);
  R.quad(P(X + o, t - .2, -Z - o), P(-X - o, t - .2, -Z - o), P(-X - o, r, 0), P(X + o, r, 0), [[0, 0], [1, 0], [1, 1], [0, 1]], rc);
}

// ── textures ─────────────────────────────────────────────────────────────────────────────────────────────────────
const NV = 8, PL_TILE = 3;                                                                     // 8 plank variants side by side (u), 3 m long (v); nails at v = .25 and .75 (joists every 1.5 m)
function plankTex() { return M.memo('f_plank', () => {
  const R = M.rng(681), vr = [];
  const bases = ['#86705d', '#937a62', '#7b6453', '#9a8169', '#806955', '#8d745f', '#766150', '#957f69'];
  for (let k = 0; k < NV; k++) vr.push({ base: M.rgb(bases[k]), rings: 7 + R() * 8, off: R() * 10, knots: [[.2 + R() * .6, R()], [.2 + R() * .6, R()]].slice(0, 1 + (R() > .45)),
    cracks: [[.15 + R() * .7, R(), .1 + R() * .3], [.15 + R() * .7, R(), .05 + R() * .2]], grey: .3 + R() * .3, warm: .88 + R() * .2 });
  const dirt = M.rgb('#3a2a1d'), greyc = M.rgb('#9c9184'), bleach = M.rgb('#bcae9b'), rustc = M.rgb('#6e3b22'), iron = M.rgb('#2b2724');
  return M.bake(2048, (u, v) => {
    const k = Math.min(NV - 1, Math.floor(u * NV)), f = u * NV - k, P = vr[k];
    const pv = (x, F, s) => { const a = M.vnoise(x + s, v * F), b = M.vnoise(x + s, (v - 1) * F); return a + (b - a) * v; };   // noise periodic in v
    let warp = pv(f * 1.3, 3, P.off) * .6 + pv(f * 3.1, 9, P.off * 3) * .22;   // grain almost straight along the plank
    let kn = 0;
    for (const [ku, kv] of P.knots) { let dv = v - kv; dv -= Math.round(dv); const d = Math.hypot((f - ku) * .22, dv * PL_TILE * .55); warp += .9 * Math.exp(-d * d / .0036); kn = Math.max(kn, sst(.026, .011, d)); }
    const ring = (f * P.rings + warp + k * .37) % 1, lw = sst(.86, .97, ring) * (1 - sst(.97, 1, ring));
    const fib = pv(f * 70 + k * 9, 36, P.off) * .6 + pv(f * 180, 90, P.off * 2) * .4;
    let crack = 0;
    for (const [cu, cv, cl] of P.cracks) { let dv = v - cv; dv -= Math.round(dv); if (Math.abs(dv) < cl) { const fc = cu + .012 * Math.sin(v * 40 + cu * 9), w = .006 * (1 - Math.abs(dv) / cl); crack = Math.max(crack, sst(w, w * .3, Math.abs(f - fc))); } }
    const big = pv(f * .6 + k * 3, 2, 7);
    let c = M.mul(P.base, P.warm * (.74 + fib * .42) * (1 - lw * .32) * (.9 + big * .2));
    c = M.mixc(c, greyc, P.grey * (.6 + big * .8)); c = M.mixc(c, bleach, sst(.55, .85, big) * .3);   // weathering to a warm grey (not green) and sun-bleached patches
    c = M.mixc(c, dirt, kn * .85);
    const e = Math.min(f, 1 - f); c = M.mixc(c, dirt, sst(.07, 0, e) * .55 + crack * .8);         // dirt at the edges and in the cracks
    let h = .5 + fib * .2 - lw * .14 - crack * .5 - kn * .12, rgh = .86 - fib * .08;   // raised grain
    for (const vn of [.25, .75]) for (const fu of [.2, .8]) { const d = Math.hypot((f - fu) * .22, (v - vn) * PL_TILE); if (d < .03) { c = M.mixc(c, rustc, sst(.03, .008, d) * .45); }
      if (d < .0068) { c = M.mixc(iron, M.mul(iron, 1.6), sst(.0068, 0, d)); h = .42 + (.0068 - d) * 8; rgh = .5; } }
    return [c[0], c[1], c[2], h, rgh];
  }, { strength: 2.8, rough: true });
}); }
const plankMat = () => M.memo('f_plankM', () => { const t = plankTex(); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, vertexColors: true, envMapIntensity: .6, normalScale: new THREE.Vector2(1, 1) }); });
// facade: a wall with windows (tile 4 x 3 m); the wall colour comes from the vertex colour
const facadeMat = () => M.memo('f_facade', () => { const t = M.bake(256, (u, v) => { const wx = Math.abs(u - .5), wy = Math.abs(v - .55), win = wx < .14 && wy < .22, fr = wx < .17 && wy < .25;
  const n = M.vnoise(u * 40, v * 40) * .06; const c = win ? [.16 + n, .2 + n, .25 + n] : fr ? [.92, .9, .86] : [.93 - n, .91 - n, .88 - n]; return [...c, win ? .3 : .6, win ? .2 : .9]; }, { strength: 2, rough: true });
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, roughness: 1, envMapIntensity: .6 }); });
// hall: brick with big windows (tile 6 x 6 m)
const hallMat = () => M.memo('f_hall', () => { const t = M.bake(256, (u, v) => { const wx = Math.abs(u - .5), win = wx < .3 && v > .3 && v < .85, bar = win && ((u * 12) % 1 < .12 || (v * 10) % 1 < .12);
  const br = (Math.floor(v * 40) % 2 ? (u * 20 + .5) % 1 : (u * 20) % 1) < .06 || (v * 40) % 1 < .1, n = M.vnoise(u * 30, v * 30) * .08;
  const c = win ? (bar ? [.25, .26, .27] : [.42 + n, .5 + n, .56 + n]) : br ? [.7, .66, .6] : [.62 + n, .36, .28]; return [...c, br ? .3 : .55, win && !bar ? .15 : .9]; }, { strength: 1.6, rough: true });
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, roughness: 1, envMapIntensity: .6 }); });
// corrugated iron of the shed roof (u = across the corrugations, 1 m)
const tinMat = () => M.memo('f_tin', () => { const t = M.bake(256, (u, v) => { const w = Math.sin(u * PI * 2 * 13) * .5 + .5, st = M.vnoise(u * 60, v * 4) * M.vnoise(u * 7, v * 1.5), r = sst(.35, .75, st);
  const c = M.mixc([.47, .47, .46], [.42, .25, .16], r * .7); return [...M.mul(c, .85 + w * .2), w, .55 + r * .3]; }, { strength: 3, rough: true });
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, metalness: .35, roughness: 1, envMapIntensity: .9 }); });
const concMat = (col = '#b9b2a4') => M.memo('f_conc' + col, () => { const b = M.rgb(col), t = M.bake(256, (u, v) => { const n = M.pn(u, v, 16, 3), m = M.pn(u, v, 3, 8), j = (u * 4) % 1 < .012 ? .7 : 1;
  const c = M.mul(b, (.86 + n * .16 + m * .1) * j); return [...c, n * .5 + (j < 1 ? 0 : .3), .9]; }, { strength: 1.4 });
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .92, envMapIntensity: .6 }); });
const stoneMat = () => M.memo('f_stone', () => new THREE.MeshStandardMaterial({ color: '#e2dcd2', roughness: .95, flatShading: true, envMapIntensity: .5 }));
const vcMat = (rough = .9, metal = 0) => M.memo('f_vc' + rough + metal, () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, envMapIntensity: .6 }));
const timberV = col => M.memo('f_timberV' + col, () => { const m = M.timber(col).clone(); m.vertexColors = true; return m; });

// ── jetty: planks ─────────────────────────────────────────────────────────────────────────────────────────────────
function planksAcc(A, R, { x0, x1, z0, z1, y, along = 'z', tint = 1, wear = null, skip = null, jz = 1.5, jz0 = z0 }) {
  // planks run along z ('z') in a row across x; butt joints on the joists (every jz from jz0); wear(x, z) → colour multiplier
  let x = x0;
  while (x < x1 - .1) {
    const w = .22 + R() * .08, gap = .010 + R() * .008, xc = x + w / 2; if (xc + w / 2 > x1 + .02) break;
    let z = z0 - .04, first = true;
    while (z < z1) {
      const spans = first ? 1 + Math.floor(R() * 4) : 2 + Math.floor(R() * 3); first = false;
      const jEnd = Math.min(z1 + .04, jz0 + (Math.round((z - jz0) / jz) + spans) * jz), za = z + .004, zb = jEnd - .004;
      if (zb - za > .3 && !(skip && skip(xc, (za + zb) / 2))) {
        const k = Math.floor(R() * NV), vo = Math.floor(R() * 2) * .5 + Math.floor(R() * 3) + .25 - jz0 / PL_TILE;   // the nails of the texture land on the joists
        const tn = (.7 + R() * .48) * tint, r = R(), hue = r < .3 ? [1.06, .98, .88] : r < .62 ? [1, .99, .97] : r < .96 ? [.92, .95, 1.0] : [1.14, 1.0, .8];   // warm, neutral, greyed, a new plank
        addPlank(A, xc, za, zb, y + (R() - .5) * .007, w, .06, k, vo, mulc(hue, tn), (R() - .5) * .006, (R() - .5) * .03, wear);
      }
      z = jEnd;
    }
    x += w + gap;
  }
}
function addPlank(A, xc, za, zb, yTop, w, t, k, vo, col, skew, roll, wear) {
  const hw = w / 2, c = .007, prof = [[-hw, -t], [hw, -t], [hw, -c], [hw - c, 0], [-hw + c, 0], [-hw, -c]], zc = (za + zb) / 2;
  const P = (px, py, z) => [xc + px + (z - zc) * skew, yTop + py + px * roll, z];
  const U = (px, z) => [(k + clamp((px + hw) / w, .015, .985)) / NV, (z + vo * PL_TILE) / PL_TILE];
  const cm = wear ? mulc(col, wear(xc, zc)) : col;
  for (let i = 1; i < 6; i++) { const [ax, ay] = prof[i], [bx, by] = prof[(i + 1) % 6];
    A.quad(P(ax, ay, za), P(bx, by, za), P(bx, by, zb), P(ax, ay, zb), [U(ax, za), U(bx, za), U(bx, zb), U(ax, zb)], i === 1 || i === 5 ? mulc(cm, .7) : cm); }
  const cap = (z, rev) => { const q = prof.map(([px, py]) => P(px, py, z)), uv = prof.map(([px]) => U(px, z)), o = rev ? [0, 5, 4, 3, 2, 1] : [0, 1, 2, 3, 4, 5];
    for (let i = 1; i < 5; i++) A.tri(q[o[0]], q[o[i]], q[o[i + 1]], uv[o[0]], uv[o[i]], uv[o[i + 1]], mulc(cm, .55)); };
  cap(zb, false); cap(za, true);
}

// ── build ─────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, { lod = 0, seed = 1 } = {}) {
  const group = new THREE.Group(); group.name = 'harbour';
  const R = M.rng(seed * 7919 + 3), J = JETTY, Y = J.y, parts = {};
  const add = (geo, mat, sh = true, rcv = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sh; m.receiveShadow = rcv; group.add(m); return m; };
  const inst = (geo, mat, mats, sh = true, cols = null) => { const m = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((x, i) => m.setMatrixAt(i, x)); if (cols) cols.forEach((c, i) => m.setColorAt(i, new THREE.Color(...c)));
    m.castShadow = sh; m.receiveShadow = true; group.add(m); return m; };
  const mat4 = (x, y, z, sx = 1, sy = 1, zParam = 1, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, zParam));

  // ── 1. JETTY ─────────────────────────────────────────────────────────────
  const JZ = 1.5, jzs = []; for (let z = J.z0; z <= J.z1 + 1e-6; z += JZ) jzs.push(z);
  const wear = (x, z) => { const path = Math.exp(-((x - 1) ** 2) / 30) * .14, shed = (x < -8.5 && z > -.5 && z < 11.5) ? -.08 : 0, edge = Math.min(x - J.x0, J.x1 - x, z - J.z0) < .6 ? -.1 : 0;
    return 1 + path + shed + edge + (M.vnoise(x * .35, z * .35) - .5) * .16; };
  { const A = new Acc(); planksAcc(A, R, { x0: J.x0 + .02, x1: J.x1, z0: J.z0, z1: J.z1, y: Y, wear, jz: JZ, jz0: J.z0,
      skip: (x, z) => (Math.abs(x - 12.4) < .3 && Math.abs(z - 31) < 2.3) });                       // one missing plank at the back right (a view down to the joists)
    parts.deck = add(A.geo(), plankMat());
    const ul = new THREE.Mesh(new THREE.PlaneGeometry(J.x1 - J.x0, J.z1 - J.z0), M.matte('#1c1611', 1)); ul.rotation.x = -PI / 2; ul.position.set((J.x0 + J.x1) / 2, Y - .27, (J.z0 + J.z1) / 2); ul.receiveShadow = true; group.add(ul); }   // darkness under the gaps
  // joists under the planks (along x), stringers on the piles (along z), piles, pile caps, bracing
  const tm = M.timber('#5a4433', { tile: 1.4, worn: .2 }), tmD = M.timber('#3e3026', { tile: 1.4, worn: .1 });
  { const gs = []; for (const z of jzs) { const g = G.boxUV(new THREE.BoxGeometry(J.x1 - J.x0 + .3, .22, .12)); g.translate((J.x0 + J.x1) / 2, Y - .06 - .11, Math.min(J.z1 - .06, Math.max(J.z0 + .06, z))); gs.push(g); }
    parts.joists = add(G.merge(gs), tm, true, true); }
  const PX = [], PZ = []; for (let i = 0; i <= 10; i++) PX.push(J.x0 + i * 3.4); for (let j = 0; j <= 10; j++) PZ.push(J.z0 + j * 4.8);
  { const gs = []; for (const x of PX) { const g = G.boxUV(new THREE.BoxGeometry(.26, .3, J.z1 - J.z0 + .2)); g.translate(Math.min(J.x1 - .14, Math.max(J.x0 + .14, x)), Y - .28 - .15, (J.z0 + J.z1) / 2); gs.push(g); }
    for (const z of [J.z0, J.z1]) { const g = G.boxUV(new THREE.BoxGeometry(J.x1 - J.x0 + .36, .3, .06)); g.translate((J.x0 + J.x1) / 2, Y - .06 - .15, z + (z === J.z0 ? -.1 : .1)); gs.push(g); }      // fascia board
    for (const x of [J.x0, J.x1]) { const g = G.boxUV(new THREE.BoxGeometry(.06, .3, J.z1 - J.z0 + .26)); g.translate(x + (x === J.x0 ? -.1 : .1), Y - .06 - .15, (J.z0 + J.z1) / 2); gs.push(g); }
    parts.stringers = add(G.merge(gs), tmD, true, true); }
  { // piles: wet and dark below the water, bleached above; taller at the edge (mooring posts)
    const pg = new THREE.CylinderGeometry(.18, .2, 1, 10, 4); pg.translate(0, .5, 0);
    const pc = [], pa = pg.attributes.position; for (let i = 0; i < pa.count; i++) { const yy = pa.getY(i); pc.push(...mulc([1, 1, 1], .35 + .65 * sst(.25, .55, yy))); }
    pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
    const bottom = -7, mm = [], posts = [];
    for (const x of PX) for (const z of PZ) { const edge = x === PX[0] || x === PX[10] || z === PZ[0], post = edge && z === PZ[0] && (x < -6 || x > 3.5) || (x === PX[10] && (z - J.z0) % 9.6 < .1);
      const px = x + (post ? (x === PX[0] ? -.3 : x === PX[10] ? .3 : 0) : 0) + (R() - .5) * .06, pz = z + (post && z === PZ[0] ? -.3 : 0) + (R() - .5) * .06;
      const top = post ? Y + .75 + R() * .15 : Y - .58; mm.push(mat4(px, bottom, pz, 1, top - bottom, 1, R() * 6)); if (post) posts.push([px, top, pz]); }
    const m = new THREE.InstancedMesh(pg, timberV('#5c4a3a'), mm.length); mm.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = m.receiveShadow = true; group.add(m); parts.piles = m;
    // caps of the mooring posts (dark weathered)
    inst(new THREE.CylinderGeometry(.2, .21, .05, 10), M.matte('#3a312a', .9), posts.map(([x, t, z]) => mat4(x, t + .02, z)), false);
    parts.posts = posts.map(([x, t, z]) => V(x, t, z));
    // diagonal bracing on the edges (above and below the water)
    const bg = []; const brace = (a, b) => { const d = b.clone().sub(a), g = G.boxUV(new THREE.BoxGeometry(.1, .2, d.length())); g.lookAt(d); g.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); bg.push(g); };
    for (let i = 0; i < 10; i++) { const xa = PX[i], xb = PX[i + 1]; brace(V(xa, -2.6, J.z0 - .22), V(xb, Y - .62, J.z0 - .22)); }
    for (let j = 0; j < 10; j++) { const za = PZ[j], zb = PZ[j + 1]; brace(V(J.x1 + .22, -2.6, za), V(J.x1 + .22, Y - .62, zb)); brace(V(J.x0 - .22, -2.6, zb), V(J.x0 - .22, Y - .62, za)); }
    parts.braces = add(G.merge(bg), tmD); }
  // kerb on the north and east edges (gaps for an aircraft and the ladder)
  { const gs = [], kb = (x0, x1, z0, z1) => { const g = G.rbox(x1 - x0, .14, z1 - z0, .02); G.boxUV(g); g.translate((x0 + x1) / 2, Y + .07, (z0 + z1) / 2); gs.push(g); };
    for (const [a, b] of [[J.x0, -6.5], [3.8, 9.6], [11.4, J.x1]]) kb(a, b, J.z0, J.z0 + .22);
    for (const [a, b] of [[J.z0 + .3, 12], [13.6, 24], [25.6, J.z1]]) kb(J.x1 - .22, J.x1, a, b);
    parts.kerb = add(G.merge(gs), M.timber('#6a5039', { tile: 1.2, worn: .4 })); }
  // cast-iron bollards, coiled ropes, a ladder down to the water
  { const prof = [[.2, 0], [.2, .05], [.13, .08], [.11, .3], [.12, .42], [.17, .46], [.17, .52], [.1, .55], [0, .56]], bg = G.lathe(prof, 18);
    const spots = [[J.x1 - .55, 4], [J.x1 - .55, 18.6], [J.x1 - .55, 33], [7.2, J.z0 + .55], [14.2, J.z0 + .55], [-7.4, J.z0 + .55], [-16.4, 13.5]];
    const pm = M.paint('#1d1e21', { rough: .55, coat: .2 }); spots.forEach(([x, z]) => { const m = G.mesh(bg, pm, x, Y, z); group.add(m); });
    parts.bollards = spots.map(([x, z]) => V(x, Y + .56, z));
    const coil = (x, z, r0, n, seedc) => { const gs = []; for (let i = 0; i < n; i++) { const t = new THREE.TorusGeometry(r0 - i * .035, .028, 6, 26); t.rotateX(PI / 2); t.translate(x, Y + .03 + i * .045, z); gs.push(t); } return G.merge(gs); };
    const rm = M.rope(); add(coil(-7.6, -2.3, .42, 5), rm); add(coil(14.6, 10.2, .38, 4), rm); add(coil(13.2, -2.7, .34, 4), rm);
    // a rope from a bollard over the edge into the water
    add(G.tube([[J.x1 - .55, Y + .45, 18.6], [J.x1 - .1, Y + .2, 18.9], [J.x1 + .4, Y - .4, 19.4], [J.x1 + 1.2, -.05, 20.2]], .022, 6), rm);
    // iron ladder on the north edge
    const lm = M.paint('#2b2f33', { rough: .5, coat: .15 }), lg = [];
    for (const dx of [-.22, .22]) { lg.push(G.tube([[10.5 + dx, -2.2, J.z0 - .28], [10.5 + dx, Y, J.z0 - .28], [10.5 + dx, Y + .9, J.z0 - .2], [10.5 + dx, Y + .9, J.z0 + .1], [10.5 + dx, Y, J.z0 + .2]], .022, 6, false, 0)); }
    for (let y = -2; y < Y; y += .3) { const g = new THREE.CylinderGeometry(.015, .015, .44, 6); g.rotateZ(PI / 2); g.translate(10.5, y, J.z0 - .28); lg.push(g); }
    add(G.merge(lg), lm, false); }
  // flag mast with signal pennants (north of the shed) and a line to the shed gable
  const S = SHED, EAVE = Y + 3.9, RIDGE = Y + S.h, FLAG = V(-13.2, Y + 9.4, -3.1);
  { const mg = G.lathe([[.12, 0], [.1, .3], [.085, .4], [.05, 8], [.04, 8.05]], 12); add(mg, M.paint('#f1ede3', { rough: .45, coat: .2 })).position.set(FLAG.x, Y, FLAG.z);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.09, 14, 10), M.brass(.3)); ball.position.set(FLAG.x, Y + 8.1, FLAG.z); group.add(ball);
    const base = new THREE.Mesh(G.rbox(.5, .08, .5, .02), M.matte('#2d2a27', .7)); base.position.set(FLAG.x, Y + .04, FLAG.z); group.add(base); }
  const lineA = V(FLAG.x, FLAG.y - .2, FLAG.z), lineB = V(S.x1 + .05, RIDGE + 1.0, (S.z0 + S.z1) / 2), lineP = [];
  { const g = new THREE.CylinderGeometry(.03, .04, 1.1, 8); g.translate(S.x1 + .05, RIDGE + .5, (S.z0 + S.z1) / 2); add(g, M.paint('#f1ede3', { rough: .45, coat: .2 }), false); }
  for (let i = 0; i <= 24; i++) { const s = i / 24, p = lineA.clone().lerp(lineB, s); p.y -= 1.1 * 4 * s * (1 - s); lineP.push(p); }
  add(G.tube(lineP.map(p => p.toArray()), .006, 4), M.matte('#e8e2d2', .8), false);
  const NF = 18, flagCols = ['#2f6db5', '#f4d24a', '#fbfaf5', '#3fa37a'].map(h => lin(h));
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-.15, 0, 0, .15, 0, 0, 0, -.38, 0], 3)); fg.computeVertexNormals();
  const flags = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide, envMapIntensity: .6 }), NF);
  for (let i = 0; i < NF; i++) flags.setColorAt(i, new THREE.Color(...flagCols[i % 4])); flags.castShadow = true; group.add(flags);
  const flagBase = []; { const curve = new THREE.CatmullRomCurve3(lineP); for (let i = 0; i < NF; i++) { const s = (i + .7) / (NF + .4); flagBase.push({ p: curve.getPointAt(s), t: curve.getTangentAt(s) }); } }

  // ── 2. SHED (open to the east, toward the jetty) ──────────────────────────
  { const wallM = M.wood({ col: '#6b5644', boards: 6, tile: 1.5, worn: .55, seed: 3 }), frameM = M.timber('#4c3b2d', { tile: 1.2, worn: .3 });
    const W = (w, h, d, x, y, z, mat = wallM) => { const g = G.boxUV(G.rbox(w, h, d, .012)); const m = G.mesh(g, mat, x, y, z); group.add(m); return m; };
    const cx = (S.x0 + S.x1) / 2, cz = (S.z0 + S.z1) / 2, wh = EAVE - Y;
    W(.05, wh, S.z1 - S.z0, S.x0 + .03, Y + wh / 2, cz);                                       // back wall (west)
    W(S.x1 - S.x0, wh, .05, cx, Y + wh / 2, S.z0 + .03); W(S.x1 - S.x0, wh, .05, cx, Y + wh / 2, S.z1 - .03);
    // gables: triangles above the eaves, front and back
    const gab = x => { const sh = new THREE.Shape([new THREE.Vector2(S.z0, 0), new THREE.Vector2(S.z1, 0), new THREE.Vector2(cz, RIDGE - EAVE)]); const g = new THREE.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false });
      g.rotateY(-PI / 2); g.translate(x, EAVE, 0); G.boxUV(g); const m = G.mesh(g, wallM); group.add(m); };
    gab(S.x0 + .06); gab(S.x1 + .02);
    // posts, sill, lintel of the opening, tie beams, ridge
    const fr = []; const fb = (w, h, d, x, y, z) => { const g = G.boxUV(G.rbox(w, h, d, .015)); g.translate(x, y, z); fr.push(g); };
    for (const z of [S.z0 + .1, S.z0 + 3.7, S.z1 - 3.7, S.z1 - .1]) fb(.16, wh, .16, S.x1 - .1, Y + wh / 2, z);
    for (const z of [S.z0 + .1, S.z1 - .1]) for (const x of [S.x0 + .12, cx]) fb(.14, wh, .14, x, Y + wh / 2, z);
    fb(.22, .32, S.z1 - S.z0, S.x1 - .1, EAVE - .16, cz);
    for (let x = S.x0 + .5; x < S.x1; x += 2.1) fb(.12, .18, S.z1 - S.z0 - .1, x, EAVE - .09, cz);
    fb(S.x1 - S.x0 + .6, .2, .14, cx, RIDGE - .14, cz);
    for (let x = S.x0 + .3; x < S.x1 + .2; x += 1.05) { for (const sgn of [-1, 1]) { const len = Math.hypot(S.z1 - cz + .4, RIDGE - EAVE), g = G.boxUV(new THREE.BoxGeometry(.07, .14, len)); g.rotateX(sgn * Math.atan2(RIDGE - EAVE, S.z1 - cz + .4)); g.translate(x, (EAVE + RIDGE) / 2 - .1, cz + sgn * (S.z1 - cz + .4) / 2); fr.push(g); } }
    add(G.merge(fr), frameM);
    // corrugated iron roof
    const run = Math.hypot(S.z1 - cz + .5, RIDGE - EAVE + .1), ang = Math.atan2(RIDGE - EAVE + .1, S.z1 - cz + .5);
    for (const sgn of [-1, 1]) { const g = new THREE.BoxGeometry(S.x1 - S.x0 + .9, .04, run); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (S.x1 - S.x0 + .9) * .9, uv.getY(i) * run * .2);
      g.rotateX(sgn * ang); g.translate(cx + .05, (EAVE + RIDGE) / 2 + .06, cz + sgn * (S.z1 - cz + .5) / 2); add(g, tinMat()); }
    // window in the back wall
    { const fm = M.paint('#e7e1d2', { rough: .5, coat: .1 }), wg = [];
      for (const [w, h, y, z] of [[.06, 1.0, Y + 2.6, 4.8], [.06, 1.0, Y + 2.6, 6.2], [.06, .06, Y + 3.1, 5.5], [.06, .06, Y + 2.1, 5.5], [.06, 1.0, Y + 2.6, 5.5], [.06, .06, Y + 2.6, 5.5]]) { const g = new THREE.BoxGeometry(.08, h, w === .06 && h === .06 ? 1.46 : w); g.translate(S.x0 + .07, y, z); wg.push(g); }
      add(G.merge(wg), fm, false); const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .98), M.matte('#7f98a6', .15)); gl.rotation.y = PI / 2; gl.position.set(S.x0 + .065, Y + 2.6, 5.5); group.add(gl); }
    // workbench at the back wall, tools, canvas rolls, paint tins, ladder, lamp
    const bench = []; const bb = (w, h, d, x, y, z) => { const g = G.boxUV(G.rbox(w, h, d, .01)); g.translate(x, y, z); bench.push(g); };
    bb(.8, .07, 4.6, S.x0 + .5, Y + .9, 4.6); bb(.7, .03, 4.4, S.x0 + .5, Y + .25, 4.6);
    for (const z of [2.45, 6.75]) for (const x of [S.x0 + .18, S.x0 + .82]) bb(.08, .88, .08, x, Y + .44, z);
    bb(.03, 1.3, 3.2, S.x0 + .08, Y + 1.85, 4.4);                                              // tool board
    add(G.merge(bench), M.timber('#8a6a4a', { tile: 1, worn: .25 }));
    const toolM = M.matte('#2a2a2c', .55), steelM = M.steel(.35), handleM = M.timber('#a07a4e');
    const tl = [], th = []; const tb = (arr, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); arr.push(g); };
    tb(tl, .02, .3, .5, S.x0 + .11, Y + 2.0, 3.3); tb(th, .03, .3, .05, S.x0 + .11, Y + 2.0, 3.0);           // saw
    tb(th, .03, .34, .03, S.x0 + .11, Y + 1.85, 4.1); tb(tl, .05, .05, .14, S.x0 + .12, Y + 2.02, 4.1);       // hammer
    tb(tl, .03, .26, .05, S.x0 + .11, Y + 1.9, 4.6, 0, 0, .2); tb(tl, .03, .22, .04, S.x0 + .11, Y + 1.88, 4.9, 0, 0, -.25);   // spanners
    tb(th, .03, .03, .9, S.x0 + .11, Y + 2.3, 5.4); tb(th, .03, .6, .03, S.x0 + .11, Y + 2.0, 5.85);           // square
    tb(tl, .12, .14, .22, S.x0 + .45, Y + 1.0, 2.6); tb(tl, .1, .06, .3, S.x0 + .45, Y + 1.12, 2.6);         // vice
    tb(th, .18, .1, .3, S.x0 + .6, Y + .99, 4.0, 0, .3, 0); tb(tl, .05, .14, .04, S.x0 + .6, Y + 1.07, 4.0);   // plane
    tb(th, .04, .04, .32, S.x0 + .55, Y + .955, 5.2, 0, -.6, 0); tb(tl, .07, .06, .1, S.x0 + .45, Y + .96, 5.35, 0, -.6, 0);   // hammer on the bench
    add(G.merge(tl), toolM); add(G.merge(th), handleM);
    // coil of wire on a nail
    { const t = new THREE.TorusGeometry(.13, .035, 8, 20); t.rotateY(PI / 2); t.translate(S.x0 + .14, Y + 2.15, 6.3); add(t, M.copper(.4), false); }
    // canvas rolls (cream) on chocks by the north wall, one standing
    { const cm = M.matte('#efe4c8', .8), cg = []; for (let i = 0; i < 3; i++) { const g = new THREE.CylinderGeometry(.17, .17, 1.7, 20); g.rotateX(PI / 2); g.rotateY(PI / 2); g.translate(-13.6 + i * .02, Y + .32 + (i === 2 ? .3 : 0), .55 + (i === 2 ? .17 : i * .35)); cg.push(g); }
      const g = new THREE.CylinderGeometry(.16, .16, 1.6, 20); g.translate(-10.4, Y + .8, .5); cg.push(g); add(G.merge(cg), cm);
      const ends = []; for (const z of [.55, .9]) { const g = new THREE.BoxGeometry(.16, .16, .16); g.translate(-14.5, Y + .08, z); ends.push(g); const g2 = g.clone(); g2.translate(1.8, 0, 0); ends.push(g2); } add(G.merge(ends), handleM); }
    // paint tins on a shelf (south wall)
    { bb; const sh = G.boxUV(G.rbox(2.2, .04, .35, .01)); sh.translate(-13.5, Y + 1.5, S.z1 - .25); add(sh, M.timber('#8a6a4a'));
      const cols = ['#d9c9a2', '#b8bcc0', '#d9c9a2', '#4c5560', '#8a3b2a', '#b8bcc0', '#d9c9a2']; cols.forEach((c, i) => { const r = .08 + (i % 3) * .015, can = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .16 + (i % 2) * .05, 16), M.paint(c, { rough: .4, coat: .3 }));
        can.position.set(-14.4 + i * .3, Y + 1.52 + (.16 + (i % 2) * .05) / 2, S.z1 - .26 + (i % 2) * .05); can.castShadow = true; group.add(can);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(r * .98, r * .98, .012, 16), M.steel(.3)); lid.position.copy(can.position); lid.position.y += (.16 + (i % 2) * .05) / 2; group.add(lid); }); }
    // ladder leaning on the south wall
    { const lg = [], ang2 = .3, len = 4.2; for (const dz of [-.22, .22]) { const g = new THREE.BoxGeometry(.06, len, .05); g.translate(0, len / 2, dz); lg.push(g); }
      for (let y = .3; y < len; y += .3) { const g = new THREE.CylinderGeometry(.018, .018, .44, 6); g.rotateX(PI / 2); g.translate(0, y, 0); lg.push(g); }
      const g = G.merge(lg); g.rotateZ(-ang2); g.rotateY(PI / 2); g.translate(-10.6, Y, S.z1 - .45); add(g, M.timber('#a8875f')); }
    // hanging lamp with an enamel shade
    { const lx = -12.6, lz = cz, ly = EAVE - 1.1; add(G.tube([[lx, EAVE - .1, lz], [lx, ly + .2, lz]], .006, 4), M.matte('#1c1c1c'), false);
      const sh = new THREE.Mesh(G.lathe([[.04, .22], [.08, .2], [.24, .02], [.26, 0]], 20), new THREE.MeshStandardMaterial({ color: '#2f3a35', roughness: .4, side: THREE.DoubleSide })); sh.position.set(lx, ly, lz); group.add(sh);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), M.lampGlow(.35)); bulb.position.set(lx, ly + .02, lz); group.add(bulb); }
    // in front of the shed: two barrels and a trestle with canvas
    { const bg = G.lathe([[.28, 0], [.31, .2], [.33, .45], [.31, .7], [.28, .9], [0, .9]], 18); for (const [x, z] of [[-8.4, 10.3], [-8.0, 9.6]]) { const m = G.mesh(bg, M.paint('#5b4636', { rough: .7, coat: 0 }), x, Y, z); group.add(m); }
      const hoop = []; for (const [x, z] of [[-8.4, 10.3], [-8.0, 9.6]]) for (const y of [.15, .75]) { const t = new THREE.TorusGeometry(.315, .012, 4, 22); t.rotateX(PI / 2); t.translate(x, Y + y, z); hoop.push(t); } add(G.merge(hoop), M.iron(.5), false); }
  }

  // ── 3. SOUTH SHORE and the bottom near the jetty ──────────────────────────
  { const g = new THREE.PlaneGeometry(1600, 260, 160, 52); g.rotateX(-PI / 2); g.translate(0, 0, 30);
    const p = g.attributes.position, col = []; const sand = lin('#d8c08e'), wet = lin('#8c7a5c'), deep = lin('#4c5a52'), grass = lin('#7e9a5c');
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), n = M.fbm(x * .02, z * .02, 3);
      let y = z > 44 ? -1.2 + (z - 44) * .06 : -1.2 - (44 - z) * .075; y = Math.max(-9, Math.min(1.9 + n * .6, y)); y += (n - .5) * .3; p.setY(i, y);
      col.push(...(y > 1.6 ? M.mixc(sand, grass, sst(1.6, 1.9, y)) : y > -.2 ? M.mixc(wet, sand, sst(-.2, .4, y)) : M.mixc(deep, wet, sst(-4, -.2, y)))); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = add(g, vcMat(.95), false, true); parts.southShore = m; }
  { // quay wall under the root of the jetty (toward the south shore) and rocks
    const ab = G.boxUV(G.rbox(J.x1 - J.x0 + 1, 3.2, 44, .1)); ab.translate((J.x0 + J.x1) / 2, Y - .25 - 1.6, J.z1 + 22); add(ab, concMat('#a59d8f'));
    const rg = new THREE.DodecahedronGeometry(1, 0), mm = [], cols = [];
    for (let i = 0; i < 90; i++) { const side = i % 2 ? J.x0 - 1.2 - R() * 3 : J.x1 + 1.2 + R() * 3, z = J.z1 - 2 + R() * 30, s = .4 + R() * .9;
      mm.push(mat4(side, -1.2 + (z - 44) * .06 + s * .2, z, s * (1 + R() * .4), s * .7, s, R() * 6, R(), R())); const k = .8 + R() * .3; cols.push([.56 * k, .53 * k, .49 * k]); }
    for (let i = 0; i < 40; i++) { const x = J.x0 + R() * (J.x1 - J.x0), z = J.z1 - 6 + R() * 5, s = .3 + R() * .5; mm.push(mat4(x, -1.5 + R() * .4, z, s, s * .6, s, R() * 6)); cols.push([.45, .42, .38]); }
    inst(rg, stoneMat(), mm, true, cols); }

  // ── 4. NORTH SHORE: shore strip with the cut for the slipway, hills, wall ──
  const SL = (x, z) => [SLIP0.x + x * CT + z * ST, SLIP0.z - x * ST + z * CT];                         // slipway frame → world (x, z)
  const QL = (x, z) => [QUAY.x + x * CT + z * ST, QUAY.z - x * ST + z * CT];                         // frame of the ship at the quay → world
  const BW = 24, BX0 = -20, BX1 = 150;                                                              // cut ±24 from local −20 (below it a flooded basin with a widened mouth) to the end at 150
  const mouthAt = s => { const [x0, z0] = SL(0, s); const k = (z0 - SHORE_Z) / ST; return x0 + k * CT; };   // where the edge of the cut crosses the shore line
  const mxA = mouthAt(-BW) - 30, mxB = mouthAt(BW) + 40, inA = SL(BX1, -BW), inB = SL(BX1, BW), f1 = SL(BX0, -BW), f2 = SL(BX0, BW);   // mouth of the basin on the shore, corners of the cut
  { const pt = (x, z) => new THREE.Vector2(x, -z), band = (pts, mat, uvk = 0) => { const sh = new THREE.Shape(pts.map(q => pt(...q))), g = new THREE.ShapeGeometry(sh); g.rotateX(-PI / 2); g.translate(0, GY, 0);
      if (uvk) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * uvk, p.getZ(i) * uvk); } return add(g, mat, false, true); };
    parts.shoreW = band([[-3200, SHORE_Z], [30, SHORE_Z], [30, FR], [-3200, FR]], M.matte('#a29f88', .95));
    parts.yard = band([[30, SHORE_Z], [mxA, SHORE_Z], f1, inA, inB, f2, [mxB, SHORE_Z], [470, SHORE_Z], [470, FR], [30, FR]], concMat('#b8b0a0'), 1 / 18);
    parts.shoreE = band([[470, SHORE_Z], [3200, SHORE_Z], [3200, FR], [470, FR]], M.matte('#90a67a', .95)); }
  { // hills behind the town (from z = −560 back) in the haze
    const g = new THREE.PlaneGeometry(6400, 2600, 128, 52); g.rotateX(-PI / 2); g.translate(0, 0, FR - 1300);
    // saturated hills with fields; woods as a dense mass of lumpy crowns with dark undersides
    const p = g.attributes.position, col = []; const f1 = lin('#7f9c5a'), f2 = lin('#6b8a4e'), wood = lin('#486a40'), dry = lin('#b3aa72'), FLD = ['#93a95c', '#c4b66c', '#7b9a62', '#a6ad66', '#6f9152'].map(lin);
    const cell = (x, z) => M.hash2(Math.floor((x + z * .35) / 170) * 7 + 3, Math.floor((z - x * .2) / 120) * 5 + 9);   // fields: a chequerboard turned to the shore
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, hillY(x, z));
      const patch = M.vnoise(x / 90, z / 90), fl = cell(x, z); col.push(...(patch > .62 ? wood : patch < .22 ? dry : fl > .45 ? M.mixc(FLD[(fl * 97 | 0) % FLD.length], f1, .35) : M.mixc(f1, f2, M.vnoise(x / 40, z / 40)))); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); parts.hills = add(g, vcMat(.95), false, true);
    // tree crown: five lumps, each bulged by noise, normals from the lump centre (smooth shading), darker underside (vertex colour)
    const blob = (r, cx, cy, cz) => { const b = new THREE.IcosahedronGeometry(r, 1), q = b.attributes.position, nn = b.attributes.normal, cc = [];
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), n = .84 + .34 * M.vnoise(x * 2.6 + cx * 9 + 5, z * 2.6 + y * 1.9 + cz * 7), l = Math.hypot(x, y, z) || 1;
        nn.setXYZ(i, x / l, y / l, z / l); q.setXYZ(i, cx + x * n, cy + y * n * .92, cz + z * n); const k = .46 + .66 * M.sst(.2, 1.9, cy + y * n); cc.push(k, k, k); }
      b.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3)); return b; };
    const tg = G.merge([blob(1, 0, 1.0, 0), blob(.72, .62, .8, .18), blob(.76, -.52, .82, -.3), blob(.66, .08, 1.56, -.1), blob(.62, -.1, .74, .62)]);
    const mm = [], cols = [], hAt = hillY, GRN = [[.19, .33, .15], [.23, .37, .16], [.16, .29, .16], [.29, .39, .15], [.21, .35, .21]];
    const tree = (x, y, z, sx, sy = sx) => { mm.push(mat4(x, y, z, sx * (.85 + R() * .3), sy * (.9 + R() * .35), sx * (.85 + R() * .3), R() * 6.28)); const c = GRN[(R() * GRN.length) | 0], k = .8 + R() * .4; cols.push([c[0] * k, c[1] * k, c[2] * k]); };
    for (let i = 0; i < 20000 && mm.length < 5200; i++) { const x = -1800 + R() * 3200, z = FR + 40 - R() * 1500, w = M.vnoise(x / 90, z / 90); if (w < .52 && R() > .07) continue;   // woods in patches, single trees in between
      tree(x, hAt(x, z) - .6, z, 3.2 + R() * 3.4); }
    for (let i = 0; i < 260; i++) { const x = -1600 + R() * 1060, z = SHORE_Z - 20 - R() * 180; tree(x, GY - .6, z, 3 + R() * 3); }
    for (let i = 0; i < 70; i++) { const x = -520 + R() * 560, z = -545 - R() * 30, s = 3 + R() * 2; tree(x, GY - .5, z, s * .5, s * 1.9); }   // poplars behind the town
    parts.trees = inst(tg, M.memo('f_tree2', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, envMapIntensity: .5 })), mm, false, cols); }
  { // quay wall along the shore (its light top catches the sun), except at the mouth of the cut
    const gs = []; for (const [a, b] of [[-3200, mxA - 1], [mxB + 1, 3200]]) { const g = G.boxUV(new THREE.BoxGeometry(b - a, 6, 3)); g.translate((a + b) / 2, GY - 3, SHORE_Z + 1.5); gs.push(g);
      const c = G.boxUV(new THREE.BoxGeometry(b - a, .3, 3.6)); c.translate((a + b) / 2, GY - .1, SHORE_Z + 1.6); gs.push(c); }
    parts.quayWall = add(G.merge(gs), concMat('#bdb4a3'), false, true); }

  // ── 5. TOWN ───────────────────────────────────────────────────────────────
  { const Wc = new Acc(), Ro = new Acc(), wallCols = ['#e9e4d8', '#ddd3bf', '#e6dccb', '#b99a80', '#cfc7b8', '#a9806a', '#dcd6c8'].map(lin), roofCols = ['#5d5a5c', '#7e5446', '#6b6466', '#86604c', '#4f4c50'].map(lin);
    const chim = [];
    for (let row = 0; row < 6; row++) for (let i = 0; i < 26; i++) { const x = -520 + i * 21 + (row % 2) * 9 + (R() - .5) * 6, z = SHORE_Z - 22 - row * 30 - (R() - .5) * 6;
      if (x > 30 || R() < .18 || (Math.abs(x + 238) < 34 && Math.abs(z - SHORE_Z + 120) < 18)) continue; const w = 9 + R() * 6, d = 7 + R() * 3, h = 5 + Math.floor(R() * 3) * 3, yaw = (R() - .5) * .08;
      houseAcc(Wc, Ro, x, z, w, d, h, 2.5 + R() * 1.5, yaw, wallCols[Math.floor(R() * wallCols.length)], roofCols[Math.floor(R() * roofCols.length)]);
      if (R() < .6) { const g = new THREE.BoxGeometry(.7, 2.2, .7); g.translate(x + (R() - .5) * w * .5, GY + h + 2.4, z + (R() - .5) * 2); chim.push(g); } }
    // church: nave and a tower with a pyramid spire (no symbols)
    houseAcc(Wc, Ro, -230, SHORE_Z - 120, 26, 12, 11, 6, 0, lin('#e9e2d2'), lin('#5d5a5c'));
    boxAcc(Wc, -250, GY + 12, SHORE_Z - 120, 7, 24, 7, lin('#e9e2d2'), 0, 4);
    { const s = 4.2, y0 = GY + 24, y1 = y0 + 16, c0 = [-250, SHORE_Z - 120], pts = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([a, b]) => [c0[0] + a, y0, c0[1] + b]), top = [c0[0], y1, c0[1]], rc = lin('#4a5560');
      for (let i = 0; i < 4; i++) Ro.tri(pts[(i + 1) % 4], pts[i], top, [0, 0], [1, 0], [.5, 1], rc); }
    parts.town = add(Wc.geo(), facadeMat(), false, true); add(Ro.geo(), vcMat(.8), false, true); add(G.merge(chim), M.matte('#8a5a46', .9), false, true); }

  // ── 6. SHIPYARD: slipway cut, ways, scaffolding, cranes, halls ────────────
  const sg = new THREE.Group(); sg.position.set(SLIP0.x, 0, SLIP0.z); sg.rotation.y = TH; group.add(sg);
  const sAdd = (geo, mat, sh = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sh; m.receiveShadow = true; sg.add(m); return m; };
  { const cm = concMat('#c2baa9'), gs = [];
    // floor of the cut: falls from 1.4 (head) to 0.3 (shore), below the water beyond the shore
    const floorY = x => x > BX0 ? .3 + 1.1 * (x - BX0) / (BX1 - BX0) : .3 - (BX0 - x) * .25;
    { const g = new THREE.PlaneGeometry(BX1 + 140, BW * 2, 60, 2); g.rotateX(-PI / 2); g.translate((BX1 - 140) / 2, 0, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-6, floorY(p.getX(i))));
      g.computeVertexNormals(); G.boxUV(g); sAdd(g, cm); }
    // retaining walls of the cut and two slipway piers into the water
    for (const s of [-1, 1]) { const g = G.boxUV(new THREE.BoxGeometry(BX1 - BX0, 9, 2.2)); g.translate((BX1 + BX0) / 2, GY - 4.5, s * (BW + 1.1)); gs.push(g);
      const cap = G.boxUV(new THREE.BoxGeometry(BX1 - BX0, .35, 3)); cap.translate((BX1 + BX0) / 2, GY + .17, s * (BW + 1.4)); gs.push(cap); }
    const endW = G.boxUV(new THREE.BoxGeometry(2.2, 6, BW * 2 + 4.4)); endW.translate(BX1 + 1.1, GY - 3, 0); gs.push(endW);
    sAdd(G.merge(gs), cm, true);
    const fw = []; for (const [a, b] of [[[mxA, SHORE_Z], f1], [f2, [mxB, SHORE_Z]]]) { const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), g = G.boxUV(new THREE.BoxGeometry(len + 2, 9, 2.2));
      g.rotateY(-Math.atan2(dz, dx)); g.translate((a[0] + b[0]) / 2, GY - 4.5, (a[1] + b[1]) / 2); fw.push(g); }
    add(G.merge(fw), cm, false, true);                                                                 // quay of the widened mouth (basin in front of the slipway)
    // ways (two timber tracks) and keel blocks
    const wm = M.timber('#5b4532', { tile: 2 }), wg = [];
    for (const z of [-5.5, 5.5]) { const g = G.boxUV(new THREE.BoxGeometry(BX1 - BX0 + 60, .5, 1.6)); const x0 = BX0 - 60, x1 = BX1; g.translate((x0 + x1) / 2, 0, z);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + floorY(p.getX(i)) + .25); g.computeVertexNormals(); wg.push(g); }
    for (let x = BX0 + 6; x < BX1; x += 4.2) { const g = G.boxUV(new THREE.BoxGeometry(1.2, .9, 2.0)); g.translate(x, floorY(x) + .45, 0); wg.push(g); }
    sAdd(G.merge(wg), wm, true); }
  { // scaffolding along both sides (timber posts, ledgers, diagonal braces, walkways)
    const pm = M.timber('#7a6248', { tile: 2, worn: .4 }), vg = new THREE.BoxGeometry(.25, 1, .25), mm = [];
    for (const s of [-1, 1]) for (let x = BX0 + 2; x <= BX1 - 6; x += 5) for (const dz of [0, 2.2]) mm.push(mat4(x, GY + 7, s * (20.2 + dz), 1, 14, 1));
    const vm = new THREE.InstancedMesh(vg, pm, mm.length); mm.forEach((q, i) => vm.setMatrixAt(i, q)); vm.castShadow = true; vm.receiveShadow = true; sg.add(vm);
    const hg = []; for (const s of [-1, 1]) for (const y of [GY + 3.5, GY + 7, GY + 10.5, GY + 14]) for (const dz of [0, 2.2]) { const g = new THREE.BoxGeometry(BX1 - BX0 - 6, .2, .2); g.translate((BX1 + BX0 - 4) / 2, y, s * (20.2 + dz)); hg.push(g); }
    for (const s of [-1, 1]) for (const y of [GY + 3.5, GY + 7, GY + 10.5, GY + 14]) { const g = new THREE.BoxGeometry(BX1 - BX0 - 6, .08, 2.4); g.translate((BX1 + BX0 - 4) / 2, y + .14, s * 21.3); hg.push(g); }
    for (const s of [-1, 1]) for (let x = BX0 + 2; x < BX1 - 11; x += 10) { const g = new THREE.BoxGeometry(.14, .14, Math.hypot(5, 14)); g.rotateX(PI / 2 - Math.atan2(14, 5)); g.rotateY(PI / 2); g.translate(x + 2.5, GY + 7, s * 22.5); hg.push(g); }
    sAdd(G.merge(hg), pm, true); }
  // lattice tower cranes at the slipway (jib along the slipway)
  const lattice = (h, w, step) => { const gs = [], m = (a, b, r) => { const d = b.clone().sub(a), g = new THREE.BoxGeometry(r, r, d.length()); g.lookAt(d); g.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); gs.push(g); };
    const c = [[-w / 2, -w / 2], [w / 2, -w / 2], [w / 2, w / 2], [-w / 2, w / 2]]; for (const [x, z] of c) m(V(x, 0, z), V(x, h, z), .32);
    for (let y = 0; y < h - .1; y += step) for (let i = 0; i < 4; i++) { const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4]; m(V(ax, y, az), V(bx, y + step, bz), .12); m(V(ax, y + step, az), V(bx, y + step, bz), .14); } return gs; };
  const towerCrane = (x, z, yaw, h, jib) => { const g = new THREE.Group(), gs = lattice(h, 3, 3);
    const jg = []; const jm = (a, b, r) => { const d = b.clone().sub(a), q = new THREE.BoxGeometry(r, r, d.length()); q.lookAt(d); q.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); jg.push(q); };
    for (const s of [-1, 1]) { jm(V(-jib * .3, h + .2, s * 1.2), V(jib, h + .2, s * 1.2), .3); jm(V(-jib * .3, h + 3, 0), V(jib, h + 3, 0), .3); }
    for (let x2 = -jib * .3; x2 < jib - .1; x2 += 3) for (const s of [-1, 1]) jm(V(x2, h + .2, s * 1.2), V(x2 + 3, h + 3, 0), .12);
    jm(V(0, h, 0), V(0, h + 9, 0), .5); jm(V(0, h + 9, 0), V(jib, h + 3, 0), .08); jm(V(0, h + 9, 0), V(-jib * .3, h + 3, 0), .08);
    const all = G.merge([...gs, ...jg]), m = new THREE.Mesh(all, M.paint('#5f6a72', { rough: .6, coat: .1 })); m.castShadow = true; g.add(m);
    const cw = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 3.4), M.matte('#4d4f52')); cw.position.set(-jib * .27, h - .8, 0); g.add(cw);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 2.6), M.paint('#c9c2b0', { rough: .6, coat: .1 })); cab.position.set(1.8, h - 1.4, 0); g.add(cab);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(.06, 20, .06), M.matte('#222'))); g.children.at(-1).position.set(jib * .7, h - 10, 0);
    g.position.set(x, GY, z); g.rotation.y = yaw; return g; };
  sg.add(towerCrane(36, -31, 0, 42, 32), towerCrane(-4, 32, PI, 38, 30));
  { // halls and a chimney (along the slipway axis, away from the water)
    const Wc = new Acc(), Ro = new Acc(), rc = lin('#55575c');
    const hall = (x, z, len, w, h) => { const [wx, wz] = SL(x, z); houseAcc(Wc, Ro, wx, wz, len, w, h, w * .28, TH, lin('#ffffff'), rc); };
    hall(40, -62, 120, 26, 18); hall(70, 66, 110, 30, 22); hall(-50, -60, 40, 22, 14); hall(150, 66, 50, 30, 16);
    const [cx, cz] = SL(120, -100); const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.6, 46, 16), M.matte('#8c4f3c', .9)); ch.position.set(cx, GY + 23, cz); ch.castShadow = true; group.add(ch);
    add(Wc.geo(), hallMat(), true, true); add(Ro.geo(), vcMat(.7, .2), true, true); }

  // ── 7. FITTING-OUT QUAY (port side of the moored ship) and the PORTAL CRANE ─
  const qg = new THREE.Group(); qg.position.set(QUAY.x, 0, QUAY.z); qg.rotation.y = TH; group.add(qg);
  const qAdd = (geo, mat, sh = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = sh; m.receiveShadow = true; qg.add(m); return m; };
  const QX0 = -130, QX1 = 132, QZ0 = -40, QZ1 = -20.5;
  { const cm = concMat('#bdb5a6'), gs = [];
    const slab = G.boxUV(new THREE.BoxGeometry(QX1 - QX0, 1.4, QZ1 - QZ0)); slab.translate((QX0 + QX1) / 2, GY - .7, (QZ0 + QZ1) / 2); gs.push(slab);
    const cope = G.boxUV(G.rbox(QX1 - QX0, .3, .8, .06)); cope.translate((QX0 + QX1) / 2, GY + .15, QZ1 - .4); gs.push(cope);
    for (let x = QX0 + 2; x < QX1 - 30; x += 6) for (const z of [QZ0 + 1.2, (QZ0 + QZ1) / 2, QZ1 - 1.2]) { const g = new THREE.CylinderGeometry(.55, .55, 9, 10); g.translate(x, GY - 1.4 - 4.5, z); gs.push(g); }   // concrete piles
    qAdd(G.merge(gs), cm);
    // timber fenders on the ship side, bollards, crane rails
    const fg = []; for (let x = QX0 + 3; x < QX1 - 28; x += 4) { const g = G.boxUV(new THREE.BoxGeometry(.35, 6, .35)); g.translate(x, GY - 2.6, QZ1 + .18); fg.push(g); }
    for (const y of [GY - .6, GY - 3.4]) { const g = G.boxUV(new THREE.BoxGeometry(QX1 - QX0 - 28, .3, .3)); g.translate((QX0 + QX1 - 28) / 2, y, QZ1 + .5); fg.push(g); }
    qAdd(G.merge(fg), M.timber('#4a3a2c', { tile: 1.6, worn: .2 }));
    const bol = G.lathe([[.32, 0], [.32, .08], [.22, .12], [.2, .5], [.26, .6], [.26, .7], [0, .72]], 14), bp = M.paint('#1d1e21', { rough: .55, coat: .2 });
    for (let x = QX0 + 8; x < QX1 - 30; x += 16) { const m = G.mesh(bol, bp, x, GY, QZ1 - 1.4); qg.add(m); }
    const rail = []; for (const z of [CRANE.z - 5, CRANE.z + 5]) { const g = new THREE.BoxGeometry(QX1 - QX0 - 6, .16, .12); g.translate((QX0 + QX1) / 2, GY + .08, z); rail.push(g); }
    qAdd(G.merge(rail), M.steel(.4), false);
    // stores, crates and barrels on the quay (near the shore)
    const Wc = new Acc(), Ro = new Acc(); for (const [x, z, l, w, h] of [[112, -32, 22, 12, 7], [70, -33.5, 16, 9, 5]]) { const [wx, wz] = QL(x, z); houseAcc(Wc, Ro, wx, wz, l, w, h + GY - GY, 2, TH, lin('#d7cfbf'), lin('#5f5b58')); }
    const tw = Wc.geo(); tw.translate(0, 0, 0); add(tw, hallMat(), true, true); add(Ro.geo(), vcMat(.7, .2), true, true);
    const crg = new THREE.BoxGeometry(1.4, 1.2, 1.4), mm = [], cols = []; for (let i = 0; i < 40; i++) { const x = -60 + Math.floor(i / 8) * 7 + R() * 2, z = QZ0 + 2 + (i % 4) * 1.5, lev = Math.floor((i % 8) / 4);
      mm.push(mat4(x, GY + .6 + lev * 1.2, z, 1, 1, 1, (R() - .5) * .2)); const k = .75 + R() * .3; cols.push([.62 * k, .48 * k, .32 * k]); }
    const cm2 = new THREE.InstancedMesh(crg, M.timber('#ffffff', { tile: 1 }), mm.length); mm.forEach((q, i) => cm2.setMatrixAt(i, q)); cols.forEach((c, i) => cm2.setColorAt(i, new THREE.Color(...c))); cm2.castShadow = cm2.receiveShadow = true; qg.add(cm2); }
  // portal crane: portal on 4 legs, slewing machine house with counterweight, A-frame, lattice jib over the ship
  const craneTip = V(CRANE.x, GY + CRANE.piv[0] + CRANE.boom * Math.sin(CRANE.ang), CRANE.z + CRANE.piv[1] + CRANE.boom * Math.cos(CRANE.ang));
  const hook = new THREE.Group();
  { const cg = new THREE.Group(); cg.position.set(CRANE.x, GY, CRANE.z); qg.add(cg);
    const pm = M.paint('#3f5866', { rough: .55, coat: .15 }), dark = M.paint('#2c3238', { rough: .6, coat: .1 }), gs = [];
    const mb = (a, b, r) => { const d = b.clone().sub(a), g = new THREE.BoxGeometry(r, r, d.length()); g.lookAt(d); g.translate(...a.clone().add(b).multiplyScalar(.5).toArray()); gs.push(g); };
    for (const sx of [-5, 5]) for (const zParam of [-5, 5]) { mb(V(sx, 0, zParam), V(sx * .55, 10, zParam * .55), .9); }                                  // portal legs
    for (const s of [-5, 5]) { mb(V(s, .6, -5), V(s, .6, 5), .5); mb(V(-5, .6, s), V(5, .6, s), .5); }                                       // bogies
    mb(V(-2.75, 10, -2.75), V(2.75, 10, -2.75), .8); mb(V(-2.75, 10, 2.75), V(2.75, 10, 2.75), .8); mb(V(-2.75, 10, -2.75), V(-2.75, 10, 2.75), .8); mb(V(2.75, 10, -2.75), V(2.75, 10, 2.75), .8);
    // A-frame
    for (const s of [-1.8, 1.8]) { mb(V(s, 13, -3.5), V(s * .4, 30, 0), .6); mb(V(s, 13, 3.5), V(s * .4, 30, 0), .6); }
    // jib: 4 chords + diagonals
    const piv = V(0, CRANE.piv[0], CRANE.piv[1]), dir = V(0, Math.sin(CRANE.ang), Math.cos(CRANE.ang)), side = V(1, 0, 0), up = dir.clone().cross(side).normalize();
    const Lb = CRANE.boom, chord = (s, t) => piv.clone().addScaledVector(dir, s).addScaledVector(side, t[0]).addScaledVector(up, t[1]);
    const wAt = s => 1.2 * (1 - .6 * s / Lb) + .4, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of corners) mb(chord(0, [a * wAt(0), b * wAt(0)]), chord(Lb, [a * wAt(Lb), b * wAt(Lb)]), .3);
    for (let s = 0; s < Lb - .5; s += 3.2) for (let i = 0; i < 4; i++) { const [a1, b1] = corners[i], [a2, b2] = corners[(i + 1) % 4]; mb(chord(s, [a1 * wAt(s), b1 * wAt(s)]), chord(s + 3.2, [a2 * wAt(s + 3.2), b2 * wAt(s + 3.2)]), .12); }
    mb(V(0, 30, 0), chord(Lb * .82, [0, wAt(Lb)]), .14); mb(V(0, 30, 0), chord(Lb * .82, [0, wAt(Lb)]).add(V(.4, 0, 0)), .14);           // jib ropes
    const m = new THREE.Mesh(G.merge(gs), pm); m.castShadow = true; m.receiveShadow = true; cg.add(m);
    // machine house, counterweight, cab, sheave at the jib end
    const house = new THREE.Mesh(G.rbox(9, 6, 8, .1), dark); house.position.set(0, 13.5, -2); house.castShadow = true; cg.add(house);
    const roof = new THREE.Mesh(G.rbox(9.4, .4, 8.4, .1), M.matte('#5d6064')); roof.position.set(0, 16.7, -2); cg.add(roof);
    const cw = new THREE.Mesh(G.rbox(7, 4, 3, .1), M.matte('#3e4144')); cw.position.set(0, 13, -7.3); cw.castShadow = true; cg.add(cw);
    const cab = new THREE.Mesh(G.rbox(2.6, 2.4, 2.6, .08), M.paint('#d9d2c0', { rough: .5, coat: .1 })); cab.position.set(-3.6, 12.6, 3.0); cg.add(cab);
    const sheave = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .5, 16), dark); sheave.rotation.z = PI / 2; sheave.position.copy(chord(Lb, [0, 0])); cg.add(sheave);
    // hook: rope from the sheave, block and hook (it hangs and sways in set)
    const hl = 6, rope = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, hl, 6), M.matte('#1b1b1b')); rope.position.y = -hl / 2; hook.add(rope);
    const blk = new THREE.Mesh(G.rbox(.9, 1.4, .5, .06), M.paint('#e0b23a', { rough: .5, coat: .2 })); blk.position.y = -hl - .7; hook.add(blk);
    const hk = new THREE.Mesh(new THREE.TorusGeometry(.35, .09, 8, 16, PI * 1.4), M.iron(.4)); hk.position.y = -hl - 1.7; hk.rotation.z = PI * .2; hook.add(hk);
    hook.position.copy(craneTip).sub(V(CRANE.x, GY, CRANE.z)); cg.add(hook); }
  // pontoon 12 x 6 m ahead of the bow: timber deck, frame of beams, steel floats, bolts, mooring chains
  const pont = new THREE.Group(); qg.add(pont);
  { const A = new Acc(); planksAcc(A, M.rng(17), { x0: -PONT.w / 2 + .2, x1: PONT.w / 2 - .2, z0: -PONT.d / 2 + .2, z1: PONT.d / 2 - .2, y: 0, tint: .95, jz: 1.5, jz0: -PONT.d / 2 + .2 });
    const d = new THREE.Mesh(A.geo(), plankMat()); d.castShadow = d.receiveShadow = true; pont.add(d);       // planks across the pontoon
    const fm = M.timber('#4b3a2b', { tile: 1.4, worn: .35 }), fg = [];
    for (const s of [-1, 1]) { const a = G.boxUV(G.rbox(PONT.w, .42, .3, .03)); a.translate(0, -.12, s * (PONT.d / 2 - .15)); fg.push(a); const b = G.boxUV(G.rbox(.3, .42, PONT.d - .6, .03)); b.translate(s * (PONT.w / 2 - .15), -.12, 0); fg.push(b); }
    for (let x = -PONT.w / 2 + 1.5; x < PONT.w / 2 - 1; x += 1.5) { const g = G.boxUV(new THREE.BoxGeometry(.18, .25, PONT.d - .6)); g.translate(x, -.19, 0); fg.push(g); }
    const fr = new THREE.Mesh(G.merge(fg), fm); fr.castShadow = fr.receiveShadow = true; pont.add(fr);
    const dm = M.paint('#3b4044', { rough: .6, coat: .1 }), dg = []; for (const z of [-1.9, 0, 1.9]) { const g = new THREE.CylinderGeometry(.62, .62, PONT.w - .6, 18); g.rotateZ(PI / 2); g.translate(0, -.82, z); dg.push(g); }
    const dr = new THREE.Mesh(G.merge(dg), dm); dr.receiveShadow = true; pont.add(dr);
    const bolt = new THREE.CylinderGeometry(.035, .035, .03, 8), bm = []; for (let x = -PONT.w / 2 + .5; x < PONT.w / 2; x += .75) for (const s of [-1, 1]) { const q = new THREE.Matrix4().makeRotationX(PI / 2); q.setPosition(x, -.06, s * (PONT.d / 2 + .005)); bm.push(q); }
    const bi = new THREE.InstancedMesh(bolt, M.iron(.45), bm.length); bm.forEach((q, i) => bi.setMatrixAt(i, q)); pont.add(bi);
    const cl = G.lathe([[.14, 0], [.14, .04], [.09, .06], [.08, .2], [.12, .24], [0, .26]], 10); for (const [x, z] of [[-5.4, -2.6], [5.4, -2.6], [-5.4, 2.6], [5.4, 2.6]]) { const m = G.mesh(cl, M.paint('#1d1e21', { rough: .55, coat: .2 }), x, 0, z); pont.add(m); }
    const ch = []; for (const [x, z] of [[-5.4, -2.6], [5.4, -2.6]]) ch.push(G.tube([[x, .1, z], [x * 1.05, -.4, z - .6], [x * 1.15, -2, z - 2.5]], .03, 5)); const chm = new THREE.Mesh(G.merge(ch), M.iron(.5)); pont.add(chm);
    pont.position.set(PONT.x, PONT.top, PONT.z); }

  // ── anchors ─────────────────────────────────────────────────────────────
  group.updateMatrixWorld(true);
  const toG = (o, p) => group.worldToLocal(o.localToWorld(p.clone()));
  const anchors = { quay: QUAY.clone(), quayYaw: TH, slip: SLIP0.clone(), pontoon: toG(qg, V(PONT.x, PONT.top, PONT.z)), craneHook: toG(qg, craneTip.clone().sub(V(0, 1, 0))), flagTop: V(FLAG.x, Y + 8.2, FLAG.z),
    shedFront: V(S.x1, Y, (S.z0 + S.z1) / 2), ladder: V(10.5, Y, J.z0) };

  // ── time ────────────────────────────────────────────────────────────────
  const dm4 = new THREE.Matrix4(), X = V(), Yv = V(), Z = V(), q = new THREE.Quaternion(), wind = .35;
  function set({ t = 0, wave = 0 } = {}) {
    for (let i = 0; i < NF; i++) { const { p, t: tg } = flagBase[i], ph = t * 5.3 + i * .83, a = .35 + .25 * Math.sin(ph) + .12 * Math.sin(ph * 2.3 + i);
      X.copy(tg).normalize(); Yv.set(0, 1, 0).addScaledVector(X, -X.y).normalize(); Z.crossVectors(X, Yv);
      q.setFromAxisAngle(X, a * Math.sign(Math.cos(wind)) + .08 * Math.sin(ph * 3.1)); const y2 = Yv.clone().applyQuaternion(q), z2 = Z.clone().applyQuaternion(q);
      dm4.makeBasis(X, y2, z2).setPosition(p); flags.setMatrixAt(i, dm4); }
    flags.instanceMatrix.needsUpdate = true;
    const w = clamp(wave), bob = Math.sin(t * 2.2);
    pont.position.y = PONT.top + .55 * w * (.6 + .4 * bob) + .03 * Math.sin(t * 1.3); pont.rotation.set(.05 * w * Math.sin(t * 1.9 + .7) + .006 * Math.sin(t * 1.1), 0, .035 * w * bob);
    hook.rotation.set(.012 * Math.sin(t * .9), 0, .015 * Math.sin(t * .7 + 1));
  }
  set({ t: 0 });
  return { group, set, anchors, parts: { ...parts, pontoon: pont, hook, slipGroup: sg, quayGroup: qg, flags }, DIMS };
}
// ── demo ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function demo(ctx) {
  const SEA = await import('./sea.js'), Bm = await import('../props/bismarck.js'), Sf = await import('../props/swordfish.js');
  const W = await SEA.world(ctx, 'sea_day', { center: [1, 8], half: 26, sunDist: 140, near: .05, shallow: SEA.HARBOUR_SHALLOW, origin: [0, 0] }), sky = W.sky, sea = W.sea;
  for (const s of ['sea_grey', 'sea_storm', 'sea_dawn']) { ctx.setState(s, false, true); sky.set(ctx.L.STATES[s].skyPreset); sky.bake(s); }
  const H = await build(ctx); ctx.scene.add(H.group);
  const ship = await Bm.build(ctx, { lod: 0 }); ctx.scene.add(ship.group);
  const planes = { build: await Sf.build(ctx, { state: 'build' }), war: await Sf.build(ctx, { state: 'war' }) };
  for (const k in planes) { Sf.park(planes[k].group, { pos: [2.6, 1.4, 3.2], yaw: -1.05 }); ctx.scene.add(planes[k].group); }
  const AT_SLIP = { pos: H.anchors.slip, yaw: SLIP.yaw }, AT_QUAY = { pos: H.anchors.quay, yaw: SLIP.yaw };
  const V0 = { st: 'sea_day', t: 4.9, cam: [-0.182, 6.813, 29.25, 2.364, 2.2, -30.838, 54.76], ship: AT_SLIP, plane: 'build', sh: [[1, 8], 26, 140] };
  const views = [
    V0,
    { st: 'sea_day', t: .4, cam: [-4.464, 3.55, 12.271, -2.094, 1.64, 2.751, 54.76], ship: AT_SLIP, plane: 'build', sh: [[2.6, 3.2], 16, 110] },
    { st: 'sea_day', t: 8.5, cam: [160.155, 8.24, -262.193, 140.75, 9.6, -278.366, 47.89], ship: AT_QUAY, plane: 'build', sh: [[140, -278], 40, 220] },
    { st: 'sea_day', t: 4.9, cam: [100, 820, -120, 100, 0, -235, 50], ship: AT_SLIP, plane: 'build', sh: [[100, -230], 380, 1400] },
    { ...V0, st: 'sea_grey' }, { ...V0, st: 'sea_storm' }, { ...V0, st: 'sea_dawn' },
    { st: 'sea_day', t: 10.28, cam: [133.328, 2.5, -352.243, 67.77, 26, -300.136, 64.84], ship: AT_QUAY, plane: 'build', sh: [[95, -320], 90, 400] },
    { st: 'sea_day', t: 20.2, cam: [1.122, 3.146, 12.408, 1.322, 2.826, 6.21, 47.89], ship: AT_QUAY, plane: 'war', sh: [[2.6, 5], 14, 110] },
    { st: 'sea_day', t: 4.9, cam: [-1.4, JETTY.y + 1.5, 10.6, -.4, JETTY.y, 8.4, 50], ship: AT_SLIP, plane: null, sh: [[-1, 8], 8, 110] },
  ];
  let cur = -1;
  return { dur: views.length, views,
    update(t) { const i = Math.min(views.length - 1, Math.max(0, Math.floor(t + 1e-6))), v = views[i];
      if (i !== cur) { cur = i; ctx.setState(v.st, false, true); sky.set(ctx.L.STATES[v.st].skyPreset); sea.set({ state: v.st, t: 0 });
        ship.group.position.copy(v.ship.pos); ship.group.rotation.set(0, v.ship.yaw, 0); ship.set({});
        for (const k in planes) planes[k].group.visible = k === v.plane;
        ctx.setRange(.05, 2e5); ctx.setShadow({ cx: v.sh[0][0], cz: v.sh[0][1], half: v.sh[1], dist: v.sh[2] }); }
      H.set({ t: v.t, wave: 0 }); ctx.setCam(v.cam.slice(0, 3), v.cam.slice(3, 6), v.cam[6]); } };
}
