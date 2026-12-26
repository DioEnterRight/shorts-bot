// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/news_street.js: the street of the newspaper block (part of sets/news.js; local coordinates of the block, see sets/news_kit.js).
// Street along X (x −165…165): north sidewalk z 12…16, roadway 16…28, south sidewalk 28…32; zebra crossing at x −4.2…0.2 with traffic lights, street lamps
// (glow × U.night with light pools on the ground), trees in planters, benches, bins, hydrants, a bike rack with two bikes, parking meters, newspaper boxes,
// a bus stop with a lit poster; parked and moving cars (simple generic street cars built here, pure functions of t); a park with a fountain to the north-east
// (x 18…62, z −22…12) and rows of neighbour houses (walk-ups with fire escapes and water tanks, offices, modern blocks, shops with signs and awnings).
// buildStreet(K) → { cars }. K.opt.northRow (default true): a small square with lawn, trees, benches and lamps on the north side x −24…18 (the lot facing the
// newspaper building); set it false when another building (an office headquarters) stands there.
import * as THREE from 'three';
import { V, M, C, tone, mixc, bbox, cyl, revolve, frustum, blob, PLANE, E, CH, Soup, TAU, clamp, hash, fitText } from './news_kit.js';

const X0 = -165, X1 = 165;
const W = '#f2efe6', YEL = '#e8b830';

// ── trees: trunk, branches, a crown of rounded clumps (dark base, light top) ───────────────────────────
export function tree(K, x, y, z, h = 7, seed = 1, { crown = 1, planter = null } = {}) {
  const { S } = K, R = K.rng(seed), trunkH = h * .42, bark = tone('#6a5442', R, .1);
  S.plain.add(revolve([[0, 0], [.2, 0], [.16, .35], [.13, trunkH * .6], [.1, trunkH], [0, trunkH]], 9, true), M(x, y, z), bark);
  const top = V(x, y + trunkH, z), cr = h * .3 * crown, cy = y + trunkH + cr * .55;
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + R() * .8, l = cr * .7; S.plain.rod(top, V(x + Math.cos(a) * l, cy + R() * cr * .4, z + Math.sin(a) * l), .045, bark, 6); }
  const n = 9 + Math.floor(R() * 5), dark = mixc(K.PAL.plant, '#2f4d22', .35), light = mixc(K.PAL.plantLight, '#9cc458', .2);
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, rr = cr * (.25 + R() * .55), yy = cy + (R() - .35) * cr * .9, s = cr * (.42 + R() * .3), up = clamp((yy - cy) / cr + .5);
    const col = mixc(dark, light, .25 + up * .6 + (R() - .5) * .2);
    S.foliage.add(blob(1, seed * 13 + i, 1, .28), M(x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr, 0, R() * TAU, 0, s, s, s), col);
  }
  S.foliage.add(blob(1, seed * 7, 2, .2), M(x, cy + cr * .25, z, 0, R(), 0, cr * .85, cr * .7, cr * .85), mixc(dark, light, .7));
  if (planter) {   // raised concrete planter with soil and low shrubs
    const [pw, ph] = planter; S.paving.box(x, y + ph / 2, z, pw, ph, pw, C('#c8c3b8'), .04);
    S.plain.box(x, y + ph - .02, z, pw - .16, .04, pw - .16, C('#4a3a2c'), .01);
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + R(), r = pw * .3; S.foliage.add(blob(1, seed + i * 3, 1, .3), M(x + Math.cos(a) * r, y + ph + .12, z + Math.sin(a) * r, 0, 0, 0, .28, .22, .28), mixc(dark, light, .4 + R() * .3)); }
  }
}

