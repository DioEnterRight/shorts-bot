// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/panzer4.js: Panzer IV Ausf. F medium tank (short 75 mm gun, 1941) in dark panzer grey, for columns of tanks and close passes: 16 road wheels, sprockets, idlers,
// return rollers and 2 × 99 single track links that run with `roll`, a plain Balkenkreuz on the superstructure sides and a white number on the turret bin.
// Units: metres. Local frame: front = +Z, origin on the ground under the middle of the hull, Y up; the tank's left side is +X (jack, crowbar, extinguisher and antenna sit on the right, −X).
// Size: hull 5.92 × 2.88 m, 2.68 m to the top of the cupola (the antenna reaches 3.35 m).
//   build(ctx, { n = 1 }) → { group, set({ roll }), anchors }: every call returns a NEW group; geometry and materials are shared (built once)
//     n = white number on the sides and back of the turret bin (canvas texture)
//     set({ roll }) = metres travelled: turns the 16 road wheels, the sprockets (front) and idlers (rear) and moves the 2 × 99 track links round the outline (InstancedMesh)
//     anchors: muzzle (gun muzzle), cupola (top of the cupola), exhaust (silencer outlet at the rear right), all in the group frame
// Materials: dark grey lacquer in 3 shades (PAL.grey; MeshPhysical with a baked plate texture and a light clearcoat), bare worn steel on grousers, sprocket teeth and wheel paths,
// rubber tyres, rusty exhausts, wooden jack block. No onBeforeCompile; mud and dust belong to the film. Markings: the plain Balkenkreuz and the number only.
// demo: ?m=props/panzer4 on the sheet stage (world/showcase.js): 0–3 sheet angles (state hill) · 4–6 light strip (yard, grey, moon) ·
//   7–13 in the war_dawn state of world/states_war.js on mud ground, as in the tank's original world: 7 close front-side · 8 side · 9 rear three-quarter · 10 drone · 11 turret ·
//   12 running gear · 13 five tanks in a column (4.5 m gaps) from eye height
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const G = M.G, PI = Math.PI, C = h => new THREE.Color(h), V3 = THREE.Vector3;
const PAL = { grey: '#4c5259', track: '#34352f', stencil: '#f2f0e6', mud: '#8a6248' };   // lacquer, track links, number, ground of the demo views
const GREY = PAL.grey, DEEP = .55;   // DEEP darkens the lacquer (at .8 the tank read light grey in the dawn sun)

// ── shape helpers ──
const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3(1, 1, 1), _u = new V3(0, 1, 0), _v = new V3();
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s));
const onN = (g, x, y, z, nx, ny, nz) => g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromUnitVectors(_u, _v.set(nx, ny, nz).normalize()), _s));   // shape's Y axis → normal n
const rb = (w, h, d, r = .01) => G.rbox(w, h, d, r, 1);                                                                                   // bevelled box (108 triangles)
const box = (x0, x1, y0, y1, z0, z1, r = .01) => at(rb(x1 - x0, y1 - y0, z1 - z0, r), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const bx = (s, x0, x1, ...a) => s > 0 ? box(x0, x1, ...a) : box(-x1, -x0, ...a);
const pbox = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const pb = (x0, x1, y0, y1, z0, z1) => at(pbox(x1 - x0, y1 - y0, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);                   // sharp box (12 triangles)
const px = (s, x0, x1, ...a) => s > 0 ? pb(x0, x1, ...a) : pb(-x1, -x0, ...a);
const sx = (s, x0, x1) => s > 0 ? [x0, x1] : [-x1, -x0];
const cylX = (r, x0, x1, y = 0, z = 0, sg = 16) => at(new THREE.CylinderGeometry(r, r, x1 - x0, sg), (x0 + x1) / 2, y, z, 0, 0, PI / 2);
const cylY = (r, y0, y1, x = 0, z = 0, sg = 16, r1 = r) => at(new THREE.CylinderGeometry(r1, r, y1 - y0, sg), x, (y0 + y1) / 2, z);
const cylLZ = (r, l, sg = 6) => at(new THREE.CylinderGeometry(r, r, l, sg), 0, 0, 0, PI / 2);                                             // small cylinder along local Z
const rod = (a, b, r = .012, sg = 6) => { const d = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();
  return new THREE.CylinderGeometry(r, r, l, sg).applyMatrix4(_m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q.setFromUnitVectors(_u, d.normalize()), _s)); };
const cable = (p, r = .012) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new V3(...q)), false, 'centripetal'), p.length * 10, r, 6);
const add3 = (a, o) => [a[0] + o[0], a[1] + o[1], a[2] + o[2]];
const uBar = (a, b, o, r = .009) => [rod(a, add3(a, o), r), rod(add3(a, o), add3(b, o), r), rod(b, add3(b, o), r)];                         // grab handle
const barZY = (x, z0, y0, z1, y1, w, t) => at(pbox(w, t, Math.hypot(z1 - z0, y1 - y0)), x, (y0 + y1) / 2, (z0 + z1) / 2, Math.atan2(-(y1 - y0), z1 - z0));
const hexB = (r = .012, h = .01) => new THREE.CylinderGeometry(r, r, h, 6).translate(0, h / 2, 0);
const coneB = (r = .018, h = .014) => new THREE.CylinderGeometry(r * .45, r, h, 6).translate(0, h / 2, 0);                                // conical head of an armour bolt
const hard = p => p.flatMap((q, i) => (i && i < p.length - 1) ? [q, q] : [q]);
const lat = (p, sg = 20) => G.lathe(hard(p), sg);                                                                                        // lathe, profile counter-clockwise (r to the right, y up)
const ring = (p, cx, cy, r, m, a0 = 0) => { for (let i = 0; i < m; i++) { const a = a0 + i / m * PI * 2; p[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } return p; };
const side = (g, s, y, z, x) => at(g, s * x, y, z, 0, 0, -s * PI / 2);                                                                   // wheel (axis Y, +Y outward) on side s
// segment of the side profile [z, y] → [z, y] clockwise: n = outward normal; on() places a shape on it (local Y = normal, Z = along the segment, X = across)
const seg = (A, B) => { const dz = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dz, dy); return { A, l, phi: Math.atan2(-dy, dz), u: [dz / l, dy / l], n: [-dy / l, dz / l] }; };
const pt = (S, x, t, h = 0) => [x, S.A[1] + S.u[1] * t + S.n[1] * h, S.A[0] + S.u[0] * t + S.n[0] * h];
const on = (S, g, x, t, h = 0) => { const p = pt(S, x, t, h); return at(g, p[0], p[1], p[2], S.phi); };
function web(R, rh, n, rr, hr, y, t, a0 = 0, m = 28) { const sh = ring(new THREE.Shape(), 0, 0, R, m); if (rh) sh.holes.push(ring(new THREE.Path(), 0, 0, rh, 12));
  for (let i = 0; i < n; i++) { const a = a0 + i / n * PI * 2; sh.holes.push(ring(new THREE.Path(), Math.cos(a) * rr, Math.sin(a) * rr, hr, 10)); }
  return at(new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }), 0, y, 0, -PI / 2); }
