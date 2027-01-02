// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/kitchen.js: sunlit home kitchen set with a glossy teal/cream checkerboard floor, cabinets, a window with yellow curtains, and a table with two chairs.
// Everything lives in one group at ORIGIN, far from other sets. Local units are metres: floor y = 0, room x -3.5..3.5, z -1.7..1.7, ceiling 2.6. The x = -3.5 wall is missing (the camera stands there); floor, side walls and ceiling continue to x = -6.
// Window in the +X wall (centre z = 0.55), counter along the -Z wall (left of the camera), table with two chairs by the +Z wall.
// Exports: ORIGIN (world offset of the set), DIM (room dimensions), SPOT (local mark for the performer), CAM and CAM_WIDE (local camera presets), build(ctx, o), demo(ctx).
// build(ctx, o) -> { group, floorY, spot, cam {pos, look, fov}, camWide, at(x, y, z), state(name = 'kitchen'), shadowAt(), set({ shaft }), buildMs }; spot, cam, camWide and at() return WORLD coordinates. o.shaft = sun shaft strength (1; 0 = no shaft).
// A film builds the set once and calls state(): it applies ctx.setState, the room environment light, a room-sized shadow map and the planar floor reflection (any other ctx.setState call turns the reflection off).
// It then films with the set's own cameras (cam, camWide) and places characters at spot or at(x, y, z). The 'kitchen' sun shines through the window toward the camera: a slanted light patch crosses the floor through the performer spot, the window reflection lies to its right.
// demo: ?m=sets/kitchen&v=0 main shot · v=1 high three-quarter view of the whole room · &p=1 adds a placeholder figure at the spot (scale and reflection check only)
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
const { G, rng, sst, rgb, mixc } = M;
const PI = Math.PI, C = h => new THREE.Color(h);

export const ORIGIN = new THREE.Vector3(0, 0, -3000);
export const DIM = { x0: -3.5, x1: 3.5, z0: -1.7, z1: 1.7, h: 2.6, back: -6, tile: .45, win: { z0: 0, z1: 1.1, y0: .95, y1: 2.15 } };
export const SPOT = [.4, 0, 0];                                                        // performer mark (local)
export const CAM = { pos: [-3.0, .80, .55], look: [.94, .365, -.145], fov: 68 };       // main shot (local): low near the floor, panned 10° left, horizon at 42% of frame height
export const CAM_WIDE = { pos: [-4.9, 2.25, 1.35], look: [1.0, .45, .1], fov: 66 };      // whole room from above, behind the open side
const SHC = [-1.25, 1.3, 0];                                                           // centre of the shadow map (local)

// ── materials ─────────────────────────────────────────────────────────────────────────────────────────────────
const std = (k, hex, rough = .85, o = {}) => M.memo('kitchen_' + k, () => new THREE.MeshStandardMaterial({ color: C(hex), roughness: rough, metalness: 0, ...o }));
const lac = (k, hex, o = {}) => M.memo('kitchen_' + k, () => new THREE.MeshPhysicalMaterial({ color: C(hex), roughness: .45, metalness: 0, clearcoat: .7, clearcoatRoughness: .16, ...o }));   // lacquer, enamel, glaze
const TILE = DIM.tile;
// floor: texture = 2 x 2 tiles (teal / cream), thin dark grout line, bevelled edge; roughness: glaze .14, grout .92
const floorTex = () => M.memo('kitchenFloor', () => { const teal = rgb('#0d7d8a'), cream = rgb('#f4ecd8'), grout = rgb('#3a3731');
  return M.bake(1024, (u, v) => { const tu = u * 2, tv = v * 2, iu = Math.floor(tu), iv = Math.floor(tv), fx = tu - iu, fy = tv - iv, e = Math.min(fx, 1 - fx, fy, 1 - fy) * TILE, k = sst(.0022, .0046, e);
    const c = mixc(grout, (iu + iv) & 1 ? teal : cream, k); return [c[0], c[1], c[2], sst(.0022, .0080, e), .92 - .78 * k]; }, { strength: 1.2, rough: true }); });
// wall tiles above the counter: white 10 cm tiles
const splashTex = () => M.memo('kitchenSplash', () => { const tile = rgb('#f6f2e6'), grout = rgb('#c9c0ae');
  return M.bake(256, (u, v) => { const fx = (u * 3) % 1, fy = (v * 3) % 1, e = Math.min(fx, 1 - fx, fy, 1 - fy), k = sst(.02, .05, e), c = mixc(grout, tile, k); return [c[0], c[1], c[2], sst(.02, .09, e), .85 - .63 * k]; },
    { strength: 1.4, rough: true, rep: [1 / .3, 1 / .3] }); });

