// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/crawler_tractor.js: a 1930s Soviet crawler tractor (long bonnet, open seat under a canopy, red-brown spoked wheels, tall exhaust stack); modelled entirely in code.
// Units: metres. Frame: front = +Z (radiator), up = +Y, origin on the ground under the middle; 4.1 × 2.4 × 2.8 m (top of the stack 2.9 m).
// build(ctx, o) → { group, top, stack, set({ t, puff }), anchors }: o.hex = paint colour (default PAL.paint), o.tone = its shade factor (.52 = the dark olive of the source film),
//   o.wheelHex = colour of the wheels (PAL.wheel), o.parent = where to add the group. The running gear stands still (tracks, wheels, frame); the body (group `top`) shakes with the engine.
//   set({ t }) = engine shake (pure function of t, seconds); set({ puff: 0–1 }) = the jolt of a smoky start (nose up about the rear wheel, the stack swells). Values are remembered.
//   anchors (frame, at rest): stack = top of the exhaust stack (smoke source), seat = driver's seat, tow = tow eye at the rear.
// Materials: satin paint in 3 shades (base, −7 % boxes and frames, +7 % canopy) with a gentle sheet waviness, red-brown wheels, cast track steel with bare-steel wear, brass caps,
//   radiator mesh texture, headlight glass. No onBeforeCompile (mud and dust belong to the scene).
// demo(ctx), sheet stage world/showcase.js on a mud ground: t = 0–3 sheet angles (state hill), 4–6 light strip (yard, grey, moon). Before/after views in yard_spring with the cameras
//   of the source demo (machine turned −0.35 rad so the sun comes from the front-left): 7 front three-quarter, 8 side. Feature views (yard_spring): 9 smoky start (puff 1, side),
//   10 driver's place from behind, 11 front close (radiator, crank, headlights).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const G = M.G, PI = Math.PI, C = h => new THREE.Color(h);
// colours of the source film: light khaki paint (shaded by o.tone), red-brown wheels, track steel, yard mud (demo ground)
export const PAL = { paint: '#8a9462', wheel: '#8a4532', track: '#2c2d2a', mud: '#8a6248' };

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
const hexB = (r = .013, h = .011) => new THREE.CylinderGeometry(r, r, h, 6).translate(0, h / 2, 0);                                       // hex bolt head (stands on y = 0)
const hard = p => p.flatMap((q, i) => (i && i < p.length - 1) ? [q, q] : [q]);                                                           // doubled profile points = sharp edges on a lathe shape
const lat = (p, seg = 24) => G.lathe(hard(p), seg);                                                                                      // lathe shape, profile counter-clockwise (r to the right, y up)
const ring = (p, cx, cy, r, m, a0 = 0) => { for (let i = 0; i < m; i++) { const a = a0 + i / m * PI * 2; p[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } return p; };
// wheels: axis = Y, outer side = +Y (turned onto the side s by rz = −s·π/2)
const side = (g, s, y, z, x) => at(g, s * x, y, z, 0, 0, -s * PI / 2);
const disc = (R, w, sg = 24) => G.lathe(hard([[0, -w / 2], [R, -w / 2], [R, w / 2], [R * .8, w / 2], [R * .72, w / 2 - .035], [R * .42, w / 2 - .035], [R * .3, w / 2 + .03], [0, w / 2 + .03]]), sg);
function spoked(R, w, n, t = .07, rh = .12) { const hw = w / 2, hh = hw * 1.2, sp = [];
  const rim = G.lathe(hard([[R - t, -hw], [R, -hw], [R, hw], [R - t, hw], [R - t, -hw]]), 36), hub = G.lathe(hard([[0, -hh], [rh, -hh], [rh, hh], [rh * .55, hh + .04], [0, hh + .04]]), 20);
  for (let i = 0; i < n; i++) sp.push(at(at(new THREE.BoxGeometry(R - t - rh + .03, w * .42, .075), (R - t + rh) / 2, 0, 0), 0, 0, 0, 0, i / n * PI * 2, 0));
  for (let i = 0; i < 6; i++) sp.push(at(hexB(.013, .014), Math.cos(i * PI / 3) * rh * .78, hh + .012, Math.sin(i * PI / 3) * rh * .78));                 // hub bolts
  return G.merge([rim, hub, ...sp]); }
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
// tractor link: plate 0.50 m with a tall grouser
const trLink = ll => ({ body: G.merge([rb(.5, .036, ll, .006), at(new THREE.CylinderGeometry(.02, .02, .5, 6), 0, 0, ll / 2 + .006, 0, 0, PI / 2)]),
  worn: G.merge([pb(-.25, .25, -.052, -.016, -.017, .017), pb(-.11, .11, .018, .021, -ll / 2 + .01, ll / 2 - .01)]) });

// ── materials: paint in 3 shades of one colour, satin; the textures give only normal and roughness ──
const tex = (key, p0, k0, p1, k1, r0, strength, tile) => M.memo('tractorTex' + key, () => M.bake(256, (u, v) => { const h = M.pn(u, v, p0, 1) * k0 + M.pn(u, v, p1, 2) * k1; return [1, 1, 1, h, r0 + h * .16]; }, { strength, rough: true, rep: [1 / tile, 1 / tile] }));
const plateTex = () => tex('plate', 5, .7, 28, .3, .44, 1.5, 1.5), castTex = () => tex('cast', 46, .8, 9, .2, .56, 2.2, .7);   // rolled sheet (gentle waviness) / casting (coarse grain)
const lacq = (hex, k, cast = false) => M.memo(`tractorLacq${hex}${k}${cast}`, () => { const t = cast ? castTex() : plateTex();
  return new THREE.MeshPhysicalMaterial({ color: C(hex).multiplyScalar(k), roughness: 1, metalness: 0, clearcoat: .28, clearcoatRoughness: .35, envMapIntensity: 1.2, normalMap: t.normalMap, roughnessMap: t.roughnessMap, normalScale: new THREE.Vector2(.6, .6) }); });
const DK = .93, LT = 1.07;   // paint shades: darker (boxes, frames), lighter (canopy)
const materials = (hex, tone, wheelHex) => ({ trA: lacq(hex, tone), trD: lacq(hex, tone * DK), trL: lacq(hex, tone * LT),
  wheel: M.paint(wheelHex, { rough: .5, deep: .6, coat: .3, coatRough: .35 }),
  trk: M.memo('tractorTrk' + PAL.track, () => { const t = castTex(); return new THREE.MeshStandardMaterial({ color: C(PAL.track), metalness: .6, roughness: 1, roughnessMap: t.roughnessMap, normalMap: t.normalMap, envMapIntensity: 1 }); }),
  worn: M.memo('tractorWorn', () => new THREE.MeshStandardMaterial({ color: C('#8a8b87'), metalness: .9, roughness: .45, envMapIntensity: 1.1 })),   // bare steel where metal rubs
  grille: M.memo('tractorGrille', () => { const t = M.bake(64, (u, v) => { const fu = u * 4 % 1, fv = v * 4 % 1, w = 1 - M.sst(.07, .17, Math.min(fu, 1 - fu, fv, 1 - fv)); return [.03 + w * .17, .03 + w * .18, .03 + w * .17, w, .6]; }, { strength: 3, rep: [11, 11] });
    return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .6, metalness: .5, envMapIntensity: .8 }); }),
  lens: M.memo('tractorLens', () => new THREE.MeshPhysicalMaterial({ color: C('#dfe6ea'), roughness: .12, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.6 })),   // headlight glass
  dark: M.matte('#1c1b1a', .62), steel: M.steel(.38), soot: M.soot(), brass: M.brass(.3) });
