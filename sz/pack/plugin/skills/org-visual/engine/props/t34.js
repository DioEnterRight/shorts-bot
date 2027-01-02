// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/t34.js: T-34/76 model 1941 (cast turret, F-34 gun) plus the SU-85 and SU-122 assault guns on the same hull; every machine splits into 16 parts. Modelled entirely in code.
// Units: metres. Machine frame: front = +Z, up = +Y, y = 0 = ground under the tracks, origin under the middle of the hull, wheel axles along X (axle height 0.455).
//   The driver's hatch and the hull headlight sit on the +X side (the tank's own left), the hull machine gun on the −X side.
// build(ctx, o) → { group, parts, set({ explode, top }), anchors, dims }: one machine assembled from parts() (same options), added to o.parent if given.
//   set({ explode: 0–1 }) pulls the parts apart on the ground (turret or casemate up, engine up, gearbox up and back, wheels and tracks out sideways); set({ top: m }) lifts only the turret.
//   Values are remembered between calls. anchors (machine frame): muzzle, turret (origin of the part 'turret'), hub5 / hubCap5 (centre and cap of the front road wheel on the +X side).
// parts(ctx, { kind = 't34', n = 1, hex = PAL.t34[0], fresh = true, deep = .52, wreck = 0 }) → [{ ty, i, obj, at }]   (adds nothing to the scene; a film moves the parts itself)
//   kind: 't34' | 'su85' | 'su122'. The SU machines share the chassis (wheels, tracks, engine and gearbox are the SAME geometries and `at`); their hull has an open fighting
//     compartment at the front and the part 'turret' is the casemate superstructure, which sits on the plane y = 1.052 (top of the fenders).
//   ty: 'hull' (hull with fenders, drive and idler wheels, axle stubs, exhausts, stowage), 'turret', 'engine', 'gearbox', 'wheel' (i = 0–4 on the −X side front to back, 5–9 on the +X side),
//     'track' (0 = −X side, 1 = +X side). obj: THREE.Group in the machine orientation; at = position of the part origin in the assembled machine (fixed values, films rely on them).
//   n = tactical number (white stencil on the hull, turret and road wheels; red star on the turret or casemate), hex = paint colour (PAL.t34 = medium olive, light khaki, dark olive),
//   deep = how dark the paint is (M.paint `deep`; default .52, the tone the source models were tuned to). fresh: false = a worn war machine (matte paint with chips, edges worn to bare metal, faded number,
//   a welded patch, a jerry can on the engine deck). wreck: 0–1 = a knocked-out machine: hits with soot, burnt paint with rust, hatches open, gun dipped, the −X front fender bent up,
//   the −X track broken and lying unrolled on the ground, wheels 1 and 3 on that side without rubber, wheel 2 fallen off (DIMS.wreck: side, bare, out, outAt, trackAt). The +X side stays whole.
// lod(ctx, { kind, hex, wreck, deep }) → THREE.Group: the whole machine for distance shots (~3k triangles, 2 meshes), same frame and origin.
// DIMS: dimensions and anchors (machine frame). WHEEL_R: road wheel radius. PAL: paint, track, star and stencil colours. EXPLODE: part offsets of the exploded view (per unit of `explode`).
// Materials: paint in 3 shades through vertex colours (base, darker hatches and boxes, lighter roofs), cast surface (turret, mantlets), iron, steel, matte (rubber, wood, canvas, rust);
//   number and star are a code-drawn canvas atlas. No onBeforeCompile.
// demo(ctx), sheet stage world/showcase.js: t = 0–3 sheet angles of the fresh T-34 (state hill), 4–6 light strip (yard, grey, moon).
//   Before/after views (state steppe_frost on a pale frost ground, cameras of the source demo relative to the machine): 7 T-34 wreck close (2.6 m, eye height 1.3 m, fov 60),
//   8 SU-85 wreck from the hit side, 9 SU-122 wreck from a drone, 10 three wrecks side by side with the tops lifted 1.5 m, 11 worn T-34 (fresh: false) close,
//   12 lod of the three kinds beside the full models from 40 m, 13 hit detail on the T-34 wreck turret.
//   Feature views (state steppe_summer): 14 SU-85, 15 SU-122, 16 T-34, SU-85 and SU-122 in a column, 17 T-34 exploded into its 16 parts, 18 SU-122 exploded, 19 T-34 wreck in summer light.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { canvasTex } from '../core/util.js';

const { G } = M, PI = Math.PI, V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// paint colours of the source films: medium olive (T-34), light khaki (SU-85), dark olive (SU-122); track steel, red star, white stencil
export const PAL = { t34: ['#5c6b4a', '#8a9462', '#47553c'], t34track: '#2c2d2a', star: '#d42a2a', stencil: '#f2f0e6' };

// ── dimensions (m, machine frame) ──
const WHEEL_Z = [2.0, 1.0, 0, -1.0, -2.0], TX = 1.22, WR = .415, TT = .04, WY = WR + TT;   // road wheels, track link thickness
const WT = .93, WF = 1.48, WRF = 1.14, FY = 1.04, RY = 1.44, DKY = 1.36, DK0 = -.80, DK1 = -2.36, GZ = 1.76;   // hull tub, fender, roof, engine deck
const P0 = [2.45, .40], P1 = [2.92, .69], P2 = [2.96, .75], P3 = [2.91, .80], P7 = [-2.96, .80], P8 = [-2.93, .62], P9 = [-2.72, .40];   // side profile [z, y]
const zG = y => P3[0] - (y - .80) * (P3[0] - GZ) / (RY - .80);            // glacis plane (60° from vertical)
const zR = y => P7[0] + (y - .80) * (DK1 - P7[0]) / (DKY - .80);          // rear plate plane
const xS = y => WF - (y - FY) * (WF - WRF) / (RY - FY);                   // side plate plane (40° from vertical)
const RING_Z = .45, RR = .70;                                             // axis and radius of the turret ring opening
const IDL = { z: 2.63, y: .70, r: .25 }, SPR = { z: -2.63, y: .72, r: .26 };
const TYB = 1.455, TYT = 2.255, GY = 1.90, MUZ = 3.72;                    // turret bottom and roof, gun axis, muzzle
// SU-85 / SU-122: the casemate sits on the plane SY (top of the fenders), front 50°, sides 20°, rear wall vertical up to RY and sloped 12° above
const SY = 1.052, CRY = 2.24, T50 = Math.tan(50 * PI / 180), T20 = Math.tan(20 * PI / 180), CF = zG(SY), CFT = CF - (CRY - SY) * T50, CW = WF - (CRY - SY) * T20, CRT = DK0 + (CRY - RY) * Math.tan(12 * PI / 180);
const xC = y => WF - (y - SY) * T20, zC = y => CF - (y - SY) * T50, OX = .88, OZ0 = -.72, OZ1 = 2.36;   // side and front planes of the casemate; fighting compartment opening in the chassis
const SU = { su85: { gx: -.16, gy: 1.70, muz: 5.0, hgt: 2.45 }, su122: { gx: 0, gy: 1.62, muz: 3.75, hgt: 2.32 } };   // gun axis (x, y), muzzle, machine height
// fixed part origins: films place the parts by these values, keep them
const AT = { hull: [0, .9558, 0], turret: [0, 1.9075, RING_Z], engine: [0, .8805, -1.574], gearbox: [0, .8673, -2.5282], track: [TX, .5098, -.006], su85: [0, 1.751, .83], su122: [0, 1.686, .83] };

export const DIMS = {
  len: 5.92, lenGun: 6.68, wid: 3.0, hgt: 2.45, clear: .40,
  wheelR: WR, wheelW: .37, wheelY: WY, wheelZ: WHEEL_Z, trackX: TX, trackW: .55, trackT: TT, trackTop: 1.02,
  roofY: RY, fenderY: 1.052, ringZ: RING_Z, ringR: RR, turretSeatY: TYB, turretRoofY: TYT, gunY: GY, muzzleZ: MUZ,
  idler: [TX, IDL.y, IDL.z, IDL.r], sprocket: [TX, SPR.y, SPR.z, SPR.r],
  at: { hull: [...AT.hull], turret: [...AT.turret], engine: [...AT.engine], gearbox: [...AT.gearbox], wheel: [TX, WY, WHEEL_Z], track: [...AT.track] },   // x of wheels and tracks: the −X side uses −TX
  su85: { lenGun: 2.96 + SU.su85.muz, hgt: SU.su85.hgt, muzzleZ: SU.su85.muz, gunY: SU.su85.gy, gunX: SU.su85.gx, roofY: CRY, seatY: SY, at: [...AT.su85] },      // at = the part 'turret' (casemate)
  su122: { lenGun: 2.96 + SU.su122.muz, hgt: SU.su122.hgt, muzzleZ: SU.su122.muz, gunY: SU.su122.gy, gunX: SU.su122.gx, roofY: CRY, seatY: SY, at: [...AT.su122] },
};

export const WHEEL_R = WR;
// anchors: centre and cap of the front road wheel on the +X side (part wheel i = 5); wreck layout (hit side = −X: parts wheel 0–4 and track 0)
DIMS.hub5 = [TX, WY, WHEEL_Z[0]]; DIMS.hubCap5 = [TX + .178, WY, WHEEL_Z[0]];
DIMS.wreck = { side: -1, bare: [1, 3], out: 2, outAt: [-2.2, .185, -.35], trackAt: [-1.5192, .0918, 1.1479] };   // outAt = where the fallen-off wheel 2 lies, trackAt = centre of the broken track on the ground

// ── shape helpers: all return BufferGeometry with position, normal, uv ──
function T(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); return g.translate(x, y, z); }
const box = (w, h, d, ...a) => T(new THREE.BoxGeometry(w, h, d), ...a);
const rb = (w, h, d, r, ...a) => T(G.rbox(w, h, d, r, 1), ...a);
const cyl = (r1, r2, h, seg, ...a) => T(new THREE.CylinderGeometry(r1, r2, h, seg), ...a);                               // axis Y
const cylX = (r, len, seg, x = 0, y = 0, z = 0) => T(new THREE.CylinderGeometry(r, r, len, seg), x, y, z, 0, 0, PI / 2);
const cylZ = (r1, r2, len, seg, x = 0, y = 0, z = 0) => T(new THREE.CylinderGeometry(r1, r2, len, seg), x, y, z, PI / 2, 0, 0);   // r1 = the +Z end
const hexb = (x, y, z = 0, r = .014, h = .014) => T(new THREE.CylinderGeometry(r, r, h, 6), x, y, z + h / 2, PI / 2, 0, 0);   // bolt head, axis = local z
const tube = (pts, r, tub = 12, rad = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'catmullrom', .35), tub, r, rad, false);
const rail = (len, x = 0, y = 0, h = .05, r = .013) => tube([[-len / 2, 0, -.005], [-len / 2, 0, h * .7], [-len / 2 + .02, 0, h], [len / 2 - .02, 0, h], [len / 2, 0, h * .7], [len / 2, 0, -.005]], r, 16, 6).translate(x, y, 0);   // grab handle (local x, out = z)
const hook = (x, y) => [tube([[0, -.06, 0], [0, -.055, .055], [0, -.005, .095], [0, .05, .082], [0, .066, .04]], .02, 12, 7).translate(x, y, 0), rb(.11, .20, .018, .006, x, y, .009), box(.022, .05, .05, x, y + .085, .03), cylX(.008, .06, 6, x, y + .085, .058)];   // towing hook with a catch
const range = (a, b, st) => { const o = []; for (let v = a; v <= b + 1e-6; v += st) o.push(v); return o; };

