// props/corner_grocery_inside.js: the two rooms of the corner grocery: the sales floor (counter, wall shelves with their goods, gondola, refrigerator, ladder, lamps, signs) and the stock room.
// The joinery comes from Blender (sz/ours/blender/corner_grocery_inside.py → corner_grocery_inside_mesh.js), the goods from shop_goods.js, walls, floors, lettering and light from here.
//   const I = await inside(ctx, K);        fills K (corner_grocery_kit.js); call it before K.flush()
//   I.mirror(on)                           the tiled floor mirrors the room: on for a view inside, off for the street (one mirrored height at a time in the whole scene)
//   const sun = sunIn(ctx, K);             the target's light. sun('sales floor' | 'stock room' | null): light state, low warm sun through a barred window with leaves, shadow map on that room; null = off
//   VIEWS_IN, WALK_IN                      the cameras of the target pictures 2_inside and 4_stockroom (and two more); a walk through both rooms
// The counter's machines (register, scale, mill) are placed by corner_grocery.js: PLAN.REGISTER, PLAN.SCALE, PLAN.MILL are kept free.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLAN } from './corner_grocery_kit.js';
import { DIM } from './corner_grocery_dims.js';
import { HEAD, DATA } from './corner_grocery_inside_mesh.js';
import { unpack } from '../lib/meshpack.js';
import { sunThrough, roomLight, shadowAt } from '../lib/stage.js';
const { G, rng } = M, PI = Math.PI, RAD = PI / 180, { X, D, F, C, PART } = DIM, BACK = -D + .2, SD = PLAN.STOCK, BD = PLAN.REAR, KY = PLAN.COUNTER.y;
const V = (...a) => new THREE.Vector3(...a);

