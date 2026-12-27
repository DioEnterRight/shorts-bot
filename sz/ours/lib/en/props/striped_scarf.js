// props/striped_scarf.js (Cons & Coins, on the Segment Zero engine): a knitted woollen SCARF 22 x 180 cm in garter stitch with college stripes, a fringe of knotted tassels at both ends and a fuzz of loose fibres;
// folded over the brass bar of a small oak hall rail, or worn round the neck of a turned shop bust. Shapes of the rail and the bust: sz/ours/blender/striped_scarf.py. Facts: sz/ours/models/proof/striped_scarf/rounds.md.
// Takes the place of made/striped_scarf. Units: metres. setting 'hook': y = 0 the tip of the longer fringe, the wall is z = 0, the room +Z. setting 'neck': y = 0 under the bust's foot.
//   const K = await build(ctx, { parent, scale = 1, setting = 'hook' | 'neck', form = true, colours = [ground, stripe, edge] })
//     setting 'neck' with form: false = the scarf alone as worn, ORIGIN at the middle of the neck (radius .058), for a figure
//   K.set({ sway: -1..1 })      the hanging ends swing a little (metres of 4 cm at the tips)
import * as THREE from 'three';
import * as MESH from './striped_scarf_mesh.js';
import { kit, own, painted, thing, clamp } from '../lib/thing.js';

const WIDE = .22, LEN = 1.80, THICK = .0064, NU = 40, NV = 200, NECK = .82, BAR = [.985, .070], FR = .098;
const V = (x, y, z) => new THREE.Vector3(x, y, z), ss = v => { v = clamp(v); return v * v * (3 - 2 * v); };
// the way of the scarf's middle line: [place, direction of its width, how wide it lies, how deep its folds are]
const hook = () => { const [y, z] = BAR, r = .019, K = [], k = (p, w, c, a, roll = 0) => K.push({ p: V(...p), w: V(...w), c, a, roll, tu: 0 });
  k([-.040, .100, z - r - .004], [1, .03, 0], .200, .006); k([-.038, .30, z - r + .004], [1, .01, .04], .188, .009); k([-.030, .55, z - r - .002], [1, -.01, -.03], .168, .011); k([-.016, .80, z - r], [1, 0, 0], .140, .011); k([-.004, .93, z - r], [1, 0, 0], .124, .005, .5);
  for (let i = 0; i <= 6; i++) { const a = Math.PI * i / 6; k([-.002 + .006 * i / 6, y + r * Math.sin(a), z - r * Math.cos(a)], [1, 0, 0], .126, .0035, .5); }
  k([.006, .93, z + r + .001], [1, 0, 0], .124, .005, .5); k([.018, .78, z + r + .011], [1, -.02, .03], .145, .012); k([.032, .55, z + r + .007], [1, .01, -.04], .172, .011); k([.040, .33, z + r + .014], [1, 0, .03], .190, .009); k([.043, .145, z + r + .009], [1, -.03, 0], .200, .006); return K; };
const neck = () => { const K = [], k = (p, w, c, a, roll = 0, tu = 0) => K.push({ p: V(...p), w: V(...w), c, a, roll, tu }), o = (deg, y, rho) => [rho * Math.cos(deg * Math.PI / 180), NECK + y, rho * Math.sin(deg * Math.PI / 180)];
  k([-.085, .135, .146], [1, 0, 0], .185, .007); k([-.082, .34, .150], [1, .02, 0], .175, .009); k([-.072, .55, .155], [1, .08, 0], .160, .010); k([-.050, .690, .150], [1, .25, 0], .130, .010, 0, .15); k([0, .755, .122], [.55, .8, .05], .098, .006, .8, .7);
  for (const [d, y] of [[48, -.020], [15, 0], [-25, .012], [-65, .020], [-105, .020], [-145, .014], [-185, .008], [-222, .004]]) k(o(d, y, .079), [0, 1, 0], .060, .002, 1, 1);
  k([-.010, .775, .112], [-.45, .88, .05], .098, .006, .8, .7); k([.045, .715, .162], [1, .35, 0], .125, .010, 0, .15); k([.074, .58, .178], [1, .08, 0], .155, .011); k([.082, .40, .160], [1, -.02, 0], .172, .009); k([.086, .20, .150], [1, 0, 0], .185, .007); return K; };
