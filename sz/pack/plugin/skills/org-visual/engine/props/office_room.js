// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/office_room.js: dressing of the CEO office apart from the desk and the chair (headquarters local coordinates, sets/hq_kit.js: office x 8..18, z 5..12, floor TOP).
// Low walnut credenza under the south window (behind the desk) with books, a vase of dry branches, awards, a small lamp and a brass plaque 'SINCE <year>';
// fiddle-leaf figs and a monstera with modelled leaves; sheer curtains at the ends of the south window; rug under the desk; seating by the east wall (sofa,
// side table, rug, arc floor lamp); low bookshelf under the east window; framed print and a glass board with sticky notes on the west wall; a wall screen with an org chart.
// API: buildRoom(ctx, parent, { since }) -> { credenza, plaque, orgChart, orgTex, credLampM, floorLampM }; drawOrg(g, W, H, red) draws the org chart (red 0-1 turns one CEO -> VP line red).
import * as THREE from 'three';
import { mat, mesh, rrect, slab, rslab, pillow, sweep, curve3, shellGrid, lathe, merged, tg, metal, leather, fabric, wood, flutedNormal, weaveNormal, font, fitText, rng, canvasTex, V3 } from './office_kit.js';
import { P as HP, TOP, CEIL, OFFICE } from '../sets/hq_kit.js';

// ── org chart (drawn at 1024 x 640, rendered 2x sharper): CEO on top, VPs below; the line to one VP can turn red ─
export function drawOrg(g, W, H, red) {
  g.save(); g.scale(W / 1024, H / 640); W = 1024; H = 640; const f = (w, px) => `${w} ${px}px CapFont, Helvetica, sans-serif`;
  g.fillStyle = '#10151c'; g.fillRect(0, 0, W, H); g.fillStyle = '#3f9a6e'; g.fillRect(0, 0, W, 8); g.fillStyle = '#e8ecf2'; g.font = f(800, 30); g.fillText('ORGANIZATION', 40, 60);
  const box = (x, y, w, t, hi) => { g.fillStyle = hi ? '#3a1210' : '#1e2733'; g.beginPath(); g.roundRect(x - w / 2, y - 34, w, 68, 10); g.fill(); g.lineWidth = 4; g.strokeStyle = hi ? '#ff4b3e' : '#4d5b6e'; g.stroke(); g.fillStyle = '#ffffff'; g.font = f(900, 28); const m = g.measureText(t).width; g.fillText(t, x - m / 2, y + 10); };
  const vx = [140, 330, 520, 710, 900], ty = 150, vy = 420;
  g.lineWidth = 6; g.strokeStyle = '#4d5b6e'; g.beginPath(); g.moveTo(W / 2, ty + 34); g.lineTo(W / 2, 290); g.moveTo(vx[0], 290); g.lineTo(vx[4], 290); for (const x of vx) { g.moveTo(x, 290); g.lineTo(x, vy - 34); } g.stroke();
  if (red > 0) { g.lineWidth = 10; g.strokeStyle = '#ff3b30'; g.globalAlpha = red; g.beginPath(); g.moveTo(W / 2, ty + 34); g.lineTo(W / 2, 290); g.lineTo(vx[3], 290); g.lineTo(vx[3], vy - 34); g.stroke(); g.globalAlpha = 1; }
  box(W / 2, ty, 200, 'CEO', red > .5); vx.forEach((x, i) => box(x, vy, 150, 'VP', i === 3 && red > .5));
  g.fillStyle = '#6b7889'; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) g.fillRect(vx[i] - 50 + j * 36, 520, 26, 26);
  g.restore();
}

