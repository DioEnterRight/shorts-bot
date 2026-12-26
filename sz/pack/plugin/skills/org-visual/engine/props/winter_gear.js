// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/winter_gear.js: small props of the Finnish side in the winter war (field kit, dugout, farm), modelled in code in real metres (three.js r170), plus the geometry kit
// that props/soviet_kit.js builds on. Every prop function returns { group, … } with the origin on the ground at its centre and adds nothing to the scene.
// Colours live in the vertices (a faint painted variation), materials are matte (roughness ≥ .4), no outlines. Snow on props uses the snow material of kit/winter_snow.js.
//   skis(ctx, { len, snow, seed })         pair of 2.1 m wooden skis with leather bindings and two poles with rattan baskets, stuck upright in the snow   → { group, tips }
//   puukko(ctx, { drawn })                 Finnish knife in a leather sheath (lying); draw(k) pulls the knife out 0–1                                    → { group, knife, sheath, draw(k) }
//   bread(ctx, { bites })                  round dark rye loaf with a cut slice; bites 0…3 = bites taken from the slice                                   → { group, loaf, piece, bites }
//   cup(ctx, { full })                     enamelled tin mug of coffee (full 0–1; anchor steam above the surface)                                         → { group, steam }
//   tin(ctx, { open })                     opened food tin, the lid bent up                                                                              → { group }
//   binoculars(ctx, { strap })             binoculars with a strap                                                                                       → { group, lensL, lensR }
//   looseScope(ctx, { board })             rifle scope on a small board: black tube, brass rings, turrets                                                → { group, lens }
//   cartridges(ctx, { n, snow, gap })      brass rounds standing in a row in the snow                                                                    → { group, tops }
//   tally(ctx, { n, max, upright })        rough plank board with n tally marks in groups of five (canvas texture); set(n) redraws it                    → { group, set(n), w, h, count() }
//   pitchfork(ctx, { hay })                three-tine fork with a wooden shaft (standing, tines up), optional tuft of hay 0…1                             → { group, grip, head }
//   milkCan(ctx)                           milk can                                                                                                      → { group }
//   lantern(ctx, { I, shadow, lit })       kerosene storm lantern: flame, PointLight (decay 2), halo; set(k) dims it, update(t) flickers                 → { group, light, flame, glass, halo, set(k), update(t) }
//   mittens(ctx)                           pair of knitted mittens                                                                                       → { group }
//   mapTable(ctx)                          table of two ammunition crates with a paper map (canvas, no readable text), a pencil and two rounds           → { group, map, top }
//   stove(ctx, { pipe, elbow, I, lit })    sheet-iron stove with a pipe and a glowing door; set(k), update(t) flickers                                   → { group, light, glow, set(k), update(t), pipeTop }
//   crate(w, h, d, { col, lid, … })        painted ammunition crate as an assembly (asm; see crate() below)
// build(ctx, { item = 'layout', ...o }) → one prop by name (the names above, o = its options) or 'layout' = all of them laid out as on the sheet → { group, items: { name: api } } (LAYOUT).
// Geometry kit (exported, used by props/soviet_kit.js): V3, M4, tf, box (with aEdge for worn edges), bx, cyl, sph, torus, lathe, circ, rrect, cr, loft, sweep, tube, sheet, organic, mirror,
//   paint, fin, boxUV, woodUV, wood, puv, rivets, asm (parts by material → one mesh per material), MAT(k) (shared materials), additive, halo, glowTex, snowMat, setSnowMat, snowCap, snowBlob,
//   snowMound, cartridgeGeo, C (palette, sRGB; muted because the grade adds saturation about × 1.4).
// demo(ctx): sheet on world/showcase.js; the views are listed above demo() at the end of the file.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as SNK from '../kit/winter_snow.js';
import { rng, fbm, vnoise, clamp, lerp, sst, canvasTex } from '../core/util.js';

const { PI, sin, cos, abs, sqrt, hypot, floor, ceil, round, min, max, pow, atan2, exp } = Math, TAU = PI * 2;
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lin = c => c && c.isColor ? c : new THREE.Color(c);
const lazy = f => { let v; return () => v || (v = f()); };

// prop palette (sRGB; the grade raises saturation × 1.4, so the base colours are muted)
export const C = {
  ski: '#765f4b', ash: '#a8987e', birch: '#b89e78', woodD: '#55443a', wood: '#7b6450', woodL: '#9f8a71', plank: '#847463', plankD: '#64564a', rattan: '#9a896e',
  leather: '#5f4a3c', leatherD: '#3e3028', leatherL: '#7a6553', stitch: '#cfc3a6',
  steel: '#858b92', steelL: '#adb3b9', steelD: '#484d55', gun: '#32373f', black: '#222327', iron: '#2d2d32', rust: '#74503a', soot: '#17171a',
  brass: '#9b8a64', brassL: '#bcab84', brassD: '#6d6148', copper: '#94705e', tin: '#989ea3', tinD: '#6c7278', enamel: '#8b949a', enamelRim: '#2b323b',
  crust: '#3a2b23', crustL: '#5a473a', flour: '#8a7f72', crumb: '#8f7d69', coffee: '#2c1d15', meat: '#74584c', fat: '#c4b8a2',
  wool: '#cdc7bb', woolBand: '#7b8591', hay: '#b9a777', hayD: '#8c7a52', straw: '#cdc29c', paper: '#e8d6a2', olive: '#51564a', oliveD: '#3f433a', oliveL: '#676b5c', stencil: '#b8b091',
  lens: '#2e3650', lensL: '#7e90b4', glass: '#cfe0e8',
};

// ── GEOMETRY KIT ────────────────────────────────────────────────────────────────────────────────────────────────
const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _e4 = new THREE.Euler();
export const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V3(s, s, s) : V3(...s));
// moves and turns a geometry in place (order of turns: first about Z, then X, finally Y)
export const tf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(_m4.compose(V3(x, y, z), _q4.setFromEuler(_e4.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V3(s, s, s) : V3(...s)));
export const box = (sx, sy, zParam, r = .004, seg = 2) => { const g = new RoundedBoxGeometry(sx, sy, zParam, seg, min(r, sx * .49, sy * .49, zParam * .49)), n = g.attributes.normal, e = new Float32Array(n.count);   // aEdge = 1 on the bevelled edges (wear in paint)
  for (let i = 0; i < n.count; i++) e[i] = clamp((1 - max(abs(n.getX(i)), abs(n.getY(i)), abs(n.getZ(i)))) / .29); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(e, 1)); return g; };
export const bx = (sx, sy, zParam) => new THREE.BoxGeometry(sx, sy, zParam);
export const cyl = (rt, rb, h, n = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
export const sph = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const torus = (R, r, a = 8, b = 24, arc = TAU) => new THREE.TorusGeometry(R, r, a, b, arc);
// profile [r, y] from the bottom up along the outside; step = longest profile segment (long walls are split so the vertex colours have room to vary)
export const lathe = (prof, n = 24, step = 0) => { let P = prof; if (step) { P = [prof[0]]; for (let i = 1; i < prof.length; i++) { const a = prof[i - 1], b = prof[i], k = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 1; j <= k; j++) P.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]); } }
  return new THREE.LatheGeometry(P.map(p => new THREE.Vector2(max(p[0], 1e-5), p[1])), n); };
export const circ = (r, n = 10, ry) => Array.from({ length: n }, (_, i) => [r * cos(i / n * TAU), (ry ?? r) * sin(i / n * TAU)]);
export function rrect(w, h, r = .003, k = 2, b0 = -h / 2) {   // rounded rectangle: a ∈ ±w / 2, b ∈ b0 … b0 + h
  r = min(r, w * .49, h * .49); const out = [], cx = w / 2 - r;
  for (const [x, y, a0] of [[cx, b0 + r, -PI / 2], [cx, b0 + h - r, 0], [-cx, b0 + h - r, PI / 2], [-cx, b0 + r, PI]]) for (let i = 0; i <= k; i++) { const a = a0 + i / k * PI / 2; out.push([x + r * cos(a), y + r * sin(a)]); }
  return out;
}
export const cr = (pts, n, closed = false) => new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), closed, 'centripetal').getPoints(n);

// loft: a skin through closed rings (arrays of points [x, y, z] of equal length) + optional end caps (caps: 1 start, 2 end). Faces point out (checked against the centroid), the seam has shared normals.
export function loft(rings, { caps = 3 } = {}) {
  const m = rings.length, n = rings[0].length, W = n + 1, pos = [], uv = [], idx = [];
  for (let j = 0; j < m; j++) for (let i = 0; i <= n; i++) { const p = rings[j][i % n]; pos.push(p[0], p[1], p[2]); uv.push(i / n, j / (m - 1)); }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
  const nb = idx.length;
  const cap = (j, end) => { const r = rings[j], c0 = pos.length / 3; let cx = 0, cy = 0, cz = 0; for (const p of r) { cx += p[0]; cy += p[1]; cz += p[2]; } pos.push(cx / n, cy / n, cz / n); uv.push(.5, .5);
    for (let i = 0; i < n; i++) { pos.push(r[i][0], r[i][1], r[i][2]); uv.push(.5 + .5 * cos(i / n * TAU), .5 + .5 * sin(i / n * TAU)); }
    for (let i = 0; i < n; i++) { const a = c0 + 1 + i, b = c0 + 1 + (i + 1) % n; if (end) idx.push(c0, b, a); else idx.push(c0, a, b); } };
  if (caps & 1) cap(0, false);
  if (caps & 2) cap(m - 1, true);
  let cx = 0, cy = 0, cz = 0; const nv = m * W; for (let i = 0; i < nv; i++) { cx += pos[i * 3]; cy += pos[i * 3 + 1]; cz += pos[i * 3 + 2]; } cx /= nv; cy /= nv; cz /= nv;
  let s = 0; for (let k = 0; k < nb; k += 3) { const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    s += (uy * vz - uz * vy) * ((pos[a] + pos[b] + pos[c]) / 3 - cx) + (uz * vx - ux * vz) * ((pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3 - cy) + (ux * vy - uy * vx) * ((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 - cz); }
  if (s < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < m; j++) { const a = j * W, b = a + n, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = 1 / (hypot(x, y, z) || 1); N.setXYZ(a, x * l, y * l, z * l); N.setXYZ(b, x * l, y * l, z * l); }
  return g;
}
// sweep: cross-section sec(u, j) → [[a, b], …] carried along a path. up = [x, y, z]: the b axis of the section keeps the up direction (boards, straps); without up the frame is transported along the path without twist (pipes, wires).
export function sweep(path, sec, { up = null, caps = 3 } = {}) {
  const P = path.map(p => p.isVector3 ? p : V3(...p)), m = P.length, U = up && V3(...up), rings = []; let s0 = null;
  for (let j = 0; j < m; j++) { const t = P[min(j + 1, m - 1)].clone().sub(P[max(j - 1, 0)]).normalize(); let s;
    if (U) { s = new THREE.Vector3().crossVectors(U, t); if (s.lengthSq() < 1e-8) s = s0 ? s0.clone() : V3(1, 0, 0); }
    else { s = s0 ? s0.clone() : new THREE.Vector3().crossVectors(abs(t.y) < .9 ? V3(0, 1, 0) : V3(1, 0, 0), t); s.addScaledVector(t, -s.dot(t)); }
    s.normalize(); s0 = s; const nn = new THREE.Vector3().crossVectors(t, s), p = P[j];
    rings.push(sec(j / (m - 1), j).map(([a, b]) => [p.x + s.x * a + nn.x * b, p.y + s.y * a + nn.y * b, p.z + s.z * a + nn.z * b])); }
  return loft(rings, { caps });
}
export const tube = (pts, r, { n = 20, rs = 8, caps = 3, ry, closed = false, raw = false } = {}) => sweep(raw ? pts : cr(pts, n, closed), u => circ(typeof r === 'function' ? r(u) : r, rs, typeof ry === 'function' ? ry(u) : ry), { caps: closed ? 0 : caps });
// sheet: thin surface from parameters fn(u, v) → [x, y, z] with thickness th (top, bottom and rim have their own vertices: sharp edge). face = the direction the top must face.
export function sheet(nu, nv, fn, th = .002, face = [0, 1, 0]) {
  const W = nu + 1, pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv); pos.push(p[0], p[1], p[2]); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, c, b, b, c, d); }
  const mk = (p, u, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  let top = mk(pos, uv, idx); const N = top.attributes.normal; let sx = 0, sy = 0, zParam = 0; for (let i = 0; i < N.count; i++) { sx += N.getX(i); sy += N.getY(i); zParam += N.getZ(i); }
  if (sx * face[0] + sy * face[1] + zParam * face[2] < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } top = mk(pos, uv, idx); }
  if (!th) return top;
  const Nn = top.attributes.normal, bp = pos.slice(), bi = idx.slice(); for (let i = 0; i < Nn.count; i++) { bp[i * 3] -= Nn.getX(i) * th; bp[i * 3 + 1] -= Nn.getY(i) * th; bp[i * 3 + 2] -= Nn.getZ(i) * th; }
  for (let k = 0; k < bi.length; k += 3) { const t = bi[k + 1]; bi[k + 1] = bi[k + 2]; bi[k + 2] = t; }
  const loop = []; for (let i = 0; i < nu; i++) loop.push(i); for (let j = 0; j < nv; j++) loop.push(j * W + nu); for (let i = nu; i > 0; i--) loop.push(nv * W + i); for (let j = nv; j > 0; j--) loop.push(j * W);
  const ring = b => loop.map(i => [b[i * 3], b[i * 3 + 1], b[i * 3 + 2]]);
  return mergeGeometries([top, mk(bp, uv, bi), loft([ring(pos), ring(bp)], { caps: 0 })], false);
}
// organic: welds the vertices and moves them: fn(position, normal) → offset along the normal (or edits the position directly), then new smooth normals
export function organic(g, fn) {
  g = g.clone(); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-5); g.computeVertexNormals(); const p = g.attributes.position, nr = g.attributes.normal, v = V3(), q = V3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.fromBufferAttribute(nr, i); const r = fn(v, q); if (typeof r === 'number') v.addScaledVector(q, r); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