function gear(N, r0, r1, rh, t, y) { const sh = new THREE.Shape(); let k = 0;
  for (let i = 0; i < N; i++) for (const [f, r] of [[-.30, r0], [-.14, r1], [.14, r1], [.30, r0]]) { const a = (i + f) / N * PI * 2; sh[k++ ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  sh.holes.push(ring(new THREE.Path(), 0, 0, rh, 20)); return at(new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }), 0, y, 0, -PI / 2); }
// prism between two polygons [x, z] (bottom at height y0, top at y1): slanted walls with flat normals + lid
function prism(Bp, Tp, y0, y1) { const n = Bp.length, pos = [], mx = Bp.reduce((a, p) => a + p[0], 0) / n, mz = Bp.reduce((a, p) => a + p[1], 0) / n, A = new V3(), B = new V3(), Cc = new V3(), N = new V3();
  const tri = (a, b, c, ox, oy, oz) => { A.set(...a); B.set(...b).sub(A); Cc.set(...c).sub(A); N.crossVectors(B, Cc); (N.x * ox + N.y * oy + N.z * oz >= 0) ? pos.push(...a, ...b, ...c) : pos.push(...a, ...c, ...b); };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = [Bp[i][0], y0, Bp[i][1]], b = [Bp[j][0], y0, Bp[j][1]], c = [Tp[j][0], y1, Tp[j][1]], d = [Tp[i][0], y1, Tp[i][1]], ox = (a[0] + b[0]) / 2 - mx, oz = (a[2] + b[2]) / 2 - mz;
    tri(a, b, c, ox, 0, oz); tri(a, c, d, ox, 0, oz); }
  for (let i = 1; i < n - 1; i++) tri([Tp[0][0], y1, Tp[0][1]], [Tp[i][0], y1, Tp[i][1]], [Tp[i + 1][0], y1, Tp[i + 1][1]], 0, 1, 0);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); return g; }
// prism wall: centre, u (horizontal: toward the front or +X), up (up the wall), n (outward). onF() places a shape: local X = u, Y = n; a, b = offset on the wall, h = stand-off
function face(b0, b1, t0, t1, y0, y1, mx, mz) { const c = new V3((b0[0] + b1[0] + t0[0] + t1[0]) / 4, (y0 + y1) / 2, (b0[1] + b1[1] + t0[1] + t1[1]) / 4), u = new V3(b1[0] - b0[0], 0, b1[1] - b0[1]).normalize();
  if (Math.abs(u.z) > Math.abs(u.x) ? u.z < 0 : u.x < 0) u.negate();
  const e = new V3((t0[0] + t1[0] - b0[0] - b1[0]) / 2, y1 - y0, (t0[1] + t1[1] - b0[1] - b1[1]) / 2), up = e.addScaledVector(u, -e.dot(u)).normalize(), n = new V3().crossVectors(u, up);
  if (n.x * (c.x - mx) + n.z * (c.z - mz) < 0) n.negate(); return { c, u, up, n, w: new V3().crossVectors(u, n) }; }
const onF = (F, g, a = 0, b = 0, h = 0) => g.applyMatrix4(_r.makeBasis(F.u, F.n, F.w).setPosition(F.c.x + F.u.x * a + F.up.x * b + F.n.x * h, F.c.y + F.u.y * a + F.up.y * b + F.n.y * h, F.c.z + F.u.z * a + F.up.z * b + F.n.z * h));

// ── track: outline around the wheels. cs = [[z, y, r], …] counter-clockwise in the z–y plane (the bottom run goes forward); sag[i] = sag of the straight run after wheel i
function trackPath(cs, th, sag = {}) {
  const K = cs.map(([z, y, r]) => [z, y, r + th / 2]), n = K.length, N = [], P = [];
  const push = (z, y) => { const q = P[P.length - 1]; if (!q || Math.hypot(q[0] - z, q[1] - y) > 1e-5) P.push([z, y]); };
  for (let i = 0; i < n; i++) { const a = K[i], b = K[(i + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], D = Math.hypot(dz, dy), uz = dz / D, uy = dy / D, k = (a[2] - b[2]) / D, q = Math.sqrt(1 - k * k);
    N.push([uz * k + uy * q, uy * k - uz * q]); }
  for (let i = 0; i < n; i++) { const c = K[i], n0 = N[(i + n - 1) % n], n1 = N[i], a0 = Math.atan2(n0[1], n0[0]); let d = Math.atan2(n1[1], n1[0]) - a0; while (d < -PI / 2) d += PI * 2; while (d > PI * 1.5) d -= PI * 2; d = Math.max(0, d);
    const m = Math.max(1, Math.ceil(d / .06)); for (let j = 0; j <= m; j++) { const a = a0 + d * j / m; push(c[0] + Math.cos(a) * c[2], c[1] + Math.sin(a) * c[2]); }
    if (sag[i]) { const b = K[(i + 1) % n], p0 = [c[0] + n1[0] * c[2], c[1] + n1[1] * c[2]], p1 = [b[0] + n1[0] * b[2], b[1] + n1[1] * b[2]];
      for (let j = 1; j < 10; j++) { const f = j / 10, h = sag[i] * 4 * f * (1 - f); push(p0[0] + (p1[0] - p0[0]) * f - n1[0] * h, p0[1] + (p1[1] - p0[1]) * f - n1[1] * h); } } }
  P.push(P[0]); return P; }
// outline table every DS metres: position and slope of a link for any distance (set({ roll }) only reads it)
const DS = .004;
function pathTable(P) { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = S[S.length - 1], n = Math.floor(len / DS), Z = new Float32Array(n), Y = new Float32Array(n), A = new Float32Array(n); let k = 1;
  for (let i = 0; i < n; i++) { const s = i * DS; while (S[k] < s) k++; const a = P[k - 1], b = P[k], f = (s - S[k - 1]) / (S[k] - S[k - 1] || 1); Z[i] = a[0] + (b[0] - a[0]) * f; Y[i] = a[1] + (b[1] - a[1]) * f; A[i] = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); }
  return { len, n, Z, Y, A }; }