// ── geometry collector: parts are merged into one mesh per material ───────────────────────────────────────────
function kit() {
  const by = new Map(), add = (mat, geo) => { if (!by.has(mat)) by.set(mat, []); by.get(mat).push(geo); return geo; };
  return { add,
    // box with bevelled edges from-to; UVs in metres by position in the room (textures line up across neighbouring parts)
    b(mat, x0, x1, y0, y1, z0, z1, r = .006, swap = false) { return add(mat, G.boxUV(G.rbox(x1 - x0, y1 - y0, z1 - z0, Math.max(r, .0015), 1).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), { swap })); },
    cyl(mat, r0, r1, h, x, y, z, ax = 'y', seg = 16) { const ge = new THREE.CylinderGeometry(r0, r1, h, seg); if (ax === 'x') ge.rotateZ(PI / 2); else if (ax === 'z') ge.rotateX(PI / 2); return add(mat, ge.translate(x, y, z)); },
    lathe(mat, prof, x, y, z, seg = 28) { return add(mat, G.lathe(prof, seg).translate(x, y, z)); },
    into(group) { for (const [mat, list] of by) { const m = new THREE.Mesh(G.merge(list), mat); m.castShadow = m.receiveShadow = true; group.add(m); } by.clear(); return group; } };
}

// curtain: pleated fabric hanging from the rod (plane x ~ const, folds displace it in x), slightly wider at the bottom
function curtainGeo(z0, z1, yT, yB, x, seed) {
  const nu = 44, nv = 8, R = rng(seed * 31 + 5), ph = R() * 6.28, n = 4 + Math.floor(R() * 2), pos = [], uv = [], col = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, w = (z1 - z0) * (1 + .12 * v), z = (z0 + z1) / 2 + (u - .5) * w;
    const s = Math.sin(u * PI * 2 * n + ph), k = .70 + .30 * (.5 - .5 * s);                                    // fold ridge facing into the room is lighter, valley darker
    pos.push(x + s * (.028 + .018 * v) + Math.sin(u * 23 + ph * 1.7) * .005, yT - v * (yT - yB), z); uv.push(u, 1 - v); col.push(k, k, k); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); ge.setIndex(idx); ge.computeVertexNormals(); return ge;
}
// chair: origin on the floor under the seat centre, the sitter faces +Z (backrest at -Z), ry rotates it
function chair(K, mat, x, z, ry) {
  const P = [], b = (x0, x1, y0, y1, z0, z1, r = .006) => P.push(G.rbox(x1 - x0, y1 - y0, z1 - z0, r, 1).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  b(-.21, .21, .43, .462, -.2, .21, .012);
  for (const s of [-1, 1]) { b(s * .18 - .018, s * .18 + .018, 0, .43, .15, .186); b(s * .18 - .018, s * .18 + .018, 0, .92, -.2, -.164); b(s * .18 - .011, s * .18 + .011, .19, .215, -.166, .152); }
  b(-.165, .165, .84, .915, -.197, -.172, .008); b(-.165, .165, .655, .715, -.195, -.174, .008); b(-.165, .165, .37, .43, .156, .176);
  const m4 = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z); for (const ge of P) K.add(mat, G.boxUV(ge.applyMatrix4(m4)));
}
// kettle: red enamel, black handle and knob; the spout points to local +X
function kettle(K, red, black, x, y, z, ry, s = 1.15) {
  const m4 = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s)), put = (mat, ge) => K.add(mat, ge.applyMatrix4(m4));
  put(red, G.lathe([[0, 0], [.088, 0], [.104, .012], [.112, .05], [.106, .10], [.082, .14], [.052, .158], [.046, .166], [.02, .176], [0, .178]], 36));
  put(red, G.tube([[.085, .055, 0], [.135, .085, 0], [.165, .125, 0], [.182, .158, 0]], .016, 12));
  put(black, G.tube([[-.07, .14, 0], [-.088, .2, 0], [-.05, .258, 0], [.01, .268, 0], [.06, .24, 0], [.076, .19, 0], [.07, .15, 0]], .011, 10));
  put(black, new THREE.SphereGeometry(.017, 14, 10).translate(0, .19, 0));
}
// room environment light: cream walls and ceiling, floor, bright window on +X (objects get soft light from the window, glossy surfaces reflect it)
function roomEnv(ctx) {
  const es = new THREE.Scene(), bm = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.BackSide });
  const box = new THREE.Mesh(new THREE.BoxGeometry(7, 2.6, 3.4), [bm(.85, .81, .75), bm(.58, .56, .53), bm(1.4, 1.36, 1.28), bm(.70, .78, .76), bm(1.2, 1.16, 1.08), bm(1.2, 1.16, 1.08)]); box.position.set(0, .1, 0);   // faces +x -x +y -y +z -z: the window wall is backlit, the camera side is darkest
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(13, 12, 10) })); win.rotation.y = -PI / 2; win.position.set(3.49, .35, .55); es.add(box, win);
  const t = ctx.pmrem.fromScene(es, 0, .05, 50).texture; box.geometry.dispose(); win.geometry.dispose(); return t;
}

