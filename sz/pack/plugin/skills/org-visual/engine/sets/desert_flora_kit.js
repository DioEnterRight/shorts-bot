// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_flora_kit.js: geometry of desert plants (clean low-poly meshes with vertex colours, scale 1 = a normal adult plant, foot at (0, 0, 0)).
// Every function takes R = util.rng(seed) and a palette (PAL of desert_cave_layout.js) and returns a BufferGeometry (position, color, normal):
//   agave(R, P), yucca(R, P, { trunk, stalk, leaves }), pear(R, P, { depth }) (prickly pear), ocotillo(R, P), barrel(R, P) (barrel cactus), creosote(R, P) (creosote bush), deadBranch(R).
// Used by sets/desert_flora.js (cave place) and sets/desert_range_flora.js (test range).
import * as THREE from 'three';

const C = h => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

export class Geo {
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(x, y, z, c) { this.p.push(x, y, z); this.c.push(c.r, c.g, c.b); return this.p.length / 3 - 1; }
  vv(p, c) { return this.v(p.x, p.y, p.z, c); }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // tube along points: rad and cols = a function of s (0-1), an array or one value; a tip at the end
  tube(pts, rad, n, cols, tipCol) {
    const rings = [], T = V(0, 1, 0), A = V(0, 0, 0), B = V(0, 0, 0), ref = V(1, 0, 0), m = pts.length - 1; let rl = 0, cl = null;
    for (let k = 0; k <= m; k++) {
      T.subVectors(pts[Math.min(k + 1, m)], pts[Math.max(k - 1, 0)]).normalize(); ref.set(1, 0, 0); if (Math.abs(T.x) > .85) ref.set(0, 0, 1);
      A.crossVectors(T, ref).normalize(); B.crossVectors(T, A);
      const r = typeof rad === 'function' ? rad(k / m) : (Array.isArray(rad) ? rad[k] : rad), c = typeof cols === 'function' ? cols(k / m) : cols; rings.push(this.p.length / 3); rl = r; cl = c;
      for (let j = 0; j < n; j++) { const a = j / n * 6.2832, cs = Math.cos(a) * r, sn = Math.sin(a) * r; this.v(pts[k].x + A.x * cs + B.x * sn, pts[k].y + A.y * cs + B.y * sn, pts[k].z + A.z * cs + B.z * sn, c); }
    }
    for (let k = 0; k < m; k++) for (let j = 0; j < n; j++) this.quad(rings[k] + j, rings[k] + (j + 1) % n, rings[k + 1] + (j + 1) % n, rings[k + 1] + j);
    const e = pts[m], tip = this.v(e.x + T.x * rl * 1.4, e.y + T.y * rl * 1.4, e.z + T.z * rl * 1.4, tipCol || cl);
    for (let j = 0; j < n; j++) this.tri(rings[m] + j, rings[m] + (j + 1) % n, tip);
  }
  // octahedron (leaflet, fruit, bud): radius r, half length len along the up axis
  blob(c, r, len, col, up = UP) {
    const a = V(1, 0, 0); if (Math.abs(up.x) > .8) a.set(0, 0, 1); a.cross(up).normalize(); const b = V(0, 0, 0).crossVectors(up, a), i0 = this.p.length / 3, dk = col.clone().multiplyScalar(.78);
    this.v(c.x + up.x * len, c.y + up.y * len, c.z + up.z * len, col); this.v(c.x - up.x * len, c.y - up.y * len, c.z - up.z * len, dk);
    for (let j = 0; j < 4; j++) { const an = j * 1.5708 + .6, cs = Math.cos(an) * r, sn = Math.sin(an) * r; this.v(c.x + a.x * cs + b.x * sn, c.y + a.y * cs + b.y * sn, c.z + a.z * cs + b.z * sn, j % 2 ? col : dk); }
    for (let j = 0; j < 4; j++) { this.tri(i0, i0 + 2 + j, i0 + 2 + (j + 1) % 4); this.tri(i0 + 1, i0 + 2 + (j + 1) % 4, i0 + 2 + j); }
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i);
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}

