// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/tiger.js: hero Tiger I heavy tank in war paint: dark sand with soft olive stripes, 48 interleaved road wheels, single-link tracks, a white turret number,
// and every major part as a separate object for exploded views (engine, gearbox, cupola, engine deck, sprockets, idlers, 16 swing arms, 3 hatches, 240 small parts).
// Mud, hoar frost, snow with icicles, a glowing cracked road wheel and 12 painted kill rings on the barrel are options of set(), not shader patches.
// Units: metres. Local frame: front = +Z, origin on the ground under the middle of the hull, Y up. The tank's LEFT side is +X (the commander's cupola sits on the left, x = +0.38).
// Size: hull 6.32 m (8.4 m with the gun), 3.70 m over the track guards, top of the cupola 2.90 m.
//   build(ctx, { n = 13 }) → { group, hull, turret, gun, wheels, tracks, xparts, small, anchors, set(o), path }   n = white number on both turret sides (up to 3 digits), null = none
//     group   : Group; hull and turret are its children (the turret sits on anchors.ring and turns with turretYaw)
//     gun     : Group in the turret (mantlet + barrel); gun.userData.tube = the barrel with muzzle brake and rings alone (set({ recoil }) slides it back)
//     wheels  : 48 × { obj, mesh, side: 0 left | 1 right, axle: 0–7 (front to back), row: 0–5 (0 = outer plane), layer: 0 outer | 1 middle | 2 inner, at }
//               (obj sits in group at `at`; even axles use rows 0, 2, 4, odd axles 1, 3, 5)
//     tracks  : [Group left, Group right], each holds one InstancedMesh of links (they run round with `roll`)
//     xparts  : [{ ty, obj, at, in: 'hull' | 'turret', side?, axle?, who? }]; ty: engine, gearbox, cupola, deck, sprocket × 2, idler × 2, arm × 16, hatch × 3 (who: driver, radio, loader).
//               obj is a child of the hull or the turret (`in`), keeps the tank's orientation and stands at `at` (parent frame) when assembled; move obj.position (and rotation) to take the tank apart
//     small   : { mesh, home, kind, meshes }: mesh = a group of 6 InstancedMesh (bolts, nuts, springs, pipes, gears, pins; 240 in all) with the InstancedMesh interface
//               (mesh.count, setMatrixAt(i, m), getMatrixAt(i, m), instanceMatrix.needsUpdate = true); home[i] = rest position inside the hull (group frame), kind[i] = 0–5
//     anchors : ring (turret ring), muzzle (tank frame at turretYaw = 0), gunY, barrel [z0, z1] (band of the kill rings), cupola (top of the commander's cupola), crackWheel (index into wheels),
//               bay (middle of the engine bay), trackX (x of the right track centre line; the left one is −trackX)
//     path    : the track path ({ len, n, z, y, an, pts } in the ZY plane), for effects that follow the tracks
//     set({ roll, turretYaw, recoil, rings 0–12, mud 0–1, frost 0–1, snow 0–1, crack 0–1 }): a pure function of its parameters (fields left out keep their last value)
//       roll = metres travelled (wheels, sprockets, idlers and track links follow), turretYaw in radians (+ turns the gun toward the left side), recoil in metres (0.6 = full recoil),
//       rings = number of painted kill rings (a fraction draws the next ring partly), mud / frost / snow = amounts, crack = glow of the crack in wheels[anchors.crackWheel] (an inner wheel)
//   lod(ctx) → { group, set({ frost, snow }) }: a light whole Tiger for rows of tanks seen from far (3 meshes, about 7k triangles, engine deck open with the engine showing);
//     every call = a new group, geometry and materials are shared
// Materials: MeshPhysical camouflage paint (baked stripes, grain and roughness, light clearcoat); the paint colours are calibrated for the strong sun of the war light states (SUNK).
// No onBeforeCompile and no ShaderMaterial: mud, frost and snow are colour shifts, visibility and their own geometry. Markings: a plain Balkenkreuz on each hull side and the turret number only.
// demo: ?m=props/tiger on the sheet stage (world/showcase.js): 0–3 sheet angles (state hill) · 4–6 light strip (yard, grey, moon) ·
//   7–14 in the steppe states of world/states_war.js with the tank driving east (rotation PI / 2), as in its original world:
//   7 close front-right (steppe_summer) · 8 side · 9 drone · 10 mud · 11 frost + snow + crack (steppe_frost; 8 right wheels removed to show the cracked inner wheel) · 12 exploded ·
//   13 barrel with 12 kill rings · 14 full model and a row of 5 lod tanks from 30 m in frost
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as M from '../kit/mat.js';
const { G } = M, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

// ── dimensions (m) ──
const HW = 1.57, TW = .96, FW = 1.85;                    // half widths: superstructure, hull tub, over the track guards (3.70 m)
const ROOF = 1.79, PAN = 1.29;                           // hull roof, underside of the superstructure above the tracks
const RZ = .075, RING_R = .90;                           // centre and radius of the turret ring opening
const AXZ = [1.948, 1.430, .912, .394, -.124, -.642, -1.155, -1.673], AXY = .50;               // swing-arm axle pivots: z of the 8 axles, height
const SPR = [1.40, .73, 2.63], IDL = [1.40, .595, -2.33];                                       // drive sprocket and idler [x, y, z]
const GY = .38, MUZ = 5.215;                             // gun axis height and end of the muzzle brake in the turret frame
const TR = 1.06, TFX = .80, TFZ = 1.10, TA = .2649, TYB = .09, TYT = .81, TYF = .70;            // turret: radius, front corner, tangent angle, heights (bottom, top, front)
const PAL = { track: '#34352f' };                       // track links (dark steel); paint colours are baked in mats()

// ── shape helpers ──
const tf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
// own triangle mesh (flat or given normals) with an empty uv, so it can be merged
const raw = (pos, nor) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g; };
// flips the faces (vertex order and normals)
const flip = g0 => { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position.array, n = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { let t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; t = n[i + 3 + k]; n[i + 3 + k] = n[i + 6 + k]; n[i + 6 + k] = t; }
  for (let i = 0; i < n.length; i++) n[i] = -n[i]; return g; };
// lathe around Y from a profile [[r, y, smooth?], …]: a point without the third element is a sharp break; no doubled triangles; a0, al = sector
function lat(pts, seg = 40, a0 = 0, al = PI * 2) {
  const n = pts.length, bn = [], pos = [], nor = [];
  for (let j = 0; j < n - 1; j++) { const dx = pts[j + 1][0] - pts[j][0], dy = pts[j + 1][1] - pts[j][1], l = Math.hypot(dx, dy) || 1; bn.push([dy / l, -dx / l]); }
  const vn = (j, band) => { if (pts[j][2] && j > 0 && j < n - 1) { const a = bn[j - 1], b = bn[j], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; } return bn[band]; };
  for (let j = 0; j < n - 1; j++) { const r0 = Math.max(pts[j][0], 0), y0 = pts[j][1], r1 = Math.max(pts[j + 1][0], 0), y1 = pts[j + 1][1]; if (Math.hypot(r1 - r0, y1 - y0) < 1e-6) continue; const n0 = vn(j, j), n1 = vn(j + 1, j);
    for (let i = 0; i < seg; i++) { const p0 = a0 + i / seg * al, p1 = a0 + (i + 1) / seg * al, s0 = Math.sin(p0), c0 = Math.cos(p0), s1 = Math.sin(p1), c1 = Math.cos(p1);
      if (r0 > 2e-3) { pos.push(r0 * s0, y0, r0 * c0, r0 * s1, y0, r0 * c1, r1 * s0, y1, r1 * c0); nor.push(n0[0] * s0, n0[1], n0[0] * c0, n0[0] * s1, n0[1], n0[0] * c1, n1[0] * s0, n1[1], n1[0] * c0); }
      if (r1 > 2e-3) { pos.push(r0 * s1, y0, r0 * c1, r1 * s1, y1, r1 * c1, r1 * s0, y1, r1 * c0); nor.push(n0[0] * s1, n0[1], n0[0] * c1, n1[0] * s1, n1[1], n1[0] * c1, n1[0] * s0, n1[1], n1[0] * c0); } } }
  return raw(pos, nor);
}
const sm = pts => pts.map(([r, y]) => [r, y, 1]);                                                             // whole profile smooth
const latZ = (pts, seg = 48) => lat(pts, seg).rotateX(PI / 2);                                                // axis = Z (profile [r, z])
// lathe sector with closed end faces (muzzle-brake bridges, exhaust guards)
const sector = (pts, a0, al, seg = 14) => { const cap = a => new THREE.ShapeGeometry(new THREE.Shape(pts.map(([r, y]) => new THREE.Vector2(r, y)))).rotateY(a - PI / 2); return G.merge([lat(pts, seg, a0, al), cap(a0), flip(cap(a0 + al))]); };
// rod between two points
const rod = (a, b, r, seg = 6) => { const A = a.isVector3 ? a.clone() : V(...a), B = b.isVector3 ? b.clone() : V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = A.add(B).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
// square beam between two points (width w in X, height h)
const bar = (a, b, w, h, r = .015) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = G.rbox(w, h, d.length() + h, r); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.clone().normalize())); const m = A.add(B).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
// hex bolt at point p facing n
const bolt = (p, n, r = .014, h = .012) => { const g = new THREE.CylinderGeometry(r, r, h, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n)); return g.translate(p.x + n.x * h / 2, p.y + n.y * h / 2, p.z + n.z * h / 2); };
// thin plate: 4 corners counter-clockwise seen from the front face, thickness t inward; mir = mirrored side (reverses the order)
const sheet = (a, b, c, d, t = .008, mir = false) => { const P = (mir ? [a, d, c, b] : [a, b, c, d]).map(p => p.isVector3 ? p.clone() : V(...p)), n = P[1].clone().sub(P[0]).cross(P[3].clone().sub(P[0])).normalize().multiplyScalar(-t), Q = P.map(p => p.clone().add(n)), pos = [];
  for (const [p, q, r, s] of [[P[0], P[1], P[2], P[3]], [Q[3], Q[2], Q[1], Q[0]], [P[1], P[0], Q[0], Q[1]], [P[2], P[1], Q[1], Q[2]], [P[3], P[2], Q[2], Q[3]], [P[0], P[3], Q[3], Q[0]]]) for (const v of [p, q, r, p, r, s]) pos.push(v.x, v.y, v.z);
  return raw(pos); };
// prism from an outline in the ZY plane ([z, y]) across width w in X (centred on x = 0), bevelled edges (bev = 0 → none)
const prismX = (pts, w, bev = .012) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 8 }); g.rotateY(-PI / 2); return g.translate(w / 2 - bev, 0, 0); };
// vertical prism from a plan outline [x, z] from y0 to y1 (with holes)
const prismY = (pts, y0, y1, bev = .012, holes = []) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); for (const h of holes) s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 48 }); g.rotateX(-PI / 2); return g.translate(0, y0 + bev, 0); };
// toothed ring (axis Y)
const gear = (n, r0, r1, rh, th) => { const s = new THREE.Shape(), d = PI * 2 / n;
  for (let i = 0; i < n; i++) [[r0, -.30], [r1, -.13], [r1, .13], [r0, .30]].forEach(([r, k], j) => { const x = Math.cos((i + k) * d) * r, y = Math.sin((i + k) * d) * r; if (i || j) s.lineTo(x, y); else s.moveTo(x, y); });
  s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, rh, 0, PI * 2, true); s.holes.push(h);
  return new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -th / 2).rotateX(PI / 2); };
