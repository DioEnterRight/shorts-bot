// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/war_room_table.js: the map table of the war room (3.6 x 2.4 m): green felt under the city model, small things (compasses, rolled maps, pencils, mugs, ashtrays, folders,
// papers, a telephone, a stamp pad) and a NAPKIN at MARKS.napkin: a pencil sketch (kind 'plan' or 'bats') draws itself stroke by stroke (sketch 0-1), below it a field for a stamp imprint (stampText).
// Returns { drawNapkin(sketch, imprint), poseStamp(s) -> local position, homeL, hitL, fit, napkin: { w, d, yaw, pos } }.
import * as THREE from 'three';
import { rng, canvasTex, clamp, lerp, ease } from '../core/util.js';
import { Geo, TM, lin, mul, CITY, ROOM, MARKS } from './war_room_kit.js';

function paperCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), R = rng(9); g.fillStyle = '#f2efe8'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = R() < .5 ? 'rgba(255,255,255,.35)' : 'rgba(150,140,120,.07)'; g.fillRect(R() * w, R() * h, 2 + R() * 5, 2 + R() * 5); }
  g.fillStyle = 'rgba(120,110,95,.17)'; for (let y = 26; y < h - 20; y += 13) for (let x = 26; x < w - 20; x += 13) { if (Math.min(x, y, w - x, h - y) < 62) { g.beginPath(); g.arc(x + (Math.round(y / 13) % 2) * 6.5, y, 2.1, 0, 7); g.fill(); } }
  g.strokeStyle = 'rgba(130,120,100,.18)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h * .665); g.lineTo(w, h * .668); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h * .665 + 3); g.lineTo(w, h * .668 + 3); g.stroke();
  return c; }
