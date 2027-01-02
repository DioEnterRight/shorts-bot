// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_range_deck.js: observation deck with sandbags, a test container (doors open 0-1), windsock, telegraph poles, a loose car wheel, crates and drums.
// Helper of sets/desert_range.js; everything in local range coordinates (see desert_range_kit.js).
import * as THREE from 'three';
import { lerp, clamp, hash2 } from '../core/util.js';
import { Geo, cbox, C, mul, mix3, M4, at, box, tone, put, lathe, tube, rod, plank, bag, bagWall, decal, decalPatch, uvOf, COL, WIND, ROAD, newKit, finishKit, meshOf } from './desert_range_kit.js';
import { RANGE, PX } from './desert_range_kit.js';

const PI = Math.PI, DK = RANGE.deck;
const woodC = (R, a = .5) => tone(mix3(COL.wd, COL.wdL, R() * a), R, .1);

// ── crate and drum (used by the base too) ──
export function crate(K, M, sx, sy, zParam, R, col = null) {
  const A = at(M), base = col || mix3(COL.wd, COL.wdL, .55 + .3 * R()); box(K.W, A(0, sy / 2, 0), sx - .03, sy - .03, zParam - .03, mul(COL.wdD, .5), .004);
  for (const [ry, w, d] of [[0, sx, zParam], [PI / 2, zParam, sx], [PI, sx, zParam], [-PI / 2, zParam, sx]]) { const F = at(A(0, 0, 0, ry)), n = Math.max(2, Math.round(sy / .16));
    for (let i = 0; i < n; i++) plank(K.W, F(0, (i + .5) * sy / n, d / 2), w - .012, sy / n - .008, tone(base, R, .1), { uo: R() * 4 });
    for (const sg of [-1, 1]) box(K.W, F(sg * (w / 2 - .045), sy / 2, d / 2 + .012), .085, sy, .024, tone(mul(base, .9), R, .08), .005); }
  const n = Math.max(2, Math.round(zParam / .17)); for (let i = 0; i < n; i++) plank(K.W, A(0, sy, -zParam / 2 + (i + .5) * zParam / n, 0, -PI / 2), sx - .012, zParam / n - .008, tone(base, R, .1), { uo: R() * 4 });
}
export function drum(K, M, col, R, lying = false) {
  const B = lying ? M.clone().multiply(M4(0, .3, 0, 0, 0, PI / 2)) : M, lid = mul(col, .8), rib = mul(col, 1.18);
  lathe(K.P, B, [[0, 0], [.28, 0], [.29, .012], [.29, .275], [.302, .285], [.302, .305], [.29, .315], [.29, .565], [.302, .575], [.302, .595], [.29, .605], [.29, .865], [.297, .88], [.286, .886], [.272, .862], [.272, .862], [0, .862]], 18,
    (i, j, r, y) => mul(i >= 14 ? lid : (i === 4 || i === 5 || i === 8 || i === 9 || i >= 11) ? rib : col, (.9 + .2 * hash2(j * 1.7 + col[0] * 91, i * 3.3)) * (.8 + .22 * y)));
  rod(K.P, B, [.17, .862, 0], [.17, .885, 0], .028, mul(col, .55), 8);
}

