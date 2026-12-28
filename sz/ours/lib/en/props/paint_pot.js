// props/paint_pot.js (Cons & Coins, on the Segment Zero engine): a SIGN PAINTER'S THINGS of the 1890s, three parts that come apart: a flat filling-in brush (varnished handle, tin
// ferrule with two crimped beads, hair with a wet black tip), an open tin of black paint (soldered seam, rolled rims, wire bail, paint run down the side) and the nailed packing crate it stands on.
// Facts and what is assumed: sz/ours/models/proof/paint_pot/rounds.md.
// Units: metres. Brush and tin are drawn K = 1.4x for the puppets' hands, the crate is real size.
//   brush(ctx) → Group 'brush', ORIGIN = the grip on the handle, leaning 35° so that the tip points down and to +X (BRUSH.tip); thin along Z; parts 'handle', 'ferrule', 'bristles'
//   tin(ctx) → Group 'paint pot', ORIGIN = the middle of its bottom, open on top; parts 'paint pot', 'paint'      crate(ctx) → Group 'crate', ORIGIN = the middle of its bottom, flat top at CRATE.h
//   build(ctx, { scale = 1, parent }) → { group, set, grips, dims }: the tin on the crate, the brush laid across its rim;  set({ apart: 0..1 }) moves the three apart, side by side
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mesh, paint, specks, rig, K } from './desk_kit.js';

const { G } = M, A = 35 * Math.PI / 180, BLACK = '#141110';
export const BRUSH = { tip: [Math.sin(A) * .155, -Math.cos(A) * .155, 0] };
export const TIN = { r: .065 * K, h: .095 * K }, CRATE = { w: .5, h: .36, d: .38 };
const rnd = i => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };

// a closed body through oval rings [y, half width x, half depth z, squareness 2..5], from top to bottom; ripple = grooves of the hair
function loft(rings, seg, ripple = 0) {
  const P = [], U = [], I = [], n = seg + 1;
  rings.forEach(([y, rx, rz, q = 2], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = 1 + ripple * Math.sin(a * 13) * Math.min(1, j / 2);
    P.push(Math.sign(c) * Math.abs(c) ** (2 / q) * rx * f, y, Math.sign(s) * Math.abs(s) ** (2 / q) * rz * f); U.push(i / seg, j / (rings.length - 1)); } });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < rings.length; j++) { const a = j * n, b = a + seg, v = [0, 1, 2].map(k => N.array[a * 3 + k] + N.array[b * 3 + k]), l = Math.hypot(...v) || 1; N.setXYZ(a, ...v.map(e => e / l)); N.setXYZ(b, ...v.map(e => e / l)); }   // no seam where the ring closes
  return g;
}

