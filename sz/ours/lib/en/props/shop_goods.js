// props/shop_goods.js (Cons & Coins, on the Segment Zero engine): what fills an American grocery of the 1930s and its stock room, as a kit of makers.
//   const K = await goods(ctx);     every maker then returns at once a THREE.Group that stands on y = 0, middle at x = z = 0, front to +Z, metres. Geometry is shared: make as many as you like.
//   K.tin(label = 'tomatoes', size = 'm')      K.TINS = names of the 16 labels; size 's' | 'm' | 'l' | 'xl' or [radius, height]
//   K.carton_box(label = 'oats', w = .13, h = .2, d = .065)      a printed shelf packet; K.BOXES = names of the 16 labels
//   K.jar(colour = 'red' | 'green' | 'yellow' | 'mixed' | '#hex')    a sweet jar, r .085, h .24; userData.set(k) lifts the lid
//   K.bottle_milk()  K.sack_flour(seed)  (.56 wide, .27 high, .38 deep, FLOUR on its front and ends)  K.pallet()  (1.2 x .8, .13 high)  K.stack_flour(cols, rows, seed): sacks on a pallet
//   K.crate(w = .5, h = .3, d = .36, { fill })   fill: a fruit kind, or nothing     K.carton(w = .36, h = .26, d = .28)     K.can_oil('red' | 'green' | '#hex')  (r .1, h .36)
//   K.crate_plants(seed)   K.plant_trailing(seed) (in a clay pot, hangs below y = 0: for a shelf's end or a bracket)   K.plant_bush(seed, size = .55)
//   K.board_a(lines, { open = 1 })   chalk lines; userData.set(k): 0 folded … 1 standing     K.bracket(depth = .28)   its top is y = 0 and the wall is z = 0: it hangs down and reaches out to +Z
//   K.broom()   K.basket(fill)   K.fruit(kind, n = 1)     'apple' | 'orange' | 'lemon' | 'pepper' | 'potato' | 'onion' | 'pear' | 'cabbage'; n > 1 = a heap
//   K.shelf_row(kinds, from, to, { depth = .26, height = .3, seed = 1 })     goods along one shelf, instanced. from, to = the ends of the shelf's FRONT edge on top of the board, [x, y, z], from the left to
//        the right end as a customer sees it who stands in front (numbers: along x at y = z = 0). The goods reach `depth` back from that edge and `height` up.
//        kinds: 'tins' | 'packets' | 'jars' | 'bottles' | 'cans' | 'cartons', or one label: 'tin:peas', 'box:oats'; one string or a list, taken in uneven runs
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
import { surfaces } from '../lib/aged.js';
import { TINS, BOXES, sheet } from './shop_goods_labels.js';
const { THREE, G } = M, PI = Math.PI, RAD = PI / 180;
export const SIZES = { s: [.034, .088], m: [.041, .115], l: [.052, .122], xl: [.078, .178] };
const CANDY = { red: ['#c32030', '#e8dcd0', '#d8453a'], green: ['#3f8f3c', '#e8e0c8', '#7fb04a'], yellow: ['#e2b23a', '#f2ead2', '#d98a2c'], mixed: ['#c32030', '#e2b23a', '#3f8f3c', '#e8dcd0', '#d2642c', '#2f6a9a'] };

