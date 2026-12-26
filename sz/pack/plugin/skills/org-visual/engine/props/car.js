// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/car.js: BOXCAR, an 1880s American wooden boxcar for freight trains and the depot set (sets/depot.js parks two on track 2). Look target: weathered red-brown boards, iron straps, wooden sills.
// Clean realistic 3D, real proportions, materials from kit/mat.js, every sheathing and roof board is its own piece with its own tone (vertex colours over the wood textures), no outlines, no lettering.
// Metres. Local frame: +X forward, +Y up, y = 0 = TOP OF THE RAIL (wheels touch y = 0), track centre z = 0, car centred on x = 0. The REAR end (−X) carries the ladder and the brake staff.
//   const C = await build(ctx, { parent, seed, wheel, door })   → { group, dims, anchors, set }
//       group is added to o.parent if given, otherwise the caller adds it (parent: null = never added). seed changes the board tones, so the cars of one train differ.
//   C.set({ wheel, door })   wheel = same value as loco.set (driver rotation in radians = distance / 0.8; the 0.84 m car wheels turn by the radius ratio)
//                            door = 0…1 slides the doors open (each to its own right seen from outside: +X on the +Z side, −X on the −Z side); [a, b] = +Z side, −Z side
//   dims: L (over coupler faces), bodyL, W (over the sheathing), H (top of the roofwalk), floorY, inner { x0, x1, y0, y1, z0, z1 } = clear box inside the lining (y1 = roof underside at the walls;
//         innerCrown = at the centre line), roofCrown, eaveW, top (brake wheel), truckX, axles, wheelDia, couplerY, door { w, y0, y1, travel }, gauge
//   anchors (Vector3, local): couplerF, couplerR (centre of the coupler face, same height as the tender's rear coupler in loco.js), roofTop (middle of the roofwalk)
//   meshes: car_body (painted boards), car_wood (sills, roof, roofwalk, lining, floor), car_iron, car_truck, car_steel; groups 'car_door' › 'car_door_leaf' (car_door_wood, car_door_iron), 'car_axle' (car_wheel_centre, car_wheel_tyre)
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
const { THREE, G } = M;
const PI = Math.PI, SS = [1, -1];
const BL = 9.2, BW = 2.6, HL = BL / 2, HW = BW / 2;                 // body over the sheathing
const SILL0 = .98, SILL1 = 1.20, FLOOR = 1.26, WALLT = 3.53;         // side sill bottom / top, floor top, top of the side walls
const CROWN = 3.80, WALK = 3.90, ROOFT = .045, REAVE = HW + .10, ENDOV = .10, RISE = .255, RR = (RISE * RISE + REAVE * REAVE) / (2 * RISE);   // roof crown, roofwalk top, roof thickness, half width over the eaves, end overhang, arc radius
const TS = .022, LIN = .07, UB = .13;                                // sheathing and lining thickness, width of one board in the body texture
const DO = .85, DY1 = 3.22, LEAF = .90, LY0 = 1.215, LY1 = 3.285, TRAVEL = 1.75;   // door opening half width and top, leaf half width, leaf bottom / top, slide
const TRKX = 3.05, AXB = .72, RT = .42, ZW = L.GAUGE / 2 + .0425;    // truck centres, half wheelbase, wheel radius, wheel centre plane (same as the tender)
const CY = .92, CF = HL + .30;                                       // coupler height = tender rear coupler in loco.js, coupler face
const BX = -HL - .135, BZ = .42, BWY = 4.30;                         // brake staff, brake wheel height
const roofY = z => CROWN - RR + Math.sqrt(RR * RR - z * z);          // top surface of the roof boards

// ── geometry helpers (same conventions as props/loco.js) ─────────────────────────────────────────────────────────────────
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);
const latheH = (pts, seg = 48) => G.merge(pts.slice(1).map((p, i) => lathe([pts[i], p], seg)));
const toX = g => g.rotateZ(-PI / 2), toZ = g => g.rotateX(PI / 2);
const cyl = (r, h, seg = 20) => new THREE.CylinderGeometry(r, r, h, seg);
const rb = (w, h, d, r = .008) => G.rbox(w, h, d, r, 1);
const bolt = (x, y, z, r = .012) => new THREE.SphereGeometry(r, 8, 5).translate(x, y, z);
const rod = (a, b, r, seg = 10) => { const d = V(...b).sub(V(...a)), len = d.length(), g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const beam = (a, b, h, w, r = .01) => { const A = V(...a), B = V(...b), x = B.clone().sub(A), len = x.length(); x.normalize();
  const up = Math.abs(x.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), z = x.clone().cross(up).normalize(), y = z.clone().cross(x);
  return rb(len, h, w, r).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(.5))); };
