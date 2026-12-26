// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/parking_lot.js: a supermarket parking lot at the edge of a Dutch town: 2 × 18 perpendicular bays along an aisle, a low supermarket hall (brick plinth, white panels, red band,
//   glazed entrance porch with sliding doors, a neutral SUPERMARKET sign and four produce posters), double-headed lamps, a trolley shelter with 20 trolleys, wheel stops, oil stains,
//   patches, a disabled-bay pictogram, hedges and young trees along the rows, lime trees, a low white fence and gabled houses around. Units: metres, Y up.
// build(ctx, { origin = [0, 0, 0], rot = 0, marks, parent }) → { group, set({ t }), anchors, anchorsW, cams, stats }   marks = bays with a pictogram [['N' | 'S', bay index], …]
//   trolley(ctx, { full = 0, parent }) → { group }   shopping trolley: origin on the ground under its centre, handle toward −X, full 0–1 = shopping bags
// LAYOUT (LOT, local coordinates; nothing higher than 3 cm stands on the bays and the aisle, wheel stops are 25 cm from the curb, so cars can drive the aisle and park):
//   aisle along z = −1.75 from x = 12 to 62; perpendicular bays 2.7 m wide (18 per row, lines at x = 12 + 2.7·i); north row z in [−10.2, −5.2], south row z in [1.7, 6.7];
//   the shop front in the plane x = 7 faces +X, entrance centre z = −1.75, building 40 × 90 m; lamps [20, −13] [44, −13] [20, 9.5] [44, 9.5]; trolley shelter [14, 8.5].
//   At the default origin the lot overlaps sets/town_square.js (both were separate places at the same coordinates): pass origin when you use both, e.g. [0, 0, 600].
// Light: town_mid (noon) with sky preset 'mid'; the shadow window should sit over the lot (demo: ctx.setShadow({ cx: 34, cz: -2, half: 40 })). Draw calls: meshes merged by material,
//   the parked trolleys are 2 InstancedMeshes, the greenery 3 meshes of ./town_foliage.js. Cars are group A (place them yourself on the bays).
// Example: const lot = await build(ctx, { origin: [0, 0, 600] }); ctx.setCam(...lot.cams.aisle.slice(0, 3), lot.cams.aisle.slice(3, 6), lot.cams.aisle[6]);
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as TK from './town_kit.js';
import * as FOL from './town_foliage.js';

const { G, sst, rng, hash2, pn, rgb, mixc, mul, fbm } = M, PI = Math.PI, L = { CURB: TK.CURB };
export const LOT = { aisleZ: -1.75, x0: 12, x1: 62, bay: 2.7, n: 18, zN: [-10.2, -5.2], zS: [1.7, 6.7], frontX: 7, lamps: [[20, -13], [44, -13], [20, 9.5], [44, 9.5]], shelter: [14, 8.5] };
// base colours (before post; post adds saturation and contrast)
const COL = { asph: '#4c473b', wall: '#ebe6da', red: '#c02e1f', brick: '#9a4a36', pave: '#c6c0b4', curb: '#b7b4ab', grass: '#5d833f', alu: '#b3b1ab', conc: '#bdb9ad', paint: '#ecebe4', fence: '#e6e3da' };

// ── helper shapes and buckets ──
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const mx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, zParam = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, zParam));
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
// col: hex / [r, g, b] = one vertex colour; true = the geometry has its own colours; nothing = no colours
function prep(geo, m4, col, uvm) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m4) g.applyMatrix4(m4);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && !(k === 'color' && col === true)) g.deleteAttribute(k);
  if (uvm) G.boxUV(g);
  if (col && col !== true) { const c = typeof col === 'string' ? lin(col) : col, n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return g; }
class Bk { constructor(uvm = false) { this.l = []; this.uvm = uvm; }
  add(geo, m4, col) { this.l.push(prep(geo, m4, col, this.uvm)); return this; }
  geo() { return G.merge(this.l); }
  mesh(mat, cast = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = true; return m; } }
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r0, r1, h, n = 14) => new THREE.CylinderGeometry(r0, r1, h, n);
const bx = (x0, x1, y0, y1, z0, z1, r = 0) => (r ? G.rbox(x1 - x0, y1 - y0, z1 - z0, r) : box(x1 - x0, y1 - y0, z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
// horizontal plane with subdivisions and a vertex colour by position
function flat(x0, x1, z0, z1, y, step = 0, colFn = null) {
  const w = x1 - x0, d = z1 - z0, nx = step ? Math.max(1, Math.round(w / step)) : 1, nz = step ? Math.max(1, Math.round(d / step)) : 1;
  const g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  if (colFn) { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = colFn(p.getX(i), p.getZ(i)); a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  return g; }
// quad a, b, c, d (counter-clockwise seen from the front) with a UV window [u0, v0, u1, v1]
function quad(a, b, c, d, uv = [0, 0, 1, 1]) { const g = new THREE.BufferGeometry(), [u0, v0, u1, v1] = uv;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1]), 2)); g.computeVertexNormals(); return g; }
// prism / tube between two points → [geometry, matrix]
function bar(a, b, w = .05, round = 0) { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), len = d.length();
  return [round ? new THREE.CylinderGeometry(w, w, len, round, 1, true) : new THREE.BoxGeometry(w, len, w), new THREE.Matrix4().compose(A.add(Bv).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), ONE)]; }
const tubeG = (pts, r, seg = 6, k = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'catmullrom', .25), pts.length * k, r, seg, false);
const lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ── textures (baked once, UV in metres) ──
const texAsph = () => M.memo('lotAsph', () => { const A = rgb(COL.asph);
  return M.bake(512, (u, v) => { const x = Math.floor(u * 512), y = Math.floor(v * 512), h1 = hash2(x * 1.31 + 3.1, y * 1.73 + 7.7), h2 = hash2(x * .77 + 91.3, y * 2.11 + 17.9);
    const n = pn(u, v, 48, 2), big = pn(u, v, 6, 9), stone = sst(.90, .985, h1), pit = sst(.12, .02, h2);
    const k = .78 + n * .30 + big * .14 + stone * .42 - pit * .32, c = mixc(mul(A, k), [.62, .60, .56], stone * .35);
    return [c[0], c[1], c[2], n * .45 + stone * .55 - pit * .5, .93 - stone * .3]; }, { strength: 1.5, rep: [1 / 3, 1 / 3], rough: true }); });
