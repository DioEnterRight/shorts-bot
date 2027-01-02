// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/guard_post.js: GUARD POST props of the fort cluster. Each function returns { group, ... }; group origin on the floor (y = 0) at the centre, real metres; nothing is added to the scene by itself.
// stool(ctx, { legs = 3 }) -> { group, seatY }: wooden stool, seat diameter 0.40 m (5.6 cm thick), height 0.46 m, splayed legs with rungs.
// brazier(ctx, { I = 1.6 }) -> { group, light, set(k), body, halo }: cast-iron bowl 0.34 m on three legs, height 0.26 m (coals up to 0.30 m); light = PointLight without shadow; set(k) = glow 0..1.
// halberd(ctx) -> { group, len, headY }: halberd 2.2 m; origin = foot of the shaft, shaft along +Y, blade in the XY plane (axe toward +X, hook toward -X, spike up), tassel under the head.
// cup(ctx) -> { group }: tin cup 9 cm wide and high, handle toward +X, a dent at the back left.   kettle(ctx) -> { group }: black kettle 18 cm wide, 17 cm high (24 cm with the handle), spout toward +X.
// blanket(ctx) -> { group }: folded wool blanket 0.55 x 0.14 x 0.40 m (X x Y x Z), 3 layers, folds on +-Z, stripes near +X.
// Light: any state (by the vault door: fort_tunnel). Demo: ?m=props/guard_post (4 views in the fort tunnel: niche with brazier and kettle, stool + cup + blanket, halberd, brazier close; ?view=0..3).
// Example: const s = stool(ctx, { legs: 4 }); s.group.position.set(1.2, 0, 2.5); group.add(s.group);
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import { PAL } from '../sets/fort_layout.js';
import { additive } from './lantern.js';

const PI = Math.PI, V2 = THREE.Vector2, V3 = THREE.Vector3, P = PAL;
const M = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
const col = (hex, k = .16) => { const c = new THREE.Color(hex), l = c.r * .2126 + c.g * .7152 + c.b * .0722; return c.lerp(new THREE.Color(l, l, l), k); };   // colour with reduced saturation (post raises it)
// unify attributes (position, normal, uv, color) and merge into one mesh
const prep = g => { const y = g.index ? g.toNonIndexed() : g, n = y.attributes.position.count; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) y.deleteAttribute(k);
  if (!y.attributes.color) y.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); if (!y.attributes.uv) y.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.map(prep), false);
