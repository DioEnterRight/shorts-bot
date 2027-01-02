// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/sail_kit.js: small hand props of a sailmaker / rigger at a harbour: a curved sailmaker's needle and thread, a wooden crate with a spool of white thread and a coil of steel
// wire, a drawing board with a blue ship plan and a red stamp on posts (optionally on a raft), and a crane hook with its block and ropes. Each function returns a NEW group
// (not added to the scene); units metres, Y up.
//   needle(ctx, { len = .12 }) → { group, anchors: { eye, tip } }       curved steel needle; origin = middle of the grip, shank along +Y, the point curves toward +X, eye at the bottom
//   thread(ctx, { r = .0007, col }) → { mesh, set(a, b, slack = .2, t = 0) }   white thread as a curve from a to b (world, Vector3 or [x, y, z]) sagging by slack (share of the length)
//       with a slight sway in t; it adds its mesh to the scene itself (call set every frame)
//   crate(ctx) → { group, anchors: { spool, coil } }                   crate .9 x .7 x .9 m with a spool of white thread and a coil of steel wire; origin = floor under its centre
//   board(ctx, { w = 9, h = 6, raft = true, post = 5 }) → { group, set({ stamp 0-1 }), anchors: { center, stamp }, size }
//       drawing board with a blue plan of a battleship (side view and plan, lines only, NO lettering) on two posts, optionally on a raft; origin = top of the raft deck (on water put it
//       at y ≈ 0.6), the face looks toward +Z, the board centre is post + h / 2 above the origin. stamp: 0 = none, 0-0.35 = the stamp lands (shrinks from 1.7x), then stays;
//       the stamp is a ring around a disc, no text
//   hook(ctx, { len = 30 }) → { group, set({ len, swing }), anchors: { seat, block } }   crane hook with a block and two ropes going up len metres; origin = the seat of the hook
// Materials: kit/mat.js steel, iron, paint, timber, wood; the plan and the stamp are canvas textures drawn in code.
// demo(ctx): studio (world/studio.js): t = 0-3 sheet of the set-up (crate, hanging hook, needle with thread, a small 2.4 x 1.6 m board with the stamp behind),
//   4 needle and thread close up, 5 the board close up, 6 crate and hook close up.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { G } = M, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const sh = (o, cast = true) => { o.traverse(m => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = true; } }); return o; };
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
// tube with a variable radius along a curve (needle, hook): pts = [[x, y, z]...], rad(s) = radius at s 0-1
function sweep(pts, rad, seg = 64, rs = 12) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), fr = c.computeFrenetFrames(seg, false), pos = [], idx = [];
  for (let i = 0; i <= seg; i++) { const s = i / seg, p = c.getPointAt(s), r = rad(s), N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= rs; j++) { const a = j / rs * PI * 2; pos.push(p.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r, p.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r, p.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }   // outward winding
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); return g;
}

// ── needle ───────────────────────────────────────────────────────────────────────────────────────────────────────
export function needle(ctx, { len = .12 } = {}) {
  const k = len / .12, group = new THREE.Group(); group.name = 'needle';
  const pts = []; for (let i = 0; i <= 14; i++) { const s = i / 14, y = -.05 + s * .085; pts.push([0, y, 0]); }
  for (let i = 1; i <= 10; i++) { const a = i / 10 * PI * .78, R = .018; pts.push([R - Math.cos(a) * R, .035 + Math.sin(a) * R * 1.15, 0]); }
  const g = sweep(pts.map(p => p.map(v => v * k)), s => k * (s < .06 ? .0026 + s * 8 * .0008 : s > .8 ? .0032 * Math.pow((1 - s) / .2, .8) + .0001 : .0032), 80, 12);
  const eye = new THREE.TorusGeometry(.0042 * k, .0016 * k, 8, 18); eye.scale(.6, 1.7, 1); eye.rotateY(PI / 2); eye.translate(0, -.052 * k, 0);
  group.add(mesh(G.merge([g, eye]), M.steel(.22), false));
  return { group, anchors: { eye: V(0, -.052 * k, 0), tip: V(.035 * k, .035 * k + .004 * k, 0) } };
}
// ── thread (adds itself to the scene; the geometry is rebuilt on every set) ─────────────────────────────────────────
export function thread(ctx, { r = .0007, col = '#f6f4ee' } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .8, metalness: 0 }), m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.castShadow = true; m.frustumCulled = false; ctx.scene.add(m);
  const A = V(0, 0, 0), B = V(0, 0, 0), P = V(0, 0, 0);
  return { mesh: m, set(a, b, slack = .2, t = 0) {
    A.copy(a.isVector3 ? a : V(...a)); B.copy(b.isVector3 ? b : V(...b)); const d = A.distanceTo(B), side = B.clone().sub(A).cross(V(0, 1, 0)).normalize(), pts = [];
    for (let i = 0; i <= 24; i++) { const s = i / 24, bell = 4 * s * (1 - s); P.copy(A).lerp(B, s); P.y -= bell * slack * d * .5; P.addScaledVector(side, Math.sin(t * 2.3 + s * PI) * bell * slack * d * .06); pts.push(P.clone()); }
    m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 5, false); } };
}