// white panels: the texture = 2 × 2 panels (6 × 2.2 m), 2 cm joint
const texPanel = () => M.memo('lotPanel', () => { const W = rgb(COL.wall);
  const t = M.bake(512, (u, v) => { const pu = u * 2, pv = v * 2, iu = Math.floor(pu), iv = Math.floor(pv), fu = pu - iu, fv = pv - iv;
    const d = Math.min(Math.min(fu, 1 - fu) * 3.0, Math.min(fv, 1 - fv) * 1.1), gap = sst(.013, .004, d), bev = sst(.04, .013, d), n = pn(u, v, 10, 4);
    const c = mul(W, (1 - .035 * hash2(iu + 3, iv * 7 + 1) - .03 + n * .05) * (1 - gap * .5));
    return [c[0], c[1], c[2], .6 - bev * .22 - gap * .35, .48 + n * .12 + gap * .3]; }, { strength: 2.2, rep: [1 / 6, 1 / 2.2], rough: true });
  for (const k of ['map', 'normalMap', 'roughnessMap']) t[k].offset.set(1.75 / 6, -.6 / 2.2);
  return t; });
// brick plinth: 1 × 0.5 m, stretcher bond
const texBrick = () => M.memo('lotBrick', () => { const B = rgb(COL.brick), Mo = rgb('#c4bbab');
  return M.bake(256, (u, v) => { const r = Math.floor(v * 6), bu = u * 4 + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, fv = v * 6 - r;
    const m = Math.min(Math.min(fu, 1 - fu) * .25, Math.min(fv, 1 - fv) * .0833), mort = sst(.009, .003, m), n = pn(u, v, 20, 6), tone = .80 + .38 * hash2((bi % 4) * 3.7 + r * 5.3, r * 1.7 + (bi % 4));
    const c = mixc(mul(B, tone * (.9 + n * .2)), Mo, mort); return [c[0], c[1], c[2], (1 - mort) * .6 + n * .25, .86]; }, { strength: 2.4, rep: [1, 2] }); });
// sidewalk: concrete paving 40 × 40 cm
const texPave = () => M.memo('lotPave', () => { const P = rgb(COL.pave);
  return M.bake(256, (u, v) => { const r = Math.floor(v * 4), bu = u * 4 + (r % 2) * .5, bi = Math.floor(bu), fu = bu - bi, fv = v * 4 - r, m = Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv)) * .4;
    const j = sst(.008, .002, m), n = pn(u, v, 30, 3), c = mul(P, (.93 + .1 * hash2((bi % 4) + 1.3, r * 2.1) + n * .08 - .03) * (1 - j * .35)); return [c[0], c[1], c[2], (1 - j) * .5 + n * .3, .9]; }, { strength: 1.8, rep: [1 / 1.6, 1 / 1.6] }); });
const texGrass = () => M.memo('lotGrass', () => { const Gc = rgb(COL.grass);
  return M.bake(256, (u, v) => { const x = Math.floor(u * 256), y = Math.floor(v * 256), n = pn(u, v, 40, 3), b = pn(u, v, 7, 8), h = hash2(x * 1.7 + 5, y * 1.3 + 9);
    const k = .70 + n * .44 + b * .18 + (h - .5) * .14; return [Gc[0] * k * (1 + (b - .45) * .12), Gc[1] * k, Gc[2] * k * .95, n * .7 + h * .3, .95]; }, { strength: 1.3, rep: [1 / 4, 1 / 4] }); });
// markings: white paint, worn down to the asphalt in places
const texPaint = () => M.memo('lotPaint', () => { const W = rgb(COL.paint), A = mul(rgb(COL.asph), 1.25);
  return M.bake(256, (u, v) => { const x = Math.floor(u * 256), y = Math.floor(v * 256), n = pn(u, v, 26, 5), b = pn(u, v, 5, 2), h = hash2(x * 1.9 + 2, y * 1.1 + 4), w = sst(.52, .66, n * .62 + b * .40 + h * .10);
    const c = mixc(mul(W, .93 + n * .1), A, w * .72); return [c[0], c[1], c[2], (1 - w) * .5 + n * .2, .62 + w * .3]; }, { strength: 1.0, rep: [1 / 2, 1 / 2], rough: true }); });
const std = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap || null, roughness: t.roughnessMap ? 1 : .88, metalness: 0, envMapIntensity: .7, ...o });

async function font() { try { if (![...document.fonts].some(f => f.family === 'LotFont')) { const f = new FontFace('LotFont', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); } } catch (e) { } }
const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, cv.getContext('2d')]; };
const ctex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
// canvas window (px) → UV [u0, v0, u1, v1]
const uvr = (x, y, w, h, W, H) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];

// print: the sign SUPERMARKET (0, 0, 2048, 335) + 4 posters 300 × 400 (from y = 360); no brand, a neutral word
const PRINT = { W: 2048, H: 1024, sign: [0, 0, 2048, 335], poster: i => [20 + i * 340, 380, 300, 400] };
function printTex() { const [cv, c] = canvas(PRINT.W, PRINT.H); c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, PRINT.W, PRINT.H); c.fillStyle = COL.red; c.fillRect(0, 0, PRINT.W, 348);
  const [sx, sy, sw, sh] = PRINT.sign; let px = sh * .62; const f = () => { c.font = `800 ${Math.round(px)}px LotFont, "Arial Black", Arial, sans-serif`; };
  c.textAlign = 'center'; c.textBaseline = 'middle'; f(); try { c.letterSpacing = Math.round(px * .035) + 'px'; } catch (e) { }
  px *= Math.min(1, sw * .93 / c.measureText('SUPERMARKET').width); f();
  c.fillStyle = 'rgba(64,6,6,.55)'; c.fillText('SUPERMARKET', sx + sw / 2 - px * .022, sy + sh * .53 + px * .032); c.fillStyle = '#f8f6f0'; c.fillText('SUPERMARKET', sx + sw / 2, sy + sh * .53);
  try { c.letterSpacing = '0px'; } catch (e) { }
  const disc = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const leaf = (x, y, a, l, col = '#4f9a3c') => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.ellipse(0, -l / 2, l * .24, l / 2, 0, 0, 7); c.fill(); c.restore(); };
  for (let i = 0; i < 4; i++) { const [x, y, w, h] = PRINT.poster(i), cx = x + w / 2, cy = y + h * .56, r = w * .24;
    c.fillStyle = ['#f6eef2', '#fdf3e2', '#fbecea', '#fbf6dc'][i]; c.fillRect(x, y, w, h); c.strokeStyle = '#d9d5ca'; c.lineWidth = 6; c.strokeRect(x + 12, y + 12, w - 24, h - 24);
    if (i === 0) { leaf(cx, cy - r * .7, -.55, r * 1.5); leaf(cx, cy - r * .7, 0, r * 1.9); leaf(cx, cy - r * .7, .55, r * 1.5); disc(cx, cy, r, '#a3246b'); c.beginPath(); c.moveTo(cx - r * .4, cy + r * .8); c.lineTo(cx, cy + r * 1.75); c.lineTo(cx + r * .4, cy + r * .8); c.fill(); disc(cx - r * .32, cy - r * .32, r * .2, '#c75a96'); }
    else if (i === 1) { disc(cx, cy, r * 1.15, '#f08a1e'); disc(cx - r * .42, cy - r * .42, r * .24, '#f8b866'); leaf(cx + r * .15, cy - r * 1.02, .75, r * .95); }
    else if (i === 2) { disc(cx - r * .5, cy + r * .1, r * .85, '#d2262b'); disc(cx + r * .55, cy + r * .28, r * .75, '#e23b35'); leaf(cx - r * .5, cy - r * .68, .45, r * .7); leaf(cx + r * .55, cy - r * .42, -.35, r * .6); disc(cx - r * .8, cy - r * .2, r * .17, '#ee7f78'); }
    else { c.save(); c.translate(cx - r * .15, cy); c.rotate(-.45); c.fillStyle = '#f2c81e'; c.beginPath(); c.ellipse(0, 0, r * 1.3, r * .8, 0, 0, 7); c.fill(); c.restore(); disc(cx + r * .7, cy + r * .45, r * .55, '#f39a2a'); leaf(cx + r * .5, cy - r * .8, .9, r * .8); disc(cx - r * .5, cy - r * .25, r * .16, '#f9e07a'); } }
  return ctex(cv); }