const tint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3);   // vertex colour: constant [r, g, b] or f(x, y, z)
  for (let i = 0; i < p.count; i++) { const k = typeof f === 'function' ? f(p.getX(i), p.getY(i), p.getZ(i)) : f; c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
// quads with position, normal, uv (metres) and colour; the face normal fixes the winding. vertex = { p, uv, c, n? }
function Builder() {
  const P = [], N = [], U = [], C = [];
  const tri = (n, ...vs) => { for (const v of vs) { P.push(v.p[0], v.p[1], v.p[2]); const m = v.n || n; N.push(m[0], m[1], m[2]); U.push(v.uv[0], v.uv[1]); C.push(v.c[0], v.c[1], v.c[2]); } };
  return { quad(n, a, b, c, d) { const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2], vx = c.p[0] - a.p[0], vy = c.p[1] - a.p[1], vz = c.p[2] - a.p[2];
      if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0) { tri(n, a, b, c); tri(n, a, c, d); } else { tri(n, a, c, b); tri(n, a, d, c); } },
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; } };
}
// one sheathing board in the wall frame (x along the wall, y up, z outward, back at z = 0): bevelled long edges (V groove), own tone, own board of the texture (bi) and own place along it (vo)
function plank(B, { x, w, t = TS, y0, yL, yR = yL, zo = 0, tone, bi, vo, col, cuts }) {
  const c = .007, h = w / 2, s = Math.SQRT1_2, pr = [[-h, 0], [-h, t - c + zo], [-h + c, t + zo], [h - c, t + zo], [h, t - c + zo], [h, 0]], uf = [0, .01, .045, .955, .99, 1];
  const ns = [[-1, 0, 0], [-s, 0, s], [0, 0, 1], [s, 0, s], [1, 0, 0]], top = i => yL + (yR - yL) * (pr[i][0] + h) / w, ys = [y0, ...cuts.filter(y => y > y0 + .02 && y < Math.min(yL, yR) - .02)];
  const vtx = (i, y) => ({ p: [x + pr[i][0], y, pr[i][1]], uv: [(bi + uf[i]) * UB, y + vo], c: col(y, tone) });
  for (let f = 0; f < 5; f++) for (let r = 0; r < ys.length; r++) { const last = r === ys.length - 1;
    B.quad(ns[f], vtx(f, ys[r]), vtx(f + 1, ys[r]), vtx(f + 1, last ? top(f + 1) : ys[r + 1]), vtx(f, last ? top(f) : ys[r + 1])); }
  for (const up of [1, 0]) { const q = i => vtx(i, up ? top(i) : y0), n = [0, up ? 1 : -1, 0]; B.quad(n, q(1), q(2), q(3), q(4)); B.quad(n, q(0), q(1), q(4), q(5)); }
}
// slab that follows the roof arc: x0…x1, surfaces at roofY(z) + dT and roofY(z) + dB, across z = −zc…zc
function arcBox(B, x0, x1, dT, dB, zc, col, uv, seg = 16) {
  const v = (x, z, d, n) => ({ p: [x, roofY(z) + d, z], uv: uv(x, z, d), c: col, n }), nr = (z, k) => [0, k * Math.sqrt(RR * RR - z * z) / RR, k * z / RR];
  for (let j = 0; j < seg; j++) { const za = -zc + 2 * zc * j / seg, zb = -zc + 2 * zc * (j + 1) / seg;
    B.quad([0, 1, 0], v(x0, za, dT, nr(za, 1)), v(x1, za, dT, nr(za, 1)), v(x1, zb, dT, nr(zb, 1)), v(x0, zb, dT, nr(zb, 1)));
    B.quad([0, -1, 0], v(x0, za, dB, nr(za, -1)), v(x1, za, dB, nr(za, -1)), v(x1, zb, dB, nr(zb, -1)), v(x0, zb, dB, nr(zb, -1)));
    B.quad([-1, 0, 0], v(x0, za, dB), v(x0, za, dT), v(x0, zb, dT), v(x0, zb, dB)); B.quad([1, 0, 0], v(x1, za, dB), v(x1, za, dT), v(x1, zb, dT), v(x1, zb, dB)); }
  for (const s of SS) B.quad([0, 0, s], v(x0, s * zc, dB), v(x1, s * zc, dB), v(x1, s * zc, dT), v(x0, s * zc, dT));
}
// plate wheel of the tender (props/loco.js wheelGeo with plate: true): around Z, outer face +Z, flange on the −Z side
let WHEEL = null;
function wheelPair() {
  if (WHEEL) return WHEEL;
  const R = RT, w = .11, t = .05, rimIn = .32, hubR = .09;
  const tyre = toZ(latheH([[R - t, -w / 2], [R + .03, -w / 2], [R + .03, -w / 2 + .022], [R + .004, -w / 2 + .04], [R, w / 2 - .012], [R - .012, w / 2], [R - t, w / 2]], 64));
  const centre = G.merge([toZ(latheH([[rimIn, -.045], [R - t, -.045], [R - t, .045], [rimIn + .012, .045], [rimIn, .033], [rimIn, -.045]], 64)), toZ(latheH([[0, -.07], [hubR, -.07], [hubR, .06], [hubR - .02, .082], [0, .082]], 32)),
    toZ(latheH([[hubR - .01, -.018], [rimIn + .01, -.018], [rimIn + .01, .018], [hubR - .01, .018]], 48))]);
  const steel = G.merge([tyre, toZ(cyl(hubR * .42, .03, 20)).translate(0, 0, .095)]);
  const pair = g => G.merge([g.clone().translate(0, 0, ZW), g.clone().rotateY(PI).translate(0, 0, -ZW)]);
  return WHEEL = { centre: G.merge([pair(centre), toZ(cyl(.055, 2 * ZW, 16))]), steel: pair(steel) };
}