// sketch strokes (px, canvas 768 wide). kind 'plan' (default): a river, three houses, a curved arrow to a ringed target and a north arrow.
//   kind 'bats' (story preset): a round bat carrying a small bomb with a twin-bell alarm clock, an arrow onto the roof of a little house
function strokes(kind = 'plan') { const R = rng(77), S = [], arc = (cx, cy, rx, ry, a0, a1, n = 26) => { const p = []; for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); } return p; }, add = p => S.push(p.map(([x, y]) => [x + (R() - .5) * 2.4, y + (R() - .5) * 2.4]));
  if (kind !== 'bats') {
    for (const o of [0, 46]) { const r = []; for (let k = 0; k <= 20; k++) { const t = k / 20; r.push([90 + o + t * 520 + Math.sin(t * 5) * 40, 130 + t * 520]); } add(r); }
    const house = (x, y, s) => { add([[x - 40 * s, y], [x - 40 * s, y - 50 * s], [x + 40 * s, y - 50 * s], [x + 40 * s, y], [x - 40 * s, y]]); add([[x - 52 * s, y - 46 * s], [x, y - 92 * s], [x + 52 * s, y - 46 * s]]); add([[x - 10 * s, y], [x - 10 * s, y - 26 * s], [x + 10 * s, y - 26 * s], [x + 10 * s, y]]); };
    house(470, 330, 1); house(600, 420, .8); house(250, 560, .9);
    const ar = []; for (let k = 0; k <= 18; k++) { const t = k / 18; ar.push([lerp(110, 470, t) - Math.sin(t * Math.PI) * 60, lerp(640, 250, t)]); } add(ar); add([[446, 236], [474, 246], [462, 274]]);
    add(arc(470, 290, 92, 70, 0, 6.5, 30)); add([[640, 230], [640, 130]]); add([[624, 156], [640, 130], [656, 156]]); add([[626, 200], [626, 172], [654, 200], [654, 172]]);
    return S; }
  const bx = 262, by = 300, cy = by + 178, kx = bx + 150, ky = cy + 6;
  add(arc(bx, by, 112, 104, -1.3, 5.1, 44)); add([[bx - 78, by - 76], [bx - 96, by - 168], [bx - 30, by - 100]]); add([[bx + 30, by - 100], [bx + 96, by - 168], [bx + 78, by - 76]]);
  for (const s of [-1, 1]) add([[bx + s * 108, by - 20], [bx + s * 210, by - 120], [bx + s * 228, by - 20], [bx + s * 190, by - 44], [bx + s * 176, by + 30], [bx + s * 140, by + 4], [bx + s * 104, by + 40]]);
  for (const s of [-1, 1]) { add(arc(bx + s * 40, by - 22, 13, 15, 0, 6.6, 14)); add(arc(bx + s * 40, by - 20, 4, 5, 0, 7, 8)); }
  add(arc(bx, by + 14, 44, 30, .25, 2.9, 14)); add([[bx - 16, by + 40], [bx - 10, by + 54], [bx - 4, by + 42]]); add([[bx + 4, by + 42], [bx + 10, by + 54], [bx + 16, by + 40]]);
  add([[bx - 50, by + 92], [bx - 58, by + 140]]); add([[bx + 50, by + 92], [bx + 58, by + 140]]);
  add([...arc(bx - 62, cy, 38, 38, 1.571, 4.712, 12), ...arc(bx + 62, cy, 38, 38, -1.571, 1.571, 12), [bx - 62, cy + 38]]); add([[bx - 62, cy - 38], [bx - 62, cy + 38]]); add([[bx + 30, cy - 38], [bx + 30, cy + 38]]);
  add(arc(kx, ky, 46, 46, -1.2, 5.2, 26)); add([[kx, ky], [kx, ky - 26]]); add([[kx, ky], [kx + 18, ky + 8]]);
  add(arc(kx - 30, ky - 50, 17, 13, 3.3, 6.2, 8)); add(arc(kx + 30, ky - 50, 17, 13, 3.2, 6.1, 8)); add([[kx - 8, ky - 62], [kx, ky - 74], [kx + 8, ky - 62]]);
  add([[kx - 30, ky + 36], [kx - 40, ky + 54]]); add([[kx + 30, ky + 36], [kx + 40, ky + 54]]); add([[kx + 62, ky - 44], [kx + 78, ky - 58]]); add([[kx + 70, ky - 26], [kx + 90, ky - 32]]);
  const ar = []; for (let k = 0; k <= 18; k++) { const t = k / 18; ar.push([lerp(bx + 236, 618, t) + Math.sin(t * Math.PI) * 46, lerp(by - 40, 512, t * t * .4 + t * .6)]); } add(ar); add([[596, 486], [620, 518], [650, 492]]);
  add([[548, 600], [548, 668], [692, 668], [692, 600]]); add([[528, 606], [620, 532], [712, 606], [528, 606]]); add([[604, 668], [604, 626], [636, 626], [636, 668]]); add([[566, 618], [590, 618], [590, 642], [566, 642], [566, 618]]);
  return S; }

