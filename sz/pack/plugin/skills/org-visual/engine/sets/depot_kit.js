// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/depot_kit.js: buildings and props of the depot set (a small 1905 mountain station): engine shed, water tower, sand house, loading platform, freight office,
// coal bunker, lamp post, lantern, sacks, barrel, hand cart. Clean 3D with real dimensions (metres), plank and beam construction with bevelled edges, materials from kit/mat.js.
// Everything is deterministic (seed). Placement in the world: sets/depot_demo.js (the buildings stand square to the track and face it).
// Every function returns a THREE.Group with its origin on the ground under the centre of the footprint, +Y up, the front facing +Z. All meshes cast and receive shadows.
// API (all take ctx first; options are optional):
//   shed(ctx, { W, D, eave, ridge, open, seed, floor })   engine shed 13 × 16 m, eave 5.2 m, ridge 8.5 m, two arched entrances at x = ±0.235 W; children 'door0L' 'door0R' 'door1L' 'door1R',
//                              'floor'; userData.setDoors(angleOuter, angleInner = angleOuter); open = door angle (rad) or [outer, inner]; floor: false = no floor (track runs inside)
//   waterTower(ctx, { spout }) water tower ≈ 10 m; child 'spout' (the arm), 'chain'; userData.setSpout(angle above horizontal in rad)
//   sandHouse(ctx)             sand house 3.2 × 3.6 m + an open bin of sand ('sandBin', 'sand') + a stack of sacks ('sacks')
//   platform(ctx, { sacks })   loading platform 4.2 × 3 m, 1 m high, steps on +X; sacks in the group 'sacks'
//   office(ctx)                freight office 5.5 × 4 m with a porch; mesh 'chalkboard' (2.2 × 1.3 m, UV 0–1), group 'door'
//   coalBunker(ctx)            coal bunker 3.6 × 2.8 m on posts with a chute; 'coal' (InstancedMesh)
//   lampPost(ctx)              post with a bracket arm and a lantern ('lantern' → 'lens' glows)
//   lantern(ctx) sack(ctx, { pose }) sackPile(ctx, { n, seed }) barrel(ctx) handCart(ctx)
// demo: ?m=sets/depot_kit, t = 0 everything, 1 engine shed, 2 water tower + sand house, 3 office + platform, 4 sacks, lantern, barrel.
// Units: metres, Y up, ground y = 0.
import * as M from '../kit/mat.js';
const { THREE, G, rng } = M;
const PI = Math.PI, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ── helper shapes ────────────────────────────────────────────────────────────────────────────────────────────────────────
const ext = (shape, depth, seg = 20) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: seg });
const swapUV = g => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i), u.getX(i)); return g; };
const mulUV = (g, su, sv) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, u.getY(i) * sv); return g; };
const gable = (hw, y0, eave, ridge) => { const s = new THREE.Shape(); s.moveTo(-hw, y0); s.lineTo(hw, y0); s.lineTo(hw, eave); s.lineTo(0, ridge); s.lineTo(-hw, eave); s.closePath(); return s; };
const shadows = g => { g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

// geometry collector: the parts are merged into one mesh per material
function kit(seed = 1) {
  const by = new Map(); let k = seed * 17;
  const off = () => { k++; return [(k * .377) % 1.2, (k * .719) % 2.4]; };
  const add = (mat, geo) => { if (!by.has(mat)) by.set(mat, []); by.get(mat).push(geo); return geo; };
  return { by, add, off,
    // bevelled box; ax = wood grain axis ('x' | 'y' | 'z'), the sizes sx, sy, zParam are always in world axes
    box(mat, sx, sy, zParam, x, y, z, ax = 'y', r = .012, swap = false) {
      let geo;
      if (ax === 'x') geo = G.boxUV(G.rbox(sy, sx, zParam, r, 1), { off: off() }).rotateZ(-PI / 2);
      else if (ax === 'z') geo = G.boxUV(G.rbox(sx, zParam, sy, r, 1), { off: off() }).rotateX(PI / 2);
      else geo = G.boxUV(G.rbox(sx, sy, zParam, r, 1), { swap, off: off() });
      return add(mat, geo.translate(x, y, z)); },
    // slanted beam from point a to point c: w = width in the plane, d = thickness along n
    strut(mat, a, c, w, d, n = [0, 0, 1], r = .012) {
      const A = V3(...a), C = V3(...c), dir = C.clone().sub(A), L = dir.length(); dir.normalize();
      const zz = V3(...n); zz.addScaledVector(dir, -zz.dot(dir)).normalize(); const xx = V3().crossVectors(dir, zz);
      const geo = G.boxUV(G.rbox(w, L, d, r, 1), { off: off() });
      geo.applyMatrix4(new THREE.Matrix4().makeBasis(xx, dir, zz).setPosition(A.add(C).multiplyScalar(.5))); return add(mat, geo); },
    take(other, m4) { for (const [mat, list] of other.by) for (const geo of list) add(mat, geo.clone().applyMatrix4(m4)); },
    into(group) { for (const [mat, list] of by) group.add(new THREE.Mesh(G.merge(list), mat)); by.clear(); return group; } };
}
// plank decking: the planks run along the axis `along`, with gaps between them
function deck(K, mat, x0, x1, z0, z1, yTop, th = .05, along = 'z', bw = .2, gap = .012) {
  const span = along === 'z' ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(span / (bw + gap))), w = (span - (n - 1) * gap) / n;
  for (let i = 0; i < n; i++) { const c = (along === 'z' ? x0 : z0) + w / 2 + i * (w + gap), j = ((i * 7919) % 5 - 2) * .008;
    if (along === 'z') K.box(mat, w, th, z1 - z0 + j, c, yTop - th / 2, (z0 + z1) / 2 + j / 2, 'z', .008);
    else K.box(mat, x1 - x0 + j, th, w, (x0 + x1) / 2 + j / 2, yTop - th / 2, c, 'x', .008); }
}
// gable roof: two planes from the ridge (height y) at angle a; Ls = length of one plane, Lz = length along the ridge; battens, ridge board, barge and fascia boards
function slopes(K, { y, z = 0, a, Ls, Lz, th = .09, roof, trim, bat = .6, fh = .2, seed = 1 }) {
  const T = kit(seed + 40);
  T.box(roof, Ls, th, Lz, Ls / 2, th / 2, 0, 'x', .01);
  if (bat) { const n = Math.floor((Lz - .16) / bat); for (let i = 0; i <= n; i++) T.box(roof, Ls - .02, .034, .06, Ls / 2, th + .017, -Lz / 2 + .08 + i * (Lz - .16) / n, 'x', .008); }
  T.box(roof, .25, .03, Lz + .04, .11, th + .05, 0, 'z', .008);
  if (trim) { T.box(trim, .05, fh, Lz + .02, Ls - .015, .03 - fh / 2, 0, 'z'); for (const s of [-1, 1]) T.box(trim, Ls, fh + .02, .05, Ls / 2, .035 - fh / 2, s * (Lz / 2 - .015), 'x'); }
  for (const s of [1, -1]) { const mt = new THREE.Matrix4().makeTranslation(0, y, z); if (s < 0) mt.multiply(new THREE.Matrix4().makeRotationY(PI)); mt.multiply(new THREE.Matrix4().makeRotationZ(-a)); K.take(T, mt); }
}
// stove pipe with a small cap
function stack(K, x, y, z, h, r = .07) {
  K.add(M.soot(), G.lathe([[r * 1.5, 0], [r * 1.5, .06], [r, .08], [r, h], [r * 2.1, h + r * .5], [r * 2.1, h + r * .75], [.001, h + r * 2]], 16).translate(x, y, z)); }