// ── plant leaf: curved grid (fold along the midrib, droop) with a leaf texture (alphaTest) ─
function leafGeo(w, h, fold = .22, droop = .35) {
  const g = new THREE.PlaneGeometry(w, h, 6, 10); g.translate(0, h / 2, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), k = y / h; p.setZ(i, Math.abs(x) / (w / 2) * fold * w * .5 - droop * h * k * k); p.setY(i, y * (1 - .15 * droop * k)); }
  g.computeVertexNormals(); return g;
}
function leafTex(kind, seed) {
  return canvasTex(256, 512, (g, W, H) => { const R = rng(seed); g.clearRect(0, 0, W, H); g.save();
    const shape = () => { g.beginPath();
      if (kind === 'fig') { g.moveTo(W / 2, H - 6); g.bezierCurveTo(W * .2, H * .93, W * .08, H * .78, W * .2, H * .6); g.bezierCurveTo(W * .26, H * .5, W * .02, H * .36, W * .06, H * .2); g.bezierCurveTo(W * .1, H * .05, W * .4, 4, W / 2, 10);
        g.bezierCurveTo(W * .6, 4, W * .9, H * .05, W * .94, H * .2); g.bezierCurveTo(W * .98, H * .36, W * .74, H * .5, W * .8, H * .6); g.bezierCurveTo(W * .92, H * .78, W * .8, H * .93, W / 2, H - 6); }
      else { g.moveTo(W / 2, H - 4); g.bezierCurveTo(W * .02, H * .95, -W * .02, H * .45, W * .2, H * .2); g.bezierCurveTo(W * .3, H * .06, W * .44, 6, W / 2, H * .12); g.bezierCurveTo(W * .56, 6, W * .7, H * .06, W * .8, H * .2); g.bezierCurveTo(W * 1.02, H * .45, W * .98, H * .95, W / 2, H - 4); }
      g.closePath(); };
    shape(); g.clip(); const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, kind === 'fig' ? '#4f8a3a' : '#3f8a3e'); gr.addColorStop(1, kind === 'fig' ? '#2f5e26' : '#2a6a2e'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(205,235,160,.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 14); g.stroke(); g.lineWidth = 2.4; g.strokeStyle = 'rgba(190,225,150,.35)';
    for (let i = 1; i < 9; i++) { const y = H - i * H / 9.5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + s * W * .22, y - 20, W / 2 + s * W * .45, y - 50 - R() * 20); g.stroke(); } }
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 6; shape(); g.stroke();
    if (kind === 'mon') { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const y = H * (.2 + i * .1); g.lineWidth = 10 + R() * 6; g.beginPath(); g.moveTo(W / 2 + s * (W * .5), y + 10); g.quadraticCurveTo(W / 2 + s * W * .3, y - 4, W / 2 + s * W * .16, y - 6); g.stroke(); }
      for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(W / 2 + (i % 2 ? 1 : -1) * W * .09, H * (.32 + i * .14), 9, 15, 0, 0, 6.2832); g.fill(); } g.globalCompositeOperation = 'source-over'; }
    g.restore(); });
}
function plant(ctx, G, kind, x, z, { h = 1.6, seed = 3, pot = '#2f3033', potR = .2 } = {}) {
  const P = new THREE.Group(); P.position.set(x, TOP, z); G.add(P); const R = rng(seed);
  mesh(lathe([[0, 0], [potR * .78, 0], [potR * .85, .01], [potR, potR * 1.7], [potR * 1.04, potR * 1.75], [potR * .94, potR * 1.75], [potR * .92, potR * 1.62], [0, potR * 1.62]], 48), mat(pot, .82), P);
  mesh(new THREE.CircleGeometry(potR * .92, 32).rotateX(-Math.PI / 2).translate(0, potR * 1.6, 0), mat('#2e2219', 1), P, { cast: false });
  const pebbles = []; for (let i = 0; i < 18; i++) { const a = R() * 6.28, r = R() * potR * .8; pebbles.push(new THREE.SphereGeometry(.012 + R() * .01, 8, 6).scale(1, .6, 1).translate(Math.cos(a) * r, potR * 1.6 + .004, Math.sin(a) * r)); } merged(pebbles, mat('#c9c2b4', .85), P);
  const stem = mat(kind === 'fig' ? '#6e5c48' : '#4f6b33', .85), leaves = [], y0 = potR * 1.6, M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), T = new THREE.Vector3();
  if (kind === 'fig') {   // trunk with two branches, leaves in the upper part
    const trunk = curve3([[0, y0, 0], [.03, y0 + h * .35, .01], [-.02, y0 + h * .7, .03], [.02, y0 + h, 0]]), stems = [sweep(trunk, 30, t => [.028 - t * .016, .028 - t * .016], { radial: 10 })], br = [trunk];
    for (const [a, l] of [[.6, .45], [2.8, .4], [4.6, .38]]) { const p0 = trunk.getPointAt(.55 + R() * .2), c = curve3([[p0.x, p0.y, p0.z], [p0.x + Math.cos(a) * l * .5, p0.y + l * .5, p0.z + Math.sin(a) * l * .5], [p0.x + Math.cos(a) * l, p0.y + l * .75, p0.z + Math.sin(a) * l]]); br.push(c); stems.push(sweep(c, 16, t => [.014 - t * .008, .014 - t * .008], { radial: 8 })); }
    merged(stems, stem, P);
    for (let i = 0; i < 74; i++) { const c = br[i % br.length], t = .3 + R() * .7, p = c.getPointAt(Math.min(1, t)), a = R() * 6.28, sc = .75 + R() * .5;
      e.set(-(.5 + R() * .7), -a - Math.PI / 2, (R() - .5) * .5); q.setFromEuler(e); S.set(sc, sc, sc); T.set(p.x + Math.cos(a) * .02, p.y, p.z + Math.sin(a) * .02); leaves.push(M4.compose(T, q, S).clone()); }
  } else {                // monstera: long stalks from the soil, large split leaves
    const stems = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + R() * .5, l = h * (.55 + R() * .45), c = curve3([[0, y0, 0], [Math.cos(a) * .12, y0 + l * .55, Math.sin(a) * .12], [Math.cos(a) * l * .45, y0 + l * .9, Math.sin(a) * l * .45]]);
      stems.push(sweep(c, 16, () => [.009, .009], { radial: 8 })); const p = c.getPointAt(1), sc = .9 + R() * .5; e.set(-(1.0 + R() * .35), -a - Math.PI / 2, (R() - .5) * .3); q.setFromEuler(e); leaves.push(M4.compose(p.clone(), q, S.set(sc, sc, sc)).clone()); }
    merged(stems, stem, P); }
  const geo = kind === 'fig' ? leafGeo(.2, .3, .25, .25) : leafGeo(.42, .5, .12, .3), lm = new THREE.MeshStandardMaterial({ map: leafTex(kind, seed + 7), alphaTest: .5, side: THREE.DoubleSide, roughness: .55 });
  const im = new THREE.InstancedMesh(geo, lm, leaves.length), col = new THREE.Color(); leaves.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, col.setHSL(.27 + R() * .04, .35 + R() * .15, .55 + R() * .25)); });
  im.castShadow = true; im.receiveShadow = true; P.add(im); return P;
}

