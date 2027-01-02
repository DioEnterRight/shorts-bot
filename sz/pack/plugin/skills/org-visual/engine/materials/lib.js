// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// materials/lib.js: the shared MATERIALS LIBRARY (procedural textures in code). An addition to kit/mat.js with the same conventions; every world and prop
// of the engine can take its surfaces from here, so new places match the finished ones (one palette logic, one gloss, one texture scale).
// It unifies the surface materials of all the finished episode worlds (wood, stone, brick, plaster, concrete, roofs, roads, paving, soil, grass, snow, ice,
// water, metals, paint, glass, fabric, paper, boards), deduplicated: one factory per surface, options for the variants.
//
// Conventions
//   · UV in METRES: map a mesh with G.boxUV(geo) from kit/mat.js (or your own UVs in metres); `tile` = metres covered by one texture repeat.
//     A few decals use UV 0–1 over the whole object instead (rug, notepad, manhole, gully): their `use` line says so.
//   · `col` = base colour (sRGB hex). Keep albedo near grey: the grade adds about ×1.3 saturation and the light makes the colour (light-and-grade.md §3).
//   · Deterministic and cached: the same call returns the same material object; `seed` gives another pattern. Textures are baked once per pattern.
//   · Nothing here touches post or exposure. Transparent materials (glass, water) need ctx (ctx.keepAlpha keeps the character mask correct).
//
// API
//   import * as ML from '../materials/lib.js';
//   ML.get('brick', { col: '#9b4a35' })      any material by id (ids: ML.LIST)
//   ML.brick({ col, mortar, courses, perRow, tile, seed })   one factory per id (same options), e.g. ML.snow(), ML.asphalt({ tile: 2 }), ML.glass_frosted(ctx)
//   ML.LIST = [{ id, family, use, needsCtx? }]   for catalogs and the swatch sheet (materials/swatch_demo.js, ?m=materials/swatch_demo&page=0|1)
//   Aliases of kit/mat.js (same objects, listed so one catalog covers everything): planks (M.wood), timber, burlap, rope, sand, coal, paint_gloss (M.paint),
//   brass, copper, steel, iron, soot, rust, glass_dark (M.glass), lamp_glow.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { canvasTex, heightTex, per } from '../core/util.js';

const { bake, rgb, mixc, mul, pn, memo, hash2, sst, vnoise, fbm, rng } = M;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI, TAU = PI * 2;
const N2 = k => new THREE.Vector2(k, k), std = o => new THREE.MeshStandardMaterial(o), K = o => JSON.stringify(o);
// texture set → material maps with repeat 1 / tile (UV in metres); the baked image is shared, only the repeat differs
const tiled = (t, tu, tv = tu) => { const o = {}; for (const k of ['map', 'normalMap', 'roughnessMap']) if (t[k]) { const x = t[k].clone(); x.needsUpdate = true; x.repeat.set(1 / tu, 1 / tv); o[k] = x; } return o; };
const tint = (c, h) => { const b = rgb(h); return [c[0] * b[0], c[1] * b[1], c[2] * b[2]]; };
// periodic value noise and pebble cells (seamless; used by the desert ground and rock)
const pvn = (x, y, px, py) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = (i, j) => hash2(((i % px) + px) % px + 3.1, ((j % py) + py) % py + 57.7);
  return lerp(lerp(w(xi, yi), w(xi + 1, yi), u), lerp(w(xi, yi + 1), w(xi + 1, yi + 1), u), v); };
const pfbm = (u, v, px, py, o = 4) => { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * pvn(u * px, v * py, px, py); px *= 2; py *= 2; a *= .5; } return s; };
const cells = (u, v, N, dens, rmin, rmax, seed) => { const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); let h = 0;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ci = xi + di, cj = yi + dj, wi = ((ci % N) + N) % N, wj = ((cj % N) + N) % N; if (hash2(wi + seed, wj * 1.7 + 3.3) > dens) continue;
    const px = ci + .2 + .6 * hash2(wi * 3.1 + seed, wj + 7.7), py = cj + .2 + .6 * hash2(wi + 1.9, wj * 2.3 + seed), r = lerp(rmin, rmax, hash2(wi * 5.3, wj + seed * 1.3)), sq = hash2(wi + 8.8, wj * 4.1 + seed) * .5 + .75;
    const d2 = ((x - px) * (x - px) * sq + (y - py) * (y - py) / sq) / (r * r); if (d2 < 1) h = Math.max(h, Math.pow(1 - d2, .6) * (.6 + .4 * hash2(wi + seed * 2.1, wj + 1.1))); }
  return h; };
// Voronoi distance to the nearest and second-nearest cell centre on a periodic N × N grid
const voro = (u, v, N, seed = 0) => { const x = u * N, y = v * N, cx = Math.floor(x), cy = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = ((cx + i) % N + N) % N, Y = ((cy + j) % N + N) % N, px = cx + i + .15 + .7 * hash2(X + seed, Y), py = cy + j + .15 + .7 * hash2(X + 31 + seed, Y + 17), d = Math.hypot(x - px, y - py);
    if (d < d1) { d2 = d1; d1 = d; id = hash2(X + 5 + seed, Y + 9); } else if (d < d2) d2 = d; }
  return { d1, d2, id }; };

// ══ WOOD ═══════════════════════════════════════════════════════════════════════════════════════════════════════════
// planks / timber: kit/mat.js (aliases at the end). oak_floor: varnished strip parquet, 12 cm boards, butt joints (offices, lobbies, living rooms).
export const oak_floor = ({ col = '#b08a5e', tile = 1.92, rough = .45, seed = 3 } = {}) => memo('L_oak' + K([col, tile, rough, seed]), () => {
  const t = memo('L_oakT' + col + seed, () => { const b = rgb(col), R = rng(seed), N = 16, tone = [], jo = []; for (let i = 0; i < N; i++) { tone.push(.84 + R() * .26); jo.push(R()); }
    return bake(512, (u, v) => { const x = u * N, i = Math.floor(x) % N, f = x - Math.floor(x), e = Math.min(f, 1 - f), w = ((v + jo[i]) % 1 + 1) % 1;
      const gr = vnoise(x * 14 + i * 7, v * 2.6) * .6 + vnoise(x * 40 + i * 3, v * 9) * .4, big = pn(u, v, 3, seed + 2), gap = e < .035 || w < .006;
      const c = mul(b, tone[i] * (.84 + gr * .26) * (.94 + big * .1) * (gap ? .52 : 1)); return [c[0], c[1], c[2], .55 + gr * .15 - (gap ? .4 : 0), gap ? .8 : .42 + gr * .1]; }, { strength: 2.2, rough: true }); });
  return std({ ...tiled(t, tile), roughness: rough / .45, metalness: 0, envMapIntensity: .8 }); });
// walnut_panel: dark satin wall panelling (board rooms, studies): the planks of kit/mat.js in walnut, few wide boards, satin finish
export const walnut_panel = ({ col = '#6b4630', boards = 3, tile = 1.8, seed = 21 } = {}) => memo('L_walnut' + K([col, boards, tile, seed]), () => {
  const m = M.wood({ col, boards, tile, worn: .02, seed, gap: .005 }).clone(); m.roughnessMap = null; m.roughness = .42; m.envMapIntensity = .9; return m; });
// teak_deck: ship or terrace deck: 15 cm planks with dark caulking, two butt joints per plank, grey-weathered teak
export const teak_deck = ({ col = '#9a7650', tileU = 1.8, tileV = 7.2, seed = 0 } = {}) => memo('L_teak' + K([col, tileU, tileV, seed]), () => {
  const t = memo('L_teakT' + col + seed, () => { const base = rgb(col), hsh = (a, b) => hash2(a * 1.7 + .3 + seed, b * 2.3 + .7);
    return bake(1024, (u, v) => { const bu = u * 12, bi = Math.floor(bu) % 12, f = bu - Math.floor(bu), jo = hsh(bi, 7), w = ((v - jo) % 1 + 1) % 1, seg = Math.floor(w * 2), dj = Math.min(Math.abs(w - .5), w, 1 - w);
      const gr = vnoise(bu * 5 + bi * 13, v * 70) * .6 + vnoise(bu * 23 + bi * 3, v * 160) * .4, big = pn(u, v, 3, 5);
      const tone = (.8 + hsh(bi * 3 + seg, 3) * .3) * (.86 + gr * .22) * (.92 + big * .12), caulk = Math.min(f, 1 - f) < .045, joint = dj < .0022;
      const k = caulk ? .22 : joint ? .45 : 1, gy = (base[0] + base[1] + base[2]) / 3, bs = [lerp(base[0], gy, .42) * 1.06, lerp(base[1], gy, .42) * 1.06, lerp(base[2], gy, .42) * 1.04];
      return [bs[0] * tone * k, bs[1] * tone * k * .99, bs[2] * tone * k * .97, .6 + gr * .12 - (caulk ? .45 : 0) - (joint ? .25 : 0), caulk ? .9 : .74 + gr * .12]; }, { strength: 2.6, rough: true }); });
  return std({ ...tiled(t, tileU, tileV), roughness: 1, metalness: 0, envMapIntensity: .6 }); });
