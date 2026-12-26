// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/loco.js: hero steam locomotive: a detailed American 4-4-0 with tender, modelled entirely in code (no imported meshes).
// Realistic proportions, PBR materials from kit/mat.js, bevels and stepped mouldings that catch rim light, no outlines.
// Units: metres. Local frame: +X forward, +Y up, y = 0 = top of the rail (wheels touch y = 0), track centre z = 0, x = 0 under the middle of the boiler.
// Usage: const L = await build(ctx, { parent, glassAll, seeThrough, wheel, lid }) → { group, anchors, set, dims, headlightLens }.
//   L.set({ wheel, lid }) animates wheels, rods, valve gear and the sand-dome lid; L.anchors holds local attachment points. Full API notes sit above build().
// The exported demo(ctx) needs a studio helper (../world/studio.js) that is not part of this kit.
import * as M from '../kit/mat.js';
const { THREE, G } = M;
const PI = Math.PI, BLUE = '#12688c', RED = '#b8242a', SAND = '#dcc08a';
const AY = 2.25, BR = .775, SR = .81;               // boiler axis height, boiler radius, smokebox radius
const XS = 3.25, XB = 2.3, XD = 1.35, XT = -.8;     // x positions of the stack, bell, sand dome and steam dome
const CABF = -1.25, CABR = -3.6, CABW = 1.35, FLOOR = 1.70, RCY = -.366, RIN = 4.236, ROUT = 4.316;   // cab: front x, rear x, half width, floor y; roof arc centre y and inner/outer radii (roof 8 cm thick, crown y = 3.95)
const EAVE = RCY + Math.sqrt(RIN * RIN - CABW * CABW);
const DRV = [.15, -2.30], RD = .8, PIL = [4.05, 2.15], RP = .38, RT = .42, ZW = .76, CR = .3, LM = 1.95, PHI0 = -1.9;   // driver axle x, driver radius, pilot axle x, pilot wheel radius, tender wheel radius, wheel offset from the centre line (z), crank radius, main rod length, rest crank angle (rad)
const RE = .13, LE = 1.45, OX = 1.6, OY = 1.0, RHO = .26, RU = .22, ZV = 1.10;   // valve gear: eccentric radius, eccentric rod length, rocker pivot (x, y), rocker arm lengths (lower, upper), plane (z)
const T0 = -6.65, TA = 2.6, TB = 1.3;               // tender tank: centre x, half length, half width
const WINX = [-2.08, -2.78];                        // side window centres (x)

// ── Geometry helpers ──
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);   // smooth profile; list the points walking UP the outside (counter-clockwise in (r, y))
const latheH = (pts, seg = 48) => G.merge(pts.slice(1).map((p, i) => lathe([pts[i], p], seg)));                                // hard edges between profile segments
const toX = g => g.rotateZ(-PI / 2);   // rotates the Y axis onto +X
const toZ = g => g.rotateX(PI / 2);    // rotates the Y axis onto +Z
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
// Rounded-rectangle plan (centre x cx, half length a, half width b, corner radius rc) swept through profile sections [[offset, y], …]. Each section has its own vertices, giving a hard edge between sections.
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
// Wheel around the Z axis, outer face toward +Z, flange on the -Z side. ret = return crank with the eccentric pin (front drivers).
function wheelGeo(R, w, t, rimIn, hubR, { n = 0, sw = .05, crank = 0, pin = 0, plate = false, ret = false } = {}) {
  const tyre = toZ(latheH([[R - t, -w / 2], [R + .03, -w / 2], [R + .03, -w / 2 + .022], [R + .004, -w / 2 + .04], [R, w / 2 - .012], [R - .012, w / 2], [R - t, w / 2]], 72));
  const centre = [toZ(latheH([[rimIn, -.045], [R - t, -.045], [R - t, .045], [rimIn + .012, .045], [rimIn, .033], [rimIn, -.045]], 72)), toZ(latheH([[0, -.07], [hubR, -.07], [hubR, .06], [hubR - .02, .082], [0, .082]], 36))];
  const steel = [tyre, toZ(cyl(hubR * .42, .03, 20)).translate(0, 0, .095)];
  if (plate) centre.push(toZ(latheH([[hubR - .01, -.018], [rimIn + .01, -.018], [rimIn + .01, .018], [hubR - .01, .018]], 48)));
  if (crank) { centre.push(toZ(cyl(.105, .12, 28)).translate(crank, 0, .03), G.rbox(crank, .2, .11, .02).translate(crank / 2, 0, .03));
    const s = new THREE.Shape(); s.absarc(0, 0, rimIn + .005, PI - .62, PI + .62, false); s.absarc(0, 0, .44, PI + .62, PI - .62, true); s.closePath();   // counterweight opposite the crank pin
    centre.push(ext(s, .08).translate(0, 0, -.04));
    steel.push(toZ(cyl(.042, pin, 20)).translate(crank, 0, .08 + pin / 2), toZ(cyl(.062, .022, 6)).translate(crank, 0, .08 + pin + .008));
    if (ret) steel.push(beam([crank, 0, .08 + pin - .02], [0, RE, .08 + pin - .02], .06, .028, .008), toZ(cyl(.03, .08, 14)).translate(0, RE, .08 + pin + .01)); }
  return { centre: G.merge(centre), steel: G.merge(steel), spoke: n ? G.rbox(rimIn - hubR + .03, sw, .045, .012) : null, n, sr: (rimIn + hubR) / 2 };
}

