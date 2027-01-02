// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/old_key.js: KEY AND LETTER props of the fort cluster (old iron key, envelopes, a parchment letter nailed to a wall, a nail, a seal stamp with sealing wax).
// Each function returns { group, ... }, real metres; nothing is added to the scene by itself. Flat things lie in the XY plane facing +Z (on the floor: group.rotation.x = -pi / 2).
// key(ctx) -> { group, ribbon }: iron key 0.18 m; origin at the centre (x = -0.09..+0.09), shank = X axis (turning in the lock = rotation.x), crown-shaped bow toward -X,
//   the bit near +X points to -Y; bow 8.5 mm thick, shank 1.3 cm, collars 2 cm (lying on the floor it rests on the collars: centre 1 cm above the floor); ribbon = group of the ribbon (can be hidden).
// envelope(ctx, { open = false }) -> { group, seal, mouth, W, H }: envelope 0.24 x 0.16 m, origin at the centre, wax seal and flap on the +Z side; open = torn top edge,
//   1.4 cm gap between the sheets (closed it is 7 mm thick); mouth = Vector3 (local) of the opening centre, where a key goes in (key.group.rotation.z = -pi / 2).
// letter(ctx) -> { group, sheet, nail, web, W, H }: parchment 0.34 x 0.46 m; origin = the nail (top centre), the sheet hangs down along -Y in the XY plane facing +Z, the wall is z = 0.
//   sheet = mesh of the sheet (children: back, seal, blue ribbon), nail = group of the nail, web = cobweb mesh (hide it after the letter is taken down). The writing is illegible scribble (no real text).
// nail(ctx) -> { group }: forged nail 9 cm; origin = underside of the head, shank along -Z (point in the wall), head toward +Z.
// seal(ctx) -> { group, stamp, stick }: brass seal stamp with a turned handle (stands on y = 0, 0.12 m high) + a 9.5 cm stick of red sealing wax lying beside it (at +X).
// Light: any state (on the rock behind the vault door: fort_tunnel_crowd). Demo: ?m=props/old_key (4 views in the fort tunnel: letter on the rock, key in the lock, key + envelope on the stool + seal, letter close; ?view=0..3).
// Example: const k = key(ctx); k.group.position.copy(door.keyhole(2)); k.group.rotation.y = Math.PI / 2; scene.add(k.group);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import { PAL } from '../sets/fort_layout.js';

const PI = Math.PI, V2 = THREE.Vector2, V3 = THREE.Vector3, P = PAL;
const M = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const col = (hex, k = .16) => { const c = new THREE.Color(hex), l = c.r * .2126 + c.g * .7152 + c.b * .0722; return c.lerp(new THREE.Color(l, l, l), k); };   // colour with reduced saturation (post raises it)
const prep = g => { const y = g.index ? g.toNonIndexed() : g, n = y.attributes.position.count; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) y.deleteAttribute(k);
  if (!y.attributes.color) y.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); if (!y.attributes.uv) y.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.map(prep), false);