// sawn_boards: rough-sawn ceiling or wall boards with dark gaps and saw marks (barns, cellars, huts, old offices)
export const sawn_boards = ({ col = '#c7b49c', boards = 18, tile = 3.2, seed = 55 } = {}) => memo('L_sawn' + K([col, boards, tile, seed]), () => {
  const t = memo('L_sawnT' + K([col, boards, seed]), () => { const b = rgb(col), R = rng(seed), tone = []; for (let i = 0; i < boards; i++) tone.push(.86 + R() * .22);
    return bake(512, (u, v) => { const x = u * boards, i = Math.floor(x) % boards, f = x - Math.floor(x), e = Math.min(f, 1 - f), gap = e < .045;
      const saw = vnoise(x * 3 + i * 9, v * 26) * .5 + vnoise(x * 50 + i, v * 4) * .5, n = pn(u, v, 6, seed);
      const c = mul(b, tone[i] * (.82 + saw * .24 + n * .08) * (gap ? .25 : 1)); return [c[0], c[1], c[2], gap ? .05 : .55 + saw * .25, .92]; }, { strength: 2.4, rough: true }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .5 }); });
// weathered_wood: sun-dried grey timber with grain along U, long cracks and knots (desert shacks, fences, old posts)
export const weathered_wood = ({ col = '#9a8466', tileU = .8, tileV = .2, seed = 0 } = {}) => memo('L_wwood' + K([col, tileU, tileV, seed]), () => {
  const t = memo('L_wwoodT' + seed, () => heightTex(512, (u, v) => { let h = .5 + .34 * (pfbm(u, v, 3, 34, 3) - .5) * 2 + .09 * Math.sin(TAU * (v * 7 + .5 * pfbm(u, v, 2, 3, 2)));
    for (const [cv, u0, u1] of [[.18, .05, .5], [.47, .4, .95], [.76, .15, .7], [.9, .6, 1.0]]) { let dv = v - cv - .01 * Math.sin(TAU * 2 * u + cv * 9); dv -= Math.round(dv); h -= .55 * Math.exp(-dv * dv / (.007 * .007)) * sst(u0, u0 + .05, u) * sst(u1, u1 - .05, u); }
    return clamp(h); }, 2.4));
  return std({ ...tiled(t, tileU, tileV), color: col, roughness: .93, metalness: 0, envMapIntensity: .5 }); });
// fine_grain_wood: light furniture or tool wood with wavy grain lines and small knots (stocks, handles, chairs, desks); col tints it
export const fine_grain_wood = ({ col = '#b98a5a', tile = .5, rough = .55 } = {}) => memo('L_fgw' + K([col, tile, rough]), () => {
  const t = memo('L_fgwT', () => canvasTex(256, 256, (g, w, h) => { const R = rng(11); g.fillStyle = '#ece7e0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) { const y = R() * h, a = .05 + .22 * R() * R(), ph = R() * TAU, am = .6 + 2.6 * R(), k = 1 + Math.floor(R() * 3); g.strokeStyle = R() < .78 ? `rgba(62,40,22,${a})` : `rgba(255,250,240,${a * .8})`; g.lineWidth = .6 + 2.4 * R() * R(); g.beginPath();
      for (let x = -8; x <= w + 8; x += 8) { const yy = y + am * Math.sin(x / w * TAU * k + ph); if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
    for (let i = 0; i < 2; i++) { const x = 40 + R() * 180, y = 40 + R() * 180; for (let r = 9; r > 1; r -= 2) { g.strokeStyle = `rgba(50,30,16,${.10 + .05 * (9 - r)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r * 1.9, r, 0, 0, TAU); g.stroke(); } } }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 1 / tile); return std({ map, color: col, roughness: rough, metalness: 0, envMapIntensity: .8 }); });

// ══ STONE AND ROCK ═════════════════════════════════════════════════════════════════════════════════════════════════
// limestone: natural limestone rock face: big soft blotches, pits and fine cracks (mountains, cliffs, quarries, cave walls)
export const limestone = ({ col = '#cfc8b9', tile = 3, seed = 0 } = {}) => memo('L_lime' + K([col, tile, seed]), () => {
  const t = memo('L_limeT' + col + seed, () => bake(512, (u, v) => { const s = seed * 1.7, big = pn(u, v, 3, 1.3 + s), mid = pn(u, v, 9, 4.1 + s), fine = hash2(Math.floor(u * 512), Math.floor(v * 512)), blot = pn(u, v, 5, 7.7 + s), lump = pn(u, v, 6, 3.3 + s);
    const crack = 1 - sst(0, .022, Math.abs(pn(u, v, 4, 11.1 + s) - .5)), pit = sst(.68, .8, pn(u, v, 20, 9.3 + s));
    const k = .8 + (big - .5) * .24 + (mid - .5) * .16 + (blot - .5) * .14 + (fine - .5) * .07 - pit * .16 - crack * .3, c = tint([k * .985, k * .99, k], col);
    return [c[0], c[1], c[2], .5 + big * .3 + lump * .35 + mid * .2 - pit * .3 - crack * .4 + fine * .04, .86 + pit * .08]; }, { strength: 4.2, rough: true }));
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .6 }); });
// ashlar: dressed stone blocks in courses with thin mortar (portals, bridges, walls, fortresses)
export const ashlar = ({ col = '#c4bba9', mortar = '#4d4840', tile = 2.4, seed = 0 } = {}) => memo('L_ash' + K([col, mortar, tile, seed]), () => {
  const t = memo('L_ashT' + K([col, mortar, seed]), () => { const mo = mul(rgb(mortar), 1); return bake(512, (u, v) => {
    const row = Math.floor(v * 4), fv = v * 4 - row, uu = u * 2 + (row % 2) * .5, colm = Math.floor(uu), fu = uu - colm, id = hash2(((colm % 2) + 2) % 2 + row * 7.1 + seed, row * 3.3);
    const e = Math.min(fu * 1.2, (1 - fu) * 1.2, fv * .6, (1 - fv) * .6), bev = sst(0, .04, e), isM = e < .014, n = pn(u, v, 8, 3.1 + seed);
    if (isM) return [mo[0], mo[1], mo[2], 0, .95];
    const k = (.66 + id * .24 + (n - .5) * .14) * (.8 + .2 * bev) / .78, c = tint([k, k * .975, k * .95], col); return [c[0], c[1], c[2], .35 + .55 * bev + n * .1, .9]; }, { strength: 4.5, rough: true }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .6 }); });
// granite: fine-grained speckled stone (kerbs, steps, plinths, monuments, sills)
export const granite = ({ col = '#a19c95', tile = 1.4, rough = .78 } = {}) => memo('L_gran' + K([col, tile, rough]), () => {
  const t = memo('L_granT' + col, () => bake(256, (u, v) => { const sp = hash2(Math.floor(u * 256), Math.floor(v * 256)), m = pn(u, v, 5, 2.2), f = pn(u, v, 17, 5.5);
    const k = (.80 + m * .12 + (f - .5) * .12 + (sp > .93 ? -.16 : sp < .05 ? .10 : 0)) / .86, c = tint([k, k * .985, k * .97], col); return [c[0], c[1], c[2], .5 + m * .3 + f * .2, rough]; }, { strength: 1.6, rough: true }));
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .7 }); });
// castle_stone: old hand-cut stone with a painted look: soft light and dark patches, sparse pits, faint cracks (tunnels, vaults, fortress walls, cellars)
export const castle_stone = ({ col = '#a39c8f', tile = 1.25, flat = false } = {}) => memo('L_cast' + K([col, tile, flat]), () => {
  const t = memo('L_castT', () => { const blot = per((x, y) => fbm(x, y, 4), 4), fine = per((x, y) => fbm(x + 3.7, y + 9.1, 3), 26), pit = per((x, y) => fbm(x + 11.3, y + 5.2, 2), 44);
    const crack = per((x, y) => vnoise(x, y), 6), speck = per((x, y) => vnoise(x + 2.2, y + 8.8), 70);
    const paint = bake(512, (u, v) => { const k = .86 + .14 * sst(.32, .72, blot(u, v)) - .10 * sst(.52, .26, blot(u + .37, v + .11)) - .09 * sst(.66, .74, pit(u, v)) - .07 * sst(.016, .0, Math.abs(crack(u, v) - .5)) * sst(.5, .68, blot(u + .2, v + .6)) - .09 * sst(.76, .9, speck(u, v)) + .05 * sst(.24, .1, speck(u, v));
      return [k, k, k, blot(u, v) * 1.1 + fine(u, v) * .34 - sst(.66, .74, pit(u, v)) * .5, .93]; }, { strength: 2.6 });
    return paint; });
  return std({ ...tiled(t, tile), color: col, normalScale: N2(flat ? .38 : .8), roughness: flat ? .86 : .93, metalness: 0, envMapIntensity: .55 }); });
// desert_rock: sandstone or mesa side with horizontal strata, thin grooves, pits and a few vertical cracks (canyons, mesas, cave mouths); top = boulder tops
export const desert_rock = ({ col = '#a88a6a', tileU = 5, tileV = 2.5, top = false } = {}) => memo('L_drock' + K([col, tileU, tileV, top]), () => {
  const t = memo('L_drockT' + top, () => top
    ? heightTex(512, (u, v) => clamp(.58 + .3 * (pfbm(u, v, 5, 5, 4) - .5) * 2 - .34 * cells(u, v, 15, .3, .1, .3, 6) - .2 * cells(u, v, 40, .25, .15, .35, 8)), 2.6)
    : heightTex(512, (u, v) => { const lines = [[.13, .9, 1.1], [.31, .6, 3.2], [.52, 1.0, 5.4], [.68, .5, .4], [.86, .8, 2.2]], cracks = [[.21, .1, .62, 2.0], [.57, .4, .98, 4.1], [.83, 0, .45, .7]];
      let h = .52 + .36 * (pfbm(u, v, 3, 26, 4) - .5) * 2 + .16 * (pfbm(u, v, 9, 9, 3) - .5) * 2;
      for (const [lv, dep, ph] of lines) { let dv = v - lv - .012 * Math.sin(TAU * 2 * u + ph) - .006 * Math.sin(TAU * 7 * u + ph * 2); dv -= Math.round(dv); h -= .5 * dep * Math.exp(-dv * dv / (.0055 * .0055)) * (.45 + .55 * pfbm(u + lv, v, 6, 2, 2)); }
      for (const [cu, v0, v1, ph] of cracks) { let du = u - cu - .012 * Math.sin(TAU * 3 * v + ph) - .005 * Math.sin(TAU * 11 * v + ph); du -= Math.round(du); h -= .6 * Math.exp(-du * du / (.0028 * .0028)) * sst(v0, v0 + .06, v) * sst(v1, v1 - .06, v); }
      return clamp(h - .3 * cells(u, v, 16, .22, .12, .3, 4)); }, 3.0));
  return std({ ...tiled(t, top ? 3 : tileU, top ? 3 : tileV), color: col, roughness: .95, metalness: 0, envMapIntensity: .5 }); });
// fieldstone_wall: dry-stone wall of rounded stones in rough courses (field walls, terraces, garden walls, plinths)
export const fieldstone_wall = ({ col = '#b3a994', joint = '#6f675a', tile = 3, seed = 3 } = {}) => memo('L_fstone' + K([col, joint, tile, seed]), () => {
  const t = memo('L_fstoneT' + K([col, joint, seed]), () => canvasTex(512, 128, c => { const Q = rng(seed), b = new THREE.Color(col), j = new THREE.Color(joint); c.fillStyle = joint; c.fillRect(0, 0, 512, 128);
    for (let row = 0; row < 4; row++) for (let x = (row % 2) * -30; x < 512;) { const w = 40 + Q() * 46, v = .82 + Q() * .3; c.fillStyle = `rgb(${Math.min(255, b.r * 255 * v) | 0},${Math.min(255, b.g * 255 * v * .98) | 0},${Math.min(255, b.b * 255 * v * .95) | 0})`; c.beginPath(); c.roundRect(x + 2, row * 32 + 2, w - 4, 28, 7); c.fill(); x += w; } }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 4 / tile); const nm = memo('L_fstoneN', () => heightTex(256, per((x, y) => fbm(x, y, 3), 18), 2.2).normalMap).clone(); nm.needsUpdate = true; nm.repeat.set(4 / tile, 4 / tile);
  return std({ map, normalMap: nm, normalScale: N2(.6), roughness: .92, metalness: 0, envMapIntensity: .5 }); });
// gravel_path: packed earth with scattered pebbles (paths, farm yards, roadside verges, dry river beds)
export const gravel_path = ({ col = '#a08e73', pebble = '#c2b6a2', tile = 1.9, seed = 91 } = {}) => memo('L_grav' + K([col, pebble, tile, seed]), () => {
  const t = memo('L_gravT' + K([col, pebble, seed]), () => { const b = rgb(col), p = rgb(pebble); return bake(512, (u, v) => { const n = pn(u, v, 7, 3 + seed), f = pn(u, v, 30, 8), pb = cells(u, v, 22, .55, .18, .42, seed), pb2 = cells(u, v, 60, .5, .2, .4, seed + 7);
    let c = mul(b, .82 + n * .2 + f * .1); c = mixc(c, mul(p, .78 + hash2(Math.floor(u * 22), Math.floor(v * 22)) * .35), sst(.05, .3, pb)); c = mixc(c, mul(p, .9), sst(.1, .4, pb2) * .6);
    return [c[0], c[1], c[2], n * .3 + pb * .6 + pb2 * .2, .95 - pb * .15]; }, { strength: 2.8, rough: true }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .45 }); });
// ballast: railway track ballast: packed angular stones in mixed greys; snow 0–1 dusts the gaps (track beds, quarry heaps, gravel yards)
export const ballast = ({ pal = ['#8c867c', '#6f6a63', '#a29b8e', '#5d5953', '#988f80'], snow = 0, tile = 1.6, seed = 0 } = {}) => memo('L_ball' + K([pal, snow, tile, seed]), () => {
  const t = memo('L_ballT' + K([pal, snow, seed]), () => { const P = pal.map(rgb), N = 48; return bake(512, (u, v) => { const { d1, d2, id } = voro(u, v, N, seed), edge = sst(0, .22, d2 - d1);
    const c = mul(P[Math.floor(id * P.length) % P.length], (.75 + .4 * hash2(id * 91, id * 37)) * (.62 + .38 * edge)), sn = snow * sst(.46, .62, pn(u, v, 5, 8.8) * .75 + (1 - edge) * .42), cc = mixc(c, [.93, .95, .98], sn);
    return [cc[0], cc[1], cc[2], edge * .8 + (1 - d1) * .2, .9 - sn * .1]; }, { strength: 3.4, rough: true }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .5 }); });

// ══ MASONRY, PLASTER, CONCRETE, FACADES ════════════════════════════════════════════════════════════════════════════
// brick: running-bond brick wall: per-brick tone, a few dark and light bricks, recessed mortar (houses, mills, factories, stations, chimneys).
//   courses = brick courses per tile, perRow = bricks per course per tile (tile 1.5 m, 20 courses = 7.5 cm courses, 7 bricks = 21 cm bricks)
export const brick = ({ col = '#8c4b3a', mortar = '#b3aa98', courses = 20, perRow = 7, tile = 1.5, topEdge = 0, seed = 0 } = {}) => memo('L_brick' + K([col, mortar, courses, perRow, tile, topEdge, seed]), () => {
  const t = memo('L_brickT' + K([col, mortar, courses, perRow, topEdge, seed]), () => { const b = rgb(col), mo = rgb(mortar); return bake(512, (u, v) => {
    const r = Math.floor(v * courses), fv = v * courses - r, bu = u * perRow + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, h = hash2(bi % perRow + seed, r), h2 = hash2(bi % perRow + 17 + seed, r * 3 + 5), n = pn(u, v, 9, 3 + seed);
    const isM = fv < .14 || fu < .045; if (isM) { const c = mul(mo, .9 + n * .15); return [c[0], c[1], c[2], .12, .97]; }
    let c = mul(b, Math.min(1.25, (.84 + h * .24) * (h2 > .9 ? .78 : h2 < .08 ? 1.14 : 1) * (.94 + n * .1))); if (topEdge) c = mixc(c, mul(c, 1.25), topEdge * sst(.9, .97, fv));
    return [c[0], c[1], c[2], .62 + h * .08 + n * .05, .86]; }, { strength: 1.8, rough: true }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .55 }); });
export const brick_old = (o = {}) => brick({ col: '#94604c', mortar: '#3b231b', courses: 16, perRow: 8, topEdge: .6, ...o });   // dark joints, worn light top edges (old mills, farms, polder villages)
export const brick_painted = (o = {}) => brick({ col: '#e6e1d7', mortar: '#efebe3', courses: 16, perRow: 4, tile: 1.2, ...o });   // whitewashed brick (offices, workshops, cellars)
// herringbone_brick: terracotta paving bricks at 45° (20 × 10 cm), four warm tones, sand joints, worn edges (squares, pedestrian streets, courtyards)
export const herringbone_brick = ({ tones = ['#94543f', '#a4654c', '#84503e', '#a8735a'], joint = '#c8b998', tile = 3.2 } = {}) => memo('L_herr' + K([tones, joint, tile]), () => {
  const t = memo('L_herrT' + K([tones, joint]), () => { const TN = tones.map(rgb), J = rgb(joint), n = 1024, U = 32, P = n / U, w = x => ((x % U) + U) % U, sm = x => x * x * (3 - 2 * x);
    return bake(n, (u, v) => { const X = u * U, Y = v * U, cx = Math.floor(X), cy = Math.floor(Y), d = (((cx - cy) % 4) + 4) % 4; let x0 = cx, y0 = cy, bw = 2, bh = 1;
      if (d === 1) x0 = cx - 1; else if (d === 2) { y0 = cy - 1; bw = 1; bh = 2; } else if (d === 3) { bw = 1; bh = 2; }
      const lx = X - x0, ly = Y - y0, e = Math.min(lx, bw - lx, ly, bh - ly) * P, kx = w(x0), ky = w(y0), id = hash2(kx + .37, ky + .71), id2 = hash2(kx * 1.3 + 4.1, ky * .7 + 2.3), id3 = hash2(kx * .9 + 8.3, ky * 1.7 + 5.9);
      const sp = hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), m = pn(u, v, 64, 2), m2 = pn(u, v, 20, 7);
      if (e < 1.15) { const c = mul(J, .85 + sp * .2); return [c[0], c[1], c[2], .04 + sp * .1, .97]; }
      const ed = clamp((e - 1.15) / 3.4), wear = (1 - sm(ed)) * (.35 + .65 * id3); let f = .5 + (m - .5) * .55 + (sp - .5) * .2 + (m2 - .5) * .22;
      const c = mixc(mul(TN[Math.floor(id * TN.length) % TN.length], .8 + f * .4), mul(J, .95), wear * .35);
      const h = .12 + .62 * sm(ed) + (id - .5) * 1.1 * (lx / bw - .5) + (id2 - .5) * 1.1 * (ly / bh - .5) + (id3 - .5) * .12 + (m - .5) * .1;
      return [c[0], c[1], c[2], h, clamp(.6 + id2 * .22 - .07 * sm(ed) + (m - .5) * .12)]; }, { rough: true, strength: 2.2 }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .55 }); });
// plaster: smooth rendered wall with soft trowel variation (interiors, rendered houses, halls, offices)
export const plaster = ({ col = '#e9e4da', tile = 3, rough = .9 } = {}) => memo('L_plas' + K([col, tile, rough]), () => {
  const t = memo('L_plasT' + col, () => { const a = rgb(col); return bake(256, (u, v) => { const n = pn(u, v, 40, 2), m = pn(u, v, 4, 8), f = pn(u, v, 26, 7), c = mul(a, .93 + .05 * n + .03 * m); return [c[0], c[1], c[2], n * .5 + f * .5, rough]; }, { strength: 1.0, rough: true }); });
  return std({ ...tiled(t, tile), normalScale: N2(.5), roughness: 1, metalness: 0, envMapIntensity: .55 }); });
// concrete: cast concrete with soft blotches, speckles and optional formwork joints every quarter tile (quays, bunkers, data halls, car parks, plinths)
export const concrete = ({ col = '#b9b2a4', tile = 4, joints = true, rough = .9 } = {}) => memo('L_conc' + K([col, tile, joints, rough]), () => {
  const t = memo('L_concT' + K([col, joints]), () => { const b = rgb(col); return bake(512, (u, v) => { const n = pn(u, v, 16, 3), m = pn(u, v, 3, 8), sp = hash2(Math.floor(u * 512), Math.floor(v * 512)), j = joints && (u * 4) % 1 < .006 ? .7 : 1;
    const c = mul(b, (.86 + n * .16 + m * .1 + (sp > .97 ? -.12 : sp < .02 ? .08 : 0)) * j); return [c[0], c[1], c[2], n * .5 + (j < 1 ? 0 : .3), rough]; }, { strength: 1.4, rough: true }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .6 }); });
// terrazzo: polished floor of stone chips in a light binder (lobbies, atriums, stations, museums)
export const terrazzo = ({ col = '#d9d3c7', chips = ['#8f8a80', '#f2eee6', '#6f7f8c', '#b0814f', '#7a8a6a'], tile = 1, rough = .5 } = {}) => memo('L_terr' + K([col, chips, tile, rough]), () => {
  const t = memo('L_terrT' + K([col, chips]), () => canvasTex(512, 512, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); const R = rng(2); for (let i = 0; i < 9000; i++) { g.fillStyle = chips[(R() * chips.length) | 0]; const s = 1 + R() * 3; g.globalAlpha = .25 + R() * .5; g.fillRect(R() * W, R() * H, s, s); } g.globalAlpha = 1; }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 1 / tile); return std({ map, roughness: rough, metalness: 0, envMapIntensity: 1 }); });
// facade_far: distant town or harbour facade: light wall with a punched window every 4 × 3 m tile (backdrop buildings seen from > 60 m only)
export const facade_far = ({ col = '#e6e0d4', tileU = 4, tileV = 3 } = {}) => memo('L_ffar' + K([col, tileU, tileV]), () => {
  const t = memo('L_ffarT' + col, () => { const w = rgb(col); return bake(256, (u, v) => { const wx = Math.abs(u - .5), wy = Math.abs(v - .55), win = wx < .14 && wy < .22, fr = wx < .17 && wy < .25, n = vnoise(u * 40, v * 40) * .06;
    const c = win ? [.16 + n, .2 + n, .25 + n] : fr ? [.92, .9, .86] : mul(w, 1 - n); return [...c, win ? .3 : .6, win ? .2 : .9]; }, { strength: 2, rough: true }); });
  return std({ ...tiled(t, tileU, tileV), roughness: 1, envMapIntensity: .6 }); });
// factory_far: distant brick hall with big steel-barred windows, 6 × 6 m tile (harbour sheds, mills, works seen from afar)
export const factory_far = ({ tile = 6 } = {}) => memo('L_fact' + tile, () => {
  const t = memo('L_factT', () => bake(256, (u, v) => { const wx = Math.abs(u - .5), win = wx < .3 && v > .3 && v < .85, bar = win && ((u * 12) % 1 < .12 || (v * 10) % 1 < .12);
    const br = (Math.floor(v * 40) % 2 ? (u * 20 + .5) % 1 : (u * 20) % 1) < .06 || (v * 40) % 1 < .1, n = vnoise(u * 30, v * 30) * .08;
    const c = win ? (bar ? [.25, .26, .27] : [.42 + n, .5 + n, .56 + n]) : br ? [.7, .66, .6] : [.62 + n, .36, .28]; return [...c, br ? .3 : .55, win && !bar ? .15 : .9]; }, { strength: 1.6, rough: true }));
  return std({ ...tiled(t, tile), roughness: 1, envMapIntensity: .6 }); });

// ══ ROOFS AND SHEET METAL ══════════════════════════════════════════════════════════════════════════════════════════
// slate: slate roof in staggered rows with dark edges (town houses, churches, station roofs)
export const slate = ({ col = '#5f6672', tile = 1.2, seed = 0 } = {}) => memo('L_slate' + K([col, tile, seed]), () => {
  const t = memo('L_slateT' + col + seed, () => bake(256, (u, v) => { const r = Math.floor(v * 5), fv = v * 5 - r, bu = u * 4 + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, h = hash2(bi % 4 + seed, r + 3);
    const edge = fu < .03 || fv < .08, k = (.86 + h * .14) * (edge ? .72 : 1) * (.9 + .1 * sst(0, .3, fv)) / .9, c = tint([k, k, k * 1.02], col); return [c[0], c[1], c[2], edge ? .3 : .6 + fv * .1, .55]; }, { strength: 1.6, rough: true }));
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .45 }); });
// pantiles: wavy clay roof tiles with overlapping rows (Dutch and farm houses, barns, sheds)
export const pantiles = ({ col = '#985a46', tile = 1.2 } = {}) => memo('L_pant' + K([col, tile]), () => {
  const t = memo('L_pantT' + col, () => bake(256, (u, v) => { const r = Math.floor(v * 3), fv = v * 3 - r, bu = u * 4, bi = Math.floor(bu), fu = bu - bi, h = hash2(bi % 4, r + 7);
    const wave = .5 + .5 * Math.sin(fu * TAU), lap = sst(0, .2, fv), k = (.84 + h * .12) * (.8 + .2 * lap) * (.93 + .07 * wave) / .85, c = tint([k, k * .98, k * .96], col); return [c[0], c[1], c[2], wave * .35 + lap * .5, .7]; }, { strength: 2.0, rough: true }));
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .6 }); });
// corrugated_tin: corrugated iron sheet with streaky rust (shed roofs, huts, fences, temporary buildings); u runs across the waves; rust 0–1
export const corrugated_tin = ({ col = '#787876', rust = .7, tile = 1 } = {}) => memo('L_tin' + K([col, rust, tile]), () => {
  const t = memo('L_tinT' + K([col, rust]), () => { const a = rgb(col); return bake(256, (u, v) => { const w = Math.sin(u * PI * 2 * 13) * .5 + .5, st = vnoise(u * 60, v * 4) * vnoise(u * 7, v * 1.5), r = sst(.35, .75, st) * rust;
    const c = mixc(a, [.42, .25, .16], r); return [...mul(c, .85 + w * .2), w, .55 + r * .3]; }, { strength: 3, rough: true }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: .35, envMapIntensity: .8 }); });
// standing_seam: metal roof or cladding with a standing seam every 60 cm (modern halls, farm buildings, kiosks)
export const standing_seam = ({ col = '#6d7377', tileU = 2.4, tileV = .6 } = {}) => memo('L_seam' + K([col, tileU, tileV]), () => {
  const t = memo('L_seamT' + col, () => { const a = rgb(col); return bake(128, (u, v) => { const s = sst(0, .05, v) * (1 - sst(.07, .12, v)), n = pn(u, v, 6, 3), c = mul(a, .9 + .14 * n + s * .12); return [c[0], c[1], c[2], s, .45 + .2 * n]; }, { strength: 5, rough: true }); });
  return std({ ...tiled(t, tileU, tileV), roughness: 1, metalness: .4, envMapIntensity: .9 }); });

// ══ STREETS AND PAVING ═════════════════════════════════════════════════════════════════════════════════════════════
// asphalt: road asphalt: light aggregate stones in a dark binder (roads, car parks, runways, platforms)
export const asphalt = ({ col = '#5a5b60', tile = 2 } = {}) => memo('L_asph' + K([col, tile]), () => {
  const t = memo('L_asphT' + col, () => { const base = rgb(col), n = 1024, cell = 8, g = n / cell, hs = (x, y, k) => hash2(x * 1.37 + k * 17.1, y * 1.91 + k * 5.3);
    return bake(n, (u, v) => { const px = u * n, py = v * n, cx = Math.floor(px / cell), cy = Math.floor(py / cell); let best = 9, bb = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = (cx + i + g) % g, Y = (cy + j + g) % g, ox = (cx + i + hs(X, Y, 1)) * cell, oy = (cy + j + hs(X, Y, 2)) * cell, r = 1.6 + hs(X, Y, 3) * 3.2, d = Math.hypot(px - ox, py - oy) / r;
        if (d < 1 && d < best) { best = d; bb = hs(X, Y, 4); } }
      const fine = hash2(Math.floor(px) + .5, Math.floor(py) + .5);
      if (best < 1) { const c = mul(base, .95 + bb * .75 + fine * .06); return [c[0] * 1.03, c[1], c[2] * (.92 + bb * .06), .45 + .55 * Math.sqrt(1 - best * best), .7 + fine * .1]; }
      const c = mul(base, .68 + fine * .1); return [c[0] * 1.03, c[1], c[2] * .94, .22 + fine * .08, .92]; }, { rough: true, strength: 1.5 }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .6 }); });
// paving_tiles: 30 cm concrete pavement tiles with per-tile tone, bevel and joints (pavements, platforms, squares)
export const paving_tiles = ({ col = '#bdb5a6', dark = '#a59d8e', lite = '#cfc8ba', tile = 3 } = {}) => memo('L_pave' + K([col, dark, lite, tile]), () => {
  const t = memo('L_paveT' + K([col, dark, lite]), () => { const base = rgb(col), dk = rgb(dark), lt = rgb(lite), joint = mul(dk, .6), n = 1024, N = 10, P = n / N;
    return bake(n, (u, v) => { const X = u * N, Y = v * N, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, e = Math.min(fx, 1 - fx, fy, 1 - fy) * P;
      const h = hash2(ix + 3.1, iy + 7.7), h2 = hash2(ix + 11.3, iy + 1.9), sp = hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), m = pn(u, v, 20, 3);
      let c = h < .78 ? mixc(base, dk, h * .7) : mixc(base, lt, (h - .78) * 4); c = mul([c[0] * (1 + (h2 - .5) * .06), c[1], c[2] * (1 - (h2 - .5) * .06)], .94 + m * .1 + sp * .05);
      if (e < 1.4) return [...mixc(joint, c, e / 1.4 * .3), 0, .95];
      return [c[0], c[1], c[2], Math.min(1, e / 3.5) * (.88 + m * .12), .82 + sp * .08]; }, { rough: true, strength: 2 }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .55 }); });
// tactile_paving: warning tiles with domes before crossings and platform edges (60 cm tile)
export const tactile_paving = ({ col = '#d2ccbd', tile = .6 } = {}) => memo('L_tact' + K([col, tile]), () => {
  const t = memo('L_tactT' + col, () => { const b = rgb(col), n = 512; return bake(n, (u, v) => { const X = u * 10, Y = v * 10, r = Math.hypot(X - Math.floor(X) - .5, Y - Math.floor(Y) - .5), fx = (u * 2) % 1, fy = (v * 2) % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy) * n / 2;
    const sp = hash2(Math.floor(u * n) + .5, Math.floor(v * n) + .5), m = pn(u, v, 12, 4), dome = r < .34 ? Math.sqrt(1 - (r / .34) ** 2) : 0;
    if (e < 1.5) return [...mul(b, .55), 0, .95];
    const c = mul(b, (.9 + m * .12 + sp * .05) * (dome > 0 ? 1.05 : .97)); return [c[0], c[1], c[2], .25 + dome * .7, dome > 0 ? .6 : .85]; }, { rough: true, strength: 2.6 }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .55 }); });
// manhole_cover: cast-iron manhole lid with frame, studs and two lifting holes; UV 0–1 over a disc (CircleGeometry gives that)
export const manhole_cover = () => memo('L_manh', () => { const t = bake(256, (u, v) => { const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y), sp = hash2(Math.floor(u * 256) + .5, Math.floor(v * 256) + .5), m = pn(u, v, 6, 9);
    const ru = mixc([.19, .175, .165], [.26, .17, .12], m * .6), col = (k, h, ro) => [ru[0] * k, ru[1] * k, ru[2] * k, h, ro];
    if (r > .985) return [.1, .1, .1, .3, .9]; if (r > .9) return col(1.05 + sp * .1, .7, .6); if (r > .86) return col(.25, 0, .95);
    if (Math.hypot(Math.abs(x) - .56, y) < .07) return col(.12, 0, .95); if (r > .74 && r < .8) return col(1.25, .9, .45);
    const gx = x * 6.5 + 100, gy = y * 6.5 + 100, stud = Math.max(Math.abs(gx - Math.floor(gx) - .5), Math.abs(gy - Math.floor(gy) - .5)) < .3 && r < .72;
    return stud ? col(1.3 + sp * .1, .95, .42) : col(.8 + sp * .1, .45, .75); }, { rough: true, strength: 2.4 });
  return std({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: .55, envMapIntensity: .8 }); });
// gully_grate: cast-iron street drain grate with slots; UV 0–1 over the grate (a PlaneGeometry)
export const gully_grate = () => memo('L_gully', () => { const iron = [.18, .17, .16], t = bake(256, (u, v) => { const sp = hash2(Math.floor(u * 256) + .5, Math.floor(v * 256) + .5), k = .9 + sp * .15, fr = Math.min(u, 1 - u) < .05 || Math.min(v, 1 - v) < .08, s = (u * 9) % 1;
    if (fr) return [iron[0] * k * 1.1, iron[1] * k * 1.1, iron[2] * k * 1.1, .8, .55]; if (s > .28 && s < .72 && v > .14 && v < .86 && Math.abs(v - .5) > .03) return [.015, .015, .015, 0, .95];
    return [iron[0] * k, iron[1] * k, iron[2] * k, .65, .6]; }, { rough: true, strength: 2.4 });
  return std({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: .55, envMapIntensity: .8 }); });

// ══ GROUND, GRASS, SNOW, ICE, WATER ════════════════════════════════════════════════════════════════════════════════
// lawn: short mown grass seen close (verges, parks, squares, gardens); for meadows with tall tufts use alpha cards on top
export const lawn = ({ col = '#5c7442', dark = '#3f5530', tile = 2 } = {}) => memo('L_lawn' + K([col, dark, tile]), () => {
  const t = memo('L_lawnT' + K([col, dark]), () => { const b = rgb(col), d = rgb(dark), n = 1024; return bake(n, (u, v) => { const x = Math.floor(u * n), y = Math.floor(v * n), b1 = hash2((x >> 1) + .5, Math.floor((y + (x >> 1) * 3) / 7) + .5), b2 = hash2(Math.floor((x + y) / 6) + 31.5, ((x - y + n) >> 1) + .5);
    const m = pn(u, v, 12, 8), f = pn(u, v, 48, 3), bl = b1 * .55 + b2 * .45, c = mul(mixc(b, d, .12 + m * .34 + bl * .24), .93 + f * .14); return [c[0], c[1], c[2], bl * .7 + f * .3, .9 + bl * .06]; }, { rough: true, strength: 1.8 }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .5 }); });
// soil: moist brown earth with small pebbles (dug ground, flower beds, building sites, under torn-up asphalt)
export const soil = ({ col = '#7a5a3e', dark = '#3f2d1f', pebble = '#a8957b', tile = 1.2 } = {}) => memo('L_soil' + K([col, dark, pebble, tile]), () => {
  const t = memo('L_soilT' + K([col, dark, pebble]), () => { const b = rgb(col), d = rgb(dark), pb = rgb(pebble); return bake(256, (u, v) => { const n = pn(u, v, 6, 11), f = pn(u, v, 24, 4); let c = mul(mixc(d, b, .3 + n * .7), .8 + f * .35), h = n * .5 + f * .5;
    const gx = u * 40, gy = v * 40, ix = Math.floor(gx), iy = Math.floor(gy), hs = hash2(ix + 40.5, iy + 7.2);
    if (hs > .68) { const dd = Math.hypot(gx - ix - .5, gy - iy - .5); if (dd < .34) { const k = sst(.34, .15, dd); c = mixc(c, mul(pb, .75 + hs * .3), k); h += k * .5; } }
    return [c[0], c[1], c[2], h, .97]; }, { strength: 4, rough: true }); });
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .4 }); });
// field_rows: ploughed or sown field with furrows along U (farmland, steppe fields, allotments); col tints it per season
export const field_rows = ({ col = '#8a7656', tile = 3 } = {}) => memo('L_rows' + K([col, tile]), () => {
  const t = memo('L_rowsT', () => bake(512, (u, v) => { const n = pn(u, v, 9, 3), f = pn(u, v, 48, 7), r = Math.sin((v + .012 * (n - .5)) * TAU * 16) * .5 + .5, st = vnoise(u * 240, v * 90), l = .62 + .26 * r * (.6 + .4 * st) + .12 * n + .06 * f; return [l, l, l * .98, r * .55 + st * .25 + f * .2]; }, { strength: 5 }));
  return std({ ...tiled(t, tile), color: col, roughness: .97, metalness: 0, envMapIntensity: .45 }); });
// dry_ground: dry steppe or field earth, fine grain and soft patches (steppes, dirt roads, dry meadows, construction sites)
export const dry_ground = ({ col = '#a08f6c', tile = 3 } = {}) => memo('L_dry' + K([col, tile]), () => {
  const t = memo('L_dryT', () => bake(512, (u, v) => { const n = pn(u, v, 7, 1), f = pn(u, v, 40, 5), s = vnoise(u * 300, v * 300), l = .74 + .16 * n + .12 * f + .08 * s - .12 * sst(.62, .8, pn(u, v, 17, 9)); return [l, l, l, n * .35 + f * .4 + s * .25]; }, { strength: 5 }));
  return std({ ...tiled(t, tile), color: col, roughness: .97, metalness: 0, envMapIntensity: .45 }); });
// rutted_mud: churned mud with irregular cross ruts from wheels or tracks (field roads, front lines, building sites); u runs across the rut
export const rutted_mud = ({ col = '#6e5b45', tile = 2 } = {}) => memo('L_rut' + K([col, tile]), () => {
  const t = memo('L_rutT', () => bake(512, (u, v) => { const n = pn(u, v, 12, 2), sm = pn(u, v, 4, 17), l12 = u * 12 + (pn(u, v, 5, 31) - .5) * 1.2 + 12, j = Math.floor(l12) % 12, y = l12 - Math.floor(l12), rid = (1 - sst(.08, .26, Math.min(y, 1 - y))) * (.25 + .75 * hash2(j, 21)) * (1 - sst(.5, .72, sm)), l = .7 + .14 * rid + .2 * n - .1 * sm;
    return [l, l, l, .3 + rid * .25 + n * .35, .75 - .25 * sm]; }, { strength: 7, rough: true }));
  return std({ ...tiled(t, tile), color: col, roughness: 1, metalness: 0, envMapIntensity: .5 }); });
// desert_ground: desert sand seen close: wind ripples, two sizes of pebbles, fine grain (deserts, test ranges, dunes, dry lake beds)
export const desert_ground = ({ col = '#c9ad8a', tile = 2.4 } = {}) => memo('L_dgr' + K([col, tile]), () => {
  const t = memo('L_dgrT', () => heightTex(1024, (u, v) => { const rp = .5 + .5 * Math.sin(TAU * (11 * v + .32 * Math.sin(TAU * (2 * u + .3)) + .2 * Math.sin(TAU * (5 * u + v) + 1.3)));
    const pb = cells(u, v, 13, .46, .1, .3, 1), gr = cells(u, v, 44, .5, .14, .36, 9), gn = pfbm(u, v, 24, 24, 3); return clamp(.26 + .15 * rp * (.35 + .65 * pfbm(u, v, 4, 4, 2)) + .1 * gn + .2 * gr * (1 - pb) + .62 * pb); }, 3.4));
  return std({ ...tiled(t, tile), color: col, roughness: .96, metalness: 0, envMapIntensity: .5 }); });
// snow: fresh snow cover with soft lumps and sparkle grain (mountains, winter towns, roofs, ledges)
export const snow = ({ col = '#f4f6fa', tile = 5 } = {}) => memo('L_snow' + K([col, tile]), () => {
  const t = memo('L_snowT' + col, () => bake(256, (u, v) => { const a = pn(u, v, 4, 1.1), b = pn(u, v, 13, 6.3), g = hash2(Math.floor(u * 256), Math.floor(v * 256)), k = (.95 + (a - .5) * .05 + (g - .5) * .03) / .95, c = tint([k * .985, k * .99, k], col);
    return [c[0], c[1], c[2], a * .7 + b * .3, .78]; }, { strength: 1.4, rough: true }));
  return std({ ...tiled(t, tile), roughness: 1, metalness: 0, envMapIntensity: .8 }); });
// ice: frozen pond or puddle with a Voronoi crack network (rivers in winter, frozen lakes, icy roads)
export const ice = ({ col = '#cfe0e8', tile = 2, rough = .14 } = {}) => memo('L_ice' + K([col, tile, rough]), () => {
  const t = memo('L_iceT', () => bake(256, (u, v) => { const { d1, d2 } = voro(u, v, 6, 1), cr = 1 - sst(0, .07, d2 - d1), n = pn(u, v, 20, 3), k = 1 - cr * .18; return [k, k, k, .5 - cr * .5 + n * .12]; }, { strength: 5 }));
  return new THREE.MeshPhysicalMaterial({ ...tiled(t, tile), color: col, roughness: rough, metalness: 0, clearcoat: .8, clearcoatRoughness: .08, envMapIntensity: 1.2 }); });
// water_still: calm pond, canal or puddle water: dark glossy surface with fine ripples (needs ctx; for a full reflecting water body use the polder water set)
export const water_still = (ctx, { col = '#2c4a55', tile = 3, opacity = .9 } = {}) => memo('L_water' + K([col, tile, opacity]), () => {
  const t = memo('L_waterT', () => bake(256, (u, v) => { const a = pn(u, v, 6, 2), b = pn(u, v, 17, 8); return [1, 1, 1, a * .6 + b * .4, .05]; }, { strength: .9 }));
  return ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ normalMap: tiled(t, tile).normalMap, normalScale: N2(.35), color: col, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.6, opacity, transparent: true })); });

// ══ METALS AND PAINT ═══════════════════════════════════════════════════════════════════════════════════════════════
// galvanized: hot-dip galvanized steel with spangle (street poles, gantries, railings, crash barriers, ducts)
export const galvanized = ({ col = '#b9bdc1', tile = .6 } = {}) => memo('L_galv' + K([col, tile]), () => {
  const t = memo('L_galvT', () => bake(256, (u, v) => { const a = pn(u, v, 7, 3), b = pn(u, v, 22, 7), c = pn(u, v, 56, 1), k = Math.min(1, .86 + a * .14 + (b - .5) * .14 + (c - .5) * .08);
    return [k, k, k, b * .6 + c * .4, Math.min(1, Math.max(.15, .3 + a * .2 + (b - .5) * .14))]; }, { strength: .8, rough: true }));
  return std({ ...tiled(t, tile), color: col, roughness: 1, metalness: .9, envMapIntensity: 1.1 }); });
// cast_metal: cast iron or cast steel with coarse grain (machine housings, wheels, cannons, turrets, stoves, bollards); col = bare metal or paint colour
export const cast_metal = ({ col = '#3c3c40', metal = .6, tile = .45 } = {}) => memo('L_castm' + K([col, metal, tile]), () => {
  const t = memo('L_castmT', () => bake(256, (u, v) => { const a = pn(u, v, 24, 3), b = pn(u, v, 7, 9); return [1, 1, 1, a * .7 + b * .3, .56 + a * .24]; }, { strength: 3.2, rough: true }));
  const m = tiled(t, tile); return std({ normalMap: m.normalMap, roughnessMap: m.roughnessMap, normalScale: N2(.7), color: col, roughness: 1, metalness: metal, envMapIntensity: 1 }); });
// steel_plate: rolled steel plate with a gentle waviness that catches the light (hulls, tanks, boilers, bridges, machine sides)
export const steel_plate = ({ col = '#7c8288', metal = .5, tile = 1.25 } = {}) => memo('L_plate' + K([col, metal, tile]), () => {
  const t = memo('L_plateT', () => bake(256, (u, v) => { const a = pn(u, v, 3, 11), b = pn(u, v, 30, 5); return [1, 1, 1, a * .8 + b * .2, .44 + b * .12 + a * .08]; }, { strength: 1.2, rough: true }));
  const m = tiled(t, tile); return std({ normalMap: m.normalMap, roughnessMap: m.roughnessMap, normalScale: N2(.3), color: col, roughness: 1, metalness: metal, envMapIntensity: 1.1 }); });
// worn_paint: painted metal that has lived: faded areas, chips down to bare metal and rust; burn 0–1 adds soot and blistered paint (machines, vehicles, doors, signs, boats)
export const worn_paint = ({ col = '#4f6a4a', deep = .7, wear = .6, burn = 0, tile = 2 } = {}) => memo('L_worn' + K([col, deep, wear, burn, tile]), () => {
  const t = memo('L_wornT' + K([col, deep, wear, burn]), () => { const c0 = new THREE.Color(col).multiplyScalar(deep).convertLinearToSRGB(), pc = [c0.r, c0.g, c0.b], sootC = rgb('#15110f'), rustC = rgb('#3d2417'), rustW = rgb('#4a3a30'), metalC = rgb('#77767a');
    return bake(512, (u, v) => { const n1 = pn(u, v, 4, 21), n2 = pn(u, v, 13, 4), n3 = pn(u, v, 46, 8); let c = pc, h = .5, r = .66;
      if (wear > 0) { const fade = (.22 + sst(.46, .70, n1) * .38) * wear, chip = Math.max(sst(.605, .645, n3 * .7 + n2 * .3), sst(.655, .685, n2 * .6 + n1 * .4)) * wear; c = mixc(c, [c[0] * .82 + .16, c[1] * .82 + .16, c[2] * .82 + .14], fade); c = mixc(c, mixc(metalC, rustW, sst(.55, .75, n3) * .6), chip); h -= chip * .35; r += (.5 - r) * chip + fade * .12; }
      if (burn > 0) { const b = sst(.64 - burn * .29, .72 - burn * .29, n1 * .65 + n2 * .35), edge = b * (1 - b) * 4, ru = sst(.52, .66, n2 * .6 + n3 * .4); c = mixc([c[0] * .62, c[1] * .58, c[2] * .52], mixc(sootC, rustC, ru * .55), b); c = mixc(c, rustC, edge * .6); h += (n3 - .5) * .5 * b - edge * .25; r += (.94 - r) * b; }
      return [c[0], c[1], c[2], h, r]; }, { strength: 2.2, rough: true }); });
  return new THREE.MeshPhysicalMaterial({ ...tiled(t, tile), roughness: 1, metalness: .25, clearcoat: .15, clearcoatRoughness: .4, envMapIntensity: 1 }); });
// hammered_metal: hand-forged dark iron with hammer dents (old doors, strongboxes, hinges, bands, gates, lanterns)
export const hammered_metal = ({ col = '#2a3146', rough = .58, metal = .35, tile = .66 } = {}) => memo('L_hamm' + K([col, rough, metal, tile]), () => {
  const t = memo('L_hammT', () => { const dent = per((x, y) => fbm(x, y, 3), 7), fine = per((x, y) => fbm(x + 4.1, y + 1.3, 3), 30); return heightTex(256, (u, v) => dent(u, v) * .8 + fine(u, v) * .2, 3.2); });
  const m = tiled(t, tile); return std({ normalMap: m.normalMap, normalScale: N2(1.2), color: col, roughness: rough, metalness: metal, envMapIntensity: 1 }); });
// welded_plates: large steel plates in staggered rows with weld seams and waviness between frames (ship hulls, storage tanks, bunkers, big machines)
export const welded_plates = ({ col = '#8b9299', metal = .35, tile = 9.6 } = {}) => memo('L_weld' + K([col, metal, tile]), () => {
  const t = memo('L_weldT', () => { const hsh = (a, b) => hash2(a * 1.7 + .3, b * 2.3 + .7); return bake(1024, (u, v) => { const pv = v * 4, row = Math.floor(pv), fv = pv - row, pu = u * 2 + (row % 2) * .5, colm = Math.floor(pu), fu = pu - colm;
    const d = Math.min(Math.min(fu, 1 - fu) * 4.8, Math.min(fv, 1 - fv) * 2.4), n = pn(u, v, 4, 7), fr = (u * 12) % 1, rib = Math.sin(PI * fr);
    const h = .5 - .07 * Math.sin(PI * fv) * rib - .05 * Math.sin(PI * fu) * Math.sin(PI * fv) + .2 * (1 - sst(0, .012, d)) - .12 * sst(.012, .03, d) * (1 - sst(.03, .05, d));
    const tone = (.93 + hsh(colm % 2, row) * .05 + n * .03) * (1 - .12 * (1 - sst(.004, .02, d))); return [tone, tone, tone * 1.01, h, .5 + n * .1]; }, { strength: 2.4, rough: true }); });
  return std({ ...tiled(t, tile), color: col, roughness: 1, metalness: metal, envMapIntensity: 1 }); });
// riveted_panels: thin metal skin in 60 cm panels with grooves and rivet rows (aircraft, trams, coaches, cabinets, lockers)
export const riveted_panels = ({ col = '#cdd0c3', metal = .3, tile = 1.2 } = {}) => memo('L_rivet' + K([col, metal, tile]), () => {
  const t = memo('L_rivetT', () => bake(512, (u, v) => { const mu = u * 1.2, mv = v * 1.2, su = Math.min(mu % .6, .6 - mu % .6), sv = Math.min(mv, 1.2 - mv), seam = Math.min(su, sv), groove = 1 - sst(.0015, .004, seam);
    const ru = ((mu + .02) / .045) % 1, rv = ((mv + .02) / .045) % 1, rivU = (1 - sst(.008, .016, Math.abs(sv - .014))) * (1 - sst(.12, .3, Math.abs(ru - .5))), rivV = (1 - sst(.008, .016, Math.abs(su - .014))) * (1 - sst(.12, .3, Math.abs(rv - .5)));
    const pid = hash2(Math.floor(mu / .6), mv > .6 ? 1 : 0), n = hash2(Math.floor(u * 53), Math.floor(v * 53)), k = (.965 + .05 * pid) * (.985 + .015 * n) * (1 - .25 * groove);
    return [k, k, k, .5 - .3 * groove + .14 * Math.max(rivU, rivV), .5 + .1 * pid]; }, { rough: true, strength: 2.6 }));
  return std({ ...tiled(t, tile), color: col, roughness: 1, metalness: metal, envMapIntensity: 1 }); });
// aluminium: satin brushed aluminium (window frames, laptops, signs, modern furniture) · bronze: warm dark bronze (handrails, plaques, lobby trims, statues)
export const aluminium = ({ rough = .42 } = {}) => memo('L_alu' + rough, () => std({ color: '#a9aeb5', roughness: rough, metalness: .85, envMapIntensity: 1.2 }));
export const bronze = ({ rough = .34 } = {}) => memo('L_bronze' + rough, () => std({ color: '#8a6a44', roughness: rough, metalness: 1, envMapIntensity: 1.3 }));

// ══ GLASS (need ctx) ═══════════════════════════════════════════════════════════════════════════════════════════════
// glass_clear: thin clear architectural glass (office partitions, facades seen from inside, display cases)
export const glass_clear = (ctx, { col = '#cfe3e6', opacity = .14 } = {}) => memo('L_glc' + K([col, opacity]), () => ctx.keepAlpha(std({ color: col, roughness: .06, metalness: 0, opacity, envMapIntensity: .8, depthWrite: false, side: THREE.DoubleSide })));
// glass_frosted: frosted glass with a fine dot screen (meeting-room partitions, bathroom windows, doors); tile in metres across
export const glass_frosted = (ctx, { col = '#eef3f4', opacity = .62, tile = .25 } = {}) => memo('L_glf' + K([col, opacity, tile]), () => {
  const t = memo('L_glfT', () => canvasTex(256, 64, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#dfe7ea'; for (let x = 0; x < W; x += 8) for (let y = 0; y < H; y += 8) { g.beginPath(); g.arc(x + 4, y + 4, 2.2, 0, 6.3); g.fill(); } }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 4 / tile); return ctx.keepAlpha(std({ map, color: col, roughness: .9, opacity, depthWrite: false, side: THREE.DoubleSide })); });

// ══ FABRIC, CARPET, PAPER, BOARDS ══════════════════════════════════════════════════════════════════════════════════
// cloth: plain woven cloth with a soft fbm weave (curtains, uniforms, tablecloths, bags); col sets the colour
export const cloth = ({ col = '#6a6f7c', tile = .5, rough = .92 } = {}) => memo('L_cloth' + K([col, tile, rough]), () => {
  const t = memo('L_clothT', () => heightTex(128, per((x, y) => fbm(x, y, 3), 28), 1.8));
  const m = tiled(t, tile); return std({ normalMap: m.normalMap, normalScale: N2(.6), color: col, roughness: rough, metalness: 0, envMapIntensity: .5 }); });
// wool_knit: chunky knitted wool (scarves, hats, sweaters, mittens); col tints the white yarn
export const wool_knit = ({ col = '#d9d4ca', tile = .06 } = {}) => memo('L_knit' + K([col, tile]), () => {
  const t = memo('L_knitT', () => canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.strokeStyle = 'rgba(96,92,86,.42)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + .8, y + 1); g.lineTo(x + 4, y + 7); g.lineTo(x + 7.2, y + 1); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2.4, y + 1); g.lineTo(x + 4, y + 4.4); g.lineTo(x + 5.6, y + 1); g.stroke(); } }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 1 / tile); return std({ map, color: col, roughness: .96, metalness: 0, envMapIntensity: .4 }); });
// plaid: woollen tartan (blankets, seat covers, shirts, scarves); colours: [ground, broad band, dark band, thin line]
export const plaid = ({ cols = ['#9a2a22', 'rgba(24,62,44,.78)', 'rgba(16,20,40,.55)', '#d8b24a'], tile = .13 } = {}) => memo('L_plaid' + K([cols, tile]), () => {
  const t = memo('L_plaidT' + K(cols), () => canvasTex(128, 128, (g, w) => { g.fillStyle = cols[0]; g.fillRect(0, 0, w, w); g.fillStyle = cols[1]; g.fillRect(0, 20, w, 40); g.fillRect(20, 0, 40, w);
    g.fillStyle = cols[2]; g.fillRect(0, 84, w, 22); g.fillRect(84, 0, 22, w); g.fillStyle = cols[3]; g.fillRect(0, 70, w, 4); g.fillRect(70, 0, 4, w); }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 1 / tile); const nm = cloth({ tile: tile * 2 }).normalMap; return std({ map, normalMap: nm, normalScale: N2(.5), roughness: .95, metalness: 0, envMapIntensity: .4 }); });
// mottled_cloth: weathered canvas or wool with soft patches and scuffs (tarps, coats, tents, sacks, uniforms); col tints it
export const mottled_cloth = ({ col = '#7d7a62', tile = .8 } = {}) => memo('L_mott' + K([col, tile]), () => {
  const t = memo('L_mottT', () => canvasTex(256, 256, (g, w, h) => { const R = rng(71); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h); const wrap = f => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) f(dx, dy); };
    for (let i = 0; i < 150; i++) { const x = R() * w, y = R() * h, r = 14 + 52 * R() * R(), dk = R() < .6, a = .025 + .045 * R(); wrap((dx, dy) => { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, dk ? `rgba(40,36,30,${a})` : `rgba(255,255,255,${a * 1.3})`); gr.addColorStop(1, dk ? 'rgba(40,36,30,0)' : 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); }); }
    for (let i = 0; i < 36; i++) { const x = R() * w, y = R() * h, a = R() * TAU, l = 4 + 22 * R(); g.strokeStyle = R() < .5 ? `rgba(255,255,255,${.08 + .12 * R()})` : `rgba(30,26,22,${.05 + .08 * R()})`; g.lineWidth = .6 + R(); wrap((dx, dy) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke(); }); }
    for (let i = 0; i < 300; i++) { g.fillStyle = R() < .5 ? `rgba(30,26,22,${.03 + .07 * R()})` : `rgba(255,255,255,${.04 + .08 * R()})`; g.fillRect(R() * w, R() * h, 1 + R() * 1.6, 1 + R() * 1.6); } }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 1 / tile); return std({ map, normalMap: cloth({ tile: tile / 2 }).normalMap, normalScale: N2(.4), color: col, roughness: .95, metalness: 0, envMapIntensity: .45 }); });
// doped_canvas: tight doped linen over ribs with stitched tapes (early aircraft, tents, canvas covers); tileU along the cloth, rib = rib spacing (m)
export const doped_canvas = ({ col = '#efe6d2', rib = .26, tileU = .6 } = {}) => memo('L_dope' + K([col, rib, tileU]), () => {
  const t = memo('L_dopeT' + K([col, rib]), () => { const base = rgb(col), knotC = rgb('#7d6a4c'); return bake(512, (u, v) => { const dv = Math.min(v, 1 - v) * rib, saw = Math.abs(((u * tileU / .012) % 1) - .5) * .004, tape = 1 - sst(.014 + saw, .017 + saw, dv);
    const su = ((u * tileU / .05) % 1) - .5, knot = tape * (1 - sst(.002, .0055, Math.hypot(su * .05, dv * .9))), wv = .5 + .5 * Math.sin(u * TAU * 160) * Math.sin(v * TAU * 68), n = hash2(Math.floor(u * 97), Math.floor(v * 41));
    let c = mul(base, .97 + .03 * n); c = mixc(c, mul(c, .95), tape * .8); c = mixc(c, knotC, knot * .8); return [...c, .5 - .12 * Math.sin(PI * v) + .12 * tape + .1 * knot + .004 * wv, .8 - .14 * tape]; }, { rough: true, strength: 3.2 }); });
  return std({ ...tiled(t, tileU, rib), roughness: 1, metalness: 0, envMapIntensity: .55 }); });
// carpet: speckled office or hotel carpet (board rooms, offices, corridors); tile in metres
export const carpet = ({ col = '#5a6170', tile = .5 } = {}) => memo('L_carp' + K([col, tile]), () => {
  const t = memo('L_carpT' + col, () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${.03 + r() * .05})`; g.fillRect(r() * w, r() * h, 2, 2); } }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 1 / tile); return std({ map, normalMap: cloth({ tile: tile / 3 }).normalMap, normalScale: N2(.35), roughness: .98, metalness: 0, envMapIntensity: .35 }); });
// rug: patterned wool rug with a border, a medallion and fringes; UV 0–1 over the whole rug (a PlaneGeometry or a thin box top); cols = [field, border, line, fringe]
export const rug = ({ cols = ['#8a434a', '#3d4254', '#b79a62', '#d9ceb4'] } = {}) => memo('L_rug' + K(cols), () => {
  const map = canvasTex(256, 424, (g, w, h) => { const rnd = rng(9); g.fillStyle = cols[3]; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 2; for (let x = 4; x < w; x += 7) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 14); g.moveTo(x, h - 14); g.lineTo(x, h); g.stroke(); }
    g.fillStyle = cols[1]; g.fillRect(0, 12, w, h - 24); g.fillStyle = cols[2]; g.fillRect(20, 32, w - 40, h - 64); g.fillStyle = cols[0]; g.fillRect(26, 38, w - 52, h - 76);
    for (let i = 0; i < 60; i++) { const x = 26 + rnd() * (w - 52), y = 38 + rnd() * (h - 76), r = 16 + rnd() * 40, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rnd() > .5 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const dia = (r, c) => { g.beginPath(); g.moveTo(w / 2, h / 2 - r * 1.5); g.lineTo(w / 2 + r, h / 2); g.lineTo(w / 2, h / 2 + r * 1.5); g.lineTo(w / 2 - r, h / 2); g.closePath(); g.fillStyle = c; g.fill(); }; dia(66, cols[2]); dia(54, cols[1]); dia(30, cols[3]); });
  return std({ map, normalMap: cloth({ tile: .1 }).normalMap, normalScale: N2(.4), roughness: .97, metalness: 0, envMapIntensity: .35 }); });
// cork_board: pin board cork (offices, newsrooms, classrooms, workshops); tile in metres
export const cork_board = ({ col = '#a98560', tile = .6 } = {}) => memo('L_cork' + K([col, tile]), () => {
  const t = memo('L_corkT' + col, () => canvasTex(256, 256, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); const R = rng(5); for (let i = 0; i < 3000; i++) { g.fillStyle = R() > .5 ? 'rgba(90,55,25,.3)' : 'rgba(235,200,150,.28)'; g.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2); } }, { repeat: true }));
  const map = t.clone(); map.needsUpdate = true; map.repeat.set(1 / tile, 1 / tile); return std({ map, roughness: .95, metalness: 0, envMapIntensity: .4 }); });