// build(ctx, o = {}) options:
//   parent  = THREE.Object3D to add the group to; if omitted, the caller adds the group (nothing is visible until it does: pass { parent: ctx.scene } for the plain case; props/old_loco.js adds itself).
//   glassAll = true also glazes the +Z rear side window (the driver side rear window, unglazed by default); seeThrough = true drops the dark backing behind the window panes.
//   wheel, lid = initial values for set().
// Returns { group, anchors, set, dims, headlightLens }.
//   L.set({ wheel, lid }): wheel = driver rotation in radians (+ = rolling forward; wheel = distance / 0.8, the driver radius). Pilot and tender wheels turn by the radius ratio;
//     coupling rods, main rods, crossheads and the valve gear follow. lid = 0…1.5 (clamped) swings the rounded cap of the sand dome back on its rear hinge (group 'sandLid'):
//     1 = upright, 1.5 = lying back (2.65 rad), with sand visible inside. Only the passed fields change.
//   anchors (local Vector3): domeTop (centre of the lid seat), stand (boiler top behind the sand dome, clear of the open lid), standBoard (running board, +Z side),
//     cabWindow (rear +Z side window, unglazed), cabWindowF (front +Z side window), stackTop, headlight, nozzles[4] = [+Z front, +Z rear, -Z front, -Z rear] (sand-pipe tips).
//   dims: front, cabRear, tender [x0, x1], rear, width, stackTop, roofTop, boilerAxis, boilerDia, smokeboxDia, drivers, driverDia, pilotAxles, tenderAxles, gauge (all m).
//   Named meshes: 'headlightLens' (glass), 'headlightReflector' (warm-grey dish behind it); the static geometry is merged into one mesh per material, named 'loco_<material>'.
export async function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'loco';
  const MAT = { blue: M.paint(BLUE), red: M.paint(RED), black: M.paint('#17181c', { rough: .45, coat: .35 }), brass: M.brass(), steel: M.steel(), copper: M.copper(),
    sand: M.matte(SAND, .6), dark: M.matte('#14161a', .9), refl: M.matte('#d8d0c0', .4), fill: M.sandMat(), coal: M.coal(), glass: M.glass(ctx) };
  const parts = {};
  const add = (k, ...gs) => { (parts[k] ||= []).push(...gs); };
  const SS = [1, -1];

  // ── BOILER, SMOKEBOX, STACK ──
  add('blue', toX(cyl(BR, 3.88, 80, true)).translate(.66, AY, 0));                                                    // jacket x = -1.28 … 2.60
  for (const x of [2.55, 2.0, .72, -.28]) add('brass', toX(latheH([[BR + .001, -.03], [BR + .01, -.025], [BR + .01, .025], [BR + .001, .03]], 80)).translate(x, AY, 0));   // bands 5 cm wide, 1 cm proud
  add('black', toX(latheH([[0, 2.58], [SR, 2.58], [SR, 3.88], [SR + .028, 3.88], [SR + .028, 3.955], [SR + .014, 3.97], [.74, 3.97], [.74, 3.99]], 80)).translate(0, AY, 0));
  add('black', toX(lathe([[.74, 3.99], [.725, 4.01], [.64, 4.04], [.42, 4.07], [.18, 4.085], [0, 4.088]], 80)).translate(0, AY, 0));   // domed door fills the smokebox front
  add('brass', new THREE.TorusGeometry(.17, .022, 10, 48).rotateY(PI / 2).translate(4.08, AY, 0), new THREE.SphereGeometry(.04, 16, 10).translate(4.09, AY, 0));
  for (const dy of [.3, -.3]) add('black', beam([4.0, AY + dy, -.72], [4.072, AY + dy, -.2], .06, .018, .006), cyl(.026, .12, 10).translate(3.995, AY + dy, -.745));
  add('black', rod([4.05, AY - .12, .5], [4.05, AY + .12, .5], .016));                                                 // door handle
  const rv = [];
  for (let i = 0; i < 36; i++) { const a = i / 36 * 2 * PI; rv.push([3.972, AY + .782 * Math.cos(a), .782 * Math.sin(a)]); }
  for (const x of [2.66, 3.8]) for (let i = 0; i < 48; i++) { const a = (i + .5) / 48 * 2 * PI; rv.push([x, AY + SR * Math.cos(a), SR * Math.sin(a)]); }
  group.add(rivets(rv, MAT.black, .018));
  add('black', lathe([[.37, .60], [.37, .82], [.355, .86], [.30, .90], [.25, .95], [.23, 1.02], [.275, 1.92]], 48).translate(XS, AY, 0));   // stack: 46 cm at the base, flaring
  add('black', latheH([[.275, 1.92], [.29, 1.95], [.305, 1.98], [.305, 2.07], [.29, 2.10], [.25, 2.10], [.25, 1.5], [0, 1.5]], 48).translate(XS, AY, 0));   // top lip 58–61 cm, top y = 4.35

  // ── HEADLIGHT (brass box on a bracket, glass lens over a warm-grey reflector) ──
  const HX = 3.95, HY = 3.59;
  add('black', G.rbox(.36, .2, .5, .02).translate(3.9, 3.12, 0), G.rbox(.7, .04, .7, .012).translate(HX, 3.22, 0));
  for (const s of SS) add('black', rod([4.27, 3.2, s * .3], [3.95, 3.04, s * .3], .018));
  add('brass', G.rbox(.6, .7, .62, .03).translate(HX, HY, 0), flat(new THREE.CylinderGeometry(.13, .48, .14, 4).rotateY(PI / 4)).translate(HX, 4.01, 0), cyl(.085, .12, 20).translate(HX, 4.14, 0), cyl(.125, .03, 20).translate(HX, 4.215, 0),
    toX(cyl(.245, .06, 40, true)).translate(4.28, HY, 0), new THREE.TorusGeometry(.225, .035, 12, 48).rotateY(PI / 2).translate(4.31, HY, 0));
  for (const s of SS) { add('brass', new THREE.TorusGeometry(.11, .02, 10, 32).translate(HX, HY, s * .312)); add('dark', toZ(cyl(.1, .01, 24)).translate(HX, HY, s * .312)); }
  const refl = G.mesh(toX(lathe([[.215, 0], [.15, -.03], [.06, -.05], [0, -.055]], 40)).translate(4.305, HY, 0), MAT.refl); refl.name = 'headlightReflector'; group.add(refl);
  const lens = G.mesh(toX(lathe([[.212, 0], [.17, .018], [.09, .034], [0, .04]], 40)).translate(4.312, HY, 0), MAT.glass); lens.name = 'headlightLens'; group.add(lens);

  // ── BELL (brass, on a yoke) ──
  const YP = AY + BR + .6, KB = 1.4;
  add('brass', G.tube([[XB, YP + .02, -.3], [XB, AY + .80, -.3], [XB, AY + BR + .03, -.13], [XB, AY + BR + .03, .13], [XB, AY + .80, .3], [XB, YP + .02, .3]], .024, 10),
    rod([XB, YP, -.32], [XB, YP, .32], .017), cyl(.09, .06, 20).translate(XB, AY + BR + .015, 0), new THREE.SphereGeometry(.04, 14, 10).translate(XB, YP + .035, 0),
    new THREE.SphereGeometry(.034, 12, 8).translate(XB, YP + .02, -.3), new THREE.SphereGeometry(.034, 12, 8).translate(XB, YP + .02, .3),
    lathe([[.165, -.33], [.15, -.30], [.115, -.22], [.095, -.14], [.085, -.07], [.06, -.03], [.02, -.012], [0, -.01]].map(([r, y]) => [r * KB, y * KB]), 36).translate(XB, YP, 0));

  // ── SAND DOME (matte sand-yellow bell shape, brass rings, rounded cap = lid hinged at the rear, sand inside) ──
  add('sand', latheH([[.5, .52], [.5, .74]], 64).translate(XD, AY, 0), lathe([[.48, .865], [.445, .88], [.425, .92], [.42, .98], [.42, 1.33]], 64).translate(XD, AY, 0),
    latheH([[.42, 1.345], [.36, 1.345], [.36, 1.25]], 64).translate(XD, AY, 0));
  add('brass', latheH([[.506, .74], [.506, .85], [.48, .865]], 64).translate(XD, AY, 0), new THREE.TorusGeometry(.42, .028, 12, 64).rotateX(PI / 2).translate(XD, AY + 1.347, 0),
    G.rbox(.07, .06, .14, .01).translate(XD - .45, AY + 1.35, 0), toZ(cyl(.022, .16, 12)).translate(XD - .46, AY + 1.385, 0));
  add('fill', lathe([[.361, 1.285], [.22, 1.31], [0, 1.325]], 48).translate(XD, AY, 0));
  const lidG = new THREE.Group(); lidG.name = 'sandLid'; lidG.position.set(XD - .46, AY + 1.385, 0);   // pivot = hinge at the rear of the seat
  lidG.add(G.mesh(lathe([[.438, .05], [.415, .135], [.365, .21], [.285, .27], [.185, .31], [.085, .332], [.05, .337]], 64).translate(.46, -.01, 0), MAT.sand),
    G.mesh(latheH([[0, .03], [.36, .03], [.36, 0], [.435, 0]], 64).translate(.46, -.01, 0), MAT.black),   // underside: dark painted metal, slightly recessed
    G.mesh(G.merge([latheH([[.435, 0], [.446, .012], [.446, .04], [.438, .05]], 64).translate(.46, -.01, 0), lathe([[.05, .337], [.056, .365], [.036, .385], [.046, .415], [.03, .45], [0, .465]], 20).translate(.46, -.01, 0), G.rbox(.1, .02, .12, .005).translate(.03, 0, 0)]), MAT.brass));   // brass rim, finial, hinge tab
  group.add(lidG);

  // ── STEAM DOME (blue, brass cap), WHISTLE ──
  add('blue', latheH([[.41, .56], [.41, .74]], 56).translate(XT, AY, 0), lathe([[.395, .865], [.365, .88], [.352, .92], [.35, .98], [.35, 1.22], [.345, 1.27], [.32, 1.33], [.27, 1.385]], 56).translate(XT, AY, 0));
  add('brass', latheH([[.416, .74], [.416, .85], [.395, .865]], 56).translate(XT, AY, 0),
    lathe([[.273, 1.37], [.277, 1.40], [.21, 1.44], [.12, 1.468], [.05, 1.475], [.05, 1.51], [.065, 1.54], [.045, 1.58], [0, 1.6]], 48).translate(XT, AY, 0));
  add('brass', rod([XT, AY + .5, .56], [XT, AY + .86, .56], .018), lathe([[.02, -.01], [.05, .01], [.05, .05], [.022, .055], [.022, .075], [.045, .08], [.045, .2], [.028, .235], [0, .24]], 20).translate(XT, AY + .85, .56));

  // ── HANDRAILS, RUNNING BOARDS (stepped edge), REACH RODS ──
  for (const s of SS) {
    add('brass', rod([-1.25, 2.6, s * .88], [3.82, 2.6, s * .88], .018), new THREE.SphereGeometry(.03, 12, 8).translate(3.82, 2.6, s * .88));
    for (const x of [3.6, 2.75, 1.95, .25, -.75]) add('brass', rod([x, AY + .281, s * .706], [x, 2.6, s * .88], .014, 8), new THREE.SphereGeometry(.032, 12, 8).translate(x, 2.6, s * .88));
    add('black', G.rbox(3.87, .05, .64, .012).translate(.665, 1.75, s * .91), G.rbox(3.87, .025, .045, .008).translate(.665, 1.63, s * 1.225));
    add('blue', G.rbox(3.87, .11, .03, .01).translate(.665, 1.685, s * 1.225));
    add('brass', G.rbox(3.87, .025, .035, .01).translate(.665, 1.772, s * 1.238));
    add('steel', beam([-1.27, 1.9, s * 1.14], [1.5, 1.9, s * 1.14], .05, .02, .006), beam([1.5, 1.9, s * 1.14], [1.58, 1.79, s * 1.14], .045, .02, .006));   // reach rod from the cab
    add('black', G.rbox(.06, .14, .06, .01).translate(.2, 1.84, s * 1.14), G.rbox(.08, .05, .08, .01).translate(1.58, 1.795, s * 1.14));
  }

  // ── FRAME, SADDLE, FIREBOX, PILOT DECK ──
  for (const s of SS) {
    add('black', G.rbox(6.3, .12, .07, .012).translate(-.4, 1.1, s * .56), G.rbox(6.3, .03, .11, .008).translate(-.4, 1.17, s * .56), G.rbox(3.2, .06, .06, .01).translate(-1.07, .5, s * .56));
    for (const x of DRV) add('black', G.rbox(.07, .62, .07, .01).translate(x - .21, .8, s * .56), G.rbox(.07, .62, .07, .01).translate(x + .21, .8, s * .56), G.rbox(.3, .26, .1, .02).translate(x, .8, s * .56),
      G.rbox(.8, .03, .06, .008).translate(x, 1.215, s * .56), G.rbox(.6, .03, .06, .008).translate(x, 1.245, s * .56), G.rbox(.4, .03, .06, .008).translate(x, 1.275, s * .56));
    add('black', rod([3.9, AY + .42, s * .66], [4.68, 1.3, s * 1.0], .02), G.rbox(.06, .55, .62, .01).translate(1.66, .95, s * .84), G.rbox(2.2, .09, .08, .01).translate(3.1, .44, s * .55), toZ(cyl(.025, .1, 12)).translate(OX, OY, s * 1.1));
  }
  add('black', G.rbox(1.35, 1.2, .98, .03).translate(-1.25, 1.1, 0), G.rbox(.76, 1.1, 1.36, .03).translate(3.1, 1.05, 0));
  add('black', G.rbox(6.16, 1.3, 1.0, .03).translate(-.34, .85, 0), G.rbox(2.76, .66, 1.16, .03).translate(3.1, .47, 0), G.rbox(1.14, .52, 1.2, .03).translate(4.03, .96, 0));   // dark mass between the frames, inside the pilot truck and under the pilot deck: no daylight shows through the spokes
  add('black', G.rbox(1.14, .05, 2.0, .012).translate(4.05, 1.24, 0), G.rbox(.3, .28, 1.2, .02).translate(3.1, .5, 0), G.rbox(.16, .3, 2.3, .02).translate(-3.5, 1.12, 0), G.rbox(1.0, .08, .16, .01).translate(-3.9, 1.0, 0));

  // ── CYLINDERS (62 cm, brass end caps), STEAM CHESTS (brass cap), GUIDES ──
  for (const s of SS) { const z = s * .98;
    add('blue', toX(cyl(.31, .9, 48)).translate(3.1, RD, z), G.rbox(.7, .22, .46, .02).translate(3.1, 1.22, z));
    add('brass', toX(latheH([[0, 3.54], [.33, 3.54], [.33, 3.58], [.31, 3.605]], 48)).translate(0, RD, z), toX(lathe([[.31, 3.605], [.24, 3.63], [.11, 3.65], [0, 3.655]], 48)).translate(0, RD, z),
      toX(latheH([[.06, 2.62], [.33, 2.62], [.33, 2.66]], 48)).translate(0, RD, z), toX(cyl(.06, .08, 16)).translate(2.58, RD, z),
      G.rbox(.74, .05, .5, .015).translate(3.1, 1.355, z), cyl(.04, .07, 14).translate(3.1, 1.41, z));
    for (const x of [2.85, 3.35]) add('brass', toX(latheH([[.311, -.02], [.318, -.014], [.318, .014], [.311, .02]], 48)).translate(x, RD, z));
    add('steel', G.rbox(.96, .05, .08, .008).translate(2.14, RD + .14, z), G.rbox(.96, .05, .08, .008).translate(2.14, RD - .14, z));
  }

  // ── COWCATCHER (solid red beam, 14 slats, tip x = 5.9) ──
  add('red', G.rbox(.24, .28, 2.5, .025).translate(4.72, 1.14, 0), G.rbox(.08, .1, 2.2, .015).translate(4.86, 1.03, 0), beam([4.96, .14, -1.2], [4.96, .14, 1.2], .09, .09), G.rbox(.1, .26, .1, .015).translate(5.88, .24, 0));
  for (const s of SS) add('red', beam([5.92, .14, 0], [4.96, .14, s * 1.2], .1, .09));
  const slats = [];
  for (let i = 0; i < 14; i++) { const z = (i - 6.5) * .165, a = V(4.86, 1.03, z * .96), b = V(5.9 - .94 * Math.abs(z) / 1.2, .15, z), y = b.clone().sub(a), L = y.length(); y.normalize();
    const x = y.clone().cross(V(0, 0, 1)).normalize(), zz = x.clone().cross(y); slats.push(new THREE.Matrix4().makeBasis(x, y.multiplyScalar(L), zz).setPosition(a.add(b).multiplyScalar(.5))); }
  group.add(inst(G.rbox(.055, 1, .085, .012), MAT.red, slats));

  // ── SAND PIPES (copper, r = 2.6 cm, 2 per side, two brass clamps each) ──
  const PF = [[XD + .1, AY + .72, .43], [XD + .09, AY + .62, .52], [XD + .05, AY + .464, .663], [XD - .01, AY + .277, .76], [1.26, AY + .07, .806], [1.19, AY - .14, .797], [1.14, AY - .33, .775], [1.11, 1.76, .76],
    [1.10, 1.4, .76], [1.10, 1.0, .76], [1.10, .62, .76], [1.05, .37, .76], [.90, .19, .76], [.70, .105, .76]];
  const PR = [[XD - .1, AY + .72, .43], [XD - .12, AY + .62, .52], [XD - .17, AY + .464, .663], [XD - .25, AY + .277, .76], [XD - .37, AY + .07, .806], [XD - .52, AY - .12, .80], [XD - .72, AY - .27, .775], [.3, AY - .33, .75],
    [-.3, AY - .33, .745], [-.9, AY - .33, .75], [-1.07, AY - .37, .755], [-1.12, 1.76, .76], [-1.12, 1.35, .76], [-1.12, .95, .76], [-1.14, .62, .76], [-1.24, .39, .76], [-1.47, .21, .76], [-1.74, .105, .76]];
  const pipe = (pts, s) => { const P = pts.map(p => V(p[0], p[1], p[2] * s)), c = new THREE.CatmullRomCurve3(P, false, 'catmullrom', .5); add('copper', new THREE.TubeGeometry(c, P.length * 10, .026, 10, false));
    for (const u of [.2, .62]) { const p = c.getPointAt(u), t = c.getTangentAt(u); add('brass', rod(p.clone().addScaledVector(t, -.028).toArray(), p.clone().addScaledVector(t, .028).toArray(), .037, 12)); }
    const a = P[P.length - 2], b = P[P.length - 1], d = b.clone().sub(a).normalize(), tip = b.clone().addScaledVector(d, .07);
    add('copper', rod(b.clone().addScaledVector(d, -.03).toArray(), tip.toArray(), .036, 12)); return tip; };
  const nozzles = []; for (const s of SS) nozzles.push(pipe(PF, s), pipe(PR, s));

  // ── CAB (walls with liner, corner posts, belt rail, panel mouldings, window trim, thick roof with end ribs) ──
  const side = new THREE.Shape(); side.moveTo(CABR, FLOOR - .02); side.lineTo(CABF, FLOOR - .02); side.lineTo(CABF, EAVE); side.lineTo(CABR, EAVE); side.closePath();
  for (const xc of WINX) side.holes.push(arch(new THREE.Path(), xc, 2.5, 3.04, .5));
  const a1 = Math.atan2(EAVE - RCY, CABW), fw = new THREE.Shape();
  fw.moveTo(-CABW, FLOOR - .02); fw.lineTo(-.62, FLOOR - .02); fw.lineTo(-.62, 1.42); fw.lineTo(.62, 1.42); fw.lineTo(.62, FLOOR - .02); fw.lineTo(CABW, FLOOR - .02); fw.absarc(0, RCY, RIN, a1, PI - a1, false); fw.lineTo(-CABW, FLOOR - .02);
  // the centre tab keeps the boiler hole inside the outline (hidden behind the firebox); absarc already draws the line up to the eave
  fw.holes.push(new THREE.Path().absarc(0, AY, BR + .004, 0, 2 * PI, false), arch(new THREE.Path(), .99, 2.62, 3.02, .38), arch(new THREE.Path(), -.99, 2.62, 3.02, .38));
  const hd = new THREE.Shape(); hd.moveTo(-CABW, 3.3); hd.lineTo(CABW, 3.3); hd.absarc(0, RCY, RIN, a1, PI - a1, false); hd.lineTo(-CABW, 3.3);   // header board over the rear opening
  const MID = (EAVE + FLOOR) / 2, HT = EAVE - FLOOR + .02;
  for (const s of SS) {
    add('blue', ext(side, .03, .006).translate(0, 0, s > 0 ? CABW - .036 : -CABW + .006));
    add('dark', ext(side, .025).translate(0, 0, s > 0 ? CABW - .068 : -CABW + .043));
    add('blue', G.rbox(2.35, .09, .1, .02).translate(-2.425, 2.375, s * (CABW + .012)), G.rbox(2.35, .1, .1, .02).translate(-2.425, EAVE - .06, s * (CABW + .012)), G.rbox(2.35, .04, .14, .012).translate(-2.425, EAVE - .015, s * (CABW + .012)),
      G.rbox(2.41, .12, .08, .02).translate(-2.425, FLOOR + .04, s * (CABW + .012)), G.rbox(.08, .53, .1, .015).translate(-2.425, 2.065, s * (CABW + .005)));   // belt rail, two-step cornice, base moulding, mid stile (5–8 cm relief)
    for (const x of [CABF - .02, CABR + .02]) add('blue', G.rbox(.12, HT, .12, .02).translate(x, MID, s * (CABW - .02)));   // corner posts
    for (const xc of [-1.86, -2.99]) { const f = rect(new THREE.Shape(), xc, 2.065, .9, .46); f.holes.push(rect(new THREE.Path(), xc, 2.065, .78, .34));
      add('blue', ext(f, .038, .006).translate(0, 0, s > 0 ? CABW - .002 : -CABW - .036), ext(rect(new THREE.Shape(), xc, 2.065, .66, .22), .012, .01).translate(0, 0, s > 0 ? CABW + .002 : -CABW - .014)); }   // raised-and-fielded panels
    for (const xc of WINX) { const f = arch(new THREE.Shape(), xc, 2.43, 3.04, .64); f.holes.push(arch(new THREE.Path(), xc, 2.5, 3.04, .5));
      const hood = new THREE.Shape(); hood.moveTo(xc + .37, 3.04); hood.absarc(xc, 3.04, .37, 0, PI, false); hood.absarc(xc, 3.04, .32, PI, 0, true); hood.lineTo(xc + .37, 3.04);
      add('blue', ext(f, .044, .006).translate(0, 0, s > 0 ? CABW - .002 : -CABW - .042), ext(hood, .062, .006).translate(0, 0, s > 0 ? CABW - .002 : -CABW - .06), G.rbox(.74, .05, .12, .012).translate(xc, 2.44, s * (CABW + .03))); }   // window trim 5 cm proud, drip hood, deep sill
    add('brass', G.rbox(2.41, .022, .03, .008).translate(-2.425, FLOOR + .108, s * (CABW + .036)), rod([CABR - .07, 1.9, s * (CABW - .03)], [CABR - .07, 3.3, s * (CABW - .03)], .02),
      rod([CABR - .07, 1.98, s * (CABW - .03)], [CABR + .02, 1.98, s * (CABW - .03)], .014, 8), rod([CABR - .07, 3.22, s * (CABW - .03)], [CABR + .02, 3.22, s * (CABW - .03)], .014, 8),
      new THREE.SphereGeometry(.028, 12, 8).translate(CABR - .07, 1.9, s * (CABW - .03)), new THREE.SphereGeometry(.028, 12, 8).translate(CABR - .07, 3.3, s * (CABW - .03)));
    add('black', G.rbox(.36, .03, .28, .008).translate(-3.3, 1.28, s * 1.2), G.rbox(.36, .03, .28, .008).translate(-3.3, .84, s * 1.2), G.rbox(.03, .88, .03, .006).translate(-3.47, 1.25, s * 1.2), G.rbox(.03, .88, .03, .006).translate(-3.13, 1.25, s * 1.2));
    add('glass', G.rbox(.008, .64, .42, .002).translate(CABF - .042, 2.92, s * .99));
    for (const xc of WINX) if (o.glassAll || !(s > 0 && xc === WINX[1])) { add('glass', G.rbox(.56, .86, .008, .002).translate(xc, 2.9, s * (CABW - .042))); if (!o.seeThrough) add('dark', G.rbox(.56, .86, .01, .002).translate(xc, 2.9, s * (CABW - .075))); }
    if (!o.seeThrough) add('dark', G.rbox(.01, .64, .42, .002).translate(CABF - .074, 2.92, s * .99));
    { const f = arch(new THREE.Shape(), s * .99, 2.57, 3.02, .48); f.holes.push(arch(new THREE.Path(), s * .99, 2.62, 3.02, .38)); add('blue', ext(f, .03, .004).rotateY(PI / 2).translate(CABF - .002, 0, 0)); }   // front window trim
    add('blue', G.rbox(3.05, .12, .045, .014).translate(-2.475, 3.59, s * 1.556));   // eave fascia
  }
  add('blue', ext(fw, .03, .006).rotateY(PI / 2).translate(CABF - .036, 0, 0), ext(hd, .03, .006).rotateY(PI / 2).translate(CABR + .006, 0, 0));
  add('dark', ext(fw, .025).rotateY(PI / 2).translate(CABF - .067, 0, 0), G.rbox(2.4, .04, 2.6, .01).translate(-2.43, FLOOR, 0), G.rbox(1.2, .5, 1.3, .02).translate(-1.9, 1.94, 0));
  add('black', toX(cyl(.75, 1.2, 48)).translate(-1.9, AY, 0));
  const b1 = Math.acos(1.57 / ROUT), b2 = Math.acos(1.57 / RIN), rf = new THREE.Shape(); rf.absarc(0, RCY, ROUT, b1, PI - b1, false); rf.absarc(0, RCY, RIN, PI - b2, b2, true); rf.closePath();
  add('blue', ext(rf, 3.03, .01).rotateY(PI / 2).translate(-3.99, 0, 0));                                             // roof x = -4.0 … -0.95, 8 cm thick, 22 cm side overhang
  const c1 = Math.acos(1.585 / (ROUT + .015)), c2 = Math.acos(1.585 / (RIN - .035)), rb2 = new THREE.Shape(); rb2.absarc(0, RCY, ROUT + .015, c1, PI - c1, false); rb2.absarc(0, RCY, RIN - .035, PI - c2, c2, true); rb2.closePath();
  for (const x of [-4.01, -1.0]) add('blue', ext(rb2, .05, .008).rotateY(PI / 2).translate(x, 0, 0));                  // end ribs make the roof edge read thick
  const d1 = Math.acos(1.56 / (ROUT + .022)), d2 = Math.acos(1.56 / (ROUT - .01)), bt = new THREE.Shape(); bt.absarc(0, RCY, ROUT + .022, d1, PI - d1, false); bt.absarc(0, RCY, ROUT - .01, PI - d2, d2, true); bt.closePath();
  for (const x of [-1.6, -2.2, -2.8, -3.4]) add('blue', ext(bt, .05, .006).rotateY(PI / 2).translate(x, 0, 0));   // roof battens catch the rim light

  // ── TENDER (flared collar, riveted panels, tool box, rear ladder, arch-bar trucks, dark wheel centres) ──
  add('blue', loft(T0, TA, TB, .14, [[[0, 1.24], [0, 2.34], [0, 2.36], [.012, 2.46], [.05, 2.56], [.11, 2.645], [.155, 2.69]], [[.155, 2.69], [.185, 2.705], [.195, 2.73], [.185, 2.755], [.155, 2.765], [.125, 2.755]], [[.125, 2.755], [.09, 2.70], [0, 2.56], [-.04, 2.46], [-.04, 2.3]]]),
    G.rbox(2 * TA - .1, .04, 2.5, .01).translate(T0, 2.42, 0), cyl(.26, .1, 28).translate(T0 - TA + 1.1, 2.49, 0), G.rbox(.05, .26, 2.46, .01).translate(T0 - TA + 1.72, 2.55, 0));
  add('brass', cyl(.2, .03, 28).translate(T0 - TA + 1.1, 2.555, 0), new THREE.SphereGeometry(.03, 12, 8).translate(T0 - TA + 1.1, 2.58, 0));
  add('black', G.rbox(.5, .32, 1.5, .02).translate(T0 - TA + .37, 2.60, 0));                                           // tool box
  for (const z of [-.45, .45]) add('brass', G.rbox(.52, .018, .05, .005).translate(T0 - TA + .37, 2.765, z), G.rbox(.02, .08, .06, .005).translate(T0 - TA + .625, 2.66, z));
  for (const s of SS) add('brass', G.rbox(2 * TA - .3, .025, .02, .006).translate(T0, 1.275, s * (TB + .005)));
  add('black', G.rbox(2 * TA + .3, .2, 2.4, .02).translate(T0 - .05, 1.135, 0), G.rbox(2 * TA + .34, .04, 2.46, .012).translate(T0 - .05, 1.225, 0), G.rbox(.14, .32, 2.5, .02).translate(T0 - TA - .18, 1.1, 0),
    G.rbox(.42, .17, .24, .03).translate(T0 - TA - .3, .92, 0), G.rbox(.56, .03, 1.7, .008).translate(-3.8, FLOOR + .005, 0));
  add('steel', cyl(.025, .26, 12).translate(T0 - TA - .42, .92, 0));
  { const lx = T0 - TA - .09;                                                                                           // rear ladder
    for (const z of [.42, .82]) add('black', rod([lx, 1.08, z], [lx, 2.84, z], .016, 8), rod([lx, 1.3, z], [T0 - TA, 1.3, z], .012, 6), rod([lx, 2.6, z], [T0 - TA, 2.6, z], .012, 6));
    for (const y of [1.3, 1.56, 1.82, 2.08, 2.34, 2.6]) add('black', rod([lx, y, .42], [lx, y, .82], .013, 8)); }
  const TRK = [T0 + 1.5, T0 - 1.5], TAX = [];
  for (const tx of TRK) { TAX.push(tx + .72, tx - .72); add('black', G.rbox(.32, .3, 1.9, .02).translate(tx, .62, 0), cyl(.15, .3, 20).translate(tx, .9, 0));
    for (const s of SS) { const z = s * .95;
      add('black', G.rbox(1.9, .06, .07, .01).translate(tx, .66, z), G.rbox(1.0, .05, .06, .01).translate(tx, .25, z), G.rbox(.2, .26, .12, .02).translate(tx + .72, RT, s * .94), G.rbox(.2, .26, .12, .02).translate(tx - .72, RT, s * .94),
        beam([tx - .9, .64, z], [tx - .46, .26, z], .05, .06), beam([tx + .9, .64, z], [tx + .46, .26, z], .05, .06), G.rbox(.07, .42, .07, .01).translate(tx - .3, .45, z), G.rbox(.07, .42, .07, .01).translate(tx + .3, .45, z),
        G.rbox(.36, .15, .11, .02).translate(tx, .585, s * .96), G.rbox(.5, .035, .13, .008).translate(tx, .295, s * .96));
      for (const dx of [-.11, 0, .11]) add('steel', cyl(.045, .2, 12).translate(tx + dx, .41, s * .96)); } }   // bolster on a spring pack between the column guides
  // coal: faceted mound plus instanced lumps
  const cx0 = T0 - TA + 1.75, cx1 = T0 + TA - .06, cz = TB - .06, NX = 30, NZ = 16;
  const hC = (x, z) => { const u = Math.min(1, Math.max(0, (x - cx0) / (cx1 - cx0))), v = Math.min(1, Math.abs(z / cz)); return 2.44 + .64 * Math.pow(Math.sin(PI * u), .55) * Math.pow(Math.cos(v * PI / 2), .6) * (.82 + .36 * M.fbm(x * 2.3 + 7, z * 2.3 + 3, 3)); };
  { const pos = [], idx = []; for (let i = 0; i <= NX; i++) for (let j = 0; j <= NZ; j++) { const x = cx0 + (cx1 - cx0) * i / NX, z = -cz + 2 * cz * j / NZ; pos.push(x, hC(x, z), z); }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) { const A = i * (NZ + 1) + j, B = A + 1, C = A + NZ + 1, D = C + 1; idx.push(A, B, C, C, B, D); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); add('coal', flat(g)); }
  { const R = M.rng(6262), lumps = [], q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 360; i++) { const x = cx0 + .1 + R() * (cx1 - cx0 - .2), z = (R() * 2 - 1) * (cz - .1), sx = .05 + R() * .07; e.set(R() * 6.283, R() * 6.283, R() * 6.283);
      lumps.push(new THREE.Matrix4().compose(V(x, hC(x, z) + .012, z), q.setFromEuler(e), V(sx, sx * (.6 + R() * .5), sx * (.7 + R() * .6)))); }
    group.add(inst(new THREE.IcosahedronGeometry(1, 0), MAT.coal, lumps)); }
  // painted rivets: tender panel lines (sides and rear), cab sill and belt
  const rb = [];
  for (const s of SS) { for (const y of [1.34, 2.3]) for (let x = T0 - TA + .2; x <= T0 + TA - .19; x += .125) rb.push([x, y, s * TB]);
    for (const dx of [-1.56, -.52, .52, 1.56]) for (let y = 1.46; y < 2.25; y += .1) rb.push([T0 + dx, y, s * TB], [T0 + dx + .06, y, s * TB]);
    for (let y = 1.46; y < 2.25; y += .1) rb.push([T0 - TA, y, s * .45]);
    for (let x = CABR + .1; x < CABF - .05; x += .125) rb.push([x, FLOOR + .04, s * (CABW + .052)], [x, 2.375, s * (CABW + .062)]); }
  for (const y of [1.34, 2.3]) for (let z = -1.1; z <= 1.101; z += .125) rb.push([T0 - TA, y, z]);
  group.add(rivets(rb, MAT.blue, .015));

  // ── static meshes: one merged mesh per material (named 'loco_<material>') ──
  for (const k in parts) { const m = G.mesh(G.merge(parts[k]), MAT[k]); m.name = 'loco_' + k; group.add(m); }

  // ── WHEELS (each axle is a group that rotates about Z) ──
  const WD = { n: 16, sw: .06, crank: CR }, wDF = wheelGeo(RD, .13, .075, .655, .16, { ...WD, pin: .25, ret: true }), wDR = wheelGeo(RD, .13, .075, .655, .16, { ...WD, pin: .12 });
  const wP = wheelGeo(RP, .11, .05, .285, .085, { n: 10, sw: .042 }), wT = wheelGeo(RT, .11, .05, .32, .09, { plate: true });
  const mkWheel = (wp, cm) => { const g = new THREE.Group(); g.add(G.mesh(wp.centre, cm), G.mesh(wp.steel, MAT.steel));
    if (wp.n) { const ms = []; for (let i = 0; i < wp.n; i++) ms.push(new THREE.Matrix4().makeRotationZ((i + .5) / wp.n * 2 * PI).multiply(new THREE.Matrix4().makeTranslation(wp.sr, 0, 0))); g.add(inst(wp.spoke, cm, ms)); }
    return g; };
  const axles = [];
  // on the driver axles the -Z wheel is turned by 90°, so the left crank leads the right one by 90°
  const mkAxle = (x, R, wp, cm, drv = false) => { const ax = new THREE.Group(); ax.position.set(x, R, 0); const a = mkWheel(wp, cm), b = mkWheel(wp, cm); a.position.z = ZW; b.position.z = -ZW; b.rotation.set(0, PI, drv ? PI / 2 : 0);
    ax.add(a, b, G.mesh(toZ(cyl(drv ? .085 : .055, 2 * ZW, 16)), MAT.black)); group.add(ax); axles.push({ ax, k: RD / R, drv }); };
  mkAxle(DRV[0], RD, wDF, MAT.blue, true); mkAxle(DRV[1], RD, wDR, MAT.blue, true); for (const x of PIL) mkAxle(x, RP, wP, MAT.blue); for (const x of TAX) mkAxle(x, RT, wT, MAT.black);

  // ── RODS, CROSSHEADS, VALVE GEAR (eccentric rod → rocker → valve rod) ──
  const WB = DRV[0] - DRV[1];
  const gC = G.merge([G.rbox(WB, .085, .038, .012).translate(WB / 2, 0, 0), toZ(cyl(.095, .05, 24)), toZ(cyl(.095, .05, 24)).translate(WB, 0, 0)]);
  const gM = G.merge([G.rbox(LM, .075, .038, .012).translate(LM / 2, 0, 0), toZ(cyl(.1, .05, 24)), toZ(cyl(.07, .05, 24)).translate(LM, 0, 0)]);
  const gX = G.merge([G.rbox(.2, .225, .1, .015), toX(cyl(.028, 1.0, 14)).translate(.6, 0, 0), toZ(cyl(.045, .12, 16))]);
  const gE = G.merge([G.rbox(LE, .05, .024, .008).translate(LE / 2, 0, 0), toZ(cyl(.048, .034, 16)), toZ(cyl(.042, .034, 16)).translate(LE, 0, 0)]);
  const gR = G.merge([G.rbox(.05, .5, .028, .01).translate(0, (RU - RHO) / 2, 0), toZ(cyl(.045, .05, 16)), toZ(cyl(.036, .04, 14)).translate(0, -RHO, 0), toZ(cyl(.036, .04, 14)).translate(0, RU, 0)]);
  const gV = G.merge([toX(cyl(.016, 1.25, 10)).translate(.625, 0, 0), G.rbox(.08, .05, .03, .008)]);
  const rods = SS.map(s => { const r = { s, cpl: G.mesh(gC, MAT.steel), main: G.mesh(gM, MAT.steel), xh: G.mesh(gX, MAT.steel), ecc: G.mesh(gE, MAT.steel), rock: G.mesh(gR, MAT.steel), vr: G.mesh(gV, MAT.steel) };
    r.rock.position.set(OX, OY, s * ZV); group.add(r.cpl, r.main, r.xh, r.ecc, r.rock, r.vr); return r; });

  // ── state ──
  const st = { wheel: 0, lid: 0 };
  function set(s = {}) {
    if (s.wheel !== undefined) st.wheel = s.wheel;
    if (s.lid !== undefined) st.lid = Math.min(1.5, Math.max(0, s.lid));
    const th = PHI0 - st.wheel;
    for (const a of axles) a.ax.rotation.z = a.drv ? th : -st.wheel * a.k;
    for (const r of rods) { const ph = th + (r.s < 0 ? PI / 2 : 0), px = CR * Math.cos(ph), py = CR * Math.sin(ph), run = Math.sqrt(LM * LM - py * py);
      r.cpl.position.set(DRV[1] + px, RD + py, r.s * .905); r.main.position.set(DRV[0] + px, RD + py, r.s * .975); r.main.rotation.z = Math.atan2(-py, run); r.xh.position.set(DRV[0] + px + run, RD, r.s * .98);
      // four-bar linkage: eccentric pin E (90° off the crank) → eccentric rod of length LE → lower end Q of the rocker (radius RHO about the pivot)
      const ps = ph + r.s * PI / 2, ex = DRV[0] + RE * Math.cos(ps), ey = RD + RE * Math.sin(ps), dx = OX - ex, dy = OY - ey, d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
      const a = (LE * LE - RHO * RHO + d * d) / (2 * d), h = Math.sqrt(Math.max(0, LE * LE - a * a)), qx = ex + a * ux + h * uy, qy = ey + a * uy - h * ux, be = Math.atan2(qx - OX, OY - qy);
      r.ecc.position.set(ex, ey, r.s * (ZV + .03)); r.ecc.rotation.z = Math.atan2(qy - ey, qx - ex); r.rock.rotation.z = be; r.vr.position.set(OX - RU * Math.sin(be), OY + RU * Math.cos(be), r.s * (ZV - .03)); }
    lidG.rotation.z = st.lid * 2.65 / 1.5;   // 1 = upright (1.77 rad), 1.5 = lying back behind the dome (2.65 rad)
  }
  set({ wheel: o.wheel ?? 0, lid: o.lid ?? 0 });

  const anchors = { domeTop: V(XD, AY + 1.375, 0), stand: V(-.2, AY + BR, .10), standBoard: V(.3, 1.775, .93), cabWindow: V(WINX[1], 2.9, CABW), cabWindowF: V(WINX[0], 2.9, CABW),
    stackTop: V(XS, AY + 2.10, 0), headlight: V(4.36, HY, 0), nozzles };
  const dims = { front: 5.95, cabRear: CABR, tender: [T0 - TA, T0 + TA], rear: T0 - TA - .51, width: 3.19, stackTop: AY + 2.10, roofTop: RCY + ROUT + .028, boilerAxis: AY, boilerDia: 2 * BR, smokeboxDia: 2 * SR,
    drivers: DRV, driverDia: 2 * RD, pilotAxles: PIL, tenderAxles: TAX, gauge: 1.435 };
  if (o.parent) o.parent.add(group);
  return { group, anchors, set, dims, headlightLens: lens };
}

