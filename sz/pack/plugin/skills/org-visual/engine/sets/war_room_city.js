// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/war_room_city.js: hand-built model of an old wooden city on the war-room table (sets/war_room.js). Board 1.5 x 2.05 m with a DENSE city on a GROWN street net: three main streets
// that wind gently and follow a river, side lanes at various angles and spacings (also slanted and dead-end ones), blocks of various shapes, a little square by a bridge and forecourts
// of temples. Houses face their street (rows turn with the lane), block interiors are filled. 9 house variants, a river with 4 small bridges, 4 temples in walled yards, groves, wells, fences. No people.
// Tiny bats in the attics and alarm clocks on the roofs are driven by war_room.set({ bats, alarm }). HEIGHT: nothing rises above the board top + 0.17 m (counts.maxY = highest point incl. ringing clocks).
import * as THREE from 'three';
import { rng, canvasTex, clamp, lerp } from '../core/util.js';
import { Geo, TM, lin, mul, CITY, SWEEP } from './war_room_kit.js';

const W = CITY.w, D = CITY.d, I4 = new THREE.Matrix4(), UW = 1 / .064, UR = 1 / .048, VR = 1 / .024, WH = [1, 1, 1];
const LANE = .016, MAIN = .026, CLK = .056, CAP = 592, GLOW = 0, NLANE = 52, SP0 = .14, SP1 = .16;   // lane, main street, height of a ringing clock per unit scale, cap on the number of houses
const riverX = z => { const zn = z / (D / 2); return (-.43 * zn + .16 * Math.sin(zn * 3.4 + .6) + .02) * .77; };
const riverHW = z => .052 + .012 * Math.sin(z * 4.1 + 1);
const riverD = (x, z) => Math.abs(x - riverX(z)) / Math.hypot(1, (riverX(z + .01) - riverX(z - .01)) / .02);
const FOOT = [[.076, .060], [.090, .056], [.074, .066], [.072, .066], [.070, .060], [.058, .054], [.066, .062], [.164, .064], [.052, .052]];   // footprints of the variants incl. the roof overhang
const TP = [[-.42, -.62, .24, .24], [.33, .25, .30, .26], [-.5, .55, .34, .25], [.5, -.72, .24, .24]];                                              // temple yards: x, z, width, depth

