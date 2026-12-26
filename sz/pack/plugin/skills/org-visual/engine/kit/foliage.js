// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/foliage.js: trees and greenery of a town or a yard (lime trees, young trees with stakes, clipped hedges, shrubs, wooden planters with tulips), all procedural and seeded.
// Shared library helper: sets/factory_yard.js uses it for its birches and shrubs (young trees with a white birch bark swapped in). A nature library may keep its own copy;
// a merge keeps one file (this one is the town greenery kit, identical code, English comments).
//   build(ctx, { trees, hedges, shrubs, planters, parent }) → { group, set({ curbs, t }), stats, U }   (the group is added to parent, else to ctx.scene)
//     trees:    [{ x, z, y = 0, kind: 'lime' | 'young', h, r, seed, walk, grate }]   lime = mature lime tree (h 8–10 m), young = young tree with two stakes and an iron grate (h 5 m; grate: false = no grate)
//     hedges:   [{ a: [x, z], b: [x, z], h = 1, w = .6, y = 0 }]      clipped hedge from a to b
//     shrubs:   [{ x, z, r = .6, y = 0, seed }]                        round shrub
//     planters: [{ x, z, ry = 0, y = 0, seed }]                        wooden planter with tulips (1.3 × 0.5 m)
//     set({ curbs }) lifts the foot of trees with walk: true to y = CURB · curbs (CURB = L.CURB of the engine layout, else 0.12 m, the town curb); set({ t }) = gentle wind (a pure function of t)
//     group.children: [0] leaves, [1] bark (trunks and branches), [2] small props (stakes, ties, grates, planters); a caller may swap the bark texture (birch) or hide [2]
//   tree(ctx, o) → { group, set }   one tree (o as an item of trees)
// A crown is made of clumps: a dark core (deformed spheres) + leaf cards with cut-out leaves. The card normals come from the clump sphere and from the crown hull,
// so light and shade follow the mass, not the cards. Everything goes into 3 meshes (leaves, bark, props) = 3 draw calls for a whole build().
// Units: metres, Y up. Materials: leaf atlas and bark baked once (M.memo); wind and the curb lift run in the vertex shader (also in the depth material, so the shadow matches).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';

const PI = Math.PI, TAU = PI * 2, { sst, G } = M;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const hexL = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const mx = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

// leaf colours (linear, before post; post adds saturation): D = shade and inside, L = lit top, Y = yellow-green clumps
const LEAF = { D: [.088, .150, .065], L: [.150, .235, .060], Y: [.240, .290, .060] };
const LEAF_YOUNG = { D: [.095, .165, .065], L: [.170, .262, .062], Y: [.260, .310, .065] };
const LEAF_HEDGE = { D: [.062, .112, .050], L: [.118, .196, .052], Y: [.170, .230, .052] };
const COL = { stake: hexL('#b39262'), tie: hexL('#2c2927'), iron: hexL('#5a5d63'), soil: hexL('#241d18'), wood: hexL('#a08462'), woodD: hexL('#5f4d3a'), stem: hexL('#4f8238'), red: hexL('#c9242a'), yel: hexL('#e9b91f') };

// ── mesh buffer: position, normal, colour, uv, aW = (curb lift 0/1, sway, tree phase, leaf > 0 / solid 0) ───────────────────────────────
class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.w = []; this.i = []; this.k = 0; }
  v(x, y, z, nx, ny, nz, r, g, b, u, v, w0, w1, w2, w3) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(r, g, b); this.u.push(u, v); this.w.push(w0, w1, w2, w3); return this.k++; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // a ready three.js geometry with a matrix; col = [r, g, b] or fn(v, n); wf(y) → [w0, w1, w2, w3]; uvf(v) → [u, v]
  add(geo, m, col, wf, uvf = null) { const p = geo.attributes.position, nn = geo.attributes.normal, uv = geo.attributes.uv, k0 = this.k, v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); n.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize(); const c = typeof col === 'function' ? col(v, n) : col, w = wf(v.y), t = uvf ? uvf(v) : (uv ? [uv.getX(i), uv.getY(i)] : [0, 0]);
      this.v(v.x, v.y, v.z, n.x, n.y, n.z, c[0], c[1], c[2], t[0], t[1], w[0], w[1], w[2], w[3]); }
    if (geo.index) { const ix = geo.index.array; for (let i = 0; i < ix.length; i++) this.i.push(k0 + ix[i]); } else for (let i = 0; i < p.count; i++) this.i.push(k0 + i);
    return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aW', new THREE.Float32BufferAttribute(this.w, 4)); g.setIndex(this.i); return g; }
}
const swayOf = (tw, y) => { const k = clamp((y - tw.y0) / tw.h); return k * k * tw.sw; };
const solidW = tw => y => [tw.lift, swayOf(tw, y), tw.ph, 0];

