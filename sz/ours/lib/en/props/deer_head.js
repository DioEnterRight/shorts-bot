// props/deer_head.js (Cons & Coins, on the Segment Zero engine): a white-tailed buck's HEAD AND NECK mounted on a walnut shield, as it hangs on a wall: the coat is real tufts of hair standing on the shape, the
// eyes are glass, the eight-point antlers are round and rough, the shield carries an engraved brass plate (invented words). Facts and what is assumed: sz/ours/models/proof/deer_head/rounds.md.
// Units: metres, y = 0 the shield's point, z = 0 the wall, +Z into the room. 0.48 across the antlers, 0.80 high, 0.33 out from the wall.
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, anchors, walk, grips, tick }
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
import { kit, own, painted, used, measure } from './hand_kit.js';
import { worn } from './clock_works.js';

const G = M.G, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), C = h => new THREE.Color(h);
export const DIM = { W: .48, H: .80, D: .33 };

// ── the neck and head: one skin lofted along a spine from the shield to the nose: [x, y, z, half width, half height] ──
const SPINE = [[0, .255, .018, .098, .116], [0, .285, .072, .083, .101], [0, .338, .124, .064, .081], [0, .400, .156, .053, .068], [0, .448, .180, .061, .062], [0, .456, .214, .061, .056],
  [0, .443, .250, .044, .045], [0, .428, .279, .033, .035], [0, .418, .300, .029, .030], [0, .413, .312, .022, .023], [0, .411, .320, .006, .006]];
const N = SPINE.length - 1;
const cr = (k, u) => { const i = Math.min(N - 1, Math.max(0, Math.floor(u))), t = u - i, p = j => SPINE[Math.max(0, Math.min(N, j))][k], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
  return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); };
const centre = u => V(cr(0, u), cr(1, u), cr(2, u));
// the point of the skin at u along the spine (0..N) and a round it (PI/2 = the top)
function skinAt(u, a, out = V(0, 0, 0)) {
  const c = centre(u), tg = centre(Math.min(N, u + .05)).sub(centre(Math.max(0, u - .05))).normalize(), up = V(0, tg.z, -tg.y).normalize().lerp(V(0, 1, 0), 1 - sm(0, 1.4, u)).normalize(), s = Math.sin(a), co = Math.cos(a);
  const rx = Math.max(.001, cr(3, u)), ry = Math.max(.001, cr(4, u));
  // the jaw's flat sides, the deep brisket under the neck, the bony ridge over the eyes
  const jaw = 1 + .10 * Math.exp(-((u - 5) ** 2) / 1.2) * Math.max(0, -s) * Math.abs(co), brow = 1 + .13 * Math.exp(-((u - 5.1) ** 2) / .35) * Math.max(0, s) * Math.abs(co) * 1.6, chest = 1 + .10 * Math.exp(-((u - 1.3) ** 2) / 1.1) * Math.max(0, -s);
  return out.copy(c).addScaledVector(V(1, 0, 0), rx * co * jaw * brow).addScaledVector(up, ry * s * chest);
}
const EYE = s => V(s * .0505, .4665, .2235);
const mixc = (a, b, t) => a.lerp(b, Math.max(0, Math.min(1, t))), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the coat's colour at a place: red-brown grey, dark down the nose, white round the eyes, muzzle, chin and throat
function coat(u, a, p) {
  const s = Math.sin(a), c = C('#705643');
  mixc(c, C('#5d4331'), sm(.35, .95, s) * (1 - sm(3, 4, u) * .3)); mixc(c, C('#9c7c5e'), sm(.3, .95, -s) * (1 - sm(3.2, 3.9, u)));
  mixc(c, C('#d0c5b1'), sm(.45, .85, -s) * sm(2.4, 3.1, u));                                   // throat and chin
  mixc(c, C('#4a372a'), sm(.55, .95, s) * sm(4.6, 5.6, u) * (1 - sm(7.2, 7.9, u)));             // forehead and nose bridge
  mixc(c, C('#d3c9b8'), sm(7.0, 7.5, u) * (1 - sm(8.5, 8.9, u)));                               // the white muzzle band
  mixc(c, C('#2a1e17'), sm(8.75, 9.15, u));
  for (const e of [-1, 1]) { const d = p.distanceTo(EYE(e)); mixc(c, C('#c3b196'), (1 - sm(.019, .027, d))); }
  return c;
}
// how long the hair is, along the spine
const hair = u => u < 2.5 ? .024 : u < 3.6 ? .024 - (u - 2.5) * .010 : u < 6 ? .011 : u < 7.5 ? .007 : .0042;