const box = (sx, sy, zParam, x, y, z, r = .006, seg = 3) => new RoundedBoxGeometry(sx, sy, zParam, seg, Math.min(r, sx * .45, sy * .45, zParam * .45)).translate(x, y, z);
const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(p => new V2(Math.max(p[0], 1e-4), p[1])), seg);
const flat = g => { const y = g.index ? g.toNonIndexed() : g; y.computeVertexNormals(); return y; };
const ext = (shape, depth, bt = .002, bs = bt, seg = 2, cs = 20) => new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, depth - 2 * bt), bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelOffset: -bs, bevelSegments: seg, curveSegments: cs }).translate(0, 0, -depth / 2 + bt);
const uvs = (g, s) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * s, u.getY(i) * s); return g; };
function prof(pts, r0 = .004, n = 3) {   // profile [[r, y, f?]...] -> points with rounded corners (f = corner radius; 0 = sharp point)
  const out = [];
  pts.forEach((p, i) => {
    const f = p[2] ?? r0; if (i === 0 || i === pts.length - 1 || !f) { out.push([p[0], p[1]]); return; }
    const a = pts[i - 1], c = pts[i + 1], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]), ka = Math.min(f, la * .45) / la, kc = Math.min(f, lc * .45) / lc;
    const A = [p[0] + (a[0] - p[0]) * ka, p[1] + (a[1] - p[1]) * ka], C = [p[0] + (c[0] - p[0]) * kc, p[1] + (c[1] - p[1]) * kc];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * C[0], u * u * A[1] + 2 * u * t * p[1] + t * t * C[1]]); }
  });
  return out;
}
const tint = (g, fn) => { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), a = new V3(), b = new V3();   // vertex colour: fn(position, normal) -> multiplier or [r, g, b]
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i); const k = fn(a, b); if (k.length) c.set(k, i * 3); else c.fill(k, i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const edgeZ = n => util.sst(.2, .7, Math.min(Math.abs(n.z), Math.hypot(n.x, n.y)));   // bevelled edge of a body extruded along Z
// flat ribbon in the XY plane through points [[x, y]...]: width w, zf(t, x, y) = height z, notch = depth of the V cut at the end
function strip(pts, w, zf = () => 0, notch = 0, seg = 20) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], 0))), pos = [], uv = [], idx = [], Q = new V3(), T = new V3();
  for (let i = 0; i <= seg; i++) { const t = i / seg; c.getPointAt(t, Q); c.getTangentAt(t, T); const nx = -T.y, ny = T.x, z = zf(t, Q.x, Q.y);
    for (let j = 0; j < 3; j++) { const s = (j - 1) * w / 2, bk = i === seg && j === 1 ? notch : 0; pos.push(Q.x + nx * s - T.x * bk, Q.y + ny * s - T.y * bk, z + (j === 1 ? w * .05 : 0)); uv.push(j / 2, t); }
    if (i) { const a = (i - 1) * 3, b = i * 3; for (let j = 0; j < 2; j++) idx.push(a + j, b + j, a + j + 1, a + j + 1, b + j, b + j + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const blob = (g, x, y, r, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
const stroke = (g, pts, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
// old paper: blotchy base, yellowed (darkening) edges, damp spots
function paper(g, w, h, rnd, base, edge, n = 60) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) blob(g, rnd() * w, rnd() * h, (.06 + rnd() * .2) * w, rnd() > .5 ? 'rgba(255,250,232,.20)' : 'rgba(176,140,84,.16)');
  const per = 2 * (w + h), st = Math.max(10, w * .03);
  for (let d = 0; d < per; d += st) { const q = d < w ? [d, 0] : d < w + h ? [w, d - w] : d < 2 * w + h ? [d - w - h, h] : [0, d - 2 * w - h], r = w * (.05 + rnd() * .07), gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
    gr.addColorStop(0, edge + '.44)'); gr.addColorStop(.5, edge + '.17)'); gr.addColorStop(1, edge + '0)'); g.fillStyle = gr; g.fillRect(q[0] - r, q[1] - r, 2 * r, 2 * r); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(140,96,48,${.08 + rnd() * .16})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 3.5, 0, PI * 2); g.fill(); }
}
// illegible writing: a line of 'words' made of waves with an occasional stroke up or down
function scribble(g, rnd, y, x0, x1, A, lw) {
  g.lineCap = g.lineJoin = 'round';
  for (let x = x0; x < x1 - 12;) { const l = Math.min(x1 - x, (30 + rnd() * 80) * A / 6), ph = rnd() * 6, f = (.5 + rnd() * .25) * 6 / A, pts = [[x, y]]; let nx = x + (4 + rnd() * 10) * A / 6;
    for (let k = x; k <= x + l; k += 1.5) { const yy = y - Math.abs(Math.sin(k * f + ph)) * A + A * .4; if (k >= nx) { pts.push([k, y + (rnd() > .4 ? -A * 2.3 : A * 1.8)], [k + 1.2, yy]); nx = k + (9 + rnd() * 16) * A / 6; } else pts.push([k, yy]); }
    stroke(g, pts, `rgba(72,44,22,${.68 + rnd() * .26})`, lw); x += l + (8 + rnd() * 8) * A / 6; }
}
function crownShape(w, h) {   // small crown: band below, three points above; centred at the origin
  const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a * .82, -b); s.lineTo(a * .82, -b); s.lineTo(a * .86, -b * .35); s.lineTo(a, b * .62); s.lineTo(a * .52, b * .05); s.lineTo(0, b); s.lineTo(-a * .52, b * .05); s.lineTo(-a, b * .62); s.lineTo(-a * .86, -b * .35); s.lineTo(-a * .82, -b); return s;
}

let _m = null;
function mats() {
  if (_m) return _m;
  const rnd = util.rng(5531), S = o => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o });
  // dark iron with rust (the canvas carries the colour); rusty = a badly rusted nail
  const ironTex = (base, n, a) => util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) blob(g, rnd() * w, rnd() * h, 20 + rnd() * 50, rnd() > .5 ? 'rgba(84,88,104,.30)' : 'rgba(10,10,16,.34)');
    for (let i = 0; i < n; i++) blob(g, rnd() * w, rnd() * h, 8 + rnd() * 26, `rgba(154,90,48,${a * (.5 + rnd() * .5)})`);
    for (let i = 0; i < 300; i++) { g.fillStyle = rnd() > .5 ? 'rgba(150,120,96,.16)' : 'rgba(8,8,10,.22)'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); } }, { repeat: true });
  const pitN = util.heightTex(128, util.per((x, y) => util.fbm(x, y, 3), 20), 2.8).normalMap; pitN.repeat.set(2, 2);
  _m = {
    iron: S({ map: ironTex('#33343e', 34, .5), roughness: .62, metalness: .45, normalMap: pitN, normalScale: new V2(.6, .6) }),
    rusty: S({ map: ironTex('#4a3a34', 90, .75), roughness: .78, metalness: .25, normalMap: pitN, normalScale: new V2(.8, .8) }),
    wax: S({ color: col(P.wax, .3).multiplyScalar(.82), roughness: .45 }),
    ribbonRed: S({ color: col('#b0575a', .2), roughness: .9, side: THREE.DoubleSide }),
    ribbonBlue: S({ color: col(P.ribbonBlue, .18), roughness: .85, side: THREE.DoubleSide }),
    brass: S({ color: P.brass, roughness: .42, metalness: .8 }),
    wood: S({ color: col(P.wood, .32), roughness: .7 }),
    inside: S({ color: '#55452f', roughness: 1 }),
  };
  return _m;
}

