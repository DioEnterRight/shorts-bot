// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hq.js: company headquarters, the building shell. Four floors around an atrium that runs from the lobby to a skylight, floor-to-ceiling glass facades with steel
// mullions and dark spandrel bands, a roof with parapets, plant rooms and an illuminated brand sign on the south cornice.
// 4th floor: CEO office shell (oak floor, oak slat wall, glass partition with a door), board room shell (carpet, white wall; furniture: sets/boardroom.js),
// corridor above the atrium with glass balustrades, small offices, open-plan offices on every floor (instanced desks, monitors, chairs).
// Lobby: terrazzo floor, revolving door with a canopy (lobby and atrium dressing: sets/atrium.js). Convectors, blinds, sprinklers, ceiling light strips, warm practical lights.
// Units: metres, Y up, local plan and anchors in sets/hq_kit.js (building x -24..18, z -22..12, roof 16.35; the street side is +Z). Exterior and interior in one.
// build(ctx, o) -> { group, update(t), lights, door, cams, spots, office?, atrium?, boardroom?, street?, shadowAt(x, z) }
//   o.origin = [x, y, z] (default HQ_ORIGIN = [0, 0, 9000]), o.rot = Y rotation; o.brand = sign text (default 'HEADQUARTERS'); o.accent = colour of the mark and the sign band;
//   o.office / o.atrium / o.boardroom = true (or an options object) also builds props/office.js, sets/atrium.js, sets/boardroom.js at the same origin (their APIs are returned);
//   o.street = true (or options) loads the street and the newspaper block across it from sets/news.js (newsroom cluster) at the same origin, without its north row.
//   cams (world): ext (street corner), street (entrance and sign), aerial, corr (4th-floor corridor), office, atrium, lobby.
// Light: states hq_eve / hq_day / hq_cold / hq_night (sets/hq_kit.js); interiors ctx.setState(name, true) after bakeInteriorEnvs(ctx), exteriors ctx.setState(name).
// Sky: loadSky(ctx, state) from sets/hq_kit.js (world/skies.js preset, else the pack skies). Backdrop: sets/skyline.js.
// Example: const hq = await (await import('./hq.js')).build(ctx, { brand: 'NORTHWIND', office: true }); ctx.setState('hq_eve', true); ctx.setCam(...hq.cams.office.slice(0, 3), ...);
import * as THREE from 'three';
import { rng, canvasTex } from '../core/util.js';
import { rbox, cyl, mat } from '../props/office_kit.js';
import { FLOORS, TOP, CEIL, SLAB, HQ, OFFICE, BOARD, ATRIUM as A, P, PAL, HQ_ORIGIN, root, placeRoot, camsW, toW, capFont, drawBrand } from './hq_kit.js';

function noiseTex(base, spots, n, rep, seed, w = 512, extra) {
  const t = canvasTex(w, w, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); const R = rng(seed); for (let i = 0; i < n; i++) { g.fillStyle = spots[(R() * spots.length) | 0]; const s = 1 + R() * 3; g.globalAlpha = .25 + R() * .5; g.fillRect(R() * W, R() * H, s, s); } g.globalAlpha = 1; if (extra) extra(g, W, H, R); }, { repeat: true });
  t.repeat.set(...rep); return t;
}