const box = (sx, sy, zParam, x, y, z, r = .006, seg = 3) => new RoundedBoxGeometry(sx, sy, zParam, seg, Math.min(r, sx * .45, sy * .45, zParam * .45)).translate(x, y, z);
const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(p => new V2(Math.max(p[0], 1e-4), p[1])), seg);
const flat = g => { const y = g.index ? g.toNonIndexed() : g; y.computeVertexNormals(); return y; };
const ext = (shape, depth, bt = .002, bs = bt, seg = 2, cs = 20) => new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, depth - 2 * bt), bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelOffset: -bs, bevelSegments: seg, curveSegments: cs }).translate(0, 0, -depth / 2 + bt);
// profile [[r, y, f?]...] -> points with rounded corners (f = corner radius; 0 = sharp point)
function prof(pts, r0 = .004, n = 3) {
  const out = [];
  pts.forEach((p, i) => {
    const f = p[2] ?? r0; if (i === 0 || i === pts.length - 1 || !f) { out.push([p[0], p[1]]); return; }
    const a = pts[i - 1], c = pts[i + 1], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]), ka = Math.min(f, la * .45) / la, kc = Math.min(f, lc * .45) / lc;
    const A = [p[0] + (a[0] - p[0]) * ka, p[1] + (a[1] - p[1]) * ka], C = [p[0] + (c[0] - p[0]) * kc, p[1] + (c[1] - p[1]) * kc];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * C[0], u * u * A[1] + 2 * u * t * p[1] + t * t * C[1]]); }
  });
  return out;
}
// vertex colour: fn(position, normal) -> multiplier (number) or [r, g, b]
const tint = (g, fn) => { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), a = new V3(), b = new V3();
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i); const k = fn(a, b); if (k.length) c.set(k, i * 3); else c.fill(k, i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
// cross-section (circle / ellipse) swept along a curve; rad = radius or fn(t); sx = scale along the normal (for a curve in the XY plane that is the Z axis), sy = along the binormal
function sweep(curve, seg, rad, { sides = 10, sx = 1, sy = 1 } = {}) {
  const fr = curve.computeFrenetFrames(seg, false), pos = [], nor = [], uv = [], idx = [], Pt = new V3(), n = sides + 1;
  for (let i = 0; i <= seg; i++) { const t = i / seg, r = typeof rad === 'function' ? rad(t) : rad, N = fr.normals[i], B = fr.binormals[i]; curve.getPointAt(t, Pt);
    for (let j = 0; j <= sides; j++) { const a = j / sides * PI * 2, c = -Math.cos(a) * sx, s = Math.sin(a) * sy, nc = -Math.cos(a) / sx, ns = Math.sin(a) / sy, l = Math.hypot(nc, ns);
      pos.push(Pt.x + (N.x * c + B.x * s) * r, Pt.y + (N.y * c + B.y * s) * r, Pt.z + (N.z * c + B.z * s) * r); nor.push((N.x * nc + B.x * ns) / l, (N.y * nc + B.y * ns) / l, (N.z * nc + B.z * ns) / l); uv.push(j / sides, t * 4); }
    if (i) for (let j = 0; j < sides; j++) { const a = (i - 1) * n + j, b = i * n + j; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  for (const [i, sgn] of [[0, -1], [seg, 1]]) { const T = fr.tangents[i], c0 = pos.length / 3; curve.getPointAt(i / seg, Pt); pos.push(Pt.x, Pt.y, Pt.z); nor.push(T.x * sgn, T.y * sgn, T.z * sgn); uv.push(.5, .5);
    for (let j = 0; j <= sides; j++) { const k = (i * n + j) * 3; pos.push(pos[k], pos[k + 1], pos[k + 2]); nor.push(T.x * sgn, T.y * sgn, T.z * sgn); uv.push(.5, .5); }
    for (let j = 0; j < sides; j++) { if (sgn < 0) idx.push(c0, c0 + 1 + j, c0 + 2 + j); else idx.push(c0, c0 + 2 + j, c0 + 1 + j); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const curve2 = pts => new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], 0)));
const blob = (g, x, y, r, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); };

let _m = null;
function mats() {
  if (_m) return _m;
  const rnd = util.rng(5502);
  // wood grain: light base, darker and lighter streaks along V (the material gives the colour)
  const grain = util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ebe4da'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) { const x = rnd() * w, ph = rnd() * 6, am = 1 + rnd() * 3, k = 1 + Math.floor(rnd() * 2); g.strokeStyle = rnd() > .4 ? `rgba(70,44,22,${.06 + rnd() * .16})` : `rgba(255,246,228,${.08 + rnd() * .14})`; g.lineWidth = .6 + rnd() * 2.4;
      g.beginPath(); for (let y = -16; y <= h + 16; y += 16) g.lineTo(x + Math.sin(y * .02454 * k + ph) * am, y); g.stroke(); } }, { repeat: true });
  const woodN = util.heightTex(128, util.per((x, y) => util.fbm(x * 6, y * .5, 3), 8), 2.4).normalMap;
  const pitN = util.heightTex(128, util.per((x, y) => util.fbm(x, y, 3), 22), 2.6).normalMap; pitN.repeat.set(2, 2);
  const woolN = util.heightTex(128, util.per((x, y) => util.fbm(x, y, 3) * .7 + .3 * Math.sin(x * 9) * Math.sin(y * 9), 26), 3.0).normalMap; woolN.repeat.set(7, 5);
  // blanket: grey wool with fibres, two darker stripes and a whipped edge near +X
  const wool = util.canvasTex(512, 384, (g, w, h) => { g.fillStyle = P.wool; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) blob(g, rnd() * w, rnd() * h, 30 + rnd() * 80, rnd() > .5 ? 'rgba(150,150,156,.16)' : 'rgba(40,40,48,.18)');
    for (let i = 0; i < 1100; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6.28, l = 3 + rnd() * 8; g.strokeStyle = rnd() > .5 ? 'rgba(196,196,202,.13)' : 'rgba(28,28,36,.14)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.fillStyle = 'rgba(56,57,66,.86)'; g.fillRect(w * .76, 0, w * .062, h); g.fillRect(w * .845, 0, w * .018, h);
    g.strokeStyle = 'rgba(216,210,194,.8)'; g.lineWidth = 2.6; g.lineCap = 'round'; for (let y = 4; y < h; y += 13) { g.beginPath(); g.moveTo(w * .955, y); g.lineTo(w * .985, y + 5); g.stroke(); } });
  // tassel: vertical strands
  const strands = util.canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#f2ecec'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = rnd() > .5 ? `rgba(60,10,16,${.15 + rnd() * .3})` : `rgba(255,236,230,${.2 + rnd() * .3})`; g.fillRect(rnd() * w, 0, 1 + rnd() * 2.5, h); } }, { repeat: true });
  // glowing cracks in the coals (black = no glow) and the glowing bed under them
  const crack = util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; const veins = [];
    for (let i = 0; i < 26; i++) { const pts = [[rnd() * w, rnd() * h]]; let a = rnd() * 6.28; for (let k = 0; k < 5; k++) { a += (rnd() - .5) * 1.6; const p = pts[pts.length - 1], l = 14 + rnd() * 22; pts.push([p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l]); } veins.push(pts); }
    for (const [lw, c] of [[11, 'rgba(150,20,0,.55)'], [6, 'rgba(255,90,10,.8)'], [2.4, 'rgba(255,214,120,1)']]) { g.strokeStyle = c; g.lineWidth = lw; for (const pts of veins) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); } } }, { repeat: true });
  const ember = util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d2400e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) blob(g, rnd() * w, rnd() * h, 6 + rnd() * 22, rnd() > .45 ? 'rgba(255,196,90,.9)' : 'rgba(60,8,0,.8)'); }, { repeat: true });
  const glow = util.canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,190,120,1)'); gr.addColorStop(.3, 'rgba(255,130,60,.5)'); gr.addColorStop(.65, 'rgba(255,90,30,.14)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o });
  _m = {
    wood: S({ map: grain, color: col(P.wood, .3), roughness: .8, normalMap: woodN, normalScale: new V2(.4, .4) }),
    ash: S({ map: grain, color: col(P.ash, .25), roughness: .72, normalMap: woodN, normalScale: new V2(.3, .3) }),
    iron: S({ color: '#26272f', roughness: .62, metalness: .4, normalMap: pitN, normalScale: new V2(.55, .55) }),
    soot: S({ color: '#202023', roughness: .8, metalness: .22, normalMap: pitN, normalScale: new V2(.4, .4) }),
    steel: S({ color: col(P.steel, 0), roughness: .44, metalness: .7 }),
    tin: S({ color: col(P.tin, 0), roughness: .5, metalness: .65, normalMap: pitN, normalScale: new V2(.18, .18) }),
    wool: S({ map: wool, roughness: 1, normalMap: woolN, normalScale: new V2(.55, .55) }),
    tassel: S({ map: strands, color: col(P.crimson, .34), roughness: .95, side: THREE.DoubleSide }),
    grain, crack, ember, glow,
  };
  return _m;
}