// ── OBSERVATION DECK ──
export function buildDeck(K) {
  const R = K.R, W = K.W, w = DK.w, d = DK.d, h = DK.h, nb = 30;
  for (let i = 0; i < nb; i++) box(W, M4(-w / 2 + (i + .5) * w / nb, h - .0225 - R() * .004, (R() - .5) * .03), w / nb - .008, .045, d + .08 + R() * .05, woodC(R), .006, { uo: R() * 5 });
  for (const z of [-1.4, 0, 1.4]) box(W, M4(0, h - .045 - .075, z), w - .05, .15, .09, mul(COL.wdD, .9), .01);
  for (const x of [-2.6, -.87, .87, 2.6]) for (const z of [-1.4, 1.4]) box(W, M4(x, .2, z), .13, .58, .13, tone(COL.wdD, R, .1), .012);
  for (const [x0, x1, z] of [[-2.6, -.87, -1.47], [.87, -.87, -1.47], [2.6, .87, 1.47], [-.87, .87, 1.47]]) { const len = Math.hypot(x1 - x0, .38); box(W, M4((x0 + x1) / 2, .26, z, 0, 0, Math.atan2(.38, x1 - x0)), len, .085, .03, tone(COL.wd, R, .1), .006); }
  // steps on the north side
  for (const [y, z] of [[.2, -2.06], [.4, -1.78]]) box(W, M4(1.5, y - .022, z), 1.2, .045, .29, woodC(R), .006);
  for (const x of [.93, 2.07]) box(W, M4(x, .25, -1.93, 0, -.7, 0), .045, .17, .92, tone(COL.wdD, R, .1), .006);
  // railing at the ends of the deck
  for (const sx of [-1, 1]) { for (const z of [-1.5, 0, 1.5]) box(W, M4(sx * 2.67, h + .53, z), .085, 1.06, .085, woodC(R, .3), .01); for (const y of [.56, 1.02]) box(W, M4(sx * 2.67, h + y, 0), .05, .09, 3.12, woodC(R, .6), .008); }
  // sandbag wall along the south edge (standing on the ground in front of the deck), bent back at the ends and stepping down
  const top = bagWall(K.P, R, -3.08, 1.86, 3.08, 1.86, 9, COL.burlap);
  for (const sx of [-1, 1]) { bagWall(K.P, R, sx * 3.02, 1.62, sx * 3.02, .98, 7, COL.burlap); bagWall(K.P, R, sx * 3.02, .98, sx * 3.02, .36, 4, COL.burlap); bagWall(K.P, R, sx * 3.05, .36, sx * 3.05, -.26, 2, COL.burlap); }
  for (let i = 0; i < 5; i++) bag(K.P, M4(-1.6 + i * .9 + (R() - .5) * .3, .09, 2.3 + R() * .25, (R() - .5) * .9, 0, 0), .62, .19, .33, tone(COL.burlap, R, .1), 400 + i);
  // crate with a field telephone (east end)
  crate(K, M4(2.05, h, -.95, .12), .62, .46, .46, R);
  { const A = at(M4(2.05, h + .46, -.95, .5)); box(K.P, A(0, .085, 0), .27, .17, .15, COL.oliveD, .012); box(K.P, A(0, .178, 0), .29, .02, .17, mul(COL.olive, 1.1), .006);
    tube(K.P, A(), [[-.11, .21, 0], [-.11, .245, 0], [.11, .245, 0], [.11, .21, 0]], .017, 8, COL.black); for (const sx of [-1, 1]) rod(K.P, A(), [sx * .11, .195, 0], [sx * .11, .225, 0], .034, COL.black, 10);
    rod(K.M, A(), [.135, .1, 0], [.19, .1, 0], .008, COL.steel, 6); rod(K.M, A(), [.19, .1, 0], [.19, .15, 0], .008, COL.steel, 6); rod(K.P, A(), [.19, .15, 0], [.225, .15, 0], .013, COL.black, 6);
    tube(K.P, M4(), [[1.98, h + .5, -.9], [1.9, h + .2, -1.2], [2.2, h + .02, -1.45], [2.5, h + .012, -1.66], [2.6, .3, -1.72], [2.9, .012, -1.9], [1.2, .012, -3.4], [-4, .012, -5.2], [-10.6, .012, -6]], .009, 5, COL.black, false); }
  // folding table with a thermos and enamel mugs (west end)
  { const A = at(M4(-1.95, h, -.85, -.08)), tc = woodC(R, .9); for (let i = 0; i < 4; i++) box(W, A(0, .72, -.24 + i * .16), .92, .024, .152, tone(tc, R, .07), .005, { uo: R() * 3 });
    for (const zParam of [-1, 1]) { for (const s of [-1, 1]) box(W, A(0, .355, zParam * .25, 0, 0, s * .78), 1.0, .035, .03, mul(COL.wd, .9), .005); box(W, A(0, .69, zParam * .25), .86, .035, .03, COL.wd, .005); }
    lathe(K.P, A(-.22, .732, .05), [[0, 0], [.047, 0], [.05, .012], [.05, .2], [.05, .2], [.043, .215], [.036, .23], [.036, .23], [.038, .29], [.038, .29], [0, .292]], 14, (i) => i < 4 ? C('#3e5a46') : i < 7 ? COL.steel : COL.white);
    for (const [x, z, a] of [[.08, .12, .4], [.26, -.08, 2.2], [.02, -.14, 4.4]]) { const m = A(x, .732, z, a); lathe(K.P, m, [[0, 0], [.036, 0], [.04, .01], [.042, .078], [.044, .08], [.044, .08], [.038, .08], [.038, .08], [.036, .012], [0, .012]], 14, (i) => i >= 4 && i <= 7 ? C('#2f4f8f') : COL.white);
      tube(K.P, m, [[0, .066, .04], [0, .07, .066], [0, .045, .076], [0, .022, .066], [0, .02, .04]], .0055, 5, COL.white, false); }
    box(K.P, A(.3, .736, .17, .3), .3, .006, .21, C('#d9cfae'), .002); }
  return { sandbagTop: top };
}