// mirrored copy (axis 'x' | 'y' | 'z') of a finished fin() geometry: also flips the vertex order of the triangles
export function mirror(g, ax = 'z') {
  g = g.clone(); g.scale(ax === 'x' ? -1 : 1, ax === 'y' ? -1 : 1, ax === 'z' ? -1 : 1);
  for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], s = a.itemSize, d = a.array; for (let t = 0; t + 2 < a.count; t += 3) for (let c = 0; c < s; c++) { const i1 = (t + 1) * s + c, i2 = (t + 2) * s + c, tmp = d[i1]; d[i1] = d[i2]; d[i2] = tmp; } }
  return g;
}
// vertex colour: base × a faint painted variation (noise in space). ao = darkening near the bottom, top = { c, k, n0, n1 } tint of faces that point up (dust, flour),
// wear = { c, k, t, s, f } worn places from noise, mod(x, y, z, colour, ny) = custom edit, edge = { c, k } colour of the worn bevelled edges (box aEdge)
export function paint(g, c, { v = .07, f = 8, seed = 1, ao = 0, top, wear, mod, edge } = {}) {
  const p = g.attributes.position, nr = g.attributes.normal, ed = g.attributes.aEdge, Ec = edge && edge.c && lin(edge.c), n = p.count, a = new Float32Array(n * 3), b = lin(c), o = seed * 13.7, T = top && lin(top.c), Wc = wear && lin(wear.c), q = new THREE.Color();
  let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const y = p.getY(i); lo = min(lo, y); hi = max(hi, y); }
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let k = 1 + v * 2 * (fbm(x * f + z * f * .71 + o, y * f - z * f * .53 + o * .37, 3) - .5); if (ao) k *= 1 - ao * (1 - sst(lo, lo + (hi - lo) * .5 + 1e-6, y));
    q.setRGB(b.r * k, b.g * k, b.b * k);
    if (Wc) { const wf = wear.f ?? 30, wt = wear.t ?? .58; q.lerp(Wc, sst(wt, wt + (wear.s ?? .12), fbm(x * wf + o * 2 + z * wf * .6, y * wf - z * wf * .8 + o, 3)) * (wear.k ?? 1) * (wear.w ? wear.w(x, y, z) : 1)); }
    if (ed) { const e = ed.getX(i) * (.45 + 1.1 * fbm(x * 37 + o, y * 37 + z * 29, 2)); if (Ec) q.lerp(Ec, min(1, e * (edge.k ?? .5))); else q.multiplyScalar(1 + (edge === 0 ? 0 : .3) * e); }   // worn edges
    if (T && nr) q.lerp(T, (top.k ?? .5) * sst(top.n0 ?? .3, top.n1 ?? .9, nr.getY(i)));
    if (mod) mod(x, y, z, q, nr ? nr.getY(i) : 0);
    a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; }
  g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g;
}
// fin: a finished part = non-indexed geometry with position, normal, uv, color (all parts of one material are then merged into one mesh)
export function fin(g, c, o) {
  const y = g.index ? g.toNonIndexed() : g; if (!y.attributes.normal) y.computeVertexNormals();
  if (!y.attributes.uv) y.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(y.attributes.position.count * 2), 2));
  if (c !== undefined || !y.attributes.color) paint(y, c ?? '#ffffff', o);
  for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) y.deleteAttribute(k);
  y.clearGroups(); if (!(o && o.keepUV)) boxUV(y, (o && o.uvk) || 4); return y;
}
// uv from position: each triangle is projected onto the plane of its normal (scale k tiles per metre): the fine mottling of the paint has the same scale on every prop
export function boxUV(g, k = 4) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let t = 0; t + 2 < p.count; t += 3) { const ax = p.getX(t), ay = p.getY(t), az = p.getZ(t), ux = p.getX(t + 1) - ax, uy = p.getY(t + 1) - ay, uz = p.getZ(t + 1) - az, vx = p.getX(t + 2) - ax, vy = p.getY(t + 2) - ay, vz = p.getZ(t + 2) - az;
    const nx = abs(uy * vz - uz * vy), ny = abs(uz * vx - ux * vz), nz = abs(ux * vy - uy * vx), m = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2;
    for (let j = 0; j < 3; j++) { const x = p.getX(t + j), y = p.getY(t + j), z = p.getZ(t + j); if (m === 0) uv.setXY(t + j, z * k, y * k); else if (m === 1) uv.setXY(t + j, x * k, z * k); else uv.setXY(t + j, x * k, y * k); } }
  return g;
}
// planar uv: the wood grain runs along the axis ax ('x' | 'y' | 'z'); k = density
export function woodUV(g, ax = 'x', k = 2.4, seed = 0) {
  const p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2), A = ax === 'x' ? [0, 1, 2] : ax === 'y' ? [1, 2, 0] : [2, 0, 1];
  for (let i = 0; i < n; i++) { const c = [p.getX(i), p.getY(i), p.getZ(i)]; uv[i * 2] = c[A[0]] * k + seed * .613; uv[i * 2 + 1] = (c[A[1]] + c[A[2]] * .83) * k * 2.3 + seed * .377; }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
export const wood = (g, c, ax = 'x', o = {}) => { const y = g.index ? g.toNonIndexed() : g; woodUV(y, ax, o.k ?? 2.4, o.seed ?? 0); return fin(y, c, { v: .09, f: 6, ...o, keepUV: true }); };
export const puv = (g, ia, ib, k) => { const p = g.attributes.position, uv = new Float32Array(p.count * 2), get = [i => p.getX(i), i => p.getY(i), i => p.getZ(i)]; for (let i = 0; i < p.count; i++) { uv[i * 2] = get[ia](i) * k; uv[i * 2 + 1] = get[ib](i) * k; } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; };
export const rivets = (pts, r = .004, c = C.steelD, o) => pts.map(p => fin(tf(sph(r, 7, 5), p[0], p[1], p[2]), c, { v: .05, ...o }));

// ── canvas textures (made on first use) ────────────────────────────────────────────────────────────────────
const grainTex = lazy(() => canvasTex(256, 256, (g, w, h) => { const R = rng(11); g.fillStyle = '#ece7e0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) { const y = R() * h, a = .05 + .22 * R() * R(), ph = R() * TAU, am = .6 + 2.6 * R(), k = 1 + floor(R() * 3); g.strokeStyle = R() < .78 ? `rgba(62,40,22,${a})` : `rgba(255,250,240,${a * .8})`; g.lineWidth = .6 + 2.4 * R() * R(); g.beginPath();
    for (let x = -8; x <= w + 8; x += 8) { const yy = y + am * sin(x / w * TAU * k + ph); if (x < 0) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
  for (let i = 0; i < 2; i++) { const x = 40 + R() * 180, y = 40 + R() * 180; for (let r = 9; r > 1; r -= 2) { g.strokeStyle = `rgba(50,30,16,${.10 + .05 * (9 - r)})`; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r * 1.9, r, 0, 0, TAU); g.stroke(); } } }, { repeat: true }));
const knitTex = lazy(() => canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#f3f1ec'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
  for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.strokeStyle = 'rgba(96,92,86,.42)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + .8, y + 1); g.lineTo(x + 4, y + 7); g.lineTo(x + 7.2, y + 1); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2.4, y + 1); g.lineTo(x + 4, y + 4.4); g.lineTo(x + 5.6, y + 1); g.stroke(); } }, { repeat: true }));
const crumbTex = lazy(() => canvasTex(128, 128, (g, w, h) => { const R = rng(23); g.fillStyle = '#eae4dc'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 520; i++) { const x = R() * w, y = R() * h, r = .6 + 3.2 * R() * R(); g.fillStyle = R() < .72 ? `rgba(46,30,20,${.3 + .45 * R()})` : `rgba(255,248,236,${.3 + .4 * R()})`; g.beginPath(); g.ellipse(x, y, r * (1 + R()), r, R() * PI, 0, TAU); g.fill(); } }, { repeat: true }));
const mottleTex = lazy(() => canvasTex(256, 256, (g, w, h) => { const R = rng(71); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, w, h);
  const wrap = f => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) f(dx, dy); };
  for (let i = 0; i < 150; i++) { const x = R() * w, y = R() * h, r = 14 + 52 * R() * R(), dk = R() < .6, a = .025 + .045 * R(); wrap((dx, dy) => { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, dk ? `rgba(40,36,30,${a})` : `rgba(255,255,255,${a * 1.3})`); gr.addColorStop(1, dk ? 'rgba(40,36,30,0)' : 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r); }); }
  for (let i = 0; i < 36; i++) { const x = R() * w, y = R() * h, a = R() * TAU, l = 4 + 22 * R(); g.strokeStyle = R() < .5 ? `rgba(255,255,255,${.08 + .12 * R()})` : `rgba(30,26,22,${.05 + .08 * R()})`; g.lineWidth = .6 + R(); wrap((dx, dy) => { g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + cos(a) * l, y + dy + sin(a) * l); g.stroke(); }); }
  for (let i = 0; i < 300; i++) { g.fillStyle = R() < .5 ? `rgba(30,26,22,${.03 + .07 * R()})` : `rgba(255,255,255,${.04 + .08 * R()})`; g.fillRect(R() * w, R() * h, 1 + R() * 1.6, 1 + R() * 1.6); } }, { repeat: true }));
export const glowTex = lazy(() => canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(.25, 'rgba(255,170,90,.55)'); gr.addColorStop(.6, 'rgba(255,130,50,.16)'); gr.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));

// ── materials (shared by all props; the colour is in the vertices) ───────────────────────────────────────────────────────
const _mats = {};
export function MAT(k) {
  if (_mats[k]) return _mats[k]; const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o }); let m;
  if (k === 'wood') m = S({ roughness: .86, map: grainTex() });
  else if (k === 'matte') m = S({ roughness: .97, map: mottleTex() });
  else if (k === 'paint') m = S({ roughness: .8, map: mottleTex() });
  else if (k === 'leather') m = S({ roughness: .66, map: mottleTex() });
  else if (k === 'iron') m = S({ roughness: .7, metalness: .3, map: mottleTex() });
  else if (k === 'metal') m = S({ roughness: .45, metalness: .82, map: mottleTex() });
  else if (k === 'tin') m = S({ roughness: .5, metalness: .62, map: mottleTex() });
  else if (k === 'enamel') m = S({ roughness: .44, metalness: .1, map: mottleTex() });
  else if (k === 'lens') m = S({ roughness: .2, metalness: .5 });
  else if (k === 'knit') m = S({ roughness: 1, map: knitTex(), bumpMap: knitTex(), bumpScale: 2 });
  else if (k === 'crumb') m = S({ roughness: .96, map: crumbTex() });
  else if (k === 'glow') m = new THREE.MeshBasicMaterial({ vertexColors: true });
  else m = S({ roughness: .8, map: mottleTex() });
  m.envMapIntensity = 1.2; m.name = 'gear:' + k; return (_mats[k] = m);
}
export const additive = m => { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };
export const halo = (size, a = .5, col = [1, .62, .30]) => { const s = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(...col), opacity: a, depthTest: true }))); s.scale.setScalar(size); s.renderOrder = 5; return s; };

// assembly: parts by material → one mesh per material. put(B, M) inserts another assembly with a transform.
export function asm(name = 'prop') {
  const P = {}, A = { P,
    add(k, ...gs) { for (const g of gs.flat()) (P[k] || (P[k] = [])).push(g); return A; },
    put(B, m) { for (const k in B.P) for (const g of B.P[k]) A.add(k, m ? g.clone().applyMatrix4(m) : g); return A; },
    done({ cast = true, into } = {}) { const G = into || new THREE.Group(); if (!into) G.name = name;
      for (const k in P) { const me = new THREE.Mesh(mergeGeometries(P[k], false), MAT(k)); me.name = name + ':' + k; me.castShadow = cast; me.receiveShadow = true; G.add(me); } return G; } };
  return A;
}
const anchor = (G, name, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); G.add(o); return o; };

