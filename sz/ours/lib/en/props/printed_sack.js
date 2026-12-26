// props/printed_sack.js (Cons & Coins, on the ORG engine): the cotton flour sack of the Tallgrass mill (invented), 1930s: plain with the big black name, or in flowers all over with a small paper label.
//   import { build, buildEmpty, buildScrap, flowers, flowerTile } from './props/printed_sack.js';     metres, real size, y = 0 under it, x = z = 0 in its middle, front to +Z
//   const s = await build(ctx, { print: 'flowers' (default) | 'name' | 'dots' | 'checks', label: true | false, parent })     the full sack, .60 wide, .26 high, .42 deep: the shape of sack_flour in props/shop_goods.js.
//        label: by default every patterned sack has one, the name sack has none. s.set({ label: 0..1 }) or s.set({ open: { 'paper label': 0..1 } }): its upper right corner lifts and curls back (to .5), then it slides off to the
//        front and a little way down the sack's face, its curl lying back to a turned corner (.5 to 1). s.labelCorner() = the world point of that corner now, for thumb and finger.
//   const e = await buildEmpty(ctx, { print, label = false, wet = false, w = .5, h = .74 })     the same cloth empty: flat on its back, the name upward, the open mouth to -Z. label works as above.
//   const p = await buildScrap(ctx, { print = 'flowers', w = .12, h = .14 })     a cutting of a dress with pinked edges. Origin = the corner a hand pinches; that corner is its child 'handle' (lib/staging.js track
//        grip 'handle'); it hangs down from there, its good side to +Z.
//   flowers(ctx, { scale = 1, ground })  → the print as a texture for UVs in metres (G.boxUV), repeating every .24 m x scale.    flowerTile() → the bare 2D canvas tile (printed_sack_print.js)
//   For other models of the same cloth (print_table.js, wash_place.js): cloth(ctx) → { mat(map, o), name(w, h), S }, grid(nx, ny, f), paperLabel(ctx, o)
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
import { surfaces } from '../lib/aged.js';
import { goods } from './shop_goods.js';
import { fonts, FACE } from './shop_goods_fonts.js';
import { flowerTile, printTile, PRINTS, FLOWER, TILE_M } from './printed_sack_print.js';
export { flowerTile, printTile, PRINTS, FLOWER, TILE_M, SPOTS, petalR, LEAVES } from './printed_sack_print.js';
const { THREE } = M, PI = Math.PI, V = (...a) => new THREE.Vector3(...a), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const NAME = ['TALLGRASS', 'FLOUR', '48 LBS.'];

const TILES = new Map(), KEEP = new WeakMap();
const tile = (ground = FLOWER.ground, print = 'flowers') => { const k = print + ground; if (!TILES.has(k)) TILES.set(k, printTile(print, { ground })); return TILES.get(k); }, patterned = p => PRINTS.includes(p);
export function flowers(ctx, { scale = 1, ground = FLOWER.ground, print = 'flowers' } = {}) { const t = Lt.tex(tile(ground, print), { repeat: true }); t.repeat.setScalar(1 / (TILE_M * scale)); return t; }

