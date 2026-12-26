// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/polder_buildings.js: BUILDINGS AND TREES of the flooded polder (Holland, 17th century): a big Dutch polder mill (brick base, gallery, tarred octagonal body,
// thatched cap, tail with a winding wheel, four lattice sails, cloth on two of them), a brick farm with a half-hipped thatched roof (shutters, chimney smoke,
// barrel, rake, wheelbarrow), beehive haystacks, post-and-rail fences, pollard willows with wands, lumpy round trees and poplars, distant mills and towns on the horizon.
// All procedural (parts merged into a few meshes, colour per part in the vertex colours), a pure function of t (sails turn, wands and leaves sway, smoke rises).
// Units: metres, Y up. Every builder has its own local frame (ground y = 0) and is placed with o.at [x, y, z] and o.ry (Y rotation).
// Reusable builders (each → { group, parts?, update?(t) }, added to ctx.scene unless o.parent is given):
//   mill(ctx, { at, ry, scale, cloth: [0, 2] (sails with cloth), spin: rad/s, phase, seed })   front with the sails = local +Z; height to the cap ≈ 12.7 m, sails reach 9.5 + 6.5 m
//   farm(ctx, { at, ry, seed, smoke })   7 x 5 m, ridge 5.6 m, front with the door = local +Z; chimney smoke drifts with the wind toward world +X
//   haystack(ctx, { at, scale, seed }) · fence(ctx, [[x, z] | null, …], { ground(x, z), h, r, rails, rr, sink, seed }) · willow(ctx, { at, ry, scale, seed })
//   tree(ctx, { at, ry, scale, tall, seed }) · townSilhouette(ctx, { at, ry, scale })   a church with a spire, gabled houses and a wall with towers (far plane only, front = local -X)
// build(ctx, o) dresses the polder of sets/polder_map.js at its anchors: the mill and the farm on the mound (sails facing o.face, default the camera of view C),
//   haystacks, fences (dike, yard, field gate, ditch posts), pollard willows (far bank, dike, ditches), tree clumps, poplar rows, distant mills, towns and the capital.
//   o.origin (default [0, 0, 0] = map coordinates). Returns { group, info, update(t) }. Light state 'polder'. Sheet: ?m=sets/polder_demo&sheet=buildings.
// Example: const m = mill(ctx, { at: [10, 0, -20], ry: .4 }); m.update(t);
import * as THREE from 'three';
import { fbm, rng, canvasTex } from '../core/util.js';
import * as PM from '../sets/polder_map.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), T8 = Math.PI / 4, K8 = 1 / Math.cos(T8 / 2);
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _n3 = new THREE.Matrix3(), _v = V(), _a = V(), _b = V(), _c = V();
const BOX = new THREE.BoxGeometry(1, 1, 1);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const hex = h => new THREE.Color(h);
const tone = (h, r, amt = .1) => new THREE.Color(h).multiplyScalar(1 + (r() - .5) * 2 * amt);
const mixc = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k);

// ── geometry collector: many parts → one mesh; every part has its own tone in the vertex colours ─────────────────────────
class Soup {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.x = []; this.parts = 0; this.M = null; }
  with(M, fn) { const o = this.M; this.M = o ? new THREE.Matrix4().multiplyMatrices(o, M) : M; fn(); this.M = o; return this; }
  tri(a, b, c, ca, cb = ca, cc = ca, ua, ub, uc) {
    if (this.M) { a = _a.copy(a).applyMatrix4(this.M); b = _b.copy(b).applyMatrix4(this.M); c = _c.copy(c).applyMatrix4(this.M); }
    const nx = (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), ny = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), nz = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), k = 1 / (Math.hypot(nx, ny, nz) || 1);
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); for (let i = 0; i < 3; i++) { this.n.push(nx * k, ny * k, nz * k); this.x.push(0); }
    this.c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b); for (const q of [ua, ub, uc]) this.u.push(q ? q[0] : 0, q ? q[1] : 0);
  }
  quad(a, b, c, d, col, col2 = col) { this.tri(a, b, c, col, col, col2); this.tri(a, c, d, col, col2, col2); this.parts++; return this; }   // a, b = lower edge (col), c, d = upper (col2); counter-clockwise seen from outside
  poly(pts, col, uv) { for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], col, col, col, uv && uv(pts[0]), uv && uv(pts[i]), uv && uv(pts[i + 1])); this.parts++; return this; }
  geo(g, m, col, extra = 0) {                                   // a three.js geometry; col = a colour or a function (local position, normal) → colour; extra = value or function for the attribute aX (sway)
    const mm = this.M ? (m ? _m2.multiplyMatrices(this.M, m) : this.M) : m, P = g.attributes.position, N = g.attributes.normal, I = g.index, n = I ? I.count : P.count, f = typeof col === 'function', fx = typeof extra === 'function';
    if (mm) _n3.getNormalMatrix(mm);
    for (let i = 0; i < n; i++) {
      const k = I ? I.getX(i) : i; _v.fromBufferAttribute(P, k); _a.fromBufferAttribute(N, k); const c = f ? col(_v, _a) : col; this.x.push(fx ? extra(_v) : extra);
      if (mm) { _v.applyMatrix4(mm); _a.applyMatrix3(_n3).normalize(); } this.p.push(_v.x, _v.y, _v.z); this.n.push(_a.x, _a.y, _a.z); this.c.push(c.r, c.g, c.b); this.u.push(0, 0);
    }
    this.parts++; return this;
  }
  box(x, y, z, sx, sy, zParam, col, ry = 0) { _m.compose(V(x, y, z), _q.setFromAxisAngle(UP, ry), V(sx, sy, zParam)); return this.geo(BOX, _m, col); }
  beam(a, b, w, d, col, roll = 0) {                             // a prism between two points (vertical: w = X, d = Z; along X: w = vertical thickness, d = Z)
    const dir = V().subVectors(b, a), len = dir.length(); _q.setFromUnitVectors(UP, dir.normalize()); if (roll) _q.multiply(_q2.setFromAxisAngle(UP, roll));
    _m.compose(V().addVectors(a, b).multiplyScalar(.5), _q, V(w, len, d)); return this.geo(BOX, _m, col);
  }
  rod(a, b, r0, r1, col, seg = 7, roll = 0) {                   // a (tapering) round timber between two points; seg = 4 → a square post
    const dir = V().subVectors(b, a), len = dir.length(); _q.setFromUnitVectors(UP, dir.normalize()); if (roll) _q.multiply(_q2.setFromAxisAngle(UP, roll));
    _m.compose(V().addVectors(a, b).multiplyScalar(.5), _q, V(1, len, 1)); return this.geo(new THREE.CylinderGeometry(r1, r0, 1, seg, 1), _m, col);
  }
  lathe(pts, seg, m, cf, a0 = 0, a1 = Math.PI * 2) {            // body of revolution: smooth around, sharp breaks along the profile; cf(j, e, fi) → colour (j = profile segment, e = 0 lower / 1 upper edge)
    const mm = this.M ? (m ? new THREE.Matrix4().multiplyMatrices(this.M, m) : this.M) : m; if (mm) _n3.getNormalMatrix(mm);
    const put = (r, y, f, nr, ny, c) => { _v.set(Math.sin(f) * r, y, Math.cos(f) * r); if (mm) _v.applyMatrix4(mm); this.p.push(_v.x, _v.y, _v.z); _v.set(Math.sin(f) * nr, ny, Math.cos(f) * nr); if (mm) _v.applyMatrix3(_n3).normalize(); this.n.push(_v.x, _v.y, _v.z); this.c.push(c.r, c.g, c.b); this.u.push(0, 0); this.x.push(0); };
    for (let j = 0; j < pts.length - 1; j++) {
      const [r0, y0] = pts[j], [r1, y1] = pts[j + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l;
      for (let i = 0; i < seg; i++) {
        const f0 = a0 + (a1 - a0) * i / seg, f1 = a0 + (a1 - a0) * (i + 1) / seg, c00 = cf(j, 0, f0), c10 = cf(j, 0, f1), c01 = cf(j, 1, f0), c11 = cf(j, 1, f1);
        put(r0, y0, f0, nr, ny, c00); put(r0, y0, f1, nr, ny, c10); put(r1, y1, f1, nr, ny, c11); put(r0, y0, f0, nr, ny, c00); put(r1, y1, f1, nr, ny, c11); put(r1, y1, f0, nr, ny, c01);
      }
    }
    this.parts += pts.length - 1; return this;
  }
  raw(p, n, c, x = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.u.push(0, 0); this.x.push(x); }
  mesh(mat, cast = true, recv = true) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aX', new THREE.Float32BufferAttribute(this.x, 1));
    const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = recv; return m;
  }
}
// brick wall: a polygon in a vertical (or slanted) plane, UV in metres (texture tile 2.4 x 1.6 m)
const brickPoly = (B, pts, tint, uo = 0) => { const a = pts[0], ax = V().subVectors(pts[1], a).setY(0).normalize(); return B.poly(pts, tint, p => [((p.x - a.x) * ax.x + (p.z - a.z) * ax.z) / 2.4 + uo, p.y / 1.6]); };

