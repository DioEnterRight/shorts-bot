// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_range_base.js: the army air base of the desert range (helper of sets/desert_range.js): FUEL tank, hangar, control tower, barracks, water tower, flagpole, gate with a
// guard hut, fence, truck, drums and crates. The tank and the hangar also have a destroyed form (wr = true: burst tank, peeled roof). Local range coordinates.
import * as THREE from 'three';
import { lerp, clamp, sst, hash2, fbm } from '../core/util.js';
import { C, mul, mix3, M4, at, box, tone, put, lathe, tube, rod, plank, wall, bag, bagWall, decal, decalPatch, COL, WIND, sootify } from './desert_range_kit.js';
import { PX } from './desert_range_kit.js';
import { crate, drum, wheelGeo, buildWindsock } from './desert_range_deck.js';

const PI = Math.PI, GLASS = [.03, .04, .052];
export const rel = p => [p.x, p.z];   // anchors are local already
const woodC = (R, a = .5) => tone(mix3(COL.wd, COL.wdL, R() * a), R, .1);

// window: M = window centre in the wall plane (+Z out); frame, glass, mullions
function windowAt(K, M, w, h, nx = 2, ny = 2, fc = COL.white) {
  const A = at(M); plank(K.G, A(0, 0, .012), w, h, GLASS, { bev: 0 });
  for (const s of [-1, 1]) { box(K.W, A(s * (w / 2 + .035), 0, .03), .11, h + .18, .06, fc, .008); box(K.W, A(0, s * (h / 2 + .035), .03), w + .18, .11, .06, fc, .008); }
  for (let i = 1; i < nx; i++) box(K.W, A(-w / 2 + i * w / nx, 0, .026), .035, h, .03, fc, .004); for (let i = 1; i < ny; i++) box(K.W, A(0, -h / 2 + i * h / ny, .026), w, .035, .03, fc, .004);
}
function ladder(K, M, len, w = .42, col = COL.steel) { for (const s of [-1, 1]) rod(K.P, M, [s * w / 2, 0, 0], [s * w / 2, len, 0], .02, col, 6); for (let y = .28; y < len - .1; y += .3) rod(K.P, M, [-w / 2, y, 0], [w / 2, y, 0], .014, col, 5); }

