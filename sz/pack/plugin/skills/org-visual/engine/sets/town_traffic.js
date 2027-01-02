// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/town_traffic.js: traffic of the town crossroads as a PURE FUNCTION OF TIME (cars, bicycles, pedestrians), for sets/town_square_demo.js / town_crossing.js. Layout from ./town_kit.js.
// Schedule: on the first call for a world a deterministic simulation runs once (step 0.1 s from −70 s to 200 s): car following (IDM), signals, conflict zones between paths
//   with priority by arrival time (the ring and pedestrians get a bonus). It records s(t) of every trip; afterwards it is only read with interpolation, so a render may jump in time.
// Paths = sampled curves (lane → cubic Bezier → exit lane); vehicles turn ONLY along them. An exit continues along its arm and vanishes beyond |axis| 70 (path end at 74).
//
// build(ctx, { VH = 'props/road_vehicles', cast = null, n = 44, nb, np, rate = 1 }) → api
//   VH = the vehicles module of group A (or its path) with car(ctx, kind, { color, parent }) and bike(ctx, kind, { parent, color }) (dims, anchors, set as in that module).
//   cast = an optional character module with make(name, { ppm, scale, seed, pose, on }) (drivers 'driverW' / 'driverM' in the windows, 'cyclist' on bicycles, walkers 'granny', 'kid',
//     'mayor'); without it there are no drivers and no pedestrians, and bicycles only ride when nb is given. n = cars, nb = bicycles, np = pedestrians, rate = arrival density factor.
//   api.pre(t, { stop, go, curb, avoid }) → { lamp(arm, kind) → 'red'|'amber'|'green'|'off', walk(arm) → bool }   the BEFORE world
//       phases: N–S green 0–7.5 s, amber 1.5 s, E–W green 10–17.5 s, amber 1.5 s (cycle 20 s); at red a queue before the stop line (gap 1.6 m);
//       stop = from this time everything before the stop lines brakes smoothly and stays (green → amber → red, no new cars, those inside the crossroads drive away),
//       go = from this time the queued cars drive along a curve into the ring of the AFTER world (no signals) and the AFTER world runs on (new cars from the arms), curb = 0–1 sidewalk drop,
//       avoid = { key, list: [{ at(t) → { x, z, yaw }, L, W, t0, t1 }] } vehicles of the film (a story car, a crash): traffic brakes before them (key = cache key).
//   api.post(t, { avoid }) the AFTER world: the ring R_RING counter-clockwise seen from above (+X → −Z), 4.6 m/s, bicycles on a ring R 14 and short cuts across the corners, pedestrians slowly across.
//   api.reserve(kind) → a car from the pool (the film drives it; .driver = its character), api.cars, api.bikes (.rider), api.peds, api.hideAll() (= api.hide())
//   AFTER: at most RING_CAP cars in the ring, the others wait at |axis| about 16 (the ring never locks); the bus does not start by itself (it would overhang the island), take it with reserve('bus').
//   api.ringExit({ t0, v, thFrom, arm, R }) or ringExit(t0, v, thFrom, arm, R = R_RING) → f(t) → { x, z, yaw, s, done }: ring (angle th: x = R cos th, z = −R sin th) → curve → exit into an arm
//   api.path = { ringExit, ringPos(th, R), entryTh(arm), exitTh(arm), PHI }, api.lampAt(t, arm, { stop, go }), api.check(world, opts, t0, t1) = overlap check (debugging)
// Characters: drivers in the windows (card.win cut), cyclists 'ride' on the pedal anchor, pedestrians 'walk' / 'stand'. Their facing (flip) by the driving direction is applied by
//   a wrapper of cast.update after the camera is set. Coordinates are those of the crossroads (origin at its centre): put api.group under the same parent as the crossroads.
// Light: town_mid (before) / town_gold (after). Example: const TR = await build(ctx, { VH: 'props/road_vehicles' }); per frame: const r = TR.pre(t); signal.set({ lamp: r.lamp('E') });
import * as THREE from 'three';
import * as TK from './town_kit.js';
import { rng } from '../core/util.js';
const L = { LANE: TK.LANE, BIKE: TK.BIKE, R_RING: TK.R_RING, CURB: TK.CURB, PAL: TK.TOWN_PAL };

const TAU = Math.PI * 2, DS = .25, DT = .1, T_A = -70, T_B = 200, H_YIELD = 4.5;
const ARMS = ['E', 'N', 'W', 'S'], O = { E: [1, 0], N: [0, -1], W: [-1, 0], S: [0, 1] }, PHI = { E: 0, N: Math.PI / 2, W: Math.PI, S: 1.5 * Math.PI };
const LO = L.LANE / 2, BO = L.LANE + L.BIKE / 2, A_END = 74, TH_E = .5, TH_B = .55, R_B = 14.5;
const CYC = 20, GRN = 7.5, AMB = 1.5, GRP = { N: 0, S: 0, E: 10, W: 10 };
const PAR = { car: { A: 2.2, B: 2.5, T: .7, s0: 1.6 }, bike: { A: 1.2, B: 2.0, T: .7, s0: 1.0 }, ped: { A: .9, B: 2.0, T: .5, s0: .6 } };
const RCOL = { car: 1.1, bike: .5, ped: .35 };
const RING_CAP = 7;                                                            // AFTER: at most this many cars in the ring (entering ones included)
const STOP_CAR = 16.4, STOP_BIKE = 17.2, PW_IN = 5.85, PW_OUT = 7.0;          // sidewalk: in along the inner line, out along the outer one (trees and lamps at 7.3)
const armK = k => ARMS[((k % 4) + 4) % 4];
const mod = (a, b) => ((a % b) + b) % b;

// ── arm geometry: in = incoming lane of arm A (direction −o), out = outgoing lane of arm B (direction o), off = offset to the right of the axis ──
const inP = (A, a, off) => { const [ox, oz] = O[A]; return [ox * a + oz * off, oz * a - ox * off]; };
const outP = (B, a, off) => { const [ox, oz] = O[B]; return [ox * a - oz * off, oz * a + ox * off]; };
const loc = (A, a, p) => { const [ox, oz] = O[A]; return [ox * a - oz * p, oz * a + ox * p]; };              // a along the arm, p = right of the outward direction (q = (−oz, ox))
const ringP = (th, R) => [R * Math.cos(th), -R * Math.sin(th)], ringH = th => [-Math.sin(th), -Math.cos(th)];
const neg = d => [-d[0], -d[1]], add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k], lerp2 = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
const seg = (p, q) => { const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .5)), o = []; for (let i = 0; i <= n; i++) o.push(lerp2(p, q, i / n)); return o; };
const bez = (p0, p1, p2, p3) => { const o = []; for (let i = 0; i <= 80; i++) { const u = i / 80, w = 1 - u, a = w * w * w, b = 3 * w * w * u, c = 3 * w * u * u, d = u * u * u;
  o.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]); } return o; };