// wax seal with a small crown: irregular pressed rim, stamped centre; lies in the XY plane facing +Z, bottom at z = 0
function waxSeal(R, seed = 1) {
  const m = mats(), t = R * .30, zs = t * .62, g = lathe(prof([[0, 0], [R * .98, 0, R * .06], [R, t * .55, R * .1], [R * .88, t, R * .08], [R * .72, zs + t * .04, R * .05], [0, zs]], R * .05, 3), 48), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), f = 1 + (.07 * Math.sin(2 * a + 1.3 * seed) + .05 * Math.sin(3 * a + .4 + seed) + .03 * Math.sin(5 * a + 2.1 * seed)) * util.sst(R * .6, R, Math.hypot(x, z)); p.setX(i, x * f); p.setZ(i, z * f); }
  g.rotateX(PI / 2); tint(g, q => .92 + .2 * util.sst(R * .7, R * .9, Math.hypot(q.x, q.y)));
  const a = R * .40, b = R * .29, rel = [ext(crownShape(2 * a, 2 * b), R * .075, R * .022, R * .022, 1).translate(0, -R * .03, zs + R * .03), new THREE.TorusGeometry(R * .655, R * .03, 6, 44).translate(0, 0, zs + R * .005)];
  for (const [x, y] of [[-a, b * .62], [0, b], [a, b * .62]]) rel.push(new THREE.SphereGeometry(R * .055, 10, 8).scale(1, 1, .7).translate(x, y - R * .03, zs + R * .05));
  for (const r of rel) tint(r, () => 1.22);
  return M(merge([g, ...rel]), m.wax);
}

