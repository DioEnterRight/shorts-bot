// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/rifle.js: the two bolt-action rifles of the winter war (1939–40), modelled in code in real metres; a pure pose (nothing depends on time).
//   rifle(ctx, { scoped: false })  Finnish M/28-30 (1.19 m): arctic-birch stock with a finger splice under the rear sight, heavy stepped barrel, front sight between two guard ears,
//                                  straight bolt handle with a ball, iron sights only (the hero's rifle)
//   rifle(ctx, { scoped: true })   Soviet 91/30 sniper rifle (1.232 m): dark red-brown stock, bent bolt handle, hooded front sight, PE scope on a side mount (the hunter's rifle)
// LOCAL FRAME: origin = centre of the butt plate (its rear face), +X toward the muzzle, +Y up, the bolt handle sticks out to +Z (the shooter's right). The BORE axis is parallel to X at
//   BORE_Y = 0.09 m above the butt centre (muzzle = [len, BORE_Y, 0]); r.place(butt, muzzle, roll) puts the butt and the muzzle on two world points.
// build(ctx, o) = rifle(ctx, o) → { group, len, bolt, sling, scope?, round, materials, state, park, geo, anchors, setBolt(k), setSlide(s), setHandle(h), setAction(s, h), setFrost(k), setSling(a),
//     setRound(on), setFeed(on), loadRound(obj, { axis }), roundFrame(s), stockAt(x), setScopeBroken?(on), place(butt, muzzle, roll) }
//   anchors (Object3D children of the group; anchors.muzzle.getWorldPosition(v) gives the world point): muzzle, breech, chamber, eject, window, follower, sightFront (= frontSight), sightRear,
//     rearNotch, cheek, grip, handguard, slingFront, slingRear, boltKnob and boltFace (both move with the bolt), lens (scoped only, faces +X), round (the fed round, see setFeed)
//   options: chunk = stock thickness below the bore: 1 = true scale, a number = the same factor everywhere, { butt, mid, x0, x1 } = a profile along the length; default for the iron-sight rifle
//              { butt 1.15 → mid 1.8 } (a true-scale rifle looks like a stick in a puppet's hands; the bore, sights, receiver and bolt stay exactly in place), 1 for the scoped rifle.
//            macro = true adds the inside of the loading window for close-ups under 20 cm (follower plate with its rib, magazine walls, feed ramp, bevelled chamber mouth, firing-pin hole)
//              and lets the frost crystals sparkle in the sun.
//   setBolt(k): 0 locked · 0 → .25 handle up 90° (the cocking piece moves back 6 mm) · .25 → .6 bolt 9 cm back (chamber and the brass round visible) · .6 → 1 stays open. Linear: a film eases it.
//   setSlide(s) / setHandle(h) drive the two motions separately (0–1 each); setFeed(on) shows a round riding on the bolt face: parked on the follower with its tip in the chamber mouth,
//     the bolt face pushes it up into the bore as s → 0. loadRound(obj) puts another round there ({ group } of props/cartridge.js: axis 'y', or of cartridge() below: axis 'x').
//   setFrost(k): 0–1 hoar frost on faces that point up in world space · setSling(a): swing of the sling about the line between its two stock holes (rad; 0 = hangs down in the rifle plane;
//     sling.visible = false hides it) · setRound(on): the round in the magazine (seen only with the bolt open) · setScopeBroken(on) (scoped only): bent front ring and glass shards instead of the lens.
//   stockAt(x) → { top, bot, a, yc }: stock cross-section at x after the thickening (hand grips of a rig); roundFrame(s) → { pos, axis, quat } of the fed round for bolt travel s.
// cartridge(ctx) / casing(ctx) → { group, len, mesh }: simple 7.62×53R round (77 mm) and empty case (53.5 mm); axis X, origin at the middle, bullet / case mouth to +X (props/cartridge.js has the hero round).
// mitten(ctx) → { group, r, mesh }: white knitted mitten as a soft ball hand (radius about 5.5 cm); origin at the ball centre, cuff to −X, thumb on the +Z side.
// Materials: vertex-coloured MeshStandardMaterial (painted wood with a canvas grain texture, blued and bright steel, brass) with one shared frost layer (onBeforeCompile), sling and knit from canvas textures.
//   Base colours are slightly desaturated because the grade adds saturation. No maker marks: the receiver ring carries a plain arrow stamp, a serial number and a year.
// demo(ctx): sheet on world/showcase.js; the views are listed above demo() at the end of the file.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, fbm, clamp, lerp, sst, canvasTex } from '../core/util.js';

const { PI, sin, cos, abs, sqrt, hypot, min, max, pow, atan2, asin, floor } = Math, TAU = PI * 2;
const V2 = THREE.Vector2, V3 = THREE.Vector3;
const PAL = { brass: '#a88d55', brassDark: '#77633a', brassLight: '#d8c08a', lens: '#7fb4e6', white: '#f1ede2' };   // palette of the source world (sRGB)
export const BORE_Y = .090;                                   // bore axis above the centre of the butt plate
const BY = BORE_Y, TRAVEL = .09, ULEN = 1.04;                 // bolt travel, stock length in the wood texture (u = x / ULEN)
const X_SPLICE = .688, X_BAND1 = .838, X_BAND2 = 1.052, X_TIP = 1.068;   // finger splice of the stock, barrel bands, end of the fore-end (57.5 %, 70 %, 88 %, 90 % of the length)
const X_REC0 = .388, X_BR1 = .425, X_BREECH = .512, X_REC1 = .574, X_H = .434;   // receiver: rear end, end of the bridge, chamber face, front end; bolt handle

// ── colours ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const C = hex => new THREE.Color(hex);
const des = (hex, k = .12, g = 1) => { const c = C(hex), l = .2126 * c.r + .7152 * c.g + .0722 * c.b; return c.lerp(new THREE.Color(l, l, l), k).multiplyScalar(g); };   // reduced saturation (the grade adds it back)
const BLUE = des('#444a56', .35), BLUE_D = des('#2f333b', .35), BLUE_HI = des('#929aa7', .35), BAND = des('#5e6470', .35), BRIGHT = des('#a2a9b2', 0), BRIGHT_HI = des('#dde1e7', 0), BRIGHT_D = des('#6c737c', 0);
const BRASS = des(PAL.brass, .1), BRASS_HI = des(PAL.brassLight, .1), BRASS_D = des(PAL.brassDark, .1), COPPER = des('#b0744e', .15), BLACK = C('#08090b');

// ── small geometry helpers ──────────────────────────────────────────────────────────────────────────────────────────────
function pchip(keys) {                                        // monotone cubic curve through points [[x, y]…] (no overshoot)
  const n = keys.length, xs = keys.map(k => k[0]), ys = keys.map(k => k[1]), d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return ys[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + ys[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}
const bell = (x, a, b, e = .01) => sst(a - e, a + e, x) * (1 - sst(b - e, b + e, x));   // 1 between a and b with soft edges
// profile [[axis, r, f?]…] → points with rounded corners (f = fillet radius; 0 = sharp edge: the point is doubled)
function prof(pts, r0 = .0006, n = 2) {
  const out = [];
  pts.forEach((p, i) => { const f = p[2] ?? r0; if (i === 0 || i === pts.length - 1) { out.push([p[0], p[1]]); return; } if (!f) { out.push([p[0], p[1]], [p[0], p[1]]); return; }
    const a = pts[i - 1], c = pts[i + 1], la = hypot(a[0] - p[0], a[1] - p[1]), lc = hypot(c[0] - p[0], c[1] - p[1]); if (la < 1e-7 || lc < 1e-7) { out.push([p[0], p[1]]); return; }
    const ra = min(f, la * .45) / la, rc = min(f, lc * .45) / lc, A = [p[0] + (a[0] - p[0]) * ra, p[1] + (a[1] - p[1]) * ra], B = [p[0] + (c[0] - p[0]) * rc, p[1] + (c[1] - p[1]) * rc];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); } });
  return out;
}
// solid of revolution from points [axis, r] about the axis 'x' | 'y' | 'z' (the axis value must grow for faces to point out; a falling axis = an inner wall)
function rev(pts, seg = 28, axis = 'x') { const g = new THREE.LatheGeometry(pts.map(p => new V2(max(p[1], 1e-5), p[0])), seg); return axis === 'x' ? g.rotateZ(-PI / 2) : axis === 'z' ? g.rotateX(PI / 2) : g; }
const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * cos(a), cy + r * sin(a)]; });
const area2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };
const loop = (pts, T = THREE.Shape) => { const p = area2(pts) < 0 ? pts.slice().reverse() : pts, s = new T(); p.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); s.closePath(); return s; };   // always counter-clockwise
const shp = (pts, holes = []) => { const s = loop(pts); for (const h of holes) s.holes.push(loop(h, THREE.Path)); return s; };
const zy = pts => pts.map(p => [-p[0], p[1]]);                // points (z, y) → shape plane for extX
function ext(shape, d, bv, crease) { const bt = min(bv, d * .3), g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * bt, bevelEnabled: bt > 0, bevelThickness: bt, bevelSize: bt, bevelOffset: -bt, bevelSegments: 1, curveSegments: 8, steps: 1 }); g.translate(0, 0, bt); return toCreasedNormals(g, crease); }
const extX = (pts, x0, x1, bv = .0006, holes = [], crease = .5) => ext(shp(zy(pts), holes.map(zy)), x1 - x0, bv, crease).rotateY(PI / 2).translate(x0, 0, 0);   // shape (z, y) extruded along X
const extZ = (pts, z0, z1, bv = .0006, holes = [], crease = .5) => ext(shp(pts, holes), z1 - z0, bv, crease).translate(0, 0, z0);                                // shape (x, y) extruded along Z
const box = (sx, sy, zParam, x, y, z, r = .0008) => new RoundedBoxGeometry(sx, sy, zParam, 2, min(r, sx * .45, sy * .45, zParam * .45)).translate(x, y, z);
const spl = (pts, n) => new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], 0)), false, 'centripetal').getPoints(n).map(p => [p.x, p.y]);
function outline(cl, hw, cap = 0) {                           // band around a centre line: hw = half thickness (number or function of 0–1), cap = rounded end
  const n = cl.length, A = [], B = []; let tip = null;
  for (let i = 0; i < n; i++) { const p = cl[max(0, i - 1)], q = cl[min(n - 1, i + 1)], tx = q[0] - p[0], ty = q[1] - p[1], l = hypot(tx, ty) || 1, h = typeof hw === 'function' ? hw(i / (n - 1)) : hw;
    A.push([cl[i][0] - ty / l * h, cl[i][1] + tx / l * h]); B.push([cl[i][0] + ty / l * h, cl[i][1] - tx / l * h]); if (i === n - 1 && cap) tip = [cl[i][0] + tx / l * h * cap, cl[i][1] + ty / l * h * cap]; }
  return tip ? [...A, tip, ...B.reverse()] : [...A, ...B.reverse()];
}
// mirror through the XY plane (z → −z) keeping the face winding
function mirZ(g, s = -1) { if (s > 0) return g; g.scale(1, 1, -1); if (g.index) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } }
  else for (const a of Object.values(g.attributes)) { const n = a.itemSize, arr = a.array; for (let k = 0; k < a.count; k += 3) for (let q = 0; q < n; q++) { const i1 = (k + 1) * n + q, i2 = (k + 2) * n + q, t = arr[i1]; arr[i1] = arr[i2]; arr[i2] = t; } } return g; }
const prep = g => { const y = g.index ? g.toNonIndexed() : g, n = y.attributes.position.count; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) y.deleteAttribute(k);
  if (!y.attributes.uv) y.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); if (!y.attributes.color) y.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.filter(Boolean).map(prep), false);
