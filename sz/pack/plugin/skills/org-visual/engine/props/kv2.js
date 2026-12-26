// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/kv2.js: KV-2 heavy tank (152 mm howitzer in the tall box turret), hero model built entirely in code.
// Units: metres. Frame: front = +Z, up = +Y, origin on the ground under the middle of the hull; 6.8 × 3.3 × 3.25 m (turret roof; periscopes and lifting eyes +9 cm).
// build(ctx, o) → { group, turret, set({ turretYaw }), anchors }: o.hex = paint colour (default PAL.paint), o.tone = its shade factor (.8), o.parent = where to add the group.
//   Hull + turret (group `turret`, origin on the hull roof at the turret centre); set({ turretYaw: rad }) turns the turret (positive = gun toward +X). Values are remembered.
//   anchors (frame, turret straight): turret = turret origin, muzzle = end of the howitzer, star = centre of the star on the +X turret side.
// Materials: satin paint in 3 shades (base, −7 % hatches and boxes, +7 % roof plates) with a gentle sheet waviness, cast mantlet with coarse grain, cast track steel with polished
//   bare-steel wear, iron, wood, rust, canvas, headlight glass; the red stars are geometry. No onBeforeCompile (mud and dust belong to the scene).
// demo(ctx), sheet stage world/showcase.js on a mud ground: t = 0–3 sheet angles (state hill), 4–6 light strip (yard, grey, moon). Before/after views in yard_spring with the cameras
//   of the source demo (machine turned −0.35 rad so the sun comes from the front-left, by π − 0.35 for the rear view): 7 front three-quarter close (4 m, eye height), 8 side,
//   9 rear three-quarter, 10 drone (10 m, 40° down), 11 turret and mantlet, 12 running gear. Feature views (steppe_summer): 13 turret turned 40° toward +X, 14 rear (engine deck, exhausts).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const G = M.G, PI = Math.PI, C = h => new THREE.Color(h);
// colours of the source film: dark olive paint (shaded by o.tone), track steel, red star, yard mud (demo ground)
export const PAL = { paint: '#47553c', track: '#2c2d2a', star: '#d42a2a', mud: '#8a6248' };

// ── shape helpers (geometry is moved into place at once and merged by material) ──
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _u = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3();
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s));
const onN = (g, x, y, z, nx, ny, nz) => g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromUnitVectors(_u, _v.set(nx, ny, nz).normalize()), _s));   // shape Y axis → normal n
const rb = (w, h, d, r = .012) => G.rbox(w, h, d, r, 1);                                                                                  // box with a bevel (108 triangles)
const box = (x0, x1, y0, y1, z0, z1, r = .012) => at(rb(x1 - x0, y1 - y0, z1 - z0, r), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);        // box by its extreme coordinates
const bx = (s, x0, x1, ...a) => s > 0 ? box(x0, x1, ...a) : box(-x1, -x0, ...a);                                                          // the same, mirrored for the side s = ±1
const pb = (x0, x1, y0, y1, z0, z1) => at(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);   // sharp box (12 triangles) for small parts
const px = (s, x0, x1, ...a) => s > 0 ? pb(x0, x1, ...a) : pb(-x1, -x0, ...a);
const sx = (s, x0, x1) => s > 0 ? [x0, x1] : [-x1, -x0];
const cylX = (r, x0, x1, y = 0, z = 0, seg = 24) => at(new THREE.CylinderGeometry(r, r, x1 - x0, seg), (x0 + x1) / 2, y, z, 0, 0, PI / 2);
const cylY = (r, y0, y1, x = 0, z = 0, seg = 24, r1 = r) => at(new THREE.CylinderGeometry(r1, r, y1 - y0, seg), x, (y0 + y1) / 2, z);
const cylZ = (r, z0, z1, x = 0, y = 0, seg = 24, r1 = r) => at(new THREE.CylinderGeometry(r1, r, z1 - z0, seg), x, y, (z0 + z1) / 2, PI / 2, 0, 0);   // r1 = radius of the front end
const rod = (a, b, r = .012, seg = 6) => { const d = _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length();                       // rod between two points
  return new THREE.CylinderGeometry(r, r, l, seg).applyMatrix4(_m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q.setFromUnitVectors(_u, d.normalize()), _s)); };
const cable = (p, r = .014) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(...q)), false, 'centripetal'), p.length * 12, r, 6);   // cable through points without overshoot
const add3 = (a, o) => [a[0] + o[0], a[1] + o[1], a[2] + o[2]];
const uBar = (a, b, o, r = .011) => [rod(a, add3(a, o), r), rod(add3(a, o), add3(b, o), r), rod(b, add3(b, o), r)];                         // grab handle: two legs + a bar
const barXY = (x0, y0, x1, y1, z, w, t) => at(new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), t, w), (x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, Math.atan2(y1 - y0, x1 - x0));
const hexB = (r = .013, h = .011) => new THREE.CylinderGeometry(r, r, h, 6).translate(0, h / 2, 0);                                       // hex bolt head (stands on y = 0)
const coneB = (r = .022, h = .018) => new THREE.CylinderGeometry(r * .45, r, h, 8).translate(0, h / 2, 0);                                // conical armour bolt head
const hard = p => p.flatMap((q, i) => (i && i < p.length - 1) ? [q, q] : [q]);                                                           // doubled profile points = sharp edges on a lathe shape
const lat = (p, seg = 24) => G.lathe(hard(p), seg);                                                                                      // lathe shape, profile counter-clockwise (r to the right, y up)
const spin = (g, a) => at(g, 0, 0, 0, 0, a, 0);
const ring = (p, cx, cy, r, m, a0 = 0) => { for (let i = 0; i < m; i++) { const a = a0 + i / m * PI * 2; p[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } return p; };
// segment of the hull side profile [z, y] → [z, y]: if the profile runs clockwise (roof forward, front down), n is the outward normal. on() lays a shape on the segment (local Y = normal, Z = along the segment)
const seg = (A, B) => { const dz = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dz, dy); return { A, l, phi: Math.atan2(-dy, dz), u: [dz / l, dy / l], n: [-dy / l, dz / l] }; };
const pt = (S, x, t, h = 0) => [x, S.A[1] + S.u[1] * t + S.n[1] * h, S.A[0] + S.u[0] * t + S.n[0] * h];
const on = (S, g, x, t, h = 0) => { const p = pt(S, x, t, h); return at(g, p[0], p[1], p[2], S.phi); };
// wheels: axis = Y, outer side = +Y (turned onto the side s by rz = −s·π/2)
const side = (g, s, y, z, x) => at(g, s * x, y, z, 0, 0, -s * PI / 2);
// wheel disc with real lightening holes (axis Y, thickness t from height y)
function web(R, rh, n, rr, hr, y, t, a0 = 0) { const sh = ring(new THREE.Shape(), 0, 0, R, 32); if (rh) sh.holes.push(ring(new THREE.Path(), 0, 0, rh, 16));
  for (let i = 0; i < n; i++) { const a = a0 + i / n * PI * 2; sh.holes.push(ring(new THREE.Path(), Math.cos(a) * rr, Math.sin(a) * rr, hr, 12)); }
  return at(new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }), 0, y, 0, -PI / 2); }