// demo (?m=props/loco): the locomotive in a studio on a straight piece of track, lid open. t = 0 three-quarter front, 1 full side, 2 sand dome and pipes, 3 driving wheel and nozzle. Requires ../world/studio.js, which is not part of this kit.
export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 6 });
  const O = [1.9, .30, 0], root = new THREE.Group(), L = await build(ctx, { parent: root, lid: 1 });
  const x0 = -12.5, x1 = 8.5, len = x1 - x0, xc = (x0 + x1) / 2, rails = [];
  for (const s of [-1, 1]) rails.push(G.rbox(len, .045, .07, .012).translate(xc, -.0225, s * .7525), G.rbox(len, .09, .022, .004).translate(xc, -.085, s * .7525), G.rbox(len, .022, .13, .006).translate(xc, -.139, s * .7525));
  root.add(G.mesh(G.merge(rails), M.steel(.3)));
  const n = Math.floor(len / .55), ties = [];
  for (let i = 0; i < n; i++) ties.push(new THREE.Matrix4().makeTranslation(x0 + (i + .5) * len / n, -.225, 0));
  root.add(inst(G.rbox(.22, .15, 2.5, .015), M.matte('#33291f', .9), ties));
  root.position.set(...O); ctx.scene.add(root);
  const az = 42 * PI / 180, el = 19 * PI / 180, d = 43, t0 = [-.9, 1.7, 0];
  const cams = [[[t0[0] + d * Math.cos(el) * Math.cos(az), t0[1] + d * Math.sin(el), t0[2] + d * Math.cos(el) * Math.sin(az)], t0, 30],
    [[-1.9, 2.6, 57], [-1.9, 2.0, 0], 30], [[4.2, 6.0, 5.9], [1.25, 3.0, .5], 30], [[2.7, .45, 3.5], [.55, .7, .76], 34]];
  return { dur: 4, loco: L, update(t) { const c = cams[Math.min(3, Math.max(0, Math.floor(t + 1e-6)))];
    ctx.setCam(c[0].map((v, i) => v + O[i]), c[1].map((v, i) => v + O[i]), c[2]); ctx.setFocus(10, { max: 0 }); } };
}