const _p = new V3(), _n = new V3(), _c = new THREE.Color();
function paint(g, fn) { const P = g.attributes.position, N = g.attributes.normal, c = new Float32Array(P.count * 3);                                       // vertex colours: fn(position, normal) → THREE.Color
  for (let i = 0; i < P.count; i++) { _p.fromBufferAttribute(P, i); _n.fromBufferAttribute(N, i); const k = fn(_p, _n); c[i * 3] = k.r; c[i * 3 + 1] = k.g; c[i * 3 + 2] = k.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
// bevelled / rounded edge of a part: mode = axis of extrusion or revolution ('x' | 'y' | 'z'), 'box' = box with rounded edges
const edgeK = (n, mode) => { if (mode === 'box') return sst(.04, .28, 1 - max(abs(n.x), abs(n.y), abs(n.z))); const a = abs(mode === 'z' ? n.z : mode === 'y' ? n.y : n.x); return sst(.15, .6, min(a, sqrt(max(0, 1 - a * a)))); };
const metal = (g, base = BLUE, { mode = 'x', edge = .55, hi = BLUE_HI, shade = .2, top = .22 } = {}) => paint(g, (p, n) => _c.copy(base).lerp(hi, min(1, edge * edgeK(n, mode) + top * max(0, n.y) * max(0, n.y))).multiplyScalar(1 + shade * n.y));   // steel: worn, lighter edges
// surface from rings of points [x, y, z] (the same count in each); probe = [i, j, nx, ny, nz]: the normal at vertex (i, j) must point this way
function grid(rings, { uv, probe } = {}) {
  const n = rings.length, K = rings[0].length, pos = new Float32Array(n * K * 3), uvs = new Float32Array(n * K * 2), idx = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < K; j++) { const p = rings[i][j], o = i * K + j; pos[o * 3] = p[0]; pos[o * 3 + 1] = p[1]; pos[o * 3 + 2] = p[2]; const t = uv ? uv(i, j, p) : [i / (n - 1), j / (K - 1)]; uvs[o * 2] = t[0]; uvs[o * 2 + 1] = t[1]; }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + 1, c = a + K, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (probe) { const o = probe[0] * K + probe[1], N = g.attributes.normal; if (N.getX(o) * probe[2] + N.getY(o) * probe[3] + N.getZ(o) * probe[4] < 0) { for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); } }
  return g;
}
function weld(g, K, rows) { const N = g.attributes.normal; for (const i of rows) { const a = i * K, b = a + K - 1, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } return g; }   // ring seam: shared normal
// slotted screw: head r, height h, axis dir (out of the surface), pos = centre of the head base → [steel, dark slot]
function screw(r, h, pos, dir, slot = 0, base = BLUE_HI) {
  const m = new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...dir).normalize()), new V3(1, 1, 1));
  const g = rev(prof([[-h * .5, r * .96, 0], [h * .5, r, r * .12], [h, r * .78, r * .2], [h, .0001]], r * .2), 16, 'y').applyMatrix4(m);
  const s = box(r * 1.9, .0005, r * .26, 0, h - .0001, 0, .0001).rotateY(slot).applyMatrix4(m);
  return [paint(g, () => _c.copy(base)), s];
}

// ── textures (2D canvas, once per page) ─────────────────────────────────────────────────────────────────────────────────
const TEX = new Map();
const cached = (k, f) => { if (!TEX.has(k)) TEX.set(k, f()); return TEX.get(k); };
function woodTex(kind) {                                      // painted wood: u = along the stock (0–ULEN m), v = around it
  return cached('wood:' + kind, () => { const W = 2048, H = 512, sov = kind === 'soviet', R = rng(sov ? 9127 : 5611);
    const base = sov ? '#552b20' : '#a65d30', dk = sov ? '#2c130c' : '#74401e', lt = sov ? '#7c4737' : '#d69656';
    const t = canvasTex(W, H, g => {
      g.fillStyle = base; g.fillRect(0, 0, W, H);
      const blob = (x, y, rx, ry, c) => { g.save(); g.translate(x, y); g.scale(rx, ry); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, c); gr.addColorStop(1, c.slice(0, 7) + '00'); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); };
      for (let i = 0; i < 70; i++) blob(R() * W, R() * H, 160 + R() * 520, 14 + R() * 60, (R() > .5 ? lt : dk) + (R() > .5 ? '3a' : '26'));                       // long tonal patches along the grain
      for (let i = 0; i < (sov ? 50 : 150); i++) { const x = R() * W, y = R() * H; g.save(); g.translate(x, y); g.transform(1, 0, (R() - .5) * .35, 1, 0, 0); blob(0, 0, 5 + R() * 12, 20 + R() * 70, (R() > .45 ? lt : dk) + '2c'); g.restore(); }   // flame figure of the birch across the grain
      for (let i = 0; i < 380; i++) { const y0 = R() * H, x0 = R() * W - 200, len = 220 + R() * 1200, A = 1.5 + R() * 6, f = .004 + R() * .01, ph = R() * 7, dark = R() > .32;   // grain lines
        g.strokeStyle = (dark ? dk : lt) + ['22', '30', '44', '5c'][floor(R() * 4)]; g.lineWidth = dark ? .8 + R() * 3.2 : .8 + R() * 2; g.beginPath();
        for (let x = 0; x <= len; x += 24) { const yy = y0 + A * sin((x0 + x) * f + ph); if (x) g.lineTo(x0 + x, yy); else g.moveTo(x0 + x, yy); } g.stroke(); }
      g.strokeStyle = dk + '66'; g.lineWidth = 1; for (let i = 0; i < 900; i++) { const x = R() * W, y = R() * H, l = 5 + R() * 20; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (R() - .5) * 1.5); g.stroke(); }   // pores
      if (!sov) { const xs = X_SPLICE / ULEN * W, amp = 15, n = 22;                                                                                              // finger splice of the two stock pieces (under the front edge of the rear sight)
        g.fillStyle = '#ffe6b81a'; g.fillRect(0, 0, xs, H); g.fillStyle = '#5a2c1012'; g.fillRect(xs, 0, W - xs, H);
        for (const [dx, col, lw] of [[2.4, lt + 'c0', 1.8], [0, '#3e200cf0', 2.6]]) { g.strokeStyle = col; g.lineWidth = lw; g.lineJoin = 'miter'; g.beginPath(); for (let k = 0; k <= n; k++) { const y = k / n * H, x = xs + dx + (k % 2 ? amp : -amp); if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); } }
    }, { repeat: true }); return t; });
}
function strapTex(kind) {                                     // sling: stitched leather (Finnish) or a khaki web strap (Soviet); u = length (repeats), v = width
  return cached('strap:' + kind, () => { const W = 256, H = 64, sov = kind === 'soviet', R = rng(sov ? 77 : 41);
    return canvasTex(W, H, g => { g.fillStyle = sov ? '#8f8058' : '#74513a'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { const x = R() * W, y = R() * H, r = 6 + R() * 22, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, R() > .5 ? '#ffffff14' : '#00000018'); gr.addColorStop(1, '#00000000'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      if (sov) { g.strokeStyle = '#3a301c30'; g.lineWidth = 1; for (let x = 0; x < W; x += 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 2, H); g.stroke(); } g.fillStyle = '#5a4c3050'; g.fillRect(0, 0, W, 5); g.fillRect(0, H - 5, W, 5); }
      else { const e = g.createLinearGradient(0, 0, 0, H); e.addColorStop(0, '#2a180c90'); e.addColorStop(.14, '#2a180c00'); e.addColorStop(.86, '#2a180c00'); e.addColorStop(1, '#2a180c90'); g.fillStyle = e; g.fillRect(0, 0, W, H);
        g.fillStyle = '#d8bc90'; for (const y of [9, H - 11]) for (let x = 3; x < W; x += 16) g.fillRect(x, y, 9, 2); } }, { repeat: true }); });
}
function knitTex() {                                          // mitten knit: columns of V-shaped stitches
  return cached('knit', () => canvasTex(256, 256, g => { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
    for (let x = 0; x < 256; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#8f8e9255'); gr.addColorStop(.22, '#8f8e9200'); gr.addColorStop(.78, '#8f8e9200'); gr.addColorStop(1, '#8f8e9255'); g.fillStyle = gr; g.fillRect(x, 0, 16, 256); }
    for (let y = -8; y < 264; y += 12) for (let x = 0; x < 256; x += 16) { g.strokeStyle = '#a9a8ac90'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x + 2.5, y); g.lineTo(x + 8, y + 9); g.lineTo(x + 13.5, y); g.stroke(); g.strokeStyle = '#fffdf8c0'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + 3.5, y - 2.4); g.lineTo(x + 8, y + 5.6); g.lineTo(x + 12.5, y - 2.4); g.stroke(); } }, { repeat: true }));
}

function markTex() {                                          // stamped marks on the receiver ring: an arrow in a shield, a serial number and a year (no maker names)
  return cached('mark', () => canvasTex(256, 128, g => { g.clearRect(0, 0, 256, 128); const ink = (dx, dy, c) => { g.save(); g.translate(dx, dy); g.strokeStyle = g.fillStyle = c; g.lineWidth = 5; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(22, 20); g.lineTo(70, 20); g.lineTo(70, 62); g.quadraticCurveTo(70, 92, 46, 106); g.quadraticCurveTo(22, 92, 22, 62); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(46, 86); g.lineTo(46, 36); g.moveTo(31, 54); g.lineTo(46, 36); g.lineTo(61, 54); g.stroke(); g.font = 'bold 40px Menlo, monospace'; g.textAlign = 'left'; g.fillText('60974', 92, 44); g.font = 'bold 26px Menlo, monospace'; g.fillText('1942', 96, 90); g.restore(); };
    ink(2, 2, 'rgba(190,198,210,.95)'); ink(0, 0, 'rgba(10,11,14,1)'); }));
}
// ── frost: a second material layer on faces that point up (one uniform shared by one rifle) ─────────────────────────────────────
const GL_RIME = `float rfH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rfN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(rfH(i), rfH(i + vec3(1, 0, 0)), f.x), mix(rfH(i + vec3(0, 1, 0)), rfH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(rfH(i + vec3(0, 0, 1)), rfH(i + vec3(1, 0, 1)), f.x), mix(rfH(i + vec3(0, 1, 1)), rfH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
function rime(m, uF, wear = 0, sparkCtx = null) {
  m.onBeforeCompile = sh => { sh.uniforms.uRfFrost = uF; sh.uniforms.uRfWear = { value: wear };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRfP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRfP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRfFrost, uRfWear; varying vec3 vRfP;\n' + GL_RIME).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (uRfWear > 0.) { float rfV = rfN(vRfP * 85.) * .55 + rfN(vRfP * 27.) * .45 - .5; diffuseColor.rgb *= 1. + uRfWear * rfV; roughnessFactor = clamp(roughnessFactor + uRfWear * .5 * rfV, .3, 1.); }   // faint painted unevenness of the metal
      if (uRfFrost > .001) { vec3 rfW = inverseTransformDirection(normal, viewMatrix); float rfB = rfN(vRfP * 45.) * .55 + rfN(vRfP * 150.) * .45, rfG = rfN(vRfP * 380.) * .6 + rfN(vRfP * 760.) * .4;
        float rfK = smoothstep(.82 - .52 * uRfFrost, 1.0 - .30 * uRfFrost, rfW.y * .62 + .38 + (rfB - .5) * .55); rfK = clamp(rfK * (.45 + 1.1 * rfG), 0., 1.) * min(1., uRfFrost * 1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.10, 1.11, 1.14), rfK); roughnessFactor = mix(roughnessFactor, .95, rfK); metalnessFactor *= 1. - rfK;` + (sparkCtx ? `
        if (rfK > .35) { float rfS = rfH(floor(vRfP * 1400.) + 7.); if (rfS > .982) { vec3 rfL = normalize((viewMatrix * vec4(uRfSun, 0.)).xyz), rfR = reflect(-rfL, normal);
          totalEmissiveRadiance += vec3(1., .96, .88) * uRfSpark * rfK * (rfS - .982) / .018 * pow(max(dot(rfR, normalize(vViewPosition)), 0.), 36.) * 9.; } }` : '') + ` }`);
    if (sparkCtx) { sh.uniforms.uRfSun = sparkCtx.U.sunDir; sh.uniforms.uRfSpark = { value: 1 }; sh.fragmentShader = sh.fragmentShader.replace('uniform float uRfFrost, uRfWear;', 'uniform float uRfFrost, uRfWear, uRfSpark; uniform vec3 uRfSun;'); } };   // macro: the ice crystals of the frost sparkle against the sun
  m.customProgramCacheKey = () => sparkCtx ? 'rifle-rime-spark' : 'rifle-rime'; return m;
}
function materials(scoped, uF, sparkCtx = null) {
  const std = (o, wear) => rime(new THREE.MeshStandardMaterial(o), uF, wear, sparkCtx);
  return { wood: std({ map: woodTex(scoped ? 'soviet' : 'birch'), vertexColors: true, roughness: .56, metalness: 0 }), steel: std({ vertexColors: true, roughness: .48, metalness: .42 }, .34),
    bright: std({ vertexColors: true, roughness: .40, metalness: .9 }, .2), brass: std({ vertexColors: true, roughness: .42, metalness: .85 }, .15),
    strap: std({ map: strapTex(scoped ? 'soviet' : 'leather'), vertexColors: true, roughness: .85, metalness: 0 }), dark: new THREE.MeshStandardMaterial({ color: '#0a0b0d', roughness: 1, metalness: 0 }),
    glass: new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: .16, metalness: .7, emissive: C('#16304a'), emissiveIntensity: .35 }) };
}