// toothed ring of the drive wheel (axis Y after turning by −π/2 about X)
function gear(N, r0, r1, rh, t) { const sh = new THREE.Shape(); let k = 0;
  for (let i = 0; i < N; i++) for (const [f, r] of [[-.32, r0], [-.15, r1], [.15, r1], [.32, r0]]) { const a = (i + f) / N * PI * 2; sh[k++ ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  sh.holes.push(ring(new THREE.Path(), 0, 0, rh, 24)); return new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); }

// ── track of separate links. cs = [[z, y, r], …] counter-clockwise in the z–y plane (the lower run goes forward); sag[i] = sag of the straight run after wheel i
function trackPath(cs, th, sag = {}) {
  const K = cs.map(([z, y, r]) => [z, y, r + th / 2]), n = K.length, N = [], P = [];
  const push = (z, y) => { const q = P[P.length - 1]; if (!q || Math.hypot(q[0] - z, q[1] - y) > 1e-5) P.push([z, y]); };
  for (let i = 0; i < n; i++) { const a = K[i], b = K[(i + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], D = Math.hypot(dz, dy), uz = dz / D, uy = dy / D, k = (a[2] - b[2]) / D, q = Math.sqrt(1 - k * k);
    N.push([uz * k + uy * q, uy * k - uz * q]); }                                                // normal of the common tangent a → b (out of the outline)
  for (let i = 0; i < n; i++) { const c = K[i], n0 = N[(i + n - 1) % n], n1 = N[i], a0 = Math.atan2(n0[1], n0[0]); let d = Math.atan2(n1[1], n1[0]) - a0; while (d < -PI / 2) d += PI * 2; while (d > PI * 1.5) d -= PI * 2; d = Math.max(0, d);
    const m = Math.max(1, Math.ceil(d / .06)); for (let j = 0; j <= m; j++) { const a = a0 + d * j / m; push(c[0] + Math.cos(a) * c[2], c[1] + Math.sin(a) * c[2]); }
    if (sag[i]) { const b = K[(i + 1) % n], p0 = [c[0] + n1[0] * c[2], c[1] + n1[1] * c[2]], p1 = [b[0] + n1[0] * b[2], b[1] + n1[1] * b[2]];   // sag: a parabola inward
      for (let j = 1; j < 12; j++) { const f = j / 12, h = sag[i] * 4 * f * (1 - f); push(p0[0] + (p1[0] - p0[0]) * f - n1[0] * h, p0[1] + (p1[1] - p0[1]) * f - n1[1] * h); } } }
  P.push(P[0]); return P; }
// link(ll) → { body, worn } in the link frame: +Y in toward the wheels, −Y out (grouser), Z along the track, X across
function trackGeo(cs, { x, th, pitch, gap = .012, sag, link }) {
  const P = trackPath(cs, th, sag), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const len = S[S.length - 1], cnt = Math.round(len / pitch), p = len / cnt, T = link(p - gap), out = { body: [], worn: [] }; let k = 1;
  for (let i = 0; i < cnt; i++) { const s = (i + .5) * p; while (S[k] < s) k++;
    const a = P[k - 1], b = P[k], f = (s - S[k - 1]) / (S[k] - S[k - 1]), z = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (const key of ['body', 'worn']) out[key].push(at(T[key].clone(), x, y, z, ang, 0, 0)); }
  return { body: G.merge(out.body), worn: G.merge(out.worn), n: cnt }; }
// KV link: cast plate 0.70 m, pin, cross grouser (bare steel), centre guide horn and polished wheel paths
const kvLink = ll => ({ body: G.merge([rb(.70, .045, ll, .007), at(new THREE.CylinderGeometry(.027, .027, .70, 8), 0, 0, ll / 2 + .006, 0, 0, PI / 2)]),
  worn: G.merge([pb(-.32, .32, -.0412, -.0215, -.022, .022), at(new THREE.CylinderGeometry(.015, .05, .085, 4), 0, .065, 0, 0, PI / 4, 0), pb(.07, .23, .0225, .0255, -ll / 2 + .01, ll / 2 - .01), pb(-.23, -.07, .0225, .0255, -ll / 2 + .01, ll / 2 - .01)]) });

// ── materials: paint in 3 shades of one colour, satin; the textures give only normal and roughness ──
const tex = (key, p0, k0, p1, k1, r0, strength, tile) => M.memo('kv2Tex' + key, () => M.bake(256, (u, v) => { const h = M.pn(u, v, p0, 1) * k0 + M.pn(u, v, p1, 2) * k1; return [1, 1, 1, h, r0 + h * .16]; }, { strength, rough: true, rep: [1 / tile, 1 / tile] }));
const plateTex = () => tex('plate', 5, .7, 28, .3, .44, 1.5, 1.5), castTex = () => tex('cast', 46, .8, 9, .2, .56, 2.2, .7);   // rolled sheet (gentle waviness) / casting (coarse grain)
const lacq = (hex, k, cast = false) => M.memo(`kv2Lacq${hex}${k}${cast}`, () => { const t = cast ? castTex() : plateTex();
  return new THREE.MeshPhysicalMaterial({ color: C(hex).multiplyScalar(k), roughness: 1, metalness: 0, clearcoat: .28, clearcoatRoughness: .35, envMapIntensity: 1.2, normalMap: t.normalMap, roughnessMap: t.roughnessMap, normalScale: new THREE.Vector2(.6, .6) }); });
const DK = .93, LT = 1.07;   // paint shades: darker (hatches, boxes), lighter (roof plates)
const materials = (hex, tone) => ({ kvA: lacq(hex, tone), kvD: lacq(hex, tone * DK), kvL: lacq(hex, tone * LT), kvC: lacq(hex, tone, true),
  trk: M.memo('kv2Trk' + PAL.track, () => { const t = castTex(); return new THREE.MeshStandardMaterial({ color: C(PAL.track), metalness: .6, roughness: 1, roughnessMap: t.roughnessMap, normalMap: t.normalMap, envMapIntensity: 1 }); }),
  worn: M.memo('kv2Worn', () => new THREE.MeshStandardMaterial({ color: C('#8a8b87'), metalness: .9, roughness: .45, envMapIntensity: 1.1 })),   // bare steel where metal rubs
  grille: M.memo('kv2Grille', () => { const t = M.bake(64, (u, v) => { const fu = u * 4 % 1, fv = v * 4 % 1, w = 1 - M.sst(.07, .17, Math.min(fu, 1 - fu, fv, 1 - fv)); return [.03 + w * .17, .03 + w * .18, .03 + w * .17, w, .6]; }, { strength: 3, rep: [11, 11] });
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .6, metalness: .5, envMapIntensity: .8 }); }),
  lens: M.memo('kv2Lens', () => new THREE.MeshPhysicalMaterial({ color: C('#dfe6ea'), roughness: .12, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.6 })),   // headlight glass
  star: M.memo('kv2Star' + PAL.star, () => new THREE.MeshStandardMaterial({ color: C(PAL.star), roughness: .6, metalness: 0, envMapIntensity: .7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })),
  iron: M.iron(.5), rust: M.rust(), wood: M.timber(), canvas: M.burlap() });