// ── materials (baked once) ───────────────────────────────────────────────────────────────────────────────────────────────
let _m = null;
const MT = () => _m || (_m = {
  red: M.wood({ col: '#7b6650', boards: 10, tile: 2.4, painted: .76, paintCol: '#9c3a2c', worn: .5, seed: 11 }),
  redDk: M.wood({ col: '#6b5644', boards: 2, tile: 1.2, painted: .86, paintCol: '#83301f', worn: .4, seed: 12, n: 512, gap: .004 }),
  cream: M.wood({ col: '#8a7a66', boards: 2, tile: 1.2, painted: .9, paintCol: '#e9e2d2', worn: .3, seed: 13, n: 512, gap: .004 }),
  roof: M.wood({ col: '#857c70', boards: 8, tile: 2.4, worn: .8, seed: 14 }),
  grey: M.wood({ col: '#9c9080', boards: 10, tile: 2.4, worn: .7, seed: 15 }),
  clap: M.wood({ col: '#a89a80', boards: 16, tile: 2.4, worn: .55, seed: 16, gap: .06 }),
  trim: M.wood({ col: '#bdb19b', boards: 2, tile: 1.2, worn: .4, seed: 17, n: 512, gap: .004 }),
  stave: M.wood({ col: '#a2845f', boards: 12, tile: 2.4, worn: .4, seed: 18 }),
  plank: M.timber('#a88d68', { tile: 1.2, worn: .35, seed: 21 }),
  beam: M.timber('#7a5f44'),
  beamLt: M.timber('#9a7d5a', { seed: 6 }),
  dark: M.matte('#15110e', .95), earth: M.matte('#1f1a16', .95) });
// burlap from the kit, toned to beige (the base in kit/mat.js comes out too yellow in the studio)
let _bur = null;
const burlap = () => { if (!_bur) { _bur = M.burlap().clone(); _bur.color.setRGB(1, 1, 1); } return _bur; };

// ── SACK ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const SACKP = [[0, 0], [.15, .002], [.205, .022], [.226, .09], [.232, .22], [.226, .36], [.208, .47], [.168, .545], [.105, .6], [.066, .628], [.056, .648], [.07, .672], [.098, .712], [.108, .738], [.092, .75], [.05, .742], [0, .735]];
const sackGeos = new Map();
function sackGeo(v) {
  if (!sackGeos.has(v)) { const g = G.lathe(SACKP, 32), p = g.attributes.position, s = v * 2.1 + .7;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), cr = M.sst(.34, .63, y), ruff = M.sst(.655, .7, y), body = 1 - M.sst(.5, .62, y);
      const fold = .62 * Math.sin(a * 7 + s) + .38 * Math.sin(a * 12 + s * 2.3) + .25 * Math.sin(a * 3 + s * 1.7), lean = .03 * M.sst(.15, .75, y);
      const k = 1 + cr * cr * .13 * fold + ruff * .16 * fold + body * (.04 * Math.sin(a * 2 + s) * Math.sin(y * 8 + s * 2) + .02 * Math.sin(a * 5 + y * 12 + s));
      p.setXYZ(i, x * k + lean * Math.cos(s), y + ruff * .012 * Math.sin(a * 5 + s) + body * .012 * Math.sin(a * 3 + s * 3) * M.sst(.1, .4, y), (z * k + lean * Math.sin(s) * .5) * .67); }
    g.computeVertexNormals(); const L = .03 * M.sst(.15, .75, .648);
    sackGeos.set(v, [g, new THREE.TorusGeometry(.062, .011, 6, 18).rotateX(PI / 2).scale(1, 1, .67).translate(L * Math.cos(s), .648, L * Math.sin(s) * .5 * .67)]); }
  return sackGeos.get(v); }
// one sack of sand ≈ .75 × .45 × .30 m; pose 'stand' (neck up) | 'lie' (flat, neck toward +Z); squash = compression in a stack
export function sack(ctx, o = {}) {
  const { pose = 'stand', seed = 1, squash = 1 } = o, g = new THREE.Group(), b = new THREE.Group(); g.name = 'sack';
  const [bg, tg] = sackGeo(seed % 4); b.add(new THREE.Mesh(bg, burlap()), new THREE.Mesh(tg, M.rope()));
  if (pose === 'lie') { b.rotation.x = PI / 2; b.scale.set(1, 1, .9 * squash); b.position.set(0, .135 * squash, -.375); }
  g.add(b); return shadows(g); }
// neat stack of lying sacks: layers of `cols` pieces
export function sackPile(ctx, o = {}) {
  const { n = 8, seed = 1, cols = n > 6 ? 3 : 2 } = o, R = rng(seed * 131 + 7), g = new THREE.Group(); g.name = 'sackPile';
  for (let i = 0, layer = 0; i < n; layer++) { const k = Math.min(cols, n - i), sh = (layer % 2 ? .03 : -.03);
    for (let j = 0; j < k; j++, i++) { const s = sack(ctx, { pose: 'lie', seed: i + seed, squash: .74 });
      s.position.set((j - (k - 1) / 2) * .47 + sh + (R() - .5) * .03, layer * .188, (R() - .5) * .05); s.rotation.y = (R() - .5) * .14 + ((i + layer) % 2 ? PI : 0); g.add(s); } }
  return g; }

// ── BARREL ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
let barrelGeo = null;
export function barrel(ctx, o = {}) {
  const g = new THREE.Group(), m = MT(); g.name = 'barrel';
  if (!barrelGeo) { const br = y => .235 + .065 * (1 - ((y - .45) / .45) ** 2);
    const body = mulUV(G.lathe([[0, 0], [.235, 0], [.262, .1], [.287, .25], [.3, .45], [.287, .65], [.262, .8], [.235, .9], [.218, .9], [.218, .865], [0, .865]], 28), 4.8, 3.4);
    const hoops = G.merge([[.03, .085], [.19, .24], [.66, .71], [.815, .87]].map(([a, b]) => G.lathe([[br(a) + .006, a], [br((a + b) / 2) + .008, (a + b) / 2], [br(b) + .006, b]], 28)));
    barrelGeo = [body, hoops]; }
  g.add(new THREE.Mesh(barrelGeo[0], m.stave), new THREE.Mesh(barrelGeo[1], M.rust())); return shadows(g); }

// ── LANTERN AND LAMP POST ────────────────────────────────────────────────────────────────────────────────────────────────
// oil lantern, .40 m tall (.51 m with the handle); 'lens' = flame with a glow (M.lampGlow), 'globe' = glass
export function lantern(ctx, o = {}) {
  const { lit = true } = o, g = new THREE.Group(), K = kit(9), br = M.brass(.3), ir = M.iron(); g.name = 'lantern';
  K.add(br, G.lathe([[0, 0], [.082, 0], [.09, .012], [.096, .05], [.085, .085], [.05, .1], [.046, .125], [.058, .13]], 24));
  K.add(br, G.lathe([[.05, .292], [.058, .3], [.064, .33], [.05, .352], [.03, .372], [.034, .39], [0, .396]], 24));
  for (const s of [-1, 1]) K.add(br, G.tube([[s * .084, .07, 0], [s * .108, .14, 0], [s * .108, .27, 0], [s * .064, .345, 0]], .008, 8));
  for (const y of [.175, .245]) K.add(ir, new THREE.TorusGeometry(.082, .0035, 6, 28).rotateX(PI / 2).translate(0, y, 0));
  K.add(ir, G.tube([[-.108, .27, 0], [-.11, .4, 0], [-.06, .49, 0], [0, .51, 0], [.06, .49, 0], [.11, .4, 0], [.108, .27, 0]], .0045, 6));
  K.into(g);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), M.lampGlow(.55)); lens.scale.set(.03, .05, .03); lens.position.y = .2; lens.name = 'lens'; lens.visible = lit;
  const globe = new THREE.Mesh(G.lathe([[.046, .128], [.07, .165], [.078, .21], [.068, .262], [.05, .294]], 24), M.glass(ctx)); globe.name = 'globe';
  g.add(lens, globe); return shadows(g); }