const ring = (n, r, f) => Array.from({ length: n }, (_, i) => f(Math.cos(i / n * PI * 2) * r, Math.sin(i / n * PI * 2) * r, i / n * PI * 2));
const mesh = (list, mat, uvm = false) => { const g = G.merge(list); if (uvm) G.boxUV(g); return G.mesh(g, mat); };
// ── small helpers ──
const rb = (w, h, d, r = .008) => G.rbox(w, h, d, r, 1);                                                      // light bevelled box (108 triangles)
const bx = (w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => tf(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
const cy = (r, h, seg = 12, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => tf(new THREE.CylinderGeometry(r, r, h, seg), x, y, z, rx, ry, rz);
const cyX = (r, h, seg, x, y, z) => cy(r, h, seg, x, y, z, 0, 0, PI / 2);                                     // cylinder along X
const cyZ = (r, h, seg, x, y, z) => cy(r, h, seg, x, y, z, PI / 2);                                           // cylinder along Z
const torus = (R, r, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16) => tf(new THREE.TorusGeometry(R, r, 6, seg), x, y, z, rx, ry, rz);
// vertex colours (the mesh of coloured small parts: wood, rubber, white, black, interior)
const col = (g0, hex) => { const g = g0.index ? g0.toNonIndexed() : g0, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// a row of n bolts between points a and b; a ring of n bolts around point c in the plane normal to nrm
const boltRow = (a, b, n, nrm, r = .013, h = .011) => { const A = V(...a), B = V(...b); return Array.from({ length: n }, (_, i) => bolt(A.clone().lerp(B, n > 1 ? i / (n - 1) : .5), nrm, r, h)); };
const boltRing = (c, nrm, R, n, r = .013, h = .011, a0 = 0) => { const N = nrm.clone().normalize(), u = (Math.abs(N.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).cross(N).normalize(), v = N.clone().cross(u), C = V(...c);
  return Array.from({ length: n }, (_, i) => { const a = a0 + i / n * PI * 2; return bolt(C.clone().addScaledVector(u, Math.cos(a) * R).addScaledVector(v, Math.sin(a) * R), N, r, h); }); };
// puts a shape on a wall: local +Y → normal n, local X → down, local Z → along the wall
const aim = (g, p, n0) => { const n = n0.clone().normalize();
  if (Math.abs(n.y) < .95) { const x = V(0, -1, 0).addScaledVector(n, n.y).normalize(), z = x.clone().cross(n); g.applyMatrix4(new THREE.Matrix4().makeBasis(x, n, z)); }
  else g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n));
  return g.translate(p.x, p.y, p.z); };

// drive sprocket (axis Y, face +Y) → { paint, steel }: drum with two flanges, spoked disc with 8 holes, hub; steel: 2 toothed rings, a ring of 20 bolts, 8 hub bolts
function sprocketGeo() {
  const paint = [lat([[.12, -.19], [.30, -.19], [.30, -.172], [.33, -.172], [.33, -.128], [.30, -.128], [.30, .118], [.33, .118], [.33, .160], [.316, .160], [.310, .150], [.310, .07], [.11, .07], [.11, .168], [.095, .186, 1], [.05, .198, 1], [0, .20]], 36)];
  const sh = new THREE.Shape(); sh.absarc(0, 0, .308, 0, PI * 2, false);
  for (let i = 0; i < 8; i++) { const c = i / 8 * PI * 2, h = new THREE.Path(), pt = (r, a) => [Math.cos(c + a) * r, Math.sin(c + a) * r];
    h.moveTo(...pt(.155, -.22)); for (const [r, a] of [[.27, -.30], [.283, -.15], [.287, 0], [.283, .15], [.27, .30], [.155, .22]]) h.lineTo(...pt(r, a)); h.closePath(); sh.holes.push(h); }
  const hh = new THREE.Path(); hh.absarc(0, 0, .105, 0, PI * 2, true); sh.holes.push(hh);
  paint.push(new THREE.ExtrudeGeometry(sh, { depth: .022, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, -.011).rotateX(PI / 2).translate(0, .138, 0));
  const steel = [gear(20, .365, .42, .30, .032).translate(0, -.15, 0), gear(20, .365, .42, .30, .032).translate(0, .14, 0),
    ...ring(20, .348, (x, z, a) => cy(.0105, .012, 6, x, .162, z, 0, -a, 0)), ...ring(8, .13, (x, z, a) => cy(.013, .014, 6, x, .16, z, 0, -a, 0))];
  return { paint: G.merge(paint), steel: G.merge(steel) };
}
// idler (axis Y, face +Y) → { paint, steel }: rim with a groove for the guide horns, pressed disc with 8 ribs, hub with 6 bolts
function idlerGeo() {
  const paint = [lat([[.07, -.13], [.30, -.13], [.30, -.098], [.288, -.092], [.288, .092], [.30, .098], [.30, .13], [.274, .13], [.262, .112], [.25, .06, 1], [.14, .035, 1], [.13, .04], [.13, .105], [.115, .12], [.062, .12], [.062, .134], [.048, .148, 1], [0, .152]], 36),
    ...ring(8, .195, (x, z, a) => tf(rb(.115, .05, .022, .006), x, .062, z, 0, -a, 0))];
  return { paint: G.merge(paint), steel: G.merge(ring(6, .09, (x, z, a) => cy(.012, .013, 6, x, .1265, z, 0, -a, 0))) };
}

// round two-chamber muzzle brake (axis Y = barrel axis): one lathe outline, side windows ±25° in both chambers
function brakeGeo() {
  const T = [[4.59, .079], [4.60, .090], [4.705, .090], [4.715, .084], [4.745, .084], [4.775, .093, 1], [4.80, .107, 1], [4.83, .125, 1], [4.86, .141, 1], [4.885, .151, 1], [4.90, .154, 1], [4.955, .154, 1], [4.968, .150, 1], [4.98, .135, 1],
    [4.99, .126, 1], [5.005, .122, 1], [5.17, .122, 1], [5.195, .118, 1], [5.208, .108, 1], [MUZ, .096]];
  const R = z => { for (let i = 1; i < T.length; i++) if (z <= T[i][0] + 1e-9) { const [z0, r0] = T[i - 1], [z1, r1] = T[i]; return r0 + (r1 - r0) * (z - z0) / (z1 - z0); } return T[T.length - 1][1]; };
  const out = (z0, z1) => [[R(z0), z0], ...T.filter(([z]) => z > z0 + 1e-6 && z < z1 - 1e-6).map(([z, r, s]) => [r, z, s]), [R(z1), z1]];
  const B = .052, W = .02, HA = 65 * PI / 180, g = [];
  g.push(lat([...out(4.59, 4.775), [B, 4.775], [B, 4.69]], 40));                                               // collar, neck, rear wall with the bore
  g.push(lat([[B, 4.915], ...out(4.915, 4.975), [B, 4.975], [B, 4.915]], 40));                                 // middle baffle = flange
  g.push(lat([[B, 5.13], ...out(5.13, MUZ), [.064, MUZ], [B, 5.203], [B, 5.13]], 40));                         // front face with the muzzle
  for (const [z0, z1] of [[4.775, 4.915], [4.975, 5.13]]) { const o = out(z0, z1), inn = o.slice().reverse().map(([r, z]) => [r - W, z, 1]); inn[0][2] = inn[inn.length - 1][2] = 0;
    for (const a of [0, PI]) g.push(sector([...o, ...inn, [o[0][0], o[0][1]]], a - HA, 2 * HA, 16)); }            // upper and lower bridge of each chamber
  return G.merge(g);
}

// ── materials ──
const SUNK = [.50, .50, .52];                                                                                   // paint colour multiplier for the strong sun of the war light states (calibrated on stills)
function mats() {
  return M.memo('tigerMats1', () => {
    const sand = M.rgb('#b2975a'), olive = M.rgb('#66703e'), C = h => new THREE.Color(h), tints = [];
    // camouflage: dark sand with soft olive stripes (4 m tile, 3 stripes per tile, 56° slant), fine grain
    const tx = M.bake(512, (u, v) => { const w = M.pn(u, v, 3, 11) - .5, f = 3 * u + 2 * v + w * .9 + Math.sin(v * PI * 4) * .1, ph = f - Math.floor(f), e = .07 + M.pn(u, v, 9, 5) * .05,
        band = M.sst(0, e, ph) * (1 - M.sst(.22, .22 + e, ph)), g = M.pn(u, v, 110, 7), a = M.pn(u, v, 6, 3), k = .93 + a * .10 + g * .04, c = M.mixc(sand, olive, band * .92);
      return [c[0] * k, c[1] * k, c[2] * k, g, .56 + a * .12 + g * .06]; }, { strength: 1.0, rep: [.25, .25], rough: true });
    const gx = M.bake(256, (u, v) => { const a = M.pn(u, v, 36, 4), b = M.pn(u, v, 5, 6), k = .92 + b * .08 + a * .05; return [sand[0] * k, sand[1] * k, sand[2] * k, a, .62 + a * .14]; }, { strength: 1.4, rep: [2.5, 2.5], rough: true });
    // every tinted material keeps its base c0 and targets for mud and frost (colour = c0 → mud × km → frost × kf)
    const reg = (m, mud, km, fr, kf) => { tints.push({ m, c0: m.color.clone(), mud, km, fr, kf }); return m; };
    const MUDX = new THREE.Color(SUNK[0] * .36, SUNK[1] * .25, SUNK[2] * .22), FRX = new THREE.Color(SUNK[0] * 1.35, SUNK[1] * 2.3, SUNK[2] * 8.2), MUD = C('#4f3d2b').multiplyScalar(.55);
    const pm = (t, k, name, km, kf) => { const m = new THREE.MeshPhysicalMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, clearcoat: .22, clearcoatRoughness: .38, envMapIntensity: .55 });
      m.normalScale.set(.25, .25); m.color.setRGB(SUNK[0] * k, SUNK[1] * k, SUNK[2] * k); m.name = name; return reg(m, MUDX, km, FRX, kf); };
    const sd = (hex, o, mud, km, fr, kf) => reg(new THREE.MeshStandardMaterial({ color: C(hex), ...o }), mud, km, fr, kf);
    return { tints, FRX,
      a: pm(tx, 1, 'tigerA', .22, .68), l: pm(tx, 1.09, 'tigerL', .20, .9), d: pm(tx, .88, 'tigerD', .22, .68), b: pm(tx, .97, 'tigerB', .62, .78),
      g: pm(gx, .84, 'tigerGear', .9, .8), w: pm(gx, .92, 'tigerWheel', .85, .8), brl: pm(gx, 1.0, 'tigerBarrel', .08, .75),
      tk: sd(PAL.track, { roughness: .7, metalness: .15, envMapIntensity: .35 }, MUD, .8, C('#c5cedc').multiplyScalar(.7), .8),
      tw: sd('#8a8884', { roughness: .45, metalness: .3, envMapIntensity: .3 }, MUD, .7, C('#c9d0dc'), .6),
      rbm: sd('#1a1a1c', { roughness: .82 }, MUD.clone().multiplyScalar(.7), .7, C('#aab3c2').multiplyScalar(.6), .7),
      s: sd('#7c7d7e', { roughness: .42, metalness: .3, envMapIntensity: .3 }, MUD, .15, C('#b9c0cc').multiplyScalar(.7), .5), k: sd('#232429', { roughness: .5, metalness: .4, envMapIntensity: .45 }, MUD, .25, C('#8a93a3').multiplyScalar(.6), .55),
      f: reg(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, envMapIntensity: .3 }), C('#d9c4a8'), .15, new THREE.Color(1.5, 1.65, 1.95), .45),
      u: M.rust(), e: new THREE.MeshStandardMaterial({ color: C('#a9b4ad').multiplyScalar(.55), roughness: .6, metalness: .05, envMapIntensity: .3 }), x: new THREE.MeshStandardMaterial({ color: C('#33363a'), roughness: .55, metalness: .1, envMapIntensity: .3 }), br: M.brass(.3),
      snow: new THREE.MeshStandardMaterial({ color: C('#eaf0fa').multiplyScalar(.95), roughness: .9, envMapIntensity: .5 }),
      ice: new THREE.MeshPhysicalMaterial({ color: C('#cfe2f4').multiplyScalar(.7), roughness: .12, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: 1.2 }),
      mud: new THREE.MeshStandardMaterial({ color: C('#5a4630').multiplyScalar(.62), roughness: .92 }), ringM: new THREE.MeshStandardMaterial({ color: C('#f2f0e6').multiplyScalar(.62), roughness: .75 }),
      edge: new THREE.MeshStandardMaterial({ color: C('#eaf0fa').multiplyScalar(.6), roughness: .9 }), glow: new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }), black: new THREE.MeshBasicMaterial({ color: 0x030304 }) };
  });
}

// ── camouflage UVs in metres ──
// the hull is unwrapped around its right side (−X): the stripes run on without a seam from the side onto the roof, the front and the rear
const uvHull = g => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v;
    if (ax >= ay && ax >= az) { u = z; v = y; } else if (ay >= az) { u = z; v = 1.79 + x + 1.57; } else { u = z > 0 ? 2.2 + x + 1.57 : -2.7 - x - 1.57; v = y; }
    uv[i * 2] = u; uv[i * 2 + 1] = v; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
// turret: walls unrolled around the circumference (the angle is taken per triangle so the seam does not smear a stripe), roof planar
const uvTur = g => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let t = 0; t < p.count; t += 3) { const a0 = Math.atan2(p.getX(t) + p.getX(t + 1) + p.getX(t + 2), p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2));
    for (let i = t; i < t + 3; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(n.getY(i)) > .7) { uv[i * 2] = z + 1.7; uv[i * 2 + 1] = x + 6.3; continue; }
      let a = Math.atan2(x, z); if (a - a0 > PI) a -= PI * 2; else if (a0 - a > PI) a += PI * 2; uv[i * 2] = a * 1.06 + 9.4; uv[i * 2 + 1] = y + 2.2; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };

// ── part bag: geometry lists per material; fin() → Group with one mesh (material groups) and an optional mesh of coloured small parts, part origin at `at` ──
const KEYS = ['a', 'l', 'd', 'b', 'g', 's', 'k', 'u', 'e', 'x', 'br'];
const bag = () => ({ a: [], l: [], d: [], b: [], g: [], s: [], k: [], u: [], e: [], x: [], br: [], f: [] });
const Fp = (B, hex, ...g) => { for (const q of g) B.f.push(col(q, hex)); };
function fin(B, mt, name, { uv = uvHull, at = [0, 0, 0] } = {}) {
  const geos = [], ms = [], o = new THREE.Group(); o.name = name;
  for (const k of KEYS) { if (!B[k].length) continue; const g = G.merge(B[k]); if (k === 'a' || k === 'l' || k === 'd' || k === 'b') uv(g); else G.boxUV(g); geos.push(g); ms.push(mt[k]); }
  if (geos.length) { const m = new THREE.Mesh(mergeGeometries(geos, true).translate(-at[0], -at[1], -at[2]), ms); m.castShadow = m.receiveShadow = true; m.name = name + '_m'; o.add(m); }
  if (B.f.length) { const m = G.mesh(G.merge(B.f).translate(-at[0], -at[1], -at[2]), mt.f); m.name = name + '_f'; o.add(m); }
  o.position.set(at[0], at[1], at[2]); return o; }
// open box turned inside out (inside of the engine bay)
const openBox = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k], n = a.itemSize, arr = Array.from(a.array); arr.splice(12 * n, 6 * n); g.setAttribute(k, new THREE.Float32BufferAttribute(arr, n)); } return flip(g); };

// ── road wheel (axis Y, face +Y): [paint, rubber, steel]; 12 mm narrower than the real one, so neighbouring planes (0.10 m apart) never touch ──
const DISC = [[.352, .048], [.334, .048], [.324, .042], [.320, .030], [.258, .030], [.250, .022], [.236, .010], [.205, .008], [.150, .030], [.120, .042], [.114, .048], [.056, .048]];
const discH = r => { for (let i = 1; i < DISC.length; i++) if (r >= DISC[i][0]) { const [r0, y0] = DISC[i - 1], [r1, y1] = DISC[i]; return y0 + (y1 - y0) * (r0 - r) / (r0 - r1); } return .078; };
function wheelGeo() {
  return M.memo('tigerWheelGeo', () => {
    const disc = lat([[0, -.008], [.05, -.008], [.05, -.036], [.105, -.036], [.105, -.004], [.318, -.002], [.318, -.044], [.352, -.048], ...DISC.map(([r, y], i) => (i > 5 && i < 9 ? [r, y, 1] : [r, y]))], 40);
    const ribs = ring(6, .185, (x, z, a) => tf(rb(.095, .03, .024, .006), x, .022, z, 0, -a, 0));
    const tyre = lat([[.345, -.044], [.384, -.044], [.399, -.032, 1], [.399, -.021], [.392, -.0185], [.392, -.012], [.399, -.0095], [.399, .0095], [.392, .012], [.392, .0185], [.399, .021], [.399, .032, 1], [.384, .044], [.345, .044]], 40);
    const cap = lat([[.058, .048], [.058, .064], [.047, .074, 1], [0, .078]], 20);
    const hub = ring(6, .086, (x, z, a) => cy(.0115, .013, 6, x, .0545, z, 0, -a, 0)), rim = ring(12, .289, (x, z, a) => cy(.0105, .012, 6, x, .036, z, 0, -a, 0));
    return mergeGeometries([G.boxUV(G.merge([disc, ...ribs])), tyre, G.boxUV(G.merge([cap, ...hub, ...rim]))], true);
  });
}
// crack on the wheel face: three zigzag branches from the hub to the rim (the strips follow the pressed disc)
function crackGeo() { const R = M.rng(311), pos = [];
  for (const a0 of [.45, 2.55, 4.35]) { let a = a0, pr = null; for (let r = .07; r < .345; r += .028) { a += (R() - .5) * .22; const c = Math.cos(a), s = Math.sin(a), y = discH(r) + .004, w = .012 + R() * .008, q = [[c * r - s * w, y, s * r + c * w], [c * r + s * w, y, s * r - c * w]];
      if (pr) pos.push(...pr[0], ...q[0], ...pr[1], ...q[0], ...q[1], ...pr[1]); pr = q; } }
  return raw(pos); }

