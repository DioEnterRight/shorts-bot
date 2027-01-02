// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/boardroom.js: board room on the 4th floor of the company headquarters (shell: sets/hq.js; this module furnishes it). Walnut wall panels with a plinth and
// a crown moulding on the west wall, a wall screen with three slides (o.screen: 'idle' company slide with the brand, 'inv' INDEPENDENT INVESTIGATION, 'crisis' CRISIS MEETING),
// a long walnut table on two pedestals with a cable cover, 8 high-back leather chairs on chrome bases (instanced, slightly pushed back and turned),
// note pads, pens, folders, water glasses on coasters, carafes on trays, a conference phone, documents, laptops, name tents, a sideboard under the screen (book, vase with twigs,
// tray with a bottle, photo frame), a coffee corner, three plants, two framed prints, a mobile whiteboard, a wall clock (9:10 by day, 11:40 at night), two sconces,
// a linear pendant over the table (x U.lamps, off at night), a table lamp that only burns at night, a cool city glow through the south glass at night.
// Units: metres, headquarters local frame (sets/hq_kit.js BOARD: x -6..8, z 5..12, floor TOP = 12.5). The table is 6.1 m long (it leaves 0.55 m to the end seats).
// build(ctx, o) -> { group, update(t), set({ screen, night }), spots, cams, lights, screen, tableLength }
//   o.origin / o.rot as sets/hq.js (default HQ_ORIGIN; build it together with sets/hq.js for the glass, ceiling and facade); o.brand (default 'HEADQUARTERS'), o.accent;
//   o.screen = 'idle' | 'inv' | 'crisis'; o.night = true / false (default: from the state, U.night > 0.95). spots (world): chairman, seat0 ... seat7 (seated, yaw toward the table).
//   cams (world): day (wide from the north-east corner), screen (screen and chairman), night (along the table axis), detail (the table from a seat), table.
// Light: hq_day by day, hq_night for the night meeting, with ctx.setState(name, true). Demo: sets/boardroom_demo.js.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOARD, TOP, CEIL, SLAB, P as HP, PAL as HPAL, HQ_ORIGIN, root, placeRoot, camsW, spotsW, capFont, drawBrand } from './hq_kit.js';

