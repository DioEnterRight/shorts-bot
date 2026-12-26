// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/street_furniture.js: street furniture of the town crossroads: traffic signals (with a rip-out animation: asphalt chunk, hanging cables, sparks), the crater it leaves,
//   a lattice gantry with four signal heads, sign clusters (pictogram signs that can fly away), railings, bollards and a pedestrian push button. Units: metres, Y up.
// The origin of every item = its foot on the ground (y = 0), front toward local +Z. Every function returns { group, set(state), anchors } and adds the group to ctx.scene.
//   signal(ctx, { seed, bike, h = 3.0, pole = true, ped = false })   signal; set({ lamp: 'red'|'amber'|'green'|'off', rip 0–1, t, sparks 0–1, floor = 0 }); anchors { grip (1.15 m), head (box centre) }
//      cables hang by WORLD gravity: call set after placing the group (and its parents). floor = world height below which cables and sparks do not go (road, truck bed).
//      pole: false = head only (for the gantry), origin = centre of the back board. ped: true = an extra side pedestrian head (green walking man while the car lamp is 'red').
//   hole(ctx, { seed })                     crater after a rip-out (sits on y = 0)
//   gantry(ctx, { span, n = 4 })            gantry; set({ lamp, rip, t, sparks }) for all heads; .signals = the single heads (own set and group)
//   signs(ctx, { kind: 'a'|'b'|'c' })       post with a cluster of 4/5/3 signs (one mesh per sign); set({ fly 0–1 }) = they fly up like a flock
//   railing(ctx, { len }), bollard(ctx, { striped }), pushButton(ctx).   build(ctx, { kind: 'signal'|'hole'|…, origin, rot, ...opts }) = the same through the module interface (+ cams).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as TK from '../sets/town_kit.js';
import { additive } from '../kit/light.js';
const { G, memo, rng, hash2 } = M, L = { GANTRY: TK.GANTRY, PAL: TK.TOWN_PAL };
const V3 = THREE.Vector3, C = h => new THREE.Color(h), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), PI = Math.PI;
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
const UP = new V3(0, 1, 0);
// cylinder between two points (lattice tubes, railings)
function bar(a, b, r, seg = 8) { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), len = d.length(), g = new THREE.CylinderGeometry(r, r, len, seg, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); const m = A.add(B).multiplyScalar(.5); g.translate(m.x, m.y, m.z); return g; }
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const mesh = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
const obj = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); return o; };

// ── MATERIALS ──
const MAT = {
  pole: () => memo('s2_pole', () => { const t = spangle(); return new THREE.MeshStandardMaterial({ color: C('#a6abb3'), map: t.map, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(.35, .35), metalness: .7, roughness: 1, envMapIntensity: 1.2 }); }),
  galv: () => memo('s2_galv', () => { const t = spangle(); return new THREE.MeshStandardMaterial({ color: C('#bcc1c8'), map: t.map, roughnessMap: t.roughnessMap, normalMap: t.normalMap, normalScale: new THREE.Vector2(.35, .35), metalness: .76, roughness: 1, envMapIntensity: 1.2 }); }),
  dirt: () => M.matte('#4d463e', .95),
  black: () => memo('s2_black', () => { const m = M.paint(L.PAL.signalBox, { rough: .4, coat: .7, deep: .95 }).clone(); m.side = THREE.DoubleSide; return m; }),
  white: () => M.paint('#f2f2ee', { rough: .32, coat: .5, deep: .95 }),
  cable: () => memo('s2_cable', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: 0, envMapIntensity: .9 })),
  // asphalt: black with light aggregate; seams = grey joints (Voronoi, cell about .2 m) on top of a ripped-out chunk
  asphalt: (seams = false) => memo('s2_asph' + seams, () => { const base = M.rgb(L.PAL.asphaltL), dark = M.rgb(seams ? '#26272b' : '#33353a'), agg = M.rgb('#cfc9bd'), seam = M.rgb('#17171a'), N = 90, NC = 3;
    const w = i => ((i % NC) + NC) % NC, cell = (i, j) => [hash2(w(i) + .5, w(j) * 1.7 + 9.1) * .8 + .1, hash2(w(j) + 3.3, w(i) * 2.3 + 1.7) * .8 + .1];
    const t = M.bake(512, (u, v) => { const n = M.pn(u, v, 5, 3), f = M.pn(u, v, 31, 8); let c = M.mul(M.mixc(dark, base, .3 + n * .6), .82 + f * .32), h = .4 + f * .2, r = .92;
      const gx = u * N, gy = v * N, ix = Math.floor(gx), iy = Math.floor(gy), hs = hash2(ix, iy);
      if (hs > .5) { const ox = hash2(ix + 7.1, iy) * .5 + .25, oy = hash2(ix, iy + 3.3) * .5 + .25, d = Math.hypot(gx - ix - ox, gy - iy - oy), rr = .18 + hs * .2;
        if (d < rr) { const k = M.sst(rr, rr * .55, d); c = M.mixc(c, M.mul(agg, .7 + hash2(iy, ix) * .45), k * .9); h += k * .35; r = .62; } }
      if (seams) { const x = u * NC, y = v * NC, ci = Math.floor(x), cj = Math.floor(y); let d1 = 9, d2 = 9;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const [ox, oy] = cell(ci + a, cj + b), d = Math.hypot(ci + a + ox - x, cj + b + oy - y); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
        const k = M.sst(.075, .03, d2 - d1 + (f - .5) * .04); if (k > 0) { c = M.mixc(c, M.mul(seam, .8 + f * .35), k); h -= k * .3; r = r * (1 - k) + .85 * k; } }
      return [c[0], c[1], c[2], h, r]; }, { strength: 2.6, rough: true, rep: [1.7, 1.7] });
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, envMapIntensity: .6 }); }),
  // soil under the asphalt: rough brown with pebbles
  soil: () => memo('s2_soil', () => { const b = M.rgb('#7a5a3e'), d = M.rgb('#3f2d1f'), pb = M.rgb('#a8957b');
    const t = M.bake(256, (u, v) => { const n = M.pn(u, v, 6, 11), f = M.pn(u, v, 24, 4); let c = M.mul(M.mixc(d, b, .3 + n * .7), .8 + f * .35), h = n * .5 + f * .5;
      const gx = u * 40, gy = v * 40, ix = Math.floor(gx), iy = Math.floor(gy), hs = hash2(ix + 40.5, iy + 7.2);
      if (hs > .68) { const dd = Math.hypot(gx - ix - .5, gy - iy - .5); if (dd < .34) { const k = M.sst(.34, .15, dd); c = M.mixc(c, M.mul(pb, .75 + hs * .3), k); h += k * .5; } }
      return [c[0], c[1], c[2], h, .97]; }, { strength: 4, rough: true, rep: [2.5, 2.5] });
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, envMapIntensity: .4 }); }),
};

// ── HELPER SHAPES ──
// parametric surface of nu × nv cells: f(u, v) → [x, y, z]; flip turns the face
function surf(nu, nv, f, flip = false) { const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// rectangle with rounded corners (centred)
function rrect(w, h, r) { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0, false); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2, false);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI, false); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5, false); return s; }
// polygon with rounded corners (rr = corner cut length: a number or an array per vertex)
function rpoly(P, rr = .05) { const s = new THREE.Shape(), n = P.length;
  P.forEach(([x, y], j) => { const [px, py] = P[(j + n - 1) % n], [nx, ny] = P[(j + 1) % n], la = Math.hypot(px - x, py - y), lb = Math.hypot(nx - x, ny - y), q = Array.isArray(rr) ? rr[j] : rr, qa = Math.min(q, la * .45), qb = Math.min(q, lb * .45);
    const ax = x + (px - x) / la * qa, ay = y + (py - y) / la * qa, bx = x + (nx - x) / lb * qb, by = y + (ny - y) / lb * qb; if (j) s.lineTo(ax, ay); else s.moveTo(ax, ay); s.quadraticCurveTo(x, y, bx, by); });
  s.closePath(); return s; }