// ── stock: cross-sections (super-ellipse with a channel for the barrel and the receiver) extruded along X ───────────────────────────
// row: x, top, bottom, half width, upper exponent, lower exponent, height of the widest point (0–1)
const STOCK = [
  [.000, .0575, -.0640, .0222, 2.7, 2.7, .50], [.012, .0595, -.0635, .0236, 2.6, 2.6, .50], [.090, .0635, -.0520, .0246, 2.4, 2.5, .50], [.170, .0670, -.0390, .0243, 2.3, 2.4, .50],
  [.225, .0692, -.0300, .0234, 2.2, 2.3, .50], [.255, .0698, -.0235, .0225, 2.2, 2.2, .50], [.272, .0685, -.0180, .0218, 2.1, 2.1, .50], [.288, .0640, -.0115, .0209, 2.1, 2.1, .50],
  [.305, .0595, -.0010, .0200, 2.1, 2.1, .50], [.325, .0575, .0115, .0195, 2.1, 2.1, .50], [.345, .0590, .0190, .0198, 2.1, 2.1, .50], [.360, .0640, .0240, .0206, 2.3, 2.1, .52],
  [.376, .0725, .0282, .0224, 2.6, 2.2, .56], [.394, .0806, .0306, .0246, 3.1, 2.3, .60], [.416, .0840, .0320, .0264, 3.8, 2.4, .62], [.445, .0840, .0326, .0270, 4.3, 2.4, .62],
  [.470, .0840, .0330, .0270, 4.5, 2.4, .62], [.530, .0840, .0362, .0264, 4.5, 2.4, .62], [.580, .0840, .0430, .0250, 4.5, 2.4, .62],
  [.640, .0840, .0500, .0233, 4.5, 2.4, .62], [.720, .0840, .0535, .0238, 4.5, 2.4, .62], [.800, .0840, .0560, .0229, 4.5, 2.4, .62], [1.000, .0840, .0603, .0213, 4.5, 2.4, .62], [X_TIP, .0840, .0618, .0207, 4.5, 2.4, .62]];
const CHAN = [[.380, 0], [.387, .0180], [.574, .0180], [.584, .0174], [.606, .0170], [.616, .0160], [.700, .0153], [X_TIP, .0146]];   // channel radius (about the bore axis)
const F_ST = [1, 2, 3, 4, 5, 6].map(k => pchip(STOCK.map(r => [r[0], r[k]]))), F_CH = pchip(CHAN);
const sec = x => ({ top: F_ST[0](x), bot: F_ST[1](x), a: F_ST[2](x), nt: F_ST[3](x), nb: F_ST[4](x), mid: F_ST[5](x), rc: x <= CHAN[0][0] ? 0 : F_CH(x) });
const sup = (S, ph) => { const c = cos(ph), s = sin(ph), yc = S.bot + (S.top - S.bot) * S.mid, b = s >= 0 ? S.top - yc : yc - S.bot, n = s >= 0 ? S.nt : S.nb, r = pow(pow(abs(c) / S.a, n) + pow(abs(s) / b, n), -1 / n); return [r * c, yc + r * s]; };   // [z, y]
const sideZ = (S, y) => { const yc = S.bot + (S.top - S.bot) * S.mid, up = y >= yc, b = up ? S.top - yc : yc - S.bot, n = up ? S.nt : S.nb; return S.a * pow(max(0, 1 - pow(abs(y - yc) / b, n)), 1 / n); };   // z of the surface at height y
function edge(S) {                                            // channel edge on top of the section: angle ph, half width ze, height ye
  if (!(S.rc > 1e-5)) return { ph: PI / 2, ze: 0, ye: S.top }; let ze = min(S.rc, S.a * .9), ph = PI / 2, ye = S.top;
  for (let it = 0; it < 4; it++) { let lo = 0, hi = PI / 2; for (let k = 0; k < 26; k++) { const m = (lo + hi) / 2; if (sup(S, m)[0] > ze) lo = m; else hi = m; } ph = (lo + hi) / 2; ye = sup(S, ph)[1];
    const dy = BY - ye; ze = min(sqrt(max(1e-10, S.rc * S.rc - dy * dy)), S.a * .9); }
  if (ze < 2e-4) return { ph: PI / 2, ze: 0, ye: S.top }; return { ph, ze, ye };
}
const GRV = .0040, groove = (x, y) => { const ky = max(0, 1 - pow((y - .0708) / .0088, 2)); return GRV * bell(x, .556, .676, .012) * ky * ky; };   // finger groove in the fore-end (depth in m)
// THICKNESS: next to a puppet a true-scale rifle reads as a stick, so the cross-section BELOW the bore (stock, trigger guard, magazine, butt, sling) is scaled radially by k, and
// sideways (|z| > CH_R0) also above the bore (stock height about 0.25–0.3 of the head width). Bore axis, length, muzzle, sights, receiver and bolt (all within CH_R0 of the bore) stay exactly in place.
const CH_R0 = .0195;
// k = a number (the same along the whole length) or a profile { butt, mid, x0, x1 }: a slightly thicker butt, a thicker wrist and fore-end (the butt never twice as large)
function chunkMap(k) {
  const kf = typeof k === 'number' ? (k > 1.0001 ? () => k : null) : k && k.mid ? (x => k.butt + (k.mid - k.butt) * sst(k.x0, k.x1, x)) : null;
  if (!kf) return null;
  return (x, y, z, o) => { const kk = kf(x), dy = y - BY, r = hypot(dy, z); o[0] = x; o[1] = y; o[2] = z;
    if (dy <= 0 && r > CH_R0) { const f = (CH_R0 + (r - CH_R0) * kk) / r; o[1] = BY + dy * f; o[2] = z * f; }
    else if (dy > 0 && abs(z) > CH_R0) o[2] = Math.sign(z) * (CH_R0 + (abs(z) - CH_R0) * kk);
    return o; };
}
function chunkGeo(g, m) {   // vertex move + normals through the cofactors of the Jacobian (n' = cof(J) n)
  if (!m || !g) return g; const P = g.attributes.position, N = g.attributes.normal, o = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0], e = 2e-5, c = [new V3(), new V3(), new V3()], n = new V3(), t = new V3();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (N) { for (let k = 0; k < 3; k++) { const d = [0, 0, 0]; d[k] = e; m(x + d[0], y + d[1], z + d[2], a); m(x - d[0], y - d[1], z - d[2], b); c[k].set((a[0] - b[0]) / (2 * e), (a[1] - b[1]) / (2 * e), (a[2] - b[2]) / (2 * e)); }
      n.set(0, 0, 0).addScaledVector(t.crossVectors(c[1], c[2]), N.getX(i)).addScaledVector(t.crossVectors(c[2], c[0]), N.getY(i)).addScaledVector(t.crossVectors(c[0], c[1]), N.getZ(i)); if (n.lengthSq() > 1e-20) { n.normalize(); N.setXYZ(i, n.x, n.y, n.z); } }
    m(x, y, z, o); P.setXYZ(i, o[0], o[1], o[2]); }
  P.needsUpdate = true; if (N) N.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
const CHUNK = { butt: 1.15, mid: 1.8, x0: .02, x1: .3 };   // default thickness of the hero rifle along its length (scoped rifle: 1); option chunk: 1 = exact shape, a number = the same everywhere
function stockGeo(scoped) {
  const K = 73, KC = 15, xs = []; for (let x = .003; x < .74; x += .004) xs.push(x); for (let x = .744; x < X_TIP; x += .008) xs.push(x); xs.push(.380, .3825, .385, .387, X_TIP); xs.sort((a, b) => a - b);
  const rings = [], chan = [], closed = [];
  xs.forEach((x, i) => { const S = sec(x), e = edge(S), r = []; if (e.ze === 0) closed.push(i);
    for (let j = 0; j < K; j++) { const ph = e.ph - j / (K - 1) * (PI + 2 * e.ph); let [z, y] = sup(S, ph); if (j === 0) { z = e.ze; y = e.ye; } else if (j === K - 1) { z = -e.ze; y = e.ye; } z -= Math.sign(z) * groove(x, y); r.push([x, y, z, (PI / 2 - ph) / TAU]); }
    rings.push(r);
    if (x >= CHAN[0][0] - 1e-6) { const rc = max(S.rc, BY - e.ye), d = e.ze === 0 ? PI / 2 : asin(clamp((BY - e.ye) / rc, 0, 1)), c = []; for (let j = 0; j < KC; j++) { const a = PI + d + j / (KC - 1) * (PI - 2 * d); c.push([x, BY + rc * sin(a), rc * cos(a)]); } chan.push(c); } });
  const uv = (i, j, p) => [p[0] / ULEN, p[3]], out = weld(grid(rings, { uv, probe: [20, (K - 1) / 2, 0, -1, 0] }), K, closed);
  paint(out, (p, n) => { const S = sec(p.x); let k = 1 + (fbm(p.x * 13 + 3, atan2(p.y - .03, p.z) * 1.4 + 7, 3) - .5) * .18;
    k *= 1 - .26 * (1 - sst(.004, .024, p.x));                                                                       // dirt in the joint at the butt plate
    k *= 1 - .24 * bell(p.x, .380, .580, .012) * sst(S.top - .018, S.top - .003, p.y);                                 // around the receiver
    k *= 1 - .18 * bell(p.x, .310, .535, .015) * sst(-.2, -.8, n.y);                                                   // under the trigger guard and the magazine
    k *= 1 - .16 * (bell(p.x, X_BAND1 - .011, X_BAND1 + .011, .006) + bell(p.x, X_BAND2 - .012, X_TIP, .006));          // at the barrel bands
    k *= 1 - .10 * bell(p.x, .295, .366, .02);                                                                       // handled wrist of the stock
    k *= 1 + .13 * sst(.6, .95, n.y) * bell(p.x, .02, .27, .02) + .20 * bell(p.x, .40, X_TIP, .02) * sst(S.top - .005, S.top - .0008, p.y) * sst(.15, .6, n.y) + .07 * sst(-.85, -1, n.y);   // worn edges: comb of the stock, upper edges of the fore-end, belly
    { const gk = groove(p.x, p.y) / GRV; k *= 1 - .40 * gk + .62 * gk * (1 - gk); }                      // groove: dark bottom, light rim
    k *= lerp(.74, 1.07, sst(-.9, .6, n.y)) * lerp(.86, 1.07, sst(0, 1, (p.y - S.bot) / (S.top - S.bot)));              // painted light from above: the bottom and the lower sides darker
    return _c.setRGB(k, pow(k, 1.12), pow(k, 1.32)); });
  const ch = grid(chan, { uv: (i, j, p) => [p[0] / ULEN, .5], probe: [chan.length - 3, (KC - 1) / 2, 0, 1, 0] }); paint(ch, () => _c.setRGB(.34, .30, .26));
  // hand guard above the barrel: half shell with rounded ends
  const KH = 41, hx = [], HE = scoped ? X_BAND2 - .002 : X_BAND1; for (let x = .692; x < HE - .002; x += .006) hx.push(x); hx.push(HE); const hg = [];   // Finnish: the hand guard ends under the first band, Soviet: under the second
  hx.forEach(x => { const S0 = sec(x), e = min(x - .692, HE - x), k = sqrt(max(0, 1 - pow(1 - min(e / .005, 1), 2))), S = { top: .0832 + (BY + .0236 - .0832) * (.25 + .75 * k), bot: .0832, a: S0.a - .0004 - .0012 * (1 - k), nt: 2.15, nb: 9, mid: .06 }, r = [];
    for (let j = 0; j < KH; j++) { const [z, y] = sup(S, -PI / 2 - j / (KH - 1) * TAU); r.push([x, y, z]); } hg.push(r); });
  const hgG = grid(hg, { uv: (i, j, p) => [(p[0] + .23) / ULEN, .1 + .8 * j / (KH - 1)], probe: [8, (KH - 1) / 2, 0, 1, 0] });
  paint(hgG, (p, n) => { let k = 1.03 + (fbm(p.x * 15 + 9, p.z * 60 + 2, 3) - .5) * .16; k *= 1 - .20 * (1 - bell(p.x, .700, HE - .008, .006)) - (scoped ? .16 * bell(p.x, X_BAND1 - .011, X_BAND1 + .011, .006) : 0); k *= 1 + .12 * sst(.75, 1, n.y); k *= 1 - .22 * (1 - sst(.0838, .0875, p.y)); return _c.setRGB(k, pow(k, 1.1) * .985, pow(k, 1.28) * .95); });
  return mergeGeometries([out, ch, hgG], false);
}