// ── cloth: plain weave, sewn edges, ink ──
const weave = (c, w, h, pxm) => { Lt.mottle(c, 0, 0, w, h, { cell: 90, a: .13, seed: 6 }); Lt.mottle(c, 0, 0, w, h, { cell: 20, a: .07, seed: 8 }); c.save(); c.globalAlpha = .05; c.fillStyle = '#5c4a30'; const s = Math.max(4, pxm * .0018); for (let x = 0; x < w; x += s) c.fillRect(x, 0, s * .4, h); for (let y = 0; y < h; y += s) c.fillRect(0, y, w, s * .4); c.restore(); };
const ink = (c, t, x, y, size, maxW, o = {}) => Lt.type(c, t, x, y, { font: FACE.clarendon, weight: 400, size, maxW, fill: FLOWER.ink, line: null, lw: 0, drop: 0, sheen: 0, wear: .02, seed: 7, ...o });
// the mill's mark: a tuft of tall grass between two rules
function tuft(c, x, y, s) { c.save(); c.translate(x, y); c.strokeStyle = c.fillStyle = FLOWER.ink; c.lineCap = 'round'; for (const [a, l] of [[-.62, .8], [-.34, .95], [-.1, 1.08], [.12, 1], [.36, .92], [.6, .78]]) { const tx = Math.sin(a) * l * s, ty = -Math.cos(a) * l * s; c.lineWidth = s * .05; c.beginPath(); c.moveTo(a * s * .12, 0); c.quadraticCurveTo(a * s * .25, ty * .55, tx, ty); c.stroke();
    for (let i = 0; i < 4; i++) for (const d of [-1, 1]) { c.save(); c.translate(tx * (1 - i * .1), ty * (1 - i * .11)); c.rotate(a * 1.3 + d * .5); c.beginPath(); c.ellipse(0, -s * .05, s * .035, s * .085, 0, 0, 7); c.fill(); c.restore(); } }
  c.fillRect(-s * .3, s * .0, s * .6, s * .05); c.restore(); }
const pat = (print, c, x0, y0, w, h, pxX, pxY) => { const T = tile(undefined, print), p = c.createPattern(T, 'repeat'), k = TILE_M / T.width; p.setTransform(new DOMMatrix().translate(x0, y0).scale(pxX * k, pxY * k)); c.fillStyle = p; c.fillRect(x0, y0, w, h); };
// a flat piece of name cloth, w x h metres, standing upright: the picture for an empty sack or what is sewn from one
function nameSheet(w, h) { const P = 1900, W = Math.round(w * P), H = Math.round(h * P), cv = Lt.canvas(W, H), c = cv.getContext('2d'); c.fillStyle = FLOWER.ground; c.fillRect(0, 0, W, H); weave(c, W, H, P);
  tuft(c, W / 2, H * .27, H * .17); ink(c, NAME[0], W / 2, H * .37, H * .2, W * .88); ink(c, NAME[1], W / 2, H * .535, H * .3, W * .88); ink(c, NAME[2], W / 2, H * .69, H * .1, W * .6); c.fillStyle = FLOWER.ink; for (const y of [.445, .625]) c.fillRect(W * .06, H * y, W * .88, H * .009);
  c.strokeStyle = 'rgba(120,96,62,.55)'; c.lineWidth = 3; c.setLineDash([11, 8]); c.strokeRect(P * .012, P * .012, W - P * .024, H - P * .024); return Lt.tex(cv); }
// the full sack's sheet: the four islands of shop_goods.js (blender/shop_goods.py sack): front and back lower left, ends lower right, top and bottom above (drawn upside down: v runs to the front there)
function sackSheet(print) { const W = 2048, H = 1024, P = W / .96, cv = Lt.canvas(W, H), c = cv.getContext('2d'), main = c; c.fillStyle = FLOWER.ground; c.fillRect(0, 0, W, H);
  if (patterned(print)) { pat(print, c, 0, 450, 1180, 574, P, P); pat(print, c, 1180, 450, 868, 574, P, P); pat(print, c, 0, 0, W, 450, P, P * .54); weave(c, W, H, P); }
  else { weave(c, W, H, P); const block = (x, y, k, c = main) => { c.fillStyle = FLOWER.ink; for (const d of [-154, 116]) c.fillRect(x - 430 * k, y + d * k, 860 * k, 9 * k); ink(c, NAME[0], x, y - 222 * k, 150 * k, 850 * k); ink(c, NAME[1], x, y - 18 * k, 270 * k, 850 * k); ink(c, NAME[2], x, y + 186 * k, 100 * k, 520 * k); };
    block(533, 748, 1); block(1620, 745, .66); const up = Lt.canvas(1066, 760); block(533, 390, .96, up.getContext('2d')); c.save(); c.translate(0, 434); c.scale(1, -.56); c.drawImage(up, 0, 0); c.restore(); }
  return Lt.tex(cv); }