const mk = (list, mat, shadow = true) => { const m = G.mesh(G.boxUV(G.merge(list)), mat); m.castShadow = shadow; return m; };              // UVs in metres; small parts under 3 cm cast no shadow

// ── CRAWLER TRACTOR ──
const STACK = [.24, 2.90, .95], SEAT = [0, 1.43, -1.31], TOW = [0, .56, -1.965], PIVOT = -1.42;
function buildTractor(mt) {
  const B = { trk: [], worn: [], wheels: [], frame: [], fsm: [], a: [], d: [], l: [], dark: [], steel: [], grille: [], lens: [], brass: [], sm: [] };
  const SP = [-1.42, .56, .49], ID = [1.46, .42, .35], TX = .95;                // drive wheel at the rear, idler at the front [z, y, r]; track centre line (track width .5)
  const runY = z => (SP[1] + SP[2]) + ((ID[1] + ID[2]) - (SP[1] + SP[2])) * (z - SP[0]) / (ID[0] - SP[0]);   // underside of the upper track run (without sag)
  const teeth = at(gear(20, .468, .522, .40, .03), 0, -.015, 0, -PI / 2);
  for (const s of [-1, 1]) {
    const tr = trackGeo([SP, ID], { x: s * TX, th: .036, pitch: .19, sag: { 1: .03 }, link: trLink }); B.trk.push(tr.body); B.worn.push(tr.worn, side(teeth.clone(), s, SP[1], SP[0], TX));
    B.wheels.push(side(spoked(SP[2], .16, 8), s, SP[1], SP[0], TX), side(spoked(ID[2], .16, 6, .06, .10), s, ID[1], ID[0], TX));
    for (let i = 0; i < 5; i++) B.wheels.push(side(disc(.15, .26, 20), s, .22, -.72 + i * .41, TX));                                   // 5 road wheels
    for (const z of [-.42, .5]) { const y = runY(z) - .097; B.wheels.push(side(disc(.07, .2, 14), s, y, z, TX)); B.frame.push(bx(s, .90, 1.0, .5, y, z - .03, z + .03, .01)); }   // return rollers
    B.frame.push(bx(s, .80, 1.10, .34, .52, -.90, 1.05, .025), bx(s, .80, .84, .36, .50, 1.0, 1.5, .01), bx(s, 1.06, 1.10, .36, .50, 1.0, 1.5, .01));   // track frame + idler fork
    B.frame.push(cylX(.30, ...sx(s, .62, .85), SP[1], SP[0], 28));                                                                      // final drive housing
    for (let i = 0; i < 10; i++) B.fsm.push(onN(hexB(.015, .012), s * 1.10, .43, -.8 + i * .2, s, 0, 0));                                // frame bolts
  }
  B.frame.push(cylX(.13, -.62, .62, SP[1], SP[0]), box(-.82, .82, .40, .50, .94, 1.06, .015), cylX(.07, -.82, .82, .44, -.3, 14));      // rear axle, front cross member, pivot

  // body (shakes with the engine): frame, gearbox, bonnet, radiator, tank, floor, fenders, boxes, seat, canopy
  B.a.push(box(-.40, .40, .50, .98, -1.80, 1.84, .03), box(-.52, .52, .50, 1.0, -1.86, -.95, .03));
  B.a.push(box(-.46, .46, .98, 1.86, .18, 1.84, .10), box(-.52, .52, .80, 1.98, 1.82, 2.03, .05));                                      // long bonnet + radiator frame
  B.d.push(cylZ(.014, .22, 1.80, 0, 1.862, 8)); for (const z of [.6, 1.4]) B.d.push(pb(-.36, .36, 1.86, 1.867, z - .02, z + .02));       // bonnet hinge and straps
  // radiator: mesh, 11 vertical slats, frame with bolts, blank plate, brass cap, starting crank
  B.grille.push(pb(-.43, .43, .92, 1.84, 2.025, 2.034));
  for (let i = 0; i < 11; i++) { const x = -.4 + i * .08; B.a.push(box(x - .014, x + .014, .93, 1.83, 2.03, 2.05, .006)); }
  B.d.push(pb(-.46, .46, 1.84, 1.875, 2.03, 2.046), pb(-.46, .46, .885, .92, 2.03, 2.046), pb(-.46, -.43, .92, 1.84, 2.03, 2.046), pb(.43, .46, .92, 1.84, 2.03, 2.046), box(-.17, .17, 1.895, 1.955, 2.03, 2.042, .005));
  for (let i = 0; i < 5; i++) for (const x of [-.445, .445]) B.sm.push(onN(hexB(.013, .011), x, 1.0 + i * .2, 2.046, 0, 0, 1));
  for (let i = 0; i < 4; i++) for (const y of [.9025, 1.8575]) B.sm.push(onN(hexB(.013, .011), -.3 + i * .2, y, 2.046, 0, 0, 1));
  B.brass.push(cylY(.05, 1.975, 2.02, 0, 1.925, 16), cylY(.03, 2.02, 2.036, 0, 1.925, 12));
  B.steel.push(cylZ(.03, 2.03, 2.05, 0, .86, 12), pb(-.012, .012, .835, .885, 2.05, 2.056));                                            // starting crank dog
  for (const s of [-1, 1]) {
    // engine side cover: frame, dark inside, 8 slanted louvres, 2 latches
    B.dark.push(bx(s, .455, .464, 1.16, 1.68, .40, 1.64, .004));
    B.d.push(px(s, .46, .476, 1.12, 1.16, .36, 1.68), px(s, .46, .476, 1.68, 1.72, .36, 1.68), px(s, .46, .476, 1.16, 1.68, .36, .40), px(s, .46, .476, 1.16, 1.68, 1.64, 1.68));
    for (let i = 0; i < 8; i++) B.a.push(at(new THREE.BoxGeometry(.012, .052, 1.24), s * .478, 1.195 + i * .064, 1.02, 0, 0, s * .5));
    for (const z of [.7, 1.34]) B.steel.push(px(s, .476, .49, 1.125, 1.155, z - .03, z + .03));
    for (let i = 0; i < 12; i++) B.sm.push(onN(hexB(.014, .012), s * .40, .9, -.5 + i * .2, s, 0, 0));                                   // frame bolts
    // headlight with glass on a bracket
    B.d.push(at(lat([[0, -.13], [.07, -.11], [.11, -.03], [.11, .05], [.09, .05], [.09, .03], [0, .03]], 20), s * .70, 1.55, 1.90, PI / 2, 0, 0)); B.a.push(bx(s, .50, .62, 1.52, 1.58, 1.88, 1.94, .01));
    B.lens.push(at(lat([[0, .03], [.09, .03], [.07, .048], [0, .055]], 20), s * .70, 1.55, 1.90, PI / 2, 0, 0));
    B.a.push(bx(s, .62, 1.2, 1.17, 1.21, -1.98, -.02, .015), at(rb(.58, .04, .5, .015), s * .91, 1.115, .21, .3, 0, 0));                 // fender + sloped front
    B.d.push(bx(s, .74, 1.16, 1.21, 1.46, -1.86, -.98, .03), bx(s, .73, 1.17, 1.46, 1.49, -1.87, -.97, .012)); B.steel.push(px(s, 1.16, 1.172, 1.40, 1.475, -1.45, -1.39));   // tool box with lid and latch
    for (const z of [-1.96, -.14]) B.a.push(bx(s, 1.06, 1.12, 1.21, 2.73, z, z + .06, .01), rod([s * 1.09, 2.42, z + .03], [s * .80, 2.715, z + .03], .013));   // canopy posts with braces
    B.steel.push(G.tube([[s * .2, 1.0, -.5], [s * .2, 1.4, -.62], [s * .22, 1.72, -.8]], .016, 8)); B.dark.push(at(new THREE.SphereGeometry(.036, 12, 8), s * .22, 1.73, -.805));   // steering levers with knobs
    B.d.push(bx(s, .15, .25, 1.0, 1.05, -.56, -.44, .008));
  }
  B.steel.push(G.tube([[.03, 1.0, -.36], [.05, 1.3, -.45], [.07, 1.52, -.6]], .016, 8)); B.dark.push(at(new THREE.SphereGeometry(.036, 12, 8), .07, 1.53, -.605));   // gear lever
  // fuel tank across in front of the driver (straps, brass cap), a box with 2 gauges under it, floor
  B.a.push(box(-.56, .56, 1.0, 1.52, -.22, .18, .04), box(-.74, .74, .96, 1.0, -1.92, -.2, .01));
  B.d.push(at(lat([[0, -.57], [.17, -.57], [.215, -.53], [.215, .53], [.17, .57], [0, .57]], 28), 0, 1.72, -.02, 0, 0, PI / 2));
  for (const x of [-.34, .34]) { B.steel.push(at(lat([[.215, -.02], [.222, -.02], [.222, .02], [.215, .02], [.215, -.02]], 28), x, 1.72, -.02, 0, 0, PI / 2)); B.a.push(box(x - .05, x + .05, 1.5, 1.6, -.16, .12, .01)); }
  B.brass.push(cylY(.04, 1.93, 1.965, .2, -.02, 14));
  for (const x of [-.2, .2]) { B.dark.push(cylZ(.05, -.232, -.22, x, 1.34, 20)); B.steel.push(at(new THREE.TorusGeometry(.05, .008, 6, 20), x, 1.34, -.232)); }
  // upholstered seat with buttons
  B.a.push(box(-.46, .46, 1.0, 1.30, -1.62, -1.02, .02), at(G.rbox(.96, .72, .06, .02), 0, 1.62, -1.72, -.14, 0, 0));
  B.dark.push(box(-.42, .42, 1.30, SEAT[1], -1.58, -1.04, .04), at(G.rbox(.84, .5, .07, .03), 0, 1.68, -1.665, -.14, 0, 0));
  for (const x of [-.25, 0, .25]) for (const y of [-.1, .1]) B.steel.push(at(at(new THREE.SphereGeometry(.02, 8, 6), x, y, .036), 0, 1.68, -1.665, -.14, 0, 0));
  // canopy: lighter sheet, angle-iron frame and ribs underneath
  B.l.push(box(-1.15, 1.15, 2.72, 2.80, -2.0, -.04, .03));
  B.d.push(pb(-1.13, 1.13, 2.69, 2.72, -1.99, -1.95), pb(-1.13, 1.13, 2.69, 2.72, -.09, -.05), pb(1.09, 1.13, 2.69, 2.72, -1.95, -.09), pb(-1.13, -1.09, 2.69, 2.72, -1.95, -.09));
  for (const z of [-1.5, -1.02, -.54]) B.d.push(pb(-1.09, 1.09, 2.70, 2.72, z - .02, z + .02));
  B.a.push(cylY(.10, 1.84, 2.18, -.24, .55, 20)); B.steel.push(cylY(.125, 2.18, 2.235, -.24, .55, 20));                                 // air cleaner
  B.steel.push(box(-.14, .14, .50, .56, -2.0, -1.8, .01), at(new THREE.TorusGeometry(.062, .022, 8, 20), TOW[0], TOW[1], TOW[2], 0, PI / 2, 0));   // tow bar + eye

  const tractor = new THREE.Group(), rig = new THREE.Group(), inner = new THREE.Group(), top = new THREE.Group(); tractor.name = 'tractor';
  rig.position.z = PIVOT; inner.position.z = -PIVOT; tractor.add(rig); rig.add(inner); inner.add(top);
  inner.add(mk(B.trk, mt.trk), mk(B.worn, mt.worn), mk(B.wheels, mt.wheel), mk(B.frame, mt.trA), mk(B.fsm, mt.trA, false));
  // exhaust stack: own mesh with its origin on the bonnet (sways, and swells when it puffs)
  const H = STACK[1] - 1.86, stack = G.mesh(G.lathe(hard([[.045, 0], [.085, 0], [.085, .05], [.06, .05], [.06, H - .04], [.072, H - .04], [.072, H], [.045, H], [.045, 0]]), 20), mt.soot, STACK[0], 1.86, STACK[2]);
  top.add(mk(B.a, mt.trA), mk(B.d, mt.trD), mk(B.l, mt.trL), mk(B.dark, mt.dark), mk(B.steel, mt.steel), mk(B.grille, mt.grille), mk(B.lens, mt.lens), mk(B.brass, mt.brass), mk(B.sm, mt.trA, false), stack);
  return { tractor, rig, top, stack };
}