export function lampPost(ctx, o = {}) {
  const { h = 3.8, arm = .8, lit = true, scale = 1.4, seed = 6 } = o, m = MT(), K = kit(seed), g = new THREE.Group(); g.name = 'lampPost';
  K.box(m.beam, .15, h, .15, 0, h / 2, 0, 'y', .018); K.box(m.beam, .2, .04, .2, 0, h + .02, 0, 'x', .01); K.box(m.beam, .21, .5, .21, 0, .25, 0, 'y', .02);
  K.box(m.beam, arm + .12, .09, .09, arm / 2 - .02, h - .42, 0, 'x');
  K.add(M.iron(), G.tube([[.07, h - 1.05, 0], [.26, h - .7, 0], [arm - .14, h - .47, 0]], .013, 8));
  K.add(M.iron(), G.tube([[arm - .1, h - .46, 0], [arm - .1, h - .53, 0], [arm - .075, h - .56, 0], [arm - .1, h - .585, 0]], .006, 6));
  K.into(g);
  const L = lantern(ctx, { lit }); L.scale.setScalar(scale); L.position.set(arm - .1, h - .585 - .505 * scale, 0); g.add(L); return shadows(g); }

// ── ENGINE SHED ──────────────────────────────────────────────────────────────────────────────────────────────────────────
function jack(K, x, y, z) {
  K.add(M.soot(), G.lathe([[.33, 0], [.33, .36], [.24, .46], [.24, 1.9], [.265, 1.9], [.265, 1.97], [.2, 1.97]], 20).translate(x, y, z));
  K.add(M.soot(), G.lathe([[.001, 2.4], [.43, 2.15], [.43, 2.12], [.001, 2.12]], 20).translate(x, y, z));
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; K.box(M.iron(), .025, .2, .025, x + Math.cos(a) * .23, y + 2.05, z + Math.sin(a) * .23, 'y', .004); } }
export function shed(ctx, o = {}) {
  const { W = 13, D = 16, eave = 5.2, ridge = 8.5, open = [1.95, 1.62], seed = 1, floor = true } = o, oa = Array.isArray(open) ? open : [open, open], m = MT(), K = kit(seed), g = new THREE.Group(); g.name = 'shed';
  const hw = W / 2, hd = D / 2, t = .14, rise = ridge - eave, a = Math.atan2(rise, hw), tan = rise / hw, th = .09, gl = M.glass(ctx);
  const dcx = [-W * .235, W * .235], dhw = W * .188, ys = eave * .62, dr = eave * .33;
  // walls: front with two arched entrances, rear gable, side walls
  const fs = new THREE.Shape(); fs.moveTo(-hw, 0);
  for (const cx of dcx) { fs.lineTo(cx - dhw, 0); fs.lineTo(cx - dhw, ys); fs.absellipse(cx, ys, dhw, dr, PI, 0, true); fs.lineTo(cx + dhw, 0); }
  fs.lineTo(hw, 0); fs.lineTo(hw, eave); fs.lineTo(0, ridge); fs.lineTo(-hw, eave); fs.closePath();
  K.add(m.red, ext(fs, t).translate(0, 0, hd - t)); K.add(m.red, ext(gable(hw, 0, eave, ridge), t).translate(0, 0, -hd));
  for (const s of [-1, 1]) K.box(m.red, t, eave, D - 2 * t, s * (hw - t / 2), eave / 2, 0, 'y', .004);
  // cream trim around the entrances (also on the reveals), corner boards
  for (const cx of dcx) { const e = .3, i = .035, s = new THREE.Shape();
    s.moveTo(cx - dhw - e, 0); s.lineTo(cx - dhw - e, ys); s.absellipse(cx, ys, dhw + e, dr + e, PI, 0, true); s.lineTo(cx + dhw + e, 0);
    s.lineTo(cx + dhw - i, 0); s.lineTo(cx + dhw - i, ys); s.absellipse(cx, ys, dhw - i, dr - i, 0, PI, false); s.lineTo(cx - dhw + i, 0); s.closePath();
    K.add(m.cream, ext(s, t + .07).translate(0, 0, hd - t - .01)); }
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) { K.box(m.cream, .26, eave, .05, sx * (hw - .13), eave / 2, zParam * (hd + .025)); K.box(m.cream, .05, eave, .26, sx * (hw + .025), eave / 2, zParam * (hd - .13)); }
  // doors: four leaves on hinges, frame and Z-brace on both faces
  const top = u => ys + (dr - .05) * Math.sqrt(Math.max(0, 1 - (u / dhw) ** 2)), lw = dhw - .062, doors = [];
  dcx.forEach((cx, di) => { for (const s of [-1, 1]) { const L = kit(seed + 3 + di * 2 + s), uh = s * (dhw - .05), uc = s * .012, sh = new THREE.Shape(), d = -s, yH = top(uh) - .02, yC = top(s * .2) - .03, ym = ys * .52;
      sh.moveTo(0, .06); sh.lineTo(uc - uh, .06); for (let i = 0; i <= 14; i++) { const u = uc + (uh - uc) * i / 14; sh.lineTo(u - uh, top(u)); } sh.closePath();
      L.add(m.red, ext(sh, .06));
      for (const z of [-.014, .074]) {
        L.box(m.redDk, .17, yH - .06, .028, d * .085, (yH + .06) / 2, z); L.box(m.redDk, .17, yC - .06, .028, d * (lw - .085), (yC + .06) / 2, z);
        for (const y of [.145, ym, ys - .1]) L.box(m.redDk, lw - .34, .17, .028, d * lw / 2, y, z, 'x');
        L.strut(m.redDk, [d * .17, .23, z], [d * (lw - .17), ym - .085, z], .15, .028); L.strut(m.redDk, [d * .17, ym + .085, z], [d * (lw - .17), ys - .185, z], .15, .028); }
      for (const y of [.5, ym, ys - .1]) L.box(M.iron(), .7, .07, .012, d * .35, y, .094, 'y', .004);
      const leaf = L.into(new THREE.Group()); leaf.name = 'door' + di + (s < 0 ? 'L' : 'R'); leaf.position.set(cx + uh, 0, hd + .1); leaf.userData.sign = s; leaf.userData.outer = s === (di ? 1 : -1); leaf.rotation.y = s * oa[leaf.userData.outer ? 0 : 1]; doors.push(leaf); g.add(leaf); } });
  // dark interior: lining of the walls and the roof, central posts with cross beams, floor
  for (const s of [-1, 1]) { K.add(m.dark, new THREE.PlaneGeometry(D - 2 * t, eave).rotateY(-s * PI / 2).translate(s * (hw - t - .012), eave / 2, 0));
    K.add(m.dark, new THREE.PlaneGeometry(Math.hypot(hw, rise), D - 2 * t).rotateX(PI / 2).rotateZ(-s * a).translate(s * hw / 2, eave + rise / 2 - .05, 0)); }
  K.add(m.dark, new THREE.ShapeGeometry(gable(hw - t, 0, eave, ridge - t * tan)).translate(0, 0, -hd + t + .012));
  for (const z of [-D * .3, 0, D * .3]) { K.box(m.beam, .3, ridge - .2, .3, 0, (ridge - .2) / 2, z); K.box(m.beam, W - 2 * t - .1, .3, .24, 0, eave - .2, z, 'x'); }
  // roof, ventilator monitor, smoke jacks
  slopes(K, { y: ridge, a, Ls: Math.hypot(hw, rise) + .6, Lz: D + 1.2, th, roof: m.roof, trim: m.cream, bat: .62, fh: .3, seed });
  const mh = W * .14, mz0 = -D * .22, mz1 = hd, mL = mz1 - mz0, mzc = (mz0 + mz1) / 2, yb = ridge - mh * tan, yt = ridge + .05, y1 = yb + .34, y2 = yt - .13;
  for (const s of [-1, 1]) { const x = s * (mh - .04), np = Math.round(mL / 1.26);
    K.box(m.red, .08, y1 - yb, mL, x, (yb + y1) / 2, mzc, 'y', .006); K.box(m.cream, .11, yt - y2, mL + .02, x, (y2 + yt) / 2, mzc, 'z', .008);
    K.box(m.dark, .02, y2 - y1, mL - .1, s * (mh - .08), (y1 + y2) / 2, mzc, 'y', .002);
    for (let i = 0; i <= np; i++) K.box(m.red, .1, y2 - y1, .12, x, (y1 + y2) / 2, mz0 + .06 + i * (mL - .12) / np);
    for (let i = 0; i < 3; i++) { const y = y1 + (i + .5) * (y2 - y1) / 3; K.strut(m.grey, [s * (mh - .03), y, mz0 + .1], [s * (mh - .03), y, mz1 - .1], .13, .018, [s * .6, .8, 0], .006); } }
  const ms = new THREE.Shape(); ms.moveTo(-mh, yb); ms.lineTo(0, ridge); ms.lineTo(mh, yb); ms.lineTo(mh, yt); ms.lineTo(0, yt + mh * tan); ms.lineTo(-mh, yt); ms.closePath();
  K.add(m.red, ext(ms, .08).translate(0, 0, mz1 - .08)); K.add(m.red, ext(ms, .08).translate(0, 0, mz0));
  for (const s of [-1, 1]) K.box(m.cream, .18, yt - yb, .05, s * (mh - .09), (yt + yb) / 2, hd + .025);
  slopes(K, { y: yt + mh * tan, z: (mz0 - .35 + hd + .6) / 2, a, Ls: Math.hypot(mh, mh * tan) + .4, Lz: mL + .95, th: .07, roof: m.roof, trim: m.cream, bat: .62, fh: .26, seed: seed + 5 });
  for (const cx of dcx) for (const zj of [hd - 3.3, -hd + 4.4]) jack(K, cx, ridge - Math.abs(cx) * tan - .2, zj);
  // louvred vent in the gables, windows in the side walls
  for (const s of [1, -1]) { const zf = s * hd, yv = eave + rise * .57, vw = 1.0, vh = 1.3;
    K.box(m.dark, vw, vh, .03, 0, yv, zf + s * .012, 'y', .002);
    for (const k of [-1, 1]) { K.box(m.cream, .11, vh + .22, .06, k * (vw / 2 + .055), yv, zf + s * .03); K.box(m.cream, vw + .22, .11, .06, 0, yv + k * (vh / 2 + .055), zf + s * .03, 'x'); }
    for (let i = 0; i < 8; i++) { const y = yv - vh / 2 + (i + .5) * vh / 8; K.strut(m.cream, [-vw / 2, y, zf + s * .04], [vw / 2, y, zf + s * .04], .14, .016, [0, .75, s * .66], .005); } }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = (i - 1.5) * D * .22, x = s * hw, wy = eave * .56, ww = .8, wh = 2.1;
    K.box(m.dark, .03, wh, ww, x + s * .012, wy, z, 'y', .002); K.box(gl, .012, wh - .04, ww - .04, x + s * .04, wy, z, 'y', .002);
    for (const k of [-1, 1]) { K.box(m.cream, .07, wh + .2, .1, x + s * .035, wy, z + k * (ww / 2 + .05)); K.box(m.cream, .07, .1, ww + .2, x + s * .035, wy + k * (wh / 2 + .05), z, 'z'); }
    K.box(m.cream, .035, wh, .035, x + s * .05, wy, z, 'y', .006); for (const k of [-1, 0, 1]) K.box(m.cream, .035, .035, ww, x + s * .05, wy + k * wh / 4, z, 'z', .006); }
  K.into(g);
  if (floor) { const f = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * t - .04, D - 2 * t - .04).rotateX(-PI / 2), m.earth); f.position.y = .015; f.name = 'floor'; g.add(f); }
  g.userData.doors = doors; g.userData.setDoors = (aOut, aIn = aOut) => doors.forEach(d => { d.rotation.y = d.userData.sign * (d.userData.outer ? aOut : aIn); });
  return shadows(g); }