export function key(ctx) {
  const m = mats(), G = new THREE.Group(), X0 = -.034, q = (u, v) => [X0 - u, v]; G.name = 'key';
  // bow: a crown with three points (toward -X) and a hole, small balls on the points
  const bow = new THREE.Shape(), mv = (u, v) => bow.moveTo(...q(u, v)), ln = (u, v) => bow.lineTo(...q(u, v)), qc = (cu, cv, u, v) => bow.quadraticCurveTo(...q(cu, cv), ...q(u, v));
  mv(0, -.019); ln(.011, -.021); ln(.049, -.0305); ln(.031, -.015); ln(.053, 0); ln(.031, .015); ln(.049, .0305); ln(.011, .021); ln(0, .019); ln(0, -.019);
  const hole = new THREE.Path(); hole.absellipse(X0 - .0195, 0, .0062, .0125, 0, PI * 2, true, 0); bow.holes.push(hole);
  const parts = [uvs(ext(bow, .0085, .0022, .0022, 2, 24), 14)];
  for (const [u, v] of [[.0495, -.0305], [.0535, 0], [.0495, .0305]]) parts.push(new THREE.SphereGeometry(.0050, 14, 10).scale(1, 1, .86).translate(...q(u, v), 0));
  // bit: square with three notches from below
  const bit = new THREE.Shape(); [[.050, -.0035], [.082, -.0035], [.082, -.036], [.0775, -.036], [.0775, -.028], [.0735, -.028], [.0735, -.036], [.0695, -.036], [.0695, -.022], [.0655, -.022], [.0655, -.036], [.0615, -.036], [.0615, -.026], [.0575, -.026], [.0575, -.036], [.050, -.036], [.050, -.0035]].forEach((p, i) => i ? bit.lineTo(p[0], p[1]) : bit.moveTo(p[0], p[1]));
  parts.push(uvs(ext(bit, .0062, .0009, .0009, 1), 14));
  for (const g of parts) tint(g, (p, n) => 1 + 1.0 * edgeZ(n));
  // shank: round, two collars near the bow, a pin at the end
  const sh = lathe(prof([[0, -.038], [.0080, -.038, .001], [.0080, -.0345, .0015], [.0100, -.030, .003], [.0070, -.0255, .002], [.0070, -.0215, .002], [.0094, -.017, .003], [.0064, -.0125, .002], [.0064, .0842, .0012], [.0050, .0860, .001], [.0050, .0888, .0012], [0, .090]], .002, 3), 24);
  tint(sh, p => 1 + 1.1 * util.sst(.0078, .0098, Math.hypot(p.x, p.z))); parts.push(sh.rotateZ(-PI / 2));
  const kg = merge(parts); kg.computeBoundingBox(); const bx = kg.boundingBox, ks = .18 / (bx.max.x - bx.min.x), kx = -(bx.max.x + bx.min.x) / 2 * ks, fit = g => g.scale(ks, ks, ks).translate(kx, 0, 0);   // exactly 0.18 m, centred at the origin
  G.add(M(fit(kg), m.iron));
  // short faded red ribbon: a loop around the bow, a knot, two ends
  const zf = t => util.lerp(.0012, -.0094, util.sst(0, .5, t)) + .0006 * Math.sin(t * 9), rb = [new THREE.TorusGeometry(.0078, .0015, 8, 28).rotateY(PI / 2).scale(2.4, 1, .76).translate(X0 - .0195, -.0178, 0), new THREE.SphereGeometry(.0042, 12, 10).scale(1.3, 1, .8).translate(X0 - .0195, -.0285, .0008),
    strip([[-.0535, -.029], [-.060, -.044], [-.056, -.060], [-.064, -.076]], .0085, zf, .005), strip([[-.0535, -.029], [-.046, -.045], [-.047, -.061], [-.038, -.073]], .0085, zf, .005)];
  const ribbon = new THREE.Group(); ribbon.add(M(fit(merge(rb)), m.ribbonRed)); G.add(ribbon);
  return { group: G, ribbon };
}