export async function build(ctx, o = {}) {
  const T0 = performance.now(), g = new THREE.Group(); g.name = 'kitchen'; g.position.copy(ORIGIN); ctx.scene.add(g);
  const D = DIM, W = D.win, WZ = (W.z0 + W.z1) / 2, xb = D.back, t = .2, K = kit();
  const wallM = std('wall', '#efe4cf', .92), ceilM = std('ceil', '#f6f0e3', .95), trimM = lac('trim', '#f8f3e6'), cabM = lac('cab', '#f3e5b9'), toeM = std('toe', '#37322d', .8),
    enamel = lac('enamel', '#f4f1e8', { roughness: .3, clearcoat: 1, clearcoatRoughness: .06 }), plateM = lac('plate', '#f7f3ea', { roughness: .25, clearcoat: 1, clearcoatRoughness: .05 }),
    black = lac('black', '#16171a', { roughness: .4 }), darkGlass = lac('ovenGlass', '#0c0f13', { roughness: .08, clearcoat: 1, clearcoatRoughness: .03 }),
    red = lac('red', '#c3151c', { roughness: .28, clearcoat: 1, clearcoatRoughness: .05 }), tealM = lac('teal', '#14858e', { roughness: .3, clearcoat: 1 }), mustard = lac('mustard', '#e2a52a', { roughness: .3, clearcoat: 1 }),
    orange = std('orange', '#f08a1c', .55), chrome = M.steel(.16).clone(), steelM = M.steel(.34).clone(), brass = M.brass(.3).clone(), rodM = M.iron(.45).clone();   // clones: kitchen materials get the window light falloff (lit); the shared kit/mat.js materials stay unchanged
  const woodM = M.memo('kitchen_wood', () => { const m = M.wood({ col: '#b9743f', boards: 16, tile: 1.1, worn: 0, seed: 3, n: 512, gap: .012 }).clone(); m.roughness = .62; return m; });
  const st = splashTex(), splashM = M.memo('kitchen_splashM', () => new THREE.MeshStandardMaterial({ map: st.map, normalMap: st.normalMap, roughnessMap: st.roughnessMap, roughness: 1, metalness: 0 }));

  // ── shell: side walls, ceiling, window wall with the window opening (one part, no seams) ──
  K.b(wallM, xb, D.x1 + t, 0, D.h, D.z0 - t, D.z0, .003); K.b(wallM, xb, D.x1 + t, 0, D.h, D.z1, D.z1 + t, .003); K.b(ceilM, xb, D.x1 + t, D.h, D.h + t, D.z0 - t, D.z1 + t, .003);
  { const s = new THREE.Shape(); s.moveTo(-D.z1, 0); s.lineTo(-D.z0, 0); s.lineTo(-D.z0, D.h); s.lineTo(-D.z1, D.h); s.closePath();
    const h = new THREE.Path(); h.moveTo(-W.z1, W.y0); h.lineTo(-W.z1, W.y1); h.lineTo(-W.z0, W.y1); h.lineTo(-W.z0, W.y0); h.closePath(); s.holes.push(h);
    K.add(wallM, new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).rotateY(PI / 2).translate(D.x1, 0, 0)); }
  // skirting board and ceiling trim
  K.b(trimM, xb, D.x1, 0, .09, D.z1 - .018, D.z1); K.b(trimM, D.x1 - .018, D.x1, 0, .09, -1.06, D.z1); K.b(trimM, xb, -2.6, 0, .09, D.z0, D.z0 + .018);
  K.b(trimM, xb, D.x1, D.h - .06, D.h, D.z1 - .05, D.z1, .012); K.b(trimM, xb, D.x1, D.h - .06, D.h, D.z0, D.z0 + .05, .012); K.b(trimM, D.x1 - .05, D.x1, D.h - .06, D.h, D.z0, D.z1, .012);

  // ── window: frame, mullions, casing, sill, curtain rod with curtains, bright "outside" plane ──
  { const a = D.x1 - .02, b = D.x1 + .09, ym = (W.y0 + W.y1) / 2;
    K.b(trimM, a, b, W.y0, W.y0 + .05, W.z0, W.z1); K.b(trimM, a, b, W.y1 - .05, W.y1, W.z0, W.z1); K.b(trimM, a, b, W.y0, W.y1, W.z0, W.z0 + .05); K.b(trimM, a, b, W.y0, W.y1, W.z1 - .05, W.z1);
    K.b(trimM, D.x1 + .02, D.x1 + .06, ym - .02, ym + .02, W.z0, W.z1, .004); K.b(trimM, D.x1 + .025, D.x1 + .055, W.y0, W.y1, WZ - .015, WZ + .015, .004);
    K.b(trimM, D.x1 - .014, D.x1, W.y1, W.y1 + .07, W.z0 - .07, W.z1 + .07, .004); K.b(trimM, D.x1 - .014, D.x1, W.y0, W.y1, W.z0 - .07, W.z0, .004); K.b(trimM, D.x1 - .014, D.x1, W.y0, W.y1, W.z1, W.z1 + .07, .004);
    K.b(trimM, D.x1 - .06, D.x1 + .02, W.y0 - .04, W.y0, W.z0 - .08, W.z1 + .08, .01);
    const rodY = W.y1 + .16, rodX = D.x1 - .13, r0 = W.z0 - .38, r1 = W.z1 + .38;
    K.cyl(rodM, .011, .011, r1 - r0, rodX, rodY, WZ, 'z', 12); for (const z of [r0, r1]) K.add(rodM, new THREE.SphereGeometry(.024, 14, 10).translate(rodX, rodY, z)); for (const z of [W.z0 - .2, W.z1 + .2]) K.b(rodM, rodX - .008, D.x1, rodY - .008, rodY + .008, z - .008, z + .008, .003);
    const curM = M.memo('kitchen_curtain', () => new THREE.MeshStandardMaterial({ color: C('#f7c520'), roughness: .85, side: THREE.DoubleSide, vertexColors: true, emissive: C('#f0a800'), emissiveIntensity: .3 }));   // yellow fabric is translucent: it glows slightly
    for (const [z0, z1, sd] of [[W.z0 - .30, W.z0 + .15, 1], [W.z1 - .15, W.z1 + .30, 2]]) { const m = new THREE.Mesh(curtainGeo(z0, z1, rodY - .012, W.y0 - .2, rodX, sd), curM); m.castShadow = m.receiveShadow = true; g.add(m); }
    const out = new THREE.Mesh(new THREE.PlaneGeometry(5, 4.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.8, 3.6, 3.1) })); out.rotation.y = -PI / 2; out.position.set(D.x1 + .9, 1.6, WZ); out.name = 'outside'; g.add(out); }

  // ── counter along the -Z wall: cabinets, worktop, sink, cooker with kettle, splashback, wall cabinets, hood, fridge ──
  const zc = D.z0, zf = -1.12, yb = .10, yt = .86;
  // cabinet front: panel + frame + brass handle
  const front = (x0, x1, y0, y1, knob, z0 = zf) => { const a = x0 + .004, b = x1 - .004, c = y0 + .004, d = y1 - .004, z = z0 + .016, fw = .055;
    K.b(cabM, a, b, c, d, z0, z, .004);
    if (d - c > .2) { K.b(cabM, a, b, d - fw, d, z, z + .007, .003); K.b(cabM, a, b, c, c + fw, z, z + .007, .003); K.b(cabM, a, a + fw, c + fw, d - fw, z, z + .007, .003); K.b(cabM, b - fw, b, c + fw, d - fw, z, z + .007, .003); }
    if (knob) { K.add(brass, new THREE.SphereGeometry(.017, 14, 10).translate(knob[0], knob[1], z + .032)); K.cyl(brass, .007, .009, .024, knob[0], knob[1], z + .014, 'z', 10); } };
  const base = (x0, x1, kind, top = yt) => { const m = (x0 + x1) / 2; K.b(cabM, x0, x1, yb, top, zc, zf, .003); K.b(toeM, x0, x1, 0, yb, zc, zf - .05, .003);   // top: the cabinet under the sink is lower (basin)
    if (kind === 'drawers') for (const [c, d] of [[yb, .36], [.36, .61], [.61, yt]]) front(x0, x1, c, d, [m, (c + d) / 2]);
    else if (kind === 'double') { front(x0, m, yb, yt, [m - .05, yt - .12]); front(m, x1, yb, yt, [m + .05, yt - .12]); }
    else { front(x0, x1, .68, yt, [m, .77]); front(x0, x1, yb, .68, [kind === 'L' ? x0 + .06 : x1 - .06, .58]); } };
  for (const [x0, x1, kind, top] of [[-2.6, -2.0, 'R'], [-2.0, -1.4, 'drawers'], [-1.4, -.7, 'double'], [-.7, -.1, 'L'], [-.1, .5, 'drawers'], [.5, 1.1, 'R'], [1.86, 2.76, 'double', .72]]) base(x0, x1, kind, top);
  const upper = (x0, x1, n) => { K.b(cabM, x0, x1, 1.42, 2.14, zc, -1.38, .003); const w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * w; front(a, a + w, 1.42, 2.14, [i % 2 ? a + .06 : a + w - .06, 1.52], -1.38); } };
  upper(-2.6, 1.0, 6); upper(1.96, 2.76, 2);
  K.b(splashM, -2.62, 2.8, .90, 1.42, zc, zc + .012, .002);
  // worktop (beech butcher block, slats along the counter); cut out at the sink
  const wt = (x0, x1, z0, z1) => K.b(woodM, x0, x1, yt, .90, z0, z1, .004, true), SK = { x0: 2.03, x1: 2.59, z0: -1.56, z1: -1.22 };
  wt(-2.62, 1.1, zc, -1.08); wt(1.86, SK.x0, zc, -1.08); wt(SK.x1, 2.76, zc, -1.08); wt(SK.x0, SK.x1, zc, SK.z0); wt(SK.x0, SK.x1, SK.z1, -1.08);
  // sink: stainless basin with rim, tap
  { const { x0, x1, z0, z1 } = SK, y0 = .73, y1 = .906, w = .014;
    K.b(steelM, x0, x1, y0, y0 + w, z0, z1, .003); K.b(steelM, x0, x0 + w, y0, y1, z0, z1, .003); K.b(steelM, x1 - w, x1, y0, y1, z0, z1, .003); K.b(steelM, x0, x1, y0, y1, z0, z0 + w, .003); K.b(steelM, x0, x1, y0, y1, z1 - w, z1, .003);
    K.b(steelM, x0 - .03, x1 + .03, .90, y1, z0 - .03, z0 + .004, .003); K.b(steelM, x0 - .03, x1 + .03, .90, y1, z1 - .004, z1 + .03, .003); K.b(steelM, x0 - .03, x0 + .004, .90, y1, z0, z1, .003); K.b(steelM, x1 - .004, x1 + .03, .90, y1, z0, z1, .003);
    K.cyl(toeM, .025, .025, .004, (x0 + x1) / 2, y0 + w + .002, (z0 + z1) / 2, 'y', 16);
    const tx = (x0 + x1) / 2, tz = z0 - .05; K.cyl(chrome, .024, .028, .045, tx, .928, tz, 'y', 18); K.add(chrome, G.tube([[tx, .93, tz], [tx, 1.17, tz], [tx, 1.25, tz + .035], [tx, 1.27, tz + .1], [tx, 1.235, tz + .16], [tx, 1.19, tz + .165]], .011, 12));
    K.b(chrome, tx + .03, tx + .085, .945, .962, tz - .008, tz + .008, .004); }
  // cooker 1.10-1.86: white enamel, black hob, oven with glass door, knobs, burners with grates
  { const x0 = 1.1, x1 = 1.86, xm = (x0 + x1) / 2, z1 = -1.10;
    K.b(enamel, x0 + .004, x1 - .004, .08, .895, zc, z1, .012); K.b(toeM, x0 + .02, x1 - .02, 0, .08, zc, z1 - .04, .003); K.b(black, x0 + .004, x1 - .004, .895, .912, zc + .05, z1 + .005, .006); K.b(enamel, x0 + .004, x1 - .004, .895, 1.03, zc + .012, zc + .06, .01);
    K.b(enamel, x0 + .03, x1 - .03, .16, .74, z1, z1 + .022, .012); K.b(darkGlass, x0 + .12, x1 - .12, .30, .62, z1 + .018, z1 + .027, .006);
    K.cyl(chrome, .011, .011, x1 - x0 - .14, xm, .70, z1 + .062, 'x', 12); for (const s of [-1, 1]) K.cyl(chrome, .007, .007, .044, xm + s * .28, .70, z1 + .04, 'z', 8);
    for (let i = 0; i < 5; i++) K.cyl(black, .024, .021, .026, x0 + .14 + i * .12, .815, z1 + .013, 'z', 16);
    for (const [bx, bz] of [[x0 + .2, -1.27], [x1 - .2, -1.27], [x0 + .2, -1.5], [x1 - .2, -1.5]]) { K.cyl(steelM, .05, .055, .012, bx, .918, bz, 'y', 20); K.add(black, new THREE.TorusGeometry(.085, .007, 6, 24).rotateX(PI / 2).translate(bx, .934, bz));
      for (const a of [0, PI / 2]) K.add(black, new THREE.BoxGeometry(.2, .008, .012).rotateY(a).translate(bx, .934, bz)); }
    kettle(K, red, black, x0 + .2, .94, -1.27, -1.115);
    K.b(steelM, x0, x1, 1.50, 1.60, zc, -1.2, .012); K.b(steelM, xm - .14, xm + .14, 1.60, D.h, zc, -1.44, .006); }
  // fridge in the corner by the window
  { const x0 = 2.80, x1 = 3.48, z1 = -1.06; K.b(enamel, x0, x1, .03, 1.18, zc, z1, .03); K.b(enamel, x0, x1, 1.192, 1.72, zc, z1, .03); K.b(toeM, x0 + .03, x1 - .03, 0, .04, zc, z1 - .04, .003); K.b(toeM, x0 + .012, x1 - .012, 1.17, 1.2, zc, z1 - .025, .003);
    for (const [a, b] of [[.74, 1.1], [1.27, 1.52]]) { K.cyl(chrome, .012, .012, b - a, x0 + .07, (a + b) / 2, z1 + .04, 'y', 12); for (const y of [a + .03, b - .03]) K.cyl(chrome, .007, .007, .04, x0 + .07, y, z1 + .02, 'z', 8); } }
  // jars, stack of plates, fruit bowl on the worktop
  const jar = (mat, x, z, r, h) => { K.lathe(mat, [[0, 0], [r - .004, 0], [r, .008], [r, h - .008], [r - .006, h]], x, .90, z); K.lathe(woodM, [[r - .01, h], [r - .008, h + .02], [r - .02, h + .028], [0, h + .028]], x, .90, z); };
  jar(tealM, .60, -1.5, .06, .22); jar(mustard, .76, -1.52, .054, .17); jar(lac('creamJar', '#f1e8d2', { roughness: .3, clearcoat: 1 }), .92, -1.5, .048, .13);
  const plate = (x, y, z) => K.lathe(plateM, [[0, 0], [.065, 0], [.12, .014], [.123, .018], [.066, .007], [0, .007]], x, y, z, 32);
  for (let i = 0; i < 6; i++) plate(.80, .90 + i * .011, -1.27);
  K.lathe(tealM, [[0, 0], [.06, 0], [.13, .06], [.14, .078], [.132, .078], [.058, .012], [0, .012]], -1.72, .90, -1.36, 32);
  for (const [dx, dz, dy, m] of [[-.045, -.02, .05, orange], [.045, -.03, .05, orange], [0, .05, .052, orange], [.005, 0, .105, red]]) K.add(m, new THREE.SphereGeometry(.04, 16, 12).translate(-1.72 + dx, .90 + dy, -1.36 + dz));

  // ── table with two chairs by the +Z wall, near the window ──
  { const x0 = 2.3, x1 = 3.1, z0 = .86, z1 = 1.64, yT = .74, a = .07;
    K.b(woodM, x0, x1, yT - .035, yT, z0, z1, .012, true);
    K.b(woodM, x0 + a, x1 - a, yT - .115, yT - .035, z0 + a, z0 + a + .02); K.b(woodM, x0 + a, x1 - a, yT - .115, yT - .035, z1 - a - .02, z1 - a); K.b(woodM, x0 + a, x0 + a + .02, yT - .115, yT - .035, z0 + a, z1 - a); K.b(woodM, x1 - a - .02, x1 - a, yT - .115, yT - .035, z0 + a, z1 - a);
    for (const cx of [x0 + a, x1 - a]) for (const cz of [z0 + a, z1 - a]) K.b(woodM, cx - .026, cx + .026, 0, yT - .035, cz - .026, cz + .026, .008);
    chair(K, woodM, 1.95, 1.25, PI / 2); chair(K, woodM, 2.7, .62, 0);
    plate(2.52, yT, 1.22); plate(2.84, yT, 1.04); K.lathe(mustard, [[0, 0], [.036, 0], [.04, .008], [.04, .085], [.034, .085], [.034, .012], [0, .012]], 2.92, yT, 1.4, 24);
    K.lathe(red, [[0, 0], [.034, 0], [.038, .008], [.038, .075], [.03, .082]], 2.6, yT, 1.46, 24); K.lathe(plateM, [[.03, .082], [.032, .1], [0, .1]], 2.6, yT, 1.46, 24); }
  K.into(g);

  // ── floor: 0.45 m checkerboard with planar reflection ──
  const ft = floorTex(), floorM = new THREE.MeshStandardMaterial({ map: ft.map, normalMap: ft.normalMap, roughnessMap: ft.roughnessMap, roughness: 1, metalness: 0 });
  const fg = new THREE.PlaneGeometry(D.x1 - xb + .1, D.z1 - D.z0 + .1).rotateX(-PI / 2).translate((D.x1 + xb) / 2 + .05, 0, 0);
  { const p = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - D.x1) / (2 * TILE), (p.getZ(i) - TILE / 2) / (2 * TILE)); }
  const FU = { tRefl: { value: ctx.reflector.texture }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } };
  floorM.onBeforeCompile = sh => { Object.assign(sh.uniforms, FU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKL; varying vec4 vKR; uniform mat4 uReflM;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvKL = transformed; vKR = uReflM * vec4(transformed, 1.);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKL; varying vec4 vKR; uniform sampler2D tRefl; uniform float uReflOn;\nfloat kh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= 1. - uReflOn;')
      .replace('#include <opaque_fragment>', `{ float kNV = clamp(dot(normal, normalize(vViewPosition)), 0., 1.); vec2 kId = floor((vKL.xz - vec2(${D.x1.toFixed(3)}, ${(TILE / 2).toFixed(4)})) / ${TILE.toFixed(3)});
        vec2 kuv = vKR.xy / vKR.w + (vec2(kh(kId), kh(kId + 31.7)) - .5) * .011 + (normal.xy - normalize(vNormal).xy) * .25;        // tile tilt + bevelled edge shift the reflection
        vec3 kr = vec3(0.); float kw = 0.;
        float kj = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;
        for (int i = -6; i <= 6; i++) { float fi = (float(i) + kj) / 6., w = exp(-fi * fi * 2.2); kr += min(texture2D(tRefl, kuv + vec2(0., fi * .019)).rgb, vec3(12.)) * w; kw += w; }   // vertical smear of the reflection (glossy, not mirror-like glaze)
        float kF = (.04 + .80 * pow(1. - kNV, 4.4)) * (1. - smoothstep(.22, .55, roughnessFactor)) * uReflOn;
        outgoingLight = outgoingLight * (1. - .6 * kF) + kr / kw * kF; }
      #include <opaque_fragment>`); };
  const floor = new THREE.Mesh(fg, floorM); floor.receiveShadow = true; floor.name = 'floor'; g.add(floor);
  // window light falloff: each kitchen material's colour fades with distance from the window (room darker near the camera, bright by the window). The environment light is uniform everywhere; this adds depth.
  const lit = m => { if (m.userData.kitchenLit) return m; m.userData.kitchenLit = true; const prev = m.onBeforeCompile, isFloor = m === floorM;
    m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKP = transformed;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vKP;\nfloat kfall(vec3 p){ float d = distance(p, vec3(${D.x1.toFixed(2)}, 1.5, ${WZ.toFixed(2)})); return mix(.5, 1.06, 1. / (1. + d * d / 22.)); }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= kfall(vKP);'); };
    m.customProgramCacheKey = () => 'kitchenLit' + (isFloor ? 'Floor' : ''); return m; };
  g.traverse(m => { if (m.isMesh && m.material.isMeshStandardMaterial) lit(m.material); });
  floor.onBeforeRender = () => { FU.uReflM.value.multiplyMatrices(ctx.reflector.textureMatrix, floor.matrixWorld); };
  const plane = { y: () => ORIGIN.y, hide: [floor] };
  const refl = on => { const P = ctx.reflector.planes, i = P.indexOf(plane); if (on && i < 0) P.unshift(plane); if (!on && i >= 0) P.splice(i, 1); FU.uReflOn.value = on ? 1 : 0; };
  ctx.onState.push(n => refl(n === 'kitchen'));

  // ── sun shaft from the window: slices parallel to the window with soft edges, summed additively (dust in the light). Destination alpha is untouched. ──
  const sun = L.STATES.kitchen.sun, shaftM = (() => { const n = 64, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + .5) / n, v = (y + .5) / n, a = sst(0, .24, u) * sst(0, .24, 1 - u) * sst(0, .24, v) * sst(0, .24, 1 - v) * 255, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = a; d[i + 3] = 255; }
    const tx = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
    return new THREE.MeshBasicMaterial({ map: tx, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); })();
  const SHAFT = [1.0, .86, .60], shaft = (() => { const list = [], w = (W.z1 - W.z0 - .24) * 1.3, h = (W.y1 - W.y0 - .08) * 1.3, yc = (W.y0 + W.y1) / 2, step = .11, len = 4.7;
    for (let dx = .12; dx < len; dx += step) { const ge = new THREE.PlaneGeometry(w, h).rotateY(-PI / 2).translate(D.x1 - dx, yc - dx * sun.y / sun.x, WZ - dx * sun.z / sun.x), k = Math.pow(1 - dx / (len + .4), .7) * sst(0, .5, dx);
      ge.setAttribute('color', new THREE.Float32BufferAttribute(new Array(12).fill(k), 3)); list.push(ge); }
    const m = new THREE.Mesh(G.merge(list), shaftM); m.renderOrder = 5; m.name = 'shaft'; g.add(m); return m; })();
  const setShaft = k => { shaftM.color.setRGB(SHAFT[0] * .012 * k, SHAFT[1] * .012 * k, SHAFT[2] * .012 * k); shaft.visible = k > .001; }; setShaft(o.shaft ?? 1);

  const env = roomEnv(ctx); ctx.envs.kitchen = env;
  const at = (x = 0, y = 0, z = 0) => new THREE.Vector3(ORIGIN.x + x, ORIGIN.y + y, ORIGIN.z + z), W3 = c => ({ pos: at(...c.pos).toArray(), look: at(...c.look).toArray(), fov: c.fov });
  const api = { group: g, floor, floorY: ORIGIN.y, spot: at(...SPOT), cam: W3(CAM), camWide: W3(CAM_WIDE), at,
    set(p = {}) { if (p.shaft !== undefined) setShaft(p.shaft); },
    state(name = 'kitchen') { ctx.envs.kitchen = env; ctx.setState(name, false, true); refl(name === 'kitchen'); if (name === 'kitchen') api.shadowAt(); },
    // shadow map covers only the room (2 mm per texel at 4096): call AFTER ctx.setState if a film calls it itself
    shadowAt() { const s = ctx.sun, c = s.shadow.camera, h = 3.8; ctx.setShadowCenter(ORIGIN.x + SHC[0], ORIGIN.z + SHC[2]); s.target.position.copy(at(...SHC)); s.position.copy(ctx.sunDir).multiplyScalar(110).add(s.target.position);
      s.target.updateMatrixWorld(); s.updateMatrixWorld(); Object.assign(c, { left: -h, right: h, top: h, bottom: -h, near: 103, far: 117 }); c.updateProjectionMatrix(); s.shadow.bias = -.0004; s.shadow.normalBias = .008; } };
  api.buildMs = Math.round(performance.now() - T0); return api;
}