// ── WATER TOWER ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export function waterTower(ctx, o = {}) {
  const { dia = 4.2, tankH = 3.6, deckY = 5.5, spout = -.85, seed = 2 } = o, m = MT(), K = kit(seed), g = new THREE.Group(), ir = M.iron(.55); g.name = 'waterTower';
  const R = dia / 2, tp = R * .83, bt = R * 1.1, legTop = deckY - .5, leg = (sx, zParam, y) => { const k = bt + (tp - bt) * y / legTop; return [sx * k, y, zParam * k]; };
  // trestle: four slanted legs, three rows of horizontal beams, cross bracing
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) K.strut(m.beam, leg(sx, zParam, -.05), leg(sx, zParam, legTop), .32, .32, [0, 0, 1], .022);
  const lv = [.3, 2.7, legTop - .15];
  for (const s of [-1, 1]) {
    for (const y of lv) { const k = leg(1, 1, y)[0]; K.strut(m.beam, [-k, y, s * k], [k, y, s * k], .22, .2); K.strut(m.beam, [s * k, y, -k], [s * k, y, k], .22, .2, [1, 0, 0]); }
    for (let i = 0; i < 2; i++) { const ya = lv[i] + .12, yb = lv[i + 1] - .12, ka = leg(1, 1, ya)[0], kb = leg(1, 1, yb)[0];
      for (const d of [-1, 1]) { const e = .19 + (d > 0 ? .055 : 0);
        K.strut(m.beamLt, [-d * ka, ya, s * (ka + e)], [d * kb, yb, s * (kb + e)], .17, .05); K.strut(m.beamLt, [s * (ka + e), ya, -d * ka], [s * (kb + e), yb, d * kb], .17, .05, [1, 0, 0]); } } }
  // deck: girders, joists, planks
  const dh = R + .38;
  for (const s of [-1, 1]) K.box(m.beam, 2 * dh - .1, .26, .26, 0, legTop + .13, s * tp, 'x', .016);
  for (let i = 0; i < 7; i++) K.box(m.beam, .1, .19, 2 * dh - .06, -dh + .12 + i * (2 * dh - .24) / 6, legTop + .355, 0, 'z');
  deck(K, m.plank, -dh, dh, -dh, dh, deckY, .05, 'x', .22, .012);
  // tank of staves with hoops, conical roof
  const ty = deckY + .04; K.add(m.stave, mulUV(new THREE.CylinderGeometry(R * .965, R, tankH, 64, 1, true), 14.4, tankH).translate(0, ty + tankH / 2, 0));
  for (const f of [.03, .13, .25, .39, .54, .7, .86, .97]) { const r = R * (1 - .035 * f) + .012; K.add(ir, new THREE.CylinderGeometry(r, r, .075, 64, 1, true).translate(0, ty + f * tankH, 0)); }
  K.add(m.roof, mulUV(new THREE.ConeGeometry(R + .3, .78, 32, 1, false), 14.4, 2.4).translate(0, ty + tankH + .37, 0));
  K.add(M.soot(), G.lathe([[.001, .32], [.05, .24], [.03, .17], [.07, .1], [.09, 0]].reverse(), 14).translate(0, ty + tankH + .72, 0));
  // spout arm on a pivot (group 'spout'), pulley and chains
  const pivot = V3(0, deckY - .36, R + .46), pul = V3(0, ty + tankH - .2, R + 1.05), sp = new THREE.Group(), S = kit(seed + 2); sp.name = 'spout'; sp.position.copy(pivot);
  S.add(ir, new THREE.CylinderGeometry(.115, .17, 2.9, 20, 1, false).rotateX(PI / 2).translate(0, 0, 1.45));
  for (const z of [.25, 1.9, 2.82]) { const r = .17 - .055 * z / 2.9 + .008; S.add(M.iron(.4), new THREE.CylinderGeometry(r, r + .003, .07, 20, 1, true).rotateX(PI / 2).translate(0, 0, z)); }
  S.add(M.iron(.4), new THREE.TorusGeometry(.03, .008, 6, 12).rotateY(PI / 2).translate(0, .16, 1.9)); S.into(sp); g.add(sp);
  K.add(ir, new THREE.CylinderGeometry(.1, .1, .62, 14).rotateZ(PI / 2).translate(pivot.x, pivot.y, pivot.z));
  K.add(ir, new THREE.CylinderGeometry(.17, .17, .5, 16).translate(0, deckY - .2, R + .3));
  for (const s of [-1, 1]) K.box(ir, .03, .5, .2, s * .29, deckY - .25, R + .44, 'y', .006);
  K.strut(ir, [0, pul.y - .55, R * .97], [0, pul.y + .03, pul.z + .04], .06, .03, [1, 0, 0], .008); K.strut(ir, [0, pul.y + .05, R * .97], [0, pul.y + .05, pul.z], .05, .03, [1, 0, 0], .008);
  K.add(ir, new THREE.CylinderGeometry(.085, .085, .04, 16).rotateZ(PI / 2).translate(0, pul.y - .06, pul.z));
  K.into(g);
  const NL = 150, chain = new THREE.InstancedMesh(new THREE.TorusGeometry(.03, .008, 5, 10).scale(1, 1.5, 1), M.iron(.4), NL); chain.name = 'chain'; chain.frustumCulled = false;
  const mm = new THREE.Matrix4(), X = V3(), Y = V3(), Z = V3();
  const lay = (i0, A, B) => { Y.copy(B).sub(A); const L = Y.length(), n = Math.max(1, Math.round(L / .07)); Y.normalize(); X.set(1, 0, 0); if (Math.abs(Y.x) > .9) X.set(0, 0, 1); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
    for (let i = 0; i < n && i0 + i < NL; i++) { if (i % 2) mm.makeBasis(X, Y, Z); else mm.makeBasis(Z.clone().negate(), Y, X); mm.setPosition(A.clone().addScaledVector(Y, (i + .5) * L / n)); chain.setMatrixAt(i0 + i, mm); }
    return Math.min(NL, i0 + n); };
  // sets the arm (angle above horizontal, negative = lowered) and lays the carrying chain and the pull chain again
  const setSpout = ang => { sp.rotation.x = -ang; const d = V3(0, Math.sin(ang), Math.cos(ang)), up = V3(0, Math.cos(ang), -Math.sin(ang)), at = pivot.clone().addScaledVector(d, 1.9).addScaledVector(up, .19), tip = pivot.clone().addScaledVector(d, 2.84).addScaledVector(up, -.13);
    let n = lay(0, V3(0, pul.y - .14, pul.z + .02), at); n = lay(n, tip, tip.clone().add(V3(0, -1.5, 0))); chain.count = n; chain.instanceMatrix.needsUpdate = true; };
  setSpout(spout); g.add(chain); g.userData.setSpout = setSpout;
  return shadows(g); }