// ── WINDSOCK: pole + sock (cloth, waves in the shader) ──
export function buildWindsock(K, group, mats, x, y0, z, hgt, len = 1.5, r0 = .22) {
  rod(K.P, M4(x, y0, z), [0, 0, 0], [0, hgt, 0], .05, COL.white, 8, .03); lathe(K.P, M4(x, y0, z), [[0, 0], [.16, 0], [.13, .1], [0, .12]], 8, COL.concrete);
  const yaw = Math.atan2(-WIND[1], WIND[0]), A = at(M4(x, y0 + hgt - r0 - .04, z, yaw)); tube(K.M, A(), Array.from({ length: 13 }, (_, i) => [.07, Math.sin(i / 12 * 6.2832) * r0, Math.cos(i / 12 * 6.2832) * r0]), .012, 5, COL.steel, false); rod(K.M, A(), [0, r0, 0], [.07, r0, 0], .01, COL.steel, 5);
  const nx = 14, na = 12, pos = [], col = [], aw = [], idx = [], org = C('#d4622a'), wh = COL.white;
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= na; j++) { const s = i / nx, a = j / na * 6.2832, r = lerp(r0, r0 * .45, s); pos.push(.07 + s * len, Math.sin(a) * r, Math.cos(a) * r); const c = Math.floor(s * 5) % 2 ? wh : org; col.push(c[0], c[1], c[2]); aw.push(s * len, .1, 1.7); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + 1, c = a + na + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(aw, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mats.clothPlain); m.position.set(x, y0 + hgt - r0 - .04, z); m.rotation.y = yaw; m.castShadow = true; m.name = 'windsock'; group.add(m); return m;
}