// ── FUEL TANK: a lying cylinder 6 x 2.5 m on two concrete saddles, a dark 0.5 m gap under its belly ──
const TR = 1.25, TY = 1.75, TL = 3.0, TS = 2.55;
const tankR = x => Math.abs(x) <= TS ? TR : TR * Math.sqrt(Math.max(1 - Math.pow((Math.abs(x) - TS) / (TL - TS), 2), 0));
const burst = (x, a) => Math.hypot((x - .3) / 1.9, a / 1.15);
function tankPt(x, a, dr, wr) {   // a = angle from the top (positive toward the south)
  let r = tankR(x) + dr * (Math.abs(x) > TL - .02 ? 0 : 1), aa = a, y0 = 0, kz = 1;
  if (wr) { const d = burst(x, a), f = sst(1.35, .7, d), n = hash2(Math.round(x * 3.2) * .37, Math.round(a * 4.3) * .71), m = 1 - Math.pow(x / TL, 2); r *= 1 + f * (.42 + .24 * n); aa = a * (1 + .3 * f); y0 = -.2 * m; kz = 1 + .07 * m; }
  return [x, TY + y0 + r * Math.cos(aa), r * Math.sin(aa) * kz];
}
function tankStrip(G, M, x0, x1, nx, a0, a1, na, dr, col, wr, inner = false) {
  const pos = [], idx = [], cs = [], full = a1 - a0 > 6.28, n = full ? na : na + 1;
  for (let i = 0; i <= nx; i++) for (let j = 0; j < n; j++) { const x = lerp(x0, x1, i / nx), a = lerp(a0, a1, j / na), p = tankPt(x, a, dr, wr); pos.push(p[0], p[1], p[2]); cs.push(typeof col === 'function' ? col(x, a) : col); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const xm = lerp(x0, x1, (i + .5) / nx), am = lerp(a0, a1, (j + .5) / na); if (wr && (burst(xm, am) < .7 || (inner && burst(xm, am) > 2.6))) continue;
    const j2 = full ? (j + 1) % na : j + 1, A = i * n + j, B = i * n + j2, D = (i + 1) * n + j, E = (i + 1) * n + j2; if (inner) idx.push(A, E, B, A, D, E); else idx.push(A, B, E, A, E, D); }
  put(G, M, pos, idx, cs);
}
function saddle(K, M, x) {
  const th = .5, hw = 1.25, n = 16, topY = z => Math.abs(z) < 1.05 ? TY - Math.sqrt(1.27 * 1.27 - z * z) : 1.036, cc = (k, px, py, pz) => mul(COL.concrete, (.78 + .22 * clamp(py / 1.0)) * (.92 + .16 * hash2(Math.round(pz * 7) + px, Math.round(py * 9))));
  for (const sg of [-1, 1]) { const p = [], ix = []; for (let j = 0; j <= n; j++) { const z = -hw + 2 * hw * j / n; p.push(x + sg * th / 2, -.06, z, x + sg * th / 2, topY(z), z); if (j) { const a = (j - 1) * 2; if (sg > 0) ix.push(a, a + 1, a + 3, a, a + 3, a + 2); else ix.push(a, a + 2, a + 3, a, a + 3, a + 1); } } put(K.P, M, p, ix, cc); }
  { const p = [], ix = []; for (let j = 0; j <= n; j++) { const z = -hw + 2 * hw * j / n; p.push(x - th / 2, topY(z), z, x + th / 2, topY(z), z); if (j) { const a = (j - 1) * 2; ix.push(a, a + 2, a + 3, a, a + 3, a + 1); } } put(K.P, M, p, ix, cc); }
  for (const sg of [-1, 1]) put(K.P, M, [x - th / 2, -.06, sg * hw, x + th / 2, -.06, sg * hw, x + th / 2, 1.036, sg * hw, x - th / 2, 1.036, sg * hw], sg > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], cc);
}
export function buildTank(K, B, wr, R) {
  const A = at(B), M = A(), band = [-1.9, -.65, .65, 1.9], pan = x => .95 + .1 * hash2(band.filter(b => x > b).length * 3.7, 1.3);
  const col = (x, a) => { const y = Math.cos(a) * TR, red = Math.abs(y) < .16 && Math.abs(x) < TS + .15; return mul(red ? COL.red : COL.sandGrey, pan(x) * (.8 + .2 * (Math.cos(a) * .5 + .5)) * (.94 + .12 * hash2(Math.round(x * 5), Math.round(a * 7))) * (1 - .78 * sst(-.5, -.92, Math.cos(a)))); };
  tankStrip(K.P, M, -TL, TL, 72, -PI, PI, 48, 0, col, wr);
  if (wr) tankStrip(K.P, M, -TL, TL, 72, -PI, PI, 48, -.03, mul(COL.soot, .8), true, true);
  for (const b of band) tankStrip(K.P, M, b - .04, b + .04, 1, -PI, PI, 48, .012, (x, a) => mul(COL.sandGrey, .84 * (.8 + .2 * (Math.cos(a) * .5 + .5))), wr);
  for (const b of band) for (let i = 0; i < 26; i++) { const a = -PI + (i + .5) / 26 * 2 * PI; if (wr && burst(b, a) < 1.45) continue; const p = tankPt(b, a, .02, wr); lathe(K.P, A(p[0], p[1], p[2], 0, a, 0), [[.02, 0], [.016, .01], [0, .014]], 6, mul(COL.sandGrey, .95)); }
  saddle(K, M, -1.75); saddle(K, M, 1.75);
  box(K.P, A(0, .25, -1.02), 3.02, .56, .2, (x, y, z) => mul(COL.concrete, z > 0 ? .1 : .85), .02);   // back wall between the saddles: the gap under the belly is a dark niche open to the south
  { const p = [], ix = [], cs = [], nx = 8, nz = 6; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * 2 - 1, v = j / nz * 2 - 1; p.push(u * 1.52, .025, -.92 + (v * .5 + .5) * 2.45); cs.push(mul(COL.concrete, lerp(.07, .5, sst(.35, 1, v)) * (.85 + .3 * hash2(i, j)))); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; ix.push(a, c, d, a, d, b); } put(K.P, M, p, ix, cs); }
  const fp = (x0, x1, a0, a1) => (s, t) => { const a = lerp(a0, a1, t), p = tankPt(lerp(x0, x1, s), a, .006, wr); return [p[0] + B.elements[12], p[1], p[2] + B.elements[14], 0, Math.cos(a), Math.sin(a)]; };
  decalPatch(K.D, fp(-1.3, 1.3, 1.36, .78), 26, 6, 'fuel', wr ? .5 : 1, wr ? (s, t) => burst(lerp(-1.3, 1.3, s), lerp(1.36, .78, t)) > .74 : null);
  for (const x of [-2.25, 2.0]) decalPatch(K.D, fp(x - .25, x + .25, 1.33, 1.13), 3, 2, 'danger', wr ? .45 : 1);
  if (!wr) {
    lathe(K.P, A(-1.2, TY + TR - .03, 0), [[.3, 0], [.3, .15], [.3, .15], [.37, .15], [.37, .2], [.37, .2], [0, .225]], 18, (i) => mul(COL.sandGrey, i > 2 ? .82 : .9));
    for (let i = 0; i < 8; i++) rod(K.P, A(-1.2 + Math.cos(i * PI / 4) * .335, TY + TR + .17, Math.sin(i * PI / 4) * .335), [0, 0, 0], [0, .03, 0], .02, COL.steel, 6);
    tube(K.P, M, [[1.3, TY + TR - .04, 0], [1.3, TY + TR + .42, 0], [1.3, TY + TR + .56, .07], [1.3, TY + TR + .58, .2], [1.3, TY + TR + .46, .29]], .05, 8, mul(COL.sandGrey, .85));
    for (const s of [-1, 1]) tube(K.P, M, [[2.15 + s * .21, 0, 1.37], [2.15 + s * .21, TY, 1.37], ...Array.from({ length: 8 }, (_, i) => { const a = PI / 2 - (i + 1) * .165; return [2.15 + s * .21, TY + 1.37 * Math.cos(a), 1.37 * Math.sin(a)]; })], .02, 6, COL.steel);
    for (let y = .3; y < TY; y += .3) rod(K.P, M, [1.94, y, 1.37], [2.36, y, 1.37], .014, COL.steel, 5);
    for (let i = 1; i < 8; i++) { const a = PI / 2 - i * .165 + .05; rod(K.P, M, [1.94, TY + 1.37 * Math.cos(a), 1.37 * Math.sin(a)], [2.36, TY + 1.37 * Math.cos(a), 1.37 * Math.sin(a)], .014, COL.steel, 5); }
  } else {
    ladder(K, A(3.6, .05, 3.3, .5, PI / 2 - .04, 0), 3.2); lathe(K.P, A(-3.9, .02, 4.6, 0, .12, 0), [[0, 0], [.37, 0], [.37, .05], [0, .07]], 18, mul(COL.sandGrey, .5));
    tube(K.P, M, [[1.3, TY + TR - .3, 0], [1.38, TY + TR + .1, .1], [1.62, TY + TR + .3, .22], [1.9, TY + TR + .28, .3]], .05, 8, mul(COL.sandGrey, .4));
  }
  // outlet pipe with a red valve and a hand pump
  tube(K.P, M, [[2.2, .68, .98], [2.2, .36, 1.28], [2.2, .15, 1.6], [2.2, .15, 2.55], [2.45, .15, 2.85], [3.25, .15, 2.9]], .055, 8, mul(COL.steel, .9)); rod(K.P, M, [2.2, .15, 2.1], [2.2, .42, 2.1], .022, COL.steel, 6);
  tube(K.P, M, Array.from({ length: 15 }, (_, i) => [2.2 + Math.cos(i / 14 * 6.2832) * .12, .43, 2.1 + Math.sin(i / 14 * 6.2832) * .12]), .016, 6, COL.red, false); for (let i = 0; i < 3; i++) rod(K.P, M, [2.2, .43, 2.1], [2.2 + Math.cos(i * 2.094) * .12, .43, 2.1 + Math.sin(i * 2.094) * .12], .011, COL.red, 5);
  box(K.P, A(3.4, .06, 2.9), .5, .12, .5, COL.concrete, .015); lathe(K.P, A(3.4, .12, 2.9), [[.085, 0], [.085, .78], [.085, .78], [.11, .8], [.11, .98], [.07, 1.04], [0, 1.05]], 12, (i) => mul(COL.red, i > 2 ? .85 : 1));
  rod(K.P, M, [3.4, 1.0, 2.9], [3.95, 1.32, 2.9], .017, COL.steel, 6); rod(K.P, M, [3.95, 1.32, 2.9], [4.07, 1.34, 2.9], .028, COL.black, 6); tube(K.P, M, [[3.4, .86, 3.0], [3.4, .88, 3.2], [3.4, .76, 3.27]], .03, 7, mul(COL.red, .9));
  // sand buckets on a rack, NO SMOKING board, sandbag wall, drums
  for (const x of [4.2, 5.4]) box(K.W, A(x, .72, 1.1), .09, 1.45, .09, woodC(R), .01); box(K.W, A(4.8, 1.38, 1.1), 1.5, .1, .06, woodC(R), .008); decal(K.D, A(4.8, 1.38, 1.135), .25, .098, 'fire');
  for (let i = 0; i < 3; i++) { const m = A(4.42 + i * .38, 1.0, 1.16, R() * 6); lathe(K.P, m, [[0, 0], [.095, 0], [.135, .25], [.135, .25], [.125, .25], [.09, .012], [0, .012]], 14, (ii) => mul(COL.red, ii > 3 ? .6 : 1)); tube(K.P, m, [[-.13, .25, 0], [-.09, .34, 0], [0, .375, 0], [.09, .34, 0], [.13, .25, 0]], .006, 4, COL.steel, false); }
  box(K.W, A(-4.3, 1.0, 4.1), .08, 2.0, .08, woodC(R), .01); box(K.W, A(-4.3, 1.62, 4.15), .96, .58, .03, COL.white, .004); decal(K.D, A(-4.3, 1.62, 4.17), .94, .56, 'nosmoke', wr ? .6 : 1);
  bagWall(K.P, R, B.elements[12] - 5.05, B.elements[14] + 2.5, B.elements[12] - 5.05, B.elements[14] - 1.3, 4, COL.burlap); bagWall(K.P, R, B.elements[12] - 4.85, B.elements[14] + 2.75, B.elements[12] - 2.7, B.elements[14] + 3.35, 3, COL.burlap);
  for (let i = 0; i < 3; i++) bag(K.P, A(-3.6 + i * .7 + R() * .2, .09, 3.9 + R() * .3, R() * 3), .62, .19, .33, tone(COL.burlap, R, .1), 77 + i);
  for (const [x, z, c, ly] of [[5.7, -1.3, COL.olive, 0], [6.35, -.95, COL.oliveD, 0], [6.05, -1.95, COL.red, 0], [7.0, -.2, COL.olive, 1], [-4.2, -2.6, C('#3d4a5a'), 0], [-4.9, -2.9, COL.oliveD, 0]]) drum(K, A(x, 0, z, R() * 6), c, R, !!ly);
  if (wr) { const bx = B.elements[12], bz = B.elements[14], sf = (x, y, z) => sst(5.6, 1.5, Math.hypot(x - bx - .3, (y - 2.9) * .8, z - bz)) * (.6 + .9 * fbm(x * 1.1 + 3, (z + y * .7) * 1.1 + 7, 3)); for (const g of [K.P, K.W]) sootify(g, sf); }
}

