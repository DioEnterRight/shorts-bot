// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/office_desk.js: executive desk and everything on it. Walnut top with a bevelled edge over a recessed darker apron (a thin 'floating' edge),
// stitched leather desk pad, cable grommet, flat-steel sled legs, modesty panel (toward the room, north), a hanging two-drawer pedestal.
// On the desk (every object has its own footprint, nothing overlaps, nothing stands between a camera behind the chair and the laptop screen):
// laptop (office_laptop.js), lamp with an opal shade (PointLight), chip model on an acrylic stand, notebook with a pen, phone, coffee mug, succulent,
// a stack of papers with a clip, pen cup, reading glasses, a framed photo (facing the sitter, can fall face down), a cable from the laptop to the grommet.
// Coordinates: desk group origin = centre of the desk on the floor, +X east, +Z south (toward the sitter), -Z = front toward the room. Desk 2.2 x 0.95 m, top at 0.75 m.
// API: buildDesk(ctx, parent, { pos, yaw, accent, text }) -> { D (group), lap (office_laptop), lamp, lampLight (inside D), shade, shadeM, photo: { update(t), fallAt } };
//   pos default = the CEO desk of the headquarters (sets/hq_kit.js P.desk). photo.fallAt = time in s when the frame falls face down (null = it stands).
//   build(ctx, o) -> { group, desk, laptop, photo, set({ sendAt, photoFallAt, text, lamps }), update(t) } standalone desk at o.origin (world, default [0, 0, 0]), o.rot.
// Example: const d = await (await import('./office_desk.js')).build(ctx, { origin: [0, 0, -3000], sendAt: 2, photoFallAt: 4 });
import * as THREE from 'three';
import { mat, mesh, rrect, rrectPts, slab, rslab, pillow, sweep, curve3, lathe, merged, tg, metal, leather, wood, grainNormal, font, fitText, rng, canvasTex, V3 } from './office_kit.js';
import { buildLaptop, drawMail, mailState, SW, SH } from './office_laptop.js';
import { P, capFont } from '../sets/hq_kit.js';

// footprints of the objects (desk local coordinates): [x, z, half width, half depth] to check for overlaps
export const FOOT = {};
const foot = (k, x, z, hx, hz) => { FOOT[k] = [x, z, hx, hz]; };

function paperTex(seed, { title = '', lines = 26, chart = false } = {}) {
  return canvasTex(512, 724, (g, W, H) => { const R = rng(seed); g.fillStyle = '#f3f0e8'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#3f9a6e'; g.fillRect(40, 40, 26, 26); g.fillStyle = '#1d2026'; g.font = font(800, 24); if (title) g.fillText(title, 80, 62); g.fillStyle = '#9aa0a8'; g.fillRect(40, 88, W - 80, 2);
    let y = 120; for (let i = 0; i < lines; i++) { if (chart && i === 9) { g.fillStyle = '#e8e4da'; g.fillRect(40, y, W - 80, 150); for (let b = 0; b < 8; b++) { const h = 20 + R() * 110; g.fillStyle = b === 6 ? '#3f9a6e' : '#8b939e'; g.fillRect(64 + b * 52, y + 140 - h, 30, h); } y += 172; continue; }
      const w = (i % 6 === 5 ? .45 : .82 + R() * .15) * (W - 80); g.fillStyle = 'rgba(40,44,52,.55)'; g.fillRect(40, y, w, 7); y += 20; } });
}