// ── TELEGRAPH POLES along the road (west side), sagging wires ──
export function buildPoles(K, hAt) {
  const R = K.R, tops = []; let acc = 30, prev = ROAD[0];
  for (let i = 1; i < ROAD.length - 1; i++) { const p = ROAD[i]; acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; if (acc < 44 || Math.hypot(p[0], p[1]) > 1000) continue; acc = 0;
    const a = ROAD[i - 1], b = ROAD[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), px = -dz / l, pz = dx / l, x = p[0] + px * 5.6, z = p[1] + pz * 5.6, y = hAt(x, z) - .1, yaw = Math.atan2(-dz, dx), hgt = 7.3 + R() * .5, A = at(M4(x, y, z, yaw, (R() - .5) * .035, (R() - .5) * .035)), c = tone(mix3(COL.wdD, COL.wd, .4), R, .12);
    rod(K.W, A(), [0, 0, 0], [0, hgt, 0], .115, c, 8, .08); box(K.W, A(0, hgt - .55, .1), .09, .1, 1.8, tone(COL.wdD, R, .1), .01);
    for (const s of [-1, 1]) box(K.W, A(0, hgt - .85, s * .32, 0, s * .75, 0), .03, .05, .8, COL.wdD, .004);
    for (const s of [-.78, -.3, .3, .78]) { lathe(K.P, A(0, hgt - .5, .1 + s), [[0, 0], [.022, 0], [.036, .03], [.036, .06], [.022, .085], [0, .09]], 7, s * s > .3 ? C('#cfe0d6') : COL.white); }
    const e = A().elements, tp = s => new THREE.Vector3(e[8] * (.1 + s) + e[4] * (hgt - .42) + e[12], e[9] * (.1 + s) + e[5] * (hgt - .42) + e[13], e[10] * (.1 + s) + e[6] * (hgt - .42) + e[14]); tops.push([tp(-.78), tp(.78)]); }
  for (let i = 0; i < tops.length - 1; i++) for (const k of [0, 1]) { const a = tops[i][k], b = tops[i + 1][k], pts = []; for (let s = 0; s <= 8; s++) { const t = s / 8; pts.push([lerp(a.x, b.x, t), lerp(a.y, b.y, t) - 1.5 * 4 * t * (1 - t), lerp(a.z, b.z, t)]); } tube(K.P, M4(), pts, .011 + i * .0035, 4, COL.black, false); }
  return tops.length;
}