// vertex colour (linear, may exceed 1) and optionally one UV for the whole mesh
function tint(g, c, uv) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (uv) { const u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { u[i * 2] = uv[0]; u[i * 2 + 1] = uv[1]; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); } return g; }
const lin = (h, k = 1) => { const c = C(h); return [c.r * k, c.g * k, c.b * k]; };
// solid of revolution with sharp profile edges (three computes the normals analytically, no seam); profile [[r, y], …] bottom to top = face outward
const latH = (P, seg = 24) => new THREE.LatheGeometry(P.flatMap(([r, y], i) => { const v = new THREE.Vector2(Math.max(r, 1e-4), y); return i && i < P.length - 1 ? [v, v.clone()] : [v]; }), seg);
// cylindrical UV around the Y axis (u = angle, v = height), the seam is fixed per triangle; for the spangled galvanising
function cylUV(g0, ku = 1, kv = 2.8) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) { const a = [0, 1, 2].map(k => Math.atan2(p.getZ(i + k), p.getX(i + k)) / (2 * PI)), mx = Math.max(...a);
    for (let k = 0; k < 3; k++) { uv[(i + k) * 2] = (mx - a[k] > .5 ? a[k] + 1 : a[k]) * ku; uv[(i + k) * 2 + 1] = p.getY(i + k) * kv; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; }
const mUV = (g, k = 2.8) => { G.boxUV(g); const a = g.attributes.uv.array; for (let i = 0; i < a.length; i++) a[i] *= k; return g; };
// extruded shape split into caps and sides (two meshes = two materials without groups)
const split = g => g.groups.map(({ start, count }) => { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], n = a.itemSize; o.setAttribute(k, new THREE.BufferAttribute(a.array.slice(start * n, (start + count) * n), n)); } return o; });
const hexn = (r, h) => new THREE.CylinderGeometry(r, r, h, 6);
const spangle = () => memo('s2_spangle', () => M.bake(256, (u, v) => { const a = M.pn(u, v, 7, 3), b = M.pn(u, v, 22, 7), c = M.pn(u, v, 56, 1), k = Math.min(1, .86 + a * .14 + (b - .5) * .14 + (c - .5) * .08);
  return [k, k, k, b * .6 + c * .4, Math.min(1, Math.max(.15, .3 + a * .2 + (b - .5) * .14))]; }, { strength: .8, rough: true }));
const LAMPS = ['red', 'amber', 'green'], DARK = { red: '#6a1c15', amber: '#7a4d0a', green: '#0f5530' }, LIT_K = { red: 5, amber: 3.2, green: 4 }, UVW = [.75, .5];
const BLK = '#454038', WHT = '#e9e9e4', DRT = '#4d463e';
// walking / standing man of the pedestrian head (white, cell centre cx)
function man(g, cx, walk) { g.save(); g.translate(cx, 128); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.arc(walk ? 8 : 0, -70, 15, 0, 7); g.fill();
  const ln = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  if (walk) { ln(24, 6, -40, 0, 2); ln(17, 0, 8, -26, 44, -34, 82); ln(17, 0, 8, 20, 40, 36, 80); ln(12, 6, -42, -24, -22, -32, 2); ln(12, 6, -42, 30, -22, 40, -2); }
  else { ln(26, 0, -40, 0, 2); ln(17, -9, 10, -10, 82); ln(17, 9, 10, 10, 82); ln(12, -24, -42, -26, 10); ln(12, 24, -42, 26, 10); }
  g.restore(); }
// lens atlas 8 × 256 px: 0 = fluted lens (lighter centre, dot grid), 1 = bicycle, 2 = standing man, 3 = walking man, 4–7 = white (glow)
const lensTex = () => memo('s2_lensTex', () => canvas(2048, 256, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 2048, 256);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.5, '#cdcdcd'); gr.addColorStop(1, '#7a7a7a'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const st = 12; g.save(); g.beginPath(); g.rect(0, 0, 256, 256); g.clip();
  for (let j = -1; j < 26; j++) for (let i = -1; i < 24; i++) { const x = i * st + (j % 2 ? st / 2 : 0), y = j * st * .866, q = g.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, st * .58);
    q.addColorStop(0, 'rgba(255,255,255,.42)'); q.addColorStop(.55, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.38)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, st * .58, 0, 7); g.fill(); }
  g.restore(); g.fillStyle = '#141414'; g.fillRect(256, 0, 768, 256);
  g.save(); g.translate(256 + 128, 128); drawBike(g, 256 / .7, '#ffffff', .05); g.restore(); man(g, 2 * 256 + 128, false); man(g, 3 * 256 + 128, true); }));
// bicycle pictogram in metres: centre (0, 0), width about .52 · s
function drawBike(g, k, col, lw = .028) { g.save(); g.strokeStyle = col; g.lineWidth = lw * k; g.lineCap = g.lineJoin = 'round'; const P = (x, y) => [x * k, -y * k];
  for (const x of [-.15, .15]) { g.beginPath(); g.arc(...P(x, -.06), .1 * k, 0, 7); g.stroke(); }
  g.beginPath(); g.moveTo(...P(-.15, -.06)); g.lineTo(...P(-.02, -.06)); g.lineTo(...P(-.07, .07)); g.lineTo(...P(-.15, -.06)); g.moveTo(...P(-.02, -.06)); g.lineTo(...P(.09, .07)); g.lineTo(...P(-.07, .07));
  g.moveTo(...P(.09, .07)); g.lineTo(...P(.15, -.06)); g.moveTo(...P(.09, .07)); g.lineTo(...P(.07, .12)); g.lineTo(...P(.12, .12)); g.moveTo(...P(-.1, .1)); g.lineTo(...P(-.04, .1)); g.stroke(); g.restore(); }
MAT.body = () => memo('s2_body', () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, clearcoat: .2, clearcoatRoughness: .2, specularIntensity: .6, side: THREE.DoubleSide }));
MAT.lens = () => memo('s2_lens', () => new THREE.MeshPhysicalMaterial({ vertexColors: true, map: lensTex(), roughness: .2, clearcoat: .45, clearcoatRoughness: .08, specularIntensity: .5 }));
MAT.glow = () => memo('s2_glow', () => { const m = additive(new THREE.MeshBasicMaterial({ vertexColors: true, map: lensTex(), fog: false })); m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m; });
// lens: a dome with UVs into an atlas cell and a vertex colour
function lensAt(r, cell, x, y, z, c, hot = 0) { const g = surf(40, 5, (u, v) => { const a = u * PI * 2, q = r * v; return [Math.cos(a) * q, Math.sin(a) * q, r * .2 * (1 - v * v)]; }), uv = g.attributes.uv, col = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) { const a = uv.getX(i) * PI * 2, v = uv.getY(i), k = hot * (1 - v) ** 2; col[i * 3] = c[0] + k; col[i * 3 + 1] = c[1] + k; col[i * 3 + 2] = c[2] + k; uv.setXY(i, (cell + .5 + Math.cos(a) * v * .5) / 8, .5 + Math.sin(a) * v * .5); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(x, y, z); return g; }