// ── sling: strap with a rectangular section along a path (wAxis = width axis) ──────────────────────────────────────────────────
function strap(path, wAxis, w, t, loopIt = false, uvK = 22) {
  const b = t * .32, S = [[-w / 2 + b, -t / 2, 0], [w / 2 - b, -t / 2, 1], [w / 2, -t / 2 + b, 1], [w / 2, t / 2 - b, 1], [w / 2 - b, t / 2, 1], [-w / 2 + b, t / 2, 0], [-w / 2, t / 2 - b, 0], [-w / 2, -t / 2 + b, 0], [-w / 2 + b, -t / 2, 0]];
  const n = path.length, rings = [], T = new V3(), N = new V3(), lens = [0]; for (let i = 1; i < n; i++) lens.push(lens[i - 1] + path[i].distanceTo(path[i - 1]));
  for (let i = 0; i < n; i++) { const a = path[loopIt ? (i - 1 + n - 1) % (n - 1) : max(0, i - 1)], c = path[loopIt ? (i + 1) % (n - 1) : min(n - 1, i + 1)]; T.subVectors(c, a).normalize(); N.crossVectors(T, wAxis).normalize();
    rings.push(S.map(s => [path[i].x + wAxis.x * s[0] + N.x * s[1], path[i].y + wAxis.y * s[0] + N.y * s[1], path[i].z + wAxis.z * s[0] + N.z * s[1]])); }
  const g = grid(rings, { uv: (i, j) => [lens[i] * uvK, S[j][2]] }), N0 = g.attributes.normal, P = g.attributes.position, o = 4;   // a vertex on the top face of the first ring must point away from the section centre
  if ((P.getX(o) - path[0].x) * N0.getX(o) + (P.getY(o) - path[0].y) * N0.getY(o) + (P.getZ(o) - path[0].z) * N0.getZ(o) < 0) { const ix = Array.from(g.index.array); for (let k = 0; k < ix.length; k += 3) { const q = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = q; } g.setIndex(ix); g.computeVertexNormals(); }
  return g;
}
const SL = { F: [.815, .0705], R: [.178, -.002] };            // centres of the sling holes in the stock (x, y)
function slingGeo(scoped) {
  const leather = [], steel = [], brass = [], dark = [], X = new V3(1, 0, 0), Z = new V3(0, 0, 1), W = scoped ? .032 : .029, T = .0027, rw = .0048, tg = T + .0006, SAG = .082;
  const col = (g, k = 1) => paint(g, () => _c.setRGB(k, k, k));
  // two loops ("collars") through the holes in the stock
  const collar = (x, yTop, yBot, a) => { const pts = [], yc = (yTop + yBot) / 2, b = (yTop - yBot) / 2; for (let i = 0; i <= 44; i++) { const th = PI / 2 + i / 44 * TAU; const c = cos(th), sn = sin(th), e = sn >= 0 ? .4 : .9; pts.push(new V3(x, yc + b * pow(abs(sn), e) * Math.sign(sn), a * pow(abs(c), e) * Math.sign(c))); }
    leather.push(col(strap(pts, X, .013, .0024, true, 22), .9)); const st = rev(prof([[0, .0034, 0], [.0012, .0038, .0005], [.0026, .0030, .0008], [.0026, .0001]], .0004), 14, 'z').translate(x, yc - b * .15, a + .0011); brass.push(paint(st, () => _c.copy(BRASS_HI))); return yBot; };
  const sF = sec(SL.F[0]), sR = sec(SL.R[0]), yF = collar(SL.F[0], SL.F[1] + .0005, SL.F[1] - .052, sF.a + .0055), yR = collar(SL.R[0], SL.R[1] + .0005, sR.bot - .030, sR.a + .0060);
  // main strap: hangs between the loops, wraps around each loop and runs back under itself to the buckle
  const Cf = [SL.F[0], yF + .001], Cr = [SL.R[0], yR + .001], M = s => [lerp(Cf[0], Cr[0], s), lerp(Cf[1], Cr[1], s) - SAG * 4 * s * (1 - s)];
  const fr = s => { const a = M(s - .002), b = M(s + .002), tx = b[0] - a[0], ty = b[1] - a[1], l = hypot(tx, ty); return { p: M(s), t: [tx / l, ty / l], n: [ty / l, -tx / l] }; };   // t = direction backward, n = normal upward
  const P = (s, o) => { const f = fr(s); return new V3(f.p[0] + f.n[0] * o, f.p[1] + f.n[1] * o, 0); }, path = [], tailO = d => lerp(-rw, rw - tg, sst(0, .05, d));
  for (let i = 0; i <= 12; i++) { const s = .12 * (1 - i / 12); path.push(P(s, tailO(s))); }
  { const f = fr(0); for (let i = 1; i < 9; i++) { const ph = i / 9 * PI; path.push(new V3(f.p[0] + rw * (-cos(ph) * f.n[0] - sin(ph) * f.t[0]), f.p[1] + rw * (-cos(ph) * f.n[1] - sin(ph) * f.t[1]), 0)); } }
  for (let i = 0; i <= 64; i++) path.push(P(i / 64, rw));
  { const f = fr(1); for (let i = 1; i < 9; i++) { const ph = i / 9 * PI; path.push(new V3(f.p[0] + rw * (cos(ph) * f.n[0] + sin(ph) * f.t[0]), f.p[1] + rw * (cos(ph) * f.n[1] + sin(ph) * f.t[1]), 0)); } }
  for (let i = 0; i <= 12; i++) { const d = .13 * i / 12; path.push(P(1 - d, tailO(d))); }
  leather.push(col(strap(path, Z, W, T, false, 22)));
  // buckles and keepers
  const at = (g, s, o) => { const f = fr(s); return g.rotateZ(atan2(f.t[1], f.t[0])).translate(f.p[0] + f.n[0] * o, f.p[1] + f.n[1] * o, 0); };
  for (const s of [.085, 1 - .095]) { const hb = W / 2 + .004, fo = [[-.0068, -hb], [.0068, -hb], [.0068, hb], [-.0068, hb]], fi = [[-.0042, -hb + .0028], [.0042, -hb + .0028], [.0042, hb - .0028], [-.0042, hb - .0028]];
    const fg = ext(shp(fo, [fi]), .0026, .0006, .5).rotateX(PI / 2).translate(0, .0013, 0); steel.push(metal(at(fg, s, rw - tg - .0006), scoped ? BLUE : BRIGHT_D, { mode: 'y', hi: BRIGHT_HI, edge: .6 }));
    steel.push(metal(at(rev([[-hb + .001, .0011], [hb - .001, .0011]], 8, 'z'), s, rw - tg - .0006), BRIGHT_D, { mode: 'z', hi: BRIGHT_HI }));
    steel.push(metal(at(rev([[-.0005, .0009], [.0072, .0008]], 8, 'x').translate(0, -.0012, 0), s, rw - tg - .0006), BRIGHT, { hi: BRIGHT_HI })); }
  for (const s of [.045, 1 - .05]) leather.push(col(at(box(.0085, tg + T + .0022, W + .0036, 0, 0, 0, .0012), s, rw - tg / 2), .78));
  return { leather, steel, brass, dark };
}