// ── SAND HOUSE ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export function sandHouse(ctx, o = {}) {
  const { W = 3.2, D = 3.6, sacks = 10, seed = 3 } = o, m = MT(), K = kit(seed), g = new THREE.Group(); g.name = 'sandHouse';
  const hw = W / 2, hd = D / 2, t = .08, y0 = .12, eave = 2.4, a = .56, tan = Math.tan(a), ridge = eave + hw * tan;
  for (const s of [-1, 1]) { K.box(m.beam, W + .06, .16, .16, 0, .08, s * (hd - .08), 'x'); K.box(m.beam, .16, .16, D - .3, s * (hw - .08), .08, 0, 'z');
    K.box(m.grey, t, eave - y0, D - 2 * t, s * (hw - t / 2), (eave + y0) / 2, 0, 'y', .004);
    for (const zParam of [-1, 1]) { K.box(m.plank, .13, eave - y0, .035, s * (hw - .065), (eave + y0) / 2, zParam * (hd + .017)); K.box(m.plank, .035, eave - y0, .13, s * (hw + .017), (eave + y0) / 2, zParam * (hd - .065)); } }
  K.add(m.grey, ext(gable(hw, y0, eave, ridge), t).translate(0, 0, hd - t)); K.add(m.grey, ext(gable(hw, y0, eave, ridge), t).translate(0, 0, -hd));
  // plank door with ledges
  const dx = -.5, dw = .82, dh = 1.92, zf = hd + .02;
  K.box(m.beamLt, dw, dh, .04, dx, y0 + dh / 2, zf, 'y', .008); for (const y of [.25, dh / 2, dh - .25]) K.box(m.beamLt, dw - .06, .13, .028, dx, y0 + y, zf + .032, 'x', .008);
  K.strut(m.beamLt, [dx - dw / 2 + .08, y0 + .33, zf + .032], [dx + dw / 2 - .08, y0 + dh / 2 - .08, zf + .032], .11, .028); K.strut(m.beamLt, [dx - dw / 2 + .08, y0 + dh / 2 + .08, zf + .032], [dx + dw / 2 - .08, y0 + dh - .33, zf + .032], .11, .028);
  for (const s of [-1, 1]) K.box(m.plank, .09, dh + .1, .04, dx + s * (dw / 2 + .05), y0 + dh / 2 + .05, zf); K.box(m.plank, dw + .2, .1, .045, dx, y0 + dh + .06, zf, 'x');
  for (const y of [.35, dh - .35]) K.box(M.iron(), .3, .045, .01, dx - dw / 2 + .16, y0 + y, zf + .05, 'y', .003); K.box(M.iron(), .04, .14, .03, dx + dw / 2 - .1, y0 + dh / 2 + .12, zf + .06, 'y', .006);
  slopes(K, { y: ridge, a, Ls: hw / Math.cos(a) + .32, Lz: D + .64, th: .06, roof: m.roof, trim: m.plank, bat: 0, seed });
  stack(K, hw * .5, ridge - hw * .5 * tan - .05, -hd * .35, 1.05, .065);
  // open bin of sand in front of the house
  const bw = 1.6, bd = 1.15, bh = .72, bx = .55, bz = hd + .2 + bd / 2, bin = new THREE.Group(), Bk = kit(seed + 1); bin.name = 'sandBin'; bin.position.set(bx, 0, bz);
  for (let i = 0; i < 3; i++) { const y = .13 + i * .235; for (const s of [-1, 1]) { Bk.box(m.plank, bw, .22, .045, 0, y, s * (bd / 2 - .0225), 'x'); Bk.box(m.plank, .045, .22, bd - .09, s * (bw / 2 - .0225), y, 0, 'z'); } }
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) Bk.box(m.beam, .1, bh + .04, .1, sx * (bw / 2 + .03), (bh + .04) / 2, zParam * (bd / 2 + .03));
  Bk.into(bin);
  const sg = new THREE.PlaneGeometry(bw - .1, bd - .1, 14, 10).rotateX(-PI / 2), sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) { const x = sp.getX(i) / (bw / 2), z = sp.getZ(i) / (bd / 2); sp.setY(i, .5 + .26 * (1 - x * x * .8) * (1 - z * z * .8) + .025 * Math.sin(x * 7 + 1) * Math.sin(z * 5 + 2)); }
  sg.computeVertexNormals(); const sand = new THREE.Mesh(mulUV(sg, 1.5, 1.1), M.sandMat()); sand.name = 'sand'; bin.add(sand); g.add(bin);
  if (sacks) { const p = sackPile(ctx, { n: sacks, seed: seed + 4, cols: 2 }); p.name = 'sacks'; p.position.set(bx + bw / 2 + .78, 0, bz - .05); p.rotation.y = .06; g.add(p); }
  K.into(g); return shadows(g); }