// normals with creases: faces meeting at less than ang are smoothed (positions matched to 0.5 mm)
function crease(geo, ang = .7) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, cd = Math.cos(ang), fn = [], fl = [], map = new Map();
  const key = i => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`, a = V3(), b = V3(), c = V3(), keys = new Array(n);
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const nn = b.sub(a).cross(c.sub(a)).clone(); fn.push(nn); fl.push(nn.length());
    for (let k = 0; k < 3; k++) { const h = keys[i + k] = key(i + k); let l = map.get(h); if (!l) map.set(h, l = []); l.push(i / 3); } }
  const out = new Float32Array(n * 3), t = V3();
  for (let i = 0; i < n; i++) { const f = (i / 3) | 0; t.set(0, 0, 0); if (fl[f] > 0) for (const j of map.get(keys[i])) if (fl[j] > 0 && fn[j].dot(fn[f]) / (fl[j] * fl[f]) > cd) t.add(fn[j]);
    if (t.lengthSq() === 0) t.set(0, 1, 0); t.normalize(); out[i * 3] = t.x; out[i * 3 + 1] = t.y; out[i * 3 + 2] = t.z; }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3)); return g;
}
// lathe shape: profile [[r, height], …]; the normal points right of the walking direction (solid shape: axis bottom → out → up → axis top)
const lat = (pts, seg = 28, ang = .7) => crease(G.lathe(pts, seg), ang);
const latX = (pts, seg, x = 0, y = 0, z = 0) => T(lat(pts, seg), x, y, z, 0, 0, -PI / 2);
const latZ = (pts, seg, x = 0, y = 0, z = 0) => T(lat(pts, seg), x, y, z, PI / 2, 0, 0);
// flat plates: [[points], outward direction]; flat shading
function polys(list) {
  const pos = [], nor = [], uv = [];
  for (const [pts, out] of list) { const a = V3(...pts[0]), n = V3(...pts[1]).sub(a).cross(V3(...pts[2]).sub(a)).normalize(); let Q = pts; if (n.dot(V3(...out)) < 0) { n.negate(); Q = [...pts].reverse(); }
    for (let i = 1; i < Q.length - 1; i++) for (const q of [Q[0], Q[i], Q[i + 1]]) { pos.push(...q); nor.push(n.x, n.y, n.z); uv.push(0, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
// weld bead: a wavy caterpillar along the edge a → b
function weld(a, b, r = .014) {
  const A = V3(...a), d = V3(...b).sub(A), len = d.length(), n = Math.max(2, Math.round(len / .026)), R = 5; d.normalize();
  const e1 = (Math.abs(d.y) < .9 ? V3(0, 1, 0) : V3(1, 0, 0)).cross(d).normalize(), e2 = d.clone().cross(e1), pos = [], idx = [];
  for (let i = 0; i <= n; i++) { const rr = i === 0 || i === n ? r * .35 : r * (.84 + .22 * (i & 1) + .12 * M.hash2(i * 1.7, len * 31));
    for (let k = 0; k < R; k++) { const an = k / R * 2 * PI, cx = Math.cos(an) * rr, sy = Math.sin(an) * rr, t = i / n * len; pos.push(A.x + d.x * t + e1.x * cx + e2.x * sy, A.y + d.y * t + e1.y * cx + e2.y * sy, A.z + d.z * t + e1.z * cx + e2.z * sy); } }
  for (let i = 0; i < n; i++) for (let k = 0; k < R; k++) { const p = i * R + k, q = i * R + (k + 1) % R; idx.push(p, q, p + R, q, q + R, p + R); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const welds = (out, ...pl) => { for (let i = 0; i < pl.length - 1; i++) out.push(weld(pl[i], pl[i + 1])); };
// local frame on a plate: x = right as seen from outside, y = up along the plate, z = out
function frame(o, n, up = [0, 1, 0]) { const N = V3(...n).normalize(), ex = V3(...up).cross(N).normalize(), ey = N.clone().cross(ex); return new THREE.Matrix4().makeBasis(ex, ey, N).setPosition(o[0], o[1], o[2]); }
const on = (F, ...gs) => gs.flat(3).map(g => g.applyMatrix4(F));
// decal from the atlas: cell 0 = number, 1 = star; crop = how much of the cell shows
function dq(F, w, x, y, cell, crop = .72) { const g = new THREE.PlaneGeometry(w, w), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (cell + (uv.getX(i) - .5) * crop + .5) * .5, (uv.getY(i) - .5) * crop + .5); return g.translate(x, y, .0015).applyMatrix4(F); }
// profile [a, b] extruded along X (a → z, b → y), centred on x = 0; profZ: profile (a → x, b → y) extruded along Z
function prof(pts, depth, bevel = .012, seg = 1) { const s = new THREE.Shape(); pts.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); s.closePath(); const d = depth - 2 * bevel;
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: 6 }).translate(0, 0, -d / 2).rotateY(-PI / 2); }
const profZ = (pts, depth, bevel) => prof(pts, depth, bevel).rotateY(PI / 2);
// disc with holes (axis X): radius R, centre hole r0, nH holes of radius rH on the circle RH
function holedDisc(R, r0, nH, rH, RH, th, ph = 0) { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, 2 * PI, false); const h0 = new THREE.Path(); h0.absarc(0, 0, r0, 0, 2 * PI, true); s.holes.push(h0);
  for (let k = 0; k < nH; k++) { const a = ph + k / nH * 2 * PI, h = new THREE.Path(); h.absarc(RH * Math.cos(a), RH * Math.sin(a), rH, 0, 2 * PI, true); s.holes.push(h); }
  return new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -th / 2).rotateY(PI / 2); }

// plates with bevelled edges: list = [[points], outward direction, tone, no mesh?]; a shared convex edge of two plates gets a bevel (each plate steps back by w), corners are closed. Returns { tone: [[tone, geometry]…], inset: [[V3…]…] }
function bevelPolys(list, w = .014, edge = K0) {
  const key = q => `${Math.round(q.x * 1e3)},${Math.round(q.y * 1e3)},${Math.round(q.z * 1e3)}`;
  const P = list.map(([pts, out, tone = K0, skip = false]) => { const Q = pts.map(q => V3(...q)), n = Q[1].clone().sub(Q[0]).cross(Q[2].clone().sub(Q[0])).normalize(); if (n.dot(V3(...out)) < 0) { n.negate(); Q.reverse(); }
    return { Q, n, tone, skip, c: Q.reduce((a, q) => a.add(q), V3()).multiplyScalar(1 / Q.length), d: Q.map(() => 0) }; });
  const E = new Map(); P.forEach((pp, i) => pp.Q.forEach((q, j) => { const a = key(q), b = key(pp.Q[(j + 1) % pp.Q.length]), k = a < b ? a + '|' + b : b + '|' + a; if (!E.has(k)) E.set(k, []); E.get(k).push([i, j]); }));
  const pairs = []; for (const l of E.values()) if (l.length === 2) { const [[i, j], [k, m]] = l, A = P[i], B = P[k]; if (A.n.dot(B.n) < .985 && B.c.clone().sub(A.Q[j]).dot(A.n) < -1e-4) { A.d[j] = w; B.d[m] = w; pairs.push([i, j, k, m]); } }
  const I = P.map(pp => { const N = pp.Q.length, t = pp.Q.map((q, j) => pp.Q[(j + 1) % N].clone().sub(q).normalize()), inw = t.map(v => pp.n.clone().cross(v));
    return pp.Q.map((q, j) => { const a = (j + N - 1) % N, den = t[a].dot(inw[j]); if (Math.abs(den) < 1e-6) return q.clone().addScaledVector(inw[j], Math.max(pp.d[a], pp.d[j])); return q.clone().addScaledVector(inw[a], pp.d[a]).addScaledVector(t[a], (pp.d[j] - pp.d[a] * inw[a].dot(inw[j])) / den); }); });
  const T3 = new Map(), tri = (tone, n, a, b, c) => { let o = T3.get(tone); if (!o) T3.set(tone, o = { pos: [], nor: [] }); const f = b.clone().sub(a).cross(c.clone().sub(a)).dot(n) >= 0; for (const v of f ? [a, b, c] : [a, c, b]) { o.pos.push(v.x, v.y, v.z); o.nor.push(n.x, n.y, n.z); } };
  P.forEach((pp, i) => { if (!pp.skip) for (let j = 1; j < I[i].length - 1; j++) tri(pp.tone, pp.n, I[i][0], I[i][j], I[i][j + 1]); });
  for (const [i, j, k, m] of pairs) { const A = P[i], B = P[k], n = A.n.clone().add(B.n).normalize(), a0 = I[i][j], a1 = I[i][(j + 1) % A.Q.length], b0 = I[k][m], b1 = I[k][(m + 1) % B.Q.length]; tri(edge, n, a0, a1, b0); tri(edge, n, a0, b0, b1); }
  const VV = new Map(); P.forEach((pp, i) => pp.Q.forEach((q, j) => { const k = key(q); if (!VV.has(k)) VV.set(k, []); VV.get(k).push([I[i][j], pp.n]); }));
  for (const l of VV.values()) { const u = []; for (const e of l) if (!u.some(x => x[0].distanceToSquared(e[0]) < 1e-10)) u.push(e); if (u.length < 3) continue;
    const n = u.reduce((a, x) => a.add(x[1]), V3()).normalize(), c = u.reduce((a, x) => a.add(x[0]), V3()).multiplyScalar(1 / u.length), e1 = u[0][0].clone().sub(c).normalize(), e2 = n.clone().cross(e1);
    const so = u.map(x => [Math.atan2(x[0].clone().sub(c).dot(e2), x[0].clone().sub(c).dot(e1)), x[0]]).sort((a, b) => a[0] - b[0]); for (let j = 1; j < so.length - 1; j++) tri(edge, n, so[0][1], so[j][1], so[j + 1][1]); }
  const mk = o => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(o.pos.length / 3 * 2), 2)); return g; };
  return { tone: [...T3].map(([tn, o]) => [tn, mk(o)]), inset: I };
}

// ── bins by material: add(key, vertex colour, …geometries); fin() merges them, moves them to the part origin and gives the paint UVs in metres ──
// keys: pa = paint (large), ps = paint (small parts, no shadow), ca = cast paint, ir = iron, st = steel, mt = matte, gl = headlight glass, dk = dark interior, so = soot, dc = decals, nw = wheel disc with the number
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const K0 = [1, 1, 1], KD = [.84, .84, .84], KL = [1.16, 1.16, 1.16], KW = [.9, .9, .9], KE = [1, 1, 1];   // paint tones: base, darker (hatches, boxes), lighter (roofs), welds; KE = bevelled edges (a worn machine has them worn to bare metal)
const C_IRON = lin('#26272b'), C_TRK = lin('#2f2d2b'), C_RIB = lin('#5c5a56'), C_STEEL = lin('#b4b8c0'), C_WEAR = lin('#84878c'), C_CU = lin('#9c5c38'),
  C_RUB = lin('#1c1c1d'), C_WOOD = lin('#66533f'), C_CANV = lin('#605e46'), C_LEATH = lin('#3f2b1d'), C_RUST = lin('#4f2e1c'), C_SOOT = lin('#0c0c0e'), C_INN = lin('#4a4f44'), C_EDGE = lin('#8a8c8e'), C_PATCH = lin('#7f8183'), C_SCOR = lin('#5d5650'), C_BURN = [.20, .15, .12], C_SMOKE = [.34, .29, .25];
function tint(g, c) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function bins() { const b = {}, add = (k, c, ...gs) => { const l = b[k] || (b[k] = []); for (const g of gs.flat(4)) if (g) l.push(tint(g, c)); }; add.b = b; return add; }
function fin(add, at, off = [0, 0, 0]) { const o = { at: [...at] }; for (const k in add.b) { const g = G.merge(add.b[k]); if (!g) throw new Error('t34: merge failed for bin ' + k); g.translate(off[0] - at[0], off[1] - at[1], off[2] - at[2]); if (k === 'pa' || k === 'ps' || k === 'ca') G.boxUV(g); o[k] = g; } return o; }

// ── ROAD WHEEL Ø 0.83: two pressed discs with a rubber tyre, outer side = +X ──
function wheelGeo(bare = false) {
  const S = 36, add = bins();
  add('nw', K0, latX([[.347, .150], [.353, .158], [.349, .166], [.338, .166], [.326, .150], [.318, .132], [.296, .120], [.236, .127], [.228, .137], [.176, .143], [.168, .150], [.112, .153]], S),   // rim with a lip, pressed dish with a step, flange
    latX([[.10, .045], [.345, .045]], S), latX([[.10, -.045], [.10, .045]], S), latX([[.345, -.045], [.10, -.045]], S),                                                                    // back of the disc, hub, back of the second disc
    latX([[0, -.10], [.058, -.10], [.058, -.185], [.10, -.185], [.112, -.153], [.168, -.150], [.176, -.143], [.228, -.137], [.236, -.127], [.296, -.120], [.318, -.132], [.326, -.150], [.338, -.166], [.349, -.166], [.353, -.158], [.347, -.150]], S));   // inner disc: boss with the hole for the axle stub
  add('nw', KD, latX([[.112, .153], [.108, .160], [.100, .169], [.084, .175], [.045, .178], [0, .178]], S), cylX(.012, .008, 6, .182, 0, 0));                                               // hub cap with a grease nipple
  for (let k = 0; k < 6; k++) { const a = (k + .5) / 6 * 2 * PI; add('nw', K0, cylX(.013, .016, 6, .158, .140 * Math.cos(a), .140 * Math.sin(a))); }
  for (let k = 0; k < 12; k++) { const a = (k + .5) / 12 * 2 * PI; add('nw', K0, cylX(.010, .014, 6, .129, .266 * Math.cos(a), .266 * Math.sin(a))); }
  const ty = [[.345, .040], [.392, .036], [.405, .044], [.409, .056], [.409, .148], [.405, .160], [.392, .166], [.345, .162]];
  if (bare) add('nw', K0, latX([[.345, .045], [.345, .150]], S), latX([[.345, -.150], [.345, -.045]], S));   // no rubber: bare rim
  else { add('mt', C_RUB, latX(ty, S), latX(ty.map(([r, x]) => [r, -x]).reverse(), S));
    for (const sx of [-1, 1]) for (const [xc, ph] of [[.079, 0], [.125, .5]]) for (let k = 0; k < 36; k++) { const a = (k + ph) / 36 * 2 * PI; add('mt', C_RUB, T(new THREE.BoxGeometry(.040, .007, .024), sx * xc, .4115 * Math.cos(a), .4115 * Math.sin(a), a, 0, 0)); } }   // tread blocks
  const o = fin(add, [0, 0, 0]), p = o.nw.attributes.position, uv = o.nw.attributes.uv, CM = .15 * 512 / 286, cl = v => Math.min(.996, Math.max(.004, v));   // planar UVs: stencil number 0.15 m high above the hub, mirrored on the back
  for (let i = 0; i < p.count; i++) uv.setXY(i, cl(.5 + (p.getX(i) >= 0 ? -1 : 1) * p.getZ(i) / CM) * .5, cl(.5 + (p.getY(i) - .235) / CM));
  return { nw: o.nw, mt: o.mt, nwL: o.nw.clone().rotateY(PI), mtL: o.mt ? o.mt.clone().rotateY(PI) : null };
}
const shade = (g, c) => { const q = g.clone(), a = q.attributes.color; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * c[0], a.getY(i) * c[1], a.getZ(i) * c[2]); return q; };   // copy with darker vertex colours

// ── TRACK LINK: x across (0.55), y out of the track, z along the track; the top of the ribs lies at y = +TT/2. Two types alternate: 0 = with a guide horn (fine 6 × 2 waffle), 1 = without (coarse ribs, windows in the plate). Hinge with eyes, pin with heads at the edges ──
function linkGeo(ch, type = 0, pin = true, tooth = type === 0) {
  const Ln = ch - .014, e = Ln / 2 - .011, trk = [], rib = [], wear = [], y0 = -TT / 2 + .009;
  for (const z of [-e, e]) rib.push(box(.55, TT - .018, .022, 0, .009, z));
  if (type === 0) { trk.push(box(.55, .018, Ln, 0, y0, 0)); rib.push(box(.53, TT - .022, .014, 0, .007, 0), box(.13, TT - .018, .09, 0, .009, 0)); for (let i = 0; i < 7; i++) rib.push(box(.018, TT - .02, Ln - .04, -.264 + i * .088, .008, 0)); }
  else { for (const z of [-e + .012, e - .012]) trk.push(box(.55, .018, .05, 0, y0, z)); for (const x of [-.255, -.085, .085, .255]) { trk.push(box(.04, .018, Ln, x, y0, 0)); rib.push(box(.032, TT - .02, Ln - .04, x, .008, 0)); } }
  if (tooth) wear.push(T(new THREE.CylinderGeometry(.02, .042, .06, 4), 0, -TT / 2 - .03, 0, PI, PI / 4, 0));   // guide horn pointing inward
  if (pin) { for (const x of type === 0 ? [-.2, 0, .2] : [-.23, -.08, .08, .23]) rib.push(cylX(.017, type === 0 ? .10 : .07, 6, x, -.003, ch / 2)); wear.push(cylX(.009, .57, 6, 0, -.003, ch / 2), cylX(.016, .012, 8, .281, -.003, ch / 2), cylX(.016, .012, 8, -.281, -.003, ch / 2)); }
  return { trk, rib, wear };
}
// ── TRACK: closed loop of separate links around the wheels, upper run sagging between the wheels ──
function trackGeo() {
  const pts = [], circ = (z, y, r) => { for (let i = 0; i < 144; i++) { const a = i / 144 * 2 * PI; pts.push([z + r * Math.cos(a), y + r * Math.sin(a)]); } };
  for (const z of WHEEL_Z) circ(z, WY, WR + TT / 2); circ(IDL.z, IDL.y, IDL.r + TT / 2); circ(SPR.z, SPR.y, SPR.r + TT / 2);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];   // convex hull, counter-clockwise in (z, y)
  for (const q of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = pts.length - 1; i >= 0; i--) { const q = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  const H0 = lo.slice(0, -1).concat(up.slice(0, -1)), H = [];
  for (let i = 0; i < H0.length; i++) { const a = H0[i], b = H0[(i + 1) % H0.length], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .03)); for (let j = 0; j < m; j++) H.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); }
  const zi = IDL.z - .06, zs = SPR.z + .06;
  for (const q of H) if (q[1] > WY + .2) { const z = q[0]; if (z > -2 && z < 2) q[1] -= .03 * Math.sin(PI * z) ** 2; else if (z >= 2 && z < zi) q[1] -= .014 * Math.sin(PI * (z - 2) / (zi - 2)) ** 2; else if (z <= -2 && z > zs) q[1] -= .014 * Math.sin(PI * (-2 - z) / (-2 - zs)) ** 2; }   // sag of the upper run
  const n = H.length, cum = [0]; for (let i = 0; i < n; i++) { const a = H[i], b = H[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const per = cum[n], N = Math.round(per / .172), pitch = per / N;
  const at = s => { s = ((s % per) + per) % per; let lo2 = 0, hi2 = n - 1; while (lo2 < hi2) { const md = (lo2 + hi2) >> 1; if (cum[md + 1] < s) lo2 = md + 1; else hi2 = md; } const i = lo2, a = H[i], b = H[(i + 1) % n], t = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const add = bins(), ex = V3(-1, 0, 0);
  for (let k = 0; k < N; k++) { const a = at(k * pitch), b = at((k + 1) * pitch), ch = Math.hypot(b[0] - a[0], b[1] - a[1]), tz = (b[0] - a[0]) / ch, ty = (b[1] - a[1]) / ch;
    const F = new THREE.Matrix4().makeBasis(ex, V3(0, -tz, ty), V3(0, ty, tz)).setPosition(0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2), l = linkGeo(ch, k % 2);   // x across, y out of the track, z along the track
    add('ir', C_TRK, on(F, l.trk)); add('ir', C_RIB, on(F, l.rib)); add('st', C_WEAR, on(F, l.wear)); }
  const o = fin(add, [0, AT.track[1], AT.track[2]]); return { ir: o.ir, st: o.st, at: [...AT.track], N, pitch };
}

// ── BROKEN TRACK of the wreck (−X side): unrolled on the ground teeth up, the rear part still under the wheels, the front runs out ahead of the machine and curls outward; at = centre of its bounds in the machine frame ──
function trackWreckGeo() {
  const add = bins(), pitch = .172, N = 44; let x = 0, z = -2.62, hd = 0;
  for (let k = 0; k < N; k++) { const sl = k * pitch; hd += sl > 5.3 ? -.09 * Math.min(1, (sl - 5.3) / 1.2) : 0; const dx = Math.sin(hd) * pitch, dz = Math.cos(hd) * pitch, l = linkGeo(pitch, k % 2), e = Math.max(0, k - N + 3);
    const F = new THREE.Matrix4().makeTranslation(x + dx / 2, TT / 2 + .045 * e, z + dz / 2).multiply(new THREE.Matrix4().makeRotationY(hd)).multiply(new THREE.Matrix4().makeRotationX(-.42 * e)).multiply(new THREE.Matrix4().makeBasis(V3(1, 0, 0), V3(0, -1, 0), V3(0, 0, -1)));
    add('ir', C_TRK, on(F, l.trk)); add('ir', C_RIB, on(F, l.rib)); add('st', C_WEAR, on(F, l.wear)); x += dx; z += dz; }
  const o = fin(add, [0, 0, 0]), bb = new THREE.Box3(); for (const k of ['ir', 'st']) { o[k].computeBoundingBox(); bb.union(o[k].boundingBox); } const c = bb.getCenter(V3()); for (const k of ['ir', 'st']) o[k].translate(-c.x, -c.y, -c.z);
  return { ir: o.ir, st: o.st, at: [-TX + c.x, c.y, c.z].map(v => Math.round(v * 1e4) / 1e4) };
}

// ── IDLER AND DRIVE WHEEL (part of the hull), outer side = +X: discs with lightening holes, ring of bolts, rollers ──
function idlerParts() {
  const rim = [[.205, .035], [.25, .035], [.25, .125], [.243, .135], [.205, .135], [.205, .035]], pa = [latX(rim, 28), latX(rim.map(([r, x]) => [r, -x]).reverse(), 28),
    holedDisc(.21, .07, 6, .04, .145, .014).translate(.085, 0, 0), holedDisc(.21, .07, 6, .04, .145, .014).translate(-.085, 0, 0),
    latX([[0, -.16], [.08, -.16], [.08, .13], [.108, .13], [.108, .148], [.075, .168], [0, .175]], 20)], ps = [];
  for (let k = 0; k < 6; k++) { const a = (k + .5) * PI / 3; ps.push(cylX(.011, .016, 6, .153, .094 * Math.cos(a), .094 * Math.sin(a))); }
  return { pa, ps };
}
function sprParts() {
  const rim = [[.232, .085], [.26, .085], [.26, .14], [.25, .15], [.232, .15], [.232, .085]], pa = [latX(rim, 28), latX(rim.map(([r, x]) => [r, -x]).reverse(), 28),
    holedDisc(.236, .09, 6, .036, .135, .026, PI / 6).translate(.105, 0, 0), holedDisc(.236, .09, 6, .036, .135, .026, PI / 6).translate(-.105, 0, 0),
    latX([[0, -.17], [.10, -.17], [.10, .118], [.15, .118], [.15, .15], [.12, .172], [.07, .19], [0, .195]], 22)], ps = [], st = [];
  for (let k = 0; k < 6; k++) { const a = k * PI / 3, c = Math.cos(a), s = Math.sin(a); st.push(cylX(.03, .19, 10, 0, .202 * c, .202 * s)); ps.push(cylX(.016, .014, 6, .125, .202 * c, .202 * s)); }   // rollers between the discs (not teeth)
  for (let k = 0; k < 8; k++) { const a = (k + .5) * PI / 4; ps.push(cylX(.012, .016, 6, .156, .125 * Math.cos(a), .125 * Math.sin(a))); }
  return { pa, ps, st };
}

// ── stowage ──
// wedge box on the side of the hull (lies on the sloped side, bottom on the fender plane): s = side, z0…z1, height h; profile in (x, y), grow = how much larger (straps)
const wedge = (s, z0, z1, h, grow = 0) => { const y0 = 1.054, x1 = 1.50 + grow, xb = xS(y0), xt = xS(y0 + h) - grow * .6; return profZ([[s * xb, y0], [s * x1, y0], [s * x1, y0 + h + grow], [s * xt, y0 + h + grow]], z1 - z0, Math.min(.008, (z1 - z0) / 4)).translate(0, 0, (z0 + z1) / 2); };
// two-man saw: blade with teeth in the (x, y) plane, thickness along z
function sawGeo(len = .92) { const s = new THREE.Shape(), n = 46; s.moveTo(-len / 2, .05); s.lineTo(len / 2, .05); s.lineTo(len / 2, -.035); for (let i = n; i >= 0; i--) s.lineTo(-len / 2 + len * i / n, -.05 - .012 * Math.sin(PI * i / n) + (i % 2 ? .012 : 0)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .003, bevelEnabled: false }); }
// fuel drum (axis Y): ribs, rolled ends
const drumGeo = (Ln = .74, r = .145) => lat([[0, -Ln / 2 + .012], [r - .03, -Ln / 2 + .012], [r - .022, -Ln / 2], [r - .006, -Ln / 2], [r, -Ln / 2 + .01], [r, -Ln / 2 + .19], [r + .007, -Ln / 2 + .195], [r + .007, -Ln / 2 + .215], [r, -Ln / 2 + .22], [r, Ln / 2 - .22], [r + .007, Ln / 2 - .215], [r + .007, Ln / 2 - .195], [r, Ln / 2 - .19], [r, Ln / 2 - .01], [r - .006, Ln / 2], [r - .022, Ln / 2], [r - .03, Ln / 2 - .012], [0, Ln / 2 - .012]], 24);
const band = (r, w, y = 0) => T(lat([[r, -w / 2], [r + .005, -w / 2], [r + .005, w / 2], [r, w / 2]], 24), 0, y, 0);
// rolled tarpaulin (axis Y)
function tarpGeo(Ln, r) { const p = [[0, -Ln / 2 + .02], [r * .55, -Ln / 2], [r * .92, -Ln / 2 + .018]]; for (let i = 0; i <= 9; i++) p.push([r * (1 + .05 * Math.sin(i * 2.3)), -Ln / 2 + .035 + (Ln - .07) * i / 9]); p.push([r * .92, Ln / 2 - .018], [r * .55, Ln / 2], [0, Ln / 2 - .02]); return lat(p, 14, 1.2); }
// steel tow cable on a plate (local x along, y up): eyes on pegs at height ye, the cable hangs at height cy, 3 clamps
const cableGeo = (c0, c1, ye, cy) => { const d = Math.sign(c1 - c0); return { ir: [tube([[c0, ye - .045, .02], [c0 + d * .04, ye - .11, .02], [c0 + d * .16, cy, .02], [(c0 + c1) / 2, cy - .01, .02], [c1 - d * .16, cy, .02], [c1 - d * .04, ye - .11, .02], [c1, ye - .045, .02]], .015, 64, 7), T(new THREE.TorusGeometry(.042, .013, 7, 16), c0, ye, .02), T(new THREE.TorusGeometry(.042, .013, 7, 16), c1, ye, .02)],
  pa: [cylZ(.02, .02, .06, 8, c0, ye, .03), cylZ(.02, .02, .06, 8, c1, ye, .03), cylZ(.03, .03, .008, 8, c0, ye, .056), cylZ(.03, .03, .008, 8, c1, ye, .056), ...[.25, .5, .75].map(t => rb(.05, .06, .05, .008, c0 + (c1 - c0) * t, cy - .006, .025))] }; };
// headlight: bowl (axis +Z) with glass; returns { body, lens }
const lamp = (x, y, z) => ({ body: latZ([[0, -.085], [.035, -.078], [.066, -.05], [.082, -.01], [.087, .02], [.092, .022], [.092, .04], [.079, .04]], 20, x, y, z), lens: T(new THREE.SphereGeometry(.16, 16, 4, 0, 2 * PI, 0, .51), x, y, z + .038 - .16 * Math.cos(.51), PI / 2) });

// rotates a list of geometries about the X axis through point p (opened hatch, dipped gun)
const swing = (gs, p, ang) => { const m = new THREE.Matrix4().makeTranslation(p[0], p[1], p[2]).multiply(new THREE.Matrix4().makeRotationX(ang)).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2])); return gs.flat(4).filter(Boolean).map(g => g.applyMatrix4(m)); };
// hit in the armour on plate F at (x, y): black hole, torn rim of petals bent outward, soot above the hole (bin 'so' = cut-out by the mask)
function hitGeo(add, F, x, y, r = .06, sw = .8, shh = 1.0) { const R = M.rng(Math.round((x + 7) * 91 + (y + 3) * 57)), pet = [];
  for (let k = 0; k < 11; k++) { const a0 = k / 11 * 2 * PI, a1 = (k + .8) / 11 * 2 * PI, am = (a0 + a1) / 2, rt = r * (1.25 + R() * .5), zt = .025 + R() * .05; pet.push([[[x + r * Math.cos(a0), y + r * Math.sin(a0), .002], [x + r * Math.cos(a1), y + r * Math.sin(a1), .002], [x + rt * Math.cos(am), y + rt * Math.sin(am), zt]], [0, 0, 1]]); }
  add('mt', C_SOOT, on(F, T(new THREE.CircleGeometry(r * 1.02, 18), x, y, .003))); add('ir', C_SCOR, on(F, polys(pet), polys(pet.map(([q]) => [q, [0, 0, -1]])), latZ([[r, .003], [r * 1.32, .0], [r * 1.24, .012], [r * 1.04, .017], [r, .005]], 18, x, y, 0))); add('so', K0, on(F, new THREE.PlaneGeometry(sw, shh).translate(x, y + shh * .2, .0022))); }
// bent front fender: everything ahead of z = 2.40 is lifted and twisted outward (−X side)
const bendFender = g => { const q = g.attributes.position, c = Math.cos(-.55), sn = Math.sin(-.55); for (let i = 0; i < q.count; i++) { const z = q.getZ(i) - 2.40; if (z <= 1e-4) continue; const y = q.getY(i) - 1.052; q.setXYZ(i, q.getX(i) - .12 * z, 1.052 + y * c - z * sn, 2.40 + y * sn + z * c); } g.computeVertexNormals(); return g; };
// jerry can on a plate (local z = up): body, spout, pad; handle; strap
const jerry = (x, y) => ({ pa: [rb(.35, .17, .47, .035, x, y, .245), cylZ(.03, .03, .04, 10, x - .12, y, .49), rb(.40, .21, .02, .006, x, y, .01)], ps: [-.05, 0, .05].map(d => box(.15, .012, .012, x + .04, y + d, .492)).concat([box(.012, .12, .03, x - .035, y, .485), box(.012, .12, .03, x + .115, y, .485)]), strap: [box(.36, .18, .03, x, y, .30)] });

// ── HULL ──
function hullGeo(kind = 't34', V = {}) {
  const wr = !!V.wr, worn = !!V.worn, su = kind !== 't34', add = bins(), W = [], zF = zG(FY), zB = zR(FY), xd = xS(DKY), sh = [], shL = [];
  const strip = (a, b, out) => sh.push([[[-WT, a[1], a[0]], [WT, a[1], a[0]], [WT, b[1], b[0]], [-WT, b[1], b[0]]], out]);
  strip(P9, P0, [0, -1, 0]); strip(P0, P1, [0, -1, 1]); strip(P1, P2, [0, -.3, 1]); strip(P2, P3, [0, .3, 1]); strip(P3, [zF, FY], [0, 1, 1]);
  strip([zB, FY], P7, [0, 1, -1]); strip(P7, P8, [0, 0, -1]); strip(P8, P9, [0, -1, -1]);
  if (su) strip([zF, FY], [CF, SY], [0, 1, 1]);   // the glacis lip reaches the plane the casemate sits on
  sh.push([[[-WF, FY, zB], [WF, FY, zB], [xd, DKY, DK1], [-xd, DKY, DK1]], [0, 1, -1]]); shL.push([[[-WRF, RY, DK0], [WRF, RY, DK0], [xd, DKY, DK1], [-xd, DKY, DK1]], [0, 1, 0]]);
  sh.push(su ? [[[-WF, FY, DK0], [WF, FY, DK0], [WRF, RY, DK0], [-WRF, RY, DK0]], [0, 0, 1]] : [[[-WF, FY, zF], [WF, FY, zF], [WRF, RY, GZ], [-WRF, RY, GZ]], [0, 1, 1]]);   // SU: front bulkhead of the engine bay; T-34: upper glacis
  for (const s of [-1, 1]) sh.push([[P9, P0, P1, P2, P3, [zF, FY], [zB, FY], P7, P8].map(([z, y]) => [s * WT, y, z]), [s, 0, 0]],
    [[[s * WT, FY, zB], [s * WF, FY, zB], [s * WF, FY, zF], [s * WT, FY, zF]], [0, -1, 0]], [su ? [[s * WF, FY, DK0], [s * WRF, RY, DK0], [s * xd, DKY, DK1], [s * WF, FY, zB]] : [[s * WF, FY, zF], [s * WRF, RY, GZ], [s * WRF, RY, DK0], [s * xd, DKY, DK1], [s * WF, FY, zB]], [s, 1, 0]]);
  const pl = [...sh.map(([q, o]) => [q, o, K0]), ...shL.map(([q, o]) => [q, o, KL])]; if (!su) pl.push([[[-WRF, RY, GZ], [WRF, RY, GZ], [WRF, RY, DK0], [-WRF, RY, DK0]], [0, 1, 0], KL, true]);   // T-34 roof only for edge adjacency (the mesh has the ring opening)
  const bv = bevelPolys(pl, .015, KE); for (const [tn, g] of bv.tone) tn === KE ? add(worn ? 'ir' : 'pa', worn ? C_EDGE : K0, g) : add('pa', tn, g);
  if (!su) {
    const ri = bv.inset[pl.length - 1], rx = Math.max(...ri.map(v => v.x)), rz1 = Math.max(...ri.map(v => v.z)), rz0 = Math.min(...ri.map(v => v.z));
    const rs = new THREE.Shape(); rs.moveTo(-rx, -rz1); rs.lineTo(rx, -rz1); rs.lineTo(rx, -rz0); rs.lineTo(-rx, -rz0); rs.closePath(); const hp = new THREE.Path(); hp.absarc(0, -RING_Z, RR, 0, 2 * PI, true); rs.holes.push(hp);
    add('pa', KL, T(new THREE.ShapeGeometry(rs, 40), 0, RY, 0, -PI / 2));                                                             // roof with the turret opening
    add('pa', K0, T(lat([[.76, 0], [.76, .012], [RR, .012], [RR, -.05]], 40), 0, RY, RING_Z));                                        // turret ring
    add('ps', K0, [...Array(24)].map((_, k) => cyl(.013, .013, .012, 6, .82 * Math.cos(k * PI / 12), RY + .006, RING_Z + .82 * Math.sin(k * PI / 12))));
    // inside under the turret: dark shaft with a floor, a seat and boxes
    add('dk', K0, T(new THREE.CylinderGeometry(RR, RR, RY - .46, 36, 1, true), 0, (RY + .46) / 2, RING_Z), T(new THREE.CircleGeometry(RR, 36), 0, .46, RING_Z, -PI / 2),
      box(.34, .14, .52, -.24, .53, RING_Z - .12), box(.34, .14, .52, .24, .53, RING_Z - .12), box(.30, .06, .30, .26, .68, RING_Z + .34), box(.30, .30, .05, .26, .84, RING_Z + .50), box(.10, .34, .10, -.2, .63, RING_Z + .38));
    for (const s of [-1, 1]) welds(W, [s * WF, FY, zF], [s * WRF, RY, GZ], [s * WRF, RY, DK0], [s * xd, DKY, DK1], [s * WF, FY, zB]);
    welds(W, [-WRF, RY, GZ], [WRF, RY, GZ]); welds(W, [-WRF, RY, 1.42], [WRF, RY, 1.42]); welds(W, [-WRF, RY, -.50], [WRF, RY, -.50]);
    add('pa', K0, T(lat([[0, 0], [.12, 0], [.12, .014], [.10, .024], [.065, .06], [0, .068]], 20), 0, RY, 1.52)); add('ps', K0, [...Array(6)].map((_, k) => cyl(.01, .01, .01, 6, .105 * Math.cos(k * PI / 3), RY + .019, 1.52 + .105 * Math.sin(k * PI / 3))));   // ventilator mushroom ahead of the turret
    // rolled tarpaulin on the roof behind the turret
    add('mt', C_CANV, T(tarpGeo(1.3, .08), 0, RY + .084, -.635, 0, 0, PI / 2)); add('mt', C_LEATH, [-.42, .42].map(x => T(band(.082, .035), x, RY + .084, -.635, 0, 0, PI / 2))); add('ps', K0, [-.42, .42].map(x => box(.05, .012, .22, x, RY + .006, -.635)));
  } else {
    // SU: lip around the large rectangular opening, dark walls, floor, seats and ammunition racks
    const rm = new THREE.Shape(); rm.moveTo(-.96, -CF); rm.lineTo(.96, -CF); rm.lineTo(.96, -DK0); rm.lineTo(-.96, -DK0); rm.closePath(); const ho = new THREE.Path(); ho.moveTo(-OX, -OZ1); ho.lineTo(-OX, -OZ0); ho.lineTo(OX, -OZ0); ho.lineTo(OX, -OZ1); ho.closePath(); rm.holes.push(ho);
    add('pa', K0, T(new THREE.ShapeGeometry(rm), 0, SY, 0, -PI / 2));
    const iw = (a, b) => [[[a[0], SY, a[1]], [b[0], SY, b[1]], [b[0], .46, b[1]], [a[0], .46, a[1]]], [0, 0, 1]];
    add('dk', K0, polys([iw([-OX, OZ0], [OX, OZ0]), iw([OX, OZ0], [OX, OZ1]), iw([OX, OZ1], [-OX, OZ1]), iw([-OX, OZ1], [-OX, OZ0])]));
    add('mt', C_INN, polys([[[[-OX, .46, OZ0], [OX, .46, OZ0], [OX, .46, OZ1], [-OX, .46, OZ1]], [0, 1, 0]]]), box(.36, .06, .36, .45, .70, 1.80), box(.36, .30, .05, .45, .88, 1.60), box(.32, .06, .32, .50, .74, .75), box(.32, .26, .05, .50, .90, .58),
      box(.32, .06, .32, -.50, .74, .35), box(.32, .26, .05, -.50, .90, .18), box(.30, .06, .30, -.45, .70, -.35), box(.20, .42, 1.0, -.76, .67, 1.35), box(.20, .34, .80, .76, .63, -.25), box(.34, .30, .50, 0, .61, 1.45));
    for (const s of [-1, 1]) welds(W, [s * WF, FY, DK0], [s * WRF, RY, DK0], [s * xd, DKY, DK1], [s * WF, FY, zB]);
    welds(W, [-WRF, RY, DK0], [WRF, RY, DK0]);
    // antenna on the −X front fender: bracket, insulator, rod
    const ax = -1.25, az = 2.56; add('pa', K0, rb(.11, .02, .11, .006, ax, 1.062, az), cyl(.03, .04, .05, 12, ax, 1.097, az)); add('mt', C_RUB, cyl(.022, .03, .10, 12, ax, 1.172, az)); add('ir', C_IRON, cyl(.004, .008, 1.42, 6, ax, 1.932, az), cyl(.012, .012, .03, 8, ax, 1.235, az));
  }
  welds(W, [-xd, DKY, DK1], [xd, DKY, DK1]); welds(W, [-WT, P3[1], P3[0]], [WT, P3[1], P3[0]]); welds(W, [-WT, P1[1], P1[0]], [WT, P1[1], P1[0]]);
  // ── front: driver's hatch (+X), hull machine gun (−X), hooks, spare track links, nose bolts ──
  const Fg = frame([0, 1.12, zG(1.12)], [0, P3[0] - GZ, RY - .80]);
  if (!su) {
    add('pa', K0, on(Fg, rb(.68, .56, .02, .008, .40, .14, .01)));                                                                                                  // rim of the opening
    const sw = (...gs) => wr ? swing(gs, [0, .395, .045], -1.9) : gs;   // wreck: driver's hatch flipped up
    add('pa', KD, on(Fg, sw(rb(.60, .48, .034, .014, .40, .14, .037), rb(.13, .075, .05, .014, .26, .30, .075), rb(.13, .075, .05, .014, .54, .30, .075))));   // hatch standing 3 cm proud, periscope covers
    add('mt', C_SOOT, on(Fg, sw(box(.10, .004, .02, .26, .2605, .08), box(.10, .004, .02, .54, .2605, .08)), wr ? box(.56, .44, .004, .40, .14, .022) : []));
    add('ps', K0, on(Fg, cylX(.02, .11, 8, .22, .395, .045), cylX(.02, .11, 8, .58, .395, .045), sw(box(.05, .10, .012, .22, .335, .06), box(.05, .10, .012, .58, .335, .06), rail(.18, .40, -.03, .04, .011).translate(0, 0, .054),
      [[.14, -.06], [.66, -.06], [.14, .22], [.66, .22], [.40, -.07]].map(([x, y]) => hexb(x, y, .054, .013, .01))), [.10, .30, .50, .70].flatMap(x => [hexb(x, -.125, .02, .012, .01), hexb(x, .405, .02, .012, .01)])));
    add('ca', K0, on(Fg, latZ([[0, 0], [.19, 0], [.19, .022], [.165, .034], [.135, .04], [.12, .075], [.085, .115], [.04, .135], [0, .14]], 24, -.52, .02, 0)));     // armoured collar of the ball mount
    add('ps', K0, on(Fg, [...Array(8)].map((_, k) => hexb(-.52 + .172 * Math.cos(k * PI / 4 + .39), .02 + .172 * Math.sin(k * PI / 4 + .39), .022, .012, .01))));
    const mg = V3(-.52, .02, .11).applyMatrix4(Fg); add('pa', KD, cylZ(.034, .042, .10, 10, mg.x, mg.y + .005, mg.z + .04)); add('ir', C_IRON, cylZ(.016, .016, .26, 8, mg.x, mg.y + .005, mg.z + .15));
  }
  if (!su) {   // T-34 front: nose strip with bolts, drip rail above the hatch, 2 grab handles, bolts at the side edges, front fender struts
    add('pa', K0, on(Fg, rb(1.84, .035, .014, .005, 0, -.166, .007), rb(.74, .022, .03, .006, .40, .455, .015)));
    add('ps', K0, on(Fg, range(-.84, .85, .21).map(x => hexb(x, -.166, .014, .012, .01)), rail(.20, -.95, .34, .045, .012), rail(.20, .98, .30, .045, .012), [-1, 1].flatMap(s => [-.08, .14, .36, .58].map(y => hexb(s * (xS(1.12 + y * .4863) - .075), y, 0, .018, .014)))));
    for (const s of wr ? [1] : [-1, 1]) add('pa', K0, prof([[zG(1.052) - .005, 1.052], [2.84, 1.052], [zG(1.23) - .005, 1.23]], .012, 0).translate(s * 1.0, 0, 0)); }
  add('pa', K0, on(Fg, hook(.76, -.46), hook(-.76, -.46)));
  add('ps', K0, on(Fg, [-.76, .76].flatMap(x => [[-.035, -.075], [.035, -.075], [-.035, .01], [.035, .01]].map(([a, b]) => hexb(x + a, -.46 + b, .018, .009, .008)))));
  for (const x of [-.285, .285]) for (const y of [-.314, -.486]) { const l = linkGeo(.172, y < -.4 ? 1 : 0, false, false); add('ir', C_TRK, on(Fg, l.trk.map(g => T(g, x, y, .032, PI / 2)))); add('ir', C_RIB, on(Fg, l.rib.map(g => T(g, x, y, .032, PI / 2)))); }   // 4 spare track links
  add('pa', K0, on(Fg, box(1.16, .03, .062, 0, -.207, .031), box(1.16, .03, .062, 0, -.593, .031), box(.03, .36, .012, -.57, -.40, .006), box(.03, .36, .012, .57, -.40, .006), box(.03, .36, .012, 0, -.40, .006)));
  add('ps', K0, on(Fg, [-.5, -.17, .17, .5].flatMap(x => [hexb(x, -.207, .062, .013, .012), hexb(x, -.593, .062, .013, .012)])));
  add('ps', K0, on(frame([0, .775, 2.936], [0, .1, 1]), range(-.8, .81, .2).map(x => hexb(x, 0, 0, .017, .014))));
  // ── sides ──
  for (const s of [-1, 1]) { const F = frame([s * xS(1.24), 1.24, 0], [s * (RY - FY), WF - WRF, 0]), lx = z => -s * z, fw = -s, N = V3(s * (RY - FY), WF - WRF, 0).normalize();   // fw = local forward direction
    add('ps', K0, on(F, range(su ? -2.5 : -2.5, su ? -.95 : 2.2, .21).map(z => hexb(lx(z), -.238, 0, .012, .01))));
    if (su) {
      // round fuel drums in straps; the SU-122 carries a rolled tarpaulin instead of the rear drum on the −X side
      const zs = kind === 'su85' || s > 0 ? [-1.24, -2.03] : [-1.24], r = .145;
      for (const zc of zs) { add('pa', KD, on(F, T(drumGeo(.74, r), lx(zc), .11, r + .03, 0, 0, -PI / 2))); add('ir', C_IRON, on(F, [-.13, .13].map(d => T(band(r + .001, .04), lx(zc) + d, .11, r + .03, 0, 0, -PI / 2))));
        add('pa', K0, on(F, [-.13, .13].map(d => box(.05, .20, .09, lx(zc) + d, .11, .045)))); const c = V3(lx(zc) + fw * .2, .11, r + .03).applyMatrix4(F); add('ps', K0, cyl(.03, .03, .03, 10, c.x, c.y + r + .008, c.z)); }
      if (zs.length === 1) { const zc = -2.03, rt = .10; add('mt', C_CANV, on(F, T(tarpGeo(.72, rt), lx(zc), .09, rt + .012, 0, 0, -PI / 2))); add('mt', C_LEATH, on(F, [-.2, .2].map(d => T(band(rt + .003, .035), lx(zc) + d, .09, rt + .012, 0, 0, -PI / 2)))); add('ps', K0, on(F, [-.2, .2].map(d => box(.05, .22, .012, lx(zc) + d, .09, .006)))); }
      continue; }
    for (const z of [-.80, .62]) welds(W, [s * WF, FY, z], [s * WRF, RY, z]);
    add('dc', K0, dq(F, .32, lx(.15), .02, 0));                                                                                // hull number
    if (worn) { const pw = s > 0 ? .30 : .26, ph = s > 0 ? .26 : .22, py = s > 0 ? -.03 : .04, pc = (a, b) => V3(lx(.52) + a * pw / 2, py + b * ph / 2, .012).applyMatrix4(F).toArray(); add('ir', C_PATCH, on(F, rb(pw, ph, .012, .003, lx(.52), py, .006))); welds(W, pc(-1, -1), pc(1, -1), pc(1, 1), pc(-1, 1), pc(-1, -1)); }   // welded patch
    add('ps', K0, on(F, rail(.40, lx(1.25), .2), rail(.40, lx(-.35), .2)));                                                   // 2 grab handles
    // 2 square tanks at the rear: straps, brackets, cap
    for (const zc of [-1.27, -1.93]) { add('pa', KD, on(F, rb(.60, .30, .12, .03, lx(zc), 0, .085))); add('ps', KD, on(F, [-.19, .19].map(d => box(.04, .308, .128, lx(zc) + d, 0, .085)), cylZ(.035, .035, .03, 10, lx(zc) + fw * .2, .06, .15)));
      add('ps', K0, on(F, [-.19, .19].map(d => box(.06, .26, .025, lx(zc) + d, 0, .0125)))); }
    if (s > 0) {
      // +X side: headlight on a bracket, horn, tool box, saw, wooden block
      const b = V3(lx(1.97), -.02, 0).applyMatrix4(F), c = b.clone().addScaledVector(N, .125), lp = lamp(c.x, c.y, c.z); add('pa', KD, lp.body, on(F, cylZ(.016, .016, .10, 8, lx(1.97), -.02, .05), rb(.07, .07, .012, .004, lx(1.97), -.02, .006))); add('gl', K0, lp.lens);
      const h0 = V3(lx(2.16), -.16, 0).applyMatrix4(F), hc = h0.clone().addScaledVector(N, .058); add('pa', KD, latZ([[0, -.05], [.028, -.05], [.034, -.01], [.05, .02], [.062, .028], [.062, .036], [.045, .03], [0, .005]], 16, hc.x, hc.y, hc.z), on(F, cylZ(.012, .012, .05, 6, lx(2.16), -.16, .025)));
      add('pa', KD, wedge(s, .80, 1.70, .19), box(.012, .024, .92, s * 1.44, 1.256, 1.25)); add('ps', KD, wedge(s, .93, .96, .19, .004), wedge(s, 1.54, 1.57, .19, .004)); add('ir', C_IRON, [1.05, 1.45].map(z => box(.014, .05, .035, s * 1.507, 1.20, z)));
      const sc = lx(1.25), sy = .085; add('st', C_WEAR, on(F, sawGeo(.92).translate(sc, sy, .014))); add('mt', C_WOOD, on(F, [-.43, .43].map(d => cyl(.016, .016, .14, 8, sc + d, sy + .10, .017)))); add('ps', K0, on(F, [-.24, .24].map(d => rb(.03, .14, .022, .005, sc + d, sy, .011))));
      add('mt', C_WOOD, wedge(s, -.66, -.26, .13)); add('ir', C_IRON, wedge(s, -.60, -.57, .13, .004), wedge(s, -.35, -.32, .13, .004));
    } else {
      // −X side: steel cable with eyes on pegs, shovel, second box
      const cb = cableGeo(lx(2.0), lx(-.10), -.03, -.19); add('ir', C_IRON, on(F, cb.ir)); add('pa', K0, on(F, cb.pa));
      const sx = lx(1.2);
      add('mt', C_WOOD, on(F, T(new THREE.CylinderGeometry(.017, .017, .70, 8), sx - fw * .13, .05, .03, 0, 0, PI / 2), T(new THREE.SphereGeometry(.024, 8, 6), sx - fw * .48, .05, .03)));
      const sp = new THREE.Shape(); [[0, -.095], [.17, -.095], [.25, -.05], [.28, 0], [.25, .05], [.17, .095], [0, .095]].forEach(([a, b], i) => i ? sp.lineTo(fw * a, b) : sp.moveTo(fw * a, b)); sp.closePath();
      add('ir', C_IRON, on(F, new THREE.ExtrudeGeometry(sp, { depth: .008, bevelEnabled: false }).translate(sx + fw * .25, .05, .018), T(new THREE.CylinderGeometry(.02, .024, .12, 8), sx + fw * .22, .05, .03, 0, 0, PI / 2)));
      add('ps', K0, on(F, rb(.03, .07, .05, .006, sx - fw * .30, .05, .025), rb(.03, .07, .05, .006, sx + fw * .05, .05, .025)));
      add('pa', KD, wedge(s, -.85, -.20, .19), box(.012, .024, .67, s * 1.44, 1.256, -.525)); add('ps', KD, wedge(s, -.75, -.72, .19, .004), wedge(s, -.33, -.30, .19, .004)); add('ir', C_IRON, [-.65, -.40].map(z => box(.014, .05, .035, s * 1.507, 1.20, z)));
    } }
  // ── engine deck: engine hatch, side louvres, rear grille, bolts ──
  const Fd = frame([0, RY, DK0], [0, DK0 - DK1, DKY - RY], [0, 0, -1]), dp = (x, y) => V3(x, y, 0).applyMatrix4(Fd).toArray();
  add('pa', KD, on(Fd, rb(.62, .70, .04, .02, 0, .47, .02), rb(.36, .46, .035, .03, 0, .47, .055)));
  add('ps', K0, on(Fd, cylX(.022, .10, 8, -.2, .10, .03), cylX(.022, .10, 8, .2, .10, .03), box(.05, .12, .012, -.2, .17, .046), box(.05, .12, .012, .2, .17, .046), rail(.16, 0, .78, .035, .011).translate(0, 0, .04),
    [[-.27, .16], [.27, .16], [-.27, .47], [.27, .47], [-.27, .78], [.27, .78]].map(([x, y]) => hexb(x, y, .04, .012, .01)), range(-1, 1.01, .2).map(x => hexb(x, .035, 0, .013, .012)), range(-1, 1.01, .25).map(x => hexb(x, 1.545, 0, .013, .012))));
  for (const s of [-1, 1]) { add('pa', K0, on(Fd, box(.66, .035, .06, s * .72, .095, .03), box(.66, .035, .06, s * .72, 1.025, .03), box(.035, .965, .06, s * .405, .56, .03), box(.035, .965, .06, s * 1.035, .56, .03), box(.02, .93, .05, s * .72, .56, .025)));
    add('ps', K0, on(Fd, [...Array(12)].map((_, k) => box(.05, .895, .006, s * (.445 + k * .05), .56, .032, 0, s * .6, 0)), range(.16, 1.0, .14).map(y => hexb(s * 1.095, y, 0, .013, .012))));
    add('mt', C_SOOT, on(Fd, box(.60, .89, .004, s * .72, .56, .006))); }
  add('pa', K0, on(Fd, box(1.34, .035, .05, 0, 1.10, .025), box(1.34, .035, .05, 0, 1.50, .025), box(.035, .435, .05, -.652, 1.30, .025), box(.035, .435, .05, .652, 1.30, .025)));
  add('ir', C_IRON, on(Fd, [...Array(25)].map((_, k) => box(.006, .37, .008, -.60 + k * .05, 1.30, .036)), [...Array(8)].map((_, k) => box(1.27, .006, .008, 0, 1.125 + k * .05, .036))));
  add('mt', C_SOOT, on(Fd, box(1.27, .37, .004, 0, 1.30, .008)));
  welds(W, dp(-1.12, 1.063), dp(1.12, 1.063));
  if (worn) { const j = jerry(.93, 1.30); add('pa', KD, on(Fd, j.pa)); add('ps', KD, on(Fd, j.ps)); add('mt', C_LEATH, on(Fd, j.strap)); }   // jerry can in a rear corner of the deck
  // ── rear plate: round transmission hatch, two exhausts in armoured collars, hinges, bolts, hooks ──
  const Fr = frame([0, 1.08, zR(1.08)], [0, DK1 - P7[0], -(DKY - .80)]);
  add('pa', KD, on(Fr, latZ([[0, 0], [.27, 0], [.27, .02], [.245, .034], [.06, .046], [0, .048]], 32, 0, -.03, 0)));
  add('ps', K0, on(Fr, [...Array(12)].map((_, k) => hexb(.225 * Math.cos(k * PI / 6 + .26), -.03 + .225 * Math.sin(k * PI / 6 + .26), .028, .013, .012)), box(.07, .06, .045, -.10, .245, .0225), box(.07, .06, .045, .10, .245, .0225), cylX(.016, .30, 8, 0, .262, .04),
    rail(.14, 0, -.14, .04, .011).translate(0, 0, .04), range(-1, 1.01, .25).map(x => hexb(x, .365, 0, .014, .013)), range(-.8, .81, .2).map(x => hexb(x, -.375, 0, .014, .013))));
  add('pa', K0, on(Fr, hook(.72, -.28), hook(-.72, -.28)));
  for (const s of [-1, 1]) { add('pa', K0, on(Fr, rb(.27, .33, .016, .006, s * .56, .10, .008), box(.13, .05, .03, s * .50, -.345, .015), cylX(.016, .16, 8, s * .50, -.362, .022))); add('pa', KD, on(Fr, rb(.20, .26, .11, .04, s * .56, .10, .06)));
    add('ps', K0, on(Fr, [[-.105, -.135], [.105, -.135], [-.105, .135], [.105, .135]].map(([a, b]) => hexb(s * .56 + a, .10 + b, .016, .012, .01))));
    add('mt', C_RUST, on(Fr, T(new THREE.CylinderGeometry(.048, .048, .26, 14, 1, true), s * .56, -.03, .10, PI - .394, 0, 0))); add('mt', C_SOOT, on(Fr, T(new THREE.CylinderGeometry(.042, .042, .262, 12), s * .56, -.03, .10, PI - .394, 0, 0))); }
  if (su) for (const s of [-1, 1]) add('dc', K0, dq(Fr, .30, s * .98, .13, 0));                                              // SU: hull number on the rear plate (the drums cover the sides)
  // ── running gear on the hull: idler and drive wheels, axle stubs and arms of the road wheels, fenders ──
  for (const s of [-1, 1]) { const fl = g => (s > 0 ? g : g.rotateY(PI)), put = (k, c, list, y, z) => { if (list) add(k, c, list.map(g => fl(g).translate(s * TX, y, z))); }, I = idlerParts(), S = sprParts();
    put('pa', K0, I.pa, IDL.y, IDL.z); put('ps', K0, I.ps, IDL.y, IDL.z); put('pa', K0, S.pa, SPR.y, SPR.z); put('ps', K0, S.ps, SPR.y, SPR.z); put('st', C_WEAR, S.st, SPR.y, SPR.z);
    add('pa', K0, cylX(.055, .128, 12, s * .994, IDL.y, IDL.z), cylX(.20, .12, 20, s * .985, SPR.y, SPR.z));
    for (const z of WHEEL_Z) add('pa', K0, cylX(.05, .185, 12, s * 1.0225, WY, z), cylX(.055, .03, 16, s * .945, WY, z), box(.04, .08, .36, s * .955, WY + .08, z - .15, Math.atan2(.16, .30), 0, 0));
    const R = .33, cy = 1.052 - R, o = [[-2.955, .97], [-2.955, 1.052], [2.40, 1.052], [IDL.z, 1.052]], q = [[-2.943, .97], [-2.943, 1.040], [2.40, 1.040], [IDL.z, 1.040]], bf = g => (wr && s < 0 ? bendFender(g) : g);
    for (let a = 75; a >= 0; a -= 15) { const c = Math.cos(a * PI / 180), sn = Math.sin(a * PI / 180); o.push([IDL.z + R * c, cy + R * sn]); q.push([IDL.z + (R - .012) * c, cy + (R - .012) * sn]); }
    add('pa', K0, bf(crease(prof(o.concat(q.reverse()), .56, 0), .5).translate(s > 0 ? 1.505 - .28 : -1.505 + .28, 0, 0)), box(.012, .026, 5.355, s * 1.499, 1.039, -.2775));                                    // fender and its lip
    add('ps', K0, [-2.83].map(z => box(.52, .012, .03, s * 1.225, 1.058, z)), [1.5, 0, -1.5].map(z => box(.045, .05, .05, s * 1.482, 1.015, z)));
    // front fender: two pressed ribs and a lip along the arc, a row of bolts, rolled front edge
    const rp = (dr, z0) => { const a = [[z0, 1.052 + dr], [IDL.z, 1.052 + dr]], b = [[z0, 1.052], [IDL.z, 1.052]]; for (let an = 75; an >= 0; an -= 15) { const c = Math.cos(an * PI / 180), sn = Math.sin(an * PI / 180); a.push([IDL.z + (R + dr) * c, cy + (R + dr) * sn]); b.push([IDL.z + R * c, cy + R * sn]); } return a.concat(b.reverse()); };
    add('ps', K0, [[-.15, .15].map(dx => crease(prof(rp(.008, 2.53), .04, 0), .5).translate(s * (1.225 + dx), 0, 0)), crease(prof(rp(.006, 2.41), .014, 0), .5).translate(s * 1.498, 0, 0), crease(prof(rp(.006, 2.49), .014, 0), .5).translate(s * .952, 0, 0),
      range(-.2, .21, .1).map(dx => cyl(.009, .009, .008, 6, s * (1.225 + dx), 1.056, 2.50)), cylX(.011, .56, 8, s * 1.225, cy, IDL.z + R - .011)].flat(3).map(bf));                                                        // ribs and 3 struts
  }
  if (wr) hitGeo(add, frame([-WT, .70, .30], [-1, 0, 0]), 0, 0, .075, .6, .5);   // wreck: hit in the side of the tub by the fallen-off wheel
  add('ps', KW, W);
  return fin(add, AT.hull);
}

// ── cast shell: a rounded polygon (corners = arcs, straight runs between them) and its sweep from the bottom to the roof: rounded bottom, bulging cheeks (by the azimuth of the normal), rounded edge into the roof ──
function roundPoly(P, cuts, m = 6, e = 5) { const n = P.length, o = [], un = (a, b) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]); return [d[0] / l, d[1] / l]; };
  for (let i = 0; i < n; i++) { const p = P[i], a = P[(i + n - 1) % n], b = P[(i + 1) % n], c = cuts[i], da = un(p, a), db = un(p, b), A = [p[0] + da[0] * c, p[1] + da[1] * c], B = [p[0] + db[0] * c, p[1] + db[1] * c];
    for (let k = 0; k <= m; k++) { const t = k / m, u = 1 - t; o.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
    const cb = cuts[(i + 1) % n], B2 = [b[0] - db[0] * cb, b[1] - db[1] * cb]; for (let k = 1; k < e; k++) o.push([B[0] + (B2[0] - B[0]) * k / e, B[1] + (B2[1] - B[1]) * k / e]); }
  return o; }
function shell(Bo, To, y0, y1, { rf = .09, rb0 = .04, belly = 0, cheek = 0, nf = 6, nw = 6 } = {}) { const n = Bo.length, H = y1 - y0, hs = [];
  for (let j = 0; j <= 3; j++) { const a = j / 3 * PI / 2; hs.push([y0 + rb0 * (1 - Math.cos(a)), rb0 * (1 - Math.sin(a))]); }
  for (let j = 1; j < nw; j++) hs.push([y0 + rb0 + (H - rb0 - rf) * j / nw, 0]);
  for (let j = 0; j <= nf; j++) { const a = j / nf * PI / 2; hs.push([y1 - rf + rf * Math.sin(a), rf * (1 - Math.cos(a))]); }
  const rings = hs.map(([y, ins]) => { const t = (y - y0) / H, P = Bo.map((b, i) => [b[0] + (To[i][0] - b[0]) * t, b[1] + (To[i][1] - b[1]) * t]), bl = Math.pow(Math.max(0, Math.sin(PI * t)), .7); let cx = 0, cz = 0; for (const q of P) { cx += q[0] / n; cz += q[1] / n; }
    return [y, P.map((q, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; let nx = b[1] - a[1], nz = -(b[0] - a[0]); const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * (q[0] - cx) + nz * (q[1] - cz) < 0) { nx = -nx; nz = -nz; }
      const az = Math.abs(Math.atan2(nx, nz)) * 180 / PI, k = (belly + cheek * M.sst(8, 32, az) * (1 - M.sst(70, 94, az))) * bl - ins; return [q[0] + nx * k, q[1] + nz * k]; })]; });
  const pos = [], idx = [], R = rings.length; for (const [y, P] of rings) for (const q of P) pos.push(q[0], y, q[1]);
  for (let r = 0; r < R - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  const mk = ix => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  let g = mk(idx); const k = 6 * n, nr = g.attributes.normal; if (nr.getX(k) * pos[k * 3] + nr.getZ(k) * pos[k * 3 + 2] < 0) { const rv = []; for (let i = 0; i < idx.length; i += 3) rv.push(idx[i], idx[i + 2], idx[i + 1]); g = mk(rv); }
  const top = rings[R - 1][1], bot = rings[0][1];
  return { wall: g, top, roof: polys([[top.map(q => [q[0], y1, q[1]]), [0, 1, 0]]]), floor: polys([[bot.map(q => [q[0], y0, q[1]]), [0, -1, 0]]]) }; }

// ── T-34 TURRET: cast; flat sides with the number and the star, bulging cheeks at the front, rounded bottom and roof edge; mantlet = cast shield + bolted F-34 gun sleeve ──
function turretGeo(V = {}) {
  const wr = !!V.wr, add = bins(), W = [], Z0 = RING_Z, Bf = [.36, .80], Bs = [.76, .25], Br = [.62, -.92], Tf = [.26, .50], Ts = [.48, .20], Tr = [.371, -.713], H = TYT - TYB;   // plan of the bottom and the roof [x, z from the ring axis]
  const bp = (q, s = 1) => [s * q[0], TYB, Z0 + q[1]], tp = (q, s = 1) => [s * q[0], TYT, Z0 + q[1]], loop = (f, s, r) => [f, s, r, [-r[0], r[1]], [-s[0], s[1]], [-f[0], f[1]]], cb = [.26, .30, .26], ct = [.15, .18, .16];
  const sh = shell(roundPoly(loop(Bf, Bs, Br), [...cb, ...cb.slice().reverse()], 8, 4), roundPoly(loop(Tf, Ts, Tr), [...ct, ...ct.slice().reverse()], 8, 4), TYB, TYT, { rf: .09, rb0: .04, cheek: .085 });
  add('ca', K0, sh.wall.translate(0, 0, Z0), sh.floor.translate(0, 0, Z0), T(lat([[.62, 0], [.795, 0], [.81, .02], [.80, .045], [.72, .07]], 44), 0, TYB, Z0)); add('pa', KL, sh.roof.translate(0, 0, Z0));   // shell, collar at the ring, roof plate
  for (let i = 0; i < sh.top.length; i += 2) { const a = sh.top[i], b = sh.top[(i + 2) % sh.top.length]; W.push(weld([a[0], TYT, Z0 + a[1]], [b[0], TYT, Z0 + b[1]], .011)); }   // roof weld
  // seams between the flat sides and the cast corners
  const un = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]; }, at = (pb, pt, y, s) => { const t = (y - TYB) / H; return [s * (pb[0] + (pt[0] - pb[0]) * t), y, Z0 + pb[1] + (pt[1] - pb[1]) * t]; };
  for (const s of [-1, 1]) for (const [pb, pt] of [[un(Bs, Br, cb[1]), un(Ts, Tr, ct[1])], [un(Br, Bs, cb[2]), un(Tr, Ts, ct[2])]]) add('ca', K0, weld(at(pb, pt, TYB + .05, s), at(pb, pt, TYT - .10, s), .008));
  // mantlet: cast shield (axis X), bolted recoil-gear sleeve with side plates, barrel
  const pv = [0, GY - .02, Z0 + .66], gun = (k, c, ...gs) => add(k, c, wr ? swing(gs, pv, .09) : gs);   // wreck: gun dipped
  gun('ca', K0, latX([[0, -.27], [.19, -.26], [.255, -.225], [.285, -.17], [.285, .17], [.255, .225], [.19, .26], [0, .27]], 28, 0, GY - .02, Z0 + .66), rb(.26, .30, .52, .045, 0, GY - .03, Z0 + 1.17));
  gun('pa', K0, rb(.32, .40, .03, .01, 0, GY - .03, Z0 + .945), rb(.22, .24, .02, .008, 0, GY - .03, Z0 + 1.44), cylZ(.09, .09, .05, 20, 0, GY, Z0 + 1.47),
    latZ([[.074, Z0 + 1.45], [.074, Z0 + 1.62], [.066, Z0 + 1.64], [.057, MUZ - .14], [.064, MUZ - .12], [.064, MUZ], [.040, MUZ], [.040, MUZ - .12]], 22, 0, GY, 0));
  gun('ps', K0, [[-.125, -.165], [.125, -.165], [-.125, .165], [.125, .165], [-.125, 0], [.125, 0], [0, -.165], [0, .165]].map(([x, y]) => hexb(x, GY - .03 + y, Z0 + .96, .015, .013)));
  for (const s of [-1, 1]) { const Fm = frame([s * .13, GY - .03, Z0 + 1.19], [s, 0, 0]); gun('pa', KD, on(Fm, rb(.36, .22, .014, .005, 0, 0, .007))); gun('ps', K0, on(Fm, [[-.15, -.08], [.15, -.08], [-.15, .08], [.15, .08]].map(([x, y]) => hexb(x, y, .014, .015, .012)))); }
  gun('pa', KD, cylZ(.034, .034, .07, 10, -.235, GY + .03, Z0 + .925), rb(.07, .09, .06, .01, .235, GY + .05, Z0 + .925));                                           // coaxial machine gun, sight
  gun('mt', C_SOOT, T(new THREE.CircleGeometry(.04, 14), 0, GY, MUZ - .12), T(new THREE.CircleGeometry(.02, 10), -.235, GY + .03, Z0 + .961), box(.035, .05, .004, .235, GY + .05, Z0 + .956));
  // roof: large hatch with hinges and a periscope, ventilator dome, periscopic sight, 4 lifting eyes
  const hs = new THREE.Shape(); [[-.31, -.02], [.31, -.02], [.20, .54], [-.20, .54]].forEach(([x, y], i) => i ? hs.lineTo(x, y) : hs.moveTo(x, y)); hs.closePath();
  const lid = (...gs) => wr ? swing(gs, [0, TYT + .03, Z0 + .045], 1.25) : gs;   // wreck: large hatch flipped forward
  add('pa', KD, lid(T(new THREE.ExtrudeGeometry(hs, { depth: .022, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelOffset: -.008, bevelSegments: 1 }), 0, TYT + .008, Z0, -PI / 2), rb(.13, .07, .11, .015, .11, TYT + .073, Z0 - .15)),
    cyl(.055, .055, .05, 14, .25, TYT + .025, Z0 + .19), rb(.10, .145, .09, .012, .25, TYT + .1225, Z0 + .19));
  if (wr) add('mt', C_SOOT, T(new THREE.ShapeGeometry(hs), 0, TYT + .004, Z0, -PI / 2));
  add('pa', K0, T(lat([[0, 0], [.115, 0], [.115, .012], [.10, .02], [.07, .055], [0, .065]], 20), 0, TYT, Z0 + .27));
  add('mt', C_SOOT, lid(box(.09, .022, .004, .11, TYT + .08, Z0 - .093)), box(.07, .03, .004, .25, TYT + .15, Z0 + .236));
  add('ps', K0, cylX(.02, .09, 8, -.19, TYT + .03, Z0 + .045), cylX(.02, .09, 8, .19, TYT + .03, Z0 + .045), lid(box(.05, .012, .12, -.19, TYT + .044, Z0 - .03), box(.05, .012, .12, .19, TYT + .044, Z0 - .03),
    on(frame([0, TYT + .038, Z0 - .40], [0, 1, 0], [0, 0, -1]), rail(.16, 0, 0, .035, .011)), [[-.25, -.06], [.25, -.06], [-.17, -.48], [.17, -.48], [-.21, -.27], [.21, -.27]].map(([x, z]) => cyl(.011, .011, .01, 6, x, TYT + .043, Z0 + z))),
    [...Array(6)].map((_, k) => cyl(.01, .01, .01, 6, .095 * Math.cos(k * PI / 3), TYT + .017, Z0 + .27 + .095 * Math.sin(k * PI / 3))),
    [[.20, .34], [-.20, .34], [.25, -.50], [-.25, -.50]].map(([x, z]) => T(new THREE.TorusGeometry(.028, .009, 6, 12), x, TYT + .02, Z0 + z, 0, PI / 2, 0)));
  // flat sides: star in front, number behind, vision slit, pistol port plug, 2 grab handles
  for (const s of [-1, 1]) { const q = [bp(Bs, s), bp(Br, s), tp(Tr, s), tp(Ts, s)].map(v => V3(...v)), o = q[0].clone().add(q[1]).add(q[2]).add(q[3]).multiplyScalar(.25), n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize(); if (n.x * s < 0) n.negate();
    const F = frame(o.toArray(), n.toArray()), fx = f => -s * f;
    add('dc', K0, dq(F, .27, fx(.13), -.02, 1, 1), dq(F, .34, fx(-.165), -.02, 0));
    add('pa', KD, on(F, rb(.15, .05, .03, .008, fx(.18), .20, .015), latZ([[0, 0], [.05, 0], [.05, .012], [.032, .03], [0, .034]], 14, fx(.19), -.25, 0))); add('mt', C_SOOT, on(F, box(.10, .012, .004, fx(.18), .20, .031)));
    add('ps', K0, on(F, rail(.22, fx(-.13), .30), rail(.22, fx(.17), .30))); if (wr && s < 0) hitGeo(add, F, fx(-.02), -.27, .055, .44, .56); }
  // rear wall: bolted door, grab handle
  { const q = [bp(Br), bp(Br, -1), tp(Tr, -1), tp(Tr)].map(v => V3(...v)), o = q[0].clone().add(q[1]).add(q[2]).add(q[3]).multiplyScalar(.25), n = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).normalize(); if (n.z > 0) n.negate();
    const F = frame(o.toArray(), n.toArray()), d = [rail(.24, 0, .24)]; for (const x of [-.18, -.06, .06, .18]) d.push(hexb(x, .075, .03, .013, .012), hexb(x, -.195, .03, .013, .012)); add('pa', KD, on(F, rb(.44, .34, .03, .012, 0, -.06, .015))); add('ps', K0, on(F, d)); }
  // bottom: steel ring collar and the dark inside
  add('st', C_STEEL, T(lat([[.60, -.005], [.60, -.09], [.67, -.09], [.67, 0]], 40), 0, TYB, Z0)); add('dk', K0, T(new THREE.CircleGeometry(.60, 36), 0, TYB - .006, Z0, PI / 2));
  add('ps', KW, W);
  return fin(add, AT.turret);
}

// shovel on a plate (local x along, fw = forward): handle, spade blade, 2 clips
const shovel = (sx, y, fw) => { const sp = new THREE.Shape(); [[0, -.095], [.17, -.095], [.25, -.05], [.28, 0], [.25, .05], [.17, .095], [0, .095]].forEach(([a, b], i) => i ? sp.lineTo(fw * a, b) : sp.moveTo(fw * a, b)); sp.closePath();
  return { wood: [T(new THREE.CylinderGeometry(.017, .017, .70, 8), sx - fw * .13, y, .03, 0, 0, PI / 2), T(new THREE.SphereGeometry(.024, 8, 6), sx - fw * .48, y, .03)], iron: [new THREE.ExtrudeGeometry(sp, { depth: .008, bevelEnabled: false }).translate(sx + fw * .25, y, .018), T(new THREE.CylinderGeometry(.02, .024, .12, 8), sx + fw * .22, y, .03, 0, 0, PI / 2)],
    clip: [rb(.03, .07, .05, .006, sx - fw * .30, y, .025), rb(.03, .07, .05, .006, sx + fw * .05, y, .025)] }; };

// ── SU-85 / SU-122 CASEMATE (part 'turret'): superstructure on the T-34 chassis, plates with bevelled edges; the lower edge lies on the plane y = SY, a dark face underneath ──
function caseGeo(kind, V = {}) {
  const wr = !!V.wr, worn = !!V.worn, K = SU[kind], add = bins(), W = [], xr = xC(RY), yc = (SY + CRY) / 2, C50 = Math.cos(50 * PI / 180), C20 = Math.cos(20 * PI / 180);
  const pl = [[[[-WF, SY, CF], [WF, SY, CF], [CW, CRY, CFT], [-CW, CRY, CFT]], [0, 1, 1], K0], [[[-WF, SY, DK0], [WF, SY, DK0], [xr, RY, DK0], [-xr, RY, DK0]], [0, 0, -1], K0], [[[-xr, RY, DK0], [xr, RY, DK0], [CW, CRY, CRT], [-CW, CRY, CRT]], [0, 0, -1], K0],
    [[[-CW, CRY, CFT], [CW, CRY, CFT], [CW, CRY, CRT], [-CW, CRY, CRT]], [0, 1, 0], KL]];
  for (const s of [-1, 1]) pl.push([[[s * WF, SY, CF], [s * WF, SY, DK0], [s * xr, RY, DK0], [s * CW, CRY, CRT], [s * CW, CRY, CFT]], [s, 0, 0], K0]);
  for (const [tn, g] of bevelPolys(pl, .016, KE).tone) tn === KE ? add(worn ? 'ir' : 'pa', worn ? C_EDGE : K0, g) : add('pa', tn, g);
  add('dk', K0, polys([[[[-WF + .012, SY + .004, DK0 + .012], [WF - .012, SY + .004, DK0 + .012], [WF - .012, SY + .004, CF - .012], [-WF + .012, SY + .004, CF - .012]], [0, -1, 0]]]));
  for (const s of [-1, 1]) { welds(W, [s * xC(SY + .02), SY + .02, zC(SY + .02)], [s * CW, CRY, CFT], [s * CW, CRY, CRT], [s * xr, RY, DK0], [s * xC(SY + .02), SY + .02, DK0]);
    for (const z of [.62, -.28]) welds(W, [s * xC(SY + .02), SY + .02, z], [s * CW, CRY, z]);                                                                       // vertical welds of the side plates
    add('ps', K0, range(CRT + .1, CFT - .08, .2).map(z => cyl(.013, .013, .012, 6, s * (CW - .055), CRY + .006, z))); }
  welds(W, [-CW, CRY, CFT], [CW, CRY, CFT]); welds(W, [-CW, CRY, CRT], [CW, CRY, CRT]); welds(W, [-CW, CRY, .12], [CW, CRY, .12]);
  // front: driver's hatch on the +X side, headlight on the −X side, row of bolts at the lip
  const Ff = frame([0, yc, zC(yc)], [0, T50, 1]), fy = y => (y - yc) / C50, hy = fy(1.42), hxp = kind === 'su122' ? .88 : .80;
  const sw = (...gs) => wr ? swing(gs, [0, hy + .245, .045], -1.9) : gs;   // wreck: driver's hatch flipped up
  add('pa', K0, on(Ff, rb(.64, .54, .02, .008, hxp, hy, .01))); add('pa', KD, on(Ff, sw(rb(.56, .46, .034, .014, hxp, hy, .037), rb(.13, .075, .05, .014, hxp - .13, hy + .15, .075), rb(.13, .075, .05, .014, hxp + .13, hy + .15, .075))));
  add('mt', C_SOOT, on(Ff, sw(box(.10, .004, .02, hxp - .13, hy + .1105, .08), box(.10, .004, .02, hxp + .13, hy + .1105, .08)), wr ? box(.52, .42, .004, hxp, hy, .022) : []));
  add('ps', K0, on(Ff, cylX(.02, .10, 8, hxp - .18, hy + .245, .045), cylX(.02, .10, 8, hxp + .18, hy + .245, .045), sw(box(.05, .10, .012, hxp - .18, hy + .185, .06), box(.05, .10, .012, hxp + .18, hy + .185, .06), rail(.16, hxp, hy - .16, .04, .011).translate(0, 0, .054)),
    range(-1.3, 1.31, .2).map(x => hexb(x, fy(SY + .07), 0, .013, .012))));
  { const b = V3(-1.0, fy(1.30), 0).applyMatrix4(Ff), N = V3(0, T50, 1).normalize(), c = b.clone().addScaledVector(N, .14), lp = lamp(c.x, c.y, c.z); add('pa', KD, lp.body, on(Ff, cylZ(.016, .016, .11, 8, -1.0, fy(1.30), .055), rb(.07, .07, .012, .004, -1.0, fy(1.30), .006))); add('gl', K0, lp.lens); }
  const hatch = (x, z, w = .62, d = .56, open = 0) => { const lid = (...gs) => open ? swing(gs, [0, CRY + .02, z + d / 2 + .01], open) : gs;   // wreck: hatch flipped forward
    add('pa', KD, lid(rb(w, .03, d, .012, x, CRY + .015, z))); if (open) add('mt', C_SOOT, box(w - .06, .004, d - .06, x, CRY + .004, z));
    add('ps', K0, cylX(.02, .10, 8, x - w * .3, CRY + .02, z + d / 2 + .01), cylX(.02, .10, 8, x + w * .3, CRY + .02, z + d / 2 + .01), lid(box(.05, .012, .10, x - w * .3, CRY + .036, z + d / 2 - .05), box(.05, .012, .10, x + w * .3, CRY + .036, z + d / 2 - .05),
    on(frame([x, CRY + .03, z - d * .25], [0, 1, 0], [0, 0, -1]), rail(.14, 0, 0, .035, .011)), [[-1, -1], [1, -1], [-1, .4], [1, .4]].map(([a, b]) => cyl(.011, .011, .01, 6, x + a * (w / 2 - .04), CRY + .035, z + b * (d / 2 - .04))))); };
  const dome = (x, z, h) => add('pa', K0, T(lat([[0, 0], [.105, 0], [.105, .02], [.07, h - .008], [0, h]], 20), x, CRY, z));
  const sight = (x, z) => { add('pa', KD, rb(.13, .08, .13, .02, x, CRY + .04, z)); add('mt', C_SOOT, box(.085, .026, .004, x, CRY + .048, z + .066)); };
  if (kind === 'su85') {
    // 85 mm D-5S gun: oval bolted collar, cast ball with a hood, sleeve and a long stepped barrel; slightly off the axis toward −X
    const gx = K.gx, gy = K.gy, zp = zC(gy), MZ = K.muz, lyc = fy(gy - .052), hc = [gx, gy - .03, zp + .08];
    add('ca', K0, on(Ff, latZ([[0, 0], [1, 0], [1, .03], [.94, .05], [0, .05]], 36).scale(.51, .53, 1).translate(gx, lyc, 0)),
      new THREE.SphereGeometry(1, 28, 16).scale(.42, .41, .42).translate(...hc), new THREE.SphereGeometry(1, 28, 8, 0, 2 * PI, 0, 1.0).scale(.455, .445, .455).rotateX(-.22).translate(...hc),
      new THREE.TorusGeometry(.8415, .032, 8, 28).rotateX(PI / 2).translate(0, .5403, 0).scale(.455, .445, .455).rotateX(-.22).translate(...hc),
      latZ([[.19, zp + .42], [.19, zp + .58], [.17, zp + .60], [.17, zp + .68], [.12, zp + .70]], 22, gx, gy, 0));
    add('ps', K0, on(Ff, [...Array(16)].map((_, k) => hexb(gx + .472 * Math.cos(k * PI / 8 + .2), lyc + .492 * Math.sin(k * PI / 8 + .2), .03, .016, .014))), T(new THREE.TorusGeometry(.035, .011, 6, 12), gx, gy + .425, zp - .02, 0, PI / 2, 0));
    add('pa', K0, latZ([[.12, zp + .69], [.105, zp + 1.02], [.085, zp + 1.04], [.068, zp + 1.12], [.058, MZ - .10], [.066, MZ - .09], [.066, MZ], [.045, MZ], [.045, MZ - .14]], 22, gx, gy, 0)); add('pa', KD, rb(.07, .09, .10, .01, gx - .16, gy - .15, zp + .52));
    add('mt', C_SOOT, T(new THREE.CircleGeometry(.045, 14), gx, gy, MZ - .14));
    // roof: commander's cupola on the −X side with vision blocks and a hatch, loader's hatch, sight cover, ventilator
    add('pa', K0, T(lat([[0, 0], [.30, 0], [.30, .12], [.275, .15], [0, .15]], 24), -.52, CRY, .10)); add('pa', KD, T(lat([[0, 0], [.22, 0], [.22, .02], [0, .02]], 20), -.52, CRY + .15, .10), rb(.09, .04, .08, .01, -.52, CRY + .19, .16));
    add('ps', K0, cylX(.018, .12, 8, -.52, CRY + .16, .33), rail(.12, 0, 0, .028, .01).rotateX(-PI / 2).translate(-.52, CRY + .17, -.02), [...Array(10)].map((_, k) => cyl(.011, .011, .01, 6, -.52 + .335 * Math.cos(k * PI / 5), CRY + .005, .10 + .335 * Math.sin(k * PI / 5))));
    add('pa', K0, T(lat([[.30, 0], [.35, 0], [.35, .012], [.30, .012]], 24), -.52, CRY, .10));
    for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 6; add('mt', C_SOOT, T(new THREE.BoxGeometry(.11, .022, .012), -.52 + .301 * Math.sin(a), CRY + .08, .10 + .301 * Math.cos(a), 0, a, 0)); }
    hatch(.42, -.22, .62, .56, wr ? 1.3 : 0); sight(.50, .74); dome(.12, .64, .06);
  } else {
    // 122 mm M-30S howitzer: rounded cast shield with two ribs and a hood, square sleeve, short thick barrel, recoil cylinder above it; on the axis
    const gy = K.gy, y0 = gy - .36, y1 = gy + .36, zf = zC(y0) + .17, MZ = K.muz, l0 = fy(y0), l1 = fy(y1), arc = (cz, cy, r, a0, a1, n = 6) => [...Array(n + 1)].map((_, k) => { const a = (a0 + (a1 - a0) * k / n) * PI / 180; return [cz + r * Math.cos(a), cy + r * Math.sin(a)]; });
    const pf = [[zC(y0) - .02, y0], ...arc(zf - .12, y0 + .12, .12, -90, 0), ...arc(zf - .26, y1 - .26, .26, 0, 90), [zC(y1) - .02, y1]], big = pf.map(([a, b]) => [zf - .4 + (a - zf + .4) * 1.05, gy + (b - gy) * 1.05]);
    add('ca', K0, prof(pf, 1.0, .09, 5), [-.27, .27].map(x => prof(big, .06, .012).translate(x, 0, 0)), rb(.46, .52, .28, .07, 0, gy + .04, zf + .08));
    add('pa', KD, rb(.98, .036, .50, .016, 0, y1 + .016, zf - .50));
    add('pa', K0, latZ([[.165, zf + .20], [.165, zf + .30], [.13, zf + .32], [.13, MZ - .10], [.142, MZ - .09], [.142, MZ], [.07, MZ], [.07, MZ - .18]], 26, 0, gy, 0), latZ([[0, zf + .10], [.08, zf + .10], [.08, zf + .34], [.065, zf + .38], [0, zf + .39]], 18, 0, gy + .215, 0),
      on(Ff, box(1.18, .05, .03, 0, l0 - .045, .015), box(1.18, .05, .03, 0, l1 + .045, .015), box(.05, l1 - l0 + .14, .03, -.565, (l0 + l1) / 2, .015), box(.05, l1 - l0 + .14, .03, .565, (l0 + l1) / 2, .015)));
    for (const s of [-1, 1]) { const z0 = zf - .28, bz = (z, y) => hexb(-s * (z - z0), y, 0, .02, .016); add('ps', K0, on(frame([s * .50, gy, z0], [s, 0, 0]), bz(zf - .52, .12), bz(zf - .35, .12), bz(zf - .18, .12), bz(zf - .27, -.14), bz(zf - .15, -.14)), on(Ff, range(l0 - .02, l1 + .03, .2).map(y => hexb(s * .565, y, .03, .014, .012)))); }
    add('ps', K0, on(Ff, range(-.5, .51, .2).flatMap(x => [hexb(x, l0 - .045, .03, .014, .012), hexb(x, l1 + .045, .03, .014, .012)])), [[-.16, -.15], [.16, -.15], [-.16, .23], [.16, .23]].map(([x, y]) => hexb(x, gy + y, zf + .22, .016, .014)), [-.38, 0, .38].flatMap(x => [cyl(.012, .012, .012, 6, x, y1 + .04, zf - .31), cyl(.012, .012, .012, 6, x, y1 + .04, zf - .69)]));
    add('mt', C_SOOT, T(new THREE.CircleGeometry(.07, 16), 0, gy, MZ - .18));
    // roof: panoramic sight cover at the front on the +X side, two hatches, ventilator; no cupola
    sight(.55, .62); hatch(-.42, -.22, .62, .56, wr ? 1.3 : 0); hatch(.45, -.25, .50, .50, wr ? .5 : 0); dome(-.20, .58, .05);
  }
  // sides: number, star at the front, pistol port plugs, vision slits, grab handles, hanging hooks, row of bolts at the lip; +X side: 3 spare track links and a tool rack (crowbar, shovel), −X side: steel cable
  for (const s of [-1, 1]) { const F = frame([s * xC(yc), yc, .50], [s, T20, 0]), lx = z => -s * (z - .50), vs = [[1.25, .22], [-.45, .03]];
    add('dc', K0, dq(F, .52, lx(.15), -.03, 0), dq(F, .40, lx(.98), -.03, 1, 1));
    add('pa', KD, on(F, (s > 0 ? [-.50] : [1.45, -.50]).map(z => latZ([[0, 0], [.055, 0], [.055, .012], [.035, .03], [0, .034]], 14, lx(z), -.26, 0)), vs.map(([z, y]) => rb(.20, .075, .05, .012, lx(z), y, .025)))); add('mt', C_SOOT, on(F, vs.map(([z, y]) => box(.13, .014, .004, lx(z), y, .051))));
    add('ps', K0, on(F, rail(.50, lx(.18), .47), rail(.36, lx(.90), .47), rail(.30, lx(-.48), .30), range(-.66, 2.25, .21).map(z => hexb(lx(z), (SY + .06 - yc) / C20, 0, .013, .012)), vs.flatMap(([z, y]) => [hexb(lx(z) - .115, y, 0, .012, .01), hexb(lx(z) + .115, y, 0, .012, .01)]),
      [.58, -.52].map(z => tube([[lx(z) - .05, .56, 0], [lx(z) - .042, .56, .05], [lx(z), .56, .066], [lx(z) + .042, .56, .05], [lx(z) + .05, .56, 0]], .011, 10, 6))));
    if (s > 0) { for (const z of [1.34, 1.512, 1.684]) { const l = linkGeo(.172, z > 1.4 && z < 1.6 ? 1 : 0, false, false), tf = g => T(T(g, 0, 0, 0, PI / 2), lx(z), -.30, .032, 0, 0, PI / 2); add('ir', C_TRK, on(F, l.trk.map(tf))); add('ir', C_RIB, on(F, l.rib.map(tf))); }   // 3 spare track links
      add('pa', K0, on(F, box(.56, .03, .062, lx(1.512), -.01, .031), box(.56, .03, .062, lx(1.512), -.59, .031))); add('ps', K0, on(F, [-.2, 0, .2].flatMap(d => [hexb(lx(1.512) + d, -.01, .062, .013, .012), hexb(lx(1.512) + d, -.59, .062, .013, .012)])));
      const sv = shovel(lx(.30), -.50, -s); add('mt', C_WOOD, on(F, sv.wood)); add('ir', C_IRON, on(F, sv.iron, T(new THREE.CylinderGeometry(.013, .013, 1.15, 6), lx(.25), -.38, .03, 0, 0, PI / 2))); add('ps', K0, on(F, sv.clip, [-.15, .65].map(z => rb(.03, .06, .05, .006, lx(z), -.38, .025)))); }
    else { const cb = cableGeo(lx(1.9), lx(-.25), -.33, -.47); add('ir', C_IRON, on(F, cb.ir)); add('pa', K0, on(F, cb.pa)); if (wr) hitGeo(add, F, lx(.58), .12, .07, .72, .92); } }
  // rear wall: bolted door, grab handle
  { const F = frame([0, 1.84, DK0 + (1.84 - RY) * (CRT - DK0) / (CRY - RY)], [0, CRT - DK0, -(CRY - RY)]), d = [rail(.30, 0, .30), cylX(.018, .10, 8, -.18, .19, .03), cylX(.018, .10, 8, .18, .19, .03)];
    for (const x of [-.24, -.08, .08, .24]) d.push(hexb(x, .15, .03, .013, .012), hexb(x, -.19, .03, .013, .012)); add('pa', KD, on(F, rb(.56, .40, .03, .012, 0, -.02, .015))); add('ps', K0, on(F, d));
    if (kind === 'su85') { const rt = .065, tyl = (1.555 - 1.84) / Math.cos(12 * PI / 180); add('mt', C_CANV, on(F, T(tarpGeo(1.0, rt), 0, tyl, rt + .012, 0, 0, -PI / 2))); add('mt', C_LEATH, on(F, [-.3, .3].map(x => T(band(rt + .003, .035), x, tyl, rt + .012, 0, 0, -PI / 2)))); add('ps', K0, on(F, [-.3, .3].map(x => box(.05, .17, .012, x, tyl, .006)))); } }   // SU-85: rolled tarpaulin under the door
  add('ps', KW, W);
  return fin(add, AT[kind]);
}

// ── V-2 ENGINE: V12, cylinder heads with covers, intake and exhaust manifolds (rust), pump, copper pipes, bed ──
function engineGeo() {
  const add = bins(), E = [0, .95, -1.6];
  add('pa', K0, rb(.52, .36, 1.12, .03, 0, -.20, .02), rb(.52, .56, .05, .02, 0, -.11, .605), latZ([[0, -.63], [.30, -.63], [.34, -.615], [.34, -.56], [.30, -.545], [0, -.545]], 28, 0, -.06, 0));   // crankcase, front cover, flywheel housing
  add('pa', KD, rb(.36, .07, .90, .02, 0, -.395, .02));                                                                                                                                             // oil sump
  for (const x of [-.30, .30]) { add('pa', KD, box(.07, .05, 1.10, x, -.405, .02)); for (const z of [-.36, .40]) add('pa', K0, box(.12, .05, .14, x, -.33, z)); }                                     // bed
  add('st', C_STEEL, T(new THREE.TorusGeometry(.325, .012, 6, 28), 0, -.06, -.626), box(.09, .06, .60, 0, .19, 0), latZ([[0, 0], [.085, 0], [.085, .045], [.05, .068], [0, .072]], 16, 0, -.30, .63), cyl(.045, .045, .15, 12, -.34, -.10, .30));
  add('ir', C_IRON, rb(.12, .07, .92, .02, 0, .13, 0), cylZ(.055, .055, .24, 14, .335, -.17, .32)); for (const z of [-.22, .22]) add('ir', C_IRON, cyl(.05, .05, .10, 12, 0, .21, z), cyl(.066, .066, .016, 12, 0, .264, z));
  add('ps', K0, [...Array(10)].map((_, k) => hexb(.21 * Math.cos(k * PI / 5), -.11 + .21 * Math.sin(k * PI / 5), .63, .012, .01)));
  for (const s of [-1, 1]) { const c = d => [s * (.09 + .5 * d), -.04 + .866 * d], rz = -s * PI / 6, o = d => { const b = c(.13); return [b[0] + s * .866 * d, b[1] - .5 * d]; };
    add('pa', KL, rb(.20, .26, 1.04, .02, ...c(.13), 0, 0, 0, rz)); add('st', C_STEEL, rb(.22, .075, 1.08, .03, ...c(.295), 0, 0, 0, rz), [-.36, 0, .36].map(z => rb(.15, .02, .30, .008, ...c(.338), z, 0, 0, rz)));                                                       // cylinder block, valve cover
    for (let k = 0; k < 6; k++) { const z = -.45 + k * .18; add('st', C_CU, cyl(.024, .024, .024, 10, ...c(.345), z, 0, 0, rz), tube([[s * .045, .20, z], [s * .09, .268, z], [s * .14, .275, z]], .006, 6, 5));
      add('st', C_WEAR, cyl(.011, .011, .012, 6, ...c(.339), z + .09, 0, 0, rz)); add('mt', C_RUST, cyl(.025, .025, .08, 8, ...o(.13), z, 0, 0, -s * 2 * PI / 3)); }
    add('mt', C_RUST, cylZ(.035, .035, 1.0, 12, ...o(.19), -.02), tube([[...o(.19), -.50], [s * .33, -.01, -.575], [s * .365, .06, -.61], [s * .395, .15, -.615]], .035, 10, 8));                  // exhaust manifold
    add('st', C_CU, tube([[s * .33, .205, -.48], [s * .33, .205, .52], [s * .30, .10, .652], [s * .22, -.20, .672], [s * .09, -.30, .678]], .018, 24, 6));                                        // water pipe to the pump
    add('ps', K0, range(-.45, .46, .18).map(z => box(.012, .30, .02, s * .266, -.20, z + .09)), range(-.45, .5, .105).map(z => cylX(.011, .012, 6, s * .264, -.355, z)));                             // ribs and bolts of the crankcase
    add('dc', K0, dq(frame([s * .262, -.20, .02], [s, 0, 0]), .33, 0, 0, 0)); }
  add('dc', K0, dq(frame([0, -.03, .632], [0, 0, 1]), .30, 0, 0, 0), dq(frame([0, -.06, -.632], [0, 0, -1]), .40, 0, 0, 0));
  return fin(add, AT.engine, E);
}

// ── GEARBOX with ribs, flywheel with fan, side clutches and brake drums ──
function gearboxGeo() {
  const add = bins(), B = [0, .82, -2.56], pr = [[.24, -.24], [.24, .22], [-.02, .22], [-.24, .02], [-.24, -.20], [-.18, -.24]];   // housing profile [z, y]: rear top corner chamfered under the rear plate
  add('pa', K0, prof(pr, .60), cyl(.04, .04, .03, 10, .19, .235, .0)); add('pa', KD, [-.21, -.07, .07, .21].map(x => prof(pr.map(([a, b]) => [a * 1.06, (b + .01) * 1.06 - .01]), .028, 0).translate(x, 0, 0)), rb(.36, .016, .18, .006, -.02, .228, .12));
  add('ps', K0, [[-.2, -.15], [.2, -.15], [-.2, .12], [.2, .12], [0, .16], [0, -.18]].map(([x, y]) => hexb(x, y, .24, .014, .012)), [[-.17, .05], [.13, .05], [-.17, .19], [.13, .19]].map(([x, z]) => cyl(.011, .011, .01, 6, x, .241, z)));
  // flywheel with fan at the input (engine axis), blades in a ring
  add('st', C_STEEL, cylZ(.10, .10, .05, 20, 0, .07, .268), [...Array(6)].map((_, k) => hexb(.075 * Math.cos(k * PI / 3), .07 + .075 * Math.sin(k * PI / 3), .293, .011, .008)));
  add('ir', C_IRON, cylZ(.30, .30, .012, 36, 0, .07, .25), latZ([[.29, .256], [.305, .256], [.305, .30], [.29, .30], [.29, .256]], 36, 0, .07, 0), [...Array(18)].map((_, k) => { const a = k / 18 * 2 * PI; return T(new THREE.BoxGeometry(.10, .008, .042), .24 * Math.cos(a), .07 + .24 * Math.sin(a), .277, 0, 0, a + .35); }));
  for (const s of [-1, 1]) { add('st', C_STEEL, cylX(.19, .27, 28, s * .435, -.02, -.03), cylX(.05, .28, 12, s * .71, -.02, -.03), cylX(.09, .03, 16, s * .84, -.02, -.03)); add('ir', C_IRON, cylX(.197, .09, 28, s * .44, -.02, -.03), box(.05, .07, .10, s * .44, .19, -.03)); }
  add('ir', C_IRON, cylX(.065, .30, 14, .05, .285, .10), box(.08, .10, .10, -.17, .27, .12), cylZ(.012, .012, .13, 6, -.17, .29, .235));
  return fin(add, AT.gearbox, B);
}

let _g = null, _s = null; const GC = new Map(), vg = (k, f) => { if (!GC.has(k)) GC.set(k, f()); return GC.get(k); };
export function _geosSU() { if (!_s) { const h85 = hullGeo('su85'); _s = { hull: h85, hull85: h85, hull122: hullGeo('su122'), su85: caseGeo('su85'), su122: caseGeo('su122') }; } return _s; }
export function _geos() { if (!_g) _g = { hull: hullGeo('t34'), turret: turretGeo(), engine: engineGeo(), gearbox: gearboxGeo(), wheel: wheelGeo(), track: trackGeo() }; return _g; }
// running gear of the wreck (same for all three kinds): wheels without rubber, the fallen-off wheel lying flat, smoked wheels, broken track
const _wreckRun = () => vg('wreckRun', () => { const w = _geos().wheel, b = wheelGeo(true), tr = trackWreckGeo(); DIMS.wreck.trackAt = [...tr.at];
  return { bareL: shade(b.nwL, C_BURN), sootL: shade(w.nwL, C_SMOKE), outNw: w.nwL.clone().rotateZ(-PI / 2), outMt: w.mtL.clone().rotateZ(-PI / 2), track: tr }; });

// ── materials ──
const MC = new Map(), memo = (k, f) => { if (!MC.has(k)) MC.set(k, f()); return MC.get(k); }, hx = c => '#' + c.getHexString();
const stdM = (k, o) => memo(k, () => new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, ...o })), matteM = () => stdM('tk_matte', { metalness: 0, roughness: .86, envMapIntensity: .6 });
// atlas 1024 × 512: stencil number on the left (286 px high), red star on the right; background = base colour; mask = white signs on black (alphaMap of the decals); worn = faded colours and peeled spots
function atlas(ctx, n, bg, mask = false, worn = false) {
  const wc = new THREE.Color(PAL.stencil).multiplyScalar(.86), rc = new THREE.Color(PAL.star).multiplyScalar(.8); if (worn && !mask) { const b = new THREE.Color(bg); wc.multiplyScalar(.8).lerp(b, .3); rc.multiplyScalar(.8).lerp(b, .3); }
  const white = mask ? '#ffffff' : hx(wc), red = mask ? '#ffffff' : hx(rc);
  return (ctx?.util?.canvasTex || canvasTex)(1024, 512, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = white; g.font = '900 400px "Arial Black", Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const s = String(n), m = g.measureText(s), bw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, bh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, k = 286 / bh;
    g.save(); g.translate(256, 256); g.scale(k, k); g.fillText(s, m.actualBoundingBoxLeft - bw / 2, bh / 2 - m.actualBoundingBoxDescent); g.restore();
    g.fillStyle = bg; if (n === 1) g.fillRect(96, 256 - 143 + 172, 320, 9); else g.fillRect(251, 96, 10, 320);                                  // stencil bridge
    g.fillStyle = red; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 92 : 240; g.lineTo(768 + r * Math.cos(a), 266 + r * Math.sin(a)); } g.closePath(); g.fill();
    if (mask && worn) { const R = M.rng(n * 31 + 7); g.fillStyle = '#000000'; for (let i = 0; i < 420; i++) { const r = 2 + R() * R() * 16; g.fillRect(R() * w, R() * h, r, r * (.4 + R())); } } }, { aniso: 16 });
}
// rolled plate: gentle waviness; casting: coarse grain (normal + roughness); UVs are in metres
const plateTex = () => memo('plate', () => M.bake(256, (u, v) => { const a = M.pn(u, v, 3, 11), b = M.pn(u, v, 30, 5); return [1, 1, 1, a * .8 + b * .2, .44 + b * .12 + a * .08]; }, { strength: 1.2, rep: [.8, .8], rough: true }));
const castTex = () => memo('cast', () => M.bake(256, (u, v) => { const a = M.pn(u, v, 24, 3), b = M.pn(u, v, 7, 9); return [1, 1, 1, a * .7 + b * .3, .56 + a * .24]; }, { strength: 3.2, rep: [2.2, 2.2], rough: true }));
// war-worn paint surface (2 m tile): wear = faded areas and chips to bare metal, burn = burnt patches (soot, rust, peeled edges); the paint colour is baked into the texture
const skinTex = (hex, deep, burn, wear) => memo(`skin${hex}${deep}${burn}${wear}`, () => { const c0 = new THREE.Color(hex).multiplyScalar(deep).convertLinearToSRGB(), pc = [c0.r, c0.g, c0.b], soot = M.rgb('#15110f'), rust = M.rgb('#3d2417'), rustW = M.rgb('#4a3a30'), metal = M.rgb('#77767a');
  return M.bake(512, (u, v) => { const n1 = M.pn(u, v, 4, 21), n2 = M.pn(u, v, 13, 4), n3 = M.pn(u, v, 46, 8); let c = pc, h = .5, r = .66;
    if (wear > 0) { const fade = .22 + M.sst(.46, .70, n1) * .38, chip = Math.max(M.sst(.605, .645, n3 * .7 + n2 * .3), M.sst(.655, .685, n2 * .6 + n1 * .4)) * wear; c = M.mixc(c, [c[0] * .82 + .16, c[1] * .82 + .16, c[2] * .82 + .14], fade); c = M.mixc(c, M.mixc(metal, rustW, M.sst(.55, .75, n3) * .6), chip); h -= chip * .35; r += (.5 - r) * chip + fade * .12; }
    if (burn > 0) { const b = M.sst(.64 - burn * .29, .72 - burn * .29, n1 * .65 + n2 * .35), edge = b * (1 - b) * 4, ru = M.sst(.52, .66, n2 * .6 + n3 * .4); c = M.mixc([c[0] * .62, c[1] * .58, c[2] * .52], M.mixc(soot, rust, ru * .55), b); c = M.mixc(c, rust, edge * .6); h += (n3 - .5) * .5 * b - edge * .25; r += (.94 - r) * b; }
    return [c[0], c[1], c[2], h, r]; }, { strength: 2.2, rep: [.5, .5], rough: true }); });
// soot around a hit: mask with a ragged edge, hole at (0.5, 0.3), smoke rising up
const sootTex = () => memo('sootT', () => M.bake(256, (u, v) => { const dx = (u - .5) / .5, dy = v - .3, d = Math.hypot(dx, dy > 0 ? dy / .68 : dy / .28), den = (1 - d) + (M.pn(u, v, 7, 6) - .5) * .7, a = Math.pow(Math.min(1, Math.max(0, den * 1.5 - .1 + (M.hash2(u * 977, v * 613) - .5) * 1.15)), .4545); return [a, a, a, 0, 1]; }));
function mats(ctx, n, hex, fresh, deep, wreck = 0) {
  return memo(`m${n}${hex}${fresh}${deep}${wreck}`, () => { const old = !fresh || wreck > 0, base = M.paint(hex, { rough: .5, coat: fresh ? .3 : .12, coatRough: .35, deep }), bg = hx(base.color);   // satin paint; the 3 shades come from vertex colours (K0, KD, KL)
    const mk = (src, tex, ns, coat) => { const m = src.clone(); m.vertexColors = true; m.clearcoat = coat; m.clearcoatRoughness = .35; if (tex) { m.normalMap = tex.normalMap; m.normalScale = new THREE.Vector2(ns, ns); m.roughnessMap = tex.roughnessMap; m.roughness = fresh ? 1 : 1.3; } return m; };
    const paint = mk(base, plateTex(), .3, fresh ? .3 : .12), cast = mk(base, castTex(), .7, fresh ? .14 : .06), gray = mk(M.paint('#8b9299', { rough: .42, coat: .5 }), null, 0, .4);
    if (old) { const sk = skinTex(hex, deep, Math.round(wreck * 4) / 4, wreck > 0 ? .5 : 1); for (const m of [paint, cast]) { m.map = sk.map; m.color.set(0xffffff); m.clearcoat = wreck > 0 ? 0 : .05; }   // worn machine and wreck: paint from the texture
      paint.normalMap = sk.normalMap; paint.normalScale = new THREE.Vector2(.8, .8); paint.roughnessMap = sk.roughnessMap; paint.roughness = 1; cast.roughness = wreck > 0 ? 1.5 : 1.3; }
    const num = (b, off, vc, tex = false, bgc = bg) => { const m = b.clone(); m.color.set(0xffffff); m.vertexColors = vc; if (!tex) { m.normalMap = null; m.roughnessMap = null; m.roughness = b === gray ? .42 : fresh ? .5 : .66; } m.map = memo(`a${n}${bgc}${old}`, () => atlas(ctx, n, bgc, false, old));
      if (off) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; m.alphaMap = memo(`am${n}${old}`, () => atlas(ctx, n, '#000000', true, old)); m.alphaTest = .5; } return m; };
    const numW = num(paint, false, true), numWB = numW.clone(); numWB.roughness = 1; numWB.envMapIntensity = .3; numWB.specularIntensity = .15; numWB.clearcoat = 0;   // numWB = burnt wheels of the wreck
    return { paint, cast, gray, num: num(paint, true, false, true), numC: num(cast, true, false, true), numW, numWB, numG: num(gray, true, false, false, hx(gray.color)),
      iron: stdM('tk_iron', { metalness: .5, roughness: .6, envMapIntensity: .9 }), steel: stdM('tk_steel', { metalness: 1, roughness: .46, envMapIntensity: 1 }), matte: matteM(),
      lens: memo('tk_lens', () => new THREE.MeshPhysicalMaterial({ color: '#6f8088', metalness: .5, roughness: .12, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.4 })),
      soot: memo('tk_soot', () => new THREE.MeshStandardMaterial({ color: '#130f0d', roughness: 1, metalness: 0, envMapIntensity: .3, alphaMap: sootTex().map, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })),
      dark: memo('dark', () => new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .92, metalness: 0, envMapIntensity: .4, side: THREE.DoubleSide })) }; });
}

export function parts(ctx, { kind = 't34', n = 1, hex = PAL.t34[0], fresh = true, deep = .52, wreck = 0 } = {}) {
  if (kind !== 't34' && !SU[kind]) throw new Error('t34.parts: unknown kind ' + kind);
  const wr = wreck > 0, V = { wr, worn: !fresh && !wr }, g = _geos(), su = kind === 't34' ? null : _geosSU(), wk = wr ? _wreckRun() : null;
  const hull = V.wr || V.worn ? vg(`h${kind}${V.wr}${V.worn}`, () => hullGeo(kind, V)) : su ? (kind === 'su85' ? su.hull85 : su.hull122) : g.hull;
  const tur = V.wr || (V.worn && su) ? vg(`t${kind}${V.wr}${V.worn}`, () => su ? caseGeo(kind, V) : turretGeo(V)) : su ? su[kind] : g.turret, m = mats(ctx, n, hex, fresh, deep, wreck), out = [];
  const add = (ty, i, at, list) => { const obj = new THREE.Group(); obj.name = `${kind}_${n}_${ty}${i}`;
    for (const [geo, mat, cast = true] of list) if (geo) { const me = new THREE.Mesh(geo, mat); me.castShadow = cast; me.receiveShadow = true; obj.add(me); } out.push({ ty, i, obj, at: [...at] }); };
  const std = (q, pa = m.paint, dc = m.num) => [[q.pa, pa], [q.ps, pa, false], [q.ca, m.cast], [q.ir, m.iron], [q.st, m.steel], [q.mt, m.matte], [q.gl, m.lens, false], [q.dk, m.dark], [q.so, m.soot, false], [q.dc, dc, false]];
  add('hull', 0, hull.at, std(hull));
  add('turret', 0, tur.at, std(tur, m.paint, su ? m.num : m.numC));
  add('engine', 0, g.engine.at, std(g.engine, m.gray, m.numG));
  add('gearbox', 0, g.gearbox.at, std(g.gearbox, m.gray, m.numG));
  for (let side = 0; side < 2; side++) for (let k = 0; k < 5; k++) { const at0 = [(side ? 1 : -1) * TX, WY, WHEEL_Z[k]];
    if (wr && !side) { if (DIMS.wreck.bare.includes(k)) add('wheel', k, at0, [[wk.bareL, m.numWB]]); else if (k === DIMS.wreck.out) add('wheel', k, DIMS.wreck.outAt, [[wk.outNw, m.numW], [wk.outMt, m.matte]]); else add('wheel', k, at0, [[wk.sootL, m.numWB], [g.wheel.mtL, m.matte]]); }   // wreck: the hit side
    else add('wheel', side * 5 + k, at0, side ? [[g.wheel.nw, m.numW], [g.wheel.mt, m.matte]] : [[g.wheel.nwL, m.numW], [g.wheel.mtL, m.matte]]); }
  for (let side = 0; side < 2; side++) { if (wr && !side) add('track', 0, wk.track.at, [[wk.track.ir, m.iron], [wk.track.st, m.steel]]); else add('track', side, [(side ? 1 : -1) * TX, g.track.at[1], g.track.at[2]], [[g.track.ir, m.iron], [g.track.st, m.steel]]); }
  return out;
}

// ── LOD for distance: the whole machine in the machine frame (origin on the ground under the middle of the hull) as two meshes (paint, matte), ~3k triangles; wreck > 0 = burnt, the −X track flat on the ground, no middle wheel on that side, gun dipped, hatch open ──
function lodGeo(kind, wr) {
  const su = kind !== 't34', add = bins(), zF = zG(FY), zB = zR(FY), xd = xS(DKY), sh = [], R = M.rng(kind.length * 7 + (wr ? 3 : 1)), pt = c => wr ? [c[0] * (.24 + R() * .16), c[1] * (.2 + R() * .12), c[2] * (.17 + R() * .1)] : c, C_TK = lin('#2b2a28'), C_STAR = lin(PAL.star).map(v => v * (wr ? .35 : .8));
  const strip = (a, b, out) => sh.push([[[-WT, a[1], a[0]], [WT, a[1], a[0]], [WT, b[1], b[0]], [-WT, b[1], b[0]]], out]);
  strip(P9, P0, [0, -1, 0]); strip(P0, P1, [0, -1, 1]); strip(P1, P3, [0, 0, 1]); strip(P3, [zF, FY], [0, 1, 1]); strip([zB, FY], P7, [0, 1, -1]); strip(P7, P9, [0, -1, -1]);
  sh.push([[[-WF, FY, zB], [WF, FY, zB], [xd, DKY, DK1], [-xd, DKY, DK1]], [0, 1, -1]], [[[-WRF, RY, DK0], [WRF, RY, DK0], [xd, DKY, DK1], [-xd, DKY, DK1]], [0, 1, 0]]);
  if (!su) sh.push([[[-WF, FY, zF], [WF, FY, zF], [WRF, RY, GZ], [-WRF, RY, GZ]], [0, 1, 1]], [[[-WRF, RY, GZ], [WRF, RY, GZ], [WRF, RY, DK0], [-WRF, RY, DK0]], [0, 1, 0]]);
  for (const s of [-1, 1]) sh.push([[P9, P0, P1, P3, [zF, FY], [zB, FY], P7].map(([z, y]) => [s * WT, y, z]), [s, 0, 0]], [[[s * WT, FY, zB], [s * WF, FY, zB], [s * WF, FY, zF], [s * WT, FY, zF]], [0, -1, 0]],
    [su ? [[s * WF, FY, DK0], [s * WRF, RY, DK0], [s * xd, DKY, DK1], [s * WF, FY, zB]] : [[s * WF, FY, zF], [s * WRF, RY, GZ], [s * WRF, RY, DK0], [s * xd, DKY, DK1], [s * WF, FY, zB]], [s, 1, 0]]);
  add('pa', pt(K0), polys(sh));
  // tracks (a band with a hole extruded to 0.55 wide), wheels, fenders
  const arc = (cz, cy, r, a0, a1, n = 5) => [...Array(n + 1)].map((_, k) => { const a = (a0 + (a1 - a0) * k / n) * PI / 180; return [cz + r * Math.cos(a), cy + r * Math.sin(a)]; });
  const out = [[-2.2, 0], [2.2, 0], ...arc(IDL.z, IDL.y, IDL.r + TT, -70, 95), [2.0, WY + WR + TT], [-2.0, WY + WR + TT], ...arc(SPR.z, SPR.y, SPR.r + TT, 85, 250)], inn = out.map(([z, y]) => [z * .975, .5 + (y - .5) * .86]);
  for (const s of [-1, 1]) { if (wr && s < 0) add('mt', C_TK, box(.55, .04, 7.4, -TX - .15, .02, 1.1, 0, -.06, 0));
    else { const sp = new THREE.Shape(); out.forEach(([z, y], i) => i ? sp.lineTo(z, y) : sp.moveTo(z, y)); sp.closePath(); const hp = new THREE.Path(); inn.forEach(([z, y], i) => i ? hp.lineTo(z, y) : hp.moveTo(z, y)); hp.closePath(); sp.holes.push(hp);
      add('mt', C_TK, new THREE.ExtrudeGeometry(sp, { depth: .55, bevelEnabled: false }).translate(0, 0, -.275).rotateY(-PI / 2).translate(s * TX, 0, 0)); }
    WHEEL_Z.forEach((z, k) => { const hit = wr && s < 0; if (hit && k === 2) return; if (!(hit && (k === 1 || k === 3))) add('mt', C_RUB, cylX(WR, .33, 14, s * TX, WY, z)); add('pa', pt(hit ? KD : K0), cylX(.335, .345, 10, s * TX, WY, z), cylX(.11, .38, 8, s * TX, WY, z)); });
    add('pa', pt(K0), cylX(IDL.r, .30, 12, s * TX, IDL.y, IDL.z), cylX(SPR.r, .32, 12, s * TX, SPR.y, SPR.z));
    const Rf = .33, cy = 1.052 - Rf, o = [[-2.955, .97], [-2.955, 1.052], [2.40, 1.052], [IDL.z, 1.052]], q = [[-2.943, .97], [-2.943, 1.040], [2.40, 1.040], [IDL.z, 1.040]];
    for (let a = 60; a >= 0; a -= 30) { const c = Math.cos(a * PI / 180), sn = Math.sin(a * PI / 180); o.push([IDL.z + Rf * c, cy + Rf * sn]); q.push([IDL.z + (Rf - .012) * c, cy + (Rf - .012) * sn]); }
    const fg = prof(o.concat(q.reverse()), .56, 0).translate(s * 1.225, 0, 0); add('pa', pt(K0), wr && s < 0 ? bendFender(fg) : fg); }
  // sides: T-34 tanks or SU drums; rear plate: exhausts
  for (const s of [-1, 1]) { const F = frame([s * xS(1.24), 1.24, 0], [s * (RY - FY), WF - WRF, 0]); for (const zc of su ? [-1.24, -2.03] : [-1.27, -1.93]) add('pa', pt(KD), on(F, su ? T(new THREE.CylinderGeometry(.145, .145, .74, 8), -s * zc, .11, .175, 0, 0, -PI / 2) : box(.60, .30, .12, -s * zc, 0, .085))); }
  add('pa', pt(KD), on(frame([0, 1.08, zR(1.08)], [0, DK1 - P7[0], -(DKY - .80)]), box(.20, .26, .12, .56, .10, .06), box(.20, .26, .12, -.56, .10, .06)));
  const star = (F, x, y, r) => { const sp = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, rr = i % 2 ? r * .383 : r; i ? sp.lineTo(rr * Math.cos(a), rr * Math.sin(a)) : sp.moveTo(rr * Math.cos(a), rr * Math.sin(a)); } sp.closePath(); add('mt', C_STAR, on(F, new THREE.ShapeGeometry(sp).translate(x, y, .012))); };
  if (!su) { const Z0 = RING_Z, Bf = [.36, .80], Bs = [.76, .25], Br = [.62, -.92], Tf = [.26, .50], Ts = [.48, .20], Tr = [.371, -.713], loop = (f, s, r) => [f, s, r, [-r[0], r[1]], [-s[0], s[1]], [-f[0], f[1]]], cb = [.26, .30, .26], ct = [.15, .18, .16];
    const shl = shell(roundPoly(loop(Bf, Bs, Br), [...cb, ...cb.slice().reverse()], 3, 1), roundPoly(loop(Tf, Ts, Tr), [...ct, ...ct.slice().reverse()], 3, 1), TYB, TYT, { rf: .09, rb0: .04, cheek: .085, nf: 2, nw: 2 });
    add('pa', pt(K0), shl.wall.translate(0, 0, Z0), shl.roof.translate(0, 0, Z0), shl.floor.translate(0, 0, Z0));
    const gun = [rb(.50, .52, .30, .08, 0, GY - .02, Z0 + .72), box(.26, .30, .52, 0, GY - .03, Z0 + 1.17), cylZ(.06, .068, MUZ - Z0 - 1.4, 8, 0, GY, (MUZ + Z0 + 1.4) / 2)]; add('pa', pt(K0), wr ? swing(gun, [0, GY - .02, Z0 + .66], .09) : gun);
    add('pa', pt(KD), wr ? swing([box(.60, .03, .56, 0, TYT + .02, Z0 - .26)], [0, TYT + .03, Z0 + .045], 1.25) : box(.60, .03, .56, 0, TYT + .02, Z0 - .26), box(.10, .15, .09, .25, TYT + .12, Z0 + .19));
    for (const s of [-1, 1]) { const qq = [[s * Bs[0], TYB, Z0 + Bs[1]], [s * Br[0], TYB, Z0 + Br[1]], [s * Tr[0], TYT, Z0 + Tr[1]], [s * Ts[0], TYT, Z0 + Ts[1]]].map(v => V3(...v)), o = qq[0].clone().add(qq[1]).add(qq[2]).add(qq[3]).multiplyScalar(.25), n = qq[1].clone().sub(qq[0]).cross(qq[3].clone().sub(qq[0])).normalize(); if (n.x * s < 0) n.negate(); star(frame(o.toArray(), n.toArray()), -s * .13, -.02, .125); }
  } else { const K = SU[kind], xr = xC(RY), yc = (SY + CRY) / 2, gy = K.gy, zp = zC(gy), MZ = K.muz, pl = [[[[-WF, SY, CF], [WF, SY, CF], [CW, CRY, CFT], [-CW, CRY, CFT]], [0, 1, 1]], [[[-WF, SY, DK0], [WF, SY, DK0], [xr, RY, DK0], [-xr, RY, DK0]], [0, 0, -1]], [[[-xr, RY, DK0], [xr, RY, DK0], [CW, CRY, CRT], [-CW, CRY, CRT]], [0, 0, -1]], [[[-CW, CRY, CFT], [CW, CRY, CFT], [CW, CRY, CRT], [-CW, CRY, CRT]], [0, 1, 0]]];
    for (const s of [-1, 1]) { pl.push([[[s * WF, SY, CF], [s * WF, SY, DK0], [s * xr, RY, DK0], [s * CW, CRY, CRT], [s * CW, CRY, CFT]], [s, 0, 0]]); star(frame([s * xC(yc), yc, .50], [s, T20, 0]), -s * .48, -.03, .19); }
    add('pa', pt(K0), polys(pl));
    if (kind === 'su85') add('pa', pt(K0), new THREE.SphereGeometry(1, 10, 6).scale(.42, .41, .42).translate(K.gx, gy - .03, zp + .08), cylZ(.058, .12, MZ - zp - .45, 8, K.gx, gy, (MZ + zp + .45) / 2), cyl(.30, .30, .15, 10, -.52, CRY + .075, .10));
    else { const zf = zC(gy - .36) + .17; add('pa', pt(K0), rb(1.0, .72, .62, .12, 0, gy, zf - .31), box(.46, .52, .28, 0, gy + .04, zf + .08), cylZ(.14, .13, MZ - zf - .2, 8, 0, gy, (MZ + zf + .2) / 2)); }
    if (wr) add('pa', pt(KD), swing([box(.62, .03, .56, kind === 'su85' ? .42 : -.42, CRY + .015, -.22)], [0, CRY + .02, .07], 1.3)); }
  return fin(add, [0, 0, 0]);
}
export function lod(ctx, { kind = 't34', hex = PAL.t34[0], wreck = 0, deep = .52 } = {}) {
  if (kind !== 't34' && !SU[kind]) throw new Error('t34.lod: unknown kind ' + kind);
  const g = vg(`lod${kind}${wreck > 0}`, () => lodGeo(kind, wreck > 0)), pm = memo(`lodp${hex}${deep}`, () => { const m = M.paint(hex, { rough: .5, coat: .3, coatRough: .35, deep }).clone(); m.vertexColors = true; m.clearcoatRoughness = .35; return m; });
  const grp = new THREE.Group(); grp.name = `lod_${kind}`; for (const [geo, mat] of [[g.pa, pm], [g.mt, matteM()]]) if (geo) { const me = new THREE.Mesh(geo, mat); me.castShadow = true; me.receiveShadow = true; grp.add(me); } return grp;
}

// ── assembled machine ──
// exploded view: offset of each part per unit of `explode` (machine frame); wheels and tracks move out along their own side (sign of their x)
export const EXPLODE = { hull: [0, 0, 0], turret: [0, 1.6, 0], engine: [0, 1.9, 0], gearbox: [0, 1.2, -1.0], wheel: [1.3, 0, 0], track: [2.6, 0, 0] };
export function build(ctx, o = {}) {
  const kind = o.kind || 't34', group = new THREE.Group(), ps = parts(ctx, o), st = { explode: 0, top: 0 }; group.name = kind;
  for (const q of ps) { group.add(q.obj); q.obj.position.set(...q.at); }
  function set({ explode, top } = {}) { if (explode !== undefined) st.explode = explode; if (top !== undefined) st.top = top;
    for (const q of ps) { const d = EXPLODE[q.ty], sx = q.ty === 'wheel' || q.ty === 'track' ? Math.sign(q.at[0]) || 1 : 1;
      q.obj.position.set(q.at[0] + d[0] * sx * st.explode, q.at[1] + d[1] * st.explode + (q.ty === 'turret' ? st.top : 0), q.at[2] + d[2] * st.explode); } }
  const K = SU[kind], anchors = { muzzle: K ? [K.gx, K.gy, K.muz] : [0, GY, MUZ], turret: [...ps.find(q => q.ty === 'turret').at], hub5: [...DIMS.hub5], hubCap5: [...DIMS.hubCap5] };
  if (o.parent) o.parent.add(group);
  return { group, parts: ps, set, anchors, dims: DIMS };
}

// ── demo: ?m=props/t34 (views in the header) ──
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'); await import('../world/states_war.js');
  const KINDS = ['t34', 'su85', 'su122'], HEX = PAL.t34, scene = ctx.scene, all = [];
  const mk = o => { const b = build(ctx, { parent: scene, ...o }); b.group.visible = false; all.push(b); return b; };
  const main = build(ctx, { kind: 't34', n: 1 });                                                                 // the sheet asset: fresh T-34, number 1
  const full = [main, mk({ kind: 'su85', n: 2, hex: HEX[1] }), mk({ kind: 'su122', n: 3, hex: HEX[2] })];
  const wrecks = KINDS.map((kind, k) => mk({ kind, n: k + 1, hex: HEX[k], wreck: 1 })), worn = mk({ n: 1, fresh: false });
  const lods = KINDS.map((kind, k) => { const g = lod(ctx, { kind, hex: HEX[k] }); g.visible = false; scene.add(g); const b = { group: g, set() {} }; all.push(b); return b; });
  const frost = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-PI / 2), M.matte('#c3c8d6', .95)); frost.receiveShadow = true; frost.visible = false; scene.add(frost);   // pale frost ground of the source demo
  const SD = ctx.L.STATES.steppe_frost.sun, SUNAZ = Math.atan2(SD.x, SD.z), yaw = az => SUNAZ - az;              // yaw(az): machine turned so that the frost sun comes from the local azimuth az
  const ry = (p, a) => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)];
  const put = (B, x, z, a, top = 0, explode = 0) => { B.group.visible = true; B.group.position.set(x, 0, z); B.group.rotation.y = a; B.set({ top, explode }); };
  let sc = null;
  const reset = () => { for (const B of all) B.group.visible = false; put(main, 0, 0, 0); frost.visible = false; if (sc?.ground) sc.ground.visible = true; };
  const only = place => () => { main.group.visible = false; place(); };
  // before/after view: camera and target in the frame of a machine turned by a (as in the source demo), frost ground, state steppe_frost
  const ba = (a, cam, tgt, fov, place, shadow = { cx: 0, cz: 0, half: 12, dist: 90 }) => ({ pos: ry(cam, a), look: ry(tgt, a), fov, state: 'steppe_frost', shadow,
    set: () => { only(place)(); frost.visible = true; if (sc.ground) sc.ground.visible = false; } });
  const fv = (pos, look, fov, place, shadow) => ({ pos, look, fov, state: 'steppe_summer', shadow, set: only(place) });
  const a10 = yaw(-1.25), c10 = ry([4.6, 0, 0], a10);
  const views = [
    ba(yaw(-.64), [-3.0, 1.3, 5.0], [0, 1.2, .6], 60, () => put(wrecks[0], 0, 0, yaw(-.64))),                                   // 7  T-34 wreck close
    ba(yaw(-1.2), [-6.6, 2.3, 2.6], [0, 1.1, .9], 50, () => put(wrecks[1], 0, 0, yaw(-1.2))),                                   // 8  SU-85 wreck from the hit side
    ba(yaw(-.64), [-4.6, 9.0, 7.0], [-.4, .8, 1.2], 50, () => put(wrecks[2], 0, 0, yaw(-.64))),                                 // 9  SU-122 wreck from a drone
    ba(a10, [-9.5, 10.5, 3.4], [4.6, .8, .5], 60, () => wrecks.forEach((W, k) => { const q = ry([k * 4.6, 0, 0], a10); put(W, q[0], q[2], a10, 1.5); }), { cx: c10[0], cz: c10[2], half: 16, dist: 100 }),   // 10 three wrecks, tops lifted
    ba(yaw(.64), [6.6, 2.0, .9], [.6, 1.05, -.2], 60, () => put(worn, 0, 0, yaw(.64))),                                         // 11 worn T-34 close
    ba(0, [0, 13, 40], [0, 1, -9], 22, () => KINDS.forEach((_, k) => { put(full[k], -2.3, -k * 9, .5); put(lods[k], 2.3, -k * 9, .5); }), { cx: 0, cz: -9, half: 18, dist: 100 }),   // 12 lod beside full models
    ba(yaw(-1.0), [-2.7, 2.1, 1.4], [-.66, 1.72, .28], 40, () => put(wrecks[0], 0, 0, yaw(-1.0))),                              // 13 hit detail
    fv([-7.6, 6.0, 12.8], [0, 1.0, .5], 40, () => put(full[1], 0, 0, 0)),                                                      // 14 SU-85
    fv([-7.6, 6.0, 12.8], [0, 1.0, .5], 40, () => put(full[2], 0, 0, 0)),                                                      // 15 SU-122
    fv([-11.0, 9.0, 18.0], [1.3, .8, -5.6], 40, () => KINDS.forEach((_, k) => put(full[k], k * .6, -k * 8, 0)), { cx: 0, cz: -8, half: 16, dist: 100 }),   // 16 the three machines in a column
    fv([-7.0, 13.2, 14.6], [-.1, 1.2, -.6], 42, () => put(main, 0, 0, 0, 0, 1)),                                                  // 17 T-34 exploded
    fv([-7.0, 13.2, 14.6], [-.1, 1.2, -.6], 42, () => put(full[2], 0, 0, 0, 0, 1)),                                               // 18 SU-122 exploded
    fv([-9.6, 4.4, 11.6], [0, 1.0, .6], 40, () => put(wrecks[0], 0, 0, 0)),                                                       // 19 T-34 wreck in summer light
  ];
  sc = await showcase(ctx, main.group, { front: 'z', views, onView: reset });
  return sc;
}
