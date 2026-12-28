// sets/crush_field.js (Cons & Coins, on the Segment Zero engine): the CRASH SITE of 15 September 1896 near Waco, Texas: dry grass prairie in a shallow valley, a straight single track
// on its ballast through the middle, the spectators' rope, the tent town of Crush on the slopes, and the crowd on the two hillsides facing the track.
// Facts and what is assumed: sz/ours/models/proof/crush_field/rounds.md.
// Units: metres; the field's own frame: the track runs along x (z = 0 its middle), y = 0 the flat valley floor, the spectators' slope on -z, the far slope on +z.
//   const F = build(ctx, { rope = -51, len = 1400 })  → { group (the land, the track, the rope, the tents: named 'crush field'), crowd (Group 'crowd far': the far crowd, add it at the top
//                                           level), yAt(x, z) (height of the ground), RAIL_TOP, GAUGE, rope, set, opens, sections, grips, dims }
//   Everything static (the crowd stands; the puppets of the film are the near people). A lane at x -7.5 … 7.5 nearer than z -66 is left free for them.
//   Grass tufts, loose stones, spikes and rail joints are drawn round the middle only (x -115 … 115) and take no ray: nothing comes to rest on a blade of grass.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { G } = M, PI = Math.PI;
export const RAIL_TOP = .30, GAUGE = 1.435, BALLAST = .05;          // ballast top; the ties sit 3 cm deep in it, 13 cm high; the rail on them: base, web, head up to RAIL_TOP
const TIE_Y = BALLAST + .065 - .03, RAIL_Y0 = TIE_Y + .065;
const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the valley: flat for 50 m each side of the track, then the slopes rise (the crowd sat and stood on them); a soft roll in the grass
export function yAt(x, z) {
  const s = z < 0 ? Math.max(0, -z - 54) * .12 * (1 - .35 * sst(110, 260, -z)) : Math.max(0, z - 56) * .1 * (1 - .35 * sst(120, 260, z));
  const roll = sst(6, 30, Math.abs(z)) * (.16 * Math.sin(x * .021 + z * .013) + .1 * Math.sin(x * .047 - z * .031));
  return s + roll;
}
// dry September grass: straw and olive, bare patches of pale earth
const grassMat = () => M.memo('crush grass', () => { const b = M.rgb('#a89a5c'), t = M.bake(512, (u, v) => { const n = M.pn(u, v, 46, 3), m = M.pn(u, v, 6, 8), dry = M.sst(.55, .75, M.pn(u, v, 12, 5)), blade = M.pn(u, v, 120, 7);
  const c = M.mixc(M.mixc(M.rgb('#66713f'), b, .35 + .6 * m), M.rgb('#c4b07a'), .45 * dry); return [...M.mul(c, .70 + .26 * n + .30 * blade), .35 * n + .5 * blade, .95]; }, { strength: 1.3, rough: true });
  for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(1 / 4.5, 1 / 4.5); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, envMapIntensity: .55 }); });
const ballastMat = () => M.memo('crush ballast', () => { const t = M.bake(256, (u, v) => { const n = M.pn(u, v, 60, 2), s = M.sst(.45, .7, M.pn(u, v, 140, 9)); return [...M.mul(M.mixc(M.rgb('#8a8072'), M.rgb('#b3a894'), s), .78 + .3 * n), .6 * s + .3 * n, .95]; }, { strength: 2.8, rough: true });
  for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(1 / 2.5, 1 / 2.5); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, envMapIntensity: .5 }); });

const NEAR = 115;
const flat = g => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); return q; };
const tint = (g, f) => { const q = flat(g), P = q.attributes.position, C = new Float32Array(P.count * 3), c = new THREE.Color(); for (let i = 0; i < P.count; i++) { const v = typeof f === 'function' ? f(P.getX(i), P.getY(i), P.getZ(i)) : f; if (typeof v === 'number') c.setScalar(v); else c.set(v); c.toArray(C, i * 3); } q.setAttribute('color', new THREE.BufferAttribute(C, 3)); return q; };
const join = l => mergeGeometries(l.map(flat), false);
const cyl = (r0, r1, h, n, x, y, z, open = false) => new THREE.CylinderGeometry(r0, r1, h, n, 1, open).translate(x, y, z);
const rod = (a, b, r, n = 4) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n, 1); return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };
const poly = (pts, depth, z0 = 0) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, z0); };
const T = .03;   // canvas as drawn: 3 cm, so that a tent is a hollow thing with an edge

