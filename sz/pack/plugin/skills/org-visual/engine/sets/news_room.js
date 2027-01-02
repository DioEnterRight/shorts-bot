// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/news_room.js: the NEWSROOM on the first floor of the newspaper building (part of sets/news.js; local coordinates: NEWSROOM x −24…24, z 33…54, y 7…11).
// Carpet, ceiling grid with lights (× U.lamps), columns, desk clusters (2 × 2 desks with monitors, keyboards, papers, phones, mugs, lamps, drawer units,
// chairs as instances, pendant lights, cable posts), a wall of pinned front pages (ANCH.headlineWall), a meeting room behind frosted glass (ANCH.frosted:
// a blurred silhouette of a person in a suit, a red tape label, a red alarm light), world clocks, TVs, whiteboard, shelves of binders, copier, plants,
// water cooler, coat stand, stacks of papers on the sills. The floor around ANCH.mapTable (mapW × mapD + 1.2 m) stays free for sets/map_table.js.
// buildRoom(K) → { spots, pages: { front2wall } }. Animated by K.state (sets/news.js set()): alarm 0…1 (red light and glow behind the glass),
//   wallPage 0…1 (front page 2 is pinned onto the wall: 0 = absent, 1 = pinned). Clocks run with t (K.opt.clocks = [[city, hour offset], …]).
import * as THREE from 'three';
import { V, M, C, tone, mixc, bbox, cyl, revolve, PLANE, E, CH, Soup, TAU, clamp, sst, hash } from './news_kit.js';
import { drawFront, frostedTex, redGlowTex, canvas, ctex } from './news_tex.js';