// ── HANGAR: wooden front, arched roof of corrugated iron, sliding doors half open, dark inside ──
const HW = 8.5, HD = 11, HR = 9.13, HCY = -.93, HTE = 1.246, HDOOR = 5.45;
export const roofY = x => HCY + Math.sqrt(Math.max(HR * HR - x * x, 0));
export function buildHangar(K, B, wr, R) {
  const A = at(B), M = A(), back = mul(COL.wdD, .3), wc = () => tone(mix3(COL.hangar, COL.wdL, .2 * R()), R, .1), z0 = -HD - .3, NS = 16, NP = 10, pl = (2 * HD + 1.2) / NP, bx = 1, bz = 5, e = M.elements;
  // roof: sheets of corrugated iron (waves run across the arch), each with its own tone; destroyed: a hole and peeled sheets
  for (let s = 0; s < NS; s++) for (let p = 0; p < NP; p++) { const t0 = -HTE + s * 2 * HTE / NS, t1 = t0 + 2 * HTE / NS, za = z0 + p * pl, zb = za + pl + .03, xc = HR * Math.sin((t0 + t1) / 2), dp = Math.hypot((xc - bx) / 5.2, ((za + zb) / 2 - bz) / 6.2);
    if (wr && dp < .78) continue; const peel = wr ? clamp((1.42 - dp) / .64) : 0, piv = xc > bx ? t1 : t0, c = mix3(tone(COL.galv, R, .1), COL.rust, R() < .16 ? .25 + .3 * R() : .04 * R()), dr = ((s + p) % 2) * .014 + R() * .004, id = [];
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= 3; i++) { const t = lerp(t0, t1, i / 3), z = j ? zb : za, lift = peel * Math.abs(t - piv) * HR * (.55 + .5 * hash2(s * 3.1 + j, p * 1.7)) + (wr ? peel * .25 * j : 0), r = HR + dr + lift, sx = Math.sin(t), cy = Math.cos(t), x = sx * r, y = HCY + cy * r;
      id.push(K.C.vert(e[0] * x + e[8] * z + e[12], y, e[2] * x + e[10] * z + e[14], e[0] * sx, cy, e[2] * sx, c[0], c[1], c[2], z, t * HR)); }
    for (let i = 0; i < 3; i++) { const a = id[i], b = id[i + 1], d = id[4 + i], f = id[5 + i]; K.C.tri(a, d, f); K.C.tri(a, f, b); } }
  // ribs and purlins under the iron
  for (let k = 0; k <= 10; k++) tube(K.W, M, Array.from({ length: 17 }, (_, i) => { const t = lerp(-HTE + .03, HTE - .03, i / 16); return [Math.sin(t) * (HR - .14), HCY + Math.cos(t) * (HR - .14), -HD + .1 + k * (2 * HD - .2) / 10]; }), .065, 5, mul(COL.wdD, .8), false);
  for (const t of [-.95, -.48, 0, .48, .95]) box(K.W, A(Math.sin(t) * (HR - .22), HCY + Math.cos(t) * (HR - .22), 0, 0, 0, -t), .09, .1, 2 * HD, mul(COL.wdD, .85), .01);
  // dark inside: lining of the vault and a floor that darkens from the sill
  { const p = [], ix = [], n = 14; for (let i = 0; i <= n; i++) { const t = lerp(-HTE, HTE, i / n); p.push(Math.sin(t) * (HR - .32), HCY + Math.cos(t) * (HR - .32), -HD + .06, Math.sin(t) * (HR - .32), HCY + Math.cos(t) * (HR - .32), HD - .06); if (i) { const a = (i - 1) * 2; ix.push(a, a + 2, a + 3, a, a + 3, a + 1); } } put(K.K, M, p, ix, [0, 0, 0]); }
  { const p = [], ix = [], n = 14, r = HR - .34; for (let i = 0; i <= n; i++) { const t = lerp(-HTE + .02, HTE - .02, i / n); p.push(Math.sin(t) * r, 0, -HD + .1, Math.sin(t) * r, HCY + Math.cos(t) * r, -HD + .1); if (i) { const a = (i - 1) * 2; ix.push(a, a + 2, a + 3, a, a + 3, a + 1); } }
    const b = p.length / 3; p.push(HW - .1, 0, -HD, HW - .1, 0, HD, HW - .1, 2.5, HD, HW - .1, 2.5, -HD, -HW + .1, 0, HD, -HW + .1, 0, -HD, -HW + .1, 2.5, -HD, -HW + .1, 2.5, HD); ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 4, b + 5, b + 6, b + 4, b + 6, b + 7); put(K.K, M, p, ix, [0, 0, 0]); }
  { const p = [], ix = [], cs = [], n = 16; for (let j = 0; j <= n; j++) { const z = lerp(-HD + .1, HD + .02, j / n), k = lerp(.045, .8, sst(6.8, 11, z)); for (const x of [-HW + .1, 0, HW - .1]) { p.push(x, .015, z); cs.push(mul(COL.concrete, k * (wr ? .5 : 1))); } if (j) { const a = (j - 1) * 3; for (const o of [0, 1]) ix.push(a + o, a + o + 3, a + o + 4, a + o, a + o + 4, a + o + 1); } } put(K.P, M, p, ix, cs); }
  // walls
  const win = [-8, -4, 0, 4, 8], sideHoles = win.map(x => [x - .6, .95, x + .6, 1.85]);
  for (const sg of [-1, 1]) { const Wm = A(sg * HW, 0, 0, sg * PI / 2); wall(K.W, Wm, 2 * HD, 2.42, { pw: .24, R, col: wc, back, holes: sideHoles }); for (const x of win) windowAt(K, Wm.clone().multiply(M4(x, 1.4, 0)), 1.2, .9, 3, 2); box(K.P, A(sg * (HW + .02), .11, 0), .12, .22, 2 * HD + .1, mul(COL.concrete, .9), .02); }
  wall(K.W, A(0, 0, -HD, PI), 2 * HW, 0, { pw: .25, R, col: wc, back, top: x => roofY(x) - .12 });
  const fh = [[-4.5, 0, 4.5, HDOOR], [-7.7, 1.25, -5.7, 2.35], [5.7, 1.25, 7.7, 2.35]]; if (wr) fh.push([-2.3, HDOOR + .2, 3.3, 8.4]);
  wall(K.W, A(0, 0, HD), 2 * HW, 0, { pw: .25, R, col: wc, back, holes: fh, top: x => roofY(x) - .12 });
  for (const sx of [-1, 1]) { windowAt(K, A(sx * 6.7, 1.8, HD), 2.0, 1.1, 4, 2); box(K.W, A(sx * 4.62, HDOOR / 2, HD + .05), .26, HDOOR, .16, wc(), .012); }
  box(K.W, A(0, HDOOR + .15, HD + .06), 9.6, .3, .18, tone(COL.wdD, R, .1), .015); box(K.P, A(0, HDOOR + .02, HD + .23), 18.4, .09, .11, mul(COL.steel, .6), .008);
  for (let x = -9; x <= 9; x += 2) box(K.P, A(x, HDOOR + .1, HD + .14), .06, .2, .16, mul(COL.steel, .6), .006);
  if (!wr) decal(K.D, A(0, 6.95, HD + .04), 1.05, 1.62, 'two');
  // doors: two plank leaves with a frame and diagonal braces, each slid half open
  for (const sx of [-1, 1]) { const tilt = wr && sx > 0 ? .13 : 0, Dm = A(sx * 4.5 + (tilt ? .5 : 0), tilt ? -.1 : .03, HD + .25 + (tilt ? .25 : 0), tilt ? -.12 : 0, tilt ? -.06 : 0, tilt), F = at(Dm), dc = () => tone(COL.door, R, .09);
    wall(K.W, Dm, 4.5, 5.32, { pw: .25, R, col: dc, back });
    for (const y of [.13, 2.66, 5.19]) box(K.W, F(0, y, .035), 4.5, .24, .05, tone(mul(COL.door, .86), R, .06), .008); for (const x of [-2.15, 2.15]) box(K.W, F(x, 2.66, .035), .2, 5.32, .05, tone(mul(COL.door, .86), R, .06), .008);
    for (const y of [1.4, 3.92]) box(K.W, F(0, y, .03, 0, 0, sx * Math.atan2(2.3, 4.1) * (y > 2.6 ? -1 : 1)), 4.66, .18, .04, tone(mul(COL.door, .9), R, .06), .008);
    for (const x of [-1.6, 1.6]) rod(K.P, Dm, [x, 5.36, -.06], [x, 5.36, .06], .09, mul(COL.steel, .7), 10); box(K.P, F(sx * -2.0, 1.25, .08), .05, .5, .05, COL.black, .01); }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) box(K.P, A(-4.8 + i * 2.4, 0, HD + 1.55 + j * 3.0), 2.36, .09, 2.96, tone(COL.concrete, R, .07), .02);
  if (wr) { const ox = e[12], oz = e[14], sf = (x, y, z) => { const lx = x - ox, lz = z - oz; return Math.max(sst(9.5, 2.2, Math.hypot(lx - bx, (y - 8) * 1.1, lz - bz)), sst(4.5, .5, Math.hypot(lx * .55, y - HDOOR - .4, lz - HD - .2)) * .9) * (.6 + .9 * fbm(x * .8 + 3, (z + y * .7) * .8 + 7, 3)); };
    for (const g of [K.C, K.W, K.P]) sootify(g, sf); }
}