// the cloth maker: one per page
export async function cloth(ctx) { if (!KEEP.has(ctx)) KEEP.set(ctx, (async () => { await Promise.all([Lt.ready(), fonts()]); const S = await surfaces(ctx), sheets = new Map(), once = (k, f) => { if (!sheets.has(k)) sheets.set(k, f()); return sheets.get(k); };
  // cotton that carries a picture. wet = darker, closer, a little shine; two = seen from both sides; through = daylight that comes through a hanging cloth (0..0.2); rep = repeats of the weave's normal over the picture (uv 0..1); left out = UVs in metres
  const mat = (map, { wet = false, two = true, rep = null, through = 0 } = {}) => { const m = S.cotton.clone(); m.map = map; m.color.set(wet ? '#b9b4ab' : '#ffffff'); m.roughness = wet ? .5 : .9; m.sheen = .12; if (through) { m.emissive.setScalar(through); m.emissiveMap = map; } if (wet) { m.sheen = 0; m.envMapIntensity = .8; } m.side = two ? THREE.DoubleSide : THREE.FrontSide; if (rep && m.normalMap) { m.normalMap = m.normalMap.clone(); m.normalMap.repeat.set(...rep); m.normalMap.needsUpdate = true; } m.needsUpdate = true; return m; };
  const plain = () => once('plain', () => { const cv = Lt.canvas(1024, 1024), c = cv.getContext('2d'); c.fillStyle = FLOWER.ground; c.fillRect(0, 0, 1024, 1024); weave(c, 1024, 1024, 1024 / .5); const t = Lt.tex(cv, { repeat: true }); t.repeat.setScalar(1 / .5); return t; });
  return { S, mat, plain, name: (w, h) => once(`n${w}|${h}`, () => nameSheet(w, h)), sack: p => once('s' + p, () => sackSheet(p)), print: (p = 'flowers') => once('f' + p, () => flowers(ctx, { print: p })), label: () => once('l', labelPic), back: () => once('b', backPic) }; })()); return KEEP.get(ctx); }

// a sheet of nx x ny cells, f(u, v) → [x, y, z] or [x, y, z, tu, tv]; u, v 0..1, v downward. keep = true: the geometry remembers its grid for move()
export function grid(nx, ny, f, uv = (u, v) => [u, 1 - v]) { const g = new THREE.BufferGeometry(), n = (nx + 1) * (ny + 1), P = new Float32Array(n * 3), T = new Float32Array(n * 2), I = [];
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) { const p = f(i / nx, j / ny); P.set(p.slice(0, 3), k * 3); T.set(p.length > 3 ? [p[3], p[4]] : uv(i / nx, j / ny), k * 2); if (i < nx && j < ny) { const a = k, b = k + 1, c = k + nx + 1, d = c + 1; I.push(a, c, b, b, c, d); } }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
export const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; return o; };

// ── the paper label ──
function labelPic() { const W = 1024, H = 700, cv = Lt.canvas(W, H), c = cv.getContext('2d'); c.fillStyle = '#efe0ba'; c.fillRect(0, 0, W, H); Lt.mottle(c, 0, 0, W, H, { cell: 60, a: .16, seed: 4 }); Lt.mottle(c, 0, 0, W, H, { cell: 9, a: .08, seed: 5 });
  c.strokeStyle = FLOWER.ink; c.lineWidth = 14; c.strokeRect(34, 34, W - 68, H - 68); c.lineWidth = 4; c.strokeRect(56, 56, W - 112, H - 112);
  ink(c, NAME[0], W / 2, 190, 150, W - 190, { wear: .03 }); ink(c, NAME[1], W / 2, 370, 220, W - 250, { wear: .03 }); ink(c, NAME[2], W / 2, 560, 112, 520, { wear: .03 }); c.fillStyle = FLOWER.ink; for (const s of [0, 1]) c.fillRect(s ? W - 250 : 110, 556, 140, 6); return Lt.tex(cv); }