export function envelope(ctx, { open = false } = {}) {
  const m = mats(), G = new THREE.Group(), W = .24, Hh = .16, zs = open ? .0075 : .0028, th = .0012, rnd = util.rng(open ? 5541 : 5542); G.name = 'envelope';
  const X = v => (v / W + .5) * 720, Y = v => (.5 - v / Hh) * 480, puv = g => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / W + .5, p.getY(i) / Hh + .5); return g; };
  // top edge: straight, torn on the open envelope (the front sheet lower than the back one)
  const top = (amp, base, n = 30) => { const out = []; for (let i = 0; i <= n; i++) out.push([-W / 2 + W * i / n, Hh / 2 - (open ? base + amp * rnd() + (i % 5 === 2 ? amp * .8 : 0) : 0)]); return out; };
  const sheet = (tp, z) => { const s = new THREE.Shape(), r = .004; s.moveTo(-W / 2, tp[0][1]); s.lineTo(-W / 2, -Hh / 2 + r); s.quadraticCurveTo(-W / 2, -Hh / 2, -W / 2 + r, -Hh / 2); s.lineTo(W / 2 - r, -Hh / 2); s.quadraticCurveTo(W / 2, -Hh / 2, W / 2, -Hh / 2 + r); for (let i = tp.length - 1; i >= 0; i--) s.lineTo(tp[i][0], tp[i][1]);
    return puv(new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, z - th / 2)); };
  const tf = top(.012, .006), tb = top(.006, .001), tipY = -.014;
  // canvas of the front: paper, flap edges (dark groove + light edge), side seams; back: paper with three wavy address lines
  const front = util.canvasTex(720, 480, (g, w, h) => { paper(g, w, h, rnd, '#eadfc2', 'rgba(150,108,52,');
    const V = d => [[X(-W / 2), Y(Hh / 2) + d], [X(-.06), Y(.028) + d], [X(-.012), Y(tipY + .002) + d], [X(0), Y(tipY) + d], [X(.012), Y(tipY + .002) + d], [X(.06), Y(.028) + d], [X(W / 2), Y(Hh / 2) + d]];
    g.lineJoin = g.lineCap = 'round'; stroke(g, V(4), 'rgba(255,250,236,.6)', 3); stroke(g, V(0), 'rgba(104,78,44,.6)', 2.6);
    for (const s of [-1, 1]) stroke(g, [[X(s * W / 2), Y(-Hh / 2)], [X(s * .035), Y(-.012)]], 'rgba(104,78,44,.3)', 2); });
  const back = util.canvasTex(720, 480, (g, w, h) => { paper(g, w, h, rnd, '#e7dbbc', 'rgba(150,108,52,'); for (let i = 0; i < 3; i++) scribble(g, rnd, 210 + i * 46, 230 + i * 26, 520 - i * 34, 7, 2.6); });
  const pm = map => new THREE.MeshStandardMaterial({ map, roughness: .9, metalness: 0 });
  // flap as a thin layer on the front sheet (a real edge)
  const fl = new THREE.Shape(); fl.moveTo(tf[0][0] + .002, tf[0][1] - .0006); fl.quadraticCurveTo(-.05, .02, -.008, tipY + .003); fl.quadraticCurveTo(0, tipY - .003, .008, tipY + .003); fl.quadraticCurveTo(.05, .02, tf[tf.length - 1][0] - .002, tf[tf.length - 1][1] - .0006); for (let i = tf.length - 2; i > 0; i--) fl.lineTo(tf[i][0], tf[i][1] - .0006);
  const flap = puv(new THREE.ExtrudeGeometry(fl, { depth: .0008, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, zs + th / 2));
  const fh = open ? Hh - .030 : Hh - .004, fill = box(W - .006, fh, 2 * zs - th, 0, -Hh / 2 + .002 + fh / 2, 0, .001, 1);
  const seal = waxSeal(.019, open ? 2.3 : 1); seal.position.set(0, tipY + .005, zs + th / 2 + .0006); seal.rotation.z = open ? .35 : -.12;
  G.add(M(merge([sheet(tf, zs), flap]), pm(front)), M(sheet(tb, -zs), pm(back)), M(merge([fill]), m.inside), seal);
  return { group: G, seal, mouth: new V3(0, Hh / 2 - .02, 0), W, H: Hh };
}

export function nail(ctx) {
  const m = mats(), G = new THREE.Group(); G.name = 'nail';
  // square forged shank (tapering to the point at -Z) and an irregular angular head
  const sh = flat(new THREE.CylinderGeometry(.0048, .0009, .082, 4, 3).rotateY(PI / 4).rotateX(PI / 2).translate(0, 0, -.041));
  const hd = new THREE.ConeGeometry(.0112, .0075, 6, 1), p = hd.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = 1 + (util.hash2(Math.round(x * 3e3) + 5, Math.round(z * 3e3)) - .5) * .32; p.setX(i, x * f); p.setZ(i, z * f); }
  const rim = new THREE.CylinderGeometry(.0112, .0105, .0022, 6, 1);
  const g = merge([sh, flat(hd.rotateX(PI / 2).translate(0, 0, .0022 + .00375)), flat(rim.rotateX(PI / 2).translate(0, 0, .0011))]); tint(g, (q, n) => .9 + .5 * util.sst(.002, .009, q.z) + .25 * util.fbm(q.z * 60, q.x * 200, 2));
  G.add(M(g, m.rusty));
  return { group: G };
}

