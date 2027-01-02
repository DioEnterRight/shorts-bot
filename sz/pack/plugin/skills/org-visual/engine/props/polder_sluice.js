// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/polder_sluice.js: HERO PROP of the flooded polder: a brick sluice in the dike (real bricks with bevels and recessed joints, stone cover slabs and quoins),
// a timber frame, a plank gate, a winch with a ship's wheel, a drum with a chain, a pawl on a ratchet, a lantern, a bucket, a coil of rope and a water gauge 8 / 12 / 16 inches.
// All procedural (hundreds of parts merged by material), a pure function of the state and t. Sizes and anchors come from sets/polder_map.js (PM.P, PM.NOTCH, PM.MARKS).
// Units: metres, map coordinates: the opening is centred on x = 0, gate plane z = -1.6, sill y = 0.1; the wheel axis is +Z at (0, 2.4, -1.38); the platforms reach y = 1.1.
//   It fits the dike cut of polder_ground (PM.NOTCH); standing alone it needs a slope or a wall behind it (the culvert ends at a dark cap inside the dike).
// build(ctx, o) → { group, set({ open, wheel }), update(t), parts, mouth, wetY, grip(hand) }.
//   o.origin [x, y, z] (default [0, 0, 0] = the map position in the dike), o.rot (Y rotation, only for a sluice used outside the polder), o.open 0-1 (gate lift), o.wheel (rad).
//   set({ open }) lifts the gate (0 = closed on the sill, 1 = lifted by PM.P.gateH); set({ wheel }) turns the wheel (rad, + = counter-clockwise seen from +Z) and the pawl follows the teeth.
//   update(t) swings the lantern. The chain winds on the drum as the gate rises.
// Cranking helpers (plain seconds s since the cranking started): crankAngle(s) (the wheel moves 45° every 0.42 s, handle by handle), handPos(s) (where both hands of a
//   person cranking hold the handle, map coordinates), pull(s). Example: sl.set({ wheel: crankAngle(t - 1), open: .3 + .7 * ease((t - 1) / 2.5) }).
// Light state 'polder' (sets/polder_map.js). Sheet: ?m=sets/polder_demo&sheet=sluice.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as PM from '../sets/polder_map.js';
import { rng, lerp, sst, ease, easeOut, canvasTex } from '../core/util.js';

const S2 = [-1, 1], PI = Math.PI;

// ── cranking (plain seconds since the start of cranking) ─
export const CRANK = { period: .42, step: PI / 4, grab0: THREE.MathUtils.degToRad(150) };   // one handle every 0.42 s, 45° per pull; the hands grab at 150° (from +X, counter-clockwise) and let go 45° lower
export const pull = s => { const k = Math.floor(s / CRANK.period + 1e-6), u = (s - k * CRANK.period) / CRANK.period; return { k, u, grab: u < .62 }; };   // u 0-0.62 pulls, then lets go and reaches for the next
export const crankAngle = s => { if (s <= 0) return 0; const { k, u } = pull(s); return (k + easeOut(u / .62, 2.4)) * CRANK.step; };   // radians, + = counter-clockwise seen from the camera (+Z)
export function handPos(s, out = new THREE.Vector3()) {
  const { u, grab } = pull(Math.max(s, 0)), a = CRANK.grab0 + (grab ? easeOut(u / .62, 2.4) : 1 - ease((u - .62) / .2)) * CRANK.step, P = PM.P;
  return out.set(P.wheel.x + Math.cos(a) * P.wheelR, P.wheel.y + Math.sin(a) * P.wheelR, P.wheel.z + .12);
}