const bezH = (p0, h0, k0, p3, h3, k3) => bez(p0, add(p0, h0, k0), add(p3, h3, -k3), p3);
const arc = (R, a0, a1) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * R / .4)), o = []; for (let i = 0; i <= n; i++) o.push(ringP(a0 + (a1 - a0) * i / n, R)); return o; };
const chaikin = (P, it = 3) => { for (let k = 0; k < it; k++) { const o = [P[0]]; for (let i = 0; i < P.length - 1; i++) { o.push(lerp2(P[i], P[i + 1], .25), lerp2(P[i], P[i + 1], .75)); } o.push(P[P.length - 1]); P = o; } return P; };
const cross = (p0, d0, p3, d3) => { const den = d0[0] * d3[1] - d0[1] * d3[0], u = ((p3[0] - p0[0]) * d3[1] - (p3[1] - p0[1]) * d3[0]) / den; return add(p0, d0, u); };

// ── path: evenly sampled (DS), position, heading, curvature, speed profile ──
let PID = 0;
class Path {
  constructor(parts, o = {}) {
    const raw = []; for (const p of parts) for (const q of p) { const l = raw[raw.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 1e-4) raw.push(q); }
    const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const len = cum[cum.length - 1], n = Math.floor(len / DS) + 1, X = new Float32Array(n), Z = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++) { const s = i * DS; while (j < raw.length - 2 && cum[j + 1] < s) j++; const u = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
      X[i] = raw[j][0] + (raw[j + 1][0] - raw[j][0]) * u; Z[i] = raw[j][1] + (raw[j + 1][1] - raw[j][1]) * u; }
    const HX = new Float32Array(n), HZ = new Float32Array(n), K = new Float32Array(n), V = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz) || 1; HX[i] = dx / l; HZ[i] = dz / l; }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3); K[i] = b > a ? Math.atan2(HX[a] * HZ[b] - HZ[a] * HX[b], HX[a] * HX[b] + HZ[a] * HZ[b]) / ((b - a) * DS) : 0; }
    const vt = o.vtop || 7, alat = o.alat || 2.2;
    for (let i = 0; i < n; i++) V[i] = Math.min(typeof vt === 'function' ? vt(X[i], Z[i]) : vt, Math.sqrt(alat / Math.max(1e-4, Math.abs(K[i]))));
    for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] * V[i + 1] + 2 * 1.3 * DS));
    Object.assign(this, { id: PID++, X, Z, HX, HZ, K, V, n, len, kind: o.kind || 'car', world: o.world || 'pre', arm: o.arm, to: o.to, stopS: o.stopS ?? null, sDiv: o.sDiv ?? 0,
      ringA: o.ringA ?? -1, ringB: o.ringB ?? -1, walkArm: o.walkArm || null, grid: null });
  }
  at(s, o) { const f = Math.max(0, Math.min(this.n - 1.0001, s / DS)), i = f | 0, u = f - i, X = this.X, Z = this.Z;
    o.x = X[i] + (X[i + 1] - X[i]) * u; o.z = Z[i] + (Z[i + 1] - Z[i]) * u;
    const hx = this.HX[i] + (this.HX[i + 1] - this.HX[i]) * u, hz = this.HZ[i] + (this.HZ[i + 1] - this.HZ[i]) * u, l = Math.hypot(hx, hz) || 1; o.hx = hx / l; o.hz = hz / l;
    o.k = this.K[i] + (this.K[i + 1] - this.K[i]) * u; return o; }
  vAt(s) { return this.V[Math.max(0, Math.min(this.n - 1, Math.round(s / DS)))]; }
  sAtA(a) { return A_END - a; }
  cells() { if (this.grid) return this.grid; const g = new Map(); for (let i = 0; i < this.n; i += 2) { const k = Math.floor(this.X[i] / 2.5) * 4096 + Math.floor(this.Z[i] / 2.5); (g.get(k) || g.set(k, []).get(k)).push(i); } return (this.grid = g); }
}

// conflict zones of two paths: sections where they come closer than rcl and are not shared (a shared section = driving one after another; a split after a shared section is skipped)
function zonesOf(P, Q) {
  const rcl = P.kind === 'ped' && Q.kind === 'ped' ? .7 : RCOL[P.kind] + RCOL[Q.kind] + .3, rcSq = rcl * rcl, g = Q.cells(), out = [];
  let cur = null, prevShared = false;
  for (let i = 0; i < P.n; i += 2) {
    const x = P.X[i], z = P.Z[i], cx = Math.floor(x / 2.5), cz = Math.floor(z / 2.5); let best = rcSq, bj = -1;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L2 = g.get((cx + a) * 4096 + cz + b); if (!L2) continue;
      for (const j of L2) { const dx = Q.X[j] - x, dz = Q.Z[j] - z, d = dx * dx + dz * dz; if (d < best) { best = d; bj = j; } } }
    const close = bj >= 0, shared = close && best < .09 && P.HX[i] * Q.HX[bj] + P.HZ[i] * Q.HZ[bj] > .985;
    if (close && !shared) { if (!cur) cur = { i0: i, i1: i, q0: bj, q1: bj, div: prevShared }; else { cur.i1 = i; cur.q0 = Math.min(cur.q0, bj); cur.q1 = Math.max(cur.q1, bj); } }
    else if (cur) { if (!cur.div) out.push(cur); cur = null; }
    prevShared = shared;
  }
  if (cur && !cur.div) out.push(cur);
  const m = rcl * .5;
  return out.map(c => ({ a: c.i0 * DS - .3, b: c.i1 * DS + .3, qa: c.q0 * DS - m, qb: c.q1 * DS + m }));
}