// ── crate with a spool and a coil of wire ──────────────────────────────────────────────────────────────────────────
export function crate(ctx) {
  const group = new THREE.Group(); group.name = 'crate';
  const W = .9, H = .7, D = .9, wd = M.wood({ col: '#a5804f', boards: 5, tile: .9, worn: .5, seed: 8 }), bt = M.timber('#7e5d3a');
  group.add(mesh(G.boxUV(G.rbox(W - .04, H - .04, D - .04, .01)).translate(0, H / 2, 0), wd));
  const bat = [];
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) bat.push(G.boxUV(G.rbox(.07, H, .07, .01)).translate(sx * (W / 2 - .03), H / 2, zParam * (D / 2 - .03)));
  for (const y of [.04, H - .04]) for (const zParam of [-1, 1]) bat.push(G.boxUV(G.rbox(W, .07, .06, .01)).translate(0, y, zParam * (D / 2 - .025)));
  for (const y of [.04, H - .04]) for (const sx of [-1, 1]) bat.push(G.boxUV(G.rbox(.06, .07, D, .01)).translate(sx * (W / 2 - .025), y, 0));
  for (const zParam of [-1, 1]) bat.push(G.boxUV(G.rbox(Math.hypot(W, H) - .1, .06, .05, .01)).rotateZ(Math.atan2(H - .1, W - .1)).translate(0, H / 2, zParam * (D / 2 - .02)));
  group.add(mesh(G.merge(bat), bt));
  const nails = []; for (const x of [-.4, .4]) for (const y of [.06, .64]) for (const z of [-1, 1]) nails.push(new THREE.CylinderGeometry(.007, .007, .01, 6).rotateX(PI / 2).translate(x, y, z * (D / 2 + .002)));
  group.add(mesh(G.merge(nails), M.iron(.6), false));
  // spool of white thread: wooden flanges, wound thread (fine turns through the normal map)
  const sp = new THREE.Group(); sp.position.set(-.12, H, .08); group.add(sp);
  const wt = M.bake(128, (u, v) => { const n = Math.sin(v * 128 * PI * 2) * .5 + .5; return [.97, .96, .92, n, .8]; }, { strength: 1.2, rep: [1, 1] });
  sp.add(mesh(new THREE.CylinderGeometry(.13, .13, .26, 40).translate(0, .16, 0), new THREE.MeshStandardMaterial({ map: wt.map, normalMap: wt.normalMap, roughness: .85 })));
  sp.add(mesh(G.merge([new THREE.CylinderGeometry(.17, .17, .025, 40).translate(0, .0125, 0), new THREE.CylinderGeometry(.17, .17, .025, 40).translate(0, .3, 0), new THREE.CylinderGeometry(.045, .045, .34, 16).translate(0, .16, 0)]), M.timber('#b48a58')));
  // the loose end of the thread hangs over the edge of the crate
  sp.add(mesh(G.tube([[.13, .2, 0], [.2, .14, .03], [.22, -.1, .06], [.24, -.5, .1]], .0018, 5), new THREE.MeshStandardMaterial({ color: '#f6f4ee', roughness: .8 }), false));
  // coil of steel wire leaning on the side of the crate
  const coil = new THREE.Group(); coil.position.set(W / 2 - .12, .26, D / 2 + .1); coil.rotation.set(-.3, .25, 0); group.add(coil);   // leaning on the front of the crate
  const loops = []; for (let i = 0; i < 9; i++) { const r = .24 + (i % 3) * .008, tz = (i - 4) * .011; loops.push(new THREE.TorusGeometry(r, .0065, 6, 64).rotateZ(i * .21).translate(0, (i % 2) * .006, tz)); }
  coil.add(mesh(G.merge(loops), M.steel(.28), false));
  return { group: sh(group), anchors: { spool: V(-.12, H + .3, .08), coil: coil.position.clone() } };
}