export async function goods(ctx) {
  await Lt.ready(); const S = await surfaces(ctx), T = {}, geoCache = new Map();
  const print = kind => { const { cv, cells } = sheet(kind); return { cells, mat: new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: kind === 'tin' ? .46 : .58, envMapIntensity: .85 }) }; }, LT = print('tin'), LB = print('box');
  const mats = { ...S, tinprint: LT.mat, boxprint: LB.mat, greenpaint: S.paint('#1f4a36', { wear: .4, gloss: .5 }), leafy: S.foliage };
  // ── first shapes (the Blender pack replaces them): name → [[material, geometry], …] ──
  const boxAt = (w, h, d, x, y, z, r = .004) => G.boxUV(G.rbox(w, h, d, r, 1).translate(x, y, z)), cyl = (r, h, y, s = 20, r2 = r) => new THREE.CylinderGeometry(r2, r, h, s).translate(0, y + h / 2, 0);
  T.tin = T.tin_shelf = [['tinprint', new THREE.CylinderGeometry(.041, .041, .105, 24, 1, true).rotateY(PI).translate(0, .0575, 0)], ['steel', G.merge([G.lathe([[0, .004], [.038, .004], [.0415, 0], [.0425, .003], [.041, .006]], 24), G.lathe([[.041, .109], [.0425, .112], [.0415, .115], [.038, .111], [0, .111]], 24)])]];
  { const g = G.rbox(.13, .2, .065, .002, 1).translate(0, .1, 0), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], [a, b, c] = [n.getX(i), n.getY(i), n.getZ(i)].map(Math.abs); if (c >= a && c >= b) uv.setXY(i, (x * Math.sign(n.getZ(i)) / .13 + .5) * .666, y / .2); else if (a >= b) uv.setXY(i, .667 + (.5 - z * Math.sign(n.getX(i)) / .065) * .333, y / .2); else uv.setXY(i, .7, .95); } T.packet = T.packet_shelf = [['boxprint', g]]; }
  T.jar = [['glass_old', G.lathe([[0, .004], [.07, .002], [.082, .012], [.085, .04], [.085, .15], [.074, .178], [.06, .186], [.06, .196], [.056, .196], [.056, .184], [.07, .174], [.08, .148], [.08, .04], [.074, .014], [0, .012]], 32)]]; T.jar_lid = [['glass', G.lathe([[0, .19], [.055, .19], [.066, .198], [.066, .206], [.04, .214], [.014, .218], [.016, .226], [.022, .236], [.016, .246], [0, .248]], 28)]];
  T.bottle = [['glass', G.lathe([[0, .002], [.034, 0], [.04, .008], [.04, .14], [.03, .175], [.017, .205], [.017, .226], [.021, .23], [.021, .238], [.016, .238]], 24)], ['celluloid', G.lathe([[0, .005], [.036, .005], [.037, .14], [.027, .174], [.015, .2], [0, .2]], 20)], ['paper', cyl(.017, .003, .236, 18)]];
  T.sack = [['cotton', G.boxUV(G.rbox(.56, .27, .38, .1, 5).translate(0, .135, 0))]];
  T.pallet = [['pine_raw', G.merge([...[-.33, -.165, 0, .165, .33].map(z => boxAt(1.2, .02, .125, 0, .12, z)), ...[-.35, 0, .35].map(z => boxAt(1.2, .02, .09, 0, .01, z)), ...[-.55, 0, .55].flatMap(x => [-.35, 0, .35].map(z => boxAt(.1, .09, .09, x, .065, z)))])]];
  T.crate = [['pine_raw', G.merge([boxAt(.49, .012, .35, 0, .008, 0), ...[.05, .15, .25].flatMap(y => [...[-1, 1].map(s => boxAt(.5, .078, .012, 0, y, s * .172)), ...[-1, 1].map(s => boxAt(.012, .078, .332, s * .243, y, 0))]), ...[-1, 1].flatMap(a => [-1, 1].map(b => boxAt(.026, .285, .026, a * .224, .15, b * .152)))])]];
  T.carton = [['kraft', G.merge([boxAt(.36, .258, .28, 0, .129, 0, .003), boxAt(.356, .003, .137, 0, .2595, -.0695, .001), boxAt(.356, .003, .137, 0, .2595, .0695, .001)])]];
  T.can = [['canpaint', G.lathe([[0, .002], [.096, .002], [.1, .008], [.1, .235], [.096, .245], [.05, .295]], 32)], ['steel', G.merge([G.lathe([[.05, .295], [.034, .305], [.034, .32]], 24)])]]; T.can_cap = [['steel', G.lathe([[0, .3], [.04, .3], [.04, .33], [.012, .336], [.012, .35], [0, .352]], 20)]];
  T.pot = [['clay', G.lathe([[0, 0], [.07, 0], [.095, .13], [.108, .13], [.11, .165], [.098, .165], [.092, .14], [0, .14]], 28)]];
  { const lf = (() => { const g = new THREE.PlaneGeometry(.05, .07, 2, 3).translate(0, .035, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / .07; p.setX(i, p.getX(i) * (.15 + 1.5 * Math.sin(PI * Math.min(1, v * .85 + .12)))); p.setZ(i, .012 * Math.sin(v * PI) - Math.abs(p.getX(i)) * .3); } g.computeVertexNormals(); return g; })();
    const spray = (n, f) => { const R = Lt.rng(n), L = []; for (let i = 0; i < n; i++) L.push(f(lf.clone(), R, i)); return G.merge(L); };
    T.trail = [['leafy', G.merge([spray(70, (g, R) => { const a = R() * 2 * PI, q = R(); return g.scale(1.1, 1.1, 1.1).rotateX(.5 + R() * .9).translate(0, .16 + q * .07, .03 + .08 * R()).rotateY(a); }), spray(80, (g, R, i) => { const s = i % 7, a = s * .9 - .6, y = R(); return g.rotateX(2.2 + R() * .6).rotateY(R() - .5).translate((R() - .5) * .05, .16 - y * (.25 + .06 * s), .115 + .05 * Math.sin(y * 3)).rotateY(a); })])]];
    T.bush = [['leafy', spray(420, (g, R) => { const a = R() * 2 * PI, e = Math.acos(1 - 1.5 * R()); return g.scale(1.3, 1.3, 1.3).rotateX(.5 + R() * .8).translate(0, 0, .3 + R() * .16).rotateX(-PI / 2 + e).rotateY(a).translate(0, .42, 0); })]];
    T.herbs = [['leafy', spray(150, (g, R, i) => { const x = (i % 5 - 2) * .085, z = (Math.floor(i / 5) % 3 - 1) * .1; return g.scale(1.2, 1.4, 1.2).rotateX(.1 + R() * .9).rotateY(R() * 6.3).translate(x, .22 + R() * .06, z); })]]; }
  T.board = [['oak_dark', G.merge([...[-1, 1].map(s => boxAt(.045, .92, .022, s * .2775, -.46, 0)), boxAt(.51, .05, .02, 0, -.03, 0), boxAt(.51, .05, .02, 0, -.78, 0)])]];
  T.bracket = [['cast_iron', G.merge([boxAt(.03, .24, .008, 0, -.12, .004, .002), boxAt(.03, .008, .27, 0, -.004, .135, .002), G.tube([[0, -.22, .008], [0, -.12, .06], [0, -.04, .16], [0, -.008, .25]], .008, 8)])]];
  T.broom = [['oak', cyl(.013, 1.12, .3, 12)], ['pine_raw', G.merge([new THREE.CylinderGeometry(.03, .16, .3, 14, 3).scale(1, 1, .3).translate(0, .15, 0)])]];
  T.basket = [['timber_weathered', G.merge([G.lathe([[0, .004], [.15, 0], [.19, .17], [.2, .175], [.198, .185], [.184, .178], [.146, .01], [0, .012]], 28), G.tube([[-.19, .17, 0], [-.15, .33, 0], [0, .4, 0], [.15, .33, 0], [.19, .17, 0]], .009, 8)])]];
  T.candy = [['candy', new THREE.SphereGeometry(.0135, 10, 8)]];
  const FR = { apple: ['#b3261e', .038, .9], orange: ['#d9772a', .038, .97], lemon: ['#dcb93a', .03, 1.25], pepper: ['#3a6b34', .04, 1.15], potato: ['#a3794c', .036, 1.2], onion: ['#b9772f', .036, .92], pear: ['#a9a440', .034, 1.3], cabbage: ['#7d9a58', .085, .92] };
  for (const [k, [c, r, q]] of Object.entries(FR)) { mats['fr_' + k] = new THREE.MeshStandardMaterial({ color: c, roughness: .5 }); T['fr_' + k] = [['fr_' + k, new THREE.SphereGeometry(r, 16, 12).scale(1, q, 1).translate(0, r * q, 0)]]; }

  // ── from shapes to things ──
  const paint = c => S.paint({ red: '#8f1d1b', green: '#1c4434', blue: '#1f3f66' }[c] || c, { wear: .45, gloss: .75 });
  // a printed shape with its own label: the same geometry, its uv moved to that label's cell
  const cell = (key, geo, q) => { const id = key + geo.uuid; if (!geoCache.has(id)) { const g = geo.clone(), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, q[0] + .002 + uv.getX(i) * (q[2] - q[0] - .004), q[1] + .002 + uv.getY(i) * (q[3] - q[1] - .004)); geoCache.set(id, g); } return geoCache.get(id); };
  // a shape made longer, higher or deeper without stretching its edges: only what lies between the margins moves; from and to = [w, h, d]
  const fit = (key, geo, from, to, m) => { const id = key + to.map(v => v.toFixed(4)) + geo.uuid; if (!geoCache.has(id)) { const g = geo.clone(), p = g.attributes.position, half = (v, a, b, e) => { const h = a / 2 - e, s = Math.sign(v), q = Math.abs(v); return q <= h ? v * (b / 2 - e) / h : s * (b / 2 - e + q - h); };
      for (let i = 0; i < p.count; i++) p.setXYZ(i, half(p.getX(i), from[0], to[0], m), half(p.getY(i) - from[1] / 2, from[1], to[1], m) + to[1] / 2, half(p.getZ(i), from[2], to[2], m)); g.computeBoundingSphere(); geoCache.set(id, g); } return geoCache.get(id); };
  const mesh = (g, mat, name = '') => { const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = !mat.transparent; m.receiveShadow = true; if (mat.transparent) m.renderOrder = 2; return m; };
  const thing = (name, parts, over = {}, geo = g => g) => { const o = new THREE.Group(); o.name = name; for (const [k, g] of parts) { const m = over[k] || mats[k]; if (!m) throw new Error(`shop_goods: no material '${k}'`); o.add(mesh(geo(g, k), m)); } return o; };
  const K = { TINS: Object.keys(TINS), BOXES: Object.keys(BOXES), SIZES, mats, shapes: T };
  const pick = (cells, l) => { if (!cells[l]) throw new Error(`shop_goods: no label '${l}'; one of ${Object.keys(cells).join(', ')}`); return cells[l]; };
  const tinGeo = (l, [r, h], tpl) => (g, k) => { const b = fit('tin' + r, g, [.082, .115, .082], [2 * r, h, 2 * r], .008); return k === 'tinprint' ? cell(l, b, pick(LT.cells, l)) : b; };
  const boxGeo = (l, w, h, d) => (g, k) => { const b = fit('box', g, [.13, .2, .065], [w, h, d], .004); return k === 'boxprint' ? cell(l, b, pick(LB.cells, l)) : b; };
  K.tin = (label = 'tomatoes', size = 'm') => thing('tin', T.tin, {}, tinGeo(label, SIZES[size] || size));
  K.carton_box = (label = 'oats', w = .13, h = .2, d = .065) => thing('packet', T.packet, {}, boxGeo(label, w, h, d));
  // sweets lie as they fell: balls pushed apart and down in the jar until none overlaps
  const heap = M.memo('goods heap', () => { const R = Lt.rng(5), r = .0145, W = .076 - r, P = Array.from({ length: 96 }, () => [(R() - .5) * .09, .02 + R() * .3, (R() - .5) * .09]); for (let k = 0; k < 260; k++) { for (const p of P) p[1] -= .0022; for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { const a = P[i], b = P[j], d = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], l = Math.hypot(...d) || 1e-6; if (l < 2 * r) for (let q = 0; q < 3; q++) { const s = d[q] / l * (2 * r - l) * .5; a[q] += s; b[q] -= s; } } for (const p of P) { const l = Math.hypot(p[0], p[2]); if (l > W) { p[0] *= W / l; p[2] *= W / l; } p[1] = Math.max(p[1], .014 + r); } } return P.filter(p => p[1] < .165); });
  const candyMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .28, clearcoat: .6, clearcoatRoughness: .2 }); mats.candy = candyMat;
  K.jar = (colour = 'mixed') => { const o = thing('jar', T.jar), C = CANDY[colour] || [colour, '#efe6d2', Lt.shade(colour, 1.25)], R = Lt.rng(String(colour).length + 3), Q = new THREE.Object3D(), c = new THREE.Color();
    for (const [k, g] of T.candy) { const I = new THREE.InstancedMesh(g, mats[k], heap.length); heap.forEach((p, i) => { Q.position.set(...p); Q.rotation.set(R() * 6, R() * 6, R() * 6); Q.updateMatrix(); I.setMatrixAt(i, Q.matrix); I.setColorAt(i, c.set(C[Math.floor(R() * C.length)])); }); I.name = 'sweets'; I.castShadow = I.receiveShadow = true; o.add(I); }
    const lid = thing('jar lid', T.jar_lid); o.add(lid); o.userData.set = k => { lid.position.y = .09 * k; }; return o; };
  K.bottle_milk = () => thing('milk bottle', T.bottle);
  const sackPrint = () => M.memo('goods sack print', () => { const cv = Lt.canvas(1024, 256), c = cv.getContext('2d'); Lt.type(c, 'FLOUR', 512, 128, { size: 210, maxW: 980, fill: '#2a4f8c', line: null, lw: 0, drop: 0, sheen: 0, wear: .8 }); return new THREE.MeshStandardMaterial({ map: Lt.tex(cv), transparent: true, roughness: .95, polygonOffset: true, polygonOffsetFactor: -2 }); });
  K.sack_flour = (seed = 1) => { const o = thing('flour sack', T.sack), a = mesh(new THREE.PlaneGeometry(.34, .085).translate(0, .135, .1905), sackPrint()); a.castShadow = false; o.add(a); return o; };
  K.pallet = () => thing('pallet', T.pallet);
  K.stack_flour = (cols = 2, rows = 2, seed = 1) => { const o = new THREE.Group(), R = Lt.rng(seed), p = K.pallet(); o.name = 'flour sacks'; o.add(p); for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const s = K.sack_flour(seed + i * 3 + j); s.position.set((i - (cols - 1) / 2) * .585 + (R() - .5) * .02, .13 + j * .262, .05 + (R() - .5) * .03); s.rotation.y = (R() - .5) * .08; o.add(s); } return o; };
  K.fruit = (kind = 'apple', n = 1) => { const parts = T['fr_' + kind]; if (!parts) throw new Error(`shop_goods: no fruit '${kind}'`); if (n === 1) return thing(kind, parts); const o = new THREE.Group(); o.name = kind + 's'; const r = FR[kind][1], per = Math.max(1, Math.round(Math.sqrt(n / 1.9))); return pile(o, parts, n, per * r * 2.1, per * r * 2.1, r, 9); };
  // fruit in rows, each layer in the hollows of the one below
  const pile = (o, parts, n, w, d, r, seed) => { const R = Lt.rng(seed), Q = new THREE.Object3D(), P = []; for (let l = 0; P.length < n && l < 6; l++) for (let z = -d / 2 + r * (1 + l); z <= d / 2 - r * (1 + l) + 1e-4 && P.length < n; z += r * 2.02) for (let x = -w / 2 + r * (1 + l); x <= w / 2 - r * (1 + l) + 1e-4 && P.length < n; x += r * 2.02) P.push([x + (R() - .5) * r * .2, l * r * 1.45, z + (R() - .5) * r * .2]);
    for (const [k, g] of parts) { const I = new THREE.InstancedMesh(g, mats[k], P.length), Rr = Lt.rng(seed + 1); P.forEach((p, i) => { Q.position.set(...p); Q.rotation.set((Rr() - .5) * .7, Rr() * 6.3, (Rr() - .5) * .7); Q.scale.setScalar(.92 + Rr() * .14); Q.updateMatrix(); I.setMatrixAt(i, Q.matrix); }); I.castShadow = I.receiveShadow = true; o.add(I); } return o; };
  K.crate = (w = .5, h = .3, d = .36, { fill = null } = {}) => { const o = thing('crate', T.crate, {}, g => fit('crate', g, [.5, .3, .36], [w, h, d], .05)); if (fill) { const r = FR[fill][1], f = new THREE.Group(), per = Math.floor((w - .04) / r / 2.02) * Math.floor((d - .04) / r / 2.02); pile(f, T['fr_' + fill], Math.round(per * 1.7), w - .04, d - .04, r, 4); f.name = 'fruit'; f.position.y = h - r * 1.9; const bed = mesh(G.rbox(w - .04, .01, d - .04, .003, 1).translate(0, h - r * 2, 0), S.kraft, 'fruit bed'); o.add(f, bed); } return o; };
  K.carton = (w = .36, h = .26, d = .28) => thing('carton', T.carton, {}, g => fit('carton', g, [.36, .261, .28], [w, h, d], .02));
  K.can_oil = (colour = 'red') => { const o = thing('oil can', T.can, { canpaint: paint(colour) }); o.add(thing('oil can cap', T.can_cap)); return o; };
  K.plant_trailing = () => { const o = thing('trailing plant', T.pot); o.add(thing('trailing leaves', T.trail)); return o; };
  K.plant_bush = (seed = 1, size = .55) => { const o = thing('bush', T.bush); o.scale.setScalar(size / .55); o.rotation.y = seed * 1.7; const p = new THREE.Group(); p.name = 'bush'; p.add(o); return p; };
  K.crate_plants = (seed = 1) => { const o = K.crate(.46, .24, .32), e = mesh(G.rbox(.42, .02, .28, .008, 1).translate(0, .19, 0), S.tar, 'soil'), h = thing('herbs', T.herbs); o.name = 'crate of plants'; h.scale.x = seed % 2 ? 1 : -1; if (h.scale.x < 0) h.rotation.y = PI, h.scale.x = 1; o.add(e, h); return o; };
  K.board_a = (lines = ['FRESH', 'EGGS', '· COFFEE ·', 'GROCERIES'], { open = 1 } = {}) => { const o = new THREE.Group(), cv = Lt.canvas(768, 1152), c = cv.getContext('2d'); o.name = 'a-board'; c.fillStyle = '#23272a'; c.fillRect(0, 0, 768, 1152); Lt.mottle(c, 0, 0, 768, 1152, { cell: 90, a: .3, seed: 3 }); lines.forEach((t, i) => Lt.type(c, t, 384, 1152 * (i + .75) / (lines.length + .5), { font: F_CHALK, size: 190, maxW: 660, weight: 400, fill: '#efeadc', line: null, lw: 0, drop: 0, sheen: 0, wear: .8 }));
    const face = new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: .95 }), A = 14, leaf = n => { const l = thing(n, T.board), p = mesh(new THREE.BoxGeometry(.52, .72, .008).translate(0, -.405, -.002), S.slot), q = mesh(new THREE.PlaneGeometry(.512, .71).translate(0, -.405, .0025), face); l.add(p, q); return l; };
    const a = leaf('a-board front'), b = new THREE.Group(), bi = leaf(''); bi.rotation.y = PI; b.name = 'a-board back leaf'; b.add(bi); a.position.z = b.position.z = 0; a.position.y = b.position.y = .92 * Math.cos(A * RAD) + .004; a.rotation.x = -A * RAD; bi.position.z = -.026; o.add(a, b); o.userData.set = k => { b.rotation.x = (-A + 2 * A * k) * RAD; }; o.userData.set(open); return o; };
  const F_CHALK = Lt.F.chalk;
  K.bracket = (depth = .28) => thing('shelf bracket', T.bracket, {}, g => { const q = g.clone().scale(1, 1, depth / .28); return q; });
  K.broom = () => thing('broom', T.broom);
  K.basket = (fill = null) => { const o = thing('basket', T.basket); if (fill) { const f = new THREE.Group(); f.name = 'fruit'; pile(f, T['fr_' + fill], 22, .27, .27, FR[fill][1], 6); f.position.y = .09; o.add(f); } return o; };

  // ── a filled shelf ──
  const shelfKinds = { tins: R => 'tin:' + K.TINS[Math.floor(R() * K.TINS.length)], packets: R => 'box:' + K.BOXES[Math.floor(R() * K.BOXES.length)] };
  K.shelf_row = (kinds, from, to, { depth = .26, height = .3, seed = 1 } = {}) => {
    const a = typeof from === 'number' ? new THREE.Vector3(from, 0, 0) : new THREE.Vector3(...from), b = typeof to === 'number' ? new THREE.Vector3(to, 0, 0) : new THREE.Vector3(...to), len = a.distanceTo(b), R = Lt.rng(seed * 7919 + 13), L = [].concat(kinds), o = new THREE.Group(), bag = new Map(), Q = new THREE.Object3D();
    o.name = 'shelf goods'; o.position.copy(a); o.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
    const put = (key, parts, geo, x, y, z, ry, over = {}, rz = 0) => { Q.position.set(x, y, z); Q.rotation.set(0, ry, rz); Q.scale.set(1, 1, 1); Q.updateMatrix(); parts.forEach(([k, g]) => { const id = key + k; if (!bag.has(id)) bag.set(id, { g: geo(g, k), m: over[k] || mats[k], at: [] }); bag.get(id).at.push(Q.matrix.clone()); }); };
    let x = .012, last = ''; while (x < len - .06) { let k = L[Math.floor(R() * L.length)]; if (shelfKinds[k]) { let q; do q = shelfKinds[k](R); while (q === last); k = q; } last = k; const [t, l] = k.split(':'), n = 2 + Math.floor(R() * 5); let w, one;
      if (t === 'tin') { const size = SIZES[['s', 'm', 'm', 'l'][Math.floor(R() * 4)]], g = tinGeo(l, size); w = size[0] * 2; const up = Math.max(1, Math.min(3, Math.floor(height / size[1]))), top = 1 + Math.floor(R() * up); one = (X, i) => { const Z = -size[0] - .008 - R() * .035 * (R() < .3 ? 1 : .3); for (let u = 0; u < Math.max(1, top - (R() < .25 ? 1 : 0)); u++) put(k + size, T.tin_shelf, g, X + (R() - .5) * .003 * u, u * size[1], Z + (R() - .5) * .004, (R() - .5) * (R() < .12 ? 2.4 : .35)); if (depth > size[0] * 4.4) put(k + size, T.tin_shelf, g, X, 0, Z - w - .006, R() * 6); }; }
      else if (t === 'box') { const i = K.BOXES.indexOf(l), h = Math.min(height - .012, .15 + (i * 37 % 10) * .0085), d = .045 + (i * 13 % 5) * .006; w = h * (.62 + (i % 3) * .04); const g = boxGeo(l, w, h, d); one = X => { const pull = R() < .16 ? .03 * R() : 0, Z = -d / 2 - .012 + pull - R() * .012; put(k, T.packet_shelf, g, X, 0, Z, (R() - .5) * .09 + (R() < .08 ? .25 : 0)); if (depth > d * 2.4) put(k, T.packet_shelf, g, X, 0, Z - d - .006, 0); }; }
      else if (t === 'cans') { const c = R() < .5 ? 'red' : 'green'; w = .2; one = X => { put('can' + c, T.can, g => g, X, 0, -.115, R() * 6, { canpaint: paint(c) }); put('cap', T.can_cap, g => g, X, 0, -.115, 0); }; }
      else if (t === 'cartons') { w = .26 + R() * .12; const h = Math.min(height - .02, .16 + R() * .1), d = Math.min(depth - .02, .24), q = [w, h, d]; one = X => put('ct' + q, T.carton, g => fit('carton', g, [.36, .261, .28], q, .02), X, 0, -d / 2 - .01 - R() * .02, (R() - .5) * .08); }
      else if (t === 'bottles') { w = .08; one = X => put('bt', T.bottle, g => g, X, 0, -.05 - R() * .01, R() * 6); }
      else if (t === 'jars') { w = .172; const j = ['red', 'green', 'yellow', 'mixed']; one = X => { const J = K.jar(j[Math.floor(R() * 4)]); J.position.set(X, 0, -.1); o.add(J); }; }
      else throw new Error(`shop_goods: no kind '${k}'`);
      const m = t === 'cartons' ? 1 : t === 'jars' ? 2 : n; let i = 0; for (; i < m && x + w < len - .01; i++) { if (!(m > 3 && R() < .07)) one(x + w / 2, i); x += w + .003 + R() * .006; } if (!i) { if (len - x < .1) break; x += .05; } x += R() < .2 ? .05 * R() : .008; }
    for (const [id, { g, m, at }] of bag) { const I = new THREE.InstancedMesh(g, m, at.length); at.forEach((q, i) => I.setMatrixAt(i, q)); I.name = 'shelf goods'; I.castShadow = !m.transparent; I.receiveShadow = true; I.computeBoundingSphere(); o.add(I); }
    return o; };
  return K;
}