// ── path network ──
function buildNet() {
  const pre = { car: {}, bike: {}, ped: [] }, po = { car: {}, bike: {}, short: {}, ped: [] };
  const sIn = A_END - 16;
  for (const [k, A] of ARMS.entries()) {
    const oA = O[A], P0 = inP(A, 16, LO), lane = seg(inP(A, A_END, LO), P0);
    // BEFORE: straight, right (A+1), left (A+3)
    pre.car[A] = {};
    for (const [mv, dk] of [['S', 2], ['R', 1], ['Lf', 3]]) { const B = armK(k + dk), oB = O[B], P3 = outP(B, 16, LO);
      let mid; if (mv === 'S') mid = seg(P0, P3); else { const C = cross(P0, neg(oA), P3, neg(oB)), kk = mv === 'R' ? .8 : .55; mid = bez(P0, lerp2(P0, C, kk), lerp2(P3, C, kk), P3); }
      pre.car[A][mv] = new Path([lane, mid, seg(P3, outP(B, A_END, LO))], { kind: 'car', world: 'pre', arm: A, to: B, stopS: A_END - STOP_CAR, sDiv: sIn }); }
    pre.bike[A] = new Path([seg(inP(A, A_END, BO), outP(armK(k + 2), A_END, BO))], { kind: 'bike', world: 'pre', arm: A, to: armK(k + 2), stopS: A_END - STOP_BIKE, sDiv: A_END - 16.5, vtop: 9, alat: 2 });
    // AFTER: ring R_RING (entry φ+0.5, exit φ−0.5), target A+1 … A+3
    po.car[A] = {}; po.bike[A] = {};
    const vPO = (x, z) => { const r = Math.hypot(x, z), u = Math.max(0, Math.min(1, (r - 24) / 10)); return 4.6 + 1.6 * u * u * (3 - 2 * u); };
    for (const dk of [1, 2, 3]) { const B = armK(k + dk), oB = O[B], th0 = PHI[A] + TH_E; let th1 = PHI[B] - TH_E; while (th1 < th0 + .2) th1 += TAU;
      const R = L.R_RING, E0 = ringP(th0, R), E1 = ringP(th1, R), Q3 = outP(B, 16, LO);
      po.car[A][B] = new Path([lane, bezH(P0, neg(oA), 3.2, E0, ringH(th0), 2.6), arc(R, th0, th1), bezH(E1, ringH(th1), 2.6, Q3, oB, 3.2), seg(Q3, outP(B, A_END, LO))],
        { kind: 'car', world: 'po', arm: A, to: B, vtop: vPO, sDiv: sIn });
      const pr = po.car[A][B]; pr.ringA = sIn + 6.5; pr.ringB = pr.ringA + (th1 - th0) * R;
      const b0 = PHI[A] + TH_B; let b1 = PHI[B] - TH_B; while (b1 < b0 + .2) b1 += TAU; const B0 = ringP(b0, R_B), B1 = ringP(b1, R_B), bi = inP(A, 16.5, BO), bo = outP(B, 16.5, BO);
      po.bike[A][B] = new Path([seg(inP(A, A_END, BO), bi), bezH(bi, neg(oA), 2.2, B0, ringH(b0), 1.8), arc(R_B, b0, b1), bezH(B1, ringH(b1), 1.8, bo, oB, 2.2), seg(bo, outP(B, A_END, BO))],
        { kind: 'bike', world: 'po', arm: A, to: B, vtop: 3.9, alat: 2 }); }
    { const B = armK(k + 1), s0 = inP(A, 24, BO), s1 = outP(B, 24, BO);                                // short cut across the corner, to the right
      po.short[A] = new Path([seg(inP(A, A_END, BO), s0), bez(s0, add(s0, neg(oA), 7), add(s1, O[B], -7), s1), seg(s1, outP(B, A_END, BO))], { kind: 'bike', world: 'po', arm: A, to: B, vtop: 3.9, alat: 2 }); }
    // pedestrians BEFORE: the zebra of arm A, from side sg to −sg (two lines by direction), waiting on the curb
    for (const sg of [-1, 1]) { const aZ = sg < 0 ? 13.2 : 14.4, W = (a, p) => loc(A, a, p);
      const pts = chaikin([W(48, sg * PW_IN), W(28, sg * PW_IN), W(24, sg * 7.0), W(aZ + 1, sg * 7.0), W(aZ, sg * 6.5)], 3);
      const cross1 = seg(W(aZ, sg * 6.5), W(aZ, -sg * 6.5)), tail = chaikin([W(aZ, -sg * 6.5), W(aZ + 1, -sg * 7.9), W(24, -sg * 7.9), W(28, -sg * PW_OUT), W(48, -sg * PW_OUT)], 3);
      const P = new Path([pts, cross1, tail], { kind: 'ped', world: 'pre', arm: A, vtop: 9, alat: 99, walkArm: A });
      let sw = 0; for (let i = 0; i < pts.length - 1; i++) sw += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); P.stopS = sw + .6; pre.ped.push(P); }
    // pedestrians AFTER: from the sidewalk of arm A across the mouth of the arm (|axis| 22.5), round the corner into arm B and away
    for (const sg of [-1, 1]) { const q = [-oA[1], oA[0]], oB = [-sg * q[0], -sg * q[1]], B = ARMS.find(X => O[X][0] === oB[0] && O[X][1] === oB[1]);
      const p0 = loc(A, 22.5, -sg * 6.6), qB = [-oB[1], oB[0]], pB = Math.sign(oA[0] * qB[0] + oA[1] * qB[1]), P3 = loc(B, 24, pB * PW_OUT);
      po.ped.push(new Path([chaikin([loc(A, 48, sg * PW_IN), loc(A, 27, sg * PW_IN), loc(A, 22.5, sg * 6.6), p0], 2), bez(p0, add(p0, oB, 6), loc(B, 18, pB * PW_OUT), P3), seg(P3, loc(B, 48, pB * PW_OUT))],
        { kind: 'ped', world: 'po', arm: A, to: B, vtop: 9, alat: 99 })); }
  }
  return { pre, po };
}

// signal of an arm at time t (stop → red within 1.5 s, go → off)
function lampAt(t, arm, { stop = null, go = null } = {}) {
  if (go != null && t >= go) return 'off';
  const col = tt => { const u = mod(tt - GRP[arm], CYC); return u < GRN ? 'green' : u < GRN + AMB ? 'amber' : 'red'; };
  if (stop != null && t >= stop) { const c0 = col(stop); if (c0 === 'red') return 'red'; if (c0 === 'green') return t < stop + AMB ? 'amber' : 'red';
    const u = mod(stop - GRP[arm], CYC); return t < stop + (GRN + AMB - u) ? 'amber' : 'red'; }
  return col(t);
}
const walkAt = (t, arm, { stop = null, go = null } = {}) => { if (go != null && t >= go) return true; if (stop != null && t >= stop) return false; const u = mod(t - GRP[arm], CYC); return u > GRN + AMB + .5 && u < GRN + AMB + 4; };

const idm = (v, v0, gap, dv, p, s0) => { const ss = s0 + Math.max(0, v * p.T + v * dv / (2 * Math.sqrt(p.A * p.B))); return p.A * (1 - Math.pow(v / Math.max(v0, .3), 4) - (ss / Math.max(gap, .05)) ** 2); };