// ── SIGNAL HEAD (local: back board in the plane z = 0, front +Z, box centre (0, 0, cz)); s = scale, n = number of chambers, board = back board with a white rim, cells = atlas cells, cols = lamp colours ──
function head(s, n = 3, board = true, cells = [0, 0, 0], cols = LAMPS) { return memo(`s2_head${s}_${n}${board}${cells}`, () => {
  const w = .34 * s, pitch = .3 * s, h = pitch * n + .08 * s, d = .24 * s, z0 = .012 * s, lr = .1 * s, bw = w + .24 * s, bh = h + .22 * s, zf = z0 + d, db = d - .012 * s, zc = z0 + db / 2;
  const black = [], white = [], lens = [], rv = lr * 1.09, th = .007 * s, Lmax = (board ? .2 : .13) * s, Lmin = .035 * s, tm = 1.8, na = 30;
  const cl = a => Lmin + (Lmax - Lmin) * (Math.cos(a) - Math.cos(tm)) / (1 - Math.cos(tm)), A = u => (u * 2 - 1) * tm, P = (R, a, z) => [Math.sin(a) * R, Math.cos(a) * R, z];
  // visor: a shell with a slanted cut (long on top, short at the sides), with thickness
  const vis = G.merge([surf(na, 3, (u, v) => P(rv + th, A(u), cl(A(u)) * v)), surf(na, 3, (u, v) => P(rv, A(u), cl(A(u)) * v), true), surf(na, 1, (u, v) => P(rv + th * v, A(u), cl(A(u))), true),
    surf(1, 1, (u, v) => P(rv + th * u, -tm, cl(-tm) * v)), surf(1, 1, (u, v) => P(rv + th * u, tm, cl(tm) * v), true)]);
  // glow on the inside of the visor: brightness falls off from the lens
  const spill = surf(na, 5, (u, v) => P(rv - .0012 * s, A(u), cl(A(u)) * v), true), sp = spill.attributes.position, sc = new Float32Array(sp.count * 3), su = spill.attributes.uv;
  for (let i = 0; i < sp.count; i++) { sc[i * 3] = sc[i * 3 + 1] = sc[i * 3 + 2] = Math.exp(-sp.getZ(i) / (.075 * s)); su.setXY(i, UVW[0], UVW[1]); }
  spill.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  black.push(at(G.rbox(w - .016 * s, h, db - .014 * s, .028 * s), 0, 0, zc));
  for (let i = 0; i < n; i++) { const y = ((n - 1) / 2 - i) * pitch; lens.push([0, y, zf + .001]);
    black.push(at(G.rbox(w, pitch - .009 * s, db, .026 * s), 0, y, zc));                                                /* komora */
    black.push(at(G.rbox(w - .036 * s, pitch - .046 * s, .02 * s, .009 * s), 0, y, zf - .012 * s));                       /* dvierka */
    black.push(at(G.lathe([[lr * 1.26, 0], [lr * 1.21, .016 * s], [lr * 1.045, .016 * s], [lr, .003 * s]], 36), 0, y, zf - .002 * s, PI / 2));
    black.push(vis.clone().translate(0, y, zf + .008 * s));
    for (const sy of [-1, 1]) black.push(at(new THREE.CylinderGeometry(.009 * s, .009 * s, .05 * s, 10), -w / 2 - .002 * s, y + sy * .085 * s, zf - .024 * s));
    black.push(at(G.rbox(.016 * s, .05 * s, .03 * s, .005 * s), w / 2 + .003 * s, y, zf - .026 * s)); }
  if (board) { const br = .05 * s, e = .04 * s;
    const bg = new THREE.ExtrudeGeometry(rrect(bw - .006 * s, bh - .006 * s, br), { depth: .016 * s, bevelEnabled: true, bevelThickness: .003 * s, bevelSize: .003 * s, bevelSegments: 2, curveSegments: 8 }); bg.translate(0, 0, -.008 * s); black.push(bg);
    const sh = rrect(bw - .014 * s, bh - .014 * s, br - .004 * s); sh.holes.push(rrect(bw - .014 * s - 2 * e, bh - .014 * s - 2 * e, br * .4));
    const fr = new THREE.ExtrudeGeometry(sh, { depth: .003 * s, bevelEnabled: false, curveSegments: 8 }); fr.translate(0, 0, .0105 * s); white.push(fr);
    black.push(at(G.rbox(.11 * s, h * .86, .016 * s, .006 * s), 0, 0, -.019 * s)); }
  else black.push(at(G.lathe([[0, 0], [.05 * s, 0], [.05 * s, .02 * s], [.03 * s, .034 * s], [0, .036 * s]], 16), 0, h / 2 - .004 * s, zc));
  return { s, black: G.merge(black), white: white.length ? G.merge(white) : null, lens, cells, cols, lr, spill, vz: zf + .008 * s, cz: z0 + d / 2, top: (board ? bh : h) / 2, bw, bh, h, w }; }); }
// lit lens + glow on the rim and inside the visor (additive mesh, vertex colour × atlas)
function litGeo(Hd, i, kMul = 1) { const [x, y, z] = Hd.lens[i], s = Hd.s, name = Hd.cols[i], c = lin(L.PAL[name], LIT_K[name] * kMul), k = .16;
  const sp = Hd.spill.clone(), a = sp.attributes.color; for (let j = 0; j < a.count; j++) a.setXYZ(j, a.getX(j) * c[0] * k, a.getY(j) * c[1] * k, a.getZ(j) * c[2] * k); sp.translate(x, y, Hd.vz);
  return G.merge([lensAt(Hd.lr, Hd.cells[i], x, y, z + .0015 * s, c, Hd.cells[i] ? 0 : .035 * LIT_K[name] * kMul), tint(at(new THREE.RingGeometry(Hd.lr, Hd.lr * 1.045, 36), x, y, z + .003 * s), [c[0] * .3, c[1] * .3, c[2] * .3], UVW), sp]); }

// static part of a signal (shared between copies): steel · paint (black, white, dirt in the vertex colours) · dark lenses · a glow per lamp
function signalKit(H, bike, pole, ped) { return memo(`s2_sig${H}${bike}${pole}${ped}`, () => {
  const steel = [], black = [], white = [], dirt = [], lensD = [], lit = { red: [], amber: [], green: [] }, A = head(1), main = k => LAMPS.indexOf(k);
  const place = (Hd, x, y, z, ry, kMul, pick) => { const mv = g => at(g, x, y, z, 0, ry); black.push(mv(Hd.black.clone())); if (Hd.white) white.push(mv(Hd.white.clone()));
    Hd.lens.forEach((p, i) => lensD.push(mv(lensAt(Hd.lr, Hd.cells[i], p[0], p[1], p[2], lin(DARK[Hd.cols[i]])))));
    for (const k of LAMPS) { const i = pick(k); if (i >= 0) lit[k].push(mv(litGeo(Hd, i, kMul))); } };
  const fin = (hy, hz) => { const col = (l, c) => tint(G.merge(l), lin(c)), parts = [col(black, BLK)]; if (white.length) parts.push(col(white, WHT)); if (dirt.length) parts.push(col(dirt, DRT));
    return { steel: cylUV(G.merge(steel)), body: G.merge(parts), lensG: G.merge(lensD), glow: Object.fromEntries(LAMPS.map(k => [k, G.merge(lit[k])])), lens: A.lens.map(([x, y, z]) => [x, y + hy, z + hz]), hy, hz, cz: A.cz, top: A.top }; };
  if (!pole) { place(A, 0, 0, 0, 0, 1, main);
    for (const y of [.35, -.35]) steel.push(at(G.rbox(.07, .05, .13, .01), 0, y, -.08), at(new THREE.CylinderGeometry(.058, .058, .08, 16), 0, y, -.185, 0, 0, PI / 2));
    return fin(0, 0); }
  const HY = H - .58, HZ = .1, r0 = .057, r1 = .076, yb = .9, band = (hh, dr = .009) => latH([[r0 + .001, -hh], [r0 + dr, -hh], [r0 + dr, hh], [r0 + .001, hh]], 24);
  steel.push(latH([[0, -.32], [r0, -.32], [r0, .01], [r1, .01], [r1, yb - .09], [r0, yb], [r0, H - .03], [.05, H], [.03, H + .018], [0, H + .022]], 28));
  steel.push(at(G.rbox(.34, .024, .34, .008), 0, .012, 0));
  steel.push(at(new THREE.TorusGeometry(r1 + .004, .008, 6, 28), 0, .026, 0, PI / 2), at(new THREE.TorusGeometry(r0 + .003, .006, 6, 24), 0, yb + .004, 0, PI / 2), at(new THREE.TorusGeometry(r0 + .002, .0045, 6, 24), 0, H * .62, 0, PI / 2));   /* zvary */
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = a * .125, z = b * .125; steel.push(at(new THREE.CylinderGeometry(.03, .03, .005, 16), x, .0265, z), at(hexn(.021, .02), x, .039, z), at(new THREE.CylinderGeometry(.011, .011, .03, 10), x, .055, z)); }
  const patch = (ha, dh, y0, cr, rad) => surf(10, 16, (u, v) => { const y = dh * (.5 - .5 * Math.cos(PI * v)), e = Math.min(y, dh - y), k = e < cr ? 1 - (1 - Math.sqrt(1 - ((cr - e) / cr) ** 2)) * cr / (ha * rad) : 1, a = (u * 2 - 1) * ha * k; return [Math.sin(a) * rad, y0 + y, Math.cos(a) * rad]; }, true);
  steel.push(patch(.66, .38, .28, .03, r1 + .0025), patch(.56, .33, .305, .025, r1 + .0055), at(new THREE.CylinderGeometry(.009, .009, .006, 12), 0, .57, r1 + .0075, PI / 2));
  dirt.push(new THREE.LatheGeometry([new THREE.Vector2(.0585, -.33), new THREE.Vector2(.0585, -.02)], 22));
  place(A, 0, HY, HZ, 0, 1, main);
  for (const y of [HY + .38, HY - .38]) { steel.push(band(.032).translate(0, y, 0), at(G.rbox(.085, .064, .034, .006), 0, y, r0 + .013), at(G.rbox(.034, .064, .04, .006), 0, y, -r0 - .024), at(new THREE.CylinderGeometry(.007, .007, .066, 8), 0, y, -r0 - .03, 0, 0, PI / 2));
    for (const sx of [-1, 1]) steel.push(at(hexn(.013, .012), sx * .024, y, -r0 - .03, 0, 0, PI / 2)); }
  if (bike) { const B = head(.46, 3, false, [1, 1, 1]), by = 1.6, bz = .085; place(B, 0, by, bz, 0, 1.3, main);          /* cyklosemafor */
    for (const y of [by + .16, by - .16]) steel.push(band(.02, .008).translate(0, y, 0), at(G.rbox(.045, .04, .036, .006), 0, y, r0 + .016)); }
  if (ped) { const Pd = head(.8, 2, false, [2, 3], ['red', 'green']), px = -(r0 + .034), py = HY - .42, pz = -.07; place(Pd, px, py, pz, -PI / 2, 1.2, k => k === 'red' ? 1 : 0);
    for (const y of [py + .16, py - .16]) steel.push(band(.02, .008).translate(0, y, 0), at(G.rbox(.05, .04, .06, .006), -(r0 + .014), y, -.03)); }
  return fin(HY, HZ); }); }

