// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/factory_yard.js: a factory yard by a board fence in spring 1941. East of the fence (x > 0) a mud yard with tank ruts, puddles, clods, straw and pebbles in front of a red-brick
// tractor factory with a five-gable sawtooth roof, an arched gate and a tall chimney (smoke); west of it (x < 0) the neighbour's cobbled yard and lawn with a white plastered hall
// (tall arched windows, metal saddle roof, open gate, dark interior with a crane runway). A rough board fence with a low gate and a flat-topped post (for a teapot) runs along x = 0;
// birches and shrubs around the yards, a forest ring with gaps, wooded hills and pale far hills on the horizon (to 1.3 km). All procedural and seeded (about 0.76 M triangles, 60 draw calls).
//   build(ctx) → { group, set({ t }), anchors, gate, stats }   (the group is added to ctx.scene)
//     set({ t })  chimney smoke and wind in the crowns (a pure function of t; until set() is called the smoke runs on the scene clock)
//     anchors     chimneyTop, gateCenter, gateTop, teaTop (top of the flat post, a teapot stands here), hallGate, factoryGate ([x, y, z] world)
//                 stands: { tiger, t34: [3], tractor, kv2 } = [x, 0, z, yaw] where the machines of the yard stood (yaw turns the front, local +Z, about Y), tripod, hero = [x, 0, z]
//     gate        Group of the low gate leaf, hinge at the post TEA (rotation.y > 0 swings it open toward the east yard)
//   YARD (exported layout, metres): FENCE (x = 0 from z0 = 2.2 south to z1 = -34 north, 1.4 m high), GATE (low gate 0.95 m from z 2.2 to 4.5), TEA (flat post at the south end of the
//     high fence), MEET (z where two people meet across the low gate), TIGER (west yard stand, front turned toward the fence), CLOTH (strip of canvas between that stand and the fence,
//     kept free of grass and mud), BENCH (small bench spot by the fence), HALL (x0, x1, z0, z1, h, gate [x from, x to, height]), FACTORY (x0, x1, z0, z1, h), CHIMNEY (x, z, h),
//     T34 (three stands in a column into depth), TRACTOR, KV2, TRIPOD, HERO0 (a person in front of the first tank). The ruts lead from the factory gate to each east stand and end under it.
//     Place the library tanks (props/tiger.js, t34.js, kv2.js) at these stands: group.position.set(s.x, 0, s.z); group.rotation.y = s.yaw.
// Units and axes: metres, Y up, ground y = 0, X = east. The camera stands south (+Z) and looks north (-Z): the west yard is on the left, the east yard on the right.
// Ground layers lie just above each other (no z-fight): grass y = 0, lawn +7 mm, cobbles and mud +14 mm, mud on cobbles +16…18 mm, rut beds +19…28 mm (each path its own height),
// wet rims +30, puddles +32, oil +33 mm. Rut berms and clods are real geometry (at most 5 cm near the T-34 and tractor stands, where loose parts may lie on the ground).
// The yards themselves are free (surface only); only the opened hall gate leaves (z < -10.5) and the factory gate leaves (z < -27.5) reach into them.
// Light: the war states of world/states_war.js (yard_spring = side sun from the west-south-west, long shadows across the mud; war_dawn; war_night). Shadow window SH_YARD_WAR.
// Materials: baked textures (grass with daisies, mowed lawn, granite cobbles, wet mud with a large roughness map, rut tread, brick, plaster, standing-seam metal, birch bark),
//   stain decals with alpha (ctx.keepAlpha), water = mirror metal reflecting the sky light. Birches and shrubs: kit/foliage.js (young trees with the bark texture swapped, stakes hidden).
// demo(ctx): sheet stage world/showcase.js in yard_spring, no extra ground, no figure. t = 0 wide from the south-west, 1 from the east along the factory, 2 rear from the north-west
//   (backs of the hall and factory), 3 high overview · 4–6 light strip of view 0 (war_dawn, war_night, yard) · 7–13 the reference cameras of the original world (before/after):
//   7 eye level at the gate · 8 drone over the gate · 9 along the fence · 10 mud close up · 11 puddle at the gate · 12 high drone · 13 the west yard and hall ·
//   14 low gate swung open, flat post · 15 factory gate and chimney smoke · 16 into the hall gate · 17 the yard at war_dawn from eye level.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as M from '../kit/mat.js';
import * as F from '../kit/foliage.js';
import { plume } from '../kit/steam.js';
// ── layout (metres): the stands and buildings of the yard, exported so a film can place machines and people where they belong ──
export const YARD = {
  FENCE: { z0: 2.2, z1: -34, h: 1.4 }, GATE: { z0: 4.5, z1: 2.2, h: .95 }, TEA: { x: 0, z: 2.2 }, MEET: 3.1,
  TIGER: { x: -5.6, z: -2.6, yaw: 1.0 }, CLOTH: { x: -1.75, z: -8.0, w: 3.2, d: 9.0, cols: 4 }, BENCH: { x: -1.45, z: -.6 },
  HALL: { x0: -18, x1: -2, z0: -32, z1: -13, h: 8.5, gate: [-10.5, -5.5, 5.2] }, FACTORY: { x0: 4, x1: 34, z0: -54, z1: -30, h: 7.5 }, CHIMNEY: { x: 29, z: -34, h: 24 },
  T34: [{ x: 4.61, z: .73, yaw: -.5 }, { x: 7.8, z: -7.6, yaw: -.36 }, { x: 10.6, z: -15.0, yaw: -.42 }], TRACTOR: { x: 2.3, z: -7.0, yaw: .5 }, KV2: { x: 19, z: -20, yaw: -.35 },
  TRIPOD: { x: 10.8, z: 4.2 }, HERO0: { x: 1.75, z: 2.75 } };
const Y = YARD;
// palette of the yard (sRGB hex)
const PAL = { grass: '#5f9a3c', grassD: '#467f2e', hall: '#f1eee8', hallRoof: '#8c9099', hallDoor: '#7a5a3a', brick: '#a8452f', brickD: '#7f3325', roof: '#5a4a44', birch: '#f0efe8' };

const { G, rng, fbm, sst, rgb, mixc, mul, pn, vnoise } = M, P = PAL, PI = Math.PI;
const hash = (i, j, s = 0) => { const x = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return x - Math.floor(x); };
const mat4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
const lin = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const tint = (g, r, gg = r, b = r) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gg, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
const poly = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])));

// ── textures (baked once) ────────────────────────────────────────────────────────────────────────────────────────────────
const grassT = () => M.memo('yardGrass', () => { const a = rgb(P.grassD), b = rgb(P.grass), y = rgb('#93b84a');
  return M.bake(512, (u, v) => { const n = pn(u, v, 48, 2), m = pn(u, v, 6, 9), bl = pn(u, v, 96, 5); let c = mixc(a, b, sst(.25, .75, n * .6 + m * .4)); c = mixc(c, y, sst(.55, .85, bl) * .35);
    const ci = Math.floor(u * 46), cj = Math.floor(v * 46), hh = hash(ci, cj, 3);                                    // spring flowers: daisies and dandelions
    if (hh > .93) { const d = Math.hypot(u - (ci + .3 + .4 * hash(ci, cj, 5)) / 46, v - (cj + .3 + .4 * hash(ci, cj, 7)) / 46) * 512; if (d < 1.9) c = hh > .965 ? [.98, .86, .2] : [.97, .97, .93]; }
    return [c[0], c[1], c[2], n * .7 + bl * .3, .95]; }, { strength: 3, rep: [1 / 6, 1 / 6] }); });
const lawnT = () => M.memo('yardLawn', () => { const a = rgb('#5d9c38'), b = rgb('#7ab649');                       // mowed lawn: stripes of 1.2 m
  return M.bake(256, (u, v) => { const s = sst(-.25, .25, Math.sin(u * 2 * PI) * 4), n = pn(u, v, 40, 7), c = mul(mixc(a, b, s), .92 + .16 * n); return [c[0], c[1], c[2], n, .95]; }, { strength: 2, rep: [1 / 2.4, 1 / 2.4] }); });
// cobbles: calm warm grey granite, 14 cm setts, rows with a random offset and slightly curved; the tone between setts varies only a little (no orange or bluish setts), one roughness, dark brown joints with moss
const cobT = () => M.memo('yardCobble6', () => { const N = 20, ca = rgb('#bab3a7'), cb = rgb('#a39d93'), co = rgb('#b9afa0'), jn = rgb('#4b3a2b'), ms = rgb('#4f5a2a');
  return M.bake(1024, (u, v) => { const wu = u + .004 * Math.sin(v * 2 * PI * 3 + 1.3), wv = v + .004 * Math.sin(u * 2 * PI * 2 + .7), fv = wv * N + N, j = Math.floor(fv) % N, fu = wu * N + hash(j, 0, 5) + N, i = Math.floor(fu) % N, x = fu - Math.floor(fu), y = fv - Math.floor(fv);
    const h1 = hash(i, j, 1), h2 = hash(i, j, 2), h3 = hash(i, j, 3), e = Math.min(x, 1 - x, y, 1 - y), jw = .035 + .035 * h3, top = sst(jw, jw + .11, e), sp = vnoise(u * 620, v * 620), m = pn(u, v, 5, 7), mo = sst(.56, .74, pn(u, v, 8, 11));
    const base = h1 < .6 ? mixc(ca, cb, h2 * .6) : mixc(ca, co, h2), c = mul(base, (.92 + .12 * h3) * (.9 + .2 * sp) * (.96 + .08 * m)), cc = mixc(mixc(jn, ms, mo * .55), c, sst(jw * .5, jw + .05, e));
    const tilt = ((x - .5) * (h1 - .5) + (y - .5) * (h2 - .5)) * .35;
    return [cc[0], cc[1], cc[2], top * (.7 + .16 * h3 + tilt) + sp * .05, top * (.84 + .08 * h1) + (1 - top) * .95]; }, { strength: 4.5, rough: true, rep: [1 / 2.8, 1 / 2.8] }); });
// mud: dark wet earthy brown (little red), irregular grain from three scales, lumps of 8–20 cm with a drier top, dark wet patches. The gloss (roughness) comes from the large map wetRT by zones, not from this texture
const MUDC = ['#574229', '#312314', '#6c5b3f', '#251b11'];
const mudT = () => M.memo('yardMud5', () => { const [a, b, d, wt] = MUDC.map(rgb);
  return M.bake(1024, (u, v) => { const n = pn(u, v, 9, 1), f = pn(u, v, 56, 6), w = sst(.57, .71, pn(u, v, 5, 12)), lump = sst(.5, .78, pn(u, v, 27, 21)), g = vnoise(u * 143 + n * 6, v * 143) * .45 + vnoise(u * 61 + 7, v * 61 + f * 4) * .35 + f * .2;
    let c = mixc(a, b, sst(.3, .75, n * .6 + f * .4)); c = mixc(c, d, Math.min(1, sst(.58, .86, f) * .5 + lump * .35) * (1 - w)); c = mixc(c, wt, w * .65); c = mul(c, .87 + .26 * sst(.25, .75, g));
    return [c[0], c[1], c[2], (n * .3 + f * .3 + g * .16 + lump * .34) * (1 - w * .8)]; }, { strength: 8, rep: [1 / 5, 1 / 5] }); });
// large roughness map of the mud (48 × 48 m in world UV, does not repeat over the yard): wet zones and strips along the ruts glossy, dry islands matte
const wetRT = () => M.memo('yardWetR', () => { const n = 512, S = 48, d = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = y / n, wx = x / n * S, wz = v < .66 ? -v * S : (1 - v) * S, r = .95 - .45 * Math.pow(wetZ(wx, wz), 1.2) - .07 * fbm(wx * 2.3 + 1, wz * 2.3 + 8, 2), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.max(.3, r) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / S, 1 / S); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; });
// rut bed: u = across the strip, v = 8 track links (1.376 m). The cross ridges of mud are wavy, of different strength, smeared and low in places (close up they must not read as a ladder); wet glossy centre, drier edge
const rutT = () => M.memo('yardRut3', () => { const a = rgb('#2f2517'), b = rgb('#18110a'), d = rgb('#453925');
  return M.bake(512, (u, v) => { const x = Math.abs(u - .5) * 2, n = pn(u, v, 14, 2), sm = pn(u, v, 4, 17), l8 = v * 8 + (pn(u, v, 5, 31) - .5) * 1.1 + 8, j = Math.floor(l8) % 8, y = l8 - Math.floor(l8), hj = hash(j, 0, 21);
    const rid = (1 - sst(.08, .24, Math.min(y, 1 - y))) * (.25 + .75 * hj) * (1 - sst(.5, .72, sm)), wet = sst(.42, .62, pn(u, v, 3, 8)) * (1 - sst(.55, .95, x)), edge = sst(.72, 1, x);
    let c = mixc(a, b, Math.min(1, .3 + .5 * wet)); c = mixc(c, d, Math.min(1, rid * .2 + edge * .5)); c = mul(c, .84 + .32 * n);
    return [c[0], c[1], c[2], .34 + rid * .2 + n * .3 + edge * .3 - wet * .12, Math.max(.2, .64 - wet * .38 + rid * .1 + edge * .25)]; }, { strength: 8, rough: true }); });