export async function build(ctx, { VH = 'props/road_vehicles', cast = null, n = 44, nb, np, rate = 1 } = {}) {
  if (typeof VH === 'string') VH = await ctx.optional(VH);
  if (!VH || !VH.car) { console.warn('town_traffic: no vehicles module, the streets stay empty'); VH = { car: () => null, bike: () => null }; n = 0; nb = 0; }
  nb = nb ?? (cast ? 18 : 0); np = np ?? (cast ? 6 : 0);
  const group = new THREE.Group(); group.name = 'traffic'; ctx.scene.add(group);
  const NET = buildNet(), P = L.PAL;
  // ── car pool: a mix of kinds, a bus once or twice, the only red car = hatch3 no. 0 (the story car for reserve) ──
  const SEQ = ['hatch3', 'compact5', 'estate', 'hatchY', 'compact5', 'van', 'hatchY', 'estate', 'hatch3', 'compact5', 'hatchY', 'estate', 'van', 'compact5', 'hatch3', 'hatchY', 'estate', 'compact5', 'hatchY', 'hatch3', 'estate', 'compact5'];
  const COLS = { hatch3: ['#2f6fb0', '#e8e4d8', '#3d7a4a', '#7a8088', '#e07a2a'], compact5: [P.carTeal, '#b9bec6', '#e07a2a', '#26282c', '#6fb4e8'], hatchY: [P.carYellow, '#6fb4e8', '#ecebe6', '#8a5aa8', '#3d7a4a'],
    estate: [P.carBlue, '#4a4f58', '#2f6b45', '#d8d2c6', '#9aa0a8'], van: [P.carWhite, '#e9d9a0', '#9aa0a8'], bus: [P.busRed] };
  const cnt = {}, cars = [];
  for (let i = 0; i < n; i++) { const kind = (i === 9 || (i === 31 && n > 30)) ? 'bus' : SEQ[i % SEQ.length], c0 = cnt[kind] = (cnt[kind] || 0) + 1;
    const color = i === 0 ? P.carRed : COLS[kind][(c0 + (kind === 'hatch3' ? -2 : -1)) % COLS[kind].length];
    const c = VH.car(ctx, kind, { color, parent: group }); Object.assign(c, { kind, i, reserved: false }); c.group.visible = false;
    if (cast && c.anchors.window) { c.driver = cast.make(i % 3 === 1 ? 'driverM' : i % 3 === 2 ? 'driverW' : (i % 2 ? 'driverW' : 'driverM'), { ppm: 420, scale: .66, seed: 50 + i * 1.71, pose: 'window', on: false }); c.driver._tr = { hx: 1, hz: 0 }; c.driver.win = null; c.driver._car = c; { const d = c.driver; if (d.mat) { d.mat.transparent = true; d.mat.blending = THREE.NoBlending; } d.mesh.renderOrder = 3; d.mesh.castShadow = false; } }
    cars.push(c); }
  const BK = ['city', 'ladies', 'city', 'cargo', 'city', 'ladies', 'city', 'ladies', 'cargo'], BC = ['#1f9a9a', '#e3c21e', '#2f6fb0', '#c8c4bc', '#3d7a4a', '#e07a2a', '#26282c', '#8a5aa8'];
  const bikes = []; for (let i = 0; i < nb; i++) { const b = VH.bike(ctx, BK[i % BK.length], { parent: group, color: BC[(i * 3) % BC.length] }); b.i = i; b.group.visible = false;
    if (cast) { b.rider = cast.make('cyclist', { ppm: 260, seed: 90 + i * 1.37, pose: 'ride', on: false }); b.rider._tr = { hx: 1, hz: 0 }; } bikes.push(b); }
  const PN = ['granny', 'kid', 'mayor', 'granny', 'mayor', 'kid', 'granny', 'mayor'], PV = { granny: .95, kid: 1.35, mayor: 1.2 };
  const peds = []; if (cast) for (let i = 0; i < np; i++) { const c = cast.make(PN[i % PN.length], { ppm: 260, seed: 130 + i * 2.1, pose: 'walk', on: false }); c._tr = { hx: 1, hz: 0 }; c.speed = PV[c.name]; peds.push(c); }
  const managed = [...cars.map(c => c.driver).filter(Boolean), ...bikes.map(b => b.rider).filter(Boolean), ...peds];
  // facing of the characters by the driving direction: only after the camera (wrapper of cast.update)
  if (cast && !cast._trWrap) { const u0 = cast.update; cast._trWrap = true; const cam = ctx.camera;
    cast.update = (...a) => { for (const c of managed) { if (c.on === false || !c._tr?.use) continue; let yaw = Math.atan2(cam.position.x - c.pos.x, cam.position.z - c.pos.z); const w = c.win;
      if (w && w.yawMax != null) { const ref = Math.atan2(w.N.x, w.N.z), d = Math.atan2(Math.sin(yaw - ref), Math.cos(yaw - ref)); yaw = ref + Math.max(-w.yawMax, Math.min(w.yawMax, d)); }
      c.flip = c._tr.hx * Math.cos(yaw) - c._tr.hz * Math.sin(yaw) < 0; } return u0(...a); }; }

  // ── simulation (deterministic, once per key) ──
  const sims = new Map(), ZT = new Map();
  const zl = (Pa, Pb) => { if (Pa === Pb) return null; const k = Pa.id * 4096 + Pb.id; let z = ZT.get(k); if (z === undefined) { const zz = zonesOf(Pa, Pb); z = zz.length ? zz : null; ZT.set(k, z);
    ZT.set(Pb.id * 4096 + Pa.id, z ? z.map(q => ({ a: q.qa, b: q.qb, qa: q.a, qb: q.b })) : null); } return z; };
  // zone clusters on a path (zones with paths of the same world): a cluster is entered only as a whole, so nobody waits inside a conflict (the crossroads never locks)
  const ALLP = [...Object.values(NET.pre.car).flatMap(o => Object.values(o)), ...Object.values(NET.pre.bike), ...NET.pre.ped,
    ...Object.values(NET.po.car).flatMap(o => Object.values(o)), ...Object.values(NET.po.bike).flatMap(o => Object.values(o)), ...Object.values(NET.po.short), ...NET.po.ped];
  const csOf = (Pp, a, b) => { for (const c of Pp.cl || []) if (a <= c[1] && b >= c[0]) return Math.min(c[0], a); return a; };
  for (const w of ['pre', 'po']) { const PS = ALLP.filter(q => q.world === w); for (const Pp of PS) Pp.iv = [];
    for (let i = 0; i < PS.length; i++) for (let j = i + 1; j < PS.length; j++) { const Z = zl(PS[i], PS[j]); if (Z) for (const z of Z) { PS[i].iv.push([z.a, z.b]); PS[j].iv.push([z.qa, z.qb]); } }
    for (const Pp of PS) { const gap = Pp.kind === 'car' ? 4.5 : Pp.kind === 'bike' ? 2.5 : 1.0, cl = []; Pp.iv.sort((p, q) => p[0] - q[0]);
      for (const v of Pp.iv) { const l = cl[cl.length - 1]; if (l && v[0] < l[1] + gap) l[1] = Math.max(l[1], v[1]); else cl.push([v[0], v[1]]); } Pp.cl = cl; delete Pp.iv;
      if (Pp.stopS != null) { const c = cl.find(c => c[1] > Pp.stopS - 2); if (c && c[0] < Pp.stopS + .3) Pp.stopS = c[0] - .3; }
      if (Pp.ringA >= 0) { const c = cl.find(c => c[1] > Pp.ringA - 12); Pp.gate = Math.min(Pp.ringA - 6.5, c ? c[0] - .3 : 1e9); } } }
  function pickPre(type, A, R, veh) { if (type === 'bike') return NET.pre.bike[A]; const u = R(); const mv = cars[veh].kind === 'bus' || u < .56 ? 'S' : u < .82 ? 'R' : 'Lf'; return NET.pre.car[A][mv]; }
  function pickPo(type, A, R, veh) { const k = ARMS.indexOf(A), u = R(); const dk = u < .3 ? 1 : u < .7 ? 2 : 3;
    if (type === 'bike') return u > .72 ? NET.po.short[A] : NET.po.bike[A][armK(k + (u < .3 ? 1 : u < .55 ? 2 : 3))]; return NET.po.car[A][armK(k + dk)]; }

  function simulate(W, { stop = null, go = null, avoid = null, dbgT = null } = {}) {
    const isPO = t => W === 'post' || (go != null && t >= go), sigO = { stop, go }, ext = avoid?.list || [];
    const all = [], alive = [], cfree = cars.map(c => !c.reserved), bfree = bikes.map(() => true), sp = [];
    for (const [k, A] of ARMS.entries()) { sp.push({ type: 'car', A, R: rng(1000 + k * 17), R2: rng(5000 + k * 29), next: T_A + k * .7, last: null, n: 0 });
      sp.push({ type: 'bike', A, R: rng(2000 + k * 31), R2: rng(6000 + k * 37), next: T_A + 1.5 + k * 2.3, last: null, n: 0 }); }
    peds.forEach((c, k) => sp.push({ type: 'ped', k, R: rng(3000 + k * 13), next: T_A + 3 + k * 6.5, busy: null, n: 0 }));
    let id = 0, switched = false; const nSteps = Math.round((T_B - T_A) / DT);
    const newAgent = (type, Pth, veh, v, t, st, v0) => { const D = type === 'car' ? cars[veh].dims : null;
      const a = { id: id++, type, P: Pth, veh, s: 0, v, hl: type === 'car' ? D.L / 2 : type === 'bike' ? .9 : .25, hw: type === 'car' ? D.W / 2 : type === 'bike' ? .32 : .3,
        par: PAR[type], v0, st0: st, t0: t, rs: [], rv: [], log: [[t, Pth]], lim: Infinity, limN: Infinity, lead: null, leadN: null, wait: 0, x: 0, z: 0, hx: 1, hz: 0, bx: [], bz: [], end: null };
      all.push(a); alive.push(a); return a; };
    const pose = {}, look = {}, LX = new Float64Array(64), LZ = new Float64Array(64);
    for (let st = 0; st <= nSteps; st++) { const t = T_A + st * DT, po = isPO(t), halted = stop != null && t >= stop && !po;
      // go: cars and bicycles before the stop line switch to the AFTER path (the same lane to |axis| 16)
      if (W === 'pre' && go != null && !switched && t >= go) { switched = true;
        for (const a of alive) if (a.type !== 'ped' && a.P.world === 'pre' && a.s + a.hl < a.P.sDiv) { const R = rng(a.id * 7919 + 13); const Pn = pickPo(a.type, a.P.arm, R, a.veh); a.P = Pn; a.log.push([t, Pn]); } }
      // arrivals
      for (const s of sp) { if (t < s.next) continue;
        if (s.type === 'ped') { if (s.busy && s.busy.end == null) continue; if (s.busy) { s.busy = null; s.next = t + (1 + s.R() * 5) / rate; continue; } if (halted) continue;
          const card = peds[s.k], list = po ? NET.po.ped : NET.pre.ped, Pth = list[Math.floor(s.R() * list.length) % list.length];
          s.busy = newAgent('ped', Pth, s.k, card.speed * (po ? .78 : 1), t, st, card.speed * (po ? .78 : 1)); continue; }
        if (halted) { s.next = t + .5; continue; }
        const free = s.type === 'car' ? cfree : bfree, N = free.length; let veh = -1;
        for (let j = 0; j < N; j++) { const q = (s.n * 7 + j + (s.type === 'car' ? ARMS.indexOf(s.A) * 11 : ARMS.indexOf(s.A) * 5)) % N; if (free[q] && !(s.type === 'car' && cars[q].kind === 'bus')) { veh = q; break; } }
        if (veh < 0) { s.next = t + .4; continue; }
        const Pth = po ? pickPo(s.type, s.A, s.R2, veh) : pickPre(s.type, s.A, s.R2, veh), hl = s.type === 'car' ? cars[veh].dims.L / 2 : .9, l = s.last;
        const gap = l && l.end == null ? l.s - l.hl - hl : 1e9; if (gap < 2.5) { s.next = t + .3; continue; }
        const v0 = s.type === 'car' ? (po ? 4.6 : 7) * (po ? .94 + .1 * s.R() : .9 + .1 * s.R()) : (po ? 3.6 : 5.0) * (.9 + .16 * s.R());
        const v = Math.min(v0, Math.sqrt(Math.max(0, 2 * PAR[s.type].B * (gap - PAR[s.type].s0))), l && l.end == null ? l.v + 2 : 99);
        free[veh] = false; s.last = newAgent(s.type, Pth, veh, v, t, st, v0); s.n++;
        s.next = t + (s.type === 'car' ? (po ? 6.2 + 3 * s.R() : 2.0 + s.R()) : (po ? 9 + 5 * s.R() : 7 + 4 * s.R())) / rate; }
      // positions and body points
      for (const a of alive) { a.P.at(a.s, pose); a.x = pose.x; a.z = pose.z; a.hx = pose.hx; a.hz = pose.hz; const nb2 = Math.max(2, Math.ceil(2 * a.hl / 1.6) + 1);
        a.bx.length = a.bz.length = nb2; for (let m = 0; m < nb2; m++) { const k = -a.hl + 2 * a.hl * m / (nb2 - 1); a.bx[m] = a.x + a.hx * k; a.bz[m] = a.z + a.hz * k; } }
      const ex = []; for (const e of ext) { if (t < (e.t0 ?? -1e9) || t > (e.t1 ?? 1e9)) continue; for (const dt of [0, .8, 1.6]) { const q = e.at(t + dt); if (!q) continue;
        const hx = Math.cos(q.yaw), hz = -Math.sin(q.yaw), hl = (e.L || 4) / 2; for (const k of [-hl, 0, hl]) ex.push([q.x + hx * k, q.z + hz * k, (e.W || 1.8) / 2]); } }
      // ring occupancy: cars past the gate (|axis| 16) and before the end of the exit arc
      let ringN = 0; for (const a of alive) if (a.type === 'car' && a.P.ringA >= 0 && a.s + a.hl > a.P.gate + .1 && a.s - a.hl < a.P.ringB + 3) ringN++;
      // accelerations
      for (const a of alive) { const p = a.par, front = a.s + a.hl, aFr = front, v = a.v, v0 = Math.min(a.v0, a.P.vAt(front + v * .8));
        let acc = p.A * (1 - Math.pow(v / Math.max(v0, .3), 4)); if (v > v0) acc = Math.max(acc, -2.2);
        let lim = Infinity, lead = null, yieldK = false; const dbg = dbgT != null && Math.abs(t - dbgT) < DT / 2 ? (a.why = []) : null;
        // the leader on my path ahead (also on another path if its body lies on my track)
        const D = Math.min(34, 5 + v * 1.3 + v * v / (2 * p.B)), K = Math.ceil(D / .8); let gBest = 1e9, vBest = 0;
        for (let k = 0; k <= K; k++) { a.P.at(front + k * .8, look); LX[k] = look.x; LZ[k] = look.z; }
        for (const b of alive) { if (b === a) continue; const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > (D + a.hl + b.hl + 2) ** 2) continue;
          const dot = b.hx * a.hx + b.hz * a.hz; if (dot < -.3) continue; if (dot < .3 && zl(a.P, b.P) && !(a.type === 'ped' && b.type === 'ped')) continue;
          const thr = (a.hw + b.hw + .25) ** 2; let hit = -1;
          for (let k = 0; k <= K && hit < 0; k++) for (let m = 0; m < b.bx.length; m++) { const ux = b.bx[m] - LX[k], uz = b.bz[m] - LZ[k]; if (ux * ux + uz * uz < thr) { hit = k; break; } }
          if (hit < 0) continue; const g = Math.max(.05, hit * .8 - .4); if (g < gBest) { a.P.at(front + hit * .8, look); gBest = g; vBest = b.v * Math.max(0, b.hx * look.hx + b.hz * look.hz); lead = b; } }
        for (const e of ex) { const thr = (a.hw + e[2] + .35) ** 2; for (let k = 0; k <= K; k++) { const ux = e[0] - LX[k], uz = e[1] - LZ[k];
          if (ux * ux + uz * uz < thr) { const g = Math.max(.05, k * .8 - .6); if (g < gBest) { gBest = g; vBest = 0; lead = null; } break; } } }
        if (dbg && gBest < 1e9) dbg.push('L' + (lead ? lead.type[0] + lead.id : 'ext') + ' g' + gBest.toFixed(1)); if (gBest < 1e9) { acc = Math.min(acc, idm(v, v0, gBest, v - vBest, p, p.s0)); if (vBest < 1) lim = Math.min(lim, front + gBest - p.s0); }
        // ring gate AFTER
        if (a.type === 'car' && a.P.ringA >= 0 && front <= a.P.gate + .1 && ringN >= RING_CAP) { const gt = a.P.gate, g = gt - front;
          if (v * v / (2 * Math.max(g, .05)) < 5.5) { acc = Math.min(acc, idm(v, v0, g, v, p, .35)); lim = Math.min(lim, gt); } }
        const aRing = a.P.ringA >= 0 && front >= a.P.ringA - 1 && a.s <= a.P.ringB;
        // signal / pedestrian waiting
        const sS = a.P.stopS; if (sS != null && front < sS + .05 && (a.P.world === 'pre' || a.type === 'ped')) { let must;
          if (a.type === 'ped') must = a.P.walkArm ? !walkAt(t, a.P.walkArm, sigO) && !po : false;
          else { const c0 = po ? 'off' : lampAt(t, a.P.arm, sigO), c = c0 === 'green' && lampAt(t + (a.type === 'bike' ? 5.5 : 2.2), a.P.arm, sigO) !== 'green' ? 'amber' : c0, g = sS - front, need = v * v / (2 * Math.max(g, .05)); must = c === 'red' ? need < 6 : c === 'amber' ? need < 3.2 : false; }
          if (must) { acc = Math.min(acc, idm(v, v0, sS - front, v, p, .35)); lim = Math.min(lim, sS); } }
        // conflict zones: priority for whoever is inside its cluster, else whoever arrives first (ring +2.5 s, pedestrian +0.8 s, long wait +10 s)
        const bonus = q => (q.P.ringA >= 0 && q.s >= q.P.ringA && q.s <= q.P.ringB ? 2.5 : 0) + (q.type === 'ped' ? .8 : 0) + (q.wait > 6 ? 10 : 0);
        for (const b of alive) { if (b === a) continue; const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > 3600) continue; const Z = zl(a.P, b.P); if (!Z) continue;
          const aF = front, aR = a.s - a.hl, bF = b.s + b.hl, bR = b.s - b.hl;
          if (aRing && b.type === 'car' && b.P.ringA >= 0 && bR >= b.P.ringA - .5 && b.s <= b.P.ringB) continue;
          for (const z of Z) { const cs = z.cs ?? (z.cs = csOf(a.P, z.a, z.b)), qcs = z.qcs ?? (z.qcs = csOf(b.P, z.qa, z.qb));
            if (aR >= z.b || aF > cs || bR >= z.qb) continue; let y;
            if (bF > qcs) y = b.lead !== a; else if (b.lim < qcs + .1) y = false; else if (aRing && b.type === 'car' && !(b.P.ringA >= 0 && b.s + b.hl >= b.P.ringA - 1)) y = false;
            else { const tb0 = (qcs - bF) / Math.max(b.v, 1), tb = tb0 - bonus(b); if (tb0 > H_YIELD) y = false; else { const g = cs - .3 - aF, ta = (cs - aF) / Math.max(v, 1) - bonus(a);
              y = v * v / (2 * Math.max(g, .05)) > 5.5 ? false : tb < ta || (tb === ta && b.id < a.id); } }
            if (y) { acc = Math.min(acc, idm(v, v0, cs - .3 - aF, v, p, .3)); lim = Math.min(lim, cs - .3); yieldK = true; if (dbg) dbg.push('Y' + b.type[0] + b.id + (bF > qcs ? 'in' : '') + '@' + cs.toFixed(0)); } } }
        // enter a cluster only with a free exit: a slow vehicle on my track to the end of the cluster + length → wait before the cluster
        const C = (a.P.cl || []).find(c => c[0] > aFr - 1e-3);
        if (C && C[0] - aFr < 7 && !aRing) { const s1 = C[1] + 2 * a.hl + 1.5; let blk = false;
          for (let s2 = Math.max(aFr, C[0] - .5); s2 < s1 && !blk; s2 += .8) { a.P.at(s2, look);
            for (const b of alive) { if (b === a || b.v > 1.5) continue; const dx = b.x - look.x, dz = b.z - look.z; if (dx * dx + dz * dz > (b.hl + 3) ** 2) continue;
              if (b.hx * look.hx + b.hz * look.hz < .3) continue; const thr = (a.hw + b.hw + .25) ** 2;
              for (let m = 0; m < b.bx.length; m++) { const ux = b.bx[m] - look.x, uz = b.bz[m] - look.z; if (ux * ux + uz * uz < thr) { blk = true; break; } } if (blk) break; } }
          if (blk && dbg) dbg.push('BLK@' + C[0].toFixed(0)); if (blk) { const g = C[0] - .3 - aFr; if (v * v / (2 * Math.max(g, .05)) < 5.5) { acc = Math.min(acc, idm(v, v0, g, v, p, .3)); lim = Math.min(lim, C[0] - .3); yieldK = true; } } }
        a.acc = Math.max(-9, acc); a.limN = lim; a.leadN = lead; a.wait = v < .1 && yieldK ? a.wait + DT : 0; }
      // record and move
      for (let i = alive.length - 1; i >= 0; i--) { const a = alive[i]; a.rs.push(a.s); a.rv.push(a.v); a.lim = a.limN; a.lead = a.leadN;
        const v1 = a.v + a.acc * DT; if (v1 < 0) { a.s += a.acc < 0 ? Math.min(a.v * DT, a.v * a.v / (-2 * a.acc)) : 0; a.v = 0; } else { a.s += (a.v + v1) / 2 * DT; a.v = v1; }
        if (a.s >= a.P.len - .05) { a.end = t + DT; alive.splice(i, 1); if (a.type === 'car') cfree[a.veh] = true; else if (a.type === 'bike') bfree[a.veh] = true; } }
    }
    for (const a of alive) a.end = T_B + DT;
    for (const a of all) { a.rs = Float32Array.from(a.rs); a.rv = Float32Array.from(a.rv); delete a.bx; delete a.bz; }
    return { W, stop, go, agents: all, sigO };
  }
  const simOf = (W, o = {}) => { const k = W + '|' + (o.stop ?? '') + '|' + (o.go ?? '') + '|' + (o.avoid?.key ?? '') + '|' + (o.dbgT ?? ''); let s = sims.get(k); if (!s) { s = simulate(W, o); sims.set(k, s); } return s; };
  // state of a trip at time t: { s, v, acc, P }
  const sample = (a, t) => { const f = (t - a.t0) / DT, n = a.rs.length; if (f < 0 || t >= a.end) return null; const i = Math.min(n - 1, f | 0), j = Math.min(n - 1, i + 1), u = f - i;
    let P = a.log[0][1]; for (const [ts, Pq] of a.log) if (t >= ts) P = Pq; return { s: a.rs[i] + (a.rs[j] - a.rs[i]) * u, v: a.rv[i] + (a.rv[j] - a.rv[i]) * u, acc: (a.rv[j] - a.rv[i]) / DT, P }; };

  // ── applying the schedule to the objects ──
  const tmp = {}, V3 = new THREE.Vector3(), Q4 = new THREE.Quaternion();
  const hideAll = () => { for (const c of cars) if (!c.reserved) { c.group.visible = false; if (c.driver) { c.driver.set({ on: false }); c.driver._tr.use = false; } }
    for (const b of bikes) { b.group.visible = false; if (b.rider) { b.rider.set({ on: false }); b.rider._tr.use = false; } } for (const p of peds) { p.set({ on: false }); p._tr.use = false; } };
  function apply(S, t, { curb = null } = {}) {
    hideAll(); const po = S.W === 'post' || (S.go != null && t >= S.go), cy = L.CURB * (1 - (curb ?? (po ? 1 : 0)));
    for (const a of S.agents) { if (t < a.t0 || t >= a.end) continue; const q = sample(a, t); if (!q) continue; q.P.at(q.s, tmp); const yaw = Math.atan2(-tmp.hz, tmp.hx);
      if (a.type === 'car') { const c = cars[a.veh]; if (c.reserved) continue; c.group.visible = true; c.group.position.set(tmp.x, 0, tmp.z);

        c.group.rotation.order = 'YXZ'; c.group.rotation.set(Math.max(-.035, Math.min(.035, -q.v * q.v * tmp.k * .008)), yaw, Math.max(-.024, Math.min(.024, (q.acc || 0) * .0065)));
        const wb = c.dims.L * .64; c.set({ wheel: q.s / c.dims.wheelR, steer: Math.max(-.55, Math.min(.55, -Math.atan(wb * tmp.k))), brake: q.v < .25 || q.acc < -.7 ? 1 : 0, lights: 0 });
        const d = c.driver; if (d) { c.group.updateMatrixWorld(true); d._car = c; d.win = null;
          d.set({ pos: c.anchors.driver.clone().applyMatrix4(c.group.matrixWorld), pose: 'window', expr: po ? 'smile' : d.name === 'driverM' ? 'angry' : 'stare', on: true }); d._tr.hx = tmp.hx; d._tr.hz = tmp.hz; d._tr.use = true; } }
      else if (a.type === 'bike') { const b = bikes[a.veh]; b.group.visible = true; b.group.position.set(tmp.x, 0, tmp.z); b.group.rotation.set(0, yaw, 0);
        const r = b.set({ wheel: q.s / b.dims.wheelR, lean: Math.max(-.22, Math.min(.22, Math.atan(q.v * q.v * tmp.k / 9.81))) }) || {};
        if (b.rider) { b.group.updateMatrixWorld(true); V3.copy(b.anchors.pedal).applyMatrix4(b.group.matrixWorld); V3.y = 0;
          b.rider.set({ pos: V3, pose: 'ride', phase: r.crank ?? -q.s * 1.4, on: true }); b.rider._tr.hx = tmp.hx; b.rider._tr.hz = tmp.hz; b.rider._tr.use = true; } }
      else { const c = peds[a.veh]; if (!c) continue; const dR = Math.min(Math.abs(tmp.x), Math.abs(tmp.z)) - (L.LANE + L.BIKE), y = cy * Math.max(0, Math.min(1, dR / .3 + .5));
        c.set({ pos: V3.set(tmp.x, y, tmp.z), pose: q.v > .15 ? 'walk' : 'stand', phase: q.s * 4.2, on: true }); c._tr.hx = tmp.hx; c._tr.hz = tmp.hz; c._tr.use = true; } }
  }

  // ── ring → exit (for a film's car) ──
  function ringExit(t0, v, thFrom, arm, R = L.R_RING) { if (t0 && typeof t0 === 'object') ({ t0, v, thFrom, arm, R = L.R_RING } = t0); let th1 = PHI[arm] - TH_E * L.R_RING / R; while (th1 < thFrom + .05) th1 += TAU; while (th1 - TAU >= thFrom + .05) th1 -= TAU;
    const back = Math.PI, E1 = ringP(th1, R), Q3 = outP(arm, 16, LO), Pp = new Path([arc(R, thFrom - back, th1), bezH(E1, ringH(th1), 2.6, Q3, O[arm], 3.2), seg(Q3, outP(arm, A_END, LO))], { kind: 'car', world: 'po' });
    const s0 = back * R, o = {}; return t => { const s = s0 + v * (t - t0); Pp.at(s, o); return { x: o.x, z: o.z, yaw: Math.atan2(-o.hz, o.hx), s: s - s0, done: s >= Pp.len }; }; }

  // ── overlap check (debugging): vehicle rectangles, samples every dt ──
  function check(W, o = {}, t0 = -5, t1 = 60, dt = .1) { const S = simOf(W, o); let nOv = 0, worst = []; const box = [];
    for (let t = t0; t <= t1; t += dt) { box.length = 0;
      for (const a of S.agents) { if (t < a.t0 || t >= a.end) continue; const q = sample(a, t); if (!q) continue; q.P.at(q.s, tmp); box.push({ a, x: tmp.x, z: tmp.z, hx: tmp.hx, hz: tmp.hz, hl: a.hl, hw: a.hw }); }
      for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) { const A = box[i], B = box[j], dx = B.x - A.x, dz = B.z - A.z; if (dx * dx + dz * dz > (A.hl + B.hl + 1) ** 2) continue;
        let pen = 1e9; for (const [ux, uz] of [[A.hx, A.hz], [-A.hz, A.hx], [B.hx, B.hz], [-B.hz, B.hx]]) { const rA = Math.abs(A.hl * (A.hx * ux + A.hz * uz)) + Math.abs(A.hw * (-A.hz * ux + A.hx * uz)),
          rB = Math.abs(B.hl * (B.hx * ux + B.hz * uz)) + Math.abs(B.hw * (-B.hz * ux + B.hx * uz)); pen = Math.min(pen, rA + rB - Math.abs(dx * ux + dz * uz)); }
        if (pen > .02) { nOv++; if (worst.length < 8 || pen > worst[worst.length - 1].pen) { worst.push({ t: +t.toFixed(1), a: A.a.type + A.a.id + ':' + A.a.P.id, b: B.a.type + B.a.id + ':' + B.a.P.id, pen: +pen.toFixed(2), x: +A.x.toFixed(1), z: +A.z.toFixed(1) });
          worst.sort((p, q) => q.pen - p.pen); worst.length = Math.min(8, worst.length); } } } }
    const al = t => S.agents.filter(a => t >= a.t0 && t < a.end); const cntT = [0, 5, 13, 30].map(t => { const l = al(t); return [t, l.filter(a => a.type === 'car').length, l.filter(a => a.type === 'bike').length, l.filter(a => a.type === 'ped').length]; });
    const jam = [0, 10, 20, 30, 40].map(t => S.agents.filter(a => a.type === 'car' && t >= a.t0 && t < a.end && a.rv[Math.min(a.rv.length - 1, Math.round((t - a.t0) / DT))] < .1).length);
    return { agents: S.agents.length, cars: S.agents.filter(a => a.type === 'car').length, nOv, worst, alive: cntT, jam }; }

  const api = {
    group, cars, bikes, peds, NET, lampAt, walkAt, check, ringExit, hide: hideAll, hideAll,
    path: { ringExit, ringPos: (th, R = L.R_RING) => { const [x, z] = ringP(th, R), [hx, hz] = ringH(th); return { x, z, yaw: Math.atan2(-hz, hx) }; }, entryTh: A => PHI[A] + TH_E, exitTh: A => PHI[A] - TH_E, PHI },
    reserve(kind) { const c = cars.find(c => !c.reserved && c.kind === kind) || cars.find(c => !c.reserved); if (!c) return null; c.reserved = true; sims.clear(); return c; },
    pre(t, o = {}) { const so = { stop: o.stop ?? null, go: o.go ?? null }; apply(simOf('pre', { ...so, avoid: o.avoid }), t, o);
      return { lamp: (arm, kind) => lampAt(t, arm, so), walk: arm => walkAt(t, arm, so) }; },
    post(t, o = {}) { apply(simOf('post', { avoid: o.avoid }), t, { curb: 1 }); return { lamp: () => 'off', walk: () => true }; },
    sim: simOf, _zl: zl,
  };
  return api;
}

