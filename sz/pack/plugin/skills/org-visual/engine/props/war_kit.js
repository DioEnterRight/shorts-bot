// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/war_kit.js: hand props and yard gear of the war scenes, at real scale (except the pocket watch, ×6), each with its origin at the bottom centre unless noted. Adds nothing to the scene.
//   build(ctx) → { items, make, watch, HY }   items = one ready instance of each prop (Object3D), make = factories for more (every call = a new object, materials shared)
//   make.watch() → { group, closed, open, parts[{ obj, at, name, layer }], bent, glow }   gold pocket watch ×6 (Ø 0.30 m): axis +Y, dial up, 12 toward -Z, crown and bow +X, lid hinge -X.
//     closed / open = the two states (toggle .visible); parts = 60 movement parts of the open watch with their rest position `at` and a stacking layer 0–12 (an exploded view moves
//     obj.position.y = at.y + layer · gap); parts[bent] = the bent third wheel (its material `glow` glows orange, set glow.emissiveIntensity to taste)
//   items / make: brush (2.6 m paint brush on a pole, origin = bottom end of the pole, +Y, white paint on the bristles) · paintTin (white paint, Ø 0.17 × 0.195 m, wire bail, drips, stirring stick)
//     lantern({ lit = true }) (0.35 m paraffin lantern with glass, burner and flame; userData.flame, halo, flameAt) · hoist({ hookY = 1.9 }) (4 m wooden A-frame hoist, ridge beam along X,
//     chain block; userData.hook = hook seat) · tarp (2 × 1.5 m canvas with wrenches, chisel, pins, bolts, a crowbar, a hammer and two wheels; userData.wheels, hammer) ·
//     wheel (Ø 0.83 m pressed road wheel with a rubber tyre, lying flat, axis +Y) · sled (2.4 m, pulled toward +X, runners at z = ±0.42, deck y = 0.39; userData.crate, deckY) ·
//     crate (1.3 × 0.9 × 0.9 m with a "1 × engine" stencil) · hammerRack (board with five hammers; origin = middle of the board's bottom edge, hammers in front +Z; userData.hammers) ·
//     hammer (0.9 m sledge, origin = end of the handle, head +Y, head axis X) · hammerParts() → { head, handle } (a broken hammer) · shell (0.15 m round, axis +Z = tip, origin in the middle) ·
//     calendarPage(n) (0.12 × 0.16 m tear-off page with the number n on both sides, XY plane, origin in the middle)
//   graphics (unlit MeshBasicMaterial, XY plane, origin in the middle, userData.size = [width, height]): chalk(n) (a chalk number) · tick() · equals() · counter(text) (a score plate)
//     · mileLabel(text) (a yellow label) · mileTape(len) (a yellow measuring tape lying in XZ from x = 0 toward +X, scale repeats every 10 m, numbers readable from the south +Z)
// Materials: gold, guilloche gold, brass, blued steel, rubies for the watch; ash, oak and pine grain baked once (M.memo); canvas weave; paint on the brush and tin; lantern glass with keepAlpha.
// demo(ctx): sheet stage world/showcase.js in yard_spring on a plain ground; the four sheet frames show every item in four groups: t = 0 the big gear (hoist, tarp with wheels and tools,
//   sled with crate, hammer rack, brush on its pole) · 1 the watch closed, open and exploded with the bent wheel · 2 small props (paint tin, lit lantern, brush lying, broken hammer, shells,
//   calendar pages, a spare wheel) · 3 graphics on a dark board (chalk numbers, tick, equals, counter, label) and the measuring tape · 4–6 light strip of view 0 (war_dawn, war_night, yard).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { G } = M, PI = Math.PI, sst = M.sst;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0), ONE = V3(1, 1, 1);
const cyl = (r, len, seg = 16, r2 = r) => new THREE.CylinderGeometry(r2, r, len, seg);   // axis Y
let _uo = 0;   // UV offset, so neighbouring boards do not share the same grain (deterministic by build order)

// ── helper shapes ──────────────────────────────────────────────────────────────────────────────────────
// geometry bag by material → one mesh per material
function bag() {
  const map = new Map(), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const push = (mat, geo) => { if (!map.has(mat)) map.set(mat, []); map.get(mat).push(geo); };
  const B = {
    add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { geo.applyMatrix4(mx.compose(V3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), V3(s, s, s))); push(mat, geo); return B; },
    span(mat, mk, a, c) { const A = V3(...a), C = V3(...c), d = C.clone().sub(A), len = d.length(); d.normalize(); const geo = typeof mk === 'function' ? mk(len) : mk;
      geo.applyMatrix4(mx.compose(A.add(C).multiplyScalar(.5), q.setFromUnitVectors(UP, d), ONE)); push(mat, geo); return B; },
    into(grp, { cast = true } = {}) { for (const [mat, list] of map) { const m = G.mesh(list.length > 1 ? G.merge(list) : list[0], mat); m.castShadow = cast; grp.add(m); } return grp; },
  };
  return B;
}
// wooden bar: length along axis ax, grain along the length. 'y': a = X, b = Z · 'x': a = height, b = Z · 'z': a = X, b = height
function wbar(len, a, b, ax = 'y', r = .006) { _uo += .37; const g = G.boxUV(G.rbox(a, len, b, r), { off: [_uo % 1.3, (_uo * 1.7) % 2.1] });
  if (ax === 'x') g.rotateZ(-PI / 2); else if (ax === 'z') g.rotateX(PI / 2); return g; }
// loft: sections { y, rx, rz, e, cx, cz } along Y, superellipse (e = 2 ellipse, 6 rounded square). UV in metres (u around × uw, v = y)
function loft(secs, { seg = 24, caps = true, uw = .1 } = {}) { const pos = [], uv = [], idx = [], n = secs.length;
  for (let j = 0; j < n; j++) { const s = secs[j], e = 2 / (s.e || 2); for (let i = 0; i <= seg; i++) { const a = i / seg * PI * 2, c = Math.cos(a), sn = Math.sin(a);
    pos.push((s.cx || 0) + Math.sign(c) * Math.abs(c) ** e * s.rx, s.y, (s.cz || 0) + Math.sign(sn) * Math.abs(sn) ** e * (s.rz ?? s.rx)); uv.push(i / seg * uw, s.y); } }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const rings = pos.length / 3;
  if (caps) for (const j of [0, n - 1]) { const s = secs[j], c0 = pos.length / 3; pos.push(s.cx || 0, s.y, s.cz || 0); uv.push(0, 0); const base = c0 + 1;
    for (let i = 0; i <= seg; i++) { const k = (j * (seg + 1) + i) * 3; pos.push(pos[k], pos[k + 1], pos[k + 2]); uv.push(pos[k], pos[k + 2]); }
    for (let i = 0; i < seg; i++) j ? idx.push(c0, base + i + 1, base + i) : idx.push(c0, base + i, base + i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const nr = g.attributes.normal; for (let j = 0; j < n; j++) { const a = j * (seg + 1), b = a + seg, x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b), l = Math.hypot(x, y, z) || 1; nr.setXYZ(a, x / l, y / l, z / l); nr.setXYZ(b, x / l, y / l, z / l); }
  return rings ? g : g; }
const lat = (profile, seg = 40) => G.lathe(profile, seg);
// toothed wheel in the XZ plane, thickness toward +Y: teeth, rim, spokes (windows) and a centre hole
function gearGeo(R, teeth, t, { hub = .24, hole = .08, spokes = 4, rim = .76, depth = .15, sw = .13 } = {}) { const s = new THREE.Shape(), r0 = R * (1 - depth), fr = [0, .16, .36, .52];
  for (let i = 0; i < teeth; i++) for (let k = 0; k < 4; k++) { const a = (i + fr[k]) / teeth * PI * 2, r = k === 1 || k === 2 ? R : r0, x = Math.cos(a) * r, y = Math.sin(a) * r; i + k ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath();
  if (hole) { const h = new THREE.Path(); h.absarc(0, 0, R * hole, 0, PI * 2, true); s.holes.push(h); }
  if (spokes) { const ro = R * rim, ri = R * hub, w = R * sw / 2; for (let i = 0; i < spokes; i++) { const a0 = i / spokes * PI * 2, a1 = (i + 1) / spokes * PI * 2, mo = Math.asin(w / ro), mi = Math.asin(Math.min(.95, w / ri)), h = new THREE.Path();
    h.absarc(0, 0, ro, a0 + mo, a1 - mo, false); h.absarc(0, 0, ri, a1 - mi, a0 + mi, true); h.closePath(); s.holes.push(h); } }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 8 }).rotateX(-PI / 2); }
// spiral strip (spring): centre at the origin, XZ plane, height h toward +Y
function spiral(r0, r1, turns, h, n = 36) { const N = Math.ceil(turns * n), pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const f = i / N, a = f * turns * PI * 2, r = r0 + (r1 - r0) * f, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, 0, z, x, h, z); uv.push(f, 0, f, 1); if (i) { const k = (i - 1) * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// chain along a curve: oval links, every other one turned by 90°
function chainGeo(pts, L, w, seg = [6, 12]) { const c = new THREE.CatmullRomCurve3(pts.map(p => V3(...p))), n = Math.max(1, Math.round(c.getLength() / (L * .72))), out = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = V3(1, 0, 0);
  for (let i = 0; i < n; i++) { const u = (i + .5) / n, p = c.getPointAt(u), t = c.getTangentAt(u); q.setFromUnitVectors(X, t); q.multiply(q2.setFromAxisAngle(X, i % 2 ? PI / 2 : 0));
    out.push(new THREE.TorusGeometry(L * .27, w, seg[0], seg[1]).scale(1.85, 1, 1).applyMatrix4(m.compose(p, q, ONE))); } return G.merge(out); }
// sheet plate from a polygon in the XZ plane (thickness toward +Y)
const plate = (pts, t, bev = 0) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))), { depth: t, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 1, curveSegments: 10 }).rotateX(-PI / 2);
// seamless blend of a function f(u, v) on a 0–1 tile
const tile2 = (f, u, v) => (f(u, v) * (1 - u) + f(u - 1, v) * u) * (1 - v) + (f(u, v - 1) * (1 - u) + f(u - 1, v - 1) * u) * v;
const tris = o => { let n = 0; o.traverse(m => { if (m.isMesh) { const g = m.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); } }); return Math.round(n); };