// ── plan: occupancy grid (3 mm), main streets, growing lanes, houses along the streets, block infill ──
function planCity() {
  const R = rng(3617), CS = .0015, GX = Math.ceil(W / CS), GZ = Math.ceil(D / CS), grid = new Uint8Array(GX * GZ), FREE = 0, STREET = 1, RIVER = 2, TEMPLE = 3, SQUARE = 4, GROVE = 5, HOUSE = 6;
  const gi = (x, z) => Math.abs(x) > W / 2 - .005 || Math.abs(z) > D / 2 - .005 ? -1 : Math.floor((z + D / 2) / CS) * GX + Math.floor((x + W / 2) / CS);
  const cell = (x, z) => { const k = gi(x, z); return k < 0 ? 255 : grid[k]; }, paint = (x, z, v, only) => { const k = gi(x, z); if (k >= 0 && (only === undefined || grid[k] === only)) grid[k] = v; };
  const rectP = (x0, x1, z0, z1, v, only) => { for (let x = x0; x <= x1; x += CS * .6) for (let z = z0; z <= z1; z += CS * .6) paint(x, z, v, only); };
  const houses = [], trees = [], wells = [], fences = [], bridges = [], squares = [], streets = [], spts = [], temples = TP.map(([x, z, w, d], k) => ({ x, z, w, d, k }));
  const slope = z => (riverX(z + .01) - riverX(z - .01)) / .02;
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) { const x = -W / 2 + (i + .5) * CS, z = -D / 2 + (j + .5) * CS; if (riverD(x, z) < riverHW(z) + .030) grid[j * GX + i] = RIVER; }
  for (const t of temples) rectP(t.x - t.w / 2 - .006, t.x + t.w / 2 + .006, t.z - t.d / 2 - .006, t.z + t.d / 2 + .006, TEMPLE);
  // street = polyline; it is written into the grid and into the list of points with tangents (spts)
  const addStreet = (pts, w, o = {}) => { const S = { pts, w, lvl: 0, ...o }, cum = [0]; streets.push(S);
    for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1e-9, n = Math.max(1, Math.ceil(l / (CS * .6))), px = -dz / l, pz = dx / l; cum.push(cum[k] + l);
      for (let i = 0; i <= n; i++) { const x = a[0] + dx * i / n, z = a[1] + dz * i / n; if (!o.bank) for (let q = -w / 2; q <= w / 2 + 1e-9; q += CS * .6) { const c = gi(x + px * q, z + pz * q); if (c >= 0 && (grid[c] === FREE || grid[c] === GROVE)) grid[c] = STREET; } if (i % 7 === 0) spts.push([x, z, dx / l, dz / l]); } }
    S.cum = cum; S.len = cum[cum.length - 1]; return S; };
  const at = (S, s) => { const c = S.cum; let k = 0; while (k < c.length - 2 && c[k + 1] < s) k++; const a = S.pts[k], b = S.pts[k + 1], l = (c[k + 1] - c[k]) || 1e-9, f = clamp((s - c[k]) / l, 0, 1); return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), (b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const smooth = (c, step = .02) => { const out = [], P = i => c[clamp(i, 0, c.length - 1)], cr = (a, b, d, e, t) => .5 * (2 * b + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (-a + 3 * b - 3 * d + e) * t * t * t);
    for (let i = 0; i < c.length - 1; i++) { const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step)); for (let k = 0; k < n; k++) out.push([cr(p0[0], p1[0], p2[0], p3[0], k / n), cr(p0[1], p1[1], p2[1], p3[1], k / n)]); }
    out.push(c[c.length - 1]); return out; };
  const xAt = (P, z) => { for (let k = 0; k < P.length - 1; k++) if ((P[k][1] - z) * (P[k + 1][1] - z) <= 0) return lerp(P[k][0], P[k + 1][0], (z - P[k][1]) / ((P[k + 1][1] - P[k][1]) || 1e-9)); return P[P.length - 1][0]; };
  // three main streets: M1 follows the river on its left bank, M2 winds through the right part, M3 crosses through the middle bridge; three more cross lanes lead to the bridges
  const off = z => z < .3 ? -.21 : z < .5 ? lerp(-.21, -.11, (z - .3) / .2) : z < .72 ? -.11 : lerp(-.11, -.15, Math.min(1, (z - .72) / .2)), c1 = [];
  for (let k = 0; k <= 20; k++) { const z = -D / 2 + k * D / 20; c1.push([riverX(z) + off(z) + .018 * Math.sin(z * 3.1 + 1), z]); }
  const M1 = smooth(c1), M2 = smooth([[.46, -1.025], [.40, -.95], [.335, -.86], [.315, -.74], [.32, -.52], [.39, -.3], [.48, -.1], [.555, .1], [.56, .3], [.51, .5], [.41, .7], [.29, .9], [.23, 1.025]]), ZB = [-.70, -.06, .44, .80], rx = riverX(-.06);
  addStreet(M1, MAIN, { main: 1 }); addStreet(M2, MAIN, { main: 1 });
  addStreet(smooth([[-.75, -.16], [-.5, -.2], [-.3, -.13], [xAt(M1, -.065), -.065], [rx - .09, -.06], [rx, -.06], [rx + .1, -.06], [.35, -.025], [xAt(M2, -.07), -.07], [.62, -.03], [.75, -.06]]), MAIN, { main: 1 });
  for (const zb of [-.70, .44, .80]) { const r0 = riverX(zb), e = xAt(M2, zb + .02); addStreet(smooth([[xAt(M1, zb), zb], [r0 - .08, zb], [r0, zb], [r0 + .08, zb + .003], [lerp(r0 + .08, e, .55), zb + .012], [e, zb + .02]]), LANE + .003); }
  for (const zb of ZB) bridges.push({ x: riverX(zb), z: zb, len: 2 * riverHW(zb) * Math.hypot(1, slope(zb)) + .036, wd: zb === -.06 ? .026 : .019 });
  for (const s of [-1, 1]) { const b = []; for (let z = -D / 2 + .006; z <= D / 2 - .006; z += .02) b.push([riverX(z) + s * (riverHW(z) + .0315) * Math.hypot(1, slope(z)), z]); addStreet(b, 0, { bank: 1 }); }
  // little square by the middle bridge and forecourts of the temple gates
  const sq = (x0, x1, z0, z1) => { squares.push({ x0, x1, z0, z1 }); rectP(x0, x1, z0, z1, SQUARE, FREE); };
  sq(xAt(M1, -.06) + MAIN / 2, rx - riverHW(-.06) - .031, -.118, -.004); for (const t of temples) sq(t.x - .05, t.x + .05, t.z + t.d / 2 + .006, t.z + t.d / 2 + .062);
  const groves = []; let guard = 0;
  while (groves.length < 7 && guard++ < 900) { const x = (R() - .5) * (W - .22), z = (R() - .5) * (D - .22), r = .038 + R() * .026; let okc = true; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (cell(x + a, z + b) !== FREE) okc = false;
    if (!okc || groves.some(q => Math.hypot(q[0] - x, q[1] - z) < .3)) continue; groves.push([x, z, r]); for (let a = -r; a <= r; a += CS * .6) for (let b = -r; b <= r; b += CS * .6) if (a * a + b * b < r * r) paint(x + a, z + b, GROVE, FREE); }
  // lane growth: 12 mm steps, gentle turning; it ends on another street (T junction), on a square, at the board edge, or blind (river, temple, running alongside another street, chance)
  const dStreet = (x, z) => { let d = 1e9; for (const p of spts) { const q = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (q < d) d = q; } return Math.sqrt(d); };
  const grow = (x, z, ang, maxLen, deadP) => { const pts = [[x, z]], step = .012; let len = 0, hit = false, steer = 0, sn = 0;
    for (let it = 0; it < 110; it++) { ang += steer ? steer * .3 : (R() - .5) * .16; const nx = x + Math.cos(ang) * step, nz = z + Math.sin(ang) * step, c = cell(nx, nz);
      if (c === 255 || c === RIVER) { hit = true; break; } if (c === TEMPLE) break;
      if ((c === STREET || c === SQUARE) && len > .03) { pts.push([nx, nz]); hit = true; break; }
      if (!steer && len > .07 && cell(nx + Math.cos(ang) * .03, nz + Math.sin(ang) * .03) !== STREET) { const px = -Math.sin(ang), pz = Math.cos(ang); for (const q of [.026, .04]) for (const sd of [-1, 1]) if (!steer && cell(nx + sd * px * q, nz + sd * pz * q) === STREET) steer = sd; }   // running alongside another street: turn toward it and join it
      if (steer && ++sn > 10) break;
      x = nx; z = nz; pts.push([x, z]); len += step; if (len > maxLen || (!steer && R() < deadP)) break; }
    return len >= .06 || (hit && len >= .035) ? { pts, len, hit } : null; };
  for (const t of temples) { const q = grow(t.x, t.z + t.d / 2 + .063, Math.PI / 2, .5, 0); if (q) addStreet(q.pts, LANE, { lvl: 1 }); }
  const queue = streets.filter(s => !s.bank); let nl = 0, dead = 0;
  while (queue.length && nl < NLANE) { const S = queue.shift(), P = S.pts, next = [.04 + R() * .12, .04 + R() * .12]; let acc = 0;
    for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k]; acc += Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let si = 0; si < 2; si++) if (acc >= next[si]) { next[si] = acc + SP0 + R() * SP1; const s = si ? 1 : -1, ta = Math.atan2(b[1] - a[1], b[0] - a[0]), na = ta + s * Math.PI / 2, ang = na + (R() < .16 ? (R() < .5 ? -1 : 1) * (.6 + R() * .3) : (R() - .5) * .9);
        const sx = b[0] + Math.cos(na) * (S.w / 2 + .002), zParam = b[1] + Math.sin(na) * (S.w / 2 + .002), ax = sx + Math.cos(ang) * .065, az = zParam + Math.sin(ang) * .065, ca = cell(ax, az);
        const bx = sx + Math.cos(ang) * .13, bz = zParam + Math.sin(ang) * .13, cb = cell(bx, bz); if ((ca !== FREE && ca !== GROVE) || dStreet(ax, az) < .055 || ((cb === FREE || cb === GROVE) && dStreet(bx, bz) < .04)) continue; const q = grow(sx, zParam, ang, .3 + R() * .45, .003);
        if (q) { const L2 = addStreet(q.pts, LANE, { lvl: S.lvl + 1, dead: !q.hit }); nl++; if (!q.hit) dead++; if (q.len > .1 && L2.lvl < 3) queue.push(L2); } } } }
  // houses: the footprint rectangle is tested against the grid; along the streets facing the street (u = facade direction), then the block interiors by the nearest street
  const lat = (h, st) => { const n = Math.max(1, Math.ceil(2 * h / st)), o = []; for (let i = 0; i <= n; i++) o.push(-h + 2 * h * i / n); return o; };
  const rectFree = (cx, cz, ux, uz, hl, hw) => { const B = lat(hw, .0024); for (const a of lat(hl, .0024)) for (const b of B) if (cell(cx + ux * a - uz * b, cz + uz * a + ux * b) !== FREE) return false; return true; };
  const put = (cx, cz, ux, uz, fr, dp, v, s, turn, fx, fz) => { const B = lat(dp / 2 + .0004, .0015); for (const a of lat(fr / 2 + .0008, .0015)) for (const b of B) paint(cx + ux * a - uz * b, cz + uz * a + ux * b, HOUSE);
    let yaw = Math.atan2(-uz, ux); if (Math.sin(yaw) * fx + Math.cos(yaw) * fz < 0) yaw += Math.PI; if (turn) yaw += Math.PI / 2; houses.push({ x: cx, z: cz, yaw, s, v, roof: R(), wall: R(), rnd: R() }); };
  const pickV = m => { const r = R(); return r < .27 ? 0 : r < .33 ? 1 : r < .47 ? 2 : r < .60 ? 3 : r < .72 ? 4 : r < .82 ? 5 : r < .89 ? 6 : r < .89 + (m ? .095 : .06) ? 7 : r < .985 ? 0 : 8; };
  for (const S of streets) for (const side of [-1, 1]) { let s = R() * .02;
    while (s < S.len - .012) { const v = pickV(S.main), sc = v === 7 ? .66 + R() * .08 : .62 + R() * .12, turn = v < 2 || v === 5 ? R() < .22 : v === 3 || v === 4 ? R() < .12 : false, F = FOOT[v], fr = (turn ? F[1] : F[0]) * sc, dp = (turn ? F[0] : F[1]) * sc;
      if (s + fr > S.len) { s += .006; continue; }
      const [px, pz, tx, tz] = at(S, s + fr / 2), ja = (R() - .5) * .09, ca = Math.cos(ja), sa = Math.sin(ja), ux = tx * ca - tz * sa, uz = tx * sa + tz * ca, nx = -tz * side, nz = tx * side, o = S.w / 2 + .0022 + dp / 2 + R() * .0015, cx = px + nx * o, cz = pz + nz * o;
      if (rectFree(cx, cz, ux, uz, fr / 2 + .0008, dp / 2 + .0004)) { put(cx, cz, ux, uz, fr, dp, v, sc, turn, -nx, -nz); s += fr + .0015 + R() * .003; } else s += .005; } }
  const nStreet = houses.length;
  for (const [s0, s1, small] of [[.58, .12, 0], [.50, .09, 1]]) { const cand = []; for (let x = -W / 2 + .02; x < W / 2 - .02; x += .008) for (let z = -D / 2 + .02; z < D / 2 - .02; z += .008) cand.push([x + (R() - .5) * .006, z + (R() - .5) * .006, R()]); cand.sort((a, b) => a[2] - b[2]);
    for (const [x, z] of cand) { if (houses.length >= CAP) break; if (cell(x, z) !== FREE) continue; let d = 1e9, p = spts[0]; for (const q of spts) { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < d) { d = e; p = q; } }
      const r = R(), v = small ? (r < .45 ? 5 : r < .8 ? 0 : 2) : r < .34 ? 0 : r < .52 ? 2 : r < .68 ? 3 : r < .8 ? 4 : r < .93 ? 5 : 6, sc = s0 + R() * s1, turn = v !== 2 && v !== 6 && R() < .35, F = FOOT[v], fr = (turn ? F[1] : F[0]) * sc, dp = (turn ? F[0] : F[1]) * sc, ja = (R() - .5) * .16, ca = Math.cos(ja), sa = Math.sin(ja), ux = p[2] * ca - p[3] * sa, uz = p[2] * sa + p[3] * ca;
      if (rectFree(x, z, ux, uz, fr / 2 + .0008, dp / 2 + .0004)) put(x, z, ux, uz, fr, dp, v, sc, turn, p[0] - x, p[1] - z); } }
  // trees: groves (with little fences and wells), groups on the banks, back corners of temple yards, the square, a few trees in yards; a shrine in a yard where there is room
  for (const q of groves) { const n = 5 + Math.floor(R() * 4), well = R() < .5; if (well) wells.push({ x: q[0], z: q[1] });
    for (let k = 0, t = 0; k < n && t < 80; t++) { const a = R() * 6.283, r = Math.sqrt(R()) * (q[2] - .008), x = q[0] + Math.cos(a) * r, z = q[1] + Math.sin(a) * r; if (cell(x, z) !== GROVE || (well && r < .016) || trees.some(o => Math.hypot(o.x - x, o.z - z) < .014)) continue; trees.push({ x, z, s: .8 + R() * .8 }); k++; }
    for (let k = 0; k < 4; k++) { const a = R() * 6.283, x = q[0] + Math.cos(a) * (q[2] + .003), z = q[1] + Math.sin(a) * (q[2] + .003), c = cell(x, z); if (c === STREET || c === 255) continue; fences.push({ x, z, len: .03 + R() * .02, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)) }); } }
  for (let zz = -D / 2 + .08; zz < D / 2 - .05; zz += .2 + R() * .12) for (const s of [-1, 1]) { if (R() < .3) continue; const n = 2 + Math.floor(R() * 2);
    for (let k = 0; k < n; k++) { const z2 = zz + (k - (n - 1) / 2) * .022 + (R() - .5) * .008, x2 = riverX(z2) + s * (riverHW(z2) + .016 + R() * .008) * 1.08; if (cell(x2, z2) !== RIVER || bridges.some(b => Math.abs(b.z - z2) < .034)) continue; trees.push({ x: x2, z: z2, s: .75 + R() * .5 }); } }
  for (const t of temples) { const rot = t.k % 2 === 1, hwI = t.w / 2 - .012, hdI = t.d / 2 - .012, hallX = rot ? .072 : .098;
    for (const sx of [-1, 1]) { const n = 2 + Math.floor(R() * 2); for (let k = 0; k < n; k++) trees.push(rot ? { x: t.x + sx * (hwI - .016), z: t.z - hdI + .016 + k * .026, s: 1.1 + R() * .6 } : { x: t.x + sx * (hwI - .016 - k * .026), z: t.z - hdI + .016, s: 1.1 + R() * .6 }); }
    if (hwI - hallX - .003 >= .04) houses.push({ x: t.x + hallX + .003 + .0215, z: t.z + hdI - .03, yaw: 0, s: .78, v: 8, roof: R(), wall: R(), rnd: R() }); }
  { const q = squares[0]; trees.push({ x: q.x0 + .012, z: q.z1 - .012, s: .9 }, { x: q.x1 - .012, z: q.z0 + .012, s: 1 }); wells.push({ x: (q.x0 + q.x1) / 2, z: q.z0 + .022 }); }
  for (let t = 0, k = 0; t < 600 && k < 12; t++) { const x = (R() - .5) * (W - .08), z = (R() - .5) * (D - .08); let okc = true; for (const [a, b] of [[0, 0], [.01, 0], [-.01, 0], [0, .01], [0, -.01]]) if (cell(x + a, z + b) !== FREE) okc = false; if (!okc) continue; trees.push({ x, z, s: .55 + R() * .25 }); rectP(x - .01, x + .01, z - .01, z + .01, HOUSE, FREE); k++; }
  return { streets, squares, houses, trees, temples, bridges, wells, fences, groves, nStreet, nLanes: nl, dead };
}