// ── SNOW ON PROPS: the snow material of kit/winter_snow.js (sparkle, blue shade); setSnowMat(ctx, m) puts another material in ────────────────────────────────────────
const _snow = new WeakMap();
export function snowMat(ctx) { let m = _snow.get(ctx); if (!m) _snow.set(ctx, m = SNK.snowMaterial(ctx, { ripple: .2 })); return m; }
export const setSnowMat = (ctx, m) => { _snow.set(ctx, m); };
// pillow on a flat top (w × d, thickness t; origin = centre of the footprint on the surface the snow lies on): cap() of kit/winter_snow.js
export function snowCap(ctx, o) { return SNK.cap(ctx, { mat: snowMat(ctx), ...o }).group; }
// round lump of snow (on a ski tip, a helmet, a wheel): flat bottom at y = 0
export function snowBlob(ctx, w, h, d, seed = 1) {
  const g = organic(new THREE.IcosahedronGeometry(1, 4), v => { const k = 1 + .2 * (fbm(v.x * 1.5 + seed * 7.1, v.z * 1.5 + v.y * 1.2 + seed * 3.3, 3) - .5) * 2, y = max(v.y, -.18); v.set(v.x * k * w / 2, (y + .18) / 1.18 * k * h - .004, v.z * k * d / 2); });
  const m = new THREE.Mesh(g, snowMat(ctx)); m.castShadow = m.receiveShadow = true; m.name = 'snowBlob'; return m;
}
// low mound of snow around the foot of a thing (the rim is 1.2 cm below the ground, so it blends with the ground); sx = stretch in X
export function snowMound(ctx, r, h, seed = 1, sx = 1) {
  const prof = []; for (let i = 0; i <= 14; i++) { const u = 1 - i / 14; prof.push([r * u, h * pow(1 - sst(0, 1, u), 1.3) - .012 * sst(.75, 1, u)]); }
  const g = organic(lathe(prof, 36), v => { const k = 1 + .32 * (fbm(v.x * 4 / r + seed * 5.3, v.z * 4 / r + seed * 2.1, 3) - .5) * 2, e = hypot(v.x, v.z) / r; v.set(v.x * sx * (1 + .1 * (k - 1)), v.y * k * (1 - .3 * e), v.z * (1 + .1 * (k - 1))); });
  const m = new THREE.Mesh(g, snowMat(ctx)); m.receiveShadow = true; m.castShadow = false; m.name = 'snowMound'; return m;
}

// ── SKIS AND POLES ───────────────────────────────────────────────────────────────────────────────────────────────────────
const STAND = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1);   // lying part (x length, y top, z width) → standing (length +Y, top +Z, width +X)
function skiParts(len, seed) {
  const B = asm(), n = 46, tipL = .34, x1 = len - tipL, Rt = tipL / 1.05, path = [];
  for (let j = 0; j <= n; j++) { const s = j / n * len; path.push(s <= x1 ? [s, .010 * sin(PI * s / x1), 0] : [x1 + Rt * sin((s - x1) / Rt), Rt * (1 - cos((s - x1) / Rt)), 0]); }
  const wf = u => (.092 + .022 * sst(.5, .86, u) - .006 * sst(.05, .4, u) * (1 - sst(.4, .62, u))) * pow(max(1 - sst(.885, 1, u), .03), .62) * (.82 + .18 * sst(0, .025, u));
  const th = u => .015 + .017 * exp(-pow((u - .43) / .15, 2)) - .006 * sst(.8, 1, u);
  B.add('wood', wood(sweep(path, u => rrect(wf(u), th(u), .0035, 2, 0), { up: [0, 1, 0] }), C.ski, 'x', { seed, v: .11, f: 5, mod: (x, y, z, q) => q.multiplyScalar(1 - .42 * sst(len * .8, len, x) - .3 * (1 - sst(0, .14, x)) + .10 * sst(.3, .45, x / len) * (1 - sst(.5, .7, x / len))) }));
  B.add('wood', wood(tf(box(len * .5, .004, .012, .002), len * .44, th(.43) + .009, 0), C.woodD, 'x', { seed: seed + 3 }));                    // guide strip on top
  const xb = len * .43, yb = .010 * sin(PI * xb / x1) + th(.43), w = wf(.43), ez = w / 2 + .0055;
  B.add('metal', fin(tf(box(.105, .004, w + .008, .0015), xb + .008, yb + .002, 0), C.steelD, { v: .14, wear: { c: C.rust, k: .6, t: .52, f: 60 } }));   // plate under the toe of the boot
  for (const s of [-1, 1]) B.add('metal', fin(tf(lathe([[0, 0], [.021, 0], [.0215, .0035], [0, .0035]], 14).scale(1.25, 1, 1).rotateX(PI / 2), xb + .016, yb + .014, s * (ez - .0035) - (s > 0 ? 0 : .0035), 0, 0, 0), C.steelD, { v: .14, wear: { c: C.rust, k: .6, t: .52, f: 60 } }));   // side jaws (round ears)
  B.add('metal', rivets([[xb - .03, yb + .0045, .018], [xb - .03, yb + .0045, -.018], [xb + .046, yb + .0045, .018], [xb + .046, yb + .0045, -.018]], .0032, C.steelL));
  B.add('leather', fin(sweep(cr([[xb + .022, yb + .010, -ez - .002], [xb + .026, yb + .048, -w * .34], [xb + .028, yb + .064, 0], [xb + .026, yb + .048, w * .34], [xb + .022, yb + .010, ez + .002]], 18), () => rrect(.0045, .028, .0016, 1), { up: [1, 0, 0] }), C.leather, { v: .14, f: 40 }));   // strap over the toe
  B.add('leather', fin(sweep(cr([[xb + .0, yb + .022, -ez - .003], [xb - .11, yb + .034, -w * .50], [xb - .23, yb + .046, -w * .40], [xb - .285, yb + .05, 0], [xb - .23, yb + .046, w * .40], [xb - .11, yb + .034, w * .50], [xb + .0, yb + .022, ez + .003]], 30), () => rrect(.004, .020, .0015, 1), { up: [0, 1, 0] }), C.leatherL, { v: .14, f: 40 }));   // heel strap
  B.add('metal', fin(tf(box(.022, .024, .006, .002), xb - .11, yb + .034, w * .50 + .003, 0, .12, 0), C.steelL, { v: .1 }));                 // buckle
  return { B, tip: [x1 + Rt * sin(1.05), Rt * (1 - cos(1.05))] };
}
function poleParts(seed) {
  const B = asm(), Lp = 1.45, R = rng(seed * 31 + 5);
  B.add('wood', wood(tube([[0, .05, 0], [.004, .5, .003], [-.003, 1.0, -.002], [0, Lp, 0]], u => .0138 - .003 * u, { n: 14, rs: 9 }), C.ash, 'y', { seed, v: .12 }));
  for (let i = 0; i < 6; i++) B.add('wood', wood(tf(cyl(.0148 - .0004 * i, .0148 - .0004 * i, .008, 9), .003 * sin(i * 1.3), .24 + i * .2 + .03 * R(), 0), C.woodD, 'y', { seed: i }));   // bamboo nodes
  B.add('leather', fin(tf(cyl(.0172, .0162, .135, 12), 0, Lp - .075, 0), C.leatherD, { v: .16, f: 60 }), fin(tf(sph(.0188, 12, 8), 0, Lp, 0, 0, 0, 0, [1, .7, 1]), C.leatherD, { v: .1 }));
  B.add('leather', fin(sweep(cr([[0, Lp - .03, .014], [.034, Lp - .09, .03], [.012, Lp - .2, .04], [-.03, Lp - .11, .034]], 22, true), () => rrect(.013, .0035, .0012, 1), { up: [0, 0, 1], caps: 0 }), C.leather, { v: .14, f: 40 }));   // wrist loop
  B.add('wood', wood(tf(torus(.07, .0065, 8, 28), 0, .135, 0, PI / 2), C.rattan, 'x', { seed: seed + 9, k: 6 }));                              // basket ring
  for (let i = 0; i < 4; i++) B.add('leather', fin(tf(box(.072, .004, .013, .0015), .036 * cos(PI / 4 + i * PI / 2), .136, -.036 * sin(PI / 4 + i * PI / 2), 0, PI / 4 + i * PI / 2, 0), C.leatherL, { v: .14 }));
  B.add('metal', fin(tf(cyl(.0128, .0118, .034, 10), 0, .098, 0), C.steel, { v: .1 }), fin(tf(cyl(.0062, .0012, .085, 8), 0, .042, 0), C.steelL, { v: .08 }));
  return B;
}
export function skis(ctx, { len = 2.1, snow = true, seed = 1 } = {}) {
  const A = asm('skis'), sink = .22, tips = [];
  const S = [{ x: -.065, z: 0, rx: -.085, ry: .06, rz: .045 }, { x: .07, z: .02, rx: -.06, ry: -.10, rz: -.06 }];
  S.forEach((s, i) => { const sk = skiParts(len * (i ? 1 : .985), seed + i * 7), M = M4(s.x, -sink, s.z, s.rx, s.ry, s.rz).multiply(STAND); A.put(sk.B, M); tips.push(V3(sk.tip[0], sk.tip[1], 0).applyMatrix4(M)); });
  const Pp = [{ x: -.34, z: .05, rx: -.05, rz: .07, ry: .4 }, { x: .31, z: -.03, rx: -.07, rz: -.05, ry: 2.2 }];
  const tops = Pp.map((p, i) => { const M = M4(p.x, -.075, p.z, p.rx, p.ry, p.rz); A.put(poleParts(seed + i * 3 + 20), M); return V3(0, 1.462, 0).applyMatrix4(M); });
  const G = A.done();
  if (snow) { tips.forEach((t, i) => { const b = snowBlob(ctx, .105, .055, .095, seed + i); b.position.set(t.x, t.y - .014, t.z - .03); G.add(b); });
    tops.forEach((t, i) => { const b = snowBlob(ctx, .044, .022, .044, seed + 5 + i); b.position.copy(t); G.add(b); });
    const m = snowMound(ctx, .34, .075, seed + 2, 1.5); m.position.set(0, 0, .01); G.add(m); }
  return { group: G, tips };
}

// ── PUUKKO ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function puukko(ctx, { drawn = 0 } = {}) {
  const K = asm('puukko:knife'), S = asm('puukko:sheath'), y0 = .0128, x0 = -.118;
  // handle of curly birch: barrel shape, oval section
  const hr = s => .0118 + .0036 * sin(PI * pow(s, .8)) + .0012 * (1 - sst(0, .12, s)) - .0008 * sst(.85, 1, s), hp = [[0, 0], [.0085, 0]]; for (let i = 0; i <= 22; i++) hp.push([hr(i / 22), .0025 + .1015 * i / 22]);
  K.add('wood', wood(tf(lathe(hp, 22), x0, y0, 0, 0, 0, -PI / 2, [.84, 1, 1]), C.birch, 'x', { v: .1, f: 30, k: 9, mod: (x, y, z, q) => q.multiplyScalar(.8 + .3 * (.5 + .5 * sin((x + .004 * sin(z * 400 + y * 300)) * 560))) }));
  K.add('metal', fin(tf(cyl(.0126, .0122, .0105, 20), x0 + .109, y0, 0, 0, 0, -PI / 2, [.84, 1, 1]), C.brass, { v: .08 }), fin(tf(cyl(.0105, .0118, .004, 20), x0 + .0005, y0, 0, 0, 0, -PI / 2, [.84, 1, 1]), C.brassD, { v: .08 }));
  // blade: straight back, the edge rises to the point; lies flat
  const xb0 = x0 + .112, bl = .108, rings = []; for (let j = 0; j <= 16; j++) { const u = j / 16, x = xb0 + bl * u, zs = -.0105, ze = .0115 - .022 * pow(sst(.5, 1, u), 1.7), h = ze - zs, t = .0031 * (1 - .75 * sst(.6, 1, u)) * (h > .0004 ? 1 : .1);
    rings.push([[x, y0 + t / 2, zs], [x, y0 + t / 2, zs + h * .42], [x, y0, ze], [x, y0 - t / 2, zs + h * .42], [x, y0 - t / 2, zs]]); }
  K.add('metal', fin(loft(rings), C.steelL, { v: .06, mod: (x, y, z, q) => q.multiplyScalar(z > -.001 ? 1.18 : .86) }));
  // sheath: leather, throat with a rim, seam with stitches, belt loop
  const sx0 = x0 + .056, sl = .182, sr = []; for (let j = 0; j <= 26; j++) { const u = j / 26, x = sx0 + sl * u, e = sqrt(max(1 - pow(sst(.9, 1, u), 2) * .96, 0)), rz = lerp(lerp(.0196, .0152, sst(0, .3, u)), .0062, sst(.3, 1, u)) * e, ry = lerp(lerp(.0128, .0082, sst(0, .34, u)), .0048, sst(.34, 1, u)) * e, zc = .006 * u * u;
    sr.push(circ(1, 18).map(([a, b]) => [x, y0 + b * ry * (b > 0 ? 1.06 : 1), zc + a * rz])); }
  S.add('leather', fin(loft(sr, { caps: 2 }), C.leather, { v: .13, f: 26, mod: (x, y, z, q) => q.multiplyScalar(1 - .22 * sst(sx0 + sl * .7, sx0 + sl, x)) }));
  S.add('paint', fin(tf(new THREE.CircleGeometry(1, 18), sx0 + .004, y0, 0, 0, -PI / 2, 0, [.0196, .0128, 1]), C.soot, { v: 0 }));                                                      // dark inside of the throat
  S.add('leather', fin(loft([0, 1].map(k => circ(1, 18).map(([a, b]) => [sx0 - .001 + k * .011, y0 + b * .0148, a * .0214]))), C.leatherD, { v: .1 }));                       // throat rim
  const seam = []; for (let j = 0; j <= 20; j++) { const u = j / 20 * .9, x = sx0 + .008 + sl * u; seam.push([x, y0 + lerp(lerp(.0128, .0082, sst(0, .34, u)), .0048, sst(.34, 1, u)) * 1.06 + .0004, .006 * u * u]); }
  S.add('leather', fin(tube(seam, .0011, { raw: true, rs: 5 }), C.leatherD, { v: .1 }));
  for (let j = 1; j < 20; j++) S.add('matte', fin(tf(bx(.0042, .0009, .0016), seam[j][0], seam[j][1] + .0009, seam[j][2] + (j % 2 ? .0022 : -.0022), 0, (j % 2 ? 1 : -1) * .5, 0), C.stitch, { v: .05 }));
  S.add('leather', fin(sweep(cr(circ(.017, 12).map(([a, b]) => [sx0 + .012 + a, y0, -.031 + b * .85]), 28, true), () => rrect(.003, .015, .0012, 1), { up: [0, 1, 0], caps: 0 }), C.leatherL, { v: .12, f: 40 }));   // belt loop
  const G = new THREE.Group(), knife = K.done(), sheath = S.done(); G.name = 'puukko'; G.add(knife, sheath);
  const draw = k => { knife.position.x = -clamp(k) * .125; }; draw(drawn);
  return { group: G, knife, sheath, draw };
}