// ── LOADING PLATFORM ─────────────────────────────────────────────────────────────────────────────────────────────────────
export function platform(ctx, o = {}) {
  const { W = 4.2, D = 3, h = 1, sacks = 6, stair = true, seed = 7 } = o, m = MT(), K = kit(seed), g = new THREE.Group(); g.name = 'platform';
  const xs = [-W / 2 + .12, 0, W / 2 - .12], zs = [-D / 2 + .12, D / 2 - .12], pt = h - .23;
  for (const x of xs) for (const z of zs) K.box(m.beam, .18, pt, .18, x, pt / 2, z, 'y', .016);
  for (const z of [...zs, 0]) K.box(m.beam, W - .02, .18, .16, 0, pt + .09, z, 'x', .014);
  deck(K, m.plank, -W / 2, W / 2, -D / 2, D / 2, h, .05, 'z', .2, .014);
  for (const z of zs) { const e = Math.sign(z) * .115; for (let i = 0; i < 2; i++) K.strut(m.beamLt, [xs[i + (i ? 1 : 0)], .12, z + e], [xs[i + (i ? 0 : 1)], pt - .05, z + e], .12, .035); }
  for (const x of [xs[0], xs[2]]) { const e = Math.sign(x) * .115; for (const d of [-1, 1]) K.strut(m.beamLt, [x + e * (d > 0 ? 1 : 1.35), .12, d * zs[0]], [x + e * (d > 0 ? 1 : 1.35), pt - .05, d * zs[1]], .12, .035, [1, 0, 0]); }
  if (stair) { const n = Math.round(h / .2), rz = h / n, run = .27, zc = D / 2 - .62, x0 = W / 2 + .01;
    for (let i = 1; i < n; i++) K.box(m.plank, run + .03, .045, 1.02, x0 + (i - .5) * run, h - i * rz - .0225, zc, 'z', .01);
    for (const s of [-1, 1]) { const k = (h - .3) / rz; K.strut(m.beam, [x0 - .02, h - .17, zc + s * .535], [x0 + k * run, h - .17 - k * rz, zc + s * .535], .24, .045); } }
  K.into(g);
  // sacks on the platform: standing at the back, lying at the front
  const slots = [[-1.55, -.85, 0, .2], [-1.02, -.9, 0, -.3], [.75, -.45, 1, .12], [.78, -.43, 2, -.1], [1.5, .25, 1, .7], [-.45, -.8, 0, .9], [-1.5, .35, 1, 1.5], [.1, .55, 0, 0], [.3, -.95, 0, .4], [1.45, -.9, 0, -.5]];
  const sg = new THREE.Group(); sg.name = 'sacks';
  for (let i = 0; i < Math.min(sacks, slots.length); i++) { const [x, z, k, ry] = slots[i], s = sack(ctx, { pose: k ? 'lie' : 'stand', seed: seed + i, squash: k ? .88 : 1 }); s.position.set(x * W / 4.2, h + (k === 2 ? .235 : 0), z * D / 3); s.rotation.y = ry; sg.add(s); }
  g.add(sg); return shadows(g); }