// ── car: body (paint), cabin (glass), trim, lights; returns the wheels as a list (instances) ─────────────────
const CAR = {
  sedan: { L: 4.6, Wd: 1.86, wb: 2.75, r: .34, b0: .3, b1: .92, cab: [2.45, 1.7, .46, -.12], roofL: 1.75 },
  hatch: { L: 4.05, Wd: 1.8, wb: 2.55, r: .33, b0: .3, b1: .9, cab: [2.35, 1.68, .5, -.32], roofL: 1.8 },
  suv: { L: 4.8, Wd: 1.95, wb: 2.85, r: .38, b0: .42, b1: 1.12, cab: [2.9, 1.8, .66, -.2], roofL: 2.6 },
  van: { L: 5.7, Wd: 2.0, wb: 3.5, r: .36, b0: .4, b1: 1.05, cab: [1.4, 1.86, .9, 0], roofL: 1.0, box: true },
};
export function makeCar(K, type, paint, { taxi = false, livery = null } = {}) {
  const c = CAR[type], P = new Soup(), T = new Soup(), G = new Soup(), Lb = new Soup(), pc = C(paint), dark = C('#1b1b1e'), trim = C('#2c2c30'), chrome = C('#b9bdc2');
  const L = c.L, Wd = c.Wd, h0 = c.b0, h1 = c.b1;
  P.box(0, (h0 + h1) / 2, 0, L, h1 - h0, Wd, pc, .16);
  P.box(0, h1 + .03, 0, L - .5, .08, Wd - .1, pc, .04);
  const [cl, cw, ch, cx] = c.cab;
  if (c.box) {   // van: tall box and a low cabin at the front
    P.box(-L * .5 + 1.95, h1 + .75, 0, 3.9, 1.5, Wd - .02, pc, .1);
    G.add(frustum(1.25, cw - .04, .85, cw - .2, ch, -.15, 0), M(L / 2 - 1.2, h1 + .02, 0), C('#1c2731'));
    P.box(L / 2 - 1.05, h1 + ch + .02, 0, .95, .06, cw - .2, pc, .03);
    if (livery != null) for (const s of [-1, 1]) Lb.add(PLANE, M(-L * .5 + 1.95, h1 + .8, s * (Wd / 2 + .006), 0, s > 0 ? 0 : Math.PI, 0, 3.4, 1.0, 1), C('#ffffff'), null, livery);
  } else {
    G.add(frustum(cl, cw, c.roofL, cw - .3, ch, cx * .5, 0), M(cx * .5, h1 + .02, 0), C('#1c2731'));
    P.box(cx, h1 + ch + .04, 0, c.roofL + .06, .07, cw - .26, pc, .035);
    for (const s of [-1, 1]) { P.rod(V(cl / 2 + cx * .5, h1 + .04, s * (cw / 2 - .04)), V(c.roofL / 2 + cx, h1 + ch + .02, s * (cw / 2 - .17)), .045, pc, 6); P.rod(V(-cl / 2 + cx * .5, h1 + .04, s * (cw / 2 - .04)), V(-c.roofL / 2 + cx, h1 + ch + .02, s * (cw / 2 - .17)), .055, pc, 6); P.box(cx + .1, h1 + ch / 2 + .03, s * (cw / 2 - .1), .09, ch, .04, pc, .01, null, 0, s * .2); }
  }
  // bumpers, grille, lights, mirrors, door gaps, handles, number plates
  for (const s of [-1, 1]) { T.box(s * (L / 2 + .02), h0 + .12, 0, .14, .22, Wd - .14, trim, .05); }
  T.box(L / 2 + .005, h0 + .36, 0, .04, .2, Wd * .46, dark, .02); for (let i = 0; i < 3; i++) T.box(L / 2 + .03, h0 + .29 + i * .07, 0, .02, .018, Wd * .44, chrome, .004);
  for (const s of [-1, 1]) {
    T.box(L / 2 - .02, h0 + .42, s * (Wd / 2 - .26), .06, .11, .34, C('#f4f1e8'), .02, E('#fff2d8', 3.2, CH.NIGHT));
    T.box(-L / 2 + .02, h0 + .42, s * (Wd / 2 - .22), .06, .12, .3, C('#b3241c'), .02, E('#ff3020', 1.6, CH.NIGHT));
    T.box(c.box ? L / 2 - 1.55 : cx + cl / 2 - .25, h1 + .12, s * (Wd / 2 + .1), .2, .12, .16, pc, .03);
    for (const dx of c.box ? [L / 2 - 1.75] : [cx + .05, cx - .95]) T.box(dx, (h0 + h1) / 2 + .05, s * (Wd / 2 + .002), .012, h1 - h0 - .1, .012, dark, 0);
    for (const dx of c.box ? [L / 2 - 1.5] : [cx + .55, cx - .45]) T.box(dx, h1 - .14, s * (Wd / 2 + .01), .16, .035, .03, chrome, .008);
  }
  for (const s of [-1, 1]) Lb.add(PLANE, M(s * (L / 2 + .1), h0 + .14, 0, 0, s * Math.PI / 2, 0, .42, .14, 1), C('#ffffff'), null, K.plateUV);
  if (taxi) T.box(cx, h1 + ch + .16, 0, .5, .16, .22, C('#f4f1e8'), .03, E('#fff6d0', 1.4, CH.NIGHT));
  // dark wheel arches behind the wheels
  const wx = c.wb / 2, wheels = [];
  for (const sx of [-1, 1]) { T.add(cyl(c.r + .07, Wd - .16, 16), M(sx * wx, c.r + .02, 0, Math.PI / 2, 0, 0), C('#141416')); for (const zParam of [-1, 1]) wheels.push(V(sx * wx, c.r, zParam * (Wd / 2 - .14))); }
  const g = new THREE.Group();
  g.add(P.mesh(K.mat.paint), T.mesh(K.mat.plain), G.mesh(K.mat.carGlass)); const lm = Lb.mesh(K.mat.labels); if (lm) { lm.castShadow = false; g.add(lm); }
  return { g, wheels, r: c.r, L };
}