// ── BREAD ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
// cut face: polar grid from the centre to the outline pr = [[a, b], …]; P(a, b) → point in space; face = the direction the cut faces
function cutFace(pr, P, face, nr = 6, k = 9) {
  const n = pr.length, pos = [], uv = [], idx = []; let ca = 0, cb = 0; for (const p of pr) { ca += p[0]; cb += p[1]; } ca /= n; cb /= n;
  const put = (a, b) => { const p = P(a, b); pos.push(p[0], p[1], p[2]); uv.push(a * k, b * k); }; put(ca, cb);
  for (let j = 1; j <= nr; j++) for (let i = 0; i < n; i++) put(lerp(ca, pr[i][0], j / nr), lerp(cb, pr[i][1], j / nr));
  for (let i = 0; i < n; i++) { idx.push(0, 1 + i, 1 + (i + 1) % n); for (let j = 1; j < nr; j++) { const a = 1 + (j - 1) * n + i, b = 1 + (j - 1) * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; let s = 0; for (let i = 0; i < N.count; i++) s += N.getX(i) * face[0] + N.getY(i) * face[1] + N.getZ(i) * face[2];
  if (s < 0) { for (let q = 0; q < idx.length; q += 3) { const t = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
export function bread(ctx, { bites = 0 } = {}) {
  bites = clamp(round(bites), 0, 3); const R = .118, H = .09, ye = H * .30, cx = R * .26;                                    // cut of the loaf: the plane x = cx
  const lump = (x, z) => 1 + .085 * (fbm(x * 16 + 3.1, z * 16 + 7.7, 3) - .5) * 2 + .03 * (fbm(x * 55, z * 55, 2) - .5);
  const yUp = (x, z) => { const r = hypot(x, z); return ye + (H - ye) * pow(max(1 - pow(min(r / R, 1), 2.7), 0), 1 / 2.1) * lump(x, z); }, yLo = r => ye * pow(clamp((r - .84 * R) / (.16 * R)), 1.8);
  const prof = [[0, 0]]; for (let i = 1; i <= 5; i++) prof.push([.84 * R * i / 5, 0]); for (let i = 1; i <= 7; i++) { const r = R * (.84 + .16 * i / 7); prof.push([r, yLo(r)]); }
  for (let i = 1; i <= 22; i++) { const r = R * cos(i / 22 * PI / 2); prof.push([r, ye + (H - ye) * pow(max(1 - pow(r / R, 2.7), 0), 1 / 2.1)]); }
  const crust = organic(lathe(prof, 96), v => { if (v.y > ye + 1e-5) v.y = ye + (v.y - ye) * lump(v.x, v.z); if (v.x > cx) v.x = cx; });
  const crustCol = { v: .14, f: 22, top: { c: C.flour, k: .42, n0: .6, n1: .99 }, mod: (x, y, z, q) => { const cr_ = sst(.60, .66, fbm(x * 30 + 9, z * 30 + 4, 3)) * sst(ye, H * .8, y); q.multiplyScalar(1 - .5 * cr_); } };
  const LO = asm('bread:loaf'); LO.add('matte', fin(crust, C.crust, crustCol));
  const zm = sqrt(R * R - cx * cx) - .0035, face = sheet(46, 9, (u, v) => { const z = (u * 2 - 1) * zm, r = hypot(cx, z), lo = yLo(r) + .003 + .004 * (1 - sst(0, .08, 1 - abs(u * 2 - 1))), hi = yUp(cx, z) - .0035; return [cx + .0006, lerp(lo, max(hi, lo + .001), v), z]; }, 0, [1, 0, 0]);
  LO.add('crumb', fin(puv(face, 2, 1, 9), C.crumb, { v: .1, f: 40, keepUV: true }));
  // cut slice: a thick slice standing on its crust, bitten at the end (+X)
  const PI_ = asm('bread:piece'), w = .152, h = .08, T = .066 * [1, .84, .58, .32][bites], pr = [];
  for (let i = 0; i <= 22; i++) { const a = i / 22 * PI, c = cos(a), s = sin(a); pr.push([w / 2 * Math.sign(c) * pow(abs(c), .72), h * pow(s, .85) * (1 + .05 * (fbm(i * .4, 3.3, 2) - .5))]); }
  for (let i = 1; i <= 5; i++) pr.push([-w / 2 + w * i / 6, 0]);
  const BT = [[-.034, .066, .034], [.014, .074, .033], [.052, .052, .03], [-.004, .04, .026]].slice(0, bites ? 2 + bites - (bites > 2 ? 1 : 0) : 0);
  const dent = (a, b) => { let d = 0; for (const [ba, bb, br] of BT) { const q = br * br - (a - ba) * (a - ba) - (b - bb) * (b - bb); if (q > 0) d = max(d, sqrt(q) * .78); } return min(d, T * .8) + (bites ? .0025 * (fbm(a * 60, b * 60, 2) - .5) : 0); };
  const xe = (a, b) => T - dent(a, b);
  PI_.add('matte', fin(loft([0, .3, .62, .88, 1].map(f => pr.map(([a, b]) => [f * xe(a, b), b, a])), { caps: 0 }), C.crust, { ...crustCol, top: { c: C.flour, k: .4, n0: .6, n1: .98 } }));
  PI_.add('crumb', fin(cutFace(pr, (a, b) => [0, b, a], [-1, 0, 0]), C.crumb, { v: .1, f: 40, keepUV: true }), fin(cutFace(pr, (a, b) => [xe(a, b), b, a], [1, 0, 0], 8), C.crumb, { v: .1, f: 40, keepUV: true, mod: (x, y, z, q) => q.multiplyScalar(1 - .25 * sst(.004, .02, T - x)) }));
  if (bites) { const Rr = rng(bites * 7 + 1); for (let i = 0; i < 5 + bites * 2; i++) PI_.add('crumb', fin(tf(sph(.0022 + .002 * Rr(), 6, 4), T + .012 + .05 * Rr(), .0015, (Rr() - .5) * .12), C.crumb, { v: .2 })); }
  const G = new THREE.Group(), loaf = LO.done(), piece = PI_.done(); G.name = 'bread'; loaf.position.set(-.035, 0, -.03); loaf.rotation.y = -.55; piece.position.set(.10, 0, .075); piece.rotation.y = -1.05; G.add(loaf, piece);
  return { group: G, loaf, piece, bites };
}

// ── MUG ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function cup(ctx, { full = .8 } = {}) {
  const A = asm('cup'), r = .0425, h = .084;
  const prof = [[0, 0], [.037, 0], [.0405, .0025], [.0412, .008], [r, h - .006], [r + .0022, h - .0025], [r + .0024, h], [r + .001, h + .0022], [r - .0016, h + .0012], [r - .0026, h - .004], [.0384, .012], [.035, .0075], [0, .0072]];
  const chip = (x, y, z) => (1 - sst(.004, .02, y)) + .9 * sst(h - .016, h - .003, y) + .5 * sst(.62, .7, fbm(x * 40 + 3, z * 40 + y * 30, 2));
  A.add('enamel', fin(lathe(prof, 40, .005), C.enamel, { v: .07, f: 30, wear: { c: C.soot, k: .95, t: .5, s: .04, f: 70, w: chip }, mod: (x, y, z, q) => { if (y > h - .0035) q.lerp(lin(C.enamelRim), .92); const sp = sst(.69, .72, fbm(x * 260, y * 260 + z * 200, 2)); q.multiplyScalar(1 + .22 * sp); } }));
  A.add('enamel', fin(sweep(cr([[r - .002, h - .014, 0], [r + .02, h - .012, 0], [r + .0285, h - .03, 0], [r + .024, .03, 0], [r + .008, .018, 0], [r - .002, .02, 0]], 22), u => rrect(.0032 + .0012 * sin(u * PI), .015, .0013, 1), { up: [0, 0, 1] }), C.enamel, { v: .07, f: 30, wear: { c: C.soot, k: .8, t: .6, s: .05, f: 90 } }));
  A.add('lens', fin(tf(new THREE.CircleGeometry(r - .003, 28), 0, lerp(.012, h - .006, full), 0, -PI / 2), C.coffee, { v: .05 }));
  const G = A.done(); return { group: G, steam: anchor(G, 'steam', 0, lerp(.012, h - .006, full) + .004, 0) };
}

// ── TIN ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function tin(ctx, { open = 1 } = {}) {
  const A = asm('tin'), r = .043, h = .092, prof = [[0, 0], [r - .003, 0], [r + .0012, .0012], [r + .0012, .0052], [r, .0062]];
  for (let i = 0; i <= 24; i++) { const y = .0062 + (h - .0124) * i / 24, u = (y - .02) / (h - .04); prof.push([r - .0007 * (u > 0 && u < 1 ? .5 - .5 * cos(u * TAU * 5) : 0), y]); }
  prof.push([r + .0012, h - .0052], [r + .0012, h - .0012], [r - .0014, h], [r - .0022, h - .003], [r - .0022, h - .02]);
  A.add('tin', fin(lathe(prof, 40), C.tin, { v: .08, f: 26, wear: { c: C.rust, k: .55, t: .62, f: 50, w: (x, y) => 1 - sst(.004, .03, y) } }));
  A.add('matte', fin(organic(tf(new THREE.PlaneGeometry(2 * r - .004, 2 * r - .004, 22, 22), 0, 0, 0, -PI / 2), v => { const l = max(abs(v.x), abs(v.z)), d = hypot(v.x, v.z) || 1; v.x *= l / d; v.z *= l / d; const e = hypot(v.x, v.z) / r; v.y = h - .019 + .014 * (fbm(v.x * 60, v.z * 60, 3) - .5) * (1 - e * e * e); }), C.meat, { v: .22, f: 110, mod: (x, y, z, q) => q.lerp(lin(C.fat), .85 * sst(.56, .62, fbm(x * 55 + 4, z * 55 + 9, 3))) }));
  // cut lid: jagged edge, concentric beads, bent up on the uncut bridge
  const ang = 1.0 * open + .12, lid = sheet(34, 34, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, l = max(abs(a), abs(b)), d = hypot(a, b) || 1, x = a * l / d, z = b * l / d, th = atan2(z, x);
    const rr = (r - .0034) * (1 + .05 * (abs(((th * 22 / TAU) % 1 + 1) % 1 - .5) * 2 - .5) * sst(.86, 1, l)), dx = (x + 1) * rr, c = dx / (2 * rr), bend = ang * (.5 + .5 * c);
    const rg = .0016 * (sst(.5, .56, l) - sst(.6, .66, l)) + .0012 * (sst(.2, .25, l) - sst(.28, .33, l)) - .0012 * sst(.9, 1, l);
    return [-r + .0034 + dx * cos(bend) - rg * sin(bend), h - .003 + dx * sin(bend) + rg * cos(bend) + .006 * sin(c * PI) * open, z * rr]; }, .0007, [0, 1, 0]);
  A.add('tin', fin(lid, C.tinD, { v: .12, f: 60, mod: (x, y, z, q, ny) => q.multiplyScalar(1 + .25 * sst(.6, .7, fbm(x * 90, y * 90 + z * 60, 2))) }));
  return { group: A.done() };
}

// ── BINOCULARS ─────────────────────────────────────────────────────────────────────────────────────────────────────
export function binoculars(ctx, { strap = true } = {}) {
  const A = asm('binoculars'), yc = .031, wearB = { c: C.brassD, k: .32, t: .66, s: .06, f: 90 };
  for (const s of [-1, 1]) { const zo = s * .058, ze = s * .031;
    A.add('paint', fin(tf(lathe([[.0186, .010], [.0206, .016], [.0224, .050], [.0262, .066]], 22), 0, yc, zo, 0, 0, -PI / 2), C.black, { v: .1, f: 40 }));                                  // objective tube (leatherette)
    A.add('iron', fin(tf(lathe([[.0262, .066], [.0290, .0695], [.0290, .083], [.0266, .0846], [.0246, .081], [.0240, .074]], 22), 0, yc, zo, 0, 0, -PI / 2), C.black, { v: .1, wear: wearB }));   // objective ring
    A.add('lens', fin(tf(new THREE.CircleGeometry(.0242, 20), .0752, yc, zo, 0, PI / 2, 0), C.lens, { v: .0, mod: (x, y, z, q) => q.lerp(lin(C.lensL), .55 * sst(yc - .01, yc + .024, y)) }));
    A.add('paint', fin(tf(box(.052, .054, .062, .014, 3), -.008, yc, s * .045), C.black, { v: .1, f: 40 }));                                                                                  // prism housing
    A.add('iron', fin(tf(box(.040, .003, .048, .0014), -.008, yc + .0275, s * .045), C.black, { v: .1, wear: wearB }), rivets([[-.022, yc + .0295, s * .028], [.006, yc + .0295, s * .062]], .0022, C.brassD));
    A.add('iron', fin(tf(cyl(.0126, .0126, .032, 16), -.049, yc, ze, 0, 0, PI / 2), C.black, { v: .1, wear: wearB }));                                                                        // eyepiece
    A.add('paint', fin(tf(lathe([[.0126, 0], [.0168, .003], [.0178, .013], [.0146, .0155], [.0112, .012]], 18), -.062, yc, ze, 0, 0, PI / 2), C.soot, { v: .08 }));                             // eye cup
    A.add('lens', fin(tf(new THREE.CircleGeometry(.0114, 16), -.0738, yc, ze, 0, -PI / 2, 0), C.lens, { v: 0 }));
    A.add('iron', fin(tf(box(.012, .008, .008, .002), -.02, yc + .012, s * .0775), C.steelD, { v: .1 }), fin(tf(box(.016, .012, .03, .003), -.03, yc + .004, s * .014), C.black, { v: .1, wear: wearB }), fin(tf(box(.016, .012, .03, .003), .01, yc + .004, s * .014), C.black, { v: .1, wear: wearB }));
  }
  A.add('iron', fin(tf(cyl(.0078, .0078, .06, 12), -.01, yc + .004, 0, 0, 0, PI / 2), C.black, { v: .1, wear: wearB }));                                                                      // hinge axle
  const kn = []; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; kn.push([.0118 + (i % 2 ? .0008 : 0), 0]); }
  A.add('iron', fin(tf(loft([-.006, .006].map(x => kn.map(([r], i) => [x, r * cos(i / 20 * TAU), r * sin(i / 20 * TAU)]))), -.01, yc + .004, 0), C.steelD, { v: .1, wear: wearB }));           // focus wheel
  if (strap) A.add('leather', fin(sweep(cr([[-.02, yc + .012, -.082], [-.035, .03, -.105], [-.075, .004, -.13], [-.17, .004, -.135], [-.25, .004, -.07], [-.262, .004, .02], [-.21, .004, .105], [-.12, .004, .12], [-.07, .004, .128], [-.035, .03, .105], [-.02, yc + .012, .082]], 60), () => rrect(.013, .003, .0012, 1), { up: [0, 1, 0] }), C.leather, { v: .15, f: 30 }));
  const G = A.done(); return { group: G, lensL: anchor(G, 'lensL', .076, yc, -.058), lensR: anchor(G, 'lensR', .076, yc, .058) };
}

// ── RIFLE SCOPE ON A BOARD ──────────────────────────────────────────────────────────────────────────────────────
export function looseScope(ctx, { board = true } = {}) {
  const A = asm('scope'), yb = board ? .019 : 0, yc = yb + .008 + .024 + .0135, LX = (prof, n = 24) => tf(lathe(prof, n), 0, yc, 0, 0, 0, -PI / 2);
  A.add('iron', fin(LX([[.0165, -.137], [.0200, -.134], [.0205, -.118], [.0190, -.100], [.0135, -.086], [.0132, .066], [.0150, .082], [.0182, .096], [.0186, .134], [.0170, .137], [.0156, .131]]), C.black, { v: .08, f: 30, wear: { c: C.steelD, k: .5, t: .62, s: .08, f: 60 } }));
  A.add('metal', fin(LX([[.0164, -.1376], [.0204, -.1346], [.0210, -.1195], [.0196, -.117]]), C.brass, { v: .08 }), fin(LX([[.0186, .117], [.0191, .1185], [.0191, .1346], [.0173, .1378], [.0157, .1325]]), C.brass, { v: .08 }), fin(LX([[.0195, -.104], [.0207, -.1025], [.0207, -.097], [.0193, -.0955]]), C.brassD, { v: .08 }));
  A.add('lens', fin(tf(new THREE.CircleGeometry(.0158, 20), .1318, yc, 0, 0, PI / 2, 0), C.lens, { v: 0, mod: (x, y, z, q) => q.lerp(lin(C.lensL), .6 * sst(yc - .006, yc + .016, y)) }), fin(tf(new THREE.CircleGeometry(.0166, 20), -.1372, yc, 0, 0, -PI / 2, 0), C.lens, { v: 0 }));
  A.add('iron', fin(tf(box(.032, .031, .032, .007, 3), -.012, yc, 0), C.black, { v: .08 }));                                                                // turret saddle
  for (const [px, py, pz, rx] of [[-.012, yc + .0225, 0, 0], [-.012, yc, .0225, PI / 2]]) A.add('metal', fin(tf(cyl(.0112, .0112, .015, 18), px, py, pz, rx), C.brassD, { v: .08 }), fin(tf(cyl(.0124, .0124, .0045, 18), px + 0, py + (rx ? 0 : .0085), pz + (rx ? .0085 : 0), rx), C.brass, { v: .08 }));
  for (const xr of [-.062, .041]) { A.add('iron', fin(tf(cyl(.0158, .0158, .0135, 20), xr, yc, 0, 0, 0, PI / 2), C.steelD, { v: .1 }), fin(tf(box(.0135, .0065, .013, .002), xr, yc + .018, 0), C.steelD, { v: .1 }), fin(tf(box(.0145, .0275, .022, .0035), xr, yb + .008 + .01375, 0), C.steelD, { v: .1 }));
    A.add('metal', fin(tf(cyl(.0036, .0036, .009, 10), xr, yc + .0245, 0), C.brass, { v: .05 }), fin(tf(cyl(.0034, .0034, .008, 10), xr, yb + .02, .013, PI / 2), C.brass, { v: .05 })); }
  A.add('iron', fin(tf(box(.152, .008, .027, .0022), -.011, yb + .004, 0), C.steelD, { v: .1, wear: { c: C.steelL, k: .4, f: 50 } }));                          // mount rail
  if (board) { A.add('wood', tf(wood(box(.335, .018, .060, .0035), C.plank, 'x', { seed: 3 }), -.004, .0095, -.0305, 0, .012, 0), tf(wood(box(.325, .018, .059, .0035), C.plankD, 'x', { seed: 8 }), .006, .0095, .0302, 0, -.008, 0)); }
  const G = A.done(); return { group: G, lens: anchor(G, 'lens', .133, yc, 0) };
}

// ── ROUNDS ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const cartridgeGeo = (k = 1) => fin(lathe([[0, 0], [.0064, 0], [.0072, .0006], [.0072, .0014], [.0061, .0019], [.0061, .0028], [.0063, .0034], [.0059, .040], [.0044, .0448], [.0043, .0535], [.00395, .0537], [.00395, .061], [.0035, .0668], [.0027, .0722], [.0016, .0758], [.0006, .0772], [0, .0774]].map(p => [p[0] * k, p[1] * k]), 14),
  C.brass, { v: .05, f: 60, mod: (x, y, z, q) => { if (y > .0536 * k) q.set(C.copper); else if (y < .003 * k) q.multiplyScalar(.82); } });
