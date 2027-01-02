// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/rival_loco.js: a BIG FREIGHT ENGINE "No. 1": an 1880s American 2-8-0 Consolidation with a long tender, the heavyweight next to the props/loco.js 4-4-0
// (a rival's engine, a mainline freight engine). Same conventions as props/loco.js: clean realistic 3D, real proportions, PBR materials from kit/mat.js, bevels that catch rim light, no outlines.
// Glossy black boiler and smokebox, deep crimson cab, tender and wheel centres, polished brass bands, bell, whistle, stack cap, a big brass "1" on both cab sides and on the smokebox number plate.
// No sand dome and no sand pipes (only coal and water). Boiler 15 % fatter than the props/loco.js boiler, four coupled axles with 1.3 m drivers, one pilot axle.
// Metres. Local frame: +X forward, +Y up, y = 0 = TOP OF THE RAIL (wheels touch y = 0), track centre z = 0, +Z = right side, −Z = left side, gauge 1.435.
//   const R = await build(ctx, { parent, open, glassAll, seeThrough, wheel })   → { group, anchors, set, dims, headlightLens }
//       group is added to o.parent if given, otherwise the caller adds it. open = which rear side windows stay unglazed: 'RL' (default), 'R' (+Z), 'L' (−Z), '' (none);
//       glassAll glazes them all; seeThrough drops the dark backing behind the panes
//   R.set({ wheel })   wheel = driver rotation in radians (+ = rolling forward, wheel = distance / 0.65); pilot and tender wheels turn by the radius ratio,
//                      coupling rods (4 axles), main rods (on the 2nd axle), crossheads and the valve gear follow
//   anchors (Vector3, local): cabWindow (centre of the rear side window, +Z side), cabWindowL (same, −Z side), cabWindowF / cabWindowFL (front side windows), stackTop, headlight,
//                             bellTop, steamDomeTop, whistleTop, numberPlate (smokebox door), drivers[4] (wheel-rail contact points on the +Z side, front to rear)
//   dims: front, rear, width, stackTop, roofTop, boilerAxis, boilerDia, drivers (x), driverDia, tender [x0, x1], tenderTank {x0…z1} (inside of the water tank, under the deck),
//         coal {x0…z1} (coal space on the deck, y1 = top of the heap), cabFront, cabRear, smokeboxDia, pilotAxles, tenderAxles, gauge
//   every mesh is named 'rival_…' ('rival_headlightLens' = glass, 'rival_headlightReflector' = warm-grey dish behind it)
// Pairs with props/train.js (consist of boxcars behind it) and props/express.js fit() / chain() (placing on curved track).
// demo(ctx): sheet on world/showcase.js, the engine on a straight demo track (props/train.js track()). t = 0–3 sheet angles (state hill), 4–6 light strip (yard, grey, moon),
//   7–11 the five studio views of the original model sheet, in the sheet state (render with &st=studio for the studio cove; then every view is in the studio): 7 three-quarter from the front-left above,
//   8 full side (+Z), 9 smokebox front with the number plate, 10 running gear from the front-right, 11 cab side and tender top;
//   12 front three-quarter low at golden hour (hillgold), 13 three-quarter at night with the headlight lens lit by the moon (moon).
import * as M from '../kit/mat.js';
const { THREE, G } = M;
const PI = Math.PI, CRIM = '#880b22', GLOSS = '#15161a';
const AY = 2.40, BR = .89, SR = .925;                // boiler axis height, boiler radius, smokebox radius
const XJ0 = -1.78, XJ1 = 3.07, XF0 = 3.05, XF1 = 4.45;   // boiler jacket, smokebox (front ring and door reach 4.675)
const XS = 3.75, XB = 1.65, XT = -.3, XW = -1.1;     // stack, bell, steam dome, whistle
const CABF = -1.75, CABR = -4.3, CABW = 1.42, FLOOR = 1.72, RFY = -.08, RIN = 4.2, ROUT = 4.28;   // cab; roof arc centre and radii (roof 8 cm thick, crown y = 4.20)
const EAVE = RFY + Math.sqrt(RIN * RIN - CABW * CABW), CABM = (CABF + CABR) / 2, BELT = 2.50;
const DRV = [1.75, .30, -1.15, -2.60], MAIN = 1, RD = .65, PIL = [4.78], RP = .40, RT = .42, ZW = .76, CR = .28, LM = 2.45, PHI0 = -1.9;   // axles, radii, crank radius, main rod length, rest crank angle
const ZC = .905, ZM = 1.01, ZX = 1.02, ZCY = 1.03, XCY = 3.75, CYLR = .35;   // planes of the coupling rod, main rod, crosshead and cylinder axis; cylinder centre and radius
const RE = .13, LE = 2.26, OX = 2.56, OY = .95, RHO = .26, RU = .2, ZV = 1.12;   // valve gear: eccentric radius, eccentric rod length, rocker pivot, rocker arms, plane
const T0 = -7.75, TA = 3.0, TB = 1.38, DECK = 2.74;  // tender tank: centre x, half length, half width, top of the deck under the coal
const WINX = [-2.62, -3.43], WY0 = 2.66, WYS = 3.24, WW = .56, WYC = 3.09, FWZ = 1.06;   // side windows: centres, sill, arch spring, width, centre height; front window z

// ── geometry helpers (same as props/loco.js) ─────────────────────────────────────────────────────────────────────────────
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);   // smooth profile; walk it UP the outside (counter-clockwise in r, y)
const latheH = (pts, seg = 48) => G.merge(pts.slice(1).map((p, i) => lathe([pts[i], p], seg)));                                // hard edges between profile segments
const toX = g => g.rotateZ(-PI / 2);   // axis Y → +X
const toZ = g => g.rotateX(PI / 2);    // axis Y → +Z
const cyl = (r, h, seg = 32, open = false) => new THREE.CylinderGeometry(r, r, h, seg, 1, open);
const flat = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
const rod = (a, b, r, seg = 12) => { const d = V(...b).sub(V(...a)), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const beam = (a, b, h, w, r = .01) => { const A = V(...a), B = V(...b), x = B.clone().sub(A), L = x.length(); x.normalize();
  const up = Math.abs(x.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), z = x.clone().cross(up).normalize(), y = z.clone().cross(x);
  return G.rbox(L, h, w, r).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(.5))); };