// ── PE scope with its mount (hunter's rifle) ──────────────────────────────────────────────────────────────────────────────────
function scopeGeo() {
  const SY = BY + .068, steel = [], brass = [], dark = [], TUBE = des('#2b2625', .1), TUBE_HI = des('#6c6462', .1), MNT = des('#737a84', .05), MNT_HI = des('#b4bac4', .05);
  const up = g => g.translate(0, SY, 0), RL = .0200, XL = .672;                                              // radius and position of the front lens
  steel.push(metal(up(rev(prof([[.3722, .0180, 0], [.3722, .0195, .0010], [.412, .0195, .0025], [.426, .0155, .0035], [.500, .0155, .0007], [.5022, .0180, .0007], [.5338, .0180, .0007], [.536, .0155, .0007], [.612, .0155, .0035], [.640, .0214, .0035], [XL + .008, .0220, 0], [XL + .008, RL + .0002, 0], [XL - .008, RL - .0008, 0], [XL - .008, .0001]], .0006, 3), 40)), TUBE, { hi: TUBE_HI, edge: .7 }));
  brass.push(metal(up(rev(prof([[.3698, .0180, 0], [.3698, .0206, .0008], [.3790, .0206, .0008], [.3790, .0194]]), 40)), BRASS, { hi: BRASS_HI, edge: .7 }));
  dark.push(new THREE.CircleGeometry(.0180, 28).rotateY(-PI / 2).translate(.3718, SY, 0));
  const ring = bend => { const g = up(rev(prof([[XL - .0035, .0219, 0], [XL - .0035, .0236, .0008], [XL + .0100, .0236, .0008], [XL + .0100, RL + .0004, 0], [XL + .0078, RL]]), 44));
    if (bend) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) - SY, z = P.getZ(i), th = atan2(y, z), k = pow(max(0, cos(th - .9)), 4), k2 = pow(max(0, cos(th + 2.3)), 6), r = 1 - .10 * k + .12 * k2; P.setXYZ(i, P.getX(i) - .013 * k + .006 * k2 + .0022 * sin(th * 3 + 1.), SY + y * r, z * r); } g.computeVertexNormals(); }
    return metal(g, BRASS, { hi: BRASS_HI, edge: .7 }); };
  const lens = rev(Array.from({ length: 9 }, (_, i) => { const r = RL * (1 - i / 8); return [XL + .0042 * (1 - pow(r / RL, 2)), r]; }), 40).translate(0, SY, 0);
  paint(lens, p => { const r = hypot(p.y - SY, p.z) / RL; return _c.copy(des(PAL.lens, .1)).multiplyScalar(lerp(.42, 1.05, pow(r, 1.6))); });
  // glass shards at the rim of the broken lens
  const sh = [], R = rng(808), GL = des('#cfe3f2', .1); for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + R() * .45, l = .0025 + R() * R() * .011, w = .0016 + R() * .003, c = [cos(a), sin(a)], t = [-sin(a), cos(a)], r0 = RL - .0002, x = XL - .002 + R() * .004, sk = (R() - .5) * 2.2;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x, SY + c[1] * r0 + t[1] * w, c[0] * r0 + t[0] * w, x, SY + c[1] * r0 - t[1] * w, c[0] * r0 - t[0] * w, x + .002 * (R() - .3), SY + c[1] * (r0 - l) + t[1] * w * sk, c[0] * (r0 - l) + t[0] * w * sk], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3)); const kk = .45 + R() * .75; sh.push(paint(g, () => _c.copy(GL).multiplyScalar(kk))); }
  // turrets: elevation on top, windage on the left
  const turret = () => [metal(rev(prof([[.0130, .0118, 0], [.0212, .0118, .0006], [.0212, .0104]]), 28, 'y'), TUBE, { mode: 'y', hi: TUBE_HI }), paint(rev(prof([[.0210, .0104, 0], [.0210, .0126, .0007], [.0345, .0126, .0012], [.0360, .0104, .0009], [.0360, .0001]]), 36, 'y'), (p, n) => { const a = atan2(p.z, p.x), kn = abs(n.y) < .5 ? (floor(a / TAU * 36 + 36) % 2 ? .78 : 1.12) : 1; return _c.copy(BRASS).lerp(BRASS_HI, .5 * edgeK(n, 'y')).multiplyScalar(kn); })];
  { const [b, k] = turret(); steel.push(b.translate(.518, SY, 0)); brass.push(k.translate(.518, SY, 0)); const [b2, k2] = turret(); steel.push(b2.rotateX(-PI / 2).translate(.518, SY, 0)); brass.push(k2.rotateX(-PI / 2).translate(.518, SY, 0)); dark.push(box(.0130, .0005, .0014, .518, SY + .0361, 0, .0001)); }
  // mount: rail on the left of the receiver, two stands with rings, two large screws
  steel.push(metal(box(.140, .0140, .0120, .512, BY + .0115, -.0142, .0016), MNT, { mode: 'box', hi: MNT_HI }));
  for (const x of [.458, .582]) { const A = BY, pil = [[-.0202, A + .017], [-.0085, A + .017], [-.0010, SY - .0182], [-.0150, SY - .0110], [-.0202, SY - .0300]];
    steel.push(metal(extX(pil, x - .0080, x + .0080, .0008, [arc(-.0132, A + .0300, .0038, 0, TAU - TAU / 14, 13)]), MNT, { hi: MNT_HI }));
    steel.push(metal(extX(arc(0, SY, .0190, 0, TAU - TAU / 44, 43), x - .0070, x + .0070, .0008, [arc(0, SY, .0153, 0, TAU - TAU / 36, 35)]), MNT, { hi: MNT_HI }));
    steel.push(metal(box(.0140, .0085, .0080, x, SY + .0215, 0, .0012), MNT, { mode: 'box', hi: MNT_HI })); const [sw, d] = screw(.0028, .0012, [x, SY + .0215, .0040], [0, 0, 1], .5, MNT_HI); steel.push(sw); dark.push(d); }
  for (const x of [.474, .552]) { const kn = paint(rev(prof([[0, .0050, 0], [.0030, .0050, .0004], [.0030, .0082, .0006], [.0086, .0082, .0010], [.0094, .0050, .0006], [.0094, .0001]]), 28, 'z').rotateY(PI).translate(x, BY + .0115, -.0202), (p, n) => { const a = atan2(p.y - BY - .0115, p.x - x), kk = abs(n.z) < .5 ? (floor(a / TAU * 28 + 28) % 2 ? .8 : 1.12) : 1; return _c.copy(MNT).lerp(MNT_HI, .4 * edgeK(n, 'z')).multiplyScalar(kk); }); steel.push(kn); dark.push(box(.0100, .0012, .0006, x, BY + .0115, -.0297, .0002)); }
  return { steel, brass, dark, lens, shards: merge(sh), ringOk: ring(false), ringBent: ring(true), SY, XL };
}