const brickT = () => M.memo('yardBrick', () => { const a = rgb(P.brick), b = rgb(P.brickD), o = rgb('#bf5a3a'), mo = rgb('#c9bba6'), NX = 8, NY = 24;   // brick 30 × 10 cm, stretcher bond
  return M.bake(1024, (u, v) => { const j = Math.floor(v * NY), fu = u * NX + (j % 2) * .5, i = Math.floor(fu), x = fu - i, y = v * NY - j, e = Math.min(x * 3, (1 - x) * 3, y, 1 - y), h1 = hash(i % NX, j, 4), h2 = hash(i % NX, j, 8), n = pn(u, v, 48, 3);
    const br = sst(.07, .16, e), c0 = h1 < .18 ? mixc(a, b, .9) : h1 > .85 ? mixc(a, o, .8) : mixc(a, b, h2 * .45), c = mixc(mo, mul(c0, .9 + .18 * n), br);
    return [c[0], c[1], c[2], br * (.8 + .2 * h2) + n * .08, .78 + .15 * n]; }, { strength: 6, rough: true, rep: [1 / 2.4, 1 / 2.4] }); });
const plasterT = () => M.memo('yardPlaster2', () => { const a = rgb(P.hall), w = rgb('#e6dccb');                  // plaster: trowel marks, fine blotches, warm run-off
  return M.bake(512, (u, v) => { const n = pn(u, v, 46, 2), tr = pn(u, v, 9, 5), m = pn(u, v, 3, 8), c = mul(mixc(a, w, sst(.5, .8, m) * .5), .9 + .05 * n + .06 * tr); return [c[0], c[1], c[2], n * .45 + tr * .55, .78 + .12 * n]; }, { strength: 2.2, rough: true, rep: [1 / 5, 1 / 5] }); });
// stains: white texture with alpha (v = 1 at the top under the cornice, fades downward), u repeats; the material gives the colour
const stainT = () => M.memo('yardStain', () => { const n = 256, d = new Uint8ClampedArray(n * n * 4), R = rng(5), dr = Array.from({ length: 24 }, () => [R(), .005 + .028 * R(), .3 + .7 * R(), .3 + .7 * R()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, i = (y * n + x) * 4; let al = Math.pow(sst(.3, 1, v), 2) * .55 * (.45 + pn(u, .5, 9, 3));
    for (const [c, w, l, s] of dr) { const du = Math.min(Math.abs(u - c), 1 - Math.abs(u - c)); al += Math.exp(-du * du / (w * w)) * sst(1 - l, 1 - l * .15, v) * s * .6; }
    d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.min(.85, al) * 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; });
const seamT = hex => M.memo('yardSeam' + hex, () => { const a = rgb(hex);                                         // sheet metal with a standing seam every 60 cm
  return M.bake(128, (u, v) => { const s = sst(0, .05, v) * (1 - sst(.07, .12, v)), n = pn(u, v, 6, 3), c = mul(a, .9 + .14 * n + s * .12); return [c[0], c[1], c[2], s, .45 + .2 * n]; }, { strength: 5, rough: true, rep: [1 / 2.4, 1 / .6] }); });
const birchT = () => M.memo('yardBirch', () => { const w = rgb(P.birch), k = rgb('#1c1a18');                      // white bark with black marks
  return M.bake(256, (u, v) => { const j = Math.floor(v * 22), fu = u * 5 + hash(j, 0, 3) * 5, i = Math.floor(fu) % 5, x = fu % 1, y = v * 22 - j, h = hash(i, j, 9);
    const m = h > .55 && Math.abs(x - .5) < .12 + .3 * hash(i, j, 2) && Math.abs(y - .5) < .09 + .25 * hash(i, j, 6) ? 1 : 0, n = pn(u, v, 12, 4), c = mixc(mul(w, .9 + .1 * n), k, m * .92);
    return [c[0], c[1], c[2], 1 - m * .5, .7]; }, { strength: 2 }); });
const std = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: t.roughnessMap ? 1 : .9, metalness: 0, envMapIntensity: .7, ...o });

// ── flat ground geometry: normal up, UV = world metres (x, -z), vertex colour = tint ────────────────────────────────
function flat(pos, col, idx) { const g = new THREE.BufferGeometry(), n = pos.length / 3, nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { nor[i * 3 + 1] = 1; uv[i * 2] = pos[i * 3]; uv[i * 2 + 1] = -pos[i * 3 + 2]; c.set(col.length === 3 ? col : col.slice(i * 3, i * 3 + 3), i * 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(idx); return g; }
function grid(xs, zs, y, fn) { const nx = xs.length, pos = [], col = [], idx = [];                                 // fn(x, z) → [x', z', r, g, b]
  zs.forEach((z, j) => xs.forEach((x, i) => { const q = fn(x, z), k = j * nx + i; pos.push(q[0], y, q[1]); col.push(q[2], q[3], q[4]); if (i < nx - 1 && j < zs.length - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1); }));
  return flat(pos, col, idx); }
function ribbon(pts, wd, y, off, col) { const c = curve(pts), n = Math.ceil(c.getLength() / .6), pos = [], idx = [];   // strip along a curve, off = sideways offset (a rut)
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n); for (const s of [-1, 1]) pos.push(p.x + t.z * (off + s * wd / 2), y, p.z - t.x * (off + s * wd / 2)); if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  return flat(pos, col, idx); }
function blob(x, z, r, seed, y) { const R = rng(seed), n = 9, rad = Array.from({ length: n }, () => .6 + .55 * R()), a0 = R() * 6.28, sq = .7 + .6 * R(), pos = [x, y, z], idx = [], N = 36;   // patch with an irregular edge
  for (let i = 0; i < N; i++) { const f = i / N * n, i0 = Math.floor(f), t = f - i0, s = t * t * (3 - 2 * t), rr = r * (rad[i0 % n] * (1 - s) + rad[(i0 + 1) % n] * s), a = a0 + i / N * 2 * PI; pos.push(x + Math.cos(a) * rr * sq, y, z + Math.sin(a) * rr / sq); idx.push(0, 1 + (i + 1) % N, 1 + i); }
  return flat(pos, [1, 1, 1], idx); }
function oval(x, z, a, b, rot, seed, y, grow = 0) { const R = rng(seed), n = 8, rad = Array.from({ length: n }, () => .88 + .24 * R()), pos = [x, y, z], idx = [], N = 40, cs = Math.cos(rot), sn = Math.sin(rot);   // oval with a slightly irregular edge: a = half axis along (local +Z), b = across, grow = rim
  for (let i = 0; i < N; i++) { const f = i / N * n, i0 = Math.floor(f), t = f - i0, s = t * t * (3 - 2 * t), m = rad[i0 % n] * (1 - s) + rad[(i0 + 1) % n] * s, th = i / N * 2 * PI, lx = Math.cos(th) * (b * m + grow), lz = Math.sin(th) * (a * m + grow); pos.push(x + lx * cs + lz * sn, y, z - lx * sn + lz * cs); idx.push(0, 1 + (i + 1) % N, 1 + i); }
  return flat(pos, [1, 1, 1], idx); }

// ── GROUND ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// track ruts: fresh ones lead from the factory gate to each stand (three T-34 in a column, KV-2, tractor) and end under the machine; old ones (OLD) are shallow, dark and cross the yard (churned areas). hb = berm height, bw = berm width, pud = share of small puddles
const hd = (s, k) => [s.x + Math.sin(s.yaw) * k, s.z + Math.cos(s.yaw) * k], STANDS = [...Y.T34, Y.TRACTOR, Y.KV2], PARTS = [...Y.T34, Y.TRACTOR], OLD = { old: 1, gauge: 2.45, wd: .5, bw: .17, hb: .018, pud: .5 };
const PATHS = [
  { ...OLD, pts: [[12.6, -27.5], [11.2, -21], [13.3, -12], [13.9, -4], [12.2, 3.5], [13.6, 10], [15.2, 13.4]] },
  { ...OLD, pts: [[18.3, -17.4], [17.4, -12], [17, -3], [19.5, 5], [24, 10], [29, 12.6]], gauge: 2.6, wd: .62 },
  { ...OLD, pts: [[33.6, -14], [27, -12.5], [23, -6], [24.5, 2], [30, 6.5], [34.4, 7.5]] },
  { ...OLD, pts: [[5.9, -1.4], [4.3, 3.1], [3.7, 6.2], [5.2, 9.6], [10.5, 12], [18, 13.1]], pud: .3 },
  { ...OLD, pts: [[8.5, 9.2], [10.2, 3.4], [14.5, -.4], [20, -1.2], [25.6, 1.2], [31, 4.5]] },
  { ...OLD, pts: [[16.4, -27.5], [15.2, -21.5], [16.8, -15.5], [21.5, -11.6], [27.5, -11.9], [33, -9.5]] },
  { ...OLD, pts: [[2.6, -6.4], [2.3, -4.8], [2.275, -3.4], [2.3, -1.6], [2.6, .3], [3.1, 1.9]], gauge: 1.55, wd: .4, pud: 0 },
  { pts: [[17.7, -31.2], [14.2, -26.2], [8.5, -23.6], [4.3, -20.4], [2.35, -16], [1.6, -11.6], hd(Y.TRACTOR, -1.9), hd(Y.TRACTOR, 1.2)], gauge: 1.55, wd: .4, bw: .17, hb: .046, pud: .35 },
  { pts: [[20.5, -31.2], [20.7, -26.6], hd(Y.KV2, -3), hd(Y.KV2, 2.4)], gauge: 2.6, wd: .68, bw: .24, hb: .066, pud: .3 },
  { pts: [[19.3, -31.2], [18.2, -25.6], [14.7, -20.7], hd(Y.T34[2], -2.7), hd(Y.T34[2], 2.6), hd(Y.T34[1], -2.6), hd(Y.T34[1], 2.6), hd(Y.T34[0], -2.6), hd(Y.T34[0], 2.2)], gauge: 2.45, wd: .54, bw: .22, hb: .062, pud: .4 }];
// three big puddles (sky mirrors): [x, z, half axis along, half axis across, turn of the long axis from +Z]; pondE < 1 = inside the puddle grown by m
const POND = [[3.4, 5.2, .8, .45, .94], [1.5, -3.4, 1.1, .4, 0], [13.5, -6, .9, .6, 0]];
const pondE = (x, z, m = 0) => { let e = 9; for (const [cx, cz, a, b, r] of POND) { const dx = x - cx, dz = z - cz, cs = Math.cos(r), sn = Math.sin(r); e = Math.min(e, Math.hypot((dx * cs - dz * sn) / (b + m), (dx * sn + dz * cs) / (a + m))); } return e; };
// distance to the nearest rut (m): 0.25 m raster over the mud, bilinear (computed once)
let _rut; const rutD = (x, z) => (_rut ||= (() => { const x0 = -1, z0 = -32, st = .25, nx = 150, nz = 190, D = new Float32Array(nx * nz), pts = [];
  for (const q of PATHS) { const c = curve(q.pts), n = Math.ceil(c.getLength() / .3); for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n); for (const s of [-1, 1]) pts.push(p.x + t.z * s * q.gauge / 2, p.z - t.x * s * q.gauge / 2); } }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * st, z = z0 + j * st; let d = 36; for (let k = 0; k < pts.length; k += 2) { const dx = x - pts[k], dz = z - pts[k + 1], dd = dx * dx + dz * dz; if (dd < d) d = dd; } D[j * nx + i] = Math.sqrt(d); }
  return (x, z) => { const fx = Math.min(nx - 1.001, Math.max(0, (x - x0) / st)), fz = Math.min(nz - 1.001, Math.max(0, (z - z0) / st)), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, k = j * nx + i; return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + nx] * (1 - a) + D[k + nx + 1] * a) * b; }; })())(x, z);
