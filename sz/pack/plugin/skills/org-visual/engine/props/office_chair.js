// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/office_chair.js: executive chair (tall cognac leather) and a black leather biker jacket draped over the backrest (an empty-chair shot).
// Chair: backrest with six quilted horizontal channels and side bolsters, piped seat cushion, padded armrests on polished aluminium brackets, gas lift with a cover,
// tilt mechanism with a lever, polished five-star base with twin-wheel casters. The chair faces north (-Z), the backrest is on +Z. Units: metres, base on y = 0.
// Jacket (the chair 'wears' it): collar over the top of the backrest, front panels with lapels hanging on the front of the backrest (toward the camera),
// asymmetric zip, zipped pockets, studs on the lapels, belt with a buckle, sleeves over the armrests with zips on the cuffs. Hidden by default (jacket.visible).
// API: buildChair(ctx, parent, { pos, yaw }) -> { C (group), BR (backrest), jacket } (pos default: the CEO desk chair in the headquarters, sets/hq_kit.js P.chair);
//   build(ctx, o) -> { group, chair, jacket } standalone at o.origin (world position of the base, default [0, 0, 0]), o.rot, o.jacket = true shows the jacket.
// Example: const c = await (await import('./office_chair.js')).build(ctx, { origin: [2, 0, -3000], rot: Math.PI, jacket: true });
import * as THREE from 'three';
import { mat, mesh, rrect, slab, rslab, pillow, sweep, curve3, rrectPts, shellGrid, lathe, merged, tg, metal, leather, V3 } from './office_kit.js';
import { P } from '../sets/hq_kit.js';

const BR_Y = .905, BR_Z = .29, BR_TILT = .14, BR_W = .56, BR_H = .78, BR_D = .1;      // backrest: centre, tilt, size
const SEAT_Y = .425;