export function cartridges(ctx, { n = 5, snow = true, seed = 1, gap = .0215 } = {}) {
  const A = asm('cartridges'), R = rng(seed * 17 + 3), tops = [];
  for (let i = 0; i < n; i++) { const M = M4((i - (n - 1) / 2) * gap + (R() - .5) * .003, snow ? -.006 : 0, (R() - .5) * .004, (R() - .5) * .07, R() * 6, (R() - .5) * .07); A.add('metal', cartridgeGeo().applyMatrix4(M)); tops.push(V3(0, .0774, 0).applyMatrix4(M)); }
  const G = A.done(); if (snow) { const m = snowMound(ctx, .04, .009, seed, (n * gap + .05) / .08); m.position.y = -.001; G.add(m); }
  return { group: G, tops };
}

// ── TALLY BOARD ────────────────────────────────────────────────────────────────────────────────────────────────────
export function tally(ctx, { n = 23, max: cap, upright = false, seed = 1 } = {}) {
  const N = max(cap ?? n, n, 5), Gp = ceil(N / 5), cw = .082, ch = .105, cols = max(3, ceil(sqrt(1.65 * Gp * ch / cw))), rows = ceil(Gp / cols), W = cols * cw + .07, H = rows * ch + .06, th = .024;
  const nP = max(2, round(H / .15)), R = rng(seed * 29 + 1), pl = []; for (let i = 0; i < nP; i++) pl.push({ z0: -H / 2 + H * i / nP, z1: -H / 2 + H * (i + 1) / nP, xa: -W / 2 + (R() - .5) * .03, xb: W / 2 + (R() - .5) * .03 });
  const ppm = min(1500, 1024 / W), cv = document.createElement('canvas'), bs = document.createElement('canvas'); cv.width = bs.width = round(W * ppm); cv.height = bs.height = round(H * ppm);
  const X = x => (x + W / 2) * ppm, Y = z => (z + H / 2) * ppm, tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  { const g = bs.getContext('2d'), Rg = rng(seed * 7 + 5); g.fillStyle = '#8a6f52'; g.fillRect(0, 0, bs.width, bs.height);
    for (const p of pl) { const y0 = Y(p.z0), y1 = Y(p.z1), sh = Rg() * .12 - .06; g.fillStyle = sh > 0 ? `rgba(255,236,200,${sh})` : `rgba(30,18,8,${-sh})`; g.fillRect(0, y0, bs.width, y1 - y0);
      for (let i = 0; i < 46; i++) { const y = lerp(y0, y1, Rg()), ph = Rg() * TAU, am = 1 + 4 * Rg(); g.strokeStyle = Rg() < .7 ? `rgba(48,30,16,${.06 + .2 * Rg()})` : `rgba(240,220,190,${.05 + .12 * Rg()})`; g.lineWidth = .8 + 2.2 * Rg(); g.beginPath();
        for (let x = 0; x <= bs.width; x += 16) { const yy = y + am * sin(x / bs.width * 5 + ph); if (!x) g.moveTo(x, yy); else g.lineTo(x, yy); } g.stroke(); }
      g.fillStyle = 'rgba(20,12,6,.55)'; g.fillRect(0, y1 - 1.5, bs.width, 3); }
    const vg = g.createLinearGradient(0, 0, bs.width, 0); vg.addColorStop(0, 'rgba(25,15,8,.35)'); vg.addColorStop(.06, 'rgba(25,15,8,0)'); vg.addColorStop(.94, 'rgba(25,15,8,0)'); vg.addColorStop(1, 'rgba(25,15,8,.35)'); g.fillStyle = vg; g.fillRect(0, 0, bs.width, bs.height); }
  let cur = -1;
  const set = k => { k = clamp(round(k), 0, N); if (k === cur) return; cur = k; const g = cv.getContext('2d'); g.drawImage(bs, 0, 0); g.lineCap = 'round';
    for (let i = 0; i < k; i++) { const gi = floor(i / 5), j = i % 5, c = gi % cols, r = floor(gi / cols), Rm = rng(seed * 1000 + i * 37 + 11), ox = -W / 2 + .035 + c * cw, oz = -H / 2 + .03 + r * ch; let a, b;
      if (j < 4) { const x = ox + .009 + j * .0135 + (Rm() - .5) * .004; a = [x + (Rm() - .5) * .006, oz + .012 + Rm() * .008]; b = [x + (Rm() - .5) * .006, oz + .084 + (Rm() - .5) * .01]; }
      else { a = [ox + .0 + Rm() * .004, oz + .068 + (Rm() - .5) * .01]; b = [ox + .062 + Rm() * .004, oz + .03 + (Rm() - .5) * .01]; }
      const mx = (a[0] + b[0]) / 2 + (Rm() - .5) * .004, mz = (a[1] + b[1]) / 2;
      for (const [col, lw, dx] of [['rgba(255,232,196,.30)', .0052, .0014], ['#24170e', .0056, 0], ['rgba(0,0,0,.35)', .002, -.0004]]) { g.strokeStyle = col; g.lineWidth = lw * ppm; g.beginPath(); g.moveTo(X(a[0] + dx), Y(a[1] + dx)); g.quadraticCurveTo(X(mx + dx), Y(mz + dx), X(b[0] + dx), Y(b[1] + dx)); g.stroke(); } }
    tex.needsUpdate = true; };
  set(n);
  const A = asm('tally'), inner = new THREE.Group(), fm = new THREE.MeshStandardMaterial({ map: tex, roughness: .88 }), faces = [];
  pl.forEach((p, i) => { A.add('wood', tf(wood(box(p.xb - p.xa, th, p.z1 - p.z0 - .003, .005), C.plank, 'x', { seed: seed + i * 5 }), (p.xa + p.xb) / 2, th / 2, (p.z0 + p.z1) / 2));
    const f = new THREE.PlaneGeometry(p.xb - p.xa - .008, p.z1 - p.z0 - .011); f.rotateX(-PI / 2); f.translate((p.xa + p.xb) / 2, th + .0004, (p.z0 + p.z1) / 2); const q = f.attributes.position, uv = f.attributes.uv; for (let k = 0; k < q.count; k++) uv.setXY(k, clamp((q.getX(k) + W / 2) / W), 1 - (q.getZ(k) + H / 2) / H); faces.push(f); });
  for (const x of [-W * .3, W * .3]) A.add('wood', tf(wood(box(.05, .016, H * .9, .004), C.plankD, 'z', { seed: seed + 40 }), x, -.008, 0));                    // cross battens underneath
  A.done({ into: inner }); const fmesh = new THREE.Mesh(mergeGeometries(faces, false), fm); fmesh.receiveShadow = true; fmesh.name = 'tally:face'; inner.add(fmesh);
  const G = new THREE.Group(); G.name = 'tally'; G.add(inner); if (upright) { inner.rotation.x = PI / 2 - .16; inner.position.set(0, H / 2 * cos(.16) + .02, -.01); } else inner.position.y = .016;
  return { group: G, set, w: W, h: H, count: () => cur };
}