// ── RIFLE ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function rifle(ctx, { scoped = false, macro = false, chunk } = {}) {
  const CK = chunk ?? (scoped ? 1 : CHUNK), CM = chunkMap(CK), cmap = (x, y, z) => CM ? CM(x, y, z, [0, 0, 0]) : [x, y, z];
  const dx = scoped ? .042 : 0, len = 1.19 + dx, xFS = 1.155 + dx, kB = scoped ? .93 : 1, uF = { value: 0 }, M = materials(scoped, uF, macro ? ctx : null);
  const steel = [], dark = [], brassS = [], add = (g, base, o) => { steel.push(metal(g, base, o)); return g; }, scr = (...a) => { const [s, d] = screw(...a); steel.push(s); dark.push(d); };
  const rb = pchip([[.574, .0160 * kB], [.600, .0160 * kB], [.607, .0148 * kB], [.700, .0141 * kB], [X_TIP + .004, .0135 * kB], [X_TIP + .008, .0125 * kB], [len - .012, .0119 * kB]]);   // barrel radius

  // barrel: stepped, with a crown and a bore
  { const g = rev(prof([[.505, .0118], [.5745, .0118, 0], [.5745, .0160 * kB, .0008], [.600, .0160 * kB, .002], [.607, .0148 * kB, .002], [.700, .0141 * kB, .01], [X_TIP + .004, .0135 * kB, .0006], [X_TIP + .008, .0125 * kB, .0006], [len - .0125, .0119 * kB, .0012], [len - .0095, .0130 * kB, .0007], [len - .0016, .0130 * kB, .0008], [len, .0114 * kB, 0], [len, .0046]], .0006, 3), 40).translate(0, BY, 0);
    add(g); dark.push(rev([[len - .0003, .0048], [len - .045, .0048], [len - .045, .0001]], 18).translate(0, BY, 0)); }
  // receiver: rear bridge with a slot for the handle, two walls around the loading window (the left one higher), closed ring in front
  const Ro = .0172, Ri = .0118, RS = .0064, MW = .0078, aO = asin(RS / Ro), aI = asin(RS / Ri), bO = asin(MW / Ro), bI = asin(MW / Ri), aL = 145 * PI / 180, aR = -15 * PI / 180;
  add(extX([...arc(0, BY, Ro, PI / 2 + aO, PI / 2 - aO + TAU, 44), ...arc(0, BY, Ri, PI / 2 - aI + TAU, PI / 2 + aI, 34)], X_REC0, X_BR1 + .0006, .0007));
  add(extX([...arc(0, BY, Ro, aL, 1.5 * PI - bO, 14), ...arc(0, BY, Ri, 1.5 * PI - bI, aL, 12)], X_BR1 - .0006, X_BREECH + .0008, .0006));
  add(extX([...arc(0, BY, Ro, 1.5 * PI + bO, TAU + aR, 9), ...arc(0, BY, Ri, TAU + aR, 1.5 * PI + bI, 7)], X_BR1 - .0006, X_BREECH + .0008, .0006));
  add(extX(arc(0, BY, .0178, 0, TAU - TAU / 48, 47), X_BREECH, X_REC1, .0011, [arc(0, BY, .0066, 0, TAU - TAU / 28, 27)]), BLUE_D);
  for (const s of [-1, 1]) add(box(.0075, .0040, .0050, X_BR1 - .0040, BY + sqrt(Ro * Ro - RS * RS) + .0006, s * (RS + .0027), .0008), BLUE, { mode: 'box', edge: .8 });   // charger guides at the slot of the bridge
  add(rev(prof([[X_BREECH + .0020, .0176, 0], [X_BREECH + .0020, .0188, .0007], [X_BREECH + .0085, .0188, .0007], [X_BREECH + .0085, .0176]]), 40).translate(0, BY, 0), BLUE);   // reinforced lip of the ring
  for (const a of [.55, 2.6]) dark.push(rev([[-.0005, .0014], [.0002, .0014], [.0002, .0001]], 10, 'y').applyMatrix4(new THREE.Matrix4().compose(new V3(.548, BY + .0178 * sin(a), .0178 * cos(a)), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(0, sin(a), cos(a))), new V3(1, 1, 1))));   // gas vent holes
  dark.push(rev([[X_BREECH + .03, .0001], [X_BREECH + .03, .0067], [X_BREECH - .0002, .0067]], 20).translate(0, BY, 0), box(.090, .0010, .0180, .468, BY - .0170, 0, .0002));   // chamber and the floor of the magazine well
  { const tg = [], bt = []; for (let i = 0; i <= 9; i++) { const x = .338 + i / 9 * .054, y = sec(x).top; tg.push([x, y + .0019]); bt.push([x, y - .0012]); } add(extZ([...tg, ...bt.reverse()], -.0068, .0068, .0006), BLUE, { mode: 'z' }); scr(.0036, .0010, [.351, sec(.351).top + .0018, 0], [-.12, 1, 0], .5); }   // receiver tang on the wrist of the stock
  { const aS = aL + .30; scr(.0032, .0009, [.470, BY + Ro * sin(aS), Ro * cos(aS)], [0, sin(aS), cos(aS)], .3); }                                              // ejector screw on the left wall
  // trigger guard with trigger, and the magazine
  { const sb = x => sec(x).bot, cl = spl([[.308, sb(.308) - .0008], [.323, sb(.323) - .0012], [.3365, sb(.3365) - .0016], [.3440, .0050], [.3530, -.0045], [.3665, -.0100], [.3830, -.0106], [.3970, -.0072], [.4070, .0015], [.4135, .0145], [.4165, .0300]], 48);
    add(extZ(outline(cl, .0024), -.0088, .0088, .0009), BLUE, { mode: 'z', edge: .7 });
    add(extZ(outline(spl([[.3798, .0370], [.3792, .0205], [.3772, .0100], [.3734, .0014], [.3688, -.0028]], 16), t => lerp(.0032, .0018, t), .9), -.0034, .0034, .0006), BLUE_D, { mode: 'z', edge: .8 });
    add(extZ([[.4175, .0400], [.4175, -.0030], [.4255, -.0090], [.4830, -.0010], [.5220, .0210], [.5280, .0400]], -.0098, .0098, .0014), BLUE, { mode: 'z', edge: .6 });                 // magazine
    add(extZ(outline([[.4185, -.0050], [.4255, -.0102], [.4835, -.0022], [.5238, .0203]], .0012), -.0108, .0108, .0005), BLUE_D, { mode: 'z', edge: .8 });                                // magazine floor plate
    add(box(.0060, .0050, .0100, .4205, -.0068, 0, .001), BLUE_D, { mode: 'box' });
    for (const s of [-1, 1]) { scr(.0026, .0007, [.4255, .0170, s * .0098], [0, 0, s], .8); scr(.0022, .0006, [.5150, .0285, s * .0098], [0, 0, s], 1.4);
      add(box(.0560, .0034, .0016, .4670, .0160, s * .0100, .0008), BLUE, { mode: 'box', edge: .8 }); dark.push(box(.0700, .0007, .0004, .4690, .0085, s * .0099, .0001)); } }
  // rear sight: base with two curved walls, folding leaf with a notch, slider with buttons
  { const A = BY; add(extZ([[.612, A + .006], [.690, A + .006], [.690, A + .0185], [.612, A + .0215]], -.0098, .0098, .0010), BLUE, { mode: 'z' });
    const wall = [[.612, A + .014], [.690, A + .014], [.690, A + .0202], [.686, A + .0222], [.672, A + .0252], [.652, A + .0286], [.634, A + .0298], [.620, A + .0288], [.614, A + .0268], [.612, A + .0245]];
    for (const s of [-1, 1]) { add(extZ(wall, s > 0 ? .0070 : -.0098, s > 0 ? .0098 : -.0070, .0007), BLUE, { mode: 'z', edge: .75 }); scr(.0023, .0006, [.6845, A + .0206, s * .0098], [0, 0, s], .4); }
    add(box(.070, .0026, .0118, .649, A + .0242, 0, .0006), BLUE_D, { mode: 'box', edge: .7 });
    add(extX([[-.0059, A + .0250], [.0059, A + .0250], [.0059, A + .0342], [.0018, A + .0342], [.0014, A + .0302], [-.0014, A + .0302], [-.0018, A + .0342], [-.0059, A + .0342]], .6135, .6160, .0004), BLUE_D, { edge: .8 });
    add(box(.0130, .0080, .0134, .651, A + .0256, 0, .0010), BLUE, { mode: 'box', edge: .7 });
    for (const s of [-1, 1]) steel.push(paint(mirZ(rev(prof([[.0096, .0036, 0], [.0130, .0036, .0005], [.0130, .0001]]), 16, 'z'), s).translate(.651, A + .0256, 0), (p, n) => _c.copy(BLUE_HI).multiplyScalar(floor(atan2(p.y - A - .0256, p.x - .651) / TAU * 16 + 16) % 2 ? .7 : 1.05)));
    for (let i = 0; i < 6; i++) dark.push(box(.0006, .0003, .0076, .624 + i * .0038, A + .0256, 0, .0001)); for (let i = 0; i < 5; i++) dark.push(box(.0006, .0003, .0076, .664 + i * .0038, A + .0256, 0, .0001)); }
  // front sight
  { const A = BY, r0 = rb(xFS);
    add(rev(prof([[xFS - .0160, r0 - .0004, 0], [xFS - .0160, r0 + .0026, .0008], [xFS + .0160, r0 + .0026, .0008], [xFS + .0160, r0 - .0004]]), 32).translate(0, A, 0), BLUE);
    if (!scoped) { add(box(.0240, .0085, .0120, xFS, A + r0 + .0050, 0, .0010), BLUE, { mode: 'box' }); add(extX([[-.0012, A + r0 + .008], [.0012, A + r0 + .008], [.0012, A + .0320], [-.0012, A + .0320]], xFS - .0055, xFS + .0055, .0003), BLUE_D, { edge: .9 });   // blade between the two guard "ears"
      const ear = outline(spl([[r0 + .0002, A - .0030], [r0 + .0040, A + .0105], [r0 + .0058, A + .0245], [r0 + .0040, A + .0360], [r0 - .0004, A + .0445]], 22), t => lerp(.0024, .0016, t), 1);
      add(extX(ear, xFS - .0075, xFS + .0075, .0007), BLUE, { edge: .8 }); add(extX(ear.map(p => [-p[0], p[1]]), xFS - .0075, xFS + .0075, .0007), BLUE, { edge: .8 }); }
    else { const hy = A + r0 + .0118; add(extX(arc(0, hy, .0104, 0, TAU - TAU / 36, 35), xFS - .0090, xFS + .0090, .0007, [arc(0, hy, .0086, 0, TAU - TAU / 28, 27)]), BLUE, { edge: .8 });   // hooded front sight
      add(box(.0200, .0060, .0090, xFS, A + r0 + .0030, 0, .0008), BLUE, { mode: 'box' }); add(box(.0050, .0100, .0016, xFS, hy - .0038, 0, .0003), BLUE_D, { mode: 'box', edge: .9 }); } }
  // barrel bands with screws, fore-end cap, cleaning rod
  const bandPts = (x, t, topY) => { const S = sec(x), top = topY + t, bot = S.bot - t, a = S.a + t, yc = (top + bot) / 2, b = (top - bot) / 2, n = 2.7, o = []; for (let i = 0; i < 56; i++) { const ph = i / 56 * TAU, c = cos(ph), s = sin(ph), r = pow(pow(abs(c) / a, n) + pow(abs(s) / b, n), -1 / n); o.push([r * c, yc + r * s]); } return o; };
  for (const [x, hgOn] of [[X_BAND1, true], [X_BAND2, scoped]]) { add(extX(bandPts(x, .0017, hgOn ? BY + .0236 : BY + rb(x) + .0034), x - .0080, x + .0080, .0008), BAND, { edge: .7 });
    if (!scoped) { const yb = sec(x).bot - .0042; add(box(.0110, .0086, .0200, x, yb, 0, .0014), BAND, { mode: 'box' }); scr(.0033, .0010, [x, yb, .0100], [0, 0, 1], x * 9); steel.push(metal(mirZ(rev(prof([[.0100, .0026, 0], [.0118, .0026, .0005], [.0118, .0001]]), 12, 'z')).translate(x, yb, 0), BLUE_HI, { mode: 'z' })); } }
  { const S = sec(X_TIP - .008), e = edge(S), o = []; for (let j = 0; j < 40; j++) o.push(sup(S, e.ph - j / 39 * (PI + 2 * e.ph))); o[0] = [e.ze, e.ye]; o[39] = [-e.ze, e.ye]; const rc = S.rc, d = asin(clamp((BY - e.ye) / rc, 0, 1)); for (let j = 1; j < 10; j++) { const a = PI + d + j / 10 * (PI - 2 * d); o.push([rc * cos(a), BY + rc * sin(a)]); }
    const yc = (S.top + S.bot) / 2; add(extX(o.map(p => [p[0] * 1.075, yc + (p[1] - yc) * 1.075]), X_TIP - .0105, X_TIP + .0032, .0009), BAND, { edge: .7 }); }
  { const xr = xFS + .0105, yr = BY - .0222; add(rev(prof([[1.000, .0036], [xr - .0180, .0036, .0004], [xr - .0180, .0050, .0004], [xr - .0106, .0050, .0003], [xr - .0098, .0041, .0003], [xr - .0076, .0041, .0003], [xr - .0068, .0050, .0003], [xr, .0050, .0010], [xr, .0001]]), 18).translate(0, yr, 0), BRIGHT_D, { hi: BRIGHT_HI, edge: .7 }); dark.push(box(.0036, .0011, .0104, xr - .0016, yr, 0, .0002)); }
  // butt plate with screws and an upper tang
  { const S = sec(.004), o = [], yc = (S.top + S.bot) / 2; for (let j = 0; j < 72; j++) { const [z, y] = sup(S, j / 72 * TAU); o.push([z * 1.035, yc + (y - yc) * 1.012]); }
    add(extX(o, 0, .0056, .0013), BLUE, { edge: .8 }); add(box(.0320, .0030, .0150, .0190, sec(.019).top + .0002, 0, .0012).rotateZ(.03), BLUE, { mode: 'box', edge: .7 });
    scr(.0046, .0011, [0, .0330, 0], [-1, 0, 0], .6); scr(.0046, .0011, [0, -.0400, 0], [-1, 0, 0], 2.1); scr(.0036, .0009, [.0235, sec(.0235).top + .0019, 0], [0, 1, 0], 1.0); }
  // cross screw of the stock and the oval sling-hole escutcheons (both sides)
  for (const s of [-1, 1]) { const zc = sideZ(sec(.542), .0665); steel.push(metal(mirZ(rev(prof([[zc - .002, .0058, 0], [zc + .0008, .0058, .0006], [zc + .0008, .0001]]), 20, 'z'), s).translate(.542, .0665, 0), BLUE, { mode: 'z', edge: .8 })); if (s > 0) dark.push(box(.0100, .0012, .0006, .542, .0665, zc + .0007, .0002));
    for (const [x, y, w] of [[SL.R[0], SL.R[1], .0250], [SL.F[0], SL.F[1], .0230]]) { const zs = sideZ(sec(x), y), st = (hw, hh) => [...arc(hw - hh, 0, hh, -PI / 2, PI / 2, 7), ...arc(-hw + hh, 0, hh, PI / 2, 1.5 * PI, 7)].map(p => [p[0] + x, p[1] + y]);
      steel.push(metal(mirZ(extZ(st(w / 2, .0054), -.0006, .0013, .0005, [st(w / 2 - .0030, .0026)]), s).translate(0, 0, s * zs), BLUE, { mode: 'z', edge: .9 })); dark.push(mirZ(extZ(st(w / 2 - .0028, .0028), 0, .0005, 0), s).translate(0, 0, s * (zs - .0002))); } }
  // round in the magazine (seen with the bolt open)
  brassS.push(cartridgeGeo(true).rotateZ(.035).translate(.4675, BY - .0080, 0));
  // CLOSE-UP DETAIL (only with { macro: true }): the inside of the loading window reads from 16 cm: follower (steel plate with a rib), magazine walls, feed ramp and the bevelled chamber mouth
  const FL_Y = BY - .0135;
  if (macro) { const fl = [[.4235, FL_Y - .0026], [.4235, FL_Y - .0004], [.4255, FL_Y], [.5015, FL_Y], [.5065, FL_Y - .0016], [.5065, FL_Y - .0026]];
    add(extZ(fl, -.0071, .0071, .0006), BLUE_HI, { mode: 'z', edge: .5, shade: .3 });                                                                        // follower
    add(box(.070, .0011, .0026, .4640, FL_Y + .0002, 0, .0004), BLUE, { mode: 'box', edge: .6 });                                                            // follower rib (guides the case rim)
    for (const s of [-1, 1]) add(box(.0835, .0105, .0016, .4650, FL_Y + .0040, s * .0080, .0004), BLUE_D, { mode: 'box', edge: .4 });                          // magazine walls
    add(extZ([[.4990, FL_Y - .0016], [.5122, BY - .0062], [.5122, FL_Y - .0040], [.4990, FL_Y - .0040]], -.0052, .0052, .0005), BRIGHT_D, { mode: 'z', hi: BRIGHT_HI, edge: .6 });   // feed ramp into the chamber
    add(new THREE.RingGeometry(.0066, .0088, 44, 1).rotateY(-PI / 2).translate(X_BREECH - .0002, BY, 0), BRIGHT, { hi: BRIGHT_HI, edge: 0, shade: 0, top: 0 }); }   // bright bevel of the chamber mouth

  // bolt: the turning part (body, handle with a ball) and the non-turning part (cocking piece with a knurled knob)
  const bolt = new THREE.Group(), rot = new THREE.Group(); bolt.name = 'bolt'; rot.position.y = BY; bolt.add(rot);
  { const B = [], bm = (g, base = BRIGHT, o = {}) => B.push(metal(g, base, { hi: BRIGHT_HI, edge: .6, ...o }));
    bm(rev(prof([[.3935, .0075, 0], [.3935, .0105, .0007], [.4960, .0105, .0004], [.4966, .0099, .0003], [.4984, .0099, .0003], [.4990, .0105, .0004], [.5112, .0105, .0006], [.5120, .0098, 0], [.5120, .0074, 0], [.5106, .0068, 0], [.5106, .0001]]), 32));
    bm(box(.0150, .0030, .0022, .5040, 0, .0100, .0006), BRIGHT_D, { mode: 'box' });                                                                         // extractor
    bm(box(.0118, .0094, .0150, X_H, 0, .0128, .0016), BRIGHT, { mode: 'box' });
    bm(box(.0620, .0044, .0040, .4690, 0, .0100, .0010), BRIGHT, { mode: 'box' });                                                                           // guide rib in line with the handle, handle root
    if (!scoped) { const RB = .0100, zB = .0572, t0 = PI - asin(.0044 / RB), pts = [...prof([[.0150, .0056, 0], [.0200, .0053, .001], [.0440, .0045, .001], [zB + RB * cos(t0), .0044, 0]]), ...Array.from({ length: 16 }, (_, i) => { const t = t0 * (1 - (i + 1) / 16); return [zB + RB * cos(t), RB * sin(t)]; })];
      bm(rev(pts, 24, 'z').translate(X_H, 0, 0), BRIGHT, { mode: 'z', edge: .25 }); }
    else { const cv = new THREE.CatmullRomCurve3([[.010, 0], [.024, 0], [.035, -.0030], [.0425, -.0125], [.0455, -.0260], [.0465, -.0390]].map(p => new V3(X_H, p[1], p[0])), false, 'centripetal');
      bm(new THREE.TubeGeometry(cv, 28, .0049, 12, false), BRIGHT, { mode: 'box', edge: 0 }); bm(new THREE.SphereGeometry(.0100, 22, 16).translate(X_H, -.0455, .0468), BRIGHT, { mode: 'box', edge: 0 }); }
    const m = new THREE.Mesh(merge(B), M.bright); m.name = 'boltBody'; rot.add(m);
    if (macro) { const pin = new THREE.Mesh(new THREE.CircleGeometry(.00105, 20).rotateY(PI / 2).translate(.51075, 0, 0), M.dark); pin.name = 'firingPinHole'; rot.add(pin); }   // bolt face: firing-pin hole
    const cg = rev(prof([[.3590, .0001], [.3590, .0116, .0012], [.3640, .0128, .0008], [.3702, .0128, .0008], [.3724, .0100, .0006], [.3724, .0068, .0006], [.3800, .0068, .0006], [.3806, .0102, .0006], [.3950, .0102]]), 40).translate(0, BY, 0);
    paint(cg, (p, n) => { const r = hypot(p.y - BY, p.z), a = atan2(p.y - BY, p.z), kn = r > .0118 && abs(n.x) < .6 ? (floor(a / TAU * 40 + 40.5) % 2 ? .62 : 1.1) : 1; return _c.copy(BRIGHT_D).lerp(BRIGHT_HI, .5 * edgeK(n, 'x')).multiplyScalar(kn * (r < .0032 && p.x < .3595 ? .35 : 1)); });
    const cock = new THREE.Mesh(prep(cg), M.bright); cock.name = 'cockingPiece'; bolt.add(cock); bolt.userData.cock = cock; }

  // sling
  const SLG = slingGeo(scoped), sR = cmap(SL.R[0], SL.R[1], 0), sF = cmap(SL.F[0], SL.F[1], 0), beta = atan2(sF[1] - sR[1], sF[0] - sR[0]), slingPivot = new THREE.Group(), sling = new THREE.Group(); slingPivot.position.set(sR[0], sR[1], 0); slingPivot.rotation.z = beta; slingPivot.add(sling); sling.name = 'sling';
  const toPivot = g => chunkGeo(g, CM).translate(-sR[0], -sR[1], 0).rotateZ(-beta);
  const mesh = (g, m, name, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.name = name; parent.add(o); return o; };
  const group = new THREE.Group(); group.name = scoped ? 'rifleScoped' : 'rifle';
  mesh(toPivot(merge(SLG.leather)), M.strap, 'slingStrap', sling); mesh(toPivot(merge(SLG.steel)), M.bright, 'slingBuckles', sling); mesh(toPivot(merge(SLG.brass)), M.brass, 'slingStuds', sling);

  // scope
  let scope = null, lensM = null, ringOk = null, broken = null;
  if (scoped) { const SC = scopeGeo(); steel.push(...SC.steel); dark.push(...SC.dark); scope = new THREE.Group(); scope.name = 'scope'; group.add(scope);
    mesh(merge(SC.brass), M.brass, 'scopeBrass', scope); lensM = mesh(prep(SC.lens), M.glass, 'scopeLens', scope); ringOk = mesh(prep(SC.ringOk), M.brass, 'scopeRing', scope);
    broken = new THREE.Group(); broken.visible = false; scope.add(broken); mesh(prep(SC.ringBent), M.brass, 'scopeRingBent', broken); mesh(SC.shards, M.glass, 'scopeShards', broken); scope.userData.SY = SC.SY; scope.userData.XL = SC.XL; }

  mesh(chunkGeo(stockGeo(scoped), CM), M.wood, 'stock', group); mesh(chunkGeo(merge(steel), CM), M.steel, 'steel', group); mesh(chunkGeo(merge(dark), CM), M.dark, 'dark', group).castShadow = false; const round = mesh(chunkGeo(merge(brassS), CM), M.brass, 'magCartridge', group); let marks = null;
  if (!scoped) { const R0 = .0180, ring = []; for (let i = 0; i <= 10; i++) { const r = []; for (let j = 0; j <= 8; j++) { const ph = -.62 + j / 8 * 1.24; r.push([.5265 + i / 10 * .040, BY + R0 * cos(ph), R0 * sin(ph), i / 10, 1 - j / 8]); } ring.push(r); }   // mark on top of the ring (reads from the right)
    const mg = grid(ring, { uv: (i, j, p) => [p[3], p[4]], probe: [5, 4, 0, 1, 0] }), mm = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ map: markTex(), alphaTest: .4, roughness: .6, metalness: .3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); mm.name = 'marks'; mm.receiveShadow = true; group.add(mm); marks = mm; }
  bolt.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); group.add(bolt, slingPivot);

  // anchors (Object3D): a film reads their world positions every frame
  const anchors = {}, anc = (name, x, y, z, parent = group) => { const o = new THREE.Object3D(); o.name = 'anchor:' + name; o.position.set(x, y, z); parent.add(o); anchors[name] = o; return o; };
  anc('muzzle', len, BY, 0); anc('breech', X_BREECH, BY, 0); anc('eject', .468, BY + .006, .012); anc('sightFront', xFS, BY + .0320, 0); anc('sightRear', .6148, BY + .0322, 0);
  anc('cheek', ...cmap(.205, sec(.205).top, -.004)); anc('grip', ...cmap(.328, (sec(.328).top + sec(.328).bot) / 2, 0)); anc('handguard', ...cmap(.680, sec(.680).bot, 0)); anc('slingRear', ...sR); anc('slingFront', ...sF);
  if (scoped) { anc('boltKnob', X_H, -.0455, .0468, rot); anc('lens', scope.userData.XL + .0042, scope.userData.SY, 0).rotation.y = PI / 2; } else anc('boltKnob', X_H, 0, .0572, rot);

  // more anchors (chamber, bolt face moving with the bolt, front sight, rear-sight notch, window, follower) and the round tied to the bolt face (anchors.round: origin = centre of the base, local +X = toward the tip)
  anc('chamber', X_BREECH, BY, 0); anc('boltFace', .5120, BY, 0, bolt); anchors.frontSight = anchors.sightFront; anc('rearNotch', .6148, BY + .0302, 0); anc('window', .467, BY + .012, 0); anc('follower', .465, FL_Y, 0);
  const feed = anc('round', 0, 0, 0); feed.visible = false; let feedObj = null;
  const PARK = { depth: .022, drop: .0074, tilt: .11, len: .077 }, st = { slide: 0, handle: 0 };
  const roundLocal = s => { const L0 = PARK.len, xp = X_BREECH + PARK.depth - L0, sc = (X_BREECH - xp) / TRAVEL, face = X_BREECH - s * TRAVEL;   // s = bolt travel (1 = back, 0 = forward)
    if (s >= sc) return [xp, BY - PARK.drop, PARK.tilt]; const u = clamp((sc - s) / Math.max(.05, sc * .6)), e = u * u * (3 - 2 * u); return [face, BY - PARK.drop * (1 - e), PARK.tilt * (1 - e)]; };   // parked on the follower with its tip in the chamber mouth → the bolt face pushes it forward and lifts it onto the bore axis
  const placeFeed = () => { const [x, y, tl] = roundLocal(st.slide); feed.position.set(x, y, 0); feed.rotation.set(0, 0, tl); };
  const setSlide = s => { st.slide = clamp(s); bolt.position.x = -st.slide * TRAVEL; placeFeed(); };
  const setHandle = h => { st.handle = clamp(h); rot.rotation.x = -st.handle * PI / 2; bolt.userData.cock.position.x = -.006 * st.handle; };
  const setBolt = k => { const a = clamp(k / .25), s = clamp((k - .25) / .35); rot.rotation.x = -a * PI / 2; bolt.position.x = -s * TRAVEL; bolt.userData.cock.position.x = -.006 * a; st.handle = a; st.slide = s; placeFeed(); };
  // a round for the rifle: { group } of props/cartridge.js (axis +Y from the base, axis 'y') or cartridge() below (axis X, centred, axis 'x'); without loadRound, setFeed(true) uses the simple round
  const loadRound = (obj, { axis = 'y' } = {}) => { if (feedObj) feed.remove(feedObj); feedObj = obj.group || obj; feedObj.position.set(axis === 'x' ? PARK.len / 2 : 0, 0, 0); feedObj.rotation.set(0, 0, axis === 'x' ? 0 : -PI / 2); feedObj.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); feed.add(feedObj); return feedObj; };
  const setFeed = on => { if (on && !feedObj) loadRound(small(cartridgeGeo(true), 'feedRound', .077), { axis: 'x' }); feed.visible = !!on; };
  // world position and direction of the round for travel s (no state change): { pos (centre of the base), axis (toward the tip), quat (+Y → axis) }
  const roundFrame = (s = st.slide, out = {}) => { const [x, y, tl] = roundLocal(clamp(s)); group.updateMatrixWorld(true); const q = new THREE.Quaternion().setFromRotationMatrix(group.matrixWorld);
    out.pos = (out.pos || new V3()).set(x, y, 0).applyMatrix4(group.matrixWorld); out.axis = (out.axis || new V3()).set(cos(tl), sin(tl), 0).applyQuaternion(q).normalize();
    out.quat = (out.quat || new THREE.Quaternion()).copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), tl - PI / 2)); return out; };
  const stockAt = x => { const S = sec(x), yc = (S.top + S.bot) / 2; return { top: cmap(x, S.top, 0)[1], bot: cmap(x, S.bot, 0)[1], a: cmap(x, yc, S.a)[2], yc: cmap(x, yc, 0)[1] }; };   // stock cross-section at x (after the thickening): hand grips of a rig
  const api = { group, len, bolt, sling, scope, round, anchors, materials: M, setBolt, setSlide, setHandle, setAction(s, h) { setSlide(s); setHandle(h); }, stockAt, chunk: CK, state: st, loadRound, setFeed, roundFrame, park: PARK,
    geo: { BORE_Y: BY, TRAVEL, X_BREECH, X_H, xFS, FL_Y, LEN_ROUND: .077 },
    setFrost(k) { uF.value = clamp(k); if (marks) marks.visible = k < .55; }, setSling(a) { sling.rotation.x = a; }, setRound(on) { round.visible = !!on; },
    // butt on the point butt, muzzle on the ray butt → muzzle (world or parent coordinates), roll = turn about that line (rad)
    place(butt, muzzle, roll = 0) { const b = new V3(...(butt.isVector3 ? butt.toArray() : butt)), d = new V3(...(muzzle.isVector3 ? muzzle.toArray() : muzzle)).sub(b).normalize(), ez = new V3().crossVectors(d, new V3(0, 1, 0));
      if (ez.lengthSq() < 1e-8) ez.set(0, 0, 1); ez.normalize().applyAxisAngle(d, roll); const u = new V3().crossVectors(ez, d), dl = atan2(BY, len), ex = d.clone().multiplyScalar(cos(dl)).addScaledVector(u, -sin(dl)), ey = d.clone().multiplyScalar(sin(dl)).addScaledVector(u, cos(dl));
      group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez)); group.position.copy(b); group.updateMatrixWorld(true); return api; } };
  if (scoped) api.setScopeBroken = on => { lensM.visible = ringOk.visible = !on; broken.visible = !!on; };
  setBolt(0); return api;
}