const mk = (list, mat, shadow = true) => { const m = G.mesh(G.boxUV(G.merge(list)), mat); m.castShadow = shadow; return m; };              // UVs in metres; small parts under 3 cm cast no shadow

// ── KV-2 ──
const KV_T = [0, 1.6, .45], KV_GUN = .9;                                         // turret centre on the hull roof; howitzer axis height in the turret
function buildKV(mt) {
  const H = { a: [], d: [], l: [], sm: [], trk: [], worn: [], iron: [], wood: [], rust: [], grille: [], canvas: [], lens: [] }, T = { a: [], d: [], l: [], cast: [], sm: [], star: [], iron: [] };
  const TX = 1.30, HW = .93, RW = [-2.05, -1.23, -.41, .41, 1.23, 2.05], WY = .36, WR = .295, SP = [-2.98, .76, .34], ID = [2.98, .74, .31], RR = [1.64, 0, -1.64], RY = .95;
  // ── running gear. Road wheel Ø 0.59: dish with a recess and hub, disc with 8 lightening holes and bolts, inner half; tyre ring = steel
  const rwA = G.merge([lat([[0, .05], [.262, .05], [.262, .216], [.25, .216], [.25, .13], [.116, .13], [.116, .246], [.085, .262], [.04, .272], [0, .272]], 32), web(.256, .112, 8, .188, .032, .186, .014), lat([[0, -.23], [.262, -.23], [.262, -.05], [0, -.05]], 24)]);
  const rwW = G.merge([lat([[.258, .05], [.295, .05], [.295, .23], [.258, .23], [.258, .05]], 36), lat([[.258, -.23], [.295, -.23], [.295, -.05], [.258, -.05], [.258, -.23]], 24)]);
  const rwS = G.merge(Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * PI * 2; return at(hexB(.011, .01), Math.cos(a) * .146, .2, Math.sin(a) * .146); }));
  // drive wheel: drum with a domed cap and a ring of bolts + 2 toothed rings (steel); idler: ring with a groove, disc with 6 holes and ribs, hub
  const spA = lat([[0, -.25], [.25, -.25], [.25, .2], [.305, .2], [.305, .236], [.25, .25], [.15, .286], [.06, .3], [0, .3]], 32);
  const spW = G.merge([at(gear(15, .322, .384, .2, .028), 0, .172, 0, -PI / 2), at(gear(15, .322, .384, .2, .028), 0, -.2, 0, -PI / 2)]);
  const spS = G.merge(Array.from({ length: 12 }, (_, i) => at(coneB(.018, .014), Math.cos(i * PI / 6) * .278, .24, Math.sin(i * PI / 6) * .278)));
  const idA = G.merge([lat([[.262, -.21], [.31, -.21], [.31, -.045], [.288, -.045], [.288, .045], [.31, .045], [.31, .21], [.262, .21], [.262, -.21]], 32), web(.266, .08, 6, .172, .055, .15, .016, PI / 6), lat([[0, -.2], [.085, -.2], [.085, .2], [.07, .235], [0, .245]], 20),
    ...Array.from({ length: 6 }, (_, i) => spin(at(new THREE.BoxGeometry(.165, .03, .016), .172, .18, 0), i * PI / 3))]);
  const rrA = lat([[0, -.1], [.11, -.1], [.11, .1], [.06, .1], [.05, .135], [0, .14]], 20), rrR = lat([[.108, -.11], [.15, -.11], [.15, .11], [.108, .11], [.108, -.11]], 24);
  // ── hull: side profile (z, y) clockwise, extruded to the width between the tracks
  const yg = z => 1.02 + (3.30 - z) * .25 / .88;                                                                                       // height of the upper glacis plate
  const GL = seg([2.42, 1.27], [3.30, 1.02]), DP = seg([2.24, 1.60], [2.42, 1.27]), LF = seg([3.27, .90], [2.74, .44]), RD = seg([-2.95, 1.52], [-2.25, 1.60]), MS = seg([-3.09, .985], [-3.33, 1.06]);
  const FF = seg([3.05, 1.25], [3.40, 1.12]), FR = seg([-3.40, 1.17], [-3.20, 1.25]);                                                  // sloped front and rear of the fender
  const sh = new THREE.Shape(); sh.moveTo(2.74, .44); sh.lineTo(-2.86, .44); sh.absarc(-2.86, .76, .32, PI * 1.5, PI * .75, true); sh.lineTo(-3.33, 1.06); sh.lineTo(-3.35, 1.12); sh.absarc(-2.95, 1.12, .40, PI, PI / 2, true);
  sh.lineTo(-2.25, 1.60); sh.lineTo(2.24, 1.60); sh.lineTo(2.42, 1.27); sh.lineTo(3.30, 1.02); sh.lineTo(3.27, .90);
  const core = new THREE.ExtrudeGeometry(sh, { depth: HW * 2 - .03, bevelEnabled: true, bevelThickness: .015, bevelSize: .015, bevelOffset: -.015, bevelSegments: 1, steps: 1, curveSegments: 10 }); core.translate(0, 0, -(HW - .015));
  H.a.push(at(core, 0, 0, 0, 0, -PI / 2, 0));
  // rounded rear plates (smooth cylinder skins 12 mm above the core) + bolts, handle, caps, mesh under the overhang
  const skin = (zc, yc, r, a0, da) => at(new THREE.CylinderGeometry(r, r, HW * 2 - .04, 24, 1, true, a0, da), 0, yc, zc, 0, 0, PI / 2);
  const arc = (zc, yc, r, a, x) => [x, yc + r * Math.sin(a), zc + r * Math.cos(a), 0, Math.sin(a), Math.cos(a)];                         // point and normal on the cylinder (angle from +Z toward +Y)
  H.a.push(skin(-2.95, 1.12, .412, PI / 2, PI / 2), skin(-2.86, .76, .332, PI * .75, PI * .75));
  for (let i = 0; i < 9; i++) { const x = -.8 + i * .2; H.sm.push(onN(coneB(), ...arc(-2.95, 1.12, .412, 1.69, x)), onN(coneB(), ...arc(-2.95, 1.12, .412, 2.97, x)), onN(coneB(), ...arc(-2.86, .76, .332, 2.5, x))); }
  { const p = arc(-2.95, 1.12, .412, 2.36, 0); H.d.push(...uBar([-.3, p[1], p[2]], [.3, p[1], p[2]], [0, p[4] * .05, p[5] * .05], .011)); }
  for (const x of [-.24, .24]) H.d.push(onN(lat([[0, 0], [.085, 0], [.085, .018], [.06, .03], [0, .034]], 20), ...arc(-2.86, .76, .332, 3.1, x)));
  H.grille.push(on(MS, new THREE.BoxGeometry(HW * 2 - .1, .008, MS.l - .02), 0, MS.l / 2, .004));
  // shackle: 2 lugs, pin, U-shaped eye (f = +1 front, −1 rear)
  const shackle = (x, y, z, f, dep) => { for (const o of [-.048, .048]) H.a.push(box(x + o - .013, x + o + .013, y - .05, y + .05, Math.min(z - f * dep, z + f * .03), Math.max(z - f * dep, z + f * .03), .008));
    H.iron.push(rod([x - .075, y, z], [x + .075, y, z], .015, 8), G.tube([[x - .03, y, z], [x - .05, y - .09, z + f * .012], [x, y - .15, z + f * .02], [x + .05, y - .09, z + f * .012], [x + .03, y, z]], .016, 6)); };
  // front: strips with conical bolts on the nose, welds, driver's visor with hinges, ball-mounted machine gun, plug, headlight, horn
  H.a.push(on(GL, rb(1.82, .014, .10, .005), 0, GL.l - .055, .007), on(LF, rb(1.82, .014, .10, .005), 0, .055, .007));
  for (let i = 0; i < 9; i++) H.sm.push(on(GL, coneB(), -.8 + i * .2, GL.l - .055, .014), on(LF, coneB(), -.8 + i * .2, .055, .014));
  for (const [z, y] of [[2.24, 1.60], [2.42, 1.27]]) H.sm.push(rod([-HW + .02, y, z], [HW - .02, y, z], .011, 5));
  H.d.push(on(DP, rb(.38, .05, .19, .012), 0, .19, .025), on(DP, cylX(.016, -.16, -.07, 0, 0, 8), 0, .08, .034), on(DP, cylX(.016, .07, .16, 0, 0, 8), 0, .08, .034));
  H.d.push(on(DP, lat([[0, 0], [.155, 0], [.155, .03], [.115, .05], [0, .05]], 24), -.52, .19), on(DP, lat([[0, 0], [.08, 0], [.08, .016], [.055, .028], [0, .032]], 16), .52, .19));
  H.iron.push(on(DP, new THREE.BoxGeometry(.22, .008, .024), 0, .2, .052));
  for (const x of [-.15, .15]) for (const t of [.13, .255]) H.sm.push(on(DP, coneB(.014, .012), x, t, .05));
  { const mg = pt(DP, -.52, .19, .045); H.a.push(at(new THREE.SphereGeometry(.1, 20, 12), ...mg)); H.iron.push(rod(mg, [mg[0], mg[1] + .01, mg[2] + .2], .026, 10), rod(mg, [mg[0], mg[1] + .018, mg[2] + .36], .015, 8)); }
  H.d.push(cylY(.015, yg(2.72) - .01, 1.275, .66, 2.72, 8), at(lat([[0, -.085], [.045, -.075], [.08, -.025], [.088, .03], [.088, .045], [.074, .045], [.074, .022], [0, .022]], 24), .66, 1.355, 2.72, PI / 2), cylY(.012, yg(2.72) - .01, 1.27, -.66, 2.72, 8));
  H.lens.push(at(lat([[0, .022], [.074, .022], [.06, .038], [0, .044]], 20), .66, 1.355, 2.72, PI / 2));
  H.iron.push(at(lat([[0, -.05], [.042, -.05], [.042, .005], [.03, .012], [.058, .055], [.05, .058], [.015, .012], [0, .012]], 16), -.66, 1.305, 2.74, PI / 2));
  // front roof: plate with bolts, driver's hatch with hinge, ventilator dome
  H.l.push(box(-.88, .88, 1.60, 1.612, 1.74, 2.215, .005)); for (let i = 0; i < 9; i++) H.sm.push(at(coneB(.018, .014), -.8 + i * .2, 1.612, 2.17));
  H.d.push(at(lat([[0, 0], [.2, 0], [.2, .022], [.17, .032], [0, .042]], 28), .34, 1.612, 1.985), cylX(.014, .26, .42, 1.63, 1.775, 8), at(lat([[0, 0], [.1, 0], [.1, .02], [.07, .05], [0, .058]], 20), -.44, 1.612, 1.985));
  // engine cover: middle plate with bolts, hatch with a dome, hinges and handle; rear sloped plate with 2 round hatches
  H.l.push(box(-.47, .47, 1.60, 1.614, -2.22, -.92, .005), on(RD, rb(1.74, .012, RD.l - .06, .005), 0, RD.l / 2, .006));
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) H.sm.push(at(coneB(.018, .014), s * .43, 1.614, -2.14 + i * .19));
  H.d.push(box(-.33, .33, 1.614, 1.644, -1.98, -1.22, .012), at(lat([[0, 0], [.15, 0], [.14, .03], [.06, .052], [0, .055]], 24), 0, 1.644, -1.6), cylX(.015, -.25, -.1, 1.65, -1.22, 8), cylX(.015, .1, .25, 1.65, -1.22, 8), ...uBar([-.09, 1.644, -1.9], [.09, 1.644, -1.9], [0, .04, 0], .009));
  for (let i = 0; i < 8; i++) for (const t of [.06, RD.l - .06]) H.sm.push(on(RD, coneB(.018, .014), -.77 + i * .22, t, .012));
  for (const s of [-1, 1]) { H.d.push(on(RD, lat([[0, 0], [.19, 0], [.19, .02], [.16, .03], [0, .042]], 24), s * .36, .33, .012), on(RD, G.merge(uBar([-.05, 0, 0], [.05, 0, 0], [0, .03, 0], .008)), s * .36, .33, .05));
    for (let i = 0; i < 8; i++) H.sm.push(on(RD, hexB(.01, .009), s * .36 + Math.cos(i * PI / 4) * .174, .33 + Math.sin(i * PI / 4) * .174, .034)); }
  // box on the fender: body, ribbed lid, 2 hinges at the hull, 2 latches
  const stow = (s, z0, z1) => { H.d.push(bx(s, 1.02, 1.58, 1.25, 1.43, z0, z1, .015), bx(s, 1.005, 1.595, 1.43, 1.468, z0 - .012, z1 + .012, .016));
    for (const f of [.25, .75]) { const z = z0 + (z1 - z0) * f; H.d.push(px(s, 1.02, 1.58, 1.468, 1.476, z - .025, z + .025), px(s, 1.582, 1.592, 1.37, 1.45, z - .025, z + .025)); H.a.push(cylZ(.012, z - .06, z + .06, s * 1.0, 1.44, 8)); } };
  for (const s of [-1, 1]) {
    const tr = trackGeo([[RW[0], WY, WR], [RW[5], WY, WR], ID, ...RR.map(z => [z, RY, .15]), SP], { x: s * TX, th: .045, pitch: .16, sag: { 2: .03, 3: .032, 4: .032, 5: .03 }, link: kvLink });
    H.trk.push(tr.body); H.worn.push(tr.worn);
    RW.forEach((z, i) => { const a = i * 1.7 + (s > 0 ? .4 : 0);                                                                         // 6 road wheels with arm and torsion-bar stub
      H.a.push(side(spin(rwA.clone(), a), s, WY, z, TX), cylX(.06, ...sx(s, HW - .01, 1.08), WY, z, 12), at(rb(.07, .1, .40, .02), s * .99, WY + .085, z + .17, -.44, 0, 0), cylX(.075, ...sx(s, HW - .01, 1.04), WY + .17, z + .35, 12));
      H.worn.push(side(rwW.clone(), s, WY, z, TX)); H.sm.push(side(spin(rwS.clone(), a), s, WY, z, TX)); });
    H.a.push(side(spA.clone(), s, SP[1], SP[0], TX), side(spin(idA.clone(), .3), s, ID[1], ID[0], TX), cylX(.2, ...sx(s, HW - .01, 1.05), SP[1], SP[0], 20), cylX(.07, ...sx(s, HW - .01, 1.1), ID[1], ID[0], 12));
    H.worn.push(side(spW.clone(), s, SP[1], SP[0], TX)); H.sm.push(side(spS.clone(), s, SP[1], SP[0], TX));
    for (const z of RR) { H.a.push(side(rrA.clone(), s, RY, z, TX), cylX(.045, ...sx(s, HW - .01, 1.2), RY, z, 10)); H.iron.push(side(rrR.clone(), s, RY, z, TX)); }   // 3 return rollers with rubber
    // full-length fender with a bent lip, sloped front and rear, cross strips with bolts, 4 triangular braces
    H.a.push(bx(s, HW, 1.65, 1.238, 1.25, -3.2, 3.05, .005), bx(s, 1.632, 1.65, 1.205, 1.25, -3.2, 3.05, .005), on(FF, rb(.72, .012, FF.l, .005), s * 1.29, FF.l / 2, -.006), on(FR, rb(.72, .012, FR.l, .005), s * 1.29, FR.l / 2, -.006));
    for (const z of [-2.4, -1.2, 0, 1.2, 2.4]) { H.a.push(px(s, HW + .02, 1.63, 1.25, 1.257, z - .02, z + .02)); for (const x of [1.03, 1.29, 1.55]) H.sm.push(at(hexB(.011, .009), s * x, 1.257, z)); }
    for (const z of [-2.62, -1.0, 1.40, 2.15]) { H.a.push(barXY(s * HW, 1.53, s * 1.58, 1.262, z, .045, .014), px(s, HW, HW + .012, 1.27, 1.56, z - .04, z + .04), px(s, 1.50, 1.62, 1.25, 1.262, z - .04, z + .04));
      H.sm.push(onN(hexB(.011, .009), s * (HW + .012), 1.50, z, s, 0, 0), onN(hexB(.011, .009), s * (HW + .012), 1.32, z, s, 0, 0), at(hexB(.011, .009), s * 1.60, 1.262, z)); }
    // hull side above the fender: row of conical bolts and 2 vertical welds
    for (let i = 0; i < 18; i++) H.sm.push(onN(coneB(.018, .014), s * HW, 1.55, -2.15 + i * .25, s, 0, 0));
    for (const z of [-.9, 1.25]) H.sm.push(rod([s * (HW + .002), 1.252, z], [s * (HW + .002), 1.598, z], .01, 5));
    // intake grilles beside the engine, exhaust with a flange
    H.a.push(bx(s, .50, .91, 1.60, 1.645, -2.2, -.95, .012), px(s, .52, .535, 1.645, 1.658, -2.18, -.97), px(s, .875, .89, 1.645, 1.658, -2.18, -.97)); H.grille.push(px(s, .53, .88, 1.645, 1.65, -2.17, -.98));
    for (const z of [-2.17, -1.88, -1.575, -1.27, -.98]) H.a.push(px(s, .52, .89, 1.65, 1.658, z - .012, z + .012));
    H.rust.push(G.tube([[s * .68, 1.54, -2.36], [s * .68, 1.67, -2.41], [s * .68, 1.735, -2.54], [s * .68, 1.72, -2.70]], .05, 10)); H.iron.push(rod([s * .68, 1.722, -2.655], [s * .68, 1.72, -2.692], .044, 10));
    H.a.push(on(RD, lat([[.05, 0], [.085, 0], [.085, .02], [.065, .035], [.05, .035], [.05, 0]], 16), s * .68, RD.l - .12, .012));
    // shackles front and rear, steel cable from the front shackle over the nose and the glacis onto the fender (2 clamps, hook)
    shackle(s * .55, .718, 3.137, 1, .12); shackle(s * .62, .789, -3.235, -1, .08);
    H.iron.push(cable([[s * .55, .71, 3.137], pt(LF, s * .55, .13, .03), pt(LF, s * .53, .03, .03), [s * .51, .96, 3.318], [s * .50, 1.043, 3.305], pt(GL, s * .50, GL.l - .1, .03), pt(GL, s * .56, .62, .016), pt(GL, s * .70, .36, .016), pt(GL, s * .84, .13, .016), [s * .97, 1.266, 2.44], [s * 1.0, 1.266, 2.2], [s * 1.0, 1.266, 1.4], [s * .99, 1.266, .62]]),
      at(new THREE.TorusGeometry(.04, .013, 6, 14), s * .55, .70, 3.137, 0, PI / 2, 0), at(new THREE.TorusGeometry(.045, .013, 6, 14), s * .99, 1.266, .565, PI / 2, 0, 0));
    H.a.push(px(s, .95, 1.05, 1.25, 1.29, 1.88, 1.92), px(s, .95, 1.05, 1.25, 1.29, .98, 1.02), px(s, .96, 1.02, 1.25, 1.30, .50, .53));
  }
  // stowage on the fenders. +X side: 2 boxes, shovel and crowbar in clips. −X side: box, 3 spare track links under straps, rolled tarpaulin, wooden block with bands
  stow(1, -2.35, -1.15); stow(1, -.85, .25); stow(-1, -2.35, -1.15);
  H.wood.push(rod([1.30, 1.285, .6], [1.30, 1.285, 1.78], .018, 8), at(G.rbox(.30, .2, .70, .02, 1), -1.30, 1.352, 2.60));
  H.iron.push(at(rb(.2, .014, .27, .006), 1.30, 1.27, 1.95), rod([1.30, 1.285, 1.74], [1.30, 1.28, 1.84], .022, 8), rod([1.48, 1.268, .55], [1.48, 1.268, 2.25], .014));
  for (const z of [.85, 1.6]) H.a.push(pb(1.24, 1.53, 1.25, 1.312, z - .018, z + .018));
  { const lk = kvLink(.148); for (const x of [-1.14, -1.30, -1.46]) { H.trk.push(at(lk.body.clone(), x, 1.2912, -.5, 0, PI / 2, 0)); H.worn.push(at(lk.worn.clone(), x, 1.2912, -.5, 0, PI / 2, 0)); } }
  for (const z of [-.72, -.28]) H.a.push(pb(-1.56, -1.04, 1.25, 1.318, z - .015, z + .015));
  H.canvas.push(at(lat([[0, -.47], [.085, -.47], [.105, -.44], [.105, .44], [.085, .47], [0, .47]], 16), -1.30, 1.357, .83, PI / 2));
  for (const z of [.6, 1.06]) H.iron.push(at(lat([[.105, -.018], [.111, -.018], [.111, .018], [.105, .018], [.105, -.018]], 16), -1.30, 1.357, z, PI / 2));
  for (const z of [2.40, 2.80]) H.iron.push(pb(-1.455, -1.145, 1.25, 1.457, z - .02, z + .02));

  // ── turret (frame: origin on the hull roof under the turret centre): welded plates, the side plates overlap the front and rear, bolted roof
  const TW = 1.2, TL = 1.3, Y0 = .045, Y1 = 1.65, ZR = -(TL - .012), cap = [[0, 0], [.06, 0], [.045, .03], [0, .036]];
  T.a.push(cylY(.88, 0, Y0 + .01, 0, 0, 48), box(-TW + .02, TW - .02, Y0, Y1 - .025, -TL + .012, TL - .012, .008));
  T.l.push(box(-TW + .01, TW - .01, Y1 - .025, Y1, -TL + .01, TL - .01, .008));
  for (let i = 0; i < 12; i++) for (const z of [-1.235, 1.235]) T.sm.push(at(coneB(), -1.1 + i * .2, Y1, z));
  for (let i = 0; i < 11; i++) for (const x of [-1.135, 1.135]) T.sm.push(at(coneB(), x, Y1, -1.0 + i * .2));
  for (const s of [-1, 1]) { const X = s * TW;
    T.a.push(bx(s, TW - .022, TW, Y0 - .01, Y1 - .02, -TL, TL, .006));
    for (const z of [-1, 1]) T.sm.push(rod([s * (TW - .028), Y0, z * (TL - .01)], [s * (TW - .028), Y1 - .03, z * (TL - .01)], .012, 5));   // corner welds
    T.sm.push(rod([s * (TW + .002), Y0, -.62], [s * (TW + .002), Y1 - .03, -.62], .01, 5));                                              // side plate weld
    for (const y of [1.08, .52]) T.d.push(...uBar([X, y, .36], [X, y, .76], [s * .055, 0, 0], .012));                                    // 2 grab handles
    T.d.push(bx(s, TW, TW + .014, 1.30, 1.37, .76, 1.0, .005), onN(lat(cap, 16), X, 1.10, .92, s, 0, 0), onN(lat(cap, 16), X, 1.22, -.98, s, 0, 0));   // vision slit + 2 pistol port plugs
    T.iron.push(px(s, TW + .014, TW + .017, 1.328, 1.342, .79, .97));
    for (let i = 0; i < 13; i++) T.sm.push(onN(coneB(.02, .016), X, 1.565, -1.2 + i * .2, s, 0, 0));
    for (let i = 0; i < 7; i++) for (const z of [-1.24, 1.24]) T.sm.push(onN(coneB(.02, .016), X, .22 + i * .2, z, s, 0, 0));
    // mantlet pivot cheek with a ring of bolts and a pivot cap
    T.cast.push(at(lat([[0, .47], [.70, .47], [.70, .535], [.68, .555], [0, .555]], 56), 0, KV_GUN, 1.10, 0, 0, -s * PI / 2));
    for (let i = -3; i <= 3; i++) { const a = i * .35; T.sm.push(onN(hexB(.024, .02), s * .555, KV_GUN + .615 * Math.sin(a), 1.10 + .615 * Math.cos(a), s, 0, 0)); }
    T.d.push(onN(lat([[0, 0], [.13, 0], [.13, .025], [.10, .04], [0, .045]], 24), s * .555, KV_GUN, 1.50, s, 0, 0));
  }
  { const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? .118 : .31, x = Math.cos(a) * r, y = Math.sin(a) * r; i ? st.lineTo(x, y) : st.moveTo(x, y); }
    for (const s of [-1, 1]) T.star.push(at(new THREE.ShapeGeometry(st), s * (TW + .004), .98, -.15, 0, s * PI / 2, 0)); }
  // mantlet: embrasure frame with a ring of bolts, cast rounded shield (drum), sleeve, short thick howitzer Ø 0.25 with a reinforcing ring, dark bore
  T.a.push(box(-.69, .69, .16, 1.62, TL - .014, TL + .025, .012));
  for (let i = 0; i < 7; i++) for (const x of [-.63, .63]) T.sm.push(onN(coneB(), x, .29 + i * .2, TL + .025, 0, 0, 1));
  for (let i = 0; i < 5; i++) for (const y of [.21, 1.575]) T.sm.push(onN(coneB(), -.4 + i * .2, y, TL + .025, 0, 0, 1));
  T.cast.push(at(lat([[0, -.47], [.63, -.47], [.66, -.44], [.66, .44], [.63, .47], [0, .47]], 56), 0, KV_GUN, 1.10, 0, 0, PI / 2));
  T.cast.push(at(lat([[0, 1.5], [.33, 1.5], [.33, 1.775], [.30, 1.79], [.30, 1.84], [.27, 1.86], [.27, 2.03], [.25, 2.05], [.145, 2.05], [.145, 2.13], [.125, 2.15], [.125, 2.66], [.152, 2.68], [.152, 2.85], [.078, 2.85]], 40), 0, KV_GUN, 0, PI / 2));
  T.iron.push(at(G.lathe([[.0775, 2.849], [.0775, 2.5], [.0005, 2.5]], 24), 0, KV_GUN, 0, PI / 2));
  // rear: door in a frame (2 hinges, handle, plug, bolts), ball-mounted machine gun, columns of bolts
  T.a.push(box(-.33, .43, .37, 1.33, ZR - .012, ZR + .01, .006)); T.d.push(box(-.28, .38, .42, 1.28, ZR - .04, ZR, .012));
  for (const y of [.58, 1.02]) T.d.push(cylY(.022, y, y + .14, -.30, ZR - .05, 10), pb(-.30, -.10, y + .045, y + .095, ZR - .05, ZR - .04));
  T.d.push(...uBar([.30, .78, ZR - .04], [.30, .94, ZR - .04], [0, 0, -.045], .011), onN(lat(cap, 16), .05, .9, ZR - .04, 0, 0, -1), onN(lat([[0, 0], [.16, 0], [.16, .03], [.12, .05], [0, .05]], 24), .82, 1.0, ZR, 0, 0, -1));
  for (const [x, y] of [[-.24, .46], [.05, .46], [.34, .46], [-.24, 1.24], [.05, 1.24], [.34, 1.24], [.34, .62], [.34, 1.1]]) T.sm.push(onN(coneB(.016, .013), x, y, ZR - .04, 0, 0, -1));
  for (let i = 0; i < 7; i++) for (const x of [-1.1, 1.1]) T.sm.push(onN(coneB(.02, .016), x, .22 + i * .2, ZR, 0, 0, -1));
  T.cast.push(at(new THREE.SphereGeometry(.105, 20, 12), .82, 1.0, ZR - .04)); T.iron.push(rod([.82, 1.0, ZR - .1], [.82, 1.0, ZR - .2], .026, 10), rod([.82, 1.0, ZR - .2], [.82, 1.0, ZR - .33], .015, 8));
  // roof: hatch in a ring (hinges, handle), ventilator dome, 3 periscopes, signal port, 4 lifting eyes
  T.d.push(at(lat([[0, 0], [.29, 0], [.29, .02], [.25, .032], [0, .046]], 32), 0, Y1, -.70), cylX(.016, -.14, -.04, Y1 + .02, -1.01, 8), cylX(.016, .04, .14, Y1 + .02, -1.01, 8), ...uBar([-.07, Y1 + .03, -.5], [.07, Y1 + .03, -.5], [0, .035, 0], .009));
  T.a.push(at(lat([[.29, 0], [.33, 0], [.33, .012], [.29, .012], [.29, 0]], 32), 0, Y1, -.70));
  T.d.push(at(lat([[0, 0], [.15, 0], [.15, .025], [.11, .06], [0, .07]], 24), 0, Y1, .45), at(lat(cap, 16), .62, Y1, -.95));
  for (const [x, z] of [[-.72, .85], [.72, .85], [-.8, -.25]]) T.d.push(cylY(.05, Y1, Y1 + .055, x, z, 14), at(lat([[0, 0], [.075, 0], [.075, .014], [.05, .032], [0, .036]], 16), x, Y1 + .05, z));
  for (const x of [-.98, .98]) for (const z of [-1.02, 1.02]) T.d.push(at(new THREE.TorusGeometry(.045, .012, 6, 10, PI), x, Y1, z));

  const kv2 = new THREE.Group(), turret = new THREE.Group(); kv2.name = 'kv2'; turret.name = 'kv2turret'; turret.position.set(...KV_T); kv2.add(turret);
  kv2.add(mk(H.a, mt.kvA), mk(H.d, mt.kvD), mk(H.l, mt.kvL), mk(H.sm, mt.kvA, false), mk(H.trk, mt.trk), mk(H.worn, mt.worn), mk(H.iron, mt.iron), mk(H.wood, mt.wood), mk(H.rust, mt.rust), mk(H.grille, mt.grille), mk(H.canvas, mt.canvas), mk(H.lens, mt.lens));
  turret.add(mk(T.a, mt.kvA), mk(T.d, mt.kvD), mk(T.l, mt.kvL), mk(T.cast, mt.kvC), mk(T.sm, mt.kvA, false), mk(T.star, mt.star), mk(T.iron, mt.iron));
  return { kv2, turret };
}