export async function build(ctx, o = {}) {
  const G = root(ctx, 'hq'), R = rng(12), nOnState = ctx.onState.length, accent = o.accent || PAL.green;
  await capFont();
  // ── materials ─
  const concrete = new THREE.MeshStandardMaterial({ map: noiseTex('#c9c5bc', ['#b9b4aa', '#d6d2c9', '#aaa59b'], 2500, [6, 6], 1), roughness: .82 });
  const terrazzo = new THREE.MeshStandardMaterial({ map: noiseTex('#d9d3c7', ['#8f8a80', '#f2eee6', '#6f7f8c', '#b0814f', accent], 9000, [10, 10], 2), roughness: .55 });
  const oakFloor = new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (g, W, H) => { const R2 = rng(3); for (let i = 0; i < 16; i++) { const c = 160 + R2() * 26; g.fillStyle = `rgb(${c + 18},${c - 2},${c - 28})`; g.fillRect(i * 32, 0, 32, H); g.fillStyle = 'rgba(60,35,15,.35)'; g.fillRect(i * 32, 0, 2, H); const y = R2() * H; g.fillRect(i * 32, y, 32, 2); for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(90,55,25,${R2() * .12})`; g.fillRect(i * 32 + R2() * 30, R2() * H, 1, 20 + R2() * 60); } } }, { repeat: true }), roughness: .5 });
  oakFloor.map.repeat.set(3, 2);
  const ceilM = new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#efece6'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d3cfc6'; g.lineWidth = 3; g.strokeRect(0, 0, W, H); }, { repeat: true }), roughness: .9 }); ceilM.map.repeat.set(20, 20);
  const steel = mat(PAL.steel, .45, { metalness: .35 }), alu = mat('#8d9299', .45, { metalness: .4 }), spandrel = mat('#3a3e45', .55, { metalness: .2 }), wallW = mat(PAL.wallWhite, .9), oak = mat(PAL.oak, .55), oakD = mat(PAL.oakDark, .6);
  const glass = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#cfe3e6', roughness: .06, metalness: 0, opacity: .14, envMapIntensity: .8, depthWrite: false, side: THREE.DoubleSide }));
  const frost = ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = '#dfe7ea'; for (let x = 0; x < W; x += 8) for (let y = 0; y < H; y += 8) { g.beginPath(); g.arc(x + 4, y + 4, 2.2, 0, 6.3); g.fill(); } }, { repeat: true }), color: '#eef3f4', roughness: .9, opacity: .62, depthWrite: false, side: THREE.DoubleSide }));
  frost.map.repeat.set(4, 1);
  const light = new THREE.MeshStandardMaterial({ color: '#fbfaf6', emissive: '#fff4e2', emissiveIntensity: 1.2, roughness: .9 });
  ctx.onState.push((n, S) => { light.emissiveIntensity = .25 + S.lamps * 1.6; });
  const box = (w, h, d, m, x, y, z, cast = true) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y + h / 2, z); b.castShadow = cast; b.receiveShadow = true; G.add(b); return b; };
  const plane = (w, h, m, x, y, z, rx, ry = 0, parent = G) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, 0); p.receiveShadow = true; parent.add(p); return p; };

  // ── floor slabs (with the atrium opening except at the ground floor), roof, ceilings ─
  const slab = (y, hole, m = concrete) => { const t = SLAB; if (!hole) return box(HQ.x1 - HQ.x0, t, HQ.z1 - HQ.z0, m, (HQ.x0 + HQ.x1) / 2, y - t, (HQ.z0 + HQ.z1) / 2);
    box(HQ.x1 - HQ.x0, t, HQ.z1 - A.z1, m, (HQ.x0 + HQ.x1) / 2, y - t, (A.z1 + HQ.z1) / 2); box(HQ.x1 - HQ.x0, t, A.z0 - HQ.z0, m, (HQ.x0 + HQ.x1) / 2, y - t, (HQ.z0 + A.z0) / 2);
    box(A.x0 - HQ.x0, t, A.z1 - A.z0, m, (HQ.x0 + A.x0) / 2, y - t, (A.z0 + A.z1) / 2); box(HQ.x1 - A.x1, t, A.z1 - A.z0, m, (A.x1 + HQ.x1) / 2, y - t, (A.z0 + A.z1) / 2); };
  slab(0, false, terrazzo); for (const y of FLOORS.slice(1)) slab(y, true); slab(HQ.roof, true, mat('#9b9890', .9));
  // ceilings (underside of the slab above each floor) with light strips
  const ceilings = [FLOORS[1] - SLAB, FLOORS[2] - SLAB, FLOORS[3] - SLAB, TOP + CEIL];
  for (const cy of ceilings) { const hole = cy > 2; const pc = (w, d, x, z) => plane(w, d, ceilM, x, cy - .002, z, Math.PI / 2);
    if (!hole) pc(HQ.x1 - HQ.x0, HQ.z1 - HQ.z0, (HQ.x0 + HQ.x1) / 2, (HQ.z0 + HQ.z1) / 2); else { pc(HQ.x1 - HQ.x0, HQ.z1 - A.z1, (HQ.x0 + HQ.x1) / 2, (A.z1 + HQ.z1) / 2); pc(HQ.x1 - HQ.x0, A.z0 - HQ.z0, (HQ.x0 + HQ.x1) / 2, (HQ.z0 + A.z0) / 2); pc(A.x0 - HQ.x0, A.z1 - A.z0, (HQ.x0 + A.x0) / 2, (A.z0 + A.z1) / 2); pc(HQ.x1 - A.x1, A.z1 - A.z0, (A.x1 + HQ.x1) / 2, (A.z0 + A.z1) / 2); } }
  { const lg = new THREE.BoxGeometry(1, 1, 1), li = new THREE.InstancedMesh(lg, light, 600), M4 = new THREE.Matrix4(); let k = 0;
    for (const cy of ceilings) for (let x = HQ.x0 + 2; x < HQ.x1 - 1; x += 3) for (let z = HQ.z0 + 2.5; z < HQ.z1 - 1; z += 3.5) { if (x > A.x0 - .5 && x < A.x1 + .5 && z > A.z0 - .5 && z < A.z1 + .5) continue; M4.makeScale(1.6, .04, .12); M4.setPosition(x, cy - .03, z); li.setMatrixAt(k++, M4); }
    li.count = k; G.add(li); }

  // ── 4th-floor floor finishes: oak in the CEO office, warm carpet in the board room, grey carpet in the open offices ─
  plane(OFFICE.x1 - OFFICE.x0, OFFICE.z1 - OFFICE.z0, oakFloor, (OFFICE.x0 + OFFICE.x1) / 2, TOP + .003, (OFFICE.z0 + OFFICE.z1) / 2, -Math.PI / 2);
  { const B = BOARD, cm = new THREE.MeshStandardMaterial({ map: noiseTex('#7a6b5c', ['#6c5e50', '#857565'], 3000, [4, 4], 7), roughness: 1 }); plane(B.x1 - B.x0, B.z1 - B.z0, cm, (B.x0 + B.x1) / 2, TOP + .003, (B.z0 + B.z1) / 2, -Math.PI / 2); }
  { const cm = new THREE.MeshStandardMaterial({ map: noiseTex('#5d6470', ['#535a65', '#69717c', '#4b515b'], 6000, [8, 8], 8), roughness: 1 });
    plane(A.x0 - HQ.x0, A.z1 - HQ.z0 - .2, cm, (HQ.x0 + A.x0) / 2, TOP + .003, (HQ.z0 + A.z1) / 2 - .1, -Math.PI / 2); plane(HQ.x1 - A.x1, A.z1 - HQ.z0 - .2, cm, (A.x1 + HQ.x1) / 2, TOP + .003, (HQ.z0 + A.z1) / 2 - .1, -Math.PI / 2); }

  // ── facades: glass from floor to ceiling, mullions every 1.5 m, spandrel bands at the slabs, cornice and the roof sign ─
  const levels = [0, ...FLOORS.slice(1), HQ.roof];
  const sides = [{ a: [HQ.x0, HQ.z1], b: [HQ.x1, HQ.z1], n: [0, 1] }, { a: [HQ.x1, HQ.z1], b: [HQ.x1, HQ.z0], n: [1, 0] }, { a: [HQ.x1, HQ.z0], b: [HQ.x0, HQ.z0], n: [0, -1] }, { a: [HQ.x0, HQ.z0], b: [HQ.x0, HQ.z1], n: [-1, 0] }];
  const mull = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, 400), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0); let mk = 0;
  for (const s of sides) { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len, ry = Math.atan2(-uz, ux); q.setFromAxisAngle(up, ry);
    const gl = plane(len, HQ.roof, glass, (s.a[0] + s.b[0]) / 2, HQ.roof / 2, (s.a[1] + s.b[1]) / 2, 0, ry); gl.castShadow = false;
    for (let u = 0; u <= len + .01; u += 1.5) { M4.compose(new THREE.Vector3(s.a[0] + ux * u + s.n[0] * .05, HQ.roof / 2, s.a[1] + uz * u + s.n[1] * .05), q, new THREE.Vector3(.07, HQ.roof, .16)); mull.setMatrixAt(mk++, M4); }
    for (const y of levels.slice(1)) { const sp = new THREE.Mesh(new THREE.BoxGeometry(len + .3, y === HQ.roof ? 1.25 : .78, .14), spandrel); sp.position.set((s.a[0] + s.b[0]) / 2 + s.n[0] * .09, y === HQ.roof ? y + .45 : y - .28, (s.a[1] + s.b[1]) / 2 + s.n[1] * .09); sp.rotation.y = ry; sp.castShadow = sp.receiveShadow = true; G.add(sp); }
    const tr = new THREE.Mesh(new THREE.BoxGeometry(len, .06, .1), steel); tr.position.set((s.a[0] + s.b[0]) / 2 + s.n[0] * .06, 3.1, (s.a[1] + s.b[1]) / 2 + s.n[1] * .06); tr.rotation.y = ry; G.add(tr); }
  mull.count = mk; mull.castShadow = true; G.add(mull);
  // glowing accent band and the brand sign on the south cornice (abstract mark + plain lettering, o.brand)
  const signTex = canvasTex(2048, 160, (g, W, H) => { g.fillStyle = '#1b1d21'; g.fillRect(0, 0, W, H); g.fillStyle = accent; g.fillRect(0, H - 14, W, 14);
    g.save(); g.translate(W / 2 - 640, 14); drawBrand(g, 1280, 118, { name: o.brand || 'HEADQUARTERS', fg: '#f4f6f2', mark: accent, size: .82 }); g.restore(); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(26, 2.03), ctx.screenMaterial(signTex, { gain: 1 })); sign.position.set(-3, HQ.roof + .45, HQ.z1 + .17); G.add(sign);
  ctx.onState.push((n, S) => { sign.material.uniforms.gain.value = .55 + S.night * .7; });

  // ── 4th-floor partitions: glass with a steel frame and a frosted band, doors ─
  const partition = (x0, z0, x1, z1, door) => { const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, H = CEIL;
    const g = plane(len, H, glass, cx, TOP + H / 2, cz, 0, ry); g.castShadow = false; const f = plane(len, .5, frost, cx, TOP + 1.25, cz, 0, ry); f.castShadow = false;
    for (const y of [TOP, TOP + H - .06]) { const b = new THREE.Mesh(new THREE.BoxGeometry(len, .06, .08), steel); b.position.set(cx, y + .03, cz); b.rotation.y = ry; b.castShadow = true; G.add(b); }
    const n = Math.round(len / 1.25); for (let i = 0; i <= n; i++) { const u = i / n, px = x0 + (x1 - x0) * u, pz = z0 + (z1 - z0) * u; if (door && Math.hypot(px - door[0], pz - door[1]) < .45) continue; const p = new THREE.Mesh(new THREE.BoxGeometry(.05, H, .07), steel); p.position.set(px, TOP + H / 2, pz); p.rotation.y = ry; p.castShadow = true; G.add(p); }
    if (door) { const dg = new THREE.Group(); dg.position.set(door[0], TOP, door[1]); dg.rotation.y = ry; G.add(dg); for (const s of [-1, 1]) rbox(.05, 2.3, .07, steel, s * .5, 0, 0, .01, dg); rbox(1.05, .06, .07, steel, 0, 2.3, 0, .01, dg); rbox(.03, .9, .03, mat('#c3c7cc', .3, { metalness: .7 }), .38, .6, .07, .01, dg); } };
  const O = OFFICE, B = BOARD; partition(O.x0, O.z0, O.x1, O.z0, [P.officeDoor.x, P.officeDoor.z]); partition(B.x0, B.z0, B.x1, B.z0, [B.x0 + 1.5, B.z0]);
  for (const [x0, x1] of [[-24, -18], [-18, -12], [-12, -6]]) { partition(x0, 5, x1, 5, [x1 - 1.2, 5]); partition(x1, 5, x1, 12); }
  // west wall of the office: oak slats on the office side, white on the board-room side
  box(.16, CEIL, O.z1 - O.z0, wallW, O.x0, TOP, (O.z0 + O.z1) / 2);
  { const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, CEIL - .1, .05), oak, 120); let k = 0; for (let z = O.z0 + .05; z < O.z1 - .02; z += .07) { M4.makeTranslation(O.x0 + .11, TOP + CEIL / 2, z); sl.setMatrixAt(k++, M4); } sl.count = k; sl.castShadow = sl.receiveShadow = true; G.add(sl); }
  box(.16, CEIL, B.z1 - B.z0, wallW, B.x0, TOP, (B.z0 + B.z1) / 2);
  // ── atrium: balustrades on every floor, the north (load-bearing) wall, skylight. Atrium and lobby dressing: sets/atrium.js ─
  const rail = (x0, z0, x1, z1, y) => { const len = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const g = plane(len, 1.0, glass, cx, y + .55, cz, 0, ry); g.castShadow = false; const top = new THREE.Mesh(new THREE.BoxGeometry(len, .05, .08), steel); top.position.set(cx, y + 1.08, cz); top.rotation.y = ry; G.add(top);
    const bot = new THREE.Mesh(new THREE.BoxGeometry(len, .1, .1), alu); bot.position.set(cx, y + .05, cz); bot.rotation.y = ry; G.add(bot);
    const ed = new THREE.Mesh(new THREE.BoxGeometry(len, SLAB + .02, .05), mat('#e9e5dc', .8)); ed.position.set(cx, y - SLAB / 2, cz); ed.rotation.y = ry; ed.castShadow = true; G.add(ed); };
  for (const y of FLOORS.slice(1)) { rail(A.x0, A.z1, A.x1, A.z1, y); rail(A.x0, A.z0, A.x0, A.z1, y); rail(A.x1, A.z0, A.x1, A.z1, y); }
  // north wall of the atrium (the LED wall hangs on it: sets/atrium.js)
  box(A.x1 - A.x0 + .4, HQ.roof, .3, mat('#6b625a', .85), (A.x0 + A.x1) / 2, 0, A.z0 - .15);
  { const sk = plane(A.x1 - A.x0, A.z1 - A.z0, glass, (A.x0 + A.x1) / 2, HQ.roof - .05, (A.z0 + A.z1) / 2, -Math.PI / 2); sk.castShadow = false;
    for (let x = A.x0; x <= A.x1 + .01; x += 2) box(.12, .3, A.z1 - A.z0, steel, x, HQ.roof - .3, (A.z0 + A.z1) / 2); for (let z = A.z0; z <= A.z1 + .01; z += 3) box(A.x1 - A.x0, .2, .1, steel, (A.x0 + A.x1) / 2, HQ.roof - .2, z); }
  // roof parapets and plant rooms
  for (const s of sides) { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], len = Math.hypot(dx, dz), ry = Math.atan2(-dz / len, dx / len); const p = new THREE.Mesh(new THREE.BoxGeometry(len, 1.1, .25), spandrel); p.position.set((s.a[0] + s.b[0]) / 2 - s.n[0] * .1, HQ.roof + .55, (s.a[1] + s.b[1]) / 2 - s.n[1] * .1); p.rotation.y = ry; p.castShadow = true; G.add(p); }
  for (const [x, z, w, d, h] of [[-19, -15, 4, 3, 2.2], [-19, 6, 3, 4, 1.8], [12, -14, 5, 3, 2.6], [14, -4, 2, 2, 1.4]]) { rbox(w, h, d, mat('#a4a6a8', .7), x, HQ.roof, z, .04, G); for (let i = 0; i < 2; i++) cyl(.5, .5, .2, mat('#5b5f66', .6), x - w / 4 + i * w / 2, HQ.roof + h, z, 20, G); }

  // ── open offices (north part of the 4th floor and the lower floors around the atrium): desks with monitors and chairs (instanced) ─
  { const dk = [], ch = []; for (const fy of FLOORS.slice(1)) for (const [xa, xb] of [[HQ.x0 + 1.5, A.x0 - 1.5], [A.x1 + 1.5, HQ.x1 - 1.5]]) for (let x = xa; x <= xb; x += 2.6) for (let z = HQ.z0 + 2; z < A.z1 - 1.8; z += 3.2) { dk.push([x, fy, z]); ch.push([x, fy, z + .75]); }
    const top = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, .04, .8), mat('#ece8e0', .6), dk.length), leg = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .72, .7), steel, dk.length * 2), mon = new THREE.InstancedMesh(new THREE.BoxGeometry(.62, .38, .03), mat('#1c1e22', .5), dk.length);
    const scrM = new THREE.MeshStandardMaterial({ color: '#2a3a4a', emissive: '#bfe0ff', emissiveIntensity: .35, roughness: .4 }); ctx.onState.push((n, S) => { scrM.emissiveIntensity = .15 + S.lamps * .5; });
    const scr = new THREE.InstancedMesh(new THREE.PlaneGeometry(.58, .33), scrM, dk.length), seat = new THREE.InstancedMesh(new THREE.BoxGeometry(.48, .08, .46), mat('#2f3640', .8), ch.length), bk = new THREE.InstancedMesh(new THREE.BoxGeometry(.46, .5, .06), mat('#2f3640', .8), ch.length);
    dk.forEach(([x, y, z], i) => { M4.makeTranslation(x, y + .74, z); top.setMatrixAt(i, M4); for (const s of [0, 1]) { M4.makeTranslation(x + (s ? .7 : -.7), y + .36, z); leg.setMatrixAt(i * 2 + s, M4); } M4.makeTranslation(x, y + 1.0, z - .25); mon.setMatrixAt(i, M4); M4.makeTranslation(x, y + 1.0, z - .234); scr.setMatrixAt(i, M4); });
    ch.forEach(([x, y, z], i) => { M4.makeTranslation(x + (R() - .5) * .3, y + .46, z + R() * .2); seat.setMatrixAt(i, M4); M4.makeTranslation(x, y + .78, z + .3); bk.setMatrixAt(i, M4); });
    for (const m of [top, leg, mon, scr, seat, bk]) { m.castShadow = m.receiveShadow = true; G.add(m); } }
  // small offices in the west of the 4th floor: desk, chair, shelf
  for (const x of [-21, -15, -9]) { rbox(1.4, .04, .7, oak, x, TOP + .72, 9.6, .01, G); rbox(.05, .72, .6, steel, x - .65, TOP, 9.6, .01, G); rbox(.05, .72, .6, steel, x + .65, TOP, 9.6, .01, G); rbox(.5, .9, .5, mat('#2f3640', .8), x, TOP, 10.4, .05, G); rbox(1.6, 1.8, .35, oakD, x, TOP, 11.6, .01, G); }

  // ── lobby: revolving door and canopy ─
  const door = new THREE.Group(); door.position.copy(P.lobbyDoor); G.add(door); { const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.6, 32, 1, true), glass); drum.position.y = 1.3; door.add(drum); cyl(1.45, 1.45, .25, steel, 0, 2.6, 0, 32, door); }
  const wings = new THREE.Group(); door.add(wings); for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.4, .04), glass); w.position.set(Math.cos(i * Math.PI / 2) * .68, 1.25, Math.sin(i * Math.PI / 2) * .68); w.rotation.y = -i * Math.PI / 2; wings.add(w); }
  // canopy over the entrance
  box(4.2, .2, 2.4, steel, P.lobbyDoor.x, 3.4, P.lobbyDoor.z + 1.0);

  // convectors under the 4th-floor windows (perforated grille), blinds on the east window of the office, sprinklers in the ceiling
  { const grill = new THREE.MeshStandardMaterial({ map: canvasTex(256, 32, (g, W, H) => { g.fillStyle = '#4a4e55'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a1c20'; for (let x = 2; x < W; x += 6) g.fillRect(x, 6, 3, H - 12); }, { repeat: true }), roughness: .6, metalness: .3 }); grill.map.repeat.set(30, 1);
    const cv1 = new THREE.Mesh(new THREE.BoxGeometry(HQ.x1 - HQ.x0 - .4, .14, .26), [mat('#3a3e45', .6), mat('#3a3e45', .6), grill, mat('#3a3e45', .6), mat('#3a3e45', .6), mat('#3a3e45', .6)]); cv1.position.set((HQ.x0 + HQ.x1) / 2, TOP + .07, HQ.z1 - .2); cv1.receiveShadow = true; G.add(cv1);
    const cv2 = new THREE.Mesh(new THREE.BoxGeometry(.26, .14, OFFICE.z1 - OFFICE.z0 - .2), [mat('#3a3e45', .6), mat('#3a3e45', .6), grill, mat('#3a3e45', .6), mat('#3a3e45', .6), mat('#3a3e45', .6)]); cv2.position.set(HQ.x1 - .2, TOP + .07, (OFFICE.z0 + OFFICE.z1) / 2); G.add(cv2);
    for (let i = 0; i < 4; i++) { const z = OFFICE.z0 + .9 + i * 1.6, d = .5 + (i % 2) * .7; rbox(.06, .08, 1.5, mat('#d9d6cf', .6), HQ.x1 - .15, TOP + CEIL - .1, z, .02, G); const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.48, d), mat('#e9e4d8', .95, { side: THREE.DoubleSide, transparent: true, opacity: .92 })); sh.position.set(HQ.x1 - .13, TOP + CEIL - .1 - d / 2, z); sh.rotation.y = -Math.PI / 2; G.add(sh); }
    const sp = new THREE.InstancedMesh(new THREE.CylinderGeometry(.03, .02, .05, 8), mat('#d9d6cf', .5, { metalness: .5 }), 300); let k = 0; for (let x = HQ.x0 + 1.5; x < HQ.x1; x += 3) for (let z = A.z1 + 1.7; z < HQ.z1; z += 3.4) { M4.makeTranslation(x, TOP + CEIL - .025, z); sp.setMatrixAt(k++, M4); } sp.count = k; G.add(sp); }
  // ── practical lights (warm), scaled by the state's lamps ─
  const lights = [];
  const pl = (x, y, z, c, i, d) => { const l = new THREE.PointLight(c, 0, d, 1.6); l.position.set(x, y, z); l.userData.base = i; G.add(l); lights.push(l); return l; };
  // CEO office
  pl(12.0, TOP + 3.1, 8.2, '#ffe9d2', 13, 9); pl(15.6, TOP + 3.1, 8.0, '#ffe9d2', 10, 9); pl(13.2, TOP + 3.0, 6.0, '#fff2e2', 8, 8);
  // corridor
  pl(-2, TOP + 3.1, 2.5, '#fff0dc', 7, 10); pl(10, TOP + 3.1, 2.5, '#fff0dc', 6, 10);
  // lobby, atrium
  pl(-3, 4.0, 5, '#fff0dc', 10, 14); pl(-3, 9, -9, '#cfe0ff', 6, 16);
  ctx.onState.push((n, S) => { for (const l of lights) l.intensity = l.userData.base * (.15 + S.lamps * .85); });

  placeRoot(G, o, HQ_ORIGIN);
  // apply the current light state to the callbacks registered above (a later ctx.setState updates them again)
  { const nm = String(ctx.state() || ''), cur = ctx.L.STATES[nm.replace('_in', '')]; if (cur) for (const f of ctx.onState.slice(nOnState)) f(nm.replace('_in', ''), cur, nm.endsWith('_in')); }

  // ── optional parts at the same origin ─
  const sub = { origin: o.origin || HQ_ORIGIN, rot: o.rot, brand: o.brand, accent: o.accent };
  const opt = async (path, on) => { if (!on) return null; const m = await ctx.optional(path); return m && m.build ? await m.build(ctx, { ...sub, ...(typeof on === 'object' ? on : {}) }) : null; };
  const office = await opt('props/office', o.office), atrium = await opt('sets/atrium', o.atrium), boardroom = await opt('sets/boardroom', o.boardroom);
  // the street and the newspaper block across it (sets/news.js of the newsroom cluster, same local frame): o.street = true or an options object
  const street = o.street ? await opt('sets/news', { northRow: false, press: false, room: false, ...(typeof o.street === 'object' ? o.street : {}) }) : null;

  const cams = camsW(G, {
    ext: { p: [44, 7, 22], l: [0, 8.5, -2], fov: 50 },                // over the street by the park (east): east and south facades, roof sign
    street: { p: [-9, 1.7, 27], l: [-2, 7.2, 8], fov: 58 },            // pedestrian view of the entrance, canopy and sign
    aerial: { p: [72, 40, -12], l: [-3, 6, -2], fov: 44 },             // high view from the east (over the park): roof, skylight, plant rooms, east facade
    corr: { p: [-8, TOP + 2.4, 2.4], l: [8, TOP + 1.1, 3.5], fov: 50 },  // 4th-floor corridor along the atrium balustrade
    office: { p: [13.6, TOP + 2.25, 6.0], l: [13.1, TOP + .95, 10.2], fov: 52 },
    atrium: { p: [-3, 5.5, 1.5], l: [-3, 5, -18], fov: 55 },
    lobby: { p: [-2, 2.6, 10.5], l: [-2, 1.4, -10], fov: 55 },
  });
  return { group: G, object: G, lights, door, cams, office, atrium, boardroom, street,
    spots: office ? office.spots : {},
    // centre of the sun shadow map for a local point (x, z) of the building
    shadowAt: (x = 6, z = 4) => { const w = toW(G, x, 0, z); return [w.x, w.z]; },
    update(t) { wings.rotation.y = t * .35; office?.update?.(t); atrium?.update?.(t); boardroom?.update?.(t); street?.update?.(t); } };
}