const ext = (shape, depth, bevel = 0) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 24 });
const arch = (S, xc, yb, ys, w) => { S.moveTo(xc - w / 2, yb); S.lineTo(xc + w / 2, yb); S.lineTo(xc + w / 2, ys); S.absarc(xc, ys, w / 2, 0, PI, false); S.lineTo(xc - w / 2, yb); return S; };
const rect = (S, xc, yc, w, h) => { S.moveTo(xc - w / 2, yc - h / 2); S.lineTo(xc + w / 2, yc - h / 2); S.lineTo(xc + w / 2, yc + h / 2); S.lineTo(xc - w / 2, yc + h / 2); S.lineTo(xc - w / 2, yc - h / 2); return S; };
const inst = (geo, mat, mats) => { const im = new THREE.InstancedMesh(geo, mat, mats.length); mats.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.castShadow = im.receiveShadow = true; return im; };
const rivets = (pts, mat, r = .016) => inst(new THREE.SphereGeometry(r, 8, 6), mat, pts.map(p => new THREE.Matrix4().makeTranslation(p[0], p[1], p[2])));
// serif numeral "1", h tall, centred on the origin in the XY plane, raised d toward +Z
const one = (h, d) => { const s = new THREE.Shape(), P = [[-.27, 0], [.29, 0], [.29, .09], [.11, .11], [.11, 1], [-.06, 1], [-.31, .8], [-.31, .67], [-.09, .8], [-.09, .11], [-.27, .09]];
  P.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x * h, (y - .5) * h)); s.closePath(); return ext(s, d, Math.min(.004, d / 3)); };