// mud zones at a 2–6 m scale: wetZ = wet (strips along the ruts, hollows, around puddles), dryZ = dry lighter islands
const wetZ = (x, z) => Math.min(1, (1 - sst(.3, 1.5, rutD(x, z))) * (.45 + .7 * fbm(x / 1.9 + 9, z / 1.9 + 2, 2)) + sst(.5, .68, fbm(x / 3.4 + 4, z / 3.4 + 17, 3)) * .85 + (1 - sst(1, 2.2, pondE(x, z))) * .8);
const dryZ = (x, z) => sst(.5, .68, fbm(x / 4.6 + 11, z / 4.6 + 3, 3)) * (1 - wetZ(x, z));
// mud tint [r, g, b]: zones, darker by the fence and under the machines (the machines sit in dark wet mud); dry islands lighter and greyer
const MUDK = 1.30,   /* 1.30: light enough that olive machine parts stay readable on a phone screen (1.04 was too dark) */ mudC = (x, z) => { const w = wetZ(x, z), d = dryZ(x, z); let k = (MUDK + .2 * (fbm(x / 7 + 2, z / 7 + 5, 3) - .5)) * (1 - .34 * w) * (1 - .1 * (1 - sst(.15, 1.5, x))); for (const s of STANDS) k *= 1 - .14 * (1 - sst(1.4, 4.4, Math.hypot(x - s.x, z - s.z))); return [k * (1 + .3 * d), k * (1 + .34 * d), k * (1 + .42 * d)]; };
const flatK = (x, z) => sst(.9, 2.2, Math.hypot(x - 1, z - 3.2)) * sst(.15, .5, x) * sst(1, 1.3, pondE(x, z, .2));                  // at the low gate (people stand there), right by the fence and in puddles the berms are zero
const capH = (x, z) => { let d = 99; for (const s of PARTS) d = Math.min(d, Math.hypot(x - s.x, z - s.z)); return d < 4 ? .05 : .05 + (d - 4) * .06; };   // within 4 m of the T-34 and tractor stands nothing is higher than 5 cm above y = 0 (loose machine parts may lie there)
const edgeE = z => (fbm(z / 6 + 3, 1.5, 3) - .5) * 5, edgeS = x => (fbm(x / 6 + 9, 4.2, 3) - .5) * 5;           // wavy edge of the mud in the east and south
// instances: item = [x, y, z, ry, rx, sx, sy, zParam, r, g, b]
function scat(group, geo, mat, list, shadow) { const im = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(q[4], q[3], 0); o.scale.set(q[5], q[6], q[7]); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setRGB(q[8], q[9], q[10])); });
  im.receiveShadow = true; im.castShadow = !!shadow; group.add(im); return im; }
function ground(group, put) {
  const gm = (t, po, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: t.roughnessMap ? 1 : .95, vertexColors: true, envMapIntensity: .6, polygonOffset: po > 0, polygonOffsetFactor: po, polygonOffsetUnits: po, ...o });
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; group.add(o); return o; };
  // grass into the distance: dense grid near the yards, sparse further out; tint from two noises, field strips far away
  const ax = []; for (let i = -42; i <= 42; i++) { const s = i / 42, a = Math.abs(s); ax.push(Math.sign(s) * (a * 70 + Math.pow(a, 3.4) * 1230)); }
  add(grid(ax, ax, 0, (x, z) => { const f1 = fbm(x / 31 + 7, z / 31 + 3, 3), f2 = fbm(x / 150 + 1.5, z / 150 + 9, 3), w = sst(.3, .58, f2), k = .7 + .5 * sst(.25, .65, f1);
    const hf = hash(Math.floor((x * .94 + z * .34) / 70), Math.floor((z * .94 - x * .34) / 45), 11), far = sst(45, 100, Math.hypot(x, z)) * .8;
    let c = mixc([.8, 1, .82], [1.25, 1.1, .7], w); if (hf > .72) c = mixc(c, [1.3, 1.15, .6], far); else if (hf < .22) c = mixc(c, [.7, .82, .8], far); else if (hf < .34) c = mixc(c, [1.2, .86, .6], far);
    return [x, z, c[0] * k, c[1] * k, c[2] * k]; }), gm(grassT(), 1));
  // west: mowed lawn around the hall and the granite cobbles of the yard; by the fence and at the hall plinth the cobbles are darker and greener (mud and moss in the joints)
  add(grid([-33, 0], [-37, 16.5], .007, (x, z) => [x, z, 1, 1, 1]), gm(lawnT(), -1));
  const ct = cobT(), cxs = [...lin(-22.6, -1.2, 26), -.9, -.6, -.35, -.15, 0];
  add(grid(cxs, lin(-13.5, 12.5, 52), .014, (x, z) => { const k = .9 + .2 * fbm(x / 5 + 3, z / 5 + 1, 3), gz = sst(1.5, 2.3, z) * (1 - sst(4.4, 5.3, z));   // dn = carried-in mud: a strip by the fence, up to 1.9 m into the yard at the low gate, at the hall plinth
    const dn = Math.min(1, (1 - sst(.05, .7 + .5 * fbm(z * .9, 3.1, 2), -x)) * .7 + gz * (1 - sst(.2, 1.9, -x)) * .6 + (x > -18.3 && x < -1.7 ? (1 - sst(-12.9, -12.1, z)) * .4 : 0));
    return [x, z, k * (1 - .38 * dn), k * (1 - .47 * dn), k * (1 - .58 * dn)]; }), gm(ct, -2, { envMapIntensity: .3 }));
  // east: mud with a wavy edge in the east and south (straight at x = 0 and at the factory)
  const MX = 34.5, MZ1 = 13.5, mt = mudT(), wr = { roughnessMap: wetRT(), roughness: 1, envMapIntensity: .4 }, mud = gm(mt, -2, wr);
  add(grid(lin(0, MX, 92), lin(-30.6, MZ1, 118), .014, (x, z) => { const c = mudC(x, z); return [x + Math.pow(x / MX, 4) * edgeE(z), z + Math.pow(sst(3, MZ1, z), 2) * edgeS(x), c[0], c[1], c[2]]; }), mud);
  // field road from the factory, light footpath from the cobbles
  const road = [[20, 11], [27, 22], [44, 46], [80, 84], [150, 128], [260, 175]];
  add(G.merge([ribbon(road, 4.4, .017, 0, [2.1, 1.95, 1.8]), ribbon(road, .55, .0185, .95, [1.3, 1.25, 1.2]), ribbon(road, .55, .0185, -.95, [1.3, 1.25, 1.2]), ribbon([[-11, 12.4], [-11.5, 22], [-16, 40], [-34, 78], [-80, 130], [-170, 190]], 2.6, .017, 0, [3.9, 3.6, 3.2])]), gm(mt, -3));
  // ruts: bed (tread texture, wet; old ones darker with half the relief) + two berms of squeezed mud on the sides (geometry, mud material with world UV, drier crest; at most 5 cm near the machines) + small puddles in the bed
  const R = rng(7), B = { p: [], c: [], i: [] }, FL = [0, 1].map(() => ({ p: [], u: [], c: [], i: [] })), W = { p: [], i: [] };
  PATHS.forEach((q, pi) => { const c = curve(q.pts), Lc = c.getLength(), n = Math.ceil(Lc / .25), yi = .019 + pi * .001, Fl = FL[q.old ? 1 : 0];
    for (const sd of [-1, 1]) { const off = sd * q.gauge / 2, f0 = Fl.p.length / 3, bS = B.p.length / 3;
      for (let i = 0; i <= n; i++) { const u = i / n, s = u * Lc, p = c.getPointAt(u), t = c.getTangentAt(u), nx = t.z, nz = -t.x, en = sst(0, 1.3, s) * sst(0, 1.3, Lc - s), cx = p.x + nx * off, cz = p.z + nz * off, hw = q.wd / 2 * (.3 + .7 * en) * (.8 + .4 * fbm(s * 1.9 + pi * 5, 7.7, 2)), fk = (q.old ? 1.25 : 1) * (.85 + .3 * fbm(s * .4 + pi, 3.3, 2));
        Fl.p.push(cx - nx * hw, yi, cz - nz * hw, cx + nx * hw, yi, cz + nz * hw); Fl.u.push(0, s / 1.376, 1, s / 1.376); Fl.c.push(fk, fk, fk, fk, fk, fk);
        for (const e of [-1, 1]) { const a = fbm(s * .8 + pi * 13 + e * 7 + sd * 3, 2.3, 3), wB = q.bw * (.7 + .8 * a), j1 = (fbm(s * 1.7 + 5 + e + pi, 9.1 + sd, 2) - .5) * .1, qs = [hw - .03, hw + wB * .42 + j1 * .4, hw + wB + j1];
          for (const k of e > 0 ? [0, 1, 2] : [2, 1, 0]) { const x = cx + nx * e * qs[k], z = cz + nz * e * qs[k], kc = mudC(x, z), kk = k === 0 ? .62 : k === 1 ? 1.12 : 1, y = k === 0 ? yi + .002 : k === 1 ? Math.max(yi + .004, Math.min(capH(x, z), .014 + q.hb * en * (.3 + 1.4 * a) * flatK(x, z))) : .0155;
            B.p.push(x, y, z); B.c.push(kc[0] * kk, kc[1] * kk, kc[2] * kk); } }
        if (i < n) { const f = f0 + i * 2, b = bS + i * 6; Fl.i.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); for (const j0 of [0, 3]) for (const k of [0, 1]) { const a2 = b + j0 + k; B.i.push(a2, a2 + 6, a2 + 1, a2 + 1, a2 + 6, a2 + 7); } } } }
    let s = 2.5 + R() * 4; while (s < Lc - 3.5) { const len = 1.1 + 2.4 * R(), sd = R() < .5 ? -1 : 1, mid = c.getPointAt((s + len / 2) / Lc), take = R() < q.pud, ph = R() * 9;
      if (take && mid.x > 1.2 && mid.z > -29 && pondE(mid.x, mid.z, 1.2) > 1 && STANDS.every(o => Math.hypot(mid.x - o.x, mid.z - o.z) > 3.7) && Math.hypot(mid.x - 1.2, mid.z - 3.2) > 2.2) { const m = Math.ceil(len / .2), k0 = W.p.length / 3;
        for (let i = 0; i <= m; i++) { const f = i / m, u = (s + len * f) / Lc, p = c.getPointAt(u), t = c.getTangentAt(u), hw = q.wd / 2 * .92 * Math.pow(Math.sin(PI * f), .55) * (.7 + .5 * fbm(f * 5 + ph, 1.3, 2)), o2 = sd * q.gauge / 2 + (fbm(f * 3 + ph, 4.1, 2) - .5) * .1;
          W.p.push(p.x + t.z * (o2 - hw), .0315, p.z - t.x * (o2 - hw), p.x + t.z * (o2 + hw), .0315, p.z - t.x * (o2 + hw)); if (i < m) { const k = k0 + i * 2; W.i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } }
      s += len + 1.5 + R() * 5; } });
  const bg = flat(B.p, B.c, B.i); bg.computeVertexNormals(); add(bg, gm(mt, 0, wr));
  const rt = rutT(); FL.forEach((Fl, o) => { const fg = flat(Fl.p, Fl.c, Fl.i); fg.setAttribute('uv', new THREE.Float32BufferAttribute(Fl.u, 2));
    add(fg, new THREE.MeshStandardMaterial({ map: rt.map, normalMap: rt.normalMap, roughnessMap: rt.roughnessMap, roughness: 1, vertexColors: true, envMapIntensity: .9, normalScale: new THREE.Vector2(o ? .45 : .9, o ? .45 : .9) })); });
  // puddles: dark water that mirrors the sky. Three big ovals POND with a wet darker rim of 30 cm (flat; berms and clods are zero inside), small strips in the rut beds, a few patches elsewhere; oil = the same mud / cobbles, dark and glossy
  const dec = (list, seed, y, mat, kr = 1) => add(G.merge(list.map((q, i) => blob(q[0], q[1], q[2] * kr, seed + i, y))), mat), ovals = (y, grow) => G.merge(POND.map((q, i) => oval(q[0], q[1], q[2], q[3], q[4], 300 + i, y, grow)));
  const water = new THREE.MeshStandardMaterial({ color: '#62605e', metalness: 1, roughness: .04, envMapIntensity: 1.5 }), dark = (t, hex, rough, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, color: hex, roughness: rough, envMapIntensity: 1.1, ...o });
  const PB = [[14.6, 7.8, 1.4], [22.6, -12.6, 1.3], [9.3, -22.2, 1.5], [26.5, 3.2, 1.2], [3.5, 5.7, 0], [6.1, 4.3, .5], [15.8, -1.6, .9], [30, -22, 1.3]], rim = dark(mt, '#b9aea2', .32, { envMapIntensity: .8 });
  dec(PB, 50, .0295, rim, 1.3); add(ovals(.0297, .3), rim); dec(PB, 50, .0315, water); add(ovals(.0318, 0), water); add(flat(W.p, [1, 1, 1], W.i), water);
  dec([[5.6, 1.4, .7], [8.6, -6.3, .9], [11.2, -13.6, .8], [2.7, -6.2, .6], [19.6, -19, 1], [15, -9, .5], [7, 5.5, .4], [20.5, -1.5, .6], [12.2, -19.5, .45], [24, -22, .7], [9.6, -1.2, .35]], 80, .033, dark(mt, '#928c8c', .3, { metalness: .15, envMapIntensity: .8 }), .7);
  dec([[-4.2, -.6, .5], [-7.3, -4.4, .6], [-3.6, 4.2, .35], [-9.5, 2.5, .45], [-6.4, -.2, .3]], 120, .017, dark(ct, '#a09a94', .32, { envMapIntensity: .7 }));
  // transition at x = 0: mud carried onto the cobbles at the low gate and in a 0.6 m strip along the fence (tongues of mud + dirty cobbles around them); not onto the canvas strip
  const CL = Y.CLOTH, onCl = z => Math.abs(z - CL.z) < CL.d / 2 + .2, tng = [], dirt = [];
  for (let z = Y.FENCE.z1 + .4; z < Y.FENCE.z0; z += .45 + .7 * R()) { const cl = onCl(z), r = cl ? .05 + .03 * R() : .1 + .22 * R() * R(), x = cl ? -.02 : -.02 - .25 * R() * R(); tng.push([x, z, r]); if (!cl && R() < .7) dirt.push([x - .1 - .2 * R(), z + (R() - .5) * .3, r * 1.7 + .12]); }
  tng.push([-.12, 3.3, .5], [-.5, 2.75, .32], [-.42, 3.95, .36], [-.95, 3.45, .24], [-1.25, 2.95, .17], [-.75, 4.3, .15], [-.1, 2.5, .3], [-.1, 4.2, .28]); dirt.push([-.45, 3.3, 1.15], [-1.35, 3.5, .55], [-.9, 2.5, .5], [-.8, 4.4, .45]);
  dec(dirt, 400, .0165, dark(ct, '#c2b09c', .85, { envMapIntensity: .4 })); dec(tng, 500, .0185, dark(mt, '#e9e7e2', .85, { envMapIntensity: .5 }));
  // straw (small heaps and scattered stalks) and pebbles
  const inY = (x, z) => x > .35 && x < 33 && z > -29.6 && z < 12.6 && pondE(x, z, .15) > 1, straw = [], peb = [];
  for (const [sx, zParam, n, sr] of [[1.2, .7, 70, 1.3], [2.6, 5.3, 60, 1.2], [.9, -3.6, 70, 1.1], [3.6, -11.8, 60, 1.4], [6.6, 6.6, 50, 1.5], [12.6, -1.4, 60, 1.6], [9.4, -19.2, 60, 1.5], [16.2, -8.2, 50, 1.6], [22, -16, 50, 1.6], [5.2, -24.2, 50, 1.4], [16.5, -8.5, 320, 21]])
    for (let i = 0; i < n; i++) { const a = R() * 2 * PI, r = sr * Math.sqrt(R()) * (.4 + .6 * R()), x = sx + Math.cos(a) * r * (sr > 5 ? .8 : 1), z = zParam + Math.sin(a) * r, k = .65 + .6 * R(); if (inY(x, z)) straw.push([x, .035 + .006 * R(), z, R() * PI, (R() - .5) * .1, .1 + .2 * R(), 1, 1, .62 * k, .46 * k, .17 * k]); }
  for (let i = 0; i < 900; i++) { const x = .35 + 32.6 * R(), z = -29.6 + 42.2 * R(), r = .012 + .03 * R() * R(), k = .5 + .7 * R(); if (inY(x, z)) peb.push([x, .014 + r * .2, z, R() * PI, R() * PI, r * (1 + .5 * R()), r * .65, r, .42 * k, .38 * k, .34 * k]); }
  scat(group, new THREE.BoxGeometry(1, .005, .008), new THREE.MeshStandardMaterial({ roughness: .75, envMapIntensity: .6 }), straw); scat(group, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .8, envMapIntensity: .6 }), peb);
  // mud clods: along the ruts and in churned places (at most 5 cm near the machines, none at the low gate and in puddles), small crumbs also on the cobbles by the fence and the low gate
  const cg = new THREE.IcosahedronGeometry(1, 1), cp = cg.attributes.position, clod = []; for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), y = cp.getY(i), z = cp.getZ(i), k = .72 + .55 * fbm(x * 1.7 + 3, y * 1.7 + z * 1.3 + 5, 2); cp.setXYZ(i, x * k, Math.max(-.25, y * k * .7), z * k); } cg.computeVertexNormals();
  for (let tries = 0; clod.length < 850 && tries < 40000; tries++) { const x = .3 + 33 * R(), z = -29.4 + 42 * R(), pr = (1 - sst(.25, 1.1, Math.abs(rutD(x, z) - .55))) * .9 + sst(.5, .7, fbm(x / 3 + 21, z / 3 + 8, 2)) * .25 + .03;
    if (R() > pr || pondE(x, z, .25) < 1 || flatK(x, z) < .6 || STANDS.some(s => Math.hypot(x - s.x, z - s.z) < 3)) continue;
    const c = mudC(x, z), r = Math.min(.018 + .05 * R() * R(), capH(x, z) - .016), k = .85 + .4 * R(); clod.push([x, .014 + .2 * r, z, R() * 6.28, 0, r * (1 + .5 * R()), r, r * (1 + .4 * R()), c[0] * k, c[1] * k, c[2] * k]); }
  for (let i = 0; i < 150; i++) { const g = R() < .35, z = g ? 2.3 + 2.1 * R() : Y.FENCE.z1 + 36 * R(), x = (g ? -1.5 : -.6) * R() * R() - .02, r = .008 + .016 * R(); if (!(onCl(z) && x < -.11)) clod.push([x, .014 + .2 * r, z, R() * 6.28, 0, r * 1.3, r, r * 1.2, .85, .85, .85]); }
  scat(group, cg, new THREE.MeshStandardMaterial({ map: mt.map, normalMap: mt.normalMap, roughness: .9, envMapIntensity: .5 }), clod, true);
  // curbs: edge of the lawn, edge of the cobbles, the border of the yards at x = 0 south of the low gate and north of the fence
  const curb = (w, h, d, x, z) => put('stone', G.rbox(w, h, d, .015, 1).translate(x, h / 2, z));
  curb(.14, .09, 53.5, -33, -10.25); curb(33, .09, .14, -16.5, -37); curb(20.4, .09, .14, -22.8, 16.5); curb(9.6, .09, .14, -4.8, 16.5);
  curb(.12, .07, 16.5 - Y.GATE.z0 - .18, -.06, (16.5 + Y.GATE.z0 + .18) / 2); curb(.12, .07, 3, -.06, Y.FENCE.z1 - 1.5); curb(.16, .05, 25.6, -22.68, -.2); curb(22.76, .05, .16, -11.3, 12.58);
}