export function letter(ctx) {
  const m = mats(), G = new THREE.Group(), W = .34, Hs = .46, TOP = .022, NX = 34, NY = 46, rnd = util.rng(5551), TW = 680, TH = 920; G.name = 'letter';
  const X = v => (v / W + .5) * TW, Y = v => (TOP - v) / Hs * TH, sx = .085, sy = TOP - Hs + .105;   // m (origin = the nail) -> canvas px; centre of the seal
  // parchment: stains, dark edges, two folds, a rust mark under the nail, a heading, 9 lines of scribble, a big signature flourish, a greasy ring under the seal
  const tex = util.canvasTex(TW, TH, (g, w, h) => { paper(g, w, h, rnd, '#e5d8b0', 'rgba(126,88,44,', 90);
    for (const yy of [.14, .29]) { stroke(g, [[0, Y(TOP - yy)], [w, Y(TOP - yy)]], 'rgba(110,80,40,.36)', 2.5); stroke(g, [[0, Y(TOP - yy) + 3], [w, Y(TOP - yy) + 3]], 'rgba(255,248,224,.35)', 2); }
    blob(g, X(0), Y(0), 30, 'rgba(120,66,26,.5)'); stroke(g, [[X(0), Y(0)], [X(.001), Y(-.02)], [X(-.001), Y(-.045)]], 'rgba(120,66,26,.22)', 5); g.fillStyle = '#2a1a10'; g.beginPath(); g.ellipse(X(0), Y(0), 5, 7, 0, 0, PI * 2); g.fill();
    scribble(g, rnd, Y(-.050), X(-.078), X(.078), 11, 3.4);
    for (let i = 0; i < 9; i++) scribble(g, rnd, Y(-.098 - i * .0225), X(-.135) + (i ? 0 : 34), i === 8 ? X(.01) : X(.135) - rnd() * 26, 5.2, 2.1);
    const x0 = X(-.132), y0 = Y(sy + .004), sig = []; for (let i = 0; i <= 150; i++) { const t = i / 150; sig.push([x0 + 290 * t + 24 * Math.sin(t * 21.4 + 1), y0 - 40 * Math.sin(t * 21.4) * (1 - .55 * t) - 8 * t]); }
    g.lineCap = g.lineJoin = 'round'; for (let i = 0; i < 5; i++) stroke(g, sig.slice(i * 30, i * 30 + 31), 'rgba(60,34,16,.9)', 4.6 - i * .5);
    g.strokeStyle = 'rgba(60,34,16,.85)'; g.lineWidth = 2.8; g.beginPath(); g.moveTo(sig[150][0], sig[150][1]); g.bezierCurveTo(x0 + 340, y0 + 66, x0 + 130, y0 + 30, x0 + 6, y0 + 56); g.quadraticCurveTo(x0 - 26, y0 + 62, x0 - 12, y0 + 40); g.stroke();
    blob(g, X(sx), Y(sy), 96, 'rgba(150,100,50,.26)'); });
  // mesh of the letter: curled corners, folds, close to the wall at the nail; the edge slightly uneven
  const zf = (x, y) => { const yy = TOP - y, pin = util.sst(0, .12, Math.hypot(x, y)), cr = (cx, cy, a, s = .075) => a * Math.exp(-(((x - cx) ** 2 + (y - cy) ** 2) / (s * s)));
    return .004 + pin * (.006 + cr(-W / 2, TOP - Hs, .026) + cr(W / 2, TOP - Hs, .034, .085) + cr(-W / 2, TOP, .018) + cr(W / 2, TOP, .014) + .003 * Math.sin(yy * 21 + x * 7) + .006 * (util.fbm(x * 8 + 3.1, y * 8 + 1.7, 3) - .5) - .0035 * (Math.exp(-(((yy - .14) / .012) ** 2)) + Math.exp(-(((yy - .29) / .012) ** 2)))); };
  const geo = new THREE.PlaneGeometry(W, Hs, NX, NY).translate(0, TOP - Hs / 2, 0), p = geo.attributes.position;
  for (let iy = 0; iy <= NY; iy++) for (let ix = 0; ix <= NX; ix++) { const i = iy * (NX + 1) + ix; let x = p.getX(i), y = p.getY(i); const j = .0005 + .0075 * util.fbm((ix + iy) * .31 + 2, (ix - iy) * .23 + 5, 2) ** 2 * 2;
    if (ix === 0) x += j; if (ix === NX) x -= j; if (iy === 0) y -= j; if (iy === NY) y += j; if (ix >= NX - 1 && iy >= NY - 1) { x -= .006; y += .006; } p.setXYZ(i, x, y, zf(x, y)); }
  geo.computeVertexNormals();
  const sheet = M(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .86, metalness: 0, shadowSide: THREE.DoubleSide })); sheet.name = 'sheet';
  sheet.add(M(geo, new THREE.MeshStandardMaterial({ color: col(P.parchmentDark, .1), roughness: .9, metalness: 0, side: THREE.BackSide }), false));
  // big seal on a short blue ribbon (two ends with a notch), children of the sheet
  const rz = (t, x, y) => zf(x, y) + .0012, rib = merge([strip([[sx - .006, sy + .006], [sx - .018, sy - .040], [sx - .022, sy - .078]], .017, rz, .011), strip([[sx + .006, sy + .006], [sx + .016, sy - .044], [sx + .027, sy - .074]], .017, rz, .011)]);
  const seal = waxSeal(.034, 1.7); seal.position.set(sx, sy, zf(sx, sy) + .0022); seal.rotation.z = .18; sheet.add(M(rib, m.ribbonBlue), seal);
  // nail (head 1.7 cm in front of the wall, slightly tilted) and a dusty cobweb from the nail to the top right corner of the letter and to the wall
  const nl = nail(ctx); nl.group.position.set(0, .002, .017); nl.group.rotation.x = -.22;
  const A = new V3(.003, .005, .016), B = new V3(W / 2 - .004, TOP - .003, zf(W / 2 - .004, TOP - .003) + .001), C = new V3(.21, .13, .004), D = new V3(.03, .118, .001), n = 14, wp = [], wu = [], wi = [], Q = new V3();
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; Q.set(0, 0, 0).addScaledVector(B, u * u).addScaledVector(C, 2 * u * t).addScaledVector(D, t * t); wp.push(A.x, A.y, A.z, Q.x, Q.y, Q.z); wu.push(t, 0, t, 1); if (i) wi.push((i - 1) * 2, (i - 1) * 2 + 1, i * 2 + 1); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wu, 2)); wg.setIndex(wi); wg.computeVertexNormals();
  const webTex = util.canvasTex(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); const us = []; for (let k = 0; k <= 9; k++) us.push((k + (k && k < 9 ? (rnd() - .5) * .5 : 0)) / 9 * (w - 6) + 3); g.lineCap = 'round';
    blob(g, w / 2, h, w * .6, 'rgba(226,220,206,.20)');
    for (const u of us) stroke(g, [[u, 0], [u, h]], 'rgba(236,230,216,.9)', 1.8);
    for (const v of [.2, .32, .44, .56, .68, .8, .91]) for (let k = 0; k < 9; k++) { if (rnd() < .14) continue; const y = (1 - v) * h; g.strokeStyle = 'rgba(232,226,212,.78)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(us[k], y + (rnd() - .5) * 5); g.quadraticCurveTo((us[k] + us[k + 1]) / 2, y + 12 + rnd() * 9, us[k + 1], y + (rnd() - .5) * 5); g.stroke(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(214,206,190,${.12 + rnd() * .3})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.2, 1 + rnd() * 2.2); } });
  const web = new THREE.Mesh(wg, ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: webTex, color: '#d9d3c6', roughness: 1, metalness: 0, side: THREE.DoubleSide, depthWrite: false }))); web.name = 'web'; web.renderOrder = 4;
  G.add(sheet, nl.group, web);
  return { group: G, sheet, nail: nl.group, web, W, H: Hs };
}