// ── CONTROL TOWER: plank ground floor, glazed cab with a walkway and railing, outside stairs along the south wall, roof with a wide eave ──
export function buildTower(K, B, R, group, mats) {
  const A = at(B), S = 2, H1 = 3, back = mul(COL.wdD, .3), wc = () => tone(mix3(COL.cream, COL.wdL, .2 * R()), R, .08), o = h => ({ vert: false, pw: .19, R, col: wc, back, holes: h || [] }), trim = mul(COL.olive, 1.05);
  wall(K.W, A(0, 0, S), 4, H1, o([[-1.55, 1.1, -.65, 2.0]])); wall(K.W, A(S, 0, 0, PI / 2), 4, H1, o([[-.47, 0, .47, 2.06]])); wall(K.W, A(0, 0, -S, PI), 4, H1, o()); wall(K.W, A(-S, 0, 0, -PI / 2), 4, H1, o([[-.5, 1.1, .5, 2.0]]));
  windowAt(K, A(-1.1, 1.55, S), .9, .9); windowAt(K, A(-S, 1.55, 0, -PI / 2), 1.0, .9); plank(K.W, A(S + .012, 1.03, 0, PI / 2), .92, 2.04, trim); rod(K.M, A(), [S + .03, 1.0, -.33], [S + .08, 1.0, -.33], .025, COL.steel, 6);
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) { box(K.W, A(sx * S, H1 / 2, zParam * S), .13, H1, .13, COL.white, .012); box(K.W, A(sx * 2.9, H1 / 2 - .05, zParam * 2.9), .14, H1 - .1, .14, tone(COL.wdD, R, .1), .012); }
  // walkway
  for (let i = 0; i < 30; i++) box(K.W, A(0, H1 + .02, -2.9 + i * .2), 6.0, .04, .192, woodC(R), .005, { uo: R() * 5 });
  for (const s of [-1, 1]) { box(K.W, A(0, H1 - .08, s * 2.93), 6.1, .16, .09, mul(COL.wdD, .9), .01); box(K.W, A(s * 2.93, H1 - .08, 0), .09, .16, 6.1, mul(COL.wdD, .9), .01); }
  // cab: parapet, posts, glass, cornice
  const Y0 = H1 + .04;
  for (let k = 0; k < 4; k++) { const F = at(A(0, 0, 0, k * PI / 2)); wall(K.W, F(0, Y0, S), 4, .95, o());
    for (let i = 0; i <= 4; i++) box(K.W, F(-2 + i, Y0 + 1.6, S), i % 4 ? .07 : .13, 1.3, i % 4 ? .07 : .13, COL.white, .008); for (let i = 0; i < 4; i++) plank(K.G, F(-1.5 + i, Y0 + 1.6, S - .02), .93, 1.3, GLASS, { bev: 0 });
    box(K.W, F(0, Y0 + .97, S + .02), 4.2, .06, .12, COL.white, .008); box(K.W, F(0, Y0 + 2.36, S), 4.2, .22, .13, trim, .01);
    // railing (a gap at the stairs on the south)
    const x1 = k === 0 ? 1.95 : 2.95; for (let x = -2.95; x <= x1 + .01; x += (x1 + 2.95) / 4) box(K.W, F(x, H1 + .56, 2.95), .07, 1.04, .07, COL.white, .008); for (const y of [.58, 1.06]) box(K.W, F((x1 - 2.95) / 2, H1 + y, 2.95), x1 + 2.95, .055, .055, COL.white, .008);
    // roof: a low pyramid with a wide eave, a dark soffit below
    const ye = Y0 + 2.48, c = tone(C('#4b5346'), R, .06); put(K.P, F(), [-2.85, ye, 2.85, 2.85, ye, 2.85, 0, ye + 1.05, 0], [0, 1, 2], c); box(K.W, F(0, ye - .04, 2.83), 5.7, .13, .04, COL.white, .006); }
  box(K.W, A(0, Y0 + 2.42, 0), 5.6, .03, 5.6, mul(COL.wdD, .45), .004);
  // stairs
  for (let i = 0; i < 15; i++) box(K.W, A(-1.15 + (i + .5) * .27, (i + 1) * .2 - .02, 3.5), .29, .04, .86, woodC(R), .005);
  for (const z of [3.06, 3.94]) box(K.W, A(.875, 1.4, z, 0, 0, .6375), 5.1, .2, .05, tone(COL.wdD, R, .08), .008);
  for (let i = 0; i < 15; i += 3.5) { const x = -1.15 + (i + .5) * .27, y = (i + 1) * .2; box(K.W, A(x, y + .5, 3.97), .055, 1.0, .055, COL.white, .006); } box(K.W, A(.875 + .14, 1.5 + .96, 3.97, 0, 0, .6375), 5.1, .055, .055, COL.white, .008);
  rod(K.P, A(), [1.7, Y0 + 3.0, -1.7], [1.7, Y0 + 5.6, -1.7], .012, COL.steel, 5); lathe(K.P, A(-1.5, Y0 + 3.02, 1.2), [[.1, 0], [.1, .1], [.07, .2], [0, .23]], 10, COL.red);
  const e = A().elements; return buildWindsock(K, group, mats, e[12], Y0 + 3.5, e[14], 2.3, 1.2, .18);
}