// ── demo ?m=sets/town_traffic: the crossroads of sets/town_square_demo.js with the traffic (vehicles from props/road_vehicles, group A; ?veh=<path> another module).
//   views: t0 BEFORE from above (traffic time 5 s) · t1 the east stop line at eye height (6 s, town_mid) · t2 AFTER from above (30 s, town_gold) · t3 AFTER at eye height (30 s). ?tt= traffic time.
export async function demo(ctx) {
  const sky = await TK.townSky(ctx, ['town_mid', 'town_gold']);
  const T = await (await import('./town_square_demo.js')).assemble(ctx), TR = await build(ctx, { VH: ctx.Q.get('veh') || 'props/road_vehicles' });
  T.group.add(TR.group);
  const top = [[2, 46, 14], [0, 0, -2], 56];
  const V = [{ w: 'pre', t: 5, cam: top }, { w: 'pre', t: 6, cam: [[11.5, 1.7, -7.4], [28, 1.1, -1.2], 56] }, { w: 'post', t: 30, cam: top }, { w: 'post', t: 30, cam: [[24, 1.7, 9], [3, 1.35, -1], 50] }];
  const tq = ctx.Q.get('tt'); let cur = '';
  return { dur: V.length, TR, update(t) { const v = V[Math.max(0, Math.min(V.length - 1, Math.floor(t + 1e-4)))], tt = tq != null ? +tq : v.t, st = v.w === 'pre' ? 'town_mid' : 'town_gold';
    if (st !== cur) { cur = st; sky.use(st); }
    ctx.setShadow({ cx: 0, cz: 0, half: 45 }); ctx.setCam(...v.cam);
    if (v.w === 'pre') { const r = TR.pre(tt); T.set({ after: 0, t: tt, lamps: { E: r.lamp('E'), W: r.lamp('W'), N: r.lamp('N'), S: r.lamp('S') } }); }
    else { TR.post(tt); T.set({ after: 1, t: tt }); } } };
}