export async function build(ctx, o = {}) {
  const { util, U } = ctx, { clamp, sst, rng } = util, L = { BOARD, TOP, CEIL, SLAB, P: HP, PAL: { ...HPAL, green: o.accent || HPAL.green } };
  const B = L.BOARD, Y = B.y, T0 = L.P.boardTable, TW = L.P.boardTableW, TH = .75;
  const seats = L.P.boardSeats, endX = [seats[6].x, seats[7].x];
  const TL = Math.min(L.P.boardTableL, Math.abs(endX[1] - endX[0]) - 1.1);   // shortened table (see the header)
  const group = root(ctx, 'boardroom');
  await capFont();
  RectAreaLightUniformsLib.init();

  const mat = (col, rough = .7, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal, ...o });
  const shadow = (o, c = true, r = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = c; m.receiveShadow = r; } }); return o; };
  const box = (w, h, d, r, m, x, y, z, parent = group) => { const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2) * .999) : new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const q = new THREE.Object3D();
  const inst = (geo, m, list, cast = true) => { const o = new THREE.InstancedMesh(geo, m, list.length); list.forEach((it, i) => { q.position.set(it[0], it[1], it[2]); q.rotation.set(it[3] || 0, it[4] || 0, it[5] || 0); q.scale.set(it[6] || 1, it[7] || 1, it[8] || 1); q.updateMatrix(); o.setMatrixAt(i, q.matrix); }); o.castShadow = cast; o.receiveShadow = true; group.add(o); return o; };
  const G = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const g = geo.index ? geo : geo; g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };

  // wood: walnut with a fine grain (the wood is almost smooth, a weak grain), veneer on the table and the panels
  const woodTex = (base, seed, w = 512, h = 512) => util.canvasTex(w, h, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); const r = rng(seed);
    for (let i = 0; i < 90; i++) { const x = r() * W, a = .03 + r() * .05; g.strokeStyle = r() < .5 ? `rgba(40,22,10,${a})` : `rgba(255,220,180,${a * .7})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= H; y += 32) g.lineTo(x + Math.sin(y * .01 + i) * 6 + (r() - .5) * 2, y); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * H; const gr = g.createRadialGradient(x, y, 0, x, y, 40 + r() * 60); gr.addColorStop(0, 'rgba(50,28,12,.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); } }, { repeat: true });
  const wt = woodTex(L.PAL.walnut, 3), walnutM = mat('#ffffff', .55, 0, { map: wt }), walnutDark = mat('#4a3121', .6), brass = mat('#b8914e', .45, .65), chrome = mat('#a9aeb5', .45, .7), blackM = mat('#1f1e21', .6);
  const leather = mat(L.PAL.leather, .55), leatherHi = mat('#2c292b', .55);

  // ── west wall: walnut panels with joints, plinth, crown moulding ─────
  const WX = B.x0, WH = L.CEIL;
  box(.06, WH, B.z1 - B.z0, 0, walnutDark, WX + .03, Y + WH / 2, (B.z0 + B.z1) / 2);
  { const pw = (B.z1 - B.z0 - .04) / 7, pan = [];
    for (let i = 0; i < 7; i++) for (const [y0, y1] of [[.14, 2.25], [2.27, WH - .1]]) pan.push([WX + .075, Y + (y0 + y1) / 2, B.z0 + .02 + pw * (i + .5), 0, 0, 0, 1, (y1 - y0) / 2.11, 1]);
    const pg = new RoundedBoxGeometry(.03, 2.11, pw - .016, 2, .006); const pt = woodTex(L.PAL.walnut, 9); pt.repeat.set(.6, 1.6);
    inst(pg, mat('#ffffff', .52, 0, { map: pt }), pan); }
  box(.04, .14, B.z1 - B.z0, .006, mat('#2a1d14', .6), WX + .08, Y + .07, (B.z0 + B.z1) / 2);
  box(.05, .06, B.z1 - B.z0, .008, walnutDark, WX + .085, Y + WH - .05, (B.z0 + B.z1) / 2);

  // ── wall screen on the west wall (screenMaterial: exact colours; o.screen picks the slide) ─
  const SW = 2.9, SH = SW * 9 / 16, scrY = Y + 1.62, scrZ = T0.z;
  const scrTex = (fn) => util.canvasTex(1920, 1080, (g, w, h) => { fn(g, w, h); });
  const txt = (g, s, x, y, px, wt = 800, col = '#f2f5f8', sp = 0, al = 'center') => { g.font = `${wt} ${px}px CapFont`; g.fillStyle = col; g.textBaseline = 'middle'; const cw = [...s].map(c => g.measureText(c).width), tw = cw.reduce((a, b) => a + b, 0) + sp * (s.length - 1); let xx = al === 'center' ? x - tw / 2 : x; [...s].forEach((c, i) => { g.textAlign = 'left'; g.fillText(c, xx, y); xx += cw[i] + sp; }); return tw; };
  const bg = (g, w, h, a, b) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2; for (let x = 0; x < w; x += 80) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } };
  const SCR = {
    idle: scrTex((g, w, h) => { bg(g, w, h, '#0d1a26', '#132538'); g.save(); g.translate(w / 2 - 820, 380); drawBrand(g, 1640, 180, { name: o.brand || 'HEADQUARTERS', fg: '#f4f6f8', mark: L.PAL.green, size: .9 }); g.restore(); g.fillStyle = L.PAL.green; g.fillRect(w / 2 - 330, 600, 660, 16); txt(g, 'BOARD OF DIRECTORS', w / 2, 700, 64, 700, '#9fb3c6', 14); txt(g, 'Q3 REVIEW', w / 2, 820, 48, 600, '#6f8aa3', 10); }),
    inv: scrTex((g, w, h) => { bg(g, w, h, '#1a0d10', '#2a1218'); g.fillStyle = '#c3302a'; g.fillRect(0, 0, w, 26); g.fillRect(150, 300, 14, 470);
      txt(g, 'BOARD OF DIRECTORS  ·  CONFIDENTIAL', 210, 250, 46, 700, '#e7a19b', 8, 'left'); txt(g, 'INDEPENDENT', 205, 430, 190, 900, '#f6f2f0', 6, 'left'); txt(g, 'INVESTIGATION', 205, 640, 190, 900, '#f6f2f0', 6, 'left');
      txt(g, 'SPECIAL COMMITTEE  ·  OUTSIDE COUNSEL RETAINED', 210, 830, 46, 600, '#b98d88', 6, 'left'); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(150, 920, w - 300, 3); }),
    crisis: scrTex((g, w, h) => { bg(g, w, h, '#1d0507', '#300a0d'); g.fillStyle = '#e0372d'; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 34, w, 34);
      g.strokeStyle = '#e0372d'; g.lineWidth = 10; g.strokeRect(120, 230, w - 240, 560); txt(g, 'CRISIS', w / 2, 400, 230, 900, '#fff1ee', 26); txt(g, 'MEETING', w / 2, 630, 230, 900, '#fff1ee', 26);
      txt(g, 'BOARD OF DIRECTORS  ·  WEDNESDAY  ·  11:40 PM', w / 2, 900, 52, 700, '#f0a39b', 8); }),
  };
  const scrM = ctx.screenMaterial(SCR.idle, { gain: 1.0 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), scrM); screen.rotation.y = Math.PI / 2; screen.position.set(WX + .13, scrY, scrZ); group.add(screen);
  box(.05, SH + .05, SW + .05, .012, mat('#121214', .5, .3), WX + .1, scrY, scrZ);
  const scrGlow = new THREE.RectAreaLight(new THREE.Color(.6, .7, .9), 0, SW, SH); scrGlow.position.set(WX + .16, scrY, scrZ); scrGlow.lookAt(WX + 3, scrY, scrZ); group.add(scrGlow);

  // ── rug ───────────────────────────────────────────────────────────────
  const rugTex = util.canvasTex(1024, 512, (g, w, h) => { g.fillStyle = L.PAL.carpet; g.fillRect(0, 0, w, h); const r = rng(6);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${.03 + r() * .04})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.strokeStyle = '#454b56'; g.lineWidth = 34; g.strokeRect(17, 17, w - 34, h - 34); g.strokeStyle = 'rgba(200,190,170,.35)'; g.lineWidth = 4; g.strokeRect(46, 46, w - 92, h - 92); });
  box(TL + 2.6, .014, TW + 2.5, .006, mat('#ffffff', .95, 0, { map: rugTex }), T0.x, Y + .007, T0.z);

  // ── table: thick walnut top with a bevel, two pedestals, a central strip with power outlets ─
  const topTex = woodTex(L.PAL.walnut, 21, 1024, 256); topTex.repeat.set(1, 1);
  const tbl = new THREE.Group(); tbl.position.set(T0.x, Y, T0.z); group.add(tbl);
  box(TL, .06, TW, .018, mat('#ffffff', .5, 0, { map: topTex }), 0, TH - .03, 0, tbl);
  for (const s of [-1, 1]) { box(.14, TH - .06, TW - .5, .01, walnutDark, s * (TL / 2 - .9), (TH - .06) / 2, 0, tbl); box(.5, .04, TW - .35, .01, blackM, s * (TL / 2 - .9), .02, 0, tbl); }
  box(TL - 2.2, .1, .06, .01, walnutDark, 0, TH - .11, 0, tbl);
  box(TL * .55, .004, .16, .002, mat('#2a2826', .5, .3), 0, TH + .002, 0, tbl);   // central strip (cable cover)
  for (const x of [-1.2, 1.1]) { box(.22, .006, .1, .002, brass, x, TH + .004, 0, tbl); for (const dx of [-.06, 0, .06]) box(.025, .004, .03, .002, mat('#121214', .5), x + dx, TH + .008, 0, tbl); }

  // ── chairs: high leather back, armrests, chrome star base with casters (instanced) ─
  const chairLeather = mergeGeometries([
    G(new RoundedBoxGeometry(.54, .1, .52, 3, .04), 0, .42, .02),
    G(new RoundedBoxGeometry(.52, .74, .09, 3, .04), 0, .93, -.235, -.12),
    G(new RoundedBoxGeometry(.46, .1, .1, 2, .035), 0, 1.24, -.27, -.12),
    G(new RoundedBoxGeometry(.06, .03, .3, 2, .012), -.285, .67, .02), G(new RoundedBoxGeometry(.06, .03, .3, 2, .012), .285, .67, .02),
  ].map(g => g.index ? g.toNonIndexed() : g), false);
  const chairMetal = mergeGeometries([
    G(new THREE.CylinderGeometry(.026, .03, .3, 14), 0, .23, 0), G(new THREE.CylinderGeometry(.045, .045, .06, 14), 0, .35, 0),
    ...[0, 1, 2, 3, 4].map(i => G(new THREE.BoxGeometry(.05, .035, .33), 0, .06, .165, 0, i * Math.PI * 2 / 5)),
    ...[0, 1, 2, 3, 4].map(i => G(new THREE.CylinderGeometry(.028, .028, .035, 12), Math.sin(i * Math.PI * 2 / 5) * .32, .02, Math.cos(i * Math.PI * 2 / 5) * .32, 0, 0, Math.PI / 2)),
    G(new THREE.BoxGeometry(.03, .18, .03), -.285, .56, .05), G(new THREE.BoxGeometry(.03, .18, .03), .285, .56, .05),
    G(new THREE.BoxGeometry(.05, .03, .3), 0, .38, -.18, .5),
  ].map(g => g.index ? g.toNonIndexed() : g), false);
  const spots = {}, chairs = [];
  seats.forEach((p, i) => { let yaw = Math.abs(p.z - T0.z) < .05 ? (p.x < T0.x ? Math.PI / 2 : -Math.PI / 2) : (p.z < T0.z ? 0 : Math.PI);
    const back = .06 + (i % 3) * .035, sx = p.x - Math.sin(yaw) * back, zParam = p.z - Math.cos(yaw) * back, tw = (i * 37 % 7 - 3) * .03;   // chairs slightly pushed back and turned (they look used)
    chairs.push([sx, Y, zParam, 0, yaw + tw]); spots[i === 6 ? 'chairman' : 'seat' + i] = { pos: new THREE.Vector3(p.x, Y, p.z), yaw, seated: true }; });
  inst(chairLeather, leather, chairs); inst(chairMetal, chrome, chairs);

  // ── on the table: note pads, pens, folders, water glasses, carafes, conference phone, laptops, documents ─
  const padTex = util.canvasTex(256, 360, (g, w, h) => { g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2a30'; g.fillRect(0, 0, w, 22); g.strokeStyle = 'rgba(80,110,160,.35)'; g.lineWidth = 2; for (let y = 60; y < h - 10; y += 16) { g.beginPath(); g.moveTo(14, y); g.lineTo(w - 14, y); g.stroke(); } g.strokeStyle = 'rgba(200,60,60,.35)'; g.beginPath(); g.moveTo(36, 22); g.lineTo(36, h); g.stroke();
    g.strokeStyle = 'rgba(30,30,60,.55)'; g.lineWidth = 2.5; g.beginPath(); for (let k = 0; k < 4; k++) { g.moveTo(44, 70 + k * 32); for (let x = 44; x < 120 + k * 25; x += 6) g.lineTo(x, 70 + k * 32 + Math.sin(x * .4 + k) * 3); } g.stroke(); });
  const folderTex = util.canvasTex(256, 340, (g, w, h) => { g.fillStyle = '#1f2c40'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#c7a35c'; g.font = '700 22px CapFont'; g.textAlign = 'center'; g.fillText('BOARD OF DIRECTORS', w / 2, 120); g.fillStyle = '#c3302a'; g.font = '800 20px CapFont'; g.fillText('CONFIDENTIAL', w / 2, 160); });
  const docTex = util.canvasTex(256, 340, (g, w, h) => { g.fillStyle = '#f3f0e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1b19'; g.font = '800 18px CapFont'; g.fillText('MEMORANDUM', 22, 40); g.fillStyle = '#c3302a'; g.fillRect(22, 52, 90, 4); const r = rng(5); g.fillStyle = 'rgba(30,30,30,.5)'; for (let i = 0; i < 16; i++) g.fillRect(22, 80 + i * 14, 120 + r() * 90, 5); });
  const padM = [mat('#e9e5dc', .8), mat('#e9e5dc', .8), mat('#ffffff', .8, 0, { map: padTex }), mat('#e9e5dc', .8), mat('#e9e5dc', .8), mat('#e9e5dc', .8)];
  const folderM = [mat('#1f2c40', .6), mat('#1f2c40', .6), mat('#ffffff', .6, 0, { map: folderTex }), mat('#1f2c40', .6), mat('#1f2c40', .6), mat('#1f2c40', .6)];
  const docM = [mat('#efece4', .85), mat('#efece4', .85), mat('#ffffff', .85, 0, { map: docTex }), mat('#efece4', .85), mat('#efece4', .85), mat('#efece4', .85)];
  const glassM = ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: '#dfeef2', roughness: .12, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide }));
  const waterM = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#a8d4e0', roughness: .2, transparent: true, opacity: .35, depthWrite: false }));
  const glassGeo = new THREE.CylinderGeometry(.036, .03, .12, 24, 1, true), waterGeo = new THREE.CylinderGeometry(.033, .029, .075, 24);
  const r0 = rng(77), glasses = [], waters = [], coasters = [];
  seats.forEach((p, i) => { const yaw = spots[i === 6 ? 'chairman' : 'seat' + i].yaw, fx = Math.sin(yaw), fz = Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);   // f = toward the table, r = to the right
    const at = (a, b) => [p.x + fx * a + rx * b, p.z + fz * a + rz * b];   // a = from the chair toward the table, b = sideways
    const e = Math.abs(p.z - T0.z) < .05 ? .55 + .33 : .4 + .3;                // table edge from the seat + margin
    const [px, pz] = at(e, -.05); const pad = box(.21, .012, .297, .002, padM, px, Y + TH + .006, pz); pad.rotation.y = yaw + (r0() - .5) * .2;
    const [fx2, fz2] = at(e + .04, .3); if (i % 2 === 0) { const f = box(.24, .016, .32, .004, folderM, fx2, Y + TH + .008, fz2); f.rotation.y = yaw + (r0() - .5) * .3; }
    const [pnx, pnz] = at(e - .02, .14); const pen = new THREE.Mesh(new THREE.CylinderGeometry(.0045, .0045, .14, 10), i % 3 ? blackM : chrome); pen.rotation.order = 'YXZ'; pen.rotation.set(Math.PI / 2, yaw + .3, 0); pen.position.set(pnx, Y + TH + .005, pnz); shadow(pen); group.add(pen);
    const [gx, gz] = at(e + .18, .22); glasses.push([gx, Y + TH + .066, gz]); waters.push([gx, Y + TH + .043, gz]); coasters.push([gx, Y + TH + .003, gz]);
    if (i === 1 || i === 4) { const [lx, lz] = at(e + .12, -.32); const lap = new THREE.Group(); lap.position.set(lx, Y + TH, lz); lap.rotation.y = yaw + (i === 1 ? .15 : -.2);
      box(.32, .014, .22, .006, mat('#9aa0a8', .45, .6), 0, .007, 0, lap); box(.13, .002, .05, .001, mat('#7d838b', .5, .5), 0, .015, .05, lap); group.add(lap); }
  });
  const gl = new THREE.InstancedMesh(glassGeo, glassM, glasses.length), wa = new THREE.InstancedMesh(waterGeo, waterM, waters.length);
  glasses.forEach((g, i) => { q.position.set(...g); q.rotation.set(0, 0, 0); q.scale.set(1, 1, 1); q.updateMatrix(); gl.setMatrixAt(i, q.matrix); q.position.set(...waters[i]); q.updateMatrix(); wa.setMatrixAt(i, q.matrix); }); group.add(gl, wa);
  inst(new THREE.CylinderGeometry(.045, .045, .006, 24), mat('#2a2a2c', .6), coasters);
  // carafes on trays
  const carafeGeo = new THREE.LatheGeometry([[0, 0], [.055, 0], [.06, .02], [.06, .14], [.045, .19], [.022, .23], [.022, .27], [.026, .275]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  for (const x of [T0.x - 1.9, T0.x + 2.0]) { box(.36, .012, .2, .004, mat('#2a2826', .5, .2), x, Y + TH + .006, T0.z); const c = new THREE.Mesh(carafeGeo, glassM); c.position.set(x - .07, Y + TH + .012, T0.z); group.add(c);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(.054, .052, .13, 24), waterM); w.position.set(x - .07, Y + TH + .08, T0.z); group.add(w);
    for (const dx of [.06, .12]) { const g2 = new THREE.Mesh(glassGeo, glassM); g2.position.set(x + dx, Y + TH + .072, T0.z + (dx > .1 ? .04 : -.03)); group.add(g2); } }
  // conference phone, documents
  { const ph = new THREE.Group(); ph.position.set(T0.x - .9, Y + TH, T0.z); const sh = new THREE.Shape(); for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + Math.PI / 2; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * .15, Math.sin(a) * .15); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: .025, bevelEnabled: true, bevelThickness: .008, bevelSize: .02, bevelSegments: 3 }); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat('#2b2c30', .55)); m.position.y = .008; ph.add(m);
    const led = new THREE.Mesh(new THREE.CircleGeometry(.012, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, 1.4, .5) })); led.rotation.x = -Math.PI / 2; led.position.y = .043; ph.add(led); shadow(ph); group.add(ph); }
  [[T0.x + .3, T0.z - .25, .4], [T0.x + .45, T0.z - .2, -.2], [T0.x - .5, T0.z + .3, 1.2]].forEach(([x, z, r], i) => { const d = box(.21, .002, .297, 0, docM, x, Y + TH + .002 + i * .0021, z); d.rotation.y = r; });

  // ── sideboard under the screen ─────────────────────────────────────────
  { const cx = WX + .36, cz = scrZ, cw = 2.6, cr = new THREE.Group(); group.add(cr);
    box(.5, .66, cw, .012, walnutM, cx, Y + .39, cz, cr); box(.46, .06, cw - .08, .01, blackM, cx, Y + .03, cz, cr);
    for (let i = 0; i < 4; i++) { const z = cz - cw / 2 + cw / 8 * (2 * i + 1); box(.012, .58, cw / 4 - .02, .004, mat('#ffffff', .55, 0, { map: wt }), cx + .256, Y + .39, z, cr); box(.016, .16, .016, .006, brass, cx + .27, Y + .5, z + (i % 2 ? -1 : 1) * (cw / 8 - .06), cr); }
    // on it: a book, a vase with twigs, a tray with a bottle and glasses, a photo frame
    box(.24, .04, .17, .004, mat('#7a2e2a', .7), cx - .02, Y + .74, cz - .9, cr); box(.22, .03, .16, .004, mat('#d8cfbf', .8), cx - .01, Y + .775, cz - .9, cr);
    const vase = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.07, 0], [.09, .08], [.06, .25], [.04, .3], [.045, .31]].map(([x, y]) => new THREE.Vector2(x, y)), 24), mat('#d9d3c7', .5)); vase.position.set(cx, Y + .72, cz + 1.0); shadow(vase); cr.add(vase);
    const r = rng(13); for (let i = 0; i < 7; i++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.003, .004, .5 + r() * .25, 5), mat('#4a3a2a', .7)); st.position.set(cx + (r() - .5) * .05, Y + 1.25, cz + 1.0 + (r() - .5) * .05); st.rotation.set((r() - .5) * .6, 0, (r() - .5) * .6); shadow(st); cr.add(st); }
    box(.3, .012, .2, .004, mat('#2a2826', .5, .2), cx, Y + .726, cz + .45, cr); const bt = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, .24, 20), mat('#2f6b5a', .3)); bt.position.set(cx - .05, Y + .85, cz + .45); shadow(bt); cr.add(bt);
    for (const dz of [.05, -.05]) { const g2 = new THREE.Mesh(glassGeo, glassM); g2.position.set(cx + .07, Y + .79, cz + .45 + dz); cr.add(g2); }
    const fr = box(.02, .2, .26, .004, blackM, cx + .08, Y + .83, cz - .45, cr); fr.rotation.z = .12; }

  // ── coffee corner by the east partition, plants in the corners ─
  { const cx = B.x1 - .32, cz = B.z0 + 1.6; box(.55, .9, 1.4, .012, walnutM, cx, Y + .45, cz); box(.57, .03, 1.42, .008, mat('#d9d4ca', .5), cx, Y + .915, cz);
    box(.34, .4, .3, .02, mat('#2b2c30', .45, .4), cx - .02, Y + 1.13, cz - .35); box(.1, .02, .12, .004, chrome, cx - .17, Y + 1.03, cz - .35);
    const cup = new THREE.CylinderGeometry(.04, .033, .085, 20); for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(cup, mat('#f0ede6', .5)); c.position.set(cx - .1 + (i % 2) * .1, Y + .975 + (i > 3 ? .085 : 0), cz + .1 + Math.floor(i / 2) % 2 * .1); shadow(c); group.add(c); }
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(.14, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#d9d3c7', .5)); bowl.rotation.x = Math.PI; bowl.position.set(cx, Y + 1.07, cz + .45); shadow(bowl); group.add(bowl);
    const fr = rng(5); for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(.04, 14, 10), mat(['#d9a33a', '#c8402e', '#8db04a'][i % 3], .55)); f.position.set(cx + (fr() - .5) * .14, Y + 1.0 + fr() * .05, cz + .45 + (fr() - .5) * .14); shadow(f); group.add(f); } }
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(.09, .1, .02, .32); leafShape.quadraticCurveTo(-.08, .12, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6); { const p = leafGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i); p.setZ(i, -Math.abs(x) * .9 - y * y * .5); } leafGeo.computeVertexNormals(); }
  function plant(x, z, h, seed) {
    const g = new THREE.Group(); g.position.set(x, Y, z); group.add(g);
    const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.2, 0], [.25, .05], [.27, .55], [.255, .56]].map(([a, b]) => new THREE.Vector2(a, b)), 32), mat('#2c2d30', .6)); g.add(pot);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(.25, 24), mat('#3a2a1e', .95)); soil.rotation.x = -Math.PI / 2; soil.position.y = .53; g.add(soil);
    const r = rng(seed), lv = [], cl = new THREE.Color(), lq = new THREE.Object3D(); lq.rotation.order = 'YXZ';
    for (let s = 0; s < 3; s++) { const sx = (r() - .5) * .12, zParam = (r() - .5) * .12, top = h * (.7 + r() * .3); const st = new THREE.Mesh(new THREE.CylinderGeometry(.012, .018, top - .5, 6), mat('#5a4632', .8)); st.position.set(sx, .5 + (top - .5) / 2, zParam); st.rotation.z = (r() - .5) * .15; g.add(st);
      for (let k = 0; k < 16; k++) { const y = .8 + (top - .8) * (k / 16) + r() * .05, a = r() * Math.PI * 2; lq.position.set(sx + Math.cos(a) * .03, y, zParam + Math.sin(a) * .03); lq.rotation.set(.5 + r() * .7, a, (r() - .5) * .4); const sc = .8 + r() * .7; lq.scale.set(sc, sc, sc); lq.updateMatrix(); cl.set(r() < .5 ? L.PAL.plant : L.PAL.plantLight).multiplyScalar(.85 + r() * .25); lv.push([lq.matrix.clone(), cl.clone()]); } }
    const im = new THREE.InstancedMesh(leafGeo, mat('#ffffff', .62, 0, { side: THREE.DoubleSide }), lv.length); lv.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c); }); g.add(im); shadow(g);
  }
  plant(B.x1 - .45, B.z0 + .45, 1.9, 4); plant(B.x0 + .5, B.z1 - .55, 1.75, 8); plant(B.x0 + .45, B.z0 + .5, 1.5, 15);
  // framed prints on the panelling on both sides of the screen
  { const art = util.canvasTex(512, 640, (g, w, h) => { g.fillStyle = '#e9e4d8'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3c5f86'); gr.addColorStop(1, '#a8b7c2'); g.fillStyle = gr; g.fillRect(50, 50, w - 100, h - 100); g.fillStyle = '#2b3a4a'; for (let i = 0; i < 8; i++) g.fillRect(70 + i * 46, h - 60 - (40 + (i * 53) % 200), 36, 40 + (i * 53) % 200); g.fillStyle = L.PAL.green; g.fillRect(50, h - 50, w - 100, 8); });
    for (const dz of [-2.55, 2.55]) { const fr = box(.035, .82, .66, .006, blackM, WX + .11, Y + 1.62, scrZ + dz); const p = new THREE.Mesh(new THREE.PlaneGeometry(.6, .76), mat('#ffffff', .75, 0, { map: art })); p.rotation.y = Math.PI / 2; p.position.set(WX + .13, Y + 1.62, scrZ + dz); p.receiveShadow = true; group.add(p); } }

  { // mobile whiteboard by the east partition (sketch: a timeline, arrows, question mark)
    const wb = util.canvasTex(1024, 640, (g, w, h) => { g.fillStyle = '#f4f5f2'; g.fillRect(0, 0, w, h); g.lineCap = 'round'; g.lineWidth = 6;
      g.strokeStyle = '#2b4f8f'; g.beginPath(); g.moveTo(80, 330); g.lineTo(940, 330); g.stroke(); for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(140 + i * 190, 310); g.lineTo(140 + i * 190, 350); g.stroke(); }
      g.fillStyle = '#2b4f8f'; g.font = '700 34px CapFont'; ['SUN', 'MON', 'TUE', 'WED', 'THU'].forEach((d, i) => g.fillText(d, 110 + i * 190, 400));
      g.strokeStyle = '#c3302a'; g.lineWidth = 7; g.beginPath(); g.arc(520, 180, 70, 0, 7); g.stroke(); g.fillStyle = '#c3302a'; g.font = '800 70px CapFont'; g.fillText('?', 500, 205);
      g.strokeStyle = '#222'; g.lineWidth = 5; g.strokeRect(120, 120, 220, 110); g.strokeRect(700, 120, 220, 110); g.beginPath(); g.moveTo(340, 175); g.lineTo(450, 180); g.moveTo(590, 180); g.lineTo(700, 175); g.stroke();
      g.fillStyle = '#222'; g.font = '700 28px CapFont'; g.fillText('MEMO', 178, 185); g.fillText('PRESS', 748, 185); g.fillStyle = '#2f8f4a'; g.fillRect(140, 470, 300, 8); g.fillRect(140, 510, 220, 8); g.fillRect(560, 470, 320, 8); });
    const g = new THREE.Group(); g.position.set(B.x1 - .7, Y, B.z1 - 1.25); g.rotation.y = -Math.PI / 2 - .5; group.add(g);
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, .95, .03), [mat('#cfd3d8', .5, .4), mat('#cfd3d8', .5, .4), mat('#cfd3d8', .5, .4), mat('#cfd3d8', .5, .4), mat('#ffffff', .45, 0, { map: wb }), mat('#e8e9e6', .5)]); board.position.y = 1.35; g.add(board);
    for (const s2 of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.035, 1.8, .035), chrome); leg.position.set(s2 * .72, .9, 0); g.add(leg); const ft = new THREE.Mesh(new THREE.BoxGeometry(.05, .03, .5), chrome); ft.position.set(s2 * .72, .06, 0); g.add(ft);
      for (const dz of [-.22, .22]) { const w2 = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .025, 14), blackM); w2.rotation.z = Math.PI / 2; w2.position.set(s2 * .72, .03, dz); g.add(w2); } }
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.3, .02, .06), chrome); tray.position.set(0, .86, .04); g.add(tray);
    for (let i = 0; i < 3; i++) { const mk = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .13, 10), mat(['#2b4f8f', '#c3302a', '#2f8f4a'][i], .5)); mk.rotation.z = Math.PI / 2; mk.position.set(-.3 + i * .18, .88, .05); g.add(mk); }
    shadow(g); }
  // wall clock above the screen (hands by day 9:10, at night 11:40)
  const clockG = new THREE.Group(); clockG.position.set(WX + .1, scrY + SH / 2 + .38, scrZ); clockG.rotation.y = Math.PI / 2; group.add(clockG);
  { const face = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .03, 40), [mat('#1d1d20', .5), mat('#f3f1ec', .6), mat('#1d1d20', .5)]); face.rotation.x = Math.PI / 2; clockG.add(face);
    for (let i = 0; i < 12; i++) { const tk = new THREE.Mesh(new THREE.BoxGeometry(.008, i % 3 ? .02 : .04, .004), blackM); const a = i * Math.PI / 6; tk.position.set(Math.sin(a) * .155, Math.cos(a) * .155, .018); tk.rotation.z = -a; clockG.add(tk); } }
  const hand = (len, w) => { const g = new THREE.BoxGeometry(w, len, .004); g.translate(0, len / 2 - .02, 0); const m = new THREE.Mesh(g, blackM); m.position.z = .02; clockG.add(m); return m; };
  const hH = hand(.1, .012), hM = hand(.145, .008);
  // name tents on the table and two wall sconces beside the screen
  { const tent = new THREE.BufferGeometry(); tent.setAttribute('position', new THREE.Float32BufferAttribute([-.09, 0, .03, .09, 0, .03, .09, .06, 0, -.09, 0, .03, .09, .06, 0, -.09, .06, 0, -.09, 0, -.03, -.09, .06, 0, .09, .06, 0, -.09, 0, -.03, .09, .06, 0, .09, 0, -.03], 3)); tent.computeVertexNormals();
    const tl = []; seats.forEach((p, i) => { const yaw = spots[i === 6 ? 'chairman' : 'seat' + i].yaw, e = Math.abs(p.z - T0.z) < .05 ? .55 + .5 : .4 + .48; tl.push([p.x + Math.sin(yaw) * e, Y + TH, p.z + Math.cos(yaw) * e, 0, yaw]); });
    inst(tent, mat('#f2efe8', .7, 0, { side: THREE.DoubleSide }), tl); }
  const sconceM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) });
  for (const dz of [-1.75, 1.75]) { box(.05, .3, .1, .02, brass, WX + .12, scrY + .1, scrZ + dz * 1.0 + Math.sign(dz) * .02); const op = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .22, 20), sconceM); op.position.set(WX + .17, scrY + .1, scrZ + dz * 1.0 + Math.sign(dz) * .02); group.add(op); }

  // ── lights: linear pendant over the table (x U.lamps, off at night), table lamp (only at night) ─
  const CY = Y + L.CEIL;
  const PY = Y + 2.85, pend = new THREE.Group(); pend.position.set(T0.x, PY, T0.z); group.add(pend);
  box(TL * .72, .045, .14, .015, mat('#1d1d20', .55, .3), 0, 0, 0, pend);
  const diffM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) }), diff = new THREE.Mesh(new THREE.PlaneGeometry(TL * .72 - .04, .1), diffM); diff.rotation.x = Math.PI / 2; diff.position.y = -.024; pend.add(diff);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.0025, .0025, CY - PY, 6), mat('#2a2a2c', .5)); c.position.set(s * TL * .3, (CY - PY) / 2, 0); pend.add(c); const cap = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .015, 16), mat('#1d1d20', .5)); cap.position.set(s * TL * .3, CY - PY - .008, 0); pend.add(cap); }
  shadow(pend);
  const pendLight = new THREE.RectAreaLight(new THREE.Color(1, .95, .88), 0, TL * .72, .12); pendLight.position.set(T0.x, PY - .03, T0.z); pendLight.lookAt(T0.x, Y, T0.z); group.add(pendLight);
  const downs = []; for (const [x, z] of [[WX + 1.0, scrZ - 1.5], [WX + 1.0, scrZ + 1.5], [B.x1 - 1.2, B.z0 + 1.6], [B.x0 + .9, B.z1 - 1]]) { const l = new THREE.SpotLight(new THREE.Color(1, .9, .78), 0, 0, .7, .8, 2); l.position.set(x, CY - .05, z); l.target.position.set(x - .2, Y, z); group.add(l, l.target); downs.push(l);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .01, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) })); d.position.set(x, CY - .006, z); group.add(d); downs.push(d); }
  // night: blue-violet glow of the city through the south glass (an area light just inside the facade, shining into the room)
  const cityGlow = new THREE.RectAreaLight(new THREE.Color(.45, .5, 1.0), 0, B.x1 - B.x0 - .4, L.CEIL - .4); cityGlow.position.set((B.x0 + B.x1) / 2, Y + L.CEIL / 2, B.z1 - .08); cityGlow.lookAt((B.x0 + B.x1) / 2, Y + L.CEIL / 2, B.z0); group.add(cityGlow);
  // table lamp: brass base, dark column, fabric shade (on only at night)
  const LP = L.P.boardLamp, lamp = new THREE.Group(); lamp.position.copy(LP); group.add(lamp);
  { const base = new THREE.Mesh(new THREE.CylinderGeometry(.085, .095, .025, 32), brass); base.position.y = .0125; lamp.add(base);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, .36, 12), mat('#2a2522', .5, .4)); st.position.y = .2; lamp.add(st);
    const nk = new THREE.Mesh(new THREE.SphereGeometry(.022, 16, 12), brass); nk.position.y = .03; lamp.add(nk); shadow(lamp); }
  const shadeM = new THREE.MeshStandardMaterial({ color: '#efe4cf', roughness: .85, side: THREE.DoubleSide, emissive: new THREE.Color(1, .72, .42), emissiveIntensity: 0 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(.13, .17, .2, 40, 1, true), shadeM); shade.position.y = .42; shade.castShadow = false; lamp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.03, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) })); bulb.position.y = .38; lamp.add(bulb);
  const lampSpot = new THREE.SpotLight(new THREE.Color(1, .74, .46), 0, 0, 1.25, .65, 2); lampSpot.position.set(LP.x, LP.y + .38, LP.z); lampSpot.target.position.set(LP.x, Y, LP.z); lampSpot.castShadow = true; lampSpot.shadow.mapSize.set(2048, 2048); lampSpot.shadow.bias = -.0004; lampSpot.shadow.normalBias = .02; lampSpot.shadow.camera.near = .1; lampSpot.shadow.camera.far = 6; group.add(lampSpot, lampSpot.target);
  const lampUp = new THREE.PointLight(new THREE.Color(1, .72, .45), 0, 7, 2); lampUp.position.set(LP.x, LP.y + .55, LP.z); group.add(lampUp);

  // ── state ─────────────────────────────────────────────────────────────
  let mode = o.screen || 'idle', nightMode = o.night ?? null;
  function set(s = {}) { if ('screen' in s) mode = s.screen; if ('night' in s) nightMode = s.night; }
  function update(t) {
    const night = nightMode ?? (U.night.value > .95), lam = night ? 0 : U.lamps.value, alarm = mode !== 'idle';
    scrM.uniforms.map.value = SCR[mode] || SCR.idle;
    scrGlow.intensity = 2.2 * (night ? 1.6 : 1); scrGlow.color.set(alarm ? new THREE.Color(1, .55, .5) : new THREE.Color(.6, .72, .95));
    pendLight.intensity = 14 * lam; diffM.color.setRGB(3.2 * lam, 3.0 * lam, 2.7 * lam);
    for (const d of downs) { if (d.isSpotLight) d.intensity = 9 * lam; else d.material.color.setRGB(3 * lam, 2.7 * lam, 2.3 * lam); }
    const hrs = night ? 11 + 40 / 60 : 9 + 10 / 60; hM.rotation.z = -(hrs % 1) * Math.PI * 2; hH.rotation.z = -(hrs % 12) / 12 * Math.PI * 2;
    sconceM.color.setRGB(2.4 * lam + (night ? .5 : 0), 2.1 * lam + (night ? .4 : 0), 1.7 * lam + (night ? .28 : 0));
    shadeM.emissiveIntensity = night ? 1.4 : 0; bulb.material.color.setRGB(night ? 9 : 0, night ? 7 : 0, night ? 4.5 : 0); lampSpot.intensity = night ? 9 : 0; lampUp.intensity = night ? 1.6 : 0; cityGlow.intensity = night ? 1.1 : 0;
  }

  // ── cameras (9:16, above head height) ─────────────────────────────────
  const cams = {
    day: { p: [B.x1 - 1.1, Y + 2.7, B.z0 + .7], l: [T0.x - 2.9, Y + 1.05, T0.z - .45], fov: 44 },            // wide from the north-east corner: table, chairs, the screen
    screen: { p: [T0.x + 1.6, Y + 2.15, T0.z - 1.25], l: [B.x0 + .1, Y + 1.45, T0.z + .1], fov: 42 },      // the screen and the chairman (head of the table)
    night: { p: [B.x1 - 1.6, Y + 2.55, T0.z - .35], l: [T0.x - 2.6, Y + .95, T0.z + .1], fov: 42 },          // night meeting along the table axis: the lamp in the middle, chairs, the screen
    // detail from a seat: pads, folders, glasses and a carafe
    detail: { p: [T0.x + 1.2, Y + 1.35, T0.z - 1.55], l: [T0.x - .3, Y + TH, T0.z - .45], fov: 40 },
    table: { p: [T0.x + .9, Y + 1.8, B.z0 + .6], l: [T0.x + .6, Y + TH, T0.z - .7], fov: 40 },               // detail of the table (pads, folders, glasses)
  };
  update(0); placeRoot(group, o, HQ_ORIGIN);
  return { group, update, set, spots: spotsW(group, spots, o), cams: camsW(group, cams), lights: { pendLight, lampSpot, lampUp, scrGlow, cityGlow }, screen, tableLength: TL };
}