// ── AGAVE: a rosette of thick tapering leaves (section: two raised light edges, a groove, a keel), a dark spine at the tip ──
function agaveLeaf(G, R, az, el, len, core, droop, cE, cM, cD, cTip) {
  const n = 6, ax = Math.cos(az), az_ = Math.sin(az), sx = -az_, zParam = ax, W = len * .135 * (.9 + .25 * R()), T = len * .052; let x = ax * core, y = .02 + core * .5, z = az_ * core, prev = null;
  for (let k = 0; k <= n; k++) {
    const s = k / n, e = el - droop * Math.pow(s, 1.6), ce = Math.cos(e), se = Math.sin(e), nx = -ax * se, ny = ce, nz = -az_ * se;
    if (k === n) { const t = G.v(x, y, z, cTip); for (let j = 0; j < 4; j++) G.tri(prev + j, prev + (j + 1) % 4, t); break; }
    const w = W * (s < .3 ? .72 + .28 * s / .3 : 1 - Math.pow((s - .3) / .7, 1.7) * .93), t = T * (1 - .7 * s), sh = .74 + .26 * Math.min(1, s / .25), tp = s > .7 ? (s - .7) / .3 * .55 : 0;
    const cTop = cM.clone().multiplyScalar(sh).lerp(cTip, tp), cEd = cE.clone().multiplyScalar(sh).lerp(cTip, tp * .8), cK = cD.clone().lerp(cM, s * .6).multiplyScalar(sh);
    const i0 = G.v(x + sx * w + nx * t * .9, y + ny * t * .9, z + zParam * w + nz * t * .9, cEd);
    G.v(x + nx * t * .15, y + ny * t * .15, z + nz * t * .15, cTop); G.v(x - sx * w + nx * t * .9, y + ny * t * .9, z - zParam * w + nz * t * .9, cEd); G.v(x - nx * t, y - ny * t, z - nz * t, cK);
    if (prev !== null) for (let j = 0; j < 4; j++) G.quad(prev + j, prev + (j + 1) % 4, i0 + (j + 1) % 4, i0 + j);
    prev = i0; x += ax * ce * len / n; y += se * len / n; z += az_ * ce * len / n;
  }
}
export function agave(R, P) {
  const G = new Geo(), cE = C(P.agaveLight), cM = C(P.agave), cD = C(P.agaveDark), cTip = C('#4b3324');
  const rings = [[5, 80, .5, .04, 0], [7, 62, .78, .06, .15], [9, 44, 1, .09, .3], [9, 25, .98, .12, .5], [7, 9, .82, .14, .55]]; let az0 = R() * 6;   // count, tilt deg, length, core radius, droop
  for (const [cnt, el, ln, cr, dr] of rings) { az0 += 1.3;
    for (let i = 0; i < cnt; i++) agaveLeaf(G, R, az0 + (i + (R() - .5) * .35) / cnt * 6.2832, (el + (R() - .5) * 10) * Math.PI / 180, ln * (.88 + .24 * R()) * .62, cr * .62, dr * (.7 + .6 * R()), cE, cM, cD, cTip); }
  return G.build();
}