export function buildChair(ctx, G, { pos = P.chair, yaw = 0 } = {}) {
  const C = new THREE.Group(); C.name = 'chair'; C.position.copy(pos); C.rotation.y = yaw; G.add(C);
  const cog = leather('#6e4a33', { rough: .5, ns: .5 }), cogD = leather('#4a3020', { rough: .55, ns: .4 }), pol = metal('#d4d7db', { rough: .3, metal: .95 }), blackP = mat('#17171a', .5), rub = mat('#1d1d20', .7), chrome = metal('#e1e3e6', { rough: .24, metal: 1 });
  // ── five-star base with casters ─
  mesh(lathe([[0, .135], [.03, .135], [.045, .128], [.052, .115], [.054, .095], [.05, .086], [0, .086]], 40), pol, C);
  const arms = [], casters = [], caps = [];
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + Math.PI / 10, dx = Math.sin(a), dz = Math.cos(a);
    const c = curve3([[dx * .03, .113, dz * .03], [dx * .14, .108, dz * .14], [dx * .25, .094, dz * .25], [dx * .315, .088, dz * .315]]);
    arms.push(sweep(c, 30, t => [.019 - t * .006, .023 - t * .007], { radial: 16, up: V3(0, 1, 0), sq: .62, caps: true }));
    arms.push(new THREE.CylinderGeometry(.019, .021, .03, 20).translate(dx * .315, .08, dz * .315));
    const tx = dx * .315, tz = dz * .315, ca = a + Math.PI / 2;   // caster: fork (trailing outward), two wheels on an axle across the arm
    const h = rslab(.034, .028, .05, .008, .004); h.translate(0, -.014, .012); h.rotateY(a); h.translate(tx, .063, tz); casters.push(h);
    for (const s of [-1, 1]) { const ox = Math.cos(a) * s * .021, oz = -Math.sin(a) * s * .021, wx = tx + ox + dx * .02, wz = tz + oz + dz * .02;
      casters.push(new THREE.CylinderGeometry(.026, .026, .015, 28).rotateZ(Math.PI / 2).rotateY(a).translate(wx, .026, wz));
      caps.push(new THREE.CylinderGeometry(.013, .013, .003, 20).rotateZ(Math.PI / 2).rotateY(a).translate(wx + Math.cos(a) * s * .008, .026, wz - Math.sin(a) * s * .008)); } }
  merged(arms, pol, C); merged(casters, rub, C); merged(caps, chrome, C);
  // ── gas lift with a telescopic cover, mechanism, lever ─
  mesh(lathe([[.036, .13], [.036, .19], [.033, .192], [.033, .245], [.03, .247], [.03, .29], [.0, .29]], 32), blackP, C);
  mesh(new THREE.CylinderGeometry(.0145, .0145, .06, 24).translate(0, .315, 0), chrome, C);
  mesh(rslab(.21, .045, .26, .02, .008), blackP, C).position.set(0, .335, .02);
  mesh(new THREE.CylinderGeometry(.022, .022, .05, 24).rotateX(Math.PI / 2).translate(0, .35, -.13), blackP, C);
  mesh(sweep(curve3([[.1, .35, -.02], [.17, .352, -.05], [.215, .36, -.085]]), 16, t => [.006, .012 + t * .008], { radial: 12, up: V3(0, 1, 0), caps: true }), blackP, C);
  // ── seat: shell, leather cushion, piping ─
  mesh(rslab(.5, .024, .48, .06, .008), blackP, C).position.set(0, .372, 0);
  mesh(pillow(.54, .088, .52, { e: .3, ey: .42, top: .014, front: .012 }), cog, C).position.set(0, SEAT_Y, -.005);
  { const pc = new THREE.CatmullRomCurve3(rrectPts(.522, .502, .075, 6, (a, b) => [a, SEAT_Y + .035, b - .005]), true, 'centripetal'); mesh(sweep(pc, 160, () => [.0042, .0042], { radial: 8, closed: true }), cogD, C); }
  // ── armrests: polished flat bracket (L) + padded rest ─
  for (const s of [-1, 1]) {
    const c = curve3([[s * .19, .372, .1], [s * .27, .374, .1], [s * .318, .4, .095], [s * .333, .47, .08], [s * .335, .56, .05], [s * .335, .61, .03]]);
    mesh(sweep(c, 40, () => [.022, .0068], { radial: 14, up: V3(0, 0, 1), sq: .7 }), pol, C);
    mesh(rslab(.062, .009, .27, .02, .003), pol, C).position.set(s * .335, .607, .0);
    mesh(pillow(.078, .04, .3, { e: .38, ey: .5, top: .004 }), cog, C).position.set(s * .335, .636, .0); }
  // ── backrest: frame (pillow), 6 channels, bolsters, rear piping; lumbar bar ─
  const BR = new THREE.Group(); BR.name = 'backrest'; BR.position.set(0, BR_Y, BR_Z); BR.rotation.x = BR_TILT; C.add(BR);
  mesh(pillow(BR_W, .64, BR_D, { e: .24, ey: .16, ws: 48, hs: 32 }), cog, BR).position.y = -.07;
  mesh(pillow(.5, .17, .112, { e: .3, ey: .4, ws: 40, hs: 20, front: .008 }), cog, BR).position.set(0, .307, -.004);                 // headrest
  const ch = []; for (let i = 0; i < 5; i++) ch.push(tg(pillow(.42, .118, .07, { e: .55, ey: .45, ws: 32, hs: 16, front: .006 }), 0, -.33 + (i + .5) * .11 + .002, -.042));
  merged(ch, cog, BR);
  for (const s of [-1, 1]) mesh(pillow(.075, .6, .105, { e: .34, ey: .14, ws: 24, hs: 32 }), cog, BR).position.set(s * .243, -.07, -.03);
  // stitching (lighter thread) along the top and bottom edge of every channel and of the headrest: the stitches sit on the pillow surface (analytic from the superellipsoid)
  { const front = (w, h, d, e, ey, fr, X, Y) => { const fx = 2 * X / w, fy = 2 * Y / h, xs = Math.sign(fx) * Math.pow(Math.abs(fx), 1 / e), ys = Math.sign(fy) * Math.pow(Math.abs(fy), 1 / ey);
      const zs = Math.sqrt(Math.max(0, 1 - xs * xs - ys * ys)), fz = Math.pow(zs, e), ky = (1 - fx * fx) * (1 - fy * fy); return -(fz * d / 2 + fr * ky * fz); };
    const st = new THREE.InstancedMesh(new THREE.BoxGeometry(.0042, .0009, .0009), mat('#d2ae84', .7), 900), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(); let k = 0;
    const line = (cy, cz, w, h, d, e, ey, fr, Y, x0, x1) => { for (let x = x0; x <= x1 && k < 900; x += .0072) { const z = front(w, h, d, e, ey, fr, x, Y), z2 = front(w, h, d, e, ey, fr, x, Y + Math.sign(Y) * .002);
        e3.set((Y > 0 ? -1 : 1) * Math.atan2(Math.abs(z2 - z), .002), 0, 0); q.setFromEuler(e3); M4.compose(V3(x, cy + Y, cz + z - .0004), q, V3(1, 1, 1)); st.setMatrixAt(k++, M4); } };
    for (let i = 0; i < 5; i++) { const cy = -.33 + (i + .5) * .11 + .002; for (const Y of [-.042, .042]) line(cy, -.042, .42, .118, .07, .55, .45, .006, Y, -.19, .19); }
    for (const Y of [-.058, .058]) line(.307, -.004, .5, .17, .112, .3, .4, .008, Y, -.2, .2);
    st.count = k; st.castShadow = false; st.receiveShadow = true; BR.add(st); }
  { const bc = new THREE.CatmullRomCurve3(rrectPts(BR_W - .05, .59, .07, 6, (a, b) => [a, b - .07, BR_D / 2 - .004]), true, 'centripetal'); mesh(sweep(bc, 200, () => [.0038, .0038], { radial: 8, closed: true }), cogD, BR);
    const hc = new THREE.CatmullRomCurve3(rrectPts(.47, .14, .05, 6, (a, b) => [a, b + .307, -.06]), true, 'centripetal'); mesh(sweep(hc, 120, () => [.0034, .0034], { radial: 8, closed: true }), cogD, BR); }
  mesh(sweep(curve3([[0, .375, .11], [0, .44, .2], [0, .58, .3], [0, .7, .338]]), 30, t => [.032 - t * .006, .011], { radial: 14, up: V3(1, 0, 0), sq: .7 }), pol, C);
  { const pl = mesh(rslab(.12, .2, .012, .03, .004), pol, C); pl.position.set(0, .62, .335); pl.rotation.x = BR_TILT; }
  C.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const jacket = buildJacket(ctx, C, BR);
  return { C, BR, jacket };
}