// ── GRASS: tufts (instances) along both sides of the fence, at the building plinths, at the yard edges and around trunks; low in the cobble joints; the strip at the low gate stays under 10 cm (people stand there); none on the canvas strip ──
function tuftGeo(seed, nb) { const R = rng(seed), pos = [], col = [], nor = [], idx = [];
  for (let b = 0; b < nb; b++) { const a = R() * 2 * PI, dx = Math.cos(a), dz = Math.sin(a), lean = .12 + .55 * R(), h = .55 + .45 * R(), w = .05 + .04 * R(), r0 = .09 * Math.sqrt(R()), a2 = R() * 2 * PI, bx = Math.cos(a2) * r0, bz = Math.sin(a2) * r0, k0 = pos.length / 3, sh = .8 + .4 * R();
    for (const [f, ww] of [[0, w], [.5, w * .72], [1, 0]]) { const cx = bx + dx * lean * h * f * f, cz = bz + dz * lean * h * f * f, y = h * f * (1 - .12 * lean * f), c = (.3 + .95 * f) * sh;
      for (const s of ww > 0 ? [-1, 1] : [0]) { pos.push(cx - dz * ww * s, y, cz + dx * ww * s); col.push(c * .92, c, c * .8); nor.push(dx * .3, 1, dz * .3); } }
    idx.push(k0, k0 + 1, k0 + 2, k0 + 1, k0 + 3, k0 + 2, k0 + 2, k0 + 3, k0 + 4, k0 + 2, k0 + 1, k0, k0 + 2, k0 + 3, k0 + 1, k0 + 4, k0 + 3, k0 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g; }
function greens(group, birch) {
  const R = rng(91), T = [[], []], GC = [[.20, .40, .07], [.26, .46, .09], [.33, .50, .11], [.40, .50, .13], [.52, .47, .22]], CL = Y.CLOTH, Fz = Y.FENCE, H = Y.HALL, B = Y.FACTORY;
  const low = (x, z) => Math.abs(x) < 1.6 && z > 1.3 && z < 5.7, onCloth = (x, z) => x < CL.x + CL.w / 2 + .02 && x > CL.x - CL.w / 2 - .15 && Math.abs(z - CL.z) < CL.d / 2 + .15;
  const tuft = (x, z, h) => { if (onCloth(x, z)) return; if (low(x, z)) h = Math.min(h, .045 + .05 * R()); const c = GC[R() < .08 ? 4 : Math.floor(R() * 4)], k = .8 + .45 * R(), w = h * (.85 + .5 * R()); T[R() < .5 ? 0 : 1].push([x, 0, z, R() * 6.28, 0, w, h, w, c[0] * k, c[1] * k, c[2] * k]); };
  const alongZ = (x, za, zb, per, d0, d1, h0, h1) => { for (let i = 0, n = Math.round(Math.abs(zb - za) * per); i < n; i++) tuft(x + d0 + (d1 - d0) * R(), za + (zb - za) * R(), h0 + (h1 - h0) * R()); };
  const alongX = (z, xa, xb, per, d0, d1, h0, h1) => { for (let i = 0, n = Math.round(Math.abs(xb - xa) * per); i < n; i++) tuft(xa + (xb - xa) * R(), z + d0 + (d1 - d0) * R(), h0 + (h1 - h0) * R()); };
  alongZ(0, Fz.z1, 1.7, 7, .04, .34, .16, .46); alongZ(0, Fz.z1, 1.7, 3, .25, .8, .08, .22); alongZ(0, Fz.z1, 1.7, 3, -.13, -.03, .1, .24); alongZ(0, Fz.z1, 1.7, 3.5, -.6, -.14, .1, .3);   // fence: east (mud), west (cobbles)
  alongZ(0, 1.7, 5.6, 6, -.4, .4, .04, .09); alongZ(0, 5.6, 16.5, 7, -.45, .5, .12, .36);                                                                                                    // low gate (short) and the curb to the south
  alongX(H.z1, H.x0 - .3, H.gate[0] - .7, 4.5, .12, .5, .07, .24); alongX(H.z1, H.gate[1] + .7, H.x1 + .2, 4.5, .12, .5, .07, .24); alongZ(H.x0, H.z0, H.z1, 4, -.5, -.12, .1, .3); alongZ(H.x1, H.z0, H.z1 - .2, 4, .12, .45, .1, .3); alongX(H.z0, H.x0, H.x1, 3, -.5, -.12, .1, .3);
  alongX(B.z1, B.x0 - .3, 15.6, 4.5, .24, .7, .08, .3); alongX(B.z1, 22.4, B.x1 + .3, 4.5, .24, .7, .08, .3); alongZ(B.x0, B.z0, B.z1, 3.5, -.7, -.24, .12, .36); alongZ(B.x1, B.z0, B.z1, 3.5, .24, .7, .12, .36);
  alongZ(-22.76, -13.5, 12.6, 4, -.5, -.02, .08, .28); alongX(12.66, -22.7, -.1, 4, .02, .5, .08, .28);                                                                                      // edges of the cobbles
  for (let i = 0; i < 380; i++) { const z = -30 + 43.5 * R(); tuft(34.5 + edgeE(z) + (R() - .42) * 2.2, z, .18 + .4 * R()); }                                                          // edges of the mud: taller meadow grass
  for (let i = 0; i < 300; i++) { const x = .6 + 34 * R(); tuft(x, 13.5 + edgeS(x) + (R() - .42) * 2.2, .18 + .4 * R()); }
  for (let i = 0; i < 70; i++) { const x = .5 + 33 * R(), z = -29 + 41 * R(); if (STANDS.every(s => Math.hypot(x - s.x, z - s.z) > 3.6)) tuft(x, z, .05 + .1 * R()); }                          // weeds in the mud
  for (const [x, z] of birch) for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = .12 + .6 * R(); tuft(x + Math.cos(a) * r, z + Math.sin(a) * r, .16 + .32 * R()); }
  for (let k = Math.ceil(-13.3 / .14); k * .14 < 12.4; k++) for (let j = 0; j < 2; j++) if (R() < .62) tuft(-.1 - 1.15 * R() * R(), k * .14, .03 + .05 * R());                                 // grass in the cobble joints by the fence and at the hall plinth
  for (let i = 0; i < 110; i++) { const x = R() < .6 ? H.x0 + (H.gate[0] - .6 - H.x0) * R() : H.gate[1] + .6 + (H.x1 - H.gate[1] - .6) * R(); tuft(x, Math.round((H.z1 + .14 + .9 * R() * R()) / .14) * .14, .03 + .05 * R()); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, envMapIntensity: .5 });
  T.forEach((list, v) => scat(group, tuftGeo(31 + v * 17, 7 + v * 2), mat, list, true));
  return T[0].length + T[1].length;
}