// asphalt chunk at the foot: a jagged outline (7–11 vertices + teeth between them), top = asphalt layer .07 m (surface with joints, asphalt side), soil below; .12–.2 m in total, uneven
function jagged(R, R0, n, spread = .6) { const sh = new THREE.Shape(), P = [];
  for (let i = 0; i < n; i++) { const a = (i + (R() - .5) * .5) / n * PI * 2, r = R0 * (1 - spread / 2 + R() * spread); P.push([Math.cos(a) * r, Math.sin(a) * r]); }
  P.forEach(([x, y], i) => { const [nx, ny] = P[(i + 1) % n], m = .35 + R() * .3, k = 1 + (R() - .5) * .34; i ? sh.lineTo(x, y) : sh.moveTo(x, y); sh.lineTo((x + (nx - x) * m) * k, (y + (ny - y) * m) * k); });
  sh.closePath(); return sh; }
const extr = (sh, depth, bev) => { const g = new THREE.ExtrudeGeometry(sh, { depth, steps: 1, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 1 }); g.rotateX(-PI / 2); return g; };
function chunkGeo(seed, R0 = .5) { return memo('s2_chunk' + seed, () => { const R = rng(seed * 131 + 7), n = 8 + Math.floor(R() * 4), sh = jagged(R, R0, n), TA = .08, ph = R() * 6.28, tops = [], sides = [];
  const top = extr(sh, TA, .012); top.translate(0, -TA, 0); let p = top.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > -.005) p.setY(i, p.getY(i) + (hash2(p.getX(i) * 37.1 + 3, p.getZ(i) * 29.7) - .5) * .012);
  top.computeVertexNormals(); { const [c, s] = split(top); tops.push(c); sides.push(s); }
  for (let k = 0; k < 5; k++) { const a = (k + R() * .7) / 5 * PI * 2, g = extr(jagged(R, .13 + R() * .1, 5 + Math.floor(R() * 3), .7), TA * (.8 + R() * .4), .008);
    g.translate(0, -TA * .5, 0); g.rotateY(R() * 6.28); g.rotateZ((R() - .35) * .9); g.translate(R0 * (.9 + R() * .2), .01 + R() * .03, 0); g.rotateY(a); const [c, s] = split(g); tops.push(c); sides.push(s); }
  const soil = extr(sh, .2, 0); soil.translate(0, -TA - .2 + .006, 0); p = soil.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i);
    if (y < -TA - .1) { const th = .13 + .07 * (.5 + .5 * Math.sin(x * 6.5 + ph) * Math.cos(z * 5.5 + ph * .7)), sc = .76 + hash2(x * 13.3, z * 17.1) * .16;
      p.setXYZ(i, x * sc, -th - hash2(z * 23.1, x * 31.7) * .018, z * sc); } else p.setXYZ(i, x * .965, y, z * .965); }
  soil.computeVertexNormals(); return { top: G.merge(tops), side: G.merge(sides), soil }; }); }
// smaller broken piece (hangs on a cable)
const fragGeo = seed => memo('s2_frag' + seed, () => { const R = rng(seed * 53 + 11), d = .05 + R() * .03, g = extr(jagged(R, .07 + R() * .04, 6 + Math.floor(R() * 3), .7), d, .006); g.translate(0, -d / 2, 0); g.computeVertexNormals(); return g; });