export function build(ctx, o = {}) {
  const K = buildKV(materials(o.hex || PAL.paint, o.tone ?? .8)), st = { turretYaw: 0 };
  function set({ turretYaw } = {}) { if (turretYaw !== undefined) st.turretYaw = turretYaw; K.turret.rotation.y = st.turretYaw; }
  if (o.parent) o.parent.add(K.kv2);
  const anchors = { turret: [...KV_T], muzzle: [0, KV_T[1] + KV_GUN, KV_T[2] + 2.85], star: [1.2, KV_T[1] + .98, KV_T[2] - .15] };
  return { group: K.kv2, turret: K.turret, set, anchors };
}

// demo: ?m=props/kv2 (views in the header)
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'); await import('../world/states_war.js');
  const kv = build(ctx), W = (a, [x, y, z]) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];   // camera and target in the frame of the turned machine
  const pose = (a, yaw = 0) => () => { kv.group.rotation.y = a; kv.set({ turretYaw: yaw }); };
  const v = (a, cam, tgt, fov, state = 'yard_spring', yaw = 0) => ({ pos: W(a, cam), look: W(a, tgt), fov, state, set: pose(a, yaw) });
  const views = [
    v(-.35, [-3.9, 1.3, 6.7], [-.3, 1.55, 2.0], 60),          // 7  front three-quarter close (source view)
    v(-.35, [-22, 1.9, 0], [0, 1.55, 0], 34),                 // 8  side
    v(PI - .35, [10, 4.5, -18.5], [0, 1.5, 0], 34),           // 9  rear three-quarter
    v(-.35, [-2.5, 10, 11.6], [0, 0, -.3], 58),               // 10 drone
    v(-.35, [-2.9, 2.7, 5.6], [-.15, 2.45, 1.8], 60),         // 11 turret and mantlet
    v(-.35, [-4.3, 1.0, -1.6], [-1.65, .7, -2.35], 60),       // 12 running gear
    v(0, [-9.0, 4.6, 12.5], [.3, 1.6, .6], 40, 'steppe_summer', .7),   // 13 turret turned
    v(0, [-7.5, 5.0, -11.5], [0, 1.4, -1.4], 40, 'steppe_summer'),     // 14 rear
  ];
  return showcase(ctx, kv.group, { front: 'z', ground: PAL.mud, views, onView: () => { kv.group.rotation.y = 0; kv.set({ turretYaw: 0 }); } });
}