// ── FENCE, FLAT POST, LOW GATE ──────────────────────────────────────────────────────────────────────────────────────
// rough-sawn board with a shaped top: rows = [[zL, yL, zR, yR, shade], …] bottom to top, thickness t along X; flat normals, vertex colour = tone · shade (dark from damp at the bottom, bleached at the top)
function plank(rows, t, tone) { const p = [], c = [], h = t / 2, v = (x, y, z, k) => { p.push(x, y, z); c.push(tone[0] * k, tone[1] * k, tone[2] * k); }, quad = (a, b, cc, d) => { for (const q of [a, b, cc, a, cc, d]) v(...q); };
  for (let i = 0; i < rows.length - 1; i++) { const [l0, a0, r0, b0, k0] = rows[i], [l1, a1, r1, b1, k1] = rows[i + 1];
    quad([h, b0, r0, k0], [h, a0, l0, k0], [h, a1, l1, k1], [h, b1, r1, k1]); quad([-h, a0, l0, k0], [-h, b0, r0, k0], [-h, b1, r1, k1], [-h, a1, l1, k1]);
    quad([-h, b0, r0, k0], [h, b0, r0, k0], [h, b1, r1, k1], [-h, b1, r1, k1]); quad([h, a0, l0, k0], [-h, a0, l0, k0], [-h, a1, l1, k1], [h, a1, l1, k1]); }
  const [l, a, r, b, k] = rows.at(-1); if (r - l > .004) quad([-h, a, l, k], [-h, b, r, k], [h, b, r, k], [h, a, l, k]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }
function fence(group, put) {
  const R = rng(67), Fz = Y.FENCE, GA = Y.GATE, pitch = .2, zS = Fz.z0 - .1, n = Math.floor((zS - Fz.z1) / pitch), len = zS - Fz.z1;
  // boards: varied width, thickness, height and tone, a slight lean, top cut slanted / pointed / with clipped corners, now and then broken; nails at both rails
  for (let i = 0; i < n; i++) { const w = .135 + .055 * R(), t = .032 + .012 * R(), ty = R(), brk = R() < .06, h = Fz.h * (brk ? .7 + .14 * R() : .91 + .13 * R()), hw = w / 2, k = .6 + .55 * R(), hu = R() - .5, tone = [k * (1 + .1 * hu), k, k * (1 - .14 * hu)], y1 = .24 + .12 * R(), rows = [[-hw, 0, hw, 0, .5 + .2 * R()], [-hw, y1, hw, y1, 1]];
    if (brk || ty < .4) rows.push([-hw, h - (brk ? .12 : .045) * R(), hw, h - (brk ? .12 : .045) * R(), brk ? .9 : 1.1]); else if (ty < .72) { const ap = (R() - .5) * w * .3; rows.push([-hw, h - .075, hw, h - .075, 1.04], [ap, h, ap, h, 1.15]); } else rows.push([-hw, h - .045, hw, h - .045, 1.04], [-hw + .035, h, hw - .035, h, 1.14]);
    const m = mat4((R() - .5) * .014, 0, zS - (i + .5) * pitch + (R() - .5) * .02, (R() - .5) * .06, (R() - .5) * (R() < .15 ? .1 : .04), (R() - .5) * .03);
    put('plank', G.boxUV(plank(rows, t, tone), { off: [R() * 3, R() * 3] }).applyMatrix4(m));
    for (const y of [.38, 1.04]) if (y < h - .1) for (const dz of w > .16 ? [-.035, .035] : [(R() - .5) * .04]) put('nail', new THREE.CircleGeometry(.008, 5).rotateY(PI / 2).translate(t / 2 + .0025, y + (R() - .5) * .03, dz).applyMatrix4(m)); }
  for (const y of [.38, 1.04]) put('post', G.boxUV(G.rbox(.05, .09, len, .008, 1).translate(-.045, y, zS - len / 2), { swap: true }));   // cross rails on the west side
  for (let z = zS - 1.3; z > Fz.z1; z -= 2.6) put('post', G.boxUV(G.rbox(.1, 1.28, .1, .01, 1).translate(-.12, .64, z)));
  put('post', G.boxUV(G.rbox(.2, 1.56, .2, .012, 1).translate(Y.TEA.x, .78, Y.TEA.z))); put('post', G.boxUV(G.rbox(.36, .05, .36, .012, 1).translate(Y.TEA.x, 1.58, Y.TEA.z)));   // post with a flat top (top y = 1.605)
  put('post', G.boxUV(G.rbox(.16, 1.15, .16, .012, 1).translate(0, .575, GA.z0 + .08))); put('post', G.boxUV(G.rbox(.21, .04, .21, .01, 1).translate(0, 1.17, GA.z0 + .08)));
  // low gate: light slats with gaps, two rails, a diagonal brace, wrought hinges and a latch; hinge axis at the post TEA
  const gate = new THREE.Group(), zh = GA.z1 + .12, Lg = GA.z0 - .03 - zh, gw = [], gi = [], np = Math.floor(Lg / .15); gate.position.set(0, 0, zh);
  for (let i = 0; i < np; i++) { const h = GA.h - .06 - .02 * R(); gw.push(G.boxUV(G.rbox(.026, h, .088, .01, 1).translate(0, .06 + h / 2, (i + .5) * Lg / np), { off: [R() * 3, R() * 3] })); }
  for (const y of [.25, .72]) gw.push(G.boxUV(G.rbox(.03, .07, Lg, .008, 1).translate(-.028, y, Lg / 2), { swap: true }));
  gw.push(G.boxUV(G.rbox(.026, .06, Math.hypot(Lg - .1, .47), .008, 1), { swap: true }).applyMatrix4(mat4(-.028, .485, Lg / 2, 0, -Math.atan2(.47, Lg - .1))));
  for (const y of [.25, .72]) gi.push(new THREE.BoxGeometry(.012, .045, .34).translate(-.049, y, .15), new THREE.CylinderGeometry(.018, .018, .1, 8).translate(-.05, y, -.02));
  for (let i = 0; i < np; i++) for (const y of [.25, .72]) gi.push(new THREE.CircleGeometry(.007, 5).rotateY(PI / 2).translate(.016, y + (R() - .5) * .02, (i + .5) * Lg / np));
  gi.push(new THREE.BoxGeometry(.014, .05, .2).translate(-.05, .72, Lg - .06), new THREE.TorusGeometry(.035, .008, 6, 12).rotateY(PI / 2).translate(-.06, .66, Lg - .12));
  gate.add(G.mesh(G.merge(gw), M.wood({ col: '#b8946a', boards: 2, tile: .9, worn: .15, seed: 8, gap: .004, n: 512 })), G.mesh(G.merge(gi), M.iron(.5))); group.add(gate);
  return gate;
}

// ── BUILDING KIT: walls are drawn in the facade plane (u = along the wall, y = up, w = thickness; outer face at w = th) ──────────────
const face = (B, th, k) => k === 'S' ? { m: mat4(0, 0, B.z1 - th), u0: B.x0, u1: B.x1 } : k === 'N' ? { m: mat4(0, 0, B.z0 + th, PI), u0: -B.x1, u1: -B.x0 }
  : k === 'E' ? { m: mat4(B.x1 - th, 0, 0, PI / 2), u0: -B.z1, u1: -B.z0 } : { m: mat4(B.x0 + th, 0, 0, -PI / 2), u0: B.z0, u1: B.z1 };
const arch = (c, y0, w, hr, K = THREE.Path) => { const s = new K(); s.moveTo(c - w / 2, y0); s.lineTo(c + w / 2, y0); s.lineTo(c + w / 2, y0 + hr); s.absarc(c, y0 + hr, w / 2, 0, PI, false); s.lineTo(c - w / 2, y0); return s; };
const ext = (shape, holes, th) => { shape.holes = holes; return new THREE.ExtrudeGeometry(shape, { depth: th, bevelEnabled: false, curveSegments: 14 }); };
const strip = (put, k, f, th, uA, uB, yA, yB, proud) => put(k, G.boxUV(G.rbox(uB - uA, yB - yA, proud + .04, .02, 1).translate((uA + uB) / 2, (yA + yB) / 2, th + proud / 2 - .02).applyMatrix4(f.m)));
// stains and dirt: a plane 1.2 cm in front of the facade (w = distance from the wall plane), texture with alpha; flip = dirt rises from the ground (splash at the plinth)
const stain = (put, k, f, w, uA, uB, yA, yB, flip = false) => { const g = new THREE.PlaneGeometry(uB - uA, yB - yA).translate((uA + uB) / 2, (yA + yB) / 2, w), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uA + (uB - uA) * uv.getX(i)) / 3.2, flip ? 1 - uv.getY(i) : uv.getY(i)); put(k, g.applyMatrix4(f.m)); };
// downpipe: vertical pipe (axis x, z), clamps every 2.2 m, outlet bend at the bottom toward +Z
function downpipe(put, k, x, z, y0, y1, r = .055) { put(k, new THREE.CylinderGeometry(r, r, y1 - y0, 8).translate(x, (y0 + y1) / 2, z)); put(k, G.tube([[x, y0 + .05, z], [x, y0 - .1, z + .04], [x, y0 - .2, z + .2]], r, 8));
  for (let y = y0 + .8; y < y1 - .2; y += 2.2) put(k, G.rbox(.2, .05, .15, .01, 1).translate(x, y, z - .02)); }
