// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/figure_demo.js: demo sheet of the figure puppet (./figure.js) and its action library (./acting.js) in the studio (module query ?m=cast/figure_demo; t = frame index).
// Export: demo(ctx) → { dur, update(t) }. Each frame shows a row of poses of one action:
//   0 hero turnaround (5 views) + reach (hands above the hat) · 1 run: 6 phases of one cycle · 2 climb: 4 phases · 3 hopping onto a moving cab corner: 3 phases
//   4 loading a crate: 5 phases · 5 gestures: salute, tipHat, wave, point, armsUp, hips, pocket · 6 old driver at a window: leanOut, slipHang, yell · 7 walk: 4 phases
//   8 hero close-up (mittens: bar grip, V sign; boots: heel / toe) · 9 old driver close-up (gloves on the sill)
// Characters (hero, old) come from the costume definitions module (CAST / exOf), if present; otherwise the temporary definitions below are used. Everything is a pure function of t.
import * as THREE from 'three';
import * as R6 from './figure.js';
import * as A from './acting.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), Y = V3(0, 1, 0), FR = Math.PI / 2;
// temporary characters (used only if the costume module is missing): hero with a knitted hat and mittens, old man with a striped cap and gloves
const TEMP_HERO = { name: 'hero', base: '#a8262e', hairCol: '#3a2216', brow: '#3a2216', G: R6.G_HERO,
  hat: { e0: .45, h: .5, r0: .98, r1: .9, dome: .5, col: '#a8262e', colD: '#6e1a20', colL: '#d0505a', tilt: .1 },
  costume(B) { B.band(0, 1.06, '#a8262e'); for (let i = 0; i < 10; i++) B.vline(i / 10 * Math.PI * 2, 0, 1, .03, '#2a1418'); for (const v of [.2, .4, .6, .8]) B.hline(v, .03, '#2a1418'); B.band(.28, .34, '#4a2c1a'); },
  mitten: { col: '#b0262e', cuff: '#7e1720', knit: '#d4505a' }, boot: { col: '#7a4a2a', sole: '#2e1c12', lace: '#e8d2a8' } };
const TEMP_OLD = { name: 'old', base: '#8d9ab0', hairCol: '#e8e8ee', brow: '#d8d8e0', G: R6.G_OLD, bodyW: 1.4, top: .7,
  hat: { e0: .7, h: .45, r0: 1, r1: 1.15, dome: .7, col: '#7d8aa3', colD: '#4d5870', colL: '#b4bfd2', tilt: -.1 },
  costume(B) { B.band(0, 1.06, '#8d9ab0'); for (let i = 0; i < 24; i++) B.vline(i / 24 * Math.PI * 2, 0, 1, .012, '#e9edf4'); },
  glove: { col: '#9a5a2c', cuff: '#b8733a', flare: .55 }, boot: { col: '#1c1b22', sole: '#0e0d12' } };

