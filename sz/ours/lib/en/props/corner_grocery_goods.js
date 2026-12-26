// props/corner_grocery_goods.js: what fills the corner grocery: tins, packets and cartons on every shelf, the refrigerator's milk and cheese, the show behind the glass, the crates of greens at the step, the stock
// room's sacks, barrels and crates, and the counter's machines (cash_register.js, counter_scale.js, coffee_mill.js). The bare shop (corner_grocery.js build) is the library's model; this is called on it:
//   await furnish(ctx, S, { goods = true, machines = true })      once, right after build: everything rides on S.group; S.opens, S.sections, S.walk grow with it
// Every thing here is also a model of its own (grocery_part.js). The goods are about 780,000 triangles, the machines 162,000: a film that shows only the street may leave the machines out.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLAN } from './corner_grocery_kit.js';
import { DIM } from './corner_grocery_dims.js';
import * as register from './cash_register.js';
import * as scale from './counter_scale.js';
import * as mill from './coffee_mill.js';
const { G, rng } = M, PI = Math.PI, { X, D, F, C, PART } = DIM, BACK = -D + .2, KY = PLAN.COUNTER.y;

const MACHINES = [['cash register', PLAN.REGISTER, -PI / 2, {}, register], ['counter scale', PLAN.SCALE, -PI / 2, { rename: { 'rear door': 'scale door' } }, scale], ['coffee mill', PLAN.MILL, -PI / 2, {}, mill]];
// what the shop's rooms and doors show once it is filled
const SEEN = { 'sales floor': ['canned goods', 'packets', 'gondola goods', 'candy jars'], 'stock room': ['stock cartons', 'flour sacks', 'crates', 'barrels', 'oil cans'] };
const BEHIND = { 'front door': ['gondola goods', 'canned goods', 'packets'], 'rear door': ['stock cartons', 'barrels', 'crates'], 'stock room door': ['stock cartons', 'flour sacks', 'crates', 'barrels', 'oil cans'], ...Object.fromEntries([1, 2, 3].map(j => [`refrigerator door ${j}`, ['milk bottles', 'butter and eggs', 'cheese']])) };

// broad curled leaves round one plant's heart: [x, y, z], how many, how long
function leaves(at, n, len, seed) {
  const R = rng(seed), P = [], N = [], C0 = [], I = [], A = new THREE.Vector3(), B = new THREE.Vector3(), NN = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const a = i * 2.4 + R() * .5, up = .25 + 1.1 * (i / n) + R() * .15, l = len * (.7 + R() * .5) * (1 - .25 * i / n), wd = l * (.26 + R() * .1), base = P.length / 3, t = .55 + .5 * i / n + R() * .25;
    let r = .01, y = 0, an = up; for (let j = 0; j <= 4; j++) { const v = j / 4, hw = wd * Math.sin(PI * Math.min(1, .12 + .88 * v)) ** .8 * (j === 4 ? 0 : 1), cx = at[0] + Math.cos(a) * r, cz = at[2] + Math.sin(a) * r, cy = at[1] + y; for (const s of [-1, 0, 1]) { const li = Math.abs(s) * hw * .35 + .004 * Math.sin(j * 5 + i); P.push(cx - Math.sin(a) * hw * s, cy + li * Math.cos(an), cz + Math.cos(a) * hw * s); NN.set(-Math.cos(a) * Math.sin(an) + Math.sin(a) * s * .35, Math.cos(an), -Math.sin(a) * Math.sin(an) - Math.cos(a) * s * .35).normalize(); N.push(NN.x, NN.y, NN.z); const q = t * (.65 + .45 * v) * (s ? 1 : 1.25); C0.push(.13 * q + .03 * v, .27 * q, .055 * q); }
      r += l / 4 * Math.cos(an); y += l / 4 * Math.sin(an); an -= .33 + R() * .12; }
    for (let j = 0; j < 4; j++) for (const s of [0, 1]) { const q = base + j * 3 + s; I.push(q, q + 1, q + 4, q, q + 4, q + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C0, 3)); g.setIndex(I); return g;
}


async function rooms(ctx, K) {
  const { put, fixed, group } = K, { mesh, one } = K.kit, S = K.surfaces, T = await K.stock(), R = rng(1933), red = S.paint('#8e2a22', { wear: .45, gloss: .7 });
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

  // ── plants ──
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

}