export function buildRoom(ctx, G, { since = '2004' } = {}) {
  const P = HP, R = rng(23), out = {};
  const walnut = wood('#3e3129', { rough: .46, seed: 6 }), walnutD = wood('#2c231d', { rough: .55, seed: 9 }), brass = metal('#b8945a', { rough: .38, metal: .9 }), blackM = mat('#17171a', .5), steel = metal('#3a3a3d', { rough: .4, metal: .7, brushed: true });
  // ── credenza under the south window (behind the chair): walnut, fluted doors, brass pulls, black plinth ─
  const K = new THREE.Group(); K.name = 'credenza'; K.position.set(13.55, TOP, 11.42); G.add(K); const KL = 2.6, KD = .46;
  mesh(rslab(KL - .08, .1, KD - .1, .01, .004), blackM, K);
  mesh(rslab(KL, .44, KD, .012, .004), walnutD, K).position.y = .1;
  mesh(rslab(KL + .04, .03, KD + .02, .014, .005), walnut, K).position.y = .54;
  { const ft = walnutTex4(); const dm = new THREE.MeshStandardMaterial({ map: ft, normalMap: flutedNormal(40, 3.5), normalScale: new THREE.Vector2(1, 1), roughness: .5 });
    for (let i = 0; i < 4; i++) { const x = -KL / 2 + .015 + (i + .5) * (KL - .03) / 4; const d = mesh(rslab((KL - .03) / 4 - .006, .41, .018, .004, .002), dm, K); d.position.set(x, .115, -KD / 2 - .006);
      const px = x + (i % 2 ? -1 : 1) * ((KL - .03) / 8 - .045); mesh(rslab(.012, .14, .016, .004, .002), brass, K).position.set(px, .3, -KD / 2 - .02); } }
  // decor on the credenza (y = .57): books, brass sphere, vase with dry branches, a row of books with a bookend, the plaque, awards, a small lamp
  const top = .57, books = [];
  const bookCols = ['#6e2a2c', '#2e4a63', '#c9b48e', '#3e5a3b', '#8d6a47', '#e3ddcf', '#2b2b30', '#a8462f', '#55606e', '#b89a5a'];
  [[.26, .036, .19], [.24, .03, .175], [.22, .04, .16]].reduce((y, [w, h, d], i) => { books.push([tg(rslab(w, h, d, .004, .0015), -1.12 + (i - 1) * .01, top + y, -.02, 0, .08 * (i - 1)), bookCols[i]]); return y + h; }, 0);
  for (const [g, c] of books) mesh(g, mat(c, .75), K);
  mesh(new THREE.SphereGeometry(.045, 32, 24).translate(-1.12, top + .106 + .045, -.02), brass, K);
  { const v = mesh(lathe([[0, 0], [.05, 0], [.062, .03], [.075, .12], [.07, .2], [.045, .27], [.04, .3], [.044, .31], [.038, .31], [.036, .3], [0, .3]], 40), mat('#e6e0d4', .7), K); v.position.set(-.72, top, .02);
    const br = []; for (let i = 0; i < 6; i++) { const a = i * 1.1, l = .35 + R() * .25; br.push(sweep(curve3([[-.72, top + .28, .02], [-.72 + Math.cos(a) * .06, top + .28 + l * .5, .02 + Math.sin(a) * .06], [-.72 + Math.cos(a) * .2, top + .28 + l, .02 + Math.sin(a) * .16]]), 14, t => [.004 - t * .003, .004 - t * .003], { radial: 6 }));
    }
    merged(br, mat('#7a5e45', .9), K); }
  { const row = []; let x = -.35; for (let i = 0; i < 11; i++) { const w = .025 + R() * .025, h = .2 + R() * .07; row.push([tg(rslab(w, h, .16 + R() * .03, .002, .001), x + w / 2, top, .02, 0, 0, i === 10 ? -.18 : 0), bookCols[(i * 3) % bookCols.length]]); x += w + .002; }
    for (const [g, c] of row) mesh(g, mat(c, .78), K); mesh(rslab(.012, .16, .12, .002, .001), blackM, K).position.set(x + .02, top, .02); mesh(rslab(.08, .006, .12, .002, .001), blackM, K).position.set(x - .01, top, .02); }
  { const PQ = new THREE.Group(); PQ.name = 'plaque'; PQ.position.set(.42, top, -.04); PQ.rotation.y = .42; K.add(PQ);   // facing the room, turned toward a camera behind the chair
    mesh(rslab(.2, .02, .09, .006, .003), walnutD, PQ); const bl = mesh(rslab(.19, .14, .03, .006, .003), walnut, PQ); bl.position.set(0, .018, .008); bl.rotation.x = .22;
    const pt = canvasTex(512, 360, (g, W, H) => { const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#d8b871'); gr.addColorStop(.5, '#b8924f'); gr.addColorStop(1, '#d1ae66'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#7a5a2a'; g.lineWidth = 6; g.strokeRect(16, 16, W - 32, H - 32); g.fillStyle = '#4a3416'; g.textAlign = 'center'; g.font = font(700, 54); g.fillText('S I N C E', W / 2, 130); g.font = font(900, 150); g.fillText(since, W / 2, 288);
      g.fillStyle = 'rgba(255,240,200,.35)'; g.font = font(900, 150); g.fillText(since, W / 2 - 2, 285); });
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(.16, .112), new THREE.MeshStandardMaterial({ map: pt, roughness: .38, metalness: .55 })); pm.position.set(0, .07, -.0157); pm.rotation.y = Math.PI; bl.add(pm); out.plaque = PQ; }
  { const aw = new THREE.Group(); aw.position.set(.78, top, -.02); K.add(aw); mesh(rslab(.09, .03, .09, .006, .002), blackM, aw);
    mesh(lathe([[0, 0], [.03, 0], [.03, .006], [.012, .012], [.009, .1], [.04, .14], [.05, .2], [.0, .2]], 32), metal('#c9a868', { rough: .3, metal: .95 }), aw).position.y = .03;
    const ob = mesh(new THREE.CylinderGeometry(.012, .045, .3, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: '#cfe6d4', roughness: .12, metalness: 0, envMapIntensity: 1.6 }), K); ob.position.set(.98, top + .15, .0);
    mesh(rslab(.1, .025, .1, .004, .002), blackM, K).position.set(.98, top, .0); }
  // small lamp on the credenza (its shade glows in the evening)
  { const lp = new THREE.Group(); lp.position.set(1.17, top, .03); K.add(lp); mesh(lathe([[0, 0], [.07, 0], [.072, .01], [.03, .03], [.012, .05], [.01, .3], [0, .3]], 32), brass, lp);
    const sm = new THREE.MeshStandardMaterial({ color: '#efe6d3', roughness: .85, emissive: '#ffd9a0', emissiveIntensity: 0, side: THREE.DoubleSide }); out.credLampM = sm;
    mesh(new THREE.CylinderGeometry(.1, .13, .17, 40, 1, true).translate(0, .33, 0), sm, lp); }
  // ── rug under the desk and the chair ─
  { const rt = canvasTex(1024, 768, (g, W, H) => { const R2 = rng(5); g.fillStyle = '#6f675d'; g.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${R2() < .5 ? '40,35,30' : '160,150,135'},${R2() * .08})`; g.fillRect(R2() * W, R2() * H, 3, 3); }
      g.strokeStyle = '#4a443d'; g.lineWidth = 22; g.strokeRect(30, 30, W - 60, H - 60); g.strokeStyle = '#a2978a'; g.lineWidth = 5; g.strokeRect(64, 64, W - 128, H - 128);
      g.strokeStyle = 'rgba(160,150,135,.5)'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(120 + i * 120, 90); g.bezierCurveTo(60 + i * 130, H * .4, 200 + i * 110, H * .6, 120 + i * 125, H - 90); g.stroke(); } });
    rt.repeat.set(1 / 3.4, 1 / 2.5); rt.offset.set(.5, .5); const rm = new THREE.MeshStandardMaterial({ map: rt, roughness: 1, normalMap: weaveNormal(60, 1.4), normalScale: new THREE.Vector2(.6, .6) });
    mesh(rslab(3.4, .009, 2.5, .03, .003), rm, G, { cast: false }).position.set(13.15, TOP + .003, 9.95); }
  // ── plants ─
  plant(ctx, G, 'fig', 15.45, 11.38, { h: 1.55, seed: 4, pot: '#2c2d30', potR: .19 });
  plant(ctx, G, 'mon', 8.85, 11.2, { h: 1.2, seed: 8, pot: '#d8d2c6', potR: .21 });
  plant(ctx, G, 'fig', 17.4, 11.42, { h: 1.35, seed: 11, pot: '#b8b2a6', potR: .17 });
  // ── sheer gathered curtains at the ends of the south window + track ─
  { const cm = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: .9, opacity: .72, side: THREE.DoubleSide, depthWrite: false }));
    for (const [x0, x1, ph] of [[8.18, 9.3, .3], [16.85, 17.95, 1.4]]) { const w = x1 - x0, H = CEIL - .06;
      const g = new THREE.PlaneGeometry(w, H, Math.round(w * 60), 8); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, Math.sin(x * 46 + ph) * .035 + Math.sin(x * 13 + ph * 2) * .015 + (y < -H / 2 + .1 ? .01 : 0)); } g.computeVertexNormals();
      const c = mesh(g, cm, G, { cast: false, recv: true }); c.position.set((x0 + x1) / 2, TOP + .01 + H / 2, 11.58); c.renderOrder = 3; }
    mesh(rslab(10, .025, .04, .01, .004), metal('#d9d6cf', { rough: .5, metal: .3 }), G).position.set(13, TOP + CEIL - .03, 11.58); }
  // ── seating by the east wall: sofa (facing west), side table, rug, arc floor lamp ─
  { const S = new THREE.Group(); S.position.copy(P.sofa); S.rotation.y = -Math.PI / 2; G.add(S); const fab = fabric('#8f8a82'), fab2 = fabric('#9d978e'), SW = 2.2, SD = .95;
    mesh(rslab(SW - .1, .16, SD - .1, .03, .01), mat('#2a2a2c', .6), S).position.y = .06;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(new THREE.CylinderGeometry(.018, .012, .07, 12).translate(x * (SW / 2 - .12), .035, z * (SD / 2 - .12)), metal('#1d1d1f', { rough: .4, metal: .6 }), S);
    mesh(pillow(SW, .2, SD, { e: .22 }), fab, S).position.set(0, .26, 0);
    for (const s of [-1, 1]) mesh(pillow(.2, .44, SD, { e: .3, top: .015 }), fab, S).position.set(s * (SW / 2 - .1), .5, 0);
    for (const s of [-1, 0, 1]) { mesh(pillow(.6, .15, .68, { e: .34, top: .022 }), fab2, S).position.set(s * .61, .43, .1); const b = mesh(pillow(.6, .46, .2, { e: .36, front: .02 }), fab2, S); b.position.set(s * .61, .7, -.31); b.rotation.x = -.16; }
    mesh(pillow(SW, .46, .16, { e: .25 }), fab, S).position.set(0, .66, -.4);
    [['#3f6b4a', -.68, .2], ['#b46a3c', .72, -.18], ['#e2dccd', .48, .1]].forEach(([c, x, r]) => { const t = mesh(pillow(.42, .4, .14, { e: .5, ey: .5, front: .02 }), fabric(c, { rep: 40 }), S); t.position.set(x, .7, -.17); t.rotation.set(-.22, r, r * .4); });
    { const pr = curve3([[-.7, .53, 0], [-.84, .6, 0], [-.94, .735, 0], [-1.04, .755, 0], [-1.12, .68, 0], [-1.145, .42, 0]]), pp = V3(0, 0, 0);
      const th = shellGrid(18, 24, (u, v, o) => { pr.getPointAt(v, pp); return o.set(pp.x + Math.sin(u * 21 + v * 3) * .006 * (1 - v * .5), pp.y + Math.sin(u * 17) * .004, -.24 + u * .56 + Math.sin(v * 9 + u * 4) * .012 * v); }, .012); mesh(th, fabric('#c9b79a', { rep: 50, ns: 1 }), S); } }
  { const tx = P.sofa.x - 1.25, tz = P.sofa.z; const T = new THREE.Group(); T.position.set(tx, TOP, tz); G.add(T);
    mesh(lathe([[0, .38], [.46, .38], [.47, .395], [.47, .42], [.455, .43], [0, .43]], 64), mat('#d9d0bf', .62), T); mesh(lathe([[0, 0], [.2, 0], [.21, .02], [.09, .06], [.08, .38], [0, .38]], 48), mat('#cfc6b4', .7), T);
    mesh(rslab(.32, .035, .24, .004, .0015), mat('#2f4a5e', .8), T).position.set(-.08, .43, .05); mesh(rslab(.28, .03, .22, .004, .0015), mat('#e3dccd', .8), T).position.set(-.06, .465, .06);
    mesh(lathe([[0, 0], [.04, 0], [.11, .04], [.13, .07], [.12, .07], [.1, .045], [0, .02]], 40), mat('#1f1f22', .5), T).position.set(.18, .43, -.12); }
  { const rt = canvasTex(512, 384, (g, W, H) => { g.fillStyle = '#8a7c6c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6a5e52'; g.lineWidth = 16; g.strokeRect(20, 20, W - 40, H - 40); g.strokeStyle = '#a99886'; g.lineWidth = 3; g.strokeRect(42, 42, W - 84, H - 84); const R2 = rng(9); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${R2() * .06})`; g.fillRect(R2() * W, R2() * H, 3, 3); } });
    rt.repeat.set(1 / 2.0, 1 / 2.8); rt.offset.set(.5, .5); mesh(rslab(2.0, .008, 2.8, .03, .003), new THREE.MeshStandardMaterial({ map: rt, roughness: 1, normalMap: weaveNormal(60, 1.4), normalScale: new THREE.Vector2(.6, .6) }), G, { cast: false }).position.set(P.sofa.x - .85, TOP + .003, P.sofa.z); }
  { const F = new THREE.Group(); F.position.set(17.35, TOP, 5.45); G.add(F); mesh(lathe([[0, 0], [.17, 0], [.18, .01], [.18, .04], [.16, .05], [0, .05]], 48), mat('#d8d2c6', .45), F);
    const arc = curve3([[0, .05, 0], [-.05, 1.2, .05], [-.35, 2.05, .25], [-.95, 2.15, .6], [-1.3, 1.95, .82]]); mesh(sweep(arc, 60, () => [.011, .011], { radial: 10 }), steel, F);
    const p = arc.getPointAt(1), sm = new THREE.MeshStandardMaterial({ color: '#2b2b2e', roughness: .5, metalness: .4, side: THREE.DoubleSide }); mesh(lathe([[.02, .2], [.06, .19], [.13, .12], [.17, .02], [.175, 0]], 40), sm, F).position.set(p.x, p.y - .2, p.z);
    const gm = new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: '#ffe2b4', emissiveIntensity: 0, roughness: .9 }); out.floorLampM = gm; mesh(new THREE.CircleGeometry(.15, 32).rotateX(Math.PI / 2), gm, F, { cast: false }).position.set(p.x, p.y - .17, p.z); }
  // ── low bookshelf under the east window (clear of the convector) ─
  { const SH = new THREE.Group(); SH.position.set(P.shelf.x - .4, TOP, 8.35); G.add(SH);
    mesh(rslab(.38, .03, 2.4, .01, .004), walnut, SH).position.y = .46; mesh(rslab(.36, .03, 2.36, .01, .004), walnutD, SH).position.y = .12;
    for (const z of [-1.15, 0, 1.15]) mesh(rslab(.36, .34, .03, .006, .003), walnutD, SH).position.set(0, .12, z);
    for (const z of [-1.1, 1.1]) for (const x of [-.15, .15]) mesh(new THREE.CylinderGeometry(.012, .012, .12, 10).translate(x, .06, z), blackM, SH);
    let z = -1.08; for (let i = 0; i < 22; i++) { const w = .025 + R() * .03, h = .22 + R() * .08; if (i === 9) { z += .25; continue; } mesh(rslab(.2, h, w, .002, .001), mat(bookCols[(i * 7) % bookCols.length], .78), SH).position.set(-.02, .15, z + w / 2); z += w + .003; }
    mesh(new THREE.SphereGeometry(.07, 24, 16).scale(1, .8, 1), mat('#cfc6b4', .6), SH).position.set(0, .55, -.6); mesh(lathe([[0, 0], [.05, 0], [.06, .1], [.03, .2], [0, .2]], 24), mat('#3f6b4a', .5), SH).position.set(0, .49, .5);
    mesh(rslab(.24, .03, .18, .004, .0015), mat('#6e2a2c', .75), SH).position.set(-.02, .49, .9); mesh(rslab(.22, .025, .16, .004, .0015), mat('#e3ddcf', .75), SH).position.set(-.02, .52, .9); }
  // ── framed print on the west wall (in front of the slats), glass board with sticky notes ─
  { const A = new THREE.Group(); A.position.set(OFFICE.x0 + .16, TOP + 1.55, 10.75); A.rotation.y = Math.PI / 2; G.add(A);
    mesh(rslab(1.12, 1.42, .04, .004, .002).translate(0, -.71, 0), mat('#1b1b1d', .55), A);
    const at = canvasTex(512, 640, (g, W, H) => { g.fillStyle = '#e9e2d3'; g.fillRect(0, 0, W, H); g.fillStyle = '#2f5a3e'; g.fillRect(40, 60, W * .55, H * .5); g.fillStyle = '#c98f3e'; g.beginPath(); g.arc(W * .66, H * .55, 120, 0, 6.2832); g.fill();
      g.fillStyle = '#1e2a33'; g.fillRect(W * .2, H * .68, W * .62, 26); g.fillStyle = '#b8452f'; g.fillRect(W * .7, 70, 40, 180); g.strokeStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 400; i++) { g.beginPath(); g.moveTo((i * 37) % W, (i * 53) % H); g.lineTo((i * 37) % W + 8, (i * 53) % H + 3); g.stroke(); } });
    const ap = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.34), new THREE.MeshStandardMaterial({ map: at, roughness: .9 })); ap.position.z = .0205; A.add(ap); }
  { const wb = new THREE.Group(); wb.position.set(OFFICE.x0 + .2, TOP + 1.0, 6.3); wb.rotation.y = Math.PI / 2; G.add(wb);
    const gm = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#eef3f4', roughness: .15, opacity: .5, depthWrite: false })); const b = mesh(rslab(1.4, .9, .012, .006, .002).translate(0, -.45, 0), gm, wb, { cast: false });
    for (const [x, y] of [[-.66, .41], [.66, .41], [-.66, -.41], [.66, -.41]]) mesh(new THREE.CylinderGeometry(.012, .012, .03, 16).rotateX(Math.PI / 2).translate(x, y, -.01), metal('#cfd2d6', { rough: .3 }), wb);
    const R2 = rng(5); for (let i = 0; i < 9; i++) { const n = mesh(rslab(.09, .09, .003, .003, .001).translate(0, -.045, 0), mat(['#f6e27a', '#9fd8a8', '#f2a6b4', '#a8d0f0'][i % 4], .85), wb); n.position.set(-.5 + (i % 4) * .17 + R2() * .04, .32 - Math.floor(i / 4) * .14, .01); n.rotation.z = (R2() - .5) * .2; } }
  // ── wall screen with the org chart on the west wall (in front of the slats, facing +X) ─
  const OG = new THREE.Group(); OG.name = 'orgChart'; OG.position.set(P.orgChart.x + .1, P.orgChart.y, P.orgChart.z); OG.rotation.y = Math.PI / 2; G.add(OG);
  mesh(rslab(1.6, .94, .035, .012, .004).translate(0, -.47, -.0175), mat('#141518', .45), OG); mesh(rslab(.3, .2, .02, .01, .004).translate(0, -.1, -.045), mat('#202124', .5), OG);
  const ot = canvasTex(2048, 1280, (g, w, h) => drawOrg(g, w, h, 0)); ot.anisotropy = 8; const oscr = new THREE.Mesh(new THREE.PlaneGeometry(1.54, .9625), ctx.screenMaterial(ot, { gain: 1 })); oscr.position.z = .0012; OG.add(oscr);
  return { ...out, credenza: K, orgChart: OG, orgTex: ot };
}
function walnutTex4() { const t = canvasTex(512, 512, (g, W, H) => { g.fillStyle = '#3b2a1f'; g.fillRect(0, 0, W, H); const R = rng(14); for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${R() < .6 ? '15,8,4' : '120,85,55'},${.05 + R() * .12})`; g.fillRect(R() * W, 0, 1 + R() * 3, H); } }, { repeat: true }); t.repeat.set(1.5, 1.5); return t; }