// cables: tubes in one geometry (colours in the vertices), stripped copper at the end
const NS = 16, NR = 7, RINGS = NS + 3, VPR = NR + 1, CAB_COL = ['#c8231e', '#e8c21a', '#1f56c8', '#2f9a3a', '#e8741c', '#18181a', '#d8d8d2'], COPPER = '#d07a40', CR = .03;
function cableGeo(n) { const vpc = RINGS * VPR, V = n * vpc, pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), col = new Float32Array(V * 3), idx = [];
  for (let c = 0; c < n; c++) { const cc = C(CAB_COL[c]), cu = C(COPPER);
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < VPR; j++) { const k = c * vpc + i * VPR + j, q = i > NS ? cu : cc; col[k * 3] = q.r; col[k * 3 + 1] = q.g; col[k * 3 + 2] = q.b;
      if (i < RINGS - 1 && j < NR) { const a = k, b = k + VPR; idx.push(a, b, a + 1, b, b + 1, a + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g; }
const dotTex = () => memo('s2_dot', () => canvas(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }));

// ── SIGNAL ──
export function signal(ctx, { seed = 1, bike = false, h = 3.0, pole = true, ped = false } = {}) {
  const group = new THREE.Group(); group.name = 'signal'; ctx.scene.add(group);
  const K = signalKit(h, bike, pole, ped && pole), R = rng(seed * 977 + 31);
  group.add(mesh(K.steel, MAT.pole()), mesh(K.body, MAT.body()), mesh(K.lensG, MAT.lens(), false));
  const glow = new THREE.Mesh(K.glow.red, MAT.glow()); glow.renderOrder = 2; group.add(glow);
  let chunk = null; if (pole) { const CG = chunkGeo(seed % 6); chunk = new THREE.Group(); chunk.add(mesh(CG.top, MAT.asphalt(true)), mesh(CG.side, MAT.asphalt()), mesh(CG.soil, MAT.soil())); chunk.rotation.y = R() * 6.28; chunk.visible = false; group.add(chunk); }
  const frags = pole ? [...Array(2 + seed % 2)].map((_, k) => { const m = mesh(fragGeo(seed * 3 + k), [MAT.asphalt(true), MAT.soil()]); m.visible = false; group.add(m); return { m, c: [0, 2, 3][k], s: Math.round(NS * [.5, .68, .84][k]), spin: R() * 6.28 }; }) : [];
  // cables: roots, directions and lengths
  const n = 7, cab = mesh(cableGeo(n), MAT.cable()); cab.frustumCulled = false; cab.visible = false; group.add(cab);
  const rootY = pole ? -.32 : K.top - .1, rootZ = pole ? 0 : K.cz, exit = new V3(0, pole ? -1 : 1, 0), a0 = R() * 6.28;
  const C5 = [...Array(n)].map((_, i) => { const a = a0 + i / n * PI * 2 + (R() - .5) * .5; return { a, root: new V3(Math.cos(a) * .03, rootY, rootZ + Math.sin(a) * .03), len: .6 + R() * .6, ph: R() * 6.28, ph2: R() * 6.28 }; });
  // sparks: 16 per cable end; head yellow-white .085 m, tail = 3 orange points .05 m + a line
  const KS = 16, NP = n * KS, NT = 3, buf = k => new Float32Array(k * 3), spPos = buf(NP), spCol = buf(NP), tlPos = buf(NP * NT), tlCol = buf(NP * NT), trPos = buf(NP * 2), trCol = buf(NP * 2);
  const geoOf = (pp, cc) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pp, 3)); g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); return g; };
  const spG = geoOf(spPos, spCol), tlG = geoOf(tlPos, tlCol), trG = geoOf(trPos, trCol), ptsMat = size => additive(new THREE.PointsMaterial({ size, map: dotTex(), vertexColors: true, sizeAttenuation: true }));
  const sp = new THREE.Points(spG, ptsMat(.04)), tl = new THREE.Points(tlG, ptsMat(.024)), tr = new THREE.LineSegments(trG, additive(new THREE.LineBasicMaterial({ vertexColors: true })));
  for (const o of [sp, tl, tr]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 5; group.add(o); }
  const anchors = { grip: obj(0, 1.15, 0), head: obj(0, K.hy, K.hz + K.cz) }; group.add(anchors.grip, anchors.head);
  const inv = new THREE.Matrix4(), mw = group.matrixWorld, eW = new V3(), xW = new V3(), zW = new V3(), sd = new V3(), sd2 = new V3(), P0 = new V3(), P1 = new V3(), P2 = new V3(), q = new V3();
  const qS = new THREE.Quaternion(), eS = new THREE.Euler();
  const pts = [...Array(RINGS)].map(() => new V3()), T = new V3(), Nn = new V3(), Bn = new V3(), Tp = new V3(), tips = [...Array(n)].map(() => [new V3(), new V3()]), DOWN = new V3(0, -1, 0);
  const posA = cab.geometry.attributes.position, norA = cab.geometry.attributes.normal;

  function cables(rip, t, floor) {
    eW.copy(exit).transformDirection(mw); xW.set(1, 0, 0).transformDirection(mw); zW.set(0, 0, 1).transformDirection(mw);
    C5.forEach((c, ci) => { const Lc = c.len * rip, sw1 = Math.sin(t * 1.7 + c.ph) * .07 * Lc, sw2 = Math.sin(t * 1.13 + c.ph2) * .045 * Lc;
      sd.copy(xW).multiplyScalar(Math.cos(c.a)).addScaledVector(zW, Math.sin(c.a)); sd2.copy(xW).multiplyScalar(-Math.sin(c.a)).addScaledVector(zW, Math.cos(c.a));
      P0.copy(c.root).applyMatrix4(mw); P1.copy(P0).addScaledVector(eW, .42 * Lc).addScaledVector(sd, .1 * Lc);
      P2.copy(P0).addScaledVector(eW, .25 * Lc).addScaledVector(DOWN, .8 * Lc).addScaledVector(sd, .3 * Lc + sw2).addScaledVector(sd2, sw1);
      for (let s = 0; s <= NS; s++) { const u = s / NS, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u, p = pts[s];
        p.set(0, 0, 0).addScaledVector(P0, a).addScaledVector(P1, b).addScaledVector(P2, d).addScaledVector(sd2, Math.sin(u * 9 + c.ph) * .022 * u);
        p.y = Math.max(p.y, floor + CR); }
      for (let s = 0; s <= NS; s++) pts[s].applyMatrix4(inv);
      for (const fr of frags) if (fr.c === ci) { T.subVectors(pts[fr.s + 1], pts[fr.s - 1]).normalize(); Bn.copy(DOWN).transformDirection(inv);
        fr.m.position.copy(pts[fr.s]).addScaledVector(Bn, .045); fr.m.quaternion.setFromUnitVectors(UP, T).multiply(qS.setFromEuler(eS.set(PI / 2, fr.spin, 0))); }
      Tp.subVectors(pts[NS], pts[NS - 1]).normalize(); pts[NS + 1].copy(pts[NS]); pts[NS + 2].copy(pts[NS]).addScaledVector(Tp, .04);
      tips[ci][0].copy(pts[NS + 2]).applyMatrix4(mw); tips[ci][1].copy(Tp).transformDirection(mw);
      // tube: parallel transport of the frame
      const base = ci * RINGS * VPR;
      for (let i = 0; i < RINGS; i++) { const ii = Math.min(i, NS); T.subVectors(pts[Math.min(ii + 1, NS)], pts[Math.max(ii - 1, 0)]); if (T.lengthSq() < 1e-10) T.copy(Tp); T.normalize();
        if (i === 0) { Nn.set(0, 0, 1).cross(T); if (Nn.lengthSq() < 1e-4) Nn.set(1, 0, 0).cross(T); Nn.normalize(); } else if (i <= NS) { Nn.addScaledVector(T, -Nn.dot(T)).normalize(); }
        Bn.crossVectors(T, Nn); const r = i <= NS ? CR : CR * .48;
        for (let j = 0; j < VPR; j++) { const ang = j / NR * PI * 2, cs = Math.cos(ang), sn = Math.sin(ang), k = base + i * VPR + j;
          q.copy(Nn).multiplyScalar(cs).addScaledVector(Bn, sn); posA.setXYZ(k, pts[i].x + q.x * r, pts[i].y + q.y * r, pts[i].z + q.z * r); norA.setXYZ(k, q.x, q.y, q.z); } } });
    posA.needsUpdate = norA.needsUpdate = true; cab.geometry.computeBoundingSphere(); }

  function sparksAt(k, t, floor) {
    const s3 = (arr, o, x, y, z) => { arr[o] = x; arr[o + 1] = y; arr[o + 2] = z; };
    const fk = 1 / Math.tan(ctx.camera.fov * PI / 360); sp.material.size = .04 * fk; tl.material.size = .024 * fk;
    for (let ci = 0; ci < n; ci++) { const [tip, dir] = tips[ci];
      const pos = (a, arr, o) => { P0.copy(tip).addScaledVector(q, a); P0.y -= 4.9 * a * a; if (P0.y < floor + .01) P0.y = floor + .01; P0.applyMatrix4(inv); s3(arr, o, P0.x, P0.y, P0.z); };
      for (let j = 0; j < KS; j++) { const id = ci * KS + j, ph = hash2(ci * 17.3 + seed, j * 3.1), life = .22 + .2 * hash2(j * 7.7, ci + seed * .3), x = t / life + ph, ei = Math.floor(x), age = (x - ei) * life;
        const rnd = m => hash2(ei * 1.37 + m * 7.1 + ci * 3.3, j * 5.7 + seed * .13), on = hash2(Math.floor((t - age) * 9) + ci * 5.1, seed + 2.2) < .82 ? 1 : 0;
        q.set(rnd(1) - .5, rnd(2) * .8 - .3, rnd(3) - .5).normalize().addScaledVector(dir, .5).normalize().multiplyScalar(1.2 + 1.6 * rnd(4));
        const f = age / life, b = Math.max(0, 1 - f) ** 1.2 * k * on;
        pos(age, spPos, id * 3); s3(spCol, id * 3, (7.5 - 1.5 * f) * b, (4.2 - 2.2 * f) * b, (1.4 - 1.2 * f) * b);
        for (let m = 0; m < NT; m++) { const o = (id * NT + m) * 3, w = 1 - (m + 1) / (NT + 1); pos(Math.max(0, age - .014 * (m + 1)), tlPos, o); s3(tlCol, o, 4.6 * b * w, 1.7 * b * w, .3 * b * w); }
        pos(age, trPos, id * 6); pos(Math.max(0, age - .06), trPos, id * 6 + 3); s3(trCol, id * 6, 4 * b, 1.8 * b, .4 * b); s3(trCol, id * 6 + 3, .6 * b, .15 * b, 0); } }
    for (const g of [spG, tlG, trG]) { g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; } }

  return { group, anchors, kit: K,
    set({ lamp = 'red', rip = 0, t = 0, sparks = 0, floor = 0 } = {}) {
      const gg = K.glow[lamp]; glow.visible = !!gg; if (gg && glow.geometry !== gg) glow.geometry = gg;
      if (chunk) chunk.visible = rip > .001;
      const on = rip > .03; cab.visible = on; sp.visible = tl.visible = tr.visible = on && sparks > .001; frags.forEach(fr => { fr.m.visible = on && rip > .25; }); if (!on) return;
      group.updateWorldMatrix(true, false); inv.copy(mw).invert(); cables(rip, t, floor); if (sparks > .001) sparksAt(sparks, t, floor); } };
}