// demo: ?m=sets/kitchen&v=0 main shot · v=1 whole room (time t >= 1 switches to the next view: v + floor(t)) · &p=1 placeholder figure at the spot
export async function demo(ctx) {
  const k = await build(ctx), v = Math.max(0, Math.min(1, Math.floor(+(ctx.Q.get('v') || 0)))), V = [k.cam, k.camWide]; k.state();
  if (ctx.Q.get('p') === '1') { const fig = new THREE.Group(), bm = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.19, .46, 6, 20).scale(1, 1, .02), bm(.10, .42, .40)), head = new THREE.Mesh(new THREE.CircleGeometry(.25, 32), bm(1.6, 1.6, 1.6));
    body.position.y = .92; head.position.set(0, 1.45, .012); fig.add(body, head); for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.PlaneGeometry(.07, .56), bm(.10, .42, .40)); leg.position.set(s * .1, .28, 0); fig.add(leg); }
    fig.traverse(m => { if (m.isMesh) m.castShadow = true; }); fig.position.copy(k.spot); fig.rotation.y = -PI / 2; ctx.scene.add(fig); }
  window.KITCHEN_INFO = { buildMs: k.buildMs, spot: k.spot.toArray(), cam: k.cam, camWide: k.camWide };
  return { dur: 2 - v, update(t) { const w = V[Math.min(1, v + Math.floor(t + 1e-6))]; ctx.setCam(w.pos, w.look, w.fov); ctx.setFocus(4, { max: 0 }); } };
}