export function build(ctx, o = {}) {
  const T = buildTractor(materials(o.hex || PAL.paint, o.tone ?? .52, o.wheelHex || PAL.wheel)), st = { t: 0, puff: 0 }, w = PI * 2;
  function set({ t, puff } = {}) { if (t !== undefined) st.t = t; if (puff !== undefined) st.puff = Math.min(1, Math.max(0, puff));
    const s = st.t, p = st.puff, a = 1 + p * 1.5;
    T.top.position.set(Math.sin(s * w * 6.3) * .0025 * a, (Math.sin(s * w * 8.7) + Math.sin(s * w * 4.1 + 1.3)) * .002 * a, 0);
    T.top.rotation.set(Math.sin(s * w * 5.3 + .7) * .0016 * a, 0, Math.sin(s * w * 7.1) * .003 * a);
    T.stack.rotation.set(Math.sin(s * w * 9.1) * .012 * a, 0, Math.sin(s * w * 7.7 + 2) * .014 * a); T.stack.scale.set(1 + p * .10, 1 - p * .03, 1 + p * .10);
    T.rig.rotation.x = -p * .03; T.rig.position.y = p * .015; }
  set({ t: 0, puff: 0 });
  if (o.parent) o.parent.add(T.tractor);
  return { group: T.tractor, top: T.top, stack: T.stack, set, anchors: { stack: [...STACK], seat: [...SEAT], tow: [...TOW] } };
}