// ── tubes, sheets and ribbons that are laid again for every pose ──
function sheet(nu, nv, thick, material, name, uvw = 1, uvh = 1) {   // two skins and a rim round them; lay(P) with P(i, j) -> Vector3; the outer skin looks along du × dv
  const n = (nu + 1) * (nv + 1), id = (i, j) => j * (nu + 1) + i, rim = []; for (let i = 0; i < nu; i++) rim.push([i, 0]); for (let j = 0; j < nv; j++) rim.push([nu, j]); for (let i = nu; i > 0; i--) rim.push([i, nv]); for (let j = nv; j > 0; j--) rim.push([0, j]);
  const G = new THREE.BufferGeometry(), pos = new Float32Array((2 * n + 2 * rim.length) * 3), nor = new Float32Array(pos.length), uv = new Float32Array(pos.length / 3 * 2), ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) for (const q of [0, n]) uv.set([i / nu * uvw, j / nv * uvh], 2 * (q + id(i, j)));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); ix.push(a, b, d, b, c, d, n + a, n + d, n + b, n + b, n + d, n + c); }
  rim.forEach((_, k) => { const a = 2 * n + 2 * k, b = 2 * n + 2 * ((k + 1) % rim.length); ix.push(a, a + 1, b, b, a + 1, b + 1); });
  G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); G.setIndex(ix);
  const mesh = new THREE.Mesh(G, material); mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const du = new THREE.Vector3(), dv = new THREE.Vector3(), nn = new THREE.Vector3(), V = [];
  mesh.lay = P => { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) V[id(i, j)] = P(i, j);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { du.subVectors(V[id(Math.min(nu, i + 1), j)], V[id(Math.max(0, i - 1), j)]); dv.subVectors(V[id(i, Math.min(nv, j + 1))], V[id(i, Math.max(0, j - 1))]); nn.crossVectors(du, dv).normalize(); const v = V[id(i, j)], o = 3 * id(i, j), h = thick / 2;
      pos.set([v.x + nn.x * h, v.y + nn.y * h, v.z + nn.z * h], o); pos.set([v.x - nn.x * h, v.y - nn.y * h, v.z - nn.z * h], o + 3 * n); nor.set([nn.x, nn.y, nn.z], o); nor.set([-nn.x, -nn.y, -nn.z], o + 3 * n); }
    rim.forEach(([i, j], k) => { const o = 3 * id(i, j), q = 3 * (2 * n + 2 * k), m = V[id(Math.max(1, Math.min(nu - 1, i)), Math.max(1, Math.min(nv - 1, j)))]; nn.subVectors(V[id(i, j)], m).normalize(); for (let c = 0; c < 3; c++) { pos[q + c] = pos[o + c]; pos[q + 3 + c] = pos[o + 3 * n + c]; } nor.set([nn.x, nn.y, nn.z], q); nor.set([nn.x, nn.y, nn.z], q + 3); });
    done(G); };
  return mesh;
}
const done = G => { for (const k of ['position', 'normal']) G.attributes[k].needsUpdate = true; G.computeBoundingSphere(); G.computeBoundingBox(); G.boundsTree?.refit(); };

// stripes along the whole length, the rows of the stitch and the soft mottling of spun wool
const stripes = ([ground, stripe, edge]) => painted(256, 2048, (c, w, h, R) => { const m = h / LEN; c.fillStyle = ground; c.fillRect(0, 0, w, h);
  for (let s = .075; s < LEN - .12; s += .215) { c.fillStyle = edge; c.fillRect(0, s * m, w, .062 * m); c.fillStyle = stripe; c.fillRect(0, (s + .017) * m, w, .028 * m); }
  for (let y = 0; y < h; y += 10) { c.fillStyle = 'rgba(30,4,4,.20)'; c.fillRect(0, y, w, 3); c.fillStyle = 'rgba(255,232,214,.07)'; c.fillRect(0, y + 4, w, 3); }
  for (let y = 0; y < h; y += 6) for (let x = 0; x < w; x += 7) { const q = R(); c.fillStyle = q < .5 ? `rgba(0,0,0,${.05 + q * .22})` : `rgba(255,240,220,${(q - .5) * .2})`; c.fillRect(x + (y / 6 % 2) * 3, y, 4 + R() * 3, 3 + R() * 3); } }, { seed: 12 });