// ── textures: wall of wood and paper, rows of shingles, painted ground with the river ───
const wallTex = () => canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#c9aa7c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbf7ec'; for (let k = 0; k < 4; k++) g.fillRect(k * 32 + 4, 8, 24, 34);
  g.strokeStyle = 'rgba(120,90,60,.55)'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(k * 32 + 4 + i * 8, 8); g.lineTo(k * 32 + 4 + i * 8, 42); g.stroke(); } for (let j = 1; j < 3; j++) { g.beginPath(); g.moveTo(k * 32 + 4, 8 + j * 11.3); g.lineTo(k * 32 + 28, 8 + j * 11.3); g.stroke(); } }
  g.fillStyle = '#8a6a48'; g.fillRect(0, 0, w, 6); for (let k = 0; k < 4; k++) g.fillRect(k * 32 - 2, 0, 4, h); g.fillRect(w - 2, 0, 2, h);
  g.fillStyle = '#a9895f'; g.fillRect(0, 44, w, 20); g.strokeStyle = 'rgba(70,50,30,.5)'; for (let x = 4; x < w; x += 8) { g.beginPath(); g.moveTo(x, 44); g.lineTo(x, h); g.stroke(); } }, { repeat: true });
const roofTex = () => canvasTex(64, 64, (g, w) => { const R = rng(5); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const k = Math.round(205 + R() * 45), x = c * 16 + (r % 2) * 8; g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(x, r * 16, 16, 16); g.fillRect(x - 64, r * 16, 16, 16); }
  for (let r = 0; r < 4; r++) { const gr = g.createLinearGradient(0, r * 16, 0, r * 16 + 16); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = gr; g.fillRect(0, r * 16, w, 16);
    g.fillStyle = 'rgba(0,0,0,.3)'; for (let c = 0; c < 4; c++) g.fillRect((c * 16 + (r % 2) * 8) % 64, r * 16, 1.2, 16); } }, { repeat: true });