// rounded-rectangle plan (centre cx, half length a, half width b, corner rc) swept through profile sections [[offset, y], …]; each section has its own vertices (hard edge between sections)
function loft(cx, a, b, rc, sections, K = 6) {
  const pos = [], idx = [], n = 4 * (K + 1); let base = 0;
  const ring = (d, y) => { for (const [sx, zParam, a0] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, 1.5 * PI]]) for (let k = 0; k <= K; k++) { const t = a0 + k / K * PI / 2;
    pos.push(cx + sx * (a - rc) + (rc + d) * Math.cos(t), y, zParam * (b - rc) + (rc + d) * Math.sin(t)); } };
  for (const sec of sections) { sec.forEach(([d, y]) => ring(d, y));
    for (let i = 0; i < sec.length - 1; i++) for (let k = 0; k < n; k++) { const A = base + i * n + k, B = base + i * n + (k + 1) % n, C = A + n, D = B + n; idx.push(A, C, B, B, C, D); }
    base += sec.length * n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// wheel around the Z axis, outer face toward +Z, flange on the −Z side. cw = inner radius of the counterweight, ret = return crank with the eccentric pin (main drivers)
function wheelGeo(R, w, t, rimIn, hubR, { n = 0, sw = .05, crank = 0, pin = 0, plate = false, ret = false, cw = .44 } = {}) {
  const tyre = toZ(latheH([[R - t, -w / 2], [R + .03, -w / 2], [R + .03, -w / 2 + .022], [R + .004, -w / 2 + .04], [R, w / 2 - .012], [R - .012, w / 2], [R - t, w / 2]], 72));
  const centre = [toZ(latheH([[rimIn, -.045], [R - t, -.045], [R - t, .045], [rimIn + .012, .045], [rimIn, .033], [rimIn, -.045]], 72)), toZ(latheH([[0, -.07], [hubR, -.07], [hubR, .06], [hubR - .02, .082], [0, .082]], 36))];
  const steel = [tyre, toZ(cyl(hubR * .42, .03, 20)).translate(0, 0, .095)];
  if (plate) centre.push(toZ(latheH([[hubR - .01, -.018], [rimIn + .01, -.018], [rimIn + .01, .018], [hubR - .01, .018]], 48)));
  if (crank) { centre.push(toZ(cyl(.105, .12, 28)).translate(crank, 0, .03), G.rbox(crank, .2, .11, .02).translate(crank / 2, 0, .03));
    const s = new THREE.Shape(); s.absarc(0, 0, rimIn + .005, PI - .62, PI + .62, false); s.absarc(0, 0, cw, PI + .62, PI - .62, true); s.closePath();   // counterweight opposite the crank pin
    centre.push(ext(s, .08).translate(0, 0, -.04));
    steel.push(toZ(cyl(.042, pin, 20)).translate(crank, 0, .08 + pin / 2), toZ(cyl(.062, .022, 6)).translate(crank, 0, .08 + pin + .008));
    if (ret) steel.push(beam([crank, 0, .08 + pin - .02], [0, RE, .08 + pin - .02], .06, .028, .008), toZ(cyl(.03, .08, 14)).translate(0, RE, .08 + pin + .01)); }
  return { centre: G.merge(centre), steel: G.merge(steel), spoke: n ? G.rbox(rimIn - hubR + .03, sw, .045, .012) : null, n, sr: (rimIn + hubR) / 2 };
}

export async function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'rival';
  const MAT = { crim: M.paint(CRIM), gloss: M.paint(GLOSS, { rough: .2, env: 1.1 }), black: M.paint('#17181c', { rough: .45, coat: .35 }), brass: M.brass(), steel: M.steel(),
    dark: M.matte('#14161a', .9), refl: M.matte('#d8d0c0', .4), coal: M.coal(), glass: M.glass(ctx) };
  const parts = {};
  const add = (k, ...gs) => { (parts[k] ||= []).push(...gs); };
  const named = (m, n) => { m.name = 'rival_' + n; group.add(m); return m; };
  const SS = [1, -1], open = o.glassAll ? '' : (o.open ?? 'RL');

  // ── BOILER (glossy black, six brass bands), SMOKEBOX (brass front ring, domed door, number plate "1"), STACK ───────────────
  add('gloss', toX(cyl(BR, XJ1 - XJ0, 88, true)).translate((XJ0 + XJ1) / 2, AY, 0));
  for (const x of [3.0, 2.3, 1.05, .35, -.95, -1.68]) add('brass', toX(latheH([[BR + .001, -.035], [BR + .012, -.03], [BR + .012, .03], [BR + .001, .035]], 88)).translate(x, AY, 0));   // bands 6 cm wide, 1.2 cm proud
  add('gloss', toX(latheH([[0, XF0], [SR, XF0], [SR, XF1]], 88)).translate(0, AY, 0));
  add('brass', toX(latheH([[SR, XF1], [SR + .03, XF1], [SR + .03, XF1 + .08], [SR + .015, XF1 + .095], [.85, XF1 + .095]], 88)).translate(0, AY, 0));   // polished front ring
  add('gloss', toX(latheH([[.85, XF1 + .095], [.85, XF1 + .115]], 88)).translate(0, AY, 0),
    toX(lathe([[.85, XF1 + .115], [.83, XF1 + .135], [.74, XF1 + .17], [.5, XF1 + .205], [.2, XF1 + .222], [0, XF1 + .225]], 88)).translate(0, AY, 0));   // domed door fills the smokebox front
  const XD = XF1 + .225;
  add('crim', toX(cyl(.23, .03, 48)).translate(XD + .005, AY, 0));                                                    // number plate: crimson disc, brass rim, brass "1"
  add('brass', new THREE.TorusGeometry(.23, .024, 10, 56).rotateY(PI / 2).translate(XD + .02, AY, 0), one(.3, .014).rotateY(PI / 2).translate(XD + .02, AY, 0));
  const doorX = r => { const P = [[0, .225], [.2, .222], [.5, .205], [.74, .17], [.83, .135], [.85, .115], [.94, .095]];   // door surface in front of XF1 at radius r
    for (let i = 1; i < P.length; i++) if (r <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (r - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return .095; };
  for (const dy of [.34, -.34]) { const hp = [-.84, -.74, -.62, -.5, -.38, -.26].map(z => [XF1 + doorX(Math.hypot(z, dy)) + .011, AY + dy, z]);   // hinge straps follow the domed door
    for (let i = 0; i < hp.length - 1; i++) add('gloss', beam(hp[i], hp[i + 1], .065, .02, .006));
    add('gloss', cyl(.028, .13, 10).translate(XF1 + .12, AY + dy, -.855)); }
  add('gloss', rod([XF1 + .215, AY - .13, .56], [XF1 + .215, AY + .13, .56], .017));                                   // door handle
  const rvB = [], rvG = [];
  for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI; rvB.push([XF1 + .097, AY + .895 * Math.cos(a), .895 * Math.sin(a)]); }
  for (const x of [XF0 + .08, XF1 - .09]) for (let i = 0; i < 52; i++) { const a = (i + .5) / 52 * 2 * PI; rvG.push([x, AY + SR * Math.cos(a), SR * Math.sin(a)]); }
  named(rivets(rvB, MAT.brass, .018), 'rivets_brass'); named(rivets(rvG, MAT.gloss, .018), 'rivets_gloss');
  add('gloss', lathe([[.34, .78], [.34, .975], [.325, 1.0], [.285, 1.03], [.26, 1.08], [.25, 1.16], [.25, 1.80]], 48).translate(XS, AY, 0));   // tall straight stack, 50 cm
  add('brass', lathe([[.25, 1.80], [.255, 1.86], [.275, 1.93], [.315, 2.0], [.36, 2.06], [.385, 2.09]], 48).translate(XS, AY, 0),
    latheH([[.385, 2.09], [.395, 2.10], [.395, 2.14], [.38, 2.15], [.33, 2.15]], 48).translate(XS, AY, 0), new THREE.TorusGeometry(.252, .022, 10, 48).rotateX(PI / 2).translate(XS, AY + 1.80, 0));   // flared brass cap 79 cm, top y = 4.55
  add('black', latheH([[.33, 2.15], [.33, 1.55], [0, 1.55]], 48).translate(XS, AY, 0));

  // ── HEADLIGHT (large crimson box on a bracket, brass roof and bezel, glass lens over a warm-grey reflector) ───────────────
  const HX = 4.52, HY = 3.87;
  add('gloss', G.rbox(.4, .24, .56, .02).translate(4.38, 3.38, 0), G.rbox(.78, .04, .82, .012).translate(HX, 3.50, 0));
  for (const s of SS) add('gloss', rod([HX + .36, 3.48, s * .34], [4.5, 3.27, s * .34], .02));
  add('crim', G.rbox(.66, .7, .7, .03).translate(HX, HY, 0));
  add('brass', flat(new THREE.CylinderGeometry(.15, .54, .14, 4).rotateY(PI / 4)).translate(HX, HY + .42, 0), cyl(.09, .1, 20).translate(HX, HY + .54, 0), cyl(.135, .03, 20).translate(HX, HY + .605, 0),
    toX(cyl(.275, .09, 44, true)).translate(HX + .365, HY, 0), new THREE.TorusGeometry(.255, .04, 12, 56).rotateY(PI / 2).translate(HX + .41, HY, 0));
  for (const s of SS) { add('brass', new THREE.TorusGeometry(.12, .022, 10, 32).translate(HX, HY, s * .352)); add('dark', toZ(cyl(.11, .01, 24)).translate(HX, HY, s * .352)); }
  named(G.mesh(toX(lathe([[.245, 0], [.17, -.035], [.07, -.057], [0, -.062]], 44)).translate(HX + .405, HY, 0), MAT.refl), 'headlightReflector');
  const lens = named(G.mesh(toX(lathe([[.242, 0], [.19, .02], [.1, .038], [0, .045]], 44)).translate(HX + .412, HY, 0), MAT.glass), 'headlightLens');

  // ── BELL (brass, on a yoke) ──────────────────────────────────────────────────────────────────────────────────────────────
  const YP = AY + BR + .68, KB = 1.6;
  add('brass', G.tube([[XB, YP + .02, -.35], [XB, AY + .91, -.35], [XB, AY + BR + .03, -.15], [XB, AY + BR + .03, .15], [XB, AY + .91, .35], [XB, YP + .02, .35]], .026, 10),
    rod([XB, YP, -.37], [XB, YP, .37], .018), cyl(.1, .06, 20).translate(XB, AY + BR + .015, 0), new THREE.SphereGeometry(.045, 14, 10).translate(XB, YP + .035, 0),
    new THREE.SphereGeometry(.037, 12, 8).translate(XB, YP + .02, -.35), new THREE.SphereGeometry(.037, 12, 8).translate(XB, YP + .02, .35),
    lathe([[.165, -.33], [.15, -.30], [.115, -.22], [.095, -.14], [.085, -.07], [.06, -.03], [.02, -.012], [0, -.01]].map(([r, y]) => [r * KB, y * KB]), 36).translate(XB, YP, 0));

  // ── STEAM DOME (crimson, brass ring and cap; the only dome on this boiler), WHISTLE ──────────────────────────────────────
  add('crim', latheH([[.49, .64], [.49, .85]], 64).translate(XT, AY, 0), lathe([[.472, .998], [.438, 1.016], [.422, 1.06], [.42, 1.13], [.42, 1.40], [.414, 1.46], [.384, 1.53], [.324, 1.596]], 64).translate(XT, AY, 0));
  add('brass', latheH([[.497, .85], [.497, .98], [.472, .998]], 64).translate(XT, AY, 0),
    lathe([[.328, 1.578], [.333, 1.614], [.252, 1.662], [.144, 1.696], [.06, 1.704], [.06, 1.746], [.078, 1.782], [.054, 1.83], [0, 1.854]], 56).translate(XT, AY, 0));
  add('brass', cyl(.075, .08, 20).translate(XW, AY + BR + .02, 0), rod([XW, AY + BR, 0], [XW, AY + BR + .3, 0], .022),
    lathe([[.02, -.01], [.05, .01], [.05, .05], [.022, .055], [.022, .075], [.045, .08], [.045, .2], [.028, .235], [0, .24]].map(([r, y]) => [r * 1.5, y * 1.5]), 20).translate(XW, AY + BR + .29, 0));

  // ── HANDRAILS, RUNNING BOARDS (stepped edge), REACH RODS ─────────────────────────────────────────────────────────────────
  const RBL = 4.95, RBX = .725;                                                                                        // running board x = −1.75 … 3.2
  for (const s of SS) {
    add('brass', rod([CABF, 2.8, s * 1.0], [4.4, 2.8, s * 1.0], .019), new THREE.SphereGeometry(.032, 12, 8).translate(4.4, 2.8, s * 1.0));
    for (const x of [4.15, 3.3, 2.0, .7, -.6, -1.4]) add('brass', rod([x, AY + .33, s * .815], [x, 2.8, s * 1.0], .015, 8), new THREE.SphereGeometry(.034, 12, 8).translate(x, 2.8, s * 1.0));
    add('black', G.rbox(RBL, .05, .70, .012).translate(RBX, 1.80, s * .985), G.rbox(RBL, .025, .045, .008).translate(RBX, 1.68, s * 1.335));
    add('crim', G.rbox(RBL, .11, .03, .01).translate(RBX, 1.735, s * 1.335));
    add('brass', G.rbox(RBL, .025, .035, .01).translate(RBX, 1.822, s * 1.348));
    add('steel', beam([CABF - .02, 1.97, s * 1.2], [2.3, 1.97, s * 1.2], .05, .02, .006), beam([2.3, 1.97, s * 1.2], [2.38, 1.85, s * 1.2], .045, .02, .006));   // reach rod from the cab
    add('black', G.rbox(.06, .15, .06, .01).translate(.3, 1.90, s * 1.2), G.rbox(.08, .05, .08, .01).translate(2.38, 1.85, s * 1.2));
  }

  // ── FRAME, SADDLE, FIREBOX, GUIDE YOKE, PILOT DECK ───────────────────────────────────────────────────────────────────────
  for (const s of SS) {
    add('black', G.rbox(9.65, .12, .07, .012).translate(.575, .98, s * .56), G.rbox(9.65, .03, .11, .008).translate(.575, 1.05, s * .56), G.rbox(5.4, .06, .06, .01).translate(-.425, .34, s * .56));
    for (const x of DRV) add('black', G.rbox(.07, .6, .07, .01).translate(x - .2, .66, s * .56), G.rbox(.07, .6, .07, .01).translate(x + .2, .66, s * .56), G.rbox(.28, .24, .1, .02).translate(x, RD, s * .56),
      G.rbox(.8, .03, .06, .008).translate(x, 1.095, s * .56), G.rbox(.6, .03, .06, .008).translate(x, 1.125, s * .56), G.rbox(.4, .03, .06, .008).translate(x, 1.155, s * .56));
    add('black', rod([4.42, AY + .46, s * .72], [5.46, 1.28, s * 1.08], .022), G.rbox(.06, .5, .64, .01).translate(2.5, 1.08, s * .85), G.rbox(.06, .5, .08, .01).translate(2.5, 1.55, s * 1.1),
      G.rbox(.1, .12, .12, .01).translate(2.53, OY, s * 1.06), toZ(cyl(.025, .1, 12)).translate(OX, OY, s * ZV));   // smokebox brace, guide yoke with its hanger, rocker bracket and pivot
  }
  add('black', G.rbox(2.3, .96, 1.32, .03).translate(-2.15, 1.21, 0), G.rbox(.9, 1.2, 1.4, .03).translate(XCY, 1.0, 0));   // firebox over the rear drivers, cylinder saddle
  add('black', G.rbox(8.3, 1.3, 1.0, .03).translate(-.1, .87, 0), G.rbox(.9, .5, 1.16, .03).translate(PIL[0], .45, 0), G.rbox(1.26, .52, 1.2, .03).translate(4.85, .94, 0));   // dark mass between the frames, between the pilot wheels and under the pilot deck: no daylight through the spokes
  add('black', G.rbox(1.26, .05, 2.2, .012).translate(4.85, 1.225, 0), G.rbox(.16, .3, 2.4, .02).translate(CABR + .1, 1.12, 0), G.rbox(1.0, .08, .16, .01).translate(CABR - .3, 1.0, 0));

  // ── CYLINDERS (70 cm, crimson, brass end caps), STEAM CHESTS (brass cap), GUIDES ─────────────────────────────────────────
  for (const s of SS) { const z = s * ZCY, x0 = XCY - .5, x1 = XCY + .5;
    add('crim', toX(cyl(CYLR, 1.0, 52)).translate(XCY, RD, z), G.rbox(.8, .3, .52, .02).translate(XCY, 1.14, z));
    add('brass', toX(latheH([[0, x1 - .01], [CYLR + .02, x1 - .01], [CYLR + .02, x1 + .03], [CYLR, x1 + .055]], 52)).translate(0, RD, z), toX(lathe([[CYLR, x1 + .055], [.27, x1 + .08], [.12, x1 + .102], [0, x1 + .107]], 52)).translate(0, RD, z),
      toX(latheH([[.065, x0 - .03], [CYLR + .02, x0 - .03], [CYLR + .02, x0 + .01]], 52)).translate(0, RD, z), toX(cyl(.065, .08, 16)).translate(x0 - .07, RD, z),
      G.rbox(.84, .05, .56, .015).translate(XCY, 1.315, z), cyl(.045, .07, 14).translate(XCY, 1.37, z));
    for (const x of [XCY - .25, XCY + .25]) add('brass', toX(latheH([[CYLR + .001, -.02], [CYLR + .008, -.014], [CYLR + .008, .014], [CYLR + .001, .02]], 52)).translate(x, RD, z));
    add('steel', G.rbox(.92, .05, .08, .008).translate(2.79, RD + .14, s * ZX), G.rbox(.92, .05, .08, .008).translate(2.79, RD - .14, s * ZX));
  }

  // ── COWCATCHER (crimson buffer beam with a brass strip, 16 black slats, brass bottom rails, tip x = 6.75) ────────────────
  add('crim', G.rbox(.24, .3, 2.66, .025).translate(5.5, 1.13, 0));
  add('brass', G.rbox(.03, .035, 2.6, .01).translate(5.622, 1.235, 0));
  add('black', G.rbox(.08, .1, 2.36, .015).translate(5.64, 1.01, 0), G.rbox(.1, .26, .1, .015).translate(6.69, .24, 0));
  add('brass', beam([5.74, .14, -1.26], [5.74, .14, 1.26], .09, .09));
  for (const s of SS) add('brass', beam([6.73, .14, 0], [5.74, .14, s * 1.26], .1, .09));
  const slats = [];
  for (let i = 0; i < 16; i++) { const z = (i - 7.5) * .155, a = V(5.64, 1.01, z * .96), b = V(6.71 - .97 * Math.abs(z) / 1.26, .15, z), y = b.clone().sub(a), L = y.length(); y.normalize();
    const x = y.clone().cross(V(0, 0, 1)).normalize(), zz = x.clone().cross(y); slats.push(new THREE.Matrix4().makeBasis(x, y.multiplyScalar(L), zz).setPosition(a.add(b).multiplyScalar(.5))); }
  named(inst(G.rbox(.055, 1, .085, .012), MAT.black, slats), 'slats');

  // ── CAB (taller than the props/loco.js cab: walls with liner, corner posts, belt rail, panel mouldings, brass "1", window trim, thick roof with end ribs) ──
  const side = new THREE.Shape(); side.moveTo(CABR, FLOOR - .02); side.lineTo(CABF, FLOOR - .02); side.lineTo(CABF, EAVE); side.lineTo(CABR, EAVE); side.closePath();
  for (const xc of WINX) side.holes.push(arch(new THREE.Path(), xc, WY0, WYS, WW));
  const a1 = Math.atan2(EAVE - RFY, CABW), fw = new THREE.Shape();
  fw.moveTo(-CABW, FLOOR - .02); fw.lineTo(-.64, FLOOR - .02); fw.lineTo(-.64, 1.44); fw.lineTo(.64, 1.44); fw.lineTo(.64, FLOOR - .02); fw.lineTo(CABW, FLOOR - .02); fw.absarc(0, RFY, RIN, a1, PI - a1, false); fw.lineTo(-CABW, FLOOR - .02);
  // centre tab keeps the boiler hole inside the outline (hidden in the firebox); absarc draws the line up to the eave itself
  fw.holes.push(new THREE.Path().absarc(0, AY, BR + .004, 0, 2 * PI, false), arch(new THREE.Path(), FWZ, 2.8, 3.24, .38), arch(new THREE.Path(), -FWZ, 2.8, 3.24, .38));
  const hd = new THREE.Shape(); hd.moveTo(-CABW, 3.5); hd.lineTo(CABW, 3.5); hd.absarc(0, RFY, RIN, a1, PI - a1, false); hd.lineTo(-CABW, 3.5);   // header board over the rear opening
  const MID = (EAVE + FLOOR) / 2, HT = EAVE - FLOOR + .02, CL = CABF - CABR, PY = 2.14, RF0 = CABR - .42, RF1 = CABF + .32, RFM = (RF0 + RF1) / 2, RH = CABW + .22;
  for (const s of SS) { const zr = s * (CABW - .03);
    add('crim', ext(side, .03, .006).translate(0, 0, s > 0 ? CABW - .036 : -CABW + .006));
    add('dark', ext(side, .025).translate(0, 0, s > 0 ? CABW - .068 : -CABW + .043));
    add('crim', G.rbox(CL, .09, .1, .02).translate(CABM, BELT, s * (CABW + .012)), G.rbox(CL, .1, .1, .02).translate(CABM, EAVE - .06, s * (CABW + .012)), G.rbox(CL, .04, .14, .012).translate(CABM, EAVE - .015, s * (CABW + .012)),
      G.rbox(CL + .06, .12, .08, .02).translate(CABM, FLOOR + .04, s * (CABW + .012)));   // belt rail, two-step cornice, base moulding
    for (const x of [CABF - .02, CABR + .02]) add('crim', G.rbox(.12, HT, .12, .02).translate(x, MID, s * (CABW - .02)));   // corner posts
    for (const xc of [CABM + .8, CABM - .8]) { const f = rect(new THREE.Shape(), xc, PY, .76, .5); f.holes.push(rect(new THREE.Path(), xc, PY, .64, .38));
      add('crim', ext(f, .038, .006).translate(0, 0, s > 0 ? CABW - .002 : -CABW - .036), ext(rect(new THREE.Shape(), xc, PY, .52, .26), .012, .01).translate(0, 0, s > 0 ? CABW + .002 : -CABW - .014)); }   // raised-and-fielded panels
    add('brass', s > 0 ? one(.48, .016).translate(CABM, PY, CABW - .002) : one(.48, .016).rotateY(PI).translate(CABM, PY, -CABW + .002));   // big brass "1" between the panels, readable from each side
    for (const xc of WINX) { const f = arch(new THREE.Shape(), xc, WY0 - .07, WYS, WW + .14); f.holes.push(arch(new THREE.Path(), xc, WY0, WYS, WW));
      const hood = new THREE.Shape(); hood.moveTo(xc + WW / 2 + .10, WYS); hood.absarc(xc, WYS, WW / 2 + .10, 0, PI, false); hood.absarc(xc, WYS, WW / 2 + .05, PI, 0, true); hood.lineTo(xc + WW / 2 + .10, WYS);
      add('crim', ext(f, .044, .006).translate(0, 0, s > 0 ? CABW - .002 : -CABW - .042), ext(hood, .062, .006).translate(0, 0, s > 0 ? CABW - .002 : -CABW - .06), G.rbox(WW + .2, .05, .12, .012).translate(xc, WY0 - .06, s * (CABW + .03))); }   // window trim 5 cm proud, drip hood, deep sill
    add('brass', G.rbox(CL + .06, .022, .03, .008).translate(CABM, FLOOR + .108, s * (CABW + .036)), rod([CABR - .07, 1.92, zr], [CABR - .07, 3.5, zr], .02),
      rod([CABR - .07, 2.0, zr], [CABR + .02, 2.0, zr], .014, 8), rod([CABR - .07, 3.42, zr], [CABR + .02, 3.42, zr], .014, 8),
      new THREE.SphereGeometry(.028, 12, 8).translate(CABR - .07, 1.92, zr), new THREE.SphereGeometry(.028, 12, 8).translate(CABR - .07, 3.5, zr));
    add('black', G.rbox(.36, .03, .28, .008).translate(CABR + .3, 1.28, s * 1.27), G.rbox(.36, .03, .28, .008).translate(CABR + .3, .84, s * 1.27), G.rbox(.03, .88, .03, .006).translate(CABR + .13, 1.25, s * 1.27), G.rbox(.03, .88, .03, .006).translate(CABR + .47, 1.25, s * 1.27));
    add('glass', G.rbox(.008, .68, .42, .002).translate(CABF - .042, 3.11, s * FWZ));
    for (const xc of WINX) if (!(xc === WINX[1] && open.includes(s > 0 ? 'R' : 'L'))) { add('glass', G.rbox(WW + .06, .92, .008, .002).translate(xc, WYC, s * (CABW - .042))); if (!o.seeThrough) add('dark', G.rbox(WW + .06, .92, .01, .002).translate(xc, WYC, s * (CABW - .075))); }
    if (!o.seeThrough) add('dark', G.rbox(.01, .68, .42, .002).translate(CABF - .074, 3.11, s * FWZ));
    { const f = arch(new THREE.Shape(), s * FWZ, 2.75, 3.24, .48); f.holes.push(arch(new THREE.Path(), s * FWZ, 2.8, 3.24, .38)); add('crim', ext(f, .03, .004).rotateY(PI / 2).translate(CABF - .002, 0, 0)); }   // front window trim
    add('crim', G.rbox(RF1 - RF0 + .04, .12, .045, .014).translate(RFM, 3.81, s * (RH - .014)));   // eave fascia
  }
  add('crim', ext(fw, .03, .006).rotateY(PI / 2).translate(CABF - .036, 0, 0), ext(hd, .03, .006).rotateY(PI / 2).translate(CABR + .006, 0, 0));
  add('dark', ext(fw, .025).rotateY(PI / 2).translate(CABF - .067, 0, 0), G.rbox(CL + .05, .04, 2 * CABW - .1, .01).translate(CABM, FLOOR, 0), G.rbox(1.2, .5, 1.4, .02).translate(CABF - .65, 1.96, 0));
  add('black', toX(cyl(.86, 1.2, 48)).translate(CABF - .65, AY, 0));
  const b1 = Math.acos(RH / ROUT), b2 = Math.acos(RH / RIN), rf = new THREE.Shape(); rf.absarc(0, RFY, ROUT, b1, PI - b1, false); rf.absarc(0, RFY, RIN, PI - b2, b2, true); rf.closePath();
  add('crim', ext(rf, RF1 - RF0 - .02, .01).rotateY(PI / 2).translate(RF0 + .01, 0, 0));                                 // roof x = −4.72 … −1.43, 8 cm thick, 22 cm side overhang
  const c1 = Math.acos((RH + .015) / (ROUT + .015)), c2 = Math.acos((RH + .015) / (RIN - .035)), rb2 = new THREE.Shape(); rb2.absarc(0, RFY, ROUT + .015, c1, PI - c1, false); rb2.absarc(0, RFY, RIN - .035, PI - c2, c2, true); rb2.closePath();
  for (const x of [RF0 - .01, RF1 - .04]) add('crim', ext(rb2, .05, .008).rotateY(PI / 2).translate(x, 0, 0));          // end ribs make the roof edge read thick
  const d1 = Math.acos((RH - .01) / (ROUT + .022)), d2 = Math.acos((RH - .01) / (ROUT - .01)), bt = new THREE.Shape(); bt.absarc(0, RFY, ROUT + .022, d1, PI - d1, false); bt.absarc(0, RFY, ROUT - .01, PI - d2, d2, true); bt.closePath();
  for (const k of [.2, .4, .6, .8]) add('crim', ext(bt, .05, .006).rotateY(PI / 2).translate(RF0 + (RF1 - RF0) * k - .025, 0, 0));   // roof battens catch the rim light

  // ── TENDER (longer and taller than the props/loco.js tender: flared collar, riveted panels, tool box, rear ladder, arch-bar trucks) ─────
  add('crim', loft(T0, TA, TB, .14, [[[0, 1.24], [0, DECK - .10], [0, DECK - .08], [.012, DECK + .02], [.05, DECK + .12], [.11, DECK + .205], [.155, DECK + .25]],
      [[.155, DECK + .25], [.185, DECK + .265], [.195, DECK + .29], [.185, DECK + .315], [.155, DECK + .325], [.125, DECK + .315]], [[.125, DECK + .315], [.09, DECK + .26], [0, DECK + .12], [-.04, DECK + .02], [-.04, DECK - .14]]]),
    G.rbox(2 * TA - .1, .04, 2 * TB - .1, .01).translate(T0, DECK - .02, 0), cyl(.28, .1, 28).translate(T0 - TA + 1.0, DECK + .05, 0), G.rbox(.05, .3, 2 * TB - .14, .01).translate(T0 - TA + 1.55, DECK + .13, 0));
  add('brass', cyl(.22, .03, 28).translate(T0 - TA + 1.0, DECK + .115, 0), new THREE.SphereGeometry(.032, 12, 8).translate(T0 - TA + 1.0, DECK + .14, 0));   // water filler lid
  add('black', G.rbox(.5, .32, 1.5, .02).translate(T0 - TA + .37, DECK + .16, 0));                                      // tool box
  for (const z of [-.45, .45]) add('brass', G.rbox(.52, .018, .05, .005).translate(T0 - TA + .37, DECK + .325, z), G.rbox(.02, .08, .06, .005).translate(T0 - TA + .625, DECK + .22, z));
  for (const s of SS) add('brass', G.rbox(2 * TA - .3, .025, .02, .006).translate(T0, 1.275, s * (TB + .005)), G.rbox(2 * TA - .3, .025, .02, .006).translate(T0, DECK - .2, s * (TB + .005)));
  add('black', G.rbox(2 * TA + .3, .2, 2 * TB - .2, .02).translate(T0 - .05, 1.135, 0), G.rbox(2 * TA + .34, .04, 2 * TB - .14, .012).translate(T0 - .05, 1.225, 0), G.rbox(.14, .32, 2 * TB - .1, .02).translate(T0 - TA - .18, 1.1, 0),
    G.rbox(.42, .17, .24, .03).translate(T0 - TA - .3, .92, 0), G.rbox(.56, .03, 1.7, .008).translate(CABR - .2, FLOOR + .005, 0));
  add('steel', cyl(.025, .26, 12).translate(T0 - TA - .42, .92, 0));
  { const lx = T0 - TA - .09;                                                                                           // rear ladder
    for (const z of [.42, .82]) add('black', rod([lx, 1.08, z], [lx, DECK + .4, z], .016, 8), rod([lx, 1.3, z], [T0 - TA, 1.3, z], .012, 6), rod([lx, DECK + .16, z], [T0 - TA, DECK + .16, z], .012, 6));
    for (let y = 1.3; y < DECK + .2; y += .26) add('black', rod([lx, y, .42], [lx, y, .82], .013, 8)); }
  const TRK = [T0 + 1.8, T0 - 1.8], TAX = [];
  for (const tx of TRK) { TAX.push(tx + .72, tx - .72); add('black', G.rbox(.32, .3, 1.9, .02).translate(tx, .62, 0), cyl(.15, .3, 20).translate(tx, .9, 0));
    for (const s of SS) { const z = s * .95;
      add('black', G.rbox(1.9, .06, .07, .01).translate(tx, .66, z), G.rbox(1.0, .05, .06, .01).translate(tx, .25, z), G.rbox(.2, .26, .12, .02).translate(tx + .72, RT, s * .94), G.rbox(.2, .26, .12, .02).translate(tx - .72, RT, s * .94),
        beam([tx - .9, .64, z], [tx - .46, .26, z], .05, .06), beam([tx + .9, .64, z], [tx + .46, .26, z], .05, .06), G.rbox(.07, .42, .07, .01).translate(tx - .3, .45, z), G.rbox(.07, .42, .07, .01).translate(tx + .3, .45, z),
        G.rbox(.36, .15, .11, .02).translate(tx, .585, s * .96), G.rbox(.5, .035, .13, .008).translate(tx, .295, s * .96));
      for (const dx of [-.11, 0, .11]) add('steel', cyl(.045, .2, 12).translate(tx + dx, .41, s * .96)); } }   // bolster on a spring pack between the column guides
  // coal: faceted heap well above the collar + instanced lumps
  const cx0 = T0 - TA + 1.58, cx1 = T0 + TA - .06, cz = TB - .06, NX = 36, NZ = 16; let coalTop = DECK;
  const hC = (x, z) => { const u = Math.min(1, Math.max(0, (x - cx0) / (cx1 - cx0))), v = Math.min(1, Math.abs(z / cz)); return DECK + .86 * Math.pow(Math.sin(PI * u), .55) * Math.pow(Math.cos(v * PI / 2), .6) * (.82 + .36 * M.fbm(x * 2.3 + 7, z * 2.3 + 3, 3)); };
  { const pos = [], idx = []; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const x = cx0 + (cx1 - cx0) * i / NX, z = -cz + 2 * cz * j / NZ, y = hC(x, z); coalTop = Math.max(coalTop, y); pos.push(x, y, z); }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const A = i * (NZ + 1) + j, B = A + 1, C = A + NZ + 1, D = C + 1; idx.push(A, B, C, C, B, D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); add('coal', flat(g)); }
  { const R = M.rng(4201), lumps = [], q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 480; i++) { const x = cx0 + .1 + R() * (cx1 - cx0 - .2), z = (R() * 2 - 1) * (cz - .1), sx = .05 + R() * .07; e.set(R() * 6.283, R() * 6.283, R() * 6.283);
      lumps.push(new THREE.Matrix4().compose(V(x, hC(x, z) + .012, z), q.setFromEuler(e), V(sx, sx * (.6 + R() * .5), sx * (.7 + R() * .6)))); }
    named(inst(new THREE.IcosahedronGeometry(1, 0), MAT.coal, lumps), 'coalLumps'); }
  // painted rivets: tender panel lines (sides and rear), cab sill and belt
  const rb = [];
  for (const s of SS) { for (const y of [1.34, DECK - .14]) for (let x = T0 - TA + .2; x <= T0 + TA - .19; x += .125) rb.push([x, y, s * TB]);
    for (const dx of [-2, -1, 0, 1, 2]) for (let y = 1.46; y < DECK - .19; y += .1) rb.push([T0 + dx, y, s * TB], [T0 + dx + .06, y, s * TB]);
    for (let y = 1.46; y < DECK - .19; y += .1) rb.push([T0 - TA, y, s * .45]);
    for (let x = CABR + .1; x < CABF - .05; x += .125) rb.push([x, FLOOR + .04, s * (CABW + .052)], [x, BELT, s * (CABW + .062)]); }
  for (const y of [1.34, DECK - .14]) for (let z = -1.18; z <= 1.181; z += .118) rb.push([T0 - TA, y, z]);
  named(rivets(rb, MAT.crim, .015), 'rivets_crim');

  // ── static meshes: one per material ──────────────────────────────────────────────────────────────────────────────────────
  for (const k in parts) named(G.mesh(G.merge(parts[k]), MAT[k]), k);

  // ── WHEELS (axle groups rotate about Z; crimson centres, steel tyres) ────────────────────────────────────────────────────
  const WD = { n: 14, sw: .055, crank: CR, cw: .3 }, wDM = wheelGeo(RD, .13, .07, .52, .14, { ...WD, pin: .29, ret: true }), wD = wheelGeo(RD, .13, .07, .52, .14, { ...WD, pin: .10 });
  const wP = wheelGeo(RP, .11, .05, .30, .09, { n: 10, sw: .042 }), wT = wheelGeo(RT, .11, .05, .32, .09, { plate: true });
  const mkWheel = (wp, cm) => { const g = new THREE.Group(), c = G.mesh(wp.centre, cm), t = G.mesh(wp.steel, MAT.steel); c.name = 'rival_wheel_centre'; t.name = 'rival_wheel_steel'; g.add(c, t);
    if (wp.n) { const ms = []; for (let i = 0; i < wp.n; i++) ms.push(new THREE.Matrix4().makeRotationZ((i + .5) / wp.n * 2 * PI).multiply(new THREE.Matrix4().makeTranslation(wp.sr, 0, 0)));
      const sp = inst(wp.spoke, cm, ms); sp.name = 'rival_wheel_spokes'; g.add(sp); }
    return g; };
  const axles = [];
  // left crank leads by 90°
  const mkAxle = (x, R, wp, cm, drv = false) => { const ax = new THREE.Group(); ax.name = 'rival_axle_' + axles.length; ax.position.set(x, R, 0); const a = mkWheel(wp, cm), b = mkWheel(wp, cm); a.position.z = ZW; b.position.z = -ZW; b.rotation.set(0, PI, drv ? PI / 2 : 0);
    const sh = G.mesh(toZ(cyl(drv ? .085 : .055, 2 * ZW, 16)), MAT.black); sh.name = 'rival_axle'; ax.add(a, b, sh); group.add(ax); axles.push({ ax, k: RD / R, drv }); };
  DRV.forEach((x, i) => mkAxle(x, RD, i === MAIN ? wDM : wD, MAT.crim, true)); for (const x of PIL) mkAxle(x, RP, wP, MAT.crim); for (const x of TAX) mkAxle(x, RT, wT, MAT.crim);

  // ── RODS, CROSSHEADS, VALVE GEAR (eccentric rod → rocker on the guide yoke → valve rod) ──────────────────────────────────
  const WB = DRV[0] - DRV[3];
  const gC = G.merge([G.rbox(WB, .085, .038, .012).translate(WB / 2, 0, 0), ...DRV.map(x => toZ(cyl(.095, .05, 24)).translate(x - DRV[3], 0, 0))]);   // one coupling rod over all four pins
  const gM = G.merge([G.rbox(LM, .075, .038, .012).translate(LM / 2, 0, 0), toZ(cyl(.1, .05, 24)), toZ(cyl(.07, .05, 24)).translate(LM, 0, 0)]);
  const gX = G.merge([G.rbox(.2, .225, .1, .015), toX(cyl(.028, 1.0, 14)).translate(.6, 0, 0), toZ(cyl(.045, .12, 16))]);
  const gE = G.merge([G.rbox(LE, .05, .024, .008).translate(LE / 2, 0, 0), toZ(cyl(.048, .034, 16)), toZ(cyl(.042, .034, 16)).translate(LE, 0, 0)]);
  const gR = G.merge([G.rbox(.05, RHO + RU + .04, .028, .01).translate(0, (RU - RHO) / 2, 0), toZ(cyl(.045, .05, 16)), toZ(cyl(.036, .04, 14)).translate(0, -RHO, 0), toZ(cyl(.036, .04, 14)).translate(0, RU, 0)]);
  const gV = G.merge([toX(cyl(.016, 1.0, 10)).translate(.5, 0, 0), G.rbox(.08, .05, .03, .008)]);
  const rods = SS.map(s => { const mk = (g, n) => named(G.mesh(g, MAT.steel), n + (s > 0 ? 'R' : 'L'));
    const r = { s, cpl: mk(gC, 'rod_coupling'), main: mk(gM, 'rod_main'), xh: mk(gX, 'crosshead'), ecc: mk(gE, 'rod_eccentric'), rock: mk(gR, 'rocker'), vr: mk(gV, 'rod_valve') };
    r.rock.position.set(OX, OY, s * ZV); return r; });

  // ── state ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const st = { wheel: 0 };
  function set(s = {}) {
    if (s.wheel !== undefined) st.wheel = s.wheel;
    const th = PHI0 - st.wheel;
    for (const a of axles) a.ax.rotation.z = a.drv ? th : -st.wheel * a.k;
    for (const r of rods) { const ph = th + (r.s < 0 ? PI / 2 : 0), px = CR * Math.cos(ph), py = CR * Math.sin(ph), run = Math.sqrt(LM * LM - py * py);
      r.cpl.position.set(DRV[3] + px, RD + py, r.s * ZC); r.main.position.set(DRV[MAIN] + px, RD + py, r.s * ZM); r.main.rotation.z = Math.atan2(-py, run); r.xh.position.set(DRV[MAIN] + px + run, RD, r.s * ZX);
      // four-bar: eccentric pin E (90° off the crank) → rod LE → lower end Q of the rocker (radius RHO about O)
      const ps = ph + r.s * PI / 2, ex = DRV[MAIN] + RE * Math.cos(ps), ey = RD + RE * Math.sin(ps), dx = OX - ex, dy = OY - ey, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
      const a = (LE * LE - RHO * RHO + d * d) / (2 * d), h = Math.sqrt(Math.max(0, LE * LE - a * a)), qx = ex + a * ux + h * uy, qy = ey + a * uy - h * ux, be = Math.atan2(qx - OX, OY - qy);
      r.ecc.position.set(ex, ey, r.s * (ZV + .03)); r.ecc.rotation.z = Math.atan2(qy - ey, qx - ex); r.rock.rotation.z = be; r.vr.position.set(OX - RU * Math.sin(be), OY + RU * Math.cos(be), r.s * (ZV - .03)); }
  }
  set({ wheel: o.wheel ?? 0 });
  let ni = 0; group.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; if (!m.name.startsWith('rival_')) m.name = 'rival_part' + ni++; } });

  const anchors = { cabWindow: V(WINX[1], WYC, CABW), cabWindowL: V(WINX[1], WYC, -CABW), cabWindowF: V(WINX[0], WYC, CABW), cabWindowFL: V(WINX[0], WYC, -CABW),
    stackTop: V(XS, AY + 2.15, 0), headlight: V(HX + .46, HY, 0), bellTop: V(XB, YP + .08, 0), steamDomeTop: V(XT, AY + 1.854, 0), whistleTop: V(XW, AY + BR + .65, 0), numberPlate: V(XD + .035, AY, 0),
    drivers: DRV.map(x => V(x, 0, ZW)) };
  const dims = { front: 6.78, cabFront: CABF, cabRear: CABR, tender: [T0 - TA, T0 + TA], rear: T0 - TA - .51, width: 2 * (RH + .023), stackTop: AY + 2.15, roofTop: RFY + ROUT + .028, boilerAxis: AY, boilerDia: 2 * BR, smokeboxDia: 2 * SR,
    drivers: DRV, driverDia: 2 * RD, pilotAxles: PIL, tenderAxles: TAX, gauge: 1.435,
    tenderTank: { x0: T0 - TA + .04, x1: T0 + TA - .04, y0: 1.28, y1: DECK - .04, z0: -(TB - .04), z1: TB - .04 }, coal: { x0: cx0, x1: cx1, y0: DECK, y1: coalTop, z0: -cz, z1: cz } };
  if (o.parent) o.parent.add(group);
  return { group, anchors, set, dims, headlightLens: lens };
}