// ── BARRACKS: a long low hut on footings, gable roof of tar paper with battens, a covered entrance ──
const BL = 8, BW = 2.8, FY = .35, WH = 2.5, RISE = 1.25, EV = .55;
export function buildHut(K, B, R, px = 0) {
  const A = at(B), back = mul(COL.wdD, .3), wc = () => tone(mix3(COL.cream, COL.wdL, .25 * R()), R, .08), SL = Math.hypot(BW + EV, (BW + EV) * RISE / BW), phi = Math.atan(RISE / BW), yr = FY + WH + RISE, ws = [-6.3, -4.1, -1.9, 1.9, 4.1, 6.3], wn = [-6.3, -3.8, -1.3, 1.3, 3.8, 6.3];
  for (let i = 0; i < 9; i++) for (const z of [-2.5, 2.5]) box(K.P, A(-7.6 + i * 1.9, .15, z), .36, .42, .36, tone(COL.concrete, R, .06), .02);
  box(K.W, A(0, FY - .07, 0), 2 * BL, .14, 2 * BW, mul(COL.wdD, .8), .01);
  wall(K.W, A(0, FY, BW), 2 * BL, WH, { vert: false, pw: .19, R, col: wc, back, holes: [[px - .5, 0, px + .5, 2.06], ...ws.map(x => [x - .45, .95, x + .45, 2.0])] }); for (const x of ws) windowAt(K, A(x, FY + 1.475, BW), .9, 1.05);
  wall(K.W, A(0, FY, -BW, PI), 2 * BL, WH, { vert: false, pw: .19, R, col: wc, back, holes: wn.map(x => [x - .45, .95, x + .45, 2.0]) }); for (const x of wn) windowAt(K, A(-x, FY + 1.475, -BW, PI), .9, 1.05);
  for (const sg of [-1, 1]) { const Wm = A(sg * BL, FY, 0, sg * PI / 2); wall(K.W, Wm, 2 * BW, 0, { pw: .22, R, col: wc, back, top: x => WH + RISE * (1 - Math.abs(x) / BW) - .03, holes: [[-.45, 1.0, .45, 1.9]] }); windowAt(K, Wm.clone().multiply(M4(0, 1.45, 0)), .9, .9); }
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) box(K.W, A(sx * BL, FY + WH / 2, zParam * BW), .11, WH, .11, COL.white, .01);
  for (const sg of [1, -1]) { const Ms = A(0, yr - (BW + EV) * RISE / BW / 2, sg * (BW + EV) / 2, sg > 0 ? 0 : PI, phi - PI / 2, 0), F = at(Ms), n = 18, w = (2 * BL + .9) / n;
    box(K.W, F(0, 0, -.03), 2 * BL + .9, SL, .05, mul(COL.wdD, .7), .006);
    for (let i = 0; i < n; i++) plank(K.P, F(-BL - .45 + (i + .5) * w, 0, 0), w - .008, SL, tone(COL.tar, R, .14), { bev: .004 });
    for (let i = 0; i <= n; i++) box(K.W, F(-BL - .45 + i * w, 0, .012), .04, SL, .022, tone(mul(COL.wdD, .9), R, .1), .004);
    for (let x = -BL; x <= BL + .01; x += .8) box(K.W, F(x, -SL / 2 + .32, -.1), .05, .62, .09, tone(COL.wd, R, .1), .006);
    box(K.W, F(0, -SL / 2 + .02, -.05), 2 * BL + .9, .04, .13, COL.white, .006); for (const sx of [-1, 1]) box(K.W, F(sx * (BL + .44), 0, -.04), .035, SL, .13, COL.white, .006); }
  box(K.P, A(0, yr + .015, 0), 2 * BL + .9, .05, .36, mul(COL.tar, 1.25), .012);
  rod(K.P, A(), [4.6, yr - .8, -1.2], [4.6, yr + .55, -1.2], .08, mul(COL.steel, .55), 8); lathe(K.P, A(4.6, yr + .6, -1.2), [[.16, 0], [0, .12]], 10, mul(COL.steel, .5));
  // covered entrance
  for (let i = 0; i < 6; i++) box(K.W, A(px, FY - .022, BW + .15 + i * .26), 2.6, .045, .252, woodC(R), .005, { uo: R() * 4 });
  for (const s of [-1, 1]) { box(K.W, A(px + s * 1.2, FY + 1.05, BW + 1.44), .09, 2.1, .09, COL.white, .01); box(K.W, A(px + s * 1.2, .16, BW + 1.44), .2, .36, .2, COL.concrete, .015); }
  box(K.W, A(px, FY + 2.13, BW + 1.44), 2.75, .1, .1, COL.white, .01); box(K.W, A(px, FY + 2.3, BW + .86, 0, .192, 0), 3.0, .04, 1.78, mul(COL.wdD, .7), .006); plank(K.P, A(px, FY + 2.326, BW + .86, 0, .192 - PI / 2, 0), 3.0, 1.78, tone(COL.tar, R, .1), { bev: .004 });
  box(K.W, A(px, .22, BW + 1.74), 1.8, .045, .28, woodC(R), .006); box(K.W, A(px, .1, BW + 2.02), 1.8, .045, .28, woodC(R), .006);
  plank(K.W, A(px, FY + 1.04, BW + .014), .96, 2.04, mul(COL.olive, 1.05)); rod(K.M, A(), [px + .36, FY + 1.0, BW + .02], [px + .36, FY + 1.0, BW + .07], .025, COL.steel, 6);
  for (const s of [-1, 1]) box(K.W, A(px + s * .53, FY + 1.05, BW + .03), .09, 2.14, .05, COL.white, .006); box(K.W, A(px, FY + 2.12, BW + .03), 1.15, .09, .05, COL.white, .006);
}