export async function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'car';
  const R = M.rng(o.seed ?? 6201);
  const vc = m => { const c = m.clone(); c.vertexColors = true; return c; };
  const MAT = { body: M.memo('car_body', () => vc(M.wood({ col: '#8d7a66', boards: 8, tile: 8 * UB, painted: .86, paintCol: '#7a3b2e', worn: .5, seed: 62, gap: .04 }))),
    wood: M.memo('car_wood', () => vc(M.timber())), iron: M.iron(.55), truck: M.paint('#17181c', { rough: .45, coat: .35 }), steel: M.steel() };
  const parts = {}, add = (k, ...gs) => { (parts[k] ||= []).push(...gs); };

  // ── colour: boxcar red from the texture × tone of the board; the lower third is darker and greyer (road dirt), the edge of the dirt sits at a different height on every board
  const CUTS = [1.45, 1.65, 1.85, 2.05, 2.25, 2.45, 2.65];
  const PAINT = [.68, .98, 1.08];   // measured on the stills: brings the sunlit side from orange-red to the brown-red of #7a3b2e
  const tone = () => { let t = .84 + R() * .32; const h = R() - .5, q = R(); if (q < .07) t *= .8; else if (q > .95) t *= 1.12; return [PAINT[0] * t * (1 + h * .1), PAINT[1] * t, PAINT[2] * t * (1 - h * .1), (R() - .5) * .3]; };
  const paintCol = (y, tn) => { const k = M.sst(1.5 + tn[3], 2.4 + tn[3], y); return [tn[0] * (.52 + .48 * k), tn[1] * (.66 + .34 * k), tn[2] * (.74 + .26 * k)]; };
  const TB = new THREE.Color('#6e5640'), tin = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r / TB.r * k, c.g / TB.g * k, c.b / TB.b * k]; };   // tint that turns M.timber() into the given colour
  const vary = (c, a = .14) => { const k = 1 - a / 2 + R() * a; return [c[0] * k, c[1] * k, c[2] * k]; };
  const mulc = (c, m) => [c[0] * m[0], c[1] * m[1], c[2] * m[2]];   // the timber texture renders lighter than its base colour: factors measured on the stills
  const SILLC = mulc(tin('#6a4534'), [.5, .55, .62]), LINC = tin('#86705a', .7), WALKC = tin('#7d7164', .72), ROOFC = mulc(tin('#4a423b'), [.44, .40, .37]);
  // timber piece (car_wood): swap = grain along X or Z instead of up
  const box = (w, h, d, x, y, z, col, { r = .008, swap = false } = {}) => tint(G.boxUV(rb(w, h, d, r), { swap, off: [R() * 2, R() * 2] }).translate(x, y, z), col);
  // painted trim board (car_body), at most 12.5 cm wide: sits inside one board of the texture; horiz = along X
  const trim = (w, h, d, x, y, z, horiz = false) => { const tn = tone(), g = G.boxUV(rb(w, h, d, .006), { swap: horiz, off: [UB * (Math.floor(R() * 8) + .5), R() * 3] }); return tint(g.translate(x, y, z), (px, py) => paintCol(py, tn)); };
  const boards = (B, x0, x1, n, y0, yTop, jit = .012) => { const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) { const xa = x0 + i * w; plank(B, { x: xa + w / 2, w, y0: y0 - R() * jit, yL: yTop(xa), yR: yTop(xa + w), zo: R() * .003, tone: tone(), bi: Math.floor(R() * 8), vo: R() * 3, col: paintCol, cuts: CUTS }); }
    return B; };

  // ── SIDES (built for +Z, the −Z side is the same turned by 180°): sheathing, fascia, lining, door track and guide, sliding door ──────────────
  const leaves = [], TX = [-.9, -.17, .56, 1.29, 2.02, 2.72], zl = HW - TS - LIN / 2;
  SS.forEach((s, i) => { const place = g => i ? g.rotateY(PI) : g, B = Builder();
    boards(B, -HL, -DO, 29, 1.14, () => WALLT); boards(B, DO, HL, 29, 1.14, () => WALLT); boards(B, -DO, DO, 13, DY1, () => WALLT, 0);
    add('body', place(B.geo().translate(0, 0, HW - TS)));
    const fx = [-HL - .03, -1.9 + R() * .8, 1.3 + R() * .8, HL + .03];                                                   // fascia under the eave in three lengths
    for (let k = 0; k < 3; k++) add('body', place(trim(fx[k + 1] - fx[k] - .003, .125, .028, (fx[k] + fx[k + 1]) / 2, 3.4625, HW + .016, true)));
    for (const sx of SS) add('wood', place(box(HL - TS - DO, 3.56 - SILL1, LIN, sx * (DO + HL - TS) / 2, (SILL1 + 3.56) / 2, zl, vary(LINC))));
    add('wood', place(box(2 * DO, 3.56 - DY1, LIN, 0, (DY1 + 3.56) / 2, zl, vary(LINC))));
    add('iron', place(rb(3.72, .05, .018, .004).translate(.91, 3.325, HW + .05)), place(rb(3.72, .035, .012, .004).translate(.91, 1.2125, HW + .072)));   // top rail, bottom guide
    for (const x of TX) add('iron', place(rb(.05, .07, .045, .004).translate(x, 3.33, HW + .0225)), place(rb(.06, .03, .10, .004).translate(x, 1.19, HW + .025)), place(bolt(x, 3.33, HW + .06)));
    add('iron', place(rb(.04, .12, .06).translate(-.925, 1.62, HW + .03)), place(rb(.04, .12, .06).translate(-.925, 2.92, HW + .03)), place(rb(.04, .14, .06).translate(2.675, 2.25, HW + .03)),   // door stops
      place(rb(.035, .07, .075).translate(-.985, 2.55, HW + .0375)));                                                     // staple of the hasp
    // leaf: 14 boards in a ledged frame, two hangers with rollers, pull handle, hasp
    const dg = new THREE.Group(), leaf = new THREE.Group(); dg.name = 'car_door'; leaf.name = 'car_door_leaf'; dg.rotation.y = i * PI; dg.add(leaf); group.add(dg); leaves.push(leaf);
    const zf = HW + .05, my = (LY0 + LY1) / 2;
    const lw = [boards(Builder(), -LEAF, LEAF, 14, LY0, () => LY1, 0).geo().translate(0, 0, HW + .015), trim(2 * LEAF, .12, .026, 0, LY1 - .06, zf, true), trim(2 * LEAF, .125, .026, 0, LY0 + .0625, zf, true),
      trim(2 * LEAF - .222, .11, .026, 0, my, zf, true), ...SS.map(sx => trim(.11, LY1 - LY0 - .247, .026, sx * (LEAF - .055), (LY0 + .125 + LY1 - .12) / 2, zf))];
    const li = [rod([-.845, 2.0, HW + .1], [-.845, 2.3, HW + .1], .011, 8), rod([-.845, 2.0, HW + .06], [-.845, 2.0, HW + .1], .009, 6), rod([-.845, 2.3, HW + .06], [-.845, 2.3, HW + .1], .009, 6),
      rb(.2, .04, .008, .003).translate(-.9, 2.55, HW + .068), bolt(-.83, 2.55, HW + .072)];
    for (const hx of [-.55, .55]) li.push(rb(.06, .36, .008, .003).translate(hx, 3.20, HW + .068), toZ(cyl(.045, .03, 16)).translate(hx, 3.325, HW + .075), bolt(hx, 3.06, HW + .072), bolt(hx, 3.17, HW + .072));
    const a = G.mesh(G.merge(lw), MAT.body), b = G.mesh(G.merge(li), MAT.iron); a.name = 'car_door_wood'; b.name = 'car_door_iron'; leaf.add(a, b);
  });

  // ── ENDS: sheathing up to the roof arc, arched fascia, lining, end sill with dead blocks, link-and-pin coupler ──────────────────────────────
  const ze = HW - TS, es = new THREE.Shape(); es.moveTo(-ze, SILL1); es.lineTo(ze, SILL1); for (let i = 0; i <= 16; i++) { const z = ze - 2 * ze * i / 16; es.lineTo(z, roofY(z) - .04); } es.closePath();
  SS.forEach((s, i) => {
    add('body', boards(Builder(), -ze, ze, 20, SILL1, x => roofY(x) - .05).geo().translate(0, 0, HL - TS).rotateY(i ? -PI / 2 : PI / 2));
    const F = Builder(), bi = Math.floor(R() * 8), vo = R() * 3;
    arcBox(F, s > 0 ? HL : -HL - .028, s > 0 ? HL + .028 : -HL, -ROOFT + .005, -ROOFT - .125, HW + .03, paintCol(3.6, tone()), (x, z, d) => [UB * (bi + .5) + d + ROOFT + .06, z + vo]); add('body', F.geo());
    add('wood', tint(G.boxUV(new THREE.ExtrudeGeometry(es, { depth: LIN, bevelEnabled: false }).rotateY(PI / 2).translate(s > 0 ? HL - TS - LIN : -(HL - TS), 0, 0)), vary(LINC)));
    add('wood', box(.20, .26, BW - .02, s * (HL - .06), 1.09, 0, vary(SILLC), { swap: true, r: .012 }), ...SS.map(zParam => box(.10, .2, .24, s * (HL + .09), 1.08, zParam * .37, vary(SILLC), { swap: true, r: .012 })));
    add('truck', rb(.42, .17, .24, .03).translate(s * (CF - .21), CY, 0)); add('steel', cyl(.025, .26, 12).translate(s * (CF - .09), CY, 0));
  });
  { const xa = CF - .085, xb = CF + .075, w = .045, k = w * .7;                                                           // link in the front coupler (reaches 12 cm into the next coupler)
    add('iron', G.tube([[xa, CY, -w], [xb, CY, -w], [xb + k, CY, -k], [xb + w, CY, 0], [xb + k, CY, k], [xb, CY, w], [xa, CY, w], [xa - k, CY, k], [xa - w, CY, 0], [xa - k, CY, -k]], .013, 8, true)); }
  // iron corner straps at three heights, two bolts on each leg
  for (const sx of SS) for (const zParam of SS) for (const y of [1.36, 2.36, 3.30]) {
    add('iron', rb(.312, .055, .008, .003).translate(sx * (HL - .144), y, zParam * (HW + .008)), rb(.008, .055, .28, .003).translate(sx * (HL + .008), y, zParam * (HW - .136)),
      bolt(sx * (HL - .07), y, zParam * (HW + .012)), bolt(sx * (HL - .22), y, zParam * (HW + .012)), bolt(sx * (HL + .012), y, zParam * (HW - .07)), bolt(sx * (HL + .012), y, zParam * (HW - .2))); }

  // ── FLOOR, ROOF (boards across the arc on a dark underlay), ROOFWALK on saddles ────────────────────────────────────────────────────────────
  add('wood', box(2 * (HL - TS), FLOOR - SILL1, 2 * ze, 0, (SILL1 + FLOOR) / 2, 0, tin('#6f5c4a', .7)));
  { const B = Builder(), n = 61, x0 = -(HL + ENDOV), w = -2 * x0 / n;
    arcBox(B, x0 + .004, -x0 - .004, -.012, -ROOFT, REAVE - .004, tin('#2e2a27', .5), (x, z) => [x, z]);
    for (let i = 0; i < n; i++) { const uo = R() * 3, vo = R() * 3; arcBox(B, x0 + i * w + .002, x0 + (i + 1) * w - .002, R() * .004, -.014, REAVE, vary(ROOFC, .32), (x, z) => [x + uo, z + vo], 14); }
    add('wood', B.geo()); }
  { const xe = HL + ENDOV + .18;
    for (let k = -1; k <= 1; k++) { const xs = [-xe, -2.6 + R() * 1.6, 1.0 + R() * 1.6, xe];
      for (let j = 0; j < 3; j++) add('wood', box(xs[j + 1] - xs[j] - .004, .028, .15, (xs[j] + xs[j + 1]) / 2, WALK - .014 - R() * .003, k * .162, vary(WALKC, .28), { swap: true, r: .004 })); }
    for (let i = 0; i <= 12; i++) add('wood', box(.07, .087, .5, -(HL + .02) + i * (HL + .02) / 6, 3.8285, 0, vary(WALKC, .1).map(c => c * .8), { swap: true, r: .004 }));
    for (const sx of SS) for (const zParam of SS) add('iron', beam([sx * (HL + .03), 3.66, zParam * .16], [sx * (HL + .25), 3.868, zParam * .16], .03, .008, .003)); }   // braces under the overhanging ends of the roofwalk

  // ── UNDERFRAME: side, centre and intermediate sills, body bolsters, needle beams, queen posts and two truss rods with turnbuckles ────────────
  for (const s of SS) add('wood', box(BL - .32, SILL1 - SILL0, .16, 0, (SILL0 + SILL1) / 2, s * 1.19, vary(SILLC), { swap: true, r: .012 }));
  for (const z of [-.68, -.2, .2, .68]) add('wood', box(BL - .32, .2, .12, 0, 1.08, z, SILLC.map(c => c * .8), { swap: true }));
  for (const s of SS) add('wood', box(.26, .2, 2.46, s * TRKX, .88, 0, vary(SILLC), { swap: true, r: .012 }), box(.14, .14, 2.3, s * 1.25, .91, 0, vary(SILLC), { swap: true, r: .012 }));
  for (const z of [-.58, .58]) { add('iron', rod([2.92, .93, z], [1.25, .43, z], .014), rod([1.25, .43, z], [-1.25, .43, z], .014), rod([-1.25, .43, z], [-2.92, .93, z], .014), toX(cyl(.026, .24, 6)).translate(0, .43, z));
    for (const s of SS) add('iron', new THREE.CylinderGeometry(.036, .022, .40, 12).translate(s * 1.25, .64, z), rb(.1, .03, .06, .006).translate(s * 1.25, .43, z), toX(cyl(.036, .03, 8)).translate(s * 2.925, .93, z)); }

  // ── TRUCKS: arch-bar, as under the tender (props/loco.js) ──────────────────────────────────────────────────────────────────────────────────
  const TAX = [];
  for (const tx of [TRKX, -TRKX]) { TAX.push(tx + AXB, tx - AXB); add('truck', rb(.32, .3, 1.9, .02).translate(tx, .62, 0), cyl(.15, .2, 20).translate(tx, .85, 0));
    for (const s of SS) { const z = s * .95;
      add('truck', rb(1.9, .06, .07, .01).translate(tx, .66, z), rb(1.0, .05, .06, .01).translate(tx, .25, z), rb(.2, .26, .12, .02).translate(tx + AXB, RT, s * .94), rb(.2, .26, .12, .02).translate(tx - AXB, RT, s * .94),
        beam([tx - .9, .64, z], [tx - .46, .26, z], .05, .06), beam([tx + .9, .64, z], [tx + .46, .26, z], .05, .06), rb(.07, .42, .07, .01).translate(tx - .3, .45, z), rb(.07, .42, .07, .01).translate(tx + .3, .45, z),
        rb(.36, .15, .11, .02).translate(tx, .585, s * .96), rb(.5, .035, .13, .008).translate(tx, .295, s * .96));
      for (const dx of [-.11, 0, .11]) add('steel', cyl(.045, .2, 12).translate(tx + dx, .41, s * .96)); } }

  // ── REAR END: ladder with a roof grab iron, brake staff with wheel, ratchet and chain drum ─────────────────────────────────────────────────
  { const lx = -HL - .075, za = -1.0, zb = -.62, gz = -.81, gy = roofY(gz);
    for (const z of [za, zb]) add('iron', rod([lx, 1.30, z], [lx, 3.50, z], .014, 8), ...[1.36, 2.42, 3.44].map(y => rod([lx, y, z], [-HL, y, z], .011, 6)));
    for (let y = 1.48; y < 3.45; y += .28) add('iron', rod([lx, y, za], [lx, y, zb], .012, 8));
    add('iron', rod([-HL + .04, gy - .01, gz], [-HL + .04, gy + .07, gz], .009, 6), rod([-HL + .40, gy - .01, gz], [-HL + .40, gy + .07, gz], .009, 6), rod([-HL + .04, gy + .07, gz], [-HL + .40, gy + .07, gz], .01, 8));
    add('iron', rod([BX, .72, BZ], [BX, BWY + .02, BZ], .016, 10), new THREE.TorusGeometry(.2, .016, 8, 32).rotateX(PI / 2).translate(BX, BWY, BZ), cyl(.035, .05, 12).translate(BX, BWY, BZ), cyl(.02, .03, 8).translate(BX, BWY + .03, BZ),
      rb(.13, .04, .08, .006).translate(-HL - .10, 1.15, BZ), rb(.16, .03, .07, .006).translate(-HL - .08, 3.46, BZ), cyl(.05, .018, 12).translate(BX, 3.485, BZ), rb(.07, .016, .02, .004).translate(BX + .05, 3.485, BZ + .045),
      cyl(.03, .12, 10).translate(BX, .80, BZ), rb(.13, .03, .07, .006).translate(-HL - .10, .73, BZ), beam([-HL - .05, .98, BZ], [-HL - .05, .73, BZ], .03, .01, .004));
    for (let k = 0; k < 5; k++) { const a = k / 5 * 2 * PI + .3; add('iron', rod([BX, BWY, BZ], [BX + .2 * Math.cos(a), BWY, BZ + .2 * Math.sin(a)], .009, 6)); } }
  // stirrup step under every corner and a grab iron above it
  for (const sx of SS) for (const zParam of SS) { const x0 = sx * (HL - .32), zs = zParam * 1.276, zw = zParam * HW, zg = zParam * (HW + .055);
    add('iron', beam([x0 - .15, 1.04, zs], [x0 - .15, .66, zs], .035, .008, .003), beam([x0 + .15, 1.04, zs], [x0 + .15, .66, zs], .035, .008, .003), beam([x0 - .165, .66, zs], [x0 + .165, .66, zs], .01, .045, .003),
      rod([x0 - .15, 1.72, zw], [x0 - .15, 1.72, zg], .009, 6), rod([x0 + .15, 1.72, zw], [x0 + .15, 1.72, zg], .009, 6), rod([x0 - .15, 1.72, zg], [x0 + .15, 1.72, zg], .01, 8)); }

  // ── static meshes: one per material ────────────────────────────────────────────────────────────────────────────────────────────────────────
  for (const k in parts) { const m = G.mesh(G.merge(parts[k]), MAT[k]); m.name = 'car_' + k; group.add(m); }

  // ── WHEELS: one group per axle (both wheels and the axle in two meshes), rotating about Z ───────────────────────────────────────────────────
  const wp = wheelPair(), axles = [];
  for (const x of TAX) { const ax = new THREE.Group(), a = G.mesh(wp.centre, MAT.truck), b = G.mesh(wp.steel, MAT.steel); ax.name = 'car_axle'; a.name = 'car_wheel_centre'; b.name = 'car_wheel_tyre';
    ax.position.set(x, RT, 0); ax.add(a, b); group.add(ax); axles.push(ax); }

  // ── state ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const st = { wheel: 0, door: [0, 0] }, c01 = v => Math.min(1, Math.max(0, v));
  function set(s = {}) {
    if (s.wheel !== undefined) st.wheel = s.wheel;
    if (s.door !== undefined) st.door = Array.isArray(s.door) ? s.door.map(c01) : [c01(s.door), c01(s.door)];
    for (const a of axles) a.rotation.z = -st.wheel * .8 / RT;
    leaves.forEach((l, i) => { l.position.x = st.door[i] * TRAVEL; });
  }
  set({ wheel: o.wheel ?? 0, door: o.door ?? 0 });

  const ix = HL - TS - LIN, iz = HW - TS - LIN;
  const dims = { L: 2 * CF, bodyL: BL, W: BW, H: WALK, floorY: FLOOR, inner: { x0: -ix, x1: ix, y0: FLOOR, y1: roofY(iz) - ROOFT, z0: -iz, z1: iz }, innerCrown: CROWN - ROOFT,
    roofCrown: CROWN, eaveW: 2 * REAVE, top: BWY + .045, truckX: [TRKX, -TRKX], axles: TAX, wheelDia: 2 * RT, couplerY: CY, door: { w: 2 * DO, y0: FLOOR, y1: DY1, travel: TRAVEL }, gauge: L.GAUGE };
  const anchors = { couplerF: V(CF, CY, 0), couplerR: V(-CF, CY, 0), roofTop: V(0, WALK, 0) };
  if (o.parent) o.parent.add(group);
  return { group, dims, anchors, set };
}