// ── textures ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// atlas of 2 × 2 leaf clumps: colour (light leaves with fine veins, multiplies the vertex colour) and a separate alpha (white leaves on black)
function leafTex() { return M.memo('foliageLeafAtlas', () => {
  const N = 2048, CELL = N / 2, R = M.rng(4711), mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const cc = mk(), ca = mk(), gc = cc.getContext('2d'), ga = ca.getContext('2d');
  gc.fillStyle = 'rgb(190,208,170)'; gc.fillRect(0, 0, N, N); ga.fillStyle = '#000'; ga.fillRect(0, 0, N, N);
  const leaf = (g, len, wid) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(wid * 1.35, 0, wid * 1.0, len * .66, 0, len); g.bezierCurveTo(-wid * 1.0, len * .66, -wid * 1.35, 0, 0, 0); g.closePath(); };
  for (let k = 0; k < 4; k++) { const ox = (k % 2) * CELL + CELL / 2, oy = (k >> 1) * CELL + CELL / 2, nL = 96 + k * 6;
    for (let i = 0; i < nL; i++) { const a = R() * TAU, rr = Math.sqrt(R()) * CELL * .345, len = CELL * (.085 + R() * .035), wid = len * (.44 + R() * .08), dir = a + (R() - .5) * 2.4, b = .72 + .26 * (i / nL) + (R() - .5) * .1, warm = R();
      const x = ox + Math.cos(a) * rr, y = oy + Math.sin(a) * rr;
      for (const g of [gc, ga]) { g.save(); g.translate(x, y); g.rotate(dir - PI / 2); leaf(g, len, wid);
        if (g === ga) { g.fillStyle = '#fff'; g.fill(); }
        else { g.fillStyle = `rgb(${Math.round((222 + warm * 26) * b)},${Math.round(246 * b)},${Math.round((214 - warm * 30) * b)})`; g.fill();
          g.strokeStyle = 'rgba(40,60,20,.16)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(0, len * .04); g.lineTo(0, len * .92); g.stroke();
          g.strokeStyle = 'rgba(30,50,15,.12)'; g.lineWidth = 2; leaf(g, len, wid); g.stroke(); }
        g.restore(); } } }
  const tx = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: tx(cc, true), alpha: tx(ca, false) }; }); }
// bark: vertical furrows, grey-brown (u = around, v = up)
function barkTex() { return M.memo('foliageBark', () => { const a = M.rgb('#6f6358'), b = M.rgb('#a39483'), c = M.rgb('#b5aa9b');
  return M.bake(256, (u, v) => { const wob = M.pn(u, v, 3, 1) * 1.6 + M.pn(u, v, 9, 5) * .35, rd = Math.abs(Math.sin(PI * (u * 16 + wob))), r = Math.pow(rd, .7) * (.55 + .45 * M.pn(u, v, 7, 2)) + .2, n = M.pn(u, v, 12, 8), big = M.pn(u, v, 2, 3);
    let col = M.mixc(a, b, r); col = M.mixc(col, c, sst(.6, .9, n) * .5); col = M.mul(col, .82 + big * .34); return [col[0], col[1], col[2], r * .8 + n * .2, .93]; }, { strength: 1.7, rep: [1, 1] }); }); }

// ── materials: wind and curb lift in the vertex shader (also in the depth material, so the shadow matches) ────────────────────────────────────
const VERT_HEAD = 'attribute vec4 aW; uniform float uT, uLift; varying float vOut;\n';
const VERT_MOVE = `#include <begin_vertex>
  { float sw = sin(uT * 1.07 + aW.z * 6.2831) + .45 * sin(uT * 2.31 + aW.z * 11.3);
    transformed.xz += vec2(.8, .6) * (sw * .045 * aW.y);
    if (aW.w > 0.) { float hh = fract(sin(dot(position, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      transformed.y += sin(uT * 2.9 + hh * 6.2831) * .011; transformed.xz += vec2(-.6, .8) * (sin(uT * 2.3 + hh * 17.) * .009); }
    transformed.y += aW.x * uLift; vOut = aW.w; }`;
// leaf cut-out: seen from far away (higher mip level) the threshold relaxes, so the crown does not thin out
const CUT = `{ if (vOut > 0.) { vec2 dx = dFdx(vAlphaMapUv * 2048.), dy = dFdy(vAlphaMapUv * 2048.); float lod = max(0., .5 * log2(max(dot(dx, dx), dot(dy, dy))));
    if (texture2D(alphaMap, vAlphaMapUv).g * (1. + lod * .35) < uCut) discard; } }`;