// ── WATER TOWER: wooden tower with braces, a stave tank with hoops, a conical roof ──
export function buildWaterTower(K, B, R) {
  const A = at(B), M = A(), HT = 6.4, cr = y => lerp(1.8, 1.35, y / HT), leg = mul(COL.wdD, .95);
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) rod(K.W, M, [sx * 1.8, -.05, zParam * 1.8], [sx * 1.35, HT, zParam * 1.35], .1, tone(leg, R, .08), 6);
  for (let k = 0; k < 4; k++) { const F = A(0, 0, 0, k * PI / 2); for (const [ya, yb] of [[.15, 3.1], [3.3, 6.25]]) { rod(K.W, F, [-cr(ya), ya, cr(ya)], [cr(yb), yb, cr(yb)], .038, tone(COL.wd, R, .1), 5); rod(K.W, F, [cr(ya), ya, cr(ya)], [-cr(yb), yb, cr(yb)], .038, tone(COL.wd, R, .1), 5); }
    for (const y of [3.2, 6.3]) rod(K.W, F, [-cr(y), y, cr(y)], [cr(y), y, cr(y)], .055, leg, 5); }
  box(K.W, A(0, HT + .08, 0), 3.5, .12, 3.5, tone(COL.wd, R, .08), .012);
  lathe(K.W, M, [[0, HT + .14], [1.5, HT + .14], [1.5, HT + .14], [1.52, HT + 2.5], [1.52, HT + 2.5], [1.4, HT + 2.5]], 40, (i, j) => mul(mix3(COL.wd, COL.wdL, .3 + .5 * hash2(j * 1.3, 4.1)), .82 + .26 * hash2(j * 3.7, 1.9)));
  for (const y of [.35, 1.25, 2.15]) lathe(K.P, M, [[1.5, HT + .14 + y], [1.54, HT + .14 + y], [1.54, HT + .22 + y], [1.5, HT + .22 + y]], 40, mul(COL.steel, .55));
  lathe(K.P, M, [[1.8, HT + 2.46], [0, HT + 3.4]], 24, (i, j) => mul(COL.tar, 1.1 + .25 * hash2(j, 2.2))); lathe(K.K, M, [[0, HT + 2.47], [1.78, HT + 2.45]], 24, [0, 0, 0]); rod(K.P, M, [0, HT + 3.38, 0], [0, HT + 3.75, 0], .03, COL.steel, 6);
  rod(K.P, M, [0, 0, 0], [0, HT + .1, 0], .075, mul(COL.steel, .7), 8); ladder(K, A(0, 0, 1.93, 0, -.07, 0), HT + .2, .4, mul(COL.steel, .8));
}