// thin stiff leaf (yucca, dry skirt): triangular section, 3 segments + tip
function blade(G, o, az, el, len, W, cB, cM, cT, droop = 0) {
  const ax = Math.cos(az), az_ = Math.sin(az), sx = -az_, zParam = ax, n = 3, ws = [.75, 1, .62]; let x = o.x, y = o.y, z = o.z, prev = null;
  for (let k = 0; k <= n; k++) {
    const s = k / n, e = el - droop * s * s, ce = Math.cos(e), se = Math.sin(e), nx = -ax * se, ny = ce, nz = -az_ * se;
    if (k === n) { const t = G.v(x, y, z, cT); for (let j = 0; j < 3; j++) G.tri(prev + j, prev + (j + 1) % 3, t); break; }
    const c = k === 0 ? cB : k === 1 ? cM : cM.clone().lerp(cT, .55), w = W * ws[k], t = W * .3;
    const i0 = G.v(x + sx * w + nx * t, y + ny * t, z + zParam * w + nz * t, c); G.v(x - sx * w + nx * t, y + ny * t, z - zParam * w + nz * t, c); G.v(x - nx * t, y - ny * t, z - nz * t, c.clone().multiplyScalar(.8));
    if (prev !== null) for (let j = 0; j < 3; j++) G.quad(prev + j, prev + (j + 1) % 3, i0 + (j + 1) % 3, i0 + j);
    prev = i0; x += ax * ce * len / n; y += se * len / n; z += az_ * ce * len / n;
  }
}
// ── YUCCA: a short trunk with a dry skirt, a ball of stiff leaves, a tall dry flower stalk with pods ──
export function yucca(R, P, { trunk = .5, stalk = 1.7, leaves = 72 } = {}) {
  const G = new Geo(), cT = C(P.yuccaTrunk), cTd = cT.clone().multiplyScalar(.66), cL = C(P.yucca), cD = C(P.yuccaDark), cTipL = C('#bcc680'), cDry = C('#a8946c'), cStalk = C('#b49c6e'), cPod = C('#e6dab2');
  if (trunk > .05) {
    G.tube([V(0, -.05, 0), V(.012, trunk * .5, .01), V(0, trunk, 0)], s => .105 - .025 * s, 7, s => cT.clone().lerp(cTd, .5 + .5 * Math.sin(s * 9)), cT);
    for (let i = 0; i < 18; i++) { const az = i / 18 * 6.2832 + R(); blade(G, V(Math.cos(az) * .07, trunk * (.5 + .5 * R()), Math.sin(az) * .07), az, -(1 + R() * .35), .3 + .16 * R(), .028, cDry.clone().multiplyScalar(.7 + .3 * R()), cDry, cDry); }
  }
  for (let i = 0; i < leaves; i++) { const f = (i + .5) / leaves, el = -.44 + 1.98 * Math.pow(f, .85), az = i * 2.39996 + R() * .3, len = (.5 + .14 * R()) * (el > 1.2 ? .82 : 1), sh = .8 + .25 * R();
    blade(G, V(Math.cos(az) * .035, trunk + .02 + f * .06, Math.sin(az) * .035), az, el, len, .021, cD.clone().multiplyScalar(sh), cL.clone().multiplyScalar(sh), cTipL, el < .3 ? .35 : .08); }
  if (stalk > .1) { const top = trunk + .25 + stalk, nb = 16;
    G.tube([V(0, trunk + .1, 0), V(.02, trunk + stalk * .5, .012), V(0, top, -.02)], s => .027 - .015 * s, 5, cStalk, cStalk);
    for (let i = 0; i < nb; i++) { const f = i / nb, yb = top - stalk * .5 * (1 - f), az = i * 2.4 + R(), bl = (.21 - .12 * f) * (.8 + .4 * R()), el = .45 + .35 * R(), e = V(Math.cos(az) * Math.cos(el) * bl, yb + Math.sin(el) * bl, Math.sin(az) * Math.cos(el) * bl);
      G.tube([V(0, yb, 0), e], [.008, .005], 3, cStalk, cStalk);
      for (let k = 0; k < 3; k++) { const q = .4 + .6 * k / 2; G.blob(V(e.x * q + (R() - .5) * .03, yb + (e.y - yb) * q - .012 + (R() - .5) * .02, e.z * q + (R() - .5) * .03), .023, .04, cPod.clone().multiplyScalar(.8 + .25 * R())); } }
    G.blob(V(0, top + .04, -.02), .025, .05, cPod); }
  return G.build();
}