function makeMats(ctx) {
  const U = { uT: { value: 0 }, uLift: { value: 0 }, uCut: { value: .5 }, uSun: { value: ctx.sunDir }, uSunCol: { value: ctx.sun.color }, uSunI: { value: ctx.sun.intensity },
    uFill: { value: .55 }, uBack: { value: 1.4 }, uSelf: { value: .4 }, uTrans: { value: new THREE.Color(1.05, 1.0, .45) } };
  const vert = sh => { sh.uniforms.uT = U.uT; sh.uniforms.uLift = U.uLift; sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', VERT_MOVE); };
  const lt = leafTex(), bt = barkTex();
  // leaves: the normal is not flipped on the back side (it comes from the clump sphere), the shadow is looked up a little closer to the sun (leaves of one clump do not self-shadow into noise),
  // translucency: fill on the side away from the sun + a light crown rim in back light
  const leaf = new THREE.MeshStandardMaterial({ map: lt.map, alphaMap: lt.alpha, vertexColors: true, roughness: .8, metalness: 0, envMapIntensity: 1, side: THREE.DoubleSide });
  leaf.onBeforeCompile = sh => { vert(sh); for (const k of ['uCut', 'uSun', 'uSunCol', 'uSunI', 'uFill', 'uBack', 'uSelf', 'uTrans']) sh.uniforms[k] = U[k];
    sh.vertexShader = 'uniform vec3 uSun; uniform float uSelf;\n' + sh.vertexShader.replace('#include <shadowmap_vertex>', '#if defined( USE_SHADOWMAP )\n worldPosition.xyz += uSun * uSelf;\n#endif\n#include <shadowmap_vertex>');
    sh.fragmentShader = 'uniform vec3 uSun, uSunCol, uTrans; uniform float uSunI, uFill, uBack, uCut; varying float vOut;\n' + sh.fragmentShader
      .replace('#include <alphamap_fragment>', CUT)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n normal *= faceDirection; nonPerturbedNormal = normal;\n#endif')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 Lv = normalize((viewMatrix * vec4(uSun, 0.)).xyz), Vd = normalize(vViewPosition);
          float nb = max(dot(-normal, Lv), 0.), vb = max(dot(-Vd, Lv), 0.), rim = pow(1. - abs(dot(normal, Vd)), 1.5);
          float tr = uFill * (.4 + .6 * clamp(uSun.y * 1.4, 0., 1.)) * (.5 + .5 * nb) + uBack * vb * vb * vb * (.25 + rim) * vOut;
          totalEmissiveRadiance += diffuseColor.rgb * uTrans * uSunCol * (uSunI * .3183 * tr); }`); };
  leaf.customProgramCacheKey = () => 'foliage-leaf-1';
  const leafD = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: lt.alpha, side: THREE.DoubleSide });
  leafD.onBeforeCompile = sh => { vert(sh); sh.uniforms.uCut = U.uCut; sh.fragmentShader = 'uniform float uCut; varying float vOut;\n' + sh.fragmentShader.replace('#include <alphamap_fragment>', CUT); };
  leafD.customProgramCacheKey = () => 'foliage-leaf-depth-1';
  const solid = (m, key) => { m.onBeforeCompile = vert; m.customProgramCacheKey = () => key; return m; };
  const bark = solid(new THREE.MeshStandardMaterial({ map: bt.map, normalMap: bt.normalMap, vertexColors: true, roughness: .93, metalness: 0, envMapIntensity: .7 }), 'foliage-bark-1');
  const prop = solid(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .74, metalness: 0, envMapIntensity: .8, side: THREE.DoubleSide }), 'foliage-prop-1');
  const depth = () => solid(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'foliage-solid-depth-1');
  return { U, leaf, leafD, bark, prop, depth };
}

// ── shapes ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// trunk / branch: a tapering tube along a curve (r0 → r1), flare = widening at the foot, dark(y) = darkening of the colour (inside the crown)
function limb(B, pts, r0, r1, tw, { seg = 10, flare = 0, col = [1, 1, 1], vrep = 2.2, dark = null } = {}) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', .5), n = Math.max(4, (pts.length - 1) * 5), len = cv.getLength();
  const P = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3(), X = new THREE.Vector3(); let prev = -1;
  for (let i = 0; i <= n; i++) { const u = i / n; cv.getPointAt(u, P); cv.getTangentAt(u, T); if (Math.abs(T.x) > .9) X.set(0, 0, 1); else X.set(1, 0, 0);
    N.copy(X).addScaledVector(T, -X.dot(T)).normalize(); Bn.crossVectors(T, N);
    const s = u * len, r = (r0 + (r1 - r0) * u) * (1 + flare * Math.exp(-s / .28)), k = dark ? dark(P.y) : 1, k0 = B.k;
    for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), nx = N.x * ca + Bn.x * sa, ny = N.y * ca + Bn.y * sa, nz = N.z * ca + Bn.z * sa, y = P.y + ny * r;
      B.v(P.x + nx * r, y, P.z + nz * r, nx, ny, nz, col[0] * k, col[1] * k, col[2] * k, j / seg, s / vrep, tw.lift, swayOf(tw, y), tw.ph, 0); }
    if (prev >= 0) for (let j = 0; j < seg; j++) B.quad(prev + j, prev + j + 1, k0 + j + 1, k0 + j);
    prev = k0; }
}
const sphereT = () => M.memo('foliageSphereT', () => { const g = new THREE.SphereGeometry(1, 10, 7); return { p: g.attributes.position.array, uv: g.attributes.uv.array, ix: g.index.array, n: g.attributes.position.count }; });
const blobR = (c, dx, dy, dz) => c.R * (1 + c.amp * 2 * (M.vnoise(dx * 2.1 + dy * 1.3 + c.s, dz * 2.1 - dy * 1.7 + c.s * .37) - .5));
const clump = (R, x, y, z, rad, yelP = .24) => ({ x, y, z, R: rad, amp: .2, s: R() * 50, tint: .9 + R() * .2, yel: R() < yelP });

// crown from clumps cls = [{ x, y, z, R, amp, s, tint, yel }]; env = hull { cx, cy, cz, rx, ry }: core + cards on the surface that does not lie inside another clump
function crown(B, cls, env, tw, R, { cov = 2.2, size = r => clamp(r * .72, .5, 1.05), core = .86, tilt = .8, fringe = .3, pal = LEAF, flat = .9 } = {}) {
  const T = sphereT(), nb = [0, 0, 0], cb = [0, 0, 0];
  const near = (px, py, pz, c) => { let dm = 9; for (const o of cls) if (o !== c) { const d = Math.hypot(px - o.x, (py - o.y) / flat, pz - o.z) / o.R; if (d < dm) dm = d; } return dm; }, aoOf = dm => .6 + .4 * sst(.85, 1.35, dm);
  const hullOf = (px, py, pz) => Math.hypot((px - env.cx) / env.rx, (py - env.cy) / env.ry, (pz - env.cz) / env.rx);
  const nrm = (px, py, pz, c) => { const ax = px - c.x, ay = py - c.y, az = pz - c.z, al = Math.hypot(ax, ay, az) || 1, bx = (px - env.cx) / (env.rx * env.rx), by = (py - env.cy) / (env.ry * env.ry), bz = (pz - env.cz) / (env.rx * env.rx), bl = Math.hypot(bx, by, bz) || 1;
    nb[0] = ax / al * .7 + bx / bl * .3; nb[1] = ay / al * .7 + by / bl * .3 + .18; nb[2] = az / al * .7 + bz / bl * .3; const l = Math.hypot(nb[0], nb[1], nb[2]) || 1; nb[0] /= l; nb[1] /= l; nb[2] /= l; };
  const colAt = (px, py, pz, c, k) => { const t = sst(-.9, .9, (py - env.cy) / env.ry * .45 + (py - c.y) / c.R * .8 + .05), f = (.75 + .25 * sst(.45, 1, hullOf(px, py, pz))) * c.tint * k, y = c.yel ? .55 * t : 0;
    for (let i = 0; i < 3; i++) { const m = pal.D[i] + (pal.L[i] - pal.D[i]) * t; cb[i] = (m + (pal.Y[i] - m) * y) * f; } };
  for (const c of cls) {
    if (core > 0) { const k0 = B.k;
      for (let i = 0; i < T.n; i++) { const dx = T.p[i * 3], dy = T.p[i * 3 + 1], dz = T.p[i * 3 + 2], rad = blobR(c, dx, dy, dz) * core, px = c.x + dx * rad, py = c.y + dy * rad * flat, pz = c.z + dz * rad;
        nrm(px, py, pz, c); colAt(px, py, pz, c, .72 * aoOf(near(px, py, pz, c))); B.v(px, py, pz, nb[0], nb[1], nb[2], cb[0], cb[1], cb[2], T.uv[i * 2] * 3.5 * Math.max(1, c.R), T.uv[i * 2 + 1] * 1.75 * Math.max(1, c.R), tw.lift, swayOf(tw, py), tw.ph, 0); }
      for (let i = 0; i < T.ix.length; i++) B.i.push(k0 + T.ix[i]); }
    const s0 = size(c.R), n = Math.round(cov * 4 * PI * c.R * c.R / (s0 * s0)); let made = 0;
    for (let q = 0; q < n * 3 && made < n; q++) {
      const u = R() * 2 - 1, a = R() * TAU, sq = Math.sqrt(1 - u * u), dx = sq * Math.cos(a), dy = u, dz = sq * Math.sin(a), rad = blobR(c, dx, dy, dz) * (.94 + .14 * R());
      const px = c.x + dx * rad, py = c.y + dy * rad * flat, pz = c.z + dz * rad, dm = near(px, py, pz, c);
      if (dm < .8) continue; made++;
      // card plane: outward from the sphere with a random tilt; u, v = axes in the plane
      const u2 = R() * 2 - 1, a2 = R() * TAU, s2 = Math.sqrt(1 - u2 * u2), rx = s2 * Math.cos(a2), rz = s2 * Math.sin(a2), fr = R() < fringe; let nx = dx + rx * tilt, ny = dy + u2 * tilt, nz = dz + rz * tilt;
      if (fr) { nx = dy * rz - dz * u2; ny = dz * rx - dx * rz; nz = dx * u2 - dy * rx; }   /* fringe: the plane contains the outward direction, it sticks out of the mass on the silhouette */
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const ax = R() - .5, ay = R() - .5, az = R() - .5; let ux = ny * az - nz * ay, uy = nz * ax - nx * az, uz = nx * ay - ny * ax; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux, hs = s0 * (.8 + .4 * R()) / 2, cell = Math.floor(R() * 4) % 4, u0 = (cell % 2) * .5, v0 = (cell >> 1) * .5, fl = R() < .5 ? -1 : 1, kk = (.9 + .2 * R()) * aoOf(dm);
      const out = .35 + .65 * sst(.55, 1, hullOf(px, py, pz)), k0 = B.k;
      for (let j = 0; j < 4; j++) { const su = j === 0 || j === 3 ? -1 : 1, sv = j < 2 ? -1 : 1, qx = px + (ux * su + vx * sv) * hs, qy = py + (uy * su + vy * sv) * hs, qz = pz + (uz * su + vz * sv) * hs;
        nrm(qx, qy, qz, c); colAt(qx, qy, qz, c, kk); B.v(qx, qy, qz, nb[0], nb[1], nb[2], cb[0], cb[1], cb[2], u0 + (fl * su * .5 + .5) * .5, v0 + (sv * .5 + .5) * .5, tw.lift, swayOf(tw, qy), tw.ph, out); }
      B.quad(k0, k0 + 1, k0 + 2, k0 + 3);
    }
  }
}
// flat ring and strip (normal up): the grate at the foot of a tree
function ring(B, x, y, z, r0, r1, col, tw, seg = 40) { const k0 = B.k, w = solidW(tw)(y);
  for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, ca = Math.cos(a), sa = Math.sin(a); for (const r of [r0, r1]) B.v(x + ca * r, y, z + sa * r, 0, 1, 0, col[0], col[1], col[2], 0, 0, w[0], w[1], w[2], 0); }
  for (let j = 0; j < seg; j++) { const i0 = k0 + 2 * j, o0 = i0 + 1, i1 = i0 + 2, o1 = i0 + 3; B.i.push(i0, o1, o0, i0, i1, o1); } }
function grate(B, x, y, z, tw, Rg = .78) {
  ring(B, x, y + .006, z, .001, Rg * .98, COL.soil, tw, 28);
  for (const [a, b] of [[.93, 1], [.66, .76], [.40, .50], [.20, .27]]) ring(B, x, y + .022, z, Rg * a, Rg * b, COL.iron, tw, 40);
  const w = solidW(tw)(y), hw = .013;
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, ca = Math.cos(a), sa = Math.sin(a), k0 = B.k;
    for (const [r, s] of [[Rg * .24, -1], [Rg * .24, 1], [Rg * .95, 1], [Rg * .95, -1]]) B.v(x + ca * r - sa * hw * s, y + .02, z + sa * r + ca * hw * s, 0, 1, 0, COL.iron[0], COL.iron[1], COL.iron[2], 0, 0, w[0], w[1], w[2], 0);
    B.i.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3); }
}

// ── mature lime: straight trunk, main limbs, a full round crown of 17 clumps ─────────────────────────────────────────────────────────────
function lime(Bs, o) {
  const h = o.h ?? 9, r = o.r ?? h * .34, R = M.rng(o.seed), x = o.x, z = o.z, y0 = o.y ?? 0, ry = h * .335, tw = { lift: o.walk ? 1 : 0, y0, h, ph: R(), sw: 1 };
  const raw = [[0, -.05, 0, .60]]; let a0 = R() * TAU;
  for (let i = 0; i < 5; i++) { const a = a0 + i / 5 * TAU + (R() - .5) * .5, rr = .56 + R() * .1; raw.push([Math.cos(a) * rr, -.38 + (R() - .5) * .16, Math.sin(a) * rr, .40 + R() * .09]); }
  a0 = R() * TAU; for (let i = 0; i < 6; i++) { const a = a0 + i / 6 * TAU + (R() - .5) * .5, rr = .60 + R() * .1; raw.push([Math.cos(a) * rr, .06 + (R() - .5) * .2, Math.sin(a) * rr, .38 + R() * .1]); }
  a0 = R() * TAU; for (let i = 0; i < 4; i++) { const a = a0 + i / 4 * TAU + (R() - .5) * .5, rr = .34 + R() * .1; raw.push([Math.cos(a) * rr, .50 + (R() - .5) * .14, Math.sin(a) * rr, .36 + R() * .08]); }
  raw.push([(R() - .5) * .2, .74, (R() - .5) * .2, .34]);
  for (let i = 0; i < 8; i++) { const a = R() * TAU, yy = -.5 + (i + R()) / 8 * 1.35, rr = Math.sqrt(Math.max(.05, 1 - yy * yy * .9)) * .8; raw.push([Math.cos(a) * rr, yy * .82, Math.sin(a) * rr, .24 + R() * .06]); }
  const sH = Math.max(...raw.map(c => Math.hypot(c[0], c[2]) + c[3])); let top = -9, bot = 9;
  for (const c of raw) { top = Math.max(top, c[1] * ry + c[3] / sH * r * .9); bot = Math.min(bot, c[1] * ry - c[3] / sH * r * .9); }
  const cy = y0 + h - top, cls = raw.map(c => clump(R, x + c[0] / sH * r, cy + c[1] * ry, z + c[2] / sH * r, c[3] / sH * r)), yb = cy + bot;
  const env = { cx: x, cy: (y0 + h + yb) / 2, cz: z, rx: r, ry: (y0 + h - yb) / 2 };
  const r0 = h * .027, lx = (R() - .5) * .28, lz = (R() - .5) * .28, dark = y => 1 - .3 * sst(yb - .5, yb + 1, y), col = mul3([1, 1, 1], .94 + R() * .12);
  limb(Bs.bark, [[x, y0, z], [x + lx * .3, y0 + (yb - y0) * .5, z + lz * .3], [x + lx * .8, yb, z + lz * .8], [x + lx, cy, z + lz]], r0, r0 * .55, tw, { seg: 12, flare: .5, col, dark });
  for (let i = 1; i <= 5; i++) { const c = cls[i], sy = yb - .9 + i * .24, sx = x + lx * .7, zParam = z + lz * .7, ex = sx + (c.x - sx) * .8, ez = zParam + (c.z - zParam) * .8, ey = c.y - c.R * .2;
    limb(Bs.bark, [[sx, sy, zParam], [sx + (ex - sx) * .45, sy + (ey - sy) * .6, zParam + (ez - zParam) * .45], [ex, ey, ez]], r0 * .36, .05, tw, { seg: 7, col, dark }); }
  for (const c of cls) { if (c.y < env.cy) c.yel = false; c.tint = .86 + (c.tint - .9) * 1.5; }
  crown(Bs.leaf, cls, env, tw, R);
  if (o.grate) grate(Bs.prop, x, y0, z, tw, .9);
}
// ── young tree: thin trunk, rising twigs, an airy crown of small clumps, two stakes with a tie, an iron grate ────────────────
function young(Bs, o) {
  const h = o.h ?? 5, k = h / 5, r = o.r ?? h * .22, R = M.rng(o.seed), x = o.x, z = o.z, y0 = o.y ?? 0, tw = { lift: o.walk ? 1 : 0, y0, h, ph: R(), sw: 1.5 };
  const yb = y0 + h * .42, env = { cx: x, cy: y0 + h * .70, cz: z, rx: r * 1.1, ry: h * .31 }, col = [.92, .88, .84];
  limb(Bs.bark, [[x, y0, z], [x + .02 * k, y0 + h * .35, z - .015 * k], [x - .015 * k, y0 + h * .68, z + .01 * k], [x, y0 + h * .93, z]], .05 * k, .012 * k, tw, { seg: 8, flare: .25, col, vrep: 1.2 });
  const cls = [], nB = 9, a0 = R() * TAU;
  for (let i = 0; i < nB; i++) { const f = i / (nB - 1), a = a0 + i * 2.4 + (R() - .5) * .4, by = yb + (y0 + h * .88 - yb) * f, len = r * (1 - .55 * f) * (.85 + .3 * R()), ex = x + Math.cos(a) * len, ez = z + Math.sin(a) * len, ey = by + len * (.7 + .35 * R());
    limb(Bs.bark, [[x, by, z], [x + (ex - x) * .5, by + (ey - by) * .38, z + (ez - z) * .5], [ex, ey, ez]], .02 * k * (1 - .4 * f), .006 * k, tw, { seg: 5, col, vrep: 1.2 });
    cls.push(clump(R, ex, ey + .05, ez, (.40 - .08 * f) * k, .3), clump(R, x + (ex - x) * .55, by + (ey - by) * .5 + .08, z + (ez - z) * .55, (.30 - .05 * f) * k, .3)); }
  cls.push(clump(R, x, y0 + h - .34 * k, z, .36 * k, .3), clump(R, x + .05, y0 + h * .8, z, .3 * k, .3));
  crown(Bs.leaf, cls, env, tw, R, { cov: 1.9, size: rr => clamp(rr * 1.2, .34, .55), core: .34, tilt: 1.1, fringe: .35, pal: LEAF_YOUNG });
  // stakes and tie
  const sa = R() * PI, cs = Math.cos(sa), sn = Math.sin(sa), d = .3 * k, W = solidW(tw), post = new THREE.CylinderGeometry(.03, .034, 1.5, 8);
  for (const s of [-1, 1]) Bs.prop.add(post, mx(x + cs * d * s, y0 + .75, z + sn * d * s), v => mul3(COL.stake, .86 + .2 * M.vnoise(v.y * 9 + s * 3, v.x * 31 + v.z * 17)), W);
  for (const s of [-1, 1]) Bs.prop.add(G.rbox(2 * d + .09, .045, .012, .005, 1), mx(x - sn * .05 * s, y0 + 1.28, z + cs * .05 * s, 0, -sa, 0), COL.tie, W);
  if (o.grate !== false) grate(Bs.prop, x, y0, z, tw, .78);
}
// ── clipped hedge: dark core (rounded box) + small cards on the sides and the top ─────────────────────────────────────────────
function hedge(Bs, o, seed) {
  const a = o.a, b = o.b, h = o.h ?? 1, w = o.w ?? .6, y0 = o.y ?? 0, R = M.rng(seed), dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx), cs = Math.cos(ry), sn = Math.sin(ry);
  const ox = (a[0] + b[0]) / 2, oz = (a[1] + b[1]) / 2, pal = LEAF_HEDGE, tw = { lift: 0, y0, h: 1, ph: R(), sw: 0 }, B = Bs.leaf;
  const W = (lx, ly, lz) => [ox + lx * cs + lz * sn, y0 + ly, oz - lx * sn + lz * cs], Dn = (nx, ny, nz) => [nx * cs + nz * sn, ny, -nx * sn + nz * cs];
  B.add(G.rbox(Math.max(.2, len - .12), h - .06, Math.max(.1, w - .12), .1, 2), mx(ox, y0 + (h - .06) / 2, oz, 0, ry, 0), v => mul3(pal.D, .7 + .4 * clamp((v.y - y0) / h)), () => [0, 0, tw.ph, 0], v => [(v.x + v.z) * .55, v.y * .55]);
  // faces: [normal, centre, u axis (half), v axis (half)]
  const hx = len / 2, hz = w / 2, faces = [[[0, 1, 0], [0, h, 0], [hx, 0, 0], [0, 0, hz]], [[0, 0, 1], [0, h / 2, hz], [hx, 0, 0], [0, h / 2, 0]], [[0, 0, -1], [0, h / 2, -hz], [hx, 0, 0], [0, h / 2, 0]],
    [[1, 0, 0], [hx, h / 2, 0], [0, 0, hz], [0, h / 2, 0]], [[-1, 0, 0], [-hx, h / 2, 0], [0, 0, hz], [0, h / 2, 0]]], s0 = .3;
  for (const [fn, fc, fu, fv] of faces) { const lu = Math.hypot(...fu), lv = Math.hypot(...fv), n = Math.max(4, Math.round(3 * 4 * lu * lv / (s0 * s0))), iu = Math.max(0, 1 - .1 / lu), iv = Math.max(0, 1 - .1 / lv);
    for (let q = 0; q < n; q++) { const pu = (R() * 2 - 1) * iu, pv = (R() * 2 - 1) * iv, off = -.03 + R() * .07, lp = [fc[0] + fu[0] * pu + fv[0] * pv + fn[0] * off, fc[1] + fu[1] * pu + fv[1] * pv + fn[1] * off, fc[2] + fu[2] * pu + fv[2] * pv + fn[2] * off];
      let nx = fn[0] + (R() - .5) * .9, ny = fn[1] + (R() - .5) * .9, nz = fn[2] + (R() - .5) * .9; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      const ax = R() - .5, ay = R() - .5, az = R() - .5; let ux = ny * az - nz * ay, uy = nz * ax - nx * az, uz = nx * ay - ny * ax; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux, hs = s0 * (.8 + .4 * R()) / 2, cell = Math.floor(R() * 4) % 4, u0 = (cell % 2) * .5, v0 = (cell >> 1) * .5, kk = .86 + .26 * R(), yel = R() < .12 ? .5 : 0, k0 = B.k;
      for (let j = 0; j < 4; j++) { const su = j === 0 || j === 3 ? -1 : 1, sv = j < 2 ? -1 : 1, q3 = [lp[0] + (ux * su + vx * sv) * hs, lp[1] + (uy * su + vy * sv) * hs, lp[2] + (uz * su + vz * sv) * hs], P = W(q3[0], q3[1], q3[2]);
        const sn3 = Dn(fn[0] + .3 * clamp(q3[0] / hx, -1, 1) ** 5, fn[1] + .28, fn[2] + .35 * clamp(q3[2] / hz, -1, 1) * Math.abs(fn[1])), sl = Math.hypot(...sn3), t = clamp(.2 + .5 * clamp(q3[1] / h) + .45 * fn[1]), f = kk * (.72 + .28 * clamp(q3[1] / h));
        const c0 = pal.D[0] + (pal.L[0] - pal.D[0]) * t, c1 = pal.D[1] + (pal.L[1] - pal.D[1]) * t, c2 = pal.D[2] + (pal.L[2] - pal.D[2]) * t;
        B.v(P[0], P[1], P[2], sn3[0] / sl, sn3[1] / sl, sn3[2] / sl, (c0 + (pal.Y[0] - c0) * yel) * f, (c1 + (pal.Y[1] - c1) * yel) * f, (c2 + (pal.Y[2] - c2) * yel) * f, u0 + (su * .5 + .5) * .5, v0 + (sv * .5 + .5) * .5, 0, 0, tw.ph, .5); }
      B.quad(k0, k0 + 1, k0 + 2, k0 + 3); } }
}
// ── shrub: a low round mass of five clumps ─────────────────────────────────────────────────────────────────────────────────────────
function shrub(Bs, o, seed) {
  const r = o.r ?? .6, x = o.x, z = o.z, y0 = o.y ?? 0, R = M.rng(o.seed ?? seed), tw = { lift: 0, y0, h: 2 * r, ph: R(), sw: .25 }, cls = [clump(R, x, y0 + r * .85, z, r * .8, .2)], a0 = R() * TAU, n = 5;
  for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU + (R() - .5) * .5, rr = r * (.48 + R() * .12); cls.push(clump(R, x + Math.cos(a) * rr, y0 + r * (.5 + R() * .35), z + Math.sin(a) * rr, r * (.48 + R() * .14), .2)); }
  crown(Bs.leaf, cls, { cx: x, cy: y0 + r * .8, cz: z, rx: r * 1.15, ry: r * 1.05 }, tw, R, { cov: 2.3, size: rr => clamp(rr * .85, .28, .45), core: .84, tilt: 1, fringe: .3, pal: LEAF_HEDGE });
}
// ── planter: boards, corner posts, soil, tulips (red and yellow) ───────────────────────────────────────────────────────────────────
function planter(Bs, o, seed) {
  const x = o.x, z = o.z, y0 = o.y ?? 0, R = M.rng(o.seed ?? seed), B = Bs.prop, Lp = 1.3, Wp = .5, Hp = .445, m0 = mx(x, y0, z, 0, o.ry ?? 0, 0), W0 = () => [0, 0, 0, 0];
  const put = (geo, lx, ly, lz, col, rx = 0, ry = 0, rz = 0) => B.add(geo, m0.clone().multiply(mx(lx, ly, lz, rx, ry, rz)), col, W0);
  const longP = G.rbox(Lp, .128, .028, .006, 1), endP = G.rbox(.028, .128, Wp - .056, .006, 1), foot = G.rbox(.07, .04, .07, .008, 1), cpost = G.rbox(.052, Hp - .03, .052, .008, 1);
  const grain = k => v => mul3(COL.wood, k * (.9 + .2 * M.vnoise(v.x * 3 + v.z * 3 + k * 40, v.y * 60)));
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) { put(foot, sx * (Lp / 2 - .1), .02, zParam * (Wp / 2 - .07), COL.woodD); put(cpost, sx * (Lp / 2 + .004), .04 + (Hp - .03) / 2, zParam * (Wp / 2 + .004), grain(.8)); }
  for (let i = 0; i < 3; i++) { const yy = .04 + .066 + i * .135; for (const s of [-1, 1]) { put(longP, 0, yy, s * (Wp / 2 - .014), grain(.86 + R() * .26)); put(endP, s * (Lp / 2 - .014), yy, 0, grain(.86 + R() * .26)); } }
  const ys = Hp - .04; put(new THREE.BoxGeometry(Lp - .05, .03, Wp - .05), 0, ys - .015, 0, COL.soil);
  // tulips: stem, cup (lathe), two leaves
  const bud = G.lathe([[.001, 0], [.02, .006], [.03, .028], [.031, .05], [.025, .07], [.015, .083], [.004, .088]], 8), nT = 18;
  for (let i = 0; i < nT; i++) { const col = i % 9, row = Math.floor(i / 9), lx = (col / 8 - .5) * (Lp - .24) + (R() - .5) * .05, lz = (row - .5) * .2 + (R() - .5) * .07, hs = .24 + R() * .12, tx = (R() - .5) * .16, tz = (R() - .5) * .16;
    put(new THREE.CylinderGeometry(.0055, .007, hs, 5), lx - tz * hs * .5, ys + hs / 2, lz + tx * hs * .5, COL.stem, tx, 0, tz);
    const fc = mul3(R() < .55 ? COL.red : COL.yel, .88 + R() * .2); put(bud, lx - tz * hs, ys + hs - .004, lz + tx * hs, v => mul3(fc, .8 + 2.2 * clamp(v.y - y0 - ys - hs + .01, 0, .09)), tx, R() * TAU, tz);
    for (let s = 0; s < 2; s++) { const ang = R() * TAU, ll = .16 + R() * .08, ca = Math.cos(ang), sa = Math.sin(ang), k0 = B.k, T = new THREE.Vector3();
      for (let j = 0; j <= 4; j++) { const f = j / 4, cx = lx + ca * ll * .45 * f * f, cyy = ys + ll * (f - .3 * f * f), cz = lz + sa * ll * .45 * f * f, hw = .019 * Math.sin(PI * (.12 + .86 * f)) + .003, g = .8 + .35 * f;
        for (const sd of [-1, 1]) { T.set(cx - sa * hw * sd, cyy, cz + ca * hw * sd).applyMatrix4(m0); const nv = new THREE.Vector3(-ca * (1 - .5 * f), .35 + f, -sa * (1 - .5 * f)).transformDirection(m0);
          B.v(T.x, T.y, T.z, nv.x, nv.y, nv.z, COL.stem[0] * g, COL.stem[1] * g, COL.stem[2] * g, 0, 0, 0, 0, 0, 0); } }
      for (let j = 0; j < 4; j++) { const q = k0 + j * 2; B.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } } }
}

// ── assembly: three meshes (leaves, bark, props) ─────────────────────────────────────────────────────────────────────────────────────────
function assemble(ctx, { trees = [], hedges = [], shrubs = [], planters = [], parent } = {}) {
  const Bs = { leaf: new Buf(), bark: new Buf(), prop: new Buf() }, mats = makeMats(ctx), group = new THREE.Group(), stats = { draws: 0, tris: {}, total: 0 };
  const tri = () => (Bs.leaf.i.length + Bs.bark.i.length + Bs.prop.i.length) / 3, note = (k, t0) => { if (!stats.tris[k]) stats.tris[k] = Math.round(tri() - t0); };
  trees.forEach(o => { const t0 = tri(), kind = o.kind || 'lime', q = { ...o, seed: o.seed ?? (Math.abs(Math.round(o.x * 131 + o.z * 71)) + 7) }; if (kind === 'young') young(Bs, q); else lime(Bs, q); note(kind, t0); });
  hedges.forEach((o, i) => { const t0 = tri(); hedge(Bs, o, 301 + i * 17); note('hedge', t0); });
  shrubs.forEach((o, i) => { const t0 = tri(); shrub(Bs, o, 501 + i * 13); note('shrub', t0); });
  planters.forEach((o, i) => { const t0 = tri(); planter(Bs, o, 701 + i * 11); note('planter', t0); });
  const mk = (B, mat, dm) => { if (!B.k) return null; const m = new THREE.Mesh(B.geo(), mat); m.castShadow = true; m.receiveShadow = true; m.customDepthMaterial = dm; group.add(m); stats.draws++; return m; };
  const leaf = mk(Bs.leaf, mats.leaf, mats.leafD); mk(Bs.bark, mats.bark, mats.depth()); mk(Bs.prop, mats.prop, mats.depth());
  if (leaf) leaf.onBeforeRender = () => { mats.U.uSunI.value = ctx.sun.intensity; };
  stats.total = Math.round(tri()); (parent || ctx.scene).add(group);
  return { group, stats, U: mats.U, set({ curbs, t } = {}) { if (curbs != null) mats.U.uLift.value = (L.CURB ?? .12) * curbs; if (t != null) mats.U.uT.value = t; } };
}
export async function build(ctx, opts = {}) { return assemble(ctx, opts); }
export function tree(ctx, o = {}) { return assemble(ctx, { trees: [{ x: 0, z: 0, ...o }], parent: o.parent }); }

// ── demo ?m=kit/foliage: t0 lime · t1 crown detail · t2 young tree · t3 avenue (summer) · t4 hedge, shrub, planter · t5 avenue in golden back light (yard) · t6 from above · (fx=N: t7 = N limes, a speed test)
export async function demo(ctx) {
  const Q = ctx.Q, sky = await (await import('../world/sky_simple.js')).build(ctx);
  // two environment lights (each state keeps its own baked sky light)
  ctx.setState('yard', false, true); sky.set('gold'); sky.bake('yard');
  ctx.setState('summer', false, true); sky.set('summer'); sky.bake('summer'); ctx.setState('summer', false, true);
  ctx.scene.add(new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .38));
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), M.matte('#8e8b87', .92)); gr.rotation.x = -PI / 2; gr.receiveShadow = true; ctx.scene.add(gr);
  const trees = [{ x: 0, z: 0, kind: 'lime', h: 9, seed: 11 }, { x: 60, z: 0, kind: 'young', h: 5, seed: 5 }];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) trees.push({ x: -127 - i * 11, z: s * 4.6, kind: 'lime', h: 8.4 + ((i * 7 + (s > 0 ? 3 : 0)) % 5) * .35, seed: 40 + i * 2 + (s > 0 ? 1 : 0) });
  for (let i = 0; i < 12; i++) { const cx = (i % 3 - 1) * 5.6, cz = 150 + (Math.floor(i / 3) - 1.5) * 8.5; trees.push(i === 4 || i === 10 ? { x: cx, z: cz, kind: 'young', seed: 80 + i } : { x: cx, z: cz, kind: 'lime', h: 8.2 + (i % 4) * .5, r: 2.7, seed: 60 + i }); }
  const nX = +(Q.get('fx') || 0); for (let i = 0; i < nX; i++) trees.push({ x: (i % 10 - 4.5) * 9, z: -300 + (Math.floor(i / 10) - 4.5) * 9, kind: 'lime', h: 8 + (i % 5) * .5, seed: 200 + i });
  const fo = await build(ctx, { trees, hedges: [{ a: [118.6, -1.6], b: [121.4, -1.6], h: 1, w: .6 }], shrubs: [{ x: 119.1, z: .5, r: .55 }], planters: [{ x: 120.75, z: 1, ry: .25 }] });
  const V = [{ c: [-4.6, 3, 19.5], l: [0, 4.9, 0], f: 36, s: [0, 0], st: 'summer' }, { c: [-2.5, 5.6, 7.2], l: [.3, 6.3, 0], f: 36, s: [0, 0], st: 'summer' }, { c: [63, 2.1, 7.6], l: [60, 2.6, 0], f: 40, s: [60, 0], st: 'summer' },
    { c: [-114, 1.65, .8], l: [-143, 4.6, 0], f: 52, s: [-143, 0], st: 'summer' }, { c: [120, 3.2, 7.5], l: [120, .45, 0], f: 40, s: [120, 0], st: 'summer' }, { c: [-114, 1.65, .8], l: [-143, 4.6, 0], f: 52, s: [-143, 0], st: 'yard' },
    { c: [0, 32, 156], l: [0, 0, 149], f: 66, s: [0, 150], st: 'summer' }, { c: [-50, 34, -230], l: [0, 2, -300], f: 50, s: [0, -300], st: 'summer' }];
  let cur = '';
  ctx.setFocus(10, { max: 0 });
  return { dur: V.length, update(t) { const v = V[Math.min(V.length - 1, Math.max(0, Math.floor(t + 1e-6)))];
    if (v.st !== cur) { cur = v.st; sky.set(v.st === 'yard' ? 'gold' : 'summer'); ctx.setState(v.st, false, true); }
    ctx.setShadowCenter(v.s[0], v.s[1]); fo.set({ t, curbs: 0 }); ctx.setCam(v.c, v.l, v.f); } };
}