// ── the kit shown: two views of a counter, two of a floor ──
export async function build(ctx) {
  const K = await goods(ctx), group = new THREE.Group(), at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y += ry; group.add(o); return o; }; group.name = 'shop goods';
  const jar = at(K.jar('mixed'), -.36, 0, .02), jar2 = at(K.jar('red'), -.16, 0, -.04), can = at(K.can_oil('red'), .42, 0, -.12); at(K.can_oil('green'), .64, 0, -.1, .4);
  at(K.tin('tomatoes', 'm'), .02, 0, .1, .15); at(K.tin('peas', 'm'), .115, 0, .07, -.2); at(K.tin('peaches', 'm'), .066, .1155, .085, .1); at(K.tin('coffee', 'xl'), .24, 0, -.1, .1); at(K.carton_box('oats'), -.6, 0, -.06, .12); at(K.carton_box('flakes', .15, .23, .06), -.76, 0, -.05, -.06); at(K.carton_box('tea', .1, .13, .06), -.54, 0, .08, -.3); at(K.bottle_milk(), .27, 0, .1); at(K.fruit('apple'), .36, 0, .14); at(K.fruit('lemon'), .45, 0, .12, 1);
  const api = { group, opens: [], sections: [], fixed: {}, drawn: {}, grips: [], anchors: {}, dims: {}, walk: null, K };
  const set = { 'jar lid': k => jar.userData.set(k) }; api.set = p => { for (const [n, k] of Object.entries(p?.open || {})) set[n]?.(k); return api; };
  return api;
}
export async function demo(ctx) {
  const api = await build(ctx), { showcase } = await import('../world/showcase.js'), views = [{ pos: [0, .5, 1.5], look: [0, .15, 0], fov: 36, state: 'studio' }];
  const S = await showcase(ctx, api.group, { front: 'z', state: 'studio', groundY: 0, strip: [], figure: false, views }); return { ...S, model: api.group, api };
}