// ── FLAGPOLE: mast, a ring of whitewashed stones; the cloth waves in the shader ──
export function buildFlag(K, group, mats, x, z) {
  const M = M4(x, 0, z), H = 8.6; rod(K.P, M, [0, 0, 0], [0, H, 0], .065, COL.white, 10, .035); lathe(K.M, M4(x, H, z), [[0, 0], [.07, .04], [.08, .09], [.05, .15], [0, .17]], 12, C('#c9a54a')); box(K.P, M4(x, .1, z), .55, .2, .55, COL.concrete, .03);
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.2832; lathe(K.P, M4(x + Math.cos(a) * 1.25, -.02, z + Math.sin(a) * 1.25, a * 3), [[.17, 0], [.15, .09], [.08, .15], [0, .16]], 8, mul(COL.white, .9 + .1 * hash2(i, 3))); }
  const nx = 22, ny = 10, w = 1.9, h = 1.15, pos = [], uv = [], col = [], aw = [], idx = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(.05 + i / nx * w, j / ny * h, 0); uv.push(i / nx, j / ny); col.push(1, 1, 1); aw.push(i / nx * w, .085, j / ny * 1.6); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mats.flagM); m.position.set(x, H - h - .12, z); m.rotation.y = Math.atan2(-WIND[1], WIND[0]); m.castShadow = true; m.name = 'flag'; group.add(m); return m;
}

// ── GATE: guard hut, striped barrier, a sign board (o.sign); a fence of posts and ropes ──
export function buildGate(K, R) {
  { const A = at(M4(-7.25, 0, -27.7, PI / 2)), back = mul(COL.wdD, .3), wc = () => tone(COL.white, R, .06), o = { pw: .16, R, col: wc, back };
    wall(K.W, A(0, 0, -.575, PI), 1.15, 2.2, o); wall(K.W, A(.575, 0, 0, PI / 2), 1.15, 2.2, o); wall(K.W, A(-.575, 0, 0, -PI / 2), 1.15, 2.2, o);
    put(K.K, A(), [-.55, 0, -.54, .55, 0, -.54, .55, 2.2, -.54, -.55, 2.2, -.54, -.54, 0, .57, -.54, 0, -.54, -.54, 2.2, -.54, -.54, 2.2, .57, .54, 0, -.54, .54, 0, .57, .54, 2.2, .57, .54, 2.2, -.54], [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11], [0, 0, 0]);
    for (const s of [-1, 1]) box(K.W, A(s * .575, 1.1, .575), .1, 2.2, .1, mul(COL.olive, 1.05), .01); box(K.W, A(0, 2.14, .575), 1.25, .14, .1, mul(COL.olive, 1.05), .01); box(K.W, A(0, .03, 0), 1.2, .06, 1.2, COL.wdD, .008);
    for (let k = 0; k < 4; k++) put(K.P, A(0, 0, 0, k * PI / 2), [-.9, 2.2, .9, .9, 2.2, .9, 0, 2.75, 0], [0, 1, 2], tone(C('#4b5346'), R, .06)); box(K.W, A(0, 2.18, 0), 1.76, .03, 1.76, mul(COL.wdD, .45), .004); }
  { const A = at(M4(-6.3, 0, -26.75)); box(K.P, A(0, .58, 0), .17, 1.16, .17, COL.white, .015); box(K.P, A(0, .06, 0), .4, .12, .4, COL.concrete, .02); const F = at(A(0, 1.08, .14, 0, 0, .03));
    for (let i = 0; i < 10; i++) box(K.P, F(-.1 + (i + .5) * .52, 0, 0), .52, .095, .095, i % 2 ? COL.white : COL.red, .006); box(K.P, F(-.62, 0, 0), .55, .12, .12, COL.white, .01); box(K.P, F(-.78, -.02, 0), .34, .32, .2, mul(COL.steel, .55), .02);
    box(K.P, A(5.05, .5, .14), .12, 1.0, .12, COL.white, .012); for (const s of [-1, 1]) box(K.P, A(5.05, 1.08, .14 + s * .08), .1, .2, .03, COL.white, .006); }
  { const A = at(M4(.45, 0, -27.7, -.12)); for (const s of [-1, 1]) box(K.W, A(s * .95, 1.15, 0), .1, 2.3, .1, woodC(R), .012); box(K.W, A(0, 1.86, .03), 2.06, .7, .04, COL.cream, .006); decal(K.D, A(0, 1.86, .056), 2.0, .667, 'army'); }
  const posts = []; for (let x = -46; x <= -10; x += 4) posts.push([x, -27.2]); posts.push(null); for (let x = 3.5; x <= 55.5; x += 4) posts.push([x, -27.2]); for (let z = -31.2; z >= -82; z -= 4) posts.push([55.5, z]); posts.push(null, [-46, -27.2, 1]); for (let z = -31.2; z >= -82; z -= 4) posts.push([-46, z]);
  posts.forEach((p, i) => { if (!p) return; if (!p[2]) box(K.W, M4(p[0], .72, p[1], (R() - .5) * .3, (R() - .5) * .04, (R() - .5) * .04), .11, 1.56, .11, tone(mix3(COL.wdD, COL.wd, .5), R, .12), .012); const q = posts[i + 1]; if (!q) return;
    for (const y of [1.32, .82]) tube(K.P, M4(), [[p[0], y, p[1]], [(p[0] + q[0]) / 2, y - .05, (p[1] + q[1]) / 2], [q[0], y, q[1]]], .013, 4, COL.black, false); });
}