function groundTex(P) { const S = 2048, sx = S / W, zParam = S / D;
  return canvasTex(S, S, g => { const R = rng(91); g.fillStyle = '#c8bca0'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 280; i++) { g.fillStyle = ['rgba(188,174,142,.35)', 'rgba(209,198,172,.35)', 'rgba(196,186,160,.3)'][i % 3]; g.beginPath(); g.ellipse(R() * S, R() * S, 40 + R() * 110, 30 + R() * 90, R() * 3, 0, 7); g.fill(); }
    g.save(); g.setTransform(sx, 0, 0, zParam, W / 2 * sx, D / 2 * zParam); g.lineCap = g.lineJoin = 'round';
    for (const q of P.groves) { g.fillStyle = 'rgba(132,152,98,.42)'; g.beginPath(); g.arc(q[0], q[1], q[2] * 1.12, 0, 7); g.fill(); }
    const line = (S2, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); S2.pts.forEach((p, i) => { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); };
    for (const S2 of P.streets) if (!S2.bank) line(S2, S2.w + .005, 'rgba(118,96,60,.4)'); for (const q of P.squares) { g.fillStyle = 'rgba(118,96,60,.4)'; g.fillRect(q.x0 - .0025, q.z0 - .0025, q.x1 - q.x0 + .005, q.z1 - q.z0 + .005); }
    for (const S2 of P.streets) if (!S2.bank) line(S2, S2.w, S2.main ? '#dfd6c1' : '#d9cfb9'); for (const q of P.squares) { g.fillStyle = '#ded6c4'; g.fillRect(q.x0, q.z0, q.x1 - q.x0, q.z1 - q.z0); }
    for (const t of P.temples) { g.fillStyle = '#d6d0c2'; g.beginPath(); g.roundRect(t.x - t.w / 2 + .006, t.z - t.d / 2 + .006, t.w - .012, t.d - .012, .004); g.fill(); g.strokeStyle = 'rgba(110,100,80,.4)'; g.lineWidth = .0016; g.stroke(); g.fillStyle = '#c2b8a0'; g.fillRect(t.x - .011, t.z, .022, t.d / 2 - .006); }
    for (const t of P.trees) { g.fillStyle = `rgba(${Math.round(110 + R() * 30)},${Math.round(140 + R() * 25)},${Math.round(80 + R() * 20)},.5)`; g.beginPath(); g.arc(t.x, t.z, .012 * t.s, 0, 7); g.fill(); }
    const path = () => { g.beginPath(); for (let z = -D / 2 - .02; z <= D / 2 + .021; z += .01) g.lineTo(riverX(z) - riverHW(z), z); for (let z = D / 2 + .02; z >= -D / 2 - .021; z -= .01) g.lineTo(riverX(z) + riverHW(z), z); g.closePath(); };
    path(); g.strokeStyle = '#bdb08e'; g.lineWidth = .024; g.stroke(); g.strokeStyle = '#8f8164'; g.lineWidth = .007; g.stroke(); g.fillStyle = '#5b8fc9'; g.fill();
    g.save(); path(); g.clip(); g.strokeStyle = 'rgba(165,208,242,.75)'; g.lineWidth = .0024;
    for (let i = 0; i < 260; i++) { const z = -D / 2 + R() * D, o = (R() - .5) * 1.7 * riverHW(z), l = .012 + R() * .03; g.beginPath(); g.moveTo(riverX(z) + o, z); g.lineTo(riverX(z + l) + o, z + l); g.stroke(); }
    g.strokeStyle = 'rgba(40,70,120,.35)'; g.lineWidth = .008; path(); g.stroke(); g.restore(); g.restore();
    for (let i = 0; i < 9000; i++) { g.fillStyle = R() < .5 ? 'rgba(255,245,225,.07)' : 'rgba(70,50,30,.06)'; g.fillRect(R() * S, R() * S, 2 + R() * 4, 2 + R() * 4); } });
}