function loft(nu, na) {
  const pos = [], col = [], idx = [], p = V(0, 0, 0);
  for (let i = 0; i <= nu; i++) { const u = i / nu * N; for (let j = 0; j <= na; j++) { const a = j / na * 2 * PI; skinAt(u, a, p); pos.push(p.x, p.y, p.z); const c = coat(u, a, p).multiplyScalar(.8); col.push(c.r, c.g, c.b); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // the seam round the neck: one normal for the two points that lie on each other
  const n = g.attributes.normal; for (let i = 0; i <= nu; i++) { const a = i * (na + 1), b = a + na, m = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, m.x, m.y, m.z); n.setXYZ(b, m.x, m.y, m.z); }
  return g;
}

// hairs: thin three-cornered blades, each facing out of the skin
function blades() {
  const pos = [], nor = [], col = [];
  const put = (q, dir, n, len, w, c, tip) => { const side = V(0, 0, 0).crossVectors(dir, n).normalize(), a = q.clone().addScaledVector(side, -w / 2), b = q.clone().addScaledVector(side, w / 2), t = q.clone().addScaledVector(dir, len);
    const out = V(0, 0, 0).crossVectors(b.clone().sub(a), t.clone().sub(a)).dot(n) >= 0 ? [a, b, t] : [b, a, t];
    for (const v of out) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); const k = v === t ? tip : 1; col.push(c.r * k, c.g * k, c.b * k); } };
  const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; };
  return { put, geo };
}
function pelt(seed, count) {
  const R = Lt.rng(seed), B = blades(), p = V(0, 0, 0), pu = V(0, 0, 0), pa = V(0, 0, 0);
  let made = 0;
  while (made < count) {
    const u = R() * 9.3, a = R() * 2 * PI, r = (cr(3, u) + cr(4, u)) / 2; if (R() > r / .108 + .16) continue;
    skinAt(u, a, p); skinAt(Math.min(N, u + .04), a, pu).sub(p); skinAt(u, a + .04, pa).sub(p);
    const n = V(0, 0, 0).crossVectors(pa, pu).normalize(); if (n.dot(p.clone().sub(centre(u))) < 0) n.negate();
    if (p.distanceTo(EYE(Math.sign(p.x) || 1)) < .0212) continue;   // no hair over the glass
    // hair lies back from the nose and down the sides of the neck
    const flow = pu.clone().normalize().negate().addScaledVector(V(0, -1, 0), u < 3 ? .35 : .08), len = hair(u) * (.75 + R() * .5);
    flow.addScaledVector(n, -flow.dot(n)).normalize();
    const c = coat(u, a, p).multiplyScalar(.82 + R() * .42);
    for (let k = 0; k < 3; k++) { const q = p.clone().addScaledVector(V(R() - .5, R() - .5, R() - .5), .0035), d = flow.clone().addScaledVector(n, .22 + R() * .35).addScaledVector(V(R() - .5, R() - .5, R() - .5), .45).normalize();
      if (q.z + d.z * len < .028) d.z = Math.max(0, d.z); if (q.clone().addScaledVector(d, len).distanceTo(EYE(Math.sign(p.x) || 1)) < .0178) continue; B.put(q.addScaledVector(n, .0003), d, n, len * (.8 + R() * .4), u > 7.4 ? .0012 : .0019, c, 1.18); }
    made++;
  }
  return B.geo();
}

