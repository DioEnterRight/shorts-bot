// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_stone.js: STONE KIT of the fort cluster. Every block is real geometry with a rounded edge (the bevel catches light, the joints have depth and shadow),
// not a normal map on a flat wall. All blocks of one part merge into one mesh: the block colour lives in the vertices (color), painted variation and grain in textures.
// Units: metres, Y up. API:
//   const B = new Blocks(seed, { tile, r, seg, wear });  B.box(matrix, sx, sy, zParam, color, r);  B.add(geometry, matrix, color);  group.add(B.mesh(mats().block));
//   wall(B, { O, V, N, Lu, Lv, course, len, depth, gap, jit, cols, cut, r })  = a coursed wall face;  vault(B, { cx, cy, R, a0, a1, z0, z1, n, splits }) = a barrel vault;
//   ring(B, { cx, cy, rIn, rOut, a0, a1, n, z, depth, key, M }) = an arch of voussoirs (returns the front centres of the stones);
//   rockFace({ w, h, amp, cell, seed, maxZ }) = broken rock (flat-shaded facets); archPanel({ x0, x1, y0, y1, cx, hw, yb, ys }) = a flat board with an arched hole;
//   mats() = { block, floor, mortar, rock, paint, grain } shared materials; STONE / FLOOR / LEDGE = palette colours; C(hex), pick(cols, rnd), basis(U, V, N, O).
// Example: const B = new Blocks(7); wall(B, { O: new THREE.Vector3(-2, 0, 0), V: new THREE.Vector3(0, 1, 0), N: new THREE.Vector3(0, 0, 1), Lu: 4, Lv: 2.4 }); group.add(B.mesh(mats().block));
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as util from '../core/util.js';
import { PAL, TUN } from './fort_layout.js';

const V3 = THREE.Vector3, { lerp, sst } = util;
export const C = h => new THREE.Color(h);
export const pick = (cols, rnd) => (typeof cols === 'function' ? null : cols[Math.floor(rnd() * cols.length) % cols.length]);
export const basis = (U, V, N, O) => new THREE.Matrix4().makeBasis(U, V, N).setPosition(O);

// grey data texture from fn(u, v) -> 0..1 (sRGB), seamless for a periodic fn
function greyTex(n, fn, rep = 1) {
  const d = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const g = fn(x / n, y / n) * 255, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

let _m = null;
export function mats() {
  if (_m) return _m;
  const blot = util.per((x, y) => util.fbm(x, y, 4), 4), fine = util.per((x, y) => util.fbm(x + 3.7, y + 9.1, 3), 26), pit = util.per((x, y) => util.fbm(x + 11.3, y + 5.2, 2), 44);
  // painted variation: soft light and darker blotches + sparse pits; stays in the range .84-1 (not noise)
  const crack = util.per((x, y) => util.vnoise(x, y), 6), speck = util.per((x, y) => util.vnoise(x + 2.2, y + 8.8), 70);
  const paint = greyTex(512, (u, v) => .86 + .14 * sst(.32, .72, blot(u, v)) - .10 * sst(.52, .26, blot(u + .37, v + .11)) - .09 * sst(.66, .74, pit(u, v)) - .07 * sst(.016, .0, Math.abs(crack(u, v) - .5)) * sst(.5, .68, blot(u + .2, v + .6)) - .09 * sst(.76, .9, speck(u, v)) + .05 * sst(.24, .1, speck(u, v)));
  const grain = util.heightTex(256, (u, v) => blot(u, v) * 1.1 + fine(u, v) * .34 - sst(.66, .74, pit(u, v)) * .5, 2.6);
  const rough = util.heightTex(256, (u, v) => blot(u, v) * .7 + fine(u, v) * .5, 5.0);
  _m = {
    block: new THREE.MeshStandardMaterial({ vertexColors: true, map: paint, normalMap: grain.normalMap, normalScale: new THREE.Vector2(.8, .8), roughness: .93, metalness: 0 }),
    floor: new THREE.MeshStandardMaterial({ vertexColors: true, map: paint, normalMap: grain.normalMap, normalScale: new THREE.Vector2(.38, .38), roughness: .86, metalness: 0 }),
    mortar: new THREE.MeshStandardMaterial({ color: PAL.mortar, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
    rock: new THREE.MeshStandardMaterial({ vertexColors: true, map: paint, normalMap: rough.normalMap, normalScale: new THREE.Vector2(.45, .45), roughness: .96, metalness: 0, flatShading: true }),
    paint, grain: grain.normalMap,
  };
  _m.mortar.shadowSide = THREE.DoubleSide;
  return _m;
}

// ── block collector ─────────────────────────────────────────────────────────
export class Blocks {
  constructor(seed = 1, { tile = 1.25, r = .018, seg = 2, wear = .20 } = {}) { this.parts = []; this.rnd = util.rng(seed); this.tile = tile; this.r = r; this.seg = seg; this.wear = wear; this.count = 0; }
  // UV by the dominant normal axis (metres / tile, every block at another place in the texture), block colour into the vertices, then placement by matrix M
  _finish(g, color, M) {
    const p = g.attributes.position, nr = g.attributes.normal, uv = new Float32Array(p.count * 2), cl = new Float32Array(p.count * 3), ou = this.rnd() * 7, ov = this.rnd() * 7, k = 1 / this.tile;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i)), az = Math.abs(nr.getZ(i)); let a, b;
      if (ax >= ay && ax >= az) { a = p.getZ(i); b = p.getY(i); } else if (ay >= az) { a = p.getX(i); b = p.getZ(i); } else { a = p.getX(i); b = p.getY(i); }
      const e = 1 + this.wear * sst(.985, .80, Math.max(ax, ay, az));   // vertices on the rounding (normal off the axes) = worn, lighter edge
      uv[i * 2] = a * k + ou; uv[i * 2 + 1] = b * k + ov; cl[i * 3] = color.r * e; cl[i * 3 + 1] = color.g * e; cl[i * 3 + 2] = color.b * e;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    for (const k2 of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k2)) g.deleteAttribute(k2);
    g.clearGroups(); g.applyMatrix4(M); this.parts.push(g); this.count++;
  }
  box(M, sx, sy, zParam, color, r = this.r) { this._finish(new RoundedBoxGeometry(sx, sy, zParam, this.seg, Math.min(r, sx * .45, sy * .45, zParam * .45)), color, M); }
  add(g, M, color) { this._finish(g.index ? g.toNonIndexed() : g, color, M); }
  mesh(mat, name = 'blocks') { const m = new THREE.Mesh(mergeGeometries(this.parts, false), mat); m.name = name; m.castShadow = m.receiveShadow = true; this.parts.length = 0; return m; }
}