// ── 7.62×53R round and empty case ──────────────────────────────────────────────────────────────────────────────────────
function cartridgeGeo(full) {                                 // full = with the bullet; axis X, origin at the middle of the length
  const x0 = full ? -.0385 : -.02675, m = x0 + .0535, pts = [[x0, .0001], [x0, .0070, .0003], [x0 + .0015, .0072, .0003], [x0 + .0019, .0062, .0003], [x0 + .0400, .0058, .002], [x0 + .0462, .0043, .0015], [m, .0043, 0]];
  if (full) pts.push([m, .00392]); else pts.push([m, .0038, 0], [m - .020, .0036, 0], [m - .020, .0001]);
  const fin = prof(pts, .0003, 2); if (full) { fin.push([m, .00392]); for (let i = 1; i <= 10; i++) { const t = i / 10; fin.push([m + .0235 * t, .00392 * pow(max(0, 1 - pow(t, 2.3)), .8)]); } }
  const g = rev(fin, 24);
  return paint(g, (p, n) => { const r = hypot(p.y, p.z); if (!full && r < .0040 && p.x > m - .0205 && p.x < m - .0002) return _c.copy(BLACK); if (p.x > m + .0001) return _c.copy(COPPER).multiplyScalar(1 + .15 * n.y);
    if (p.x < x0 + .0002) return r < .0028 ? (full ? _c.copy(COPPER).multiplyScalar(.9) : (r < .0011 ? _c.copy(BLACK) : _c.copy(BRASS_D))) : r < .0034 ? _c.copy(BRASS_D) : _c.copy(BRASS);
    return _c.copy(BRASS).lerp(BRASS_HI, .5 * edgeK(n, 'x')).multiplyScalar((1 + .1 * n.y) * (full ? 1 : lerp(.8, 1, sst(m - .012, m - .03, p.x)))); });
}
const brassMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .85 });
function small(g, name, len) { const group = new THREE.Group(), m = new THREE.Mesh(prep(g), brassMat()); m.castShadow = m.receiveShadow = true; m.name = name; group.add(m); group.name = name; return { group, len, mesh: m }; }
export const build = (ctx, o) => rifle(ctx, o);
export function cartridge(ctx) { return small(cartridgeGeo(true), 'cartridge', .077); }
export function casing(ctx) { return small(cartridgeGeo(false), 'casing', .0535); }