export function stool(ctx, { legs = 3 } = {}) {
  const m = mats(), G = new THREE.Group(), H = .46, R = .20, th = .056, S = .22, rt = .118, rf = .205, yt = H - th + .012, rnd = util.rng(5511); G.name = 'stool';
  const ang = i => PI / 2 + (i + (legs === 4 ? .5 : 0)) * PI * 2 / legs, rho = y => rf - (rf - rt) * y / yt, at = (i, y) => new V3(Math.cos(ang(i)) * rho(y), y, Math.sin(ang(i)) * rho(y));
  // seat: three boards with grain, knots, a crack, a worn centre, leg tenons with wedges, a worn edge (the canvas is projected from above: x -> u, z -> v)
  const tex = util.canvasTex(512, 512, (g, w, h) => { const px = v => (v / S * .5 + .5) * w, xs = [0, px(-.068), px(.062), w];
    for (let i = 0; i < 3; i++) { g.fillStyle = ['#86684e', '#7c6048', '#8a6c52'][i]; g.fillRect(xs[i], 0, xs[i + 1] - xs[i], h); }
    for (let i = 0; i < 230; i++) { const x = rnd() * w, ph = rnd() * 6, am = 1 + rnd() * 5; g.strokeStyle = rnd() > .45 ? `rgba(58,36,20,${.08 + rnd() * .2})` : `rgba(214,176,128,${.06 + rnd() * .16})`; g.lineWidth = .8 + rnd() * 2.6; g.beginPath(); for (let y = -10; y <= h + 10; y += 14) g.lineTo(x + Math.sin(y * .012 + ph) * am, y); g.stroke(); }
    for (const [kx, ky, kr] of [[-.105, .05, 13], [.11, -.07, 10]]) for (let r = kr; r > 2; r -= 3) { g.strokeStyle = `rgba(52,32,18,${.5 - r / kr * .3})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(px(kx), px(ky), r * .8, r * 1.25, 0, 0, PI * 2); g.stroke(); }
    for (const x of xs.slice(1, 3)) { g.strokeStyle = 'rgba(40,24,14,.75)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.strokeStyle = 'rgba(206,168,120,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 3, 0); g.lineTo(x + 3, h); g.stroke(); }
    g.strokeStyle = 'rgba(36,22,12,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px(.012), px(-.2)); g.lineTo(px(.016), px(-.13)); g.lineTo(px(.009), px(-.075)); g.stroke();
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, px(R) - w / 2); gr.addColorStop(0, 'rgba(196,170,134,.38)'); gr.addColorStop(.6, 'rgba(176,138,96,.14)'); gr.addColorStop(.86, 'rgba(60,38,22,.22)'); gr.addColorStop(1, 'rgba(60,38,22,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < legs; i++) { const x = px(Math.cos(ang(i)) * rt), y = px(Math.sin(ang(i)) * rt); g.fillStyle = '#ab9070'; g.beginPath(); g.arc(x, y, 21, 0, PI * 2); g.fill(); g.strokeStyle = 'rgba(46,28,16,.8)'; g.lineWidth = 3; g.stroke();
      for (let r = 5; r < 20; r += 5) { g.strokeStyle = 'rgba(92,63,41,.35)'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.stroke(); } g.strokeStyle = 'rgba(46,28,16,.85)'; g.lineWidth = 3.2; g.beginPath(); g.moveTo(x - 17, y - 6); g.lineTo(x + 17, y + 6); g.stroke(); }
    g.strokeStyle = 'rgba(200,178,148,.42)'; g.lineWidth = 14; g.beginPath(); g.arc(w / 2, h / 2, px(R) - w / 2 - 5, 0, PI * 2); g.stroke(); });
  const seat = lathe(prof([[0, H - th], [R - .014, H - th, .008], [R, H - th + .016, .014], [R, H - .014, .016], [R - .018, H, .012], [R * .45, H - .005, 0], [0, H - .006]], .004, 4), 64);
  { const p = seat.attributes.position, u = seat.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / (2 * S) + .5, .5 - p.getZ(i) / (2 * S)); }
  tint(seat, (p, n) => n.y < -.3 ? .5 : util.lerp(.7, 1.04, util.sst(H - th, H - .008, p.y)));
  // legs (splayed, slightly tapered, the foot stays level) and rungs between neighbouring legs
  const parts = [], tn = (rf - rt) / yt;
  for (let i = 0; i < legs; i++) { const g = lathe(prof([[0, 0], [.021, 0, .006], [.026, .03, .01], [.0235, yt * .55, 0], [.019, yt, 0], [0, yt]]), 18), p = g.attributes.position;
    tint(g, q => .84 + .34 * util.sst(.07, 0, q.y) + .22 * util.fbm(q.y * 9 + i * 7.3, i * 1.7, 2));
    for (let k = 0; k < p.count; k++) p.setX(k, p.getX(k) - p.getY(k) * tn); parts.push(g.translate(rf, 0, 0).rotateY(-ang(i)));
    const a = at(i, legs === 3 ? .165 : (i % 2 ? .20 : .145)), b = at((i + 1) % legs, legs === 3 ? .165 : (i % 2 ? .20 : .145)), d = b.clone().sub(a), l = d.length();
    const r = lathe(prof([[0, 0], [.0105, 0, .003], [.0105, .03, 0], [.014, l * .5, 0], [.0105, l - .03, 0], [.0105, l, .003], [0, l]]), 12); tint(r, q => .95 + .25 * util.fbm(q.y * 12 + i * 3.1, 2.2, 2));
    r.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); parts.push(r.translate(a.x, a.y, a.z)); }
  G.add(M(merge([seat]), new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: .8, metalness: 0 })), M(merge(parts), m.wood));
  return { group: G, seatY: H };
}

export function brazier(ctx, { I = 1.6 } = {}) {
  const m = mats(), G = new THREE.Group(), R = .17, H = .26, yb = .092, rnd = util.rng(5521); G.name = 'brazier';
  // bowl: thick wall, rolled rim (the profile goes up the outside, over the rim and inside)
  const bowl = lathe(prof([[0, yb], [.055, yb, .02], [.13, yb + .045, .05], [R - .008, H - .04, .03], [R - .007, H - .023, .004], [R, H - .019, .005], [R, H - .002, .005], [R - .018, H, .005], [R - .022, H - .02, .008], [.11, yb + .05, .04], [0, yb + .028]], .004, 4), 56);
  tint(bowl, (p, n) => (n.x * p.x + n.z * p.z < 0 && p.y < H - .006) ? .55 : .9 + 1.1 * util.sst(H - .026, H - .004, p.y) + .35 * util.fbm(Math.atan2(p.z, p.x) * 3 + 9, p.y * 30, 3));
  // three curved legs with a foot and a boss at the bowl
  const parts = [bowl], legC = curve2([[.092, .150], [.142, .128], [.157, .085], [.150, .045], [.166, .014]]);
  for (let i = 0; i < 3; i++) { const a = PI / 6 + i * PI * 2 / 3, leg = sweep(legC, 22, t => util.lerp(.0175, .0115, t), { sides: 10, sx: 1.3, sy: .9 });
    const foot = new THREE.SphereGeometry(.021, 14, 10).scale(1.15, .5, 1.15).translate(.170, .0105, 0), boss = new THREE.SphereGeometry(.026, 14, 10).scale(.62, 1, 1).translate(.126, .140, 0), riv = new THREE.SphereGeometry(.0075, 10, 8).scale(.7, 1, 1).translate(.143, .143, 0);
    for (const g of [leg, foot, boss, riv]) { tint(g, (p, n) => g === riv ? 1.9 : 1.05 + .5 * util.sst(.3, .9, n.y)); parts.push(g.rotateY(-a)); } }
  const body = M(merge(parts), m.iron); G.add(body);
  // coals: angular lumps with an ashy top and glowing cracks, the glowing bed below them
  const lumps = [], N = 30;
  for (let i = 0; i < N; i++) { const u = (i + .5) / N, ro = .132 * Math.sqrt(u), a = i * 2.39996 + rnd() * .5, s = .021 + rnd() * .016, y = H - .028 + .045 * (1 - (ro / .135) ** 2) + rnd() * .008, g = new THREE.IcosahedronGeometry(s, 1), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), yy = p.getY(k), z = p.getZ(k), f = 1 + (util.hash2(Math.round(x * 4e3) + i * 13.7, Math.round(yy * 4e3) * 1.31 + Math.round(z * 4e3) * 2.17) - .5) * .55; p.setXYZ(k, x * f, yy * f * .8, z * f); }
    g.rotateY(rnd() * 6.28).rotateX(rnd() * 1.2 - .6); g.computeVertexNormals(); tint(g, (q, n) => 1 + 2.2 * util.sst(.3, .9, n.y)); lumps.push(g.translate(Math.cos(a) * ro, y, Math.sin(a) * ro)); }
  const coalMat = new THREE.MeshStandardMaterial({ color: '#221b17', vertexColors: true, roughness: .95, metalness: 0, emissive: new THREE.Color(1, .75, .5), emissiveMap: m.crack, emissiveIntensity: 2.2 });
  const bedMat = new THREE.MeshBasicMaterial({ map: m.ember, side: THREE.DoubleSide }), bed = new THREE.Mesh(lathe([[.150, H - .034], [.11, H - .012], [.05, H + .004], [0, H + .008]], 32), bedMat);
  G.add(M(merge(lumps), coalMat, false), bed);
  const halo = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: m.glow, color: new THREE.Color(P.coal), opacity: .3, depthTest: true }))); halo.scale.setScalar(.62); halo.position.y = H + .03; halo.renderOrder = 5; G.add(halo);
  const light = new THREE.PointLight(new THREE.Color(P.coal), I, 0, 1.8); light.position.y = H + .09; G.add(light);
  const set = k => { light.intensity = I * k; coalMat.emissiveIntensity = 2.2 * k; bedMat.color.setRGB(1.9, 1.6, 1.4).multiplyScalar(.06 + .94 * Math.min(k, 1.3)); halo.material.opacity = .3 * Math.min(k, 1.3); };
  set(1);
  return { group: G, light, set, body, halo };
}

export function halberd(ctx) {
  const m = mats(), G = new THREE.Group(), Lh = 2.2, rs = .017, y0 = 1.87; G.name = 'halberd';
  // ash shaft (worn in the middle) and an iron butt
  const shaft = lathe([[0, .05], [rs, .05], [rs, .6], [rs, 1.2], [rs, 1.99], [0, 1.99]], 20); tint(shaft, p => .96 + .2 * util.fbm(p.y * 4, .3, 3) - .16 * Math.exp(-(((p.y - 1.05) / .3) ** 2)));
  const butt = lathe(prof([[0, 0], [.008, 0, .003], [.0195, .03, .006], [.0208, .078, .003], [.0208, .086, .002], [.0172, .088, 0], [0, .088]]), 20); tint(butt, p => 1.1 + .6 * util.sst(.06, .09, p.y));
  // steel head: socket with rings, square spike, axe (+X), hook (-X), langets down the shaft with rivets
  const st = [lathe(prof([[0, 1.745], [.025, 1.745, .003], [.025, 1.760, .003], [.0215, 1.764, .002], [.0215, 1.985, .002], [.0258, 1.989, .003], [.0258, 2.003, .003], [.012, 2.012, .003], [0, 2.012]]), 24)];
  st.push(flat(new THREE.ConeGeometry(.0215, .215, 4, 1).scale(1, 1, .5)).translate(0, Lh - .1075, 0));
  const bl = new THREE.Shape(); bl.moveTo(.012, y0 + .062); bl.quadraticCurveTo(.085, y0 + .050, .195, y0 + .150); bl.quadraticCurveTo(.262, y0, .195, y0 - .150); bl.quadraticCurveTo(.085, y0 - .050, .012, y0 - .062); bl.lineTo(.012, y0 + .062);
  st.push(tint(ext(bl, .011, .0045, .014, 1, 28), (p, n) => .70 + .62 * util.sst(.05, .28, Math.min(Math.abs(n.z), Math.hypot(n.x, n.y))) + .16 * util.fbm(p.x * 22 + 3, p.y * 22, 3)));
  const hk = new THREE.Shape(); hk.moveTo(-.012, y0 + .052); hk.quadraticCurveTo(-.122, y0 + .068, -.152, y0 - .086); hk.quadraticCurveTo(-.092, y0 - .006, -.012, y0 - .040); hk.lineTo(-.012, y0 + .052);
  st.push(tint(ext(hk, .010, .004, .009, 1, 24), (p, n) => .70 + .62 * util.sst(.05, .28, Math.min(Math.abs(n.z), Math.hypot(n.x, n.y))) + .16 * util.fbm(p.x * 22 + 3, p.y * 22, 3)));
  for (const s of [-1, 1]) { st.push(box(.013, .26, .0045, 0, 1.615, s * .0192, .002)); for (const y of [1.52, 1.60, 1.68]) st.push(new THREE.SphereGeometry(.0048, 10, 8).scale(1, 1, .6).translate(0, y, s * .0222)); }
  for (const g of [st[0], st[1]]) tint(g, p => .80 + .24 * util.fbm(p.x * 30 + 3, p.y * 16, 3) + .3 * util.sst(2.10, 2.2, p.y));
  const steel = merge(st);
  // red tassel under the head: knot and a bell of strands
  const tg = lathe([[.047, 1.60], [.045, 1.63], [.037, 1.68], [.028, 1.712], [.0235, 1.724]], 44), tp = tg.attributes.position;
  for (let i = 0; i < tp.count; i++) { const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i), a = Math.atan2(z, x), f = 1 + .07 * Math.sin(a * 22) * util.sst(1.72, 1.62, y); tp.setXYZ(i, x * f, y < 1.605 ? y - .016 * util.hash2(Math.round((a + PI) / (2 * PI) * 44) % 44, 3) : y, z * f); }
  tint(tg, p => .72 + .5 * util.sst(1.59, 1.72, p.y));
  const knot = new THREE.TorusGeometry(.0235, .0085, 10, 28).rotateX(PI / 2).scale(1, 1.25, 1).translate(0, 1.728, 0);
  G.add(M(merge([shaft]), m.ash), M(merge([butt]), m.iron), M(steel, m.steel), M(merge([tg, knot]), m.tassel));
  return { group: G, len: Lh, headY: y0 };
}

export function cup(ctx) {
  const m = mats(), G = new THREE.Group(); G.name = 'cup';
  let body = lathe(prof([[0, 0], [.035, 0, .004], [.0395, .005, .004], [.0425, .083, .002], [.0452, .0865, .002], [.0452, .090, .0015], [.0412, .090, .0015], [.0398, .085, .002], [.0368, .008, .004], [0, .006]], .002, 3), 44);
  const p = body.attributes.position;   // two dents (a bigger one at the back left, a smaller one near the rim)
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < .02) continue; const a = Math.atan2(z, x); let d = 0;
    for (const [a0, yy, s, dep] of [[1.9, .046, .016, .0075], [-1.2, .068, .011, .004]]) { const da = Math.atan2(Math.sin(a - a0), Math.cos(a - a0)); d += dep * Math.exp(-((da * r) ** 2 + (y - yy) ** 2) / (2 * s * s)); } p.setXYZ(i, x * (1 - d / r), y, z * (1 - d / r)); }
  body = toCreasedNormals(body, 1.2);
  tint(body, (q, n) => (n.x * q.x + n.z * q.z < 0 && q.y < .088) || (n.y > .5 && q.y < .02) ? [.5, .46, .42] : .86 + .22 * util.sst(.08, .09, q.y) + .2 * util.fbm(Math.atan2(q.z, q.x) * 2 + 4, q.y * 40, 3) - .25 * util.sst(.02, 0, q.y));
  const hd = sweep(curve2([[.040, .076], [.058, .079], [.073, .064], [.074, .040], [.060, .022], [.039, .019]]), 26, .0048, { sides: 10, sx: 2.0, sy: .6 }); tint(hd, () => 1.02);
  G.add(M(merge([body, hd]), m.tin));
  return { group: G };
}

export function kettle(ctx) {
  const m = mats(), G = new THREE.Group(); G.name = 'kettle';
  const body = lathe(prof([[0, 0], [.064, 0, .008], [.078, .014, .012], [.092, .062, .03], [.080, .104, .02], [.057, .122, .006], [.054, .127, .002], [.058, .129, .002], [.058, .135, .003], [.040, .143, .01], [.014, .148, .004], [.0105, .153, .002], [.016, .161, .004], [.0125, .170, .004], [0, .173]], .003, 3), 48);
  const bump = (y, c, s) => Math.exp(-(((y - c) / s) ** 2));
  tint(body, q => { const k = 1 + 1.5 * bump(q.y, .132, .004) + 1.3 * bump(q.y, .165, .006) + .55 * bump(q.y, .062, .02) + .3 * util.fbm(Math.atan2(q.z, q.x) * 3 + 2, q.y * 30, 3), s = util.sst(.045, 0, q.y); return [k * (1 + .5 * s), k * (1 + .2 * s), k]; });
  const spout = sweep(curve2([[.070, .045], [.105, .058], [.132, .088], [.158, .126]]), 20, t => util.lerp(.0175, .0095, t), { sides: 12 }); tint(spout, q => 1.05 + 1.2 * util.sst(.145, .158, q.x));
  const hd = sweep(curve2([[.056, .120], [.070, .170], [.045, .222], [0, .240], [-.045, .222], [-.070, .170], [-.056, .120]]), 40, .0062, { sides: 10, sx: 1.7, sy: .65 }); tint(hd, q => 1.1 + 1.3 * util.sst(.20, .24, q.y));
  const lip = tint(new THREE.TorusGeometry(.0095, .003, 8, 20).rotateY(PI / 2).rotateZ(.97).translate(.158, .126, 0), () => 2.0);
  const lugs = [-1, 1].map(s => tint(box(.014, .022, .024, s * .058, .121, 0, .004), () => 1.25));
  G.add(M(merge([body, spout, lip, hd, ...lugs]), m.soot));
  return { group: G };
}

export function blanket(ctx) {
  const m = mats(), G = new THREE.Group(), W = .55, D = .40, t = .046, r = t * .49, parts = []; G.name = 'blanket';
  const crease = g => tint(g, q => 1 - .34 * (Math.exp(-(((q.y - t) / .006) ** 2)) + Math.exp(-(((q.y - 2 * t) / .006) ** 2))) - .2 * util.sst(.012, 0, q.y));
  // three layers + two folds (the front fold joins layers 1 and 2, the back fold layers 2 and 3)
  parts.push(crease(new RoundedBoxGeometry(W, t, D - .015, 8, r).translate(0, t * .5, -.0075)));
  parts.push(crease(new RoundedBoxGeometry(W - .006, t, D - .03, 8, r).translate(-.004, t * 1.5, 0)));
  parts.push(crease(new RoundedBoxGeometry(W - .012, t, D - .04, 8, r).rotateY(.025).translate(.005, t * 2.5, -.006)));
  parts.push(tint(new RoundedBoxGeometry(W - .002, 2 * t, .10, 8, t * .99).translate(-.002, t, D / 2 - .05), () => 1.03));
  parts.push(tint(new RoundedBoxGeometry(W - .008, 2 * t, .10, 8, t * .99).translate(.001, 2 * t, -D / 2 + .05), () => 1.03));
  const g = merge(parts), p = g.attributes.position, u = g.attributes.uv;   // soft waviness of the ends and the top; the canvas is projected from above with a shift by height
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const e = util.sst(.19, .27, Math.abs(x)), k = y / (3 * t);
    x += Math.sign(x) * e * .006 * Math.sin(z * 31 + y * 40); y += k * (.006 * (util.fbm(x * 7 + 2, z * 7, 3) - .5) - .005 * e); p.setXYZ(i, x, Math.max(y, 0), z); u.setXY(i, (x + W / 2 + .5 * y) / (W + .07), (z + D / 2 + .5 * y) / (D + .07)); }
  G.add(M(g, m.wool));
  return { group: G };
}

// demo: the guard post in the fort tunnel (sets/fort_tunnel.js, state fort_tunnel): view 0 niche with brazier and kettle, 1 stool, cup and blanket, 2 halberd head, 3 brazier close (?view=0..3 pins one)
export async function demo(ctx) {
  const T = await (await import('../sets/fort_tunnel.js')).build(ctx, { extra: true }), W = p => T.at(...p).toArray(), pin = ctx.Q.has('view') ? +ctx.Q.get('view') : -1;
  const views = [{ cam: [[-.9, 1.5, 4.3], [1.9, 1.15, 1.9], 46] }, { cam: [[-.05, 1.05, 4.6], [1.15, .3, 2.95], 40] }, { cam: [[.95, 2.05, 1.75], [1.86, 2.02, .8], 30] }, { cam: [[1.0, 1.3, 3.0], [2.2, .85, 2.0], 32] }];
  return { dur: views.length, update(t) { const v = views[pin >= 0 ? pin : Math.min(views.length - 1, Math.floor(t + 1e-6))]; ctx.setState(v.st || 'fort_tunnel'); T.set(v.set || {}); T.update(t);
    ctx.setCam(W(v.cam[0]), W(v.cam[1]), v.cam[2]); } };
}