// ── neighbour houses: facade of piers and sills (real openings), windows with glass lit at night, cornices, shop windows, awnings, fire escapes ──
const SHOPS = [['CAFÉ LUMEN', '#2f5d4a'], ['PRINT & COPY', '#23395b'], ['DELI 24', '#9e2a22'], ['BOOKS', '#5b3a29'], ['PHARMACY', '#1f6f6a'], ['FLOWERS', '#6b7f3a'], ['PIZZA', '#b2402a'], ['BAGELS', '#7a5530'], ['HARDWARE', '#33424f'], ['NEWS & CO.', '#2d2d33'], ['LAUNDRY', '#3d6d9a'], ['NOODLE BAR', '#8a2f3f']];
function building(K, o) {
  const { S } = K, R = K.rng(o.seed), out = o.out, zf = o.zf, x0 = o.x0, x1 = o.x1, wid = x1 - x0, cxm = (x0 + x1) / 2;
  const Z = w => zf + out * w;                                   // w = distance in front of the facade (into the street)
  const wall = o.style === 'office' ? S.stone : o.style === 'modern' ? S.plaster : S.brick;
  const wc = tone(o.wall, R, .05), trimC = C(o.trim), gh = o.gh, fh = o.fh, nf = o.floors, H = gh + nf * fh + .9;
  const box = (soup, xa, xb, ya, yb, wa, wb, col, b = .02, e = null) => soup.box((xa + xb) / 2, (ya + yb) / 2, Z((wa + wb) / 2), xb - xa, yb - ya, Math.abs(wb - wa), col, b, e);
  // body (behind the facade layer)
  box(wall, x0, x1, 0, H, -o.depth, -.32, wc, .03);
  // ground floor: shop windows with frames, doors, awnings, a sign board
  const nShop = Math.max(1, Math.round(wid / 9)), sw = wid / nShop;
  box(S.stone, x0, x1, gh - .55, gh, -.34, .06, trimC, .03);                       // beam above the shop windows
  for (let i = 0; i < nShop; i++) {
    const a = x0 + i * sw, b = a + sw, shop = SHOPS[Math.floor(hash(o.seed, i) * SHOPS.length)];
    box(S.stone, a, a + .45, 0, gh - .55, -.34, .04, trimC, .03); if (i === nShop - 1) box(S.stone, b - .45, b, 0, gh - .55, -.34, .04, trimC, .03);
    box(S.plain, a + .45, b - (i === nShop - 1 ? .45 : 0), 0, .5, -.3, -.05, C('#3a3a3e'), .02);               // plinth of the shop window
    const gx0 = a + .5, gx1 = b - .5, lit = hash(o.seed + 3, i) < .8;
    box(S.winGlass, gx0, gx1, .5, gh - .7, -.24, -.22, tone('#3c4c58', R, .08), 0, lit ? E('#ffd9a0', 1.1, CH.NIGHT) : null);
    for (const xx of [gx0, gx1, (gx0 + gx1) / 2 + sw * .18]) box(S.plain, xx - .04, xx + .04, .5, gh - .62, -.22, -.14, C('#2a2a2e'), .01);
    box(S.plain, gx0, gx1, gh - .74, gh - .62, -.22, -.12, C('#2a2a2e'), .01);
    // door (dark glass with a frame)
    const dx = (gx0 + gx1) / 2 + sw * .3; box(S.plain, dx - .5, dx + .5, .05, 2.4, -.2, -.16, C('#24262a'), .01);
    // sign board
    const sign = K.shopSign(shop[0], shop[1]);
    K.S.labels.add(PLANE, M((a + b) / 2, gh - .28, Z(.075), 0, out > 0 ? 0 : Math.PI, 0, Math.min(sw - 1.2, 5.2), .42, 1), C('#ffffff'), E('#ffffff', .35, CH.NIGHT), sign);
    if (hash(o.seed + 7, i) < .55) {   // awning: sloped striped fabric
      const ac = [['#9e2a22', '#efe6d6'], ['#2f5d4a', '#e9e1cf'], ['#23395b', '#e3dccd'], ['#b8742c', '#f0e6d2']][Math.floor(hash(o.seed, i + 9) * 4)];
      const n = Math.max(4, Math.round((sw - 1) / .45)), ww = (sw - 1) / n;
      for (let k = 0; k < n; k++) S.plain.add(bbox(ww + .002, .04, 1.5, .01), M(a + .5 + ww * (k + .5), gh - .95, Z(.72), out > 0 ? .5 : -.5, 0, 0), C(ac[k % 2]));
      S.plain.box((a + b) / 2, gh - 1.36, Z(1.45), sw - 1, .28, .03, C(ac[0]), .01);
    }
  }
  // upper floors: sill and lintel bands across the width, piers between the windows, recessed windows (glass, frame, transom, sill board)
  const ww = o.win[0], wh = o.win[1], nW = Math.max(1, Math.floor((wid - 1.2) / o.bay)), bay = (wid - 1.2) / nW, sill = o.style === 'modern' ? .35 : .9;
  for (let f = 0; f < nf; f++) {
    const yb = gh + f * fh, wy0 = yb + sill, wy1 = Math.min(wy0 + wh, yb + fh - .25);
    box(wall, x0, x1, yb, wy0, -.32, 0, wc, .02); box(wall, x0, x1, wy1, yb + fh, -.32, 0, wc, .02);
    for (let i = 0; i <= nW; i++) {
      const cxw = x0 + .6 + bay * i;      // centre of the pier
      const pa = i === 0 ? x0 : cxw - (bay - ww) / 2, pb = i === nW ? x1 : cxw + (bay - ww) / 2;
      box(wall, pa, pb, wy0, wy1, -.32, 0, wc, .02);
    }
    for (let i = 0; i < nW; i++) {
      const cxw = x0 + .6 + bay * (i + .5), a = cxw - ww / 2, b = cxw + ww / 2, r = hash(o.seed * 3 + f, i), lit = r < (o.lit || .5);
      const warm = hash(o.seed + f, i * 7) < .75 ? '#ffd59a' : '#d6e8ff';
      box(S.winGlass, a, b, wy0, wy1, -.2, -.18, tone(o.glass || '#3e5262', R, .12), 0, lit ? E(warm, .9 + hash(i, f) * .7, CH.NIGHT) : null);
      const fc = C(o.frame || '#e9e5dc');
      box(S.plain, a, b, wy0, wy0 + .06, -.18, -.1, fc, .01); box(S.plain, a, b, wy1 - .06, wy1, -.18, -.1, fc, .01);
      box(S.plain, a, a + .06, wy0, wy1, -.18, -.1, fc, .01); box(S.plain, b - .06, b, wy0, wy1, -.18, -.1, fc, .01);
      if (o.style !== 'modern') { box(S.plain, cxw - .03, cxw + .03, wy0, wy1, -.18, -.12, fc, .005); box(S.plain, a, b, wy0 + wh * .6 - .025, wy0 + wh * .6 + .025, -.18, -.12, fc, .005); box(S.stone, a - .08, b + .08, wy0 - .09, wy0 + .01, -.32, .07, trimC, .02); }
      if (o.style === 'office') box(S.stone, a - .1, b + .1, wy1, wy1 + .22, -.32, .05, trimC, .02);
      if (lit && hash(f + 5, i + o.seed) < .3) box(S.plain, a + .07, b - .07, wy1 - .06 - wh * (.25 + hash(i, f + 2) * .4), wy1 - .06, -.24, -.22, C('#e8e0cc'), 0, E('#ffe2b0', .5, CH.NIGHT));   // blind
    }
    if (o.style === 'office' && f < nf - 1) box(S.stone, x0, x1, yb + fh - .12, yb + fh + .1, -.32, .08, trimC, .02);
  }
  // cornice with dentils, parapet
  const top = gh + nf * fh;
  if (o.style === 'modern') box(S.plain, x0, x1, top, top + .9, -.3, .05, C('#8d9196'), .02);
  else {
    box(S.stone, x0, x1, top, top + .32, -.3, .55, trimC, .04); box(S.stone, x0, x1, top + .32, top + .48, -.3, .7, trimC, .03);
    for (let x = x0 + .2; x < x1 - .1; x += .34) box(S.stone, x, x + .14, top - .16, top, -.3, .3, trimC, .01);
    box(wall, x0, x1, top + .48, top + .9, -.32, -.02, wc, .02); box(S.stone, x0, x1, top + .9, top + .98, -.36, .03, trimC, .02);
  }
  // fire escape (brick houses): platforms, railings, slanted ladders
  if (o.fire) {
    const fx0 = x0 + .6 + bay * (o.fire - 1) - .4, fx1 = fx0 + bay * 2 - .2, blk = C('#26272a');
    for (let f = 0; f < nf; f++) {
      const y = gh + f * fh + .02; box(S.plain, fx0, fx1, y - .05, y, .05, 1.1, blk, .005);
      for (const w of [1.08]) { box(S.plain, fx0, fx1, y + .95, y + 1.0, w - .03, w, blk, .005); for (let x = fx0; x <= fx1 + .01; x += .45) box(S.plain, x - .015, x + .015, y, y + .97, w - .03, w, blk, 0); }
      box(S.plain, fx0, fx0 + .03, y, y + .97, .05, 1.1, blk, 0); box(S.plain, fx1 - .03, fx1, y, y + .97, .05, 1.1, blk, 0);
      if (f > 0) { const a = V(fx0 + .4, y - fh + .02, Z(.6)), b = V(fx1 - .4, y, Z(.6)); S.plain.rod(a, b, .04, blk, 0); S.plain.rod(a.clone().add(V(0, .9, 0)), b.clone().add(V(0, .9, 0)), .03, blk, 0); }
    }
  }
  // roof: water tank (wooden, on a steel frame), air conditioners, hatch
  const roofY = H, wb = Z(-o.depth * .55);
  if (o.tank) {
    const tx = cxm + (hash(o.seed, 77) - .5) * wid * .4, base = roofY + 2.2;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.plain.rod(V(tx + dx * 1.2, roofY, wb + dz * 1.2), V(tx + dx * 1.1, base, wb + dz * 1.1), .07, C('#2c2c2f'), 0);
    S.plain.box(tx, base, wb, 3, .12, 3, C('#2c2c2f'), .02);
    S.plain.add(cyl(1.45, 3.2, 20, .04), M(tx, base + 1.66, wb), tone('#8b6a4c', R, .06));
    for (let k = 0; k < 4; k++) S.plain.add(cyl(1.47, .06, 20), M(tx, base + .4 + k * .8, wb), C('#3a3330'));
    S.plain.add(revolve([[0, 0], [1.55, 0], [.08, .9], [0, .95]], 20), M(tx, base + 3.26, wb), tone('#5b4636', R, .05));
  }
  for (let i = 0; i < 2 + Math.floor(R() * 3); i++) S.satin.box(x0 + 2 + R() * (wid - 4), roofY + .55, Z(-1.5 - R() * (o.depth - 3)), 1.4 + R(), 1.1, 1.0 + R(), C('#a9adb1'), .04);
}
// row of houses along the street: lot widths, styles and heights from the seed
function row(K, xa, xb, zf, out, seed, near) {
  const R = K.rng(seed); let x = xa; const dir = Math.sign(xb - xa), list = [];
  while (dir * (xb - x) > 6) {
    const w = Math.min(dir * (xb - x), 13 + R() * 14), s = R();
    const style = s < .45 ? 'walkup' : s < .75 ? 'office' : s < .9 ? 'modern' : 'low';
    const a = Math.min(x, x + dir * w), b = Math.max(x, x + dir * w), far = Math.min(Math.abs(a), Math.abs(b)), seedB = seed * 31 + list.length;
    const pal = { walkup: [['#9b5a43', '#d8cdb8'], ['#7c4a3a', '#cfc3ad'], ['#b07a58', '#e3d8c4'], ['#8a6a5a', '#d6ccb9']], office: [['#cfc2a8', '#e2d8c4'], ['#b9ad96', '#d7ccb6'], ['#c9bba3', '#e6dccb']], modern: [['#a9adb1', '#d8dadc'], ['#8e979f', '#cfd3d6']], low: [['#c97a5a', '#e9e0cf'], ['#7d8a6a', '#e2dccd']] }[style];
    const [wall, trim] = pal[Math.floor(R() * pal.length)];
    const floors = style === 'walkup' ? 4 + Math.floor(R() * 3) : style === 'office' ? 6 + Math.floor(R() * 4) + (far > 60 ? 2 : 0) : style === 'modern' ? 7 + Math.floor(R() * 6) : 1 + Math.floor(R() * 2);
    const o = { x0: a, x1: b, zf, out, depth: 18 + R() * 8, seed: seedB, style, wall, trim, gh: style === 'office' ? 5 : 4.2, fh: style === 'office' ? 3.7 : style === 'modern' ? 3.5 : 3.15, floors,
      win: style === 'modern' ? [2.3, 2.8] : style === 'office' ? [1.5, 2.3] : [1.15, 1.9], bay: style === 'modern' ? 2.7 : style === 'office' ? 2.6 : 2.25,
      fire: style === 'walkup' && R() < .6 ? 1 + Math.floor(R() * 2) : 0, tank: (style === 'walkup' || style === 'office') && R() < .5, lit: .45 + R() * .25,
      frame: style === 'walkup' ? ['#e9e5dc', '#2b2d31', '#5c3b2a'][Math.floor(R() * 3)] : style === 'modern' ? '#5a5e66' : '#3a3633', glass: style === 'modern' ? '#55707e' : '#3e5262' };
    building(K, o); list.push(o); x += dir * (w + (R() < .25 ? 1.5 : 0));
  }
  return list;
}