// ── track link (x across, y out of the track, z along): [dark steel, worn steel]: plate, 2 cross ribs, 5 lengthwise ribs, pin; wheel path and 2 guide horns ──
const linkDk = () => { const dk = [bx(.725, .04, .118, 0, -.03, 0), bx(.725, .04, .024, 0, .03, -.032), bx(.725, .04, .024, 0, .03, .034), cyX(.017, .725, 6, 0, -.022, .0605)]; for (const x of [-.29, -.145, 0, .145, .29]) dk.push(bx(.022, .03, .05, x, .025, .001)); return dk; };
function linkGeo() {
  const dk = linkDk();
  const wr = [bx(.01, .045, .055, -.2, -.0725, 0), bx(.01, .045, .055, .2, -.0725, 0), bx(.60, .003, .11, 0, -.0512, 0)];
  return mergeGeometries([G.merge(dk), G.merge(wr)], true);
}
// path of the link centres in the ZY plane: bottom run backward, up around the idler, top run forward over the wheels, sagging to the sprocket, down around it
const RS = .414, RI = .35, RW = .45;
function trackPath(ds = .002) {
  const p = [], arc = (c, r, a0, a1, n = 48) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r]); } };
  const tang = (c1, r1, c2, r2) => { const dz = c1[0] - c2[0], dy = c1[1] - c2[1], l = Math.hypot(dz, dy), ez = dz / l, ey = dy / l, c = (r2 - r1) / l, s = Math.sqrt(1 - c * c), a = Math.atan2(c * ez + s * ey, c * ey - s * ez); return a < 0 ? a + PI * 2 : a; };
  const S = [SPR[2], SPR[1]], I = [IDL[2], IDL[1]], W0 = [AXZ[0], AXY], W7 = [AXZ[7], AXY], aA = tang(S, RS, W0, RW), aB = tang(W7, RW, I, RI), aS = -.1745;
  arc(W0, RW, aA, PI, 12); arc(W7, RW, PI, aB, 12); arc(I, RI, aB, PI * 2); p.push([W7[0], AXY + RW], [AXZ[2], AXY + RW]);
  const P0 = [AXZ[2], AXY + RW], P1 = [S[0] + Math.sin(aS) * RS, S[1] + Math.cos(aS) * RS], m0 = [1.4, 0], m1 = [1.4 * Math.cos(aS), -1.4 * Math.sin(aS)];
  for (let i = 1; i < 24; i++) { const t = i / 24, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2; p.push([h0 * P0[0] + h1 * m0[0] + h2 * P1[0] + h3 * m1[0], h0 * P0[1] + h1 * m0[1] + h2 * P1[1] + h3 * m1[1]]); }
  arc(S, RS, aS, aA); p.push(p[0]);
  const cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const len = cum[cum.length - 1], n = Math.round(len / ds), z = new Float32Array(n), y = new Float32Array(n), an = new Float32Array(n); let j = 1;
  for (let i = 0; i < n; i++) { const s = i / n * len; while (cum[j] < s) j++; const t = (s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1), a = p[j - 1], b = p[j]; z[i] = a[0] + (b[0] - a[0]) * t; y[i] = a[1] + (b[1] - a[1]) * t; an[i] = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); }
  return { len, n, z, y, an, pts: p };
}

// ── small parts for the exploded cloud: 6 kinds ──
function smallGeos() {
  const hex = (r, h, y) => cy(r, h, 6, 0, y, 0), helix = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 2 * 5; helix.push([Math.cos(a) * .032, -.08 + i / 40 * .16, Math.sin(a) * .032]); }
  const gs = new THREE.Shape(); for (let i = 0; i < 12; i++) [[.052, -.28], [.066, -.12], [.066, .12], [.052, .28]].forEach(([r, k], j) => { const a = (i + k) / 12 * PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; if (i || j) gs.lineTo(x, y); else gs.moveTo(x, y); });
  gs.closePath(); const gh = new THREE.Path(); gh.absarc(0, 0, .018, 0, PI * 2, true); gs.holes.push(gh);
  return [G.merge([hex(.028, .022, .05), cy(.013, .09, 8, 0, -.005, 0)]),                                         // bolt
    G.merge([hex(.034, .026, 0), cy(.016, .028, 8, 0, 0, 0)]),                                                     // nut
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix.map(q => V(...q))), 30, .006, 3, false),               // spring
    G.merge([new THREE.CylinderGeometry(.022, .022, .22, 8, 1, true), cy(.034, .014, 8, 0, .11, 0), cy(.034, .014, 8, 0, -.11, 0)]),   // pipe with flanges
    new THREE.ExtrudeGeometry(gs, { depth: .022, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -.011).rotateX(PI / 2),   // gear
    G.merge([cy(.014, .14, 8, 0, 0, 0), cy(.024, .012, 8, 0, .07, 0), cy(.004, .05, 4, 0, -.055, 0, 0, 0, PI / 2)])];                 // pin with a split pin
}

// ── V-12 petrol engine (origin in the middle of the block, +Z = toward the turret): crankcase, 2 cylinder banks at 60°, head covers, intake with carburettors and filters, exhaust manifolds, 2 fans, flywheel, ancillaries ──
function engineBag() { const B = bag();
  B.e.push(tf(rb(.50, .34, 1.00, .02), 0, -.20, 0), tf(rb(.40, .16, .86, .03), 0, -.44, 0), cyZ(.27, .12, 28, 0, -.12, .535), tf(rb(.30, .20, .10, .02), 0, -.12, -.52));
  for (let i = 0; i < 6; i++) B.e.push(bx(.52, .30, .018, 0, -.20, -.42 + i * .168));                              // crankcase ribs
  for (const s of [1, -1]) { const rz = -s * PI / 6, d = V(s * .5, .866, 0), o = V(s * .866, -.5, 0), at = k => V(s * .07, -.03, 0).addScaledVector(d, k);
    const c = at(.20), h = at(.445), f = at(.20).addScaledVector(o, .12);
    B.e.push(tf(rb(.24, .40, .96, .015), c.x, c.y, 0, 0, 0, rz)); B.x.push(tf(rb(.26, .09, .98, .03), h.x, h.y, 0, 0, 0, rz));
    for (let i = 0; i < 6; i++) { const z = -.40 + i * .16; B.s.push(aim(cy(.03, .02, 10), at(.50).setZ(z), d)); B.u.push(rod([f.x, f.y, z], [s * .37, .05, z], .03, 8)); B.k.push(rod([h.x - s * .06, h.y + .075, z], [s * .05, .44, z * .5], .008, 4)); }
    B.u.push(cyZ(.042, .92, 10, s * .37, .05, -.04), cyZ(.058, .02, 12, s * .37, .05, -.51)); B.k.push(rod([h.x + s * .10, h.y - .02, -.48], [h.x + s * .10, h.y - .02, .48], .014, 6));
    B.s.push(cyZ(.045, .84, 10, s * .075, .30, 0));                                                              // intake manifold
    // fan: shroud, hub, 8 blades
    const fx = s * .33, fy = .22, fz = -.565; B.x.push(latZ([[.19, -.04], [.212, -.04], [.212, .04], [.19, .04], [.19, -.04]], 24).translate(fx, fy, fz), cyZ(.05, .07, 12, fx, fy, fz));
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; B.s.push(tf(bx(.135, .05, .004).rotateX(.5), 0, 0, 0, 0, 0, a).translate(fx + Math.cos(a) * .118, fy + Math.sin(a) * .118, fz)); }
    B.x.push(bx(.42, .012, .008, fx, fy, fz - .045), bx(.012, .42, .008, fx, fy, fz - .045)); B.k.push(rod([s * .03, -.13, -.578], [fx - s * .03, fy - .045, -.578], .008, 4), rod([s * .08, -.25, -.578], [fx + s * .03, fy - .045, -.578], .008, 4));   // fan guard, belt
    for (let i = 0; i < 7; i++) for (const q of [-.09, .09]) B.s.push(aim(cy(.011, .012, 6), at(.492).addScaledVector(o, q).setZ(-.42 + i * .14), d));                                        // head cover bolts
    B.k.push(G.tube([[h.x, h.y + .04, .44], [h.x - s * .05, h.y + .12, .52], [s * .12, .50, .55], [s * .03, .50, .50]], .022, 6));                                                           // cooling pipe
    B.k.push(rod([fx, fy, fz + .03], [fx * .3, -.2, -.50], .012, 5)); B.k.push(cy(.05, .12, 10, s * .10, .37, .42)); }
  for (let i = 0; i < 6; i++) B.e.push(bx(.42, .03, .02, 0, -.505, -.36 + i * .144));                                                                                                       // oil pan ribs
  for (const z of [-.20, .20]) { B.s.push(tf(rb(.17, .11, .15, .015), 0, .385, z)); B.x.push(cy(.105, .09, 18, 0, .485, z), cy(.03, .04, 8, 0, .545, z)); }
  B.x.push(tf(rb(.09, .04, .30, .01), 0, .49, 0)); B.s.push(cyZ(.10, .05, 20, 0, -.20, -.555), cyZ(.06, .10, 12, 0, .10, -.55), cy(.05, .20, 12, -.32, -.20, .22)); B.k.push(cyZ(.05, .22, 10, .28, -.26, .46));
  for (const [x, y, z] of [[-.32, -.09, .22], [.20, -.02, .50], [-.20, -.02, .50], [0, .16, -.58]]) B.br.push(cy(.016, .03, 6, x, y, z));
  return B; }
// gearbox (origin in the middle of the case, +Z = toward the front): ribbed case, lid with the shift, clutch bell, steering unit with the cross shaft
function gearboxBag() { const B = bag();
  B.e.push(tf(rb(.40, .44, .78, .03), 0, 0, 0), tf(rb(.30, .06, .60, .02), 0, .25, 0), cyZ(.24, .12, 24, 0, -.02, -.45), tf(rb(.62, .36, .22, .03), 0, -.02, .50), cy(.07, .14, 12, .06, .34, .10));
  for (let i = 0; i < 5; i++) B.e.push(bx(.43, .46, .02, 0, 0, -.30 + i * .15));
  B.s.push(cyZ(.09, .05, 16, 0, -.02, -.535), cyX(.06, 1.00, 12, 0, -.02, .50), cyX(.10, .03, 16, .50, -.02, .50), cyX(.10, .03, 16, -.50, -.02, .50)); B.k.push(rod([.06, .40, .10], [.10, .50, .16], .012, 5), rod([.06, .40, .10], [.02, .48, .02], .012, 5));
  for (const x of [-.17, .17]) for (const z of [-.26, 0, .26]) B.br.push(cy(.014, .02, 6, x, .285, z));
  return B; }