// ── FREIGHT OFFICE ───────────────────────────────────────────────────────────────────────────────────────────────────────
export function office(ctx, o = {}) {
  const { W = 5.5, D = 4, porch = 1.5, barrels = 2, seed = 4 } = o, m = MT(), K = kit(seed), g = new THREE.Group(), gl = M.glass(ctx); g.name = 'office';
  const hw = W / 2, hd = D / 2, t = .1, f = .42, y0 = .2, eave = 3.15, a = .49, tan = Math.tan(a), ridge = eave + hw * tan, zp = hd + porch;
  // sill, walls of horizontal boards, corner boards
  for (const s of [-1, 1]) { K.box(m.beam, W + .04, .2, .2, 0, .1, s * (hd - .1), 'x'); K.box(m.beam, .2, .2, D - .4, s * (hw - .1), .1, 0, 'z');
    K.box(m.clap, t, eave - y0, D - 2 * t, s * (hw - t / 2), (eave + y0) / 2, 0, 'y', .004, true);
    for (const zParam of [-1, 1]) { K.box(m.trim, .15, eave - y0, .04, s * (hw - .075), (eave + y0) / 2, zParam * (hd + .02)); K.box(m.trim, .04, eave - y0, .15, s * (hw + .02), (eave + y0) / 2, zParam * (hd - .075)); } }
  K.add(m.clap, swapUV(ext(gable(hw, y0, eave, ridge), t)).translate(0, 0, hd - t)); K.add(m.clap, swapUV(ext(gable(hw, y0, eave, ridge), t)).translate(0, 0, -hd));
  // door (group 'door' hinged on its left edge)
  const dw = .92, dh = 2.05, dx = -hw + .98, zf = hd + .005, door = new THREE.Group(), Dk = kit(seed + 1); door.name = 'door'; door.position.set(dx - dw / 2, f, zf + .03);
  Dk.box(m.beamLt, dw, dh, .045, dw / 2, dh / 2, 0, 'y', .006);
  for (const x of [.06, dw / 2, dw - .06]) Dk.box(m.beamLt, x === dw / 2 ? .1 : .12, dh, .02, x, dh / 2, .03, 'y', .008); for (const y of [.1, dh * .45, dh - .08]) Dk.box(m.beamLt, dw - .2, y < .2 ? .2 : .14, .02, dw / 2, y, .03, 'x', .008);
  Dk.add(M.brass(), new THREE.SphereGeometry(.032, 14, 10).translate(dw - .09, dh * .47, .075)); Dk.into(door); g.add(door);
  K.box(m.dark, dw, dh, .012, dx, f + dh / 2, zf, 'y', .002);
  for (const s of [-1, 1]) K.box(m.trim, .1, dh + .1, .05, dx + s * (dw / 2 + .05), f + dh / 2 + .05, zf + .02); K.box(m.trim, dw + .26, .12, .06, dx, f + dh + .06, zf + .025, 'x');
  // large blackboard in a frame (mesh 'chalkboard', UV 0–1), chalk ledge
  const bw = 2.2, bh = 1.3, bx = .78, by = f + 1.5;
  K.box(m.dark, bw + .1, bh + .1, .012, bx, by, zf + .006, 'y', .002);
  for (const s of [-1, 1]) { K.box(m.beamLt, .09, bh + .18, .055, bx + s * (bw / 2 + .045), by, zf + .03); K.box(m.beamLt, bw + .18, .09, .055, bx, by + s * (bh / 2 + .045), zf + .03, 'x'); }
  K.box(m.beamLt, bw + .1, .025, .09, bx, by - bh / 2 - .1, zf + .06, 'x', .006);
  const cb = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ color: new THREE.Color('#15181a'), roughness: .86, metalness: 0, envMapIntensity: .5 })); cb.name = 'chalkboard'; cb.position.set(bx, by, zf + .04); g.add(cb);
  // windows in the side walls
  for (const s of [-1, 1]) { const x = s * hw, wy = f + 1.55, ww = 1.0, wh = 1.25;
    K.box(m.dark, .03, wh, ww, x + s * .012, wy, 0, 'y', .002); K.box(gl, .012, wh - .04, ww - .04, x + s * .04, wy, 0, 'y', .002);
    for (const k of [-1, 1]) { K.box(m.trim, .06, wh + .2, .1, x + s * .03, wy, k * (ww / 2 + .05)); K.box(m.trim, k < 0 ? .1 : .06, k < 0 ? .06 : .1, ww + (k < 0 ? .3 : .2), x + s * (k < 0 ? .05 : .03), wy + k * (wh / 2 + (k < 0 ? .03 : .05)), 0, 'z'); }
    K.box(m.trim, .03, wh, .035, x + s * .05, wy, 0, 'y', .006); K.box(m.trim, .03, .035, ww, x + s * .05, wy, 0, 'z', .006); }
  // porch: short posts, frame, planks, two steps, posts and a beam under the roof overhang
  for (const x of [-hw + .05, -hw / 3, hw / 3, hw - .05]) K.box(m.beam, .14, f - .2, .14, x, (f - .2) / 2, zp - .1);
  for (const z of [hd + .08, zp - .1]) K.box(m.beam, W + .2, .16, .12, 0, f - .125, z, 'x'); for (const s of [-1, 1]) K.box(m.beam, .1, .16, porch - .3, s * (hw + .04), f - .125, hd + porch / 2, 'z');
  deck(K, m.plank, -hw - .1, hw + .1, hd + .01, zp, f, .045, 'z', .19, .012);
  const sx = dx + .35, sw = 1.6;
  for (let i = 1; i <= 2; i++) { const y = f - i * .14, z = zp + .03 + (i - .5) * .3; K.box(m.plank, sw, .045, .3, sx, y - .0225, z, 'x', .01); for (const s of [-1, 1]) K.box(m.beam, .05, y - .045, .3, sx + s * (sw / 2 - .08), (y - .045) / 2, z, 'z', .008); }
  for (const s of [-1, 1]) { const x = s * (hw - .06); K.box(m.beamLt, .13, eave - f - .2, .13, x, (eave - .2 + f) / 2, zp - .1, 'y', .016); K.box(m.beamLt, .12, .2, porch + .02, x, eave - .1, hd + porch / 2 - .04, 'z');
    K.strut(m.beamLt, [x, eave - .8, zp - .1], [x - s * .6, eave - .2, zp - .1], .09, .06); }
  K.box(m.beamLt, W + .12, .2, .14, 0, eave - .1, zp - .1, 'x', .014); K.box(m.beamLt, .1, hw * tan - .12, .1, 0, eave + (hw * tan - .12) / 2, zp - .1);
  // roof overhanging the porch, stove pipe, barrels by the wall
  const z0 = -hd - .35, z1 = zp + .3;
  slopes(K, { y: ridge, z: (z0 + z1) / 2, a, Ls: hw / Math.cos(a) + .42, Lz: z1 - z0, th: .07, roof: m.roof, trim: m.trim, bat: 0, seed });
  stack(K, hw * .55, ridge - hw * .55 * tan - .05, -hd * .5, .9, .075);
  K.into(g);
  for (let i = 0; i < barrels; i++) { const b = barrel(ctx); b.position.set(hw + .42 + (i % 2) * .08, 0, hd - .5 - i * .68); b.rotation.y = i * 1.3; g.add(b); }
  return shadows(g); }

// ── COAL BUNKER ──────────────────────────────────────────────────────────────────────────────────────────────────────────
export function coalBunker(ctx, o = {}) {
  const { W = 3.6, D = 2.8, lumps = 380, seed = 5 } = o, m = MT(), K = kit(seed), g = new THREE.Group(), R = rng(seed * 71 + 3); g.name = 'coalBunker';
  const hw = W / 2, hd = D / 2, fl = 1.7, top = 2.95, pt = 3.4, px = hw - .13, pz = hd - .13;
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) K.box(m.beam, .26, pt, .26, sx * px, pt / 2, zParam * pz, 'y', .02);
  for (const x of [-.62, .62]) { K.box(m.beam, .22, fl - .1, .22, x, (fl - .1) / 2, pz, 'y', .018); K.box(m.beam, .22, fl - .1, .22, x, (fl - .1) / 2, -pz, 'y', .018); }
  for (const s of [-1, 1]) { K.box(m.beam, W - .3, .18, .16, 0, .42, s * pz, 'x'); K.box(m.beam, .16, .18, D - .3, s * px, .42, 0, 'z');
    K.box(m.beam, W, .24, .24, 0, fl - .12, s * pz, 'x', .018); K.box(m.beam, .2, .2, D - .5, s * px, fl - .12, 0, 'z');
    K.box(m.beam, W - .1, .14, .1, 0, pt - .2, s * (pz + .02), 'x'); K.box(m.beam, .1, .14, D - .1, s * (px + .02), pt - .2, 0, 'z');
    for (const d of [-1, 1]) K.strut(m.beamLt, [s * (px + .15 + (d > 0 ? .04 : 0)), .55, -d * pz], [s * (px + .15 + (d > 0 ? .04 : 0)), fl - .3, d * pz], .13, .04, [1, 0, 0]);
    // bunker walls of heavy planks on the inner side of the posts
    for (let i = 0; i < 4; i++) { const y = fl + .05 + .15 + i * .305; K.box(m.beam, W - .5, .295, .11, 0, y, s * (hd - .31), 'x', .014); K.box(m.beam, .11, .295, D - .74, s * (hw - .31), y, 0, 'z', .014); } }
  K.box(m.beam, .2, .2, D - .5, 0, fl - .12, 0, 'z'); deck(K, m.plank, -hw + .04, hw - .04, -hd + .04, hd - .04, fl + .05, .05, 'z', .22, .01);
  // chute: floor with sheet metal, sides, gate
  const A = [0, fl - .08, hd - .2], B = [0, .92, hd + 1.05], nn = [0, 1, .78];
  K.strut(m.plank, A, B, .92, .05, nn); K.strut(M.steel(.5), [0, A[1] + .034, A[2] + .026], [0, B[1] + .034, B[2] + .026], .84, .012, nn, .004);
  for (const s of [-1, 1]) K.strut(m.beam, [s * .46, A[1] + .1, A[2] + .08], [s * .46, B[1] + .1, B[2] + .08], .28, .045, [1, 0, 0]);
  K.box(M.iron(), .94, .5, .025, 0, fl - .1, hd - .06, 'y', .006); K.strut(M.iron(), [.55, fl + .1, hd + .02], [.75, fl - .55, hd + .2], .04, .02, [1, 0, 0], .006);
  K.into(g);
  // coal: dark heap + lumps (InstancedMesh, flat shading)
  const hf = (x, z) => top - .22 + .55 * Math.max(0, 1 - (x / (hw - .3)) ** 2 * .75 - (z / (hd - .3)) ** 2 * .75) + .04 * Math.sin(x * 5.1 + 1) * Math.sin(z * 4.3 + 2);
  const hg = new THREE.PlaneGeometry(W - .72, D - .72, 12, 9).rotateX(-PI / 2), hp = hg.attributes.position; for (let i = 0; i < hp.count; i++) hp.setY(i, hf(hp.getX(i), hp.getZ(i)) - .09);
  hg.computeVertexNormals(); const heap = new THREE.Mesh(hg, M.coal()); heap.name = 'coalHeap'; g.add(heap);
  const N = lumps + 16, coal = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), M.coal(), N), q = new THREE.Quaternion(), e = new THREE.Euler(), mm = new THREE.Matrix4(), sc = V3(), ps = V3(); coal.name = 'coal';
  for (let i = 0; i < N; i++) { const s = (i % 9 === 0 ? .15 : .065) + R() * .085; e.set(R() * 6.3, R() * 6.3, R() * 6.3); q.setFromEuler(e); sc.set(s * (.8 + R() * .6), s * (.65 + R() * .5), s * (.8 + R() * .6));
    if (i < lumps) { const x = (R() * 2 - 1) * (hw - .46), z = (R() * 2 - 1) * (hd - .46); ps.set(x, hf(x, z) - .05 + R() * .07, z); }
    else if (i < lumps + 8) { const k = R(); ps.set((R() - .5) * .6, A[1] + (B[1] - A[1]) * k + .1, A[2] + (B[2] - A[2]) * k + .06); }
    else { sc.multiplyScalar(.6); ps.set((R() - .5) * .9, sc.y * .7, hd + 1.05 + R() * .5); }
    coal.setMatrixAt(i, mm.compose(ps, q, sc)); }
  g.add(coal); return shadows(g); }