// ── TRUCK: olive, with a canvas cover; simple ──
export function buildTruck(K, B, R) {
  const A = at(B), ol = () => tone(COL.olive, R, .05), cv = COL.canvas;
  box(K.P, A(-.2, .74, 0), 5.7, .16, .95, mul(COL.oliveD, .7), .02);
  for (const [x, zs, w] of [[1.95, [-.98, .98], .26], [-1.35, [-.93, .93], .4], [-2.4, [-.93, .93], .4]]) for (const z of zs) wheelGeo(K, A(x, .47, z, z > 0 ? -PI / 2 : PI / 2), .47, w, COL.oliveD, false);
  box(K.P, A(.72, 1.52, 0), 1.5, 1.3, 2.05, ol(), .06); box(K.P, A(2.12, 1.22, 0), 1.45, .72, 1.25, ol(), .08); box(K.P, A(2.86, 1.2, 0), .06, .62, 1.05, mul(COL.oliveD, .55), .01);
  for (let i = 0; i < 7; i++) box(K.P, A(2.9, 1.2, -.42 + i * .14), .03, .56, .05, mul(COL.olive, 1.1), .006);
  for (const s of [-1, 1]) { box(K.P, A(2.05, 1.0, s * .93, 0, 0, 0), 1.15, .09, .46, ol(), .03); box(K.P, A(1.52, .82, s * .93, 0, 0, .9), .5, .08, .46, ol(), .02); box(K.P, A(2.62, .86, s * .93, 0, 0, -.75), .42, .08, .46, ol(), .02);
    lathe(K.P, A(2.86, 1.12, s * .82, PI / 2, PI / 2, 0), [[.12, 0], [.12, .08], [.1, .1], [0, .11]], 12, (i) => i > 1 ? C('#d9d2b0') : COL.oliveD);
    plank(K.G, A(.75, 1.85, s * 1.03, s > 0 ? 0 : PI), .85, .5, GLASS, { bev: 0 }); }
  plank(K.G, A(1.475, 1.85, 0, PI / 2), 1.8, .52, GLASS, { bev: 0 }); box(K.P, A(3.02, .72, 0), .1, .17, 2.2, mul(COL.oliveD, .8), .02);
  box(K.P, A(-1.78, 1.02, 0), 3.4, .1, 2.2, mul(COL.oliveD, .8), .01); for (const s of [-1, 1]) wall(K.W, A(-1.78, 1.07, s * 1.1, s > 0 ? 0 : PI), 3.4, .62, { vert: false, pw: .2, R, col: ol, back: mul(COL.oliveD, .5) });
  wall(K.W, A(-3.48, 1.07, 0, -PI / 2), 2.2, .62, { vert: false, pw: .2, R, col: ol, back: mul(COL.oliveD, .5) });
  { const p = [], ix = [], cs = [], nx = 8, na = 12; for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { const a = j / na * PI, x = -3.5 + i / nx * 3.44, sag = 1 - .05 * Math.abs(Math.sin(i / nx * PI * 4)) * Math.sin(a); p.push(x, 1.66 + Math.sin(a) * 1.0 * sag, Math.cos(a) * 1.12); cs.push(mul(cv, (.86 + .2 * hash2(i * 1.3, j * 2.1)) * (.9 + .1 * Math.sin(a)))); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + 1, c = a + na + 1, d = c + 1; ix.push(a, d, b, a, c, d); } put(K.P, A(), p, ix, cs);
    for (const [x, sg] of [[-3.5, -1], [-.06, 1]]) { const q = [x, 1.66, 0], jx = []; for (let j = 0; j <= na; j++) { const a = j / na * PI; q.push(x, 1.66 + Math.sin(a), Math.cos(a) * 1.12); if (j) { if (sg > 0) jx.push(0, j + 1, j); else jx.push(0, j, j + 1); } } put(K.P, A(), q, jx, mul(cv, .8)); } }
}

// ── layout of the whole base. S = { stat, tank, tankW, hang, hangW } collectors; returns the spots under the eaves and the tower windsock ──
export function buildBase(S, group, mats, R) {
  const [tx, tz] = rel(PX.fuelTank), [hx, hz] = rel(PX.hangar), [wx, wz] = rel(PX.tower), [bx, bz] = rel(PX.barracks), [fx, fz] = rel(PX.flag), K = S.stat;
  buildTank(S.tank, M4(tx, 0, tz), false, R); buildTank(S.tankW, M4(tx, 0, tz), true, R);
  buildHangar(S.hang, M4(hx, 0, hz), false, R); buildHangar(S.hangW, M4(hx, 0, hz), true, R);
  const sock = buildTower(K, M4(wx, 0, wz), R, group, mats); buildHut(K, M4(bx, 0, bz + 4), R, -1.5); buildHut(K, M4(bx + 4, 0, bz - 7), R, 2);
  buildWaterTower(K, M4(-33, 0, -60, .3), R); const flag = buildFlag(K, group, mats, fx, fz); buildGate(K, R); buildTruck(K, M4(27, 0, -37, 2.6), R);
  for (const [x, z, sx, sy, zParam, ry] of [[5.2, -49.6, 1.1, .8, .8, .1], [5.3, -49.5, .7, .55, .6, .5], [3.9, -49.9, .8, .6, .8, -.2], [25.2, -50.2, 1.2, .7, .9, .05], [26.4, -50.4, .7, .7, .7, .4], [3.6, -2.6, .7, .5, .55, .3], [-2.2, 28.6, .8, .5, .6, -.4], [31, -39.5, .9, .6, .7, .2], [-9.6, -66.5, .8, .6, .8, 0]])
    crate(K, M4(x, z === -49.5 ? .8 : 0, z, ry), sx, sy, zParam, R);
  for (const [x, z, c, ly] of [[24.3, -49.4, COL.olive, 0], [24.9, -48.8, COL.oliveD, 0], [23.9, -48.6, COL.red, 0], [6.4, -48.9, COL.oliveD, 0], [7.0, -49.3, C('#3d4a5a'), 0], [32.2, -40.4, COL.olive, 0], [4.3, -2.2, COL.olive, 0], [-10.4, -65.2, COL.oliveD, 1], [29.8, -34.2, COL.red, 0]]) drum(K, M4(x, 0, z, R() * 6), c, R, !!ly);
  // spots under the roofs (for small animals): hangar front overhang, side eaves, barracks and porch eaves, tower, guard hut
  const ev = [];
  for (let x = -6; x <= 6.01; x += 1.5) ev.push([hx + x, roofY(x) - .3, hz + HD + .45]); for (const s of [-1, 1]) for (const z of [-8, -2.7, 2.7, 8]) ev.push([hx + s * (HW + .1), 2.2, hz + z]);
  for (const [ox, oz, px] of [[bx, bz + 4, -1.5], [bx + 4, bz - 7, 2]]) { for (let x = -7; x <= 7.01; x += 1.75) ev.push([ox + x, FY + WH + .12, oz + BW + .26]); ev.push([ox + px - .8, FY + 2.2, oz + BW + .9], [ox + px + .8, FY + 2.2, oz + BW + .9]); }
  for (const x of [-2.2, -.8, .8, 2.2]) ev.push([wx + x, 5.38, wz + 2.4]); for (const z of [-1.2, 1.2]) ev.push([wx + 2.4, 5.38, wz + z]); ev.push([-7.25 + .7, 2.08, -27.7 - .3], [-7.25 + .7, 2.08, -27.7 + .3]);
  return { eaves: ev, sock, flag };
}