// ── an ear: a cupped leaf of two skins, hair on its back ──
function ear(side, fur) {
  const L = .128, nu = 14, nv = 20, pos = [], col = [], idx = [], R = Lt.rng(side > 0 ? 5 : 6);
  const at = (i, j, k) => { const s = i / nu * 2 - 1, t = j / nv, w = .037 * Math.pow(Math.max(0, Math.sin(PI * (.12 + .88 * t))), .8) * (1 - .22 * t * t) + .0006, cup = (1 - s * s) * .022 * (1 - t * .6), thick = .0042 * (1 - s * s * .9) * (1 - t * .7) + .0006;
    return V(s * w, t * L, -cup + (k ? thick : 0) + .012 * t * t); };
  for (const k of [0, 1]) { const base = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i, j, k), s = i / nu * 2 - 1, t = j / nv; pos.push(p.x, p.y, p.z);
        const c = k ? mixc(C('#a8876e'), C('#5d4331'), sm(.55, .9, Math.abs(s)) + sm(.82, 1, t)) : mixc(C('#76543b'), C('#2c2019'), sm(.8, 1, t) + sm(.85, 1, Math.abs(s))); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + nu + 1; if (k) idx.push(a, a + 1, b, b, a + 1, b + 1); else idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  // its rim closed all round
  const rim = []; for (let j = 0; j <= nv; j++) rim.push(j * (nu + 1)); for (let i = 1; i <= nu; i++) rim.push(nv * (nu + 1) + i); for (let j = nv - 1; j >= 0; j--) rim.push(j * (nu + 1) + nu); for (let i = nu - 1; i > 0; i--) rim.push(i);
  const half = (nu + 1) * (nv + 1); for (let q = 0; q < rim.length; q++) { const a = rim[q], b = rim[(q + 1) % rim.length]; idx.push(a, b, a + half, b, b + half, a + half); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Matrix4().compose(V(side * .042, .488, .172), new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12, side * .42, -side * .86)), V(1, 1, 1)); g.applyMatrix4(m);
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let i = 0; i < 620; i++) { const s = R() * 1.8 - .9, t = R() * .92 + .03, p = at((s + 1) / 2 * nu, t * nv, 0).applyMatrix4(m), n = V(0, 0, -1).applyMatrix3(nm).normalize(), d = at((s + 1) / 2 * nu, Math.min(nv, t * nv + 1), 0).applyMatrix4(m).sub(p).normalize().addScaledVector(n, .3).normalize();
    fur.put(p.addScaledVector(n, .0004), d, n, .008 + R() * .006, .0016, mixc(C('#7a573d'), C('#2c2019'), sm(.8, 1, t)).multiplyScalar(.85 + R() * .35), 1.15); }
  for (let i = 0; i < 520; i++) { const s = (R() < .5 ? -1 : 1) * (.25 + R() * .7), t = R() * .85 + .04, p = at((s + 1) / 2 * nu, t * nv, 1).applyMatrix4(m), n = V(0, 0, 1).applyMatrix3(nm).normalize(), d = at((s + 1) / 2 * nu, Math.min(nv, t * nv + 1), 1).applyMatrix4(m).sub(p).normalize().addScaledVector(n, .55).normalize();
    fur.put(p.addScaledVector(n, .0004), d, n, .010 + R() * .012, .0011, C('#c6b49b').multiplyScalar(.8 + R() * .3), 1.15); }
  return g;
}