// ── HAY FORK ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function pitchfork(ctx, { hay = 0, seed = 1 } = {}) {
  const A = asm('pitchfork'), Lh = 1.32, y1 = Lh + .105, steel = { v: .1, f: 20, mod: (x, y, z, q) => q.multiplyScalar(1 + .9 * sst(y1 + .1, y1 + .31, y)), wear: { c: C.rust, k: .35, f: 40 } };
  A.add('wood', wood(tube([[0, 0, 0], [.006, .45, .004], [-.004, .9, -.003], [0, Lh, 0]], u => .0178 - .002 * u + .0016 * (1 - sst(0, .05, u)), { n: 18, rs: 10 }), C.ash, 'y', { seed, v: .13, f: 5 }));
  A.add('iron', fin(tf(lathe([[.0190, 0], [.0196, .012], [.0170, .085], [.0115, .12], [.0085, .14]], 14), 0, Lh - .05, 0), C.steelD, steel), rivets([[0, Lh - .02, .0192], [0, Lh - .02, -.0192]], .004, C.steelL));
  const tr = u => .0070 * (1 - .8 * pow(u, 2.4));
  for (const x of [-.088, .088]) A.add('iron', fin(tube([[x * .1, y1 - .016, 0], [x * .78, y1 - .004, .003], [x * 1.0, y1 + .04, .012], [x * 1.03, y1 + .17, .032], [x, y1 + .31, .022]], tr, { n: 24, rs: 7 }), C.steelD, steel));
  A.add('iron', fin(tube([[0, y1 - .02, 0], [0, y1 + .05, .012], [0, y1 + .18, .032], [0, y1 + .32, .022]], tr, { n: 18, rs: 7 }), C.steelD, steel));
  if (hay > 0) { const k = clamp(hay), R = rng(seed * 91 + 7), cy = y1 + .19, cz = .04, ex = .2 * k, ey = .115 * k, ez = .165 * k, on = (a, b, q = 1) => [ex * q * cos(a) * cos(b), cy + ey * q * sin(b), cz + ez * q * sin(a) * cos(b)], hc = () => [C.hay, C.hay, C.hayD, C.straw, C.straw][floor(R() * 5)];
    A.add('matte', fin(tf(organic(new THREE.IcosahedronGeometry(1, 3), v => { const q = .86 + .3 * (fbm(v.x * 2.1 + seed, v.y * 2.1 + v.z * 1.7, 3) - .5); v.set(v.x * ex * q, v.y * ey * q, v.z * ez * q); }), 0, cy, cz), '#5f5238', { v: .25, f: 40 }));               // dark core of the tuft
    for (let i = 0; i < 520 * k; i++) { const a0 = R() * TAU, b0 = Math.asin(R() * 1.96 - .96), da = (R() - .5) * 1.9, db = (R() - .5) * 1.3;                                                     // straws wrapped over the surface
      A.add('matte', fin(tube([on(a0, b0, .93 + .1 * R()), on(a0 + da / 2, b0 + db / 2, 1.03 + .1 * R()), on(a0 + da, b0 + db, .95 + .14 * R())], .0024 + .0014 * R(), { n: 5, rs: 3 }), hc(), { v: .16, f: 20 })); }
    for (let i = 0; i < 150 * k; i++) { const a0 = R() * TAU, b0 = (R() - .5) * 2.4, p0 = on(a0, b0, .9), p1 = on(a0 + (R() - .5) * .5, b0 + (R() - .5) * .4, 1.25 + .3 * R()), len = (.08 + .2 * R()) * (.5 + .5 * k), d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], dl = hypot(...d) || 1;   // loose ends
      A.add('matte', fin(tube([p0, p1, [p1[0] + d[0] / dl * len + (R() - .5) * .03, p1[1] + d[1] / dl * len - .5 * len * R(), p1[2] + d[2] / dl * len + (R() - .5) * .03]], .002 + .0012 * R(), { n: 4, rs: 3 }), hc(), { v: .16, f: 20 })); } }
  const G = A.done(); return { group: G, grip: anchor(G, 'grip', 0, .8, 0), head: anchor(G, 'head', 0, y1 + .2, .03) };
}

// ── MILK CAN ─────────────────────────────────────────────────────────────────────────────────────────────────────
export function milkCan(ctx, { seed = 1 } = {}) {
  const A = asm('milkCan'), tinO = { v: .1, f: 12, wear: { c: C.rust, k: .6, t: .6, s: .1, f: 28, w: (x, y) => 1 - sst(.01, .09, y) }, mod: (x, y, z, q) => q.multiplyScalar(1 - .1 * sst(.55, .62, fbm(x * 30 + 2, y * 30 + z * 22, 2))) };
  const body = organic(lathe([[0, 0], [.106, 0], [.115, .004], [.116, .02], [.112, .026], [.112, .06], [.1145, .064], [.1145, .076], [.112, .08], [.112, .245], [.1145, .249], [.1145, .261], [.112, .265], [.110, .285], [.103, .308], [.090, .328], [.078, .340], [.074, .348], [.074, .386], [.083, .393], [.084, .399], [.078, .402], [.070, .398]], 40, .02),
    (v, nn) => .0035 * (fbm(v.x * 9 + seed * 3, v.y * 9 + v.z * 7, 2) - .5) * sst(.03, .08, v.y) * (1 - sst(.3, .36, v.y)));
  A.add('tin', fin(body, C.tin, tinO));
  A.add('tin', fin(lathe([[.080, .398], [.0885, .403], [.0895, .414], [.086, .422], [.07, .429], [.03, .4335], [0, .434]], 36), C.tin, { v: .1, f: 20 }));                    // lid
  A.add('tin', fin(tube([[-.034, .431, 0], [-.03, .452, 0], [0, .461, 0], [.03, .452, 0], [.034, .431, 0]], .0045, { n: 14, rs: 7 }), C.tinD, { v: .1 }));                     // lid handle
  for (const s of [-1, 1]) A.add('tin', fin(tf(box(.012, .034, .03, .003), s * .092, .326, 0, 0, 0, -s * .5), C.tinD, { v: .1 }), rivets([[s * .0975, .33, .008], [s * .0975, .33, -.008]], .003, C.steelL));
  A.add('iron', fin(tube([[-.098, .332, .012], [-.108, .27, .085], [-.062, .205, .128], [-.045, .19, .134], [.045, .19, .134], [.062, .205, .128], [.108, .27, .085], [.098, .332, .012]], .0034, { n: 40, rs: 6 }), C.steelD, { v: .1 }));   // wire bail
  A.add('wood', tf(wood(cyl(.0125, .0125, .092, 12), C.wood, 'y', { seed: 4, k: 5 }), 0, .19, .134, 0, 0, PI / 2));
  return { group: A.done() };
}

// ── KEROSENE LANTERN ──────────────────────────────────────────────────────────────────────────────────────────────────
export function lantern(ctx, { I = .9, shadow = false, lit = 1 } = {}) {
  const A = asm('lantern'), G = new THREE.Group(), mo = { v: .12, f: 30, wear: { c: C.rust, k: .5, t: .58, s: .1, f: 45 } }; G.name = 'lantern';
  A.add('tin', fin(lathe([[0, 0], [.056, 0], [.064, .004], [.0665, .018], [.064, .034], [.050, .046], [.030, .051], [.027, .052]], 28), C.tinD, mo));                               // fount
  A.add('tin', fin(tf(cyl(.0095, .0095, .009, 12), .04, .051, .012), C.brassD, { v: .1 }), fin(tf(lathe([[.027, 0], [.0285, .003], [.0285, .02], [.026, .024], [.0245, .026]], 20), 0, .051, 0), C.brassD, { v: .1, mod: (x, y, z, q) => q.multiplyScalar(abs(sin(atan2(z, x) * 9)) > .55 ? 1 : .45) }));   // filler cap, burner with holes
  A.add('iron', fin(tube([[.027, .064, 0], [.047, .064, 0]], .0022, { n: 2, rs: 6 }), C.steelD, { v: .1 }), fin(tf(cyl(.008, .008, .003, 12), .048, .064, 0, 0, 0, PI / 2), C.brassD, { v: .1 }));   // wick wheel
  A.add('tin', fin(lathe([[.0245, .188], [.0300, .196], [.0305, .214], [.0225, .224], [.0345, .2315], [.0335, .2365], [.014, .249], [.006, .2525], [0, .253]], 24), C.tinD, mo));     // chimney with a hood
  A.add('iron', fin(tf(torus(.0115, .0022, 6, 18), 0, .262, 0), C.steelD, { v: .1 }));
  for (const s of [-1, 1]) { A.add('tin', fin(tube([[s * .050, .040, 0], [s * .064, .07, 0], [s * .0665, .15, 0], [s * .057, .198, 0], [s * .029, .213, 0]], .0062, { n: 22, rs: 8 }), C.tinD, mo));   // side tubes
    A.add('iron', fin(tube(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * TAU; return [.0445 * cos(a), .133 + .045 * sin(a) * s * .82, .0445 * sin(a) * .98]; }), .0014, { raw: true, rs: 5, caps: 0 }), C.steelD, { v: .1 })); }   // crossed guard wires around the globe
  A.add('iron', fin(tube([[-.0665, .19, 0], [-.075, .27, .004], [-.045, .345, .008], [0, .368, .01], [.045, .345, .008], [.075, .27, .004], [.0665, .19, 0]], .002, { n: 36, rs: 6 }), C.steelD, { v: .1 }));   // bail
  A.done({ into: G });
  const gm = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: C.glass, roughness: .12, metalness: 0, opacity: .2, depthWrite: false })), glass = new THREE.Mesh(lathe([[.0245, .0765], [.0345, .094], [.0425, .122], [.0415, .15], [.032, .176], [.0245, .188]], 28), gm); glass.name = 'lantern:glass'; glass.renderOrder = 2; G.add(glass);
  const flame = new THREE.Mesh(lathe([[0, 0], [.0052, .004], [.0068, .011], [.0045, .022], [.0015, .031], [0, .034]], 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6.0, 2.4) })); flame.position.y = .078; flame.name = 'lantern:flame'; G.add(flame);
  const light = new THREE.PointLight(new THREE.Color(1, .64, .33), I, 0, 2); light.position.set(0, .125, 0); G.add(light);
  if (shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.004; light.shadow.normalBias = .02; light.shadow.camera.near = .05; light.shadow.camera.far = 12; light.shadow.radius = 4; }
  const hl = halo(.3, .3); hl.position.set(0, .12, 0); G.add(hl);
  const set = (k, fl = 1) => { light.intensity = I * k * fl; flame.visible = k > .02; flame.scale.set(1, .6 + .4 * min(k, 1.2) * fl, 1); hl.material.opacity = .3 * min(k, 1.3) * fl; gm.emissive.setRGB(.5 * k * fl, .26 * k * fl, .08 * k * fl); };
  set(lit);
  return { group: G, light, flame, glass, halo: hl, set, update(t, k = lit) { set(k, 1 + .05 * sin(t * 13.1) + .035 * sin(t * 29.3 + 1.7) + .03 * sin(t * 7.3 + .5)); } };
}