// ── wall: a face from corner O, V = 'up' along the face, N = normal into the room; the length runs along U = V x N. cols = array of colours or a function (centre, rnd) -> Color.
//    cut(v0, v1) -> list of spans [u0, u1] that stay in the course (openings). Every second course is offset (bond).
export function wall(B, { O, V, N, Lu, Lv, course = TUN.course, len = [.50, .98], depth = .26, gap = .022, jit = .012, cols = STONE, cut = null, r }) {
  const U = new V3().crossVectors(V, N).normalize(), rows = Math.max(1, Math.round(Lv / course)), h = Lv / rows;
  for (let row = 0; row < rows; row++) {
    const v0 = row * h, spans = cut ? cut(v0, v0 + h) : [[0, Lu]];
    for (const [a, b] of spans) {
      let u = a, first = true;
      while (u < b - 1e-4) {
        let l = lerp(len[0], len[1], B.rnd()); if (first && row % 2) l *= .55; first = false; if (b - (u + l) < len[0] * .6) l = b - u;
        const c = O.clone().addScaledVector(U, u + l / 2).addScaledVector(V, v0 + h / 2).addScaledVector(N, -depth / 2 + (B.rnd() - .5) * 2 * jit);
        B.box(basis(U, V, N, c), l - gap, h - gap, depth, typeof cols === 'function' ? cols(c, B.rnd) : pick(cols, B.rnd), r); u += l;
      }
    }
  }
}

// ── vault: a cylinder around an axis parallel to Z through (cx, cy), inner radius R, angles a0..a1 (0 = +X, pi/2 = up), along z0..z1.
//    splits(i) -> spans [za, zb] of course i (a left-out span = the air shaft). Straight blocks touch on the inner face.
export function vault(B, { cx = 0, cy, R, a0 = 0, a1 = Math.PI, z0, z1, n = 12, len = [.55, .98], depth = .28, gap = .022, jit = .012, cols = STONE, splits = null, r }) {
  const da = (a1 - a0) / n, wT = 2 * R * Math.tan(da / 2), U = new V3(0, 0, 1);
  for (let i = 0; i < n; i++) {
    const am = a0 + (i + .5) * da, rad = new V3(Math.cos(am), Math.sin(am), 0), tan = new V3(-Math.sin(am), Math.cos(am), 0), N = rad.clone().negate();
    for (const [za, zb] of (splits ? splits(i) : [[z0, z1]])) {
      let z = za, first = true;
      while (z < zb - 1e-4) {
        let l = lerp(len[0], len[1], B.rnd()); if (first && i % 2) l *= .55; first = false; if (zb - (z + l) < len[0] * .6) l = zb - z;
        const c = new V3(cx, cy, z + l / 2).addScaledVector(rad, R + depth / 2 + (B.rnd() - .5) * 2 * jit);
        B.box(basis(U, tan, N, c), l - gap, wT - gap, depth, typeof cols === 'function' ? cols(c, B.rnd) : pick(cols, B.rnd), r); z += l;
      }
    }
  }
}