// shop interior behind the glass (self-lit, matte)
function innerTex() { const [cv, c] = canvas(512, 256), R = rng(77); c.fillStyle = '#39424c'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#6f7477'; c.fillRect(0, 200, 512, 56);
  c.fillStyle = '#fff3cf'; for (let i = 0; i < 4; i++) c.fillRect(30 + i * 124, 14 + (i % 2) * 10, 86, 9);
  const pal = ['#d9452e', '#e8b22e', '#4f9a4a', '#3f7fd0', '#e8e4d8', '#c46a2a', '#8a56b8'];
  for (let s = 0; s < 4; s++) { const x0 = 16 + s * 124, w = 104; c.fillStyle = '#2a3038'; c.fillRect(x0, 62, w, 140); for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { c.fillStyle = pal[Math.floor(R() * pal.length)]; c.fillRect(x0 + 5 + k * 16, 70 + r * 33, 13, 24); } }
  return ctex(cv); }
// asphalt decals (4 cells 512²): 0, 1 = oil stains, 2 = pictogram, 3 = patch
function decalTex() { const [cv, c] = canvas(1024, 1024), R = rng(4411);
  for (let k = 0; k < 2; k++) { const ox = k * 512; for (let i = 0; i < 16; i++) { const a = R() * 6.28, d = R() * 120 * (i < 5 ? .3 : 1), x = ox + 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d * .8, r = 50 + R() * (i < 5 ? 120 : 60);
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(16,14,13,${i < 5 ? .42 : .22})`); g.addColorStop(.6, 'rgba(18,16,15,.12)'); g.addColorStop(1, 'rgba(18,16,15,0)'); c.fillStyle = g; c.fillRect(ox, 0, 512, 512); } }
  c.fillStyle = '#2d62c2'; c.beginPath(); c.roundRect(36, 548, 440, 440, 44); c.fill(); c.strokeStyle = '#f4f3ec'; c.fillStyle = '#f4f3ec'; c.lineWidth = 30; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.arc(246, 642, 34, 0, 7); c.fill(); c.beginPath(); c.moveTo(246, 700); c.lineTo(250, 808); c.lineTo(350, 808); c.lineTo(392, 902); c.stroke(); c.beginPath(); c.moveTo(250, 742); c.lineTo(336, 742); c.stroke();
  c.beginPath(); c.arc(236, 846, 92, -2.2, 1.25, true); c.stroke();
  c.fillStyle = 'rgba(22,22,25,.40)'; c.fillRect(548, 548, 440, 440); c.strokeStyle = 'rgba(8,8,9,.55)'; c.lineWidth = 9; c.strokeRect(548, 548, 440, 440);
  for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(60,58,56,${R() * .12})`; c.fillRect(552 + R() * 400, 552 + R() * 400, 20 + R() * 60, 20 + R() * 60); }
  return ctex(cv); }
const CELL = k => [(k % 2) / 2 + .004, 1 - (Math.floor(k / 2) + 1) / 2 + .004, (k % 2) / 2 + .496, 1 - Math.floor(k / 2) / 2 - .004];

// ── SHOPPING TROLLEY ──
// handle at −X, front +X; wire basket (every wire is a tube), tube frame, red plastic parts, 4 castors. 2 draw calls: steel + coloured parts.
const T_RED = '#c32a22';
function trolleyGeo() { return M.memo('lotTrolley', () => { const W = new Bk(), P = new Bk();
  const wire = (a, b, r = .0028, n = 5) => W.add(...bar(a, b, r, n));
  const RT = s => [-.40, 1.00, s * .27], RB = s => [-.31, .52, s * .235], FT = s => [.47, .93, s * .20], FB = s => [.42, .60, s * .17];
  for (const s of [-1, 1]) { for (let i = 0; i <= 16; i++) wire(lp(RB(s), FB(s), i / 16), lp(RT(s), FT(s), i / 16)); for (let j = 0; j < 5; j++) wire(lp(RB(s), RT(s), j / 5), lp(FB(s), FT(s), j / 5)); }
  for (let i = 1; i < 8; i++) wire(lp(FB(-1), FB(1), i / 8), lp(FT(-1), FT(1), i / 8)); for (let j = 0; j < 5; j++) wire(lp(FB(-1), FT(-1), j / 5), lp(FB(1), FT(1), j / 5));
  for (let i = 1; i < 10; i++) wire(lp(RB(-1), RB(1), i / 10), lp(RT(-1), RT(1), i / 10)); for (let j = 0; j < 5; j++) wire(lp(RB(-1), RT(-1), j / 5), lp(RB(1), RT(1), j / 5));
  for (let i = 1; i < 8; i++) wire(lp(RB(-1), RB(1), i / 8), lp(FB(-1), FB(1), i / 8)); for (let j = 1; j < 9; j++) wire(lp(RB(-1), FB(-1), j / 9), lp(RB(1), FB(1), j / 9));                                /* dno */
  const rim = [RT(-1), FT(-1), FT(1), RT(1)]; for (let i = 0; i < 4; i++) wire(rim[i], rim[(i + 1) % 4], .0065, 6);
  for (const s of [-1, 1]) { W.add(tubeG([[-.52, 1.03, s * .27], [-.46, 1.0, s * .275], [-.40, .78, s * .275], [-.335, .40, s * .27], [-.33, .22, s * .27], [-.27, .165, s * .265], [0, .155, s * .225], [.36, .15, s * .17], [.41, .16, s * .12]], .011));
    wire([.36, .15, s * .17], [.40, .60, s * .165], .008, 6); wire([-.20, .16, s * .255], [-.10, .55, s * .225], .008, 6); wire([-.33, .40, s * .27], [-.31, .52, s * .235], .008, 6); }
  W.add(tubeG([[.41, .16, -.12], [.435, .16, 0], [.41, .16, .12]], .011)); wire([-.28, .165, -.265], [-.28, .165, .265], .009, 6);
  for (const [x, z] of [[-.33, -.27], [-.33, .27], [.36, -.17], [.36, .17]]) {                                                                                   /* kolieska s vidlicou */
    P.add(cyl(.055, .055, .03, 16).rotateX(PI / 2).translate(x - .025, .055, z), null, '#26272a'); P.add(cyl(.026, .026, .034, 10).rotateX(PI / 2).translate(x - .025, .055, z), null, '#b9bdc3');
    for (const k of [-1, 1]) W.add(box(.05, .1, .004).translate(x - .012, .1, z + k * .02)); W.add(box(.05, .006, .046).translate(x, .148, z)); }
  P.add(cyl(.017, .017, .56, 12).rotateX(PI / 2).translate(-.52, 1.03, 0), null, T_RED); P.add(G.rbox(.055, .05, .09, .012).translate(-.52, 1.062, .13), null, '#9c1c22');
  for (const s of [-1, 1]) { P.add(new THREE.SphereGeometry(.022, 10, 8).translate(-.52, 1.03, s * .285), null, T_RED); P.add(G.rbox(.034, .05, .034, .01).translate(.47, .935, s * .2), null, T_RED); }
  P.add(G.rbox(.012, .19, .36, .005), mx(-.372, .88, 0, 0, 0, .185), T_RED);
  return { wire: W.geo(), parts: P.geo() }; }); }
function bagsGeo(full) { const b = new Bk(), n = Math.max(1, Math.min(4, Math.round(full * 4))), R = rng(505);
  const cols = ['#d9ad45', '#5a9455', '#84609f', '#4a7bb8'], pos = [[-.17, -.1], [.13, .09], [-.16, .1], [.14, -.09]];
  for (let i = 0; i < n; i++) { const [x, z] = pos[i], h = .42 + R() * .08, y0 = x > 0 ? .59 : .555; b.add(G.rbox(.23, h, .15, .02), mx(x, y0 + h / 2, z, 0, (R() - .5) * .4, (R() - .5) * .1, 1, 1, 1), cols[i]); b.add(tubeG([[x - .06, y0 + h - .01, z], [x - .04, y0 + h + .07, z], [x + .04, y0 + h + .07, z], [x + .06, y0 + h - .01, z]], .006, 5, 4), null, '#ece6d6');
    if (i === 0) b.add(cyl(.022, .026, .36, 10), mx(x + .03, y0 + h + .04, z + .03, .1, 0, .3), '#d8a460');
    if (i === 1) for (let k = 0; k < 4; k++) b.add(new THREE.IcosahedronGeometry(.06, 1), mx(x + (R() - .5) * .12, y0 + h + .01, z + (R() - .5) * .08), '#5a9a3a');
    if (i === 2) b.add(G.rbox(.12, .16, .06, .01), mx(x, y0 + h + .03, z, 0, .4, .1), '#c8352c');
    if (i === 3) for (let k = 0; k < 3; k++) b.add(new THREE.SphereGeometry(.045, 12, 8), mx(x + (k - 1) * .07, y0 + h + .015, z + (R() - .5) * .06), '#e88a2a'); }
  return b.geo(); }
const trolleyMats = () => M.memo('lotTrolleyM', () => ({ steel: new THREE.MeshStandardMaterial({ color: new THREE.Color('#c9c7c2'), metalness: .7, roughness: .34, envMapIntensity: .9 }), parts: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: 0, envMapIntensity: .9 }) }));
export function trolley(ctx, { full = 0, parent } = {}) { const g = trolleyGeo(), m = trolleyMats(), group = new THREE.Group(); group.name = 'trolley';
  group.add(G.mesh(g.wire, m.steel), G.mesh(full > .02 ? G.merge([g.parts, bagsGeo(full)]) : g.parts, m.parts)); if (parent) parent.add(group); return { group }; }