// ── TEST CONTAINER: an olive sheet-metal case (a fat bomb standing up) on a wooden cradle and pallet; the doors open like a cupboard, round cardboard trays inside ──
const cR = y => { const t = clamp(y / 1.5); return t < .55 ? lerp(.17, .5, Math.pow(Math.sin(t / .55 * PI / 2), .9)) : .5 * Math.pow(Math.max(Math.cos((t - .55) / .45 * PI / 2), 0), .55); };
const prof = (y0, y1, n, dr = 0) => Array.from({ length: n + 1 }, (_, i) => { const y = lerp(y0, y1, i / n); return [Math.max(cR(y) + dr, 0), y]; });
export function buildContainer(ctx, group, mats, R) {
  const P = PX.container, cx = P.x, cz = P.z, K = newKit(R), g = new THREE.Group(); g.position.set(cx, 0, cz); g.name = 'batContainer'; group.add(g);
  const yb = .3, D0 = .33, D1 = 1.28, HA = 1.36, body = at(M4(0, yb, 0)), ol = (i, j, r, y, a) => mul(COL.olive, (.86 + .2 * hash2(j * .37 + 5, i * .9)) * (.84 + .16 * y / 1.5) * (Math.abs(y - .2) < .03 || Math.abs(y - 1.38) < .03 ? .8 : 1));
  // pallet and cradle
  for (const z of [-.46, 0, .46]) box(K.W, M4(0, .07, z), 1.25, .1, .09, tone(COL.wdD, R, .1), .008);
  for (let i = 0; i < 7; i++) box(K.W, M4(-.54 + i * .18, .131, 0), .15, .022, 1.05, woodC(R), .005, { uo: R() * 3 });
  for (const s of [-1, 1]) { box(K.W, M4(0, .2, s * .4), .98, .115, .1, woodC(R, .3), .01); box(K.W, M4(s * .4, .2, 0), .1, .115, .7, woodC(R, .3), .01); box(K.W, M4(0, .5, s * .365), .92, .1, .09, woodC(R, .4), .01); box(K.W, M4(s * .365, .5, 0), .09, .1, .64, woodC(R, .4), .01);
    for (const t of [-1, 1]) { box(K.W, M4(s * .4, .36, t * .4), .1, .4, .1, tone(COL.wd, R, .1), .01); box(K.W, M4(s * .27, .59, t * .27, PI / 4 * s * t, 0, 0), .2, .07, .07, tone(COL.wdL, R, .1), .008); } }
  // shell: bottom, top and the back half of the door band
  lathe(K.P, body(), [[0, 0], [.17, 0], ...prof(0, D0, 5)], 36, ol); lathe(K.P, body(), prof(D1, 1.5, 9), 36, ol); lathe(K.P, body(), prof(D0, D1, 10), 24, ol, PI + HA, 3 * PI - HA);
  lathe(K.P, body(), [[.44, D1], [.44, D0]], 28, mul(COL.soot, 1.6));   // dark inner wall, wound inward: seen from the door opening it shows behind the trays lathe(K.P, body(), [[.44, D0 + .001], [0, D0 + .001]], 28, mul(COL.soot, 2)); lathe(K.P, body(), [[0, D1 - .001], [.44, D1 - .001]], 28, mul(COL.soot, 1.5));
  for (const [y, n] of [[.2, 22], [1.38, 18], [D0 - .04, 26], [D1 + .04, 26]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, r = cR(y) - .002; lathe(K.P, body(Math.sin(a) * r, y, Math.cos(a) * r, a, PI / 2), [[.014, 0], [.011, .007], [0, .01]], 6, mul(COL.oliveL, 1.05)); }
  for (const s of [-1, 1]) tube(K.P, body(), [[s * .47, .62, 0], [s * .56, .66, 0], [s * .585, .8, 0], [s * .56, .94, 0], [s * .47, .98, 0]], .017, 7, C('#6b4a33'));
  rod(K.M, body(), [0, 1.5, 0], [0, 1.56, 0], .03, COL.steel, 8); tube(K.M, body(), Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * 6.2832) * .05, 1.6 + Math.sin(i / 12 * 6.2832) * .05, 0]), .011, 5, COL.steel, false);
  // trays: 11 round cardboards stacked, a centre rod
  for (let i = 0; i < 11; i++) { const y = D0 + .05 + i * .081, c = tone(COL.card, R, .08); lathe(K.P, body(), [[0, y], [.385, y], [.385, y], [.39, y + .012], [.385, y + .034], [.385, y + .034], [0, y + .034]], 26, (ii, j) => mul(c, ii > 4 ? 1.06 : (j % 2 ? .62 : .95))); }
  rod(K.M, body(), [0, D0, 0], [0, D1, 0], .016, COL.steel, 6);
  const parts = finishKit(K, g, mats, 'cont');
  // doors: two leaves hinged on the sides (Y axis), turned by 115 deg at open = 1
  const leaves = [], [u0, v0, u1, v1] = uvOf('bats');
  for (const s of [1, -1]) { const KL = newKit(R), aH = PI - s * HA, hx = Math.sin(aH) * .5, hz = Math.cos(aH) * .5, piv = new THREE.Group(); piv.position.set(hx, yb, hz); g.add(piv);
    const a0 = s > 0 ? PI - HA : PI + .012, a1 = s > 0 ? PI - .012 : PI + HA, Mo = M4(-hx, 0, -hz), pr = prof(D0 + .006, D1 - .006, 10);
    lathe(KL.P, Mo, pr, 14, ol, a0, a1); lathe(KL.P, Mo, pr.map(q => [q[0] - .022, q[1]]).reverse(), 14, mul(COL.oliveL, .9), a0, a1);
    lathe(KL.P, Mo, [[pr[0][0] - .022, pr[0][1]], pr[0]], 14, COL.oliveD, a0, a1); lathe(KL.P, Mo, [pr[10], [pr[10][0] - .022, pr[10][1]]], 14, COL.oliveD, a0, a1);
    for (const a of [a0, a1]) { const p = [], ix = []; pr.forEach((q, i) => { p.push(Math.sin(a) * q[0], q[1], Math.cos(a) * q[0], Math.sin(a) * (q[0] - .022), q[1], Math.cos(a) * (q[0] - .022)); if (i) { const b = (i - 1) * 2; ix.push(b, b + 1, b + 3, b, b + 3, b + 2, b, b + 3, b + 1, b, b + 2, b + 3); } }); put(KL.P, Mo, p, ix, COL.oliveD); }
    for (const y of [.52, 1.1]) rod(KL.M, M4(), [0, y - .05, 0], [0, y + .05, 0], .02, COL.steel, 7);
    for (let i = 0; i < 9; i++) { const y = D0 + .06 + i * .104, a = s > 0 ? a1 - .05 : a0 + .05, r = cR(y) - .002; lathe(KL.P, Mo.clone().multiply(M4(Math.sin(a) * r, y, Math.cos(a) * r, a, PI / 2)), [[.013, 0], [.01, .007], [0, .01]], 6, COL.oliveL); }
    const sA = s > 0 ? 0 : .5; decalPatch(KL.D, (ss, t) => { const a = PI + .78 * (2 * (sA + ss * .5) - 1), y = lerp(.66, 1.0, t), r = cR(y) + .004; return [Math.sin(a) * r - hx, y, Math.cos(a) * r - hz, Math.sin(a), 0, Math.cos(a)]; }, 10, 3, [lerp(u0, u1, sA), v0, lerp(u0, u1, sA + .5), v1], 1.15);
    finishKit(KL, piv, mats, 'leaf'); leaves.push({ piv, s }); }
  const setOpen = o => { const a = clamp(o) * 2.0; for (const l of leaves) l.piv.rotation.y = -l.s * a; };
  setOpen(0);
  return { group: g, setOpen, mouth: new THREE.Vector3(P.x, yb + .8, P.z - .5), parts };
}