// a flat wall, floor or ceiling as a grid whose corners know how near the next surface is (aAge: grime gathers along the edges), with holes [u0, u1, v0, v1].
// at(u, v) → [x, y, z]; the normal is u × v of it; near: distances to the neighbours as functions of (u, v); lumps: how far (m) an old plasterer's hand strays
function sheet(u0, u1, v0, v1, at, { holes = [], step = .3, near = [], reach = .22, dirt = .75, lumps = 0, flip = false } = {}) {
  const cuts = (a, b, own) => { const q = [a, b, ...own.filter(v => v > a && v < b)].sort((x, y) => x - y), r = []; for (let i = 0; i < q.length - 1; i++) { const n = Math.max(1, Math.round((q[i + 1] - q[i]) / step)); for (let k = 0; k < n; k++) r.push(q[i] + (q[i + 1] - q[i]) * k / n); } r.push(b); return r; };
  const edge = [.05, .14, reach], U = cuts(u0, u1, [...holes.flatMap(h => [h[0], h[1]]), ...edge.flatMap(e => [u0 + e, u1 - e])]), W = cuts(v0, v1, [...holes.flatMap(h => [h[2], h[3]]), ...edge.flatMap(e => [v0 + e, v1 - e])]), P = [], T = [], A = [], I = [], n = U.length;
  const o = V(...at(u0, v0)), N = V(...at(u1, v0)).sub(o).cross(V(...at(u0, v1)).sub(o)).normalize(); if (flip) N.negate();
  for (const v of W) for (const u of U) { const p = V(...at(u, v)); if (lumps) p.addScaledVector(N, lumps * (M.vnoise(u * 1.3 + 7, v * 1.3 + 3) + .5 * M.vnoise(u * 3.1, v * 3.1 + 9) - .75)); P.push(...p.toArray()); T.push(u, v); let k = 1; for (const f of near) k *= 1 - dirt * Math.exp(-Math.max(0, f(u, v)) / (reach * .45)); A.push(k, 0); }
  for (let j = 0; j < W.length - 1; j++) for (let i = 0; i < n - 1; i++) { const u = (U[i] + U[i + 1]) / 2, v = (W[j] + W[j + 1]) / 2; if (holes.some(h => u > h[0] && u < h[1] && v > h[2] && v < h[3])) continue; const a = j * n + i, q = flip ? [a, a + n, a + 1, a + 1, a + n, a + n + 1] : [a, a + 1, a + n, a + 1, a + n + 1, a + n]; I.push(...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aAge', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals(); g.userData.uv = true; return g;
}

export async function inside(ctx, K) {
  const { put, open, sections, fixed, drawn, group } = K, S = K.surfaces, T = await K.stock();
  const green = S.paint_wood('#27503f', { wear: .16, gloss: .55 }), cream = S.paint('#ddd0b8', { wear: .05, gloss: .45 }), red = S.paint('#8e2a22', { wear: .45, gloss: .7 }), wallM = S.plaster.clone(); wallM.color.multiply(new THREE.Color('#f7e3dc').multiplyScalar(1.45));
  // the shop's woods: the library's, a warmer red-brown and a little lighter (the target's counter, shelves and floor)
  const warm = (m, r, g, b) => { const c = m.clone(); c.color.multiply(new THREE.Color(r, g, b)); return c; }, W = { oak: warm(S.oak, 1.38, .98, .80), oak_dark: warm(S.oak_dark, 1.75, 1.12, .82), walnut: warm(S.walnut, 1.6, 1.08, .84), floor: warm(S.oak, 1.15, .74, .56) };
  const opal = new THREE.MeshStandardMaterial({ color: '#4a4238', emissive: '#ffcf98', emissiveIntensity: 1, roughness: .28 }), bulb = new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffd08a', emissiveIntensity: 6, roughness: .3 }); K.glow(opal, .04, .62); K.glow(bulb, .1, 2.4);
  const mats = { walnut: W.walnut, oak: W.oak, oak_dark: W.oak_dark, pine_raw: S.pine_raw, green, cream, satin: warm(S.satin, 1.3, 1.12, .85), nickel: S.nickel, iron: S.iron, cast_iron: S.cast_iron, black: S.enamel_black, white: S.enamel_white, rubber: S.rubber, slot: S.slot, glass: S.glass, kraft: S.kraft, tin: S.pressed_tin, coneenamel: S.paint('#234a3c', { wear: .3, gloss: .8 }), opal, bulb };
  const pine = warm(S.pine_raw, 1.2, .92, .70), mesh = (n, geo, mat) => { if (mat === S.pine_raw) mat = pine; const m = new THREE.Mesh(geo, mat); m.name = n; m.castShadow = !mat.transparent; m.receiveShadow = true; if (mat.transparent) m.renderOrder = 2; group.add(m); return m; };

  // ── the Blender pack: named parts stand where they belong; a 'proto' is taken out and set up as often as it is needed ──
  const pack = new THREE.Group(); pack.name = 'pack'; const { nodes } = unpack({ HEAD, DATA }, mats, pack), proto = {};
  for (const m of [...pack.children]) { if (m.name.startsWith('proto ')) { (proto[m.name.slice(6)] ??= []).push(m); m.geometry.computeBoundingBox(); } else group.add(m); }
  const ZERO = { tin: [0, 40, 0], 'wall board': [30, 0, 40], barrel: [0, 60, 0], 'barrel hoops': [0, 60, 0], lamp: [0, 50, 0], 'lamp shade': [0, 50, 0], 'lamp bulb': [0, 50, 0], cone: [1, 50, 0], 'shelf bay': [20, 0, 0] };   // where the script built it
  const R = rng(1932), one = (p, n, spots, { shift = true } = {}) => { for (const m of proto[p] || []) { const g0 = m.geometry.clone().translate(...ZERO[p].map(v => -v)), L = spots.map(([x, y, z, ry = 0, sy = 1]) => { const g = g0.clone(); if (sy !== 1) g.scale(1, sy, 1); g.rotateY(ry).translate(x, y, z); const uv = g.attributes.uv, a = shift ? R() * 5 : 0, b = shift ? R() * 5 : 0; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + a, uv.getY(i) * sy + b); return g; }); mesh(n, mergeGeometries(L, false), m.material); } };

  // the counter's cream panels lie deep in their mouldings: painted boards that are wiped every day keep their grime in the corners only
  for (const m of group.children) if (m.name === 'counter boards') { const a = m.geometry.attributes.aAge; for (let i = 0; i < a.count; i++) a.setX(i, .72 + .28 * a.getX(i)); }

  // the refrigerator's doors are one door hung three times, the wall board's irons one bracket under three places
  for (const j of [2, 3]) { const d = nodes['refrigerator door 1'].clone(true); d.name = `refrigerator door ${j}`; d.position.z += (j - 1) * (3.1 - .12) / 3; nodes[d.name] = d; }
  for (const m of group.children.filter(q => q.name === 'rack irons')) for (const dx of [1.05, 2.12]) { const c = m.clone(); c.position.x += dx; group.add(c); }

  // ── walls, floors, ceilings ──
  const wall = { step: .45, lumps: .007 }, up = v => v - F, down = v => C - v;
  for (const s of [-1, 1]) {
    const side = (a, b) => sheet(a, b, F - .02, C + .02, (z, y) => [s * X, y, z], { ...wall, flip: s < 0, near: [(z, y) => up(y), (z, y) => down(y), z => Math.min(z - a, b === PART - .1 ? b - z : 9)] });
    mesh('plaster walls', side(PART, -.2), wallM); mesh('plaster walls', side(BACK, PART - .1), wallM);
  }
  const hole = [SD[0] - .015, SD[1] + .015, F - .02, SD[3] + .015], nearHole = h => (x, y) => Math.max(h[0] - x, x - h[1], y - h[3], 0);
  const ends = [(x, y) => up(y), (x, y) => down(y), x => X - Math.abs(x)];
  mesh('partition', sheet(-X, X, F - .02, C + .02, (x, y) => [x, y, PART], { ...wall, holes: [hole], near: ends }), wallM);
  mesh('partition', sheet(-X, X, F - .02, C + .02, (x, y) => [x, y, PART - .1], { ...wall, flip: true, holes: [hole], near: ends }), wallM);
  mesh('plaster walls', sheet(-X, X, F - .02, C + .02, (x, y) => [x, y, BACK], { ...wall, holes: [[BD[0], BD[1], F - .02, BD[3]]], near: [...ends, nearHole(BD)] }), wallM);
  { const [a, b, , h] = BD; for (const g of [K.span(a - .002, a, F, h, BACK - .08, BACK, .0005), K.span(b, b + .002, F, h, BACK - .08, BACK, .0005), K.span(a, b, h, h + .002, BACK - .08, BACK, .0005)]) put('rear reveal', S.plaster, g); }
  // the tiled floor: cooler and duller along the walls, the counter and the shelves, where no foot polishes it
  const CO = PLAN.COUNTER, box = (x0, x1, z0, z1) => (x, z) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0));
  const tiles = mesh('linoleum floor', sheet(-X, X, PART - .05, -.2, (x, z) => [x, F, z], { step: .2, flip: true, dirt: .6, reach: .16, near: [x => X - Math.abs(x), (x, z) => z - PART, box(CO.x0, CO.x1 - .04, CO.z0, CO.z1), box(-X, -X + .32, -8.6, -1.5), box(X - .32, X, -5, -1.5), box(X - .78, X, -8.35, -5.25), box(.29, 1.21, -7.1, -3.1)] }), S.tile_floor); tiles.castShadow = false;
  const entry = mesh('linoleum floor', sheet(-.62, .62, DIM.DOOR_Z, -.2, (x, z) => [x, F - .001, z], { flip: true }), S.tile_floor); entry.visible = false; entry.removeFromParent();   // the main sheet reaches the front already
  put('floor bed', S.concrete, K.span(-X, X, .02, F - .004, PART - .05, -.2, .001)); put('stock floor bed', S.slot, K.span(-X, X, .02, F - .03, BACK, PART - .05, .001));
  const Rf = S.mirror ? S.mirror(tiles, { base: .07, edge: .62, blur: .018 }) : { on() {} };
  // wide planks in the stock room, every board its own piece of wood, some a hair higher
  { const L = [], n = 42, w = 2 * X / n; for (let i = 0; i < n; i++) { const x = -X + i * w, cut = BACK + .35 + R() * 2.2, y = F - R() * .0022; for (const [a, b] of [[BACK, cut], [cut, PART - .05]]) { const g = K.span(x + .0012, x + w - .0012, F - .034, y - R() * .0012, a + .0012, b - .0012, .0034), uv = g.attributes.uv; G.boxUV(g, { off: [R() * 5, R() * 5] }); g.userData.uv = true; L.push(g); } } put('stock room floor', W.floor, ...L); }
  // the pressed ceiling on its bed, boards over the stock room
  put('ceiling bed', S.pressed_tin, K.span(-X, X, C - .003, C + .06, PART - .05, -.2, .001));
  { const L = []; for (let i = 0; i < 10; i++) for (let j = 0; j < 12; j++) L.push([-X + .36 + i * .72, C - .003, PART + .08 + .36 + j * .72]); one('tin', 'tin ceiling', L); }
  { const L = [], n = 38, w = 2 * X / n; for (let i = 0; i < n; i++) { const g = K.span(-X + i * w + .001, -X + (i + 1) * w - .001, C, C + .03, BACK, PART - .05, .004); G.boxUV(g, { off: [R() * 5, R() * 5] }); g.userData.uv = true; L.push(g); } put('stock room ceiling', S.pine_raw, ...L); }
  put('ceiling joists', S.pine_raw, ...[-11.2, -10.2].map(z => { const g = K.span(-X, X, C - .16, C, z - .035, z + .035, .006); return g; }));
  // tongue and groove boarding round the stock room, .115 a board
  { const L = [], h = 1.31 - F - .11, y = F + .11, w = .115; for (const [a, b] of [[-X, BD[0] - .12], [BD[1] + .12, X]]) { const n = Math.round((b - a) / w); for (let i = 0; i < n; i++) L.push([a + (i + .5) * (b - a) / n, y, BACK, 0, h]); } for (const s of [-1, 1]) { const n = Math.round((PART - .1 - BACK) / w); for (let i = 0; i < n; i++) L.push([s * X, y, BACK + (i + .5) * (PART - .1 - BACK) / n, -s * PI / 2, h]); } one('wall board', 'stock room boarding', L); }

  one('shelf bay', 'wall shelves', [...[0, 1, 2, 3, 4, 5].map(i => [-X, 0, -8.62 + (i + .5) * 7.12 / 6]), ...[0, 1, 2].map(i => [X, 0, -5.06 + (i + .5) * 3.56 / 3, PI])], { shift: true });

  // ── goods: things of shop_goods.js set down and baked into one mesh per name and material ──
  const bag = new Map(), m4 = new THREE.Matrix4();
  const settle = (n, o, x = 0, y = 0, z = 0, ry = 0) => { const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = ry; h.add(o); h.updateMatrixWorld(true); o.traverse(m => { if (!m.isMesh) return; const key = n + '|' + m.material.uuid; if (!bag.has(key)) bag.set(key, { n, mat: m.material, L: [] }); const L = bag.get(key).L; if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); L.push([m.geometry, m4.clone().premultiply(m.matrixWorld)]); } else L.push([m.geometry, m.matrixWorld.clone()]); }); };
  const bake = () => { for (const { n, mat, L } of bag.values()) { const g = mergeGeometries(L.map(([g0, q]) => { const g = new THREE.BufferGeometry(), cnt = g0.attributes.position.count; for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, g0.attributes[a].clone()); g.setAttribute('aAge', g0.attributes.aAge ? g0.attributes.aAge.clone() : new THREE.BufferAttribute(new Float32Array(cnt * 2).map((_, i) => i % 2 ? 0 : 1), 2)); g.setIndex(g0.index ? g0.index.clone() : [...Array(cnt).keys()]); if (q.determinant() < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; } return g.applyMatrix4(q); }), false); mesh(n, g, mat); } bag.clear(); };
  const LEVELS = [.46, .80, 1.14, 1.48, 1.82, 2.16], KINDS = [['packets'], ['tins', 'packets'], ['packets', 'packets', 'tins'], ['tins'], ['packets', 'tins'], ['packets']];
  let seed = 11; const row = (n, kinds, a, b, o) => settle(n, T.shelf_row(kinds, a, b, { seed: seed++, ...o }));
  for (const [s, za, zb, bays] of [[-1, -8.62, -1.5, 6], [1, -5.06, -1.5, 3]]) for (let i = 0; i < bays; i++) for (let l = 0; l < 6; l++) { const p = (zb - za) / bays, a = za + i * p + .034, b = za + (i + 1) * p - .034, x = s * (X - .30), k = KINDS[(l + (i % 2)) % 6]; row(k[0] === 'tins' ? 'canned goods' : 'packets', k, [x, LEVELS[l], s < 0 ? b : a], [x, LEVELS[l], s < 0 ? a : b], { depth: .25, height: l === 5 ? .25 : .30, full: true }); }
  for (const [off, y, d, h] of [[.43, .27, .17, .4], [.345, .72, .16, .38], [.26, 1.14, .2, .26]]) for (const s of [-1, 1]) for (const [a, b] of [[-7.08, -5.80], [-5.74, -4.46], [-4.40, -3.12]]) { const x = .75 + s * (off - .022); row('gondola goods', y < .5 ? ['cartons', 'packets'] : y < 1 ? ['packets', 'tins'] : ['tins'], [x, y, s > 0 ? b : a], [x, y, s > 0 ? a : b], { depth: d, height: h }); }

  // ── on the counter: sweet jars, a few tins; paper bags under it ──
  [['red', -5.98, -2.06], ['mixed', -5.77, -2.03], ['yellow', -5.565, -2.07]].forEach(([c, z, x]) => { const j = T.jar(c); j.name = 'candy jars'; j.position.set(x, KY, z); j.rotation.y = z * 7; group.add(j); });
  for (const [l, x, z, y] of [['oats', -2.42, -6.0, 0], ['tea', -2.40, -5.84, 0]]) settle('counter packets', T.carton_box(l), x, KY + y, z, PI / 2 + z);
  for (let i = 0; i < 5; i++) { const h = .10 + .03 * (i % 3); for (let q = 0; q < 4; q++) put('paper bags', S.kraft, K.block(.24, h / 4 - .002, .3, .003).rotateY((R() - .5) * .07).translate(-2.28, .526 + (q + .5) * h / 4, -6.4 + i * .85)); } fixed['jar lid'] = 'the glass lids stay on their jars; shop_goods.js lifts them where a story needs it';

  // ── the refrigerator's cold goods ──
  { const Z0 = -8.35, XF = X - .78, w = (3.1 - .12) / 3, bed = .505, back = (x, z) => { put('milk bottles', S.celluloid, G.lathe([[0, .003], [.036, .003], [.04, .008], [.04, .14], [.031, .174], [.0185, .2], [.0185, .222], [.021, .226], [.021, .236], [0, .237]], 14).translate(x, bed, z)); put('milk bottles', red, K.cyl(.0195, .004, x, bed + .239, z, 14)); },
      milk = (x, z) => x < XF + .2 ? settle('milk bottles', T.bottle_milk(), x, bed, z, x * 9 + z * 7) : back(x, z); for (let j = 0; j < 3; j++) { const a = Z0 + .06 + j * w; for (let i = 0; i < 9; i++) for (const x of [XF + .17, XF + .28, XF + .39]) if (!(i === 5 && j === 1 && x < XF + .2)) milk(x + R() * .008, a + .09 + i * (w - .18) / 8);
      for (let i = 0; i < 6; i++) for (let u = 0; u < 2 + (i + j) % 2; u++) put('butter and eggs', (i + j) % 3 ? S.paper : S.kraft, K.block(.2, .064, .11, .004).rotateY((R() - .5) * .08).translate(XF + .24, .99 + u * .066, a + .13 + i * .148)); }
    const rind = S.paint('#c98f3a', { wear: .1, gloss: .35 }), wheel = (r, h) => G.lathe([[0, 0], [r - .014, 0], [r - .004, .006], [r, .018], [r, h - .018], [r - .004, h - .006], [r - .014, h], [0, h]], 36); for (let j = 0; j < 3; j++) for (const [i, r, h] of [[0, .12, .1], [1, .095, .085], [2, .125, .11]]) put('cheese', i === 1 ? red : rind, wheel(r, h).translate(XF + .27, 1.457, Z0 + .06 + j * w + .19 + i * .3)); }

  // ── what works in here ──
  const hinge = (n, node, deg, dir, o) => { K.moves(n, node, (g, k) => { g.rotation.y = k * deg * dir * RAD; }); group.add(node); open({ name: n, kind: 'hinge', motion: 'swing', limits: { deg: [0, deg] }, axis: [0, 1, 0], ...o }); };
  hinge('stock room door', nodes['stock room door'], 95, 1, { outline: [[SD[0], F, PART - .095], [SD[1], F, PART - .095], [SD[1], SD[3], PART - .095], [SD[0], SD[3], PART - .095]], eye: [-.85, 1.6, PART + 1.5], inside: ['stock room floor', 'stock shelves', 'stock cartons', 'plaster walls', 'flour sacks', 'crates', 'stock room ceiling', 'barrels', 'stock room boarding', 'wall rack', 'oil cans'] });
  { const Z0 = -8.35, XF = X - .78, w = (3.1 - .12) / 3; for (let j = 0; j < 3; j++) { const a = Z0 + .06 + j * w, b = a + w; hinge(`refrigerator door ${j + 1}`, nodes[`refrigerator door ${j + 1}`], 95, -1, { outline: [[XF, .52, a + .04], [XF, .52, b - .04], [XF, 1.99, b - .04], [XF, 1.99, a + .04]], eye: [XF - 1.2, 1.4, (a + b) / 2], inside: ['milk bottles', 'butter and eggs', 'cheese', 'refrigerator shelves', 'refrigerator'] }); } }
  { const L = nodes['rolling ladder'], z = L.position.z; group.add(L); K.moves('rolling ladder', L, (g, k) => { g.position.z = z - 2.5 * k; }); open({ name: 'rolling ladder', kind: 'push', motion: 'slide', limits: { m: [0, 2.5] }, axis: [0, 0, -1] }); }
  { const W = nodes['hand truck wheels']; group.add(W); K.moves('hand truck wheels', W, (g, k) => { g.rotation.x = k * 2 * PI; }); open({ name: 'hand truck wheels', kind: 'turn', at: 'middle', motion: 'wheel', limits: { deg: [0, 360] }, axis: [1, 0, 0] }); }
  fixed['refrigerator grille'] = 'the air slots of the machine, screwed on'; fixed['rear reveal'] = 'plaster'; fixed['refrigerator'] = 'the case of the refrigerator';

  // ── signs and the plant beside them ──
  K.sign('price board', 1.95, .56, -2.30, 2.98, PART + .012, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#20402f'); g.addColorStop(1, '#17332a'); c.fillStyle = g; c.fillRect(0, 0, w, h); M.rng(3); K.text(c, 'FRESH EGGS  10¢', w / 2, h * .34, h * .34, '#e9dcb8', w * .86); K.text(c, 'COFFEE GROUND HERE', w / 2, h * .70, h * .235, '#d9a848', w * .86); });
  K.sign('dairy sign', 1.7, .34, X - .5, 2.52, -6.8, (c, w, h) => { c.fillStyle = '#e4d7b6'; c.fillRect(0, 0, w, h); K.text(c, 'COLD MILK', w / 2, h / 2 + 4, h * .62, '#24508a', w * .86); }, -PI / 2, { ground: '#24456b' });
  put('dairy sign posts', S.nickel, ...[-7.4, -6.2].map(z => K.cyl(.008, .3, X - .5, 2.32, z, 12)));
  { const p = T.plant_trailing(2); p.name = 'trailing plant'; p.position.set(-1.62, 2.462, PART + .125); p.rotation.y = .4; group.add(p); }

  // ── the stock room's things ──
  { const y = 1.80, z = BACK + .15; ['green', 'red', 'green', 'red'].forEach((c, i) => settle('oil cans', T.can_oil(c), -.80 + i * .245 + (i % 2) * .012, y, z + (i % 3) * .008, i * 1.1)); settle('stock cartons', T.carton(.36, .135, .22), .34, y, z, .03); settle('stock cartons', T.carton(.34, .105, .21), .33, y + .1355, z + .004, -.05); settle('stock cartons', T.carton(.26, .31, .2), .84, y, z - .01, -.04);
    const p = T.plant_trailing(5); p.name = 'trailing plant'; p.position.set(-1.17, y, z + .02); p.scale.setScalar(1.12); p.rotation.y = 1.1; group.add(p);
    // flour on pallets in front of the boarding, crates to its left
    const f1 = T.stack_flour(2, 2, 3), f2 = T.stack_flour(2, 3, 8); settle('flour sacks', f1, -.62, F, -11.52, .04); settle('flour sacks', f2, .66, F, -11.48, -.05);   // clear of the rear door's swing
    settle('crates', T.crate(.52, .32, .38), -1.78, F, -11.72, .08); settle('crates', T.crate(.52, .32, .38), -1.75, F + .322, -11.71, -.06); settle('crates', T.crate(.5, .3, .36, { fill: 'potato' }), -2.52, F, -11.66, .12);
    settle('broom', T.broom(), 1.55, F, -11.2, .3);
    for (const [s, z0, z1] of [[-1, BACK + .16, PART - .3], [1, BACK + 1.06, PART - .3]]) for (const [l, yy] of [.45, 1.0, 1.55].entries()) for (let q = z0 + .06; q < z1 - .32;) { const w = .27 + R() * .16, h = .22 + R() * .2; settle(l === 2 && R() < .4 ? 'crates' : 'stock cartons', l === 2 && R() < .4 ? T.crate(Math.max(.34, w), .24, .34) : T.carton(w, h, .34), s * (X - .30 + R() * .03), yy, q + w / 2, -s * PI / 2 + (R() - .5) * .1); q += w + .02 + R() * .07; }
    one('barrel', 'barrels', [[.62, F, -9.52, .3], [1.24, F, -9.55, 1.7]]); one('barrel hoops', 'barrel hoops', [[.62, F, -9.52, .3], [1.24, F, -9.55, 1.7]]); }
  bake();

  // ── lamps ──
  const shop = [[-.72, -5.9], [-.72, -2.6], [2.0, -4.6]]; for (const [p, n] of [['lamp', 'lamp rods'], ['lamp shade', 'opal lamps'], ['lamp bulb', 'opal lamps']]) one(p, n, shop.map(([x, z]) => [x, C - .032, z]), { shift: false }); put('stock room bulb', S.rubber, K.cyl(.0045, .29, -.2, C - .155, -10.6, 10)); one('cone', 'stock room bulb', [[-.2, C - .002, -10.6]], { shift: false }); one('lamp bulb', 'stock room bulb', [[-.2, C + .245, -10.6]], { shift: false });
  for (const [x, z, y, p] of [...shop.map(([x, z]) => [x, z, C - .82, 7]), [-.2, -10.6, C - .62, 3.4]]) { const l = new THREE.PointLight(new THREE.Color(1, .77, .58), 0, 8, 1.9); l.position.set(x, y, z); group.add(l); K.lamp(l, p); }
  { const l = new THREE.PointLight(new THREE.Color(1, .84, .68), 0, 7, 1.6); l.position.set(-1.35, 1.75, -6.2); group.add(l); K.lamp(l, 4.5); }   // the sunlit floor's light thrown back on the shelves behind the counter

  sections.push({ name: 'sales floor', box: [[-X, F, PART], [X, C, DIM.DOOR_Z]], eyes: [[-.95, 1.6, -3.2], [2.0, 1.7, -4.2]], parts: ['linoleum floor', 'tin ceiling', 'service counter', 'service counter front', 'cash register', 'counter scale', 'coffee mill', 'wall shelves', 'canned goods', 'packets', 'gondola', 'gondola goods', 'refrigerator', 'rolling ladder', 'opal lamps', 'price board', 'stock room door', 'candy jars'] },
    { name: 'stock room', box: [[-X, F, BACK], [X, C, PART - .1]], eye: [-.4, 1.6, -10.5], parts: ['stock room floor', 'stock room ceiling', 'stock room boarding', 'stock shelves', 'stock cartons', 'flour sacks', 'crates', 'barrels', 'hand truck', 'wall rack', 'oil cans', 'rear door', 'stock room bulb', 'partition'] });
  drawn['linoleum floor'] = 'a thin sheet of linoleum glued to its bed'; drawn['price board'] = drawn['dairy sign'] = 'painted lettering';
  return { mirror: on => Rf.on(on !== false), tiles };
}