// its back: the same paper, yellowed, with the streaks of the paste that held it
function backPic() { const W = 512, H = 350, cv = Lt.canvas(W, H), c = cv.getContext('2d'); c.fillStyle = '#d6c398'; c.fillRect(0, 0, W, H); Lt.mottle(c, 0, 0, W, H, { cell: 46, a: .22, seed: 14 }); Lt.mottle(c, 0, 0, W, H, { cell: 6, a: .1, seed: 15 });
  c.strokeStyle = 'rgba(150,112,58,.35)'; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { c.lineWidth = 9 + (i % 3) * 5; c.beginPath(); c.moveTo(18 + i * 56, 30 + (i % 4) * 12); c.bezierCurveTo(44 + i * 56, 110, 6 + i * 56, 220, 34 + i * 56, 318 - (i % 3) * 16); c.stroke(); } return Lt.tex(cv); }
// w x h on a surface: surf(x, y) → { p, n } for x -w/2..w/2, y -h/2..h/2 (y up on the label), in the parent's frame. axis = the way it leaves (away from the surface), travel = how far.
export async function paperLabel(ctx, { w = .17, h = .116, surf, axis = V(0, -.4, 1), travel = .12, name = 'paper label', wet = false, relax = 0 }) {   // relax 0..1: how much of the curl lies back down while it slides
  const C = await cloth(ctx), NX = 22, NY = 15, SX = 28, SY = 20, R = [], group = new THREE.Group(), ax = axis.clone().normalize(); group.name = name;
  for (let j = 0; j <= SY; j++) for (let i = 0; i <= SX; i++) R.push(surf((i / SX - .5) * w, (j / SY - .5) * h));
  const O = R[(SY / 2) * (SX + 1) + SX / 2].p.clone(); group.position.copy(O);   // its origin: the middle of the paper
  const at = (x, y, lift, out) => { const i = clamp((x / w + .5) * SX, 0, SX - 1e-6), j = clamp((y / h + .5) * SY, 0, SY - 1e-6), a = Math.floor(i), b = Math.floor(j), s = i - a, t = j - b, q = (k, l) => R[l * (SX + 1) + k]; const n = V(), p = V(); for (const [k, l, m] of [[a, b, (1 - s) * (1 - t)], [a + 1, b, s * (1 - t)], [a, b + 1, (1 - s) * t], [a + 1, b + 1, s * t]]) { p.addScaledVector(q(k, l).p, m); n.addScaledVector(q(k, l).n, m); } return out.copy(p).addScaledVector(n.normalize(), .0012 + lift).sub(O); };
  // the peel: a fold runs from the upper right corner toward the lower left; what it has passed curls back off the cloth
  const dir = [-.78, -.62], len = Math.hypot(...dir), dx = dir[0] / len, dy = dir[1] / len, D = -(dx * w + dy * h), RO = .021, AM = 2.05, tmp = V();
  const bend = (u, v, k, out) => { const x = (u - .5) * w, y = (.5 - v) * h, d = (x - w / 2) * dx + (y - h / 2) * dy, c = D * .66 * ss(0, .55, k) * (1 - relax * ss(.55, 1, k)), q = c - d; if (q <= 0) return at(x, y, 0, out); const a = Math.min(q / RO, AM), rest = Math.max(0, q - RO * AM), nd = c - RO * Math.sin(a) - rest * Math.cos(a), lift = RO * (1 - Math.cos(a)) + rest * Math.sin(a); return at(x + (nd - d) * dx, y + (nd - d) * dy, lift, out); };
  const g = grid(NX, NY, (u, v) => bend(u, v, 0, tmp).toArray()), front = C.S.paper.clone(), back = C.S.paper.clone(); front.map = C.label(); front.color.set(wet ? '#d9d5cd' : '#ffffff'); front.roughness = wet ? .55 : .85; front.normalMap = null; front.side = THREE.FrontSide; back.map = C.back(); back.color.set('#ffffff'); back.side = THREE.BackSide; back.normalMap = null; back.emissive.setScalar(.09); back.emissiveMap = back.map; front.needsUpdate = back.needsUpdate = true;
  group.add(mesh(g, front, ''), mesh(g, back, '')); let was = 0;
  const set = k => { k = clamp(k); if (k === was) return; was = k; const P = g.attributes.position; for (let j = 0, i = 0; j <= NY; j++) for (let q = 0; q <= NX; q++, i++) { bend(q / NX, j / NY, k, tmp); P.setXYZ(i, tmp.x, tmp.y, tmp.z); } P.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); group.position.copy(O).addScaledVector(ax, travel * ss(.5, 1, k)); };
  const corner = () => { bend(1, 0, was, tmp); group.updateWorldMatrix(true, false); return tmp.clone().applyMatrix4(group.matrixWorld); };
  return { group, set, corner, opening: { name, part: name, kind: 'push', axis: ax.toArray(), motion: 'soaked loose at a corner, peeled back and drawn off', limits: { m: [0, travel] }, source: 'paper labels that soak off: North Dakota State Museum blog; the travel is assumed (A)', set } };
}
const shell = (ctx, group, parent, o) => { (parent || ctx.scene).add(group); const api = { group, opens: [], sections: [], fixed: {}, drawn: {}, grips: [], anchors: {}, walk: { for: .8, legs: [], at: {} }, plain: 'one sack: no rooms', set({ label, open = {} } = {}) { const k = label ?? open['paper label']; if (k != null && api.paper) api.paper.set(k); return api; }, labelCorner: () => api.paper?.corner(), ...o }; return api; };
const sized = api => { api.group.updateMatrixWorld(true); const inv = api.group.matrixWorld.clone().invert(), b = new THREE.Box3(); api.group.traverse(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv)); } }); const s = b.getSize(V()); api.dims = { w: s.x, h: s.y, d: s.z }; api.anchors.top = [0, b.max.y, 0]; api.anchors.middle = b.getCenter(V()).toArray(); return api; };