// ── PARKING LOT ──
export async function build(ctx, { marks = [['N', 3], ['S', 4]], parent, origin = [0, 0, 0], rot = 0 } = {}) {
  await font();
  const group = new THREE.Group(); group.name = 'parkingLot';
  const B = { asp: new Bk(true), grs: new Bk(true), pave: new Bk(true), pan: new Bk(true), brk: new Bk(true), paint: new Bk(true), red: new Bk(), v: new Bk(), st: new Bk(), gl: new Bk(), clr: new Bk(), prt: new Bk(), dec: new Bk(), inn: new Bk() };
  const V = (geo, col, m4) => B.v.add(geo, m4, col), R = rng(6301);
  const Z0 = LOT.aisleZ, XF = LOT.frontX, XB = -33, ZA = Z0 - 45, ZB = Z0 + 45, CH = L.CURB, GY = .10, [zN0, zN1] = LOT.zN, [zS0, zS1] = LOT.zS, bayX = i => LOT.x0 + LOT.bay * i;

  // ── ground: asphalt (darker driving tracks in the aisle), lawn around, a street on the east ──
  const colA = (x, z) => { let k = .93 + .15 * fbm(x * .11 + 3, z * .11 + 7, 3); const a = Math.abs(z - Z0);
    if (x < 68) { if (a < 3.45) k *= 1.03 - .13 * Math.exp(-(((a - 1.75) / .8) ** 2)); else k *= .96 + .07 * fbm(x * .9, z * .9, 2); }
    return [k, k * .995, k * .985]; };
  const colG = (x, z) => { const k = .84 + .34 * fbm(x * .05 + 1, z * .05 + 4, 3); return [k * 1.02, k, k * .95]; };
  B.asp.add(flat(9.9, 68, -10.45, 6.95, 0, .5, colA), null, true).add(flat(68, 75, -150, 150, 0, 2.5, colA), null, true);
  for (const [x0, x1, z0, z1, st] of [[-260, 7, -260, 260, 10], [7, 10, -260, -48, 5], [7, 10, 44.5, 260, 5], [10, 68, -260, -10.45, 5], [17, 68, 6.95, 260, 5], [10, 17, 9.9, 260, 5], [10, 11, 6.95, 9.9, 1], [75, 260, -260, 260, 10],
    [10, 11.8, -10.45, -5.35, 1], [10, 11.8, 1.85, 6.95, 1], [61.2, 68, -10.45, -5.35, 1], [61.2, 68, 1.85, 6.95, 1]]) B.grs.add(flat(x0, x1, z0, z1, GY, st, colG), null, true);
  V(bx(11, 17, 0, .03, 6.95, 9.9), COL.conc);
  // curbs (run axis, width 15 cm, top 12 cm)
  const curb = (x0, z0, x1, z1) => V(bx(Math.min(x0, x1) - .075, Math.max(x0, x1) + .075, -.03, CH, Math.min(z0, z1) - .075, Math.max(z0, z1) + .075, .02), COL.curb);
  for (const c of [[11.8, -10.375, 61.2, -10.375], [17, 6.875, 61.2, 6.875], [11, 9.825, 17, 9.825], [17.075, 6.95, 17.075, 9.9], [10.925, 6.95, 10.925, 9.9],
    [11.725, -10.45, 11.725, -5.35], [10, -5.425, 11.8, -5.425], [11.725, 1.85, 11.725, 6.95], [10, 1.925, 11.8, 1.925],
    [61.275, -10.45, 61.275, -5.35], [61.275, 1.85, 61.275, 6.95], [61.2, -5.425, 68, -5.425], [61.2, 1.925, 68, 1.925],
    [9.925, -48, 9.925, 44.5], [68.075, -150, 68.075, -5.35], [68.075, 1.85, 68.075, 150], [74.925, -150, 74.925, 150]]) curb(...c);
  B.pave.add(bx(XF, 9.85, 0, CH, -48, 44.5));

  // ── markings: bay lines, arrows in the aisle (two directions), the centre line of the street ──
  for (let i = 0; i <= LOT.n; i++) { const x = bayX(i); B.paint.add(flat(x - .06, x + .06, zN0, zN1, .008)).add(flat(x - .06, x + .06, zS0, zS1, .008)); }
  const arrow = (() => { const s = new THREE.Shape(); s.moveTo(-1.5, -.08); s.lineTo(.4, -.08); s.lineTo(.4, -.36); s.lineTo(1.5, 0); s.lineTo(.4, .36); s.lineTo(.4, .08); s.lineTo(-1.5, .08); s.closePath(); return new THREE.ShapeGeometry(s).rotateX(-PI / 2); })();
  for (const x of [22, 38, 54]) { B.paint.add(arrow, mx(x, .008, Z0 - 1.75, 0, PI, 0)); B.paint.add(arrow, mx(x + 3, .008, Z0 + 1.75)); }
  for (let z = -120; z < 120; z += 9) B.paint.add(flat(71.44, 71.56, z, z + 3, .008));
  // decals: oil stains on the bays, pictograms, patches
  const decal = (x, z, sx, zParam, rot, cell) => { const g = new THREE.PlaneGeometry(sx, zParam).rotateX(-PI / 2), uv = g.attributes.uv, [u0, v0, u1, v1] = CELL(cell);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0)); B.dec.add(g, mx(x, .005, z, 0, rot, 0)); };
  for (let i = 0; i < LOT.n; i++) for (const s of [-1, 1]) { if (R() > .78) continue; const xc = bayX(i + .5) + (R() - .5) * .5, near = R() < .6, zParam = .7 + R() * .7;
    decal(xc, s < 0 ? (near ? zN1 - 1.2 - R() * .5 : zN0 + 1.3 + R() * .5) : (near ? zS0 + 1.2 + R() * .5 : zS1 - 1.3 - R() * .5), zParam, zParam * (.8 + R() * .5), R() * 6.28, R() < .5 ? 0 : 1); }
  for (const [row, i] of marks) decal(bayX(i + .5), row === 'N' ? zN1 - 2.1 : zS0 + 2.1, 1.5, 1.5, row === 'N' ? 0 : PI, 2);
  for (const [x, z, sx, zParam] of [[33.2, Z0 - 1.5, 3.4, 1.7], [50.6, Z0 + 1.9, 2.2, 2.6], [26.0, -8.0, 1.5, 2.3], [46.3, 4.4, 1.6, 1.8]]) decal(x, z, sx, zParam, 0, 3);
  // concrete wheel stops (25 cm from the curb)
  for (let i = 0; i < LOT.n; i++) { V(G.rbox(1.7, .1, .16, .03), '#c4c0b4', mx(bayX(i + .5), .05, zN0 + .25)); V(G.rbox(1.7, .1, .16, .03), '#c4c0b4', mx(bayX(i + .5), .05, zS1 - .25)); }

  // ── building: brick plinth, white panels, red band, parapet with an aluminium strip ──
  B.brk.add(bx(XB - .04, XF + .04, 0, .6, ZA - .04, ZB + .04));
  B.pan.add(bx(XB, XF, .6, 8.2, ZA, ZB)).add(bx(XF - .3, XF, 8.2, 9, ZA, ZB)).add(bx(XB, XB + .3, 8.2, 9, ZA, ZB)).add(bx(XB + .3, XF - .3, 8.2, 9, ZA, ZA + .3)).add(bx(XB + .3, XF - .3, 8.2, 9, ZB - .3, ZB));
  B.red.add(bx(XB - .1, XF + .1, 6.1, 8.6, ZA - .1, ZB + .1));
  V(bx(XB - .13, XF + .13, 6.055, 6.1, ZA - .13, ZB + .13), COL.alu); V(bx(XB - .13, XF + .13, 8.6, 8.645, ZA - .13, ZB + .13), COL.alu);
  for (const [x0, x1, z0, z1] of [[XF - .34, XF + .04, ZA - .04, ZB + .04], [XB - .04, XB + .34, ZA - .04, ZB + .04], [XB, XF, ZA - .04, ZA + .34], [XB, XF, ZB - .34, ZB + .04]]) V(bx(x0, x1, 9, 9.05, z0, z1), COL.alu);
  V(bx(XB + .3, XF - .3, 8.2, 8.72, ZA + .3, ZB - .3), '#3f4246');
  for (const [x, z] of [[-8, -30], [-20, -12], [-10, 8], [-24, 24], [-6, 34]]) { V(G.rbox(3.2, 1.3, 2.2, .04), '#b9bcbf', mx(x, 9.37, z)); V(cyl(.7, .7, .1, 20), '#3c3f44', mx(x, 10.04, z)); }
  // sign and posters (one print texture)
  const P_ = (r) => uvr(...r, PRINT.W, PRINT.H), xs = XF + .125;
  B.prt.add(quad([xs, 6.5, Z0 + 5.2], [xs, 6.5, Z0 - 5.2], [xs, 8.2, Z0 - 5.2], [xs, 8.2, Z0 + 5.2], P_(PRINT.sign)));
  [6.9, 4.6, -4.6, -6.9].forEach((dz, i) => { const zc = Z0 + dz; V(bx(XF, XF + .06, 1.3, 3.4, zc - .8, zc + .8, .015), COL.alu);
    B.prt.add(quad([XF + .075, 1.38, zc + .72], [XF + .075, 1.38, zc - .72], [XF + .075, 3.32, zc - .72], [XF + .075, 3.32, zc + .72], P_(PRINT.poster(i)))); });

  // ── entrance: glazed porch with sliding doors and a canopy ──
  const zv0 = Z0 - 3, zv1 = Z0 + 3, xv = 8.5, y0 = CH, yT = 3.3, AL = COL.alu;
  for (const z of [zv0, zv1 - .08]) V(bx(xv - .08, xv, y0, yT, z, z + .08), AL);
  for (const z of [Z0 - 1.5, Z0 + 1.5]) V(bx(xv - .07, xv - .01, y0, yT, z - .03, z + .03), AL);
  V(bx(xv - .08, xv, yT - .1, yT, zv0, zv1), AL); V(bx(xv - .07, xv - .01, 2.55, 2.63, zv0, zv1), AL);
  V(bx(xv - .07, xv - .01, y0, y0 + .1, zv0, Z0 - 1.5), AL); V(bx(xv - .07, xv - .01, y0, y0 + .1, Z0 + 1.5, zv1), AL);
  for (const s of [-1, 1]) { const za = Z0 + s * .012, zb = Z0 + s * 1.47, lo = Math.min(za, zb), hi = Math.max(za, zb);
    V(bx(xv - .13, xv - .09, y0 + .01, 2.55, Math.min(za, za + s * .05), Math.max(za, za + s * .05)), AL); V(bx(xv - .13, xv - .09, y0 + .01, 2.55, Math.min(zb, zb - s * .05), Math.max(zb, zb - s * .05)), AL);
    V(bx(xv - .13, xv - .09, y0 + .01, y0 + .13, lo, hi), AL); V(bx(xv - .13, xv - .09, 2.49, 2.55, lo, hi), AL); V(bx(xv - .085, xv - .06, 1.05, 1.5, za + s * .1, za + s * .13), '#2b2d31'); }
  for (const z of [zv0, zv1 - .08]) { V(bx(XF, xv, yT - .1, yT, z, z + .08), AL); V(bx(XF, xv, y0, y0 + .1, z, z + .08), AL); V(bx(XF, xv, 2.55, 2.63, z + .01, z + .07), AL); V(bx(XF, XF + .07, y0, yT, z, z + .08), AL); }
  B.gl.add(quad([xv - .04, y0, zv1], [xv - .04, y0, zv0], [xv - .04, yT, zv0], [xv - .04, yT, zv1])).add(quad([XF, y0, zv1 - .04], [xv, y0, zv1 - .04], [xv, yT, zv1 - .04], [XF, yT, zv1 - .04])).add(quad([xv, y0, zv0 + .04], [XF, y0, zv0 + .04], [XF, yT, zv0 + .04], [xv, yT, zv0 + .04]));
  V(bx(XF - .1, 9.2, yT, yT + .18, zv0 - .3, zv1 + .3, .03), '#cfd1d2'); V(bx(XF, 9.22, yT + .02, yT + .16, zv0 - .32, zv1 + .32), '#9b2a28');
  B.inn.add(quad([XF + .03, y0, zv1 - .1], [XF + .03, y0, zv0 + .1], [XF + .03, 3.2, zv0 + .1], [XF + .03, 3.2, zv1 - .1]));
  V(bx(8.62, 9.7, CH, CH + .03, Z0 - 1.6, Z0 + 1.6), '#33363a'); V(bx(xv - .02, xv + .05, 2.68, 2.82, Z0 - .3, Z0 + .3), '#2b2d31');
  for (const dz of [-2.4, -.8, .8, 2.4]) { B.st.add(cyl(.055, .055, .85, 14).translate(9.62, CH + .425, Z0 + dz)); B.st.add(new THREE.SphereGeometry(.055, 14, 8).translate(9.62, CH + .85, Z0 + dz)); }
  V(cyl(.21, .19, .72, 18), '#4a4f55', mx(7.5, CH + .36, zv0 - .7)); V(cyl(.225, .225, .06, 18), '#8d9299', mx(7.5, CH + .75, zv0 - .7));
  for (let i = 0; i < 5; i++) B.st.add(tubeG([[-.32, 0, 0], [-.32, .62, 0], [-.24, .8, 0], [0, .86, 0], [.24, .8, 0], [.32, .62, 0], [.32, 0, 0]], .022, 8, 6), mx(9.0, CH, -9.6 + i * .8));   /* stojan na bicykle */

  // ── double-headed lamps ──
  for (const [x, z] of LOT.lamps) { V(cyl(.2, .24, .4, 16), COL.conc, mx(x, GY + .2, z)); B.st.add(cyl(.05, .085, 7.7, 14).translate(x, GY + .4 + 3.85, z)); B.st.add(new THREE.SphereGeometry(.07, 12, 8).translate(x, 8.25, z));
    for (const s of [-1, 1]) { B.st.add(tubeG([[x, 8.12, z], [x, 8.44, z + s * .35], [x, 8.55, z + s * .9], [x, 8.53, z + s * 1.28]], .032, 8, 6));
      V(new THREE.SphereGeometry(1, 20, 12), '#c2c6ca', mx(x, 8.5, z + s * 1.74, s * .05, 0, 0, .2, .075, .52)); V(box(.26, .02, .68), '#f4f2e6', mx(x, 8.435, z + s * 1.76, s * .05)); } }

  // ── trolley shelter: steel frame, clear glazing, two rows of parked trolleys ──
  { const [SX, SHELTER_Z] = LOT.shelter, hx = 2.8, hz = 1.15, ye = 2.15, yr = 2.6, yb = .03, S = (a, b, w) => B.st.add(...bar(a, b, w));
    for (const fx of [-hx, 0, hx]) for (const s of [-1, 1]) { S([SX + fx, yb, SHELTER_Z + s * hz], [SX + fx, ye, SHELTER_Z + s * hz], .06); S([SX + fx, ye, SHELTER_Z + s * hz], [SX + fx, yr, SHELTER_Z], .05); }
    for (const [y, z] of [[ye, -hz], [ye, hz], [yr, 0], [(ye + yr) / 2, -hz / 2], [(ye + yr) / 2, hz / 2], [1.1, hz], [.3, hz], [1.1, -hz], [.3, -hz]]) S([SX - hx, y, SHELTER_Z + z], [SX + hx, y, SHELTER_Z + z], .045);
    for (const y of [ye, 1.1, .3]) S([SX - hx, y, SHELTER_Z - hz], [SX - hx, y, SHELTER_Z + hz], .045);
    S([SX - hx + .2, .22, SHELTER_Z], [SX + 1.4, .22, SHELTER_Z], .04);
    const q = (a, b, c, d) => B.clr.add(quad(a, b, c, d));
    for (const s of [-1, 1]) { q([SX - hx, ye, SHELTER_Z + s * hz], [SX + hx, ye, SHELTER_Z + s * hz], [SX + hx, yr, SHELTER_Z], [SX - hx, yr, SHELTER_Z]); q([SX - hx, .3, SHELTER_Z + s * hz], [SX + hx, .3, SHELTER_Z + s * hz], [SX + hx, ye, SHELTER_Z + s * hz], [SX - hx, ye, SHELTER_Z + s * hz]); }
    q([SX - hx, .3, SHELTER_Z - hz], [SX - hx, .3, SHELTER_Z + hz], [SX - hx, ye, SHELTER_Z + hz], [SX - hx, ye, SHELTER_Z - hz]); q([SX - hx, ye, SHELTER_Z - hz], [SX - hx, ye, SHELTER_Z + hz], [SX - hx, yr, SHELTER_Z], [SX - hx, yr, SHELTER_Z]);
    const tg = trolleyGeo(), tm = trolleyMats(), list = []; for (let i = 0; i < 12; i++) list.push(mx(SX - hx + .75 + .24 * i, yb, SHELTER_Z - .5, 0, PI, 0)); for (let i = 0; i < 8; i++) list.push(mx(SX - hx + .75 + .24 * i, yb, SHELTER_Z + .5, 0, PI, 0));
    for (const [geo, mat] of [[tg.wire, tm.steel], [tg.parts, tm.parts]]) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.castShadow = true; im.receiveShadow = true; group.add(im); } }

  // ── surroundings: a low white fence, houses with saddle roofs ──
  const fence = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.4)), ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i <= n; i++) V(box(.1, 1.05, .1), COL.fence, mx(x0 + (x1 - x0) * i / n, GY + .525, z0 + (z1 - z0) * i / n, 0, ry, 0));
    for (const y of [.52, .92]) V(box(len, .1, .035), COL.fence, mx((x0 + x1) / 2, GY + y, (z0 + z1) / 2, 0, ry, 0)); };
  fence(10.2, -19.5, 67.8, -19.5); fence(10.2, 15.5, 67.8, 15.5); fence(67.8, -19.5, 67.8, -5.9); fence(67.8, 2.4, 67.8, 15.5);
  const WALLS = ['#e9e2d0', '#d8c9a8', '#b55a40', '#efefe8', '#c9b28a'], ROOFS = ['#a8492f', '#4a4f58', '#8a3b2a', '#5b5148'];
  const house = (x, z, ry, k) => { const w = 9 + R() * 3, d = 7.5 + R() * 1.5, h = 5.2 + R() * 1, rh = d * (.34 + R() * .1), wc = WALLS[k % WALLS.length], rc = ROOFS[(k * 3 + 1) % ROOFS.length], H = mx(x, GY, z, 0, ry, 0), a = Math.atan2(rh, d / 2), sl = (d / 2 + .45) / Math.cos(a);
    const put = (geo, col, m) => V(geo, col, m ? H.clone().multiply(m) : H);
    put(box(w, h, d).translate(0, h / 2, 0), wc);
    const tri = new THREE.Shape(); tri.moveTo(-d / 2, 0); tri.lineTo(d / 2, 0); tri.lineTo(0, rh); tri.closePath(); put(new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(PI / 2), wc, mx(0, h, 0));
    for (const s of [-1, 1]) put(box(w + .7, .14, sl), rc, mx(0, h + rh + .09 - Math.sin(a) * sl / 2, s * Math.cos(a) * sl / 2, s * a, 0, 0));
    put(box(.7, 1.6, .7), '#8d4a38', mx(w * .26, h + rh * .7 + .5, d * .12));
    for (const s of [-1, 1]) { for (const yy of [1.6, 4.1]) for (let i = 0; i < 3; i++) { if (yy < 2 && i === 1 && s > 0) { put(box(1.05, 2.1, .08), '#3d5a48', mx(0, 1.05, s * (d / 2 + .02))); continue; }
        put(box(1.3, 1.5, .06), '#f1efe8', mx((i - 1) * w * .3, yy, s * (d / 2 + .01))); put(box(1.06, 1.26, .08), '#2c3a4a', mx((i - 1) * w * .3, yy, s * (d / 2 + .02))); } } };
  let hk = 0; for (const x of [-12, 6, 24, 42, 60, 78]) house(x + (R() - .5) * 3, -44 - R() * 6, 0, hk++); for (const x of [-4, 14, 32, 50, 68]) house(x + (R() - .5) * 3, 40 + R() * 6, 0, hk++);
  for (const z of [-36, -16, 5, 26]) house(92 + R() * 5, z + (R() - .5) * 3, PI / 2, hk++);

  // ── greenery: hedges and young trees along the outer sides of the rows, lime trees around ──
  const hedges = [], trees = [];
  for (const [a, b] of [[12.6, 28], [29.6, 45], [46.6, 60.6]]) hedges.push({ a: [a, -11.5], b: [b, -11.5], h: 1.0, w: .8, y: GY });
  for (const [a, b] of [[18.2, 30], [31.6, 45], [46.6, 60.6]]) hedges.push({ a: [a, 8.1], b: [b, 8.1], h: 1.0, w: .8, y: GY });
  hedges.push({ a: [10.9, -8.9], b: [10.9, -5.9], h: .9, w: .8, y: GY }, { a: [10.9, 2.4], b: [10.9, 5.4], h: .9, w: .8, y: GY }, { a: [62.3, -9.9], b: [62.3, -5.9], h: .9, w: .8, y: GY }, { a: [62.3, 2.4], b: [62.3, 6.4], h: .9, w: .8, y: GY });
  let sd = 630; const young = (x, z) => trees.push({ x, z, y: GY, kind: 'young', h: 4.6 + R() * .9, seed: sd++, grate: false }), lime = (x, z) => trees.push({ x, z, y: GY, kind: 'lime', h: 8.2 + R() * 2, seed: sd++ });
  for (const x of [14, 26, 32, 38, 50, 56]) young(x, -12.8); for (const x of [26, 32, 38, 50, 56]) young(x, 9.4); young(10.9, -9.75); young(10.9, 6.25); young(64.5, -8); young(64.5, 4.6);
  for (const [x, z] of [[4, -27], [22, -31], [38, -26], [55, -30], [70, -25], [10, 22], [27, 26], [45, 21], [62, 25], [82, -30], [84, -8], [83, 12], [85, 30], [-8, -52], [96, -48], [90, 46], [-14, 50]]) lime(x + (R() - .5) * 2, z + (R() - .5) * 2);
  const fol = await FOL.build(ctx, { parent: group, trees, hedges });

  // ── materials and meshes ──
  const add = (bk, mat, cast = true, order = 0) => { if (!bk.l.length) return null; const m = bk.mesh(mat, cast); m.renderOrder = order; group.add(m); return m; };
  const pt = printTex(), vm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0, envMapIntensity: .7 });
  add(B.asp, std(texAsph(), { vertexColors: true, envMapIntensity: .55 }), false); add(B.grs, std(texGrass(), { vertexColors: true, envMapIntensity: .4 }), false);
  add(B.pave, std(texPave())); add(B.pan, std(texPanel(), { envMapIntensity: .8 })); add(B.brk, std(texBrick()));
  add(B.red, new THREE.MeshStandardMaterial({ color: COL.red, roughness: .55, metalness: 0, envMapIntensity: .7 })); add(B.prt, new THREE.MeshStandardMaterial({ map: pt, roughness: .55, metalness: 0, envMapIntensity: .7 }), false);
  add(B.v, vm); add(B.st, new THREE.MeshStandardMaterial({ color: new THREE.Color('#b9b7b1'), metalness: .6, roughness: .45, envMapIntensity: .85 }));
  add(B.paint, std(texPaint(), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), false);
  add(B.dec, ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: decalTex(), transparent: true, depthWrite: false, roughness: .5, metalness: 0, envMapIntensity: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), false, 1);
  add(B.inn, new THREE.MeshBasicMaterial({ map: innerTex(), color: new THREE.Color(.2, .21, .23) }), false);
  add(B.gl, M.glass(ctx), false, 2);
  add(B.clr, ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#d6e6ec'), roughness: .08, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.5, opacity: .22, transparent: true, side: THREE.DoubleSide, depthWrite: false })), false, 3);
  (parent || ctx.scene).add(group);

  const stats = { draws: 0, tris: 0 }; group.traverse(o => { if (o.isMesh) { stats.draws++; const g = o.geometry; stats.tris += Math.round((g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1)); } });
  const anchors = { aisleZ: Z0, x0: LOT.x0, x1: LOT.x1, bay: LOT.bay, door: [xv, CH, Z0], shelter: [...LOT.shelter], walkY: CH, zN: [...LOT.zN], zS: [...LOT.zS], lamps: LOT.lamps.map(p => [...p]), marks, trolleyOut: [17.6, 8.4] };
  // placement: local layout above (anchors), world points and cameras below (anchorsW, cams)
  group.position.set(origin[0], origin[1], origin[2]); group.rotation.y = rot; group.updateMatrixWorld(true);
  const W = p => { const v = new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(group.matrixWorld); return [v.x, v.y, v.z]; };
  const anchorsW = { door: W(anchors.door), shelter: W([LOT.shelter[0], 0, LOT.shelter[1]]), lamps: LOT.lamps.map(([x, z]) => W([x, 0, z])), trolleyOut: W([17.6, 0, 8.4]),
    bays: { N: [...Array(LOT.n)].map((_, i) => W([LOT.x0 + LOT.bay * (i + .5), 0, (LOT.zN[0] + LOT.zN[1]) / 2])), S: [...Array(LOT.n)].map((_, i) => W([LOT.x0 + LOT.bay * (i + .5), 0, (LOT.zS[0] + LOT.zS[1]) / 2])) } };
  const cams = {}; for (const [k, c] of Object.entries(CAMS)) cams[k] = [...W(c.slice(0, 3)), ...W(c.slice(3, 6)), c[6]];
  return { group, anchors, anchorsW, cams, stats, set({ t } = {}) { if (t != null) fol.set({ t }); } };
}