// ── drawing board with a plan and a stamp ─────────────────────────────────────────────────────────────────────────
// plan of a battleship: side view and plan in thin blue lines, dimension lines and an empty title block (no lettering)
function blueprintTex(ctx, W, H) {
  return ctx.util.canvasTex(2048, Math.round(2048 * H / W), (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, w * .1, w / 2, h / 2, w * .75); gr.addColorStop(0, '#f4f2e9'); gr.addColorStop(1, '#ddd7c4'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(60,100,170,.08)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    let s0 = 11; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,95,50,${.02 + rnd() * .04})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 10 + rnd() * 80, 0, 7); g.fill(); }
    const B = '#24508f'; g.strokeStyle = B; g.lineJoin = 'round'; g.lineCap = 'round';
    g.lineWidth = 6; g.strokeRect(40, 40, w - 80, h - 80); g.lineWidth = 2; g.strokeRect(58, 58, w - 116, h - 116);
    // side view: hull, waterline, superstructure, turrets, funnel, masts
    const X = x => 160 + x * (w - 320), sy = h * .22, Y = y => sy + h * .2 - y * h * .26;
    const P = (pts, close = true) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); if (close) g.closePath(); g.stroke(); };
    g.lineWidth = 4; P([[0, .36], [.04, .34], [.5, .33], [.92, .36], [1, .46], [.985, .2], [.95, .04], [.06, .03], [.015, .1]]);
    g.lineWidth = 2; P([[.015, .12], [.98, .12]], false);
    for (let i = 0; i < 46; i++) { g.beginPath(); g.arc(X(.08 + i * .018), Y(.27), 3, 0, 7); g.stroke(); }
    P([[.33, .34], [.33, .48], [.37, .48], [.37, .58], [.42, .58], [.43, .7], [.46, .7], [.47, .58], [.55, .58], [.56, .5], [.62, .5], [.63, .4], [.66, .34]]);
    P([[.47, .58], [.48, .66], [.53, .66], [.535, .58]]); P([[.45, .7], [.45, .95]], false); P([[.6, .5], [.6, .83]], false); P([[.38, .58], [.38, .8]], false);
    for (const [x, y, d] of [[.79, .38, 1], [.71, .42, 1], [.27, .42, -1], [.19, .38, -1]]) { P([[x - .03, y], [x - .025, y + .055], [x + .025, y + .055], [x + .03, y]]); g.lineWidth = 3; P([[x + d * .02, y + .035], [x + d * .1, y + .045]], false); P([[x + d * .02, y + .025], [x + d * .1, y + .035]], false); g.lineWidth = 2; }
    // dimension lines
    g.lineWidth = 1.5; P([[0, .9], [1, .9]], false); P([[0, .86], [0, .94]], false); P([[1, .86], [1, .94]], false);
    // plan view: hull outline, centre line, turrets with barrels, superstructure
    const cy = h * .7, Xp = x => 160 + x * (w - 320), Zp = z => cy + z * h * .16;
    g.lineWidth = 4; g.beginPath(); g.moveTo(Xp(1), Zp(0)); g.bezierCurveTo(Xp(.88), Zp(-.75), Xp(.7), Zp(-1), Xp(.5), Zp(-1)); g.lineTo(Xp(.15), Zp(-.95)); g.bezierCurveTo(Xp(.04), Zp(-.85), Xp(0), Zp(-.45), Xp(0), Zp(0));
    g.bezierCurveTo(Xp(0), Zp(.45), Xp(.04), Zp(.85), Xp(.15), Zp(.95)); g.lineTo(Xp(.5), Zp(1)); g.bezierCurveTo(Xp(.7), Zp(1), Xp(.88), Zp(.75), Xp(1), Zp(0)); g.stroke();
    g.lineWidth = 1.5; g.setLineDash([18, 10]); g.beginPath(); g.moveTo(Xp(-.02), Zp(0)); g.lineTo(Xp(1.02), Zp(0)); g.stroke(); g.setLineDash([]);
    g.lineWidth = 2.5; for (const [x, d] of [[.79, 1], [.71, 1], [.27, -1], [.19, -1]]) { g.beginPath(); g.arc(Xp(x), Zp(0), h * .055, 0, 7); g.stroke(); for (const z of [-.12, .12]) { g.beginPath(); g.moveTo(Xp(x + d * .025), Zp(z)); g.lineTo(Xp(x + d * .11), Zp(z)); g.stroke(); } }
    g.strokeRect(Xp(.34), Zp(-.45), Xp(.64) - Xp(.34), Zp(.45) - Zp(-.45)); g.strokeRect(Xp(.4), Zp(-.3), Xp(.56) - Xp(.4), Zp(.3) - Zp(-.3)); g.beginPath(); g.ellipse(Xp(.5), Zp(0), w * .02, h * .03, 0, 0, 7); g.stroke();
    for (const s of [-1, 1]) for (const x of [.3, .36, .62, .68]) { g.beginPath(); g.arc(Xp(x), Zp(s * .62), h * .018, 0, 7); g.stroke(); }
    // title block without lettering (lines only)
    g.lineWidth = 2; const tx = w - 520, ty = h - 230; g.strokeRect(tx, ty, 440, 160); for (const yy of [40, 80, 120]) { g.beginPath(); g.moveTo(tx, ty + yy); g.lineTo(tx + 440, ty + yy); g.stroke(); } g.beginPath(); g.moveTo(tx + 150, ty); g.lineTo(tx + 150, ty + 160); g.stroke();
  }, { aniso: 16 });
}
// stamp: a ring around a disc with grunge spots (transparent background), no text
function stampTex(ctx) {
  return ctx.util.canvasTex(512, 512, (g, w) => { const c = w / 2; g.clearRect(0, 0, w, w); g.fillStyle = '#c4161c';
    g.beginPath(); g.arc(c, c, w * .48, 0, 7); g.arc(c, c, w * .38, 0, 7, true); g.fill('evenodd'); g.beginPath(); g.arc(c, c, w * .27, 0, 7); g.fill();
    g.beginPath(); g.arc(c, c, w * .335, 0, 7); g.arc(c, c, w * .315, 0, 7, true); g.fill('evenodd');
    g.globalCompositeOperation = 'destination-out'; let s0 = 5; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(0,0,0,${.3 + rnd() * .7})`; g.beginPath(); g.arc(rnd() * w, rnd() * w, 1 + rnd() * rnd() * 9, 0, 7); g.fill(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(rnd() * w, rnd() * w, 20 + rnd() * 60, 6 + rnd() * 14, rnd() * 3, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over'; });
}
export function board(ctx, { w = 9, h = 6, raft = true, post = 5 } = {}) {
  const group = new THREE.Group(); group.name = 'board';
  const cy = post + h / 2, frame = M.timber('#7a5a3c'), wd = M.wood({ col: '#8b6a4a', boards: 6, tile: 3, worn: .45, seed: 3 });
  // posts (reaching up behind the board to its top) and braces
  const pg = [], px = w / 2 - w * .1;
  for (const s of [-1, 1]) { pg.push(G.boxUV(G.rbox(.26, post + h * .92, .26, .02)).translate(s * px, (post + h * .92) / 2, -.2));
    pg.push(G.boxUV(G.rbox(.12, 1.9, .12, .015)).rotateX(.62).translate(s * px, .8, -.82)); }
  group.add(mesh(G.merge(pg), frame));
  // board: back plate, frame, paper with the plan, drawing pins
  group.add(mesh(G.boxUV(G.rbox(w, h, .08, .02)).translate(0, cy, -.04), wd));
  const fr = [G.rbox(w + .24, .16, .14, .03).translate(0, cy + h / 2 + .02, 0), G.rbox(w + .24, .16, .14, .03).translate(0, cy - h / 2 - .02, 0), G.rbox(.16, h + .2, .14, .03).translate(-w / 2 - .04, cy, 0), G.rbox(.16, h + .2, .14, .03).translate(w / 2 + .04, cy, 0)];
  group.add(mesh(G.merge(fr.map(g => G.boxUV(g))), frame));
  const pw = w * .9, ph = h * .86, paper = mesh(new THREE.PlaneGeometry(pw, ph).translate(0, cy, .012), (() => { const t = blueprintTex(ctx, pw, ph); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff4e0', emissiveIntensity: .1, roughness: .82, metalness: 0 }); })(), false); group.add(paper);
  const tk = []; for (const sx of [-1, 1]) for (const sy of [-1, 1]) tk.push(new THREE.CylinderGeometry(.045, .045, .02, 12).rotateX(PI / 2).translate(sx * (pw / 2 - .1), cy + sy * (ph / 2 - .1), .024));
  group.add(mesh(G.merge(tk), M.iron(.4), false));
  // stamp (scaled with the board width: radius 1.15 m on a 9 m board, centre (2.6, -1.4) from the board centre)
  const sR = 1.15 * w / 9, sp = V(2.6 * w / 9, cy - 1.4 * h / 6, .02);
  const smat = ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: stampTex(ctx), roughness: .7, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const stamp = mesh(new THREE.PlaneGeometry(sR * 2, sR * 2), smat, false); stamp.position.copy(sp); stamp.rotation.z = -.18; stamp.renderOrder = 3; group.add(stamp);
  // raft: plank deck on two floats
  if (raft) { const RW = w + 1.4, RD = 3.6; group.add(mesh(G.boxUV(G.rbox(RW, .22, RD, .03)).translate(0, -.11, -.4), M.wood({ col: '#7d5f42', boards: 9, tile: 2.5, worn: .55, seed: 6, rot: PI / 2 })));
    const fl = []; for (const z of [-1.6, .8]) fl.push(new THREE.CylinderGeometry(.42, .42, RW - .2, 20).rotateZ(PI / 2).translate(0, -.5, z));
    for (const x of [-RW / 2 + .3, 0, RW / 2 - .3]) fl.push(G.boxUV(G.rbox(.18, .14, RD, .02)).translate(x, -.29, -.4));
    group.add(mesh(G.merge(fl), M.timber('#5a4330'))); }
  const S = { stamp: 0 };
  function set(o = {}) { Object.assign(S, o); const k = S.stamp; stamp.visible = k > 0; if (stamp.visible) { const land = ease(k / .35), sc = 1 + .7 * (1 - land) - .04 * Math.sin(clamp((k - .35) / .25) * PI); stamp.scale.setScalar(sc); smat.opacity = clamp(k / .12); stamp.position.z = sp.z + (1 - land) * .4; } return api; }
  const api = { group: sh(group), set, anchors: { center: V(0, cy, .02), stamp: sp.clone() }, size: [w, h] }; stamp.castShadow = paper.castShadow = false;
  set({}); return api;
}

// ── crane hook with its block and ropes ─────────────────────────────────────────────────────────────────────────────
export function hook(ctx, { len = 30 } = {}) {
  const group = new THREE.Group(); group.name = 'hook';
  const iron = M.paint('#3a3d42', { rough: .55, coat: .2, coatRough: .3 }), worn = M.steel(.45), wire = M.matte('#2a2b2e', .55);
  // hook: shank up, the curve of the seat, point up; the seat = the origin
  const R = .16, pts = [[-R, .62], [-R, .36], [-R, .16]];
  for (let i = 1; i <= 12; i++) { const a = PI + i / 12 * PI; pts.push([Math.cos(a) * R, Math.sin(a) * R * 1.1 + .02]); }
  pts.push([R * 1.02, .16], [R * .95, .27]);
  const hg = sweep(pts.map(([x, y]) => [x, y, 0]), s => s < .2 ? .05 : s > .86 ? .05 * Math.pow((1 - s) / .14, .7) + .012 : .05 + .018 * Math.sin((s - .2) / .66 * PI), 72, 14);
  hg.translate(0, R * 1.1 - .02 - .068, 0);   // inside of the seat = origin
  const H = new THREE.Group(); group.add(H);
  H.add(mesh(hg, iron));
  H.add(mesh(G.merge([new THREE.CylinderGeometry(.075, .075, .12, 16).translate(-R, .74, 0), new THREE.CylinderGeometry(.095, .095, .05, 6).translate(-R, .82, 0)]), worn));
  // block: two side plates, sheave, pins, shackle to the hook
  const BY = 1.45, blk = new THREE.Group(); blk.position.set(-R, BY, 0); H.add(blk);
  blk.add(mesh(G.merge([G.rbox(.5, .7, .05, .02).translate(0, 0, .13), G.rbox(.5, .7, .05, .02).translate(0, 0, -.13), G.rbox(.42, .12, .3, .02).translate(0, -.38, 0)]), M.paint('#596068', { rough: .5, coat: .25, coatRough: .3 })));
  blk.add(mesh(G.merge([new THREE.CylinderGeometry(.21, .21, .2, 28).rotateX(PI / 2), new THREE.CylinderGeometry(.04, .04, .36, 10).rotateX(PI / 2)]), worn));
  blk.add(mesh(G.merge([new THREE.TorusGeometry(.12, .025, 8, 20, PI).rotateZ(PI).translate(0, -.48, 0), new THREE.CylinderGeometry(.025, .025, .3, 8).translate(0, -.6, 0)]), worn));
  // ropes: two falls from the block upward (length len)
  const ropes = mesh(G.merge([new THREE.CylinderGeometry(.022, .022, 1, 8).translate(0, .5, 0).translate(-.19, 0, 0), new THREE.CylinderGeometry(.022, .022, 1, 8).translate(0, .5, 0).translate(.19, 0, 0)]), wire); ropes.position.set(0, .05, 0); blk.add(ropes);
  const S = { len, swing: 0 };
  function set(o = {}) { Object.assign(S, o); ropes.scale.y = Math.max(.01, S.len); H.rotation.z = S.swing * .05; return api; }
  const api = { group: sh(group), set, anchors: { seat: V(0, 0, 0), block: V(-R, BY, 0) } };
  set({}); return api;
}

// ── demo ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), g = new THREE.Group(); ctx.scene.add(g);
  const cr = crate(ctx); cr.group.position.set(-.9, 0, .6); cr.group.rotation.y = .4; g.add(cr.group);
  const hk = hook(ctx, { len: 4 }); hk.group.position.set(.9, .9, .3); g.add(hk.group);
  const nd = needle(ctx, { len: .12 }); nd.group.position.set(-.55, .82, 1.15); nd.group.rotation.set(0, .3, -.6); g.add(nd.group); g.updateMatrixWorld(true);
  const th = thread(ctx), eye = nd.group.localToWorld(nd.anchors.eye.clone());
  const bd = board(ctx, { w: 2.4, h: 1.6, post: 1.0, raft: false }); bd.group.position.set(.2, 0, -2.2); g.add(bd.group); bd.set({ stamp: 1 });
  const box = new THREE.Box3(V(-1.35, 0, -2.3), V(1.25, 2.65, 1.35));                                               // frame the props, not the ropes going up
  const np = nd.group.position, views = [
    { pos: [np.x - .05, np.y + .14, np.z + .42], look: [np.x, np.y - .02, np.z], fov: 30 },
    { pos: [.5, 1.9, -.2], look: [.2, 1.8, -2.2], fov: 45 },
    { pos: [0, 1.4, 3.4], look: [0, .8, .4], fov: 45 },
  ];
  const sc = await showcase(ctx, g, { state: 'studio', box, views, figure: false, strip: [], fit: .7 });
  return { ...sc, update(t) { sc.update(t); th.set(eye, V(-.5, .01, 1.6), .3, t); } };
}