// ── BUILD ──
export async function build(ctx, { n: num = 13 } = {}) {
  const ER = .02, mt = mats(), group = new THREE.Group(), hull = new THREE.Group(), turret = new THREE.Group(), xparts = [], spin = [], snowM = [], FE = [], FT = []; group.name = 'tiger'; hull.name = 'tigerHull'; turret.name = 'tigerTurret';
  group.add(hull, turret); turret.position.set(0, ROOF, RZ);
  const UP = V(0, 1, 0), mix = (a, b, t) => a.clone().lerp(b, t), INK = '#141417', WOOD = '#6f5a41', RUB = '#1b1b1d', INS = '#3b3d40', OXI = '#5e3a2e', R = M.rng(4242);
  const xp = (ty, par, o, at, x = {}) => { par.add(o); xparts.push({ ty, obj: o, at, in: par === turret ? 'turret' : 'hull', ...x }); return o; };
  // snow: a mesh with its base at y = 0 of its parent, grows by scaling Y
  const snowAt = (par, geo, x, y, z, q = null) => { const m = new THREE.Mesh(geo, mt.snow); m.position.set(x, y, z); if (q) m.quaternion.copy(q); m.castShadow = false; m.receiveShadow = true; m.visible = false; m.name = 'snow'; par.add(m); snowM.push(m); return m; };
  const pillow = (w, h, d) => G.rbox(w, h, d, h * .48, 2).translate(0, h * .3, 0), lumps = (w, d, n, h) => { const g = [pillow(w, h * .7, d)]; for (let i = 0; i < n; i++) g.push(pillow(w * (.25 + R() * .25), h * (.7 + R() * .5), d * (.25 + R() * .3)).translate((R() - .5) * w * .6, 0, (R() - .5) * d * .55)); return G.merge(g); };

  // ── HULL ──
  const H = bag(), DK = bag(), deckAt = [0, ROOF, -1.94];
  const TUB = [[-2.42, .47], [2.17, .47], [3.135, .93], [3.005, 1.215], [2.24, 1.375], [2.10, 1.34], [-2.70, 1.34], [-2.632, .66]];
  for (const s of [1, -1]) H.b.push(prismX(TUB, .06, .012).translate(s * (TW - .03), 0, 0));
  // middle of the tub with the shaft under the turret opening and the engine bay
  H.b.push(prismX([[-2.42, .47], [2.17, .47], [3.135, .93], [3.005, 1.215], [2.24, 1.375], [2.10, 1.34], [1.06, 1.34], [1.06, .64], [-.91, .64], [-.91, 1.34], [-1.27, 1.34], [-1.27, .60], [-2.50, .60], [-2.50, 1.34], [-2.70, 1.34], [-2.632, .66]], (TW - .06) * 2, 0));
  const RY = ROOF - .012, rect = (a, z1, z0) => [[-a, z1], [a, z1], [a, z0], [-a, z0]], hole = () => { const h = new THREE.Path(); h.absarc(0, -RZ, RING_R, 0, PI * 2, true); return h; };
  const bay = new THREE.Path(); bay.moveTo(-.62, 1.27); bay.lineTo(-.62, 2.50); bay.lineTo(.62, 2.50); bay.lineTo(.62, 1.27); bay.closePath();
  H.a.push(prismY(rect(HW, 2.17, -2.68), PAN, RY, .014, [hole(), bay]), prismX([[-2.66, 1.80], [-2.755, 1.80], [-2.70, 1.285], [-2.66, 1.285]], 3.16, .01), prismX([[2.09, 1.80], [2.19, 1.80], [2.278, 1.28], [2.09, 1.28]], 3.18, .008));
  H.b.push(prismX([[2.985, 1.22], [3.019, 1.222], [3.149, .928], [3.115, .92]], 1.95, .005));
  H.l.push(prismY(rect(HW - .003, 2.086, 1.194), RY - .002, ROOF, .004), prismY(rect(HW - .003, 1.186, -1.196), RY - .002, ROOF, .004, [hole()]));
  DK.l.push(prismY(rect(HW - .003, -1.204, -2.676), RY - .002, ROOF, .004));
  const zf = y => 2.19 + (1.80 - y) * .1692, zr = y => -2.755 + (1.80 - y) * .1068;
  const onF = (g, x, y, d = 0) => tf(g, x, y, zf(y) + d, -.167), onR = (g, x, y, d = 0) => tf(g, x, y, zr(y) - d, .1064), nF = V(0, .167, .986).normalize(), nR = V(0, .1062, -.9943).normalize();
  // welds on the plate joints (painted)
  for (const s of [1, -1]) H.a.push(rod([s * (HW + .002), RY, 2.09], [s * (HW + .002), RY, -2.66], .009), rod([s * HW, PAN + .01, -2.70], [s * HW, ROOF, -2.752], .011), rod([s * .90, 1.375, 2.24], [s * .90, 1.215, 3.005], .010), rod([s * .90, 1.215, 3.005], [s * .90, .935, 3.133], .010),
    rod([s * (TW + .003), PAN, 2.10], [s * (TW + .003), PAN, -2.66], .010), rod([s * (HW + .004), PAN + .012, 2.086], [s * (HW + .004), RY, 2.086], .010));
  H.a.push(rod([-HW, ROOF + .003, -2.662], [HW, ROOF + .003, -2.662], .011), rod([-.96, 1.374, 2.25], [.96, 1.374, 2.25], .011), rod([-.96, 1.217, 3.004], [.96, 1.217, 3.004], .010));
  // turret ring; inside under the opening (wall, floor, shaft tunnel, boxes, seats); inside of the engine bay and the frame under the engine deck in red-brown primer
  H.k.push(lat([[.905, 1.775], [.99, 1.775], [.99, 1.815], [.978, 1.823], [.918, 1.823], [.905, 1.815], [.905, 1.775]], 64).translate(0, 0, RZ), ...ring(24, .948, (x, z) => cy(.013, .012, 6, x, 1.827, z + RZ)));
  Fp(H, INS, flip(new THREE.CylinderGeometry(.893, .893, 1.13, 48, 1, true)).translate(0, 1.21, RZ), new THREE.CircleGeometry(.893, 48).rotateX(-PI / 2).translate(0, .645, RZ), tf(G.rbox(.22, .18, 1.5, .02), 0, .735, RZ));
  for (const s of [1, -1]) { Fp(H, INS, tf(G.rbox(.18, .50, .70, .02), s * .71, .895, RZ), cy(.04, .30, 10, s * .40, .795, RZ + .40)); Fp(H, '#5a4130', tf(G.rbox(.34, .07, .34, .025), s * .40, .975, RZ + .40), tf(G.rbox(.34, .36, .06, .025), s * .40, 1.17, RZ + .22));
    Fp(H, OXI, bx(.93, .002, 1.445, s * 1.085, RY + .001, -1.9325)); }
  Fp(H, OXI, openBox(1.23, RY - .605, 1.22).translate(0, (RY + .605) / 2, -1.885), bx(1.24, .002, .06, 0, RY + .001, -1.24), bx(1.24, .002, .155, 0, RY + .001, -2.5775));

  for (const s of [1, -1]) { const m = s < 0, SX = V(s, 0, 0), wx = s * (HW + .011), side = m ? 1 : 0;
    // interlocking plate tenons on the superstructure corners
    for (const [z, ys] of [[2.035, [1.59, 1.725]], [-2.60, [1.44, 1.66]]]) for (const y of ys) H.a.push(bx(.008, .075, .10, s * (HW + .002), y, z), rod([s * (HW + .004), y + .04, z - .052], [s * (HW + .004), y + .04, z + .052], .006, 5), rod([s * (HW + .004), y - .04, z - .052], [s * (HW + .004), y - .04, z + .052], .006, 5), rod([s * (HW + .004), y - .04, z - Math.sign(z) * .052], [s * (HW + .004), y + .04, z - Math.sign(z) * .052], .006, 5));
    // side track guard in 4 pieces, bolted strip on the wall
    const A = V(s * 1.575, 1.50, 2.262), B = V(s * FW, 1.29, 2.262), C = V(s * FW, 1.09, -2.70), D = V(s * 1.575, 1.30, -2.70), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize().multiplyScalar(s), o = n.clone().multiplyScalar(.004);
    for (let i = 0; i < 4; i++) { const t0 = i / 4 + .0016, t1 = (i + 1) / 4 - .0016, a = mix(A, D, t0), b = mix(B, C, t0), c = mix(B, C, t1), d = mix(A, D, t1);
      H.b.push(sheet(a, b, c, d, .008, m), rod(b, c, .011, 6)); for (const t of [.3, .7]) H.b.push(rod(mix(a, d, t).add(o), mix(b, c, t).add(o), .008, 5)); for (const t of [.12, .5, .88]) H.b.push(bolt(mix(mix(a, d, t), mix(b, c, t), .9), n, .011, .009)); }
    H.a.push(bar([s * 1.577, 1.5095, 2.20], [s * 1.577, 1.3136, -2.66], .012, .05, .004), ...boltRow([s * 1.583, 1.508, 2.16], [s * 1.583, 1.317, -2.58], 20, SX, .012, .01));
    FE.push(rod(B, C, ER, 5), rod([s * (HW + .002), ROOF, 2.09], [s * (HW + .002), ROOF, -2.66], ER, 5), rod([s * FW, 1.15, 3.14], [s * .965, 1.15, 3.14], ER, 5), rod([s * FW, 1.02, -3.10], [s * .965, 1.02, -3.10], ER, 5), rod([s * FW, 1.385, 2.262], [s * FW, 1.215, 3.13], ER, 5),
      rod([s * (HW + .014), PAN, 2.21], [s * (HW + .014), ROOF, 2.15], ER * .8, 5), rod([s * HW, PAN, -2.71], [s * HW, ROOF, -2.76], ER * .8, 5)); for (const t of [.25, .5, .75]) FE.push(rod(mix(A, D, t).add(o), mix(B, C, t).add(o), ER * .7, 5));
    // snow on the side track guard
    { const zA = D.clone().sub(A).normalize(), xA = n.clone().cross(zA), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, n, zA)), c = mix(mix(A, D, .5), mix(B, C, .5), .5); snowAt(hull, lumps(.25, 4.8, 9, .05), c.x, c.y, c.z, q); }
    // front and rear mudguards
    H.b.push(sheet([s * .965, 1.385, 2.262], [s * .965, 1.215, 3.13], [s * FW, 1.215, 3.13], [s * FW, 1.385, 2.262], .008, m), sheet([s * .965, 1.215, 3.13], [s * .965, 1.15, 3.14], [s * FW, 1.15, 3.14], [s * FW, 1.215, 3.13], .008, m));
    for (const x of [1.19, 1.41, 1.63]) H.b.push(rod([s * x, 1.386, 2.29], [s * x, 1.218, 3.115], .010), rod([s * x, 1.277, -2.72], [s * x, 1.022, -3.09], .010));
    H.b.push(rod([s * .98, 1.345, 2.48], [s * 1.83, 1.345, 2.48], .009), sheet([s * .965, 1.28, -2.70], [s * FW, 1.28, -2.70], [s * FW, 1.02, -3.10], [s * .965, 1.02, -3.10], .008, m)); for (const x of [1.08, 1.30, 1.52, 1.74]) H.b.push(bolt(V(s * x, 1.372, 2.33), V(0, .981, .192)));
    snowAt(hull, lumps(.86, .80, 4, .05), s * 1.41, 1.30, 2.70, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .193));
    // suspension: on the hull a bearing flange, the anchor of the neighbouring torsion bar, a bump stop with rubber (a shock absorber on the 1st and 8th arm); the arm with its torsion bar and pin is a separate part
    AXZ.forEach((z, i) => { const pz = z + .30, py = AXY + .14, xe = i % 2 ? 1.565 : 1.665;
      H.b.push(cyX(.125, .028, 20, s * .972, py, pz), cyX(.05, .035, 12, s * .975, py + .19, pz + .13), ...boltRing([s * .986, py, pz], SX, .106, 8, .011, .01), bolt(V(s * .9925, py + .19, pz + .13), SX, .018, .012));
      if (i === 0 || i === 7) { const T = V(s * 1.0, 1.17, z + .20), Bm = V(s * 1.0, AXY + .10, z + .05); H.k.push(rod(T, mix(T, Bm, .6), .034, 10), cyX(.03, .06, 10, s * 1.0, AXY + .10, z + .05)); H.s.push(rod(mix(T, Bm, .55), Bm, .017, 8)); H.b.push(tf(rb(.08, .07, .08), s * .99, 1.17, z + .20)); }
      else { H.b.push(tf(rb(.10, .06, .12), s * 1.01, AXY + .20, z + .02)); Fp(H, RUB, tf(rb(.08, .035, .09, .01), s * 1.02, AXY + .155, z + .02)); }
      const AB = bag(), at = [s * 1.0, py, pz];
      AB.g.push(cyX(.085, .14, 16, s * 1.0, py, pz), bar([s * 1.035, py, pz], [s * 1.035, AXY, z], .06, .11, .02), cyX(.075, .08, 16, s * 1.035, AXY, z), cyX(.06, .016, 12, s * 1.062, py, pz));
      AB.s.push(cyX(.04, xe - 1.07, 14, s * (1.07 + xe) / 2, AXY, z), cyX(m ? .024 : .028, 1.86, 10, s * .07, py - (m ? .004 : 0), pz));
      xp('arm', hull, fin(AB, mt, 'arm', { at }), at, { side, axle: i }); });
    H.b.push(...boltRow([s * TW, 1.22, 2.0], [s * TW, 1.22, -2.5], 19, SX));
    // final-drive housing on the hull; sprocket and idler are separate parts (their inner mesh turns with `roll`)
    H.b.push(lat([[0, .93], [.30, .93], [.30, 1.10], [.24, 1.16], [.24, 1.20]], 28).rotateZ(-s * PI / 2).translate(0, SPR[1], SPR[2]), cyX(.325, .03, 28, s * 1.085, SPR[1], SPR[2]), ...boltRing([s * 1.10, SPR[1], SPR[2]], SX, .313, 12, .012, .011),
      rod([s * .94, IDL[1], IDL[2]], [s * 1.28, IDL[1], IDL[2]], .07, 14), cyX(.12, .03, 16, s * .972, IDL[1], IDL[2]));
    const sp = sprocketGeo(), id = idlerGeo(), rz = -s * PI / 2;
    for (const [ty, q, c, r] of [['sprocket', sp, SPR, RS], ['idler', id, IDL, RI]]) { const WB = bag(), at = [s * c[0], c[1], c[2]]; WB.g.push(q.paint.rotateZ(rz)); WB.s.push(q.steel.rotateZ(rz)); const ob = fin(WB, mt, ty); ob.position.set(...at); spin.push([ob.children[0], r]); xp(ty, hull, ob, at, { side }); }
    // towing eyes with shackles
    H.b.push(prismX([[2.80, .93], [3.06, .93], [3.17, .86], [3.19, .78], [3.15, .70], [3.04, .66], [2.70, .66]], .07, .01).translate(s * .90, 0, 0), prismX([[-2.58, .84], [-2.70, .84], [-2.80, .78], [-2.83, .70], [-2.79, .62], [-2.58, .58]], .07, .01).translate(s * .80, 0, 0));
    for (const [x, y, z, dz] of [[.90, .775, 3.105, 1], [.80, .70, -2.755, -1]]) { const X = s * x;
      H.k.push(cyX(.026, .18, 10, X, y, z), cyX(.04, .014, 10, X + .09, y, z), cyX(.04, .014, 10, X - .09, y, z), cyX(.032, .034, 10, X - .058, y, z), cyX(.032, .034, 10, X + .058, y, z),
        G.tube([[X - .058, y, z], [X - .058, y - .075, z + dz * .012], [X - .045, y - .125, z + dz * .02], [X, y - .15, z + dz * .024], [X + .045, y - .125, z + dz * .02], [X + .058, y - .075, z + dz * .012], [X + .058, y, z]], .017, 8)); }
    // exhaust: rusty silencer with clamps and a cap, sheet-metal guard
    H.u.push(lat([[0, .96], [.13, .96], [.14, .97], [.14, 1.64], [.13, 1.65], [.06, 1.67], [.06, 1.75], [.045, 1.75], [.045, 1.67]], 20).translate(s * .42, 0, -2.975), rod([s * .42, 1.04, -2.70], [s * .42, 1.04, -2.94], .06, 10));
    H.k.push(cy(.085, .012, 14, s * .42, 1.775, -2.975)); for (const a of [0, 2.1, 4.2]) H.k.push(cy(.008, .03, 5, s * .42 + Math.cos(a) * .05, 1.76, -2.975 + Math.sin(a) * .05));
    for (const y of [1.12, 1.52]) H.k.push(lat([[.139, y - .015], [.147, y - .015], [.147, y + .015], [.139, y + .015]], 20).translate(s * .42, 0, -2.975));
    H.d.push(sector([[.179, 1.0], [.185, 1.0], [.185, 1.70], [.179, 1.70], [.179, 1.0]], PI - 1.75, 3.5, 18).translate(s * .42, 0, -2.975), tf(rb(.05, .03, .14), s * .42, 1.45, -2.775), tf(rb(.05, .03, .14), s * .42, 1.15, -2.775));
    for (const y of [1.08, 1.62]) for (const a of [PI - 1.2, PI, PI + 1.2]) H.d.push(bolt(V(s * .42 + Math.sin(a) * .185, y, -2.975 + Math.cos(a) * .185), V(Math.sin(a), 0, Math.cos(a)), .009, .008));
    // driver / radio operator hatch: on the hull a bolted rim, a hinge and a dark opening; the lid with arms, periscope cover and handle is a separate part
    const hx = s * .90, hz = 1.62, HB = bag(), hat = [hx, 1.82, hz];
    H.a.push(lat([[.275, RY], [.305, RY], [.305, 1.802], [.298, 1.806], [.275, 1.806]], 32).translate(hx, 0, hz), ...boltRing([hx, 1.806, hz], UP, .29, 10, .009, .008, .3)); H.d.push(tf(rb(.07, .05, .26, .01), hx + s * .345, 1.815, hz)); H.k.push(rod([hx + s * .345, 1.845, hz - .14], [hx + s * .345, 1.845, hz + .14], .011, 8));
    Fp(H, INK, new THREE.CircleGeometry(.272, 28).rotateX(-PI / 2).translate(hx, ROOF + .002, hz));
    HB.d.push(lat([[.20, 1.80], [.268, 1.80], [.268, 1.822], [.254, 1.834, 1], [.12, 1.842, 1], [0, 1.844]], 32).translate(hx, 0, hz), tf(rb(.13, .016, .035, .005), hx + s * .285, 1.83, hz - .07), tf(rb(.13, .016, .035, .005), hx + s * .285, 1.83, hz + .07), tf(rb(.16, .046, .08, .01), hx, 1.862, hz + .11), cy(.02, .012, 8, hx, 1.848, hz - .02));
    HB.k.push(rod([hx - .06, 1.868, hz - .13], [hx + .06, 1.868, hz - .13], .008), rod([hx - .06, 1.838, hz - .13], [hx - .06, 1.868, hz - .13], .008), rod([hx + .06, 1.838, hz - .13], [hx + .06, 1.868, hz - .13], .008)); Fp(HB, INK, bx(.12, .014, .004, hx, 1.866, hz + .151));
    xp('hatch', hull, fin(HB, mt, 'hatch', { at: hat }), hat, { side, who: m ? 'radio' : 'driver' });
    // headlight on a bracket
    const lx = s * 1.34, lz = 1.985, ly = 1.94;
    H.d.push(tf(rb(.10, .016, .09, .005), lx, 1.798, lz)); H.k.push(cy(.016, .06, 8, lx, 1.83, lz), latZ([[0, -.085], [.05, -.078, 1], [.08, -.045, 1], [.088, 0, 1], [.088, .012]], 20).translate(lx, ly, lz));
    Fp(H, '#d9d6c4', latZ([[.088, .012], [.07, .024, 1], [.035, .032, 1], [0, .034]], 20).translate(lx, ly, lz)); H.k.push(latZ([[.088, -.002], [.095, -.002], [.095, .014], [.088, .014]], 20).translate(lx, ly, lz));
    // tow cable along the roof edge with clips
    const cy0 = ROOF + .017, xo = s * 1.44, xi = s * 1.24, zu = -.98;
    H.k.push(rod([xo, cy0, 1.70], [xo, cy0, zu], .016, 8), rod([xi, cy0, 1.05], [xi, cy0, zu], .016, 8),
      G.tube([[xo, cy0, zu + .02], [xo, cy0, zu], [xo - s * .012, cy0, zu - .05], [xo - s * .05, cy0, zu - .088], [s * 1.34, cy0, zu - .10], [xi + s * .05, cy0, zu - .088], [xi + s * .012, cy0, zu - .05], [xi, cy0, zu], [xi, cy0, zu + .02]], .016, 8),
      torus(.045, .015, xo, cy0, 1.795, PI / 2), torus(.045, .015, xi, cy0, 1.145, PI / 2), cyZ(.021, .07, 10, xo, cy0, 1.72), cyZ(.021, .07, 10, xi, cy0, 1.07));
    for (const z of [.80, -.05, -.82]) { H.d.push(tf(rb(.34, .018, .05, .005), s * 1.34, cy0 + .022, z)); for (const x of [1.185, 1.34, 1.495]) H.d.push(bx(.028, .036, .05, s * x, ROOF + .018, z), bolt(V(s * x, cy0 + .031, z), UP, .009, .008)); }
    H.d.push(tf(rb(.11, .018, .05, .005), xo, cy0 + .022, 1.42), bx(.028, .036, .05, xo - .042, ROOF + .018, 1.42), bx(.028, .036, .05, xo + .042, ROOF + .018, 1.42));
    snowAt(hull, lumps(.46, 2.2, 5, .055), s * 1.33, ROOF, .05);
    // thin cable in a loop on the front half of the wall
    H.k.push(rod([wx, 1.72, 1.90], [wx, 1.72, .20], .009, 6), rod([wx, 1.56, 1.72], [wx, 1.56, .20], .009, 6),
      G.tube([[wx, 1.72, .23], [wx, 1.72, .20], [wx, 1.709, .16], [wx, 1.68, .131], [wx, 1.64, .12], [wx, 1.60, .131], [wx, 1.571, .16], [wx, 1.56, .20], [wx, 1.56, .23]], .009, 6),
      torus(.028, .008, wx, 1.72, 1.93, 0, PI / 2, 0, 12), torus(.028, .008, wx, 1.56, 1.75, 0, PI / 2, 0, 12));
    for (const [y, z] of [[1.72, 1.62], [1.72, 1.10], [1.72, .55], [1.56, 1.45], [1.56, .95], [1.56, .45]]) H.d.push(bx(.014, .04, .028, s * (HW + .014), y, z));
    // rear half of the wall: cleaning rods on the right side, crowbar and hammer on the left
    if (m) { for (const [dx, y] of [[.03, 1.565], [.03, 1.607], [.068, 1.565], [.068, 1.607]]) { const x = -(HW + dx); Fp(H, WOOD, rod([x, y, -2.45], [x, y, -.62], .017, 8)); H.k.push(cyZ(.02, .05, 8, x, y, -2.45), cyZ(.02, .05, 8, x, y, -.62)); }
      for (const z of [-2.25, -1.53, -.82]) H.d.push(tf(rb(.105, .105, .04), -(HW + .047), 1.586, z), bolt(V(-(HW + .0995), 1.586, z), V(-1, 0, 0), .012, .01)); }
    else { H.k.push(rod([wx + .012, 1.62, -2.42], [wx + .012, 1.62, -.72], .013, 6), rod([wx + .012, 1.62, -.72], [wx + .03, 1.66, -.64], .013, 6), tf(rb(.07, .075, .15, .01), wx + .03, 1.50, -1.46)); Fp(H, WOOD, rod([wx + .014, 1.50, -2.30], [wx + .014, 1.50, -1.52], .016, 8));
      for (const z of [-2.15, -1.05]) H.d.push(tf(rb(.05, .07, .04), wx + .012, 1.62, z)); H.d.push(tf(rb(.05, .06, .04), wx + .014, 1.50, -1.95)); }
    // Balkenkreuz: plain straight cross, white outline, black centre
    Fp(H, '#e9e7df', bx(.003, .34, .125, s * (HW + .0012), 1.62, -.3), bx(.003, .125, .34, s * (HW + .0012), 1.62, -.3)); Fp(H, INK, bx(.005, .34, .055, s * (HW + .0015), 1.62, -.3), bx(.005, .055, .34, s * (HW + .0015), 1.62, -.3));
    // air filters on the rear plate (2 canisters per side), the hoses run to the engine deck (they belong to the deck)
    for (const [x, pts] of [[1.03, [[.95, 1.905, -2.72], [.70, 1.885, -2.60], [.56, 1.86, -2.50], [.52, 1.835, -2.44]]], [1.25, [[1.18, 1.915, -2.70], [.95, 1.90, -2.56], [.72, 1.885, -2.38], [.58, 1.86, -2.26], [.52, 1.835, -2.20]]]]) {
      H.d.push(onR(cy(.095, .30, 16), s * x, 1.64, .115), onR(cy(.06, .04, 12), s * x, 1.80, .098)); H.k.push(onR(cy(.05, .04, 10), s * x, 1.475, .132));
      Fp(DK, RUB, G.tube([[s * x, 1.80, -2.853], [s * x, 1.88, -2.83], ...pts.map(q => [s * q[0], q[1], q[2]])], .03, 8)); }
    H.d.push(onR(rb(.46, .05, .03), s * 1.14, 1.64, .02));
    // engine deck (part deck): grille panels and filler caps
    for (const gz of [-1.57, -2.33]) { const gx = s * 1.09;
      DK.d.push(tf(rb(.80, .034, .05), gx, 1.807, gz + .27), tf(rb(.80, .034, .05), gx, 1.807, gz - .27), tf(rb(.05, .034, .59), gx - .375, 1.807, gz), tf(rb(.05, .034, .59), gx + .375, 1.807, gz));
      Fp(DK, INK, bx(.70, .004, .49, gx, 1.794, gz)); for (let i = 0; i < 7; i++) DK.a.push(bx(.70, .005, .06, gx, 1.806, gz - .21 + i * .07, .6));
      for (let i = 0; i < 11; i++) DK.d.push(bx(.70, .007, .007, gx, 1.824, gz - .225 + i * .045)); for (let i = 0; i < 15; i++) DK.d.push(bx(.007, .007, .49, gx - .315 + i * .045, 1.8245, gz));
      for (const [dx, dz] of [[-.375, -.27], [.375, -.27], [-.375, .27], [.375, .27], [0, -.27], [0, .27]]) DK.d.push(bolt(V(gx + dx, 1.824, gz + dz), UP, .011, .009)); }
    DK.d.push(lat([[0, 1.79], [.075, 1.79], [.075, 1.81], [.06, 1.822, 1], [0, 1.826]], 18).translate(s * .93, 0, -1.95), lat([[0, 1.79], [.055, 1.79], [.055, 1.808], [.045, 1.818, 1], [0, 1.821]], 16).translate(s * 1.27, 0, -1.95)); DK.k.push(rod([s * .93 - .05, 1.833, -1.95], [s * .93 + .05, 1.833, -1.95], .008));
  }
  // front plate: driver's visor (left), ball mount of the hull machine gun (right), plate tenons at the edges
  H.d.push(onF(G.rbox(.46, .21, .06, .014), .60, 1.565, .022), onF(rb(.34, .10, .05, .012), .60, 1.565, .062), onF(rb(.30, .045, .05, .01), .60, 1.70, .02)); Fp(H, INK, onF(bx(.25, .022, .006), .60, 1.565, .089)); H.k.push(onF(cyZ(.02, .014, 12, 0, 0, 0), .54, 1.70, .046), onF(cyZ(.02, .014, 12, 0, 0, 0), .66, 1.70, .046));
  for (const [dx, dy] of [[-.2, -.08], [.2, -.08], [-.2, .08], [.2, .08]]) H.d.push(bolt(V(.60 + dx, 1.565 + dy, zf(1.565 + dy) + .05), nF, .014, .012));
  H.d.push(tf(lat([[0, 0], [.215, 0], [.215, .022], [.19, .03], [.19, .045, 1], [.165, .085, 1], [.11, .125, 1], [.04, .145, 1], [0, .147]], 28), -.72, 1.55, zf(1.55) - .003, PI / 2 - .167), ...boltRing([-.72, 1.55, zf(1.55) + .019], nF, .2, 8, .012, .011));
  H.k.push(rod([-.72, 1.572, zf(1.55) + .12], [-.72, 1.612, zf(1.55) + .36], .017), rod([-.72, 1.568, zf(1.55) + .10], [-.72, 1.588, zf(1.55) + .22], .026, 10));
  for (const s of [1, -1]) for (const y of [1.44, 1.66]) { const fp = (x, yy) => [s * x, yy, zf(yy) + .004]; H.a.push(onF(bx(.08, .10, .006), s * 1.525, y, .002), rod(fp(1.483, y + .052), fp(1.565, y + .052), .006, 5), rod(fp(1.483, y - .052), fp(1.565, y - .052), .006, 5), rod(fp(1.483, y - .052), fp(1.483, y + .052), .006, 5)); }
  // 3 spare track links on the front plate between the ball mount and the visor (held by two bolted strips); antenna at the rear right of the roof
  for (const y of [1.42, 1.55, 1.68]) H.k.push(tf(G.merge(linkDk()), -.07, y, zf(y) + .056, 1.403));
  H.d.push(onF(rb(.80, .03, .035), -.07, 1.762, .02), onF(rb(.80, .03, .035), -.07, 1.338, .02)); for (const x of [-.43, .29]) for (const y of [1.762, 1.338]) H.d.push(bolt(V(x, y, zf(y) + .038), nF, .012, .01));
  Fp(H, RUB, lat([[0, ROOF], [.045, ROOF], [.028, ROOF + .10], [0, ROOF + .10]], 10).translate(-1.50, 0, -1.155)); H.d.push(cy(.06, .012, 10, -1.50, ROOF + .006, -1.155)); H.k.push(rod([-1.50, ROOF + .10, -1.155], [-1.53, ROOF + 1.95, -1.21], .006, 5));
  // glacis: shovel and axe with wooden handles, bolt rows
  const yg = z => 1.375 - (z - 2.24) * .2092, onG = (g, x, z, d = 0) => tf(g, x, yg(z) + d * .9788, z + d * .2047, .2062), nG = V(0, .9788, .2047).normalize();
  Fp(H, WOOD, onG(cyX(.017, .85, 8, 0, 0, 0), -.12, 2.62, .03), onG(cyX(.016, .60, 8, 0, 0, 0), -.50, 2.40, .028)); H.k.push(onG(rb(.22, .012, .26, .005), .42, 2.62, .012), onG(cyX(.022, .10, 8, 0, 0, 0), .29, 2.62, .03), onG(rb(.045, .035, .17, .006), -.21, 2.42, .019));
  H.b.push(onG(rb(.04, .06, .07), -.35, 2.62, .03), onG(rb(.04, .06, .07), .10, 2.62, .03), onG(rb(.04, .055, .065), -.62, 2.40, .0275), ...boltRow([-.82, yg(2.93), 2.93], [.82, yg(2.93), 2.93], 9, nG), ...boltRow([-.82, yg(2.31), 2.31], [.82, yg(2.31), 2.31], 9, nG));
  // roof: bolts by the seams, a vent between the hatches; snow on the front roof
  for (const z of [2.055, 1.225]) H.d.push(...boltRow([-1.48, ROOF, z], [1.48, ROOF, z], 15, UP)); for (const z of [-1.235, -2.645]) DK.d.push(...boltRow([-1.48, ROOF, z], [1.48, ROOF, z], 15, UP));
  H.d.push(lat([[.09, RY], [.09, 1.815], [.15, 1.815], [.15, 1.828], [.12, 1.85, 1], [.05, 1.862, 1], [0, 1.864]], 24).translate(0, 0, 1.72), ...boltRing([0, ROOF, 1.72], UP, .185, 6, .01, .008));
  snowAt(hull, lumps(2.95, .82, 8, .07), 0, ROOF, 1.64);
  FE.push(rod([-HW, ROOF + .004, 2.14], [HW, ROOF + .004, 2.14], ER, 5), rod([-HW, ROOF + .004, -2.70], [HW, ROOF + .004, -2.70], ER, 5), rod([-.95, 1.218, 3.006], [.95, 1.218, 3.006], ER, 5), rod([-1.57, 1.292, zf(1.29)], [1.57, 1.292, zf(1.29)], ER * .8, 5), rod([-.95, 1.377, 2.245], [.95, 1.377, 2.245], ER * .8, 5));
  // engine deck: middle hatch with a rib, 2 vent mushrooms, handles, hinges and bolts
  DK.d.push(tf(G.rbox(1.16, .032, 1.30, .012, 1), 0, 1.806, -1.95), tf(rb(1.10, .012, .04, .004), 0, 1.827, -1.95), ...boltRow([-.54, 1.822, -1.335], [.54, 1.822, -1.335], 7, UP), ...boltRow([-.54, 1.822, -2.565], [.54, 1.822, -2.565], 7, UP), ...boltRow([.545, 1.822, -1.50], [.545, 1.822, -2.40], 6, UP));
  for (const z of [-1.60, -2.30]) DK.d.push(lat([[.10, 1.82], [.10, 1.85], [.185, 1.85], [.185, 1.866], [.15, 1.896, 1], [.06, 1.911, 1], [0, 1.913]], 28).translate(0, 0, z));
  for (const x of [-.40, .40]) for (const z of [-1.40, -2.50]) { DK.k.push(rod([x - .07, 1.85, z], [x + .07, 1.85, z], .009)); for (const dx of [-.07, .07]) DK.k.push(cy(.009, .03, 6, x + dx, 1.836, z)); }
  for (const z of [-1.55, -2.35]) DK.d.push(tf(rb(.10, .04, .14, .01), -.60, 1.812, z));
  const deck = xp('deck', hull, fin(DK, mt, 'deck', { at: deckAt }), deckAt); snowAt(deck, lumps(2.95, 1.38, 10, .07), 0, 0, 0);
  // rear plate: jack (lower left), wooden block (lower right), tail light, starter cover, bolt row
  H.k.push(onR(cyX(.065, .36, 16, 0, 0, 0), 1.02, 1.365, .085), onR(cyX(.085, .03, 16, 0, 0, 0), .835, 1.365, .085), onR(bx(.035, .185, .125), -1.15, 1.375, .058), onR(bx(.035, .185, .125), -.89, 1.375, .058)); H.s.push(onR(cyX(.035, .10, 12, 0, 0, 0), 1.25, 1.365, .085), onR(cyX(.05, .02, 12, 0, 0, 0), 1.305, 1.365, .085));
  H.d.push(onR(rb(.04, .15, .12), .92, 1.365, .045), onR(rb(.04, .15, .12), 1.14, 1.365, .045), onR(rb(.10, .07, .05), 1.40, 1.42, .02), ...boltRow([-1.45, 1.755, zr(1.755)], [1.45, 1.755, zr(1.755)], 15, nR));
  Fp(H, WOOD, onR(rb(.44, .17, .11, .01), -1.02, 1.375, .054)); Fp(H, '#8e1a14', onR(cyZ(.022, .012, 10, 0, 0, 0), 1.40, 1.42, .048));
  const nT = V(0, -.0995, -.995).normalize(); H.b.push(aim(cy(.14, .03, 24), V(0, 1.03, -2.681), nT), ...boltRing([0, 1.0285, -2.696], nT, .115, 6, .012, .011)); H.k.push(rod([-.05, 1.027, -2.708], [.05, 1.027, -2.708], .009));
  hull.add(...fin(H, mt, 'hullBody').children);

  // engine and gearbox (parts engine, gearbox)
  const engAt = [0, 1.185, -1.885], gbAt = [0, .96, .50], eng = fin(engineBag(), mt, 'engine'), gb = fin(gearboxBag(), mt, 'gearbox'); eng.position.set(...engAt); gb.position.set(...gbAt); xp('engine', hull, eng, engAt); xp('gearbox', hull, gb, gbAt);

  // ── TURRET ──
  const T = bag(), CZ = TR * Math.sin(TA), yTop = z => z <= CZ ? TYT : TYT - (z - CZ) / (TFZ - CZ) * (TYT - TYF);
  const N = 60, o = [[TFX, TFZ, Math.cos(TA), Math.sin(TA)]];
  for (let i = 0; i <= N; i++) { const a = TA - i / N * (PI + 2 * TA); o.push([TR * Math.cos(a), TR * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  o.push([-TFX, TFZ, -Math.cos(TA), Math.sin(TA)]);
  const pos = [], nor = [], tri = (a, b, c, n) => { pos.push(...a, ...b, ...c); nor.push(...(n[0].length ? n.flat() : [...n, ...n, ...n])); };
  const K = (TR - .03) / TR, lp = [], ln = [], rf = p => [p[0] * K, yTop(p[1] * K) + .004, p[1] * K], triL = (a, b, c, n) => { lp.push(...a, ...b, ...c); ln.push(...n, ...n, ...n); };
  for (let i = 0; i < o.length - 1; i++) { const p = o[i], q = o[i + 1], bp = [p[0], TYB, p[1]], bq = [q[0], TYB, q[1]], tp = [p[0], yTop(p[1]), p[1]], tq = [q[0], yTop(q[1]), q[1]], np = [p[2], 0, p[3]], nq = [q[2], 0, q[3]];
    tri(bp, bq, tp, [np, nq, np]); tri(bq, tq, tp, [nq, nq, np]);
    if (i > 0 && i < o.length - 2) { tri([0, TYT, 0], tp, tq, [0, 1, 0]); triL([0, TYT + .004, 0], rf(p), rf(q), [0, 1, 0]); }
    tri([0, TYB, .3], bq, bp, [0, -1, 0]); }
  const TL = o[o.length - 2], TRt = o[1], FL = o[o.length - 1], FR = o[0], sl = Math.atan2(TYT - TYF, TFZ - CZ), nf = [0, Math.cos(sl), Math.sin(sl)];
  tri([0, TYT, 0], [TL[0], TYT, TL[1]], [TRt[0], TYT, TRt[1]], [0, 1, 0]); tri([TL[0], TYT, TL[1]], [FL[0], TYF, FL[1]], [FR[0], TYF, FR[1]], nf); tri([TL[0], TYT, TL[1]], [FR[0], TYF, FR[1]], [TRt[0], TYT, TRt[1]], nf);
  tri([0, TYB, .3], [FR[0], TYB, FR[1]], [FL[0], TYB, FL[1]], [0, -1, 0]);
  triL([0, TYT + .004, 0], rf(TL), rf(TRt), [0, 1, 0]); triL(rf(TL), rf(FL), rf(FR), nf); triL(rf(TL), rf(FR), rf(TRt), nf);
  T.a.push(raw(pos, nor)); T.l.push(raw(lp, ln));
  for (let i = 0; i < o.length - 1; i += 2) { const q = o[Math.min(i + 2, o.length - 1)], a = [o[i][0], yTop(o[i][1]), o[i][1]], b = [q[0], yTop(q[1]), q[1]]; T.a.push(rod(a, b, .011, 5)); FT.push(rod(a, b, ER, 5)); }
  T.a.push(rod([TRt[0], TYT + .002, CZ], [TL[0], TYT + .002, CZ], .010), rod([FR[0], TYF + .004, TFZ - .03], [FL[0], TYF + .004, TFZ - .03], .010)); for (const s of [1, -1]) T.a.push(rod([s * (TFX + .012), TYB + .02, TFZ - .032], [s * (TFX + .012), TYF, TFZ - .032], .011));
  FT.push(rod([FR[0], TYF + .006, TFZ + .04], [FL[0], TYF + .006, TFZ + .04], ER, 5)); for (const s of [1, -1]) FT.push(rod([s * (TFX + .02), TYB, TFZ + .06], [s * (TFX + .02), TYF, TFZ + .06], ER * .8, 5));
  const wallPt = (a, y, d = 0) => V((TR + d) * Math.cos(a), y, (TR + d) * Math.sin(a)), wallN = a => V(Math.cos(a), 0, Math.sin(a));
  const sideN = s => V(s * Math.cos(TA), 0, Math.sin(TA)), sidePt = (s, t, y, d = 0) => V(s * (TFX + (TR * Math.cos(TA) - TFX) * t), y, TFZ + (CZ - TFZ) * t).addScaledVector(sideN(s), d);
  const onWall = (g, a, y, d) => g.rotateZ(-PI / 2).translate(TR - d, y, 0).rotateY(-a);
  // collar with bolts, basket, front plate with interlocking tenons
  T.a.push(lat([[1.0, 0], [1.04, 0], [1.04, .09], [1.0, .09], [1.0, 0]], 64), tf(G.rbox(1.64, .62, .10, .012), 0, .40, TFZ + .02)); T.d.push(lat([[0, -.31], [.82, -.31], [.84, -.29], [.84, .088]], 56), lat([[.84, -.30], [.85, -.30], [.85, -.265], [.84, -.265]], 56));
  for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * PI * 2; T.d.push(bolt(V(Math.cos(a) * 1.04, .045, Math.sin(a) * 1.04), wallN(a), .012, .01)); }
  for (const s of [1, -1]) for (const y of [.27, .53]) T.a.push(aim(bx(.09, .008, .10), sidePt(s, .075, y, .001), sideN(s)));
  // stowage bin at the rear with a lid, ribs, clasps and hinges
  const binP = (r, w, d0, d1) => { const b = []; for (let i = 0; i <= 14; i++) { const x = -w + i / 14 * 2 * w; b.push([x, -Math.sqrt(r * r - x * x)]); } b.push([w, d0], [w - .06, d1], [-w + .06, d1], [-w, d0]); return b; };
  T.d.push(prismY(binP(1.07, .66, -1.57, -1.63), .16, .735, .016), prismY(binP(1.068, .672, -1.58, -1.642), .735, .785, .012)); for (const x of [-.30, 0, .30]) T.d.push(tf(rb(.04, .50, .02, .006), x, .44, -1.634));
  for (const x of [-.42, .42]) T.k.push(tf(rb(.05, .09, .014, .004), x, .715, -1.642), bolt(V(x, .735, -1.649), V(0, 0, -1), .008, .008), bolt(V(x, .69, -1.649), V(0, 0, -1), .008, .008)); for (const x of [-.5, 0, .5]) T.k.push(cyX(.014, .10, 8, x, .788, -1.10));
  FT.push(rod([-.61, .787, -1.642], [.61, .787, -1.642], ER, 5)); snowAt(turret, lumps(1.26, .50, 4, .05), 0, .785, -1.34);
  // loader's hatch: frame and dark opening on the turret, the lid with hinges and handle is a separate part; vent
  T.a.push(tf(rb(.52, .014, .46, .006), -.42, .816, -.25), ...boltRow([-.63, .823, -.045], [-.21, .823, -.045], 4, UP, .009, .008)); T.d.push(tf(rb(.07, .035, .06), -.56, .83, -.475), tf(rb(.07, .035, .06), -.28, .83, -.475));
  const LB = bag(), lat_ = [-.42, .826, -.25]; LB.d.push(tf(rb(.46, .03, .40, .01), -.42, .826, -.25), cy(.02, .012, 8, -.42, .847, -.27)); LB.k.push(rod([-.49, .862, -.10], [-.35, .862, -.10], .009), rod([-.49, .84, -.10], [-.49, .862, -.10], .009), rod([-.35, .84, -.10], [-.35, .862, -.10], .009));
  xp('hatch', turret, fin(LB, mt, 'hatch', { uv: uvTur, at: lat_ }), lat_, { who: 'loader' });
  T.d.push(lat([[.13, .805], [.13, .83], [.11, .855, 1], [.04, .868, 1], [0, .87]], 24).translate(-.30, 0, -.72), lat([[.13, .805], [.165, .805], [.165, .818], [.13, .82]], 24).translate(-.30, 0, -.72), ...boltRing([-.30, .818, -.72], UP, .148, 6, .009, .008));
  // on the wall: 2 pistol ports, escape hatch at the rear right, 2 lifting pins, smoke dischargers
  for (const a of [-.62, -PI + .13]) T.d.push(onWall(lat([[0, 0], [.115, 0], [.115, .014], [.088, .016], [.088, .03], [.06, .058, 1], [.03, .068, 1], [0, .07]], 20), a, .46, .01), ...boltRing(wallPt(a, .46, .004).toArray(), wallN(a), .101, 6, .009, .008));
  const ea = -PI + .62;
  T.d.push(onWall(lat([[0, 0], [.25, 0], [.25, .065], [.235, .082], [0, .082]], 36), ea, .44, .032), onWall(G.rbox(.05, .05, .16, .01).translate(0, .025, 0), ea, .16, .02), ...boltRing(wallPt(ea, .44, .05).toArray(), wallN(ea), .205, 8, .014, .012)); T.k.push(onWall(rod([-.08, .095, 0], [.08, .095, 0], .010), ea, .44, .032));
  for (const a of [.10, PI - .10]) T.d.push(aim(cy(.032, .07, 12), wallPt(a, .66, .03), wallN(a)), aim(cy(.048, .016, 12), wallPt(a, .66, .07), wallN(a)));
  for (const s of [1, -1]) { T.d.push(aim(rb(.16, .03, .30), sidePt(s, .45, .60, .012), sideN(s)));
    for (let j = 0; j < 3; j++) { const az = (22 + j * 20) * PI / 180, el = 38 * PI / 180, d = V(s * Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), b = sidePt(s, .33 + j * .12, .60 + (1 - j) * .035, .07);
      T.k.push(rod(b, b.clone().addScaledVector(d, .25), .046, 12), rod(b.clone().addScaledVector(d, .222), b.clone().addScaledVector(d, .256), .052, 12)); } }
  const eye = (x, z, ry, r = .042) => [lat([[0, .805], [.045, .805], [.045, .825], [.03, .835], [0, .835]], 12).translate(x, 0, z), tf(new THREE.TorusGeometry(r, .012, 6, 16), 0, 0, 0, 0, ry).translate(x, .835 + r - .008, z)];
  T.k.push(...eye(.72, .10, .6), ...eye(-.72, .10, -.6), ...eye(-.05, -.94, PI / 2));
  // white number on both turret sides: stencil digits of 7 segments that follow the wall (read toward the rear on the left side, toward the front on the right)
  if (num != null) { const ds = String(num).slice(0, 3), SEG = { a: [0, 1, .865, 1], d: [0, 1, 0, .135], g: [0, 1, .4325, .5675], f: [0, .24, .5, 1], b: [.76, 1, .5, 1], e: [0, .24, 0, .5], c: [.76, 1, 0, .5] }, DG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abfgcd'];
    const gp = .05, w = Math.min(.19, (.47 - (ds.length - 1) * gp) / ds.length), Wd = ds.length * w + (ds.length - 1) * gp, hh = .34, y0 = .27, z0 = .265 - Wd / 2, wallX = z => z <= CZ ? Math.sqrt(TR * TR - z * z) : TR * Math.cos(TA) - (z - CZ) / (TFZ - CZ) * (TR * Math.cos(TA) - TFX), ps = [];
    for (const s of [1, -1]) [...ds].forEach((ch, j) => { const zd = s < 0 ? z0 + j * (w + gp) : z0 + Wd - j * (w + gp), P = (u, v) => { const z = zd - s * u * w; return [s * (wallX(z) + .004), y0 + v * hh, z]; };
      for (const k of DG[+ch] || '') { const [u0, u1, v0, v1] = SEG[k]; for (let q = 0; q < 2; q++) { const ua = u0 + (u1 - u0) * q / 2, ub = u0 + (u1 - u0) * (q + 1) / 2, A = P(ua, v0), B = P(ub, v0), C = P(ub, v1), D = P(ua, v1); ps.push(...A, ...B, ...C, ...A, ...C, ...D); } } });
    if (ps.length) Fp(T, '#e9e7df', raw(ps)); }
  // dark openings under the cupola and the loader's hatch; snow on the turret roof
  Fp(T, INK, new THREE.CircleGeometry(.325, 32).rotateX(-PI / 2).translate(.38, .835, -.46), bx(.44, .002, .38, -.42, .818, -.25));
  turret.add(...fin(T, mt, 'turretBody', { uv: uvTur }).children);
  snowAt(turret, G.merge([lat([[0, 0], [1.0, 0], [.93, .04, 1], [.7, .058, 1], [0, .06]], 28), pillow(1.5, .055, .9).translate(0, 0, .55).rotateX(.133)]), 0, TYT, 0);
  // commander's cupola (part cupola): cast drum with 5 vision blocks and a bolt ring, lid open to the rear (a character can stand in the opening)
  const cx = .38, cz = -.46, CB = bag(), cuAt = [cx, .805, cz];
  CB.d.push(lat([[.455, .805], [.455, .835], [.435, .845], [.43, .85], [.43, 1.05], [.42, 1.075], [.33, 1.08], [.325, 1.08], [.325, .84]], 48).translate(cx, 0, cz), tf(rb(.13, .024, .08, .006), cx, 1.093, cz - .335), ...boltRing([cx, 1.078, cz], UP, .375, 10, .011, .009));
  CB.d.push(tf(lat([[0, -.015], [.31, -.015], [.31, .008], [.295, .015, 1], [0, .017]], 36), cx, 1.40, cz - .405, -1.75)); CB.k.push(rod([cx - .06, 1.106, cz - .37], [cx + .06, 1.106, cz - .37], .008), tf(rod([-.07, .035, .08], [.07, .035, .08], .009), cx, 1.40, cz - .405, -1.75));
  for (let i = 0; i < 5; i++) { const a = PI / 2 + i / 5 * PI * 2, c = Math.cos(a), s = Math.sin(a); CB.d.push(tf(rb(.04, .07, .21, .01), cx + c * .437, .985, cz + s * .437, 0, -a, 0)); CB.k.push(bx(.006, .018, .15, cx + c * .459, .985, cz + s * .459, 0, -a, 0)); }
  const cup = xp('cupola', turret, fin(CB, mt, 'cupola', { uv: uvTur, at: cuAt }), cuAt);
  snowAt(cup, lat([[.335, 0], [.43, 0], [.425, .025, 1], [.39, .04, 1], [.345, .03, 1], [.335, 0]], 28), 0, 1.078 - .805, 0);
  { const m = new THREE.Mesh(new THREE.TorusGeometry(.432, ER, 5, 32).rotateX(PI / 2), mt.edge); m.position.y = 1.078 - .805; m.visible = false; m.castShadow = false; m.name = 'frostEdge'; cup.add(m); FT.cup = m; }

  // ── GUN: mantlet (fixed) + barrel (gun.userData.tube, moved by recoil): sand paint, 12 hand-painted kill rings ──
  const gun = new THREE.Group(), tube = new THREE.Group(), GB = bag(); gun.name = 'tigerGun'; tube.name = 'tigerTube'; gun.userData.tube = tube; turret.add(gun);
  GB.d.push(tf(G.rbox(1.46, .52, .13, .03), 0, GY, 1.225), tf(G.rbox(.66, .50, .06, .025), 0, GY, 1.305), latZ([[.245, 1.27], [.245, 1.30], [.225, 1.44, 1], [.225, 1.455], [.19, 1.455]], 40).translate(0, GY, 0), latZ([[.236, 1.325], [.27, 1.325], [.27, 1.352], [.264, 1.358], [.236, 1.358]], 40).translate(0, GY, 0),
    ...boltRing([0, GY, 1.358], V(0, 0, 1), .255, 8, .011, .011, PI / 8)); for (const x of [-.66, .66]) for (const dy of [-.17, 0, .17]) GB.d.push(bolt(V(x, GY + dy, 1.29), V(0, 0, 1), .018, .014));
  for (const [x, y, r] of [[.36, GY + .08, .022], [.45, GY + .08, .022], [-.40, GY + .02, .026]]) GB.k.push(cyZ(r, .012, 14, x, y, 1.292), torus(r + .006, .005, x, y, 1.293, 0, 0, 0, 14));
  gun.add(...fin(GB, mt, 'mantlet', { uv: uvTur }).children, tube); snowAt(gun, pillow(1.40, .05, .15), 0, GY + .26, 1.225); FT.push(rod([-.72, GY + .262, 1.29], [.72, GY + .262, 1.29], ER, 5));
  const brlG = [latZ([[.196, 1.42], [.196, 1.60], [.188, 1.613], [.166, 1.615], [.162, 1.625], [.162, 2.29], [.156, 2.30], [.117, 2.303], [.113, 2.31], [.113, 3.10], [.108, 3.11], [.081, 3.115], [.077, 3.125], [.077, 4.60]], 48).translate(0, GY, 0), brakeGeo().rotateX(PI / 2).translate(0, GY, 0)];
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, d = V(Math.cos(a), Math.sin(a), 0); brlG.push(bolt(V(d.x * .089, GY + d.y * .089, 4.652), d, .007, .006)); }
  const brl = G.mesh(G.boxUV(G.merge(brlG)), mt.brl), bore = new THREE.Mesh(new THREE.CircleGeometry(.052, 20), mt.black); bore.position.set(0, GY, 4.70); brl.name = 'barrel'; tube.add(brl, bore);
  const bR = z => z < 2.30 ? .162 : z < 3.11 ? .113 : .077, Z0 = 1.75, Z1 = MUZ - .55, RSEG = 36, rings = [];
  for (let i = 0; i < 12; i++) { let z = Z0 + (Z1 - Z0) * (i + .5) / 12; if (i === 5) z = 3.058; const r = bR(z) + .0025, ps = [], ns = [], w0 = R() * 6, w1 = R() * 6, tl = (R() - .5) * .012;
    const e = (a, sgn) => z + sgn * (.034 + Math.sin(a * 3 + (sgn > 0 ? w0 : w1)) * .004 + Math.sin(a * 7 + w1) * .002) + Math.cos(a) * tl;
    for (let j = 0; j < RSEG; j++) { const a0 = j / RSEG * PI * 2 + 1.2, a1 = (j + 1) / RSEG * PI * 2 + 1.2, P = (a, sgn) => [Math.cos(a) * r, GY + Math.sin(a) * r, e(a, sgn)], Nn = a => [Math.cos(a), Math.sin(a), 0];
      ps.push(...P(a0, -1), ...P(a1, -1), ...P(a0, 1), ...P(a1, -1), ...P(a1, 1), ...P(a0, 1)); ns.push(...Nn(a0), ...Nn(a1), ...Nn(a0), ...Nn(a1), ...Nn(a1), ...Nn(a0)); }
    const rm = new THREE.Mesh(raw(ps, ns), mt.ringM); rm.visible = false; rm.castShadow = false; rm.receiveShadow = true; rm.name = 'ring' + i; tube.add(rm); rings.push(rm); }
  for (const [z0, z1] of [[1.64, 2.28], [2.32, 3.09], [3.13, 4.58]]) snowAt(tube, pillow(bR((z0 + z1) / 2) * 1.5, .035, z1 - z0), 0, GY + bR((z0 + z1) / 2) - .012, (z0 + z1) / 2);

  // frosted edges (white strips on the main hull and turret edges): visible only with frost > 0
  const fe = G.mesh(G.merge(FE), mt.edge), ft = G.mesh(G.merge(FT), mt.edge), frostM = [fe, ft, FT.cup]; hull.add(fe); turret.add(ft); for (const m of frostM) { m.castShadow = false; m.visible = false; m.name = 'frostEdge'; }

  // ── WHEELS: 48 separate wheels in 6 planes (even axles in rows 0, 2, 4; odd axles in 1, 3, 5) ──
  const wheels = [], wg = wheelGeo(), wm = [mt.w, mt.rbm, mt.g], ROWX = r => 1.62 - r * .1;
  for (let side = 0; side < 2; side++) for (let axle = 0; axle < 8; axle++) for (let k = 0; k < 3; k++) { const row = k * 2 + (axle % 2), s = side ? -1 : 1, at = [s * ROWX(row), AXY, AXZ[axle]];
    const pivot = new THREE.Group(), w = new THREE.Mesh(wg, wm); w.rotation.z = -s * PI / 2; w.castShadow = w.receiveShadow = true; pivot.add(w); pivot.position.set(...at); pivot.name = 'wheel'; group.add(pivot);
    wheels.push({ obj: pivot, mesh: w, side, axle, row, layer: row >> 1, at }); }
  const crackWheel = 24 + 3 * 3 + 2, crack = new THREE.Mesh(crackGeo(), mt.glow); crack.visible = false; crack.name = 'crack'; wheels[crackWheel].mesh.add(crack);

  // ── TRACKS: separate links along the path, the top run sags ──
  const path = trackPath(), NL = Math.round(path.len / .13), pitch = path.len / NL, lg = linkGeo(), TX = 1.37, mx = new THREE.Matrix4(), qx = new THREE.Quaternion(), XA = V(1, 0, 0), vp = V(0, 0, 0), ONE = V(1, 1, 1);
  const tracks = [1, -1].map(s => { const t = new THREE.Group(), im = new THREE.InstancedMesh(lg, [mt.tk, mt.tw], NL); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.name = 'links'; t.name = 'track'; t.add(im); group.add(t); t.userData = { im, x: s * TX }; return t; });
  const layTracks = roll => { for (const t of tracks) { const { im, x } = t.userData; for (let i = 0; i < NL; i++) { let k = Math.floor(((i * pitch + roll) % path.len + path.len) % path.len / path.len * path.n) % path.n; im.setMatrixAt(i, mx.compose(vp.set(x, path.y[k], path.z[k]), qx.setFromAxisAngle(XA, path.an[k]), ONE)); } im.instanceMatrix.needsUpdate = true; } };

  // thin snow on the tracks (edge of the bottom run outside the wheels, front and rear slanted runs) and on top of the wheels of the two outer planes
  tracks.forEach((t, i) => { const s = i ? -1 : 1; snowAt(t, pillow(.06, .02, 3.6), s * 1.70, .10, .14); snowAt(t, pillow(.70, .025, .66), s * TX, .2456, 2.388, new THREE.Quaternion().setFromAxisAngle(XA, -.3747)); snowAt(t, pillow(.70, .025, .60), s * TX, .2126, -2.1032, new THREE.Quaternion().setFromAxisAngle(XA, .2948)); });
  const crg = sector([[.398, -.042], [.416, -.036], [.416, .036], [.398, .042], [.398, -.042]], -.75, 1.5, 10).rotateX(-PI / 2).rotateY(PI / 2), snowW = [];
  for (const w of wheels) if (w.row < 2) { const m = new THREE.Mesh(crg, mt.snow); m.visible = false; m.castShadow = false; m.name = 'snow'; w.obj.add(m); snowW.push(m); }

  // ── CLOUD OF SMALL PARTS: 6 kinds × 40, hidden in the solid part of the hull when assembled ──
  const sg = smallGeos(), smm = [mt.s, mt.s, mt.k, mt.s, mt.br, mt.s], sMesh = new THREE.Group(), meshes = [], home = [], kind = [], eu = new THREE.Euler(); sMesh.name = 'tigerSmall'; group.add(sMesh);
  sg.forEach((g, k) => { const im = new THREE.InstancedMesh(g, smm[k], 40); im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
    for (let i = 0; i < 40; i++) { const h = [(R() - .5) * 1.6, .72 + R() * .5, 1.15 + R() * .9]; home.push(h); kind.push(k); im.setMatrixAt(i, mx.compose(vp.set(...h), qx.setFromEuler(eu.set(R() * 6.28, R() * 6.28, R() * 6.28)), ONE)); }
    sMesh.add(im); meshes.push(im); });
  sMesh.count = 240; sMesh.setMatrixAt = (i, m) => meshes[Math.floor(i / 40)].setMatrixAt(i % 40, m); sMesh.getMatrixAt = (i, m) => meshes[Math.floor(i / 40)].getMatrixAt(i % 40, m);
  sMesh.instanceMatrix = { set needsUpdate(v) { for (const m of meshes) m.instanceMatrix.needsUpdate = v; }, get needsUpdate() { return false; } };

  // ── MUD (clods on the guards, lower walls, nose and tail) and ICICLES (barrel, guard edges): InstancedMesh, size from the parameter ──
  const clods = [], addC = (p0, u, v, n, cnt, b0 = 0) => { for (let i = 0; i < cnt; i++) { const a = R(), b = b0 + R() * (1 - b0); clods.push({ p: p0.clone().addScaledVector(u, a).addScaledVector(v, b), q: new THREE.Quaternion().setFromUnitVectors(UP, n), r: .035 + R() * .07, t: R() * .7 }); } };
  for (const s of [1, -1]) { const A = V(s * 1.575, 1.50, 2.262), B = V(s * FW, 1.29, 2.262), D = V(s * 1.575, 1.30, -2.70), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize().multiplyScalar(s);
    addC(A, D.clone().sub(A), B.clone().sub(A), n, 34, .45); addC(V(s * .965, 1.385, 2.262), V(0, -.17, .868), V(s * .885, 0, 0), V(0, .981, .192), 8); addC(V(s * .965, 1.28, -2.70), V(0, -.26, -.40), V(s * .885, 0, 0), V(0, .838, -.545), 8);
    addC(V(s * (HW + .004), PAN + .02, -2.5), V(0, 0, 4.5), V(0, .16, 0), V(s, 0, 0), 18); }
  addC(V(-.9, .95, 3.144), V(1.8, 0, 0), V(0, .25, -.114), V(0, .415, .91).normalize(), 12); addC(V(-.9, .70, -2.64), V(1.8, 0, 0), V(0, .6, -.06), V(0, -.1, -.995).normalize(), 10);
  const clodM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), mt.mud, clods.length); clodM.castShadow = false; clodM.receiveShadow = true; clodM.frustumCulled = false; clodM.visible = false; clodM.name = 'mud'; hull.add(clodM);
  const iceG = new THREE.ConeGeometry(1, 1, 6).rotateX(PI).translate(0, -.5, 0), icB = [], icH = [];
  for (let i = 0; i < 16; i++) { const z = 1.75 + (i + R() * .6) * .17; icB.push({ p: V((R() - .5) * .03, GY - bR(z) + .004, z), l: .07 + R() * .16, t: R() * .5 }); }
  for (const s of [1, -1]) { for (let i = 0; i < 20; i++) { const t = (i + R() * .7) / 20; icH.push({ p: V(s * FW, 1.29 - .2 * t - .008, 2.262 - 4.962 * t), l: .07 + R() * .18, t: R() * .5 }); } for (let i = 0; i < 6; i++) icH.push({ p: V(s * (1.0 + (i + R() * .6) * .14), 1.148, 3.14), l: .06 + R() * .12, t: R() * .5 }); }
  const mkIce = (par, list) => { const im = new THREE.InstancedMesh(iceG, mt.ice, list.length); im.castShadow = false; im.frustumCulled = false; im.visible = false; im.name = 'icicles'; par.add(im); return im; }, iceB = mkIce(tube, icB), iceH = mkIce(hull, icH);
  // until set() sizes them, clods and icicles sit collapsed at their own spots (zero scale), so bounding boxes of the tank stay tight
  { const Z = V(0, 0, 0), q0 = new THREE.Quaternion(); clods.forEach((c, i) => clodM.setMatrixAt(i, mx.compose(c.p, c.q, Z))); for (const [im, list] of [[iceB, icB], [iceH, icH]]) list.forEach((c, i) => im.setMatrixAt(i, mx.compose(c.p, q0, Z))); }

  // ── STATE: pure function of the parameters ──
  const st = { roll: 0, turretYaw: 0, recoil: 0, rings: 0, mud: 0, frost: 0, snow: 0, crack: 0 }, cl = x => Math.min(1, Math.max(0, x)), tc = new THREE.Color(), SV = V(1, 1, 1);
  function set(p = {}) { for (const k in st) if (p[k] != null) st[k] = p[k]; const mud = cl(st.mud), frost = cl(st.frost), snow = cl(st.snow), ck = cl(st.crack);
    for (const w of wheels) w.mesh.rotation.x = st.roll / .4; for (const [m, r] of spin) m.rotation.x = st.roll / r; layTracks(st.roll);
    turret.rotation.y = st.turretYaw; tube.position.z = -st.recoil;
    rings.forEach((r, i) => { const v = cl(st.rings - i); r.visible = v > 0; r.geometry.setDrawRange(0, Math.round(v * RSEG) * 6); });
    for (const t of mt.tints) t.m.color.copy(t.c0).lerp(t.mud, mud * t.km).lerp(t.fr, frost * t.kf);
    clodM.visible = mud > .01; if (clodM.visible) { clods.forEach((c, i) => { const k = c.r * cl((mud - c.t) / .3); clodM.setMatrixAt(i, mx.compose(c.p, c.q, SV.set(k, k * .38, k))); }); clodM.instanceMatrix.needsUpdate = true; }
    for (const m of frostM) m.visible = frost > .02; mt.edge.color.copy(mt.a.color).lerp(tc.setRGB(1.0, 1.04, 1.1), cl(frost * 1.3));
    for (const m of snowM) { m.visible = snow > .01; m.scale.y = Math.max(.001, snow); } for (const m of snowW) m.visible = snow > .15;
    for (const [im, list] of [[iceB, icB], [iceH, icH]]) { im.visible = snow > .01; if (!im.visible) continue; list.forEach((c, i) => { const k = cl((snow - c.t) / .5); im.setMatrixAt(i, mx.compose(c.p, qx.identity(), SV.set(.013 + c.l * .05, Math.max(.001, c.l * k), .013 + c.l * .05))); }); im.instanceMatrix.needsUpdate = true; }
    crack.visible = ck > .001; mt.glow.color.setRGB(13 * ck, 6.2 * ck, 1.1 * ck); }
  set();

  const anchors = { ring: [0, ROOF, RZ], muzzle: [0, ROOF + GY, RZ + MUZ], gunY: ROOF + GY, barrel: [RZ + Z0, RZ + Z1], cupola: [cx, ROOF + 1.11, RZ + cz], crackWheel, bay: engAt, trackX: TX };
  return { group, hull, turret, gun, wheels, tracks, xparts, small: { mesh: sMesh, home, kind, meshes }, anchors, set, path };
}