// ── CRATER after a rip-out ──
export function hole(ctx, { seed = 3, r = .32 } = {}) {
  const group = new THREE.Group(); group.name = 'hole'; ctx.scene.add(group);
  const K = memo('s2_hole' + seed + r, () => { const R = rng(seed * 71 + 5), sh = [], clod = [];
    const pit = new THREE.CircleGeometry(r, 48), p = pit.attributes.position;
    for (let i = 1; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(y, x), k = 1 + .14 * Math.sin(a * 3 + seed) + .08 * Math.sin(a * 7 + 1.3 * seed); p.setXY(i, x * k, y * k); }
    pit.rotateX(-PI / 2); pit.translate(0, .004, 0);
    for (let i = 0; i < 12; i++) { const a = (i + R() * .6) / 12 * PI * 2, s = new THREE.Shape(), m = 6, rr = .06 + R() * .07;
      for (let j = 0; j < m; j++) { const b = j / m * PI * 2, q = rr * (.65 + R() * .5); j ? s.lineTo(Math.cos(b) * q * 1.4, Math.sin(b) * q) : s.moveTo(Math.cos(b) * q * 1.4, Math.sin(b) * q); }
      const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 1 });
      g.rotateX(-PI / 2); g.rotateY(PI / 2); g.rotateZ(-(.2 + R() * .35)); g.translate(r * 1.12 + rr * .7, -.012, 0); g.rotateY(-a); sh.push(g); }
    for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = r * (1.2 + R() * 1.6), g = new THREE.DodecahedronGeometry(.018 + R() * .03, 0); g.translate(Math.cos(a) * d, .01, Math.sin(a) * d); clod.push(g); }
    const stubs = CAB_COL.slice(0, 3).map((_, i) => { const a = i * 2.1 + .4, x = Math.cos(a) * .07, z = Math.sin(a) * .07;
      return G.tube([[x, -.04, z], [x * 1.4, .06, z * 1.4], [x * 2.2 + .02, .13 + i * .02, z * 2.2]], CR, 8); });
    return { pit, shards: G.merge(sh), clods: G.merge(clod), stubs }; });
  const pitTex = memo('s2_pitTex', () => canvas(256, 256, (g, w) => { const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, '#080706'); gr.addColorStop(.55, '#15110e'); gr.addColorStop(.85, '#2e241c'); gr.addColorStop(1, '#4a3a2c'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }));
  const crackTex = memo('s2_crackTex', () => canvas(512, 512, (g, w) => { const c = w / 2, R = rng(91), rp = c * .3;
    const gr = g.createRadialGradient(c, c, rp * .9, c, c, c * .62); gr.addColorStop(0, 'rgba(70,52,38,.75)'); gr.addColorStop(1, 'rgba(70,52,38,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(18,18,20,.9)'; g.lineCap = 'round';
    for (let i = 0; i < 11; i++) { let a = i / 11 * 6.28 + R() * .4, r = rp, x = c + Math.cos(a) * r, y = c + Math.sin(a) * r, lw = 5;
      const len = c * (.45 + R() * .5); g.beginPath(); g.moveTo(x, y);
      while (r < len) { a += (R() - .5) * .7; r += 10 + R() * 14; x = c + Math.cos(a) * r; y = c + Math.sin(a) * r; g.lineWidth = lw; g.lineTo(x, y); g.stroke(); g.beginPath(); g.moveTo(x, y); lw = Math.max(1, lw * .82);
        if (R() < .18) { const b = a + (R() - .5) * 1.6; g.lineTo(x + Math.cos(b) * 24, y + Math.sin(b) * 24); g.stroke(); g.beginPath(); g.moveTo(x, y); } } } }));
  const pitM = memo('s2_pitM', () => new THREE.MeshStandardMaterial({ map: pitTex, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const crM = memo('s2_crM', () => { const m = ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: crackTex, roughness: .95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); return m; });
  const dec = new THREE.Mesh(at(new THREE.PlaneGeometry(r * 3.4, r * 3.4), 0, .002, 0, -PI / 2), crM); dec.receiveShadow = true; dec.renderOrder = 1;
  group.add(dec, mesh(K.pit, pitM, false), mesh(K.shards, MAT.asphalt()), mesh(K.clods, M.matte('#5a4636', .95)));
  K.stubs.forEach((g, i) => group.add(mesh(g, memo('s2_stub' + i, () => new THREE.MeshStandardMaterial({ color: C(CAB_COL[[0, 4, 2][i]]), roughness: .4 })))));
  return { group, anchors: { center: obj(0, 0, 0) }, set() {} };
}

// ── GANTRY (lattice girder on two lattice columns) with 4 heads ──
export function gantry(ctx, { span = L.GANTRY.span, n = 4 } = {}) {
  const group = new THREE.Group(); group.name = 'gantry'; ctx.scene.add(group);
  const y0 = 5.5, y1 = 6.2, zf = .26, rc = .045, rd = .022;
  const geo = memo('s2_gantry' + span, () => { const P = [], cw = .46, Hc = y1 + .06, Q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const sx of [-1, 1]) { const x0 = sx * span / 2, c = Q4.map(([a, b]) => [x0 + a * cw / 2, b * cw / 2]);
      for (const [x, z] of c) P.push(bar([x, .04, z], [x, Hc, z], rc, 12));
      const st = .5, nn = Math.floor((Hc - .3) / st);
      for (let f = 0; f < 4; f++) { const [ax, az] = c[f], [bx, bz] = c[(f + 1) % 4];
        for (let i = 0; i < nn; i++) { const ya = .25 + i * st, yb = ya + st; P.push(i % 2 ? bar([ax, ya, az], [bx, yb, bz], rd, 6) : bar([bx, ya, bz], [ax, yb, az], rd, 6)); if (i % 3 === 0) P.push(bar([ax, ya, az], [bx, ya, bz], rd, 6)); } }
      P.push(at(G.rbox(.8, .04, .8, .008), x0, .02, 0), at(G.rbox(cw + .14, .03, cw + .14, .006), x0, Hc + .015, 0));
      for (const [a, b] of Q4) P.push(at(new THREE.CylinderGeometry(.042, .042, .006, 12), x0 + a * .32, .043, b * .32), at(hexn(.03, .028), x0 + a * .32, .058, b * .32), at(new THREE.CylinderGeometry(.014, .014, .05, 8), x0 + a * .32, .085, b * .32)); }
    const xa = -span / 2 - .25, xb = span / 2 + .25;
    for (const y of [y0, y1]) for (const z of [-zf, zf]) P.push(bar([xa, y, z], [xb, y, z], rc, 12));
    const pn = Math.round((xb - xa) / .7), dx = (xb - xa) / pn;
    for (let i = 0; i <= pn; i++) { const x = xa + i * dx;
      for (const z of [-zf, zf]) { if (i < pn) P.push(i % 2 ? bar([x, y0, z], [x + dx, y1, z], rd, 6) : bar([x, y1, z], [x + dx, y0, z], rd, 6)); if (i % 2 === 0 || i === pn) P.push(bar([x, y0, z], [x, y1, z], rd, 6)); }
      P.push(bar([x, y0, -zf], [x, y0, zf], rd, 6), bar([x, y1, -zf], [x, y1, zf], rd, 6)); }
    for (const x of [xa, xb]) P.push(at(G.rbox(.02, y1 - y0 + .15, 2 * zf + .15, .005), x, (y0 + y1) / 2, 0));
    return mUV(G.merge(P)); });
  group.add(mesh(geo, MAT.galv()));
  const signals = [...Array(n)].map((_, i) => { const s = signal(ctx, { seed: 40 + i, pole: false }); group.add(s.group);
    s.group.position.set((i - (n - 1) / 2) * (span - 2) / n, (y0 + y1) / 2, zf + rc + .14); return s; });
  return { group, signals, anchors: { heads: signals.map(s => s.anchors.head) },
    set(o = {}) { signals.forEach(s => s.set(o)); } };
}

// ── SIGNS: pictogram atlas 4 × 2 cells of 512 px = .72 m; the last cell = grey back. Each sign = 1 mesh with one material ──
const SS = .72, SIGN = { arrow: [0, 'round'], ring: [1, 'round'], warn: [2, 'tri'], yield: [3, 'inv'], bike: [4, 'square'] };
const KINDS = { a: ['ring', 'bike', 'warn', 'yield'], b: ['arrow', 'ring', 'warn', 'yield', 'bike'], c: ['arrow', 'warn', 'yield'] };
const TRI_A = .7, TRI_H = TRI_A * Math.sqrt(3) / 2, TRI_CY = -TRI_H / 2 + TRI_H / 3, SIGN_GU = [.875, .25];
const triPts = (s, dn, cy) => [0, 1, 2].map(j => { const a = (dn ? -PI / 2 : PI / 2) + j * 2 * PI / 3, r = TRI_H * 2 / 3 * s; return [Math.cos(a) * r, cy + Math.sin(a) * r]; });
const signTex = () => memo('s2_signTex', () => canvas(2048, 1024, (g) => { const k = 512 / SS, blue = '#1d5cb4', red = '#cc2622', wh = '#f3f3ee', bk = '#141416';
  g.fillStyle = '#a2a6ab'; g.fillRect(0, 0, 2048, 1024);
  const cell = (i, f) => { g.save(); g.translate((i % 4) * 512 + 256, Math.floor(i / 4) * 512 + 256); g.scale(k, -k); f(); g.restore(); };
  const poly = (P, col) => { g.beginPath(); P.forEach((p, j) => { const x = p.x ?? p[0], y = p.y ?? p[1]; if (j) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.fillStyle = col; g.fill(); };
  const circ = (r, col, x = 0, y = 0) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = col; g.fill(); };
  const tri = (s, col, dn) => poly(rpoly(triPts(s, dn, dn ? -TRI_CY : TRI_CY), .05 * s).getPoints(12), col);
  cell(0, () => { circ(.3, wh); circ(.286, blue); poly([[-.2, .042], [.03, .042], [.03, .13], [.21, 0], [.03, -.13], [.03, -.042], [-.2, -.042]], wh); });
  cell(1, () => { circ(.3, wh); circ(.293, red); circ(.212, wh); });
  cell(2, () => { tri(1, wh); tri(.95, red); tri(.64, wh); poly([[-.03, TRI_CY + .165], [.03, TRI_CY + .165], [.017, TRI_CY - .015], [-.017, TRI_CY - .015]], bk); circ(.029, bk, 0, TRI_CY - .072); });
  cell(3, () => { tri(1, wh, true); tri(.95, red, true); tri(.62, wh, true); });
  cell(4, () => { poly(rrect(.6, .6, .05).getPoints(12), wh); poly(rrect(.572, .572, .04).getPoints(12), blue); g.scale(1, -1); drawBike(g, 1.08, '#ffffff', .034); }); }));
function signShape(type) { if (type === 'round') { const s = new THREE.Shape(); s.absarc(0, 0, .3, 0, PI * 2, false); return s; }
  return type === 'tri' ? rpoly(triPts(1, false, TRI_CY), .05) : type === 'inv' ? rpoly(triPts(1, true, -TRI_CY), .05) : rrect(.6, .6, .05); }
const signGeo = name => memo('s2_sign' + name, () => { const [cell, type] = SIGN[name], sh = signShape(type), cx = cell % 4, cy = Math.floor(cell / 4), flat = type === 'round' || type === 'square';
  const gu = g => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, SIGN_GU[0], SIGN_GU[1]); return g; };
  const body = new THREE.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 2, curveSegments: 40 }); body.translate(0, 0, -.016);
  const face = new THREE.ShapeGeometry(sh, 40), p = face.attributes.position, uv = face.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (cx + .5 + p.getX(i) / SS) / 4, 1 - (cy + .5 - p.getY(i) / SS) / 2);
  face.translate(0, 0, .0015); const yc = type === 'tri' ? TRI_CY : type === 'inv' ? -TRI_CY : 0, back = [at(G.rbox(.09, .045, .04, .006), 0, yc, -.04)];
  for (const sy of [-1, 1]) back.push(at(G.rbox(flat ? .46 : .26, .026, .014, .004), 0, yc + sy * .09, -.026));
  return { geo: G.merge([gu(body), face, ...back.map(gu)]), h: flat ? .6 : TRI_H }; });

