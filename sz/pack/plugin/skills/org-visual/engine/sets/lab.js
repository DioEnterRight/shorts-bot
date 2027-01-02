// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/lab.js: 1940s field laboratory (army plank hut) with a work bench under a window with a blind, a hook rail over the bench, shelves of jars and bottles,
// stencilled crates, an enamel ice chest, a chalkboard sketch, a wall clock, a magnifier lamp on an arm and a green pendant lamp. Interior, inside 6.5 x 4.6 m, walls 2.8 m,
// gable roof with the ridge along Z. Local axes: floor centre = 0, Y up, the window wall is at -Z; the +Z side is OPEN (the floor runs on to z = +6.3) and the cameras stand there looking to -Z.
// Light: state 'lab' (registered by sets/lab_kit.js) with ctx.setState('lab', true): the sun shines through the blind toward the camera (stripes, rays and dust drawn with ctx.keepAlpha),
// warm interior environment light ctx.envs.lab_in (made here), the pendant lamp and the magnifier ring light scale with U.lamps. No sky needed (a painted desert sits behind the window).
// build(ctx, o) -> { group, update(t), spots, cams, fitShadow(on), lights }. Options: o.origin = [x, y, z] (default lab_kit ORIGIN), o.rot = Y rotation,
//   o.theme ('bats' = the story preset: bat chalkboard and BATS crates; used for the before/after renders), o.board ('trajectory' default chalk sketch | 'bats'),
//   o.crateLabel (crate stencil, default 'SUPPLIES'; '' = none),
//   o.trayProp = module path of a small prop laid out in the trays (e.g. a bomb prop; its build(ctx) must return { group }; default / missing -> neutral canisters).
//   spots (WORLD): hooks[8] (bottom of each hook on the rail), techs[2] (worker marks), workSpot (0.25 m in front of hook 3, 0.11 m below it), lamp (magnifier centre), trays[3], bench.
//   cams (WORLD) { wide, macro, hooks, wideBoth, bench, left, right }: [x, y, z, tx, ty, tz, fov]. fitShadow(true) narrows the sun shadow map to the hut (sharp blind stripes); call it after ctx.setState.
// Example: const lab = await build(ctx); ctx.setState('lab', true); lab.fitShadow(true); ctx.setCam(...lab.cams.wideBoth.slice(0, 3), lab.cams.wideBoth.slice(3, 6), lab.cams.wideBoth[6]);
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as L from '../core/layout.js';
import { rng, lerp, clamp, canvasTex } from '../core/util.js';
import { Geo, TM, lin, mul, mix3, woodTex, stencilTex, interiorEnv, instanceGroup, ORIGIN, LAB, RAIL, TECHS, PAL, STATE, registerLabState } from './lab_kit.js';

const LB = LAB, HW = LB.w / 2, HD = LB.d / 2, WH = LB.h, RIDGE = 1.25, ZS = 6.3, BZ = LB.bench.z, BH = LB.bench.h, BW = LB.bench.w, BD = LB.bench.d, RZ = -1.45;
const WX = [-1.55, -.05], WY = [1.22, 2.32], PI = Math.PI, TAU = PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const W0 = lin(PAL.wood), WD = lin(PAL.woodDark), WL = lin(PAL.woodLight), PINE = lin('#b99c70'), IRON = lin('#2b2a28'), STEEL = lin('#9a9c98'), CREAM = lin('#ded3b4'), ENAMEL = lin('#e6e0d0'), OLIVE = lin('#5e5d40');