// ── PRICKLY PEAR: flat pads (inverted egg, lighter rim), more pads grow from the top of a pad, red fruit at the ends ──
function pad(G, o, up, nrm, h, w, t, cs) {
  const sd = V(0, 0, 0).crossVectors(up, nrm).normalize(), n = 12, i0 = G.p.length / 3, P = (u, v, d) => V(0, 0, 0).copy(o).addScaledVector(sd, u).addScaledVector(up, v).addScaledVector(nrm, d);
  for (let ring = 0; ring < 3; ring++) for (let k = 0; k < n; k++) { const a = k / n * 6.2832, q = .5 - .5 * Math.cos(a), u = Math.sin(a) * w / 2 * (.68 + .32 * q), v = q * h;
    if (ring === 0) G.vv(P(u, v, 0), cs.rim.clone().lerp(cs.dark, (1 - q) * .6)); else G.vv(P(u * .76, h * .5 + (v - h * .5) * .8, (ring === 1 ? 1 : -1) * t / 2), cs.face.clone().lerp(cs.dark, (1 - q) * .5)); }
  const cf = G.vv(P(0, h * .52, t * .6), cs.face), cb = G.vv(P(0, h * .52, -t * .6), cs.face);
  for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; G.quad(i0 + k, i0 + k1, i0 + n + k1, i0 + n + k); G.tri(i0 + n + k, i0 + n + k1, cf); G.quad(i0 + k1, i0 + k, i0 + 2 * n + k, i0 + 2 * n + k1); G.tri(i0 + 2 * n + k1, i0 + 2 * n + k, cb); }
  return { P, sd };
}
export function pear(R, P, { depth = 2 } = {}) {
  const G = new Geo(), cs = { rim: C(P.pear).lerp(C('#c4d49a'), .45), face: C(P.pear), dark: C(P.pearDark) }, fruit = C(P.pearFruit);
  const grow = (o, up, nrm, h, lvl) => { const w = h * (.74 + .12 * R()), tone = .88 + .22 * R(), c2 = { rim: cs.rim.clone().multiplyScalar(tone), face: cs.face.clone().multiplyScalar(tone), dark: cs.dark }, pd = pad(G, o, up, nrm, h, w, h * .17, c2);
    const kids = lvl >= depth ? 0 : (lvl === 0 ? 2 : (R() < .55 ? 2 : 1));
    for (let c = 0; c < kids; c++) { const a = Math.PI + (c - (kids - 1) / 2) * 1.15 + (R() - .5) * .4, q = .5 - .5 * Math.cos(a), u = Math.sin(a) * w / 2 * (.68 + .32 * q), be = Math.sign(u || 1) * (.25 + .45 * R()) * (kids > 1 ? 1 : R() - .5);
      const up2 = up.clone().multiplyScalar(Math.cos(be)).addScaledVector(pd.sd, Math.sin(be)).normalize(), tw = (R() - .5) * 1.5, n2 = nrm.clone().multiplyScalar(Math.cos(tw)).addScaledVector(V(0, 0, 0).crossVectors(up2, nrm), Math.sin(tw)); n2.addScaledVector(up2, -n2.dot(up2)).normalize();
      grow(pd.P(u, q * h * .95, 0), up2, n2, h * (.74 + .2 * R()), lvl + 1); }
    if (lvl >= 1 && R() < .75) { const nf = 1 + Math.floor(R() * 3); for (let j = 0; j < nf; j++) { const a = Math.PI + (j - (nf - 1) / 2) * .5 + (R() - .5) * .2, q = .5 - .5 * Math.cos(a), u = Math.sin(a) * w / 2 * (.68 + .32 * q); G.blob(pd.P(u, q * h + .028, 0), .026, .042, fruit.clone().multiplyScalar(.8 + .35 * R()), up); } } };
  const nb = 2 + Math.floor(R() * 2);
  for (let i = 0; i < nb; i++) { const az = i / nb * 3.1416 + R() * .8, ta = R() * 6.28, tl = .12 + .3 * R(), up = V(Math.cos(ta) * Math.sin(tl), Math.cos(tl), Math.sin(ta) * Math.sin(tl)), nrm = V(Math.cos(az), 0, Math.sin(az)); nrm.addScaledVector(up, -nrm.dot(up)).normalize();
    grow(V((R() - .5) * .22, -.03, (R() - .5) * .22), up, nrm, .36 * (.85 + .3 * R()), 0); }
  return G.build();
}

// ── OCOTILLO: a bundle of thin long canes from one foot, red flowers at the ends ──
export function ocotillo(R, P) {
  const G = new Geo(), c0 = C('#7d705a'), c1 = C(P.ocotillo), cb = C(P.ocotilloBloom), nW = 11 + Math.floor(R() * 4);
  for (let i = 0; i < nW; i++) { const az = i / nW * 6.2832 + R() * .5, len = 2.5 + 1.1 * R(), bend = (R() - .3) * .28, pts = []; let p = V(Math.cos(az) * .06, -.05, Math.sin(az) * .06), e = .1 + .3 * R();
    for (let k = 0; k <= 6; k++) { pts.push(p.clone()); const a2 = az + Math.sin(k * 1.7 + i) * .14; p.x += Math.cos(a2) * Math.sin(e) * len / 6; p.y += Math.cos(e) * len / 6; p.z += Math.sin(a2) * Math.sin(e) * len / 6; e += bend / 6 + (R() - .5) * .06; }
    G.tube(pts, s => .031 - .019 * s, 5, s => c0.clone().lerp(c1, Math.min(1, s * 1.6)), c1);
    const d = pts[6].clone().sub(pts[5]).normalize(); G.blob(pts[6].clone().addScaledVector(d, .11), .036, .13, cb.clone().multiplyScalar(.85 + .3 * R()), d); G.blob(pts[6].clone().addScaledVector(d, -.07), .029, .06, cb, d); }
  return G.build();
}