// ── house geometry ────────────────────────────────────────────────────
function wallsBox(G, x0, x1, z0, z1, y0, y1, sh = .026, c = WH, M = I4) {   // 4 walls, uv: u along the wall, v = height / storey
  const q = (a, b, n) => G.poly(M, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], c, [[0, y0 / sh], [n * UW, y0 / sh], [n * UW, y1 / sh], [0, y1 / sh]], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  q([x0, z1], [x1, z1], x1 - x0); q([x1, z1], [x1, z0], z1 - z0); q([x1, z0], [x0, z0], x1 - x0); q([x0, z0], [x0, z1], z1 - z0);
}
function gable(GWl, GR, w, d, y0, rise, ov, c = WH, M = I4) {   // gable roof, ridge along X; the gables go into the walls
  const hx = w / 2 + ov, k = rise / (d / 2), hz = d / 2 + ov, ye = y0 - ov * k, yr = y0 + rise, sl = Math.hypot(hz, yr - ye), O = [0, y0 - .01, 0], dk = mul(c, .55);
  for (const s of [1, -1]) {
    GR.poly(M, [[-hx, yr, 0], [hx, yr, 0], [hx, ye, s * hz], [-hx, ye, s * hz]], c, [[0, sl * VR], [2 * hx * UR, sl * VR], [2 * hx * UR, 0], [0, 0]], O);
    GR.poly(M, [[-hx, ye, s * hz], [hx, ye, s * hz], [hx, ye - .003, s * hz], [-hx, ye - .003, s * hz]], dk, null, [0, ye, 0]);
    GWl.poly(M, [[s * w / 2, y0, -d / 2], [s * w / 2, y0, d / 2], [s * w / 2, yr, 0]], [.86, .86, .86], [[0, 1.02], [d * UW, 1.02], [d * UW / 2, 1.02 + rise / .026 * .26]], [0, y0, 0]);
    for (const t of [1, -1]) GR.poly(M, [[s * hx, yr, 0], [s * hx, ye, t * hz], [s * hx, ye - .003, t * hz], [s * hx, yr - .003, 0]], dk, null, [0, yr - .001, 0]);
  }
  GR.box(M.clone().multiply(TM(0, yr + .0008, 0)), 2 * hx + .002, .0032, .006, mul(c, .8), { b: 0 });
}
function hip(GR, w, d, y0, rise, ov, rl, c = WH, cv = 1, fl = 0, n = 1, M = I4) {   // hip roof; cv > 1 = curved faces, fl = raised corners (temples)
  const hx = w / 2 + ov, hz = d / 2 + ov, ye = y0 - ov * rise / (d / 2) * .6, yr = y0 + rise, O = [0, y0 - .02, 0], m = cv === 1 && !fl ? 1 : 4, slF = Math.hypot(hz, yr - ye), slS = Math.hypot(hx - rl / 2, yr - ye);
  const Y = (t, u) => ye + (yr - ye) * Math.pow(t, cv) + fl * (1 - t) * (1 - t) * u * u;
  for (const s of [1, -1]) for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) { const t0 = a / n, t1 = (a + 1) / n, u0 = -1 + 2 * b / m, u1 = -1 + 2 * (b + 1) / m;
    const F = (t, u) => [lerp(u * hx, u * rl / 2, t), Y(t, u), s * lerp(hz, 0, t)], S = (t, u) => [s * lerp(hx, rl / 2, t), Y(t, u), lerp(u * hz, 0, t)];
    GR.poly(M, [F(t0, u0), F(t0, u1), F(t1, u1), F(t1, u0)], c, [[u0 * hx * UR, t0 * slF * VR], [u1 * hx * UR, t0 * slF * VR], [u1 * hx * UR, t1 * slF * VR], [u0 * hx * UR, t1 * slF * VR]], O);
    GR.poly(M, [S(t0, u0), S(t0, u1), S(t1, u1), S(t1, u0)], c, [[u0 * hz * UR, t0 * slS * VR], [u1 * hz * UR, t0 * slS * VR], [u1 * hz * UR, t1 * slS * VR], [u0 * hz * UR, t1 * slS * VR]], O); }
  GR.box(M.clone().multiply(TM(0, yr + .0008, 0)), rl + .004, .0034, .007, mul(c, .8), { b: 0 });
}
function variants() {   // 9 variants: { walls, roof (BufferGeometry), top = highest roof point, w, d, y0, rise, ov, hip, zc }
  const V = [], mk = f => { const a = new Geo(), r = new Geo(), info = f(a, r), roof = r.build(); V.push({ walls: a.build(), roof, top: roof.boundingBox.max.y, zc: 0, hip: 0, ...info }); };
  mk((a, r) => { wallsBox(a, -.031, .031, -.023, .023, 0, .026); gable(a, r, .062, .046, .026, .020, .007); return { w: .062, d: .046, y0: .026, rise: .020, ov: .007 }; });
  mk((a, r) => { wallsBox(a, -.038, .038, -.021, .021, 0, .025); gable(a, r, .076, .042, .025, .018, .007); return { w: .076, d: .042, y0: .025, rise: .018, ov: .007 }; });
  mk((a, r) => { wallsBox(a, -.030, .030, -.026, .026, 0, .027); hip(r, .060, .052, .027, .019, .007, .022); return { w: .060, d: .052, y0: .027, rise: .019, ov: .007, hip: 1 }; });
  mk((a, r) => { const Mo = TM(0, 0, -.008); wallsBox(a, -.029, .029, -.020, .020, 0, .026, .026, WH, Mo); gable(a, r, .058, .040, .026, .019, .007, WH, Mo); wallsBox(a, -.004, .026, .012, .030, 0, .019);
    r.poly(I4, [[-.009, .0275, .011], [.031, .0275, .011], [.031, .015, .036], [-.009, .015, .036]], WH, [[0, .028 * VR], [.04 * UR, .028 * VR], [.04 * UR, 0], [0, 0]], [.01, 0, .02]); return { w: .058, d: .040, y0: .026, rise: .019, ov: .007, zc: -.008 }; });
  mk((a, r) => { wallsBox(a, -.028, .028, -.023, .023, 0, .046, .023);
    for (const s of [1, -1]) { r.poly(I4, [[-.031, .027, s * .023], [.031, .027, s * .023], [.035, .021, s * .032], [-.035, .021, s * .032]], WH, [[0, .012 * VR], [.066 * UR, .012 * VR], [.066 * UR, 0], [0, 0]], [0, .01, 0]);
      r.poly(I4, [[s * .028, .027, -.026], [s * .028, .027, .026], [s * .037, .021, .032], [s * .037, .021, -.032]], WH, [[0, .012 * VR], [.06 * UR, .012 * VR], [.06 * UR, 0], [0, 0]], [0, .01, 0]); }
    gable(a, r, .056, .046, .046, .018, .007); return { w: .056, d: .046, y0: .046, rise: .018, ov: .007 }; });
  mk((a, r) => { wallsBox(a, -.022, .022, -.020, .020, 0, .034, .034); gable(a, r, .044, .040, .034, .020, .006); return { w: .044, d: .040, y0: .034, rise: .020, ov: .006 }; });
  mk((a, r) => { wallsBox(a, -.026, .026, -.024, .024, 0, .024); hip(r, .052, .048, .024, .012, .007, .030); wallsBox(a, -.017, .017, -.015, .015, .028, .050, .022); hip(r, .034, .030, .050, .018, .007, .010); return { w: .034, d: .030, y0: .050, rise: .018, ov: .007, hip: 1 }; });   // 6: two-tier roof
  mk((a, r) => { const w = .150, d = .044, y0 = .025, rise = .017, ov = .007, hz = d / 2 + ov, ye = y0 - ov * rise / (d / 2), yr = y0 + rise, ang = Math.atan2(yr - ye, hz), sl = Math.hypot(hz, yr - ye);   // 7: long row house across two plots
    wallsBox(a, -w / 2, w / 2, -d / 2, d / 2, 0, y0); gable(a, r, w, d, y0, rise, ov); for (const x of [-.026, .026]) for (const s of [1, -1]) r.box(TM(x, (yr + ye) / 2 + .0022, s * hz / 2, 0, s * ang), .0028, .0044, sl, [1.25, 1.25, 1.25], { b: 0 });
    wallsBox(a, -.058, .026, d / 2, .031, 0, .014); r.poly(I4, [[-.062, .0225, d / 2 - .001], [.030, .0225, d / 2 - .001], [.030, .013, .035], [-.062, .013, .035]], WH, [[0, .016 * VR], [.092 * UR, .016 * VR], [.092 * UR, 0], [0, 0]], [0, 0, .02]); return { w, d, y0, rise, ov }; });
  mk((a, r) => { wallsBox(a, -.019, .019, -.019, .019, 0, .004, .026); wallsBox(a, -.014, .014, -.014, .014, .004, .026, .022); hip(r, .028, .028, .026, .022, .011, 0, WH, 1.7, .005, 3); return { w: .028, d: .028, y0: .026, rise: .022, ov: .011, hip: 1 }; });   // 8: shrine
  return V;
}
function batGeo() { const G = new Geo(), dk = lin('#3d323b'), dk2 = lin('#2b222a'), wh = [.95, .95, .92], bk = [.02, .02, .03]; G.ball(I4, .009, dk, 9, 6);
  for (const s of [-1, 1]) { G.lathe(TM(s * .0052, .0055, 0, 0, 0, -s * .38), [[.0036, 0], [0, .0095]], 5, dk2, { cap: false }); G.ball(TM(s * .0036, .0012, .0072), .0031, wh, 7, 4); G.ball(TM(s * .0036, .001, .0096), .0015, bk, 6, 3); }
  return G.build(); }