// box with bevelled edges: 24 vertices with face normals, so the bevel shades like a rounding (a light edge). uv in metres, U along the grain.
function cbox(w, h, d, c = .01, grain = -1, end = 1, bot = 1) {   // end = darker end grain (growth rings), bot = darker underside (stands in for the shading of soffits)
  const hs = [w / 2, h / 2, d / 2]; c = Math.min(c, hs[0] * .45, hs[1] * .45, hs[2] * .45);
  if (grain < 0) grain = w >= h && w >= d ? 0 : (h >= d ? 1 : 2);
  const pos = new Float32Array(72), nor = new Float32Array(72), uv = new Float32Array(48), col = new Float32Array(72).fill(1), idx = [];
  const vid = (a, sg) => a * 8 + (sg[a] > 0 ? 4 : 0) + (sg[(a + 1) % 3] > 0 ? 2 : 0) + (sg[(a + 2) % 3] > 0 ? 1 : 0);
  for (let a = 0; a < 3; a++) for (const s of S2) for (const su of S2) for (const sv of S2) {
    const u = (a + 1) % 3, v = (a + 2) % 3, sg = [0, 0, 0], p = [0, 0, 0]; sg[a] = s; sg[u] = su; sg[v] = sv;
    p[a] = s * hs[a]; p[u] = su * (hs[u] - c); p[v] = sv * (hs[v] - c);
    const i = vid(a, sg); pos.set(p, i * 3); nor[i * 3 + a] = s;
    if (a === grain) { uv[i * 2] = p[u] * 3; uv[i * 2 + 1] = p[v]; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = end; }
    else { uv[i * 2] = p[grain]; uv[i * 2 + 1] = p[u === grain ? v : u] + a * .137 + (s > 0 ? .31 : 0); }
    if (a === 1 && s < 0) { col[i * 3] *= bot; col[i * 3 + 1] *= bot; col[i * 3 + 2] *= bot; }
  }
  for (let a = 0; a < 3; a++) for (const s of S2) {
    const u = (a + 1) % 3, v = (a + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => { const sg = [0, 0, 0]; sg[a] = s; sg[u] = su; sg[v] = sv; return vid(a, sg); });
    if (s > 0) idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); else idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
  }
  for (let e = 0; e < 3; e++) for (const sp of S2) for (const sq of S2) {
    const p = (e + 1) % 3, q = (e + 2) % 3, sg = [0, 0, 0]; sg[p] = sp; sg[q] = sq;
    sg[e] = -1; const A0 = vid(p, sg), B0 = vid(q, sg); sg[e] = 1; const A1 = vid(p, sg), B1 = vid(q, sg);
    if (sp * sq > 0) idx.push(A1, A0, B0, A1, B0, B1); else idx.push(A0, A1, B1, A0, B1, B0);
  }
  for (const sx of S2) for (const sy of S2) for (const zParam of S2) { const sg = [sx, sy, zParam], a = vid(0, sg), b = vid(1, sg), k = vid(2, sg); if (sx * sy * zParam > 0) idx.push(a, b, k); else idx.push(a, k, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
// collector: the geometries of one material merge into one mesh (the colour of a part = vertex colour)
class Bucket {
  constructor() { this.g = []; }
  add(geo, m, col, uvo) {
    if (m) geo.applyMatrix4(m);
    const n = geo.attributes.position.count; let c = geo.attributes.color;
    if (!c) { c = new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3); geo.setAttribute('color', c); }
    if (col) { const a = c.array; for (let i = 0; i < n; i++) { a[i * 3] *= col.r; a[i * 3 + 1] *= col.g; a[i * 3 + 2] *= col.b; } }
    if (uvo) { const u = geo.attributes.uv.array; for (let i = 0; i < u.length; i += 2) { u[i] += uvo[0]; u[i + 1] += uvo[1]; } }
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i));
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    this.g.push(geo); return geo;
  }
  mesh(mat) { if (!this.g.length) return null; const m = new THREE.Mesh(mergeGeometries(this.g, false), mat); m.castShadow = m.receiveShadow = true; return m; }
}
// painted colour variation (a soft noise in the space of the part) + a wet band and algae below the highest water line (masonry only)
function paint(m, { vary = .06, scale = 3, wetY = 0 } = {}) {
  if (wetY) m.defines = { ...(m.defines || {}), SL_WET: 1 };
  m.onBeforeCompile = sh => {
    sh.uniforms.slVar = { value: vary }; sh.uniforms.slScale = { value: scale }; sh.uniforms.slWetY = { value: wetY };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 slL; varying vec3 slW;').replace('#include <begin_vertex>', `#include <begin_vertex>
      slL = transformed;
      #ifdef USE_INSTANCING
        slW = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;
      #else
        slW = (modelMatrix * vec4(transformed, 1.)).xyz;
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 slL; varying vec3 slW; uniform float slVar, slScale, slWetY;
      float slH(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float slN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(slH(i), slH(i + vec3(1, 0, 0)), f.x), mix(slH(i + vec3(0, 1, 0)), slH(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(slH(i + vec3(0, 0, 1)), slH(i + vec3(1, 0, 1)), f.x), mix(slH(i + vec3(0, 1, 1)), slH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= 1. + (slN(slL * slScale) * .6 + slN(slL * slScale * 2.7 + 7.3) * .4 - .5) * 2. * slVar;
        #ifdef SL_WET
          float slLine = slWetY + (slN(slW * vec3(1.7, .3, 1.7)) - .5) * .05;
          float slWet = 1. - smoothstep(slLine - .012, slLine + .012, slW.y);
          float slAlg = slWet * smoothstep(slLine - .30, slLine - .03, slW.y) * smoothstep(.35, .7, slN(slW * vec3(6., 3., 6.) + 3.1));
          diffuseColor.rgb *= mix(1., .60, slWet);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .12, .035), slAlg * .55);
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        #ifdef SL_WET
          roughnessFactor = mix(roughnessFactor, .5, slWet * .6);
        #endif`);
  };
  return m;
}
class Stadium extends THREE.Curve {   // axis of a chain link (an oval in the XY plane, long axis Y): a = half of the straight part, b = radius of the arc
  constructor(a, b) { super(); this.a = a; this.b = b; }
  getPoint(t, o = new THREE.Vector3()) { const a = this.a, b = this.b; let s = t * (4 * a + 2 * PI * b);
    if (s < 2 * a) return o.set(b, -a + s, 0); s -= 2 * a;
    if (s < PI * b) return o.set(b * Math.cos(s / b), a + b * Math.sin(s / b), 0); s -= PI * b;
    if (s < 2 * a) return o.set(-b, a - s, 0); s -= 2 * a;
    return o.set(-b * Math.cos(s / b), -a - b * Math.sin(s / b), 0); }
}

export async function build(ctx, o = {}) {
  const P = PM.P, PAL = PM.PAL, R = rng(16720612), org = new THREE.Vector3(...(o.origin || [0, 0, 0]));
  const col = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
  const mat = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  const tone = (c, v = .07, w = .03) => { const k = 1 + (R() - .5) * 2 * v, s = (R() - .5) * 2 * w; return new THREE.Color(c.r * k * (1 + s), c.g * k, c.b * k * (1 - s)); };
  // albedos (tuned on the result AFTER post, not on the palette)
  const C = {}; for (const [k, h] of Object.entries({ brick: '#b65c41', brickDark: '#934837', brickPale: '#c26d4b', mortar: '#5d5346', stone: '#d2c0a4', frame: '#98682e', plank: '#bd8a44', wheel: '#cb9149', gold: '#dda450', iron: '#474a50', rope: '#cdb27a', glass: '#ddd3a8' })) C[k] = col(h);
  const mk = () => ({ brick: new Bucket(), mortar: new Bucket(), stone: new Bucket(), wood: new Bucket(), iron: new Bucket(), misc: new Bucket() }), S = mk(), G = mk(), W = mk();   // static · gate · wheel
  const box = (bk, w, h, d, x, y, z, c, oo = {}) => bk.add(cbox(w, h, d, oo.c ?? .012, oo.grain ?? -1, oo.end ?? .8, oo.bot ?? .6), mat(x, y, z, oo.rx || 0, oo.ry || 0, oo.rz || 0), c, [R() * 4, R() * 4]);
  const rivet = (bk, x, y, z, r = .012, c = C.iron) => bk.add(new THREE.SphereGeometry(r, 8, 5), mat(x, y, z), c);
  const cyl = (bk, r, len, x, y, z, c, seg = 16) => { const g = new THREE.CylinderGeometry(r, r, len, seg); g.rotateX(PI / 2); return bk.add(g, mat(x, y, z), c, [R(), R()]); };   // axis Z
  const lathe = (bk, pts, n, c, m) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n); g.rotateX(PI / 2); return bk.add(g, m, c); };   // axis Z
  const uvw = (g, f) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) { const r = f(a.getX(i), a.getY(i), i); a.setXY(i, r[0], r[1]); } return g; };
  const bolt = (bk, x, y, z, r = .02) => { box(bk, r * 2.7, r * 2.7, .008, x, y, z + .004, C.iron, { c: .002, end: 1 }); rivet(bk, x, y, z + .008, r); };   // bolt head with a washer, facing +Z

  // ── sizes ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
  const GZ = P.gate.z, SILL = P.gate.y, GW = P.gateW, GH = P.gateH, PY = P.platformY, HB = P.wheel.y;
  const XI = .72, XP = 1.95, XO = PM.NOTCH.x + .28, ZF = -.45, ZH = GZ - .06, ZB = -2.30, ZR = PM.NOTCH.z0 - .35, TW = GW / 2, ZT = PM.NOTCH.z0 + .15, OV = .035;   // the culvert ends before the slope of the cut (the terrain rises beyond z0)
  const NP = 8, NS = 10, NB = 11, BP = (PY - .12) / NP, BJ = .013, BH = BP - BJ, BL = .30, BD = (BL - BJ) / 2, BC = .009, JD = .013;   // brick 300 x 110 mm, joint 13 mm
  const WING = [[-.09, 7], [.27, 5], [PM.NOTCH.z1 + .04, 3]], QL = .37, QS = .20, QP = .012, WET = PM.LEVEL_MAX + .02;

  // ── MASONRY: bricks course by course around the plan (corners alternate), a recessed core = the joint ─
  const brickTone = sh => { const r = R(), k = (.93 + R() * .14) * sh, c = r < .10 ? C.brickDark : r > .92 ? C.brickPale : C.brick; return new THREE.Color(c.r * k, c.g * k * (.96 + R() * .08), c.b * k * (.94 + R() * .12)); };
  function lay(ax, az, bx, bz, i, ta, tb, lead, shade) {   // course i along A → B (outward normal to the right of the direction), ta / tb = end trims
    const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz, nz = ux, e = len - tb; let s = ta, l = lead;
    while (e - s > .035) {
      let s1 = Math.min(s + l, e); if (e - s1 < .08) s1 = e;
      const ll = s1 - s, mid = s + ll / 2, y = i * BP + BH / 2, off = (R() - .5) * .004 - BD / 2, cx = ax + ux * mid + nx * off, cz = az + uz * mid + nz * off;
      const sh = shade ? shade(cx, y, cz) : 1; if (sh > 0) S.brick.add(cbox(ll, BH, BD, BC, 0, 1, .5), mat(cx, y, cz, 0, Math.atan2(-uz, ux), 0), brickTone(sh));
      s = s1 + BJ; l = BL;
    }
  }
  function ring(i, pts, closed, corner, shade) {
    const n = pts.length, ns = closed ? n : n - 1;
    for (let k = 0; k < ns; k++) {
      const A = pts[k], B = pts[(k + 1) % n], pv = closed || k > 0 ? pts[(k - 1 + n) % n] : null, nx = closed || k < ns - 1 ? pts[(k + 2) % n] : null, d = [B[0] - A[0], B[1] - A[1]];
      let ta = 0, tb = 0, lead = i % 2 ? BD : BL;
      if (pv && (A[0] - pv[0]) * d[1] - (A[1] - pv[1]) * d[0] < 0) { const q = corner ? corner(A, i, d) : null; if (q != null) ta = q; else { lead = BL; if ((i + k) % 2 === 0) ta = BD + BJ; } }
      if (nx && d[0] * (nx[1] - B[1]) - d[1] * (nx[0] - B[0]) < 0) { const q = corner ? corner(B, i, d) : null; if (q != null) tb = q; else if ((i + k + 1) % 2 === 1) tb = BD + BJ; }
      lay(A[0], A[1], B[0], B[1], i, ta, tb, lead, shade);
    }
  }
  const zEnd = i => { for (let j = WING.length - 1; j >= 0; j--) if (i < WING[j][1]) return WING[j][0]; return ZF; };
  const quoin = (pt, i, d) => (i < NP && Math.abs(Math.abs(pt[0]) - XI) < 1e-6 && Math.abs(pt[1] - ZF) < 1e-6) ? ((((i >> 1) & 1) === (Math.abs(d[0]) > .5 ? 0 : 1)) ? QL : QS) + BJ : null;
  for (let i = 0; i < NB; i++) {
    if (i < NP) { const e = zEnd(i), r = e > ZF + 1e-6 ? [[XI, ZH], [XI, ZF], [XP, ZF], [XP, e], [XO, e], [XO, ZR]] : [[XI, ZH], [XI, ZF], [XO, ZF], [XO, ZR]];
      ring(i, [...r, ...r.map(([x, z]) => [-x, z]).reverse()], false, quoin); }
    else if (i < NS) ring(i, [[-XP, ZF], [-XP, ZB], [XP, ZB], [XP, ZF], [XO, ZF], [XO, ZR], [-XO, ZR], [-XO, ZF]], true, null, (x, y, z) => (Math.abs(x) < XI && z > ZB - .3 ? 0 : 1));   // no bricks needed behind the lintel of the little bridge
    else ring(i, [[-XO, ZB], [XO, ZB], [XO, ZR], [-XO, ZR]], true);
  }
  const tsh = (x, y, z) => lerp(.7, .03, sst(ZH, ZH - .9, z));   // the culvert darkens inward (sky light does not reach it)
  for (let i = 1; i < 9; i++) { lay(TW, ZT, TW, ZH, i, 0, 0, i % 2 ? BD : BL, tsh); lay(-TW, ZH, -TW, ZT, i, 0, 0, i % 2 ? BD : BL, tsh); }
  const core = (x0, x1, y0, y1, z0, z1, k = 1) => S.mortar.add(new THREE.BoxGeometry(Math.abs(x1 - x0), y1 - y0, Math.abs(z1 - z0)), mat((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), C.mortar.clone().multiplyScalar(k));
  for (const sx of S2) {
    core(sx * (XI + JD), sx * (XO - JD), -.5, NP * BP, ZR + JD, ZF - JD);
    let zp = ZF; for (const [zw, nc] of WING) { core(sx * (XP + JD), sx * (XO - JD), -.5, nc * BP, zp - .05, zw - JD); zp = zw; }
    core(sx * (XP + JD), sx * (XO - JD), NP * BP, NS * BP, ZR + JD, ZF - JD);
    core(sx * (TW + JD), sx * (XI + JD + .01), -.5, SILL + GH, ZT - .1, ZH - JD, .5);
    core(sx * XI, sx * (XO - JD), NP * BP, NB * BP, ZR + JD, ZB - JD);
  }
  core(-XI, XI, SILL + GH, NB * BP, ZR + JD, ZB - JD, .1); core(-TW - .02, TW + .02, SILL + GH - .008, SILL + GH - .003, ZH - .33, ZH + .01, .45); core(-TW - .02, TW + .02, SILL + GH - .008, SILL + GH - .003, ZB, ZH - .33, .12);   // the soffit of the lintel darkens inward

  // stone: cover slabs, quoins, lintel, sill and the floor paving
  const stoneTone = (k = 1) => tone(C.stone, .07, .025).multiplyScalar(k);
  const slab = (x0, x1, z0, z1, yTop, th = .12, k = 1) => box(S.stone, Math.abs(x1 - x0) - .007, th, Math.abs(z1 - z0) - .007, (x0 + x1) / 2, yTop - th / 2, (z0 + z1) / 2, stoneTone(k), { c: .008, end: 1, bot: .38 });
  const rowX = (x0, x1, z0, z1, yTop, cuts, th, k) => { const cs = [0, ...cuts, 1]; for (let i = 0; i < cs.length - 1; i++) slab(x0 + (x1 - x0) * cs[i], x0 + (x1 - x0) * cs[i + 1], z0, z1, yTop, th, k); };
  const rowZ = (x0, x1, z0, z1, yTop, cuts, th, k) => { const cs = [0, ...cuts, 1]; for (let i = 0; i < cs.length - 1; i++) slab(x0, x1, z0 + (z1 - z0) * cs[i], z0 + (z1 - z0) * cs[i + 1], yTop, th, k); };
  for (const sx of S2) {
    const zs = [ZF + OV, -.93, -1.40, -1.86, ZB + .005], cx = [[.4, .74], [.55], [.3, .68], [.48]];
    for (let r = 0; r < 4; r++) rowX(sx * (XI - OV), sx * (XP - .005), zs[r], zs[r + 1], PY, cx[r]);                    // platform (top exactly at PY)
    rowZ(sx * (XP - OV), sx * (XO + OV), ZF + OV, ZB + .005, NS * BP + .12, [.25, .5, .76]);                           // kerb of the platform
    let zp = ZF + .005; for (const [zw, nc] of WING) { slab(sx * (XP - OV), sx * (XO + OV), zp, zw + OV, nc * BP + .12); zp = zw + .005; }   // steps of the wing wall
    for (let k = 0; k < NP / 2; k++) { const ax = k % 2 ? QS : QL, az = k % 2 ? QL : QS, hh = 2 * BP - BJ;                 // quoin blocks at the channel mouth
      box(S.stone, ax + QP, hh, az + QP, sx * (XI - QP + (ax + QP) / 2), 2 * k * BP + hh / 2, ZF + QP - (az + QP) / 2, stoneTone(), { c: .008, end: 1, bot: .38 }); }
  }
  rowX(-XO - OV, XO + OV, ZB + OV, ZB - .36, NB * BP + .12, [.13, .27, .42, .56, .71, .86]); rowX(-XO - OV, XO + OV, ZB - .36, ZR - .03, NB * BP + .12, [.2, .4, .6, .8]);   // back wall
  rowZ(-(XI - OV - .006), XI - OV - .006, ZH + .02, ZB + .005, SILL + GH + .2, [.5], .2, .97);                          // lintel above the culvert (little bridge)
  rowX(-XI, XI, GZ + .16, GZ - .18, SILL, [.34, .67], .3); rowZ(-TW - .02, TW + .02, GZ - .18, ZT, SILL, [.4, .7], .3, .5);   // sill and culvert floor
  rowX(-XI, XI, GZ + .16, -.98, .06, [.52], .2); rowX(-XI, XI, -.98, ZF, .055, [.3, .7], .2);                            // channel floor
  rowX(-XP, XP, ZF, -.08, .05, [.18, .4, .6, .82], .2); rowX(-XP, XP, -.08, .3, .045, [.25, .5, .75], .2); rowX(-XP, XP, .3, WING[2][0] + .02, .04, [.15, .38, .62, .85], .2);

  for (const [x, y] of [[-1.38, .66], [1.52, .66]]) { for (const rz of [.62, -.62]) box(S.iron, .30, .034, .012, x, y, ZF + .008, C.iron, { c: .003, end: 1, rz }); rivet(S.iron, x, y, ZF + .016, .016); }   // wall anchors
  S.iron.add(new THREE.TorusGeometry(.065, .011, 8, 20), mat(1.02, .66, ZF + .028, .18), C.iron); S.iron.add(new THREE.TorusGeometry(.022, .008, 6, 10, PI), mat(1.02, .72, ZF + .006, PI / 2), C.iron);   // mooring ring
  { const bx = 1.04, bz = -.80, n = 14, g = new THREE.LatheGeometry([[0, 0], [.115, 0], [.15, .27], [.136, .27], [.104, .025], [0, .025]].map(p => new THREE.Vector2(p[0], p[1])), n).toNonIndexed();   // bucket of staves
    const pa = g.attributes.position, ca = new Float32Array(pa.count * 3), tn = Array.from({ length: n }, () => .86 + R() * .26);
    for (let i = 0; i < pa.count; i += 3) { const k = Math.floor(((Math.atan2(pa.getZ(i) + pa.getZ(i + 1) + pa.getZ(i + 2), pa.getX(i) + pa.getX(i + 1) + pa.getX(i + 2)) / (2 * PI) + 1) % 1) * n) % n; ca.fill(tn[k], i * 3, i * 3 + 9); }
    g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); g.computeVertexNormals(); S.wood.add(g, mat(bx, PY, bz), C.plank);
    for (const h of [.055, .2]) { const r = .115 + .035 / .27 * h; S.iron.add(new THREE.LatheGeometry([[r + .001, h - .013], [r + .007, h - .013], [r + .0087, h + .013], [r + .0027, h + .013]].map(p => new THREE.Vector2(p[0], p[1])), 20), mat(bx, PY, bz), C.iron); }
    S.iron.add(new THREE.TorusGeometry(.148, .006, 6, 16, PI), mat(bx, PY + .255, bz, -1.2), C.iron);
    class Coil extends THREE.Curve { getPoint(t, out = new THREE.Vector3()) { const a = t * 4.4 * 2 * PI; return out.set(Math.cos(a) * (.15 + .012 * Math.sin(a * .37)), .0165 + .031 * a / (2 * PI), Math.sin(a) * (.15 + .012 * Math.cos(a * .23))); } }
    const rg = new THREE.TubeGeometry(new Coil(), 420, .0165, 6, false), ua = rg.attributes.uv, rc = new Float32Array(ua.count * 3); for (let i = 0; i < ua.count; i++) rc.fill(.84 + .16 * Math.sin(2 * PI * (ua.getX(i) * 105 + ua.getY(i))), i * 3, i * 3 + 3);
    rg.setAttribute('color', new THREE.BufferAttribute(rc, 3)); S.misc.add(rg, mat(1.56, PY, -1.16), C.rope); }                                   // coiled rope
  S.iron.add(new THREE.TorusGeometry(.02, .005, 6, 10, PI), mat(.97, HB - .12, GZ + .1225, 0, PI / 2, PI), C.iron);                                // lantern hook under the end of the beam

  // ── TIMBER FRAME ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const PX = .68, PW = .19, ZBF = GZ + .1225, ZBB = GZ - .1225, ZFR = GZ + .16;   // posts · centres of the front and back top beams (a pair of clamps) · front face of the front beam
  for (const sx of S2) {
    box(S.wood, PW, HB + .12 - SILL, PW, sx * PX, (HB + .12 + SILL) / 2, GZ, tone(C.frame), { c: .018, grain: 1 });
    box(S.iron, PW + .014, .018, PW + .014, sx * PX, HB + .128, GZ, C.iron, { c: .004, end: 1 });                                     // iron cap of the post head
    for (const y of [HB - .20, 1.64]) { box(S.iron, PW + .012, .05, PW + .012, sx * PX, y, GZ, C.iron, { c: .004, end: 1 }); for (const dx of [-.05, .05]) rivet(S.iron, sx * PX + dx, y, GZ + PW / 2 + .006, .011); }   // straps
    for (const dz of [.045, -.045]) box(S.iron, .014, 2.1, .028, sx * (PX - PW / 2 - .006), SILL + 1.05, GZ + dz, C.iron, { c: .003, end: 1 });   // guide rails of the gate
    box(S.wood, .10, .98, .10, sx * PX, 1.635, GZ - .36, tone(C.frame), { c: .014, grain: 1, rx: .594 });                              // back brace to the little bridge
    box(S.wood, .10, .22, .17, sx * .93, HB, GZ, tone(C.frame), { c: .012, grain: 1 });                                                // spacer block between the beams
    for (const dy of [-.06, .06]) bolt(S.iron, sx * PX, HB + dy, ZFR); bolt(S.iron, sx * .93, HB, ZFR, .017); bolt(S.iron, sx * PX, 1.185, ZFR, .022);
  }
  box(S.wood, 2.04, .24, .075, 0, HB, ZBF, tone(C.frame), { c: .016, grain: 0 }); box(S.wood, 2.04, .24, .075, 0, HB, ZBB, tone(C.frame), { c: .016, grain: 0 });   // top beam (two clamps, the drum between them)
  box(S.wood, 1.60, .13, .065, 0, 1.185, ZFR - .0325, tone(C.frame), { c: .014, grain: 0 });                                             // front cross beam above the opening
  box(S.wood, .11, 1.128, .11, 1.10, 1.53, GZ, tone(C.frame), { c: .014, grain: 1, rz: .647 }); box(S.wood, .26, .07, .20, 1.47, PY + .035, GZ, tone(C.frame), { c: .012 });   // slanted brace to the right platform + its foot
  rivet(S.iron, 1.47, PY + .07, GZ + .06, .014); rivet(S.iron, 1.47, PY + .07, GZ - .06, .014);

  // ── GATE (group; closed = lower edge on the sill; lift = open x gateH) ─
  const GT = 1.05, GWD = 1.25, GTH = .055, NPL = 5, PG = .006, PH = (GT - (NPL - 1) * PG) / NPL, GFZ = GZ + GTH / 2;
  const RD = .097, RM = RD + .012, XCH = RM, ZCH = GZ + .012, EYE = SILL + GT + .058;   // drum · mean radius of the wound chain · the chain hangs on the tangent (x = RM)
  for (let i = 0; i < NPL; i++) box(G.wood, GWD, PH, GTH, 0, SILL + i * (PH + PG) + PH / 2, GZ, tone(C.plank, .08), { c: .009, grain: 0 });
  box(G.iron, GWD - .1, .035, GTH + .012, 0, SILL + .0175, GZ, C.iron, { c: .004, end: 1 });                                               // iron-shod lower edge
  for (const x of [-.42, .42]) { box(G.iron, .06, GT - .06, .01, x, SILL + GT / 2, GFZ + .004, C.iron, { c: .003, end: 1 }); for (let i = 0; i < NPL; i++) for (const dy of [-.05, .05]) rivet(G.iron, x, SILL + i * (PH + PG) + PH / 2 + dy, GFZ + .008, .011); }
  box(G.iron, .07, .40, .012, XCH, SILL + GT - .19, GFZ + .005, C.iron, { c: .003, end: 1 }); box(G.iron, .075, .03, GTH + .03, XCH, SILL + GT + .012, GZ, C.iron, { c: .004, end: 1 });   // hanging strap + stirrup
  for (const dy of [-.33, -.2, -.07]) rivet(G.iron, XCH, SILL + GT + dy, GFZ + .01, .011);
  G.iron.add(new THREE.TorusGeometry(.026, .008, 8, 18), mat(XCH, EYE, ZCH), C.iron);                                                      // eye for the chain

  // ── WINCH: wheel (local: centre at the origin, axis +Z, angle 0 = +X), hub, ratchet teeth, shaft, drum ─
  const SP0 = 15 * PI / 180, RIN = .522, ROUT = .638, RT = .0375, DZ = GZ - P.wheel.z, GR0 = .148, GR1 = .176, NT = 16;
  { const rr = .014, prof = [], arc = (cx, cy, a0) => { for (let i = 0; i <= 3; i++) { const a = a0 + PI / 2 * i / 3; prof.push(new THREE.Vector2(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)); } };
    arc(ROUT - rr, RT - rr, 0); arc(RIN + rr, RT - rr, PI / 2); arc(RIN + rr, -RT + rr, PI); arc(ROUT - rr, -RT + rr, 1.5 * PI); prof.push(prof[0].clone());
    for (let k = 0; k < 8; k++) { const g = new THREE.LatheGeometry(prof, 12, SP0 + PI / 8 + PI / 2 + k * PI / 4, PI / 4); uvw(g, (u, v) => [(u + k) * .455, v * .3]); g.rotateX(PI / 2); W.wood.add(g, null, tone(C.wheel, .07), [R(), R()]);   // rim of 8 pieces, joints between the spokes
      const aj = SP0 + PI / 8 + k * PI / 4; for (const da of [-.07, .07]) for (const s of S2) cyl(W.wood, .012, .01, Math.cos(aj + da) * .58, Math.sin(aj + da) * .58, s * (RT + .004), col(PAL.woodDark)); }   // pegs at the joints
    for (const s of S2) { const b = s > 0 ? [[.553, RT - .003], [.607, RT - .003], [.603, RT + .006], [.557, RT + .006]] : [[.553, -RT + .003], [.557, -RT - .006], [.603, -RT - .006], [.607, -RT + .003]];
      const g = new THREE.LatheGeometry([...b, b[0]].map(p => new THREE.Vector2(p[0], p[1])), 64); uvw(g, (u, v) => [u * 3.6, v * .1]); g.rotateX(PI / 2); W.wood.add(g, null, tone(C.gold, .03)); }   // light band on the face of the rim
    const sp = [[.030, .10], [.030, .150], [.037, .165], [.037, .185], [.027, .205], [.0245, .36], [.022, .50], [.029, .512], [.029, .640], [.035, .648], [.035, .664], [.021, .682], [.021, .700], [.031, .718], [.038, .745], [.037, .775], [.031, .806], [.031, .828], [.026, .845], [.014, .857], [0, .860]].map(p => new THREE.Vector2(p[0], p[1]));
    for (let k = 0; k < 8; k++) { const g = new THREE.LatheGeometry(sp, 10), pa = g.attributes.position, ca = new Float32Array(pa.count * 3);   // turned spoke, beyond the rim a handle (middle of the grip at r = wheelR)
      for (let i = 0; i < pa.count; i++) { const f = pa.getY(i) > .66 ? 1.12 : 1; ca[i * 3] = f; ca[i * 3 + 1] = f; ca[i * 3 + 2] = f * (f > 1 ? .95 : 1); }
      g.setAttribute('color', new THREE.BufferAttribute(ca, 3)); uvw(g, (u, v, i) => [pa.getY(i), u * .15]); W.wood.add(g, mat(0, 0, 0, 0, 0, SP0 + k * PI / 4 - PI / 2), tone(C.wheel, .05), [R(), R()]); }
    const hub = lathe(W.wood, [[0, -.045], [.125, -.045], [.14, -.03], [.14, .05], [.125, .07], [.10, .085], [.07, .092], [0, .092]], 28, tone(C.wheel, .03).multiplyScalar(.88)); uvw(hub, (u, v) => [u * .8, v * .25]);
    lathe(W.iron, [[.139, 0], [.148, .003], [.148, .032], [.139, .035]], 28, C.iron); lathe(W.iron, [[0, .09], [.060, .09], [.060, .103], [.046, .113], [.02, .119], [0, .12]], 20, C.iron);   // hub band and cap
    box(W.iron, .036, .036, .02, 0, 0, .125, C.iron, { c: .004, end: 1 }); for (let k = 0; k < 8; k++) { const a = SP0 + PI / 8 + k * PI / 4; rivet(W.iron, Math.cos(a) * .112, Math.sin(a) * .112, .078, .011); }
    const sh = new THREE.Shape(); for (let k = 0; k < NT; k++) for (let j = 0; j <= 3; j++) { const a = (k + j / 3) / NT * 2 * PI, r = GR1 + (GR0 - GR1) * j / 3, x = Math.cos(a) * r, y = Math.sin(a) * r; k + j === 0 ? sh.moveTo(x, y) : sh.lineTo(x, y); } sh.closePath();
    W.iron.add(new THREE.ExtrudeGeometry(sh, { depth: .014, bevelEnabled: false }), mat(0, 0, -.059), C.iron.clone().multiplyScalar(.85));   // saw-tooth ratchet
    cyl(W.iron, .03, .38, 0, 0, -.23, C.iron); cyl(W.iron, .046, .02, 0, 0, -.41, C.iron);                                               // shaft
    const dr = cyl(W.wood, RD, .15, 0, 0, DZ, tone(C.frame), 24); uvw(dr, (u, v) => [u * .6, v * .15]); for (const dz of [-.069, .069]) cyl(W.iron, .14, .012, 0, 0, DZ + dz, C.iron, 28);   // drum with flanges
  }
  // pawl: a bracket on the front beam, the lever rests with its tip on the teeth (it skips when turning counter-clockwise and holds the other way)
  const PV = new THREE.Vector2(.0662, .2253), LP = .17, ZPW = P.wheel.z - .052;
  box(S.iron, .07, .19, .014, PV.x, HB + PV.y - .06, ZPW - .023, C.iron, { c: .003, end: 1 }); box(S.iron, .11, .012, .06, PV.x, HB + .126, ZBF, C.iron, { c: .003, end: 1 }); cyl(S.iron, .012, .05, PV.x, HB + PV.y, ZPW - .008, C.iron, 10);

  // ── WATER GAUGE ────────────────────────────────────────────────────────────────────────────────────────────────────────
  const IN = PM.IN, YB = -.38, YT = 1.70, HPo = YT - YB, PR = .045, TWp = 512, THp = 4096, py = y => (YT - y) / HPo * THp, pm = THp / HPo;
  // the numbers use the pack's caption font (core/Montserrat.ttf) when it is installed, else a narrow system sans
  let font = 'Arial Narrow, Arial, sans-serif'; try { const f = new FontFace('PolderGauge', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); font = 'PolderGauge, ' + font; } catch (e) { console.warn('polder_sluice: gauge font not loaded, using a system font'); }
  const poleTex = canvasTex(TWp, THp, (g, w, h) => {
    const r = rng(8), rect = (y0, y1, c) => { g.fillStyle = c; g.fillRect(0, py(y1), w, py(y0) - py(y1)); };
    g.fillStyle = '#b08350'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(70,40,15,${.06 + r() * .14})`; g.lineWidth = 1 + r() * 4; const x = r() * w, y = r() * h, l = 200 + r() * 900; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * 8, y + l); g.stroke(); }
    rect(YB, 3.2 * IN, '#3b2e24');                                                                                       // tarred foot
    [[4, 12, PAL.red], [12, 20, PAL.white], [20, 28, PAL.red], [28, 36, PAL.white], [36, 44, PAL.red], [44, 52, PAL.white]].forEach(([a, b, c]) => rect(a * IN, b * IN, c));
    for (const m of [4, 8, 12, 16, 20, 28, 36, 44, 52]) rect(m * IN - .003, m * IN + .003, PAL.ink);                         // marks: the line centre exactly at the height of the mark
    g.fillStyle = PAL.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `800 ${Math.round(.046 / .7 * pm)}px ${font}`;
    for (const m of PM.MARKS) { g.save(); g.translate(w / 2, py(m * IN + .011)); g.scale(.68, 1); g.fillText(String(m), 0, 0); g.restore(); }   // each number sits just ABOVE its mark (water on the mark does not hide the number)
  });
  const mPole = paint(new THREE.MeshStandardMaterial({ map: poleTex, roughness: .82 }), { vary: .04, scale: 9 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, HPo, 28, 1, true, -PI, 2 * PI), mPole); pole.position.set(P.pole.x, (YT + YB) / 2, P.pole.z); pole.rotation.y = Math.atan2(-.35, .94); pole.castShadow = pole.receiveShadow = true;
  { const g = new THREE.LatheGeometry([[PR, 0], [PR - .003, .012], [PR - .012, .021], [0, .025]].map(p => new THREE.Vector2(p[0], p[1])), 20); S.wood.add(g, mat(P.pole.x, YT, P.pole.z), tone(C.plank, .03));
    const b = new THREE.LatheGeometry([[PR, -.02], [PR + .005, -.018], [PR + .005, .018], [PR, .02]].map(p => new THREE.Vector2(p[0], p[1])), 20); S.iron.add(b, mat(P.pole.x, YT - .07, P.pole.z), C.iron); }

  // ── materials and assembly ─────────────────────────────────────────────────────────────────────────────────────────────
  const grain = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = 'rgb(232,232,232)'; g.fillRect(0, 0, w, h); const r = rng(77);
    const line = (y, a, lw, c) => { const ph = r() * 6.283, am = 1 + r() * 5, fr = 1 + Math.floor(r() * 2); g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = lw;
      for (const oo of [-h, 0, h]) { g.beginPath(); for (let x = -16; x <= w + 16; x += 16) { const yy = y + oo + Math.sin(x / w * 6.2832 * fr + ph) * am; x === -16 ? g.moveTo(x, yy) : g.lineTo(x, yy); } g.stroke(); } };
    for (let i = 0; i < 9; i++) line(r() * h, .10 + r() * .08, 14 + r() * 26, r() < .5 ? '80,45,15' : '255,250,235');
    for (let i = 0; i < 40; i++) line(r() * h, .08 + r() * .18, .8 + r() * 2.2, '60,32,12');
  }, { repeat: true }); grain.repeat.set(1 / .9, 1 / .3);
  const wetW = WET + org.y;   // the wet line is computed in world space
  const M = {
    brick: paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93 }), { vary: .07, scale: 5, wetY: wetW }),
    mortar: paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), { vary: .05, scale: 9, wetY: wetW }),
    stone: paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { vary: .10, scale: 2.4, wetY: wetW }),
    wood: paint(new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: .85 }), { vary: .05, scale: 2.2 }),
    iron: paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .3 }), { vary: .08, scale: 14 }),
    misc: paint(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { vary: .04, scale: 6 }),
  };
  const root = new THREE.Group(), gate = new THREE.Group(), wheel = new THREE.Group(); root.name = 'polderSluice'; wheel.position.copy(P.wheel);
  root.position.copy(org); root.rotation.y = o.rot || 0;
  const fill = (grp, set) => { for (const k of Object.keys(set)) { const m = set[k].mesh(M[k]); if (m) grp.add(m); } };
  fill(root, S); fill(gate, G); fill(wheel, W); root.add(gate, wheel, pole);
  const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const pawl = new THREE.Mesh(tint(cbox(LP + .02, .03, .012, .004).translate(-(LP + .02) / 2 + .01, 0, 0), C.iron), M.iron); pawl.position.set(PV.x, HB + PV.y, ZPW); pawl.castShadow = pawl.receiveShadow = true; root.add(pawl);
  // chain: links along the path (vertical from the eye of the gate to the tangent of the drum, then a helix around the drum); its length "winds up" as the gate rises
  const LA = .012, LB = .012, LW = .006, PITCH = 2 * (LA + LB) - 2 * LW, NL = 40, S0 = .036, PZ = .034;
  const chain = new THREE.InstancedMesh(tint(new THREE.TubeGeometry(new Stadium(LA, LB), 20, LW, 6, true), new THREE.Color(1, 1, 1)), M.iron, NL); chain.castShadow = chain.receiveShadow = true; chain.frustumCulled = false; root.add(chain);
  const cc = new THREE.Color(); for (let i = 0; i < NL; i++) chain.setColorAt(i, cc.copy(C.iron).multiplyScalar(.85 + R() * .3)); const dm = new THREE.Object3D(), jit = Array.from({ length: NL }, () => (R() - .5) * .3);
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(2 * XI, 1.3), new THREE.MeshBasicMaterial({ color: 0x030405 })); cap.position.set(0, .6, ZT + .02); root.add(cap);   // dark end of the culvert
  const lan = new THREE.Group(), LN = { iron: new Bucket(), misc: new Bucket() }; lan.position.set(.97, HB - .14, GZ + .1225); root.add(lan);                             // lantern on the hook (sways a little)
  LN.iron.add(new THREE.TorusGeometry(.018, .004, 6, 12), mat(0, -.018, 0), C.iron); LN.iron.add(new THREE.ConeGeometry(.092, .06, 4), mat(0, -.07, 0, 0, PI / 4), C.iron);
  box(LN.iron, .135, .012, .135, 0, -.106, 0, C.iron, { c: .003, end: 1 }); box(LN.iron, .135, .02, .135, 0, -.31, 0, C.iron, { c: .004, end: 1 }); box(LN.misc, .10, .19, .10, 0, -.205, 0, C.glass, { c: .004, end: 1 });
  for (const sx of S2) for (const zParam of S2) box(LN.iron, .012, .19, .012, sx * .056, -.205, zParam * .056, C.iron, { c: .002, end: 1 });
  fill(lan, LN);
  const nParts = [S, G, W, LN].reduce((n, set) => n + Object.values(set).reduce((m, b) => m + b.g.length, 0), 0) + NL + 3;   // number of separate parts (bricks, planks, fittings, links…)
  ctx.scene.add(root);

  let open = o.open ?? 1, th = o.wheel ?? 0;
  function pose() {
    const lift = open * GH; wheel.rotation.z = th; gate.position.y = lift;
    const yE = EYE + lift, Lh = HB - yE;
    for (let i = 0; i < NL; i++) { const s = S0 + i * PITCH, odd = i & 1;
      if (s <= Lh) { dm.position.set(XCH, yE + s, ZCH); dm.rotation.set(0, (odd ? PI / 2 : 0) + jit[i], 0, 'ZYX'); }
      else { const a = (s - Lh) / RM, rc = lerp(RM, RD + (odd ? .007 : .018), Math.min(1, a * 2)); dm.position.set(Math.cos(a) * rc, HB + Math.sin(a) * rc, ZCH - a / (2 * PI) * PZ); dm.rotation.set(0, odd ? PI / 2 : 0, a, 'ZYX'); }
      dm.updateMatrix(); chain.setMatrixAt(i, dm.matrix); }
    chain.instanceMatrix.needsUpdate = true;
    // pawl: the tip follows the tooth profile (two circles: the profile radius around the wheel centre, the lever length around the pivot)
    const fr = ((2 * PI / 3 - th) * NT / (2 * PI)) % 1, rc = GR0 + (GR1 - GR0) * (1 - (fr < 0 ? fr + 1 : fr)) + .012, d = PV.length(), a = (rc * rc - LP * LP + d * d) / (2 * d), h = Math.sqrt(Math.max(rc * rc - a * a, 0));
    const tx = PV.x / d * a - PV.y / d * h, ty = PV.y / d * a + PV.x / d * h; pawl.rotation.z = Math.atan2(ty - PV.y, tx - PV.x) + PI;
  }
  pose();
  const _v = new THREE.Vector3();
  return { group: root, parts: nParts, mouth: { x0: -TW, x1: TW, y0: SILL, y1: SILL + GH, z: ZH }, wetY: WET,
    set(s = {}) { if (s.open != null) open = Math.min(1, Math.max(0, s.open)); if (s.wheel != null) th = s.wheel; pose(); },
    update(t) { lan.rotation.z = .03 * Math.sin(t * 2.2 + .6) + .01 * Math.sin(t * 5.1); },
    // the handle nearest to a hand position (map coordinates, without origin / rotation); returns the middle of its grip in world space
    grip(hand, out = new THREE.Vector3()) { root.updateMatrixWorld(true); let best = 1e9;
      for (let k = 0; k < 8; k++) { const a = SP0 + k * PI / 4; _v.set(Math.cos(a) * P.wheelR, Math.sin(a) * P.wheelR, 0).applyMatrix4(wheel.matrix); const dd = Math.hypot(_v.x - hand.x, _v.y - hand.y); if (dd < best) { best = dd; out.copy(_v); } }
      return out.applyMatrix4(root.matrixWorld); } };
}