// ── MITTENS ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const suv = (g, ku, kv) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ku, uv.getY(i) * kv); return g; };
function mittenParts(s, seed) {
  const B = asm(), Lm = .176, band = (x, y, z, q) => { if ((x > -.014 && x < -.005) || (x > -.031 && x < -.025)) q.lerp(lin(C.woolBand), .8); }, ko = { v: .06, f: 40, seed, mod: band, keepUV: true };
  const se = (w, h, n = 26) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = cos(a), d = sin(a); return [w * Math.sign(c) * pow(abs(c), .8), h * (d > 0 ? 1 : .72) * Math.sign(d) * pow(abs(d), .9)]; });
  const hand = []; for (let j = 0; j <= 22; j++) { const u = j / 22, e = u < .6 ? 1 : sqrt(max(1 - pow((u - .6) / .4, 2), 0)), w = (.046 + .008 * sst(0, .35, u)) * max(pow(e, .85), .02), h = (.0165 + .003 * sst(0, .3, u)) * max(pow(e, .6), .03); hand.push(se(w, h).map(([a, b]) => [Lm * u, .0135 + b, a])); }
  B.add('knit', fin(suv(loft(hand), 12, 13), C.wool, ko));
  const th = []; for (let j = 0; j <= 12; j++) { const u = j / 12, e = u < .5 ? 1 : sqrt(max(1 - pow((u - .5) / .5, 2), 0)), r = .0165 * max(pow(e, .8), .03), d = [cos(.8), sin(.8) * s], c = [.042 + d[0] * .072 * u, s * (.03 + abs(d[1]) * .072 * u)];
    th.push(circ(1, 14).map(([a, b]) => [c[0] - d[1] * a * r, .0125 + b * r * .72, c[1] + d[0] * a * r])); }
  B.add('knit', fin(suv(loft(th), 5, 5), C.wool, ko));
  const cuff = []; for (let j = 0; j <= 8; j++) { const u = j / 8, x = -.078 + .084 * u, fl = 1 + .08 * (1 - sst(0, .25, u)); cuff.push(Array.from({ length: 64 }, (_, i) => { const a = i / 64 * TAU, k = fl * (1 + .055 * cos(a * 16)); return [x, .0135 + sin(a) * .0152 * k * (sin(a) > 0 ? 1 : .8), cos(a) * .042 * k]; })); }
  B.add('knit', fin(suv(loft(cuff), 8, 5), C.wool, { ...ko, mod: (x, y, z, q) => { band(x, y, z, q); q.multiplyScalar(x < -.0775 ? .55 : 1 - .12 * (.5 + .5 * cos(atan2(y - .0135, z) * 16))); } }));
  return B;
}
export function mittens(ctx, { seed = 1 } = {}) {
  const A = asm('mittens'); A.put(mittenParts(1, seed), M4(-.045, 0, -.062, 0, .22, 0)); A.put(mittenParts(-1, seed + 4), M4(-.03, 0, .06, 0, -.3, 0));
  return { group: A.done() };
}

// ── CRATE (shared: map table, shell crate, sled load) ────────────────────────────────────────────────────────
// crate(w, h, d, o) → assembly (asm). Origin = centre of the bottom. o.lid: 0 closed … 1 open (lid hinged at the back, −Z); o.col = paint colour; o.hollow = no dark core (open crate)
export function crate(w, h, d, { col = C.olive, lid = 0, planks = 3, rope = true, latch = true, seed = 1, mark = true, hollow = lid > 0, wearK = .7 } = {}) {
  const B = asm(), R = rng(seed * 53 + 1), t = .018, gp = .0035, lt = .02, bh = h - lt, ph = bh / planks;
  const plank = (sx, sy, zParam, ax, x, y, z, c = col) => { const m = .86 + .26 * R(); return tf(wood(box(sx, sy, zParam, .0045), c, ax, { seed: seed * 7 + R() * 50, v: .1, f: 5, wear: { c: C.plank, k: wearK, t: .58, s: .1, f: 11 }, mod: (px, py, pz, q) => q.multiplyScalar(m) }), x, y, z); };
  for (let i = 0; i < planks; i++) { const y = ph * (i + .5); for (const s of [-1, 1]) B.add('wood', plank(w, ph - gp, t, 'x', 0, y, s * (d / 2 - t / 2)), plank(t, ph - gp, d - 2 * t - .002, 'z', s * (w / 2 - t / 2), y, 0)); }
  B.add('wood', plank(w - .012, t, d - .012, 'x', 0, t / 2 + .001, 0));
  if (!hollow) B.add('paint', fin(tf(bx(w - 2 * t - .004, bh - .006, d - 2 * t - .004), 0, bh / 2, 0), C.soot, { v: 0 }));
  for (const s of [-1, 1]) { B.add('wood', plank(.024, .055, d * .72, 'z', s * (w / 2 + .012), bh * .64, 0));                                           // batten with a rope handle
    if (rope) B.add('matte', fin(tube([[s * (w / 2 + .013), bh * .60, -d * .22], [s * (w / 2 + .03), bh * .44, -d * .14], [s * (w / 2 + .046), bh * .36, 0], [s * (w / 2 + .03), bh * .44, d * .14], [s * (w / 2 + .013), bh * .60, d * .22]], .0075, { n: 18, rs: 7 }), '#a8946e', { v: .16, f: 90 })); }
  const L_ = asm(), lw = (d + .012) / 2;
  for (let i = 0; i < 2; i++) L_.add('wood', plank(w + .012, lt, lw - gp, 'x', 0, lt / 2, lw * (i + .5)));
  for (const s of [-1, 1]) L_.add('wood', plank(.05, .014, d * .9, 'z', s * w * .3, lt + .007, d / 2));
  if (mark) { L_.add('paint', fin(tf(bx(w * .2, .0012, .016), -w * .14, lt + .0006, d * .78), C.stencil, { v: .12, f: 60 }), fin(tf(bx(w * .11, .0012, .016), w * .07, lt + .0006, d * .78), C.stencil, { v: .12, f: 60 }));
    B.add('paint', fin(tf(bx(w * .16, .016, .0012), -w * .2, bh * .5, d / 2 + .0006), C.stencil, { v: .12, f: 60 }), fin(tf(torus(.016, .003, 4, 16), w * .02, bh * .5, d / 2 + .0002), C.stencil, { v: .1 })); }
  if (latch) for (const s of [-1, 1]) { L_.add('iron', fin(tf(box(.032, .05, .005, .0015), s * w * .3, lt - .02, d + .009), C.steelD, { v: .1, wear: { c: C.rust, k: .5, f: 50 } }));
    B.add('iron', fin(tf(box(.036, .03, .006, .0015), s * w * .3, bh - .03, d / 2 + .003), C.steelD, { v: .1, wear: { c: C.rust, k: .5, f: 50 } }), fin(tf(torus(.008, .0022, 5, 12), s * w * .3, bh - .034, d / 2 + .008), C.steelL, { v: .1 }));
    B.add('iron', fin(tf(box(.04, .05, .005, .0015), s * w * .3, bh - .012, -d / 2 - .0025), C.steelD, { v: .1, wear: { c: C.rust, k: .5, f: 50 } }), fin(tf(cyl(.006, .006, .044, 8), s * w * .3, bh + .002, -d / 2 - .006, 0, 0, PI / 2), C.steelD, { v: .1 })); }
  B.put(L_, M4(0, bh, -d / 2 - .006, -clamp(lid) * 1.95, 0, 0));
  return B;
}

// ── TABLE OF AMMUNITION CRATES WITH A MAP ─────────────────────────────────────────────────────────────────────────────────────
const mapTex = lazy(() => canvasTex(1024, 736, (g, w, h) => { const R = rng(41); g.fillStyle = '#d9c9a0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < .5 ? '120,95,60' : '255,246,220'},${.03 + .05 * R()})`; g.beginPath(); g.arc(R() * w, R() * h, 4 + 30 * R() * R(), 0, TAU); g.fill(); }
  const blob = (cx, cy, r, k, col, fill, lw = 2) => { g.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, rr = r * (1 + k * (fbm(cos(a) * 1.3 + cx * .01, sin(a) * 1.3 + cy * .01, 3) - .5) * 2), x = cx + cos(a) * rr * 1.3, y = cy + sin(a) * rr; if (!i) g.moveTo(x, y); else g.lineTo(x, y); } g.closePath(); if (fill) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = col; g.lineWidth = lw; g.stroke(); } };
  for (const [x, y, r] of [[260, 250, 150], [760, 470, 170], [560, 140, 90]]) { blob(x, y, r * 1.25, .3, 'rgba(120,150,90,.22)', true); for (let k = 5; k > 0; k--) blob(x, y, r * k / 5, .28, 'rgba(128,92,54,.55)', false, 1.6); }   // forest and contour lines
  blob(170, 560, 80, .35, 'rgba(120,160,190,.75)', true); blob(170, 560, 80, .35, 'rgba(60,90,130,.8)', false, 2); blob(900, 170, 60, .3, 'rgba(120,160,190,.75)', true); blob(900, 170, 60, .3, 'rgba(60,90,130,.8)', false, 2);
  g.strokeStyle = 'rgba(70,110,160,.9)'; g.lineWidth = 5; g.beginPath(); g.moveTo(220, 520); g.bezierCurveTo(380, 420, 470, 600, 620, 380); g.bezierCurveTo(700, 260, 800, 280, 870, 200); g.stroke();                               // stream
  g.strokeStyle = 'rgba(40,30,22,.85)'; g.lineWidth = 6; g.beginPath(); g.moveTo(-10, 330); g.bezierCurveTo(260, 420, 520, 250, 1034, 560); g.stroke(); g.strokeStyle = '#d9c9a0'; g.lineWidth = 2.4; g.setLineDash([16, 10]); g.stroke(); g.setLineDash([]);   // road
  g.strokeStyle = 'rgba(40,30,22,.6)'; g.lineWidth = 2; g.setLineDash([8, 7]); g.beginPath(); g.moveTo(420, -10); g.bezierCurveTo(470, 240, 300, 520, 380, 750); g.stroke(); g.setLineDash([]);
  const arrow = (x0, y0, x1, y1, col) => { g.strokeStyle = g.fillStyle = col; g.lineWidth = 7; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * .2, (y0 + y1) / 2 - (x1 - x0) * .2, x1, y1); g.stroke();
    const a = atan2(y1 - (y0 + y1) / 2 + (x1 - x0) * .2, x1 - (x0 + x1) / 2 - (y1 - y0) * .2); g.beginPath(); g.moveTo(x1 + 22 * cos(a), y1 + 22 * sin(a)); g.lineTo(x1 + 16 * cos(a + 2.2), y1 + 16 * sin(a + 2.2)); g.lineTo(x1 + 16 * cos(a - 2.2), y1 + 16 * sin(a - 2.2)); g.fill(); };
  arrow(860, 600, 640, 520, 'rgba(170,40,36,.85)'); arrow(900, 380, 700, 330, 'rgba(170,40,36,.85)'); arrow(240, 130, 420, 210, 'rgba(40,70,140,.85)');
  g.strokeStyle = 'rgba(170,40,36,.85)'; g.lineWidth = 5; g.setLineDash([14, 9]); g.beginPath(); g.moveTo(600, 40); g.bezierCurveTo(540, 260, 680, 430, 590, 700); g.stroke();
  g.strokeStyle = 'rgba(40,70,140,.85)'; g.beginPath(); g.moveTo(520, 40); g.bezierCurveTo(450, 250, 590, 430, 500, 700); g.stroke(); g.setLineDash([]);
  for (const [x, y] of [[470, 300], [330, 420], [520, 520]]) { g.strokeStyle = 'rgba(40,70,140,.9)'; g.lineWidth = 3; g.strokeRect(x - 16, y - 10, 32, 20); g.beginPath(); g.moveTo(x - 16, y - 10); g.lineTo(x + 16, y + 10); g.moveTo(x + 16, y - 10); g.lineTo(x - 16, y + 10); g.stroke(); }
  for (const [x, y] of [[700, 420], [790, 560], [820, 300]]) { g.strokeStyle = 'rgba(170,40,36,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 9, y - 9); g.lineTo(x + 9, y + 9); g.moveTo(x + 9, y - 9); g.lineTo(x - 9, y + 9); g.stroke(); }
  g.strokeStyle = 'rgba(70,55,35,.18)'; g.lineWidth = 1; for (let x = 0; x < w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (const f of [1 / 3, 2 / 3]) { const gr = g.createLinearGradient(w * f - 10, 0, w * f + 10, 0); gr.addColorStop(0, 'rgba(60,45,25,0)'); gr.addColorStop(.5, 'rgba(60,45,25,.28)'); gr.addColorStop(.55, 'rgba(255,250,235,.35)'); gr.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = gr; g.fillRect(w * f - 10, 0, 20, h); }
  const gr = g.createLinearGradient(0, h / 2 - 10, 0, h / 2 + 10); gr.addColorStop(0, 'rgba(60,45,25,0)'); gr.addColorStop(.5, 'rgba(60,45,25,.28)'); gr.addColorStop(.55, 'rgba(255,250,235,.35)'); gr.addColorStop(1, 'rgba(255,250,235,0)'); g.fillStyle = gr; g.fillRect(0, h / 2 - 10, w, 20);
  g.strokeStyle = 'rgba(70,50,30,.5)'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); }));