export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 2.2, color: '#cdc4b8' });
  const C = await ctx.optional('cast/costumes'), HERO = C?.CAST?.hero || TEMP_HERO, OLD = C?.CAST?.old || TEMP_OLD, exOf = C?.exOf || ((d, n) => n);
  const H = Array.from({ length: 7 }, () => R6.make(ctx, HERO)), O = Array.from({ length: 3 }, () => R6.make(ctx, OLD)), G = H[0].G, GO = O[0].G;
  const E = (d, n) => R6.expr(exOf(d, n, R6.EX));
  // ── props ──
  const M = (c, r = .6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), iron = M('#3b3a40', .5, .6), brass = M('#c9a043', .35, .9), wood = M('#9a6a3e', .8), black = M('#2d4a3c', .55, .3), red = M('#7a1f26', .6);
  const mesh = (g, m, p) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (p) o.position.set(...p); ctx.scene.add(o); return o; };
  const props = []; const keep = o => { props.push(o); o.visible = false; return o; };
  // ladder: two rails + rungs every .3 m; nrm = direction from the ladder towards the climber
  const ladder = (x, z, nrm, n = 12) => { const g = new THREE.Group(), lat = V3().crossVectors(Y, nrm.clone().negate()).normalize(), rungs = [];
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.035, .3 * n + .9, .05), iron); r.position.copy(lat.clone().multiplyScalar(s * .22)).setY((.3 * n + .9) / 2); r.lookAt(r.position.clone().add(nrm)); r.castShadow = true; g.add(r); }
    for (let i = 0; i < n; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .44, 10), iron); r.position.set(0, .3 + .3 * i, 0); r.quaternion.setFromUnitVectors(Y, lat); r.castShadow = true; g.add(r); rungs.push(V3(x, .3 + .3 * i, z)); }
    g.position.set(x, 0, z); ctx.scene.add(g); return { g: keep(g), lad: { rungs, normal: nrm.clone(), foot: V3(x, 0, z), top: V3(x, .3 * n + .3, z).addScaledVector(nrm, -.6) } }; };
  // cab corner with a handrail and step (moves along +X); cab front = +X, side facing the camera = +Z
  const cab = () => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.62, 1.7, .9), black); b.position.set(.31, 1.15, 0); b.castShadow = b.receiveShadow = true; g.add(b);
    const st = new THREE.Mesh(new THREE.BoxGeometry(.32, .04, .22), iron); st.position.set(.18, .43, .52); st.castShadow = true; g.add(st);
    for (const sx of [.04, .32]) { const h = new THREE.Mesh(new THREE.BoxGeometry(.03, .3, .03), iron); h.position.set(sx, .58, .52); g.add(h); }
    const gi = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .7, 10), brass); gi.position.set(.07, 1.3, .5); gi.castShadow = true; g.add(gi);
    for (const y of [.95, 1.65]) { const k = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, .06), brass); k.position.set(.07, y, .47); g.add(k); }
    ctx.scene.add(g); return keep(g); };
  const crate = (s) => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), wood); b.position.y = s[1] / 2; b.castShadow = b.receiveShadow = true; g.add(b);
    for (const sx of [-1, 1]) for (const zParam of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(.03, s[1] + .004, .03), M('#6a4426', .8)); e.position.set(sx * (s[0] / 2 - .01), s[1] / 2, zParam * (s[2] / 2 - .01)); g.add(e); }
    ctx.scene.add(g); return keep(g); };
  const deck = () => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(.8, .9, .9), M('#5d6878', .6, .3)); b.position.y = .45; b.castShadow = b.receiveShadow = true; g.add(b); const t = new THREE.Mesh(new THREE.BoxGeometry(.86, .04, .96), M('#b07a48', .7)); t.position.y = .9; t.castShadow = true; g.add(t); ctx.scene.add(g); return keep(g); };
  // cab wall with a window (outer side = +Z): sill at y 1.2, opening .75 × .7
  const wall = () => { const g = new THREE.Group(), add = (w, h, x, y) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .08), red); b.position.set(x, y, 0); b.castShadow = b.receiveShadow = true; g.add(b); };
    add(1.5, 1.2, 0, .6); add(1.5, .3, 0, 2.05); add(.375, .7, -.5625, 1.55); add(.375, .7, .5625, 1.55);
    const s = new THREE.Mesh(new THREE.BoxGeometry(.85, .05, .16), M('#2a2a30', .5, .4)); s.position.set(0, 1.2, .02); s.castShadow = true; g.add(s); ctx.scene.add(g); return keep(g); };
  const bar = keep(mesh(new THREE.CylinderGeometry(.018, .018, 1.2, 12), iron)); bar.quaternion.setFromUnitVectors(Y, V3(1, 0, 0));

  // ── frames ──
  const rowCam = (x0, x1, y0, y1, o = {}) => { const fov = o.fov ?? 16, t = Math.tan(fov * Math.PI / 360), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, D = Math.max((x1 - x0) / 2 / (t * 1080 / 1920), (y1 - y0) / 2 / t) * (o.k ?? 1.04);
    return [[cx + (o.dx || 0), cy + (o.up ?? .25) * D * .05 + .2, D], [cx, cy, 0], fov]; };
  const F = [];
  const xs = (n, sp) => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * sp);
  { // 0 turnaround + reach
    const x = xs(6, 1.45), P = [];
    [FR, FR - Math.PI / 4, 0, -Math.PI / 4, -FR].forEach((yaw, i) => P.push([H[i], { ...R6.stand(G, [x[i], 0, 0], yaw, 1 + i), E: E(HERO, 'calm') }]));
    P.push([H[5], { ...A.over(R6.stand(G, [x[5], 0, 0], FR - .25, 2), A.armsUp(.5)), E: E(HERO, 'laugh') }]);
    F.push({ cam: rowCam(x[0] - .7, x[5] + .7, -.05, 2.4), P, label: 'turn + reach' }); }
  { // 1 run: 6 phases of one cycle (the left foot lands at phase 0)
    const x = xs(6, 1.3), P = x.map((xi, i) => { const s = 3.4 + i * 1.7 / 6, path = q => [xi - s + q, 0, -.2 * 0]; return [H[i], { ...A.run(G, path, s), E: E(HERO, 'calm') }]; });
    F.push({ cam: rowCam(x[0] - .8, x[5] + .8, -.05, 2.2), P, label: 'run' }); }
  { // 2 climb: 4 phases of the climb cycle, ladder turned slightly towards the camera
    const x = xs(4, 1.9), n = V3(-Math.cos(.25), 0, Math.sin(.25)), L = x.map(xi => ladder(xi + .35, 0, n, 12)), P = [], pr = [];
    x.forEach((xi, i) => { P.push([H[i], { ...A.climb(G, L[i].lad, 1.2 + i * .15), E: E(HERO, 'calm') }]); pr.push(L[i].g); });
    F.push({ cam: rowCam(x[0] - .9, x[3] + 1.1, .4, 4.3), P, props: pr, label: 'climb' }); }
  { // 3 hop onto a moving cab corner: run + reach, grab + swing, ride + wave
    const us = [.38, .55, .84], x = xs(3, 2.5), P = [], pr = [], v = 3.2, Dur = 1.3;
    const ry = -.6, Dv = V3(Math.cos(ry), 0, -Math.sin(ry)), Sd = V3(Math.sin(ry), 0, Math.cos(ry)), loc = (o, x, y, z) => o.clone().addScaledVector(Dv, x).addScaledVector(Sd, z).setY(y);   // cab corner in the train's frame (x forward, z towards the hero)
    us.forEach((u, i) => { const c = cab(), o0 = V3(x[i] - .3, 0, -.4).addScaledVector(Dv, -v * Dur * u), at = q => o0.clone().addScaledVector(Dv, v * Dur * q), step = q => loc(at(q), .18, .45, .52), grab = q => loc(at(q), .07, 1.25, .5);
      c.position.copy(at(u)); c.rotation.y = ry; pr.push(c); P.push([H[i], { ...A.hopOn(G, grab, step, u, { side: Sd, ground: 0, free: 'wave', t: u * Dur }), E: E(HERO, i === 2 ? 'smug' : 'calm') }]); });
    F.push({ cam: rowCam(x[0] - 1.3, x[2] + 1.3, -.05, 2.4), P, props: pr, label: 'hopOn' }); }
  { // 4 loading: squat, lift, carry, turn, throw (scene turned ~25° towards the camera)
    const us = [.14, .32, .52, .64, .8], x = xs(5, 1.95), P = [], pr = [], dir = V3(Math.cos(.42), 0, Math.sin(.42)), zParam = [.5, .38, .4];
    us.forEach((u, i) => { const cp = V3(x[i] - .45, 0, -.15), dp = cp.clone().addScaledVector(dir, 1.05).setY(.92), S = A.load(G, { p: cp, size: zParam }, { p: dp }, u);
      const cr = crate(zParam); cr.position.copy(S.crate.p); cr.rotation.y = -S.crate.yaw; pr.push(cr); const d = deck(); d.position.copy(dp).setY(0); d.rotation.y = -Math.atan2(dir.z, dir.x); pr.push(d);
      P.push([H[i], { ...S, E: E(HERO, u < .45 ? 'calm' : 'smug') }]); });
    F.push({ cam: rowCam(x[0] - 1.2, x[4] + 1.1, -.05, 2.3), P, props: pr, label: 'load' }); }
  { // 5 gestures
    const x = xs(7, 1.18), st = (i, yaw = FR - .25) => R6.stand(G, [x[i], 0, 0], yaw, i + 1), P = [];
    P.push([H[0], { ...A.over(st(0), A.salute(.42)), E: E(HERO, 'smug') }]);
    P.push([H[1], { ...A.over(st(1), A.tipHat(.5)), E: E(HERO, 'deadpan') }]);
    P.push([H[2], { ...A.over(st(2), A.wave(.11)), E: E(HERO, 'smile') }]);
    P.push([H[3], { ...A.over(st(3, FR - .5), A.point(V3(x[3] + 3, 1.6, .6))), E: E(HERO, 'deadpan') }]);
    P.push([H[4], { ...A.over(st(4, FR), A.armsUp(.5)), E: E(HERO, 'laugh') }]);
    P.push([H[5], { ...A.over(st(5, FR), A.hips()), E: E(HERO, 'smug') }]);
    P.push([H[6], { ...A.over(st(6, FR + .3), A.pocket()), E: E(HERO, 'calm') }]);
    F.push({ cam: rowCam(x[0] - .6, x[6] + .6, -.05, 2.35), P, label: 'gestures' }); }
  { // 6 old driver at the window
    const x = xs(3, 2.1), P = [], pr = [];
    x.forEach((xi, i) => { const w = wall(); w.position.set(xi, 0, 0); pr.push(w); const win = { sill: V3(xi, 1.225, .06), out: V3(0, 0, 1), floor: .1 };
      const S = i === 0 ? A.leanOut(GO, win, 1) : i === 1 ? A.slipHang(GO, win, .78, { t: .35 }) : A.over(A.leanOut(GO, win, .85), A.yell(.2));
      P.push([O[i], { ...S, E: S.E || E(OLD, i === 0 ? 'surprise' : 'scared') }]); });
    F.push({ cam: rowCam(x[0] - 1, x[2] + 1, .2, 2.6, { dx: .0 }), P, props: pr, label: 'old: leanOut, slipHang, yell' }); }
  { // 7 walk (arms with bent elbows)
    const x = xs(4, 1.3), P = x.map((xi, i) => { const s = 1.6 + i * .2, path = q => [xi - s + q, 0, 0]; return [H[i], { ...R6.walk(G, path, s, { stride: .9 }), E: E(HERO, 'calm') }]; });
    F.push({ cam: rowCam(x[0] - .8, x[3] + .8, -.05, 2.2), P, label: 'walk' }); }
  { // 8 hero close-up: left hand grips the bar, right hand makes a V; stride: heel / toe
    const S = R6.stand(G, [0, 0, 0], FR - .35, 1), Fw = V3(Math.cos(FR - .35), 0, Math.sin(FR - .35)), Lw = V3().crossVectors(Y, Fw);
    S.feet = { L: { p: V3(0, 0, 0).addScaledVector(Fw, .26).addScaledVector(Lw, .1), pitch: -.3, yaw: FR - .35 }, R: { p: V3(0, 0, 0).addScaledVector(Fw, -.22).addScaledVector(Lw, -.1), pitch: .55, yaw: FR - .35 } };
    const bp = V3(-.15, 1.2, .35); S.hands = { L: { bar: { a: bp.clone().addScaledVector(V3(1, 0, 0), -.6), b: bp.clone().addScaledVector(V3(1, 0, 0), .6) }, p: bp.clone().add(V3(.25, 0, 0)), kind: 'grip' }, R: { head: [.7, 1.25, .9], kind: 'two', palmB: [1, 0, 0], dirB: [0, .2, 1] } };
    F.push({ cam: [[.35, 1.05, 5.4], [0, .97, 0], 30], P: [[H[0], { ...S, E: E(HERO, 'smug') }]], props: [bar], bar: bp, label: 'hero close' }); }
  { // 9 old driver close-up
    const w = wall(), win = { sill: V3(0, 1.225, .06), out: V3(0, 0, 1), floor: .1 };
    F.push({ cam: [[.6, 1.7, 4.2], [0, 1.4, 0], 30], P: [[O[0], { ...A.over(A.leanOut(GO, win, .9), A.yell(.05, { k: 0 })), E: E(OLD, 'yell') }]], props: [w], label: 'old close' }); }

  const all = [...H, ...O]; let cur = -1;
  return { dur: F.length, update(t) {
    const i = Math.max(0, Math.min(F.length - 1, Math.floor(t + 1e-6))), f = F[i];
    if (i !== cur) { cur = i; for (const o of props) o.visible = false; for (const o of f.props || []) o.visible = true; if (f.bar) bar.position.copy(f.bar); }
    ctx.setCam(...f.cam); ctx.setFocus(8, { max: 0 });
    const on = new Map(f.P); for (const p of all) p.draw(on.get(p) || { on: false }, { t });
  } };
}