// arched window: glass, frame, glazing bars, sill; ring = brick arch, mould = plaster surround
function win(put, f, th, c, y0, w, hr, { nv = 2, dy = .8, ring = null, mould = null } = {}) {
  const r = w / 2, zf = th - .16, add = (k, g) => put(k, g.applyMatrix4(f.m)), bar = (bw, bh, x, y) => new THREE.BoxGeometry(bw, bh, .05).translate(x, y, zf);
  add('glass', new THREE.ShapeGeometry(arch(c, y0, w, hr, THREE.Shape), 14).translate(0, 0, zf - .02));
  add('frame', bar(.07, hr, c - r + .035, y0 + hr / 2)); add('frame', bar(.07, hr, c + r - .035, y0 + hr / 2)); add('frame', bar(w, .07, c, y0 + .035)); add('frame', bar(w, .06, c, y0 + hr));
  add('frame', new THREE.TorusGeometry(r - .035, .035, 6, 18, PI).translate(c, y0 + hr, zf));
  for (let i = 1; i <= nv; i++) { const dx = -r + i * w / (nv + 1), hh = hr + Math.sqrt(r * r - dx * dx) - .03; add('frame', bar(.04, hh, c + dx, y0 + hh / 2)); }
  for (let y = y0 + dy; y < y0 + hr - .3; y += dy) add('frame', bar(w, .04, c, y));
  add('stone', G.rbox(w + .36, .12, .3, .015, 1).translate(c, y0 - .06, th + .05));
  if (ring) add(ring, new THREE.RingGeometry(r, r + .32, 20, 1, 0, PI).translate(c, y0 + hr, th + .012));
  if (mould) { add(mould, new THREE.TorusGeometry(r + .08, .07, 6, 18, PI).translate(c, y0 + hr, th)); for (const s of [-1, 1]) add(mould, new THREE.BoxGeometry(.15, hr, .12).translate(c + s * (r + .08), y0 + hr / 2, th)); }
}
// gate leaf: local x from the hinge (0) to sg · wd; frame, board infill with a cross brace, glazing at the top (glaze = share of the height), strap hinges
function leaf(put, m, wd, ht, sg, { glaze = .62, kw = 'door' } = {}) {
  const add = (k, g) => put(k, k === kw ? G.boxUV(g.applyMatrix4(m)) : g.applyMatrix4(m)), cx = sg * wd / 2, T = .09, st = .17, yp = ht * (1 - glaze);
  for (const x of [st / 2, wd - st / 2]) add(kw, G.rbox(st, ht, T, .012, 1).translate(sg * x, ht / 2, 0));
  for (const y of [st / 2, yp, ht - st / 2]) add(kw, G.rbox(wd, st, T, .012, 1).translate(cx, Math.min(y, ht - st / 2), 0));
  add(kw, new THREE.BoxGeometry(wd - st, yp - st / 2, .04).translate(cx, yp / 2 + st / 4, 0));
  for (const s of [-1, 1]) add(kw, new THREE.BoxGeometry(Math.hypot(wd - 2 * st, yp - st), .13, .1).rotateZ(s * Math.atan2(yp - st, wd - 2 * st)).translate(cx, yp / 2 + st / 4, 0));
  if (glaze > 0) { add('sky', new THREE.BoxGeometry(wd - 2 * st, ht - yp - st, .02).translate(cx, (yp + ht) / 2, 0));
    for (let i = 1; i < 3; i++) add(kw, new THREE.BoxGeometry(.05, ht - yp - st, .07).translate(sg * (st + i * (wd - 2 * st) / 3), (yp + ht) / 2, 0));
    for (let j = 1; j < 4; j++) add(kw, new THREE.BoxGeometry(wd - 2 * st, .05, .07).translate(cx, yp + j * (ht - yp - st / 2) / 4, 0)); }
  for (const y of [ht * .12, ht * .5, ht * .88]) add('iron', new THREE.BoxGeometry(.5, .09, T + .03).translate(sg * .25, y, 0));
}
// dark interior: a box turned inside out, walls and roof cast shadow on it (light enters only through the gate and the windows)
function shell(group, cx, cz, w, h, d) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(cx, h / 2 + .03, cz), new THREE.MeshStandardMaterial({ color: '#22201e', roughness: 1, side: THREE.BackSide, envMapIntensity: .22 })); m.receiveShadow = true; group.add(m); }

// ── WEST HALL: white plaster, tall arched windows, low metal saddle roof, open gate ─────────────────────────────────
function hall(group, put) {
  const H = Y.HALL, th = .45, w = H.x1 - H.x0, d = H.z1 - H.z0, cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2, rise = 2.8, [g0, g1, gh] = H.gate, R = rng(18);
  for (const k of 'SNEW') { const f = face(H, th, k), gab = k === 'S' || k === 'N', S = k === 'S', top = gab ? [[f.u1, H.h], [(f.u0 + f.u1) / 2, H.h + rise], [f.u0, H.h]] : [[f.u1, H.h], [f.u0, H.h]];
    const base = S ? [[f.u0, 0], [g0, 0], [g0, gh], [g1, gh], [g1, 0], [f.u1, 0]] : [[f.u0, 0], [f.u1, 0]];
    const cs = S ? [-16.1, -13.2, -3.75] : gab ? [0, 1, 2].map(i => f.u0 + w * (i + .5) / 3) : [0, 1, 2, 3].map(i => f.u0 + d * (i + .5) / 4), ww = gab ? 1.5 : 1.6;
    put('plaster', ext(poly([...base, ...top]), cs.map(c => arch(c, 2.3, ww, 3.3)), th).applyMatrix4(f.m));
    for (const c of cs) win(put, f, th, c, 2.3, ww, 3.3, { mould: 'trim' });
    for (const [a, b] of S ? [[f.u0 - .08, g0 - .25], [g1 + .25, f.u1 + .08]] : [[f.u0 - .08, f.u1 + .08]]) strip(put, 'stone', f, th, a, b, 0, .75, .08);        // plinth
    for (const [a, b] of [[f.u0 - .1, f.u0 + .7], [f.u1 - .7, f.u1 + .1]]) strip(put, 'trim', f, th, a, b, .75, H.h, .1);                                          // corner pilasters
    if (!gab) for (let i = 1; i < 4; i++) strip(put, 'trim', f, th, f.u0 + d * i / 4 - .3, f.u0 + d * i / 4 + .3, .75, H.h, .1);
    strip(put, 'trim', f, th, f.u0 - .16, f.u1 + .16, H.h - .5, H.h - .12, .16);                                                                               // cornice
    if (S) { strip(put, 'trim', f, th, g0 - .25, g1 + .25, gh, gh + .32, .1); strip(put, 'trim', f, th, g0 - .25, g0, 0, gh, .1); strip(put, 'trim', f, th, g1, g1 + .25, 0, gh, .1);
      for (const s of [-1, 1]) { const px = cx + s * (w / 2 - .35), pz = H.z1 + .175, gx = cx + s * (w / 2 + .65); downpipe(put, 'zinc', px, pz, .5, 7.7);                 // downpipes at the corners, swan neck to the gutter
        put('zinc', G.tube([[gx, 8.2, H.z1 + .4], [gx - s * .06, 8.02, H.z1 + .38], [px + s * .32, 7.86, pz + .08], [px, 7.68, pz]], .055, 8)); } }
    stain(put, 'stainP', f, th + .012, f.u0 + .7, f.u1 - .7, 6.56, H.h - .5);                                                                               // stains under the cornice and under the sills, green plinth
    for (const c of cs) stain(put, 'stainP', f, th + .012, c - ww / 2 - .12, c + ww / 2 + .12, 1.15, 2.18);
    for (const [a, b] of S ? [[f.u0, g0 - .3], [g1 + .3, f.u1]] : [[f.u0, f.u1]]) stain(put, 'stainG', f, th + .094, a, b, 0, .6, true); }
  // roof: two metal planes with an overhang, ridge cap, roof lights
  const a = Math.atan2(rise, w / 2), t = .14, Ls = (w / 2 + .55) / Math.cos(a), len = d + 1;
  for (const s of [-1, 1]) { const m = mat4(cx + s * (Math.cos(a) * Ls / 2 + Math.sin(a) * t / 2), H.h + rise - Math.sin(a) * Ls / 2 + Math.cos(a) * t / 2, cz, 0, 0, -s * a);
    put('roofA', G.boxUV(new THREE.BoxGeometry(Ls, t, len)).applyMatrix4(m));
    for (let i = -1; i <= 1; i++) { const lx = -s * (Ls / 2 - 2.6); put('frame', new THREE.BoxGeometry(1.8, .1, 2.9).translate(lx, t / 2 + .03, i * 5.6).applyMatrix4(m)); put('sky', new THREE.BoxGeometry(1.56, .1, 2.66).translate(lx, t / 2 + .05, i * 5.6).applyMatrix4(m)); } }
  put('roofA', G.boxUV(G.rbox(.6, .1, len, .03, 1)).translate(cx, H.h + rise + t + .01, cz));
  for (const s of [-1, 1]) put('zinc', new THREE.CylinderGeometry(.09, .09, len, 10).rotateX(PI / 2).translate(cx + s * (w / 2 + .65), 8.24, cz));                // eaves gutters
  // gate leaves swung outward
  for (const sg of [1, -1]) leaf(put, mat4(sg > 0 ? g0 : g1, 0, H.z1 + .07, -sg * 1.75), (g1 - g0) / 2 - .02, gh - .02, sg);
  // interior: dark, crane runway with bridge and hook, shelves at the back wall
  shell(group, cx, cz, w - 2 * th - .04, H.h - .1, d - 2 * th - .04);
  for (const s of [-1, 1]) { const x = cx + s * (w / 2 - th - .4); put('dim', new THREE.BoxGeometry(.3, .45, d - 1.6).translate(x, 6.3, cz)); for (let i = 0; i < 5; i++) put('dim', new THREE.BoxGeometry(.32, 6.1, .32).translate(x + s * .02, 3.05, H.z0 + 1.6 + i * (d - 3.2) / 4)); }
  const hx = (g0 + g1) / 2, hz = H.z1 - 5;
  put('crane', new THREE.BoxGeometry(w - 2 * th - .5, .7, .6).translate(cx, 6.9, hz)); put('crane', new THREE.BoxGeometry(.8, .5, .8).translate(hx, 6.4, hz)); put('crane', new THREE.BoxGeometry(.32, .4, .2).translate(hx, 4.5, hz));
  put('dim', new THREE.CylinderGeometry(.025, .025, 1.5, 6).translate(hx, 5.4, hz));
  for (const x of [-15, -10.5, -6]) { const z = H.z0 + th + .6; for (const y of [.5, 1.6, 2.7, 3.8]) { put('dim', new THREE.BoxGeometry(3.6, .07, .8).translate(x, y, z)); if (y < 3) for (let j = 0; j < 3; j++) { const bh = .35 + .4 * R(); put('crane', new THREE.BoxGeometry(.5 + .4 * R(), bh, .5).translate(x - 1.2 + j * 1.2 + (R() - .5) * .3, y + .035 + bh / 2, z)); } }
    for (const sx of [-1.8, 1.8]) for (const zParam of [-.36, .36]) put('dim', new THREE.BoxGeometry(.08, 3.9, .08).translate(x + sx, 1.95, z + zParam)); }
}