// ── HAND CART ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function handCart(ctx, o = {}) {
  const { L = 2.4, W = 1.1, load = true, seed = 8 } = o, m = MT(), K = kit(seed), g = new THREE.Group(), red = M.paint('#8c2c22', { rough: .5, coat: .25 }), ir = M.iron(), dy = .6, wr = .26; g.name = 'handCart';
  for (const s of [-1, 1]) K.box(m.beam, L, .12, .09, 0, dy - .1, s * (W / 2 - .07), 'x'); for (const x of [-L / 2 + .06, 0, L / 2 - .06]) K.box(m.beam, .09, .1, W - .22, x, dy - .1, 0, 'z');
  deck(K, m.plank, -L / 2, L / 2, -W / 2, W / 2, dy, .04, 'z', .17, .01);
  const wg = G.merge([new THREE.TorusGeometry(wr - .028, .028, 8, 32), new THREE.CylinderGeometry(.055, .055, .12, 14).rotateX(PI / 2), ...Array.from({ length: 10 }, (_, i) => new THREE.CylinderGeometry(.012, .014, wr - .06, 6).translate(0, (wr - .06) / 2 + .03, 0).rotateZ(i * PI / 5))]);
  for (const sx of [-1, 1]) { K.add(ir, new THREE.CylinderGeometry(.022, .022, W + .2, 10).rotateX(PI / 2).translate(sx * .8, wr, 0));
    for (const zParam of [-1, 1]) { K.add(red, wg.clone().rotateZ(sx + zParam).translate(sx * .8, wr, zParam * (W / 2 + .05))); K.box(m.beam, .1, dy - .16 - wr + .05, .08, sx * .8, (dy - .16 + wr - .05) / 2 + .02, zParam * (W / 2 - .07), 'y', .008); } }
  // front rail and towing bar
  for (const s of [-1, 1]) K.box(m.beam, .06, .85, .07, -L / 2 + .04, dy + .425, s * (W / 2 - .1)); for (let i = 0; i < 3; i++) K.box(m.plank, .03, .1, W - .1, -L / 2 + .085, dy + .2 + i * .27, 0, 'z', .008);
  K.add(ir, G.tube([[L / 2 - .15, dy - .13, 0], [L / 2 + .45, dy - .05, 0], [L / 2 + .95, dy + .28, 0]], .018, 8)); K.add(ir, new THREE.CylinderGeometry(.018, .018, .4, 8).rotateX(PI / 2).translate(L / 2 + .95, dy + .28, 0));
  K.into(g);
  if (load) { const s1 = sack(ctx, { pose: 'lie', seed: seed + 1 }), s2 = sack(ctx, { pose: 'lie', seed: seed + 2 }), b = barrel(ctx); s1.position.set(-.72, dy, 0); s1.rotation.y = .06; s2.position.set(-.2, dy, .03); s2.rotation.y = PI - .1; b.position.set(.62, dy, -.02); g.add(s1, s2, b); }
  return shadows(g); }

// ── DEMO ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 9 });
  const S = ctx.scene, it = {}, put = (name, obj, x, z, ry = 0, y = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; S.add(obj); it[name] = obj; return obj; };
  // back row: engine shed, water tower, sand house; front row: office, platform, coal bunker, cart, lamp; small props in front
  put('shed', shed(ctx), -6.5, -9); put('waterTower', waterTower(ctx), 3.6, -4); put('sandHouse', sandHouse(ctx), 8.6, -4.6);
  put('office', office(ctx), -9.5, 9); put('platform', platform(ctx), -1.8, 9.5); put('coalBunker', coalBunker(ctx), 4.4, 9); put('handCart', handCart(ctx), 8.9, 9.3, .25); put('lampPost', lampPost(ctx), 12.3, 9, PI);
  put('pile', sackPile(ctx, { n: 7, seed: 3 }), 8.5, 13.4, .2); put('sackA', sack(ctx, { seed: 2 }), 9.6, 13.75, .5); put('sackB', sack(ctx, { pose: 'lie', seed: 3 }), 9.95, 14.55, 1.1);
  put('barrel', barrel(ctx), 10.65, 13.45); put('lantern', lantern(ctx), 10.65, 13.45, .6, .865);
  const A = (ctx.W || 9) / (ctx.H || 16), rad = PI / 180;
  // camera: target c, radius r fits the frame width, azimuth and elevation in degrees
  const view = (c, r, az, el, fov = 30) => { const hf = Math.atan(Math.tan(fov * rad / 2) * A), d = r / Math.sin(Math.min(hf, fov * rad / 2)), ce = Math.cos(el * rad);
    return [[c[0] + d * Math.sin(az * rad) * ce, c[1] + d * Math.sin(el * rad), c[2] + d * Math.cos(az * rad) * ce], c, fov, d]; };
  // views 1–4 show only their own pieces (clean sheet), view 0 shows everything
  const views = [
    { cam: view([-2, 2, -1.5], 16, 8, 30) },
    { cam: view([-6.82, 3.6, -7.9], 11.6, 30, 9), show: ['shed'] },
    { cam: view([6.2, 5, -3.6], 5.9, -10, 7), show: ['waterTower', 'sandHouse'] },
    { cam: view([-6.06, 2.1, 10.15], 7.6, 28, 10), show: ['office', 'platform'] },
    { cam: view([9.5, .95, 13.9], 1.8, 6, 15), show: ['pile', 'sackA', 'sackB', 'barrel', 'lantern', 'handCart'] } ];
  return { dur: 5, views, items: it, update(t) { const v = views[Math.min(views.length - 1, Math.max(0, Math.floor(t + 1e-6)))];
    for (const k in it) it[k].visible = !v.show || v.show.includes(k);
    ctx.setCam(v.cam[0], v.cam[1], v.cam[2]); ctx.setFocus(v.cam[3], { max: 0 }); } };
}