export function buildTable(ctx, K, g, stampText = 'APPROVED', sketch = 'plan') {
  const R = ROOM, T = R.table, { M, mesh, plate, patch } = K, Rn = rng(3613), Y = T.h, GW = new Geo(), GM = new Geo(), GB = new Geo();
  const tc = (k = 1) => mul(lin('#614637'), k * (.93 + Rn() * .14)), at = (A, ...a) => A.clone().multiply(TM(...a)), pt = (A, x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(A); return [v.x, v.y, v.z]; };
  const brass = lin('#c9a24a'), steel = lin('#8d9088'), iron = lin('#2b2927'), manila = lin('#d7b67e'), cream = [.9, .88, .82];
  // ── table: top of 6 planks, apron, 6 legs, stretchers ──────────────────────
  for (let k = 0; k < 6; k++) GW.box(TM(0, Y - .035, -T.d / 2 + (k + .5) * T.d / 6), T.w, .07, T.d / 6 - .0006, tc(), { b: .004 });
  for (const s of [-1, 1]) { GW.box(TM(0, Y - .14, s * (T.d / 2 - .16)), T.w - .3, .14, .045, tc(.85)); GW.box(TM(s * (T.w / 2 - .16), Y - .14, 0), .045, .14, T.d - .32, tc(.85)); }
  for (const sx of [-1, 0, 1]) { for (const zParam of [-1, 1]) { const x = sx * (T.w / 2 - .17), z = zParam * (T.d / 2 - .17); GW.box(TM(x, (Y - .07) / 2, z), .12, Y - .07, .12, tc(.9), { b: .014 }); GW.box(TM(x, .05, z), .15, .1, .15, tc(.8), { b: .02 }); } GW.box(TM(sx * (T.w / 2 - .17), .2, 0), .06, .06, T.d - .46, tc(.8)); }
  GW.box(TM(0, .2, 0), T.w - .46, .06, .06, tc(.8));
  GM.box(TM(CITY.x, Y + .002, CITY.z), CITY.w + .14, .004, CITY.d + .14, lin('#3d5a44'), { b: .001 });   // green felt under the model
  // ── small things ───────────────────────────────────────────────────────
  { const A = TM(-1.2, Y + .006, -.55, .55); for (const s of [-1, 1]) { GB.rod(pt(A, 0, 0, 0), pt(A, s * .045, 0, .2), .0036, brass, 6); GB.rod(pt(A, s * .045, 0, .2), pt(A, s * .053, 0, .234), .0016, steel, 5); } GB.cyl(at(A, 0, -.005, 0), .012, .01, 12, brass); GB.rod(pt(A, 0, 0, 0), pt(A, 0, 0, -.035), .004, brass, 6); GB.ball(at(A, 0, 0, -.04), .007, brass, 8, 5); }   // compasses
  const roll = (x, z, yaw, len, r) => { const A = TM(x, Y + r, z, yaw, Math.PI / 2), pc = lin('#e6dcc0'); GM.lathe(A, [[r * .4, -len / 2 - .002], [r, -len / 2], [r, len / 2], [r * .4, len / 2 + .002]], 14, k => k === 0 || k === 3 ? mul(pc, .45) : pc); GM.cyl(at(A, 0, len * .18, 0), r + .0012, .012, 14, lin('#8f3b30'), { cap: false }); };
  roll(-1.57, -.72, .08, .78, .03); roll(1.69, -.25, -.06, .6, .024);
  const pencil = (x, z, yaw, col, er) => { const A = TM(x, Y + .0038, z, yaw, Math.PI / 2), c = lin(col), wood = lin('#d9b88a'), pink = lin('#d98a8a'), e = er ? .156 : .172, prof = [[0, 0], [.0011, .004], [.0011, .004], [.0037, .02], [.0037, .02], [.0037, e]], cols = [iron, iron, wood, wood, c, c];
    if (er) { prof.push([.004, e], [.004, e + .01], [.0037, e + .01], [.0037, e + .018]); cols.push(brass, brass, pink, pink); } GM.lathe(A, prof, 6, k => cols[k]); };
  pencil(-1.105, .70, -.1, '#e8b730', true); pencil(-.3, 1.09, 1.5, '#b33a32'); pencil(-.05, 1.115, 1.62, '#3b5f9a'); pencil(.42, 1.08, -1.45, '#2f2f33', true);
  GW.box(TM(.95, Y + .002, 1.1, .05), .32, .004, .034, lin('#d2b07a'), { b: .001 });   // ruler
  const mug = (x, z, yaw, body, rim) => { const A = TM(x, Y, z, yaw), b = lin(body), r = lin(rim);
    GM.lathe(A, [[.036, 0], [.04, .004], [.04, .08], [.04, .08], [.042, .084], [.0385, .084], [.0385, .084], [.037, .078], [.037, .012]], 18, k => k < 3 ? b : k < 6 ? r : mul(b, .8));
    GM.lathe(A, [[.037, .062], [0, .062]], 18, lin('#3a2416'), { cap: false }); const hp = [[.04, .066], [.062, .064], [.07, .045], [.062, .024], [.04, .02]]; for (let k = 0; k < hp.length - 1; k++) GM.rod(pt(A, hp[k][0], hp[k][1], 0), pt(A, hp[k + 1][0], hp[k + 1][1], 0), .0045, b, 6); };
  mug(-1.63, .38, .8, '#ece6d8', '#2c3e66'); mug(1.25, -.28, 2.4, '#ece6d8', '#2c3e66'); mug(1.2, .62, .3, '#7b7a50', '#3c3c28');
  const ashtray = (x, z) => { const A = TM(x, Y, z); GB.lathe(A, [[.05, 0], [.062, .006], [.066, .022], [.06, .024], [.05, .01], [0, .008]], 16, lin('#5a6268')); GM.lathe(A, [[.046, .0105], [0, .0105]], 12, lin('#8b8880'), { cap: false });
    for (const [a, r] of [[.4, .03], [2.6, .02]]) GM.rod(pt(A, Math.cos(a) * r, .016, Math.sin(a) * r), pt(A, Math.cos(a) * (r + .05), .027, Math.sin(a) * (r + .05)), .004, cream, 6); };
  ashtray(-1.5, .08); ashtray(1.42, -1.0);
  const folder = (x, z, yaw, n = 2) => { for (let k = 0; k < n; k++) { const A = TM(x + k * .012, Y + .004 + k * .008, z - k * .009, yaw + k * .09); GM.box(A, .32, .007, .24, mul(manila, .95 + k * .06), { b: .002 }); GM.box(at(A, .1, 0, -.125), .09, .007, .02, manila, { b: .002 }); GM.box(at(A, .006, .0015, .004), .3, .006, .225, cream, { b: .001 }); } };
  folder(1.42, .86, .12, 3); folder(-1.0, .14, -.15, 1);
  const sheetT = canvasTex(256, 360, (c, w, h) => { const Q = rng(3); c.fillStyle = '#efe9dc'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(50,50,60,.6)'; c.fillRect(28, 30, 120, 9); for (let l = 0; l < 20; l++) c.fillRect(28, 62 + l * 13, (w - 56) * (l % 6 === 5 ? .4 : .7 + Q() * .3), 4); });
  plate(g, TM(1.36, Y + .0012, .33, .2, -Math.PI / 2), .21, .297, sheetT); plate(g, TM(1.41, Y + .002, .3, -.12, -Math.PI / 2), .21, .297, sheetT); plate(g, TM(-.62, Y + .0012, 1.09, 1.5, -Math.PI / 2), .12, .17, sheetT); plate(g, TM(-1.02, Y + .0012, -.9, .1, -Math.PI / 2), .21, .297, sheetT);
  { const A = TM(1.44, Y, -.62, -.5), bk = lin('#1f1e21'); GM.box(at(A, 0, .03, 0), .2, .06, .15, bk, { b: .02 }); GM.box(at(A, 0, .075, -.02), .12, .04, .08, bk, { b: .015 }); GM.lathe(at(A, 0, .06, .05, 0, .5), [[.04, 0], [.04, .006]], 16, lin('#c9c2b0'));   // telephone
    GM.rod(pt(A, -.1, .108, -.02), pt(A, .1, .108, -.02), .014, bk, 8); for (const s of [-1, 1]) GM.ball(at(A, s * .1, .1, -.02), .026, bk, 10, 6); }
  { const A = TM(-1.57, Y, .66, .15); GB.box(at(A, 0, .007, 0), .13, .014, .085, lin('#3a3d42'), { b: .003 }); GM.box(at(A, 0, .0145, 0), .114, .003, .07, lin('#a82a22'), { b: 0 }); GB.box(at(A, 0, .004, -.095), .13, .007, .085, lin('#3a3d42'), { b: .003 }); }   // stamp pad
  mesh(g, GW, M.wood, true, 'table'); mesh(g, GM, M.matte, true, 'tableProps'); mesh(g, GB, M.metal, true, 'tableMetal');

  // ── napkin: canvas 768 x 1075 = 0.19 x 0.266 m; the sketch on top, below the fold a field for the stamp ──
  const NW = .19, ND = .266, CW = 768, CH = 1075, NYAW = .05, np = new THREE.Vector3(MARKS.napkin.x, Y + .0012, MARKS.napkin.z);
  const paper = paperCanvas(CW, CH), cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const cg = cv.getContext('2d'), ntex = new THREE.CanvasTexture(cv); ntex.colorSpace = THREE.SRGBColorSpace; ntex.anisotropy = 8;
  const GN = new Geo(); GN.surf(new THREE.Matrix4(), 14, 18, (u, w) => { const k = Math.max(0, Math.abs(u - .5) * 2 * Math.abs(w - .5) * 2 - .5) / .5; return [(u - .5) * NW, k * k * .006 + .0005 * Math.sin(u * 9 + w * 6), (w - .5) * ND]; }, [1, 1, 1], true);
  const nm = new THREE.Mesh(GN.build(), patch(new THREE.MeshStandardMaterial({ map: ntex, roughness: .96, side: THREE.DoubleSide }))); nm.position.copy(np); nm.rotation.y = NYAW; nm.receiveShadow = true; nm.name = 'napkin'; g.add(nm);
  const SK = strokes(sketch), lens = SK.map(p => { let l = 0; for (let k = 1; k < p.length; k++) l += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); return l + 40; }), tot = lens.reduce((a, b) => a + b, 0);
  let sb = [1e9, 1e9, -1e9, -1e9]; for (const p of SK) for (const [x, y] of p) sb = [Math.min(sb[0], x), Math.min(sb[1], y), Math.max(sb[2], x), Math.max(sb[3], y)];
  // imprint: red frame with the text, the font size is measured so the text fills the inner frame; turned by -6 deg
  const IMP = { x: 384, y: 888, w: 576, h: 196, a: -.105 }, stampC = document.createElement('canvas'); stampC.width = 660; stampC.height = 320; let fit;
  { const s = stampC.getContext('2d'), Q = rng(5), F = '"Impact", "Arial Black", "Helvetica Neue", sans-serif', inner = IMP.w - 52 - 48; s.translate(330, 160); s.rotate(IMP.a); s.strokeStyle = s.fillStyle = '#bf2a20';
    s.lineWidth = 15; s.strokeRect(-IMP.w / 2 + 8, -IMP.h / 2 + 8, IMP.w - 16, IMP.h - 16); s.lineWidth = 4; s.strokeRect(-IMP.w / 2 + 26, -IMP.h / 2 + 26, IMP.w - 52, IMP.h - 52);
    s.font = '100px ' + F; const w100 = s.measureText(stampText).width, fs = Math.min(122, 100 * inner / w100); s.font = fs.toFixed(1) + 'px ' + F; s.textAlign = 'center'; s.textBaseline = 'middle'; const tw = s.measureText(stampText).width; s.fillText(stampText, 0, 5);
    const ca = Math.cos(IMP.a), sa = Math.abs(Math.sin(IMP.a)), bw = IMP.w * ca + IMP.h * sa, bh = IMP.w * sa + IMP.h * ca;
    fit = { font: +fs.toFixed(1), textW: Math.round(tw), frameInnerW: IMP.w - 52, imprint: [Math.round(IMP.x - bw / 2), Math.round(IMP.y - bh / 2), Math.round(IMP.x + bw / 2), Math.round(IMP.y + bh / 2)], sketch: sb.map(Math.round), canvas: [CW, CH] };
    fit.ok = tw <= IMP.w - 52 - 30 && fit.imprint[1] > sb[3] + 40 && fit.imprint[0] > 20 && fit.imprint[2] < CW - 20 && fit.imprint[3] < CH - 20;
    s.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { s.fillStyle = `rgba(0,0,0,${.25 + Q() * .6})`; s.beginPath(); s.arc((Q() - .5) * IMP.w, (Q() - .5) * IMP.h, .8 + Q() * 2.6, 0, 7); s.fill(); } }
  let key = -1;
  function drawNapkin(sk, imp) { const kk = Math.round(sk * 2000) * 2 + (imp > 0 ? 1 : 0); if (kk === key) return; key = kk; cg.globalAlpha = 1; cg.drawImage(paper, 0, 0); let rem = sk * tot; cg.lineCap = cg.lineJoin = 'round';
    for (let i = 0; i < SK.length && rem > 0; i++) { const p = SK[i], want = Math.min(rem, lens[i] - 40); rem -= lens[i]; if (want <= 0) continue;
      for (const [lw, st, ox] of [[6.4, 'rgba(52,50,60,.9)', 0], [2.4, 'rgba(26,26,34,.4)', .9]]) { cg.lineWidth = lw; cg.strokeStyle = st; cg.beginPath(); cg.moveTo(p[0][0] + ox, p[0][1] + ox); let acc = 0;
        for (let k = 1; k < p.length; k++) { const d = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]); if (acc + d <= want) { cg.lineTo(p[k][0] + ox, p[k][1] + ox); acc += d; } else { const f = (want - acc) / d; cg.lineTo(lerp(p[k - 1][0], p[k][0], f) + ox, lerp(p[k - 1][1], p[k][1], f) + ox); break; } }
        cg.stroke(); } }
    if (imp > 0) { cg.globalAlpha = .9; cg.drawImage(stampC, IMP.x - stampC.width / 2, IMP.y - stampC.height / 2); cg.globalAlpha = 1; }
    ntex.needsUpdate = true; }
  drawNapkin(0, 0);
  // ── stamp: rubber plate, wooden block, turned handle; origin = bottom of the rubber ──
  const GS = new Geo(); GS.box(TM(0, .0035, 0), .156, .007, .052, lin('#8c2a22'), { b: .001 }); GS.box(TM(0, .018, 0), .166, .022, .062, lin('#6a4630'), { b: .004 });
  GS.lathe(TM(0, .029, 0), [[.024, 0], [.02, .008], [.013, .02], [.012, .05], [.02, .062], [.028, .078], [.027, .094], [.016, .104], [0, .106]], 16, lin('#c79a62'));
  const stamp = mesh(g, GS, M.wood, true, 'stamp');
  const hitL = new THREE.Vector3((IMP.x / CW - .5) * NW, 0, (IMP.y / CH - .5) * ND).applyAxisAngle(new THREE.Vector3(0, 1, 0), NYAW).add(np); hitL.y = Y + .0016;
  const homeL = new THREE.Vector3(-1.56, Y, .9), homeYaw = .35, hitYaw = NYAW - IMP.a;
  function poseStamp(s) { const p = new THREE.Vector3(); let ry = homeYaw;
    if (s <= 0 || s >= 1) p.copy(homeL);
    else if (s < .5) { const t = s / .5, hm = ease(t / .62), lift = t < .72 ? .2 * ease(t / .3) : .2 * (1 - Math.pow((t - .72) / .28, 2.6)); p.lerpVectors(homeL, hitL, hm); p.y += lift; ry = lerp(homeYaw, hitYaw, hm); }
    else { const t = (s - .5) / .5, hb = ease((t - .3) / .6), lift = .2 * ease((t - .1) / .28) * (1 - ease((t - .72) / .28)); p.lerpVectors(hitL, homeL, hb); p.y += lift; ry = lerp(hitYaw, homeYaw, hb); }
    stamp.position.copy(p); stamp.rotation.y = ry; return p; }
  poseStamp(0);
  return { drawNapkin, poseStamp, homeL, hitL, fit, napkin: { w: NW, d: ND, yaw: NYAW, pos: np } };
}