// ── LIGHT TIGER for rows of tanks seen from far (from a drone 15–90 m away) ──
// 3 meshes: camouflage skin (hull, guards, turret, barrel, wheel discs, sprockets and idlers, open hatch), coloured small parts (tracks, tyres, engine, interior, grilles, cross) and snow.
// Geometry and materials are shared by all copies: frost tints the shared materials, snow shapes the shared snow geometry (every copy gets the same), snow visibility is per copy.
function lodKit(mt) {
  return M.memo('tigerLod1', () => {
    const HC = [], TC = [], F = [], Fc = (hex, k, ...g) => { for (const q of g) { const c = col(q, hex), a = c.attributes.color.array; for (let i = 0; i < a.length; i++) a[i] *= k; F.push(c); } };
    const exY = (pts, y0, y1, holes = []) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); for (const h of holes) s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 }).rotateX(-PI / 2).translate(0, y0, 0); };
    // hull: tub with the engine bay, superstructure with the opening, track guards, exhaust guards, filters, the engine-deck hatch laid flat on the left grilles (the bay is open on all sides)
    const bay = new THREE.Path(); bay.moveTo(-.62, 1.27); bay.lineTo(-.62, 2.50); bay.lineTo(.62, 2.50); bay.lineTo(.62, 1.27); bay.closePath();
    HC.push(prismX([[-2.42, .47], [2.17, .47], [3.135, .93], [3.005, 1.215], [2.24, 1.375], [2.10, 1.34], [-1.27, 1.34], [-1.27, .60], [-2.50, .60], [-2.50, 1.34], [-2.70, 1.34], [-2.632, .66]], 1.92, 0),
      exY([[-HW, 2.2], [HW, 2.2], [HW, -2.74], [-HW, -2.74]], PAN, ROOF, [bay]), tf(bx(1.16, .03, 1.30), 1.24, ROOF + .045, -1.95, 0, .12, 0));
    const P = trackPath(.19), LC = ['#34352f', '#484940'];
    for (const s of [1, -1]) { const m = s < 0;
      HC.push(sheet([s * 1.575, 1.50, 2.262], [s * FW, 1.29, 2.262], [s * FW, 1.09, -2.70], [s * 1.575, 1.30, -2.70], .01, m), sheet([s * .965, 1.385, 2.262], [s * .965, 1.215, 3.13], [s * FW, 1.215, 3.13], [s * FW, 1.385, 2.262], .01, m), sheet([s * .965, 1.28, -2.70], [s * FW, 1.28, -2.70], [s * FW, 1.02, -3.10], [s * .965, 1.02, -3.10], .01, m),
        cy(.185, .70, 8, s * .42, 1.35, -2.975), cyX(.42, .30, 12, s * 1.40, SPR[1], SPR[2]), cyX(.30, .26, 10, s * 1.40, IDL[1], IDL[2]), cy(.095, .30, 6, s * 1.03, 1.64, -2.853), cy(.095, .30, 6, s * 1.25, 1.64, -2.853));
      // wheels: disc in camouflage, dark tyre (outer two planes 12 sides, inner 8)
      for (let axle = 0; axle < 8; axle++) for (let k = 0; k < 3; k++) { const row = k * 2 + (axle % 2), x = s * (1.62 - row * .1), seg = row < 2 ? 12 : 8;
        HC.push(cyX(.345, .088, seg, x, AXY, AXZ[axle])); Fc('#1a1a1c', 1, lat([[.345, -.044], [.40, -.044], [.40, .044], [.345, .044]], seg).rotateZ(PI / 2).translate(x, AXY, AXZ[axle])); }
      // track: a strip along the path (outer and inner face, sides), segments alternate two shades
      const tp = [[], []];
      for (let i = 0; i < P.n; i++) { const j = (i + 1) % P.n, q = [i, j].map(k => { const c = Math.cos(P.an[k]) * .05, d = Math.sin(P.an[k]) * .05; return [[P.y[k] + c, P.z[k] + d], [P.y[k] - c, P.z[k] - d]]; }), x0 = s * (1.37 - .3625), x1 = s * (1.37 + .3625), o = tp[i % 2];
        const quad = (a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d), pt = (x, e) => [x, e[0], e[1]];
        quad(pt(x0, q[0][0]), pt(x1, q[0][0]), pt(x1, q[1][0]), pt(x0, q[1][0])); quad(pt(x0, q[0][1]), pt(x1, q[0][1]), pt(x1, q[1][1]), pt(x0, q[1][1]));
        for (const x of [x0, x1]) quad(pt(x, q[0][0]), pt(x, q[1][0]), pt(x, q[1][1]), pt(x, q[0][1])); }
      tp.forEach((o, i) => Fc(LC[i], 1, raw(o)));
      for (const gz of [-1.57, -2.33]) Fc('#2b2c2d', 1, bx(.74, .006, .53, s * 1.09, ROOF + .004, gz));
      Fc('#e9e7df', 1, bx(.003, .34, .125, s * (HW + .002), 1.62, -.3), bx(.003, .125, .34, s * (HW + .002), 1.62, -.3)); Fc('#141417', 1, bx(.005, .34, .055, s * (HW + .003), 1.62, -.3), bx(.005, .055, .34, s * (HW + .003), 1.62, -.3)); }
    // engine bay in red-brown primer and the engine (light grey block, dark covers and fans, aluminium intake, rusty exhausts)
    Fc('#5e3a2e', 1, openBox(1.23, ROOF - .605, 1.22).translate(0, (ROOF + .605) / 2, -1.885));
    const E = (hex, k, ...g) => Fc(hex, k, ...g.map(q => q.translate(0, 1.185, -1.885)));
    E('#a9b4ad', .55, bx(.50, .34, 1.00, 0, -.20, 0), bx(.40, .16, .86, 0, -.44, 0), cyZ(.27, .12, 10, 0, -.12, .535), tf(bx(.24, .40, .96), .17, .143, 0, 0, 0, -PI / 6), tf(bx(.24, .40, .96), -.17, .143, 0, 0, 0, PI / 6));
    E('#33363a', 1, tf(bx(.26, .09, .98), .2925, .355, 0, 0, 0, -PI / 6), tf(bx(.26, .09, .98), -.2925, .355, 0, 0, 0, PI / 6), cy(.105, .09, 10, 0, .485, -.20), cy(.105, .09, 10, 0, .485, .20), cyZ(.21, .08, 10, .33, .22, -.565), cyZ(.21, .08, 10, -.33, .22, -.565));
    E('#c2c5c8', .6, bx(.17, .11, .55, 0, .385, 0), cyZ(.045, .84, 6, .075, .30, 0), cyZ(.045, .84, 6, -.075, .30, 0)); E('#8a5536', .6, cyZ(.042, .92, 6, .37, .05, -.04), cyZ(.042, .92, 6, -.37, .05, -.04));
    // turret (turret frame): horseshoe, mantlet, bin, cupola with an open lid, barrel with brake
    const o2 = [[TFX, TFZ]]; for (let i = 0; i <= 14; i++) { const a = TA - i / 14 * (PI + 2 * TA); o2.push([TR * Math.cos(a), TR * Math.sin(a)]); } o2.push([-TFX, TFZ]);
    TC.push(exY(o2, 0, TYT), bx(1.46, .52, .16, 0, GY, 1.21), bx(1.32, .60, .52, 0, .46, -1.36), cy(.43, .27, 12, .38, .94, -.46), tf(cy(.31, .03, 12), .38, 1.40, -.865, -1.75),
      cyZ(.162, .88, 10, 0, GY, 1.86), cyZ(.113, .81, 8, 0, GY, 2.705), cyZ(.077, 1.49, 8, 0, GY, 3.855), cyZ(.09, .16, 8, 0, GY, 4.68), cyZ(.15, .21, 10, 0, GY, 4.865), cyZ(.122, .24, 10, 0, GY, 5.09));
    Fc('#141417', 1, new THREE.CircleGeometry(.33, 12).rotateX(-PI / 2).translate(.38, ROOF + 1.079, RZ - .46));
    const gA = G.merge([uvHull(G.merge(HC)), uvTur(G.merge(TC)).translate(0, ROOF, RZ)]), gF = G.merge(F);
    // snow: thin caps (k = 1 full thickness, k → 0 folded flat); the two shapes blend by moving the vertices
    const caps = k => { const g = [], cap = (w, h, d, x, y, z, rx = 0, rz = 0) => g.push(tf(bx(w, h * k, d).translate(0, h * k / 2, 0), x, y, z, rx, 0, rz));
      cap(2.95, .07, .82, 0, ROOF, 1.64); cap(.46, .06, 2.2, 1.33, ROOF, .05); cap(.46, .06, 2.2, -1.33, ROOF, .05); cap(.86, .07, 1.36, 1.10, ROOF, -1.94); cap(.86, .07, 1.36, -1.10, ROOF, -1.94);
      cap(1.5, .06, 1.6, 0, ROOF + TYT, RZ - .12); cap(1.26, .05, .48, 0, ROOF + .76, RZ - 1.36); cap(.10, .035, .64, 0, ROOF + GY + .155, RZ + 1.96); cap(.10, .03, .76, 0, ROOF + GY + .108, RZ + 2.705); cap(.07, .03, 1.45, 0, ROOF + GY + .072, RZ + 3.855);
      for (const s of [1, -1]) { cap(.28, .05, 4.8, s * 1.71, 1.30, -.22, -.04, -s * .65); cap(.86, .05, .80, s * 1.41, 1.30, 2.70, .193); cap(.70, .025, .66, s * 1.37, .2456, 2.388, -.3747); cap(.70, .025, .60, s * 1.37, .2126, -2.1032, .2948); cap(.06, .02, 3.6, s * 1.70, .10, .14);
        AXZ.forEach((z, i) => cap(.09, .02, .30, s * (i % 2 ? 1.52 : 1.62), .90, z)); }
      return G.merge(g); };
    const gS = caps(1), pf = gS.attributes.position.array.slice(), pb = caps(.02).attributes.position.array; gS.attributes.position.array.set(pb);
    const mA = mt.a.clone(), mF = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0, envMapIntensity: .3, side: THREE.DoubleSide }), cA = new THREE.Color(SUNK[0], SUNK[1], SUNK[2]), WH = new THREE.Color(1, 1, 1), FB = new THREE.Color(1.7, 1.9, 2.3);
    mA.color.copy(cA); mA.name = 'tigerLodA'; mF.name = 'tigerLodF'; let lf = 0, ls = 0;
    return { gA, gF, gS, mA, mF,
      frost(v) { v = Math.min(1, Math.max(0, v)); if (v === lf) return; lf = v; mA.color.copy(cA).lerp(mt.FRX, v * .75); mF.color.copy(WH).lerp(FB, v * .6); },
      snow(v) { v = Math.min(1, Math.max(0, v)); if (v === ls) return; ls = v; const p = gS.attributes.position; for (let i = 0; i < pf.length; i++) p.array[i] = pb[i] + (pf[i] - pb[i]) * v; p.needsUpdate = true; } };
  });
}
export async function lod(ctx) {
  const mt = mats(), K = lodKit(mt), group = new THREE.Group(), a = new THREE.Mesh(K.gA, K.mA), f = new THREE.Mesh(K.gF, K.mF), s = new THREE.Mesh(K.gS, mt.snow); group.name = 'tigerLod';
  a.castShadow = a.receiveShadow = f.castShadow = f.receiveShadow = s.receiveShadow = true; s.castShadow = false; s.visible = false; s.frustumCulled = false; group.add(a, f, s);
  return { group, set({ frost, snow } = {}) { if (frost != null) K.frost(frost); if (snow != null) { K.snow(snow); s.visible = snow > .02; } } };
}