// ── street ─────────────────────────────────────────────────────────────────────
export function buildStreet(K) {
  const { S, L, PAL } = K, R = K.rng(4242), ST = L.STREET, white = C(W), yel = C(YEL);
  const zN = ST.z0 + ST.walk, zS = ST.z1 - ST.walk, zc = (zN + zS) / 2;          // 16, 28, 22
  const cw0 = -4.2, cw1 = .2;                                                        // zebra crossing (x)
  // roadway, gutters, curbs, sidewalks (with a ramp at the crossing)
  S.asphalt.box(0, -.05, zc, X1 - X0, .1, zS - zN, C('#9a9896'), 0);
  for (const [z, s] of [[zN, 1], [zS, -1]]) S.paving.box(0, .001, z + s * .22, X1 - X0, .004, .44, C('#9d9a93'), 0);
  for (const [zEdge, s] of [[zN, -1], [zS, 1]]) {      // s = direction from the roadway to the sidewalk
    const zw0 = zEdge + s * .3, zw1 = zEdge + s * ST.walk;
    for (const [a, b] of [[X0, cw0 - .6], [cw1 + .6, X1]]) {
      S.paving.box((a + b) / 2, .075, (zw0 + zw1) / 2, b - a, .15, ST.walk - .3, C(PAL.sidewalk), .01);
      S.stone.box((a + b) / 2, .08, zEdge + s * .15, b - a, .16, .3, C(PAL.curb), .025);
    }
    // ramp: sloped slab, low curb, yellow tactile strip with dots
    const a = cw0 - .6, b = cw1 + .6, zr = zEdge + s * 1.5;
    S.paving.box((a + b) / 2, .075, (zr + zw1) / 2, b - a, .15, Math.abs(zw1 - zr), C(PAL.sidewalk), .01);
    S.paving.add(bbox(b - a, .06, 1.21, .01), M((a + b) / 2, .055, (zEdge + zr) / 2, s * -.105, 0, 0), C(PAL.sidewalk));
    S.stone.box((a + b) / 2, .02, zEdge + s * .15, b - a, .04, .3, C(PAL.curb), .01);
    S.plain.add(bbox(b - a - 1.2, .02, .6, .005), M((a + b) / 2, .075, zEdge + s * .62, s * -.105, 0, 0), C('#e0b437'));
    for (let x = a + .75; x < b - .65; x += .2) for (let k = 0; k < 3; k++) { const d = .42 + k * .2; S.plain.add(cyl(.04, .03, 6), M(x, .085 + (d - .75) * .1048 + .02, zEdge + s * d), C('#e8bd3c')); }
  }
  // markings: double yellow centre line, parking lane edges, zebra crossing, stop lines
  const mark = (x0, x1, z, w, col, dash = 0) => { if (!dash) { S.plain.box((x0 + x1) / 2, .006, z, x1 - x0, .012, w, col, 0); return; } for (let x = x0; x < x1; x += dash * 2) S.plain.box(x + dash / 2, .006, z, dash, .012, w, col, 0); };
  for (const [a, b] of [[X0, cw0 - 1.6], [cw1 + 1.6, X1]]) { mark(a, b, zc - .12, .1, yel); mark(a, b, zc + .12, .1, yel); mark(a, b, zN + 2.4, .1, white, 0); mark(a, b, zS - 2.4, .1, white, 0); }
  for (let z = zN + .75; z < zS - .5; z += 1.0) S.plain.box((cw0 + cw1) / 2, .007, z, cw1 - cw0, .014, .5, tone(W, R, .04), 0);
  S.plain.box(cw1 + 1.4, .006, (zN + zc) / 2, .4, .012, zc - zN, white, 0); S.plain.box(cw0 - 1.4, .006, (zS + zc) / 2, .4, .012, zS - zc, white, 0);
  // manholes and drains
  for (const [x, z] of [[8, 20.4], [-21, 24.2], [31, 21.6], [-48, 20.6], [57, 24.4]]) {
    S.plain.add(cyl(.36, .03, 24, .01), M(x, .012, z), C('#3c3a38')); S.plain.add(cyl(.3, .034, 24), M(x, .014, z), C('#4a4744'));
    for (let k = -2; k <= 2; k++) S.plain.box(x + k * .1, .03, z, .03, .01, .5 - Math.abs(k) * .08, C('#2f2d2b'), 0);
  }
  for (const x of [-8.5, 5.5, -36, 24, 52, -70, 80]) for (const [z, s] of [[zN + .25, 1], [zS - .25, -1]]) { S.plain.box(x, .006, z, .9, .012, .38, C('#26252a'), 0); for (let k = 0; k < 6; k++) S.plain.box(x - .35 + k * .14, .013, z, .05, .004, .32, C('#4a4a50'), 0); }

  // ── street lamps (glow × U.night) with a light pool on the ground
  const lamp = (x, z, s) => {           // s = direction of the arm (+1 = toward +Z)
    const pole = C('#2c2e31');
    S.satin.add(revolve([[0, 0], [.17, 0], [.17, .12], [.13, .2], [.12, .7], [.085, .82], [.075, 6.9], [0, 6.9]], 12), M(x, .15, z), pole);
    S.satin.rod(V(x, 6.8, z), V(x, 7.3, z + s * 1.5), .05, pole, 8); S.satin.rod(V(x, 6.2, z), V(x, 7.0, z + s * .9), .03, pole, 6);
    S.satin.box(x, 7.28, z + s * 1.75, .32, .12, .78, pole, .04);
    S.plain.box(x, 7.205, z + s * 1.75, .24, .02, .64, C('#fdf6e3'), .005, E('#ffe7b8', 9, CH.NIGHT));
    K.pools.push([x, z + s * 1.75, 4.2]);
  };
  for (let x = -150; x <= 150; x += 18) { if (Math.abs(x - (-2)) < 6) continue; lamp(x, zN - .55, 1); }
  for (let x = -141; x <= 150; x += 18) { if (Math.abs(x) < 5) continue; lamp(x, zS + .55, -1); }

  // ── traffic lights at the crossing (pole with an arm over the roadway, signal heads, pedestrian signals)
  const sig = (x, z, s) => {           // s = direction of the arm (+1 toward +Z); the signal heads face the oncoming cars
    const col = C('#2a2b2e'), y0 = .15; S.satin.add(revolve([[0, 0], [.16, 0], [.16, .3], [.1, .4], [.09, 5.9], [0, 5.9]], 12), M(x, y0, z), col);
    S.satin.rod(V(x, 5.6, z), V(x, 5.75, z + s * 5.2), .065, col, 8);
    for (const hz of [z + s * 3.2, z + s * 4.9]) {
      const hy = 5.05, face = Math.sign(x + 2) || 1;                                  // faces the oncoming cars
      S.satin.box(x, hy, hz, .34, 1.02, .3, col, .04); S.plain.box(x + face * .17, hy, hz, .02, 1.12, .44, C('#1d1d20'), .01);
      [['#d6332b', .32, 0], ['#f2a93b', 0, 0], ['#3fbf6a', -.32, 1]].forEach(([c, dy, on]) => {
        S.plain.add(cyl(.11, .03, 14), M(x + face * .17, hy + dy, hz, 0, 0, Math.PI / 2), C(on ? '#7dffa8' : c), on ? E('#59ff8c', 2.4, CH.CONST) : null);
        S.satin.add(revolve([[.12, 0], [.14, 0], [.14, .16], [.12, .16]], 10), M(x + face * .2, hy + dy + .02, hz, 0, 0, -face * Math.PI / 2), col);
      });
    }
    // pedestrian signal (red hand) faces across the street
    const pz = z + s * .2, py = 2.9; S.satin.box(x, py, pz, .32, .42, .26, col, .03);
    S.plain.box(x, py + .09, pz + s * .14, .2, .16, .01, C('#ff7a3a'), .003, E('#ff6a2a', 2.2, CH.CONST)); S.plain.box(x, py - .09, pz + s * .14, .2, .16, .01, C('#3a3a3c'), .003);
    S.satin.box(x, 1.15, z + .16 * s, .12, .16, .08, C(YEL), .02);                     // push button
  };
  sig(cw1 + .9, zN - .7, 1); sig(cw0 - .9, zS + .7, -1);
  // street name sign
  K.S.labels.add(PLANE, M(cw1 + .9, 3.6, zN - .7, 0, Math.PI / 2, 0, 1.3, .26, 1), C('#ffffff'), null, K.streetSign);
  K.S.labels.add(PLANE, M(cw1 + .9, 3.6, zN - .7, 0, -Math.PI / 2, 0, 1.3, .26, 1), C('#ffffff'), null, K.streetSign);

  // ── trees in planters, benches, bins, hydrants, bike rack, parking meters, newspaper boxes, bus stop
  for (const x of [-15, 9, -40, 26, -62, 44, -86, 70, -110, 96, -134, 122]) tree(K, x, .15, zN - 1.7, 6.5 + hash(x) * 1.5, 100 + x, { planter: [1.5, .45] });
  for (const x of [-15, 13, -33, 47, -57, 63, -81, 79, -105, 99, -129, 123]) tree(K, x, .15, zS + 1.7, 6.8 + hash(x, 3) * 1.6, 200 + x, { planter: [1.5, .45] });
  const bench = (x, z, yaw) => {
    const m = new THREE.Matrix4().compose(V(x, .15, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), V(1, 1, 1)), wood = C('#9a6a42'), iron = C('#2c2e31');
    const add = (soup, g, mm, c) => soup.add(g, new THREE.Matrix4().multiplyMatrices(m, mm), c);
    for (const sx of [-.75, .75]) { add(S.satin, bbox(.06, .45, .5, .01), M(sx, .22, 0), iron); add(S.satin, bbox(.06, .5, .06, .01), M(sx, .65, -.22, -.15), iron); }
    for (let k = 0; k < 4; k++) add(S.plain, bbox(1.8, .035, .1, .012), M(0, .46, -.17 + k * .12), wood);
    for (let k = 0; k < 3; k++) add(S.plain, bbox(1.8, .1, .03, .012), M(0, .62 + k * .13, -.27 - k * .02, -.15), wood);
  };
  bench(-11, zN - 3.0, 0); bench(5.0, zN - 3.0, 0); bench(-10.5, zS + 3.05, Math.PI); bench(17.5, zS + 3.05, Math.PI); bench(-30, zN - 3.0, 0);
  const bin = (x, z) => { S.satin.add(cyl(.28, .9, 14, .02), M(x, .6, z), C('#2f4a3a')); S.satin.add(cyl(.3, .06, 14, .01), M(x, 1.06, z), C('#263b2f')); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; S.satin.box(x + Math.cos(a) * .285, .6, z + Math.sin(a) * .285, .03, .82, .03, C('#3a5a47'), 0, null, -a); } };
  bin(-7.0, zN - .7); bin(-13.2, zS + .7); bin(13.3, zN - .7); bin(20.5, zS + .7);
  const hydrant = (x, z) => { const r = C('#c8302a'); S.satin.add(revolve([[0, 0], [.17, 0], [.17, .08], [.12, .1], [.12, .55], [.15, .58], [.15, .64], [.1, .7], [.06, .78], [0, .8]], 14), M(x, .15, z), r); for (const s of [-1, 1]) S.satin.add(cyl(.06, .14, 10, .01), M(x + s * .15, .55, z, 0, 0, Math.PI / 2), r); S.satin.add(cyl(.075, .12, 10, .01), M(x, .52, z - .15, Math.PI / 2, 0, 0), r); };
  hydrant(7.2, zN - .55); hydrant(-6.4, zS + .55); hydrant(-44, zN - .55); hydrant(38, zS + .55);
  // bike rack + 2 bikes
  for (let k = 0; k < 4; k++) { const x = 15.3 + k * .7, z = zN - 1.2, c = C('#9aa0a6'); S.steel.rod(V(x, .15, z - .35), V(x, .9, z - .35), .025, c, 8); S.steel.rod(V(x, .15, z + .35), V(x, .9, z + .35), .025, c, 8); S.steel.rod(V(x, .9, z - .35), V(x, .9, z + .35), .025, c, 8); }
  const bike = (x, z, col) => { const c = C(col), blk = C('#202022'); for (const dz of [-.52, .52]) { S.plain.add(revolve([[.3, -.015], [.33, -.02], [.35, 0], [.33, .02], [.3, .015]], 20, true), M(x, .5, z + dz, Math.PI / 2, 0, 0), blk); S.steel.add(cyl(.02, .06, 8), M(x, .5, z + dz, Math.PI / 2, 0, 0), C('#aaaaaa')); }
    const a = V(x, .5, z - .52), b = V(x, .5, z + .52), s = V(x, .95, z - .1), h = V(x, 1.0, z + .38), bb = V(x, .45, z - .05);
    for (const [p, q] of [[a, s], [s, h], [h, b], [a, bb], [bb, s], [bb, h]]) S.plain.rod(p, q, .022, c, 6); S.plain.box(x, 1.0, z - .14, .1, .05, .25, blk, .02); S.plain.rod(V(x - .25, 1.05, z + .38), V(x + .25, 1.05, z + .38), .018, blk, 6); };
  bike(15.65, zN - 1.2, '#2f6db0'); bike(17.05, zN - 1.2, '#c8402a');
  for (const x of [-26, -50, 30, 54, -74, 78]) { const z = x > 0 ? zS + .45 : zN - .45; S.satin.add(cyl(.04, 1.1, 8), M(x, .7, z), C('#4a4e54')); S.satin.box(x, 1.35, z, .2, .32, .14, C('#5a6068'), .04); S.plain.box(x, 1.4, z + (x > 0 ? -.075 : .075), .12, .1, .01, C('#cfe3d0'), .005, E('#9fdcaa', .6, CH.CONST)); }
  // newspaper boxes (the copy behind the window = front page 1)
  const box = (x, z, yaw, col) => {
    const m = new THREE.Matrix4().compose(V(x, .15, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), V(1, 1, 1)), add = (soup, g, mm, c, e, uv) => soup.add(g, new THREE.Matrix4().multiplyMatrices(m, mm), c, e, uv);
    add(S.satin, bbox(.08, .5, .08, .01), M(0, .25, 0), C('#3a3a3c')); add(S.satin, bbox(.56, .02, .5, .005), M(0, .5, 0), C('#3a3a3c'));
    add(S.satin, bbox(.52, .62, .46, .03), M(0, .82, 0), C(col)); add(S.satin, bbox(.54, .06, .48, .02), M(0, 1.16, 0), C(col));
    add(S.satin, revolve([[0, 0], [.27, 0], [.27, .04], [0, .07]], 4), M(0, 1.19, 0, 0, Math.PI / 4, 0, 1, 1, .9), C(col));
    add(S.plain, bbox(.44, .44, .02, .01), M(0, .83, .235), C('#202024'));
    add(K.S.labels, PLANE, M(0, .85, .247, -.0, 0, 0, .34, .4, 1), C('#ffffff'), null, K.boxFront);
    add(K.S.labels, PLANE, M(0, 1.105, .246, 0, 0, 0, .48, .085, 1), C('#ffffff'), null, K.boxHead);
    add(S.steel, bbox(.24, .03, .04, .01), M(0, .58, .25), C('#c9ccd0')); add(S.plain, bbox(.06, .1, .02, .005), M(.18, 1.0, .245), C('#9a9ea4'));
  };
  box(-19.6, zS + .7, 0, '#24538f'); box(-18.95, zS + .7, 0, '#24538f'); box(-5.2, zN - .75, Math.PI, '#24538f'); box(-5.85, zN - .75, Math.PI, '#b8322a');
  // bus stop (glass, roof, bench, lit poster, route sign) on the south sidewalk
  {
    const x0 = 31, x1 = 35.4, z0 = zS + 1.05, z1 = zS + 2.6, col = C('#3a3d42');
    for (const [x, z] of [[x0, z1], [x1, z1], [x0, z0 + .4], [x1, z0 + .4]]) S.satin.box(x, 1.4, z, .08, 2.5, .08, col, .02);
    S.satin.add(bbox(x1 - x0 + .5, .1, 2.1, .04), M((x0 + x1) / 2, 2.72, (z0 + z1) / 2 - .1, -.05, 0, 0), col);
    S.plain.box((x0 + x1) / 2, 2.62, z0 - .1, x1 - x0 + .4, .16, .04, C('#e9e5dc'), .01, E('#fff2d8', .8, CH.NIGHT));
    K.S.glass.box((x0 + x1) / 2, 1.35, z1, x1 - x0 - .1, 2.2, .02, C(PAL.glass), 0); K.S.glass.box(x0, 1.35, (z0 + z1) / 2 + .2, .02, 2.2, z1 - z0 - .45, C(PAL.glass), 0);
    S.satin.box(x1, 1.4, (z0 + z1) / 2 + .2, .14, 2.3, 1.3, col, .03);
    K.S.labels.add(PLANE, M(x1 - .075, 1.45, (z0 + z1) / 2 + .2, 0, -Math.PI / 2, 0, 1.1, 1.8, 1), C('#ffffff'), E('#ffffff', .9, CH.NIGHT), K.poster);
    K.S.labels.add(PLANE, M(x1 + .075, 1.45, (z0 + z1) / 2 + .2, 0, Math.PI / 2, 0, 1.1, 1.8, 1), C('#ffffff'), E('#ffffff', .9, CH.NIGHT), K.poster);
    for (let k = 0; k < 3; k++) S.plain.box((x0 + x1) / 2 - .3, .62, z1 - .35 + k * .1 - .1, 2.4, .04, .09, C('#7a7f86'), .01);
    S.satin.box((x0 + x1) / 2 - .3, .35, z1 - .3, .06, .45, .3, col, .01);
    S.satin.add(cyl(.045, 3.0, 8), M(x0 - 1.2, 1.65, zS + .5), col); K.S.labels.add(PLANE, M(x0 - 1.2, 2.85, zS + .5, 0, Math.PI / 2, 0, .5, .62, 1), C('#ffffff'), null, K.busSign); K.S.labels.add(PLANE, M(x0 - 1.2, 2.85, zS + .5, 0, -Math.PI / 2, 0, .5, .62, 1), C('#ffffff'), null, K.busSign);
  }

  // ── cars: parked (static) and moving (pure functions of t; wheels as instances)
  const cars = [], wheelList = [];
  const addCar = (type, paint, opt, place) => { const c = makeCar(K, type, paint, opt); K.add(c.g); cars.push({ ...c, ...place }); };
  addCar('sedan', '#c8302a', {}, { x: -13.2, z: zS - 1.2, dir: 1, v: 0 });
  addCar('van', '#f0ede6', { livery: K.vanLivery }, { x: 23.4, z: zS - 1.25, dir: -1, v: 0 });
  addCar('suv', '#e9e8e4', {}, { x: -36, z: zN + 1.2, dir: -1, v: 0 });
  addCar('hatch', '#2a9a8a', {}, { x: 27.5, z: zN + 1.2, dir: -1, v: 0 });
  addCar('sedan', '#3d6fb6', {}, { x: -62, z: zS - 1.2, dir: 1, v: 0 });
  // moving: eastbound (+X) in the south lane, westbound (−X) in the north lane; x(t) = wrap(x0 + v t)
  addCar('sedan', '#f2c230', { taxi: true }, { x: -118, z: zc + 1.75, dir: 1, v: 10.5 });
  addCar('suv', '#4b5a6a', {}, { x: -40, z: zc + 1.75, dir: 1, v: 9.0 });
  addCar('hatch', '#d6dde6', {}, { x: 130, z: zc - 1.75, dir: -1, v: 10.0 });
  addCar('sedan', '#8f1f2a', {}, { x: 30, z: zc - 1.75, dir: -1, v: 8.6 });
  addCar('sedan', '#1f2a30', {}, { x: 70, z: zc + 1.75, dir: 1, v: 11.2 });
  const nW = cars.reduce((s, c) => s + c.wheels.length, 0);
  const tireG = revolve([[.0, -.13], [.2, -.13], [.27, -.125], [.31, -.105], [.335, -.07], [.345, 0], [.335, .07], [.31, .105], [.27, .125], [.2, .13], [0, .13]], 22, true);
  const rimG = (() => { const s = new Soup(); s.add(revolve([[0, .135], [.2, .135], [.215, .12], [.215, .1], [.06, .1], [0, .105]], 20), M(), C('#c9ccd0')); for (let k = 0; k < 5; k++) s.add(bbox(.05, .17, .03, .01), M(Math.cos(k / 5 * TAU) * .1, Math.sin(k / 5 * TAU) * .1, .135, 0, 0, k / 5 * TAU + Math.PI / 2), C('#dfe2e6')); s.add(cyl(.045, .03, 10), M(0, 0, .15, Math.PI / 2, 0, 0), C('#8a8e94')); const m = s.mesh(K.mat.steel); return m.geometry; })();
  const tires = new THREE.InstancedMesh(tireG, K.mat.rubber, nW), rims = new THREE.InstancedMesh(rimG, K.mat.steelV, nW);
  tires.castShadow = rims.castShadow = true; tires.receiveShadow = rims.receiveShadow = true; tires.frustumCulled = rims.frustumCulled = false; K.add(tires); K.add(rims);
  const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _r = new THREE.Matrix4(), _f = new THREE.Matrix4(), _q = new THREE.Quaternion();
  const wrap = x => ((x + 175) % 350 + 350) % 350 - 175;
  K.anim.push(t => {
    let k = 0;
    for (const c of cars) {
      const x = c.v ? wrap(c.x + c.dir * c.v * t) : c.x, roll = c.v ? c.v * t / c.r : 0;
      c.g.position.set(x, 0, c.z); c.g.rotation.y = c.dir > 0 ? 0 : Math.PI; c.g.updateMatrix();
      for (const w of c.wheels) {
        _r.makeRotationZ(-roll); _f.makeRotationX(w.z > 0 ? Math.PI / 2 : -Math.PI / 2);          // wheel axis = car Z, rim outward
        _w.compose(w, _q.identity(), V(1, 1, 1)).multiply(_r).multiply(_f); _m.multiplyMatrices(c.g.matrix, _w);
        tires.setMatrixAt(k, _m); rims.setMatrixAt(k, _m); k++;
      }
    }
    tires.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
  });

  // ── square with a park in the north-east (x 18…62, z −22…12): low, trees up to 8 m, paths, lawn, benches, fountain
  {
    const x0 = 18.2, x1 = 62, z0 = -22, z1 = 12, grass = C('#5d8a3a');
    S.grass.box((x0 + x1) / 2, .06, (z0 + z1) / 2, x1 - x0, .12, z1 - z0, grass, 0);
    S.paving.box((x0 + x1) / 2, .135, z1 - 1.6, x1 - x0, .03, 3.2, C(PAL.sidewalk), 0);
    S.paving.box(40, .135, (z0 + z1) / 2, 3.2, .03, z1 - z0, C(PAL.sidewalk), 0);
    S.paving.add(bbox(3, .03, 46, 0), M(30, .132, -4, 0, Math.atan2(22, 34), 0), C(PAL.sidewalk));
    S.paving.add(revolve([[0, 0], [5.2, 0], [5.2, .03], [0, .03]], 32), M(40, .12, -3), C(PAL.sidewalk));
    // fountain
    S.stone.add(revolve([[0, 0], [3.0, 0], [3.0, .55], [2.75, .6], [2.7, .3], [0, .3]], 32), M(40, .12, -3), C('#c9c2b4'));
    S.satin.add(cyl(2.7, .02, 32), M(40, .62, -3), C('#5f8ca8'));
    S.stone.add(revolve([[0, 0], [.5, 0], [.4, .2], [.22, .3], [.18, 1.2], [.7, 1.3], [.72, 1.42], [.1, 1.5], [.08, 1.9], [0, 1.95]], 20), M(40, .6, -3), C('#cfc8ba'));
    for (const [x, z, h] of [[24, 4, 7.2], [30, -8, 7.8], [24, -18, 6.8], [52, 5, 7.6], [56, -12, 7.4], [47, -19, 6.9], [34, 7.5, 6.5], [58, 8, 7.0]]) tree(K, x, .12, z, h, 300 + x * 3 + z, { crown: 1.15 });
    for (const [x, z, a] of [[37.2, 6.2, Math.PI], [42.8, 6.2, Math.PI], [35, -3, Math.PI / 2], [45, -3, -Math.PI / 2], [40, -9.5, 0]]) bench(x, z - .15 + .15, a);
    for (let i = 0; i < 14; i++) { const x = x0 + 1 + i * 3.1; if (Math.abs(x - 40) < 2.5) continue; S.foliage.add(bbox(2.6, .7, .9, .25), M(x, .45, z1 - 3.7), mixc(K.PAL.plant, '#3f6a2a', .3)); }
    for (const [x, z] of [[36.6, 1.5], [43.4, -7.5]]) { S.satin.add(revolve([[0, 0], [.12, 0], [.09, .3], [.06, 3.4], [0, 3.4]], 10), M(x, .12, z), C('#2c2e31')); S.plain.add(revolve([[0, 0], [.16, 0], [.22, .3], [.12, .55], [0, .6]], 12), M(x, 3.5, z), C('#f6f0de'), E('#ffe7b8', 4, CH.NIGHT)); }
    S.satin.box((x0 + x1) / 2, .3, z1 - .15, x1 - x0, .36, .2, C('#bdb7ab'), .03);
  }

  // ── neighbour houses: south x < −28 and x > 28 (facade z = 32 faces −Z), north x < −24 and x > 62 (facade z = 12 faces +Z)
  row(K, -28, -160, zS + ST.walk, -1, 11); row(K, 28, 160, zS + ST.walk, -1, 12);
  row(K, -24.2, -160, ST.z0, 1, 13); row(K, 62, 160, ST.z0, 1, 14);
  // ground under the blocks (concrete)
  S.paving.box(0, -.06, 62, X1 - X0, .08, 60, C('#9a968e'), 0); S.paving.box(-95, -.06, -30, 140, .08, 84, C('#9a968e'), 0); S.paving.box(112, -.06, -30, 100, .08, 84, C('#9a968e'), 0);
  // the lot facing the newspaper building (x −24…18): a small square, and the ground behind the park
  if (K.opt.northRow !== false) {
    // low on purpose: the sun of news_day comes from the north, tall houses here would put the whole street in shadow
    const x0 = -24.2, x1 = 18.2, z0 = -22, z1 = 12;
    S.paving.box(18.5, -.06, -30, 87, .08, 84, C('#9a968e'), 0);
    S.grass.box((x0 + x1) / 2, .06, (z0 + z1) / 2, x1 - x0, .12, z1 - z0, C('#5d8a3a'), 0);
    S.paving.box((x0 + x1) / 2, .135, z1 - 1.6, x1 - x0, .03, 3.2, C(PAL.sidewalk), 0); S.paving.box(-2, .135, (z0 + z1) / 2 - 1.6, 3.2, .03, z1 - z0 - 3.2, C(PAL.sidewalk), 0);
    for (const [x, z, h] of [[-19, 4, 7.0], [-12, -6, 7.6], [-19, -16, 6.8], [8, 5, 7.4], [13, -9, 7.2], [4, -18, 6.9], [-9, 7, 6.6]]) tree(K, x, .12, z, h, 400 + x * 3 + z, { crown: 1.1 });
    for (const [x, z, a] of [[-5.2, 6.2, Math.PI], [1.2, 6.2, Math.PI], [-3.9, -6, Math.PI / 2], [-.1, -12, -Math.PI / 2]]) bench(x, z, a);
    for (let i = 0; i < 12; i++) { const x = x0 + 1.5 + i * 3.4; if (Math.abs(x + 2) < 2.6) continue; S.foliage.add(bbox(2.8, .7, .9, .25), M(x, .45, z1 - 3.7), mixc(K.PAL.plant, '#3f6a2a', .3)); }
    for (const [x, z] of [[-7.5, 8.6], [3.5, 8.6], [-2, -10]]) { S.satin.add(revolve([[0, 0], [.12, 0], [.09, .3], [.06, 3.4], [0, 3.4]], 10), M(x, .12, z), C('#2c2e31')); S.plain.add(revolve([[0, 0], [.16, 0], [.22, .3], [.12, .55], [0, .6]], 12), M(x, 3.5, z), C('#f6f0de'), E('#ffe7b8', 4, CH.NIGHT)); }
  }
  return { cars };
}