// ── TRACTOR FACTORY: red brick, five gables of a sawtooth roof (the middle one taller, with a tractor silhouette above the arched gate), chimney ─────────────
function factory(group, put) {
  const B = Y.FACTORY, C = Y.CHIMNEY, th = .5, d = B.z1 - B.z0, cz = (B.z0 + B.z1) / 2, k0 = (B.x1 - B.x0) / 30, bw = [5.5, 5.5, 8, 5.5, 5.5].map(x => x * k0), RISE = [3, 3, 4.4, 3, 3], cum = [0]; bw.forEach(x => cum.push(cum.at(-1) + x));
  const par = .35, top = B.h + par, gr = 2.5, gs = 3.4, gx = B.x0 + cum[2] + bw[2] / 2;
  for (const k of 'SNEW') { const f = face(B, th, k), zig = k === 'S' || k === 'N', S = k === 'S', s = new THREE.Shape(), gu = f.u0 + cum[2] + bw[2] / 2; s.moveTo(f.u0, 0);
    if (S) { s.lineTo(gu - gr, 0); s.lineTo(gu - gr, gs); s.absarc(gu, gs, gr, PI, 0, true); s.lineTo(gu + gr, 0); }
    s.lineTo(f.u1, 0); s.lineTo(f.u1, top);
    if (zig) for (let i = 4; i >= 0; i--) { s.lineTo(f.u0 + cum[i] + bw[i] / 2, top + RISE[i]); s.lineTo(f.u0 + cum[i], top); } else s.lineTo(f.u0, top);
    const cs = zig ? [0, 1, 3, 4].map(i => f.u0 + cum[i] + bw[i] / 2) : [0, 1, 2, 3, 4].map(i => f.u0 + d * (i + .5) / 5), ww = zig ? 2.6 : 2.2, hr = 2.6;
    put('brick', ext(s, cs.map(c => arch(c, 1.5, ww, hr)), th).applyMatrix4(f.m));
    for (const c of cs) win(put, f, th, c, 1.5, ww, hr, { nv: 3, dy: .65, ring: 'ring' });
    for (const u of zig ? cum.slice(1, 5).map(c => f.u0 + c) : [1, 2, 3, 4].map(i => f.u0 + d * i / 5)) strip(put, 'brick', f, th, u - .38, u + .38, .8, top, .14);       // piers
    for (const [a, b] of [[f.u0 - .14, f.u0 + .55], [f.u1 - .55, f.u1 + .14]]) strip(put, 'brick', f, th, a, b, .8, top, .14);
    for (const [a, b] of S ? [[f.u0 - .2, gu - gr], [gu + gr, f.u1 + .2]] : [[f.u0 - .2, f.u1 + .2]]) strip(put, 'stone', f, th, a, b, 0, .8, .2);                       // stone plinth
    for (const [a, b] of zig ? [[f.u0, f.u0 + cum[2]], [f.u0 + cum[3], f.u1]] : [[f.u0, f.u1]]) strip(put, 'stone', f, th, a, b, B.h - .15, B.h + .1, .08);              // band at the eaves
    for (const [a, b] of zig ? [[f.u0 + .55, f.u0 + cum[2] - .38], [f.u0 + cum[3] + .38, f.u1 - .55]] : [[f.u0 + .55, f.u1 - .55]]) stain(put, 'stainB', f, th + .012, a, b, 5.8, B.h - .15);     // dark stains under the cornice
    for (const [a, b] of S ? [[f.u0, gu - gr - .6], [gu + gr + .6, f.u1]] : [[f.u0, f.u1]]) stain(put, 'stainM', f, th + .214, a, b, 0, .62, true);                                           // mud splash on the plinth
    if (!zig) put('stone', G.rbox(f.u1 - f.u0 + .3, .12, th + .2, .02, 1).translate((f.u0 + f.u1) / 2, top + .06, th / 2).applyMatrix4(f.m));
    else for (let i = 0; i < 5; i++) for (const sg of [-1, 1]) { const hf = bw[i] / 2;                                                                               // stone copings of the gables
      put('stone', G.rbox(Math.hypot(hf, RISE[i]) + .16, .14, th + .16, .02, 1).applyMatrix4(mat4(f.u0 + cum[i] + hf + sg * hf / 2, top + RISE[i] / 2 + .06, th / 2, 0, 0, -sg * Math.atan2(RISE[i], hf))).applyMatrix4(f.m)); }
    if (!S) continue;
    // arched gate: brick arch, keystone, transom, glazed fanlight with rays, two board leaves open outward
    const fm = g => g.applyMatrix4(f.m);
    for (let i = 1; i < 5; i++) { const x = B.x0 + cum[i], z = B.z1 + .2; downpipe(put, 'iron', x, z, 1.15, top - .22); put('iron', G.rbox(.36, .32, .26, .02, 1).translate(x, top - .08, z + .02)); }   // downpipes from the valleys of the sawtooth roof: hopper and cast-iron pipe on a pier
    put('ring', fm(new THREE.RingGeometry(gr, gr + .45, 28, 1, 0, PI).translate(gu, gs, th + .012))); put('stone', fm(G.rbox(.55, .75, .16, .02, 1).translate(gu, gs + gr + .22, th + .05)));
    put('frame', fm(new THREE.BoxGeometry(2 * gr, .22, .24).translate(gu, gs, th / 2)));
    const hs = new THREE.Shape(); hs.absarc(gu, gs, gr, 0, PI, false); put('glass', fm(new THREE.ShapeGeometry(hs, 20).translate(0, 0, th / 2 - .02)));
    for (let j = 1; j < 6; j++) put('frame', fm(new THREE.BoxGeometry(.06, gr, .08).translate(0, gr / 2, 0).rotateZ(j * PI / 6 - PI / 2).translate(gu, gs, th / 2)));
    put('frame', fm(new THREE.TorusGeometry(gr * .5, .035, 6, 20, PI).translate(gu, gs, th / 2))); put('frame', fm(new THREE.TorusGeometry(gr - .04, .05, 6, 24, PI).translate(gu, gs, th / 2)));
    for (const sg of [1, -1]) leaf(put, mat4(gu - sg * gr, 0, B.z1 + .08, -sg * 1.85), gr - .03, gs - .12, sg, { glaze: 0, kw: 'fdoor' });
    // black silhouette of a crawler tractor on the middle gable (no lettering)
    const E = [], sh = pts => E.push(new THREE.ShapeGeometry(poly(pts))), circ = (x, y, r) => { const c = new THREE.Shape(); c.absarc(x, y, r, 0, 2 * PI, false); E.push(new THREE.ShapeGeometry(c, 16)); };
    const stad = (r, K) => { const q = new K(); q.moveTo(-1.1, .4 - r); q.lineTo(1.1, .4 - r); q.absarc(1.1, .4, r, -PI / 2, PI / 2, false); q.lineTo(-1.1, .4 + r); q.absarc(-1.1, .4, r, PI / 2, 1.5 * PI, false); return q; };
    const tr = stad(.4, THREE.Shape); tr.holes = [stad(.27, THREE.Path)]; E.push(new THREE.ShapeGeometry(tr, 12));
    circ(-1.1, .4, .21); circ(1.1, .4, .21); for (const x of [-.55, 0, .55]) circ(x, .26, .11);
    sh([[-1.25, .76], [1.2, .76], [1.2, 1.5], [-.2, 1.5], [-.2, 1.3], [-1.25, 1.3]]); sh([[1.2, .8], [1.4, .8], [1.4, 1.6], [1.2, 1.6]]); sh([[.5, 1.5], [.62, 1.5], [.62, 2.08], [.5, 2.08]]);
    sh([[-1.22, 1.3], [-1.05, 1.3], [-1, 1.78], [-1.22, 1.78]]); sh([[-1.5, 2.12], [-.02, 2.12], [-.02, 2.24], [-1.5, 2.24]]); sh([[-1.42, 1.3], [-1.34, 1.3], [-1.34, 2.12], [-1.42, 2.12]]);
    sh([[-.2, 1.5], [-.12, 1.5], [-.12, 2.12], [-.2, 2.12]]); sh([[-.78, 1.3], [-.72, 1.3], [-.6, 1.72], [-.66, 1.72]]);
    put('black', fm(G.merge(E).scale(1.15, 1.15, 1).translate(gu, 6.8, th + .03))); }
  // sawtooth roof: each bay has two planes and strip roof lights; no roof light around the chimney
  const t = .14, len = d - 2 * th + .1;
  for (let i = 0; i < 5; i++) { const hf = bw[i] / 2, a = Math.atan2(RISE[i], hf), Ls = Math.hypot(hf, RISE[i]), xr = B.x0 + cum[i] + hf, yr = B.h + RISE[i];
    for (const s of [-1, 1]) { const mx = xr + s * (Math.cos(a) * Ls / 2 - Math.sin(a) * t / 2), m = mat4(mx, yr - Math.sin(a) * Ls / 2 - Math.cos(a) * t / 2, cz, 0, 0, -s * a);
      put('roofB', G.boxUV(new THREE.BoxGeometry(Ls, t, len)).applyMatrix4(m));
      for (let j = -1; j <= 1; j++) { if (Math.hypot(mx - C.x, cz + j * 7.2 - C.z) < 3.2) continue;
        put('frame', new THREE.BoxGeometry(Ls * .5 + .2, .1, 4.4).translate(0, t / 2 + .03, j * 7.2).applyMatrix4(m)); put('sky', new THREE.BoxGeometry(Ls * .5, .1, 4.2).translate(0, t / 2 + .05, j * 7.2).applyMatrix4(m)); } }
    put('roofB', G.boxUV(G.rbox(.4, .12, len, .03, 1)).translate(xr, yr + .03, cz)); }
  shell(group, (B.x0 + B.x1) / 2, cz, B.x1 - B.x0 - 2 * th - .04, B.h - .1, d - 2 * th - .04);
  // chimney: square base through the roof, tapered shaft with two cornices, steel bands, sooty mouth
  const prof = [[1.3, 0], [1.26, 11.6], [.86, C.h - 1.7], [.99, C.h - 1.55], [.99, C.h - 1.2], [.88, C.h - 1.05], [.88, C.h - .7], [1.03, C.h - .55], [1.03, C.h], [.72, C.h], [.72, C.h - .5]], lg = G.lathe(prof, 28), pa = lg.attributes.position, ua = lg.attributes.uv;
  for (let i = 0; i < pa.count; i++) ua.setXY(i, Math.floor(i / prof.length) / 28 * 7.2, pa.getY(i));
  put('brick', lg.translate(C.x, 0, C.z)); put('brick', G.boxUV(G.rbox(3.2, 11.6, 3.2, .03, 1).translate(C.x, 5.8, C.z))); put('stone', G.rbox(3.5, .3, 3.5, .03, 1).translate(C.x, 11.75, C.z));
  put('black', new THREE.CircleGeometry(.72, 20).rotateX(-PI / 2).translate(C.x, C.h - .5, C.z));
  for (const y of [14.5, 17.5, 20.5]) put('iron', new THREE.TorusGeometry(1.27 - .4 * (y - 11.6) / (C.h - 13.3), .035, 6, 28).rotateX(PI / 2).translate(C.x, y, C.z));
  return { gx };
}

// ── HORIZON: three layers into depth. Near forest (118–160 m: dark, with gaps, white birch trunks at the edge), wooded hills (240–560 m: blue-green, trees on the slopes), far hills (620–1300 m: pale blue) ─────────────
function horizon(group) {
  const R = rng(41), HZ = [.40, .56, .72], blobG = det => { const ico = new THREE.IcosahedronGeometry(1, det); ico.deleteAttribute('uv'); ico.deleteAttribute('normal'); const g = mergeVertices(ico), p = g.attributes.position, vc = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 1.6 * (fbm(x * 2.6 + 3, y * 2.6 + z * 1.9 + 5, 3) - .44), sh = (.4 + .6 * sst(-.6, .9, y)) * (.7 + .6 * sst(.8, 1.25, k)); p.setXYZ(i, x * k, y * k * (y < 0 ? .7 : 1), z * k); vc.set([sh, sh, sh], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(vc, 3)); g.computeVertexNormals(); return g; };
  const cone = new THREE.ConeGeometry(1, 2.6, 7, 3).translate(0, 1.3, 0); { const q = cone.attributes.position, cc = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) cc.fill(.5 + .2 * q.getY(i), i * 3, i * 3 + 3); cone.setAttribute('color', new THREE.BufferAttribute(cc, 3)); }
  const near = [], far = [], con = [], trunk = [], green = k => [.055 + .07 * k, .16 + .13 * k, .035 + .03 * R()];
  const tree = (x, z, H, i) => { const k = R(); if (R() < .22) con.push([x, 0, z, 0, 0, H * .17, H / 2.6, H * .17, .045 + .03 * k, .12 + .05 * k, .065]); else { const w = H * (.22 + .08 * R()); near.push([x, H * .43, z, i * 2.4, 0, w, H * .57, w, ...green(k)]); } };
  for (let row = 0; row < 4; row++) { const r0 = 118 + row * 13, n = Math.round(2 * PI * r0 / 5.2);
    for (let i = 0; i < n; i++) { const a = (i + R()) / n * 2 * PI, cs = Math.cos(a), sn = Math.sin(a), r = r0 + 44 * (fbm(cs * 1.8 + 5, sn * 1.8 + 5, 3) - .5) + (R() - .5) * 9, H = 10.5 + 6.5 * R() + row * 1.3;
      if (fbm(cs * 3.1 + 11, sn * 3.1 + 4, 3) < .37) continue;                                                             // gap in the forest: the wooded hills show through it
      tree(sn * r, -cs * r, H, i);
      if (row === 0 && R() < .4) { const rb = r - 5.5 - 3 * R(), hb = 8 + 4 * R(); trunk.push([sn * rb, hb * .3, -cs * rb, 0, 0, .14, hb * .6, .14, .86, .85, .8]); near.push([sn * rb, hb * .74, -cs * rb, i, 0, hb * .2, hb * .3, hb * .2, .17, .34, .07]); } } }
  for (let c = 0; c < 16; c++) { const a = R() * 2 * PI, r = 62 + R() * 44, cx = Math.sin(a) * r, cz = -Math.cos(a) * r, n = 3 + Math.floor(R() * 5); if (cx > -44 && cx < 60 && cz > -68 && cz < 30) continue; for (let i = 0; i < n; i++) tree(cx + (R() - .5) * 15, cz + (R() - .5) * 15, 8 + 6 * R(), i); }   // copses in the fields
  const RING = [[240, 560, 26, 58, [.17, .31, .27], [.25, .40, .42], 3], [620, 1300, 90, 165, [.40, .53, .66], [.50, .63, .78], 8]], hillH = (q, a) => q[2] + (q[3] - q[2]) * fbm(Math.cos(a) * 2.2 + q[6], Math.sin(a) * 2.2 + q[6] * 1.7, 4);
  const hillY = (q, a, r) => hillH(q, a) * Math.sin(PI * Math.pow(Math.min(1, Math.max(0, (r - q[0]) / (q[1] - q[0]))), .7));
  for (let i = 0; i < 620; i++) { const a = R() * 2 * PI, r = 262 + 110 * R(), H = 15 + 9 * R(), g = mixc(green(R()), HZ, .46 + .12 * (r - 262) / 110), w = H * (.3 + .1 * R()); far.push([Math.sin(a) * r, hillY(RING[0], a, r) + H * .3, -Math.cos(a) * r, i, 0, w, H * .55, w, g[0], g[1], g[2]]); }
  const tm = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .35, vertexColors: true });
  scat(group, blobG(2), tm, near); scat(group, blobG(1), tm, far); scat(group, cone, tm, con); scat(group, new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ roughness: .8, envMapIntensity: .4 }), trunk);
  const hp = [], hc = [], hi = [], SEG = 120; let base = 0;
  for (const q of RING) { const [r0, r1, , h1, ca, cb] = q;
    for (let i = 0; i <= SEG; i++) { const a = i / SEG * 2 * PI, sn = Math.sin(a), cs = Math.cos(a), Hh = hillH(q, a);
      for (let j = 0; j <= 6; j++) { const f = j / 6, r = r0 + (r1 - r0) * f, y = Hh * Math.sin(PI * Math.pow(f, .7)), c = mixc(ca, cb, y / h1); hp.push(sn * r, y, -cs * r); hc.push(c[0], c[1], c[2]);
        if (i < SEG && j < 6) { const k = base + i * 7 + j; hi.push(k, k + 1, k + 7, k + 1, k + 8, k + 7); } } }
    base = hp.length / 3; }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); hg.setIndex(hi); hg.computeVertexNormals();
  group.add(new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .5, side: THREE.DoubleSide })));
}