export function signs(ctx, { kind = 'a', h = 3.55 } = {}) {
  const group = new THREE.Group(); group.name = 'signs'; ctx.scene.add(group);
  const list = KINDS[kind] || KINDS.a, SLOT = [[-.34, 3.2], [.34, 3.2], [-.34, 2.53], [.34, 2.53], [0, 1.87]], slots = list.length === 3 ? [SLOT[0], SLOT[1], [0, 2.53]] : SLOT.slice(0, list.length);
  const faceM = memo('s2_signFace', () => new THREE.MeshPhysicalMaterial({ map: signTex(), roughness: .34, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .9 }));
  const st = memo('s2_signPole' + kind + h, () => { const P = [latH([[0, 0], [.035, 0], [.035, h - .012], [.028, h], [0, h + .006]], 18), latH([[.035, 0], [.05, 0], [.05, .05], [.035, .07]], 18)], rows = [...new Set(slots.map(s => s[1]))];
    for (const y of rows) { const two = slots.filter(s => s[1] === y).length > 1; P.push(latH([[.036, -.028], [.044, -.028], [.044, .028], [.036, .028]], 18).translate(0, y, 0));
      if (two) P.push(bar([-.4, y, .045], [.4, y, .045], .016, 8)); else P.push(at(G.rbox(.04, .04, .05, .006), 0, y, .045)); }
    return cylUV(G.merge(P)); });
  group.add(mesh(st, MAT.pole()));
  const items = list.map((name, i) => { const S = signGeo(name), [x, y] = slots[i], m = mesh(S.geo, faceM); m.position.set(x, y, .075); group.add(m); return { g: m, x, y, z: .075 }; });
  return { group, anchors: { top: obj(0, h, 0) },
    set({ fly = 0 } = {}) { items.forEach((it, i) => { const d = i * .07, p = clamp((fly - d) / (1 - .07 * (items.length - 1))), q = Math.pow(p, 1.6), g = it.g;
      const shake = p > 0 && p < .1 ? Math.sin(p * 220) * .04 * (1 - p / .1) : 0;
      g.position.set(it.x + q * (2.2 + (i % 2) * .9) + Math.sin(p * 5 + i) * .25 * p, it.y + q * (7 + i * 1.3) + Math.sin(p * 14 + i * 2) * .06 * p, it.z - q * (1.4 + i * .45));
      g.rotation.set(-p * 1.1 + Math.sin(p * 18 + i) * .25 * p, p * (1.2 + i * .35), Math.sin(p * 11 + i * 1.7) * .5 * p + shake); }); } };
}

// ── RAILING, BOLLARD, PUSH BUTTON ──
export function railing(ctx, { len = 4, h = 1.0 } = {}) {
  const group = new THREE.Group(); group.name = 'railing'; ctx.scene.add(group);
  const geo = memo('s2_rail' + len + h, () => { const P = [], hl = len / 2, rr = .14, pts = [];
    pts.push(new V3(-hl, 0, 0), new V3(-hl, h * .5, 0));
    for (let k = 0; k <= 8; k++) { const a = k / 8 * PI / 2; pts.push(new V3(-hl + rr - rr * Math.cos(a), h - rr + rr * Math.sin(a), 0)); }
    pts.push(new V3(0, h, 0));
    for (let k = 0; k <= 8; k++) { const a = k / 8 * PI / 2; pts.push(new V3(hl - rr + rr * Math.sin(a), h - rr + rr * Math.cos(a), 0)); }
    pts.push(new V3(hl, h * .5, 0), new V3(hl, 0, 0));
    P.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 160, .03, 10, false));
    P.push(bar([-hl, .1, 0], [hl, .1, 0], .022, 10), bar([-hl, h - .09, 0], [hl, h - .09, 0], .016, 8));
    const np = Math.max(1, Math.ceil(len / 2)), posts = [];
    for (let i = 0; i <= np; i++) posts.push(-hl + i * len / np);
    posts.slice(1, -1).forEach(x => P.push(bar([x, 0, 0], [x, h, 0], .03, 10)));
    posts.forEach(x => P.push(at(G.rbox(.14, .012, .14, .004), x, .006, 0)));
    for (let x = -hl + .1; x < hl - .06; x += .11) if (posts.every(px => Math.abs(px - x) > .05)) P.push(bar([x, .1, 0], [x, h - .09, 0], .011, 6));
    return mUV(G.merge(P)); });
  group.add(mesh(geo, MAT.galv()));
  return { group, anchors: { top: obj(0, h, 0) }, set() {} };
}