// ── running gear dimensions ──
const TX = 1.225, TH = .04, GH = .016, WR = .235, WY = WR + TH + GH + .001, HW = .90, SW = 1.17, FY = 1.08, PITCH = .12;
const RWZ = [-1.75, -1.25, -.75, -.25, .25, .75, 1.25, 1.75], BOG = [-1.5, -.5, .5, 1.5], SP = [2.50, .70, .25], ID = [-2.50, .62, .30], RR = [1.55, .5, -.55, -1.6], RY = .85, RRr = .11;
const TUR = [0, 1.69, .45], GUN_Y = .30, MUZ = 2.38;                              // turret origin on the hull roof, gun axis and muzzle in the turret frame
const ANCH = { muzzle: [0, TUR[1] + GUN_Y, TUR[2] + MUZ], cupola: [0, 2.67, TUR[2] - .50], exhaust: [-.92, .86, -2.87] };

// ── materials (own instances, so a mud layer added by a film does not touch other modules) ──
const tex = (key, p0, k0, p1, k1, r0, strength, tile) => M.memo('pz4Tex' + key, () => M.bake(256, (u, v) => { const h = M.pn(u, v, p0, 1) * k0 + M.pn(u, v, p1, 2) * k1; return [1, 1, 1, h, r0 + h * .16]; }, { strength, rough: true, rep: [1 / tile, 1 / tile] }));
const lacq = k => M.memo(`pz4Lacq${GREY}${k}`, () => { const t = tex('plate', 5, .7, 28, .3, .52, 1.5, 1.5);
  return new THREE.MeshPhysicalMaterial({ color: C(GREY).multiplyScalar(k), roughness: 1, metalness: 0, clearcoat: .18, clearcoatRoughness: .42, envMapIntensity: 1.1, normalMap: t.normalMap, roughnessMap: t.roughnessMap, normalScale: new THREE.Vector2(.6, .6) }); });