const colourAt = ([ground, stripe, edge], s) => { const q = (s - .075) % .215; return s < .075 || s >= LEN - .12 || q > .062 ? ground : q > .017 && q < .045 ? stripe : edge; };
// garter stitch: ridge after ridge across the scarf, each a row of little arched loops, the next row set half a stitch over
const knit = () => painted(256, 256, (c, w, h) => { c.fillStyle = '#303030'; c.fillRect(0, 0, w, h); c.lineCap = 'round'; for (let y = 0; y < 4; y++) for (let x = -1; x < 9; x++) for (const [o, dy, q] of [[0, 20, '#d8d8d8'], [16, 42, '#909090']]) { const cx = x * 32 + o, cy = y * 64 + dy; c.strokeStyle = q; for (const [lw, al] of [[17, .4], [11, .75], [5, 1]]) { c.lineWidth = lw; c.globalAlpha = al; c.beginPath(); c.moveTo(cx + 3, cy + 6); c.quadraticCurveTo(cx + 16, cy - 16, cx + 29, cy + 6); c.stroke(); } c.globalAlpha = 1; } }, { data: true, repeat: [WIDE / .056, LEN / .036] });
export async function build(ctx, { parent = null, scale = 1, setting = 'hook', form = true, colours = ['#7c1f22', '#e4d8bc', '#1d3b32'] } = {}) {
  const S = await kit(ctx), worn = setting === 'neck';
  const wool = new THREE.MeshPhysicalMaterial({ map: stripes(colours), bumpMap: knit(), bumpScale: 2.4, roughness: .93, sheen: .5, sheenRoughness: .8, sheenColor: new THREE.Color('#c99a8c'), envMapIntensity: .6 });
  const yarn = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .6 });
  const mats = { slot: S.slot, oak: S.oak, brass: S.brass, walnut: S.walnut, beech: own(S.cotton, { color: '#8f8068' }) };
  let cloth, seen = null;
  const K = thing('striped_scarf', { MESH, mats, parent, scale, state: { sway: 0 }, plain: 'one piece of knitted cloth: nothing on it opens', after: st => lay?.(st.sway),
    walk: { legs: [{ name: 'round the scarf', keys: worn ? [[0, .55, .80, 1.45, 0, .55, 0, 34], [4, .95, .90, .80, 0, .62, 0, 34], [7, .35, 1.00, .55, 0, .80, .02, 30], [10, -.75, .85, .75, 0, .55, 0, 34]] : [[0, .40, .75, 1.75, 0, .52, .05, 34], [4, 1.05, .80, 1.05, 0, .55, .05, 34], [7, .28, 1.14, .55, 0, .93, .07, 30], [10, -.70, .55, 1.00, 0, .45, .05, 34]] }], at: {} } });
  const gone = []; K.inner.traverse(m => { if (m.isMesh && (worn ? !form || /^(back board|rosette|bracket|bar|screw)/.test(m.name) : /^(foot|stem|shoulders|neck)/.test(m.name))) gone.push(m); }); gone.forEach(m => m.removeFromParent());
  // ── the scarf itself: laid along its way ──
  const nodes = worn ? neck() : hook(), path = new THREE.CatmullRomCurve3(nodes.map(q => q.p), false, 'centripetal', .5), total = path.getLength(), n = nodes.length - 1;
  cloth = sheet(NU, NV, THICK, wool, 'scarf', 1, 1); K.inner.add(cloth); K.node.scarf = cloth;
  const frames = sway => [...Array(NV + 1).keys()].map(j => { const u = j / NV, t = path.getUtoTmapping(u), x = t * n, i = Math.min(n - 1, Math.floor(x)), f = ss(x - i), a = nodes[i], b = nodes[i + 1], p = path.getPoint(t), T = path.getTangent(t), W = a.w.clone().normalize().lerp(b.w.clone().normalize(), f); W.addScaledVector(T, -W.dot(T)).normalize();
    const s = u * total, fromEnd = Math.min(s, total - s), low = worn ? clamp((NECK - .10 - p.y) / .6) : clamp((BAR[0] - .1 - p.y) / .8); p.x += .040 * sway * low * low; p.z += (worn ? 0 : .0045 * Math.sin(s * 17 + 1) * low) ;
    return { p, W, N: new THREE.Vector3().crossVectors(W, T).normalize(), c: a.c + (b.c - a.c) * f, a: a.a + (b.a - a.a) * f, roll: a.roll + (b.roll - a.roll) * f, tu: a.tu + (b.tu - a.tu) * f, s, fromEnd }; });
  // a point across it: folds as deep as the cloth has to give up width; the end rows lie flat where the fringe is knotted in
  const across = (F, w) => { const flat = .35 + .65 * ss(F.fromEnd / .12), ph = 2.6 * Math.PI * w + 1.3 * Math.sin(F.s * 4.1) + .7; const q = F.p.clone().addScaledVector(F.W, w * F.c / 2 + .004 * (1 - F.roll) * Math.sin(F.s * 9 + w * 2)).addScaledVector(F.N, F.a * flat * ((1 - F.roll) * Math.sin(ph) + F.roll * (1.5 * Math.cos(w * Math.PI / 2) - .6)) + .0012 * (1 - F.roll) * Math.sin(F.s * 31 + w * 7));
    if (!F.tu) return q; const th = w * .95 * Math.PI, rho = .0235 * (1 + .20 * Math.sin(th * 3 + F.s * 19) + .11 * Math.sin(F.s * 47 + th * 2) + .07 * Math.sin(F.s * 83 - th)); return q.lerp(F.p.clone().addScaledVector(F.N, -.82 * rho * Math.cos(th)).addScaledVector(F.W, 1.25 * rho * Math.sin(th)), F.tu); };
  function lay(sway) {
    if (!cloth || seen === sway) return; seen = sway; const F = frames(sway); cloth.lay((i, j) => across(F[j], 2 * i / NU - 1));
    const uv = cloth.geometry.attributes.uv; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) for (const q of [0, (NU + 1) * (NV + 1)]) uv.setXY(q + j * (NU + 1) + i, i / NU, j / NV); uv.needsUpdate = true;
    strands(F); hairs(F);
  }
  const mesh = (name, store) => { let m = K.inner.getObjectByName(name); if (!m) { m = new THREE.Mesh(new THREE.BufferGeometry(), yarn); m.name = name; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; K.inner.add(m); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(store.p, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(store.c, 3)); G.setIndex(store.i); G.computeVertexNormals(); G.computeBoundingBox(); G.computeBoundingSphere(); m.geometry.dispose(); m.geometry = G; return m; };
  const tube = (store, pts, r, col, sides = 5) => { const at = store.p.length / 3; pts.forEach((p, i) => { const T = pts[Math.min(pts.length - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), u = new THREE.Vector3(1, 0, 0).addScaledVector(T, -T.x).normalize(), v = new THREE.Vector3().crossVectors(T, u), R = typeof r === 'function' ? r(i / (pts.length - 1)) : r;
      for (let k = 0; k < sides; k++) { const a = 2 * Math.PI * k / sides, q = p.clone().addScaledVector(u, R * Math.cos(a)).addScaledVector(v, R * Math.sin(a)); store.p.push(q.x, q.y, q.z); store.c.push(col.r, col.g, col.b); } });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const a = at + i * sides + k, b = at + i * sides + (k + 1) % sides, c = b + sides, d = a + sides; store.i.push(a, b, d, b, c, d); }
    const last = at + (pts.length - 1) * sides; for (let k = 1; k < sides - 1; k++) store.i.push(at, at + k + 1, at + k, last, last + k, last + k + 1); };
  // the fringe: eighteen tassels of four strands at each end, knotted close under the last row, hanging by their own weight
  function strands(F) { const store = { p: [], c: [], i: [] }, R = mulberry(5), down = new THREE.Vector3(0, -1, 0);
    for (const [j, j1, s] of [[0, 3, 0], [NV, NV - 3, total]]) for (let k = 0; k < 18; k++) { const w = -.95 + 1.9 * k / 17, root = across(F[j], w), inside = across(F[j1], w), out = root.clone().sub(inside).normalize(), col = new THREE.Color(colourAt(colours, s)).multiplyScalar(.62 + R() * .2), knot = root.clone().addScaledVector(out, .006);
      tube(store, [...Array(11).keys()].map(i => knot.clone().addScaledVector(out, -.008 + .0014 * i)), u => .0012 + .0016 * Math.sqrt(Math.max(0, 1 - ((u - .5) / .34) ** 2)), col, 9);
      for (let q = 0; q < 6; q++) { const long = FR * (.78 + R() * .24), lean = new THREE.Vector3((R() - .5) * .30, 0, (R() - .5) * .20), pts = [knot.clone().addScaledVector(out, .004)];
        for (let i = 1; i <= 9; i++) { const u = i / 9, d = out.clone().lerp(down, ss(u * 2.2)).addScaledVector(lean, u).normalize(); pts.push(pts[i - 1].clone().addScaledVector(d, long / 9).add(new THREE.Vector3(.0008 * Math.sin(u * (6 + 4 * R()) + q * 2), 0, .0008 * Math.cos(u * (8 + 5 * R()) + q)))); }
        tube(store, pts, u => .0012 - .0004 * u, col.clone().multiplyScalar(.8 + R() * .45), 4); } }
    mesh('fringe', store); }
  // loose fibres standing off the wool: what makes its edge soft
  function hairs(F) { const store = { p: [], c: [], i: [] }, R = mulberry(9);
    for (let k = 0; k < 2600; k++) { const j = Math.floor(R() * NV), edge = k < 1700, w = edge ? (R() < .5 ? -1 : 1) : R() * 2 - 1, side = R() < .5 ? 1 : -1, a = across(F[j], w), d = across(F[j + 1], w).sub(a), e = across(F[j], w + (w > .9 ? -.02 : .02)).sub(a).normalize();
      const up = new THREE.Vector3().crossVectors(e, d).normalize(); if (up.dot(F[j].N) < 0) up.negate(); const lie = new THREE.Vector3((R() - .5) * 2, (R() - .5) * 2, (R() - .5) * 2), dir = (edge ? F[j].W.clone().multiplyScalar(w > 0 ? 1 : -1) : up.clone().multiplyScalar(side * .45)).add(lie).normalize();
      const root = a.clone().addScaledVector(up, edge ? (R() - .5) * THICK * .8 : side * THICK * .45), col = new THREE.Color(colourAt(colours, F[j].s)).multiplyScalar(1.05 + R() * .35);
      tube(store, [root, root.clone().addScaledVector(dir, .0014 + R() * .0022)], u => .00022 - .00019 * u, col, 3); }
    mesh('fuzz', store); }
  if (worn && !form) { K.inner.position.y = -NECK * scale; }
  K.length = total; K.set({}); lay(0); K.group.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(K.group, true).getSize(new THREE.Vector3()); K.dims = { W: +s.x.toFixed(4), H: +s.y.toFixed(4), D: +s.z.toFixed(4) };
  if (!worn) K.fixed = { bar: 'the bar is held fast in its two brackets' };
  return K;
}
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), N = await build(ctx, { parent: ctx.scene, setting: 'neck' }), set = K.set; N.group.position.set(0, -.02, .30); N.group.visible = false;
  K.set = (p = {}) => { const { worn = false, ...q } = p; K.group.visible = !worn; N.group.visible = worn; return set(q); };
  return stage(ctx, K, { kind: 'wall', views: [
    { pos: [.45, .65, 1.90], look: [0, .51, .04], fov: 33, set: { worn: false } }, { pos: [.95, .80, .85], look: [0, .62, .05], fov: 34, set: { worn: false } }, { pos: [.30, 1.12, .55], look: [0, .92, .06], fov: 30, set: { worn: false } }, { pos: [.20, .20, .55], look: [0, .10, .06], fov: 30, set: { worn: false } },
    { pos: [.35, .85, 2.20], look: [0, .50, .30], fov: 33, set: { worn: true } }, { pos: [.95, 1.05, 1.15], look: [0, .70, .30], fov: 32, set: { worn: true } }] });
}