export function mapTable(ctx, { seed = 1 } = {}) {
  const A = asm('mapTable'), G = new THREE.Group(), ty = .34 + .30; G.name = 'mapTable';
  A.put(crate(.92, .34, .52, { seed }), M4(0, 0, 0, 0, .04, 0)); A.put(crate(.86, .30, .48, { seed: seed + 3, col: C.oliveL, mark: false }), M4(.012, .34, .006, 0, -.07, 0));
  A.add('wood', tf(wood(cyl(.0036, .0036, .15, 6), '#a8843c', 'y', { seed: 2, k: 8 }), .26, ty + .0055, .13, 0, .5, PI / 2), tf(wood(cyl(.0004, .0036, .012, 6), C.woodL, 'y', { seed: 2 }), .26 - .081 * cos(.5), ty + .0055, .13 + .081 * sin(.5), 0, .5, PI / 2));   // pencil
  A.add('metal', cartridgeGeo().applyMatrix4(M4(-.27, ty + .001, -.17, 0, 1, 0)), cartridgeGeo().applyMatrix4(M4(-.245, ty + .008, -.15, PI / 2, .4, 0)));
  A.done({ into: G });
  const mw = .60, mh = .43, mg = sheet(30, 22, (u, v) => { const x = (u - .5) * mw, z = (v - .5) * mh, cr1 = .0035 * (pow(1 - min(abs(u - 1 / 3), abs(u - 2 / 3)) * 6, 3) > 0 ? pow(max(1 - min(abs(u - 1 / 3), abs(u - 2 / 3)) * 7, 0), 2) : 0) + .003 * pow(max(1 - abs(v - .5) * 9, 0), 2);
    return [x, ty + .0025 + cr1 + .0025 * fbm(u * 5 + 2, v * 5 + 7, 2) + .05 * pow(sst(.72, 1, u) * sst(.55, 1, v), 1.6) + .02 * pow(sst(.3, 0, u) * sst(.3, 0, v), 2), z]; }, .0008);
  const map = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ map: mapTex(), roughness: .93 })); map.rotation.y = .16; map.position.set(-.03, 0, .01); map.castShadow = map.receiveShadow = true; map.name = 'mapTable:map'; G.add(map);
  return { group: G, map, top: anchor(G, 'top', 0, ty, 0) };
}

// ── SHEET-IRON STOVE ─────────────────────────────────────────────────────────────────────────────────────────────────────
export function stove(ctx, { pipe = 1.5, elbow = false, I = 1.5, lit = 1 } = {}) {
  const A = asm('stove'), G = new THREE.Group(), w = .40, h = .36, d = .50, leg = .13, yt = leg + h, fz = d / 2; G.name = 'stove';
  const io = { v: .14, f: 9, ao: .2, wear: { c: C.rust, k: .6, t: .55, s: .16, f: 8 } }, io2 = { v: .12, f: 14, wear: { c: C.rust, k: .4, t: .6, s: .12, f: 16 } };
  A.add('iron', fin(tf(box(w, h, d, .02, 3), 0, leg + h / 2, 0), C.iron, io), fin(tf(box(w + .034, .014, d + .034, .005), 0, yt + .006, 0), C.iron, io2));
  A.add('iron', fin(tf(lathe([[0, 0], [.082, 0], [.088, .004], [.084, .0085], [.03, .0085], [.014, .019], [0, .021]], 24), 0, yt + .013, .085), C.black, io2), fin(tf(torus(.096, .004, 5, 28), 0, yt + .0135, .085, PI / 2), C.black, io2));   // hot plate with a ring
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) A.add('iron', fin(tf(box(.032, leg + .02, .032, .005), sx * (w / 2 - .035), leg / 2, zParam * (d / 2 - .04), zParam * .09, 0, -sx * .09), C.black, io2));
  A.add('iron', fin(tf(box(.25, .215, .014, .008), 0, leg + h * .56, fz + .005), C.black, io2));                                                          // door
  for (const y of [leg + h * .56 + .06, leg + h * .56 - .06]) A.add('iron', fin(tf(cyl(.009, .009, .04, 10), -.13, y, fz + .008), C.black, io2));
  A.add('iron', fin(tf(box(.06, .016, .014, .004), .118, leg + h * .56, fz + .016), C.steelD, io2), fin(tf(sph(.012, 10, 8), .15, leg + h * .56, fz + .024), C.steelD, io2), fin(tf(box(.2, .04, .012, .005), 0, leg + .05, fz + .004), C.black, io2), fin(tf(sph(.009, 8, 6), 0, leg + .05, fz + .016), C.steelD, io2));
  const rv = []; for (let i = 0; i < 7; i++) { const u = (i + .5) / 7; rv.push([-w / 2 + .014, leg + h * u, fz + .0005], [w / 2 - .014, leg + h * u, fz + .0005]); if (i < 6) rv.push([-w / 2 + .03 + (w - .06) * (i + .5) / 6, yt - .012, fz + .0005]); } A.add('iron', rivets(rv, .0045, C.black, io2));
  const px = 0, pz = -.14, py = yt + .013; A.add('iron', fin(tf(lathe([[.076, 0], [.078, .006], [.062, .03], [.058, .034]], 20), px, py, pz), C.black, io2), fin(tf(cyl(.0555, .0555, pipe, 20, true), px, py + pipe / 2, pz), C.iron, { ...io, ao: 0 }));
  for (let y = .42; y < pipe - .1; y += .46) A.add('iron', fin(tf(cyl(.0585, .0585, .022, 20), px, py + y, pz), C.black, io2));
  let top = [px, py + pipe, pz]; if (elbow) { const pts = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * PI / 2; pts.push([px, py + pipe + .12 * sin(a), pz - .12 * (1 - cos(a))]); } pts.push([px, py + pipe + .12, pz - .45]); A.add('iron', fin(tube(pts, .0555, { raw: true, rs: 18, caps: 0 }), C.iron, { ...io, ao: 0 })); top = pts[pts.length - 1]; }
  else A.add('iron', fin(tf(lathe([[.0555, 0], [.075, .012], [.08, .02], [.0, .06]], 18), px, py + pipe + .05, pz), C.black, io2), fin(tf(cyl(.004, .004, .06, 6), px + .05, py + pipe + .025, pz), C.black, io2), fin(tf(cyl(.004, .004, .06, 6), px - .05, py + pipe + .025, pz), C.black, io2));
  A.done({ into: G });
  const gl = [], gy = leg + h * .57; for (let i = 0; i < 5; i++) gl.push(fin(tf(box(.016, .105, .004, .006), (i - 2) * .036, gy, fz + .0116), '#ffffff', { v: 0, mod: (x, y, z, q) => { const k = .45 + .55 * sst(gy + .055, gy - .04, y); q.setRGB(7 * k, 2.3 * k * k, .45 * k * k); } }));
  gl.push(fin(tf(bx(.13, .007, .003), 0, leg + .05, fz + .0105), '#ffffff', { v: 0, mod: (x, y, z, q) => q.setRGB(4.5, 1.3, .25) }));
  const gm = new THREE.MeshBasicMaterial({ vertexColors: true }), glow = new THREE.Mesh(mergeGeometries(gl, false), gm); glow.name = 'stove:glow'; G.add(glow);
  const light = new THREE.PointLight(new THREE.Color(1, .50, .22), I, 0, 2); light.position.set(0, leg + h * .5, fz + .14); G.add(light);
  const hl = halo(.55, .3, [1, .5, .2]); hl.position.set(0, gy, fz + .03); G.add(hl);
  const set = (k, fl = 1) => { light.intensity = I * k * fl; gm.color.setScalar(max(.02, k * fl)); hl.material.opacity = .3 * min(k, 1.3) * fl; };
  set(lit);
  return { group: G, light, glow, set, pipeTop: anchor(G, 'pipeTop', top[0], top[1] + (elbow ? 0 : .1), top[2]), update(t, k = lit) { set(k, 1 + .08 * sin(t * 9.7) + .06 * sin(t * 21.3 + 1.1) + .05 * sin(t * 5.1 + 2.3)); } };
}

// ── BUILD AND DEMO ──────────────────────────────────────────────────────────────────────────────────────────────────────
const MAKERS = { skis, puukko, bread, cup, tin, binoculars, looseScope, cartridges, tally, pitchfork, milkCan, lantern, mittens, mapTable, stove };
// layout of the sheet: [name, options, x, z, yaw] (a still life about 2 × 2.6 m: tall things at the back, hand props in front)
export const LAYOUT = [['skis', {}, -.74, -1.25, .15], ['pitchfork', { hay: 1 }, -.2, -1.35, .3], ['stove', { pipe: 1.45 }, .62, -1.2, -.25], ['mapTable', {}, -.52, -.25, .22], ['milkCan', {}, .36, -.38, -.5],
  ['lantern', {}, .82, -.3, .4], ['tally', { n: 23 }, -.66, .56, .12], ['bread', { bites: 1 }, -.1, .52, .1], ['cup', {}, .27, .56, -.7], ['tin', {}, .53, .5, .9], ['mittens', {}, .86, .52, .35],
  ['puukko', { drawn: .5 }, -.66, 1.14, .35], ['binoculars', {}, -.2, 1.12, -.75], ['looseScope', {}, .22, 1.2, -.3], ['cartridges', {}, .68, 1.2, .25]];
export function build(ctx, { item = 'layout', ...o } = {}) {
  if (item !== 'layout') { const f = MAKERS[item]; if (!f) throw new Error('props/winter_gear: unknown item ' + item); return f(ctx, o); }
  const group = new THREE.Group(), items = {}; group.name = 'winterGear';
  for (const [name, opt, x, z, ry] of LAYOUT) { const a = MAKERS[name](ctx, opt); a.group.position.set(x, 0, z); a.group.rotation.y = ry; group.add(a.group); items[name] = a; }
  return { group, items };
}
// ?m=props/winter_gear: world/showcase.js in the studio state with the whole LAYOUT as one still life (framed tight, no character: the skis and the stove give the scale).
//   t = 0–3 sheet angles · 4–6 light strip (yard, grey, moon) · 7–21 each prop alone in the studio, in the order of ONE (camera 2.5 × its size away, 36° to the right, 21° up) ·
//   22 stove, lantern and map table at night (winter_night of world/states_winter.js) on the snow ground, the lantern and the stove lit.
// Studio grade: a light state without `post` keeps the grade of the view before it, and showcase.js applies the strip states after it builds the studio, so the demo puts back the stage grade
//   with the studio settings of world/studio.js whenever a studio view starts (studioGrade, as in props/rifle.js; the merge should move this into showcase.js).
function studioGrade(ctx, size) {
  const P = ctx.post.P, P0 = {}; for (const k in P) P0[k] = P[k] && P[k].clone ? P[k].clone() : P[k];
  return () => { for (const k in P0) { if (typeof P0[k] === 'number') P[k] = P0[k]; else if (P0[k] && P0[k].copy && P[k] && P[k].copy) P[k].copy(P0[k]); }
    Object.assign(P, { aoRad: size * .16, aoStr: .85, fogDen: 0, bloom: .12 }); P.sunDir.copy(ctx.sunDir); ctx.U.expo.value = P.expo; };
}
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'); await import('../world/states_winter.js');
  const L0 = build(ctx), items = L0.items, home = LAYOUT.map(([name, , x, z, ry]) => [items[name].group, x, z, ry]), flick = Object.values(items).filter(a => a.update);
  ctx.scene.add(L0.group); L0.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(L0.group), zParam = box.getSize(V3()), regrade = studioGrade(ctx, Math.max(.3, Math.max(zParam.x, zParam.y, zParam.z) * .5));   // the studio size showcase.js uses
  const rest = () => { for (const [g, x, z, ry] of home) { g.visible = true; g.position.set(x, 0, z); g.rotation.set(0, ry, 0); } };
  const only = (...names) => { for (const [g] of home) g.visible = false; for (const n of names) items[n].group.visible = true; };
  // [name, size of the framing in m, height of the camera target]
  const ONE = [['skis', 2.1, .95], ['puukko', .34, .02], ['bread', .4, .04], ['cup', .17, .045], ['tin', .19, .065], ['binoculars', .42, .03], ['looseScope', .4, .04], ['cartridges', .16, .035],
    ['tally', .5, 0], ['pitchfork', 1.9, .95], ['milkCan', .52, .22], ['lantern', .42, .18], ['mittens', .4, .02], ['mapTable', 1.15, .36], ['stove', 2.2, .95]];
  const views = ONE.map(([name, s, ty]) => { const d = s * 2.5, az = .62, el = .36;
    return { pos: [d * sin(az) * cos(el), ty + d * sin(el), d * cos(az) * cos(el)], look: [0, ty, 0], fov: 36, state: 'studio', set() { only(name); const g = items[name].group; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); } }; });
  views.push({ pos: [.35, 1.25, 2.4], look: [.15, .45, -.7], fov: 42, state: 'winter_night', set() { only('stove', 'lantern', 'mapTable'); } });
  const sc = await showcase(ctx, L0.group, { state: 'studio', ground: '#e8edf2', box, figure: false, fit: .72, views, onView: (i, v) => { rest(); if (v.state === 'studio') regrade(); } });
  const up = sc.update; sc.update = t => { up(t); for (const a of flick) a.update(t); };
  return sc;
}