export function buildDesk(ctx, G, { pos = P.desk, yaw = 0, accent = '#3f9a6e', text = null } = {}) {
  const D = new THREE.Group(); D.name = 'desk'; D.position.copy(pos); D.rotation.y = yaw; G.add(D);
  const dw = P.deskW, dd = P.deskD, dh = P.deskH, R = rng(17);
  const walnut = wood('#3e3129', { rough: .46, seed: 5 }), walnutD = wood('#2c231d', { rough: .55, seed: 8 }), legM = metal('#2f2c2a', { rough: .42, metal: .75, brushed: true, rep: 8, ns: .2 });
  const brass = metal('#b8945a', { rough: .38, metal: .9 }), chrome = metal('#d5d8dc', { rough: .28, metal: 1 }), blackM = mat('#141416', .55), white = mat('#ece9e2', .45);
  // ── top: thin walnut edge (32 mm, 4 mm bevel) over a recessed darker apron (the gap makes the top float) ─
  const top = mesh(slab(rrect(dw, dd, .03), .032, .0045, { seg: 3, curve: 8 }), walnut, D); top.position.y = dh - .032;
  mesh(slab(rrect(dw - .14, dd - .14, .02), .034, .004), walnutD, D).position.y = dh - .066;
  // sled legs of flat steel (a rounded rectangle swept along a curve), glides
  for (const s of [-1, 1]) { const x = s * (dw / 2 - .13), h = dh - .066, z0 = dd / 2 - .09;
    const loop = new THREE.CatmullRomCurve3(rrectPts(2 * z0, h - .024, .035, 5, (a, b) => [x, h / 2 + b, a]), true, 'centripetal');
    mesh(sweep(loop, 160, () => [.012, .016], { radial: 16, closed: true, up: V3(1, 0, 0), sq: .55 }), legM, D);
    for (const zParam of [-1, 1]) mesh(new THREE.CylinderGeometry(.016, .018, .006, 16).translate(x, .003, zParam * (z0 - .04)), blackM, D); }
  // modesty panel (toward the room) with a thin metal strip at the bottom
  mesh(rslab(dw - .34, .4, .018, .004, .003), walnut, D).position.set(0, dh - .066 - .4, -dd / 2 + .085);
  mesh(rslab(dw - .34, .006, .02, .002, .0015), legM, D).position.set(0, dh - .066 - .406, -dd / 2 + .085);
  // hanging pedestal (2 drawers) under the top on the east side, pulls toward the sitter
  { const cx = .62, cz = .12; mesh(rslab(.44, .24, .5, .006, .004), walnutD, D).position.set(cx, dh - .066 - .24, cz);
    for (let i = 0; i < 2; i++) { mesh(rslab(.42, .108, .012, .004, .003), walnut, D).position.set(cx, dh - .066 - .235 + i * .116, cz + .25);
      mesh(rslab(.12, .008, .014, .003, .002), legM, D).position.set(cx, dh - .066 - .235 + i * .116 + .088, cz + .262); } }
  // cable grommet (metal ring + black brush) in the north-west part of the top
  const gx = -.62, gz = -.36; foot('grommet', gx, gz, .032, .032);   // (clear of the photo frame)
  mesh(lathe([[.022, 0], [.031, 0], [.033, .0025], [.031, .004], [.022, .004], [.022, -.02]], 40), metal('#6d6a66', { rough: .4, metal: .8 }), D).position.set(gx, dh, gz);
  mesh(new THREE.CircleGeometry(.022, 32).rotateX(-Math.PI / 2), mat('#0a0a0b', .9), D).position.set(gx, dh - .002, gz);
  // stitched leather pad (dark chocolate) under the laptop
  const padW = .8, padD = .42, padX = -.08, padZ = .12, padH = .003; foot('pad', padX, padZ, padW / 2, padD / 2);
  { const pt = canvasTex(1024, 540, (g, W, H) => { const R2 = rng(4); g.fillStyle = '#2c221d'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${R2() < .5 ? '0,0,0' : '120,90,70'},${R2() * .08})`; g.fillRect(R2() * W, R2() * H, 2 + R2() * 3, 2); }
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); g.strokeStyle = '#8c7059'; g.lineWidth = 2.6; g.setLineDash([9, 6]); g.strokeRect(18, 18, W - 36, H - 36); g.setLineDash([]); });
    pt.repeat.set(1 / padW, 1 / padD); pt.offset.set(.5, .5);
    const pm = new THREE.MeshStandardMaterial({ map: pt, roughness: .62, normalMap: grainNormal(18), normalScale: new THREE.Vector2(.25, .25) });
    mesh(slab(rrect(padW, padD, .018), padH, .0011, { seg: 2 }), pm, D).position.set(padX, dh, padZ); }
  // ── laptop (the screen centre is fixed; the base is derived from it) ─
  const lap = buildLaptop(ctx, { scr: { x: P.laptop.x - P.desk.x, y: .8826, z: 9.316 - P.desk.z }, accent, text }); D.add(lap.group); foot('laptop', lap.group.position.x, lap.group.position.z, .165, .115);
  // USB-C cable from the left port into the grommet: plug + braided cord
  { const p0 = lap.group.position.clone().add(lap.portL), y0 = p0.y, cm = mat('#2b2b2e', .7);
    mesh(rslab(.022, .0056, .0105, .002, .0015), metal('#9a9ea4', { rough: .35 }), D).position.set(p0.x - .011, y0 - .0028, p0.z);
    const c = curve3([[p0.x - .02, y0, p0.z], [p0.x - .045, dh + .0062, p0.z + .006], [p0.x - .09, dh + .0058, p0.z - .07], [p0.x - .12, dh + .0058, -.06], [gx + .02, dh + .003, gz + .09], [gx + .006, dh + .002, gz + .025], [gx, dh - .03, gz]]);
    mesh(sweep(c, 90, () => [.0026, .0026], { radial: 8 }), cm, D); }
  // ── lamp: brass column + cone, opal dome shade, lights downward (PointLight lampLight) ─
  const LPx = P.lamp.x - P.desk.x, LPz = P.lamp.z - P.desk.z; foot('lamp', LPx, LPz, .09, .09);
  const lamp = new THREE.Group(); lamp.position.set(LPx, dh, LPz); D.add(lamp);
  mesh(lathe([[0, 0], [.082, 0], [.086, .004], [.086, .016], [.08, .02], [.03, .026], [0, .026]], 48), metal('#232326', { rough: .45, metal: .3 }), lamp);    // black marble base
  mesh(lathe([[0, .026], [.016, .026], [.016, .03], [.011, .036], [.009, .3], [.012, .312], [.006, .33], [0, .33]], 32), brass, lamp);
  mesh(new THREE.CylinderGeometry(.0128, .0128, .012, 24).translate(0, .2, 0), brass, lamp);                                      // switch
  const shadeM = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: .55, emissive: '#ffd6a0', emissiveIntensity: 0, side: THREE.DoubleSide });
  const shade = mesh(lathe([[.0, .5], [.05, .497], [.1, .484], [.135, .462], [.158, .432], [.168, .405], [.17, .392], [.162, .39]].map(([r, y]) => [r, y - .06]), 64), shadeM, lamp);
  mesh(new THREE.CircleGeometry(.155, 48).rotateX(Math.PI / 2).translate(0, .336, 0), new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: '#ffe2b4', emissiveIntensity: 0, roughness: .9 }), lamp, { cast: false }).name = 'lampGlow';
  const lampLight = new THREE.PointLight(new THREE.Color(1, .76, .5), 0, 6, 1.6); lampLight.position.set(LPx, dh + .3, LPz); D.add(lampLight);
  // ── chip model on an acrylic stand: green circuit board, gold contacts, die + 6 memory stacks in a metal frame, small parts; facing the room ─
  { const cx = P.chipModel.x - P.desk.x, cz = P.chipModel.z - P.desk.z; foot('chip', cx, cz, .075, .05);
    const S = new THREE.Group(); S.position.set(cx, dh, cz); S.rotation.y = Math.PI + .35; D.add(S);   // faces -Z (the room), turned a little toward a camera in front of the desk
    mesh(rslab(.15, .022, .085, .006, .004), mat('#1b1b1d', .38), S);                                  // black lacquered plinth
    { const bp = mesh(rslab(.07, .012, .002, .001, .0006), brass, S); bp.position.set(0, .005, .0425); }
    { const pt = canvasTex(256, 48, (g, W, H) => { g.fillStyle = '#c9a868'; g.fillRect(0, 0, W, H); g.fillStyle = '#3a2d17'; g.font = font(800, 26); g.textAlign = 'center'; g.fillText('PROTOTYPE · 2026', W / 2, 34); });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(.066, .0118), new THREE.MeshStandardMaterial({ map: pt, roughness: .4, metalness: .6 })); pl.position.set(0, .011, .0448); S.add(pl); }
    const acr = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#e4f0f2', roughness: .06, metalness: 0, opacity: .1, envMapIntensity: 1.2, depthWrite: false }));
    const slabA = new THREE.Group(); slabA.position.set(0, .022, -.005); slabA.rotation.x = -.18; S.add(slabA);
    const ac = mesh(rslab(.13, .14, .016, .006, .002), acr, slabA, { cast: false }); ac.renderOrder = 2;
    const chip = new THREE.Group(); chip.position.set(0, .074, 0); slabA.add(chip);
    // circuit board (green, traces), gold contacts on the bottom edge, metal stiffener frame, die and 6 memory stacks, small parts
    const pcb = canvasTex(512, 512, (g, W, H) => { const R2 = rng(12); g.fillStyle = '#2f7a22'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(170,235,100,.3)'; g.lineWidth = 3;
      for (let i = 0; i < 80; i++) { const x = R2() * W, y = R2() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R2() - .5) * 140, y); g.lineTo(x + (R2() - .5) * 140, y + (R2() - .5) * 140); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, W, 10); g.fillRect(0, H - 10, W, 10); g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H); });
    pcb.repeat.set(1 / .104, 1 / .104); pcb.offset.set(.5, .5);
    mesh(rslab(.104, .0024, .104, .004, .0006).rotateX(Math.PI / 2).translate(0, 0, -.0024), new THREE.MeshStandardMaterial({ map: pcb, roughness: .5 }), chip);
    { const sh = rrect(.08, .08, .004); sh.holes.push(rrect(.064, .064, .003, new THREE.Path())); mesh(slab(sh, .0028, .0007).rotateX(Math.PI / 2), metal('#cfd2d6', { rough: .3, metal: .95 }), chip).position.set(0, .004, 0); }
    mesh(rslab(.026, .0016, .026, .0015, .0004).rotateX(Math.PI / 2), mat('#15181d', .28), chip).position.set(0, .004, 0);
    const hbm = []; for (const sx of [-1, 1]) for (let k = -1; k <= 1; k++) hbm.push(rslab(.0105, .0014, .0085, .001, .0003).rotateX(Math.PI / 2).translate(sx * .0225, .004 + k * .0102, 0));
    merged(hbm, mat('#30343a', .32), chip);
    const gold = [], smd = []; for (let i = 0; i < 22; i++) gold.push(rslab(.0026, .0005, .008, .0004, .0001).rotateX(Math.PI / 2).translate(-.0441 + i * .0042, -.045, 0));
    const R3 = rng(41); for (let i = 0; i < 26; i++) { const a = R3() * 6.28, r = .043 + R3() * .005, x = Math.cos(a) * r, y = Math.sin(a) * r * .9; if (Math.abs(y + .045) < .009) continue; smd.push(rslab(.004, .0012, .0022, .0004, .0002).rotateX(Math.PI / 2).translate(x, .004 + y * .9, 0)); }
    merged(gold, metal('#d9b04e', { rough: .32, metal: 1 }), chip); merged(smd, mat('#8a6d4f', .5), chip); }
  // ── notebook with an elastic band and a ribbon, pen ─
  { const nx = .17, nz = .19, ry = -.12; foot('notebook', nx, nz, .095, .12); const N = new THREE.Group(); N.position.set(nx, dh + padH, nz); N.rotation.y = ry; D.add(N);
    const cover = leather('#24382d', { rough: .62, ns: .3 }); mesh(rslab(.15, .0022, .212, .007, .0009), cover, N); mesh(rslab(.143, .0135, .205, .004, .0006), mat('#efe7d4', .9), N).position.y = .0022; mesh(rslab(.15, .0022, .212, .007, .0009), cover, N).position.y = .0157;
    mesh(rslab(.006, .0186, .214, .002, .0008), mat('#141414', .7), N).position.set(.058, -.0003, 0);                                       // elastic band
    mesh(rslab(.008, .0006, .045, .001, .0002), mat('#8e1f24', .8), N).position.set(-.03, .0, .121);                                          // ribbon
    const pen = new THREE.Group(); pen.position.set(.01, .0182 + .0055, -.005); pen.rotation.set(0, .55, 0); N.add(pen);
    mesh(lathe([[0, -.07], [.0025, -.066], [.0048, -.055], [.0052, .02], [.0055, .05], [.005, .068], [0, .07]], 20).rotateX(Math.PI / 2), mat('#121214', .32), pen);
    mesh(new THREE.CylinderGeometry(.0056, .0056, .004, 20).rotateX(Math.PI / 2).translate(0, 0, .018), metal('#c9a868', { rough: .3 }), pen);
    mesh(rslab(.0022, .0016, .04, .0008, .0004).translate(0, .0048, .045), metal('#c9a868', { rough: .3 }), pen); }
  // ── phone (screen up, dark) ─
  { const px = .5, pz = .26; foot('phone', px, pz, .05, .085); const Ph = new THREE.Group(); Ph.position.set(px, dh, pz); Ph.rotation.y = .18; D.add(Ph);
    mesh(slab(rrect(.0716, .1476, .011), .0078, .0018, { seg: 3, curve: 8 }), metal('#5d5f63', { rough: .36, metal: .85 }), Ph);
    mesh(new THREE.ShapeGeometry(rrect(.069, .145, .0098), 8).rotateX(-Math.PI / 2).translate(0, .0079, 0), new THREE.MeshStandardMaterial({ color: '#07080a', roughness: .18, envMapIntensity: 1.2 }), Ph, { cast: false });
    mesh(rslab(.02, .0003, .006, .003, .0001).translate(0, .0079, -.064), mat('#000000', .3), Ph, { cast: false }); }
  // ── coffee mug on a cork coaster ─
  { const mx = .76, mz = .1; foot('mug', mx, mz, .07, .055); const M = new THREE.Group(); M.position.set(mx, dh, mz); M.rotation.y = -.5; D.add(M);
    mesh(new THREE.CylinderGeometry(.052, .052, .005, 40), mat('#a98a64', .9), M).position.y = .0025;
    mesh(lathe([[0, .005], [.036, .005], [.041, .009], [.043, .03], [.043, .1], [.0405, .102], [.0385, .1], [.0385, .012], [0, .012]], 48), mat('#f0ece4', .38), M);
    mesh(new THREE.CircleGeometry(.0386, 40).rotateX(-Math.PI / 2).translate(0, .084, 0), mat('#2b1a10', .25), M, { cast: false });
    mesh(new THREE.TorusGeometry(.024, .0068, 12, 24, Math.PI * 1.15).rotateZ(-Math.PI * .575).translate(.043, .056, 0), mat('#f0ece4', .38), M); }
  // ── succulent in a concrete pot ─
  { const sx = .97, zParam = .06; foot('succulent', sx, zParam, .055, .055); const S = new THREE.Group(); S.position.set(sx, dh, zParam); D.add(S);
    mesh(lathe([[0, 0], [.04, 0], [.046, .004], [.05, .06], [.052, .064], [.047, .064], [.044, .056], [0, .056]], 40), mat('#b9b5ad', .9), S);
    mesh(new THREE.CircleGeometry(.045, 32).rotateX(-Math.PI / 2).translate(0, .057, 0), mat('#3b2c22', 1), S, { cast: false });
    const lf = pillow(.016, .006, .046, { e: .7, top: .002 }); lf.translate(0, 0, .02); const parts = [];
    for (let i = 0; i < 26; i++) { const k = i / 26, a = i * 2.39996, sc = .55 + (1 - k) * .55;
      parts.push(lf.clone().rotateX(-(.15 + k * 1.0)).rotateY(a).scale(sc, sc, sc).translate(0, .062 + k * .014, 0)); }
    merged(parts, new THREE.MeshStandardMaterial({ color: '#7f9e86', roughness: .62 }), S); }
  // ── stack of papers (manila folder, papers with a clip) ─
  { const qx = .44, qz = -.21; foot('docs', qx, qz, .14, .17); const Q = new THREE.Group(); Q.position.set(qx, dh, qz); Q.rotation.y = .08; D.add(Q);
    mesh(rslab(.228, .003, .31, .004, .001), mat('#c7a970', .8), Q);
    for (let i = 0; i < 5; i++) { const sh = mesh(new THREE.BoxGeometry(.21, .0007, .297), i === 4 ? new THREE.MeshStandardMaterial({ map: paperTex(70, { title: 'Q3 BOARD REVIEW', chart: true }), roughness: .85 }) : mat(['#efebe2', '#f2eee6', '#e9e5dc', '#f0ece2'][i % 4], .85), Q);
      sh.position.set((R() - .5) * .012, .0035 + i * .0009, (R() - .5) * .01); sh.rotation.y = (R() - .5) * .05; }
    const clip = new THREE.Group(); clip.position.set(-.06, .0085, -.142); Q.add(clip);
    mesh(rslab(.032, .007, .014, .002, .001), mat('#111113', .35), clip); for (const s of [-1, 1]) mesh(sweep(curve3([[s * .012, .007, 0], [s * .013, .016, .004], [s * .011, .021, .016], [s * .004, .02, .022]]), 16, () => [.0011, .0011], { radial: 6 }), chrome, clip); }
  // ── brass pen cup with pens and a pencil ─
  { const ux = .74, uz = -.13; foot('pencup', ux, uz, .04, .04); const Uc = new THREE.Group(); Uc.position.set(ux, dh, uz); D.add(Uc);
    mesh(lathe([[0, 0], [.034, 0], [.036, .003], [.036, .1], [.033, .1], [.033, .006], [0, .006]], 40), brass, Uc);
    const pens = [['#121214', .15, .006, -.01, .3], ['#c9ccd0', .14, -.012, .006, -.2], ['#2f5f3a', .155, .008, .012, .15], ['#e2b33c', .17, -.004, -.014, -.12]];
    pens.forEach(([c, len, x, z, a], i) => { const pg = i === 3 ? new THREE.CylinderGeometry(.0042, .0042, len, 6) : new THREE.CylinderGeometry(.0046, .0042, len, 14); const m = mesh(pg, mat(c, i === 1 ? .3 : .5, i === 1 ? { metalness: .8 } : {}), Uc); m.position.set(x, .006 + len / 2, z); m.rotation.set(a * .4, 0, a);
      if (i === 3) { const tip = mesh(new THREE.ConeGeometry(.0042, .014, 6), mat('#e8cfa0', .8), m); tip.position.y = len / 2 + .007; } }); }
  // ── reading glasses (folded, tortoiseshell), between the papers and the mug ─
  { const ox = .6, oz = 0; foot('glasses', ox, oz, .075, .035); const O = new THREE.Group(); O.position.set(ox, dh, oz); O.rotation.y = -.35; D.add(O);
    const tort = new THREE.MeshStandardMaterial({ color: '#3b2417', roughness: .3 }), parts = [];
    for (const s of [-1, 1]) { parts.push(new THREE.TorusGeometry(.0235, .0019, 8, 40).scale(1, .82, 1).rotateX(-1.25).translate(s * .029, .021, -.012));
      parts.push(sweep(curve3([[s * .052, .024, -.016], [s * .055, .02, .0], [s * .03, .005, .03], [-s * .01, .004, .045]]), 24, () => [.0016, .0011], { radial: 6, up: V3(0, 1, 0) })); }
    parts.push(sweep(curve3([[-.007, .026, -.014], [0, .03, -.016], [.007, .026, -.014]]), 10, () => [.0014, .0014], { radial: 6 }));
    merged(parts, tort, O);
    const lens = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#dfe9ee', roughness: .05, opacity: .18, envMapIntensity: 1.5, depthWrite: false }));
    for (const s of [-1, 1]) { const l = mesh(new THREE.CircleGeometry(.0225, 32).scale(1, .82, 1), lens, O, { cast: false }); l.position.set(s * .029, .021, -.012); l.rotation.x = -1.25 + Math.PI / 2; l.renderOrder = 2; } }
  // ── framed family photo facing the sitter's side of the room; can fall face down (photo.fallAt); hinge on the front bottom edge ─
  let photo = null;
  { const fx = P.photo.x - P.desk.x, fz = P.photo.z - P.desk.z; foot('photo', fx, fz, .14, .08); const F = new THREE.Group(); F.position.set(fx, dh, fz); F.rotation.y = P.photoYaw; D.add(F);
    const FW = .25, FH = .19, piv = new THREE.Group(); piv.position.set(0, 0, .016); F.add(piv); const fr = new THREE.Group(); fr.position.set(0, 0, -.016); piv.add(fr);
    const shape = rrect(FW, FH, .005); shape.holes.push(rrect(FW - .044, FH - .044, .002, new THREE.Path())); mesh(slab(shape, .016, .002).rotateX(-Math.PI / 2).translate(0, FH / 2, .008), walnutD, fr);
    const ph = canvasTex(640, 448, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#f4a978'); gr.addColorStop(.5, '#f9d6a0'); gr.addColorStop(.51, '#4f86ad'); gr.addColorStop(.74, '#2f5f82'); gr.addColorStop(.75, '#e2c896'); gr.addColorStop(1, '#d4b682'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff1c4'; g.beginPath(); g.arc(W * .8, H * .42, 40, 0, 6.2832); g.fill();
      const head = (x, y, r) => { g.fillStyle = '#fbfaf6'; g.strokeStyle = '#121214'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); g.stroke(); g.fillStyle = '#121214';
        for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * r * .3, y - r * .05, 5, 0, 6.2832); g.fill(); } g.lineWidth = 5; g.beginPath(); g.arc(x, y + r * .18, r * .38, .2, Math.PI - .2); g.stroke(); };
      const body = (x, y, w, col) => { g.fillStyle = col; g.strokeStyle = '#121214'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - w * .38, y); g.lineTo(x + w * .38, y); g.lineTo(x + w * .55, H + 10); g.lineTo(x - w * .55, H + 10); g.closePath(); g.fill(); g.stroke(); };
      g.fillStyle = '#6b3d22'; g.beginPath(); g.ellipse(W * .63, H * .5, 62, 98, 0, 0, 6.2832); g.fill();          // long hair of the woman (behind her head)
      body(W * .38, H * .66, 150, '#18181b'); body(W * .63, H * .67, 140, '#c4323a');
      head(W * .38, H * .5, 58); head(W * .63, H * .51, 54);
      g.fillStyle = '#2b2b30'; g.beginPath(); g.ellipse(W * .37, H * .5 - 44, 54, 24, -.15, Math.PI, 6.2832); g.fill(); g.strokeStyle = '#c9ccd2'; g.lineWidth = 4; for (const k of [-24, -6, 12]) { g.beginPath(); g.moveTo(W * .37 + k - 14, H * .5 - 52); g.lineTo(W * .37 + k + 16, H * .5 - 60); g.stroke(); }
      g.fillStyle = '#6b3d22'; g.beginPath(); g.ellipse(W * .63, H * .51 - 40, 56, 26, .1, Math.PI, 6.2832); g.fill();
      g.fillStyle = '#e0323f'; g.beginPath(); const hx = W * .505, hy = H * .2; g.moveTo(hx, hy + 22); g.bezierCurveTo(hx - 40, hy - 6, hx - 18, hy - 34, hx, hy - 12); g.bezierCurveTo(hx + 18, hy - 34, hx + 40, hy - 6, hx, hy + 22); g.fill(); });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(FW - .044, FH - .044), new THREE.MeshStandardMaterial({ map: ph, roughness: .35 })); pm.position.set(0, FH / 2, .0085); fr.add(pm);
    mesh(rslab(FW - .02, .002, FH - .02, .003, .0008).rotateX(Math.PI / 2).translate(0, FH / 2, -.0005), mat('#1e1b19', .8), fr);
    const leg = mesh(rslab(.034, .002, .13, .002, .0008), mat('#1e1b19', .8), fr); leg.position.set(0, .062, -.046); leg.rotation.x = -.968; leg.name = 'photoLeg';
    const clamp01 = x => Math.max(0, Math.min(1, x));
    photo = { group: F, pivot: piv, fallAt: null, update(t) { const u = this.fallAt == null ? -1 : t - this.fallAt, back = -.2;   // stands tilted back; the fall accelerates (gravity) and lands with a small bounce
      let a = back; if (u > 0) { const fall = Math.min(1, (u / .3) ** 2); a = back + (Math.PI / 2 - back) * fall; if (u > .3) a = Math.PI / 2 - .12 * Math.sin(Math.min(1, (u - .3) / .16) * Math.PI) * Math.exp(-(u - .3) * 4); }
      piv.rotation.x = a; const fd = clamp01((u - .05) / .3); leg.rotation.x = -.968 - (Math.PI / 2 - .968) * fd; leg.position.z = -.046 + .04 * fd; leg.position.y = .062 + .01 * fd; } };   // the stand folds against the back panel during the fall
    photo.update(0); }
  return { D, lap, lamp, lampLight, shade, shadeM, photo };
}

// standalone desk with everything on it at o.origin (world position of the desk centre on the floor), o.rot; o.sendAt / o.photoFallAt in s, o.text = mail texts, o.lamps 0-1 (default: state lamps)
export async function build(ctx, o = {}) {
  await capFont();
  const g = new THREE.Group(); g.name = 'office_desk'; ctx.scene.add(g); const org = o.origin || [0, 0, 0];
  const d = buildDesk(ctx, g, { pos: new THREE.Vector3(0, 0, 0), accent: o.accent, text: o.text });
  g.position.set(org[0], org[1] || 0, org[2]); g.rotation.y = o.rot || 0; g.updateMatrixWorld(true);
  let sendAt = o.sendAt ?? null, text = o.text || null, lamps = o.lamps ?? null, last = ''; d.photo.fallAt = o.photoFallAt ?? null;
  const glow = d.lamp.getObjectByName('lampGlow');
  const api = { group: g, desk: d.D, laptop: d.lap, photo: d.photo, lampLight: d.lampLight,
    set(s = {}) { if ('sendAt' in s) sendAt = s.sendAt; if ('text' in s) text = s.text; if ('photoFallAt' in s) d.photo.fallAt = s.photoFallAt; if ('lamps' in s) lamps = s.lamps; last = ''; },
    update(t) { d.photo.update(t);
      const e = mailState(t, sendAt), ts = sendAt == null ? 9 : t - (sendAt + .5), st = (ctx.state() || 'hq_eve').split('_in')[0];
      const k = [e.mode, Math.round(e.typed * 120), Math.round(e.cursor * 60), Math.round((e.press || 0) * 20), Math.round((e.prog || 0) * 30), e.mode === 'compose' ? Math.floor(t * 2.2) % 2 : 0, e.mode === 'sent' ? Math.round(Math.max(-1, Math.min(3.5, ts)) * 30) : 0, st].join('|');
      if (k !== last) { last = k; drawMail(d.lap.tex.image.getContext('2d'), SW, SH, e, t, st, ts, text); d.lap.tex.needsUpdate = true; }
      const lm = lamps ?? ctx.U.lamps.value, on = lm * lm; d.lampLight.intensity = on * 5.5; d.shadeM.emissiveIntensity = on * .9; if (glow) glow.material.emissiveIntensity = on * 2.4; } };
  api.update(0); return api;
}