function clockGeo() { const G = new Geo(), red = lin('#c8322a'), wh = [.93, .92, .88], br = lin('#d9b24a'), bk = [.03, .03, .03];
  G.lathe(TM(0, .0145, 0, 0, Math.PI / 2), [[.011, -.005], [.011, .0045], [.0096, .0053]], 14, k => k < 2 ? red : wh);
  G.box(TM(0, .0165, .0058, 0, 0, .5), .0012, .0062, .0005, bk, { b: 0 }); G.box(TM(.0016, .0138, .0058, 0, 0, -1.2), .0012, .0046, .0005, bk, { b: 0 });
  for (const s of [-1, 1]) { G.ball(TM(s * .0068, .0268, 0), .0046, br, 8, 4); G.rod([s * .005, .005, 0], [s * .0085, 0, 0], .0011, bk, 5); }
  G.ball(TM(0, .0285, 0), .0018, bk, 6, 3); for (let i = 0; i < G.nv; i++) G.u[i * 2] = 0;
  for (const s of [-1, 1]) for (const a of [.35, .8, 1.25]) G.box(TM(s * Math.cos(a) * .0215, .027 + Math.sin(a) * .0215, 0, 0, 0, s * a), .0075, .0014, .0012, [1.3, 1.1, .5], { b: 0, flag: 1 });
  return G.build(); }
function treeGeo() { const G = new Geo(); G.cyl(I4, .0018, .013, 5, [.42, .3, .22], { cap: false }); G.ball(TM(0, .021, 0), .012, k => mul(WH, .72 + k * .06), 7, 5); G.ball(TM(.004, .032, .002), .008, k => mul(WH, .85 + k * .05), 6, 4); return G.build(); }