// demo: ?m=props/tiger on the sheet stage (world/showcase.js); views in the header. Views 7–14 rebuild the cameras of the tank's original world demo: the tank drives east
// (rotation PI / 2), the cameras are given in the tank frame and mapped by W, light comes from the steppe states of world/states_war.js.
export async function demo(ctx) {
  await import('../world/states_war.js');
  const { showcase } = await import('../world/showcase.js');
  const t = await build(ctx), lods = [];
  for (let i = 0; i < 5; i++) { const l = await lod(ctx); l.group.rotation.y = PI / 2; l.group.position.set(11 * (i + 1), 0, 0); l.group.visible = false; ctx.scene.add(l.group); lods.push(l); }
  const W = p => [p[2], p[1], -p[0]];                                                                          // tank frame (front +Z) → world with the tank turned to face +X
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), R = M.rng(99), sc = Array.from({ length: 240 }, () => [R(), R(), R(), R()]);
  const OFF = { engine: [0, 2.0, -.6], gearbox: [0, 1.5, 0], cupola: [.9, .8, -.7], deck: [2.6, 1.0, 0], hatch: [0, .9, .5] };
  // exploded view, k = 0 (assembled) … 1: turret up, parts out to the sides, wheel layers and tracks apart, small parts in a cloud around the tank
  const explode = k => { t.turret.position.y = t.anchors.ring[1] + 2.5 * k;
    for (const x of t.xparts) { const s = x.side ? -1 : 1, d = x.ty === 'sprocket' ? [s * 1.5, 0, .7] : x.ty === 'idler' ? [s * 1.5, 0, -.7] : x.ty === 'arm' ? [s * 1.0, 0, 0] : x.ty === 'hatch' && x.in === 'hull' ? [s * .3, .9, .6] : OFF[x.ty]; x.obj.position.set(x.at[0] + d[0] * k, x.at[1] + d[1] * k, x.at[2] + d[2] * k); }
    for (const w of t.wheels) { const s = w.side ? -1 : 1; w.obj.position.set(w.at[0] + s * (3.3 - w.layer * .85) * k, w.at[1], w.at[2]); }
    t.tracks.forEach((tr, i) => { tr.position.x = (i ? -1 : 1) * 4.6 * k; });
    for (let i = 0; i < 240; i++) { const h = t.small.home[i], c = sc[i], a = c[0] * 6.283, r = 2.6 + c[1] * 2.6; mx.compose(v.set(h[0] + (Math.sin(a) * r - h[0]) * k, h[1] + (.25 + c[2] * 3.2 - h[1]) * k, h[2] + (Math.cos(a) * r * 1.25 - h[2]) * k), q.setFromEuler(e.set(c[3] * 6, c[0] * 5, c[1] * 4)), one); t.small.mesh.setMatrixAt(i, mx); }
    t.small.mesh.instanceMatrix.needsUpdate = true; };
  const pose = (o = {}) => t.set({ roll: 0, turretYaw: 0, recoil: 0, rings: 0, mud: 0, frost: 0, snow: 0, crack: 0, ...o });
  const east = (pos, look, fov, state, o = {}, more) => ({ pos: W(pos), look: W(look), fov, state, set() { t.group.rotation.y = PI / 2; pose(o); more?.(); } });
  const SU = 'steppe_summer', FR = 'steppe_frost', ICE = { rings: 12, frost: 1, snow: 1 };
  const views = [
    east([-3.16, 1.30, 4.68], [-.45, 1.55, 1.2], 60, SU),                                                     // 7 close front-right
    east([-18.5, 1.9, 1.05], [0, 1.6, 1.05], 46, SU),                                                         // 8 side
    east([-5.67, 10, 9.51], [0, 1.4, 1.1], 58, SU),                                                           // 9 drone
    east([-4.4, 1.0, 3.2], [-1.3, .62, .6], 50, SU, { mud: 1 }),                                              // 10 mud
    east([-6.2, 2.5, 6.6], [-.4, 1.35, .9], 50, FR, { ...ICE, crack: 1 },                                     // 11 frost + snow + crack: 8 right wheels off to show the cracked inner one
      () => { for (const w of t.wheels) w.obj.visible = !(w.side === 1 && ((w.axle === 3 && w.row < 5) || w.axle === 2 || w.axle === 4)); }),
    east([-11, 8, -10.5], [0, 2.0, -.6], 54, SU, {}, () => explode(1)),                                       // 12 exploded
    east([-.7, 3.5, 7.3], [0, 2.2, 3.3], 44, SU, { rings: 12 }),                                              // 13 barrel with 12 kill rings
    { pos: [-26, 13, 9], look: [22, 0, 0], fov: 40, state: FR, shadow: { cx: 25, cz: 0, half: 46, dist: 200 },    // 14 full model + 5 lod tanks in a row (world coordinates)
      set() { t.group.rotation.y = PI / 2; pose(ICE); for (const l of lods) { l.group.visible = true; l.set({ frost: 1, snow: 1 }); } } },
  ];
  return showcase(ctx, t.group, { front: 'z', fit: .72, views,
    onView() { t.group.rotation.y = 0; pose(); explode(0); for (const w of t.wheels) w.obj.visible = true; for (const l of lods) l.group.visible = false; } });
}