// ── a round, rough limb of bone along points, thick to thin, its colour going from the dark base to the worn pale tip ──
function bone(pts, r0, r1, seed, { ridge = .17, from = 0, to = 1, flare = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), nu = Math.round(curve.getLength() * 190) + 6, na = 14, F = curve.computeFrenetFrames(nu, false), pos = [], col = [], idx = [], R = Lt.rng(seed);
  const ph = Array.from({ length: 6 }, () => R() * 2 * PI);
  for (let i = 0; i <= nu; i++) { const t = i / nu, c = curve.getPointAt(t), end = t > .93 ? Math.max(.08, Math.sqrt(Math.max(0, 1 - ((t - .93) / .07) ** 2))) : 1, r = (r0 + (r1 - r0) * Math.pow(t, .9)) * end * (flare ? .88 + .12 * sm(0, .12, t) + flare * Math.exp(-(((t - .14) / .09) ** 2)) : 1),   /* a tine swells softly where it comes out of the beam */ age = from + (to - from) * t;
    for (let j = 0; j <= na; j++) { const a = j / na * 2 * PI, q = 1 + ridge * (1 - age) * (Math.sin(a * 7 + ph[0] + t * 9) * .6 + Math.sin(a * 3 - t * 31 + ph[1]) * .4) + .05 * Math.sin(t * 83 + a * 2 + ph[2]) * (1 - age) + (Math.abs(Math.sin(i * 127.1 + (j % na) * 311.7 + seed) * 43758.5) % 1 - .5) * .08 * (1 - age);
      const p = c.clone().addScaledVector(F.normals[i], Math.cos(a) * r * q).addScaledVector(F.binormals[i], Math.sin(a) * r * q); pos.push(p.x, p.y, p.z);
      const k = mixc(mixc(C('#3e2a19'), C('#8a6a45'), sm(0, .55, age)), C('#e2d3b4'), sm(.62, 1, age)).multiplyScalar(q < 1 ? .78 + (q - 1) : 1 + (q - 1) * 1.6); col.push(k.r, k.g, k.b); } }
  for (let i = 0; i < nu; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  // both ends closed
  for (const [ring, flip, t] of [[0, true, 0], [nu * (na + 1), false, 1]]) { const c = curve.getPointAt(t), o = pos.length / 3; pos.push(c.x, c.y, c.z); col.push(col[ring * 3], col[ring * 3 + 1], col[ring * 3 + 2]); for (let j = 0; j < na; j++) flip ? idx.push(o, ring + j + 1, ring + j) : idx.push(o, ring + j, ring + j + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// the pupil: an oval lying on the ball of the glass itself, so that the two never cut into each other
function cap(R, a, b, n = 32, m = 6) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const r = i / m, t = j / n * 2 * PI, x = a * r * Math.cos(t), y = b * r * Math.sin(t), z = Math.sqrt(R * R - x * x - y * y); pos.push(x, y, z); nor.push(x / R, y / R, z / R); uv.push(j / n, r); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const u = i * (n + 1) + j, v = u + n + 1; idx.push(u, v, v + 1, u, v + 1, u + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function antler(s) {
  const X = pts => pts.map(([x, y, z]) => [s * x, y, z]), R = Lt.rng(s > 0 ? 11 : 12), out = [];
  out.push(bone(X([[.028, .500, .186], [.052, .540, .166], [.104, .590, .158], [.168, .634, .172], [.214, .678, .212], [.230, .716, .262], [.206, .748, .300], [.160, .766, .318]]), .0165, .0042, s + 3, { ridge: .23 }));
  out.push(bone(X([[.046, .531, .171], [.050, .575, .200], [.052, .622, .228], [.046, .664, .240]]), .0092, .0022, s + 4, { from: .10, flare: .2 }));
  out.push(bone(X([[.102, .589, .158], [.116, .650, .164], [.122, .722, .178], [.116, .7955, .194]]), .0112, .0024, s + 5, { from: .34, flare: .2 }));
  out.push(bone(X([[.196, .662, .196], [.224, .712, .198], [.232, .760, .210], [.222, .792, .226]]), .0086, .0022, s + 6, { from: .58, flare: .2 }));
  // the knobbed burr round its foot
  for (let i = 0; i < 22; i++) { const a = i / 22 * 2 * PI, b = new THREE.IcosahedronGeometry(.0042 + R() * .0022, 1).translate(s * .029 + Math.cos(a) * .0165, .503 + Math.sin(a) * .006, .185 + Math.sin(a) * .0155), c = C('#4a3320').multiplyScalar(.8 + R() * .5);
    b.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: b.attributes.position.count }, () => [c.r, c.g, c.b]).flat()), 3)); b.deleteAttribute('uv'); out.push(b); }
  return out;
}

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const S = await kit(ctx), group = new THREE.Group(), inner = new THREE.Group(); group.name = inner.name = 'deer head'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const hide = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 }), hairs = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: 0 }), horn = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .68, metalness: 0 });
  const nose = new THREE.MeshPhysicalMaterial({ color: '#1a130f', roughness: .66, clearcoat: .22, clearcoatRoughness: .5 }), lid = new THREE.MeshStandardMaterial({ color: '#241610', roughness: .7 }), dark = new THREE.MeshStandardMaterial({ color: '#070403', roughness: .9 }),
    glass = new THREE.MeshPhysicalMaterial({ color: '#2b1606', roughness: .03, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.6 }), pupil = new THREE.MeshPhysicalMaterial({ color: '#050302', roughness: .02, clearcoat: 1, envMapIntensity: 1.6 }),
    walnut = own(S.oak_dark, { color: '#4a2b18' }), walnutIn = own(S.oak, { color: '#7a4b2a' }), iron = own(S.cast_iron), brass = own(S.brass, { roughness: .36, color: '#b8954a', normalMap: null, roughnessMap: null });
  const add = (n, mat, geo, par = inner) => { const m = new THREE.Mesh(geo, mat); m.name = n; m.castShadow = m.receiveShadow = true; par.add(m); return m; };
  const wood = list => G.merge(list.map(g => { const x = g.index ? g.toNonIndexed() : g; G.boxUV(x); return worn(x); }));

  // ── the shield on the wall: a moulded walnut board, a paler raised panel, its hanger behind ──
  const outline = k => { const s = new THREE.Shape(), w = .150 * k, y = v => .212 + (v - .212) * k; s.moveTo(0, y(.004)); s.bezierCurveTo(.075 * k, y(.028), w, y(.100), w, y(.215)); s.lineTo(w, y(.372)); s.quadraticCurveTo(w, y(.398), w - .026 * k, y(.402)); s.quadraticCurveTo(.070 * k, y(.392), 0, y(.424));
    s.quadraticCurveTo(-.070 * k, y(.392), -(w - .026 * k), y(.402)); s.quadraticCurveTo(-w, y(.398), -w, y(.372)); s.lineTo(-w, y(.215)); s.bezierCurveTo(-w, y(.100), -.075 * k, y(.028), 0, y(.004)); return s; };
  const board = (k, z0, z1, b) => new THREE.ExtrudeGeometry(outline(k), { depth: z1 - z0 - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 4, curveSegments: 40 }).translate(0, 0, z0 + b);
  add('shield', walnut, wood([board(1, .004, .022, .007), board(.90, .018, .030, .005)]));
  add('shield panel', walnutIn, wood([board(.78, .026, .034, .0035)]));
  add('hanger', iron, wood([new THREE.BoxGeometry(.030, .056, .004).translate(0, .355, .002), new THREE.TorusGeometry(.010, .0024, 10, 24).translate(0, .388, .0026)]));

  // ── the head ──
  add('hide', hide, loft(150, 84));
  const fur = blades(); const ears = [ear(-1, fur), ear(1, fur)];
  add('fur', hairs, pelt(7, 24000)).castShadow = false;
  add('ears', hide, ears[0]); add('ears', hide, ears[1]); add('ear hair', hairs, fur.geo()).castShadow = false;
  for (const s of [-1, 1]) {
    const e = EYE(s), look = V(s * .93, .10, .36).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), look);
    add('glass eyes', glass, new THREE.SphereGeometry(.0158, 40, 28).translate(e.x, e.y, e.z));
    add('glass eyes', pupil, cap(.01598, .0096, .0054).applyQuaternion(q).translate(e.x, e.y, e.z));
    add('eyelids', lid, new THREE.TorusGeometry(.0137, .0036, 12, 44).scale(1.12, .86, 1).applyQuaternion(q).translate(e.x + look.x * .0092, e.y + look.y * .0092, e.z + look.z * .0092));
    add('pedicles', hide, (() => { const g = new THREE.CylinderGeometry(.0150, .019, .030, 24, 1, true).rotateZ(-s * .5).translate(s * .024, .495, .186); const c = C('#4a3526'); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat()), 3)); return g; })());
  }
  // the wet dark pad of the nose with its two nostrils, and the line of the mouth
  add('nose', nose, new THREE.SphereGeometry(.0235, 40, 28).scale(1.12, .92, .80).translate(0, .4135, .3105));
  for (const s of [-1, 1]) add('nostrils', dark, new THREE.SphereGeometry(.0070, 20, 14).scale(.55, 1, .42).applyMatrix4(new THREE.Matrix4().makeRotationZ(s * .55)).translate(s * .0138, .4145, .3250));
  for (const s of [-1, 1]) add('nose', nose, new THREE.TorusGeometry(.0055, .00125, 10, 24, PI * 1.2).rotateZ(s > 0 ? -.4 * PI : .9 * PI).scale(.66, 1.12, 1).applyMatrix4(new THREE.Matrix4().makeRotationZ(s * .55)).translate(s * .0141, .4145, .32515));
  for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 8; i++) { const u = 9.0 - i * .26, p = skinAt(u, s > 0 ? -.80 - i * .012 : PI + .80 + i * .012, V(0, 0, 0)), c = centre(u); pts.push(p.add(p.clone().sub(c).normalize().multiplyScalar(.0028))); }
    add('mouth line', lid, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .0017, 8)); }
  // ── the antlers, eight points ──
  const horns = [...antler(-1), ...antler(1)].map(g => { const x = g.index ? g.toNonIndexed() : g; if (x.attributes.uv) x.deleteAttribute('uv'); return x; });
  add('antlers', horn, G.merge(horns));

  // ── the brass plate, screwed to the foot of the panel ──
  const words = painted(1024, 320, (c, w, h, Rn) => { c.fillStyle = '#c8a457'; c.fillRect(0, 0, w, h); used(c, w, h, Rn, { stains: 18, a: .14, scratches: 60 }); c.strokeStyle = c.fillStyle = '#3a2a10'; c.lineWidth = 7; c.strokeRect(26, 26, w - 52, h - 52); c.lineWidth = 2; c.strokeRect(42, 42, w - 84, h - 84);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 86px Georgia, "Times New Roman", serif'; c.fillText('WHITE-TAILED BUCK', w / 2, h * .38, w - 150); c.font = 'italic 62px Georgia, "Times New Roman", serif'; c.fillText('Birch Hollow  ·  November 1937', w / 2, h * .70, w - 170); }, { seed: 4 });
  words.wrapS = words.wrapT = THREE.ClampToEdgeWrapping;
  add('brass plate', brass, wood([new THREE.BoxGeometry(.112, .037, .004).translate(0, .084, .0355)]));
  add('plate face', own(S.brass, { roughness: .42, normalMap: null, roughnessMap: null }, words), new THREE.PlaneGeometry(.108, .0338).translate(0, .084, .03765));
  for (const s of [-1, 1]) add('screws', iron, wood([new THREE.SphereGeometry(.0032, 16, 10, 0, 2 * PI, 0, PI / 2).rotateX(PI / 2).translate(s * .0505, .084, .0375)]));

  group.updateMatrixWorld(true);
  const k = q => q * scale, key = (t, x, y, z, ly, lz, f) => [t, k(x), k(y), k(z), 0, k(ly), k(lz), f];
  const walk = { for: .9, legs: [{ name: 'round it', keys: [key(0, -.85, .50, 1.45, .40, .10, 34), key(2.5, -.25, .48, .95, .42, .18, 30), key(5, .55, .55, .80, .45, .18, 32), key(7.5, .30, .46, .62, .45, .22, 30), key(9.5, 0, .25, .75, .22, .08, 32)] }], at: {} };
  const api = { group, opens: [], sections: [], plain: 'a mounted head on a shield: nothing on it opens', fixed: { 'shield panel': 'glued and screwed onto the board' }, drawn: { 'plate face': 'engraved words' }, walk, grips: [],
    anchors: { middle: V(0, k(.40), k(.15)), top: V(0, k(.80), k(.19)), eye: V(k(.05), k(.466), k(.224)), plate: V(0, k(.084), k(.038)) }, set: () => api, tick: () => api };
  api.dims = measure(group); return api;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'wall', views: [{ pos: [-.62, .50, 1.30], look: [0, .40, .12], fov: 34 }, { pos: [-.28, .52, .72], look: [0, .46, .20], fov: 32 }, { pos: [.62, .55, .52], look: [0, .48, .18], fov: 34 }, { pos: [.10, .20, .52], look: [0, .14, .04], fov: 34 }] });
}