// ── build: a group with its origin on the board top (y = yTop in room coordinates) ──
export function buildCity(ctx, K, parent, yTop, glow = GLOW) {
  const P = planCity(), { patch, std, mesh } = K, g = new THREE.Group(); g.position.set(CITY.x, yTop, CITY.z); g.name = 'cityModel'; parent.add(g);
  const cm = (o, kind = 'city') => { const m = patch(std(o), kind); m.shadowSide = THREE.DoubleSide; return m; };
  const mWall = cm({ map: wallTex(), roughness: .9 }, 'cityWall'), mRoof = cm({ map: roofTex(), roughness: .8 }), mMat = cm({ roughness: .88 }), mGround = cm({ map: groundTex(P), roughness: .92 }), mLamp = cm({ roughness: .8 }, 'cityLamp'), mBat = cm({ roughness: .9 }, 'bat'), mClock = cm({ roughness: .6 }, 'clock');
  const GB = new Geo(), GG = new Geo(), GWm = new Geo(), GRm = new Geo(), fr = lin('#4c3323'); let maxY = 0; const up = y => { if (y > maxY) maxY = y; };
  GB.box(TM(0, -.017, 0), W + .05, .034, D + .05, lin('#b89466'), { b: .004 });
  for (const s of [-1, 1]) { GB.box(TM(s * (W / 2 + .034), -.012, 0), .022, .05, D + .09, fr, { b: .005 }); GB.box(TM(0, -.012, s * (D / 2 + .034)), W + .09, .05, .022, fr, { b: .005 }); }
  GG.poly(I4, [[-W / 2, .0006, -D / 2], [-W / 2, .0006, D / 2], [W / 2, .0006, D / 2], [W / 2, .0006, -D / 2]], WH, [[0, 1], [0, 0], [1, 0], [1, 1]]);

  const V = variants(), per = V.map(() => []), col = new THREE.Color(), bats = [], clocks = [], lamps = [], cam = [.75, .66];   // side of the house the bat peeks out of: toward the cameras (+X and +Z)
  const ROOFS = ['#5c4536', '#6b5140', '#4b392d', '#75584a', '#6e7379', '#5a5f66', '#7c8187', '#4e5359', '#67716b'].map(lin), WALLS = ['#e6cfa6', '#d9be92', '#eedcba', '#cfb388', '#f1ead8'].map(lin);
  const wave = (x, z, r) => clamp(((x * SWEEP.dx + z * SWEEP.dz) / SWEEP.len + 1) / 2 * .9 + r * .09, 0, .995);
  const addon = (hh, v) => { const c = Math.cos(hh.yaw), s = Math.sin(hh.yaw), wdir = (lx, lz) => [lx * c + lz * s, -lx * s + lz * c]; let best = null, bd = -9;
    for (const [lx, lz] of (v.hip ? [[0, 1], [0, -1], [1, 0], [-1, 0]] : [[1, 0], [-1, 0]])) { const d = wdir(lx, lz), q = d[0] * cam[0] + d[1] * cam[1]; if (q > bd) { bd = q; best = [lx, lz, d]; } }
    const [lx, lz, d] = best, lp = !v.hip ? [lx * (v.w / 2 + .004), v.y0 + v.rise * .5, v.zc] : lx !== 0 ? [lx * (v.w / 2 + v.ov + .006), v.y0 - .003, v.zc] : [0, v.y0 - .003, v.zc + lz * (v.d / 2 + v.ov + .006)];
    const o = wdir(lp[0] * hh.s, lp[2] * hh.s), ro = wdir(0, v.zc * hh.s), cs = Math.min(.65 * (.8 + hh.wall * .2) * (.55 + .45 * hh.s), .45 * (Math.min(v.w, v.d) + 2 * v.ov) * hh.s / .022), cy = (v.y0 + v.rise) * hh.s + .001;
    bats.push({ x: hh.x + o[0], y: lp[1] * hh.s, z: hh.z + o[1], yaw: Math.atan2(d[0], d[1]), s: .75 * (1.1 + hh.rnd * .4) * (.45 + .55 * hh.s), d: wave(hh.x, hh.z, hh.rnd) });
    clocks.push({ x: hh.x + ro[0], y: cy, z: hh.z + ro[1], yaw: .85 + (hh.rnd - .5) * .5, s: cs, d: hh.rnd * 6.283 }); up(v.top * hh.s); up(cy + CLK * cs);
    if (hh.roof > .45) lamps.push({ x: hh.x + o[0] - d[1] * .017 * hh.s, y: .013 * hh.s, z: hh.z + o[1] + d[0] * .017 * hh.s }); };
  P.houses.forEach(hh => per[hh.v].push(hh));
  V.forEach((v, k) => { const n = per[k].length; if (!n) return; const a = new THREE.InstancedMesh(v.walls, mWall, n), b = new THREE.InstancedMesh(v.roof, mRoof, n), sp = k === 5 || k === 8;
    per[k].forEach((hh, i) => { const m = TM(hh.x, 0, hh.z, hh.yaw, 0, 0, hh.s), wc = k === 5 ? WALLS[4] : WALLS[Math.floor(hh.wall * 4)], rc = ROOFS[sp ? 4 + Math.floor(hh.roof * 5) : Math.floor(hh.roof * 9)];
      a.setMatrixAt(i, m); b.setMatrixAt(i, m); a.setColorAt(i, col.setRGB(wc[0], wc[1], wc[2])); b.setColorAt(i, col.setRGB(rc[0], rc[1], rc[2])); addon(hh, v); });
    for (const im of [a, b]) { im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; g.add(im); } });
  // temples in walled yards: plinth, walls, curved hip roof (odd ones turned, even ones two-storey), wall with a little roof, gate
  P.temples.forEach(t => { const k = t.k, rot = k % 2 === 1, A = TM(t.x, 0, t.z, rot ? Math.PI / 2 : 0), hw = .078, hd = .052, rc = lin(['#56615f', '#4d5258', '#5f5648', '#4a5560'][k % 4]), wc = lin('#e9e2d2'), cc = lin('#4a4d50'), pw = t.w / 2 - .012, pd = t.d / 2 - .012;
    GB.box(A.clone().multiply(TM(0, .003, 0)), .19, .006, .14, lin('#a8a297'), { b: .001 }); wallsBox(GWm, -hw, hw, -hd, hd, .006, .040, .034, WH, A); hip(GRm, 2 * hw, 2 * hd, .040, .040, .020, 2 * hw * .5, rc, 1.7, .010, 4, A);
    if (!rot) { wallsBox(GWm, -hw * .5, hw * .5, -hd * .5, hd * .5, .058, .074, .034, WH, A); hip(GRm, hw, hd, .074, .026, .014, hw * .45, rc, 1.6, .006, 4, A); }
    const seg = (x, z, lx, lz) => { GB.box(TM(x, .006, z), lx, .012, lz, wc, { b: 0 }); GB.box(TM(x, .0128, z), lx + .003, .0018, lz + .003, cc, { b: 0 }); };
    for (const s of [-1, 1]) { seg(t.x + s * pw, t.z, .004, 2 * pd); seg(t.x + s * (pw / 2 + .011), t.z + pd, pw - .022, .004); GB.box(TM(t.x + s * .011, .009, t.z + pd), .003, .018, .003, fr, { b: 0 }); } seg(t.x, t.z - pd, 2 * pw, .004);
    gable(GWm, GRm, .026, .008, .018, .005, .004, rc, TM(t.x, 0, t.z + pd));
    const cy = (rot ? .08 : .1) + .001; clocks.push({ x: t.x, y: cy, z: t.z, yaw: .85, s: 1.15, d: k }); up(cy + CLK * 1.15);
    bats.push({ x: t.x, y: .036, z: t.z + (rot ? hw : hd) + .024, yaw: 0, s: 1.0, d: wave(t.x, t.z, .5) }); });
  for (const b of P.bridges) { const n = 7, Lb = b.len, wc = lin('#a07c54'), rcol = lin('#7c4a38'), y = u => .0025 + .009 * (1 - (2 * u - 1) ** 2), hr = b.wd / 2 - .0008;
    for (let k = 0; k < n; k++) { const u0 = k / n, u1 = (k + 1) / n, um = (u0 + u1) / 2, ang = Math.atan2(y(u1) - y(u0), Lb / n), x = b.x - Lb / 2 + um * Lb;
      GB.box(TM(x, y(um), b.z, 0, 0, ang), Lb / n + .002, .0022, b.wd, wc, { b: 0 });
      for (const s of [-1, 1]) { GB.box(TM(x, y(um) + .0065, b.z + s * hr, 0, 0, ang), Lb / n + .002, .0014, .0014, rcol, { b: 0 }); GB.box(TM(b.x - Lb / 2 + u0 * Lb, y(u0) + .0035, b.z + s * hr), .0016, .007, .0016, rcol, { b: 0 }); } } }
  for (const f of P.fences) { const A = TM(f.x, 0, f.z, f.yaw || 0), n = Math.max(2, Math.round(f.len / .014)); GB.box(A.clone().multiply(TM(0, .0062, 0)), f.len, .0012, .0012, fr, { b: 0 }); GB.box(A.clone().multiply(TM(0, .0034, 0)), f.len, .001, .001, fr, { b: 0 }); for (let k = 0; k <= n; k++) GB.box(A.clone().multiply(TM(-f.len / 2 + k * f.len / n, .004, 0)), .0014, .008, .0014, fr, { b: 0 }); }
  const base = mesh(g, GB, mMat, true, 'cityBase'), troof = mesh(g, GRm, mRoof, true, 'templeRoofs'); mesh(g, GG, mGround, false, 'cityGround'); mesh(g, GWm, mWall, true, 'templeWalls'); up(base.geometry.boundingBox.max.y); up(troof.geometry.boundingBox.max.y);
  // small trees, wells, lanterns, bats, alarm clocks
  const inst = (geo, mat, arr, mf, dAttr, cast = false) => { const im = new THREE.InstancedMesh(geo, mat, arr.length); arr.forEach((o, i) => im.setMatrixAt(i, mf(o, i)));
    if (dAttr) geo.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(arr.map(o => o.d)), 1)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = false; g.add(im); return im; };
  const TREES = ['#5f8a4a', '#6f9a52', '#4f7a48', '#7fa45a', '#8a9a4a', '#56804e'].map(lin), tg = treeGeo(), tim = inst(tg, mMat, P.trees, t => TM(t.x, 0, t.z, t.s * 7, 0, 0, t.s), false, true);
  P.trees.forEach((t, i) => { const c = TREES[i % TREES.length]; tim.setColorAt(i, col.setRGB(c[0], c[1], c[2])); up(tg.boundingBox.max.y * t.s); }); tim.instanceColor.needsUpdate = true;
  const wg = new Geo(), st = [.62, .61, .58]; wg.lathe(I4, [[.0075, 0], [.0075, .007], [.0052, .007], [.0052, .001]], 10, st); wg.lathe(I4, [[.0052, .003], [0, .003]], 10, [.1, .16, .26], { cap: false });
  for (const s of [-1, 1]) wg.box(TM(s * .0066, .0105, 0), .0013, .014, .0013, fr, { b: 0 }); wg.box(TM(0, .0172, 0), .016, .0013, .0013, fr, { b: 0 }); inst(wg.build(), mMat, P.wells, o => TM(o.x, 0, o.z, o.x * 37), false, true);
  const lg = new Geo(); lg.ball(I4, .004, lin('#f3e3b8'), 6, 4); inst(lg.build(), mLamp, lamps, o => TM(o.x, o.y, o.z));
  inst(batGeo(), mBat, bats, o => TM(o.x, o.y, o.z, o.yaw, 0, 0, o.s), true); inst(clockGeo(), mClock, clocks, o => TM(o.x, o.y, o.z, o.yaw, -.5, 0, o.s), true);
  // soft red glow at every clock (additive, only during the alarm): keeps the "red wave" readable in a wide shot even with small clocks; strength = buildCity glow argument (default 0 = off)
  const RM = { x: K.org[0], z: K.org[2] }, fx = v => v.toFixed(4), gq = new THREE.PlaneGeometry(1, 1); gq.rotateX(-Math.PI / 2);
  const glowM = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: { uAlarm: K.CU.uAlarm, uTime: ctx.U.time, uGain: { value: glow } }, depthWrite: false,
    vertexShader: `varying vec2 vU; varying float vC; void main(){ vU = uv; vec4 w = modelMatrix * instanceMatrix * vec4( position, 1. ), o = modelMatrix * instanceMatrix * vec4( 0., 0., 0., 1. ); vC = dot( o.xz - vec2( ${fx(RM.x + CITY.x)}, ${fx(RM.z + CITY.z)} ), vec2( ${fx(SWEEP.dx)}, ${fx(SWEEP.dz)} ) ) / ${fx(SWEEP.len)}; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: 'uniform float uAlarm, uTime, uGain; varying vec2 vU; varying float vC; void main(){ float a = smoothstep( 1., 0., length( vU - .5 ) * 2. ); gl_FragColor = vec4( vec3( 1.6, .17, .1 ), a * a * smoothstep( .2, .5, uAlarm ) * ( .55 + .45 * sin( vC * 7. - uTime * 10. ) ) * uGain ); }' }));
  glowM.blendDst = THREE.OneFactor; if (glowM.uniforms.uGain.value > 0) inst(gq, glowM, clocks, o => TM(o.x, o.y + .012 * o.s, o.z, 0, 0, 0, .034 + .022 * o.s)).renderOrder = 4;
  return { group: g, plan: P, counts: { lanes: P.streets.length - 2, deadEnds: P.dead, squares: P.squares.length, streetHouses: P.nStreet, houses: P.houses.length, temples: P.temples.length, trees: P.trees.length, bridges: P.bridges.length, bats: bats.length, clocks: clocks.length, lamps: lamps.length, wells: P.wells.length, fences: P.fences.length, maxY: +maxY.toFixed(4) } };
}