export function seal(ctx) {
  const m = mats(), G = new THREE.Group(), stamp = new THREE.Group(), stick = new THREE.Group(); G.name = 'seal';
  // seal stamp: brass die with a neck, turned wooden handle with a knob
  const br = lathe(prof([[0, 0], [.0175, 0, .0015], [.0175, .010, .002], [.012, .016, .003], [.009, .024, .003], [.0118, .028, .002], [.0118, .033, .002], [.006, .035, 0], [0, .035]], .002, 3), 36); tint(br, p => .95 + .25 * util.sst(.012, .0175, Math.hypot(p.x, p.z)));
  const wd = lathe(prof([[0, .033], [.0088, .034, .002], [.0092, .040, .003], [.0128, .050, .006], [.0158, .066, .01], [.0108, .086, .008], [.0086, .092, .003], [.0128, .100, .005], [.0138, .109, .006], [.0085, .118, .005], [0, .120]], .003, 3), 36); tint(wd, p => .84 + 16 * Math.max(0, Math.hypot(p.x, p.z) - .0085) + .2 * util.fbm(p.y * 60, Math.atan2(p.z, p.x) * 2, 2) - .4 * Math.exp(-(((p.y - .0405) / .002) ** 2)) - .4 * Math.exp(-(((p.y - .0925) / .0022) ** 2)));
  stamp.add(M(merge([br]), m.brass), M(merge([wd]), m.wood));
  // stick of wax: square, one end melted (a darker drop)
  const wx = [box(.012, .012, .095, 0, .006, 0, .003), new THREE.SphereGeometry(.0078, 14, 10).scale(1.05, .8, 1.3).translate(0, .0058, .049), new THREE.SphereGeometry(.0042, 10, 8).scale(1.2, .5, 1.6).translate(.003, .0022, .060)];
  tint(wx[0], p => .96 + .12 * util.fbm(p.z * 40, p.x * 90, 2)); tint(wx[1], () => .7); tint(wx[2], () => .66);
  stick.add(M(merge(wx), m.wax)); stick.position.set(.05, 0, .005); stick.rotation.y = .35;
  G.add(stamp, stick);
  return { group: G, stamp, stick };
}