// ── arch of voussoirs (vault rib, door arch, niche): a ring in the XY plane centred (cx, cy), rIn..rOut, angles a0..a1, extruded from z to z + depth.
//    key = { i, extra, proud } enlarges one voussoir (keystone). M = matrix that places the arch elsewhere (a niche in a side wall). Returns the centres of the front faces.
export function ring(B, { cx = 0, cy, rIn, rOut, a0 = 0, a1 = Math.PI, n = 7, z, depth, gap = .016, bevel = .022, cols = STONE, key = null, M = null }) {
  const da = (a1 - a0) / n, out = [];
  for (let i = 0; i < n; i++) {
    const A = a0 + i * da, ro = rOut + (key && key.i === i ? key.extra : 0), gi = gap / 2 / rIn, go = gap / 2 / ro, s = new THREE.Shape(), K = 5;
    for (let k = 0; k <= K; k++) { const a = A + gi + (da - 2 * gi) * k / K, x = cx + rIn * Math.cos(a), y = cy + rIn * Math.sin(a); k ? s.lineTo(x, y) : s.moveTo(x, y); }
    for (let k = K; k >= 0; k--) { const a = A + go + (da - 2 * go) * k / K; s.lineTo(cx + ro * Math.cos(a), cy + ro * Math.sin(a)); }
    s.closePath();
    const zz = key && key.i === i ? (key.proud || 0) : 0;
    const g = new THREE.ExtrudeGeometry(s, { depth: depth + zz - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 4 });
    const Mt = new THREE.Matrix4().makeTranslation(0, 0, z + bevel); B.add(g, M ? M.clone().multiply(Mt) : Mt, typeof cols === 'function' ? cols(new V3(cx, cy, z), B.rnd) : pick(cols, B.rnd));
    const am = A + da / 2, rm = (rIn + ro) / 2; out.push(new V3(cx + rm * Math.cos(am), cy + rm * Math.sin(am), z + depth + zz));
  }
  return out;
}

export const STONE = PAL.stone.map(C), FLOOR = PAL.floor.map(C), LEDGE = PAL.ledge.map(C);

// ── rock (what lies behind the door): roughly broken facets (flat shading) w x h in the XY plane, facing +Z, with depth amp ─────────────────────────
export function rockFace({ w, h, amp = .17, cell = .21, seed = 3, maxZ = null } = {}) {   // maxZ(x, y) -> largest allowed z at a place (a flatter area under the letter) or null
  const nx = Math.round(w / cell), ny = Math.round(h / cell), rnd = util.rng(seed * 977 + 13), pts = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx - .5) * w + (i > 0 && i < nx ? (rnd() - .5) * cell * .7 : 0), y = (j / ny - .5) * h + (j > 0 && j < ny ? (rnd() - .5) * cell * .7 : 0);
    const big = Math.abs(util.fbm(x * .9 + seed, y * .8 + seed * 2, 3) - .5) * 2, ridge = 1 - Math.abs(util.vnoise(x * 1.7 + 1.7, y * 1.1 + 4.2) - .5) * 2;
    let z = (big * .7 + Math.pow(ridge, 2.5) * .45 + rnd() * .22 - .6) * amp * 2; const mz = maxZ ? maxZ(x, y) : null; if (mz != null) z = Math.min(z, mz - rnd() * .03);
    pts.push(new V3(x, y, z));
  }
  const pos = [], cl = [], uv = [], a = C(PAL.rock), b = C(PAL.rockDark), c = C(PAL.rockLight), t = new THREE.Color(), n = new V3(), e1 = new V3(), e2 = new V3();
  const tri = (p, q, r) => { n.crossVectors(e1.subVectors(q, p), e2.subVectors(r, p)).normalize(); const up = n.y * .5 + .5, k = rnd();
    t.copy(b).lerp(a, sst(.15, .6, up + (k - .5) * .5)).lerp(c, sst(.62, .95, up) * .65);
    for (const v of [p, q, r]) { pos.push(v.x, v.y, v.z); cl.push(t.r, t.g, t.b); uv.push(v.x / 1.1, v.y / 1.1); } };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p00 = pts[j * (nx + 1) + i], p10 = pts[j * (nx + 1) + i + 1], p01 = pts[(j + 1) * (nx + 1) + i], p11 = pts[(j + 1) * (nx + 1) + i + 1];
    if ((i + j) % 2) { tri(p00, p10, p11); tri(p00, p11, p01); } else { tri(p00, p10, p01); tri(p10, p11, p01); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mats().rock); m.castShadow = m.receiveShadow = true; m.name = 'rock'; return m;
}

// ── board with an arched hole in the XY plane: rectangle x0..x1 x y0..y1, opening of width 2 hw centred at cx from y = yb to ys, then a half circle r = hw ──────────
export function archPanel({ x0, x1, y0, y1, cx = 0, hw, yb, ys }) {
  const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
  const h = new THREE.Path(); h.moveTo(cx - hw, yb); h.lineTo(cx + hw, yb); h.lineTo(cx + hw, ys); h.absarc(cx, ys, hw, 0, Math.PI, false); h.lineTo(cx - hw, yb); s.holes.push(h);
  return new THREE.ShapeGeometry(s, 24);
}