// demo: ?m=props/crawler_tractor (views in the header); the engine shakes with t
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'); await import('../world/states_war.js');
  const tr = build(ctx), W = (a, [x, y, z]) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)];   // camera and target in the frame of the turned machine
  const pose = (a, puff = 0) => () => { tr.group.rotation.y = a; tr.set({ puff }); };
  const v = (a, cam, tgt, fov, puff = 0) => ({ pos: W(a, cam), look: W(a, tgt), fov, state: 'yard_spring', set: pose(a, puff) });
  const views = [
    v(-.35, [-6.2, 3.0, 11.2], [0, 1.35, 0], 34),             // 7  front three-quarter (source view)
    v(-.35, [-14, 1.7, 0], [0, 1.4, 0], 34),                  // 8  side (source view)
    v(-.35, [-15, 1.6, -.5], [0, 1.4, -.2], 34, 1),           // 9  smoky start
    v(-.35, [-3.4, 2.3, -5.6], [0, 1.45, -.9], 45),           // 10 driver's place from behind
    v(-.35, [-2.4, 1.7, 5.6], [0, 1.3, 1.5], 45),             // 11 front close
  ];
  const sc = await showcase(ctx, tr.group, { front: 'z', ground: PAL.mud, views, onView: () => { tr.group.rotation.y = 0; tr.set({ puff: 0 }); } });
  return { ...sc, update(t) { sc.update(t); tr.set({ t }); } };
}