// demo: ?m=props/car = boxcar in the studio on a straight piece of track. t = 0 three-quarter front from above, 1 three-quarter rear (ladder, brake wheel), 2 full side, 3 truck, truss rods and door guide; &door=1 opens the doors
export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 4 });
  const O = [0, L.RAIL_TOP, 0], root = new THREE.Group(), C = await build(ctx, { parent: root, door: +(new URLSearchParams(location.search).get('door') || 0) });
  const x0 = -8.5, x1 = 8.5, len = x1 - x0, rails = [], ties = [];
  for (const s of SS) rails.push(G.rbox(len, .045, .07, .012).translate(0, -.0225, s * .7525), G.rbox(len, .09, .022, .004).translate(0, -.085, s * .7525), G.rbox(len, .022, .13, .006).translate(0, -.139, s * .7525));
  for (let i = 0, n = Math.floor(len / .55); i < n; i++) ties.push(rb(.22, .15, 2.5, .015).translate(x0 + (i + .5) * len / n, -.225, 0));
  const rm = G.mesh(G.merge(rails), M.steel(.3)), tm = G.mesh(G.merge(ties), M.matte('#33291f', .9)); rm.name = 'car_demo_rails'; tm.name = 'car_demo_ties'; root.add(rm, tm);
  root.position.set(...O); ctx.scene.add(root);
  const orbit = (az, el, d, t) => [[t[0] + d * Math.cos(el) * Math.cos(az), t[1] + d * Math.sin(el), t[2] + d * Math.cos(el) * Math.sin(az)], t, 30], RAD = PI / 180;
  const cams = [orbit(40 * RAD, 24 * RAD, 33, [0, 1.7, 0]), orbit(142 * RAD, 22 * RAD, 33, [0, 1.7, 0]), [[0, 2.4, 43], [0, 1.9, 0], 30], [[5.4, 1.15, 5.6], [2.1, .95, .9], 34]];
  return { dur: 4, car: C, update(t) { const c = cams[Math.min(3, Math.max(0, Math.floor(t + 1e-6)))];
    ctx.setCam(c[0].map((v, i) => v + O[i]), c[1].map((v, i) => v + O[i]), c[2]); ctx.setFocus(10, { max: 0 }); } };
}