// ── the light of the target ──
const SUN = { 'sales floor': { dir: [.40, .36, .84], c: [-1.0, 1.2, -6], half: 5.4 }, 'stock room': { dir: [-.60, .44, .67], c: [-.2, 1.2, -10.8], half: 2.9 } };
export function sunIn(ctx, K) {
  const g = {}, shell = /^(plaster walls|partition|tin ceiling|ceiling|floor bed|stock room ceiling|linoleum|stand-in|brick|roof)/;
  g['sales floor'] = sunThrough(ctx, { at: [-1.62, 1.75, PART], w: .95, h: 1.15, bars: [2, 2], bar: .05, leaves: .55, dir: SUN['sales floor'].dir, dist: 10.6, seed: 5, parent: K.group, also: [{ at: [-1.95, .8, -5.0], w: .7, h: 1.0, bars: [1, 2] }, { at: [-.75, F, -5.2], w: .8, h: 1.5, bars: [2, 3] }, { at: [-.2, F, -7.4], w: .7, h: .8, bars: [2, 2] }, { at: [-3.2, 1.9, -7.6], w: .7, h: .9, bars: [2, 2] }] });
  g['stock room'] = sunThrough(ctx, { at: [-.02, 2.35, BACK], w: 1.1, h: 1.15, bars: [2, 2], bar: .13, leaves: .12, dir: SUN['stock room'].dir, dist: 5.2, seed: 9, parent: K.group, also: [{ at: [-.3, F, -10.75], w: 1.3, h: .8, bars: [2, 1], bar: .1, leaves: .4 }, { at: [.75, .5, -11.4], w: .6, h: .5, bars: [2, 1], leaves: .5 }] });
  const cast = new Map(), wide = new THREE.Box3(); for (const k in g) g[k].visible = false;
  return room => {
    for (const k in g) g[k].visible = k === room;
    if (!room) { for (const [m, c] of cast) m.castShadow = c; cast.clear(); return; }
    // the sun comes through sunThrough's window only: walls, roof and the whole shop front let it pass
    K.group.updateMatrixWorld(true); K.group.traverse(m => { if (!m.isMesh || !m.castShadow || cast.has(m)) return; for (let q = m; q; q = q.parent) if (q === g['sales floor'] || q === g['stock room']) return; wide.setFromObject(m); if (shell.test(m.name) || wide.min.z > -.75 || wide.max.z < BACK || wide.min.y > C - .01 || wide.min.x > X || wide.max.x < -X || wide.max.y > C + .3) { cast.set(m, true); m.castShadow = false; } });
    const s = SUN[room], n = roomLight(ctx, { size: 3, sun: s.dir, name: room === 'stock room' ? 'grocery_stock' : 'grocery_shop' }); ctx.setState(n, false, true); shadowAt(ctx, s.c, s.half, { deep: 4 });
  };
}