// ── WHEEL: tyre, olive disc, chrome hub cap; axle = local X axis. Geometry into K (P paint, M metal) ──
export function wheelGeo(K, M, r = .36, w = .19, hub = COL.olive, chrome = true) {
  const A = M.clone().multiply(M4(0, 0, 0, 0, 0, -PI / 2)), k = r / .36, h = w / 2, tb = C('#1d1d1e');
  lathe(K.P, A, [[.25 * k, -h * .9], [.31 * k, -h], [.345 * k, -h * .84], [r, -h * .52], [r, h * .52], [.345 * k, h * .84], [.31 * k, h], [.25 * k, h * .9]], 40, (i, j) => mul(tb, i === 3 || i === 4 ? (j % 2 ? 1.5 : .75) : i === 2 || i === 5 ? (j % 2 ? 1.25 : .9) : 1.1));
  lathe(K.P, A, [[.25 * k, h * .9], [.25 * k, h * .9], [.243 * k, h * .62], [.2 * k, h * .5], [.15 * k, h * .52], [.125 * k, h * .72], [0, h * .78]], 40, (i, j) => mul(hub, i === 3 || i === 2 ? (Math.floor(j / 4) % 2 ? .28 : 1.05) : 1));
  lathe(K.P, A, [[0, -h * .5], [.245 * k, -h * .5], [.25 * k, -h * .9]], 20, mul(hub, .55));
  if (chrome) lathe(K.M, A, [[.128 * k, h * .7], [.115 * k, h * 1.0], [.07 * k, h * 1.16], [0, h * 1.2]], 24, C('#d8d8d6')); else lathe(K.P, A, [[.128 * k, h * .7], [.115 * k, h * .95], [0, h * 1.02]], 16, mul(hub, .8));
  rod(K.P, A, [.2 * k, h * .5, 0], [.215 * k, h * .75, 0], .008, COL.black, 5);
}
export function buildWheel(group, mats, R, origin = [0, 0, 0]) {
  const K = newKit(R), root = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group(), r = .36; root.name = 'carWheel'; root.add(tilt); tilt.add(spin); spin.position.y = r; root.rotation.order = 'YXZ'; root.visible = false; group.add(root);
  wheelGeo(K, M4(), r, .19, C('#6f7450'), true); finishKit(K, spin, mats, 'wheel');
  const off = new THREE.Vector3(origin[0], origin[1], origin[2]);
  return { group: root, radius: r,
    // pos = ground contact point (world), roll = turn around the axle (rad; positive = rolling toward yaw), yaw = driving direction (0 = +Z), lean = sideways tilt
    place(pos, roll = 0, yaw = 0, lean = 0) { root.visible = true; root.position.set(pos.x - off.x, pos.y, pos.z - off.z); root.rotation.y = yaw; tilt.rotation.z = lean; spin.rotation.x = roll; },
    hide() { root.visible = false; } };
}