// notepad: ruled notepad page with a dark header strip, margin line and handwriting; UV 0–1 over the page (desks, briefings, close-ups)
export const notepad = () => memo('L_pad', () => std({ map: canvasTex(256, 360, (g, w, h) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2a30'; g.fillRect(0, 0, w, 22); g.strokeStyle = 'rgba(80,110,160,.35)'; g.lineWidth = 2; for (let y = 60; y < h - 10; y += 16) { g.beginPath(); g.moveTo(14, y); g.lineTo(w - 14, y); g.stroke(); }
  g.strokeStyle = 'rgba(200,60,60,.35)'; g.beginPath(); g.moveTo(36, 22); g.lineTo(36, h); g.stroke(); g.strokeStyle = 'rgba(30,30,60,.55)'; g.lineWidth = 2.5; g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(44, 70 + k * 32); for (let x = 44; x < 120 + k * 25; x += 6) g.lineTo(x, 70 + k * 32 + Math.sin(x * .4 + k) * 3); } g.stroke(); }), roughness: .85, metalness: 0, envMapIntensity: .5 }));

// ══ ALIASES OF kit/mat.js (one catalog for everything) ═════════════════════════════════════════════════════════════
export const planks = o => M.wood(o), timber = (col, o) => M.timber(col, o), burlap = () => M.burlap(), rope = () => M.rope(), sand = () => M.sandMat(), coal = () => M.coal();
export const paint_gloss = ({ col = '#12688c', ...o } = {}) => M.paint(col, o), brass = () => M.brass(), copper = () => M.copper(), steel = () => M.steel(), iron = () => M.iron(), soot = () => M.soot(), rust = () => M.rust();
export const glass_dark = ctx => M.glass(ctx), lamp_glow = ({ k = 1 } = {}) => M.lampGlow(k);