// ── BARREL CACTUS: a ribbed barrel (light ridges with spines, dark grooves), wool and flowers on the crown ──
export function barrel(R, P) {
  const G = new Geo(), cR = C(P.barrel).lerp(C('#cfc68c'), .4), cV = C(P.barrel).multiplyScalar(.6), n = 26, prof = [[0, .11], [.035, .165], [.12, .21], [.24, .225], [.34, .205], [.415, .15], [.455, .07]], rings = [];
  for (const [y, r] of prof) { rings.push(G.p.length / 3); for (let j = 0; j < n; j++) { const a = j / n * 6.2832, ridge = j % 2 === 0, rr = r * (ridge ? 1 : .82), sh = .68 + .32 * Math.min(1, y / .15); G.v(Math.cos(a) * rr, y, Math.sin(a) * rr, (ridge ? cR : cV).clone().multiplyScalar(sh)); } }
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < n; j++) G.quad(rings[k] + j, rings[k] + (j + 1) % n, rings[k + 1] + (j + 1) % n, rings[k + 1] + j);
  const top = G.v(0, .45, 0, C('#b7a57a')), lr = rings[rings.length - 1]; for (let j = 0; j < n; j++) G.tri(lr + j, lr + (j + 1) % n, top);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832 + R(); G.blob(V(Math.cos(a) * .05, .478, Math.sin(a) * .05), .022, .03, C(i % 2 ? '#e2b93a' : '#d8703a')); }
  return G.build();
}

// ── CREOSOTE BUSH: sparse dark twigs from the ground with tiny grey-green leaves ──
export function creosote(R, P) {
  const G = new Geo(), cS = C('#5a4838'), cL = C(P.creosote), cY = C('#b9b56a'), nS = 15;
  const leafy = (a, b, k) => { for (let i = 0; i < k; i++) { const q = .3 + .7 * (i + R()) / k, c = a.clone().lerp(b, q); c.x += (R() - .5) * .1; c.y += (R() - .5) * .08; c.z += (R() - .5) * .1; G.blob(c, .03 + .022 * R(), .02 + .015 * R(), cL.clone().multiplyScalar(.7 + .5 * R()).lerp(cY, R() * .25), V(R() - .5, 1, R() - .5).normalize()); } };
  for (let i = 0; i < nS; i++) { const az = i / nS * 6.2832 + R() * .6, lean = .2 + .85 * R() * R(), len = .55 + .5 * R(), a = V(Math.cos(az) * .04, -.03, Math.sin(az) * .04), dir = V(Math.cos(az) * Math.sin(lean), Math.cos(lean), Math.sin(az) * Math.sin(lean));
    const m = a.clone().addScaledVector(dir, len * .5), b = a.clone().addScaledVector(dir, len); m.y += .03; b.y += .04;
    G.tube([a, m, b], s => .013 - .008 * s, 4, cS, cS); leafy(m, b, 9);
    for (let t = 0; t < 2; t++) { const d2 = dir.clone().add(V((R() - .5) * .9, (R() - .2) * .4, (R() - .5) * .9)).normalize(), e = m.clone().addScaledVector(d2, len * (.3 + .25 * R())); G.tube([m, e], [.007, .004], 3, cS, cS); leafy(m, e, 6); } }
  return G.build();
}

// ── DEAD BRANCH: grey bleached wood lying on the ground, a few forks ──
export function deadBranch(R) {
  const G = new Geo(), c = C('#8f8270'), c2 = C('#6d6253');
  const limb = (o, az, el, len, r, lvl) => { const pts = [], n = 4; let p = o.clone(), a = az, e = el;
    for (let k = 0; k <= n; k++) { pts.push(p.clone()); p = p.clone().add(V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(len / n)); a += (R() - .5) * .5; e += (R() - .5) * .3; if (p.y < .02) { p.y = .02; e = Math.abs(e) * .5; } }
    G.tube(pts, s => r * (1 - .6 * s), 4, c.clone().lerp(c2, R() * .6), c2);
    if (lvl < 2) for (let k = 1; k <= 2; k++) limb(pts[k + 1], a + (R() < .5 ? -1 : 1) * (.5 + .5 * R()), .15 + .5 * R(), len * (.45 + .2 * R()), r * .55, lvl + 1); };
  limb(V(-.5, .04, 0), 0, .05, 1.1, .035, 0); return G.build();
}