export async function build(ctx, o = {}) {
  const bats = o.theme === 'bats', board = o.board || (bats ? 'bats' : 'trajectory'), crateLabel = o.crateLabel ?? (bats ? 'BATS' : 'SUPPLIES');
  const { scene, U } = ctx, R = rng(3636), g = new THREE.Group(), org = o.origin || ORIGIN, rot = o.rot || 0; g.name = 'lab'; g.position.set(org[0], org[1], org[2]); g.rotation.y = rot; scene.add(g); g.updateMatrixWorld(true);
  registerLabState(L); interiorEnv(ctx); if (ctx.state() === 'lab_in') scene.environment = ctx.envs.lab_in;
  const GW = new Geo(), GP = new Geo(), GI = new Geo(), GG = new Geo(), GL = new Geo();   // wood, lacquer and enamel (smooth), iron, glass, stencil lettering
  const wcol = (k = 1, warm = 0) => mul(mix3(mix3(mix3(W0, WD, R() * .85), WL, R() * .6), PINE, warm), lerp(.74, 1.18, R()) * k);
  const tall = (x, z, sx, zParam, top, k = 1) => { const c = lerp(.8, top - .7, R()); bx(GW, x, c / 2, z, sx, c - .004, zParam, wcol(k)); bx(GW, x, (c + top) / 2, z, sx, top - c - .004, zParam, wcol(k)); };     // a plank made of two pieces (cross joint)
  const NG = { z: new THREE.CylinderGeometry(.006, .006, .004, 6).rotateX(PI / 2), x: new THREE.CylinderGeometry(.006, .006, .004, 6).rotateZ(PI / 2) };
  const nails = (ax, x, z, ys) => { for (const y of ys) GI.add(NG[ax], TM(x + (ax === 'z' ? (R() - .5) * .04 : 0), y + (R() - .5) * .02, z + (ax === 'x' ? (R() - .5) * .04 : 0)), IRON); };
  const bx = (G, x, y, z, sx, sy, zParam, col, { ry = 0, rx = 0, rz = 0, b = .006 } = {}) => G.box(TM(x, y, z, ry, rx, rz), sx, sy, zParam, b, col, { uo: R() * 7, vo: R() * 7 });
  const rod = (G, a, b, r, col, seg = 8) => { const d = b.clone().sub(a), len = d.length(), M = new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()), V3(1, 1, 1)); G.add(new THREE.CylinderGeometry(r, r, len, seg), M, col); };
  const cyl = (G, x, y, z, r0, r1, h, col, seg = 20) => G.add(new THREE.CylinderGeometry(r1, r0, h, seg), TM(x, y + h / 2, z), col);   // cylinder standing on y

  // ── FLOOR: planks along Z (toward the window), continuing past the open side ───────────
  for (let x = -HW; x < HW - .01;) { const w = HW - x < .26 ? HW - x : lerp(.16, .22, R()); let z = -HD; while (z < ZS - .01) { const l = ZS - z < 3.2 ? ZS - z : lerp(1.7, 2.9, R()); bx(GW, x + w / 2, -.02, z + l / 2, w - .008, .04, l - .006, wcol(.74), { b: .004 }); z += l; } x += w; }
  bx(GP, 0, -.07, (ZS - HD) / 2, LB.w + .5, .05, ZS + HD + .5, lin('#17110c'));
  // ── WALLS: vertical planks with an opaque layer behind them; timber frame inside ─
  const topN = x => WH + RIDGE * (1 - Math.abs(x) / HW), strip = (a, b, f) => { for (let x = a; x < b - .01;) { const w = b - x < .25 ? b - x : lerp(.16, .21, R()); f(x + w / 2, w); x += w; } };
  strip(-HW, WX[0], (x, w) => { tall(x, -HD - .015, w - .009, .03, topN(x)); nails('z', x, -HD + .001, [.25, 1.12, 2.1, 2.7]); });
  strip(WX[0], WX[1], (x, w) => { bx(GW, x, WY[0] / 2, -HD - .015, w - .009, WY[0], .03, wcol()); bx(GW, x, (WY[1] + topN(x)) / 2, -HD - .015, w - .009, topN(x) - WY[1], .03, wcol()); nails('z', x, -HD + .001, [.25, 1.08, 2.7]); });
  strip(WX[1], HW, (x, w) => { tall(x, -HD - .015, w - .009, .03, topN(x)); nails('z', x, -HD + .001, [.25, 1.12, 2.1, 2.7]); });
  for (const sx of [-1, 1]) { strip(-HD, HD, (z, w) => { tall(sx * (HW + .015), z, .03, w - .009, WH, .95); nails('x', sx * (HW - .001), z, [.25, 1.2, 2.1, 2.66]); }); bx(GP, sx * (HW + .06), WH / 2, 0, .04, WH + .2, LB.d + .3, lin('#120d09'));
    for (const z of [-2.24, -.75, .75, 2.24]) bx(GW, sx * (HW - .045), WH / 2, z, .09, WH, .09, wcol(.9), { b: .008 }); bx(GW, sx * (HW - .04), 1.2, 0, .05, .09, LB.d, wcol(.9)); bx(GW, sx * (HW - .06), WH - .06, 0, .12, .12, LB.d, wcol(.85), { b: .01 }); }
  const dk = lin('#120d09'), zb = -HD - .055; bx(GP, (-HW + WX[0]) / 2 - .1, 2.1, zb, WX[0] + HW + .2, 4.4, .04, dk); bx(GP, (HW + WX[1]) / 2 + .1, 2.1, zb, HW - WX[1] + .2, 4.4, .04, dk);
  bx(GP, (WX[0] + WX[1]) / 2, WY[0] / 2 - .05, zb, WX[1] - WX[0], WY[0] + .1, .04, dk); bx(GP, (WX[0] + WX[1]) / 2, (WY[1] + 4.3) / 2, zb, WX[1] - WX[0], 4.3 - WY[1], .04, dk);
  for (const x of [-3.2, WX[0] - .05, WX[1] + .05, 1.95, 3.2]) bx(GW, x, WH / 2, -HD + .045, .09, WH, .09, wcol(.9), { b: .008 });
  bx(GW, 0, WH - .05, -HD + .06, LB.w, .16, .12, wcol(.82), { b: .012 }); bx(GW, (WX[1] + .05 + 3.2) / 2, 1.12, -HD + .04, 3.2 - WX[1] - .05, .09, .05, wcol(.9)); bx(GW, (-3.2 + WX[0] - .05) / 2, 1.12, -HD + .04, WX[0] - .05 + 3.2, .09, .05, wcol(.9));
  // ── ROOF: rafters, ridge beam, plank sheathing, tie beams with king post and struts ─
  const ang = Math.atan2(RIDGE, HW), sl = Math.hypot(RIDGE, HW), ca = Math.cos(ang), sa = Math.sin(ang);
  for (const sx of [-1, 1]) { for (let k = 0; k < 6; k++) bx(GW, sx * (HW / 2 + .02), WH + RIDGE / 2 - .1, lerp(-2.2, 2.2, k / 5), sl + .1, .16, .07, wcol(.8), { rz: -sx * ang, b: .008 });
    for (let s = .02; s < sl + .1; s += .2) { const x = sx * (HW + .02 - (s + .1) * ca), y = WH + (s + .1) * sa + .005, zc = lerp(-.6, .6, R()); bx(GW, x, y, (-HD - .1 + zc) / 2, .188, .025, zc + HD + .1, wcol(.62), { rz: -sx * ang, b: .003 }); bx(GW, x, y, (HD + .1 + zc) / 2, .188, .025, HD + .1 - zc, wcol(.62), { rz: -sx * ang, b: .003 }); }
    bx(GP, sx * (HW / 2 + .03), WH + RIDGE / 2 + .1, 0, sl + .3, .03, LB.d + .4, dk, { rz: -sx * ang }); }
  bx(GW, 0, WH + RIDGE - .16, 0, .08, .2, LB.d + .1, wcol(.8), { b: .01 });
  for (const z of [-.75, .75, 2.22]) { bx(GW, 0, WH - .05, z, LB.w, .18, .13, wcol(.84), { b: .012 }); bx(GW, 0, WH + RIDGE / 2 - .1, z, .1, RIDGE - .22, .1, wcol(.84), { b: .008 });
    for (const sx of [-1, 1]) bx(GW, sx * .88, WH + .32, z, 1.56, .08, .08, wcol(.84), { rz: sx * .31, b: .008 }); }

  // ── WINDOW: frame, mullions, sill, blind (upper 60 %), milky glass; a bright desert outside ─
  const wxc = (WX[0] + WX[1]) / 2, wyc = (WY[0] + WY[1]) / 2, ww = WX[1] - WX[0], wh = WY[1] - WY[0];
  for (const sx of [-1, 1]) bx(GW, wxc + sx * (ww / 2 + .03), wyc, -HD + .012, .075, wh + .15, .055, wcol(1.05), { b: .008 });
  bx(GW, wxc, WY[1] + .035, -HD + .012, ww + .14, .075, .055, wcol(1.05), { b: .008 }); bx(GW, wxc, WY[0] - .025, -HD + .05, ww + .2, .05, .15, wcol(1.05), { b: .01 });
  bx(GW, wxc, wyc, -HD - .012, .035, wh, .035, wcol(1)); bx(GW, wxc, wyc - .02, -HD - .012, ww, .035, .035, wcol(1));
  bx(GP, wxc, WY[1] - .03, -HD + .045, ww - .03, .045, .05, CREAM); for (let y = WY[1] - .075; y > 1.63; y -= .043) bx(GP, wxc, y, -HD + .045, ww - .05, .003, .037, mul(CREAM, lerp(.9, 1.05, R())), { rx: .62, b: .001 });
  bx(GP, wxc, 1.605, -HD + .045, ww - .05, .02, .03, CREAM); for (const sx of [-1, 1]) bx(GP, wxc + sx * (ww / 2 - .28), 1.95, -HD + .028, .005, .7, .004, mul(CREAM, .8), { b: .001 });
  { const sky = canvasTex(512, 384, (c, w, h) => { const hz = h * .56, gr = c.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#7fb0e6'); gr.addColorStop(.75, '#c9dcec'); gr.addColorStop(1, '#f3e6cc'); c.fillStyle = gr; c.fillRect(0, 0, w, hz);
      const gd = c.createLinearGradient(0, hz, 0, h); gd.addColorStop(0, '#e6cfa2'); gd.addColorStop(1, '#cfae78'); c.fillStyle = gd; c.fillRect(0, hz, w, h - hz); const Rm = rng(9);
      for (const [col, y0, a] of [['#d6bfa6', hz - 4, 20], ['#c39a76', hz + 4, 30]]) { c.fillStyle = col; let x = -20; while (x < w) { const mw = 50 + Rm() * 120, mh = 8 + Rm() * a; c.beginPath(); c.moveTo(x, y0 + 6); c.lineTo(x + 8, y0 - mh); c.lineTo(x + mw - 10, y0 - mh); c.lineTo(x + mw, y0 + 6); c.fill(); x += mw + 20 + Rm() * 90; } }
      c.fillStyle = '#8a8f5a'; for (let i = 0; i < 40; i++) c.fillRect(Rm() * w, hz + 14 + Rm() * (h - hz - 14), 5 + Rm() * 9, 3 + Rm() * 3); });
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color(1.45, 1.4, 1.3), toneMapped: false })); bd.position.set(wxc, 1.45, -HD - 1.7); g.add(bd);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#efe6d0', roughness: .25, opacity: .12, depthWrite: false }))); gl.position.set(wxc, wyc, -HD - .02); gl.renderOrder = 2; g.add(gl); }

  // ── WORK BENCH (LAB.bench): thick planks, legs, apron, low shelf; a stand with a rail and eight hooks ─
  for (let k = 0; k < 4; k++) { const z = BZ - BD / 2 + (k + .5) * BD / 4, cut = lerp(-.8, .8, R()); bx(GW, (-BW / 2 + cut) / 2, BH - .025, z, cut + BW / 2 - .004, .05, BD / 4 - .007, wcol(1.02, .55), { b: .007 }); bx(GW, (BW / 2 + cut) / 2, BH - .025, z, BW / 2 - cut - .004, .05, BD / 4 - .007, wcol(1.02, .55), { b: .007 }); }
  for (const x of [-2.1, -.7, .7, 2.1]) { for (const dz of [-.36, .36]) bx(GW, x, (BH - .05) / 2, BZ + dz, .085, BH - .05, .085, wcol(.9), { b: .008 }); bx(GW, x, .5, BZ, .05, .07, .64, wcol(.85)); }
  for (const dz of [-.385, .385]) bx(GW, 0, BH - .105, BZ + dz, BW - .1, .11, .03, wcol(.92)); for (let k = 0; k < 3; k++) bx(GW, 0, .24, BZ - .24 + k * .24, BW - .12, .025, .235, wcol(.85));
  bx(GW, 0, BH + .05, BZ - BD / 2 + .012, BW, .1, .022, wcol(.95));
  for (const sx of [-1, 1]) { bx(GW, sx * 1.88, BH + .55, RZ, .05, 1.1, .05, wcol(1), { b: .006 }); bx(GW, sx * 1.88, BH + .02, RZ, .16, .04, .16, wcol(.9)); bx(GW, sx * 1.74, 1.9, RZ, .3, .035, .035, wcol(.95), { rz: sx * .75 }); }
  bx(GW, 0, 2.0175, RZ, 3.95, .055, .045, wcol(1.05), { b: .008 });
  const hooks = [];
  for (let i = 0; i < 8; i++) { const x = lerp(RAIL[0][0], RAIL[1][0], i / 7); hooks.push(V3(x, LB.railY, RZ));
    GI.add(new THREE.CylinderGeometry(.0026, .0026, .018, 6), TM(x, 1.983, RZ), STEEL); GI.add(new THREE.TorusGeometry(.012, .0026, 6, 16, PI * 1.3), TM(x, LB.railY + .012, RZ, 0, 0, -2.62), STEEL); }

  // ── small things: jars, bottles, tins, boxes (on the bench and the shelves) ─
  const jar = (x, y, z, r, h, cc) => { const pr = [[r * .7, 0], [r, .012], [r, h * .78], [r * .78, h * .9], [r * .78, h]].map(p => new THREE.Vector2(p[0], p[1])); GG.add(new THREE.LatheGeometry(pr, 18), TM(x, y, z), lin('#cfe3da'));
    if (cc) cyl(GP, x, y + .006, z, r * .88, r * .88, h * lerp(.3, .7, R()), cc, 14); cyl(GP, x, y + h, z, r * .84, r * .84, .014, mul(STEEL, .8), 16); };
  const bottle = (x, y, z, r, h, c) => GP.add(new THREE.LatheGeometry([[0, 0], [r, 0], [r, h * .6], [r * .4, h * .8], [r * .36, h], [0, h]].map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), 14), TM(x, y, z), c);
  const CC = ['#e8e2d2', '#d9a13a', '#8a4a32', '#c9c2a8', '#6f7f52', '#b84a3a'].map(lin), AMB = lin('#5a3516'), GRN = lin('#2f4a34');
  const clutter = (x0, x1, y, z, along = 'x', n = 8) => { for (let k = 0; k < n; k++) { const t = lerp(x0, x1, (k + .5) / n) + (R() - .5) * .04, [x, zz] = along === 'x' ? [t, z + (R() - .5) * .05] : [z + (R() - .5) * .05, t], q = R();
      if (q < .45) jar(x, y, zz, lerp(.04, .058, R()), lerp(.11, .19, R()), R() < .8 ? CC[Math.floor(R() * CC.length)] : null); else if (q < .65) bottle(x, y, zz, lerp(.03, .04, R()), lerp(.17, .25, R()), R() < .6 ? AMB : GRN);
      else if (q < .85) cyl(GP, x, y, zz, .045, .045, lerp(.08, .13, R()), CC[Math.floor(R() * CC.length)], 16); else bx(GP, x, y + .05, zz, .12, .1, .09, lin('#a58c5e'), { ry: R() * .6 }); } };
  clutter(-2.05, -1.2, BH, BZ - .3, 'x', 6); clutter(.1, .6, BH, BZ - .32, 'x', 3);
  // shelf on the window wall right of the window + three shelves on the -X wall
  bx(GW, 1.5, 1.41, -HD + .12, 2.2, .028, .22, wcol(1, .4)); for (const x of [.55, 1.5, 2.45]) bx(GW, x, 1.33, -HD + .09, .03, .14, .16, wcol(.9)); clutter(.5, 2.5, 1.424, -HD + .12, 'x', 12);
  for (const y of [.95, 1.4, 1.85]) { bx(GW, -HW + .14, y, -1.2, .26, .028, 1.7, wcol(1, .4)); for (const z of [-1.9, -1.2, -.5]) bx(GW, -HW + .1, y - .08, z, .16, .13, .03, wcol(.9)); clutter(-1.95, -.45, y + .014, -HW + .14, 'z', 9); }
  // glue: a tin of yellow glue with a brush, a drip on the bench; long steel tweezers; a notebook with a pencil
  const glue = lin('#e2b12a'), gx = -.02, gz = BZ + .2; cyl(GP, gx, BH + .108, gz, .05, .05, .006, glue, 20); GP.add(new THREE.TorusGeometry(.052, .004, 6, 28), TM(gx, BH + .12, gz, 0, PI / 2), STEEL); bx(GP, gx + .16, BH + .003, gz + .08, .05, .005, .035, glue, { ry: .5, b: .002 });
  rod(GW, V3(gx - .01, BH + .1, gz), V3(gx + .09, BH + .26, gz - .05), .007, lin('#b5894f')); rod(GP, V3(gx - .02, BH + .085, gz + .005), V3(gx - .008, BH + .105, gz), .009, glue);
  for (const s of [-1, 1]) { const ry = .5 + s * .04; bx(GI, -.57 + Math.cos(ry) * .105, BH + .006, BZ + .22 - Math.sin(ry) * .105, .21, .004, .011, STEEL, { ry, b: .0015 }); }
  bx(GP, -1.02, BH + .006, BZ + .25, .2, .012, .27, lin('#d9d0b8'), { ry: -.2 }); rod(GP, V3(-1.1, BH + .018, BZ + .16), V3(-.95, BH + .018, BZ + .33), .004, lin('#c9a23a'));
  // tools and parts on the bench, ammunition boxes, a red fire bucket with sand on the +X wall, papers on the wall
  const BR = lin('#b08d4a'), RED = lin('#a8372b');
  rod(GP, V3(.42, BH + .012, BZ + .3), V3(.55, BH + .012, BZ + .24), .011, RED); rod(GI, V3(.55, BH + .012, BZ + .24), V3(.68, BH + .012, BZ + .18), .004, STEEL);
  rod(GW, V3(-1.45, BH + .02, BZ + .3), V3(-1.28, BH + .02, BZ + .2), .012, wcol(1, .5)); bx(GI, -1.26, BH + .022, BZ + .19, .03, .03, .09, IRON, { ry: .55 });
  for (const [x, z, r] of [[-.2, BZ + .3, .022], [-.13, BZ + .33, .014], [.2, BZ + .27, .018], [.27, BZ + .31, .012]]) GI.add(new THREE.TorusGeometry(r, r * .28, 6, 18), TM(x, BH + .005, z, 0, PI / 2), BR);
  cyl(GP, -1.62, BH, BZ + .22, .04, .04, .06, RED, 18); cyl(GP, -1.62, BH + .06, BZ + .22, .05, .05, .006, CREAM, 18); cyl(GP, -1.62, BH - .004, BZ + .22, .05, .05, .006, CREAM, 18);
  for (const [x, y, z, ry] of [[1.95, BH, BZ - .25, .1], [-.55, .2525, BZ + .05, -.08], [-HW + .15, .964, -.2, 1.57]]) { GP.add(new RoundedBoxGeometry(.3, .17, .15, 2, .015), TM(x, y + .085, z, ry), OLIVE); GP.add(new RoundedBoxGeometry(.31, .02, .16, 2, .008), TM(x, y + .165, z, ry), mul(OLIVE, 1.12)); }
  { const bxk = HW - .2, bzk = -.55; GP.add(new THREE.LatheGeometry([[.0, 0], [.1, 0], [.14, .26], [.146, .27], [.135, .27], [.095, .012]].map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), 24), TM(bxk, 1.0, bzk), RED); cyl(GP, bxk, 1.2, bzk, .12, .125, .012, lin('#d8c49a'), 20);
    GI.add(new THREE.TorusGeometry(.14, .005, 6, 24, PI), TM(bxk, 1.27, bzk), IRON); bx(GI, HW - .03, 1.42, bzk, .04, .03, .03, IRON); }
  { const tp = canvasTex(512, 448, (c, w, h) => { c.clearRect(0, 0, w, h); const sheet = (x, y, sw, sh, a) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#e8dfc6'; c.fillRect(0, 0, sw, sh); c.strokeStyle = 'rgba(60,50,40,.55)'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(18, 70 + i * 26); c.lineTo(sw - 18 - (i * 37 % 60), 70 + i * 26); c.stroke(); } c.fillStyle = '#6d6a62'; c.beginPath(); c.arc(sw / 2, 10, 6, 0, TAU); c.fill(); return () => c.restore(); };
      let done = sheet(20, 30, 250, 330, -.04); c.fillStyle = '#b02a22'; c.font = 'bold 34px Impact, sans-serif'; c.save(); c.translate(26, 52); c.rotate(-.12); c.fillText('TOP SECRET', 0, 0); c.restore(); done();
      done = sheet(280, 90, 200, 260, .06); c.strokeStyle = '#2b2620'; c.lineWidth = 4; c.strokeRect(50, 150, 100, 50); c.beginPath(); c.arc(100, 120, 26, 0, TAU); c.stroke(); done(); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.46, .40), new THREE.MeshStandardMaterial({ map: tp, alphaTest: .5, roughness: .9 })); m.position.set(.3, 1.72, -HD + .006); m.receiveShadow = true; g.add(m); }
  // stencilled slat crates, label on the front (and side)
  const crate = (cx, y0, cz, w, h, d, ry) => { const M0 = TM(cx, y0, cz, ry), P = (x, y, z, sx, sy, zParam, k = 1) => GW.box(M0.clone().multiply(TM(x, y, z)), sx, sy, zParam, .006, wcol(k, .6), { uo: R() * 7, vo: R() * 7 }), nb = 4, bh = h / nb;
    GP.box(M0.clone().multiply(TM(0, h / 2, 0)), w - .03, h - .03, d - .03, .004, lin('#2a1e15'));
    for (let k = 0; k < nb; k++) { for (const s of [-1, 1]) { P(0, (k + .5) * bh, s * (d / 2 - .009), w, bh - .012, .018, 1.08); P(s * (w / 2 - .009), (k + .5) * bh, 0, .018, bh - .012, d - .036, 1.02); } }
    for (const sx of [-1, 1]) for (const zParam of [-1, 1]) P(sx * (w / 2 - .035), h / 2, zParam * (d / 2 + .004), .07, h + .01, .02, .92);
    for (let k = 0; k < 4; k++) P((k + .5) * w / 4 - w / 2, h + .008, 0, w / 4 - .012, .018, d, 1.05);
    if (crateLabel) { GL.add(new THREE.PlaneGeometry(w * .62, w * .62 * .39), M0.clone().multiply(TM(0, h * .5, d / 2 + .0195)), [1, 1, 1]); GL.add(new THREE.PlaneGeometry(d * .62, d * .62 * .39), M0.clone().multiply(TM(w / 2 + .0195, h * .5, 0, PI / 2)), [1, 1, 1]); } };
  crate(-2.72, 0, -1.72, .72, .46, .52, .08); crate(-2.7, .478, -1.7, .64, .42, .48, -.14); crate(-2.62, 0, -.98, .6, .4, .46, .5);
  crate(1.25, .2525, BZ, .56, .36, .44, 0); crate(.5, .2525, BZ + .02, .5, .34, .42, .06); crate(-1.3, .2525, BZ, .6, .38, .44, -.05);
  crate(.12, 0, .36, .74, .5, .52, .1); crate(.1, .518, .34, .66, .46, .48, -.06);
  // ice chest: white enamel, rounded edges, lid, hinges, latch, ICE stencil
  { const ix = 2.72, iz = -1.72; GP.add(new RoundedBoxGeometry(.82, .62, .58, 3, .04), TM(ix, .37, iz), ENAMEL); GP.add(new RoundedBoxGeometry(.85, .17, .61, 3, .04), TM(ix, .775, iz), mul(ENAMEL, 1.03)); bx(GP, ix, .685, iz, .835, .012, .595, lin('#5a584f'));
    for (const sx of [-1, 1]) { bx(GP, ix + sx * .33, .03, iz + .2, .06, .06, .06, IRON); bx(GP, ix + sx * .33, .03, iz - .2, .06, .06, .06, IRON); bx(GI, ix + sx * .26, .69, iz - .295, .09, .07, .012, STEEL); }
    bx(GI, ix, .7, iz + .3, .07, .1, .02, STEEL); bx(GI, ix, .76, iz + .315, .16, .02, .02, STEEL);
    const t = stencilTex('ICE', { color: '#3f6a86', w: 384, h: 200, seed: 8 }), m = new THREE.Mesh(new THREE.PlaneGeometry(.34, .177), new THREE.MeshStandardMaterial({ map: t, alphaTest: .35, roughness: .8 })); m.position.set(ix, .4, iz + .2915); g.add(m); }
  // stool, clock, chalkboard with a sketch
  cyl(GW, .36, .585, -.82, .17, .17, .04, wcol(1.05, .5), 24); for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + .4; rod(GW, V3(.36 + Math.cos(a) * .1, .59, -.82 + Math.sin(a) * .1), V3(.36 + Math.cos(a) * .2, 0, -.82 + Math.sin(a) * .2), .017, wcol(.95)); }
  GW.add(new THREE.TorusGeometry(.155, .009, 6, 24), TM(.36, .26, -.82, 0, PI / 2), wcol(.9));
  const clk = new THREE.Group(); clk.position.set(.26, 2.42, -HD + .03); g.add(clk);
  { GP.add(new THREE.TorusGeometry(.15, .02, 10, 40), TM(.26, 2.42, -HD + .03), lin('#3a2a1e'));
    const f = canvasTex(256, 256, (c, w) => { c.fillStyle = '#ece4cf'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, TAU); c.fill(); c.fillStyle = '#1e1b18'; c.font = `bold ${w * .12}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU; c.fillText(String(i), w / 2 + Math.sin(a) * w * .37, w / 2 - Math.cos(a) * w * .37); } for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r0 = w * (i % 5 ? .465 : .45); c.fillRect(w / 2 + Math.sin(a) * r0 - 1, w / 2 - Math.cos(a) * r0 - 1, i % 5 ? 2 : 4, i % 5 ? 2 : 4); } });
    const face = new THREE.Mesh(new THREE.CircleGeometry(.146, 40), new THREE.MeshStandardMaterial({ map: f, roughness: .6 })); face.position.z = -.008; clk.add(face); const hm = new THREE.MeshStandardMaterial({ color: '#1b1917', roughness: .5 });
    const hand = (len, w, a, z, m = hm) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, len, .004).translate(0, len * .38, 0), m); o.position.z = z; o.rotation.z = -a; clk.add(o); return o; };
    hand(.075, .012, (10 + 9 / 60) / 12 * TAU, -.004); hand(.115, .009, 9 / 60 * TAU, -.001); clk.userData.sec = hand(.125, .004, 0, .002, new THREE.MeshStandardMaterial({ color: '#a3271d', roughness: .5 })); }
  { const bw = 1.3, bh = .6, bxc = 1.15, byc = 2.38, z = -HD + .03; bx(GW, bxc, byc + bh / 2 + .02, z, bw + .1, .05, .035, wcol(1.1)); bx(GW, bxc, byc - bh / 2 - .02, z + .02, bw + .1, .05, .075, wcol(1.1)); for (const sx of [-1, 1]) bx(GW, bxc + sx * (bw / 2 + .025), byc, z, .05, bh, .035, wcol(1.1));
    for (const [dx, c] of [[-.3, '#f1ede2'], [-.18, '#f1ede2'], [.25, '#e9cf6a']]) rod(GP, V3(bxc + dx, byc - bh / 2 + .018, z + .045), V3(bxc + dx + .07, byc - bh / 2 + .018, z + .05), .007, lin(c)); bx(GP, bxc + .45, byc - bh / 2 + .028, z + .045, .11, .035, .045, lin('#6a5a48'));
    const t = canvasTex(1024, 472, (c, w, h) => { const Rb = rng(5); c.fillStyle = '#26322d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(210,220,205,${.012 + Rb() * .03})`; c.beginPath(); c.ellipse(Rb() * w, Rb() * h, 60 + Rb() * 160, 20 + Rb() * 50, Rb() * 3, 0, TAU); c.fill(); }
      c.strokeStyle = '#eeeadc'; c.fillStyle = '#eeeadc'; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round';
      if (board === 'bats') {   // story preset: bat with a small bomb, 'BAT + BOMB x 1 000 000'
        const bat = (x, y, s) => { c.beginPath(); c.ellipse(x, y, 26 * s, 40 * s, 0, 0, TAU); c.stroke(); c.beginPath(); c.arc(x, y - 52 * s, 20 * s, 0, TAU); c.stroke();
          for (const q of [-1, 1]) { c.beginPath(); c.moveTo(x + q * 12 * s, y - 68 * s); c.lineTo(x + q * 24 * s, y - 96 * s); c.lineTo(x + q * 30 * s, y - 62 * s); c.stroke();
            c.beginPath(); c.moveTo(x + q * 24 * s, y - 22 * s); c.quadraticCurveTo(x + q * 110 * s, y - 100 * s, x + q * 190 * s, y - 40 * s); c.quadraticCurveTo(x + q * 160 * s, y - 10 * s, x + q * 150 * s, y + 30 * s); c.quadraticCurveTo(x + q * 120 * s, y, x + q * 100 * s, y + 44 * s); c.quadraticCurveTo(x + q * 70 * s, y + 14 * s, x + q * 24 * s, y + 30 * s); c.stroke(); } };
        bat(250, 250, 1.15);
        c.lineWidth = 4; c.strokeRect(205, 262, 90, 46); c.beginPath(); c.arc(250, 285, 15, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(250, 285); c.lineTo(250, 275); c.moveTo(250, 285); c.lineTo(258, 288); c.stroke();
        c.setLineDash([10, 10]); c.beginPath(); c.moveTo(300, 290); c.lineTo(520, 330); c.stroke(); c.setLineDash([]); c.font = 'bold 40px "Chalkduster", "Comic Sans MS", cursive'; c.fillText('BOMB', 530, 348); c.fillText('17 g', 548, 396);
        c.font = 'bold 54px "Chalkduster", "Comic Sans MS", cursive'; c.fillText('BAT + BOMB', 600, 90); c.fillText('\u00d7 1 000 000', 610, 160); c.lineWidth = 5; c.beginPath(); c.moveTo(600, 185); c.lineTo(960, 185); c.stroke();
        c.strokeStyle = '#e9cf6a'; c.fillStyle = '#e9cf6a'; c.beginPath(); c.moveTo(760, 250); c.lineTo(820, 300); c.lineTo(790, 300); c.lineTo(840, 370); c.lineTo(770, 320); c.lineTo(800, 320); c.closePath(); c.stroke(); c.font = 'bold 44px "Chalkduster", "Comic Sans MS", cursive'; c.fillText('= ?', 870, 330);
      } else {   // default: a ballistic trajectory sketch with its formula
        c.beginPath(); c.moveTo(70, 400); c.lineTo(640, 400); c.stroke(); c.lineWidth = 4; c.setLineDash([14, 11]); c.beginPath(); for (let k = 0; k <= 40; k++) { const u = k / 40, x = 90 + u * 500, y = 395 - 4 * 250 * u * (1 - u); if (k) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); c.setLineDash([]);
        c.beginPath(); c.arc(90, 395, 70, -1.05, 0); c.stroke(); c.font = 'bold 34px "Chalkduster", "Comic Sans MS", cursive'; c.fillText('\u03b8', 168, 372); c.beginPath(); c.moveTo(90, 395); c.lineTo(160, 278); c.stroke(); c.beginPath(); c.moveTo(160, 278); c.lineTo(138, 290); c.moveTo(160, 278); c.lineTo(158, 303); c.stroke();
        for (const r of [14, 30]) { c.beginPath(); c.arc(590, 395, r, Math.PI, TAU); c.stroke(); } c.fillText('v', 120, 300); c.fillText('R', 330, 448);
        c.font = 'bold 54px "Chalkduster", "Comic Sans MS", cursive'; c.fillText('R = v\u00b2 sin 2\u03b8 / g', 590, 90); c.lineWidth = 5; c.beginPath(); c.moveTo(590, 120); c.lineTo(990, 120); c.stroke();
        c.font = 'bold 40px "Chalkduster", "Comic Sans MS", cursive'; c.fillText('v = 120 m/s', 640, 190); c.fillText('\u03b8 = 30\u00b0', 640, 245);
        c.strokeStyle = '#e9cf6a'; c.fillStyle = '#e9cf6a'; c.fillText('R \u2248 1270 m', 660, 330); c.beginPath(); c.ellipse(790, 318, 170, 46, -.04, 0, TAU); c.stroke();
      } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ map: t, roughness: .92 })); m.position.set(bxc, byc, z + .004); m.receiveShadow = true; g.add(m); }

  // ── MAGNIFIER WITH A RING LIGHT on a jointed arm (between hooks 2 and 3) + pendant lamp over the bench ─
  const h3 = hooks[3].clone(), workSpot = h3.clone().add(V3(0, -.11, .25)), ln = V3(-.62, -.16, .74).normalize(), H = h3.clone().add(V3(0, -.1, 0)).addScaledVector(ln, .32), BLK = lin('#262522');
  { const J0 = V3(-.95, BH + .06, BZ - .3), J1 = V3(-1.12, 1.5, BZ - .12), J2 = H.clone().add(V3(-.11, -.06, -.02)); cyl(GP, J0.x, BH, J0.z, .09, .075, .035, BLK, 28); cyl(GP, J0.x, BH + .03, J0.z, .016, .016, .05, BLK, 10);
    for (const o of [-.012, .012]) { rod(GP, J0.clone().add(V3(0, 0, o)), J1.clone().add(V3(0, 0, o)), .006, STEEL); rod(GP, J1.clone().add(V3(0, o, 0)), J2.clone().add(V3(0, o, 0)), .006, STEEL); }
    for (const J of [J0, J1, J2]) GP.add(new THREE.SphereGeometry(.022, 12, 8), TM(J.x, J.y, J.z), BLK); rod(GP, J2, H.clone().add(V3(-.085, -.03, 0)), .008, BLK);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), ln), MH = new THREE.Matrix4().compose(H, q, V3(1, 1, 1)); GP.add(new THREE.TorusGeometry(.09, .012, 10, 44), MH, BLK); GI.add(new THREE.TorusGeometry(.08, .004, 6, 44), MH, STEEL);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.088, .006, 8, 44), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.6, 1.9), toneMapped: false })); ring.applyMatrix4(MH); ring.position.addScaledVector(ln, -.011); g.add(ring);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(.076, 36), ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#dfeee8', roughness: .03, opacity: .22, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2 }))); lens.applyMatrix4(MH); lens.renderOrder = 3; g.add(lens);
    const cab = [J0.clone().add(V3(.06, -.04, -.03)), V3(-.7, BH + .012, BZ - .36), V3(-.3, BH + .01, BZ - .39), V3(-.1, BH + .02, BZ - .41), V3(-.06, .6, -HD + .1), V3(-.06, .32, -HD + .06)]; GI.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cab), 60, .005, 6), TM(), IRON); bx(GP, -.06, .3, -HD + .045, .08, .11, .03, lin('#4a3a2c')); }
  const lampL = new THREE.PointLight('#ffc27a', 0, 2.4, 2); lampL.position.copy(H).addScaledVector(ln, -.07); g.add(lampL);
  const pend = new THREE.Group(), PA = V3(.55, WH + RIDGE * (1 - .55 / HW) - .06, -1.2); pend.position.copy(PA); g.add(pend);
  { const GQ = new Geo(), dy = 2.5 - PA.y; rod(GQ, V3(0, 0, 0), V3(0, dy + .09, 0), .004, IRON); GQ.add(new THREE.LatheGeometry([[.022, .1], [.03, .085], [.05, .06], [.175, -.025], [.18, -.04], [.172, -.04], [.045, .045], [.02, .06]].map(p => new THREE.Vector2(p[0], p[1])), 36), TM(0, dy, 0), lin('#2f5140'));
    GQ.add(new THREE.LatheGeometry([[.168, -.037], [.044, .043], [.0, .05]].map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), 36), TM(0, dy, 0), ENAMEL);
    const pm = new THREE.Mesh(GQ.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, side: THREE.DoubleSide })); pm.castShadow = true; pend.add(pm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.034, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 5.2, 2.8), toneMapped: false })); bulb.position.y = dy - .005; pend.add(bulb); pend.userData = { bulb, dy }; }
  const pendL = new THREE.PointLight('#ffe6c2', 0, 7, 2); pendL.position.set(PA.x, 2.44, PA.z); g.add(pendL);
  GI.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-HW + .05, .5, .9), V3(-HW + .12, .03, .8), V3(-2.3, .012, .1), V3(-1.5, .012, -.5), V3(-1.2, .012, -1.0), V3(-1.25, .03, BZ + .3)]), 80, .008, 6), TM(), IRON);

  // ── TRAYS OF SMALL PROPS (o.trayProp at 0.18 scale, instanced) ────
  const trays = [[.9, BH, BZ + .1, .06], [1.5, BH, BZ - .02, -.1], [.1, .996, .34, -.06]], bm = [], S = .18, m4 = (x, y, z, ry) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(S, S, S));
  for (const [tx, ty, tz, ry] of trays) { const M0 = TM(tx, ty, tz, ry), TC = lin('#8f9794'); GP.box(M0.clone().multiply(TM(0, .006, 0)), .5, .012, .36, .004, TC);
    for (const s of [-1, 1]) { GP.box(M0.clone().multiply(TM(0, .024, s * .176)), .5, .036, .012, .004, mul(TC, 1.08)); GP.box(M0.clone().multiply(TM(s * .246, .024, 0)), .012, .036, .36, .004, mul(TC, 1.08)); }
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { if (R() < .08) continue; const p = V3((i - 1.5) * .115 + (R() - .5) * .012, .013, (k - 1) * .105 + (R() - .5) * .012).applyMatrix4(M0); bm.push(m4(p.x, p.y, p.z, ry + (R() - .5) * .35 + (R() < .15 ? PI : 0))); } }
  bm.push(m4(-.3, BH, BZ - .02, .5), m4(.3, BH, BZ - .1, -.4), m4(-.62, BH, BZ - .16, 2.4));
  { let pg = null; const pm = o.trayProp ? await ctx.optional(o.trayProp) : null; if (pm && pm.build) { try { pg = (await pm.build(ctx)).group; } catch (e) { console.warn('lab: tray prop failed: ' + (e && e.message)); } }
    if (!pg) pg = canister(); g.add(instanceGroup(pg, bm)); }

  // ── meshes and materials ─────────────────────────────────────────────────────
  const wt = woodTex(), add = (G, m, cast = true) => { const o = new THREE.Mesh(G.build(), m); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
  add(GW, new THREE.MeshStandardMaterial({ vertexColors: true, map: wt.map, normalMap: wt.normalMap, normalScale: new THREE.Vector2(.45, .45), roughness: .86 }));
  add(GP, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide })); add(GI, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .7 }));
  if (crateLabel) add(GL, new THREE.MeshStandardMaterial({ map: stencilTex(crateLabel), alphaTest: .35, roughness: .9 }), false);
  const gm = add(GG, ctx.keepAlpha(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .05, opacity: .3, depthWrite: false, envMapIntensity: 1.6 })), false); gm.renderOrder = 3;
  { const t = stencilTex('GLUE', { color: '#1c1a17', bg: '#e9cf63', w: 256, h: 128, seed: 4 }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(2, 1); const m = new THREE.Mesh(new THREE.CylinderGeometry(.052, .052, .12, 28, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: .5, metalness: .2 })); m.position.set(gx, BH + .06, gz); m.rotation.y = 2.2; m.castShadow = m.receiveShadow = true; g.add(m); }

  // ── RAYS from the window (layers parallel to the wall, additive) and DUST in them ───
  const sd = STATE.sun.clone().applyAxisAngle(V3(0, 1, 0), -rot), tr = V3(-sd.x, -sd.y, -sd.z), sp = [], su = [], ss = [], si = []; let nv = 0;
  for (let k = 0; k < 34; k++) { const s = .1 + k * .13; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { sp.push(lerp(WX[0], WX[1], a) + tr.x * s, lerp(WY[0], WY[1], b) + tr.y * s, -HD + tr.z * s); su.push(a, b); ss.push(s); } si.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3); nv += 4; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 1)); sg.setIndex(si);
  const shaft = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: { uGain: { value: .034 }, uTime: U.time }, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float aS; varying vec2 vU; varying float vS, vY; void main(){ vU = uv; vS = aS; vec4 w = modelMatrix * vec4( position, 1. ); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uGain, uTime; varying vec2 vU; varying float vS, vY;
      void main(){ float e = smoothstep( 0., .1, vU.x ) * smoothstep( 1., .9, vU.x ) * smoothstep( 0., .06, vU.y ) * smoothstep( 1., .94, vU.y ) * ( 1. - .8 * smoothstep( .03, .0, abs( vU.x - .5 ) ) );
        float bl = smoothstep( .33, .39, vU.y ), st = mix( 1., .34 + .3 * sin( vU.y * 162. ), bl ) * ( .8 + .2 * sin( vU.x * 17. + .3 * sin( uTime * .3 + vS ) ) );
        float a = e * st * exp( -vS / 2.8 ) * smoothstep( .02, .3, vY ) * mix( 1., smoothstep( .24, .31, vU.y ), smoothstep( 1.1, 1.4, vS ) ) * uGain;
        gl_FragColor = vec4( vec3( 1., .88, .68 ) * 1.5, a ); }` }));
  shaft.blendDst = THREE.OneFactor; const sm = new THREE.Mesh(sg, shaft); sm.frustumCulled = false; sm.renderOrder = 5; g.add(sm);
  const dp = [], dh = [], Rd = rng(41); for (let i = 0; i < 520; i++) { const yw = lerp(WY[0] + .3, WY[1] - .05, Rd()), s = .25 + Rd() * Math.min(4.3, (yw - .12) / -tr.y - .25); dp.push(lerp(WX[0] + .05, WX[1] - .05, Rd()) + tr.x * s, yw + tr.y * s, -HD + tr.z * s); dh.push(Rd()); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute('aH', new THREE.Float32BufferAttribute(dh, 1));
  const dust = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uPx: { value: 760 * (ctx.S || 1.5) } }, depthWrite: false,
    vertexShader: `attribute float aH; uniform float uTime, uPx; varying float vT; void main(){ vec3 p = position + .07 * vec3( sin( uTime * .21 + aH * 6.28 ), sin( uTime * .16 + aH * 9.4 ) * .6, cos( uTime * .19 + aH * 4.4 ) );
      vec4 mv = viewMatrix * modelMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * mv; gl_PointSize = max( uPx * ( .005 + .006 * fract( aH * 7.3 ) ) / -mv.z, 1. ); vT = .45 + .55 * sin( uTime * 1.1 + aH * 40. ); }`,
    fragmentShader: 'varying float vT; void main(){ float d = length( gl_PointCoord - .5 ); gl_FragColor = vec4( vec3( 1., .86, .6 ) * 1.6, smoothstep( .5, .1, d ) * vT * .5 ); }' }));
  dust.blendDst = THREE.OneFactor; const dm = new THREE.Points(dg, dust); dm.frustumCulled = false; dm.renderOrder = 6; g.add(dm);

  // ── marks, cameras, time (everything returned in WORLD coordinates) ──────────
  g.updateMatrixWorld(true);
  const Wp = v => g.localToWorld(V3(v.x, v.y, v.z)), W3 = (x, y, z) => g.localToWorld(V3(x, y, z)), cam = (p, t, fov) => { const a = W3(...p), b = W3(...t); return [a.x, a.y, a.z, b.x, b.y, b.z, fov]; };
  const cams = { wide: cam([.4, 1.75, 2.0], [0, 1.4, -1.5], 46),                                   // main medium view: bench, window and rail (in 9:16 the two workers stand outside the frame)
    macro: cam([h3.x + .06, h3.y - .07, h3.z + 1.2], [h3.x, h3.y - .1, h3.z], 46),                // 1.2 m from hook 3: the thing on hook 3 and the work spot (hooks 2 and 4 at the frame edges)
    hooks: cam([0, 1.9, 2.05], [0, 1.86, RZ], 46),                                                // hooks 2-5 at once (3.5 m from the rail)
    wideBoth: cam([.12, 1.7, 5.9], [.12, 1.35, -1.5], 46),                                        // both workers and the whole bench: the camera stands in front of the open side
    bench: cam([.3, 1.3, -.3], [-.45, 1.0, -1.6], 50),                                           // detail of the bench top: glue tin, tweezers, tray, magnifier, jars
    right: cam([2.5, 1.75, 2.0], [-1.7, 1.15, -1.6], 52),                                         // oblique from the right: shelves on the -X wall, crates, bench
    left: cam([-2.4, 1.75, 1.9], [1.7, 1.15, -1.7], 52) };                                        // oblique from the left: ice chest corner, window, clock
  const spots = { hooks: hooks.map(Wp), techs: TECHS.map(t => W3(...t)), workSpot: Wp(workSpot), lamp: Wp(H), trays: trays.map(t => W3(t[0], t[1] + .02, t[2])), bench: W3(0, BH, BZ) };
  // shadow map fitted to the hut (sharp blind stripes); false = the stage default (100 x 100 m)
  const fitShadow = (on = true) => { const c = W3(0, 0, -.5); if (on) ctx.setShadow({ cx: c.x, cz: c.z, half: 7, dist: 110, near: 96, far: 124, bias: -.0005, normalBias: .012 });
    else ctx.setShadow({ cx: c.x, cz: c.z, half: 50, dist: 110, near: 10, far: 210, bias: -.00025, normalBias: .035 }); };
  function update(t) { const k = U.lamps.value, fl = 1 + .025 * Math.sin(t * 9.1) * Math.sin(t * 3.7); lampL.intensity = .55 * k * fl; pendL.intensity = 2.5 * k; pend.rotation.z = .014 * Math.sin(t * 1.3); pend.rotation.x = .01 * Math.sin(t * 1.05 + 1);
    clk.userData.sec.rotation.z = -(Math.floor(t) + Math.min(1, (t % 1) * 6)) / 60 * TAU; }
  update(0);
  return { group: g, update, spots, cams, fitShadow, lights: { lamp: lampL, pendant: pendL } };
}

// neutral tray filler when o.trayProp is missing: a small olive canister with brass bands and a red cap, lying along X (about 0.6 m long at scale 1; the trays use scale 0.18)
function canister() {
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ color: '#5e5d40', roughness: .55 }), brass = new THREE.MeshStandardMaterial({ color: '#b08d4a', roughness: .35, metalness: .7 }), red = new THREE.MeshStandardMaterial({ color: '#a8372b', roughness: .5 });
  const add = (geo, m, x) => { const o = new THREE.Mesh(geo, m); o.rotation.z = Math.PI / 2; o.position.set(x, .1, 0); g.add(o); };
  add(new THREE.CylinderGeometry(.1, .1, .46, 20), body, 0); for (const x of [-.15, .15]) add(new THREE.CylinderGeometry(.104, .104, .03, 20), brass, x);
  add(new THREE.CylinderGeometry(.06, .095, .08, 20), red, .27); add(new THREE.CylinderGeometry(.095, .07, .06, 20), body, -.26);
  return g;
}