// ══ CATALOG ════════════════════════════════════════════════════════════════════════════════════════════════════════
export const LIST = [
  { id: 'planks', family: 'wood', use: 'plank walls, floors, sheds, crates (kit/mat.js wood: col, boards, painted, worn)' },
  { id: 'timber', family: 'wood', use: 'beams, posts, sills, sleepers' },
  { id: 'oak_floor', family: 'wood', use: 'varnished strip parquet in offices, lobbies, homes' },
  { id: 'walnut_panel', family: 'wood', use: 'dark satin wall panelling in board rooms and studies' },
  { id: 'teak_deck', family: 'wood', use: 'ship decks, terraces, piers (caulked planks)' },
  { id: 'sawn_boards', family: 'wood', use: 'rough-sawn boards: barn ceilings, cellars, huts' },
  { id: 'weathered_wood', family: 'wood', use: 'sun-dried grey timber: desert shacks, fences, old posts' },
  { id: 'fine_grain_wood', family: 'wood', use: 'furniture and tool wood: desks, chairs, handles, stocks' },
  { id: 'limestone', family: 'stone', use: 'natural rock faces: mountains, cliffs, quarries, caves' },
  { id: 'ashlar', family: 'stone', use: 'dressed stone blocks: portals, bridges, walls' },
  { id: 'granite', family: 'stone', use: 'kerbs, steps, plinths, sills, monuments' },
  { id: 'castle_stone', family: 'stone', use: 'old hand-cut stone: tunnels, vaults, fortress walls, cellars' },
  { id: 'desert_rock', family: 'stone', use: 'sandstone strata: mesas, canyons, cave mouths (top: true for boulder tops)' },
  { id: 'fieldstone_wall', family: 'stone', use: 'dry-stone field and garden walls, terraces' },
  { id: 'gravel_path', family: 'ground', use: 'packed earth with pebbles: paths, farm yards, verges' },
  { id: 'ballast', family: 'ground', use: 'track ballast, gravel heaps, quarry yards (snow 0–1)' },
  { id: 'brick', family: 'masonry', use: 'brick walls: houses, mills, factories, stations' },
  { id: 'brick_old', family: 'masonry', use: 'old brick with dark joints: farms, mills, villages' },
  { id: 'brick_painted', family: 'masonry', use: 'whitewashed brick: offices, workshops, cellars' },
  { id: 'herringbone_brick', family: 'paving', use: 'terracotta herringbone paving: squares, courtyards' },
  { id: 'plaster', family: 'masonry', use: 'rendered walls and ceilings, inside and out' },
  { id: 'concrete', family: 'masonry', use: 'cast concrete: quays, bunkers, halls, car parks' },
  { id: 'terrazzo', family: 'masonry', use: 'polished terrazzo floors: lobbies, stations, museums' },
  { id: 'facade_far', family: 'masonry', use: 'distant facades with windows (backdrops only)' },
  { id: 'factory_far', family: 'masonry', use: 'distant brick halls with big windows (backdrops only)' },
  { id: 'slate', family: 'roof', use: 'slate roofs: town houses, churches, stations' },
  { id: 'pantiles', family: 'roof', use: 'wavy clay tiles: farm houses, barns, sheds' },
  { id: 'corrugated_tin', family: 'roof', use: 'corrugated iron: shed roofs, huts, fences (rust 0–1)' },
  { id: 'standing_seam', family: 'roof', use: 'standing-seam metal roofs and cladding' },
  { id: 'asphalt', family: 'paving', use: 'roads, car parks, platforms' },
  { id: 'paving_tiles', family: 'paving', use: '30 cm pavement tiles: sidewalks, platforms, squares' },
  { id: 'tactile_paving', family: 'paving', use: 'warning tiles at crossings and platform edges' },
  { id: 'manhole_cover', family: 'paving', use: 'cast-iron manhole lid (UV 0–1 disc)' },
  { id: 'gully_grate', family: 'paving', use: 'street drain grate (UV 0–1 plane)' },
  { id: 'lawn', family: 'ground', use: 'short grass: verges, parks, gardens' },
  { id: 'soil', family: 'ground', use: 'moist earth with pebbles: beds, building sites' },
  { id: 'field_rows', family: 'ground', use: 'ploughed or sown fields with furrows' },
  { id: 'dry_ground', family: 'ground', use: 'dry steppe and dirt roads' },
  { id: 'rutted_mud', family: 'ground', use: 'churned mud with wheel or track ruts' },
  { id: 'desert_ground', family: 'ground', use: 'desert sand with ripples and pebbles' },
  { id: 'sand', family: 'ground', use: 'plain sand (kit/mat.js)' },
  { id: 'snow', family: 'snow', use: 'snow cover: mountains, winter towns, roofs, ledges' },
  { id: 'ice', family: 'snow', use: 'frozen ponds, rivers and roads' },
  { id: 'water_still', family: 'water', use: 'calm pond or canal water (needs ctx)', needsCtx: true },
  { id: 'galvanized', family: 'metal', use: 'street poles, gantries, railings, barriers' },
  { id: 'cast_metal', family: 'metal', use: 'cast iron or steel: machines, wheels, stoves, bollards' },
  { id: 'steel_plate', family: 'metal', use: 'rolled plate: tanks, boilers, bridges, machine sides' },
  { id: 'worn_paint', family: 'metal', use: 'used painted metal: machines, doors, vehicles (wear, burn)' },
  { id: 'hammered_metal', family: 'metal', use: 'forged iron: old doors, strongboxes, hinges, gates' },
  { id: 'welded_plates', family: 'metal', use: 'hull plates with welds: ships, tanks, bunkers' },
  { id: 'riveted_panels', family: 'metal', use: 'thin riveted skin: aircraft, trams, lockers' },
  { id: 'aluminium', family: 'metal', use: 'window frames, laptops, signs, modern furniture' },
  { id: 'bronze', family: 'metal', use: 'handrails, plaques, lobby trims, statues' },
  { id: 'brass', family: 'metal', use: 'brass fittings, instruments (kit/mat.js)' },
  { id: 'copper', family: 'metal', use: 'copper pipes, kettles, roofs (kit/mat.js)' },
  { id: 'steel', family: 'metal', use: 'bright steel (kit/mat.js)' },
  { id: 'iron', family: 'metal', use: 'dark iron (kit/mat.js)' },
  { id: 'soot', family: 'metal', use: 'matte black smokebox iron (kit/mat.js)' },
  { id: 'rust', family: 'metal', use: 'rusted iron (kit/mat.js)' },
  { id: 'paint_gloss', family: 'metal', use: 'glossy lacquer: vehicle bodies (kit/mat.js paint)' },
  { id: 'glass_clear', family: 'glass', use: 'clear partitions and facades (needs ctx)', needsCtx: true },
  { id: 'glass_frosted', family: 'glass', use: 'frosted partitions and doors (needs ctx)', needsCtx: true },
  { id: 'glass_dark', family: 'glass', use: 'dark glossy window glass (kit/mat.js, needs ctx)', needsCtx: true },
  { id: 'cloth', family: 'fabric', use: 'plain cloth: curtains, uniforms, tablecloths' },
  { id: 'wool_knit', family: 'fabric', use: 'knitted wool: scarves, hats, sweaters' },
  { id: 'plaid', family: 'fabric', use: 'tartan: blankets, seat covers, shirts' },
  { id: 'mottled_cloth', family: 'fabric', use: 'weathered canvas: tarps, coats, tents, sacks' },
  { id: 'doped_canvas', family: 'fabric', use: 'doped linen over ribs: early aircraft, canvas covers' },
  { id: 'burlap', family: 'fabric', use: 'sacking (kit/mat.js)' },
  { id: 'rope', family: 'fabric', use: 'rope (kit/mat.js)' },
  { id: 'carpet', family: 'fabric', use: 'speckled office and hotel carpet' },
  { id: 'rug', family: 'fabric', use: 'patterned rug with border and fringes (UV 0–1)' },
  { id: 'cork_board', family: 'paper', use: 'pin boards in offices, newsrooms, classrooms' },
  { id: 'notepad', family: 'paper', use: 'ruled notepad page (UV 0–1)' },
  { id: 'coal', family: 'ground', use: 'coal heaps (kit/mat.js)' },
  { id: 'lamp_glow', family: 'light', use: 'emissive lamp glass and flames (kit/mat.js)' },
];
const NEEDS_CTX = new Set(['water_still', 'glass_clear', 'glass_frosted', 'glass_dark']);
const F = { oak_floor, walnut_panel, teak_deck, sawn_boards, weathered_wood, fine_grain_wood, limestone, ashlar, granite, castle_stone, desert_rock, fieldstone_wall, gravel_path, ballast,
  brick, brick_old, brick_painted, herringbone_brick, plaster, concrete, terrazzo, facade_far, factory_far, slate, pantiles, corrugated_tin, standing_seam, asphalt, paving_tiles, tactile_paving,
  manhole_cover, gully_grate, lawn, soil, field_rows, dry_ground, rutted_mud, desert_ground, snow, ice, water_still, galvanized, cast_metal, steel_plate, worn_paint, hammered_metal, welded_plates,
  riveted_panels, aluminium, bronze, glass_clear, glass_frosted, cloth, wool_knit, plaid, mottled_cloth, doped_canvas, carpet, rug, cork_board, notepad,
  planks, timber, burlap, rope, sand, coal, paint_gloss, brass, copper, steel, iron, soot, rust, glass_dark, lamp_glow };
// get(id, options, ctx): any material by id; ctx is required for glass and water
export function get(id, o = {}, ctx = null) { const f = F[id]; if (!f) throw new Error('materials/lib: unknown id ' + id);
  if (NEEDS_CTX.has(id)) { if (!ctx) throw new Error('materials/lib: ' + id + ' needs ctx: get(id, options, ctx)'); return id === 'glass_dark' ? f(ctx) : f(ctx, o); }
  if (id === 'timber') return f(o.col, o); return f(o); }
// demo: ?m=materials/lib = the swatch sheet
export async function demo(ctx) { return (await import('./swatch_demo.js')).demo(ctx); }