const easeOut = (t, p = 3) => 1 - Math.pow(1 - clamp(t), p);
export function buildRoom(K) {
  const { S, L, PAL } = K, R = K.rng(31337), NR = L.NEWSROOM, y0 = NR.y + .02, yc = 10.6, mt = L.P.mapTable, FR = L.P.frosted, HW = L.P.headlineWall;
  const free = { x0: mt.x - L.P.mapW / 2 - 1.2, x1: mt.x + L.P.mapW / 2 + 1.2, z0: mt.z - L.P.mapD / 2 - 1.2, z1: mt.z + L.P.mapD / 2 + 1.2 };
  const inFree = (x, z, m = 0) => x > free.x0 - m && x < free.x1 + m && z > free.z0 - m && z < free.z1 + m;
  const white = C('#f3f1ea'), dark = C('#2b2d31'), alu = C(PAL.alu);
  // ── shell: carpet, walls, ceiling grid with lights, columns
  S.carpet.box(0, NR.y + .01, 43.3, 48, .02, 21.4, C('#7d7f84'), 0);
  for (const s of [-1, 1]) S.plasterIn.box(s * 24.1, 8.875, 43.3, .2, 3.75, 21.4, C('#ebe6dc'), .01);
  S.plasterIn.box(0, 8.875, 54.1, 48.4, 3.75, .3, C('#ebe6dc'), .01);
  for (const s of [-1, 1]) S.plainIn.box(s * 23.99, 7.06, 43.3, .03, .1, 21.4, C('#3a3d42'), .005); S.plainIn.box(0, 7.06, 53.94, 48, .1, .03, C('#3a3d42'), .005);
  S.ceil.box(0, yc + .02, 43.3, 48, .04, 21.4, C('#f6f6f4'), 0);
  for (let x = -24; x <= 24.01; x += 1.2) S.satinIn.box(x, yc - .006, 43.3, .025, .012, 21.4, C('#b9b7b0'), 0);
  for (let z = 32.6; z <= 54.01; z += 1.2) S.satinIn.box(0, yc - .006, z, 48, .012, .025, C('#b9b7b0'), 0);
  for (let x = -21.6; x < 23; x += 3.6) for (let z = 34.4; z < 53.5; z += 3.6) S.plainIn.box(x, yc - .008, z, 1.15, .012, 1.15, C('#fbfaf4'), .002, E('#fff4e2', 2.0, CH.LAMPS));
  for (const [x, z] of [[-12, 40.5], [-12, 48.5], [12, 40.5], [12, 51]]) { S.plasterIn.add(cyl(.28, yc - NR.y, 24, .01), M(x, (yc + NR.y) / 2, z), white); S.plainIn.add(cyl(.3, .12, 24, .01), M(x, NR.y + .06, z), dark); }

  // ── chairs (instances of one geometry)
  const chairG = (() => { const s = new Soup(), blk = C('#26272b'), fab = C('#41536a');
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; s.add(bbox(.32, .04, .05, .01), M(Math.cos(a) * .16, .07, Math.sin(a) * .16, 0, -a, 0), blk); s.add(cyl(.025, .04, 8), M(Math.cos(a) * .31, .025, Math.sin(a) * .31), blk); }
    s.add(cyl(.03, .32, 8), M(0, .25, 0), C('#8a8e94')); s.add(bbox(.5, .08, .48, .03), M(0, .46, 0), fab); s.add(bbox(.46, .55, .06, .03), M(0, .82, .23, -.12, 0, 0), fab);
    s.add(bbox(.04, .2, .04, .01), M(0, .58, .22), blk); for (const sx of [-.27, .27]) { s.add(bbox(.04, .18, .04, .01), M(sx, .58, 0), blk); s.add(bbox(.06, .03, .26, .01), M(sx, .68, 0), blk); }
    return s.mesh(K.mat.plainIn).geometry; })();
  const chairs = [];
  // ── desks: clusters of 2 × 2 (pairs facing each other), monitors, keyboards, papers, mugs, phones, lamps, drawer units
  const desk = (x, z, face, r) => {     // face = +1: the person sits on the −Z side (looks toward +Z)
    const top = NR.y + .75, w = 1.6, d = .8, wood = tone(PAL.oakLight, r, .05);
    S.woodIn.box(x, top - .02, z, w, .04, d, wood, .012);
    for (const sx of [-1, 1]) { S.satinIn.box(x + sx * (w / 2 - .06), (NR.y + top - .04) / 2, z, .05, top - NR.y - .04, d - .1, C('#3a3d42'), .01); S.satinIn.box(x + sx * (w / 2 - .06), NR.y + .02, z, .07, .04, d - .04, C('#3a3d42'), .01); }
    S.satinIn.box(x, top - .3, z + face * (d / 2 - .03), w - .16, .45, .02, C('#c8ccd2'), .005);                   // modesty panel
    S.satinIn.box(x + .45, NR.y + .3, z - face * .05, .42, .58, .55, C('#c8ccd2'), .02);                             // drawer unit
    for (let k = 0; k < 3; k++) S.satinIn.box(x + .45, NR.y + .12 + k * .18, z - face * .33, .38, .01, .01, C('#7a7e84'), 0);
    // monitor(s)
    const two = r() < .45, mz = z + face * .22, scr = K.deskScreen(Math.floor(r() * 6));
    for (const dx of two ? [-.3, .3] : [0]) {
      const yaw = two ? -dx * .5 * face : 0;
      S.satinIn.box(x + dx, top + .01, mz, .22, .02, .16, dark, .005); S.satinIn.box(x + dx, top + .14, mz + face * .03, .04, .26, .03, dark, .005);
      S.satinIn.add(bbox(.56, .34, .03, .008), M(x + dx, top + .4, mz, 0, yaw + (face > 0 ? 0 : Math.PI), 0), C('#1f2124'));
      K.S.screens.add(PLANE, M(x + dx - Math.sin(yaw) * .016 * face, top + .4, mz - face * .016, 0, yaw + (face > 0 ? Math.PI : 0), 0, .52, .3, 1), C('#ffffff'), null, scr);
    }
    S.satinIn.box(x, top + .012, z - face * .08, .44, .02, .14, C('#2a2c30'), .004); for (let k = 0; k < 4; k++) S.plainIn.box(x, top + .024, z - face * (.13 - k * .032), .4, .004, .018, C('#4a4d52'), 0);
    S.plainIn.box(x + .32, top + .012, z - face * .08, .06, .02, .1, C('#2a2c30'), .008);
    for (let k = 0; k < 1 + Math.floor(r() * 3); k++) S.plainIn.add(bbox(.21, .006 + k * .002, .3, .002), M(x - .5 + r() * .12, top + .004 + k * .006, z - face * (.05 - r() * .1), 0, (r() - .5) * .5, 0), tone('#f4f1e8', r, .03));
    if (r() < .5) { S.plainIn.add(revolve([[0, 0], [.04, 0], [.045, .1], [.04, .1], [0, .095]], 12), M(x + .62, top, z - face * .2), C(['#c8302a', '#f3efe6', '#2f6db0', '#efc12c'][Math.floor(r() * 4)])); }
    if (r() < .35) { S.satinIn.box(x - .62, top + .03, z + face * .1, .2, .06, .18, C('#2a2c30'), .02, null, .3); S.satinIn.box(x - .65, top + .07, z + face * .1, .06, .04, .18, C('#1f2124'), .015, null, .3); }
    if (r() < .25) { S.satinIn.add(cyl(.07, .02, 12), M(x - .68, top + .01, z + face * .28), dark); S.satinIn.rod(V(x - .68, top, z + face * .28), V(x - .62, top + .45, z + face * .18), .012, dark, 6); S.satinIn.add(revolve([[0, 0], [.09, 0], [.05, .1], [0, .11]], 12), M(x - .56, top + .38, z + face * .1, 0, 0, .5), C('#2f6d8a')); S.plainIn.add(cyl(.07, .01, 12), M(x - .56, top + .375, z + face * .1, 0, 0, .5), C('#fff8e6'), E('#fff1d6', 2.5, CH.LAMPS)); }
    if (r() < .2) { S.plainIn.add(revolve([[0, 0], [.09, 0], [.11, .18], [0, .18]], 12), M(x - .55, top, z - face * .25), C('#d8d2c6')); for (let k = 0; k < 4; k++) S.foliage.add(bbox(.05, .25, .02, .01), M(x - .55 + Math.cos(k * 1.7) * .05, top + .3, z - face * .25 + Math.sin(k * 1.7) * .05, 0, k * 1.7, (k - 1.5) * .3), C(PAL.plant)); }
    chairs.push({ x: x + (r() - .5) * .25, z: z - face * (.62 + r() * .15), yaw: (face > 0 ? Math.PI : 0) + (r() - .5) * .6 });
  };
  const cluster = (cx, cz) => { const r = K.rng(Math.round(cx * 31 + cz * 7)); for (const sx of [-.8, .8]) for (const f of [-1, 1]) desk(cx + sx, cz - f * .4, f, r); S.satinIn.box(cx, NR.y + .75 + .2, cz, 3.2, .4, .03, C('#7c8a96'), .01); };
  const clusters = [[-19.5, 36.3], [-14.5, 36.3], [-6.5, 36.3], [-1.5, 36.3], [9.5, 36.3], [16, 36.3], [-19.5, 41.2], [-14.5, 41.2], [-6.5, 41.2], [-1.5, 40.9], [8.3, 40.9], [17.6, 40.9], [-19.5, 46.2], [-14.5, 46.2], [-6.5, 46.2], [9.2, 46.2], [0, 51.0], [5.5, 51.0], [17.5, 51.0]];
  for (const [x, z] of clusters) if (!inFree(x, z, 1.4)) cluster(x, z);
  const ci = new THREE.InstancedMesh(chairG, K.mat.plainIn, chairs.length); const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
  chairs.forEach((c, i) => { _m.compose(V(c.x, NR.y, c.z), _q.setFromAxisAngle(V(0, 1, 0), c.yaw), V(1, 1, 1)); ci.setMatrixAt(i, _m); }); ci.castShadow = ci.receiveShadow = true; K.add(ci);

  // ── WALL OF FRONT PAGES (back wall, faces −Z): cork, pinned copies (atlas), title, front page 1 among them
  const wallAt = canvas(2048, 2048, (g, w, h) => { K.wallHeads.concat([K.front1.head]).slice(0, 12).forEach((hd, i) => { const cx = (i % 6) * 341, cy = Math.floor(i / 6) * 512; g.save(); g.translate(cx, cy); g.beginPath(); g.rect(0, 0, 341, 512); g.clip(); drawFront(g, 341, 512, { head: hd, maxN: 3, headH: 470, photo: i % 3 ? 'silhouette' : 'building', deck: i === 11 ? K.front1.deck : null, kicker: i === 11 ? 'EXCLUSIVE' : null, date: 'LATE EDITION, 2026' }, K.rng(500 + i)); g.restore(); }); });
  const wallT = ctex(wallAt); const wallMat = new THREE.MeshStandardMaterial({ map: wallT, roughness: .8 });
  const ws = new Soup(), wx0 = HW.x - 6.8, wx1 = HW.x + 6.8, wz = 53.95;
  S.plainIn.box(HW.x, HW.y + .25, wz - .03, wx1 - wx0, 2.5, .06, C('#a68c70'), .01);
  S.satinIn.box(HW.x, HW.y + 1.55, wz - .04, wx1 - wx0 + .1, .04, .08, alu, .01); S.satinIn.box(HW.x, HW.y - 1.03, wz - .04, wx1 - wx0 + .1, .04, .08, alu, .01);
  let k = 0;
  for (let row = 0; row < 3; row++) for (let col = 0; col < 13; col++) {
    const x = wx0 + .45 + col * 1.0 + (row % 2) * .18, y = HW.y + .92 - row * .8, i = (k++ * 7 + row) % 12, rot = (hash(col, row) - .5) * .08;
    if (Math.abs(x - HW.x) < .45 && row === 1) continue;                                                     // gap for front page 2
    const u0 = (i % 6) * 341 / 2048, v1 = 1 - Math.floor(i / 6) * 512 / 2048;
    ws.add(PLANE, M(x, y, wz - .065 - hash(col + 3, row) * .006, 0, Math.PI, rot, .46, .69, 1), C('#ffffff'), null, [u0, v1 - 512 / 2048, u0 + 341 / 2048, v1]);
    S.plainIn.add(revolve([[0, 0], [.012, 0], [.012, .015], [0, .02]], 8), M(x + Math.sin(rot) * .25, y + .25, wz - .07, -Math.PI / 2, 0, 0), C(['#d6332b', '#2f6db0', '#efc12c', '#3fbf6a'][(col + row) % 4]));
  }
  const wm = ws.mesh(wallMat); wm.castShadow = false; K.add(wm);
  K.S.labelsIn.add(PLANE, M(HW.x, HW.y + 1.85, wz - .02, 0, Math.PI, 0, 6.4, .42, 1), C('#ffffff'), null, K.wallHeader);
  // front page 2 pinned onto the wall (K.state.wallPage, a short drop), front page 1 is among the others
  const tex2 = ctex(canvas(1024, 1536, (g, w, h) => drawFront(g, w, h, K.front2, K.rng(102))));
  const p2 = new THREE.Group(); { const a = new THREE.Mesh(new THREE.PlaneGeometry(.44, .66), new THREE.MeshStandardMaterial({ map: tex2, roughness: .78 })); a.rotation.y = Math.PI; p2.add(a); const pin = new THREE.Mesh(cyl(.014, .02, 8), new THREE.MeshStandardMaterial({ color: '#d6332b', roughness: .6 })); pin.rotation.x = Math.PI / 2; pin.position.set(0, .29, -.012); p2.add(pin); }
  const p2rest = V(HW.x, HW.y + .17, wz - .075); K.add(p2); p2.traverse(o => { o.castShadow = false; o.receiveShadow = true; });

  // ── MEETING ROOM with frosted glass (plane x = 14, z 44…48, faces −X): frame, glass with the silhouette, tape label, red light
  const gx = FR.x, ga = FR.z0, gb = FR.z1, gy0 = FR.y, gy1 = yc;
  for (const z of [ga - .05, gb + .05]) S.satinIn.box(gx, (gy0 + gy1) / 2, z, .1, gy1 - gy0, .1, alu, .01);
  for (const y of [gy0 + .05, gy1 - .04]) S.satinIn.box(gx, y, (ga + gb) / 2, .1, .1, gb - ga + .2, alu, .01);
  S.plasterIn.box(17.05, (gy0 + gy1) / 2, ga - .45, 6.1, gy1 - gy0, .12, C('#e6e1d6'), .01); S.plasterIn.box(17.05, (gy0 + gy1) / 2, gb + .45, 6.1, gy1 - gy0, .12, C('#e6e1d6'), .01);
  S.plasterIn.box(gx, (gy0 + gy1) / 2, ga - .25, .12, gy1 - gy0, .3, C('#e6e1d6'), .01); S.plasterIn.box(gx, (gy0 + gy1) / 2, gb + .25, .12, gy1 - gy0, .3, C('#e6e1d6'), .01);
  S.plasterIn.box(20.06, (gy0 + gy1) / 2, (ga + gb) / 2, .12, gy1 - gy0, gb - ga + 1.0, C('#d9d2c4'), .01);
  S.satinIn.box(16.2, (gy0 + 9.2) / 2, ga - .52, 1.0, 9.2 - gy0, .05, C('#7a5534'), .01); S.steelIn.box(15.8, 8.05, ga - .56, .03, .2, .03, alu, .005);   // door on the north side
  K.S.labelsIn.add(PLANE, M(16.2, 9.55, ga - .52, 0, Math.PI, 0, 1.0, .2, 1), C('#ffffff'), null, K.roomSign);
  // inside (not visible through the glass, but through the door): table, chairs, screen, plant
  S.woodIn.add(cyl(1.05, .05, 32, .01), M(17.2, NR.y + .74, 46, 0, 0, 0, 1.3, 1, .8), C(PAL.walnut)); S.satinIn.add(cyl(.12, .7, 12), M(17.2, NR.y + .36, 46), dark);
  K.S.screens.add(PLANE, M(19.98, 8.9, 46, 0, -Math.PI / 2, 0, 1.6, .9, 1), C('#ffffff'), null, K.deskScreen(6));
  const frost = new THREE.MeshStandardMaterial({ map: ctex(canvas(512, 512, (g, w, h) => { g.fillStyle = 'rgba(232,238,240,.93)'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(180,190,198,.12)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.drawImage(frostedTex(), 0, 0, w, h); g.globalAlpha = .5; g.drawImage(frostedTex(), 0, 0, w, h); g.globalAlpha = 1; for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${.03 + R() * .05})`; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1); } })),
    transparent: true, opacity: 1, roughness: .55, metalness: 0, emissive: '#ff2a1a', emissiveMap: ctex(redGlowTex()), emissiveIntensity: 0, depthWrite: false });
  K.ctx.keepAlpha(frost);
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(gb - ga - .02, gy1 - gy0 - .1), frost); fg.position.set(gx, (gy0 + gy1) / 2, (ga + gb) / 2); fg.rotation.y = -Math.PI / 2; fg.renderOrder = 2; K.add(fg);
  K.S.labelsIn.add(PLANE, M(gx - .012, 8.55, 46.35, -.1, -Math.PI / 2, 0, 1.0, .19, 1), C('#ffffff'), null, K.tape);
  // red alarm light above the glass (K.state.alarm), red glow behind the glass
  S.satinIn.box(gx - .02, 10.3, 47.55, .08, .2, .2, dark, .02);
  S.plainIn.add(cyl(.07, .03, 16), M(gx - .07, 10.3, 47.55, 0, 0, Math.PI / 2), C('#7a1d18'), E('#ff2a1a', 14, CH.RED));
  const red = new THREE.PointLight('#ff3020', 0, 3.6, 2); red.position.set(17.0, 8.4, 46.0); K.add(red);
  // ── clocks (world times), TVs, whiteboard, cabinets, copier, plants, window blinds
  const zones = K.opt.clocks || [['NEW YORK', 0], ['LONDON', 5], ['BEIJING', 13], ['TOKYO', 14]], clocks = [];
  zones.forEach(([city, off], i) => { const z = 35.5 + i * 1.6; clocks.push(K.clock(V(23.98, 9.55, z), -Math.PI / 2, .3, off)); K.S.labelsIn.add(PLANE, M(23.985, 9.1, z, 0, -Math.PI / 2, 0, .9, .14, 1), C('#ffffff'), null, K.cityLabel(city)); });
  for (const [z, i] of [[37.5, 7], [41.5, 8]]) { S.satinIn.box(-23.94, 8.95, z, .08, 1.0, 1.75, C('#1c1d20'), .02); K.S.screens.add(PLANE, M(-23.895, 8.95, z, 0, Math.PI / 2, 0, 1.66, .92, 1), C('#ffffff'), null, K.deskScreen(i)); }
  S.satinIn.box(-23.95, 8.55, 46.6, .04, 1.25, 2.6, C('#d8dbde'), .01); K.S.labelsIn.add(PLANE, M(-23.925, 8.55, 46.6, 0, Math.PI / 2, 0, 2.5, 1.18, 1), C('#ffffff'), null, K.whiteboard);
  for (let z = 49.5; z < 53; z += .95) { S.satinIn.box(-23.6, NR.y + .66, z, .62, 1.32, .9, C('#9aa3ab'), .02); for (let k = 0; k < 3; k++) S.satinIn.box(-23.28, NR.y + .3 + k * .42, z, .02, .02, .3, C('#5a5e66'), .005); }
  S.satinIn.box(22.9, NR.y + .55, 51.5, 1.1, 1.1, .7, C('#d5d8db'), .04); S.plainIn.box(22.9, NR.y + 1.12, 51.5, .9, .04, .5, C('#3a3d42'), .01); S.plainIn.box(22.5, NR.y + 1.0, 51.84, .3, .08, .01, C('#9fdcaa'), .003, E('#9fdcaa', .8, CH.BLA));
  S.plainIn.add(cyl(.17, 1.0, 14, .02), M(21.7, NR.y + .5, 52.9), C('#e9ecef')); S.plainIn.add(cyl(.15, .35, 14), M(21.7, NR.y + 1.2, 52.9), C('#8fc8e8'));
  const plant = (x, z, h = 1.6) => { S.plainIn.add(revolve([[0, 0], [.2, 0], [.26, .45], [0, .45]], 16), M(x, NR.y, z), C(PAL.pot)); for (let k = 0; k < 6; k++) S.foliage.add(bbox(.08, h * .5, .02, .01), M(x + Math.cos(k * 1.1) * .06, NR.y + .45 + h * .25, z + Math.sin(k * 1.1) * .06, Math.sin(k) * .3, k * 1.1, Math.cos(k * 1.7) * .35), mixc(PAL.plant, PAL.plantLight, k / 6)); S.foliage.add(blobLike(), M(x, NR.y + .45 + h * .55, z, 0, 0, 0, .45, .55, .45), C(PAL.plant)); };
  const blobLike = () => K.blob(1, 7, 1, .3);
  for (const [x, z] of [[-23, 33.4], [-10.5, 33.4], [7.5, 33.4], [22.6, 33.4], [-10.6, 44.0], [12.6, 49.8], [-23, 44.3]]) plant(x, z);
  for (const w of K.newsWins) if (w.f === 0 && hash(w.x0, 2) < .5) S.plainIn.box((w.x0 + w.x1) / 2, w.y1 - .32, 32.42, w.x1 - w.x0 - .1, .5, .03, C('#e9e2d2'), .005);
  // ── SMALL THINGS: power poles from the ceiling to the clusters, sprinklers and vents, binder shelves, stacks of papers on the sills, coat stand
  for (const [x, z] of clusters) { if (inFree(x, z, 1.4)) continue; S.satinIn.box(x, (NR.y + .95 + yc) / 2, z, .12, yc - NR.y - .95, .08, C('#b9bec4'), .01); }
  for (let x = -21.6; x < 23; x += 3.6) for (let z = 36.2; z < 53.5; z += 3.6) { S.plainIn.add(cyl(.025, .03, 8), M(x + 1.8, yc - .02, z), C('#d9dcdf')); S.plainIn.box(x, yc - .01, z - 1.8, .6, .015, .6, C('#e2e4e6'), .003); for (let k = 0; k < 4; k++) S.plainIn.box(x, yc - .019, z - 1.98 + k * .12, .5, .003, .03, C('#9a9ea4'), 0); }
  for (let z = 33.2; z < 42.6; z += 1.05) { S.woodIn.box(23.7, NR.y + 1.0, z, .4, 2.0, 1.0, C(PAL.oakDark), .02); const r = K.rng(Math.round(z * 10)); for (let sh = 0; sh < 4; sh++) { S.woodIn.box(23.7, NR.y + .1 + sh * .5, z, .38, .03, .96, C(PAL.oak), .005); let zz = z - .44; while (zz < z + .42) { const w = .04 + r() * .05, h = .28 + r() * .12; S.plainIn.box(23.62, NR.y + .12 + sh * .5 + h / 2, zz + w / 2, .26, h, w, C(['#24538f', '#9e2a22', '#e9e5dc', '#2f5d4a', '#efc12c', '#5b3a29', '#3a3d42'][Math.floor(r() * 7)]), .004); zz += w + .006; } } }
  for (const w of K.newsWins) if (w.f === 0) { const r = K.rng(Math.round(w.x0 * 13)); if (r() < .5) for (let k = 0; k < 2 + Math.floor(r() * 4); k++) S.plainIn.add(bbox(.38, .02, .3, .003), M((w.x0 + w.x1) / 2 + (r() - .5) * .4, w.y0 - .08 + k * .021, 32.75, 0, (r() - .5) * .3, 0), tone('#ece6d8', r, .04)); }
  S.satinIn.add(cyl(.02, 1.8, 8), M(-21.0, NR.y + .9, 53.6), dark); for (let k = 0; k < 4; k++) S.satinIn.rod(V(-21.0, NR.y + 1.75, 53.6), V(-21.0 + Math.cos(k * 1.57) * .22, NR.y + 1.65, 53.6 + Math.sin(k * 1.57) * .22), .012, dark, 6);
  S.plainIn.add(bbox(.45, .7, .2, .08), M(-20.9, NR.y + 1.25, 53.75), C('#5a4a3a'));
  // linear pendant lights over the clusters (wires, body, glowing bottom), clutter on the desks (paper stacks, binders, bins, bags)
  for (const [x, z] of clusters) { if (inFree(x, z, 1.4)) continue; const r = K.rng(Math.round(x * 7 + z * 3));
    for (const dx of [-1.1, 1.1]) S.satinIn.rod(V(x + dx, yc, z), V(x + dx, 9.55, z), .006, dark, 4);
    S.satinIn.box(x, 9.5, z, 2.9, .08, .16, C('#2f3236'), .02); S.plainIn.box(x, 9.455, z, 2.8, .012, .1, C('#fbfaf4'), .003, E('#f6f4ff', 2.2, CH.LAMPS));
    for (let k = 0; k < 3; k++) { const dx = (r() - .5) * 2.6, dz = (r() - .5) * .5; if (r() < .6) { for (let j = 0; j < 3 + Math.floor(r() * 6); j++) S.plainIn.add(bbox(.22, .012, .3, .003), M(x + dx, NR.y + .76 + j * .013, z + dz, 0, (r() - .5) * .3, 0), tone('#eeeae0', r, .05)); } else { S.plainIn.box(x + dx, NR.y + .9, z + dz, .06, .3, .25, C(['#24538f', '#9e2a22', '#2f5d4a', '#3a3d42'][Math.floor(r() * 4)]), .01, null, (r() - .5) * .3); } }
    for (const f of [-1, 1]) { if (r() < .5) S.plainIn.add(revolve([[0, 0], [.14, 0], [.17, .34], [0, .34]], 12), M(x + (r() - .5) * 2, NR.y, z - f * .55), C('#3a3d42')); if (r() < .3) S.plainIn.add(bbox(.3, .42, .18, .06), M(x + (r() - .5) * 2.4, NR.y + .21, z - f * .95, 0, r(), 0), C(['#2f5d4a', '#7a3a2a', '#2b2d31'][Math.floor(r() * 3)])); }
  }
  // ── newsroom lights
  const lights = [new THREE.PointLight('#f4f6ff', 0, 18, 2), new THREE.PointLight('#f4f6ff', 0, 18, 2)]; lights[0].position.set(-10, 10.1, 43); lights[1].position.set(8, 10.1, 43); lights.forEach(l => K.add(l));
  K.anim.push(t => {
    const u = K.state.alarm; K.uK.value.x = u; frost.emissiveIntensity = .55 * u; red.intensity = 5 * u;
    const lm = K.ctx.U.lamps.value; lights.forEach(l => { l.intensity = 16 + 22 * lm; });
    const k2 = Math.min(1, K.state.wallPage); p2.visible = k2 > 0; if (k2 > 0) { const e = easeOut(k2, 2); p2.position.copy(p2rest).add(V(0, .08 * (1 - e), -.05 * (1 - e))); p2.rotation.z = .04 * (1 - e); }
    for (const c of clocks) c(t);
  });
  return {
    spots: {
      editor: { pos: V(HW.x + 1.2, NR.y, 51.9), yaw: Math.PI },
      reporter1: { pos: V(-9.0, NR.y, 38.9), yaw: Math.PI * .8 },
      reporter2: { pos: V(-4.0, NR.y, 43.6), yaw: Math.PI * .5 },
      reporter3: { pos: V(7.4, NR.y, 38.8), yaw: -Math.PI * .3 },
      reader1: { pos: V(-17, NR.y, 33.6), yaw: 0 },
      reader2: { pos: V(12.6, NR.y, 44.4), yaw: Math.PI / 2 },
      atGlass: { pos: V(12.9, NR.y, 46.6), yaw: Math.PI / 2 },
    },
    pages: { front2wall: { pos: p2rest.clone(), normal: V(0, 0, -1), up: V(0, 1, 0), w: .44, h: .66 } },
  };
}