// a wall tent: canvas over a ridge pole on two uprights, upright walls, the front flaps tied back, guy ropes to pegs. Its own frame: length along z, front at +z, on y = 0 → { canvas, wood, rope }
function wallTent(w, l, h) {
  const e = .95, x = w / 2, ov = .18, k = (h - e) / x, dy = T * Math.hypot(1, k), R = [], W = [];
  const roof = poly([[-x - ov, e - ov * k], [0, h], [x + ov, e - ov * k], [x + ov, e - ov * k - dy], [0, h - dy], [-x - ov, e - ov * k - dy]], l + .2, -l / 2 - .1);
  const wall = s => poly([[s * x, .02], [s * x, e - dy * .4], [s * (x - T), e - dy * .4 + T * k], [s * (x - T), .02]], l, -l / 2);
  const back = poly([[-x + T, .02], [x - T, .02], [x - T, e - .02], [0, h - dy - .01], [-x + T, e - .02]], T, -l / 2 + .01);
  const flap = s => poly([[s * (x - T), .02], [s * (x - T), e - .02], [0, h - dy - .01], [s * x * .30, e * .95], [s * x * .52, .02]], T, l / 2 - T - .01);
  for (const z of [-1, 1]) W.push(cyl(.035, .04, h + .16, 6, 0, (h + .16) / 2 - .03, z * (l / 2 - .10))); W.push(rod([0, h - dy - .05, -l / 2 + .02], [0, h - dy - .05, l / 2 - .02], .035, 6));
  for (const s of [-1, 1]) for (const z of [-l / 2, 0, l / 2]) { const a = [s * (x + ov - .02), e - ov * k - dy * .4, z], b = [s * (x + 1.25), .10, z * 1.12]; R.push(rod(a, b, .011, 3)); W.push(rod([b[0] - s * .02, b[1] + .06, b[2]], [b[0] + s * .10, -.12, b[2]], .022, 4)); }
  return { canvas: join([roof, wall(-1), wall(1), back, flap(-1), flap(1)]), wood: join(W), rope: join(R) };
}
// a round tent: wall and hollow cone roof with a scalloped edge, a doorway left open towards +z, centre pole with a pennant, guy ropes
function roundTent(r, h, stretch = 1, poles = [0]) {
  const e = h * .42, n = 28, gap = .34, W = [], R = [];
  const roof = new THREE.LatheGeometry([[r + .14, e - .10], [r + .17, e - .02], [r * .62, e + (h - e) * .30], [r * .30, e + (h - e) * .64], [.05, h], [.05, h - .05], [r * .30, e + (h - e) * .64 - .04], [r * .62, e + (h - e) * .30 - .04], [r + .13, e - .06], [r + .14, e - .10]].map(p => new THREE.Vector2(...p)), n);
  const val = roof.attributes.position; for (let i = 0; i < val.count; i++) if (val.getY(i) < e - .09) val.setY(i, e - .10 - .09 * Math.abs(Math.sin(Math.floor(i / 10) * PI / 2)));
  const wall = new THREE.LatheGeometry([[r, .02], [r, e], [r - T, e], [r - T, .02], [r, .02]].map(p => new THREE.Vector2(...p)), n - 4, gap, 2 * PI - 2 * gap);
  const parts = [roof, wall]; for (const g of parts) { g.scale(stretch, 1, 1); g.computeVertexNormals(); }
  for (const x of poles) { W.push(cyl(.05, .07, h + 1.1, 7, x, (h + 1.1) / 2 - .05, 0)); }
  for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * 2 * PI, c = Math.cos(a), s = Math.sin(a), p = [c * (r + 1.7) * (stretch + (stretch - 1) * -.1), .10, s * (r + 1.7)]; R.push(rod([c * (r + .12) * stretch, e - .06, s * (r + .12)], p, .013, 3)); W.push(rod([p[0], .2, p[2]], [p[0] + c * .08, -.12, p[2] + s * .08], .026, 4)); }
  const flags = poles.map(x => poly([[x + .05, h + .98], [x + 1.0, h + .78], [x + .05, h + .58]], .02, -.01));
  return { canvas: join(parts), wood: join(W), rope: join(R), flag: join(flags) };
}