function street(ctx, K) {
  const S = K.surfaces, { fixed } = K;
  // plant crates beside the step
  { const src = K.crate, leafM = M.memo('grocery leaves', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, envMapIntensity: .7 })); src.name = 'plant crates';
    [[-1.62, .3, .06], [-1.1, .32, -.05], [1.5, .3, -.04]].forEach(([x, z, ry], i) => { const g = i ? src.clone() : src; g.position.set(x, .002, z); g.rotation.y = ry; const p = []; for (const [a, b] of [[-.13, -.06], [.02, .06], [.14, -.05], [-.05, -.08], [-.15, .07]]) p.push(leaves([a, .225, b], 13, .17, i * 31 + a * 900 + 77)); const m = new THREE.Mesh(G.merge(p), leafM); m.name = 'crate plants'; m.castShadow = m.receiveShadow = true; g.add(m); K.group.add(g); }); }

  // what stands on the benches behind the glass: tins, packets and jars in rows, a stepped show at the back, crates of fruit
  const { mat: print, cell } = K.goods(), W = K.put, fruitM = c => M.memo('grocery fruit ' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: .42, envMapIntensity: .8 })), Q = rng(23);
  const tin = (x, y, z, i, r = .05, h = .13) => { const a = new THREE.CylinderGeometry(r, r, h - .012, 14, 1, true).rotateY(PI + (Q() - .5) * .7).translate(x, y + h / 2, z); W('window display', print, cell(a, i)); for (const q of [0, 1]) W('window display', S.steel, G.lathe(q ? [[r, h - .008], [r + .0025, h - .002], [r - .004, h], [r - .006, h - .005], [0, h - .005]] : [[r - .004, 0], [r + .0025, .002], [r, .008]], 14).translate(x, y, z)); };
  const box = (x, y, z, i, w, h) => { const g = K.block(w, h, .07, .003), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let k = 0; k < p.count; k++) Math.abs(n.getZ(k)) > .5 ? u.setXY(k, p.getX(k) / w * Math.sign(n.getZ(k)) + .5, p.getY(k) / h + .5) : u.setXY(k, .02, .02); W('window display', print, cell(g.rotateY((Q() - .5) * .12).translate(x, y + h / 2, z), i)); };
  for (const s of [-1, 1]) { const a = s < 0 ? -3.45 : .82, b = s < 0 ? -.82 : 3.45, e = b - .72;
    for (let x = a + .1, i = 8 + s; x < e - .06; i++) { const n = 2 + Math.floor(Q() * 3), w = .11 + Q() * .04, h = .2 + Q() * .08, c = 8 + i * 5 % 8; for (let j = 0; j < n && x < e - .05; j++, x += w + .008) box(x, .98, -.65, c, w, h); x += .035; }
    for (let x = a + .1, i = 3 - s; x < e - .05; i++) { const n = 3 + Math.floor(Q() * 3), c = i * 3 % 8; for (let j = 0; j < n && x < e - .04; j++, x += .108) { tin(x, .86, -.55, c); if (j < n - 1 && Q() < .55) tin(x + .054, .991, -.55, c); } x += .03; }
    for (let x = a + .12, i = 0; x < e - .1; i++) { const c = (i * 3 + 5 + s) % 8; for (let l = 0; l < 3; l++) for (let j = 0; j < 3 - l; j++) tin(x + (j + l * .5) * .106, .738 + l * .131, -.36, c); x += .52; }
    // a slatted box of fruit at the door's side
    const cx = b - .36, cz = -.44, crateM = S.pine_raw; for (const q of [-1, 1]) for (const y of [.745, .835]) W('window crates', crateM, K.span(cx - .25, cx + .25, y, y + .08, cz + q * .17 - .006, cz + q * .17 + .006, .003), K.span(cx + q * .25 - .006, cx + q * .25 + .006, y, y + .08, cz - .165, cz + .165, .003));
    const fm = fruitM(s < 0 ? '#5f7f34' : '#b5622a'); for (let l = 0; l < 2; l++) for (let i = 0; i < 6 - l; i++) for (let j = 0; j < 4 - l; j++) W('window fruit', fm, new THREE.SphereGeometry(.043, 10, 7).scale(1, .92, 1).translate(cx - .2 + (i + l * .5) * .08, .87 + l * .055 + Q() * .008, cz - .122 + (j + l * .5) * .081)); }
  fixed['window crates'] = fixed['window fruit'] = 'goods laid out for show'; fixed['window display'] = 'goods stacked for show';
}

export async function furnish(ctx, S, { goods = true, machines = true } = {}) {
  const K = S.kit; if (!K) throw new Error('furnish: give it the shop that corner_grocery.js build() made');
  if (goods && !K.full) { K.full = true; await rooms(ctx, K); street(ctx, K); for (const q of S.sections) q.parts.push(...(SEEN[q.name] || [])); for (const o of S.opens) o.inside?.push(...(BEHIND[o.name] || [])); }
  if (machines && !K.manned) { K.manned = true; S.sections.find(q => q.name === 'sales floor').parts.push(...MACHINES.map(m => m[0]));
    // the scale and the mill bring their own walks: they follow the shop's, turned into its frame
    const walk = S.walk = S.walks.full();
    for (const [n, at, ry, o, m] of MACHINES) { const a = await m.build(ctx, {}); K.place(n, a, at, ry, o); if (n === 'cash register') continue;
      a.group.updateMatrix(); const M4 = a.group.matrix, w = (x, y, z, eye) => { const q = new THREE.Vector3(x, y, z).applyMatrix4(M4); if (eye) q.x = Math.max(q.x, -3.1); return q.toArray(); }, t0 = walk.legs.at(-1).keys.at(-1)[0];
      for (const l of a.walk.legs) walk.legs.push({ ...l, keys: l.keys.map(k => [t0 + k[0], ...w(k[1], k[2], k[3], true), ...w(k[4], k[5], k[6]), k[7]]) }); for (const [k, t] of Object.entries(a.walk.at || {})) walk.at[o.rename?.[k] || k] = t0 + t; }
    S.set({ open: Object.fromEntries(S.opens.filter(o => !(o.name in K.state)).map(o => [o.name, 0])) }); }
  K.flush(); return S;
}