// demo: the engine on a straight demo track; root offset O as in the original model sheet (rail head .30 above the floor)
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js');
  const O = [2.25, .30, 0], root = new THREE.Group(), R = await build(ctx, { parent: root });
  TR.track(ctx, { x0: -14.5, x1: 9.5, y: 0, parent: root }); root.position.set(...O); ctx.scene.add(root); root.updateMatrixWorld(true);
  const at = (p, i) => p.map((v, k) => v + O[k]), az = -32 * PI / 180, el = 22 * PI / 180, d = 42, t0 = [-1.6, 1.9, 0];
  // &st=studio (the before/after board): no other light state is baked, because baking a sky after the studio replaces the studio's environment light (showcase.js)
  const studio = ctx.Q.get('st') === 'studio', cam = (pos, look, fov, state) => ({ pos: at(pos), look: at(look), fov, ...(state && !studio ? { state } : {}) });
  const views = [
    cam([t0[0] + d * Math.cos(el) * Math.cos(az), t0[1] + d * Math.sin(el), t0[2] + d * Math.cos(el) * Math.sin(az)], t0, 30),
    cam([-2.25, 2.6, 66], [-2.25, 2.0, 0], 30), cam([10.5, 3.9, 4.2], [4.3, 2.75, 0], 30), cam([8.2, 1.5, 5.2], [1.6, .85, .95], 34), cam([-10, 6.2, 12], [-4.4, 2.5, .6], 36),
    cam([13.5, 1.1, 7.5], [1.2, 2.3, 0], 34, 'hillgold'), cam([16, 4.5, -11], [0, 2.2, 0], 36, 'moon') ];
  return showcase(ctx, R.group, { front: 'x', groundY: 0, fit: .88, views, ...(studio ? { strip: ['studio', 'studio', 'studio'] } : {}) });
}