// ── mitten ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function mitten(ctx) {
  const r = .055, G = [], knit = (g, k = 1) => paint(g, () => _c.setRGB(k, k, k));
  const ball = new THREE.SphereGeometry(1, 44, 30); { const P = ball.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .04 * (fbm(x * 2 + 3, y * 2 + z * 1.7, 2) - .5); P.setXYZ(i, x * .058 * k * (1 + .05 * x), y * .051 * k, z * .055 * k); } ball.computeVertexNormals(); }
  const U = ball.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 10, U.getY(i) * 5.5); G.push(knit(ball));
  const th = new THREE.SphereGeometry(1, 26, 18).scale(.027, .0195, .0200).rotateY(-.7).translate(.016, -.008, .0465); { const u = th.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 4.5, u.getY(i) * 2.6); } G.push(knit(th, .985));
  const cuffR = [], KC = 57, NR = 12; for (let i = 0; i <= NR; i++) { const t = i / NR, x = -.038 - t * .040, rr = lerp(.0405, .0425, t) + (i > NR - 4 ? .0020 * sin((i - NR + 4) / 4 * PI) : 0), ring = []; for (let j = 0; j < KC; j++) { const a = j / (KC - 1) * TAU, k = 1 + .040 * cos(a * 28); ring.push([x, rr * k * sin(a) * .92, rr * k * cos(a)]); } cuffR.push(ring); }
  cuffR.push(cuffR[cuffR.length - 1].map(p => [p[0] + .003, p[1] * .5, p[2] * .5]));
  const cuff = grid(cuffR, { uv: (i, j) => [j / (KC - 1) * 3, i * .001], probe: [4, 0, 0, 0, 1] }); G.push(paint(cuff, p => { const a = atan2(p.y / .92, p.z), k = .88 + .14 * (.5 + .5 * cos(a * 28)); return _c.setRGB(k, k, k * 1.01); }));
  const group = new THREE.Group(), m = new THREE.Mesh(merge(G), new THREE.MeshStandardMaterial({ map: knitTex(), vertexColors: true, color: des(PAL.white, .3, 1.02), roughness: .95, metalness: 0 })); m.castShadow = m.receiveShadow = true; m.name = 'mitten'; group.add(m); group.name = 'mitten';
  return { group, r, mesh: m };
}

// ── DEMO ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// ?m=props/rifle: world/showcase.js in the studio state; the iron-sight rifle floats 0.55 m above the studio floor (it lies on the snow ground in the other states), muzzle to +X,
//   bolt handle toward the camera of the side view.
//   t = 0–3 sheet angles · 4–6 light strip (yard, grey, moon) ·
//   7–12 before/after views (the cameras of the source demo, studio): 7 hero rifle three-quarter from the front right · 8 right profile · 9 bolt close-up from the right at 0.45 m
//        (bolt open, brass round in the magazine) · 10 scoped rifle three-quarter, lens toward the camera · 11 broken scope · 12 down the sights from the muzzle (guard ears in front) ·
//   13 frost (setFrost 1) on the receiver, the rifle lying on the snow ground in winter_gold (world/states_winter.js; before/after too) · 14 bolt cycle (t 14 → 15 opens and closes the bolt, setBolt = sin) · 15 rear left (butt plate) · 16 from above · 17 from below (rolled over) ·
//   18 the simple cartridge, two empty cases and the mitten on the studio floor.
// URL (demo only): rf_frost=<0–1>, rf_bolt=<0–1>, rf_sling=<rad> override the rest pose.
// Studio grade: a light state without `post` keeps the grade of the view before it, and showcase.js applies the strip states after it builds the studio, so the demo puts back the stage grade
//   with the studio settings of world/studio.js whenever a studio view starts (studioGrade; the merge should move this into showcase.js).
function studioGrade(ctx, size) {
  const P = ctx.post.P, P0 = {}; for (const k in P) P0[k] = P[k] && P[k].clone ? P[k].clone() : P[k];
  return () => { for (const k in P0) { if (typeof P0[k] === 'number') P[k] = P0[k]; else if (P0[k] && P0[k].copy && P[k] && P[k].copy) P[k].copy(P0[k]); }
    Object.assign(P, { aoRad: size * .16, aoStr: .85, fogDen: 0, bloom: .12 }); P.sunDir.copy(ctx.sunDir); ctx.U.expo.value = P.expo; };
}
export async function demo(ctx) {
  const { scene, Q } = ctx, { showcase } = await import('../world/showcase.js'); await import('../world/states_winter.js');
  const hero = rifle(ctx), hunt = rifle(ctx, { scoped: true }), ct = cartridge(ctx), cs = casing(ctx), cs2 = casing(ctx), ct2 = cartridge(ctx), mt = mitten(ctx), smalls = [ct, cs, cs2, ct2, mt];
  const root = new THREE.Group(); root.name = 'rifleDemo'; root.add(hero.group, hunt.group, ...smalls.map(o => o.group)); scene.add(root);
  const C0 = [.6, .04, 0], CT = [0, .55, 0], tmp = new V3();
  // pose(r, c, yaw, pitch, roll): turns the rifle (order Y, Z, X) and moves it so that its local point C0 (just behind the receiver) lands on the world point c
  const pose = (r, c, yaw = 0, pitch = 0, roll = 0) => { r.group.rotation.set(roll, yaw, pitch, 'YZX'); r.group.position.set(0, 0, 0); r.group.updateMatrixWorld(true); tmp.set(...C0).applyMatrix4(r.group.matrixWorld);
    r.group.position.set(c[0] - tmp.x, c[1] - tmp.y, c[2] - tmp.z); r.group.updateMatrixWorld(true); };
  const loc = (r, x, y, z) => r.group.localToWorld(new V3(x, y, z)).toArray();
  const fQ = k => Q.has(k) ? +Q.get(k) : null;
  const rest = () => { hero.group.visible = true; hunt.group.visible = false; for (const o of smalls) o.group.visible = false; pose(hero, CT); pose(hunt, CT);
    for (const r of [hero, hunt]) { r.setBolt(fQ('rf_bolt') ?? 0); r.setFrost(fQ('rf_frost') ?? 0); r.setSling(fQ('rf_sling') ?? 0); } hunt.setScopeBroken(false); hero.sling.visible = true; };
  // lieDown: drops the rifle (rest pose) until the bottom of its stock touches the showcase ground (the sling hidden): the rifle lying in the snow
  const lieDown = r => { const b = new THREE.Box3().setFromObject(r.group.getObjectByName('stock')); r.group.position.y += box.min.y - b.min.y; r.group.updateMatrixWorld(true); };
  const solo = r => { hero.group.visible = r === hero; hunt.group.visible = r === hunt; };
  rest(); hunt.group.visible = true; const box = new THREE.Box3().setFromObject(hero.group), zParam = box.getSize(new V3()), regrade = studioGrade(ctx, Math.max(.3, Math.max(zParam.x, zParam.y, zParam.z) * .5));   // the studio size showcase.js uses
  // cameras of the source demo (world space; the rifle posed as there)
  const at = (r, p, ...a) => { pose(r, ...a); return loc(r, ...p); }, off = (a, d) => [a[0] + d[0], a[1] + d[1], a[2] + d[2]];
  const aBolt = at(hero, [.452, BY, 0], CT), aScope = at(hunt, [.675, BY + .068, 0], CT), aCyc = at(hero, [.430, BY, 0], CT);
  pose(hero, CT); lieDown(hero); const aFrost = loc(hero, .47, BY, 0);
  pose(hero, CT, -PI / 2); const sightPos = loc(hero, hero.len + .25, BY + .052, .010), sightLook = loc(hero, .62, BY + .030, 0); rest();
  const views = [
    { pos: [.1, .68, 3.35], look: [0, .62, 0], fov: 29, set() { pose(hero, [0, .62, 0], -.50, .56); } },                                              //  7 BA: hero three-quarter
    { pos: [0, .55, 4.35], look: CT, fov: 30 },                                                                                                       //  8 BA: right profile
    { pos: off(aBolt, [.09, .215, .385]), look: aBolt, fov: 36, set() { hero.setBolt(fQ('rf_bolt') ?? .6); } },                                       //  9 BA: bolt close-up
    { pos: [.1, .68, 3.2], look: [0, .60, 0], fov: 27, set() { solo(hunt); pose(hunt, [0, .60, 0], -.80, .44); } },                                  // 10 BA: scoped rifle
    { pos: off(aScope, [.30, .07, .22]), look: aScope, fov: 30, set() { solo(hunt); hunt.setScopeBroken(true); } },                                   // 11 broken scope
    { pos: sightPos, look: sightLook, fov: 24, set() { pose(hero, CT, -PI / 2); } },                                                                 // 12 down the sights
    { pos: off(aFrost, [.13, .20, .40]), look: aFrost, fov: 38, state: 'winter_gold', set() { hero.setFrost(fQ('rf_frost') ?? 1); hero.sling.visible = false; lieDown(hero); } },   // 13 BA: frost on snow
    { pos: off(aCyc, [-.20, .22, .30]), look: aCyc, fov: 38 },                                                                                         // 14 bolt cycle
    { pos: [.1, .66, 3.3], look: [0, .60, 0], fov: 32, set() { pose(hero, [-.04, .58, 0], 2.55, -.50); } },                                          // 15 rear left
    { pos: [0, 4.9, .28], look: CT, fov: 30 },                                                                                                        // 16 from above
    { pos: [0, 4.9, .28], look: CT, fov: 30, set() { pose(hero, CT, 0, 0, PI); } },                                                                   // 17 from below (rolled over)
    { pos: [.12, .22, .42], look: [0, .035, -.05], fov: 34, set() { hero.group.visible = false; for (const o of smalls) o.group.visible = true;          // 18 small props
      ct.group.position.set(-.07, .0072, .02); ct.group.rotation.set(0, .5, 0); cs.group.position.set(.035, .0072, .05); cs.group.rotation.set(0, -.9, 0); ct2.group.position.set(-.04, .0385, -.06); ct2.group.rotation.set(0, 0, PI / 2);
      cs2.group.position.set(.07, .0268, -.01); cs2.group.rotation.set(0, 0, PI / 2); mt.group.position.set(.02, .052, -.17); mt.group.rotation.set(0, -.5, 0); } },
  ].map(v => ({ state: 'studio', ...v }));
  const sc = await showcase(ctx, root, { state: 'studio', front: 'x', ground: '#e8edf2', box, figure: false, views, onView: (i, v) => { rest(); if (v.state === 'studio') regrade(); } });
  const up = sc.update; sc.update = t => { up(t); if (Math.floor(t + 1e-6) === 14) hero.setBolt(sin(PI * (t - 14))); };
  return sc;
}