export function build(ctx, { rope = -51, len = 1400 } = {}) {
  const root = new THREE.Group(); root.name = 'crush field'; const o = new THREE.Object3D(), c = new THREE.Color();
  const solid = (geo, mat, name, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; root.add(m); return m; };
  const inst = (geo, mat, name, n, put, { ray = true, parent = root, shadow = true } = {}) => { const m = new THREE.InstancedMesh(geo, mat, n); m.name = name; m.castShadow = shadow; m.receiveShadow = true; if (!ray) m.raycast = () => {};
    for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); const k = put(i, o); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (k != null) m.setColorAt(i, typeof k === 'number' ? c.setScalar(k) : c.set(k)); }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingBox?.(); m.computeBoundingSphere?.(); parent.add(m); return m; };
  // ── the ground: one sheet, fine where the film stands, coarse far off; beyond the slopes it runs on level under the hills ──
  { const axis = steps => { const a = [0]; for (const [to, st] of steps) while (a.at(-1) < to - 1e-6) a.push(Math.min(to, a.at(-1) + st)); return [...a.slice(1).reverse().map(v => -v), ...a]; };
    const X = axis([[160, 4], [320, 16], [700, 38], [900, 100]]), Z = axis([[14, 1.75], [70, 3.5], [170, 8], [450, 28], [660, 105]]), P = [], U = [], C = [], I = [], dryC = new THREE.Color(), BARE = new THREE.Color(1.18, .98, .92);
    for (const z of Z) for (const x of X) { const far = sst(4, 12, Math.abs(z)), zz = Math.max(-450, Math.min(450, z)); P.push(x, yAt(x, zz) - .01 + far * .05 * (M.vnoise(x * .6, z * .6) - .5), z); U.push(x, -z);
      const n = M.vnoise(x * .018 + 40, z * .018 + 9), m = M.vnoise(x * .07 + 3, z * .07 + 60); const g = sst(.42, .68, .6 * n + .4 * m), bare = sst(.60, .80, M.vnoise(x * .034 + 11, z * .05 + 27)) * .8; dryC.setRGB(1.06 - .25 * g, 1.0 - .11 * g, .86 - .08 * g).lerp(BARE, bare);   // straw, greener in the hollows, patches trodden down to pale earth
       const worn = z < 0 ? sst(-60, -53, z) * (1 - sst(-49, -46, z)) * .6 : 0; dryC.lerp(BARE, worn); C.push(dryC.r, dryC.g, dryC.b); }
    const w = X.length; for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < w - 1; i++) { const q = j * w + i; I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    const mt = grassMat().clone(); mt.vertexColors = true; solid(g, mt, 'field grass', false); }
  { const bl = []; for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI + rnd(i), t = .05 + .09 * rnd(i + 9), h = .09 + .13 * rnd(i + 4), w = .0045, x0 = Math.cos(a) * .02, z0 = Math.sin(a) * .02, x1 = Math.cos(a) * t, z1 = Math.sin(a) * t, nx = -Math.sin(a) * w, nz = Math.cos(a) * w, g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1].flatMap(b => { const s = b ? -1 : 1, mx = x1 * .45, mz = z1 * .45, m = h * .68, A = [x0 - nx * s, -.02, z0 - nz * s], B = [x0 + nx * s, -.02, z0 + nz * s], C = [mx + nx * s * .8, m, mz + nz * s * .8], D = [mx - nx * s * .8, m, mz - nz * s * .8]; return [A, B, C, A, C, D, D, C, [x1, h, z1]].flat(); }), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 18 }, () => [0, 1, 0]).flat(), 3));   // both faces drawn, all lit from above: no blade turns black
      bl.push(g); }
    const tuft = mergeGeometries(bl, false), N = 9000; inst(tuft, new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .5 }), 'grass tufts', N, (i, q) => { const x = (rnd(i * 1.31 + 7) - .5) * 2 * NEAR, s = i % 4 ? -1 : 1, z = s * (3.0 + 54 * rnd(i * 2.17 + 3) ** 1.25), k = .8 + .9 * rnd(i * 3.3); q.position.set(x, yAt(x, z) - .012, z); q.rotation.y = rnd(i) * 6.28; q.scale.set(k, k * (.7 + .6 * rnd(i * 5.1)), k); return ['#b7a263', '#a3965a', '#8c8a4e', '#c9b77c'][i % 4 === 0 ? 2 : Math.floor(rnd(i * 6.7) * 4)]; }, { ray: false, shadow: false }); }
  // ── the track: ballast with a ragged foot, ties, two rails (rail head at RAIL_TOP), spikes, joints with their fish plates ──
  { const S = [[-2.62, -.035], [-2.2, .012], [-1.75, BALLAST], [-.9, BALLAST + .004], [0, BALLAST - .004], [.9, BALLAST + .004], [1.75, BALLAST], [2.2, .012], [2.62, -.035]], n = Math.ceil(len / 2), P = [], U = [], I = [], w = S.length;
    for (let i = 0; i <= n; i++) { const x = -len / 2 + len * i / n; S.forEach(([z, y], j) => { const e = Math.abs(z) > 1.8 ? .28 * (rnd(i * 3.1 + j * 17) - .5) : 0, zz = z + Math.sign(z) * e; P.push(x, y + (Math.abs(z) < 1.8 ? .012 * (rnd(i * 5.3 + j * 7) - .5) : 0), zz); U.push(x, zz); }); }
    for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const q = i * w + j; I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); solid(g, ballastMat(), 'track ballast', false); }
  inst(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true, envMapIntensity: .5 }), 'ballast stones', 3400, (i, q) => { const x = (rnd(i * 1.7 + 11) - .5) * 2 * NEAR, z = (rnd(i * 2.9 + 1) + rnd(i * 4.3 + 2) - 1) * 2.75, k = .014 + .026 * rnd(i * 7.9), az = Math.abs(z); q.position.set(x, (az < 1.75 ? BALLAST : BALLAST - (az - 1.75) * .075) + k * .15, z); q.rotation.set(rnd(i) * 6, rnd(i + 5) * 6, 0); q.scale.set(k, k * .7, k * .9); return .42 + .30 * rnd(i * 3.7); }, { ray: false, shadow: false });
  inst(G.boxUV(G.rbox(.22, .13, 2.6, .012, 1), { swap: true }), M.timber('#5e4a36'), 'track ties', Math.floor(len / .62), (i, q) => { q.position.set(-len / 2 + (i + .5) * .62 + (rnd(i * 1.7) - .5) * .05, TIE_Y, (rnd(i * 3.1) - .5) * .07); q.rotation.set(0, (rnd(i * 5.3) - .5) * .04, 0); return .72 + .42 * rnd(i * 7.7); });
  { const y0 = RAIL_Y0, H = RAIL_TOP - y0, half = [[.065, 0], [.065, .009], [.030, .020], [.010, .030], [.008, H - .046], [.014, H - .038], [.032, H - .032], [.0325, H - .007], [.027, H - .0015], [.016, H]], prof = [...half, ...half.map(([x, y]) => [-x, y]).reverse()];
    const rail = poly(prof, len, -len / 2).rotateY(PI / 2); solid(join([-1, 1].map(s => rail.clone().translate(0, y0, s * GAUGE / 2))), M.steel(.4), 'track rail');
    const J = 9.144, nj = 2 * Math.floor(NEAR / J), plate = []; for (const s of [-1, 1]) { plate.push(G.rbox(.58, .058, .011, .002, 1).translate(0, H * .5 - .002, s * .0165)); for (let k = 0; k < 4; k++) plate.push(new THREE.CylinderGeometry(.011, .011, .014, 6).rotateX(PI / 2).translate(-.21 + .14 * k, H * .5 - .002, s * .027)); }
    plate.push(G.rbox(.006, .033, .0652, .0005, 1).translate(0, H - .0163, 0));   // the gap at the joint, a dark line over the head
    inst(join(plate), new THREE.MeshStandardMaterial({ color: '#7a6a5c', roughness: .7, metalness: .35, envMapIntensity: .7 }), 'rail joints', nj * 2, (i, q) => { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2) - nj / 2; q.position.set(k * J + (s > 0 ? J / 2 : 0) + .31, y0, s * GAUGE / 2); }, { ray: false, shadow: false });
    const nt = Math.floor(len / .62), t0 = Math.ceil((len / 2 - NEAR) / .62), near = nt - 2 * t0, spike = join([G.rbox(.030, .013, .036, .003, 1).translate(0, .006, 0), new THREE.BoxGeometry(.015, .03, .015).translate(0, -.012, .008)]);
    inst(spike, M.iron(.7), 'track spikes', near * 4, (i, q) => { const t = t0 + Math.floor(i / 4), s = i % 4 < 2 ? -1 : 1, e = i % 2 ? 1 : -1; q.position.set(-len / 2 + (t + .5) * .62 + (rnd(t * 1.7) - .5) * .05 + e * .05, y0 + .0105, s * GAUGE / 2 + e * .070); q.rotation.y = e > 0 ? 0 : PI; }, { ray: false, shadow: false }); }
  // ── the spectators' rope: split posts every 4 m, the rope taken once round each of them, sagging in between ──
  { const posts = [], R = [], x0 = -150, x1 = 150, step = 4, ry = x => yAt(x, rope) + 1.0;
    for (let x = x0; x <= x1; x += step) { const y = yAt(x, rope), k = rnd(x * .37); posts.push(new THREE.CylinderGeometry(.041 + .008 * k, .055, 1.35, 7).rotateY(k * 3).rotateZ((k - .5) * .05).translate(x, y + .40, rope), new THREE.CylinderGeometry(.022, .041 + .008 * k, .025, 7).rotateY(k * 3).translate(x - (k - .5) * .034, y + 1.087, rope)); for (const d of [-.012, .013]) R.push(new THREE.TorusGeometry(.053, .0125, 5, 12).rotateX(PI / 2 + d * 5).translate(x, ry(x) + d, rope)); }
    for (let x = x0; x < x1; x += step) { const p = []; for (let k = 0; k <= 6; k++) { const xx = x + step * k / 6; p.push(new THREE.Vector3(xx, ry(xx) - .12 * Math.sin(PI * k / 6), rope + (k === 0 || k === 6 ? .055 : .055))); } R.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 8, .0125, 5, false)); }
    solid(join(posts.map(g => G.boxUV(flat(g)))), M.timber('#8d7656'), 'rope posts'); solid(join(R), M.matte('#cbb48a', .9), 'rope line', false).raycast = () => {}; }
  // ── the tent town of Crush on the slopes: wall tents, round tents, and one big circus tent (the railroad borrowed one for its restaurant) ──
  { const K = { canvas: [], wood: [], rope: [], flag: [] }, taken = [], put = (t, x, z, yaw, tone) => { const y = yAt(x, z), n = new THREE.Vector3(-(yAt(x + 2, z) - yAt(x - 2, z)) / 4, 1, -(yAt(x, z + 2) - yAt(x, z - 2)) / 4).normalize(), m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)).multiply(new THREE.Matrix4().makeRotationY(yaw)).setPosition(x, y - .03, z);
      for (const k in t) K[k].push(tint(t[k], k === 'canvas' ? tone : k === 'flag' ? '#a8262a' : 1).applyMatrix4(m)); };
    taken.push([172, -205, 30]); put(roundTent(12, 10.5, 1.9, [-10, 0, 10]), 172, -205, 0, '#e9dfc6');
    for (let i = 0; i < 46; i++) { const sd = i % 2 ? 1 : -1, w = 3 + 1.6 * rnd(i * 6.1), l = 4 + 2.6 * rnd(i * 8.3), h = 2.5 + .7 * rnd(i), round = rnd(i * 9.7) < .25; let x, z, k = 0; do { x = -260 + 520 * rnd(i * 4.1 + k * .77); z = sd * (130 + 120 * rnd(i * 2.3 + k * 1.3)); k++; } while (k < 40 && taken.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 6.5)); taken.push([x, z, 5]);
      const face = sd < 0 ? 0 : PI, tone = ['#efe7d3', '#e6dcc3', '#ddd0b4', '#f1ebdb'][i % 4]; put(round ? roundTent(w * 1.05, h * 1.45) : wallTent(w, l, h), x, z, face + (rnd(i * 1.9) - .5) * 1.5, tone); }
    const cv = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .88, vertexColors: true, envMapIntensity: .55, side: THREE.DoubleSide }); solid(join(K.canvas), cv, 'tent town'); solid(join(K.wood), M.matte('#7a6044', .9), 'tent poles'); solid(join(K.rope), M.matte('#c2ad84', .95), 'tent ropes', false); solid(join(K.flag), M.matte('#a8262a', .85), 'tent flags', false); }
  // ── far off: low hills and clumps of oak, the horizon ──
  { const H = [];
    for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI + .2, r = 700 + 120 * rnd(i * 3.7), g = new THREE.SphereGeometry(1, 28, 9, 0, 2 * PI, 0, PI / 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const f = .90 + .10 * Math.sin(p.getX(k) * 5 + i) * Math.cos(p.getZ(k) * 4 + i * 2); p.setY(k, p.getY(k) * f); }
      g.scale(180 + 120 * rnd(i), 30 + 40 * rnd(i * 2.1), 120 + 80 * rnd(i * 5.3)); g.translate(Math.cos(a) * r, -4, Math.sin(a) * r * .8); g.computeVertexNormals(); H.push(tint(g, (x, y, z) => { const n = M.vnoise(x * .02 + 9, z * .02 + 9); return n > .52 ? '#8f9068' : '#a6a274'; })); }
    solid(join(H), new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, envMapIntensity: .5 }), 'far hills', false);
    const tr = []; for (let k = 0; k < 5; k++) { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = .80 + .3 * M.vnoise(p.getX(i) * 2.1 + k * 7, p.getY(i) * 2.1 + p.getZ(i) * 1.7 + 5); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } const s = 1.7 + .9 * rnd(k); g.scale(s, s * .72, s).translate(Math.cos(k * 1.26) * 1.7 * (k ? 1 : 0), 3.6 + .9 * rnd(k + 8), Math.sin(k * 1.26) * 1.7 * (k ? 1 : 0)); { const N = g.attributes.normal, q = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { q.set(p.getX(i), (p.getY(i) - 2.6) * 1.3, p.getZ(i)).normalize(); N.setXYZ(i, q.x, q.y, q.z); } } tr.push(tint(g, (x, y) => .55 + .13 * (y - 2.4))); }
    tr.push(tint(cyl(.18, .30, 3.4, 6, 0, 1.5, 0), '#8a7a66')); inst(join(tr), new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true, envMapIntensity: .5 }), 'far trees', 110, (i, q) => { const s = i % 2 ? 1 : -1, x = (rnd(i * 2.7 + 1) - .5) * 1100 + 30 * rnd(i), z = s * (275 + 170 * rnd(Math.floor(i / 5) * 1.9 + s) + 14 * rnd(i * 3)), k = .9 + .9 * rnd(i * 4.9); q.position.set(x, yAt(x, z) - .1, z); q.rotation.y = rnd(i) * 6.28; q.scale.set(k * 1.1, k, k * 1.1); return ['#6f7a48', '#7c8250', '#626e42'][i % 3]; }, { ray: false }); }

  // ── the crowd far: thousands on the two slopes, men in coats, women in the full skirts and puffed sleeves of 1896, all turned to the track. Left out: a lane round the place the
  //    film's near people stand (x -7 … 7 nearer than z -66) so no stand-in stands between them and the lens ──
  const crowd = new THREE.Group(); crowd.name = 'crowd far';
  { const spots = [], grid = new Map(), key = (x, z) => `${Math.round(x / .62)},${Math.round(z / .62)}`;
    const add = (x, z) => { if (z < 0 && z > -66 && Math.abs(x) < 7.5) return; const k = key(x, z); if (grid.has(k)) return; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const p = grid.get(key(x + a * .62, z + b * .62)); if (p && Math.hypot(p[0] - x, p[1] - z) < .60) return; } grid.set(k, [x, z]); spots.push([x, z]); };
    for (let i = 0; i < 2600; i++) { const sd = i % 3 ? -1 : 1, u = rnd(i * 1.37 + 2), v = rnd(i * 2.71 + 5), z = sd * (sd < 0 ? 54.5 + 95 * v * v : 57 + 85 * v * v), x = (u - .5) * (sd < 0 ? 300 : 260) * (1 - .25 * v); add(x, z); }
    for (let i = 0; i < 300; i++) add((rnd(i * 4.4) - .5) * 120, -53.2 - 1.6 * rnd(i * 6.6));      // the front row along the rope
    const lathe = (p, n, sz) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n).scale(1, 1, sz), arm = (s, a, b, r) => rod([s * a[0], a[1], a[2] || 0], [s * b[0], b[1], b[2] || 0], r, 5);
    const man = join([tint(cyl(.068, .056, .74, 6, -.085, .37, 0, true), .55), tint(cyl(.068, .056, .74, 6, .085, .37, 0, true), .55), tint(G.rbox(.10, .07, .24, .02, 1).translate(-.09, .035, .04), .22), tint(G.rbox(.10, .07, .24, .02, 1).translate(.09, .035, .04), .22),
      tint(lathe([[0, .62], [.185, .62], [.170, .92], [.205, 1.18], [.175, 1.30], [.07, 1.37], [.055, 1.42]], 9, .66), 1), tint(arm(-1, [.20, 1.27], [.265, .98, .02], .052), .92), tint(arm(1, [.20, 1.27], [.265, .98, .02], .052), .92), tint(arm(-1, [.265, .99, .02], [.235, .72, .09], .043), .92), tint(arm(1, [.265, .99, .02], [.235, .72, .09], .043), .92)]);
    const woman = join([tint(lathe([[0, .01], [.33, .01], [.30, .16], [.205, .62], [.135, .98]], 11, .92), .70), tint(lathe([[.135, .97], [.165, 1.14], [.150, 1.28], [.06, 1.36], [.05, 1.42]], 9, .78), 1), ...[-1, 1].flatMap(s => [tint(new THREE.SphereGeometry(.088, 7, 5).translate(s * .195, 1.20, 0), 1), tint(arm(s, [.215, 1.15], [.165, .92, .13], .038), .95)])]);
    const cm = () => new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true, envMapIntensity: .55 }), headG = tint(new THREE.SphereGeometry(.115, 8, 6).scale(.9, 1.12, .98), (x, y, z) => z < .012 || y > .075 ? .26 : 1);
    const hatG = new THREE.LatheGeometry([[.128, 0], [.122, .062], [.092, .104], [.04, .112], [.0005, .108]].map(q => new THREE.Vector2(...q)), 9), brimG = new THREE.LatheGeometry([[.120, -.006], [.200, -.004], [.216, .012], [.212, .020], [.196, .006], [.120, .006]].map(q => new THREE.Vector2(...q)), 11);
    const coat = ['#2b2a30', '#3a3328', '#4a3c2c', '#22283a', '#5a4a3a', '#6a6a5a', '#8a7a5e', '#efe8d8'], dress = ['#e8e2d2', '#9a5252', '#5a6a8a', '#c9b48a', '#7a8a6a', '#d9b9a8', '#46405a'], hatC = ['#d8c08a', '#1d1a1c', '#6a6660', '#5a4030', '#e2d4b0', '#2a2a32'], skin = ['#e8c4a0', '#d8aa80', '#b88660', '#8a5e40'];
    const P = spots.map(([x, z], i) => { const k = .90 + .17 * rnd(i * 8.1), lady = rnd(i * 6.61 + 3) < .30, ry = (z < 0 ? 0 : PI) + (rnd(i * 5.5) - .5) * 1.3; return { x, z, y: yAt(x, z), k: lady ? k * .94 : k, lady, ry, i }; }), men = P.filter(p => !p.lady), lad = P.filter(p => p.lady), par = lad.filter(p => rnd(p.i * 2.93) < .30), hy = p => p.y + 1.515 * p.k, opt = { parent: crowd, ray: true };
    const all = [inst(man, cm(), 'crowd far bodies', men.length, (j, q) => { const p = men[j]; q.position.set(p.x, p.y, p.z); q.rotation.set(0, p.ry, 0); q.scale.set(p.k * (.94 + .2 * rnd(p.i * 6.3)), p.k, p.k); return coat[Math.floor(rnd(p.i * 7.3) * coat.length)]; }, opt),
      inst(woman, cm(), 'crowd far dresses', lad.length, (j, q) => { const p = lad[j]; q.position.set(p.x, p.y, p.z); q.rotation.set(0, p.ry, 0); q.scale.setScalar(p.k); return dress[Math.floor(rnd(p.i * 7.3) * dress.length)]; }, opt),
      inst(headG, cm(), 'crowd far heads', P.length, (j, q) => { const p = P[j]; q.position.set(p.x, hy(p), p.z); q.rotation.set(0, p.ry, 0); q.scale.setScalar(p.k); return skin[Math.floor(rnd(p.i * 9.1) * skin.length)]; }, opt)];
    const hatM = () => new THREE.MeshStandardMaterial({ roughness: .8, envMapIntensity: .55, side: THREE.DoubleSide }), tilt = p => (rnd(p.i * 3.3) - .5) * .16, hatCol = p => hatC[Math.floor(rnd(p.i * 4.9) * hatC.length)], hats = P.filter(p => rnd(p.i * 1.1) >= .06);
    for (const [g, nm] of [[hatG, 'crowd far hats'], [brimG, 'crowd far brims']]) all.push(inst(g, hatM(), nm, hats.length, (j, q) => { const p = hats[j], w = nm === 'crowd far brims' && p.lady ? 1.3 : 1; q.position.set(p.x, hy(p) + .066 * p.k, p.z); q.rotation.set(tilt(p), p.ry, 0); q.scale.set(p.k * w, p.k, p.k * w); return hatCol(p); }, opt));
    const shade = join([tint(new THREE.LatheGeometry([[.50, 0], [.40, .10], [.22, .19], [.004, .235], [.004, .225], [.22, .18], [.40, .09], [.50, 0]].map(q => new THREE.Vector2(...q)), 8).translate(0, .62, 0), 1), tint(cyl(.009, .009, 1.0, 4, 0, .36, 0), .35)]);
    all.push(inst(shade, new THREE.MeshStandardMaterial({ roughness: .85, vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .55 }), 'crowd far parasols', par.length, (j, q) => { const p = par[j], s = Math.sin(p.ry), e = Math.cos(p.ry); q.position.set(p.x + (.165 * e + .13 * s) * p.k, p.y + 1.02 * p.k, p.z + (-.165 * s + .13 * e) * p.k); q.rotation.set(.08, p.ry, .05); q.scale.setScalar(p.k); return ['#f0e8d6', '#c98a86', '#e8d49a', '#b8c0cc'][p.i % 4]; }, opt));
    for (const m of all) m.frustumCulled = false; }
  const api = { group: root, crowd, yAt, RAIL_TOP, GAUGE, rope, set: () => api, opens: [], sections: [], grips: [], plain: 'a place: land, track, rope, tents, people; nothing on it opens', fixed: {}, drawn: {}, dims: { len } };
  return api;
}