export function bollard(ctx, { striped = false } = {}) {
  const group = new THREE.Group(); group.name = 'bollard'; ctx.scene.add(group);
  const body = memo('s2_boll', () => G.lathe([[0, 0], [.085, 0], [.085, .012], [.078, .02], [.078, .82], [.074, .86], [.06, .89], [.035, .905], [0, .91]], 28));
  const bands = memo('s2_bollB' + striped, () => G.merge((striped ? [[.2, .33], [.46, .59], [.72, .82]] : [[.73, .8]]).map(([a, b]) => G.lathe([[.0795, a], [.0805, a + .004], [.0805, b - .004], [.0795, b]], 28))));
  group.add(mesh(body, M.paint('#17181b', { rough: .45, coat: .6, deep: .95 })), mesh(bands, MAT.white()));
  return { group, anchors: { top: obj(0, .91, 0) }, set() {} };
}

export function pushButton(ctx) {
  const group = new THREE.Group(); group.name = 'pushButton'; ctx.scene.add(group);
  const tex = memo('s2_pbTex', () => canvas(128, 256, (g) => { g.fillStyle = '#f2c21a'; g.fillRect(0, 0, 128, 256);
    g.fillStyle = '#18181a'; g.beginPath(); g.roundRect(16, 20, 96, 64, 8); g.fill(); [36, 64, 92].forEach(x => { g.fillStyle = '#5a1a12'; g.beginPath(); g.arc(x, 52, 9, 0, 7); g.fill(); });
    g.fillStyle = '#18181a'; g.beginPath(); g.roundRect(30, 112, 68, 68, 34); g.fill();
    g.save(); g.translate(64, 220); g.fillStyle = '#18181a'; g.beginPath(); g.arc(0, -16, 6, 0, 7); g.fill(); g.lineWidth = 7; g.lineCap = 'round'; g.strokeStyle = '#18181a';
    g.beginPath(); g.moveTo(0, -8); g.lineTo(-2, 6); g.lineTo(-10, 18); g.moveTo(-2, 6); g.lineTo(8, 18); g.moveTo(-10, -2); g.lineTo(0, -6); g.lineTo(9, 2); g.stroke(); g.restore(); }));
  const yel = M.paint('#f2c21a', { rough: .35, coat: .5, deep: .9 });
  group.add(mesh(G.lathe([[0, 0], [.04, 0], [.04, 1.3], [.03, 1.32], [0, 1.325]], 16), M.paint('#17181b', { rough: .45, coat: .6, deep: .95 })));
  const box = mesh(G.rbox(.15, .32, .1, .02), yel); box.position.set(0, 1.08, .085); group.add(box);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.13, .26), memo('s2_pbFace', () => new THREE.MeshPhysicalMaterial({ map: tex, roughness: .4, clearcoat: .5 }))); face.position.set(0, 1.08, .1355); group.add(face);
  const btn = mesh(at(new THREE.CylinderGeometry(.022, .024, .02, 24), 0, 0, 0, PI / 2), MAT.galv()); btn.position.set(0, 1.08 + (128 - 146) / 256 * .26, .143); group.add(btn);
  for (const y of [.95, 1.2]) group.add(mesh(at(new THREE.CylinderGeometry(.05, .05, .03, 16), 0, y, 0), MAT.galv()));
  return { group, anchors: { button: btn }, set() {} };
}

// module interface: build(ctx, { kind, origin, rot, ...opts }) → the item (placed at origin, turned by rot) + cams around it
export async function build(ctx, { kind = 'signal', origin = [0, 0, 0], rot = 0, ...o } = {}) {
  const it = ({ signal, hole, gantry, signs, railing, bollard, pushButton })[kind](ctx, o); it.group.position.set(origin[0], origin[1], origin[2]); it.group.rotation.y = rot;
  const [x, y, z] = origin, f = [Math.sin(rot), Math.cos(rot)], s = [Math.cos(rot), -Math.sin(rot)], h = kind === 'gantry' ? 5.8 : kind === 'signal' ? 2.4 : 1.2, d = kind === 'gantry' ? 16 : 4;
  const P = (a, b, yy) => [x + f[0] * a + s[0] * b, y + yy, z + f[1] * a + s[1] * b];
  it.cams = { front: [...P(d, d * .3, 1.6), ...P(0, 0, h), 50], side: [...P(d * .4, d, 1.7), ...P(0, 0, h * .8), 50], low: [...P(d * .6, -d * .25, .6), ...P(0, 0, h * 1.1), 60], back: [...P(-d, -d * .4, 2.2), ...P(0, 0, h), 50] };
  return it;
}

// demo ?m=props/street_furniture (light town_mid on a plain ground; fronts face +X, as the hero signal of the town in the noon sun)
//   t0 ripped-out signal with its crater, low camera · t1 heads close up, red / green · t2 ripped signal with roots · t3 gantry · t4 sign cluster, signal, railing, bollards, push button
//   · t5 = t0 in town_gold. ?view=<index> pins one view.
export async function demo(ctx) {
  const sky = await TK.townSky(ctx, ['town_mid', 'town_gold'], { hemi: false });
  ctx.scene.add(new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .38));
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), M.matte('#8e8b87', .92)); gr.rotation.x = -PI / 2; gr.receiveShadow = true; ctx.scene.add(gr);
  const V = [...Array(5)].map(() => { const g = new THREE.Group(); ctx.scene.add(g); return g; }), put = (v, o, x, y, z, ry = 0) => { V[v].add(o.group); o.group.position.set(x, y, z); o.group.rotation.y = ry; return o; }, F = PI / 2;
  const s0 = put(0, signal(ctx, { seed: 1, ped: true }), .05, .5, .1, F); s0.group.rotation.z = -.1; put(0, hole(ctx), 0, 0, 0);
  const a1 = put(1, signal(ctx, { seed: 2, bike: true, ped: true }), 0, 0, -.33, F), b1 = put(1, signal(ctx, { seed: 3 }), 0, 0, .33, F);
  const s2 = put(2, signal(ctx, { seed: 4 }), .1, 1.0, .1, F + .5); s2.group.rotation.z = .3; put(2, hole(ctx, { seed: 5 }), 0, 0, 0);
  const ga = put(3, gantry(ctx, { span: L.GANTRY.span }), 0, 0, 0, F);
  const sg = put(4, signs(ctx, { kind: 'b' }), 0, 0, .2, F), s4 = put(4, signal(ctx, { seed: 6, bike: true, ped: true }), 0, 0, -1.3, F);
  put(4, railing(ctx, { len: 2.6 }), -.9, 0, .2, F); put(4, bollard(ctx, {}), 1.1, 0, -.55); put(4, bollard(ctx, { striped: true }), 1.1, 0, 1.75); put(4, pushButton(ctx), .5, 0, 1.2, F);
  const views = [[[3.3, 1.3, -.5], [0, 1.95, 0], 64], [[2.6, 2.3, -.55], [0, 2.42, 0], 46], [[2.4, 2.0, -1.5], [0, .95, .05], 52], [[9, 1.7, -15], [0, 4.0, -3], 64], [[6.6, 1.9, -2.2], [0, 1.9, .2], 50], [[3.3, 1.3, -.5], [0, 1.95, 0], 64]], VIS = [0, 1, 2, 3, 4, 0];
  const pin = ctx.Q.get('view'); let cur = '';
  return { dur: views.length, update(t) { const k = pin != null ? +pin : clamp(Math.floor(t + 1e-6), 0, views.length - 1), st = k === 5 ? 'town_gold' : 'town_mid', tt = t + .37;
    if (st !== cur) { cur = st; sky.use(st); const c = ctx.sun.shadow.camera, h = 16; Object.assign(c, { left: -h, right: h, top: h, bottom: -h }); c.updateProjectionMatrix(); ctx.sun.shadow.normalBias = .012; }
    V.forEach((g, i) => { g.visible = i === VIS[k]; }); ctx.setCam(...views[k]); ctx.setFocus(8, { max: 0 });
    s0.set({ lamp: 'red', rip: 1, t: tt, sparks: 1 }); a1.set({ lamp: 'red', t }); b1.set({ lamp: 'green', t }); s2.set({ lamp: 'amber', rip: 1, t: tt, sparks: 1 }); ga.set({ lamp: 'green', t }); sg.set({ fly: 0 }); s4.set({ lamp: 'green', t }); } };
}