// ── materials (matte, no gloss); one set per stage ─────────────────────────────────────────────────────────────────────
const MATS = new WeakMap();
export function materials(ctx) {
  if (MATS.has(ctx)) return MATS.get(ctx);
  const r = rng(77);
  const brick = canvasTex(768, 512, g => {                      // bricks: flat faces, dark joint, a lighter top edge, every brick a slightly different tone
    g.fillStyle = '#3b231b'; g.fillRect(0, 0, 768, 512);
    for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) {
      const x = i * 96 + (j % 2) * 48, y = j * 32, k = r(), l = (1 + (r() - .5) * .2) * (k < .12 ? .8 : k > .9 ? 1.1 : 1);
      g.fillStyle = `rgb(${166 * l | 0},${(90 + r() * 14) * l | 0},${(66 + r() * 10) * l | 0})`; g.fillRect(x + 2, y + 2, 92, 28);
      g.fillStyle = 'rgba(255,236,214,.2)'; g.fillRect(x + 2, y + 2, 92, 3); g.fillStyle = 'rgba(40,14,8,.16)'; g.fillRect(x + 2, y + 27, 92, 3);
    }
  }, { repeat: true });
  const flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, metalness: 0 });
  const bricks = new THREE.MeshStandardMaterial({ vertexColors: true, map: brick, roughness: .95, metalness: 0 });
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: 0, side: THREE.DoubleSide });   // the sail cloth is translucent: the sun lights it from both sides
  cloth.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#if NUM_DIR_LIGHTS > 0\n\tif ( dot( normal, directionalLights[ 0 ].direction ) < 0.0 ) normal = - normal;\n#endif'); };
  const sway = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0 });   // wands and leaves: sway in the wind by the attribute aX (0 = rigid)
  sway.onBeforeCompile = s => { s.uniforms.uTime = ctx.U.time; s.vertexShader = 'attribute float aX;\nuniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
      vec3 wO = instanceMatrix[3].xyz;
    #else
      vec3 wO = modelMatrix[3].xyz;
    #endif
    float wP = wO.x * .37 + wO.z * .23 + position.y * .6;
    transformed.x += aX * (sin(uTime * 1.9 + wP) * .09 + sin(uTime * 3.7 + wP * 1.7) * .03);
    transformed.z += aX * cos(uTime * 1.5 + wP * 1.3) * .07;`); };
  // a soft warm fill added to every surface (the episode's look: shadow sides stay readable and warm)
  const AMB = new THREE.Color(.40, .37, .32);
  const ambient = (m, key) => { const prev = m.onBeforeCompile; m.onBeforeCompile = (s, rr) => { prev.call(m, s, rr); s.uniforms.uAmb = { value: AMB }; s.fragmentShader = 'uniform vec3 uAmb;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uAmb * ( .74 + .26 * inverseTransformDirection( normal, viewMatrix ).y );'); }; m.customProgramCacheKey = () => 'polder_bld_' + key; m.envMapIntensity = .7; return m; };
  ambient(flat, 'flat'); ambient(bricks, 'brick'); ambient(cloth, 'cloth'); ambient(sway, 'sway');
  const mats = { flat, bricks, cloth, sway }; MATS.set(ctx, mats); return mats;
}

// ── Dutch polder mill (local: ground y = 0, front with the sails = +Z) ─────────────────────────────────────────────────
function makeMill(mats, R, { cloth = [0, 2] } = {}) {
  const G = new THREE.Group(), S = new Soup(), B = new Soup(), Y0 = -.8, YB = 2.3, YD = 2.42, YT = 8.1, YC = YT + .28, PAL = PM.PAL;
  const ov = (r, y, k) => V(Math.sin((k + .5) * T8) * r * K8, y, Math.cos((k + .5) * T8) * r * K8);                        // corner of an octagon with apothem r
  const rp = (r, y, i) => { const a = i * T8 / 2, f = i % 2 ? K8 : 1; return V(Math.sin(a) * r * f, y, Math.cos(a) * r * f); };   // 16 rays: odd = corners, even = middles of the sides
  const ring = (s, r0, y0, r1, y1, cf) => { for (let k = 0; k < 8; k++) s.quad(ov(r0, y0, k), ov(r0, y0, k + 1), ov(r1, y1, k + 1), ov(r1, y1, k), cf(k)); };
  const rBase = y => lerp(3.0, 2.78, (y - Y0) / (YB - Y0)), rBody = y => lerp(2.62, 1.62, (y - YD) / (YT - YD));
  const wood = () => tone('#a48f69', R, .13), tar = () => tone('#39342f', R, .17), stone = () => tone(PAL.stone, R, .07), cream = hex('#e4dabd'), green = hex('#3c5a3b'), under = hex('#15130f'), dim = () => hex('#5d5140');
  // 1 brick base with a stone foot
  for (let k = 0; k < 8; k++) brickPoly(B, [ov(rBase(Y0), Y0, k), ov(rBase(Y0), Y0, k + 1), ov(rBase(YB), YB, k + 1), ov(rBase(YB), YB, k)], tone('#ffffff', R, .06), R());
  ring(S, 3.1, Y0, 3.08, .3, stone); ring(S, 3.08, .3, rBase(.38), .38, stone);
  ring(S, 2.9, YB - .2, 2.9, YB, wood); ring(S, 2.7, YB - .2, 2.9, YB - .2, dim);
  // 2 gallery: planks, beams, struts, railing
  const RD = [2.6, 3.2, 3.76, 4.3];
  for (let i = 0; i < 3; i++) ring(S, RD[i + 1], YD, RD[i], YD, wood);
  ring(S, 4.3, YD - .12, 4.3, YD, wood); ring(S, 2.7, YD - .12, 4.3, YD - .12, dim);
  for (let i = 0; i < 16; i++) {
    S.beam(rp(2.72, YD - .2, i), rp(4.34, YD - .2, i), .15, .15, wood());
    S.beam(rp(rBase(.8) + .03, .8, i), rp(4.2, YD - .27, i), .13, .13, wood());
    S.beam(rp(4.2, YD, i), rp(4.2, YD + .97, i), .1, .1, wood());
  }
  for (let k = 0; k < 8; k++) for (const [h, w] of [[.94, .1], [.5, .07]]) S.beam(ov(4.2, YD + h, k), ov(4.2, YD + h, k + 1), w, .08, wood());
  // 3 tarred body: 14 rows of boards on each of the 8 sides (overlap, a worn lower edge), corner strips
  const NR = 14, hr = (YT - YD) / NR;
  for (let k = 0; k < 8; k++) for (let j = 0; j < NR; j++) {
    const y0 = YD + j * hr, y1 = y0 + hr, ri = rBody(y0), r0 = ri + .055, r1 = rBody(y1) + .008, ye = y0 + .06, re = lerp(r0, r1, .06 / hr), c = tar(), e = mixc(c, '#8d8376', .5);
    S.quad(ov(r0, y0, k), ov(r0, y0, k + 1), ov(re, ye, k + 1), ov(re, ye, k), e);
    S.quad(ov(re, ye, k), ov(re, ye, k + 1), ov(r1, y1, k + 1), ov(r1, y1, k), c, new THREE.Color(c).multiplyScalar(1.12));
    S.quad(ov(ri, y0, k), ov(ri, y0, k + 1), ov(r0, y0, k + 1), ov(r0, y0, k), under);
  }
  for (let k = 0; k < 8; k++) S.rod(ov(rBody(YD) + .05, YD, k), ov(rBody(YT) + .04, YT, k), .075, .06, mixc('#39342f', '#8d8376', .35), 5);
  // 4 cream rim and a thatched cap in layers
  ring(S, 1.62, YT, 1.76, YT, () => under); ring(S, 1.76, YT, 1.76, YC, () => cream); ring(S, 1.76, YC, 1.4, YC, () => cream);
  const H = 2.3, NL = 6, cr = y => 1.98 * Math.sqrt(Math.max(0, 1 - Math.pow(y, 1.9))), prof = [[1.7, 0]];
  for (let i = 0; i < NL; i++) prof.push([cr(i / NL) + .075, i / NL * H], [cr((i + 1) / NL), (i + 1) / NL * H]);
  const th = hex('#c6a85a'), thD = hex('#8c7038'), lay = prof.map(() => .9 + R() * .2);
  S.lathe(prof, 28, new THREE.Matrix4().makeScale(1, 1, 1.12).setPosition(0, YC, -.12), (j, e, f) => j % 2 === 0 ? new THREE.Color(thD).multiplyScalar(.5) : new THREE.Color(thD).lerp(th, .2 + .8 * e).multiplyScalar(lay[j] * (.93 + .14 * fbm(f * 7 + j * 3.3, j * 1.7, 2))));
  S.box(0, YC + .42, 2.1, 1.7, .5, .1, cream); S.box(0, YC + .15, 2.12, 1.5, .1, .1, green); S.box(0, YC + .44, 2.16, .26, .26, .04, hex(PAL.red));
  // 5 windows and a door on the slanted sides of the body
  const side = (k, y, lat = 0) => { const a = (k + 1) * T8, s = rBody(y) - rBody(y + 1), X = V(Math.cos(a), 0, -Math.sin(a)), Y = V(-Math.sin(a) * s, 1, -Math.cos(a) * s).normalize(), Z = V().crossVectors(X, Y), r = rBody(y) + .06; return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(Math.sin(a) * r + X.x * lat, y, Math.cos(a) * r + X.z * lat); };
  const win = (M, w = .6, h = .8) => S.with(M, () => { S.box(0, 0, 0, w + .16, h + .16, .07, cream); S.box(0, 0, .025, w, h, .05, hex('#1f2733')); S.box(0, 0, .04, .045, h, .04, cream); S.box(0, 0, .04, w, .045, .04, cream); });
  win(side(0, 4.3)); win(side(7, 5.7), .5, .7); win(side(6, 6.5), .5, .7); win(side(2, 4.6)); win(side(4, 5.4));
  S.with(side(6, YD + 1.0), () => { S.box(0, 0, 0, 1.06, 2.0, .07, cream); S.box(0, -.03, .03, .86, 1.86, .06, green); S.box(.3, -.05, .07, .06, .06, .04, hex(PAL.iron)); });
  { const a = T8, dn = V(Math.sin(a), 0, Math.cos(a)), tx = V(Math.cos(a), 0, -Math.sin(a)), b0 = V().copy(dn).multiplyScalar(3.5).setY(YD), t0 = V().copy(dn).multiplyScalar(rBody(5.7) + .16).setY(5.7);
    for (const e of [-.25, .25]) S.beam(V().copy(b0).addScaledVector(tx, e), V().copy(t0).addScaledVector(tx, e), .07, .05, wood());
    for (let i = 1; i < 10; i++) { const c = V().lerpVectors(b0, t0, i / 10.4); S.rod(V().copy(c).addScaledVector(tx, -.27), V().copy(c).addScaledVector(tx, .27), .022, .022, wood(), 5); } }
  // 6 tail: struts, tail pole, braces and the wheel that winds the cap into the wind
  const tw = () => tone('#a48f69', R, .1);
  S.beam(V(-3.7, 8.95, -.55), V(3.7, 8.95, -.55), .22, .24, tw()); S.beam(V(-3.1, 8.9, .9), V(3.1, 8.9, .9), .2, .2, tw()); S.beam(V(0, 9.0, -1.9), V(0, 3.1, -3.92), .26, .26, tw());
  for (const s of [-1, 1]) { S.beam(V(3.6 * s, 8.95, -.55), V(.2 * s, 4.0, -3.62), .16, .16, tw()); S.beam(V(3.0 * s, 8.9, .9), V(.18 * s, 6.6, -2.72), .14, .14, tw()); }
  const wc = V(.34, 3.55, -3.78); S.geo(new THREE.TorusGeometry(.72, .05, 6, 20), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(wc), tw());
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4, d = V(0, Math.cos(a), Math.sin(a)).multiplyScalar(.92); S.rod(V().subVectors(wc, d), V().addVectors(wc, d), .035, .035, tw(), 5); }
  S.rod(V(-.2, 3.55, -3.78), V(.5, 3.55, -3.78), .07, .07, tw(), 6);
  // 7 rotor: shaft, head, 4 sails (stock, a lattice of 14 bars + 3 long laths, a leading board), cloth on two
  const rot = new THREE.Group(); rot.position.set(0, 9.5, 2.5); rot.rotation.x = -7 * Math.PI / 180; const spin = new THREE.Group(); spin.name = 'spin'; rot.add(spin); G.add(rot);
  const W = new Soup(), C = new Soup(), lat = () => tone('#c2aa7e', R, .12), stockC = hex('#333d35'), sailC = hex('#e9dfc4');
  W.rod(V(0, 0, -1.5), V(0, 0, .16), .3, .27, hex(PAL.iron), 10); W.box(0, 0, 0, .6, .6, .62, hex('#2b2e33')); W.box(0, 0, .34, .4, .4, .08, hex(PAL.red));
  for (let i = 0; i < 4; i++) W.with(new THREE.Matrix4().makeRotationZ(i * Math.PI / 2).setPosition(0, 0, i % 2 ? -.15 : .15), () => {
    W.rod(V(0, -.2, 0), V(0, 6.5, 0), .2, .11, stockC, 4, Math.PI / 4); W.beam(V(0, 1.3, .145), V(0, 6.4, .085), .07, .02, cream);
    for (let j = 0; j < 14; j++) { const u = 1.55 + j * .366; W.beam(V(-.44, u, -.03), V(1.8, u, -.03), .05, .045, lat()); }
    for (const [v, w] of [[.62, .05], [1.2, .05], [1.78, .07]]) W.beam(V(v, 1.5, 0), V(v, 6.36, 0), w, .05, lat());
    W.beam(V(-.44, 6.36, 0), V(1.8, 6.36, 0), .06, .055, lat()); W.beam(V(-.44, 1.5, 0), V(1.8, 1.5, 0), .06, .055, lat());
    W.beam(V(-.28, 1.5, -.06), V(-.28, 6.36, -.06), .34, .03, mixc('#e4dabd', '#b39d76', .3), .22);
    if (cloth.includes(i)) {
      const g = new THREE.PlaneGeometry(1, 1, 5, 14), p = g.attributes.position, reef = i ? .55 : .3;
      for (let n = 0; n < p.count; n++) { const q = p.getX(n) + .5, s = p.getY(n) + .5, e = 1.76 - reef * Math.pow(Math.sin(Math.PI * s), .8); p.setXYZ(n, .05 + q * (e - .05), 1.6 + s * 4.72, .06 + .13 * Math.sin(Math.PI * s) * Math.sin(Math.PI * q)); }
      g.computeVertexNormals(); C.M = W.M; C.geo(g, null, v => new THREE.Color(sailC).multiplyScalar(.88 + .12 * clamp(v.x / 1.7))); C.M = null;
    } else W.rod(V(.2, 1.7, .12), V(.17, 6.2, .09), .1, .07, mixc('#e4dabd', '#a89a7a', .35), 6);
  });
  G.add(S.mesh(mats.flat), B.mesh(mats.bricks)); spin.add(W.mesh(mats.flat)); if (C.p.length) spin.add(C.mesh(mats.cloth, true, false));
  return { group: G, parts: S.parts + B.parts + W.parts + C.parts, spin(a) { spin.rotation.z = a; } };
}

// ── farm (local: floor y = 0, long axis X = 7 m, depth Z = 5 m, front with the door = +Z) ─────────────────────────────────
function makeFarm(mats, R) {
  const G = new THREE.Group(), S = new Soup(), B = new Soup(), HX = 3.5, HZ = 2.5, YE = 2.3, YR = 5.6, YH = 3.95, Y0 = -2.1, PAL = PM.PAL;
  const cream = hex('#ece6d6'), glass = hex('#1f2733'), wt = () => tone('#ffffff', R, .05), zIn = y => HZ * (YR - y) / (YR - YE);
  // brick walls: front, back, two gables up to the half hip
  brickPoly(B, [V(-HX, Y0, HZ), V(HX, Y0, HZ), V(HX, YE, HZ), V(-HX, YE, HZ)], wt(), R()); brickPoly(B, [V(HX, Y0, -HZ), V(-HX, Y0, -HZ), V(-HX, YE, -HZ), V(HX, YE, -HZ)], wt(), R());
  for (const s of [1, -1]) brickPoly(B, [V(HX * s, Y0, HZ * s), V(HX * s, Y0, -HZ * s), V(HX * s, YE, -HZ * s), V(HX * s, YH, -zIn(YH) * s), V(HX * s, YH, zIn(YH) * s), V(HX * s, YE, HZ * s)], wt(), R());
  for (const [x, z, sx, zParam] of [[0, HZ + .04, 2 * HX + .16, .08], [0, -HZ - .04, 2 * HX + .16, .08], [HX + .04, 0, .08, 2 * HZ], [-HX - .04, 0, .08, 2 * HZ]]) S.box(x, (Y0 + .22) / 2, z, sx, .22 - Y0, zParam, tone(PAL.stone, R, .06));   // stone plinth
  // thatched roof: 6 layers on each side (the lower edge of each layer sticks out), half hips at the ends, ridge
  const XE = HX + .3, XR = XE - 1.25, ZE = HZ + .5, YEo = YE - .25, YRo = YR + .25, YHo = (YEo + YRo) / 2, N = 6, d = .09, th = hex('#c6a85a'), thD = hex('#8c7038'), edge = () => new THREE.Color(thD).multiplyScalar(.5 + R() * .12);
  const xb = y => y <= YHo ? XE : lerp(XE, XR, (y - YHo) / (YRo - YHo)), zr = y => ZE * (YRo - y) / (YRo - YEo), cl = k => new THREE.Color(thD).lerp(th, .15 + .8 * k).multiplyScalar(.9 + R() * .2);
  const q4 = (a, b, c, e, c0, c1, flip) => flip ? S.quad(b, a, e, c, c0, c1) : S.quad(a, b, c, e, c0, c1);
  for (const s of [1, -1]) {                                    // s = +1 front side (+Z), -1 back
    const n = V(0, ZE, (YRo - YEo) * s).normalize();
    for (let j = 0; j < N; j++) {
      const y0 = lerp(YEo, YRo, j / N), y1 = lerp(YEo, YRo, (j + 1) / N), z0 = zr(y0) * s, z1 = zr(y1) * s, NX = 8;
      for (let i = 0; i < NX; i++) { const u0 = i / NX * 2 - 1, u1 = (i + 1) / NX * 2 - 1; q4(V(u0 * xb(y0), y0, z0).addScaledVector(n, d), V(u1 * xb(y0), y0, z0).addScaledVector(n, d), V(u1 * xb(y1), y1, z1), V(u0 * xb(y1), y1, z1), cl(.1), cl(1), s < 0); }
      const lo = j ? 0 : -.28; q4(V(-xb(y0), y0, z0).addScaledVector(n, lo), V(xb(y0), y0, z0).addScaledVector(n, lo), V(xb(y0), y0, z0).addScaledVector(n, d), V(-xb(y0), y0, z0).addScaledVector(n, d), edge(), edge(), s < 0);
    }
    q4(V(-XE, YEo, HZ * s), V(XE, YEo, HZ * s), V(XE, YEo, ZE * s).addScaledVector(n, -.28), V(-XE, YEo, ZE * s).addScaledVector(n, -.28), hex('#3a3222'), hex('#3a3222'), s < 0);   // soffit of the eaves
    for (const e of [1, -1]) q4(V(XE * e, YEo, ZE * s).addScaledVector(n, -.28), V(XE * e, YHo, zr(YHo) * s).addScaledVector(n, -.28), V(XE * e, YHo, zr(YHo) * s).addScaledVector(n, d), V(XE * e, YEo, ZE * s).addScaledVector(n, d), edge(), edge(), s * e < 0);   // thickness of the thatch at the gable
  }
  for (const e of [1, -1]) {                                    // half hips
    const n = V((YRo - YHo) * e, XE - XR, 0).normalize();
    for (let j = 0; j < 3; j++) {
      const y0 = lerp(YHo, YRo, j / 3), y1 = lerp(YHo, YRo, (j + 1) / 3), x0 = xb(y0) * e, x1 = xb(y1) * e, z0 = zr(y0), z1 = zr(y1);
      q4(V(x0, y0, z0).addScaledVector(n, d), V(x0, y0, -z0).addScaledVector(n, d), V(x1, y1, -z1), V(x1, y1, z1), cl(.1), cl(1), e < 0);
      const lo = j ? 0 : -.28; q4(V(x0, y0, z0).addScaledVector(n, lo), V(x0, y0, -z0).addScaledVector(n, lo), V(x0, y0, -z0).addScaledVector(n, d), V(x0, y0, z0).addScaledVector(n, d), edge(), edge(), e < 0);
    }
  }
  S.rod(V(-XR - .12, YRo + .02, 0), V(XR + .12, YRo + .02, 0), .27, .27, mixc(PAL.thatchDark, '#6f6a3c', .4), 9);
  for (let i = 0; i < 7; i++) { const x = lerp(-XR + .2, XR - .2, i / 6); for (const s of [1, -1]) S.rod(V(x, YRo - .28, .34 * s), V(x + .05, YRo + .42, -.1 * s), .028, .022, hex('#5a4a30'), 5); }   // crossed pegs on the ridge
  // chimney (the smoke is added by the caller)
  const cx = -1.55, cw = .33, cy0 = 4.4, cy1 = 6.95, cp = [V(cx - cw, 0, cw), V(cx + cw, 0, cw), V(cx + cw, 0, -cw), V(cx - cw, 0, -cw)];
  for (let i = 0; i < 4; i++) { const a = cp[i], b = cp[(i + 1) % 4]; brickPoly(B, [V(a.x, cy0, a.z), V(b.x, cy0, b.z), V(b.x, cy1, b.z), V(a.x, cy1, a.z)], wt(), R()); }
  S.box(cx, cy1 + .06, 0, cw * 2 + .16, .12, cw * 2 + .16, tone(PAL.stone, R, .05)); S.box(cx, cy1 + .13, 0, cw * 1.3, .03, cw * 1.3, hex('#17130f'));
  // windows (white frame, glazing bars, green shutters), door
  const at = (x, y, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), gr = () => tone('#3c5a3b', R, .1);
  const win = (M, w, h, sh = true) => S.with(M, () => {
    S.box(0, 0, 0, w + .18, h + .18, .08, cream); S.box(0, 0, .03, w, h, .05, glass); S.box(0, 0, .05, .05, h, .04, cream); for (const y of [-h / 6, h / 6]) S.box(0, y, .05, w, .04, .04, cream);
    S.box(0, -h / 2 - .13, .05, w + .3, .08, .16, hex(PAL.stoneLight));
    if (sh) for (const s of [-1, 1]) { S.box(s * (w * .75 + .13), 0, .02, w * .5, h + .12, .06, gr()); for (const y of [-h * .28, h * .28]) S.box(s * (w * .75 + .13), y, .055, w * .5 - .08, .05, .02, hex('#2a4230')); }
  });
  win(at(-2.1, 1.38, HZ, 0), .8, 1.0); win(at(2.3, 1.38, HZ, 0), .8, 1.0); win(at(HX, 1.38, 0, Math.PI / 2), .8, 1.0); win(at(HX, 3.2, 0, Math.PI / 2), .46, .56, false);
  win(at(-HX, 1.38, .4, -Math.PI / 2), .8, 1.0); win(at(-HX, 3.2, 0, -Math.PI / 2), .46, .56, false); win(at(-1.6, 1.38, -HZ, Math.PI), .8, 1.0); win(at(1.8, 1.38, -HZ, Math.PI), .8, 1.0);
  S.with(at(.35, 0, HZ, 0), () => { S.box(0, 1.02, 0, 1.12, 2.08, .08, cream); for (let i = 0; i < 4; i++) S.box(-.33 + i * .22, .98, .035, .2, 1.9, .06, gr()); S.box(0, 1.5, .07, .8, .05, .02, hex('#2a4230')); S.box(0, .45, .07, .8, .05, .02, hex('#2a4230')); S.box(.3, 1.0, .08, .05, .12, .04, hex(PAL.iron)); S.box(0, -.06, .25, 1.5, .14, .5, tone(PAL.stone, R, .05)); });
  const wdc = () => tone('#8c6b3d', R, .14);
  S.rod(V(-3.0, 0, HZ + .55), V(-2.95, 1.9, HZ + .1), .024, .02, wdc(), 6); S.beam(V(-3.27, 1.9, HZ + .1), V(-2.63, 1.9, HZ + .1), .045, .045, wdc()); for (let i = 0; i < 7; i++) S.rod(V(-3.22 + i * .09, 1.9, HZ + .1), V(-3.22 + i * .09, 1.83, HZ + .2), .01, .008, wdc(), 4);   // rake leaning on the wall
  { const st = Array.from({ length: 12 }, () => tone('#8c6b3d', R, .16)), ir = hex(PAL.iron), M = new THREE.Matrix4().makeTranslation(1.55, 0, HZ + .5), pr = [[0, 0], [.27, 0], [.33, .22], [.35, .45], [.33, .68], [.27, .9], [.2, .9], [.2, .82], [0, .82]];
    S.lathe(pr, 12, M, (j, e, f) => st[Math.min(11, Math.floor(f / (Math.PI * 2) * 12 + 1e-4))]); for (const [y, r] of [[.2, .335], [.7, .335]]) S.lathe([[r, y - .03], [r + .012, y - .03], [r + .012, y + .03], [r, y + .03]], 12, M, () => ir); }   // barrel
  S.with(new THREE.Matrix4().makeRotationY(.7).setPosition(-.9, 0, HZ + 2.3), () => {                                    // wheelbarrow
    S.geo(new THREE.TorusGeometry(.24, .05, 6, 14), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(0, .29, .85), wdc()); S.rod(V(-.12, .29, .85), V(.12, .29, .85), .03, .03, wdc(), 5);
    for (const e of [-1, 1]) { S.rod(V(.1 * e, .29, .85), V(.34 * e, .62, -.95), .03, .026, wdc(), 6); S.rod(V(.3 * e, .5, -.35), V(.3 * e, 0, -.4), .028, .028, wdc(), 5); }
    S.box(0, .55, .1, .62, .05, .95, wdc()); for (const e of [-1, 1]) S.box(.33 * e, .7, .1, .04, .3, .95, wdc()); S.box(0, .7, .58, .66, .3, .04, wdc()); });
  G.add(S.mesh(mats.flat), B.mesh(mats.bricks)); return { group: G, chimney: V(cx, cy1 + .15, 0), parts: S.parts + B.parts };
}

// ── haystack: a beehive shape in layers, a pole ─────────────────────────────────────────────────────────────────────────
function haySoup(S, pos, R, k = 1) {
  const H = 2.75 * k, RB = 1.55 * k, NL = 8, hr = y => RB * Math.pow(Math.max(0, 1 - Math.pow(y, 2.3)), .55), prof = [[0, -.3], [hr(0) + .1, -.3]], lay = [];
  for (let i = 0; i < NL; i++) prof.push([hr(i / NL) + .045, i / NL * H], [hr((i + 1) / NL), (i + 1) / NL * H]);
  for (let i = 0; i < prof.length; i++) lay.push(.9 + R() * .2);
  const a = hex('#ccae58'), b = hex('#94793a'), ph = R() * 9;
  S.lathe(prof, 22, new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z), (j, e, f) => j > 1 && j % 2 === 1 ? new THREE.Color(b).multiplyScalar(.55) : new THREE.Color(b).lerp(a, .2 + .8 * e).multiplyScalar(lay[j] * (.92 + .16 * fbm(f * 6 + ph + j * 2.1, j * 1.3, 2))));
  S.rod(V(pos.x, pos.y + H - .5, pos.z), V(pos.x + .1 * k, pos.y + H + .8, pos.z + .06), .05, .035, hex('#6b5330'), 6);
}

// ── fence: posts and rails along points [x, z]; slightly crooked, every piece its own tone; null in the list = a gap ───────
function fenceSoup(S, ground, R, pts, { h = 1.05, r = .075, rails = [.42, .84], rr = .042, sink = .35 } = {}) {
  const wd = () => tone(R() < .5 ? '#8c6b3d' : '#987842', R, .15); let prev = null;
  for (const pt of pts) {
    if (!pt) { prev = null; continue; }
    const [x, z] = pt, y = ground(x, z), lean = V((R() - .5) * .09, 1, (R() - .5) * .09).normalize(), hh = h * (.94 + R() * .12), top = V(x, y, z).addScaledVector(lean, hh), r0 = r * (1 + R() * .2);
    S.rod(V(x, y - sink, z), top, r0, r0 * .88, wd(), 7); S.rod(top, V().copy(top).addScaledVector(lean, .06), r0 * .88, r0 * .45, wd(), 7);
    const cur = rails.map(k => V(x, y, z).addScaledVector(lean, k * hh / h + (R() - .5) * .05));
    if (prev) cur.forEach((c, i) => { const dir = V().subVectors(c, prev[i]).normalize(), off = V(-dir.z, 0, dir.x).multiplyScalar(r0 * .8); S.rod(V().copy(prev[i]).addScaledVector(dir, -.16).add(off), V().copy(c).addScaledVector(dir, .16).add(off), rr * (1 + R() * .15), rr * (.85 + R() * .15), wd(), 6); });
    prev = cur;
  }
}

// ── pollard willow: a knobbly trunk with a head, a bunch of upright wands with leaves (one geometry = one variant, instanced) ──
function willowSoup(R) {
  const S = new Soup(), Ht = 2.0 + R() * .5, lx = (R() - .5) * .55, lz = (R() - .5) * .55, ph = R() * 10, NS = 11, KS = [-.2, 0, .14, .3, .46, .62, .76, .88, 1, 1.06, 1.1];
  const ctr = k => V(lx * k * k, Ht * k, lz * k * k), rad = (k, f) => (lerp(.36, .25, clamp(k * 1.6)) + .21 * Math.pow(clamp((k - .58) / .42), 1.4)) * (k > 1.03 ? (k > 1.08 ? .42 : .8) : 1) * (1 + .5 * (fbm(f * 1.5 + ph, k * 3 + ph, 2) - .5) * (.35 + .65 * clamp(k)));
  const pos = [], idx = [];
  KS.forEach(k => { const c = ctr(k); for (let s = 0; s < NS; s++) { const f = s / NS * Math.PI * 2, r = rad(k, f); pos.push(c.x + Math.sin(f) * r, c.y, c.z + Math.cos(f) * r); } });
  for (let i = 0; i < KS.length - 1; i++) for (let s = 0; s < NS; s++) { const a = i * NS + s, b = i * NS + (s + 1) % NS, c = a + NS, d = b + NS; idx.push(a, b, d, a, d, c); }
  const top = ctr(1.13); pos.push(top.x, top.y, top.z); for (let s = 0; s < NS; s++) idx.push((KS.length - 1) * NS + s, (KS.length - 1) * NS + (s + 1) % NS, pos.length / 3 - 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const b0 = hex('#4b3f31'), b1 = hex('#8a7659'); S.geo(g, null, v => new THREE.Color(b0).lerp(b1, clamp(fbm(Math.atan2(v.x, v.z) * 5.5 + ph, v.y * 1.1, 3) * 1.7 - .35)).multiplyScalar(v.y > Ht ? .8 : 1));
  // wands: three-sided tapering tubes with alternating narrow leaves; soft normals (from the centre of the crown), so the crown shades as one volume
  const hc = ctr(1).setY(Ht + .9), s0 = hex('#6a6233'), s1 = hex('#a3b84e'), l0 = hex('#6f9238'), l1 = hex('#a9c655'), NSH = 74 + (R() * 16 | 0), sph = (p, o) => o.subVectors(p, hc).multiply(_b.set(1, .55, 1)).normalize().addScaledVector(UP, .75).normalize();
  for (let i = 0; i < NSH; i++) {
    const fa = R() * Math.PI * 2, th = .74 * Math.pow(R(), .7), out = V(Math.sin(fa), 0, Math.cos(fa)), dir = V().copy(out).multiplyScalar(Math.sin(th)).addScaledVector(UP, Math.cos(th)), Ls = 1.5 + R() * 1.2, rr = rad(1, fa) * (.25 + .7 * Math.sin(th) / .68);
    const base = ctr(1).addScaledVector(out, rr).setY(Ht + .02 + .1 * Math.cos(th)), e1 = V().crossVectors(dir, UP).normalize(), e2 = V().crossVectors(dir, e1).normalize(), bend = .1 + R() * .16;
    const at = u => V().copy(base).addScaledVector(dir, Ls * u).addScaledVector(out, Ls * bend * u * u).addScaledVector(UP, -Ls * .07 * u * u), NQ = 5, ring = [];
    for (let q = 0; q <= NQ; q++) { const u = q / NQ, c = at(u), r = lerp(.03, .006, u), col = new THREE.Color(s0).lerp(s1, u), x = Math.pow(u, 1.5) * Ls * .45, sn = sph(c, V()); ring.push([0, 1, 2].map(a => { const rd = V().addScaledVector(e1, Math.cos(a * 2.094)).addScaledVector(e2, Math.sin(a * 2.094)); return { p: V().copy(c).addScaledVector(rd, r), n: rd.multiplyScalar(.6).add(sn).normalize(), col, x }; })); }
    for (let q = 0; q < NQ; q++) for (let a = 0; a < 3; a++) { const A = ring[q][a], Bv = ring[q][(a + 1) % 3], Cv = ring[q + 1][(a + 1) % 3], D = ring[q + 1][a]; for (const t of [A, Bv, Cv, A, Cv, D]) S.raw(t.p, t.n, t.col, t.x); }
    const NLf = 12; for (let k = 0; k < NLf; k++) {
      const u = .22 + .78 * (k + R() * .6) / NLf, c = at(u), tg = V().subVectors(at(Math.min(1, u + .05)), at(u - .05)).normalize(), sd = V().addScaledVector(e1, Math.cos(k * 2.4 + i)).addScaledVector(e2, Math.sin(k * 2.4 + i)), ld = V().copy(tg).multiplyScalar(.8).addScaledVector(sd, .62).normalize();
      const ll = .22 + R() * .14, wv = V().crossVectors(ld, sd).normalize().multiplyScalar(.04 + R() * .015), tip = V().copy(c).addScaledVector(ld, ll), mid = V().copy(c).addScaledVector(ld, ll * .45), n = sph(mid, V()), x = Math.pow(u, 1.5) * Ls * .45 + .04;
      const ca = new THREE.Color(l0).lerp(l1, clamp(u * .7 + R() * .4)), cb = new THREE.Color(ca).multiplyScalar(1.12), pa = V().copy(mid).add(wv), pb = V().copy(mid).sub(wv);
      for (const t of [[c, ca], [pa, ca], [tip, cb], [c, ca], [tip, cb], [pb, ca], [c, ca], [tip, cb], [pa, ca], [c, ca], [pb, ca], [tip, cb]]) S.raw(t[0], n, t[1], x);
    }
  }
  S.parts += NSH * 11; return S;
}

// ── tree: a short trunk + a crown of overlapping wavy lumps (soft normals from the crown centre), dark green with a lighter top; tall = poplar ──
function treeSoup(R, tall, det) {
  const S = new Soup(), H = tall ? 10 + R() * 3 : 4.6 + R() * 2.4, th = tall ? 1.3 : H * (.3 + R() * .1), RW = tall ? 1.25 + R() * .3 : (H - th) * (.5 + R() * .12), cc = V(0, tall ? (th + H) / 2 : th + (H - th) * .52, 0);
  S.rod(V(0, -.4, 0), V((R() - .5) * .3, cc.y, (R() - .5) * .3), tall ? .2 : .3, tall ? .1 : .16, tone('#5a4935', R, .1), 7);
  const d0 = hex('#1d4424'), d1 = hex('#3a7532'), d2 = hex('#86b24a'), n = tall ? 7 : 6 + (R() * 4 | 0), ph = R() * 30, tmp = V();
  for (let i = 0; i < n; i++) {
    let c, r, sy;
    if (tall) { const k = i / (n - 1); c = V((R() - .5) * .5, lerp(th + .6, H - .6, k), (R() - .5) * .5); r = RW * Math.pow(Math.sin(Math.PI * (.08 + .86 * k)), .6) * (.85 + R() * .3); sy = 1.7; }
    else { const a = R() * 6.283, e = i ? .75 * Math.sqrt(R()) : 0, up = (R() - .35) * .9; c = V(Math.cos(a) * RW * e, cc.y + up * (H - th) * .32, Math.sin(a) * RW * e * .9); r = RW * (i ? .5 + R() * .28 : .78); sy = .82 + R() * .15; }
    const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, nn = g.attributes.normal, sd = ph + i * 7.3;
    for (let v = 0; v < p.count; v++) {
      tmp.fromBufferAttribute(p, v).normalize(); const k = 1 + .5 * (fbm(tmp.x * 1.9 + sd, tmp.y * 1.9 + tmp.z * 1.9 + sd * .7, 3) - .5);
      const q = V(c.x + tmp.x * r * k, c.y + tmp.y * r * k * sy, c.z + tmp.z * r * k); p.setXYZ(v, q.x, q.y, q.z);
      const cn = q.sub(cc).multiply(_b.set(1, tall ? .35 : 1, 1)).normalize().multiplyScalar(.6).addScaledVector(tmp, .4).normalize(); nn.setXYZ(v, cn.x, cn.y, cn.z);
    }
    S.geo(g, null, (v, nv) => { const hk = clamp((v.y - (cc.y - (tall ? (H - th) / 2 : RW))) / (tall ? H - th : 2 * RW)), lit = clamp(.5 + .5 * nv.y) * (.35 + .65 * hk), m = fbm(v.x * .9 + ph, v.z * .9 + v.y * .7, 2); return new THREE.Color(d0).lerp(d1, clamp(lit * 1.5 + (m - .5) * .5)).lerp(d2, clamp((lit - .62) * 2.2 + (m - .5) * .6)); }, v => .1 * clamp((v.y - th) / (H - th)));
  }
  return S;
}

// ── town on the horizon: a church with a tall spire, a cluster of gabled houses, a stretch of wall with towers (only its silhouette survives the haze); front = -X ──
function townSoup(R) {
  const S = new Soup(), PAL = PM.PAL, st = () => tone(PAL.stone, R, .08), roofs = ['#9a4f39', '#8a4433', '#5d6878', '#a5593c'], walls = ['#a05a42', '#d8cfb8', PAL.stone, '#b9a98a'], slate = hex('#56606f'), red = hex('#a8503a'), dark = hex('#20242c');
  const house = (x, z, w, l, h, rh, ry, wall, roof) => S.with(new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z), () => {
    S.box(0, h / 2 - .5, 0, w, h + 1, l, wall); const a = V(-w / 2 - .25, h, l / 2 + .25), b = V(w / 2 + .25, h, l / 2 + .25), c = V(w / 2 + .25, h, -l / 2 - .25), d = V(-w / 2 - .25, h, -l / 2 - .25), r0 = V(0, h + rh, l / 2 + .25), r1 = V(0, h + rh, -l / 2 - .25);
    S.quad(b, c, r1, r0, roof); S.quad(d, a, r0, r1, roof); S.tri(a, b, r0, wall); S.tri(c, d, r1, wall); });
  house(0, 0, 10, 26, 10, 7, 0, st(), slate); house(0, 5, 9, 22, 9.5, 6, Math.PI / 2, st(), slate);                       // nave and transept
  S.box(0, 15, -17, 7.5, 32, 7.5, st()); S.geo(new THREE.ConeGeometry(5.6, 21, 4, 1), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(0, 41.5, -17), slate);   // tower and spire
  for (const e of [-1, 1]) for (const g of [-1, 1]) { S.geo(new THREE.ConeGeometry(.9, 4.5, 4, 1), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(3.2 * e, 33.2, -17 + 3.2 * g), slate); S.box(3.78 * e, 26, -17, .1, 4.2, 1.7, dark); S.box(0, 26, -17 + 3.78 * g, 1.7, 4.2, .1, dark); }
  for (let i = 0; i < 18; i++) { const a = R() * 6.283, r = .35 + .65 * Math.sqrt(R()), x = Math.cos(a) * 36 * r, z = Math.sin(a) * 24 * r - 2; if (Math.abs(x) < 11 && z > -26 && z < 18) continue; house(x, z, 6 + R() * 2.5, 8 + R() * 5, 5 + R() * 3.5, 4 + R() * 2.5, (R() < .5 ? 0 : Math.PI / 2) + (R() - .5) * .3, tone(walls[R() * 4 | 0], R, .08), tone(roofs[R() * 4 | 0], R, .1)); }
  S.box(-46, 3, -5, 2, 8, 72, st()); for (let z = -40; z <= 30; z += 2.6) S.box(-46.5, 7.5, z, 1, 1.1, 1.3, st());                 // town wall with battlements
  S.box(-46, 6, -8, 8, 14, 8, st()); S.geo(new THREE.ConeGeometry(6.4, 6, 4, 1), new THREE.Matrix4().makeRotationY(Math.PI / 4).setPosition(-46, 16, -8), red); S.box(-50.05, 2.2, -8, .1, 5.4, 3.6, dark);   // gate tower
  S.geo(new THREE.CylinderGeometry(4.6, 4.8, 13, 14), new THREE.Matrix4().makeTranslation(-46, 5.5, 31), st()); S.geo(new THREE.ConeGeometry(5.4, 8, 14, 1), new THREE.Matrix4().makeTranslation(-46, 16, 31), red);   // round tower with a cone roof
  return S;
}

// chimney smoke: thin transparent puffs, position and strength are functions of t (the wind blows toward world +X and a little toward -Z)
function makeSmoke(ctx, parent, ch, ry = 0) {
  const smokeTex = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const wx = .97 * Math.cos(ry) + .25 * Math.sin(ry), wz = .97 * Math.sin(ry) - .25 * Math.cos(ry);   // the world wind (.97, -.25) in the frame of the parent
  const puffs = Array.from({ length: 14 }, () => { const sp = new THREE.Sprite(ctx.keepAlpha(new THREE.SpriteMaterial({ map: smokeTex, color: '#dde4ee', depthWrite: false, opacity: 0 }))); parent.add(sp); return sp; });
  return t => puffs.forEach((sp, i) => { const a = (((t * .16 + i / 14) % 1) + 1) % 1, k = .3 + a * 1.5, dr = a * a * 4.5; sp.position.set(ch.x + wx * dr + Math.sin(i * 2.4 + a * 6) * .1, ch.y + a * 4.4, ch.z + wz * dr + Math.cos(i * 1.7 + a * 5) * .1); sp.scale.set(k, k * 1.2, 1); sp.material.opacity = .42 * Math.sin(Math.PI * Math.pow(a, .55)) * (1 - a * .6); });
}

// ── reusable builders ─────────────────────────────────────────────────────────────────────────────────────────────────
const place = (ctx, g, o) => { g.position.set(...(o.at || [0, 0, 0])); g.rotation.y = o.ry || 0; if (o.scale) g.scale.setScalar(o.scale); (o.parent || ctx.scene).add(g); return g; };
export function mill(ctx, o = {}) {
  const m = makeMill(materials(ctx), rng(o.seed ?? 11), { cloth: o.cloth || [0, 2] }), spin = o.spin ?? .5, ph = o.phase ?? .35; place(ctx, m.group, o); m.group.name = 'mill';
  return { group: m.group, parts: m.parts, update(t) { m.spin(ph + spin * t); } };
}
export function farm(ctx, o = {}) {
  const f = makeFarm(materials(ctx), rng(o.seed ?? 21)); place(ctx, f.group, o); f.group.name = 'farm';
  const up = o.smoke === false ? null : makeSmoke(ctx, f.group, f.chimney, -(o.ry || 0));
  return { group: f.group, parts: f.parts, update(t) { up?.(t); } };
}
export function haystack(ctx, o = {}) { const S = new Soup(); haySoup(S, V(0, 0, 0), rng(o.seed ?? 5), o.scale ?? 1); const g = new THREE.Group(); g.add(S.mesh(materials(ctx).flat)); place(ctx, g, { ...o, scale: 0 }); g.name = 'haystack'; return { group: g }; }
export function fence(ctx, pts, o = {}) { const S = new Soup(); fenceSoup(S, o.ground || (() => 0), rng(o.seed ?? 9), pts, o); const g = new THREE.Group(); g.add(S.mesh(materials(ctx).flat)); (o.parent || ctx.scene).add(g); g.name = 'fence'; return { group: g }; }
export function willow(ctx, o = {}) { const g = new THREE.Group(); g.add(willowSoup(rng(o.seed ?? 900)).mesh(materials(ctx).sway)); place(ctx, g, o); g.name = 'willow'; return { group: g }; }
export function tree(ctx, o = {}) { const g = new THREE.Group(); g.add(treeSoup(rng(o.seed ?? 31), !!o.tall, o.detail ?? 2).mesh(materials(ctx).sway)); place(ctx, g, o); g.name = o.tall ? 'poplar' : 'tree'; return { group: g }; }
export function townSilhouette(ctx, o = {}) { const g = new THREE.Group(); g.add(townSoup(rng(o.seed ?? 51)).mesh(materials(ctx).flat, false, false)); place(ctx, g, o); g.name = 'town'; return { group: g }; }

// ── BUILD: the polder dressing at the anchors of polder_map.js ───────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  const P = PM.P, mats = materials(ctx), root = new THREE.Group(), ups = [], info = {}; root.name = 'polderBuildings'; root.position.set(...(o.origin || [0, 0, 0])); ctx.scene.add(root);
  const yaw = (x, z) => Math.atan2(x, z), CAMC = o.face || [-3, 7.6], M = PM.MOUND, onMound = (x, z, pad = 0) => Math.hypot((x - M.x) / (M.rx + pad), (z - M.z) / (M.rz + pad)) < 1;   // rotation about Y so that local +Z points toward (x, z)
  // big mill on the mound: the sails face o.face (default the camera of view C)
  const mill = makeMill(mats, rng(11)); mill.group.position.copy(P.mill); mill.group.rotation.y = yaw(CAMC[0] - P.mill.x, CAMC[1] - P.mill.z); root.add(mill.group); ups.push(t => mill.spin(.35 + .5 * t)); info.millParts = mill.parts;
  // farm: the front on the top of the mound (ground almost level), the back wall stands on the slope toward the water
  const farmB = makeFarm(mats, rng(21)), fy = yaw(-.96, -.26), fz = V(-.96, 0, -.26).normalize(), fx = V(-fz.z, 0, fz.x); let fh = -9;
  for (const k of [-3.5, 0, 3.5]) fh = Math.max(fh, PM.height(P.farm.x + fz.x * 2.5 + fx.x * k, P.farm.z + fz.z * 2.5 + fx.z * k));
  farmB.group.position.set(P.farm.x, fh + .06, P.farm.z); farmB.group.rotation.y = fy; root.add(farmB.group);
  // haystacks, fences (dike, yard)
  const S = new Soup(), R = rng(1672);
  P.hay.forEach((h, i) => haySoup(S, h, R, i ? .9 : 1));
  const dike = []; for (let x = -60; x <= 44.01; x += 2.1) { const gap = Math.abs(x) < 2.8; if (gap) { if (dike[dike.length - 1]) dike.push(null); } else dike.push([x + (R() - .5) * .2, -3.55 + (R() - .5) * .08]); }
  fenceSoup(S, PM.height, R, dike);
  const yard = []; for (let a = 100; a <= 196; a += 8) { if (a > 164 && a < 178) { yard.push(null); continue; } const f = a * Math.PI / 180; yard.push([M.x + Math.cos(f) * M.rx * .84, M.z + Math.sin(f) * M.rz * .84]); }
  fenceSoup(S, PM.height, R, yard, { h: .95 });
  { const fg = P.fieldGate, gy = PM.height(fg.x, fg.z), wdg = () => tone('#8c6b3d', R, .14);                              // field gate (stands in the water) and posts along the ditch
    for (const e of [-1.5, 1.5]) { S.rod(V(fg.x + e, gy - .4, fg.z), V(fg.x + e * 1.01, gy + 1.6, fg.z), .12, .105, wdg(), 8); S.rod(V(fg.x + e * 1.01, gy + 1.6, fg.z), V(fg.x + e * 1.01, gy + 1.68, fg.z), .105, .05, wdg(), 8); }
    for (let i = 0; i < 5; i++) S.beam(V(fg.x - 1.36, gy + .42 + i * .26, fg.z + .08), V(fg.x + 1.36, gy + .44 + i * .26, fg.z + .08), .1, .035, wdg());
    for (const e of [-1.3, 0, 1.3]) S.beam(V(fg.x + e, gy + .36, fg.z + .12), V(fg.x + e, gy + 1.56, fg.z + .12), .09, .035, wdg()); S.beam(V(fg.x - 1.3, gy + .42, fg.z + .125), V(fg.x + 1.3, gy + 1.5, fg.z + .125), .08, .03, wdg());
    const dp = []; for (let x = -16; x <= 40; x += 2.9) dp.push(Math.abs(x - fg.x) < 2.2 ? null : [x + (R() - .5) * .3, fg.z + (R() - .5) * .1]); fenceSoup(S, PM.height, R, dp, { h: 1.3, r: .06, rails: [.75, 1.12], rr: .016, sink: .5 }); }
  root.add(S.mesh(mats.flat));
  // smoke from the farm chimney (the wind blows away from the front of the mill)
  farmB.group.updateMatrix(); const ch = farmB.chimney.clone().applyMatrix4(farmB.group.matrix);
  ups.push(makeSmoke(ctx, root, ch));
  // pollard willows: 4 variants, instanced on the anchors (those at the ditch stand in the water)
  const wl = [...P.willowsFarBank, ...P.willowsDike, ...P.willowsDitch], WV = 4, wR = rng(404), _o = new THREE.Object3D();
  for (let v = 0; v < WV; v++) {
    const mine = wl.filter((_, i) => i % WV === v), im = new THREE.InstancedMesh(willowSoup(rng(900 + v * 17)).mesh(mats.sway).geometry, mats.sway, mine.length);
    mine.forEach(([x, z], i) => { const k = .92 + wR() * .26; _o.position.set(x, PM.height(x, z) - .04, z); _o.rotation.set(0, wR() * 6.283, 0); _o.scale.set(k, k * (.95 + wR() * .15), k); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); });
    im.castShadow = im.receiveShadow = true; root.add(im);
  }
  // distant mills: two beyond the canal (view A, sails facing +Z) and small ones on the horizon; one geometry, each with its own phase
  const tpl = makeMill(mats, rng(12));
  const far = [[P.millFar.x, P.millFar.z, .95, yaw(.06, 1)], [P.millFar2.x, P.millFar2.z, .88, yaw(.16, 1)], ...P.farMills.map(([x, z], i) => [x, z, .72 + (i % 3) * .07, z < -20 ? yaw(-x * .35, 60 - z) : yaw(-.97, .2 + (i % 2) * .2)])];
  const azC = (x, z) => Math.atan2(z - CAMC[1], x - CAMC[0]), hid = (x, z) => x > P.mill.x + 5 && Math.abs(azC(x, z) - azC(P.mill.x, P.mill.z)) < .035; info.skippedFarMills = far.filter(([x, z]) => hid(x, z)).map(([x, z]) => [x, z]);   // skip mills hidden behind the big one in view C
  far.filter(([x, z]) => !hid(x, z)).forEach(([x, z, k, ry], i) => { const g = i ? tpl.group.clone() : tpl.group, sp = g.getObjectByName('spin'); g.position.set(x, PM.height(x, z), z); g.rotation.y = ry; g.scale.setScalar(k); root.add(g); const p0 = i * 1.37; ups.push(t => { sp.rotation.z = p0 + .5 * t; }); });
  // trees: lumpy dark green crowns in groups (far bank of the canal, dry land beyond the cross road), poplar rows, the horizon
  const tR = rng(2024), keep = [[P.millFar.x, P.millFar.z], [P.millFar2.x, P.millFar2.z], ...P.farMills, P.town, P.townFarBank], spots = [];
  const clearA = (x, z) => [P.millFar, P.millFar2].every(T => { const k = (5 - z) / (5 - T.z); return k > 1.02 || Math.abs(x - (.4 + (T.x - .4) * k)) > 5 + 3 * k; });   // do not hide the mills in view A
  const ok = (x, z) => keep.every(([kx, kz]) => Math.hypot(x - kx, z - kz) > 11) && clearA(x, z) && !onMound(x, z, 7) && !(x > 88 && x < 166 && z > 9 && z < 40);   // a free strip along the dry road for cameras
  const clump = (cx, cz, n, rad) => { for (let i = 0; i < n; i++) { const a = tR() * 6.283, r = Math.sqrt(tR()) * rad, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * .7; if (ok(x, z)) spots.push([x, z, .8 + tR() * .5, false]); } };
  for (let i = 0; i < 46; i++) clump(-110 + tR() * 450, -30 - tR() * tR() * 70, 2 + (tR() * 4 | 0), 5);
  for (let i = 0; i < 44; i++) { const x = 72 + tR() * 270, z = 4 + tR() * 150; if (Math.abs(z - 14) > 8) clump(x, z, 2 + (tR() * 4 | 0), 5.5); }
  for (let x = -70; x <= 52; x += 5.2) if (ok(x, -112)) spots.push([x + tR(), -112 + tR() * 2, .9 + tR() * .25, true]);
  for (let z = 26; z <= 96; z += 5.2) spots.push([118 + tR(), z, .9 + tR() * .25, true]);
  for (let i = 0; i < 70; i++) { const c = i < 40, x = c ? 500 + tR() * 160 : -260 + tR() * 520, z = c ? -170 + tR() * 440 : -390 - tR() * 80; spots.push([x, z, 1.5 + tR() * .8, tR() < .2]); }
  const TG = [0, 1, 2].map(i => [treeSoup(rng(31 + i), false, 2), treeSoup(rng(31 + i), false, 1)]), TT = [treeSoup(rng(41), true, 2), treeSoup(rng(41), true, 1)], buckets = new Map();
  spots.forEach(([x, z, k, tall], i) => { const lo = Math.min(Math.hypot(x - .4, z - 5), Math.hypot(x + 5, z - 8)) < 190 ? 0 : 1, v = tall ? 3 : i % 3, key = v * 2 + lo; if (!buckets.has(key)) buckets.set(key, { S: (tall ? TT : TG[v])[lo], list: [], lo }); buckets.get(key).list.push([x, z, k]); });
  for (const b of buckets.values()) { const im = new THREE.InstancedMesh(b.S.mesh(mats.sway).geometry, mats.sway, b.list.length); b.list.forEach(([x, z, k], i) => { _o.position.set(x, PM.height(x, z) - .05, z); _o.rotation.set(0, tR() * 6.283, 0); _o.scale.set(k, k * (.92 + tR() * .16), k); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix); }); im.castShadow = !b.lo; im.receiveShadow = true; root.add(im); }
  info.trees = spots.length;
  // towns on the horizon: view C (facing -X) and a smaller one beyond the canal for view A (facing +Z); the capital on the western horizon (facing +X)
  const town = townSoup(rng(51)).mesh(mats.flat, false, false), town2 = town.clone();
  town.position.set(P.town[0], PM.height(P.town[0], P.town[1]), P.town[1]); town2.position.set(P.townFarBank[0], PM.height(P.townFarBank[0], P.townFarBank[1]), P.townFarBank[1]); town2.rotation.y = Math.PI / 2; town2.scale.setScalar(.85); town.scale.set(1, 1, -1); root.add(town, town2);
  for (const [dz, k, kz] of [[0, 1.75, 1], [-120, 1.4, -1], [118, 1.5, 1], [-235, 1.2, 1], [228, 1.25, -1]]) { const c = town.clone(); c.position.set(P.capital[0], PM.height(P.capital[0], P.capital[1] + dz) - .5, P.capital[1] + dz); c.rotation.y = Math.PI; c.scale.set(k, k * 1.3, k * kz); root.add(c); }
  return { group: root, info, update(t) { for (const f of ups) f(t); } };
}