// demo: the props in the fort tunnel (sets/fort_tunnel.js): view 0 the letter on the rock behind the open door, 1 the key in the bottom lock, 2 key and open envelope on the stool, seal on the floor, 3 letter close (?view=0..3 pins one)
export async function demo(ctx) {
  const T = await (await import('../sets/fort_tunnel.js')).build(ctx, { extra: true }), W = p => T.at(...p).toArray(), pin = ctx.Q.has('view') ? +ctx.Q.get('view') : -1;
  const k = key(ctx), e = envelope(ctx, { open: true }), s = seal(ctx), lay = (o, x, y, z, ry) => { const h = new THREE.Group(); o.group.rotation.x = -PI / 2; h.add(o.group); h.position.set(x, y, z); h.rotation.y = ry; T.group.add(h); };
  lay(e, 1.18, .4685, 2.55, -.25); lay(k, 1.2, .4815, 2.5, .6); s.group.position.set(.86, 0, 2.38); s.group.rotation.y = .6; T.group.add(s.group);
  const views = [{ cam: [[.12, 1.62, 1.15], [.06, 1.6, -.25], 36], st: 'fort_tunnel_crowd', set: { open: 1 } }, { cam: [[1.4, 1.05, 1.45], [.5, .75, .12], 38], set: { bolts: [1, 1, 0], key: 2 } },
    { cam: [[.45, 1.12, 3.45], [1.12, .36, 2.5], 36] }, { cam: [[.12, 1.75, .75], [.06, 1.75, -.25], 34], st: 'fort_tunnel_crowd', set: { open: 1 } }];
  return { dur: views.length, update(t) { const v = views[pin >= 0 ? pin : Math.min(views.length - 1, Math.floor(t + 1e-6))]; ctx.setState(v.st || 'fort_tunnel'); T.set(v.set || {}); T.update(t);
    ctx.setCam(W(v.cam[0]), W(v.cam[1]), v.cam[2]); } };
}