// local cameras [x, y, z, tx, ty, tz, fov]: overview down the aisle, eye height in the aisle, building and entrance, trolley shelter, high oblique, trolleys close,
// along the south row (hedge, young trees, lamps, houses)
export const CAMS = { overview: [40, 6, -1.75, 14, 1.2, -1.75, 50], aisle: [36, 1.65, -1.2, 7, 2.7, -1.75, 55], entrance: [30, 3, 3.5, 7, 4.2, -1.75, 50], shelter: [20.6, 1.75, 3.6, 16.2, .95, 7.2, 52],
  high: [78, 38, 34, 30, 0, -3, 50], trolleys: [20.4, 1.5, 3.3, 18.95, .62, 5.8, 40], row: [63, 2.4, 10.6, 30, 1.0, 4.2, 54] };

// demo ?m=sets/parking_lot (town_mid, shadow window over the lot): t0 overview · t1 eye height in the aisle · t2 building and entrance · t3 trolley shelter · t4 high oblique · t5 two trolleys · t6 along the south row
export async function demo(ctx) {
  const sky = await TK.townSky(ctx, ['town_mid'], { hemi: false });
  ctx.scene.add(new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .38));
  const X = await build(ctx), ta = trolley(ctx, { full: 1, parent: X.group }), tb = trolley(ctx, { full: 0, parent: X.group });
  ta.group.position.set(18.3, 0, 5.6); ta.group.rotation.y = 2.5; tb.group.position.set(19.6, 0, 6.1); tb.group.rotation.y = -.5;
  const names = Object.keys(CAMS), pin = ctx.Q.get('view'), sh = X.group.localToWorld(new THREE.Vector3(34, 0, -2));
  return { dur: names.length, X, update(t) { const c = X.cams[names[pin != null ? +pin : Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-4)))]];
    ctx.setState('town_mid', false, true); ctx.setShadow({ cx: sh.x, cz: sh.z, half: 40 }); X.set({ t }); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); } };
}
