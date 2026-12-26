// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/war_room_shell.js: shell of the 1940s war room (sets/war_room.js), 10 x 8 x 3.3 m: wood panelling, plank floor with a rug, ceiling with beams, two windows with blinds
// in the -Z wall (backlight), a wall map with pins and strings, a door, filing cabinets, a coat stand, an olive banner on a stand, chairs, a ceiling fan, the green lamp over the table,
// light shafts and dust. Local room coordinates (floor centre = group origin), +Z toward the cameras. Returns { lampPos, fan, lampIn, bulb, dust, shaft }.
import * as THREE from 'three';
import { rng, canvasTex, fbm, clamp } from '../core/util.js';
import { Geo, TM, lin, mul, WIN, CITY, ROOM, STATE } from './war_room_kit.js';

const C = { wall: '#786150', wallLo: '#6d5748', trim: '#5e4a3d', back: '#534236', ceil: '#d9ceb4', cream: '#e8dfc8', brass: '#c9a24a', steel: '#6f7666', olive: '#6d6b42', iron: '#2b2927', door: '#735846' };

export function buildShell(ctx, K, g) {
  const R = ROOM, HW = R.w / 2, HD = R.d / 2, H = R.h, { M, mesh, plate, patch, std } = K, Rn = rng(3601), I4 = new THREE.Matrix4();
  const GW = new Geo(), GP = new Geo(), GMn = new Geo(), GM = new Geo(), GB = new Geo(), GF = new Geo(), GS = new Geo(), GO = new Geo();
  const wd = (c, k = 1) => mul(lin(c), k * (.92 + Rn() * .16)), at = (A, ...a) => A.clone().multiply(TM(...a)), pt = (A, x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(A); return [v.x, v.y, v.z]; };
  const brass = lin(C.brass), iron = lin(C.iron);

  // ── panelled walls: s along the wall, y up, n into the room ────────────
  function wall(Mw, len, ops = []) {
    const h = len / 2, cuts = [-h, h]; ops.forEach(o => cuts.push(o.s0, o.s1)); cuts.sort((a, b) => a - b);
    for (let k = 0; k < cuts.length - 1; k++) { const s0 = cuts[k], s1 = cuts[k + 1]; if (s1 - s0 < 1e-4) continue; const o = ops.find(q => s0 >= q.s0 - 1e-6 && s1 <= q.s1 + 1e-6);
      const q = (y0, y1) => { if (y1 > y0 + 1e-4) GP.poly(Mw, [[s0, y0, 0], [s1, y0, 0], [s1, y1, 0], [s0, y1, 0]], lin(C.back), [[y0 * 1.6, s0 * 1.6], [y0 * 1.6, s1 * 1.6], [y1 * 1.6, s1 * 1.6], [y1 * 1.6, s0 * 1.6]], [(s0 + s1) / 2, (y0 + y1) / 2, -1]); };
      if (o) { q(0, o.y0); q(o.y1, H); } else q(0, H); }
    const spans = (y0, y1, m, fn) => { const ov = ops.filter(o => y1 > o.y0 - m && y0 < o.y1 + m).sort((a, b) => a.s0 - b.s0); let s = -h; for (const o of [...ov, null]) { const e = o ? o.s0 - .1 : h; if (e - s > .05) fn(s, e); if (o) s = o.s1 + .1; } };
    const hbar = (y, hh, th, b = .008) => spans(y - hh / 2, y + hh / 2, .1, (s, e) => GP.box(at(Mw, (s + e) / 2, y, th / 2), e - s, hh, th, wd(C.trim), { b }));
    hbar(.08, .16, .032, .01); hbar(.215, .07, .022); hbar(.875, .075, .042, .012); hbar(2.0, .08, .022); hbar(3.09, .09, .022); hbar(3.225, .15, .075, .03);
    const zone = (y0, y1, target, colP) => spans(y0, y1, .05, (s, e) => { const Lk = e - s; if (Lk < .3) return; const n = Math.max(1, Math.round(Lk / target)), w = Lk / n, yc = (y0 + y1) / 2, hh = y1 - y0;
      for (let k = 0; k <= n; k++) GP.box(at(Mw, clamp(s + k * w, s + .045, e - .045), yc, .011), .09, hh, .022, wd(C.trim));
      for (let k = 0; k < n; k++) GP.box(at(Mw, s + (k + .5) * w, yc, .008), w - .2, hh - .11, .016, wd(colP), { b: .013, g: 1 }); });
    zone(.25, .8375, .82, C.wallLo); zone(.9125, 1.96, .82, C.wall); zone(2.04, 3.045, .82, C.wall);
  }
  const Mn = TM(0, 0, -HD), Ms = TM(0, 0, HD, Math.PI), Mwe = TM(-HW, 0, 0, Math.PI / 2), Me = TM(HW, 0, 0, -Math.PI / 2);
  const DOOR = { s0: -1.55, s1: -.65, y0: 0, y1: 2.06 };
  wall(Mn, R.w, WIN.xs.map(x => ({ s0: x - WIN.hw, s1: x + WIN.hw, y0: WIN.y0, y1: WIN.y1 }))); wall(Ms, R.w); wall(Mwe, R.d); wall(Me, R.d, [DOOR]);

  // ── windows: reveal, casing, frame, glowing exterior, blinds ────────────────
  const slat = lin('#eadfc4'), wy0 = WIN.y0, wy1 = WIN.y1;
  for (const cx of WIN.xs) { const s0 = cx - WIN.hw, s1 = cx + WIN.hw, dn = -.16, rc = lin(C.trim), ym = (wy0 + wy1) / 2;
    GP.poly(Mn, [[s0, wy0, 0], [s0, wy1, 0], [s0, wy1, dn], [s0, wy0, dn]], rc, null, [s0 - 1, ym, dn / 2]); GP.poly(Mn, [[s1, wy0, 0], [s1, wy1, 0], [s1, wy1, dn], [s1, wy0, dn]], rc, null, [s1 + 1, ym, dn / 2]);
    GP.poly(Mn, [[s0, wy0, 0], [s1, wy0, 0], [s1, wy0, dn], [s0, wy0, dn]], rc, null, [cx, wy0 - 1, dn / 2]); GP.poly(Mn, [[s0, wy1, 0], [s1, wy1, 0], [s1, wy1, dn], [s0, wy1, dn]], rc, null, [cx, wy1 + 1, dn / 2]);
    for (const s of [s0 - .05, s1 + .05]) GP.box(at(Mn, s, ym + .02, .017), .1, wy1 - wy0 + .2, .034, wd(C.trim));
    GP.box(at(Mn, cx, wy1 + .06, .019), 2 * WIN.hw + .24, .12, .038, wd(C.trim), { b: .012 }); GP.box(at(Mn, cx, wy0 - .02, .05), 2 * WIN.hw + .26, .04, .15, wd(C.trim), { b: .012 }); GP.box(at(Mn, cx, wy0 - .09, .012), 2 * WIN.hw + .06, .09, .024, wd(C.trim));
    const fc = lin('#4a3324'); for (const s of [s0 + .025, s1 - .025, cx]) GP.box(at(Mn, s, ym, dn + .04), s === cx ? .045 : .05, wy1 - wy0, .04, fc); for (const y of [wy0 + .025, wy1 - .025]) GP.box(at(Mn, cx, y, dn + .04), 2 * WIN.hw, .05, .04, fc);
    GO.poly(Mn, [[s0, wy0, dn], [s1, wy0, dn], [s1, wy1, dn], [s0, wy1, dn]], [1, 1, 1], null, [cx, ym, dn - 1]);
    GS.box(at(Mn, cx, wy1 - .03, -.05), 2 * WIN.hw - .03, .05, .055, mul(slat, .8), { b: .006 }); GS.box(at(Mn, cx, wy0 + .022, -.05), 2 * WIN.hw - .05, .024, .05, mul(slat, .8), { b: .004 });
    for (let y = wy0 + WIN.pitch; y < wy1 - .07; y += WIN.pitch) GS.box(at(Mn, cx, y, -.05, 0, .72), 2 * WIN.hw - .06, .0035, .047, mul(slat, .94 + Rn() * .1), { b: 0 });
    for (const s of [-.5, .5]) GS.box(at(Mn, cx + s, ym, -.024), .024, wy1 - wy0 - .08, .003, mul(slat, .7), { b: 0 });
    GM.rod(pt(Mn, s1 - .07, wy1 - .06, -.02), pt(Mn, s1 - .07, 1.5, -.02), .003, lin('#cdbf9f'), 5); GP.lathe(at(Mn, s1 - .07, 1.44, -.02), [[.004, .06], [.012, .045], [.012, .01], [.004, 0]].reverse(), 8, wd('#9a7450'));
  }
  // ── door (+X wall), light switch ───────────────────────────────────────
  { const sc = (DOOR.s0 + DOOR.s1) / 2, dw = DOOR.s1 - DOOR.s0, dh = DOOR.y1, dc = wd(C.door);
    GP.box(at(Me, sc, dh / 2, -.05), dw + .1, dh + .05, .045, dc, { b: .004, g: 1 });
    for (const [x, y, w, h] of [[-.2, 1.5, .3, .86], [.2, 1.5, .3, .86], [-.2, .52, .3, .72], [.2, .52, .3, .72]]) GP.box(at(Me, sc + x, y, -.025), w, h, .02, mul(dc, 1.08), { b: .012, g: 1 });
    for (const s of [DOOR.s0 - .05, DOOR.s1 + .05]) GP.box(at(Me, s, dh / 2 + .03, .017), .1, dh + .06, .034, wd(C.trim)); GP.box(at(Me, sc, dh + .06, .019), dw + .24, .12, .038, wd(C.trim), { b: .012 });
    GB.ball(at(Me, DOOR.s1 - .09, 1.0, .0), .03, brass, 12, 7); GB.cyl(at(Me, DOOR.s1 - .09, 1.0, -.03, 0, Math.PI / 2), .012, .03, 8, brass); GB.box(at(Me, DOOR.s1 - .09, 1.0, -.026), .05, .16, .004, brass, { b: .001 });
    GM.box(at(Me, DOOR.s1 + .26, 1.3, .022), .078, .118, .014, lin(C.cream), { b: .004 }); for (const y of [1.318, 1.282]) GM.cyl(at(Me, DOOR.s1 + .26, y, .029, 0, Math.PI / 2), .009, .008, 8, y > 1.3 ? [.9, .88, .8] : iron); }

  // ── floor, ceiling, rug ────────────────────────────────────────────────
  GF.poly(I4, [[-HW, 0, -HD], [-HW, 0, HD], [HW, 0, HD], [HW, 0, -HD]], [1, 1, 1], [[-HW / 2.4, -HD / 2.4], [-HW / 2.4, HD / 2.4], [HW / 2.4, HD / 2.4], [HW / 2.4, -HD / 2.4]]);
  GMn.poly(I4, [[-HW, H, -HD], [HW, H, -HD], [HW, H, HD], [-HW, H, HD]], lin(C.ceil));
  for (const x of [-3.75, -1.25, 1.25, 3.75]) GP.box(TM(x, H - .09, 0), .18, .18, R.d - .16, wd('#5a4030'), { b: .016 });   // ceiling beams toward the windows
  const RW = 5.0, RD = 3.7, rugT = canvasTex(1024, 760, (c, w, h) => { const Q = rng(8); c.fillStyle = '#2c3046'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9bd9e'; c.fillRect(30, 30, w - 60, h - 60); c.fillStyle = '#633c3b'; c.fillRect(38, 38, w - 76, h - 76);
    c.fillStyle = '#2c3046'; c.fillRect(96, 96, w - 192, h - 192); c.fillStyle = '#69403e'; c.fillRect(104, 104, w - 208, h - 208);
    c.fillStyle = '#b3935a'; for (let x = 67; x < w - 50; x += 34) for (const y of [67, h - 67]) { c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x + 11, y); c.lineTo(x, y + 11); c.lineTo(x - 11, y); c.fill(); } for (let y = 101; y < h - 90; y += 34) for (const x of [67, w - 67]) { c.beginPath(); c.moveTo(x, y - 11); c.lineTo(x + 11, y); c.lineTo(x, y + 11); c.lineTo(x - 11, y); c.fill(); }
    c.fillStyle = 'rgba(46,51,80,.5)'; for (let y = 150; y < h - 130; y += 56) for (let x = 150 + (Math.round(y / 56) % 2) * 28; x < w - 130; x += 56) { c.beginPath(); c.moveTo(x, y - 12); c.lineTo(x + 9, y); c.lineTo(x, y + 12); c.lineTo(x - 9, y); c.fill(); }
    for (let i = 0; i < 5000; i++) { c.fillStyle = Q() < .5 ? 'rgba(255,230,200,.05)' : 'rgba(20,10,10,.07)'; c.fillRect(Q() * w, Q() * h, 3, 3); } });
  GM.box(TM(0, .005, 0), RW, .01, RD, lin('#55292a'), { b: .003 }); plate(g, TM(0, .0108, 0, 0, -Math.PI / 2), RW - .01, RD - .01, rugT, { roughness: .97 });
  for (const s of [-1, 1]) for (let z = -RD / 2 + .02; z < RD / 2; z += .035) GM.box(TM(s * (RW / 2 + .03), .004, z), .06, .004, .016, lin('#cdbf9f'), { b: 0 });

  // ── wall map with pins and strings (window wall, between the windows) ────
  { const mw = 2.36, mh = 1.5, my = 1.92, mapT = canvasTex(1024, 650, (c, w, h) => { const id = c.createImageData(w, h), d = id.data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = fbm(x * .0052 + 3.1, y * .0052 + 7.7, 5) + .16 * fbm(x * .02 + 11, y * .02 + 5, 3) - .08, i = (y * w + x) * 4, land = v > .5, coast = Math.abs(v - .5) < .008, hi = v > .62;
        const col = coast ? [128, 112, 84] : land ? (hi ? [201, 178, 128] : [219, 203, 158]) : (v > .44 ? [176, 200, 205] : [156, 186, 198]); d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; }
      c.putImageData(id, 0, 0); c.strokeStyle = 'rgba(90,80,60,.28)'; c.lineWidth = 1.5; for (let x = 64; x < w; x += 96) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 50; y < h; y += 96) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.strokeStyle = 'rgba(150,50,40,.7)'; c.lineWidth = 3; c.setLineDash([12, 9]); c.beginPath(); c.moveTo(120, 470); c.bezierCurveTo(300, 300, 520, 520, 860, 240); c.stroke(); c.setLineDash([]);
      c.strokeStyle = '#5a4a36'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#e9dfc4'; c.fillRect(w - 250, h - 120, 220, 90); c.strokeStyle = '#5a4a36'; c.lineWidth = 3; c.strokeRect(w - 250, h - 120, 220, 90); c.fillStyle = 'rgba(70,60,45,.7)'; for (let k = 0; k < 4; k++) c.fillRect(w - 232, h - 104 + k * 18, k ? 150 - k * 22 : 184, k ? 6 : 10); });
    plate(g, at(Mn, 0, my, .034), mw, mh, mapT); const fc = wd('#5a3d28');
    for (const s of [-1, 1]) { GP.box(at(Mn, s * (mw / 2 + .03), my, .03), .07, mh + .13, .05, fc); GP.box(at(Mn, 0, my + s * (mh / 2 + .03), .03), mw + .13, .07, .05, fc); }
    const Q = rng(19), pins = []; for (let k = 0; k < 15; k++) { const x = (Q() - .5) * (mw - .3), y = my + (Q() - .5) * (mh - .3), c = [lin('#c23a30'), lin('#2f5fa8'), lin('#e0b83a'), [.9, .9, .86]][k % 4]; pins.push([x, y]); GM.ball(at(Mn, x, y, .058), .014, c, 8, 5); GB.rod(pt(Mn, x, y, .034), pt(Mn, x, y, .05), .0025, lin('#8d9088'), 5); }
    for (const seq of [[0, 4, 8, 12], [1, 5, 9], [2, 6, 10, 14]]) for (let k = 0; k < seq.length - 1; k++) { const a = pins[seq[k]], b = pins[seq[k + 1]]; GM.rod(pt(Mn, a[0], a[1], .047), pt(Mn, b[0], b[1], .047), .0028, lin(k % 2 ? '#a8382e' : '#b9402f'), 5); } }
  // ── cork board (-X wall) ──────────────────────────────────────────────
  { const bt = canvasTex(512, 340, (c, w, h) => { const Q = rng(31); c.fillStyle = '#b08458'; c.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { c.fillStyle = Q() < .5 ? 'rgba(90,60,35,.18)' : 'rgba(225,190,140,.18)'; c.fillRect(Q() * w, Q() * h, 2 + Q() * 3, 2 + Q() * 3); }
      for (let k = 0; k < 8; k++) { const x = 40 + (k % 4) * 115 + Q() * 20, y = 34 + Math.floor(k / 4) * 150 + Q() * 24, pw = 78 + Q() * 22, ph = 100 + Q() * 26; c.save(); c.translate(x + pw / 2, y + ph / 2); c.rotate((Q() - .5) * .16); c.fillStyle = ['#efe9dc', '#e8dcbc', '#f2eee6', '#e3d7b4'][k % 4]; c.fillRect(-pw / 2, -ph / 2, pw, ph);
        c.fillStyle = 'rgba(60,60,70,.55)'; for (let l = 0; l < 7; l++) c.fillRect(-pw / 2 + 8, -ph / 2 + 14 + l * 11, (pw - 16) * (l === 0 ? .6 : .55 + Q() * .45), l === 0 ? 5 : 3); c.fillStyle = ['#c23a30', '#2f5fa8', '#e0b83a'][k % 3]; c.beginPath(); c.arc(0, -ph / 2 + 6, 5, 0, 7); c.fill(); c.restore(); } });
    plate(g, at(Mwe, 2.3, 1.74, .03), 1.3, .86, bt); const fc = wd('#5a3d28'); for (const s of [-1, 1]) { GP.box(at(Mwe, 2.3 + s * .67, 1.74, .025), .05, .96, .04, fc); GP.box(at(Mwe, 2.3, 1.74 + s * .45, .025), 1.39, .05, .04, fc); } }

  // ── filing cabinets (far right corner), folders on them ──────────────────
  for (const [x, k] of [[3.78, 0], [4.34, 1]]) { const A = TM(x, 0, -HD + .36), sc = mul(lin(C.steel), k ? .92 : 1); GM.box(at(A, 0, .66, 0), .52, 1.32, .62, sc, { b: .012 });
    for (let d = 0; d < 4; d++) { const y = .19 + d * .315; GM.box(at(A, 0, y, .313), .47, .285, .014, mul(sc, 1.08), { b: .006 }); GB.box(at(A, 0, y + .04, .327), .16, .022, .016, brass, { b: .004 }); GB.box(at(A, 0, y - .05, .322), .1, .05, .004, brass, { b: .001 }); GM.box(at(A, 0, y - .05, .325), .084, .036, .002, lin(C.cream), { b: 0 }); }
    if (!k) for (let f = 0; f < 3; f++) GM.box(at(A, .02 * f, 1.325 + f * .009, .02, f * .2 - .1), .33, .008, .24, mul(lin('#d7b67e'), .95 + f * .05), { b: .002 }); else GM.box(at(A, 0, 1.4, 0, .3), .3, .16, .22, lin('#8a7a5c'), { b: .008 }); }
  // ── coat stand with a coat and a cap (-X wall) ─────────────────────────
  { const A = TM(-4.5, 0, -.9), wc = wd('#5c3f2b'), ol = lin('#5f6040'); GW.lathe(at(A, 0, 0, 0), [[.2, 0], [.2, .03], [.05, .06], [.024, .1], [.022, 1.74], [.035, 1.76], [.035, 1.8], [0, 1.82]], 12, wc);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; GW.rod(pt(A, Math.cos(a) * .02, 1.6, Math.sin(a) * .02), pt(A, Math.cos(a) * .13, 1.7, Math.sin(a) * .13), .009, wc, 6); }
    GM.box(at(A, .16, 1.18, .05, .3), .14, .92, .4, ol, { b: .04 }); GM.box(at(A, .15, 1.6, .05, .3), .16, .1, .46, mul(ol, .92), { b: .04 }); for (const s of [-1, 1]) GM.box(at(A, .17, 1.2, .05 + s * .26, .3, 0, 0), .1, .7, .1, mul(ol, .95), { b: .03 });
    GM.lathe(at(A, 0, 1.82, 0, 0, .12), [[.1, 0], [.1, .05], [.135, .08], [.13, .1], [0, .11]], 14, k => k < 2 ? lin('#4e4f34') : ol); GM.box(at(A, .09, 1.825, 0, 0, 0, -.25), .1, .008, .16, lin('#3a2a1e'), { b: .003 }); }
  // ── olive banner on a stand (far left corner) ─────────────────────────
  { const A = TM(-4.08, 0, -3.42, .42), wc = wd('#4f3524'); GW.lathe(A, [[.17, 0], [.17, .035], [.06, .07], [.02, .1], [.018, 2.24]], 12, wc); GB.ball(at(A, 0, 2.28, 0), .04, brass, 10, 6); GB.rod(pt(A, -.33, 2.12, .03), pt(A, .33, 2.12, .03), .012, brass, 8);
    const bt = canvasTex(256, 480, (c, w, h) => { const Q = rng(47); c.fillStyle = '#6f6d44'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = Q() < .5 ? 'rgba(255,255,220,.05)' : 'rgba(20,20,0,.07)'; c.fillRect(Q() * w, Q() * h, 2, 5); }
      c.fillStyle = '#c59a4a'; c.fillRect(0, h - 30, w, 30); c.fillStyle = 'rgba(80,55,20,.5)'; for (let x = 0; x < w; x += 6) c.fillRect(x, h - 26, 2, 26); c.fillStyle = '#b08a3e'; c.fillRect(0, 0, w, 8); });
    const GC = new Geo(); GC.surf(at(A, 0, 2.1, .03), 10, 16, (u, w) => [(u - .5) * .58, -w * 1.02, .02 * Math.sin(u * 7 + w * 3.2) * (.25 + w)], [1, 1, 1], true);
    const bm = new THREE.Mesh(GC.build(), patch(std({ map: bt, roughness: .95, side: THREE.DoubleSide }))); bm.castShadow = true; bm.receiveShadow = true; g.add(bm); }
  // ── chairs pushed back from the table ─────────────────────────────────
  const chair = (x, z, yaw) => { const A = TM(x, 0, z, yaw), c = wd('#7d5a3c');
    GW.box(at(A, 0, .45, 0), .44, .04, .42, c, { b: .01 }); for (const s of [-1, 1]) { GW.box(at(A, s * .19, .215, .18), .04, .43, .04, c); GW.box(at(A, s * .19, .47, -.19, 0, -.07), .04, .96, .04, c); GW.box(at(A, s * .19, .14, 0), .025, .025, .34, c); }
    GW.box(at(A, 0, .9, -.215, 0, -.07), .42, .08, .025, c); GW.box(at(A, 0, .7, -.203, 0, -.07), .42, .05, .02, c); for (const s of [-1, 0, 1]) GW.box(at(A, s * .11, .58, -.195, 0, -.07), .035, .2, .014, c);
    GW.box(at(A, 0, .2, .18), .36, .025, .025, c); GW.box(at(A, 0, .2, -.18), .36, .025, .025, c); };
  for (const [x, z, yaw] of [[-1.7, -2.85, .3], [1.25, -3.0, -.25], [2.95, -.45, -1.35], [.95, 2.35, 2.9], [-3.3, 2.6, 2.2], [3.5, 2.0, -2.3]]) chair(x, z, yaw);

  // ── ceiling fan (turns) ───────────────────────────────────────────────
  const FX = .9, FZ = -2.45, bronze = lin('#6b5334'), GFn = new Geo();
  GB.cyl(TM(FX, H - .03, FZ), .07, .03, 14, bronze); GB.cyl(TM(FX, H - .36, FZ), .012, .34, 8, bronze); GB.lathe(TM(FX, H - .47, FZ), [[.03, 0], [.09, .01], [.12, .035], [.12, .08], [.07, .105], [.02, .115]], 18, bronze);
  for (let k = 0; k < 4; k++) { const A = TM(0, 0, 0, k * Math.PI / 2 + .3); GFn.box(at(A, .19, 0, 0), .16, .008, .035, bronze, { b: .002 }); GFn.box(at(A, .5, 0, 0, 0, .2), .52, .012, .14, wd('#6f4a30'), { b: .004 }); }
  const fan = mesh(g, GFn, M.wood, true, 'fan'); fan.position.set(FX, H - .44, FZ);

  // ── lamp over the table: brass rod, green enamel shade, white inside, bulb ─
  const LX = CITY.x, LZ = CITY.z, lampPos = new THREE.Vector3(LX, 2.16, LZ), green = lin('#2f6b4a');
  GB.cyl(TM(LX, H - .025, LZ), .06, .025, 14, brass); GB.cyl(TM(LX, 2.36, LZ), .009, H - 2.385, 8, brass); GB.lathe(TM(LX, 2.27, LZ), [[.03, 0], [.034, .02], [.03, .07], [.016, .095]], 12, brass);
  GM.lathe(TM(LX, 0, LZ), [[.31, 2.075], [.305, 2.09], [.2, 2.19], [.085, 2.27], [.045, 2.3]], 28, k => mul(green, k < 1 ? 1.25 : 1), { cap: false });
  const GLi = new Geo(); GLi.lathe(TM(LX, 0, LZ), [[.04, 2.292], [.08, 2.262], [.195, 2.182], [.3, 2.084]], 28, [1, 1, 1], { cap: false });
  const lampIn = new THREE.MeshStandardMaterial({ color: '#efe6cf', emissive: new THREE.Color(1, .78, .46), emissiveIntensity: 1.3, roughness: .7 }); mesh(g, GLi, lampIn, false, 'lampIn');
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.042, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.9, 2.4) })); bulb.position.set(LX, 2.17, LZ); g.add(bulb);

  mesh(g, GP, M.wood, false, 'panelling'); mesh(g, GW, M.wood, true, 'roomWood'); mesh(g, GM, M.matte, true, 'roomMatte'); mesh(g, GMn, M.matte, false, 'ceiling'); mesh(g, GB, M.metal, true, 'roomMetal'); mesh(g, GF, M.floor, false, 'floor');
  mesh(g, GS, patch(std({ roughness: .8, emissive: new THREE.Color(1, .8, .56), emissiveIntensity: .36 })), false, 'blinds');
  const out = new THREE.Mesh(GO.build(), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.0, 3.55, 2.85), depthWrite: false })); out.renderOrder = -5; g.add(out);

  // ── light shafts from the windows (layers perpendicular to the window wall, additive) and dust ─
  const sd = STATE.sun, tr = new THREE.Vector3(-sd.x, -sd.y, -sd.z), sp = [], su = [], ss = [], si = [], hh = (wy1 - wy0) / 2; let nv = 0;
  for (const cx of WIN.xs) for (let k = 0; k < 28; k++) { const s = .2 + k * .22, c = new THREE.Vector3(cx, wy0 + hh, -HD).addScaledVector(tr, s);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { sp.push(c.x + a * WIN.hw, c.y + b * hh, c.z); su.push(a * .5 + .5, b * .5 + .5); ss.push(s); } si.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3); nv += 4; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setAttribute('aS', new THREE.Float32BufferAttribute(ss, 1)); sg.setIndex(si);
  const shaft = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: { uGain: { value: .075 }, uTime: ctx.U.time }, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute float aS; varying vec2 vU; varying float vS, vY; void main(){ vU = uv; vS = aS; vec4 w = modelMatrix * vec4( position, 1. ); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uGain, uTime; varying vec2 vU; varying float vS, vY;
      void main(){ float e = smoothstep( 0., .16, vU.x ) * smoothstep( 1., .84, vU.x ) * smoothstep( 0., .1, vU.y ) * smoothstep( 1., .9, vU.y );
        float st = .62 + .38 * sin( vU.x * 21. + 1.3 + .2 * sin( uTime * .35 + vS ) ) * sin( vU.x * 6.7 + .6 );
        float a = e * st * smoothstep( .015, .09, abs( vU.x - .5 ) ) * exp( -vS / 3.4 ) * smoothstep( 0., .3, vY ) * uGain;
        gl_FragColor = vec4( vec3( 1., .80, .52 ) * 1.4, a ); }` }));
  shaft.blendDst = THREE.OneFactor; const sm = new THREE.Mesh(sg, shaft); sm.frustumCulled = false; sm.renderOrder = 5; g.add(sm);
  const dn = 700, dp = [], dh = [], Rd = rng(41);
  for (let i = 0; i < dn; i++) { const qy = wy0 + .1 + Rd() * (wy1 - wy0 - .2), s = .3 + Rd() * Math.min(5.6, (qy - .15) / -tr.y - .3), p = new THREE.Vector3(WIN.xs[i % 2] + (Rd() - .5) * 1.5, qy, -HD).addScaledVector(tr, s); dp.push(p.x, p.y, p.z); dh.push(Rd()); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute('aH', new THREE.Float32BufferAttribute(dh, 1));
  const dust = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: { uTime: ctx.U.time, uPx: { value: 1500 } }, depthWrite: false,
    vertexShader: `attribute float aH; uniform float uTime, uPx; varying float vT; void main(){ vec3 p = position + .07 * vec3( sin( uTime * .21 + aH * 6.28 ), sin( uTime * .16 + aH * 9.4 ) * .6, cos( uTime * .19 + aH * 4.4 ) );
      vec4 mv = viewMatrix * modelMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * mv; gl_PointSize = max( uPx * ( .005 + .006 * fract( aH * 7.3 ) ) / -mv.z, 1. ); vT = .45 + .55 * sin( uTime * 1.1 + aH * 40. ); }`,
    fragmentShader: 'varying float vT; void main(){ float d = length( gl_PointCoord - .5 ); gl_FragColor = vec4( vec3( 1., .86, .6 ) * 1.6, smoothstep( .5, .1, d ) * vT * .55 ); }' }));
  dust.blendDst = THREE.OneFactor; const dm = new THREE.Points(dg, dust); dm.frustumCulled = false; dm.renderOrder = 6; g.add(dm);
  dm.onBeforeRender = (rn, sc, cam) => { const rt = rn.getRenderTarget(); dust.uniforms.uPx.value = (rt ? rt.height : rn.domElement.height) * cam.projectionMatrix.elements[5] * .5; };   // grain size in px from the actual camera
  return { lampPos, fan, lampIn, bulb, dust, shaft };
}