// birches [x, z, height]: around the yards, in the gap between the hall and the factory, behind the factory (tops in the valleys of the roof) and into depth east and west; not in a 12 m strip around the fence south of z = -12 and not over the yards
const BIRCH = [[-27, 6, 10.5], [-29.5, -3.5, 9], [-26.5, -11.5, 11.5], [-30.5, -21, 10], [-24.5, -29, 9.5], [-15, -38.5, 11], [-7.5, -40.5, 9.5], [-21.5, -36.5, 10], [-.5, -40, 10.5], [-3.5, -46, 12],
  [38.5, -21, 11], [40.5, -9, 9.5], [38, 2, 10.5], [41.5, 11, 9], [39.5, -33, 12], [38, -46, 10], [-19, 19.5, 10], [21, 20, 10.5],
  [.9, -36.6, 9.5], [.3, -49.5, 12.5], [-1.3, -55.5, 11], [1.7, -61.5, 13.5], [8, -58, 14.5], [15, -60, 16], [22, -58.5, 14], [29, -61, 16.5], [36.5, -57.5, 14],
  [45, -27, 12.5], [47.5, -14, 11], [46, -2, 12], [49, 8, 10.5], [44, -40, 13], [53, -20, 13.5], [56, -6, 12],
  [-36, 1, 12], [-38, -14, 11.5], [-35.5, -27, 12.5], [-41, -6, 13], [-30, -40, 12], [-11, -47, 12.5], [-20, -48, 13.5]];
// shrubs [x, z, radius] at the birch groups and at the edges (outside the yards)
const SHRUB = [[-25, 2, .8], [-28.5, -7, .7], [-25.5, -15.5, .9], [-20, -34.8, .7], [-1, -36.6, .8], [2.6, -40.5, .7], [37, -27, .9], [38.6, -14, .8], [37.5, -4, .7], [39, 6.5, .9], [36.6, -39, .8], [-24.6, 10, .7], [-28, -25, .8], [42, -20, .9]];

export async function build(ctx) {
  const group = new THREE.Group(), bag = {}, put = (k, g) => { (bag[k] ||= []).push(g); return g; };
  ground(group, put); const gate = fence(group, put); hall(group, put); const fa = factory(group, put); horizon(group); const tufts = greens(group, BIRCH);
  const fw = M.wood({ col: '#8a7a66', boards: 4, tile: .8, worn: .6, seed: 5, gap: .004 }).clone(); fw.vertexColors = true; fw.envMapIntensity = 1;
  const st = stainT(), stainM = (hex, op) => ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: hex, map: st, transparent: true, opacity: op, depthWrite: false, roughness: 1, envMapIntensity: .4 }));
  const mats = { plank: fw, post: M.wood({ col: '#a8845c', boards: 2, tile: 1.2, worn: .1, seed: 6, gap: .004, n: 512 }), brick: std(brickT()), plaster: std(plasterT()), trim: M.matte('#e7e4dd', .75), stone: M.matte('#b3ab9e', .9),
    ring: M.matte(P.brickD, .9), frame: M.matte('#3b4047', .5), glass: M.glass(ctx), sky: M.paint('#31445a', { rough: .1 }), roofA: std(seamT(P.hallRoof), { metalness: .3 }), roofB: std(seamT(P.roof), { metalness: .2 }),
    door: M.wood({ col: P.hallDoor, boards: 6, tile: 1.5, worn: .2, seed: 9, n: 512 }), fdoor: M.wood({ col: '#6a5a45', boards: 6, tile: 1.6, worn: .5, seed: 10, n: 512 }), black: M.matte('#151413', .6), dim: M.matte('#4a4438', .9), crane: M.matte('#6b5a2a', .8), iron: M.iron(.5),
    nail: M.iron(.6), zinc: new THREE.MeshStandardMaterial({ color: '#8c9399', metalness: .7, roughness: .42, envMapIntensity: 1 }), stainP: stainM('#6b6256', .55), stainB: stainM('#1d1411', .85), stainG: stainM('#46502a', .8), stainM: stainM('#4d301f', .9) };
  for (const k in bag) { const dec = k.startsWith('stain'), m = G.mesh(G.merge(bag[k]), mats[k]); if (k === 'glass' || k === 'nail' || dec) m.castShadow = false; if (dec) m.renderOrder = 2; group.add(m); }
  // birches and shrubs: crown and branches from kit/foliage (young tree), white bark with black marks, stakes hidden
  const fo = await F.build(ctx, { trees: BIRCH.map(([x, z, h], i) => ({ x, z, h, r: h * (.22 + .05 * hash(i, 3, 1)), kind: 'young', grate: false, seed: 300 + i * 7 })), shrubs: SHRUB.map(([x, z, r], i) => ({ x, z, r, seed: 500 + i * 5 })), parent: group });
  const bark = fo.group.children[1], bt = birchT(); bark.material.map = bt.map; bark.material.normalMap = bt.normalMap; bark.material.roughness = .7; bark.material.needsUpdate = true; if (fo.group.children[2]) fo.group.children[2].visible = false;
  // chimney smoke
  const C = Y.CHIMNEY, sm = plume(ctx, { pos: [C.x, C.h + .4, C.z], dir: [.9, 2.2, -.2], n: 34, life: 10, r0: .9, r1: 6.5, spread: .5, dens: .55, lit: [1, .97, .94], dark: [.3, .3, .36], seed: 3 }); group.add(sm.mesh);
  ctx.scene.add(group);
  let own = null, meshes = 0, tris = 0; group.traverse(o => { if (o.isMesh && o.visible) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } });
  const H = Y.HALL, GA = Y.GATE;
  return { group, gate, stats: { meshes, tris: Math.round(tris), birches: BIRCH.length, tufts, foliage: fo.stats },
    set({ t } = {}) { if (t == null) return; fo.set({ t }); if (!own) sm.U.uTime = own = { value: t }; own.value = t; },
    anchors: { chimneyTop: [C.x, C.h, C.z], gateCenter: [0, GA.h / 2, (GA.z0 + GA.z1) / 2], gateTop: [0, GA.h, (GA.z0 + GA.z1) / 2], teaTop: [Y.TEA.x, 1.605, Y.TEA.z],
      hallGate: [(H.gate[0] + H.gate[1]) / 2, 0, H.z1], factoryGate: [fa.gx, 0, Y.FACTORY.z1],
      stands: { tiger: [Y.TIGER.x, 0, Y.TIGER.z, Y.TIGER.yaw], t34: Y.T34.map(s => [s.x, 0, s.z, s.yaw]), tractor: [Y.TRACTOR.x, 0, Y.TRACTOR.z, Y.TRACTOR.yaw], kv2: [Y.KV2.x, 0, Y.KV2.z, Y.KV2.yaw],
        tripod: [Y.TRIPOD.x, 0, Y.TRIPOD.z], hero: [Y.HERO0.x, 0, Y.HERO0.z] } } };
}

// ── demo ?m=sets/factory_yard: the sheet stage (world/showcase.js) with the yard's own cameras; views listed in the header ──
export async function demo(ctx) {
  await import('../world/states_war.js');
  const { showcase } = await import('../world/showcase.js'), w = await build(ctx), sh = (cx, cz, half = 42) => ({ cx, cz, half, dist: 110 });
  const box = new THREE.Box3(new THREE.Vector3(-34, 0, -56), new THREE.Vector3(36, 24, 17)), V = (pos, look, fov, shadow, o = {}) => ({ pos, look, fov, shadow, ...o });
  const SHEET = [V([-14, 13, 26], [6, 2, -14], 52, sh(2, -10, 46)), V([36, 5.5, 22], [7, 4, -22], 52, sh(10, -10, 46)), V([-24, 32, -92], [4, 2, -30], 50, sh(0, -40, 50)), V([16, 68, 44], [5, 0, -16], 42, sh(4, -16, 50))];
  const REF = [[[.8, 1.25, 4.7], [2.6, 1.7, 1.2], 64], [[-.9, 10.2, 8.6], [6.3, 1, -4.6], 58], [[-.35, 1.5, 9.4], [0, 1.3, 3], 50], [[3, .9, 3], [6, .1, -3], 55], [[1.2, 1.3, 8.2], [3.4, 0, 5.2], 50], [[-.4, 10.6, 9.4], [6.3, 1, -4.6], 58], [[-.9, 1.9, 8.6], [-2.45, 2.3, .4], 60]];
  const views = [...REF.map(([p, l, f]) => V(p, l, f, sh(2, -8))),
    V([2.4, 1.35, 6.6], [0, .85, 3.1], 46, sh(0, 2, 12), { set: () => { w.gate.rotation.y = 1.25; } }),
    V([13, 2, -11], [23.5, 9.5, -32], 58, sh(20, -28, 26)), V([-8, 1.7, -5], [-8, 2.6, -16], 50, sh(-8, -14, 24)), V([.8, 1.25, 4.7], [2.6, 1.7, 1.2], 64, sh(2, -8), { state: 'war_dawn' })];
  const sc = await showcase(ctx, w.group, { box, state: 'yard_spring', ground: false, figure: false, strip: ['war_dawn', 'war_night', 'yard'], views, onView: () => { w.gate.rotation.y = 0; } });
  for (let i = 0; i < 4; i++) Object.assign(sc.views[i], SHEET[i]);
  for (let i = 4; i < 7; i++) Object.assign(sc.views[i], SHEET[0]);
  // smoke and wind: the before/after views (7–13) run at the time of the reference view they copy (0–6), so the smoke matches
  return { ...sc, update(t) { sc.update(t); w.set({ t: t >= 7 && t < 14 ? t - 7 : t }); } };
}