const std = (key, o) => M.memo('pz4' + key, () => new THREE.MeshStandardMaterial(o));
const materials = () => { const ct = tex('cast', 46, .8, 9, .2, .56, 2.2, .7);
  return { a: lacq(DEEP), d: lacq(DEEP * .88), l: lacq(DEEP * 1.1),                                                                           // base, darker (hatches, doors, bins), lighter (roofs)
    trk: std('Trk' + PAL.track, { color: C(PAL.track), metalness: .6, roughness: 1, roughnessMap: ct.roughnessMap, normalMap: ct.normalMap, normalScale: new THREE.Vector2(.45, .45) }),
    worn: std('Worn', { color: C('#85868a'), metalness: .9, roughness: .45, envMapIntensity: 1.1 }),                                     // bare steel: grousers, sprocket teeth, wheel paths
    iron: std('Iron', { color: C('#232429'), metalness: .75, roughness: .5 }), rub: std('Rub', { color: C('#1c1b1a'), metalness: 0, roughness: .82, envMapIntensity: .6 }),
    wood: M.memo('pz4Wood', () => { const m = M.timber().clone(); m.color.multiplyScalar(.75); return m; }), rust: M.memo('pz4Rust', () => { const m = M.rust().clone(); m.color.multiplyScalar(.6); return m; }),
    wht: std('Wht', { color: C(PAL.stencil), roughness: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    blk: std('Blk', { color: C('#0e0e0f'), roughness: .7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }) }; };
const numMat = (ctx, n) => M.memo('pz4Num' + n, () => new THREE.MeshStandardMaterial({ roughness: .7, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  map: ctx.util.canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = PAL.stencil; g.font = '900 118px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), w / 2, h * .54, w * .9); }) }));

// track link (link frame: +Y in toward the wheels, −Y out, Z along the track, X across): 0.40 m plate, pin, centre guide horn; bare steel: grousers and wheel paths
const link = ll => ({ body: G.merge([pb(-.2, .2, -TH / 2, TH / 2, -ll / 2, ll / 2), pb(.10, .14, -TH / 2 - .008, -TH / 2, -ll / 2 + .012, ll / 2 - .012), pb(-.14, -.10, -TH / 2 - .008, -TH / 2, -ll / 2 + .012, ll / 2 - .012), at(new THREE.CylinderGeometry(.026, .026, .40, 6), 0, 0, ll / 2 + .005, 0, 0, PI / 2), at(new THREE.CylinderGeometry(.010, .030, .052, 4), 0, TH / 2 + .026, 0, 0, PI / 4, 0)]),
  worn: G.merge([pb(-.19, .19, -TH / 2 - GH + .0015, -TH / 2 + .001, -.02, .02), pb(.03, .12, TH / 2, TH / 2 + .003, -ll / 2 + .008, ll / 2 - .008), pb(-.12, -.03, TH / 2, TH / 2 + .003, -ll / 2 + .008, ll / 2 - .008)]) });

// ── shared kit: static geometry per material, wheel and link geometry, track outline ──
let KIT = null;
function kit() { if (KIT) return KIT;
  const H = { a: [], d: [], l: [], sm: [], trk: [], worn: [], iron: [], rub: [], wood: [], rust: [], wht: [], blk: [] }, T = { a: [], d: [], l: [], sm: [], iron: [] }, NUM = [];
  const path = pathTable(trackPath([[RWZ[0], WY, WR], [RWZ[7], WY, WR], SP, ...RR.map(z => [z, RY, RRr]), ID], TH, { 2: .016, 3: .02, 4: .02, 5: .02, 6: .016 })), cnt = Math.round(path.len / PITCH), lk = link(path.len / cnt - .01);
  // wheels (axis Y, +Y outward). Road wheels Ø 0.47: the disc with hub and 6 bolts turns (InstancedMesh), the rubber tyres stand still (they are rotationally symmetric)
  const rwD = G.merge([lat([[0, .02], [.19, .02], [.19, .085], [.165, .085], [.15, .06], [.085, .06], [.075, .10], [.05, .115], [0, .12]], 24), lat([[0, -.095], [.19, -.095], [.19, -.02], [0, -.02]], 12),
    ...Array.from({ length: 6 }, (_, i) => at(hexB(.011, .012), Math.cos(i * PI / 3) * .118, .06, Math.sin(i * PI / 3) * .118))]);
  const tyre = G.merge([lat([[.188, .02], [.235, .02], [.235, .095], [.188, .095], [.188, .02]], 32), lat([[.188, -.095], [.235, -.095], [.235, -.02], [.188, -.02], [.188, -.095]], 14)]);
  // drive sprocket (front): disc with 8 holes, hub and bolts + 2 toothed rings (steel); idler (rear): tubular rim, disc with 7 holes, hub
  const spD = G.merge([web(.222, 0, 8, .145, .042, .085, .02, PI / 8), lat([[0, -.14], [.10, -.14], [.10, .105], [.075, .125], [.035, .15], [0, .152]], 16), lat([[.10, -.13], [.205, -.13], [.205, -.11], [.10, -.11]], 14),
    ...Array.from({ length: 8 }, (_, i) => at(hexB(.011, .012), Math.cos(i * PI / 4) * .195, .105, Math.sin(i * PI / 4) * .195))]);
  const spT = G.merge([gear(14, .225, .287, .19, .018, .087), gear(14, .225, .287, .19, .018, -.13)]);
  const idD = G.merge([lat([[.262, -.09], [.30, -.09], [.30, -.03], [.282, -.03], [.282, .03], [.30, .03], [.30, .09], [.262, .09], [.262, -.09]], 32), web(.266, .07, 7, .168, .06, .05, .016, 0, 24), lat([[0, -.1], [.075, -.1], [.075, .09], [.05, .115], [0, .12]], 14),
    ...Array.from({ length: 7 }, (_, i) => at(hexB(.01, .011), Math.cos((i + .5) * PI * 2 / 7) * .105, .066, Math.sin((i + .5) * PI * 2 / 7) * .105))]);
  const rrA = lat([[0, -.07], [.075, -.07], [.075, .07], [.04, .07], [.03, .09], [0, .095]], 14), rrR = lat([[.073, -.075], [.11, -.075], [.11, .075], [.073, .075], [.073, -.075]], 20);
  // ── hull: lower tub between the tracks + superstructure over the tracks (side profiles [z, y] clockwise)
  const GL = seg([1.92, 1.24], [2.62, 1.10]), FP = seg([2.62, 1.10], [2.74, .80]), LN = seg([2.74, .80], [2.30, .42]), SF = seg([1.90, 1.69], [1.97, 1.22]), ED = seg([-2.46, 1.50], [-.80, 1.66]), SR = seg([-2.52, 1.09], [-2.46, 1.50]);
  const FF = seg([2.62, FY], [2.96, .90]), FB = seg([-2.96, .86], [-2.62, FY]);
  const ext = (pts, hw) => { const sh = new THREE.Shape(); pts.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
    const g = new THREE.ExtrudeGeometry(sh, { depth: hw * 2 - .02, bevelEnabled: true, bevelThickness: .01, bevelSize: .01, bevelOffset: -.01, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -(hw - .01)); return at(g, 0, 0, 0, 0, -PI / 2, 0); };
  H.a.push(ext([[2.30, .42], [-2.30, .42], [-2.68, .70], [-2.68, 1.10], [1.92, 1.10], [1.92, 1.24], [2.62, 1.10], [2.74, .80]], HW), ext([[1.97, 1.09], [-2.52, 1.09], [-2.46, 1.50], [-.80, 1.66], [-.74, 1.69], [1.90, 1.69], [1.97, 1.22]], SW));
  H.l.push(box(-SW + .02, SW - .02, 1.69, 1.698, -.72, 1.88, .003), on(ED, rb(SW * 2 - .04, .008, ED.l - .04, .003), 0, ED.l / 2, .004));   // lighter roof plates
  for (const [z, y] of [[1.90, 1.69], [1.972, 1.232], [2.62, 1.10], [2.74, .80]]) H.sm.push(rod([-(z < 1.95 ? SW : HW) + .02, y, z], [(z < 1.95 ? SW : HW) - .02, y, z], .009, 5));   // welds on the bends of the front
  // front: spare links on the lower plate (grousers out, 2 rows), 2 towing eyes, bolts; sloped plate with 3 hatches; superstructure front plate with the driver's visor and machine gun
  for (let i = 0; i < 10; i++) { const x = -.54 + i * .12; H.trk.push(on(LN, at(lk.body.clone(), 0, 0, 0, 0, PI / 2, 0), x, LN.l / 2, .037)); H.worn.push(on(LN, at(lk.worn.clone(), 0, 0, 0, 0, PI / 2, 0), x, LN.l / 2, .037)); }
  for (const f of [-.12, .12]) H.a.push(on(LN, pbox(1.3, .012, .03), 0, LN.l / 2 + f, .063));
  for (const x of [-.76, .76]) { for (const o of [-.045, .045]) H.a.push(on(LN, pbox(.022, .11, .12), x + o, .16, .055)); H.iron.push(rod(pt(LN, x - .065, .16, .07), pt(LN, x + .065, .16, .07), .016, 8)); }
  for (let i = 0; i < 7; i++) H.sm.push(on(FP, coneB(), -.75 + i * .25, FP.l / 2, 0));
  for (let i = 0; i < 9; i++) H.sm.push(on(GL, coneB(), -.8 + i * .2, GL.l - .045, 0));
  H.d.push(on(GL, rb(.44, .018, .42, .008), 0, .34, .009)); for (const x of [-.18, .18]) for (const t of [.17, .51]) H.sm.push(on(GL, coneB(.014, .011), x, t, .018));
  for (const s of [-1, 1]) { H.d.push(on(GL, rb(.36, .022, .34, .008), s * .52, .34, .011), on(GL, cylX(.012, -.14, -.06, 0, 0, 6), s * .52, .155, .02), on(GL, cylX(.012, .06, .14, 0, 0, 6), s * .52, .155, .02), on(GL, G.merge(uBar([-.04, 0, 0], [.04, 0, 0], [0, .025, 0], .007)), s * .52, .46, .022)); }
  H.d.push(on(SF, rb(.42, .07, .17, .012), .50, .17, .035), on(SF, rb(.34, .05, .34, .02), -.50, .21, .025)); H.iron.push(on(SF, pbox(.26, .008, .02), .50, .17, .072), on(SF, cylY(.014, 0, .012, 0, 0, 8), .44, .055), on(SF, cylY(.014, 0, .012, 0, 0, 8), .56, .055));
  { const mg = pt(SF, -.50, .21, .055); H.a.push(at(new THREE.SphereGeometry(.095, 14, 10), ...mg)); H.iron.push(rod(mg, [mg[0], mg[1], mg[2] + .2], .024, 8), rod(mg, [mg[0], mg[1], mg[2] + .34], .013, 6)); }
  for (let i = 0; i < 9; i++) H.sm.push(on(SF, coneB(), -1.0 + i * .25, .04, 0)); for (const x of [-1.1, 1.1]) for (const t of [.14, .26, .38]) H.sm.push(on(SF, coneB(), x, t, 0));
  // front roof: 2 crew hatches with hinges, handle and signal port
  for (const s of [-1, 1]) { H.d.push(box(s * .58 - .24, s * .58 + .24, 1.698, 1.722, 1.47, 1.86, .008), cylX(.012, s * .58 - .18, s * .58 - .08, 1.726, 1.86, 6), cylX(.012, s * .58 + .08, s * .58 + .18, 1.726, 1.86, 6), at(lat([[0, 0], [.05, 0], [.04, .014], [0, .018]], 10), s * .58, 1.722, 1.68), ...uBar([s * .58 - .04, 1.722, 1.53], [s * .58 + .04, 1.722, 1.53], [0, .025, 0], .007)); }
  for (const s of [-1, 1]) for (const dx of [-.2, .2]) for (const z of [1.51, 1.82]) H.sm.push(at(coneB(.012, .01), s * .58 + dx, 1.722, z));
  for (let i = 0; i < 5; i++) H.d.push(cylY(.045, 1.30, 1.46, .35 + i * .11, -2.56, 10)); H.a.push(pb(.29, .85, 1.28, 1.30, -2.61, -2.49), pb(.29, .85, 1.38, 1.395, -2.61, -2.52));   // 5 smoke candles in a rack on the rear wall
  // engine deck: 2 large hatches with louvres, hinges, handles and bolts; rear wall of the superstructure
  for (const s of [-1, 1]) { H.d.push(on(ED, rb(.84, .02, 1.05, .008), s * .53, .80, .018), on(ED, G.merge(uBar([-.05, 0, 0], [.05, 0, 0], [0, .03, 0], .007)), s * .22, .80, .028));
    for (const t of [.50, 1.08]) { H.a.push(on(ED, rb(.62, .03, .24, .008), s * .53, t, .043)); for (let j = 0; j < 4; j++) H.iron.push(on(ED, pbox(.56, .004, .02), s * .53, t + (j - 1.5) * .05, .059)); H.d.push(on(ED, cylLZ(.014, .14), s * .955, t, .03)); }
    for (const x of [.15, .91]) for (const t of [.32, 1.28]) H.sm.push(on(ED, coneB(.014, .011), s * x, t, .028)); }
  for (let i = 0; i < 7; i++) H.sm.push(on(SR, coneB(), -.9 + i * .3, SR.l - .05, 0)); H.d.push(on(SR, rb(.1, .05, .06, .008), .85, .2, .025));
  // rear: large transverse exhaust silencer (bands, brackets, inlets, outlet on the right), small silencer on the left, towing pintle, 2 eyes
  H.rust.push(cylX(.13, -.78, .52, .90, -2.82, 16), rod([-.78, .90, -2.82], [-.92, .86, -2.87], .032, 8), cylX(.075, .62, .95, .95, -2.77, 12), rod([.78, 1.0, -2.69], [.78, .97, -2.77], .028, 6));
  for (const x of [-.45, .2]) { H.rust.push(rod([x, 1.06, -2.69], [x, .98, -2.80], .035, 8)); H.iron.push(cylX(.134, x - .02, x + .02, .90, -2.82, 16)); H.a.push(pb(x - .025, x + .025, .80, .84, -2.80, -2.68)); }
  H.a.push(pb(-.08, .08, .56, .68, -2.74, -2.48)); H.iron.push(rod([0, .52, -2.72], [0, .72, -2.72], .018, 8));
  for (const x of [-.72, .72]) { H.a.push(pb(x - .055, x - .035, .50, .62, -2.66, -2.40), pb(x + .035, x + .055, .50, .62, -2.66, -2.40)); H.iron.push(rod([x - .065, .55, -2.62], [x + .065, .55, -2.62], .016, 8)); }
  for (const s of [-1, 1]) { const X = s * SW;
    // track guard with a rim and ribbing, folding mud flaps front and rear with hinges
    H.a.push(bx(s, HW, 1.44, 1.068, FY, -2.62, 2.62, .004), px(s, 1.428, 1.44, 1.045, 1.068, -2.62, 2.62), on(FF, rb(.54, .012, FF.l, .004), s * 1.17, FF.l / 2, -.006), on(FB, rb(.54, .012, FB.l, .004), s * 1.17, FB.l / 2, -.006), cylX(.012, ...sx(s, .92, 1.42), FY, 2.62, 6), cylX(.012, ...sx(s, .92, 1.42), FY, -2.62, 6));
    for (const f of [-.12, .12]) H.a.push(on(FF, pbox(.03, .008, FF.l - .06), s * (1.17 + f), FF.l / 2, .004), on(FB, pbox(.03, .008, FB.l - .06), s * (1.17 + f), FB.l / 2, .004));
    for (let i = 0; i < 18; i++) H.sm.push(at(hexB(.01, .008), s * 1.434, FY, -2.55 + i * .3)); for (let i = 0; i < 12; i++) H.sm.push(onN(coneB(.014, .011), X, 1.135, -2.3 + i * .37, s, 0, 0));
    for (const zb of BOG) for (const dz of [-.06, .06]) H.sm.push(onN(hexB(.012, .01), s * 1.10, .57, zb + dz, s, 0, 0));
    for (let z = -2.4; z < 2.6; z += .15) H.a.push(px(s, z > 2.0 ? .93 : SW + .02, 1.425, FY, FY + .006, z - .006, z + .006));
    // suspension: 4 bogies (bracket, pin with cap, leaf spring, 2 arms), tyres of the 8 wheels, 4 return rollers with rubber, final-drive housing, idler mount
    for (const zb of BOG) { H.a.push(px(s, HW, 1.10, .44, .62, zb - .10, zb + .10), cylX(.07, ...sx(s, 1.10, 1.22), .47, zb, 12), px(s, 1.0, 1.1, .30, .345, zb - .30, zb + .30), px(s, 1.0, 1.1, .345, .37, zb - .2, zb + .2));
      for (const f of [-1, 1]) H.a.push(barZY(s * 1.08, zb, .47, zb + f * .25, WY, .06, .05)); }
    for (const z of RWZ) H.rub.push(side(tyre.clone(), s, WY, z, TX));
    for (const z of RR) { H.a.push(side(rrA.clone(), s, RY, z, TX), cylX(.03, ...sx(s, HW, 1.16), RY, z, 8)); H.rub.push(side(rrR.clone(), s, RY, z, TX)); }
    H.a.push(cylX(.2, ...sx(s, HW - .01, 1.05), SP[1], SP[0], 16), cylX(.08, ...sx(s, HW - .01, 1.08), ID[1], ID[0], 10), px(s, HW, 1.0, .58, .66, -2.62, -2.2));
    // superstructure side: visor, Balkenkreuz (plain straight cross: white outline, black centre), engine intake with louvres, bolt row, welds
    H.d.push(bx(s, SW, SW + .03, 1.43, 1.53, 1.36, 1.64, .008), bx(s, SW, SW + .05, 1.20, 1.46, -2.30, -1.20, .01)); H.iron.push(px(s, SW + .03, SW + .032, 1.475, 1.485, 1.40, 1.60));
    for (let i = 0; i < 5; i++) H.iron.push(px(s, SW + .05, SW + .052, 1.235 + i * .045, 1.255 + i * .045, -2.25, -1.25));
    for (const [w, h, k, o] of [[.30, .09, 'wht', .0015], [.09, .30, 'wht', .0015], [.30, .05, 'blk', .0025], [.05, .30, 'blk', .0025]]) H[k].push(at(new THREE.PlaneGeometry(w, h), X + s * o, 1.40, -.30, 0, s * PI / 2, 0));
    for (let i = 0; i < 9; i++) H.sm.push(onN(coneB(.016, .012), X, 1.64, -.6 + i * .3, s, 0, 0));
    H.sm.push(rod([s * (SW + .002), 1.10, -.76], [s * (SW + .002), 1.675, -.76], .008, 5), rod([X, 1.69, -.72], [X, 1.69, 1.88], .008, 5));
    // headlight with a blackout cover on a post
    H.d.push(cylY(.012, FY, FY + .10, s * 1.2, 2.3, 6), at(lat([[0, -.07], [.04, -.06], [.07, -.02], [.075, .03], [.06, .036], [0, .036]], 14), s * 1.2, FY + .17, 2.3, PI / 2)); H.iron.push(pb(s * 1.2 - .045, s * 1.2 + .045, FY + .164, FY + .176, 2.336, 2.339));
  }
  H.d.push(cylY(.01, FY, FY + .07, 1.0, 2.45, 6), at(lat([[0, -.05], [.035, -.05], [.05, -.01], [.05, .04], [.03, .06], [0, .06]], 12), 1.0, FY + .12, 2.45, PI / 2));   // blackout convoy light
  // stowage. Right side (−X): wooden jack block with bands, jack, crowbar in clips, fire extinguisher, antenna on a sprung base and its wooden trough
  H.wood.push(at(G.rbox(.20, .17, .40, .015, 1), -1.31, FY + .091, 1.45), pb(-1.43, -1.37, FY + .006, FY + .05, -1.9, .4));
  for (const z of [1.32, 1.58]) H.iron.push(pb(-1.415, -1.205, FY, FY + .18, z - .015, z + .015));
  H.iron.push(cylY(.05, FY + .02, FY + .30, -1.31, -.7, 10), pb(-1.38, -1.24, FY, FY + .02, -.77, -.63), rod([-1.31, FY + .22, -.7], [-1.31, FY + .22, -.48], .01), rod([-(SW + .02), 1.17, -1.0], [-(SW + .02), 1.17, 1.0], .012));
  for (const z of [-.8, 0, .8]) H.a.push(pb(-(SW + .035), -SW, 1.15, 1.19, z - .015, z + .015));
  for (const z of [-1.6, -.9, -.2]) H.a.push(pb(-1.435, -1.365, FY, FY + .06, z - .012, z + .012));
  H.d.push(at(lat([[0, -.16], [.04, -.16], [.05, -.14], [.05, .13], [.02, .16], [0, .16]], 10), -1.31, FY + .058, -1.6, PI / 2), pb(-(SW + .06), -SW, 1.33, 1.37, .52, .58));
  H.rub.push(cylY(.028, 1.37, 1.44, -(SW + .04), .55, 8)); H.iron.push(rod([-(SW + .04), 1.44, .55], [-(SW + .04), 3.35, .28], .007, 5));
  // left side (+X): steel cable in a loop on the track guard (2 eyes, 3 clips), axe on the superstructure side
  H.iron.push(cable([[1.25, FY + .02, 1.75], [1.25, FY + .02, .5], [1.25, FY + .02, -1.0], [1.26, FY + .02, -2.1], [1.305, FY + .02, -2.25], [1.35, FY + .02, -2.1], [1.36, FY + .02, -1.0], [1.36, FY + .02, .5], [1.36, FY + .02, 1.75]]));
  for (const x of [1.25, 1.36]) H.iron.push(at(new THREE.TorusGeometry(.04, .012, 6, 12), x, FY + .02, 1.79, PI / 2));
  for (const z of [-1.6, -.2, 1.2]) H.a.push(pb(1.225, 1.385, FY, FY + .04, z - .015, z + .015));
  H.wood.push(rod([SW + .025, 1.30, .25], [SW + .025, 1.30, .95], .014)); H.iron.push(pb(SW + .01, SW + .04, 1.25, 1.36, .93, 1.05)); for (const z of [.4, .75]) H.a.push(pb(SW, SW + .045, 1.28, 1.32, z - .012, z + .012));

  // ── turret (turret frame: origin on the hull roof): welded sloped plates, mantlet with the short gun, two-leaf side doors, commander's cupola, bin at the rear
  const Y0 = .03, Y1 = .59, hb = [[.66, 1.00], [1.00, .42], [1.00, -.48], [.60, -1.02]], ht = [[.52, .90], [.80, .38], [.80, -.44], [.48, -.90]], mir = p => p.slice().reverse().map(([x, z]) => [-x, z]);
  const Bp = [...hb, ...mir(hb)], Tp = [...ht, ...mir(ht)], F = Bp.map((_, i) => face(Bp[i], Bp[(i + 1) % 8], Tp[i], Tp[(i + 1) % 8], Y0, Y1, 0, 0));   // walls: 0 front-side +X, 1 side +X, 2 rear-side +X, 3 rear, 4 rear-side −X, 5 side −X, 6 front-side −X, 7 front
  T.a.push(prism(Bp, Tp, Y0, Y1), cylY(.86, 0, Y0 + .01, 0, 0, 28)); T.l.push(prism(Tp.map(([x, z]) => [x * .97, z * .97]), Tp.map(([x, z]) => [x * .96, z * .96]), Y1, Y1 + .012));
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; T.sm.push(rod([Bp[i][0], Y0, Bp[i][1]], [Tp[i][0], Y1, Tp[i][1]], .009, 5), rod([Tp[i][0], Y1, Tp[i][1]], [Tp[j][0], Y1, Tp[j][1]], .009, 5));
    for (const f of [.2, .5, .8]) T.sm.push(at(coneB(.016, .012), (Tp[i][0] + (Tp[j][0] - Tp[i][0]) * f) * .92, Y1 + .012, (Tp[i][1] + (Tp[j][1] - Tp[i][1]) * f) * .92)); }
  // front: mantlet plate with bolts, rounded shield, collar and 75 mm barrel, coaxial machine gun, sight port, 2 visors
  T.a.push(onF(F[7], rb(.76, .04, .44, .01), 0, -.02, .02), at(lat([[0, -.36], [.22, -.36], [.24, -.34], [.24, .34], [.22, .36], [0, .36]], 28), 0, GUN_Y, .84, 0, 0, PI / 2));
  T.a.push(at(lat([[0, .95], [.12, .95], [.12, 1.30], [.105, 1.32], [.105, 1.50], [.09, 1.52], [.072, 1.52], [.068, 2.30], [.078, 2.31], [.078, MUZ], [.04, MUZ]], 24), 0, GUN_Y, 0, PI / 2), rod([-.22, GUN_Y, 1.0], [-.22, GUN_Y, 1.2], .024, 8));
  T.iron.push(at(G.lathe([[.0398, MUZ - .001], [.0398, 2.2], [.0005, 2.2]], 14), 0, GUN_Y, 0, PI / 2), rod([-.22, GUN_Y, 1.18], [-.22, GUN_Y, 1.3], .01), pb(.2, .25, GUN_Y + .03, GUN_Y + .07, 1.05, 1.075));
  for (const a of [-.34, .34]) for (const b of [-.19, -.02, .15]) T.sm.push(onF(F[7], coneB(), a, b, .04));
  for (const a of [-.49, .49]) { T.d.push(onF(F[7], rb(.13, .03, .09, .008), a, .1, .015)); T.iron.push(onF(F[7], pbox(.08, .006, .012), a, .1, .032)); }
  for (const i of [0, 6]) { T.d.push(onF(F[i], rb(.20, .035, .10, .01), 0, .08, .017), onF(F[i], G.merge(uBar([-.04, 0, 0], [.04, 0, 0], [0, .03, 0], .008)), .12, .22, 0)); T.iron.push(onF(F[i], pbox(.12, .006, .014), 0, .08, .037)); }
  // two-leaf side doors: front leaf with a visor, rear leaf with a pistol-port plug, 4 hinges, handle, rain gutter
  for (const i of [1, 5]) { T.d.push(onF(F[i], rb(.30, .03, .42, .01), .13, -.02, .015), onF(F[i], rb(.27, .03, .42, .01), -.165, -.02, .015), onF(F[i], rb(.13, .03, .07, .008), .13, .06, .04), onF(F[i], lat([[0, 0], [.035, 0], [.025, .02], [0, .024]], 10), -.165, .04, .03), onF(F[i], pbox(.012, .02, .08), -.01, -.04, .04));
    T.iron.push(onF(F[i], pbox(.08, .006, .012), .13, .06, .057)); T.a.push(onF(F[i], pbox(.66, .02, .015), -.02, .215, .01));
    for (const b of [-.15, .11]) T.d.push(onF(F[i], cylLZ(.012, .08), .29, b, .03), onF(F[i], cylLZ(.012, .08), -.31, b, .03));
    for (const a of [.02, .24, -.06, -.27]) for (const b of [-.19, .15]) T.sm.push(onF(F[i], coneB(.012, .01), a, b, .03)); }
  for (const i of [2, 4]) T.d.push(onF(F[i], lat([[0, 0], [.05, 0], [.035, .025], [0, .03]], 12), 0, .04, 0), onF(F[i], G.merge(uBar([-.04, 0, 0], [.04, 0, 0], [0, .03, 0], .008)), -.1, .22, 0));
  // bin on the turret rear (lid with hinges, 2 latches, ribs, brackets) and the white number on its sides and back
  T.d.push(box(-.5, .5, .12, .50, -1.5, -1.06, .015), box(-.515, .515, .50, .53, -1.515, -1.045, .012), cylX(.01, -.35, -.25, .535, -1.045, 6), cylX(.01, .25, .35, .535, -1.045, 6), pb(-.32, -.28, .12, .5, -1.508, -1.5), pb(.28, .32, .12, .5, -1.508, -1.5));
  T.iron.push(pb(-.36, -.32, .44, .52, -1.522, -1.515), pb(.32, .36, .44, .52, -1.522, -1.515)); T.a.push(pb(-.34, -.26, .2, .4, -1.07, -.95), pb(.26, .34, .2, .4, -1.07, -.95));
  for (const s of [-1, 1]) NUM.push(at(new THREE.PlaneGeometry(.26, .30), s * .503, .31, -1.28, 0, s * PI / 2, 0)); NUM.push(at(new THREE.PlaneGeometry(.26, .30), 0, .31, -1.503, 0, PI, 0));
  // roof: commander's cupola (5 visors, two-piece hatch), vent, 2 signal ports, 3 lifting eyes
  T.a.push(at(lat([[0, 0], [.36, 0], [.36, .04], [.335, .05], [.335, .27], [.35, .28], [.35, .33], [.30, .345], [0, .345]], 32), 0, Y1, -.50));
  T.d.push(at(lat([[0, 0], [.27, 0], [.27, .02], [.22, .035], [0, .045]], 20), 0, Y1 + .345, -.50), pb(-.31, -.27, Y1 + .34, Y1 + .37, -.56, -.44), pb(.27, .31, Y1 + .34, Y1 + .37, -.56, -.44)); T.iron.push(pb(-.004, .004, Y1 + .375, Y1 + .392, -.76, -.24));
  for (let i = 0; i < 5; i++) { const a = i * PI * .4, x = Math.sin(a), z = Math.cos(a); T.d.push(at(rb(.14, .07, .03, .008), x * .345, Y1 + .17, -.50 + z * .345, 0, a, 0)); T.iron.push(at(pbox(.09, .012, .004), x * .362, Y1 + .17, -.50 + z * .362, 0, a, 0)); }
  T.d.push(at(lat([[0, 0], [.10, 0], [.10, .02], [.07, .045], [0, .05]], 14), 0, Y1 + .012, .35)); for (const x of [-.42, .42]) T.d.push(at(lat([[0, 0], [.055, 0], [.04, .016], [0, .02]], 10), x, Y1 + .012, .05));
  for (const [x, z] of [[-.62, .1], [.62, .1], [0, .74]]) T.d.push(at(new THREE.TorusGeometry(.035, .009, 5, 8, PI), x, Y1 + .012, z, 0, z > .5 ? 0 : PI / 2));
  for (const k in T) for (const g of T[k]) H[k].push(g.translate(TUR[0], TUR[1], TUR[2]));
  const geo = {}; for (const k in H) geo[k] = G.boxUV(G.merge(H[k]));
  return KIT = { mt: materials(), geo, num: G.merge(NUM).translate(TUR[0], TUR[1], TUR[2]), path, cnt, lkB: G.boxUV(lk.body), lkW: G.boxUV(lk.worn), rwD: G.boxUV(rwD), spD: G.boxUV(spD), spT: G.boxUV(spT), idD: G.boxUV(idD) }; }

export async function build(ctx, { n = 1 } = {}) {
  const K = kit(), mt = K.mt, group = new THREE.Group(); group.name = 'panzer4_' + n;
  const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = true; group.add(o); return o; };
  const inst = (g, m, c) => { const o = new THREE.InstancedMesh(g, m, c); o.castShadow = o.receiveShadow = true; group.add(o); return o; };
  for (const k of ['a', 'd', 'l', 'trk', 'worn', 'iron', 'rub', 'wood', 'rust', 'wht', 'blk']) mesh(K.geo[k], mt[k]);
  mesh(K.geo.sm, mt.a, false); mesh(K.num, numMat(ctx, n), false);
  const lkB = inst(K.lkB, mt.trk, K.cnt * 2), lkW = inst(K.lkW, mt.worn, K.cnt * 2), rw = inst(K.rwD, mt.a, 16), spD = inst(K.spD, mt.a, 2), spT = inst(K.spT, mt.worn, 2), idD = inst(K.idD, mt.a, 2);
  const RZ = [new THREE.Matrix4().makeRotationZ(PI / 2), new THREE.Matrix4().makeRotationZ(-PI / 2)], st = { roll: 0 }, P = K.path, m = new THREE.Matrix4();
  const wheel = (o, i, s, y, z, a) => { o.setMatrixAt(i, m.makeRotationX(a).multiply(RZ[s > 0 ? 1 : 0]).setPosition(s * TX, y, z)); };
  function set({ roll } = {}) { if (roll !== undefined) st.roll = roll; const r = st.roll, p = P.len / K.cnt;
    for (let k = 0; k < 2; k++) { const s = k ? 1 : -1;
      for (let i = 0; i < 8; i++) wheel(rw, k * 8 + i, s, WY, RWZ[i], r / WR + i * 1.3 + k * .7);
      wheel(spD, k, s, SP[1], SP[0], r / (SP[2] + TH / 2)); wheel(spT, k, s, SP[1], SP[0], r / (SP[2] + TH / 2)); wheel(idD, k, s, ID[1], ID[0], r / (ID[2] + TH / 2) + k);
      for (let i = 0; i < K.cnt; i++) { let q = (i * p - r) % P.len; if (q < 0) q += P.len; const j = Math.min(P.n - 1, Math.floor(q / DS)); m.makeRotationX(P.A[j]).setPosition(s * TX, P.Y[j], P.Z[j]); lkB.setMatrixAt(k * K.cnt + i, m); lkW.setMatrixAt(k * K.cnt + i, m); } }
    for (const o of [lkB, lkW, rw, spD, spT, idD]) o.instanceMatrix.needsUpdate = true; }
  set({ roll: 0 }); for (const o of [lkB, lkW, rw, spD, spT, idD]) o.computeBoundingSphere();
  return { group, set, anchors: { muzzle: [...ANCH.muzzle], cupola: [...ANCH.cupola], exhaust: [...ANCH.exhaust] } };
}

// demo: ?m=props/panzer4 on the sheet stage (world/showcase.js); views in the header. Views 7–13 rebuild the cameras of the tank's original world demo: per view the tank turns by
// a yaw (YF = driving east with the dawn sun on the front and the right side, YR = turned so the sun lights the rear), cameras are given in the tank frame and mapped by W.
export async function demo(ctx) {
  await import('../world/states_war.js');
  const { showcase } = await import('../world/showcase.js');
  const tanks = []; for (let i = 0; i < 5; i++) { const p = await build(ctx, { n: i + 1 }); p.group.visible = i === 0; ctx.scene.add(p.group); tanks.push(p); }
  const mud = new THREE.Mesh(new THREE.CircleGeometry(220, 96).rotateX(-PI / 2), M.matte(PAL.mud, .95)); mud.position.y = .01; mud.receiveShadow = true; mud.visible = false; ctx.scene.add(mud);
  const YF = PI / 2 + .35, YR = -1.07, GAP = 5.92 + 4.5, W = (a, [x, y, z]) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];
  const pose = (yaw, cnt, roll) => tanks.forEach((p, i) => { p.group.visible = i < cnt; p.group.position.set(...W(yaw, [0, 0, -i * GAP])); p.group.rotation.y = yaw; p.set({ roll: roll + i * .37 }); });
  // [yaw, camera and target in the frame of the first tank, fov, number of tanks]
  const V = [[YF, [-3.7, 1.5, 6.2], [-.2, 1.35, 1.8], 56, 1], [YF, [-21, 1.7, 0], [0, 1.35, 0], 34, 1], [YR, [9.5, 4.2, -17.5], [0, 1.3, 0], 34, 1], [YF, [-2.5, 10, 11.6], [0, 0, -.3], 58, 1],
    [YF, [-2.6, 2.75, 4.6], [-.1, 2.1, 1.0], 56, 1], [YF, [-4.4, .95, 2.6], [-1.44, .6, 1.9], 56, 1], [YF, [-4.4, 1.6, 8.2], [-.5, 1.4, -9], 56, 5]];
  const mid = W(YF, [0, 0, -2 * GAP]);
  const views = V.map(([yaw, c, l, fov, cnt], k) => ({ pos: W(yaw, c), look: W(yaw, l), fov, state: 'war_dawn', ...(cnt > 1 ? { shadow: { cx: mid[0], cz: mid[2], half: 30, dist: 160 } } : {}),
    set() { mud.visible = true; pose(yaw, cnt, k * .5); } }));
  return showcase(ctx, tanks[0].group, { front: 'z', fit: .72, views, onView() { mud.visible = false; pose(0, 1, 0); } });
}