// ── jacket ──────────────────────────────────────────────────────────────────
// layout (backrest local coordinates): x right, y up, -z = front. Front surface of the channels about z -0.083, bolsters -0.085, top of the frame y 0.39.
function buildJacket(ctx, C, BR) {
  const J = new THREE.Group(); J.name = 'jacket'; J.visible = false; C.add(J);
  const JB = new THREE.Group(); JB.position.copy(BR.position); JB.rotation.copy(BR.rotation); J.add(JB);
  const lea = leather('#1b1a1d', { rough: .42, ns: .5, rep: 22 }), lea2 = leather('#1f1e21', { rough: .5, ns: .7, rep: 22 }), chrome = metal('#d6d9dd', { rough: .26, metal: 1 }), zipM = metal('#9ea3a9', { rough: .36, metal: .9 }), lining = mat('#2a1f24', .8);
  const TH = .0055, Y0 = .352, LEN = .56;
  const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // front panel (s = +1 right in x > 0, -1 left): u 0 = side (wrapped around the bolster), u 1 = inner edge (zip); v 0 = top, v 1 = hem
  const panel = s => { const n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    const f = (u, v, out) => { const y = Y0 - v * LEN, xin = .072 + .028 * (1 - v) ** 2 + (s < 0 ? .012 * v : 0), W = .255 - xin;
      let x, z; if (u < .2) { const th = (1 - u / .2) * Math.PI / 2; x = .255 + .045 * Math.sin(th); z = -.045 - .052 * Math.cos(th); }
      else { const k = (u - .2) / .8; x = .255 - W * k; z = -.097 - .004 * Math.sin(k * Math.PI); }
      const fold = (.004 + .02 * v * v) * (.5 + .5 * Math.sin(x * 74 + s * 1.7 + v * 2.6)) + .006 * v * (.5 + .5 * Math.sin(x * 31 + s * 3 + v * 4)) + .005 * (1 - v) * (.5 + .5 * Math.cos((y + .33) / .11 * 6.2832)) + .012 * v * v * v;
      const flare = .012 * v * v * (u < .3 ? 1 - u / .3 : 0);
      out.set(s * (x + flare), y, z - fold * (u > .15 ? 1 : u / .15)); return out; };
    const nrm = (u, v, out) => { f(Math.min(1, u + .002), v, a); f(Math.max(0, u - .002), v, b); a.sub(b); f(u, Math.min(1, v + .002), b); f(u, Math.max(0, v - .002), n); b.sub(n); out.crossVectors(a, b).normalize(); f(u, v, a); if (out.x * a.x + out.z * a.z < 0) out.negate(); return out; };
    return { f, nrm }; };
  const PR = panel(1), PL = panel(-1), tmp = new THREE.Vector3(), nn = new THREE.Vector3();
  const on = (pn, u, v, off) => { pn.f(u, v, tmp); pn.nrm(u, v, nn); return tmp.clone().addScaledVector(nn, off); };
  const parts = [], hard = [];
  for (const [pn, s] of [[PR, 1], [PL, -1]]) { const g = shellGrid(26, 30, (u, v, o) => pn.f(s > 0 ? u : 1 - u, v, o), TH); parts.push(g); }
  // yoke over the top of the backrest (back panel + shoulders): x across, profile (y, z) from the back hem over the top to the front
  { const prof = curve3([[-.2, .07], [.08, .068], [.3, .066], [.375, .054], [.405, .028], [.414, -.004], [.406, -.044], [.386, -.078], [Y0, -.098]].map(([y, z]) => [0, y, z]));
    const p = new THREE.Vector3(); parts.push(shellGrid(28, 30, (u, v, o) => { const x = (u - .5) * .6, ax = Math.abs(x); prof.getPointAt(v, p); const wrap = sst(.24, .3, ax), fold = .004 * (1 - v) * (.5 + .5 * Math.sin(x * 70));
      return o.set(x * (1 - .06 * wrap), p.y - .05 * wrap * (v > .4 ? 1 : .4) * sst(.2, .5, v), p.z + (p.z > 0 ? fold : -fold) + (p.z > 0 ? .006 : -.004) * wrap); }, TH)); }
  // lapels (folded out, on top of the front panels) and the collar over the top of the backrest
  const lapW = b => .44 * Math.pow(1 - b, .75) + .06;
  for (const [pn, s] of [[PR, 1], [PL, -1]]) {
    parts.push(shellGrid(10, 14, (a, b, o) => { const u = 1 - a * lapW(b) * (b < .12 ? .55 + b / .12 * .45 : 1), v = b * .42; pn.f(u, v, o); pn.nrm(u, v, nn); return o.addScaledVector(nn, .0075 + .004 * (1 - b)); }, TH));
    for (const b of [.3, .62]) { const p = on(pn, 1 - lapW(b) * .78, b * .42, .0125); pn.nrm(1 - lapW(b) * .78, b * .42, nn); hard.push(new THREE.CylinderGeometry(.0062, .0068, .004, 20).rotateX(Math.PI / 2).lookAt(nn).translate(p.x, p.y, p.z)); } }
  { const col = curve3([[-.112, .345, -.111], [-.142, .382, -.088], [-.156, .41, -.05], [-.13, .425, -.008], [-.07, .429, .018], [0, .43, .024], [.07, .429, .018], [.13, .425, -.008], [.156, .41, -.05], [.142, .382, -.088], [.112, .345, -.111]]);
    const ctr = V3(0, .25, 0); parts.push(sweep(col, 80, t => [.0075, .036 - .01 * Math.abs(t - .5)], { radial: 16, up: t => col.getPointAt(t).clone().sub(ctr).normalize(), sq: .5, caps: true })); }
  // belt (both panels) and buckle; epaulettes
  for (const [pn, s] of [[PR, 1], [PL, -1]]) { parts.push(shellGrid(22, 3, (a, b, o) => { const u = .18 + a * .8, v = .875 + b * .07; pn.f(u, v, o); pn.nrm(u, v, nn); return o.addScaledVector(nn, .0058); }, .0045)); }
  { const p = on(PL, .985, .91, .012); PL.nrm(.985, .91, nn); const sh = rrect(.05, .046, .006); sh.holes.push(rrect(.034, .03, .003, new THREE.Path()));
    hard.push(slab(sh, .005, .0015).rotateX(Math.PI / 2).lookAt(nn).translate(p.x, p.y, p.z));
    const p2 = on(PL, .985, .91, .0165); hard.push(new THREE.CylinderGeometry(.0022, .0022, .036, 8).rotateZ(Math.PI / 2).translate(p2.x, p2.y, p2.z)); }
  for (const s of [-1, 1]) { parts.push(tg(rslab(.11, .006, .034, .012, .002), s * .17, .419, -.012, 0, 0, s * -.05)); hard.push(new THREE.CylinderGeometry(.0058, .0064, .004, 18).translate(s * .225, .424, -.012)); }
  // zips: main (along the inner edges), pockets (slanted), chest pocket; slider with a pull at the bottom of the left panel
  const zip = (pn, u0, v0, u1, v1, w = .0042) => { const pts = []; for (let i = 0; i <= 12; i++) { const k = i / 12; pts.push(on(pn, u0 + (u1 - u0) * k, v0 + (v1 - v0) * k, TH / 2 + .0016)); } return sweep(curve3(pts), 40, () => [.0017, w], { radial: 8, up: t => { const k = t; pn.nrm(u0 + (u1 - u0) * k, v0 + (v1 - v0) * k, nn); return nn.clone(); } }); };
  const zips = []; for (const pn of [PR, PL]) zips.push(zip(pn, .985, .38, .985, .975, .0036));
  zips.push(zip(PL, .35, .5, .68, .78, .003), zip(PR, .68, .52, .38, .76, .003), zip(PL, .4, .2, .62, .2, .0028));
  { const p = on(PL, .975, .955, .0075); hard.push(rslab(.011, .022, .0045, .003, .0012).translate(p.x, p.y - .011, p.z - .002)); const q = on(PL, .975, .985, .009); hard.push(rslab(.008, .026, .003, .003, .001).rotateX(.25).translate(q.x, q.y - .024, q.z - .004)); }
  for (const [pn, u, v] of [[PL, .68, .78], [PR, .38, .76], [PL, .62, .2]]) { const q = on(pn, u, v, .0075); hard.push(rslab(.007, .02, .0025, .002, .0008).translate(q.x, q.y - .02, q.z - .002)); }
  // sleeves (chair coordinates): from the shoulder down beside the backrest, over the armrest pad, the cuff hangs in front of the armrest
  const sleeves = [], cuffs = [], hardJ = [];
  for (const s of [-1, 1]) { const sh = V3(s * .262, .332, .004).applyEuler(BR.rotation).add(BR.position);
    // down beside the bolster from the shoulder, lands on the back of the armrest pad, bends over its outer edge and the forearm hangs outside
    const c = curve3([[sh.x, sh.y, sh.z], [s * .318, 1.1, .29], [s * .335, .93, .235], [s * .34, .78, .17], [s * .345, .7, .1], [s * .372, .684, .05], [s * .408, .64, .025], [s * .425, .56, .012], [s * .428, .47, .006]], false, .5);
    const fl = t => sst(.45, .53, t) * (1 - sst(.6, .68, t)), up = t => { const w = fl(t); return V3(0, w, -(1 - w)).normalize(); };
    const r = t => { const base = .057 - .016 * t, f = fl(t), cuff = 1 + .07 * sst(.915, .93, t); return [base * (1 - .45 * f) * cuff, base * (1 + .1 * f) * .88 * cuff]; };
    const ring = (t, c0, w) => Math.exp(-(((t - c0) / w) ** 2));
    const wob = (t, a) => .11 * ring(t, .07, .025) * (.6 + .4 * Math.sin(a * 3 + 1)) + .09 * ring(t, .48, .03) * (.5 + .5 * Math.sin(a * 2 + s)) + .1 * ring(t, .64, .03) * (.6 + .4 * Math.sin(a * 3 + 2))
      + .07 * ring(t, .76, .02) + .05 * ring(t, .85, .02) * Math.sin(a * 2) + .035 * Math.sin(a * 2 + t * 23) * Math.sin(t * 61) + .03 * Math.sin(a * 5 + t * 40) * (1 - fl(t));
    sleeves.push(sweep(c, 120, r, { radial: 26, up, wob, caps: false }));
    // cuff: dark lining at the end, a zip along the outside of the last 9 cm
    const e = c.getPointAt(1), te = c.getTangentAt(1), rr0 = r(1); cuffs.push(new THREE.CircleGeometry(Math.min(rr0[0], rr0[1]) * .95, 20).lookAt(te).translate(e.x - te.x * .004, e.y - te.y * .004, e.z - te.z * .004));
    const zp = []; for (let i = 0; i <= 8; i++) { const t = .86 + i / 8 * .14, p = c.getPointAt(t), tg2 = c.getTangentAt(t), side = V3(s, 0, 0).addScaledVector(tg2, -tg2.x * s).normalize(), rr = r(t); zp.push(p.clone().addScaledVector(side, rr[1] * 1.0)); }
    hardJ.push(sweep(curve3(zp), 20, () => [.0016, .0038], { radial: 8, up: V3(s, 0, 0) })); }
  merged(parts, lea, JB); merged(sleeves, lea2, J); merged(cuffs, lining, J, { cast: false }); merged(hard, chrome, JB); merged(zips, zipM, JB); merged(hardJ, zipM, J);
  J.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return J;
}

// standalone chair at o.origin (world position of the base) with o.rot; o.jacket = true shows the jacket
export async function build(ctx, o = {}) {
  const g = new THREE.Group(); g.name = 'office_chair'; ctx.scene.add(g); const org = o.origin || [0, 0, 0];
  const ch = buildChair(ctx, g, { pos: new THREE.Vector3(0, 0, 0) }); ch.jacket.visible = !!o.jacket;
  g.position.set(org[0], org[1] || 0, org[2]); g.rotation.y = o.rot || 0; g.updateMatrixWorld(true);
  return { group: g, chair: ch.C, backrest: ch.BR, jacket: ch.jacket, update() {} };
}