// the full-model walk (lib/walk.js): from the front right round to the label as it soaks loose and slides down the sack, then past the left end. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { legs: [{ name: 'round the sack', keys: [[0, .95, .76, 1.55, 0, .11, 0, 40], [1.6, .42, .56, 1.34, 0, .11, .1, 38], [2.8, .08, .46, 1.12, -.02, .1, .2, 36], [4.0, -.2, .48, 1.16, -.03, .09, .2, 36], [5.4, -.82, .66, 1.36, 0, .11, .02, 40], [7.0, -1.05, .78, .55, 0, .11, 0, 42]] }], at: { 'paper label': 2.0 } };
export async function build(ctx, { print = 'flowers', label = patterned(print), parent = null } = {}) {
  const [C, K] = await Promise.all([cloth(ctx), goods(ctx)]), group = new THREE.Group(), body = K.sack_flour(1); group.name = 'printed sack'; body.name = 'full sack'; group.add(body);
  const api = shell(ctx, group, parent, { walk: { for: 1.6, ...WALK } }); let skin = null; body.traverse(m => { if (m.isMesh && (!skin || m.geometry.attributes.position.count > skin.geometry.attributes.position.count)) skin = m; });
  skin.material = C.mat(C.sack(print), { two: false, rep: [.96 / .27, .48 / .27] }); skin.name = 'sack cloth';   // our own copy: the shop's sacks keep theirs
  api.fixed['sewn end'] = 'sewn shut with string: a full sack is cut open'; api.drawn = { 'sack cloth': 'the name or the flowers are printed on the cloth', ...(label ? { 'paper label': 'printed paper' } : {}) };
  api.grips = [{ name: 'sides', part: 'printed sack', kind: 'round', at: [-.29, .12, 0], note: 'both hands at its two short ends, half way up' }];
  if (label) { const rc = new THREE.Raycaster(), dn = V(0, 0, -1), X = -.02, Y = .137; group.updateMatrixWorld(true); const inv = skin.matrixWorld.clone().invert(), ray = new THREE.Mesh(skin.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const surf = (x, y) => { rc.set(V(X + x, Y + y, 1), dn); const h = rc.intersectObject(ray, false)[0]; return { p: h.point.clone(), n: h.face.normal.clone().lerp(V(0, 0, 1), .5).normalize() }; }; void inv;
    api.paper = await paperLabel(ctx, { surf, axis: V(0, -1, .32), travel: .048, relax: .72 }); api.paper.opening.motion = 'soaked loose at a corner, peeled back, then slides down the sack as the paper lies back'; group.add(api.paper.group); api.opens.push(api.paper.opening); }
  return sized(api);
}

export async function buildEmpty(ctx, { print = 'name', label = false, wet = false, w = .5, h = .74, parent = null } = {}) {
  const C = await cloth(ctx), group = new THREE.Group(); group.name = 'empty sack'; const api = shell(ctx, group, parent, {});
  const bump = (x, z) => .0042 * Math.sin(x * 31 + Math.sin(z * 9) * 1.7) * Math.sin(z * 13 + x * 5 + 1) + .003 * Math.sin(z * 37 + x * 21) + .0035 * Math.sin((x + z) * 17 + 2);
  const lay = top => (u, v) => { const e = Math.pow(1 - Math.pow(Math.abs(2 * u - 1), 6), .5) * (1 - Math.pow(v, 14)), x = (u - .5) * w * (1 - .02 * Math.sin(v * 7 + 1)) + .004 * Math.sin(v * 23), z = (v - .5) * h + .005 * Math.sin(u * 19 + 1); return [x, .0016 + e * (.0105 + bump(x, z) + (top ? .0035 + .008 * ss(.12, 0, v) : -.0085 - bump(x, z) * .9)), z]; };
  const uv = patterned(print) ? (u, v) => [u * w, -v * h] : (u, v) => [u, 1 - v], m = C.mat(patterned(print) ? C.print(print) : C.name(w, h), { wet, rep: patterned(print) ? null : [w / .27, h / .27] });
  group.add(mesh(grid(34, 44, lay(true), uv), m, 'sack cloth'), mesh(grid(20, 26, lay(false), uv), C.mat(C.plain(), { wet }), 'sack back'));
  api.drawn = { 'sack cloth': 'printed cloth' };
  if (label) { const f = lay(true), W = .17, H = .116, Z = .02, surf = (x, y) => { const p = V(...f(x / w + .5, (Z - y) / h + .5)); return { p, n: V(0, 1, 0) }; }; api.paper = await paperLabel(ctx, { w: W, h: H, surf, axis: V(0, .5, 1), travel: .13, wet }); group.add(api.paper.group); api.opens.push(api.paper.opening); }
  return sized(api);
}

export async function buildScrap(ctx, { print = 'flowers', w = .12, h = .14, parent = null } = {}) {
  const C = await cloth(ctx), group = new THREE.Group(); group.name = 'dress scrap'; const api = shell(ctx, group, parent, { plain: 'one piece of cloth: no rooms' });
  const NX = Math.round(w / .003), NY = Math.round(h / .003), A = .62, tooth = (i, n) => (i === 0 || i === n), hang = (x, y) => { const X = x * Math.cos(A) - y * Math.sin(A), Y = -x * Math.sin(A) - y * Math.cos(A), d = Math.hypot(x, y), a = Math.atan2(y, x) - PI / 4; return [X, Y, .012 * Math.sin(a * 5.2) * ss(.01, .1, d) + .55 * d * d * .9 - .006 * Math.sin(d * 34)]; };   // it hangs by its corner, a soft fold runs out from the fingers
  const f = (u, v) => { const i = Math.round(u * NX), j = Math.round(v * NY); let x = u * w, y = v * h; if (tooth(i, NX) && j % 2) x += i ? -.0032 : .0032; if (tooth(j, NY) && i % 2) y += j ? -.0032 : .0032; return [...hang(x, y), x + .043, -y - .02]; };
  const g = grid(NX, NY, f), m = C.mat(patterned(print) ? C.print(print) : C.plain(), {}), ix = g.index.array, P = g.attributes.position, near = [], far = [];
  for (let i = 0; i < ix.length; i += 3) { const d = Math.hypot(P.getX(ix[i]), P.getY(ix[i]), P.getZ(ix[i])); (d < .024 ? near : far).push(ix[i], ix[i + 1], ix[i + 2]); }
  const cut = L => { const q = g.clone(); q.setIndex(L); return q.toNonIndexed(); }; group.add(mesh(cut(far), m, 'scrap cloth'), mesh(cut(near), m, 'handle'));   // one cloth, two names: the shared normals leave no seam
  api.grips = [{ name: 'handle', part: 'handle', kind: 'handle', at: [0, 0, 0], note: 'thumb and finger on the corner' }]; api.drawn = { 'scrap cloth': 'printed cloth' }; return sized(api);
}

// ?m=props/printed_sack: t = 0 the flowered sack with its label (what the checks read) · 1 the name sack · 2 the label half off · 3 empty sacks, name and flowers · 4 the scrap held to the sack · 5 dots, flowers, checks
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), P = [], add = async (A, o) => { const Q = await stage(ctx, A, o); Q.show(false); o.views.forEach((_, i) => P.push([Q, i])); return Q; };
  const F = await build(ctx, { print: 'flowers' }), N = await build(ctx, { print: 'name' }), views = [{ pos: [.7, .75, 1.75], look: [0, .11, 0], fov: 36, set: { label: 0 } }];
  await add(F, { kind: 'floor', views }); await add(N, { kind: 'floor', views: [{ pos: [-.6, 1.05, 1.6], look: [0, .11, 0], fov: 36 }] });
  const F2 = await build(ctx, { print: 'flowers' }); await add(F2, { kind: 'floor', views: [{ pos: [.5, .42, 1.05], look: [0, .12, .12], fov: 36, set: { label: .5 } }] });
  const E = new THREE.Group(), e1 = await buildEmpty(ctx, { print: 'name', parent: E }), e2 = await buildEmpty(ctx, { print: 'flowers', label: true, wet: true, parent: E }), e3 = await buildScrap(ctx, { parent: E }); e1.group.position.x = -.31; e2.group.position.x = .31; e2.set({ label: .35 }); e3.group.rotation.x = -1.35; e3.group.position.set(-.02, .035, -.3); E.name = 'empty sacks'; ctx.scene.add(E);
  await add({ group: E, set() {} }, { kind: 'counter', views: [{ pos: [.05, 2.0, 1.45], look: [0, 0, 0], fov: 47 }] });
  const G2 = new THREE.Group(), s = await build(ctx, { print: 'flowers', label: false, parent: G2 }), c = await buildScrap(ctx, { parent: G2 }); G2.name = 'match'; c.group.position.set(-.02, .235, .27); void s; ctx.scene.add(G2); await add({ group: G2, set() {} }, { kind: 'counter', views: [{ pos: [.2, .4, 1.15], look: [0, .13, .1], fov: 36 }] });
  const H = new THREE.Group(); H.name = 'the choice'; ctx.scene.add(H); for (const [i, k] of ['dots', 'flowers', 'checks'].entries()) (await build(ctx, { print: k, parent: H })).group.position.x = (i - 1) * .64; await add({ group: H, set() {} }, { kind: 'floor', views: [{ pos: [0, 1.9, 4.6], look: [0, .1, 0], fov: 44 }] });
  return { dur: P.length, views: P.map(([Q, i]) => Q.views[i]), model: F.group, api: F, update(t) { const [Q, i] = P[clamp(Math.floor(t + 1e-6), 0, P.length - 1)]; Q.update(i); } };
}