// the cameras of the target (2_inside, 4_stockroom), the room's other side, the counter from near
export const VIEWS_IN = [
  { room: 'sales floor', pos: [0, 1.65, -2], look: [-3.03, 1.1, -9], fov: 60, open: { 'stock room door': .85 } }, { room: 'stock room', pos: [-.2, 1.45, -9.25], look: [-.05, 1.22, -12], fov: 62 },
  { room: 'sales floor', pos: [-1.2, 1.65, -8.3], look: [2.6, 1.3, -4.6], fov: 60 }, { room: 'sales floor', pos: [-.75, 1.5, -4.3], look: [-2.25, 1.0, -6.3], fov: 50 }];
export const WALK_IN = { for: .9, legs: [
  { name: 'counter', keys: [[0, .1, 1.62, -1.2, -1.2, 1.4, -4.6, 62], [2, -.5, 1.6, -2.8, -2.4, 1.3, -5.2, 62], [4, -1.0, 1.62, -4.9, -2.3, 1.3, -7.2, 60]] },
  { name: 'shelves and refrigerator', keys: [[4, 1.5, 1.65, -1.5, 2.7, 1.5, -4.2, 62], [6, 1.55, 1.62, -3.4, 3.0, 1.5, -5.2, 64], [8, 1.5, 1.6, -5.0, 2.9, 1.3, -6.8, 64], [10, 1.45, 1.6, -6.9, 2.8, 1.3, -8.3, 64]] },
  { name: 'stock room', keys: [[10, -.85, 1.62, -6.6, -.85, 1.4, -9.2, 58], [12, -.85, 1.6, -8.5, -.7, 1.35, -11, 62], [13.6, -.85, 1.6, -9.8, .2, 1.1, -11.6, 66], [15.4, .3, 1.6, -10.4, 2.6, .9, -11.6, 66], [17.4, .5, 1.6, -10.7, 1.9, 1.2, -12.1, 66]] }],
  at: { 'stock room door': 10.6 } };