export function brush(ctx) {
  const g = new THREE.Group(); g.name = 'brush'; const inner = new THREE.Group(); inner.rotation.z = A; g.add(inner);
  const wood = new THREE.MeshPhysicalMaterial({ map: paint(64, 256, (c, w, h) => { c.fillStyle = '#7d4c2c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${i % 2 ? '58,24,10' : '190,112,60'},${.06 + .14 * rnd(i)})`; c.fillRect(rnd(i + 60) * w, 0, 1 + 2 * rnd(i + 90), h); }
    c.fillStyle = 'rgba(16,13,12,.92)'; for (let i = 0; i < 9; i++) c.fillRect(rnd(i + 7) * w, h * (.90 + .06 * rnd(i + 3)), 5, h * .1); }).map, roughness: .34, clearcoat: .5, clearcoatRoughness: .28, envMapIntensity: .7 });
  const hair = paint(256, 64, (c, w, h) => { c.fillStyle = '#4a3222'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${i % 2 ? '22,13,8' : '134,96,62'},${.12 + .3 * rnd(i)})`; c.fillRect(rnd(i + 31) * w, 0, 1, h); } }, { roughness: .8 });
  const wet = new THREE.MeshPhysicalMaterial({ color: BLACK, roughness: .3, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .6 }), tinM = M.steel(.36);
  const add = (geo, mat, name) => inner.add(mesh(geo, mat, name));
  add(loft([[.12, .0002, .0002], [.1198, .0022, .002], [.118, .0042, .0036], [.112, .0056, .0048], [.098, .0066, .0054], [.075, .0060, .0050], [.045, .0054, .0047], [.015, .0058, .0050], [-.015, .0072, .0054], [-.04, .0092, .0052], [-.0595, .0100, .0049], [-.064, .0100, .0049]], 20), wood, 'handle');
  const F = [[-.0590, .0102, .0050, 2.4], [-.0592, .0109, .0057, 2.4], [-.0605, .0110, .0058, 2.5], [-.0655, .0111, .0056, 2.6], [-.0662, .0116, .0061, 2.6], [-.0674, .0116, .0061, 2.6], [-.0681, .0112, .0055, 2.7], [-.0715, .0112, .0054, 2.8], [-.0722, .0117, .0059, 2.8], [-.0734, .0117, .0059, 2.8], [-.0741, .0113, .0053, 3], [-.0985, .0114, .0045, 3.4], [-.0998, .0114, .0045, 3.4], [-.1000, .0108, .0039, 3.4]];
  add(loft(F, 28), tinM, 'ferrule');
  for (const z of [-1, 1]) add(new THREE.SphereGeometry(.0013, 8, 5).scale(1, 1, .5).translate(0, -.0627, z * .0057), tinM, 'ferrule');   // the two tacks through the ferrule
  const B = y => { const u = (-.0985 - y) / .0565; return [y, .0107 * (1 + .10 * Math.sin(u * 2.4) - .16 * u * u), .0039 * (1 + .14 * Math.sin(u * 2.6)) * (1 - .80 * u ** 1.7) + .0001, 3]; };   // the hair swells a little, then draws to a chisel edge
  add(loft([-.0985, -.103, -.108, -.114, -.120, -.1255].map(B), 52, .035), hair, 'bristles');
  const W = [-.1240, -.1245, -.130, -.136, -.142, -.148, -.1525, -.1548].map(B); W[0] = [W[0][0], W[0][1] * .98, W[0][2] * .96, 3]; for (let i = 1; i < W.length; i++) W[i] = [W[i][0], W[i][1] * 1.03, W[i][2] * 1.06 + .0002, 3]; W.push([-.155, W.at(-1)[1] * .9, .0003, 3], [-.155, .0001, .0001, 3]);
  add(loft(W, 40, .03), wet, 'bristles');   // the wet black tip
  return g;
}

export function tin(ctx) {
  const g = new THREE.Group(), { r, h } = TIN; g.name = 'paint pot';
  const metal = new THREE.MeshStandardMaterial({ color: '#c3c5bf', metalness: .55, roughness: .42, envMapIntensity: 1, map: paint(512, 256, (c, w, v) => { c.fillStyle = '#d2d1cb'; c.fillRect(0, 0, w, v); specks(c, w, v, 500, 'rgba(70,62,52,.20)', 3, 2); specks(c, w, v, 40, 'rgba(116,72,40,.30)', 7, 9); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(60,58,54,${.04 + .06 * rnd(i)})`; c.fillRect(rnd(i + 5) * w, rnd(i + 25) * v, 30 + 80 * rnd(i + 45), 1); } }).map });
  const black = new THREE.MeshPhysicalMaterial({ color: BLACK, roughness: .2, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: .7 }), dry = M.matte('#1a1614', .5), wire = M.iron(.45), add = (geo, mat, name, ...p) => { const m = mesh(geo, mat, name, ...p); g.add(m); return m; };
  add(G.lathe([[0, .0042], [r - .006, .0042], [r - .0045, .0040], [r - .004, .0004], [r - .003, 0], [r - .0006, 0], [r, .0006], [r, .0046], [r - .0004, .0052], [r - .0022, .0056], [r - .0024, .0064], [r - .0024, .030], [r - .0024, h - .034], [r - .0024, h - .0084], [r - .0022, h - .0078], [r + .0002, h - .0070], [r + .0016, h - .0052], [r + .0020, h - .0030], [r + .0012, h - .0009], [r - .0006, h], [r - .0026, h - .0008], [r - .0036, h - .0030], [r - .0038, h - .0060], [r - .0038, h - .012], [r - .0038, .010], [r - .0040, .0068], [r - .006, .0064], [0, .0064]], 56).rotateY(Math.PI), metal, 'paint pot');
  add(G.rbox(.0052, h - .017, .0016, .0006, 1), M.steel(.55), 'paint pot', 0, h / 2 - .0014, -(r - .0020));   // the soldered lap seam
  add(G.lathe([[0, h - .0225], [r - .012, h - .0225], [r - .0060, h - .0220], [r - .0044, h - .0205], [r - .0037, h - .0190], [r - .0030, h - .0200]], 48).rotateY(Math.PI), black, 'paint');
  // paint wiped off on the rim over the front, and what ran down from there
  const arc = (a0, a1, n = 18) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([Math.cos(a) * (r - .0009), h - .0012 - .0012 * (i === 0 || i === n), Math.sin(a) * (r - .0009)]); } return G.tube(p.filter((_, i) => i % 3 === 0), .0031, 8); };
  const wipe = [arc(.35, 1.35)], cap = a => new THREE.SphereGeometry(.0031, 8, 6).translate(Math.cos(a) * (r - .0009), h - .0024, Math.sin(a) * (r - .0009)); wipe.push(cap(.35), cap(1.35));
  for (const [a, w, l] of [[.46, .0042, .030], [.66, .0058, .070], [.84, .0040, .044], [1.02, .0050, .092], [1.2, .0038, .024]]) { const rad = r - .0024, q = new THREE.CapsuleGeometry(w, l, 5, 10).scale(1, 1, .34); q.translate(0, h - .004 - l / 2, rad); wipe.push(q.rotateY(Math.PI / 2 - a));
    wipe.push(new THREE.SphereGeometry(w * 1.07, 10, 8).scale(1, 1.5, .40).translate(0, h - .004 - l, rad).rotateY(Math.PI / 2 - a)); }   // the bead at the foot of each run
  add(G.merge(wipe), dry, 'paint pot');
  // the wire bail, dropped against the back, in two soldered ears
  const er = r + .0008, ey = h - .020, bail = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; bail.push([Math.cos(a) * (er + .0030), ey - .052 * Math.sin(a) ** .8, -Math.sin(a) * (er + .0022)]); }
  add(G.tube(bail, .0014, 6), wire, 'paint pot');
  for (const s of [-1, 1]) { add(G.rbox(.0032, .017, .014, .0011, 2), metal, 'paint pot', s * (r - .0012), ey, 0); add(new THREE.SphereGeometry(.0030, 10, 8), wire, 'paint pot', s * (er + .0030), ey, 0); }
  return g;
}