// ── materials ───────────────────────────────────────────────────────────────────────────────────────
function materials(ctx) { return M.memo('warkit_mats', () => { const C = h => new THREE.Color(h), std = o => new THREE.MeshStandardMaterial(o);
  // wood with the grain along V (UV in metres / tile), no seams or nails: handles, poles, beams
  const grain = (col, { tile = .25, rough = .72, fx = 38, seed = 1, k = .36 } = {}) => { const b = M.rgb(col), f1 = (u, v) => M.vnoise(u * fx + seed * 7, v * 2.2 + seed), f2 = (u, v) => M.vnoise(u * fx * 2.4 + 5, v * 4.1 + seed * 3);
    const t = M.bake(256, (u, v) => { const g = tile2(f1, u, v) * .6 + tile2(f2, u, v) * .4, big = M.pn(u, v, 3, seed + 6), c = M.mul(b, (1 - k * .6 + g * k) * (.9 + big * .2)); return [c[0], c[1], c[2], .5 + g * .3, rough + g * .16]; }, { strength: 2.4, rough: true });
    for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(1 / tile, 1 / tile);
    return std({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, envMapIntensity: .7 }); };
  // guilloche gold (rays × rings) for the lid and back of the watch: UV of the lathe shape (u around, v along the profile)
  const gil = M.bake(512, (u, v) => { const ray = Math.sin(u * PI * 2 * 72 + Math.sin(v * PI * 2 * 9) * 1.6) * .5 + .5, ring = Math.sin(v * PI * 2 * 26) * .5 + .5, k = sst(.62, .67, v) * (1 - sst(.86, .91, v)); return [1, 1, 1, .5 + (ray * .6 + ring * .4 - .5) * k, .24]; }, { strength: 1.5 });
  // tarp: coarse canvas with weave and stains
  const cb = M.rgb('#8b8156'), cv = M.bake(512, (u, v) => { const w = Math.sin(u * PI * 2 * 90) * Math.sin(v * PI * 2 * 90) * .5 + .5, n = M.pn(u, v, 5, 3), st = M.pn(u, v, 2, 9), c = M.mul(cb, .70 + w * .18 + n * .24 - sst(.56, .78, st) * .2); return [c[0], c[1], c[2], w * .6 + n * .4, .95]; }, { strength: 2.6, rep: [2, 2] });
  // bristles: vertical strands, white paint at the top with a ragged edge (v = 0 ferrule, v = 1 tip)
  const bb = M.rgb('#7a5a34'), wb = M.rgb('#f4f2ec'), br = M.bake(256, (u, v) => { const s = tile2((a, b) => M.vnoise(a * 46, b * 1.5), u, v), e = sst(.30, .48, v + (tile2((a, b) => M.vnoise(a * 9, b * 2), u, v) - .5) * .22), c = M.mixc(M.mul(bb, .6 + s * .6), M.mul(wb, .86 + s * .16), e); return [c[0], c[1], c[2], s, .9 - e * .5]; }, { strength: 3, rough: true });
  const glassC = ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: C('#e6efe9'), roughness: .05, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.7, opacity: .2, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  const halo = ctx.keepAlpha(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.0, .28), opacity: .38, transparent: true, depthWrite: false, fog: false }));
  return {
    gold: std({ color: C('#f1c873'), metalness: 1, roughness: .18, envMapIntensity: 1.6 }), goldEng: std({ color: C('#f1c873'), metalness: 1, roughness: .22, normalMap: gil.normalMap, normalScale: new THREE.Vector2(.8, .8), envMapIntensity: 1.6 }),
    brass: M.brass(.3), brassS: M.brass(.2), copper: M.copper(), steel: M.steel(.3), steelR: M.steel(.48), iron: M.iron(.5), ironR: M.iron(.68), rust: M.rust(), rope: M.rope(),
    blued: std({ color: C('#2a3f8c'), metalness: 1, roughness: .26, envMapIntensity: 1.5 }), bluedD: std({ color: C('#31445f'), metalness: 1, roughness: .34, envMapIntensity: 1.3, side: THREE.DoubleSide }),
    ruby: new THREE.MeshPhysicalMaterial({ color: C('#b00f2c'), roughness: .1, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.6 }),
    glow: () => std({ color: C('#ff9a2e'), metalness: 1, roughness: .34, emissive: new THREE.Color(1, .36, .04), emissiveIntensity: 1.5, envMapIntensity: 1.2 }),
    ash: grain('#c4a77d', { tile: .22, seed: 2, k: .5 }), pole: grain('#a98f68', { tile: .3, seed: 3, k: .5 }), plank: grain('#8f7652', { tile: .5, fx: 22, seed: 9, k: .5, rough: .82 }), oak: grain('#7d6243', { tile: .7, fx: 26, seed: 4, k: .42, rough: .8 }), oakD: grain('#5f4a33', { tile: .7, fx: 26, seed: 5, k: .42, rough: .82 }),
    sledW: grain('#a48a63', { tile: .6, fx: 30, seed: 6, k: .4, rough: .78 }),
    crate: M.wood({ col: '#b39162', boards: 6, tile: .9, worn: .28, seed: 7 }), crateD: M.wood({ col: '#8c6c46', boards: 6, tile: .9, worn: .35, seed: 8 }), board: M.wood({ col: '#8f7250', boards: 4, tile: 1.4, worn: .4, seed: 9 }),
    canvas: std({ map: cv.map, normalMap: cv.normalMap, roughness: .95, metalness: 0, envMapIntensity: .5, side: THREE.DoubleSide }),
    bristle: std({ map: br.map, normalMap: br.normalMap, roughnessMap: br.roughnessMap, roughness: 1, metalness: 0 }),
    white: new THREE.MeshPhysicalMaterial({ color: C('#efede6'), roughness: .34, clearcoat: .5, clearcoatRoughness: .3, envMapIntensity: .9 }),
    tin: std({ color: C('#aeb2b6'), metalness: 1, roughness: .4, envMapIntensity: 1.15 }), lamp: M.paint('#4c6a62', { rough: .5, coat: .3, coatRough: .35 }), lampD: M.paint('#2f4640', { rough: .55, coat: .2, coatRough: .4 }),
    hoistRed: M.paint('#a8431f', { rough: .5, coat: .3, coatRough: .35 }), green: M.paint('#5c6b4a', { rough: .5, coat: .3, coatRough: .35 }), greenD: M.paint('#47553c', { rough: .55, coat: .2, coatRough: .4 }),
    rubber: M.matte('#1c1c1d', .82), head: std({ color: C('#74777d'), metalness: .9, roughness: .4, envMapIntensity: 1.2 }), face: M.steel(.34), paper: null, glassC, halo, flame: M.lampGlow(1),
  }; }); }