export const VIEWS = [{ pos: [6, 1.75, -57.5], look: [-14, 1.0, 0], fov: 46 }, { pos: [-92, 7, -26], look: [20, 3, 40], fov: 44 }, { pos: [-84.5, .75, -5.6], look: [-81, .16, .2], fov: 40 }, { pos: [22, 2.2, -44], look: [-9, 3.2, -78], fov: 34 },
  { pos: [150, 22, -120], look: [172, 13, -205], fov: 40 }, { pos: [-120, 60, -150], look: [30, 0, 10], fov: 48 }];
export async function demo(ctx) {
  await import('../world/states_town.js'); const F = build(ctx), SK = await import('../world/sky_simple.js'), L = ctx.L, model = new THREE.Group(); model.name = 'crush field and crowd'; model.add(F.group, F.crowd); ctx.setRange(.1, 4000);
  const sky = await SK.build(ctx, { state: 'gold' }); ctx.setState('town_gold', false, true); sky.set('gold'); ctx.scene.environment = null; sky.bake('town_gold', L.STATES.town_gold.env); ctx.scene.add(model, new THREE.HemisphereLight('#fff1dc', '#d9a878', .75)); let cur = -1;
  return { dur: VIEWS.length, views: VIEWS, model, api: F, update(t) { const i = Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i], q = new THREE.Vector3(...v.look); if (i !== cur) { cur = i; const c = new THREE.Vector3(...v.pos).lerp(q, .45); ctx.setShadow({ cx: c.x, cz: c.z, half: [30, 60, 6, 26, 60, 110][i], dist: 160 }); }
    ctx.setCam(v.pos, v.look, v.fov); ctx.setFocus(q, { max: 0 }); } };
}