export function crate(ctx) {
  const g = new THREE.Group(), { w, h, d } = CRATE, T = .015, gap = .003, X = { a: [], b: [] }; g.name = 'crate';
  const wood = (c, k) => { const m = paint(1024, 512, (x, w, v) => { x.fillStyle = c; x.fillRect(0, 0, w, v);   // planed pine, the grain along the board (U in metres / .6), no joint and no nail in the picture
    for (let i = 0; i < 230; i++) { const y = rnd(i + k) * v, a = 2 + 5 * rnd(i + k + 300), q = rnd(i + k + 600) * 6.28; x.strokeStyle = i % 3 ? `rgba(74,44,18,${.05 + .16 * rnd(i + k + 900)})` : `rgba(236,204,150,${.05 + .12 * rnd(i + k + 900)})`; x.lineWidth = .8 + 2.6 * rnd(i + k + 1200) ** 2;
      x.beginPath(); for (let u = 0; u <= w; u += 32) { const f = y + a * Math.sin(u / w * 6.28318 + q); u ? x.lineTo(u, f) : x.moveTo(u, f); } x.stroke(); }
    specks(x, w, v, 260, 'rgba(60,40,22,.16)', 3, k); }, { roughness: .86, envMapIntensity: .5 }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(1 / .6, 1 / .3); return m; }, nails = [], bx = (k, L, H, D, x, y, z, swap, i) => X[k].push(G.boxUV(G.rbox(L, H, D, .0018, 1), { swap, off: [rnd(i) * 3, rnd(i + 40) * 3] }).translate(x, y, z));
  const nail = (x, y, z, ax) => { const c = new THREE.CylinderGeometry(.0034, .0034, .0012, 8); if (ax) c.rotateX(Math.PI / 2); nails.push(c.translate(x, y, z)); };
  const bd = (d - 2 * gap) / 3, sh = (h - 2 * T - gap) / 2; let i = 1;
  for (const y of [T / 2, h - T / 2]) for (let j = -1; j <= 1; j++, i++) { const z = j * (bd + gap); bx(j ? 'a' : 'b', w, T, bd, 0, y, z, false, i); if (y > T) for (const s of [-1, 1]) for (const e of [-1, 1]) nail(s * (w / 2 - .022 - .004 * rnd(i + s)), h + .0001, z + e * bd * .30, 0); }   // bottom and lid, three boards each
  for (const s of [-1, 1]) for (let j = 0; j < 2; j++, i++) { const y = T + sh / 2 + j * (sh + gap); bx(j ? 'b' : 'a', w, sh, T, 0, y, s * (d / 2 - T / 2), false, i); for (const x of [-1, 1]) for (const e of [-1, 1]) nail(x * (w / 2 - .022 - .004 * rnd(i + x)), y + e * sh * .30, s * (d / 2 + .0001), 1); }   // the long sides
  const iw = d - 2 * T, ih = h - 2 * T;
  for (const s of [-1, 1]) { for (let j = 0; j < 2; j++, i++) bx(j ? 'a' : 'b', .018, sh, iw, s * (w / 2 - .029), T + sh / 2 + j * (sh + gap), 0, false, i);   // the ends stand in between, with two cleats outside, flush with the ends of the boards
    for (const z of [-1, 1]) { i++; bx('b', .020, ih, .045, s * (w / 2 - .0102), h / 2, z * (iw / 2 - .0225), true, i); for (const y of [.2, .4, .62, .82]) { const c = new THREE.CylinderGeometry(.0034, .0034, .0012, 8).rotateZ(Math.PI / 2); nails.push(c.translate(s * (w / 2 - .0001), h * y, z * (iw / 2 - .0225))); } } }
  g.add(mesh(G.merge(X.a), wood('#9f8259', 3), 'crate boards'), mesh(G.merge(X.b), wood('#90724e', 11), 'crate boards b'), mesh(G.merge(nails), M.iron(.6), 'crate nails'));
  return g;
}

export function build(ctx, { scale = 1, parent = null } = {}) {
  const { group, inner } = rig('paint_pot', scale, parent), C = crate(ctx), T = tin(ctx), B = brush(ctx); inner.add(C, T, B);
  const set = ({ apart } = {}) => { if (apart != null) { const u = apart, e = (a, b) => a + (b - a) * u;
    T.position.set(e(-.07, .40), e(CRATE.h, 0), e(.03, .10)); B.position.set(e(-.07, .43), e(CRATE.h + TIN.h + .0062, .0060), e(.03, .30)); B.rotation.set(0, 0, Math.PI / 2 - A, 'YXZ'); } return api; };
  const api = { group, set, opens: [], sections: [], plain: 'three loose things: brush, tin and crate; none of them opens', fixed: { 'crate nails': 'driven home' }, drawn: {}, parts: { brush: B, tin: T, crate: C },
    grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], dims: { w: CRATE.w * scale, h: (CRATE.h + TIN.h + .0123) * scale, d: CRATE.d * scale } };
  set({ apart: 0 }); return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene });
  return stage(ctx, O, { kind: 'yard', views: [{ pos: [.75, .78, 1.35], look: [0, .25, 0], fov: 34, set: { apart: 0 } }, { pos: [.12, .68, .66], look: [-.03, .43, .03], fov: 40, set: { apart: 0 } },
    { pos: [.60, .34, 1.02], look: [.47, .05, .18], fov: 38, set: { apart: 1 } }, { pos: [-1.05, .52, -.85], look: [0, .22, 0], fov: 34, set: { apart: 0 } }] });
}