// ── POCKET WATCH (scale × 6: 1 mm = 0.006) ──────────────────────────────────────────────────
// axis +Y, dial up, 12 toward -Z, crown and bow +X, lid hinge -X. The sizes below are millimetres of a real watch.
function mkWatch(ctx, mats) { const u = .006, S = g => g.scale(u, u, u), group = new THREE.Group(), closed = new THREE.Group(), open = new THREE.Group(), parts = []; group.name = 'watch'; closed.name = 'closed'; open.name = 'open';
  const Au = mats.gold, AuE = mats.goldEng, Br = mats.brass, St = mats.steel, Bl = mats.blued, glow = mats.glow();
  const P = (name, obj, at, layer, cast = true) => { obj.name = name; obj.position.set(at[0] * u, at[1] * u, at[2] * u); obj.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; } }); open.add(obj); parts.push({ obj, at: obj.position.clone(), name, layer }); return obj; };
  const mesh = (geo, mat) => new THREE.Mesh(S(geo), mat), grp = (...ms) => { const g = new THREE.Group(); g.add(...ms); return g; };
  const dome = () => lat([[.01, 2.1], [8, 2.0], [15, 1.5], [20.3, .75], [24.0, -.05], [24.8, 0], [24, .35], [20.5, 1.2], [15, 2.0], [8, 2.5], [.01, 2.6]], 72);
  // case
  const backG = () => dome().rotateX(PI).translate(0, 2.6, 0);
  const bandG = () => G.merge([lat([[23.4, 2.5], [24.8, 2.4], [25, 4.2], [25, 7.6], [24.8, 9.0], [23.6, 9.2], [23.2, 8.6], [23.2, 3.2], [23.4, 2.5]], 72), cyl(2.3, 5.2, 16).rotateZ(PI / 2).translate(27.2, 6.3, 0), cyl(2.9, .8, 16).rotateZ(PI / 2).translate(29.6, 6.3, 0)]);
  const crownG = () => G.merge([cyl(3.4, 3.4, 22).rotateZ(PI / 2), cyl(3.4, .5, 22, 2.6).rotateZ(PI / 2).translate(-1.95, 0, 0), cyl(2.6, .5, 22, 3.4).rotateZ(PI / 2).translate(1.95, 0, 0), ...Array.from({ length: 22 }, (_, i) => G.rbox(3.2, .5, .5, .1).rotateX(i / 22 * PI * 2).translate(0, Math.sin(i / 22 * PI * 2) * 3.4, -Math.cos(i / 22 * PI * 2) * 3.4))]);
  const bowG = () => new THREE.TorusGeometry(6.1, .9, 10, 36).rotateX(PI / 2);
  const bezelG = () => lat([[23.4, 0], [24.8, 0], [24.6, 1.2], [23.2, 2.0], [21.4, 2.0], [21.2, 1.5], [22.6, 1.3], [23.4, 0]], 72);
  const lidG = () => G.merge([dome().translate(25, 0, 0), cyl(.9, 7, 10).rotateX(PI / 2).translate(-.5, -.3, 0)]);
  const chainG = () => G.merge([chainGeo([[38.4, 6.3, 0], [43, 4.2, 1], [50, 2.6, 5], [58, 2.4, 16], [58, 2.4, 31], [47, 2.4, 42], [30, 2.4, 41], [13, 2.4, 35], [-5, 2.4, 37], [-22, 2.4, 43], [-34, 2.4, 39]], 5, .55), cyl(1.0, 14, 10).rotateX(PI / 2).translate(-38, 1.5, 38), new THREE.SphereGeometry(1.4, 10, 8).translate(-38, 1.5, 31), new THREE.SphereGeometry(1.4, 10, 8).translate(-38, 1.5, 45)]);
  // closed watch: 3 meshes
  { const b = bag(); b.add(AuE, S(backG())).add(AuE, S(lidG()), -25 * u, 11.3 * u, 0).add(Au, S(bandG())).add(Au, S(bezelG()), 0, 9.2 * u, 0).add(Au, S(crownG()), 31.8 * u, 6.3 * u, 0).add(Au, S(bowG()), 32.6 * u, 6.3 * u, 0); b.into(closed);
    const ch = G.mesh(S(chainG()), Au); ch.name = 'chain'; closed.add(ch); closed.userData.chain = ch; }
  // ── parts of the open watch ──
  P('caseBack', mesh(backG(), AuE), [0, 0, 0], 0); P('caseBand', mesh(bandG(), Au), [0, 0, 0], 1); P('crown', mesh(crownG(), Au), [31.8, 6.3, 0], 1); P('bow', mesh(bowG(), Au), [32.6, 6.3, 0], 1);
  P('chain', mesh(chainG(), Au), [0, 0, 0], 1); P('hingePin', mesh(cyl(.5, 8.4, 8).rotateX(PI / 2), St), [-25.5, 11.0, 0], 1, false);
  P('stem', mesh(G.merge([cyl(.7, 15, 10).rotateZ(PI / 2), G.rbox(3, 1.2, 1.2, .1).translate(-6, 0, 0)]), St), [21.5, 6.3, 0], 2, false);
  P('windPinion', mesh(gearGeo(2.0, 12, 1.6, { spokes: 0, hole: .3 }).rotateZ(PI / 2), St), [17.5, 6.3, 0], 2, false);
  // main plate with recesses
  { const s = new THREE.Shape(); s.absarc(0, 0, 22.8, 0, PI * 2, false); for (const [x, z, r] of [[0, 0, 1.0], [8.5, 7.5, .8], [9.5, -6.5, .8], [3, -14.5, .7], [-10, -11, 4.2], [-11, 8.5, 1.4], [16, -15, 1.1], [-18, -2, 1.1], [15, 14, 1.1]]) { const h = new THREE.Path(); h.absarc(x, z, r, 0, PI * 2, true); s.holes.push(h); }
    P('mainPlate', mesh(new THREE.ExtrudeGeometry(s, { depth: 1.2, bevelEnabled: false, curveSegments: 24 }).rotateX(-PI / 2), Br), [0, 3.9, 0], 2); }
  // mainspring: barrel, spring, arbor
  P('barrel', mesh(G.merge([gearGeo(8.0, 44, .6, { spokes: 0, hole: .2 }), lat([[1.6, .6], [6.8, .6], [6.8, 2.5], [6.3, 2.5], [6.3, 1.0], [1.6, 1.0]], 40)]), Br), [-11, 5.1, -8.5], 3);
  P('mainspring', mesh(spiral(1.5, 6.1, 7, 1.5), mats.bluedD), [-11, 6.1, -8.5], 4); P('barrelArbor', mesh(G.merge([cyl(1.3, 3.8, 12).translate(0, 1.9, 0), G.rbox(1.6, .8, 1.6, .1).translate(0, 4.1, 0)]), St), [-11, 5.1, -8.5], 4, false);
  // wheel train: wheel + pinion + arbor
  const wheel = (R, n, mat, o = {}, ph = 2.6) => grp(mesh(gearGeo(R, n, .45, o), mat), mesh(G.merge([cyl(.45, ph + 1.4, 8).translate(0, ph / 2 - .6, 0), gearGeo(R * .2 + .5, 8, 1.3, { spokes: 0, hole: 0 }).translate(0, -1.4, 0)]), St));
  P('centerWheel', wheel(7.2, 56, Br, { spokes: 5 }), [0, 6.9, 0], 5); P('fourthWheel', wheel(5.0, 44, Br, { spokes: 4 }), [9.5, 6.1, 6.5], 4);
  const bent = parts.length; { const g = gearGeo(5.6, 48, .5, { spokes: 4 }), p = g.attributes.position, R = 5.6; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / R, z = p.getZ(i) / R; p.setY(i, p.getY(i) + R * (.30 * x * x - .10 * z * z + .06 * x)); } g.computeVertexNormals();
    P('thirdWheelBent', grp(mesh(g, glow), mesh(cyl(.45, 3.4, 8).translate(0, .6, 0), St)), [8.5, 6.1, -7.5], 5); }
  { const s = new THREE.Shape(), n = 15; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, d = PI * 2 / n; [[2.3, 0], [3.4, .30], [3.3, .46], [2.3, .62]].forEach(([r, f], k) => { const x = Math.cos(a + f * d) * r, y = Math.sin(a + f * d) * r; i + k ? s.lineTo(x, y) : s.moveTo(x, y); }); } s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, 1.5, 0, PI * 2, true); s.holes.push(h);
    P('escapeWheel', grp(mesh(G.merge([new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false, curveSegments: 8 }).rotateX(-PI / 2), G.rbox(3.2, .4, .5, .05).translate(0, .2, 0), G.rbox(.5, .4, 3.2, .05).translate(0, .2, 0), cyl(.4, 3.2, 8).translate(0, .4, 0)]), St)), [3, 6.0, 14.5], 4, false); }
  P('ratchetWheel', mesh(gearGeo(6.2, 40, .4, { spokes: 0, hole: .14 }), St), [-11, 9.0, -8.5], 7); P('crownWheel', mesh(gearGeo(4.0, 28, .4, { spokes: 0, hole: .2 }), St), [-1.5, 9.0, -15.5], 7, false);
  P('minuteWheel', mesh(gearGeo(3.2, 24, .35, { spokes: 3, sw: .2 }), Br), [8.5, 9.1, -2], 8, false); P('hourWheel', mesh(G.merge([gearGeo(4.4, 32, .35, { spokes: 0, hole: .3 }), lat([[1.3, .35], [1.9, .35], [1.9, 1.6], [1.3, 1.6]], 16)]), Br), [0, 9.45, 0], 8, false);
  P('cannonPinion', mesh(G.merge([cyl(1.1, 2.4, 12).translate(0, 1.2, 0), gearGeo(1.9, 10, .5, { spokes: 0, hole: 0 })]), St), [0, 8.9, 0], 8, false); P('settingWheel', mesh(gearGeo(2.4, 16, .35, { spokes: 0, hole: .25 }), St), [13.5, 9.0, -4.5], 7, false);
  // balance, hairspring, pallet fork, click
  { const pg = [new THREE.TorusGeometry(6.6, .65, 8, 48).rotateX(PI / 2), G.rbox(13.2, .4, 1.0, .1), cyl(1.1, .9, 12), cyl(.35, 4.2, 8)]; for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * PI * 2; pg.push(cyl(.42, 1.0, 6).rotateZ(PI / 2).rotateY(-a).translate(Math.cos(a) * 7.5, 0, Math.sin(a) * 7.5)); }
    P('balance', mesh(G.merge(pg), Au), [-10, 6.6, 11], 5); }
  P('hairspring', mesh(spiral(.9, 4.6, 8, .32, 30), mats.bluedD), [-10, 7.25, 11], 6, false);
  P('palletFork', mesh(plate([[-3, -.5], [3, -.5], [3.6, -1.4], [4.3, -1.4], [4.3, 1.4], [3.6, 1.4], [3, .5], [-3, .5], [-3.4, 1.6], [-4.3, 1.6], [-4.3, .7], [-3.6, .5], [-3.6, -.5], [-4.3, -.7], [-4.3, -1.6], [-3.4, -1.6]], .35), St), [-2.6, 6.0, 13.2], 5, false).rotation.y = -.12;
  P('click', mesh(plate([[-2.6, -.5], [1.6, -.9], [2.8, .2], [1.4, .9], [-2.6, .6]], .4), St), [-3.6, 9.0, -5.2], 7, false).rotation.y = .9; P('clickSpring', mesh(G.tube([[0, 0, 0], [1.5, 0, -.9], [3.2, 0, -1.9], [4.2, 0, -3.4]], .18, 5), St), [-8.6, 9.1, -.6], 7, false);
  P('settingLever', mesh(plate([[-4, -.7], [3, -.9], [4.4, 0], [3, 1.0], [0, .6], [-4, .8]], .4), St), [15.5, 5.2, 3.2], 3, false).rotation.y = .5; P('regulator', mesh(plate([[-1.2, -1.2], [1.2, -1.2], [.5, 7.5], [-.5, 7.5]], .25), St), [-10, 9.0, 11], 7, false).rotation.y = 2.3;
  // bridges (steel, with posts)
  const wedge = (a0, a1, ro, ri, n = 14) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([Math.cos(a) * ro, Math.sin(a) * ro]); } for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; p.push([Math.cos(a) * ri, Math.sin(a) * ri]); } return p; }, D = PI / 180;
  const post = (a, r) => cyl(1.1, 2.8, 10).translate(Math.cos(a * D) * r, -1.4, Math.sin(a * D) * r);
  P('barrelBridge', mesh(G.merge([plate(wedge(168 * D, 282 * D, 22.4, 4.5), 1.0, .12), post(175, 20), post(275, 20), post(225, 21)]), mats.steelR), [0, 7.9, 0], 6);
  P('trainBridge', mesh(G.merge([plate(wedge(-73 * D, 36 * D, 22.4, 3.2), 1.0, .12), cyl(3.4, 1.24, 20).translate(0, .5, 0), post(-66, 20), post(30, 20)]), mats.steelR), [0, 7.9, 0], 6);
  P('escapeCock', mesh(G.merge([plate(wedge(52 * D, 100 * D, 22.4, 12), 1.0, .12), post(60, 20.5)]), mats.steelR), [0, 7.9, 0], 6);
  P('balanceCock', mesh(G.merge([plate(wedge(118 * D, 146 * D, 22.4, 16.5), 1.0, .12), plate([[-1.6, 0], [1.6, 0], [1.4, 3.4], [0, 4.8], [-1.4, 3.4]], 1.0, .12).rotateY(Math.atan2(-Math.cos(132.3 * D), -Math.sin(132.3 * D))).translate(Math.cos(132.3 * D) * 17, 0, Math.sin(132.3 * D) * 17), post(132, 20.5)]), mats.steelR), [0, 7.9, 0], 6);
  // jewels in gold settings and blued screws
  const jg = S(cyl(1.0, .5, 14)), cg = S(new THREE.TorusGeometry(1.3, .22, 6, 18).rotateX(PI / 2)), sg = S(G.merge([lat([[.01, -2.2], [.42, -2.2], [.42, 0], [1.0, 0], [.95, .3], [.6, .5], [.01, .55]], 12), G.rbox(1.7, .16, .26, .02).translate(0, .52, 0)]));
  [[0, 0], [8.5, -7.5], [9.5, 6.5], [3, 14.5], [-10, 11], [-2.6, 13.2], [-17, 2], [15.5, -13], [-17, -13], [2, 19]].forEach(([x, z], i) => { const j = new THREE.Group(); j.add(new THREE.Mesh(jg, mats.ruby), new THREE.Mesh(cg, Au)); P('jewel' + i, j, [x, i === 0 ? 9.2 : 9.0, z], 7, false); });
  [[175, 20], [275, 20], [225, 21], [-66, 20], [30, 20], [-58, 16], [60, 20.5], [10, 13], [132, 20.5], [185, 15], [262, 9]].forEach(([a, r], i) => { const s = new THREE.Mesh(sg, Bl); s.rotation.y = i * 1.3; P('screw' + i, s, [Math.cos(a * D) * r, 8.95, Math.sin(a * D) * r], 8, false); });
  [[-11, 9.45, -8.5], [-1.5, 9.45, -15.5], [13.5, 9.4, -4.5], [-3.6, 9.45, -5.2], [20, 5.15, 9], [-20, 5.15, 6], [4, 5.15, -20], [16, 5.15, -9]].forEach((p, i) => { const s = new THREE.Mesh(sg, Bl); s.rotation.y = i * 2.1; P('screwB' + i, s, p, 8, false); });
  // dial, hands, bezel, lid
  const face = ctx.util.canvasTex(1024, 1024, (g, w) => { const c = w / 2, R = w / 2; g.fillStyle = '#f5f1e6'; g.fillRect(0, 0, w, w); const gr = g.createRadialGradient(c, c, R * .2, c, c, R); gr.addColorStop(0, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(190,180,150,.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.translate(c, c); g.strokeStyle = g.fillStyle = '#17150f'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, R * .93, 0, PI * 2); g.stroke(); g.beginPath(); g.arc(0, 0, R * .86, 0, PI * 2); g.stroke();
    for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * PI / 30); g.lineWidth = i % 5 ? 4 : 11; g.beginPath(); g.moveTo(0, -R * .93); g.lineTo(0, -R * .86); g.stroke(); g.restore(); }
    g.font = `bold ${R * .23}px Georgia, "Times New Roman", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', '', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.rotate(i * PI / 6); g.scale(.78, 1); g.fillText(t, 0, -R * .68); g.restore(); });
    g.translate(0, R * .46); g.lineWidth = 4; g.beginPath(); g.arc(0, 0, R * .23, 0, PI * 2); g.stroke(); for (let i = 0; i < 60; i++) { g.save(); g.rotate(i * PI / 30); g.lineWidth = i % 5 ? 2.5 : 6; g.beginPath(); g.moveTo(0, -R * .23); g.lineTo(0, -R * (i % 5 ? .20 : .175)); g.stroke(); g.restore(); }
    g.font = `bold ${R * .058}px Georgia, serif`; g.fillText('60', 0, -R * .135); g.fillText('30', 0, R * .14); g.fillText('15', R * .135, 0); g.fillText('45', -R * .135, 0); }, { aniso: 16 });
  const faceM = new THREE.MeshPhysicalMaterial({ map: face, roughness: .22, clearcoat: .8, clearcoatRoughness: .1, envMapIntensity: 1.0 });
  P('dial', grp(mesh(cyl(22.6, .4, 64).translate(0, .2, 0), Br), mesh(new THREE.CircleGeometry(22.6, 64).rotateX(-PI / 2).translate(0, .42, 0), faceM)), [0, 9.9, 0], 9);
  const hand = (pts, hub, th) => mesh(G.merge([plate(pts, .25), cyl(hub, .5, 14).translate(0, .25, 0)]), Bl), hr = (10 + 10 / 60) / 12 * PI * 2, mn = 10 / 60 * PI * 2;
  P('hourHand', hand([[-3, -.5], [5, -.5], [6.5, -1.7], [8.6, -1.4], [11.5, 0], [8.6, 1.4], [6.5, 1.7], [5, .5], [-3, .5]], 1.5), [0, 10.5, 0], 10, false).rotation.y = PI / 2 - hr;
  P('minuteHand', hand([[-4, -.45], [10.5, -.45], [12, -1.2], [13.6, -.95], [18, 0], [13.6, .95], [12, 1.2], [10.5, .45], [-4, .45]], 1.2), [0, 10.85, 0], 10, false).rotation.y = PI / 2 - mn;
  P('secondsHand', hand([[-1.6, -.22], [4.4, -.1], [4.4, .1], [-1.6, .22]], .5), [0, 10.45, 10.4], 10, false).rotation.y = PI / 2 - 4.2;
  P('bezel', mesh(bezelG(), Au), [0, 9.2, 0], 11);
  const lid = P('lid', mesh(lidG(), AuE), [-25, 11.3, 0], 12); lid.rotation.z = 1.95;
  open.visible = false; group.add(closed, open);
  return { group, closed, open, parts, bent, glow }; }

// ── SLEDGE HAMMER 0.9 m (2 kg head: 125 × 47 × 47 mm), origin = end of the handle, head +Y, head axis X ───────────────────
const HY = .873;
function hammerParts(mats) { const head = new THREE.Group(), handle = new THREE.Group(); head.name = 'hammerHead'; handle.name = 'hammerHandle';
  const st = [[-.0625, .0180, 4], [-.0605, .0212, 4.5], [-.054, .0232, 5], [-.02, .0236, 5.5], [0, .0238, 5.5]];
  const hg = loft([...st, ...st.slice(0, -1).reverse().map(([x, h, e]) => [-x, h, e])].map(([x, h, e]) => ({ y: x, rx: h, rz: h, e })), { seg: 40 }).rotateZ(-PI / 2);
  const b = bag(); b.add(mats.head, hg); for (const s of [-1, 1]) b.add(mats.face, G.rbox(.0016, .031, .031, .0007), s * .0629, 0, 0);
  b.add(mats.steel, G.rbox(.026, .003, .005, .001), 0, .0262, 0); b.into(head); head.position.set(0, HY, 0);
  const hs = [[0, .0150, .0118], [.004, .0190, .0150], [.04, .0208, .0162], [.14, .0188, .0146], [.45, .0174, .0134], [.74, .0174, .0134], [.83, .0184, .0140], [.852, .0190, .0146], [.897, .0190, .0146], [.9, .0172, .0130]];
  handle.add(G.mesh(loft(hs.map(([y, rx, rz]) => ({ y, rx, rz })), { seg: 24, uw: .11 }), mats.ash));
  return { head, handle }; }
function mkHammer(mats) { const g = new THREE.Group(), p = hammerParts(mats); g.name = 'hammer'; g.add(p.handle, p.head); return g; }

// ── BOARD WITH FIVE HAMMERS: board 1.5 × 1.1 m on two feet; origin = middle of the bottom edge of the board, hammers in front (+Z) ───
function mkHammerRack(mats) { const g = new THREE.Group(), b = bag(), W = 1.5, H = 1.1, T = .036; g.name = 'hammerRack'; g.userData.hammers = [];
  for (let i = 0; i < 4; i++) b.add(mats.plank, G.boxUV(G.rbox(W / 4 - .004, H, T, .005), { off: [i * .37, i * .53] }), (i - 1.5) * W / 4, H / 2, 0);
  b.add(mats.oak, wbar(W + .10, .05, .075, 'x'), 0, H + .025, .008).add(mats.oak, wbar(W, .055, .022, 'x'), 0, .30, -T / 2 - .011).add(mats.oak, wbar(W, .055, .022, 'x'), 0, .86, -T / 2 - .011);
  for (const s of [-1, 1]) { const x = s * (W / 2 + .032); b.add(mats.oak, wbar(.62, .06, .06, 'z'), x, .03, -.06).add(mats.oak, wbar(H + .02, .06, .05, 'y'), x, H / 2 + .01, 0);
    b.span(mats.oak, l => wbar(l, .05, .04), [x, .06, -.34], [x, .78, -.03]).span(mats.oak, l => wbar(l, .05, .04), [x, .06, .22], [x, .40, .03]);
    for (const [y, z] of [[.03, -.3], [.03, .18], [.74, -.03], [.2, 0]]) b.add(mats.iron, cyl(.009, .012, 8).rotateZ(PI / 2), x + s * .031, y, z); }
  for (let i = 0; i < 5; i++) { const x = (i - 2) * .27, py = .12 + HY - .0238 - .008; for (const s of [-1, 1]) { b.add(mats.iron, cyl(.008, .10, 10).rotateX(PI / 2), x + s * .034, py, T / 2 + .045).add(mats.iron, new THREE.SphereGeometry(.011, 10, 8), x + s * .034, py, T / 2 + .095).add(mats.iron, cyl(.016, .004, 12).rotateX(PI / 2), x + s * .034, py, T / 2 + .002); }
    const h = mkHammer(mats); h.position.set(x, .12, T / 2 + .034); g.add(h); g.userData.hammers.push(h); }
  for (let i = 0; i < 4; i++) for (const y of [.30, .86]) for (const dx of [-.12, .12]) b.add(mats.iron, cyl(.007, .004, 8).rotateX(PI / 2), (i - 1.5) * W / 4 + dx, y, T / 2 + .001);
  return b.into(g); }

// ── BRUSH ON A POLE 2.6 m: origin = bottom end of the pole, axis +Y, bristles up with white paint ───────────────────────
function mkBrush(mats) { const g = new THREE.Group(), b = bag(); g.name = 'brush';
  b.add(mats.pole, loft([[0, .0150], [.004, .0170], [.6, .0172], [1.6, .0165], [2.36, .0155]].map(([y, r]) => ({ y, rx: r })), { seg: 16, uw: .1 }));
  b.add(mats.tin, lat([[.0165, 2.335], [.030, 2.345], [.0335, 2.36], [.0345, 2.425], [.036, 2.428], [.036, 2.434], [.030, 2.436]], 28).scale(1, 1, .72));
  for (const y of [2.352, 2.418]) b.add(mats.steelR, new THREE.TorusGeometry(.0345, .0022, 6, 28).rotateX(PI / 2).scale(1, 1, .72), 0, y, 0);
  for (let i = 0; i < 5; i++) b.add(mats.rope, new THREE.TorusGeometry(.0185, .0035, 6, 16).rotateX(PI / 2), 0, 2.30 + i * .0066, 0);
  const y0 = 2.432, len = 2.6 - y0, bs = [[0, .033, .0225], [.2, .0375, .0265], [.5, .039, .027], [.8, .035, .021], [.94, .030, .013], [1, .024, .006]];
  const bg = loft(bs.map(([f, rx, rz]) => ({ y: y0 + f * len, rx, rz, e: 3 })), { seg: 40, uw: 1 }), p = bg.attributes.position, uv = bg.attributes.uv;
  for (let i = 0; i < p.count; i++) { const f = (p.getY(i) - y0) / len; uv.setY(i, f); if (f > .9) p.setY(i, p.getY(i) - (M.hash2(Math.round(p.getX(i) * 400), Math.round(p.getZ(i) * 400)) * .012) * (f - .9) * 10); } bg.computeVertexNormals();
  b.add(mats.bristle, bg);
  for (const [a, y, l, w] of [[.4, 2.40, .05, .006], [2.2, 2.395, .07, .007], [3.6, 2.41, .035, .005], [5.1, 2.39, .08, .006]]) b.add(mats.white, new THREE.SphereGeometry(1, 10, 8).scale(w, l / 2, .003), Math.cos(a) * .0345, y, Math.sin(a) * .0345 * .72, 0, -a + PI / 2, 0);
  b.add(mats.white, new THREE.SphereGeometry(1, 10, 8).scale(.005, .06, .003), .0162, 2.28, 0, 0, PI / 2, 0).add(mats.white, new THREE.SphereGeometry(1, 10, 8).scale(.004, .035, .003), -.004, 2.2, .0162);
  return b.into(g); }

// ── TIN OF WHITE PAINT Ø 0.17 × 0.195 m: wire bail, paint drips, stirring stick ──────────────────────────
function mkPaintTin(mats) { const g = new THREE.Group(), b = bag(), R = .085; g.name = 'paintTin';
  b.add(mats.tin, lat([[.001, .003], [.080, .003], [.0845, 0], [R, .004], [R, .186], [.0878, .188], [.0878, .193], [R, .195], [.081, .193], [.081, .012], [.001, .012]], 48));
  for (const y of [.052, .142]) b.add(mats.tin, new THREE.TorusGeometry(R + .0006, .0026, 6, 48).rotateX(PI / 2), 0, y, 0);
  b.add(mats.white, lat([[.0808, .19], [.0808, .1535], [.060, .152], [.001, .152]], 40));
  const R0 = M.rng(67); for (let i = 0; i < 6; i++) { const a = [.5, 1.3, 2.9, 3.4, 4.6, 5.7][i], l = .04 + R0() * .10, w = .006 + R0() * .006, c = Math.cos(a), s = Math.sin(a);
    b.add(mats.white, new THREE.SphereGeometry(1, 10, 8).scale(w * 1.6, .006, .008), c * .0845, .1935, s * .0845, 0, -a + PI / 2, 0)
     .add(mats.white, new THREE.SphereGeometry(1, 10, 8).scale(w, l / 2, .0028), c * (R + .0008), .191 - l / 2, s * (R + .0008), 0, -a + PI / 2, 0)
     .add(mats.white, new THREE.SphereGeometry(1, 10, 8).scale(w * 1.15, w * 1.5, .0042), c * (R + .001), .191 - l, s * (R + .001), 0, -a + PI / 2, 0); }
  for (const s of [-1, 1]) b.add(mats.steelR, G.rbox(.006, .026, .016, .002), s * (R + .0035), .166, 0).add(mats.steelR, cyl(.0045, .005, 8).rotateZ(PI / 2), s * (R + .008), .168, 0);
  const tl = 1.08, wire = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * PI, r = .098 * Math.sin(t); wire.push([(R + .008) * Math.cos(t), .168 + r * Math.cos(tl), -r * Math.sin(tl)]); }
  b.add(mats.steelR, G.tube(wire, .0024, 6));
  b.span(mats.ash, l => wbar(l, .024, .005), [-.034, .016, .028], [.072, .285, -.03]).span(mats.white, l => G.rbox(.0262, l, .0072, .002), [-.0018, .098, .0103], [.0178, .148, -.0004]).span(mats.white, l => G.rbox(.0256, l, .0066, .002), [.0178, .148, -.0004], [.036, .194, -.0103]);
  return b.into(g); }

// ── PARAFFIN LANTERN 0.35 m (with the bail up): fount, burner, glass, flame (M.lampGlow), air tubes, guard wires ───
function mkLantern(mats, { lit = true } = {}) { const g = new THREE.Group(), b = bag(), L = mats.lamp, LD = mats.lampD; g.name = 'lantern';
  b.add(L, lat([[.001, 0], [.064, 0], [.071, .003], [.075, .012], [.075, .040], [.070, .052], [.052, .060], [.030, .063], [.001, .063]], 40)).add(LD, new THREE.TorusGeometry(.0752, .003, 6, 40).rotateX(PI / 2), 0, .013, 0).add(LD, new THREE.TorusGeometry(.0752, .0025, 6, 40).rotateX(PI / 2), 0, .040, 0);
  b.add(mats.brass, G.merge([cyl(.011, .009, 14), cyl(.0125, .003, 14).translate(0, .005, 0)]), .036, .066, .036);
  b.add(mats.brass, lat([[.031, .062], [.031, .072], [.027, .077], [.022, .086], [.013, .092], [.013, .096], [.004, .096]], 28)).add(LD, lat([[.022, .078], [.0345, .078], [.0355, .082], [.0345, .084], [.022, .084]], 28));
  b.add(mats.steelR, cyl(.0018, .05, 6).rotateX(PI / 2), 0, .074, .052).add(mats.brass, cyl(.0085, .004, 14).rotateX(PI / 2), 0, .074, .078);
  b.add(L, lat([[.0300, .190], [.0365, .193], [.0365, .200], [.0285, .206], [.0265, .230], [.036, .236], [.041, .243], [.031, .251], [.012, .256], [.001, .256]], 32)).add(LD, new THREE.TorusGeometry(.0365, .002, 6, 32).rotateX(PI / 2), 0, .1965, 0);
  for (const s of [-1, 1]) { b.add(L, G.tube([[s * .026, .238, 0], [s * .050, .243, 0], [s * .074, .236, 0], [s * .084, .212, 0], [s * .086, .15, 0], [s * .085, .085, 0], [s * .078, .058, 0], [s * .066, .046, 0]], .0075, 10, false, .5));
    b.add(LD, new THREE.TorusGeometry(.0085, .002, 6, 14).rotateX(PI / 2), s * .0855, .10, 0).add(mats.steelR, new THREE.TorusGeometry(.0045, .0014, 5, 12).rotateY(PI / 2), s * .0835, .2265, 0); }
  for (const y of [.108, .15]) b.add(mats.steelR, new THREE.TorusGeometry(.0515, .0013, 5, 40).rotateX(PI / 2), 0, y, 0);
  for (const a of [PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4]) { const c = Math.cos(a), s = Math.sin(a); b.add(mats.steelR, G.tube([[c * .034, .083, s * .034], [c * .050, .104, s * .050], [c * .0515, .13, s * .0515], [c * .050, .158, s * .050], [c * .037, .193, s * .037]], .0012, 5)); }
  const bail = []; for (let i = 0; i <= 28; i++) { const t = i / 28 * PI; bail.push([.0835 * Math.cos(t), .2265 + .1215 * Math.sin(t), 0]); } b.add(mats.steelR, G.tube(bail, .002, 6));
  b.into(g);
  const glass = G.mesh(lat([[.031, .084], [.040, .097], [.047, .120], [.048, .140], [.043, .165], [.034, .184], [.0305, .191]], 36), mats.glassC); glass.castShadow = false; glass.renderOrder = 2; g.add(glass);
  const wick = G.mesh(G.rbox(.012, .008, .003, .001), mats.ironR, 0, .099, 0); wick.castShadow = false; g.add(wick);
  const flame = new THREE.Mesh(lat([[.0005, .099], [.006, .103], [.0088, .111], [.0068, .123], [.003, .134], [.0005, .142]], 16).scale(1, 1, .5), mats.flame), halo = new THREE.Mesh(new THREE.SphereGeometry(.027, 20, 12).scale(1, 1.25, 1), mats.halo); halo.position.y = .122; halo.renderOrder = 1;
  flame.visible = halo.visible = lit; g.add(flame, halo); g.userData.flame = flame; g.userData.halo = halo; g.userData.flameAt = [0, .12, 0];
  return g; }

// ── A-FRAME HOIST 4 m: two wooden A-frames (x = ±1.9; feet along Z ±1.25), ridge beam along X, chain block; userData.hook = hook seat ───
function mkHoist(mats, { hookY = 1.9 } = {}) { const g = new THREE.Group(), b = bag(), W = mats.oak, WD = mats.oakD, Ir = mats.iron, X0 = 1.9; g.name = 'hoist';
  b.add(WD, wbar(4.6, .20, .16, 'x', .01), 0, 3.88, 0);
  for (const sx of [-1, 1]) { const x = sx * X0; b.add(WD, wbar(2.9, .18, .14, 'z', .01), x, .07, 0);
    for (const zParam of [-1, 1]) { b.span(W, l => wbar(l, .15, .15, 'y', .01), [x, .12, zParam * 1.25], [x, 3.97, zParam * .158]);
      for (const [y, z, dx] of [[.3, 1.199, .08], [1.5, .859, .15]]) b.add(Ir, cyl(.016, .012, 6).rotateZ(PI / 2), x + sx * dx, y, zParam * z); }
    b.add(W, wbar(1.95, .07, .13, 'z'), x + sx * .11, 1.5, 0).add(W, wbar(1.02, .07, .12, 'z'), x - sx * .11, 2.95, 0);
    b.span(W, l => wbar(l, .10, .10), [x - sx * .11, 2.95, 0], [x - sx * .85, 3.80, 0]);
    b.add(Ir, cyl(.012, .52, 8).rotateX(PI / 2), x, 3.86, 0); for (const zParam of [-1, 1]) b.add(Ir, cyl(.03, .012, 6).rotateX(PI / 2), x, 3.86, zParam * .272).add(Ir, G.rbox(.012, .34, .09, .003), x + sx * .081, 3.80, zParam * .206, -zParam * .277, 0, 0);
    b.add(Ir, G.rbox(.20, .008, .20, .003), x, 3.984, 0).add(Ir, cyl(.012, .012, 6), x - sx * .85, 3.99, 0).add(Ir, cyl(.012, .012, 6).rotateZ(PI / 2), x + sx * .15, 2.95, .35).add(Ir, cyl(.012, .012, 6).rotateZ(PI / 2), x + sx * .15, 2.95, -.35); }
  // stirrup on the beam, chain block, chains, hook
  b.add(Ir, G.rbox(.07, .012, .19, .004), 0, 3.986, 0).add(Ir, G.rbox(.07, .26, .012, .004), 0, 3.86, .087).add(Ir, G.rbox(.07, .26, .012, .004), 0, 3.86, -.087).add(Ir, cyl(.013, .2, 8).rotateX(PI / 2), 0, 3.72, 0);
  b.add(Ir, new THREE.TorusGeometry(.045, .012, 8, 18), 0, 3.675, 0);
  const by = 3.50; for (const s of [-1, 1]) b.add(mats.hoistRed, cyl(.135, .012, 28).rotateX(PI / 2), 0, by, s * .052).add(Ir, cyl(.03, .02, 6).rotateX(PI / 2), 0, by, s * .066);
  b.add(mats.steelR, lat([[.03, -.04], [.118, -.04], [.118, -.03], [.098, -.012], [.098, .012], [.118, .03], [.118, .04], [.03, .04]], 28).rotateX(PI / 2), 0, by, 0).add(Ir, G.rbox(.05, .16, .092, .006), 0, by + .11, 0);
  b.add(mats.steelR, chainGeo([[.108, by - .02, 0], [.108, (by + hookY) / 2, 0], [.07, hookY + .30, 0], [0, hookY + .21, 0]], .062, .0085));
  b.add(mats.ironR, chainGeo([[-.108, by - .02, .03], [-.13, 2.2, .03], [-.16, 1.15, .03], [-.21, .98, .03], [-.27, 1.15, .03], [-.25, 2.2, .03], [-.14, by - .1, .03]], .036, .0042, [5, 8]));
  b.add(Ir, G.rbox(.07, .12, .05, .01), 0, hookY + .15, 0).add(Ir, G.tube([[0, hookY + .10, 0], [0, hookY + .07, 0], [.04, hookY + .045, 0], [.04, hookY, 0], [0, hookY - .016, 0], [-.04, hookY, 0], [-.055, hookY + .04, 0]], .016, 8));
  g.userData.hook = [0, hookY, 0]; g.userData.blockY = by; return b.into(g); }

// ── ROAD WHEEL Ø 0.83 m (pressed disc, rubber tyre, ring of bolts, hub cap): lying flat, axis +Y, origin at the bottom centre ───
function mkWheel(mats) { const g = new THREE.Group(), b = bag(), Gn = mats.green, GD = mats.greenD; g.name = 'wheel';
  b.add(mats.rubber, lat([[.356, .012], [.398, 0], [.411, .010], [.415, .034], [.415, .116], [.411, .140], [.398, .150], [.356, .138], [.356, .012]], 56));
  b.add(Gn, lat([[.001, .040], [.105, .040], [.165, .028], [.300, .028], [.350, .010], [.3575, .010], [.3575, .140], [.350, .140], [.300, .118], [.165, .118], [.112, .136], [.001, .136]], 56));
  b.add(GD, lat([[.086, .136], [.086, .158], [.072, .174], [.032, .182], [.001, .183]], 28));
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; b.add(Gn, G.rbox(.125, .014, .03, .006), Math.cos(a + .314) * .235, .119, Math.sin(a + .314) * .235, 0, -(a + .314), 0).add(mats.iron, cyl(.013, .014, 6), Math.cos(a) * .135, .128, Math.sin(a) * .135); }
  for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; b.add(mats.iron, cyl(.008, .008, 6), Math.cos(a) * .328, .134, Math.sin(a) * .328); }
  return b.into(g); }

// ── TARP 2 × 1.5 m with tools and two wheels (userData.wheels, userData.hammer) ────────────────────────────────
function wrenchGeo(L, t = .008) { const r = L * .105, w = L * .085, th = Math.asin(.46), s1 = new THREE.Shape(), s2 = new THREE.Shape(), k = new THREE.Path();
  s1.absarc(0, 0, r, PI / 2 + th, PI / 2 - th + PI * 2, false); s1.lineTo(r * .46, r * .05); s1.lineTo(-r * .46, r * .05); s1.closePath();
  s2.absarc(0, 0, r * .92, 0, PI * 2, false); k.absarc(0, 0, r * .52, 0, PI * 2, true); s2.holes.push(k);
  const ex = s => new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 12 }).rotateX(-PI / 2);
  return G.merge([ex(s1).rotateY(.26).translate(0, 0, -L / 2 + r), ex(s2).translate(0, 0, L / 2 - r * .92), G.rbox(w, t * .8, L - r * 3.2, .002).translate(0, t * .5, 0)]); }
function mkTarp(mats) { const g = new THREE.Group(), b = bag(), W = 2, D = 1.5, Y = .0115; g.name = 'tarp';
  const tg = new THREE.PlaneGeometry(W, D, 50, 38).rotateX(-PI / 2), p = tg.attributes.position, uv = tg.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), ed = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z)), n = M.fbm(x * 3.1 + 7, z * 3.1 + 2, 3), rp = Math.sin(x * 9 + z * 5 + n * 4) * .5 + .5, cr = sst(.42, 0, Math.hypot(x - W / 2, z + D / 2));
    p.setY(i, .003 + n * .006 + (1 - sst(0, .16, ed)) * rp * .012 + cr * cr * .10); if (cr > 0) { p.setX(i, x - cr * cr * .16); p.setZ(i, z + cr * cr * .12); } uv.setXY(i, x, z); } tg.computeVertexNormals();
  const tarp = G.mesh(tg, mats.canvas); tarp.castShadow = false; g.add(tarp);
  for (const [x, z] of [[-.96, -.71], [-.48, -.715], [0, -.715], [.48, -.715], [-.96, 0], [.96, -.05], [-.96, .71], [-.48, .715], [0, .715], [.48, .715]]) b.add(mats.brass, new THREE.TorusGeometry(.011, .0035, 6, 14).rotateX(PI / 2), x, .0125, z);
  // wrenches (4 sizes), chisel, pin, bolts and nuts
  [[-.86, .40, .46, .08, mats.steelR], [-.70, .36, .38, -.06, mats.ironR], [-.555, .345, .32, .05, mats.steelR], [-.43, .325, .26, -.1, mats.ironR]].forEach(([x, z, L, ry, m]) => b.add(m, wrenchGeo(L), x, Y, z, 0, ry, 0));
  b.add(mats.ironR, G.merge([cyl(.011, .22, 6).rotateX(PI / 2), cyl(.011, .05, 6, .004).rotateX(PI / 2).translate(0, 0, .135)]), -.30, Y + .011, .36, 0, .12, 0);
  b.add(mats.steelR, cyl(.014, .26, 12).rotateX(PI / 2), -.20, Y + .014, .37, 0, -.07, 0);
  const R0 = M.rng(31); for (let i = 0; i < 7; i++) { const x = .80 + R0() * .15, z = .42 + R0() * .13; i < 4 ? b.add(mats.ironR, G.merge([cyl(.008, .07, 8).rotateX(PI / 2), cyl(.015, .012, 6).rotateX(PI / 2).translate(0, 0, -.04)]), x, Y + .015, z, 0, R0() * 6, 0) : b.add(mats.steelR, new THREE.TorusGeometry(.011, .006, 6, 6).rotateX(PI / 2), x, Y + .006, z, 0, R0() * 3, 0); }
  // crowbar 1.1 m: hexagonal bar, goose neck, flattened end
  b.add(mats.iron, G.merge([cyl(.011, .96, 6).rotateZ(PI / 2), G.tube([[.47, 0, 0], [.52, 0, .002], [.56, 0, -.028], [.568, 0, -.07], [.548, 0, -.105]], .0105, 6), G.rbox(.09, .008, .03, .003).translate(-.52, -.004, 0)]), .22, Y + .011, .63, 0, .04, 0);
  b.into(g);
  // hammer lying down: head and handle end rest on the tarp
  const hm = mkHammer(mats), mid = new THREE.Group(), out = new THREE.Group(); hm.rotation.y = PI / 2; mid.rotation.z = -PI / 2 + .0084; mid.add(hm); out.add(mid); out.position.set(-.12, Y + .0165, .47); out.rotation.y = .2; out.name = 'tarpHammer'; g.add(out);
  const w1 = mkWheel(mats), w2 = mkWheel(mats); w1.position.set(-.50, Y, -.27); w2.position.set(.40, Y, -.25); w2.rotation.y = .8; g.add(w1, w2); g.userData.wheels = [w1, w2]; g.userData.hammer = out;
  return g; }

// ── SLED 2.4 m with ONE crate 1.3 × 0.9 × 0.9 m: pulled toward +X, runners z = ±0.42, deck y = 0.39; userData.crate, userData.deckY ───
function mkCrate(ctx, mats) { const g = new THREE.Group(), b = bag(), L = 1.3, Wd = .9, H = .9, t = .022, bw = .09, C = mats.crate, CD = mats.crateD; g.name = 'crate';
  b.add(C, G.boxUV(G.rbox(L - 2 * t, H - 2 * t, Wd - 2 * t, .004), { swap: true }), 0, H / 2, 0);
  for (const s of [-1, 1]) { const z = s * (Wd / 2 - t / 2), x = s * (L / 2 - t / 2);
    for (const y of [bw / 2, H - bw / 2]) b.add(CD, wbar(L, bw, t, 'x', .003), 0, y, z).add(CD, wbar(Wd - 2 * t, t, bw, 'z', .003), x, y, 0);
    for (const sx of [-1, 1]) b.add(CD, wbar(H - 2 * bw, bw, t, 'y', .003), sx * (L / 2 - bw / 2), H / 2, z).add(CD, wbar(H - 2 * bw, t, bw, 'y', .003), x, H / 2, sx * (Wd / 2 - t - bw / 2));
    b.add(CD, wbar(Wd, bw, t, 'z', .003), s * .42, H - t / 2 + .001, 0);
    for (const sx of [-1, 1]) for (const y of [.045, .3, .6, H - .045]) b.add(mats.iron, cyl(.006, .004, 6).rotateX(PI / 2), sx * (L / 2 - bw / 2), y, s * (Wd / 2 + .001)); }
  b.into(g);
  const st = ctx.util.canvasTex(1024, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1b1a17'; c.font = 'bold 330px "Arial Black", Impact, Arial, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('1', 120, 270); c.font = 'bold 250px "Arial Black", Impact, Arial, sans-serif'; c.fillText('×', 300, 262);
    const rr = (x, y, a, d) => c.fillRect(x, y, a, d); rr(470, 250, 440, 130); rr(500, 180, 380, 56); for (let i = 0; i < 6; i++) { rr(512 + i * 62, 120, 44, 50); rr(524 + i * 62, 84, 20, 30); } rr(450, 392, 480, 34); rr(910, 280, 60, 40);
    c.beginPath(); c.arc(440, 316, 84, 0, PI * 2); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(440, 316, 30, 0, PI * 2); c.fill(); for (const x of [112, 300, 600, 760]) c.fillRect(x, 60, 9, 400); c.fillRect(380, 240, 600, 8); }, { aniso: 16 });
  const sm = new THREE.MeshStandardMaterial({ map: st, transparent: false, alphaTest: .45, roughness: .9, metalness: 0 });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.04, .52), sm); m.position.set(0, H / 2, s * (Wd / 2 - t + .0015)); m.rotation.y = s > 0 ? 0 : PI; m.receiveShadow = true; g.add(m); }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(.72, .36), sm); top.rotation.x = -PI / 2; top.position.set(0, H - t + .0015, 0); top.receiveShadow = true; g.add(top);
  return g; }
function mkSled(ctx, mats) { const g = new THREE.Group(), b = bag(), W = mats.sledW, ZR = .42, DY = .39; g.name = 'sled';
  const cl = [[-1.2, .05], [.66, .05]]; for (let i = 1; i <= 10; i++) { const a = i / 10 * 1.25; cl.push([.66 + .45 * Math.sin(a), .50 - .45 * Math.cos(a)]); } cl.push([1.155, .40]);
  const up = [], dn = []; cl.forEach((q, i) => { const a = cl[Math.max(0, i - 1)], c = cl[Math.min(cl.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy), k = i > cl.length - 3 ? .03 : .045; up.push([q[0] - dy / l * k, q[1] + dx / l * k]); dn.push([q[0] + dy / l * k, q[1] - dx / l * k]); });
  const rs = new THREE.Shape([...dn, ...up.reverse()].map(q => new THREE.Vector2(q[0], q[1])));
  for (const s of [-1, 1]) { b.add(W, G.boxUV(new THREE.ExtrudeGeometry(rs, { depth: .06, bevelEnabled: false }).translate(0, 0, -.03), { swap: true, off: [s * .3, .2] }), 0, 0, s * ZR).add(mats.steelR, G.rbox(1.9, .005, .052, .002), -.27, .0025, s * ZR);
    for (const x of [-.85, -.1, .6]) b.add(W, wbar(.235, .06, .06), x, .095 + .1175, s * ZR).add(mats.iron, cyl(.008, .006, 6).rotateX(PI / 2), x, .14, s * (ZR + .031)).add(mats.iron, cyl(.008, .006, 6).rotateX(PI / 2), x, .345, s * (ZR + .041)); }
  for (const x of [-.85, -.1, .6]) b.add(W, wbar(1.06, .07, .08, 'z'), x, .33, 0);
  for (let i = 0; i < 5; i++) b.add(W, wbar(1.95, .025, .10, 'x', .004), -.2, DY - .0125, (i - 2) * .2);
  b.add(W, cyl(.026, 1.0, 12).rotateX(PI / 2), 1.125, .375, 0);
  b.add(mats.rope, G.tube([[1.125, .375, .34], [1.16, .40, .34], [1.17, .37, .33], [1.45, .22, .17], [1.72, .10, .02], [1.9, .035, -.03], [2.1, .013, .04], [2.3, .013, .16], [2.42, .013, .10]], .011, 8)).add(mats.rope, G.tube([[1.125, .375, -.34], [1.16, .40, -.34], [1.17, .37, -.33], [1.45, .22, -.19], [1.72, .10, -.03]], .011, 8)).add(mats.rope, new THREE.SphereGeometry(.024, 10, 8), 1.72, .10, 0);
  for (const s of [-1, 1]) b.add(mats.rope, new THREE.TorusGeometry(.03, .011, 6, 14).rotateY(PI / 2), 1.125, .375, s * .34);
  for (const x of [-.85, -.1]) { const zc = .462, yt = DY + .912; b.add(mats.rope, G.tube([[x, .30, -.545], [x, DY - .01, -.548], [x, DY + .12, -zc], [x, DY + .7, -zc], [x, yt - .02, -zc + .002], [x, yt, -.42], [x, yt, 0], [x, yt, .42], [x, yt - .02, zc - .002], [x, DY + .7, zc], [x, DY + .12, zc], [x, DY - .01, .548], [x, .30, .545]], .009, 6)); }
  b.into(g); const crate = mkCrate(ctx, mats); crate.position.set(-.25, DY, 0); g.add(crate); g.userData.crate = crate; g.userData.deckY = DY; return g; }

// ── SHELL 0.15 m: axis +Z (tip), origin in the middle; brass body, copper driving band, steel tip ──────────
function mkShell(mats) { const g = new THREE.Group(), b = bag(), rz = geo => geo.rotateX(PI / 2); g.name = 'shell';
  b.add(mats.brassS, rz(lat([[.001, -.075], [.0165, -.075], [.0195, -.072], [.0195, -.057], [.0195, -.041], [.0205, -.038], [.0205, .006], [.0198, .024], [.0178, .041], [.0150, .054], [.0146, .0548]], 40)));
  b.add(mats.copper, rz(lat([[.0195, -.057], [.0214, -.0555], [.0214, -.0425], [.0195, -.041]], 40)));
  b.add(mats.steel, rz(lat([[.0146, .0548], [.0152, .0556], [.0118, .0640], [.0062, .0718], [.0022, .0746], [.0005, .075]], 40))).add(mats.iron, rz(new THREE.TorusGeometry(.0206, .0006, 4, 40).rotateX(PI / 2).translate(0, -.012, 0)));
  return b.into(g); }

// ── TEAR-OFF CALENDAR PAGE 0.12 × 0.16 m: XY plane, origin in the middle, the number on both sides ───────────────
function mkPage(ctx, n) { const g = new THREE.Group(); g.name = 'calendarPage';
  const tex = M.memo('warkit_cal' + n, () => ctx.util.canvasTex(384, 512, (c, w, h) => { const R = M.rng(900 + (+n || 0)); c.fillStyle = '#f2ead4'; c.fillRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(150,120,70,.22)'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b3261e'; c.fillRect(0, 0, w, 92); c.fillStyle = '#f2ead4'; for (let x = 6; x < w; x += 22) { c.beginPath(); c.arc(x + R() * 5, -2, 7 + R() * 5, 0, PI * 2); c.fill(); } for (let i = 0; i < 3; i++) c.fillRect(60 + i * 100, 40, 64, 14);
    c.fillStyle = '#b3261e'; c.fillRect(24, 104, w - 48, 5); c.fillStyle = '#14120e'; c.textAlign = 'center'; c.textBaseline = 'middle'; const s = String(n); c.font = `bold ${s.length > 1 ? 262 : 300}px Georgia, "Times New Roman", serif`; c.fillText(s, w / 2, 282);
    c.fillStyle = 'rgba(40,35,25,.55)'; c.fillRect(70, 436, w - 140, 9); c.fillRect(110, 462, w - 220, 7); c.strokeStyle = 'rgba(60,50,30,.5)'; c.lineWidth = 3; c.strokeRect(12, 12, w - 24, h - 24); }, { aniso: 16 }));
  const back = M.memo('warkit_calb' + n, () => { const t = tex.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; t.needsUpdate = true; return t; });
  const geo = new THREE.PlaneGeometry(.12, .16, 8, 10), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / .06, y = p.getY(i) / .08; p.setZ(i, .005 * x * x - .0035 * (y - .3) * (y - .3) + .0015 * x * y); } geo.computeVertexNormals();
  const f = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: .88, metalness: 0, side: THREE.FrontSide })), k = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: back, roughness: .88, metalness: 0, side: THREE.BackSide }));
  f.castShadow = f.receiveShadow = k.receiveShadow = true; g.add(f, k); return g; }

// ── GRAPHICS: flat, unlit (MeshBasicMaterial), XY plane, origin in the middle; userData.size = [width, height] ────
function graphics(ctx) { const INK = '#22242a', FONT = '"Arial Rounded MT Bold", "Arial Black", "Helvetica Neue", Arial, sans-serif';
  const flat = (tex, w, h, name) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ctx.keepAlpha(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }))); const g = new THREE.Group(); g.name = name; g.add(m); g.userData.size = [w, h]; return g; };
  const chalkT = n => M.memo('warkit_chalk' + n, () => ctx.util.canvasTex(256, 256, (c, w, h) => { const R = M.rng(50 + (+n || 0)); c.clearRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 216px "Chalkboard SE", "Marker Felt", "Comic Sans MS", sans-serif'; c.lineJoin = 'round';
    c.strokeStyle = 'rgba(245,243,234,.55)'; c.lineWidth = 14; c.strokeText(String(n), w / 2 + 2, h / 2 + 10); c.fillStyle = '#f7f5ee'; c.fillText(String(n), w / 2, h / 2 + 8);
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { c.globalAlpha = .25 + R() * .6; c.beginPath(); c.arc(R() * w, R() * h, .6 + R() * 1.8, 0, PI * 2); c.fill(); } for (let i = 0; i < 26; i++) { c.globalAlpha = .18; c.lineWidth = 1 + R() * 2; c.beginPath(); const y = R() * h; c.moveTo(0, y); c.lineTo(w, y + (R() - .5) * 30); c.stroke(); } }, { aniso: 16 }));
  const tickT = () => M.memo('warkit_tick', () => ctx.util.canvasTex(512, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.lineCap = c.lineJoin = 'round'; const path = () => { c.beginPath(); c.moveTo(78, 276); c.lineTo(206, 404); c.lineTo(436, 112); }; c.strokeStyle = '#123d1a'; c.lineWidth = 112; path(); c.stroke(); c.strokeStyle = '#3ed44c'; c.lineWidth = 78; path(); c.stroke(); }, { aniso: 16 }));
  const eqT = () => M.memo('warkit_eq', () => ctx.util.canvasTex(512, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.lineCap = 'round'; for (const [col, lw] of [[INK, 112], ['#ffffff', 80]]) { c.strokeStyle = col; c.lineWidth = lw; for (const y of [176, 336]) { c.beginPath(); c.moveTo(84, y); c.lineTo(428, y); c.stroke(); } } }, { aniso: 16 }));
  const text = (key, str, { H = 256, px = 190, last = '#f5a623', plate = false, col = '#ffffff', bg = null, pad = 40 } = {}) => M.memo('warkit_txt' + key + str + plate, () => { const cv = document.createElement('canvas').getContext('2d'); cv.font = `bold ${px}px ${FONT}`; const W = Math.ceil(cv.measureText(str).width + pad * 2);
    const t = ctx.util.canvasTex(W, H, (c, w, h) => { c.clearRect(0, 0, w, h); if (plate || bg) { c.fillStyle = bg || 'rgba(24,26,32,.82)'; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 34); c.fill(); if (bg) { c.strokeStyle = INK; c.lineWidth = 10; c.stroke(); } }
      c.font = `bold ${px}px ${FONT}`; c.textBaseline = 'middle'; c.lineJoin = 'round'; let x = pad; const body = str.slice(0, -1), tail = str.slice(-1); if (!bg) { c.strokeStyle = INK; c.lineWidth = px * .13; c.strokeText(str, x, h / 2 + px * .04); }
      c.fillStyle = col; c.fillText(body, x, h / 2 + px * .04); x += c.measureText(body).width; c.fillStyle = last || col; c.fillText(tail, x, h / 2 + px * .04); }, { aniso: 16 }); t.userData = { W, H }; return t; });
  const tapeT = () => M.memo('warkit_tape', () => ctx.util.canvasTex(2048, 128, (c, w, h) => { c.fillStyle = '#f5c21b'; c.fillRect(0, 0, w, h); c.fillStyle = '#17181b'; c.fillRect(0, 0, w, 7); c.fillRect(0, h - 7, w, 7); const m = w / 10; c.font = 'bold 60px "Arial Black", Arial, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
    for (let i = 0; i < 100; i++) { const x = i * m / 10, L = i % 10 === 0 ? 62 : i % 5 === 0 ? 40 : 24, lw = i % 10 === 0 ? 9 : 5; c.fillRect((x - lw / 2 + w) % w, 7, lw, L); if (i % 10 === 0) c.fillRect((x - lw / 2 + w) % w, h - 7 - 26, lw, 26); }
    c.fillRect(w - 5, 7, 5, 62); c.fillRect(0, 7, 5, 62); for (let k = 1; k < 10; k++) c.fillText(String(k), k * m + 14, 86); c.fillStyle = '#c0261c'; c.beginPath(); c.moveTo(34, 62); c.lineTo(58, 88); c.lineTo(34, 114); c.lineTo(10, 88); c.closePath(); c.fill(); }, { repeat: true, aniso: 16 }));
  return {
    chalk: n => flat(chalkT(n), .5, .5, 'chalk' + n), tick: () => flat(tickT(), 1.2, 1.2, 'tick'), equals: () => flat(eqT(), 1.3, 1.3, 'equals'),
    counter: (str = '2 : 1', o = {}) => { const t = text('cnt', String(str), { plate: !!o.plate }); return flat(t, t.userData.W / t.userData.H, 1, 'counter'); },
    mileLabel: (str = '1 MILE') => { const t = text('lab', String(str), { px: 150, last: null, col: INK, bg: '#f5c21b', pad: 56 }); return flat(t, .6 * t.userData.W / t.userData.H, .6, 'mileLabel'); },
    // the tape lies in the XZ plane (y = 0, lift it a few mm), starts at x = 0 and runs toward +X; the scale repeats every 10 m, numbers readable from the south (+Z)
    mileTape: (len = 10) => { const t = tapeT().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(len / 10, 1); t.needsUpdate = true; const g = new THREE.Group(); g.name = 'mileTape';
      g.add(new THREE.Mesh(new THREE.PlaneGeometry(len, .6).translate(len / 2, 0, 0).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); g.userData.size = [len, .6]; return g; },
  }; }

// ── BUILD ─────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx) { const mats = materials(ctx), gfx = graphics(ctx);
  const make = { watch: () => mkWatch(ctx, mats), brush: () => mkBrush(mats), paintTin: () => mkPaintTin(mats), lantern: o => mkLantern(mats, o), hoist: o => mkHoist(mats, o), wheel: () => mkWheel(mats), tarp: () => mkTarp(mats),
    crate: () => mkCrate(ctx, mats), sled: () => mkSled(ctx, mats), hammer: () => mkHammer(mats), hammerParts: () => hammerParts(mats), hammerRack: () => mkHammerRack(mats), shell: () => mkShell(mats), calendarPage: (n = 1) => mkPage(ctx, n), ...gfx };
  const watch = make.watch();
  const items = { watch: watch.group, brush: make.brush(), paintTin: make.paintTin(), lantern: make.lantern(), hoist: make.hoist(), tarp: make.tarp(), sled: make.sled(), hammerRack: make.hammerRack(), shell: make.shell(), calendarPage: make.calendarPage(1) };
  return { items, make, watch, HY }; }

// ── demo ?m=props/war_kit: four groups laid out on the ground 30 m apart, one sheet frame each (views listed in the header) ──
export async function demo(ctx) {
  await import('../world/states_war.js');
  const { showcase } = await import('../world/showcase.js'), kit = await build(ctx), I = kit.items, mk = kit.make, root = new THREE.Group(), sets = [0, 1, 2, 3].map(k => { const s = new THREE.Group(); s.position.x = k * 30; root.add(s); return s; });
  const put = (k, o, x = 0, y = 0, z = 0, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; sets[k].add(o); return o; };
  // 0 big gear: hoist, tarp with wheels and tools, sled with crate, hammer rack, brush standing
  put(0, I.hoist, 0, 0, -2.6); put(0, I.hammerRack, -1.4, 0, -.4, .35); put(0, I.brush, 2.3, 0, -1.2); put(0, I.sled, 1.0, 0, 1.4, -.35); put(0, I.tarp, -.55, 0, 3.3, .15);
  // 1 the watch: closed (left), open (right), exploded (back): parts lifted into their layers, small parts slightly out from the axis, chain hidden
  put(1, I.watch, -.24, 0, .26, .2); const wo = mk.watch(); wo.closed.visible = false; wo.open.visible = true; put(1, wo.group, .26, 0, .22, -.3);
  const wx = mk.watch(); wx.closed.visible = false; wx.open.visible = true; put(1, wx.group, 0, 0, -.35, -.3);
  for (const p of wx.parts) { const sp = p.layer >= 7 && p.layer <= 8 ? 1.25 : 1; p.obj.position.set(p.at.x * sp, p.at.y + p.layer * .095, p.at.z * sp); if (p.name === 'lid') p.obj.rotation.z = 0; if (p.name === 'chain') p.obj.visible = false; }
  // 2 small props: paint tin, lit lantern, brush lying, broken hammer, a shell lying and one standing, calendar pages, a spare wheel
  put(2, I.paintTin, -.25, 0, .1, .5); put(2, I.lantern, .25, 0, .05, .35); const b2 = mk.brush(), bh = new THREE.Group(); b2.rotation.x = PI / 2; bh.add(b2); put(2, bh, -.35, .029, -2.1, .1);
  const hp = mk.hammerParts(), hh = new THREE.Group(); hp.handle.rotation.z = -PI / 2; hh.add(hp.handle); put(2, hh, -.75, .0205, .55, -.25); put(2, hp.head, .55, .0238, .62, .5);
  put(2, I.shell, .02, .0214, .5, 2.2); const s2 = mk.shell(); s2.rotation.x = -PI / 2; put(2, s2, .12, .075, .32, 1.9);
  put(2, I.calendarPage, -.05, .008, .78, .25).rotation.x = -PI / 2; const c2 = mk.calendarPage(22); put(2, c2, .14, .008, .82, -.3).rotation.x = -PI / 2; const c3 = mk.calendarPage(7); put(2, c3, .3, .008, .72, .5).rotation.x = -PI / 2;
  put(2, mk.wheel(), .3, 0, -.95);
  // 3 graphics on a dark board and the measuring tape on the ground
  sets[3].add(G.mesh(new THREE.BoxGeometry(3.5, 5.0, .04), M.matte('#2a2d31', .9), 0, 2.56, -.05));
  for (let n = 1; n <= 9; n++) put(3, mk.chalk(n), ((n - 1) % 3 - 1) * .56, 4.62 - Math.floor((n - 1) / 3) * .54, 0);
  put(3, mk.tick(), -.75, 2.62, 0); put(3, mk.equals(), .72, 2.62, 0); put(3, mk.counter('2 : 1'), 0, 1.45, 0); put(3, mk.mileLabel(), 0, .52, 0); put(3, mk.mileTape(3.4), -1.7, .004, .9);
  const V = (k, pos, look, fov, half) => ({ pos: [pos[0] + k * 30, pos[1], pos[2]], look: [look[0] + k * 30, look[1], look[2]], fov, shadow: { cx: k * 30, cz: 0, half, dist: 60, near: 40, far: 80 } });
  const SHEET = [V(0, [1.6, 6.2, 13.2], [.2, .9, .2], 44, 6), V(1, [0, 2.1, 2.35], [0, .45, -.1], 40, 1.2), V(2, [.2, 1.65, 3.45], [.05, .2, 0], 40, 1.8), V(3, [0, 2.4, 9.6], [0, 2.4, 0], 40, 4)];
  const sc = await showcase(ctx, root, { state: 'yard_spring', ground: '#9a8f78', groundY: 0, figure: false, strip: ['war_dawn', 'war_night', 'yard'] });
  for (let i = 0; i < 4; i++) Object.assign(sc.views[i], SHEET[i]);
  for (let i = 4; i < 7; i++) Object.assign(sc.views[i], { ...SHEET[0], state: sc.views[i].state });
  return sc;
}