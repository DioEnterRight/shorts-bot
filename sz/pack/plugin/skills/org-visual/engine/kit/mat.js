// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/mat.js: shared materials and shapes. Every world and prop module takes its materials from here, so the whole world matches (one palette, one gloss, one texture scale).
// Look: clean 3D with real proportions, PBR, small bevels that catch the light, saturated color areas. No cartoon look, no outlines.
// Everything is deterministic (seeded rng, no Math.random). Textures are baked once and cached by key. Exports: material factories (M.*), shape helpers (G.*), bake(), demo(ctx).
//   import * as M from '../kit/mat.js';
//   M.paint('#12688c', { rough, coat, coatRough, metal, env, deep })   glossy lacquer (vehicle bodies): MeshPhysicalMaterial with a clear coat
//   M.brass() M.copper() M.steel() M.iron() M.soot() M.rust()      metals
//   M.glass(ctx)                            dark glossy window glass (transparent, keeps the alpha of the target)
//   M.wood({ col, boards, tile, painted, paintCol, seed, worn, rot })   plank wall / floor: color + normal map; UV = METERS / tile (use G.boxUV or your own UVs in meters)
//   M.timber(col)                           beam, post (one plank, coarse grain)
//   M.burlap() M.coal() M.sandMat() M.rope() M.matte(hex, rough)
//   G.rbox(w, h, d, r)                      box with beveled edges (r about 1-3 cm catches the light)
//   G.boxUV(geo, { swap, off })             UV in meters from the dominant axis of the normal (the texture has the same density everywhere)
//   G.lathe(profile, seg)                   shape of revolution from a profile [[r, y], ...]
//   G.tube(points, r, seg, closed)          tube along a curve through points [[x, y, z], ...]
//   G.merge([geo, ...])                     merges geometries (fewer draw calls)
//   G.put(mesh, x, y, z, rx, ry, rz)        position and rotation in one line
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, vnoise, hash2, rng } from '../core/util.js';

const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const C = h => new THREE.Color(h);
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ── texture baking: fn(u, v) -> [r, g, b, height, roughness?] (sRGB color 0-1, height 0-1); n = texture size in px, strength = normal-map strength, rep = repeat, rough = also bake a roughness map; returns { map, normalMap, roughnessMap } ───
export function bake(n, fn, { strength = 2.4, rep = [1, 1], rough = false } = {}) {
  const H = new Float32Array(n * n), cd = new Uint8ClampedArray(n * n * 4), rd = rough ? new Uint8ClampedArray(n * n * 4) : null;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = fn(x / n, y / n), i = y * n + x; H[i] = p[3];
    cd[i * 4] = p[0] * 255; cd[i * 4 + 1] = p[1] * 255; cd[i * 4 + 2] = p[2] * 255; cd[i * 4 + 3] = 255;
    if (rd) { const r = (p[4] ?? .8) * 255; rd[i * 4] = rd[i * 4 + 1] = rd[i * 4 + 2] = r; rd[i * 4 + 3] = 255; } }
  const nd = new Uint8ClampedArray(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, l = H[y * n + (x + n - 1) % n], r = H[y * n + (x + 1) % n], u = H[((y + n - 1) % n) * n + x], d = H[((y + 1) % n) * n + x];
    const nx = (l - r) * strength, ny = (u - d) * strength, k = 1 / Math.hypot(nx, ny, 1);
    nd[i * 4] = (nx * k * .5 + .5) * 255; nd[i * 4 + 1] = (-ny * k * .5 + .5) * 255; nd[i * 4 + 2] = (k * .5 + .5) * 255; nd[i * 4 + 3] = 255; }
  const mk = (data, srgb) => { const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { map: mk(cd, true), normalMap: mk(nd, false), roughnessMap: rd ? mk(rd, false) : null };
}
const rgb = h => { const c = C(h).convertLinearToSRGB(); return [c.r, c.g, c.b]; };   // hex -> sRGB 0-1 (color for baked texture data)
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
// seamless noise with period p (u, v in 0-1)
const pn = (u, v, p, s = 0) => { const f = (x, y) => fbm(x * p + s, y * p + s * 1.7, 4); const a = f(u, v), b = f(u - 1, v), c = f(u, v - 1), d = f(u - 1, v - 1); return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; };

// ── METALS AND PAINT ────────────────────────────────────────────────────────────────────────────────────────────────────
const HUE = { '#12688c': '#0d6c7a' };   // color remap: the peacock blue '#12688c' of the hero is shifted toward turquoise, because in sunlight under a blue sky it drifted toward cobalt
// paint: the color is darkened (deep = .58) so it does not wash out to pastel in sunlight; the gloss and sky reflections come from a clear coat (like car paint)
export const paint = (hex, { rough = .3, coat = 1, coatRough = .07, metal = 0, env = 1.5, deep = .58 } = {}) => memo(`paint${hex}${rough}${coat}${metal}${deep}`, () =>
  new THREE.MeshPhysicalMaterial({ color: C(HUE[hex] || hex).multiplyScalar(deep), roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: coatRough, envMapIntensity: env }));
export const brass = (rough = .2) => memo('brass' + rough, () => new THREE.MeshStandardMaterial({ color: C('#efc468'), metalness: 1, roughness: rough, envMapIntensity: 1.5 }));
export const copper = (rough = .28) => memo('copper' + rough, () => new THREE.MeshStandardMaterial({ color: C('#d0723e'), metalness: 1, roughness: rough, envMapIntensity: 1.35 }));
export const steel = (rough = .3) => memo('steel' + rough, () => new THREE.MeshStandardMaterial({ color: C('#c6cad2'), metalness: 1, roughness: rough, envMapIntensity: 1.25 }));
export const iron = (rough = .5) => memo('iron' + rough, () => new THREE.MeshStandardMaterial({ color: C('#232429'), metalness: .75, roughness: rough, envMapIntensity: 1 }));
export const soot = () => memo('soot', () => new THREE.MeshPhysicalMaterial({ color: C('#101013'), metalness: .3, roughness: .5, clearcoat: .45, clearcoatRoughness: .25, envMapIntensity: 1.25 }));   // smokebox, chimney: matte black with a slight sheen
export const rust = () => memo('rust', () => { const t = bake(256, (u, v) => { const n = pn(u, v, 7, 3), c = mixc(rgb('#6b3a22'), rgb('#3a2a24'), n); return [...c, n, .85]; }, { strength: 1.4 });
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .85, metalness: .4 }); });
export function glass(ctx) { return memo('glass', () => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: C('#26323c'), roughness: .06, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.8, opacity: .62, transparent: true }))); }
export const lampGlow = (k = 1) => memo('glow' + k, () => new THREE.MeshBasicMaterial({ color: new THREE.Color(9 * k, 6.4 * k, 2.6 * k) }));   // emissive (blooms): headlamp glass, lantern flame

// ── WOOD ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// planks run along V (vertically). tile = side of the texture in meters (UV in meters / tile). boards = number of planks across the texture width.
// painted = 0-1 (paint: 1 = fresh, .6 = worn, 0 = bare wood); worn = darker, greyed wood.
export function woodTex({ col = '#a98a63', boards = 8, seed = 1, painted = 0, paintCol = '#9c3a2c', worn = .35, n = 1024, gap = .028 } = {}) {
  return memo(`wood${col}${boards}${seed}${painted}${paintCol}${worn}${n}${gap}`, () => { const base = rgb(col), pc = rgb(paintCol), R = rng(seed * 977 + 13), tone = [], off = [];
    for (let i = 0; i < boards; i++) { tone.push(.82 + R() * .34); off.push(R() * 9); }
    return bake(n, (u, v) => { const bu = u * boards, bi = Math.floor(bu) % boards, f = bu - Math.floor(bu), edge = Math.min(f, 1 - f);
      const g1 = vnoise(bu * 9 + off[bi] * 7, v * 3.1 + off[bi]), g2 = vnoise(bu * 31 + off[bi] * 3, v * 5.3 + 2), grain = g1 * .6 + g2 * .4;   // grain: noise stretched along the plank
      const knot = sst(.82, .97, vnoise(bu * 1.7 + off[bi] * 5, v * 6.5 + off[bi] * 2)), big = pn(u, v, 3, seed + 4);
      let c = mul(base, tone[bi] * (.80 + grain * .34) * (1 - knot * .45) * (.90 + big * .2));
      const grey = (c[0] + c[1] + c[2]) / 3; c = mixc(c, [grey * .92, grey * .93, grey * .97], worn * (.5 + big * .7));   // greying
      let h = .55 + grain * .22 - knot * .15;
      if (painted > 0) { const chip = sst(painted - .18, painted + .1, pn(u, v, 11, seed + 9) * .8 + grain * .35 + (1 - sst(0, .12, edge)) * .25);   // the paint chips off at the edges and along the grain
        const pcv = mul(pc, tone[bi] * .12 + .9 - big * .1 + grain * .06); c = mixc(pcv, c, chip); h += (1 - chip) * .06; }
      const gp = sst(gap, gap * .25, edge); c = mul(c, 1 - gp * .82); h -= gp * .5;   // gap between planks
      const nail = Math.min(Math.hypot(f - .5, (v * 4 % 1) - .5) * 1, 1); if (edge > .2 && Math.hypot((f - .5) * 1, ((v * 2 + bi * .37) % 1 - .08) * (boards / 2)) < .035) { c = mul(c, .45); h -= .1; }
      return [c[0], c[1], c[2], h, painted > 0 ? .62 : .86]; }, { strength: 3.2, rough: true }); });
}
export function wood(o = {}) { const k = JSON.stringify(o); return memo('woodm' + k, () => { const t = woodTex(o), tile = o.tile ?? 2.4, rot = o.rot ?? 0;
    const mk = x => { if (!x) return null; const y = x.clone(); y.needsUpdate = true; y.repeat.set(1 / tile, 1 / tile); y.rotation = rot; return y; };
    return new THREE.MeshStandardMaterial({ map: mk(t.map), normalMap: mk(t.normalMap), roughnessMap: mk(t.roughnessMap), roughness: 1, metalness: 0, normalScale: new THREE.Vector2(.9, .9), envMapIntensity: .7 }); }); }
// beam, sill, post: one plank across the width, grain along V
export const timber = (col = '#6e5640', { tile = 1.2, worn = .3, seed = 5 } = {}) => wood({ col, boards: 2, tile, worn, seed, gap: .004 });

// ── CLOTH, LOOSE MATERIALS ──────────────────────────────────────────────────────────────────────────────────────────────
export const burlap = () => memo('burlap', () => { const b = rgb('#927c5c'), t = bake(512, (u, v) => { const wx = Math.sin(u * Math.PI * 2 * 48), wy = Math.sin(v * Math.PI * 2 * 48), w = wx * wy * .5 + .5, n = pn(u, v, 6, 2), st = pn(u, v, 3, 7);
    const c = mul(b, .62 + w * .34 + n * .22 - sst(.55, .8, st) * .22); return [c[0], c[1], c[2], w * .7 + n * .3, .95]; }, { strength: 3.4, rep: [2.5, 2.5] });
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .95, metalness: 0, envMapIntensity: .5 }); });
export const coal = () => memo('coal', () => new THREE.MeshStandardMaterial({ color: C('#101013'), roughness: .42, metalness: .25, envMapIntensity: 1.1, flatShading: true }));
export const sandMat = () => memo('sand', () => { const b = rgb('#dcc08a'), t = bake(256, (u, v) => { const n = pn(u, v, 24, 5), m = pn(u, v, 4, 1); const c = mul(b, .86 + n * .2 + m * .08); return [c[0], c[1], c[2], n, .95]; }, { strength: 1.6, rep: [4, 4] });
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .95, metalness: 0 }); });
export const rope = () => memo('rope', () => new THREE.MeshStandardMaterial({ color: C('#8a744e'), roughness: .9 }));
export const matte = (hex, rough = .85) => memo('matte' + hex + rough, () => new THREE.MeshStandardMaterial({ color: C(hex), roughness: rough, metalness: 0, envMapIntensity: .7 }));

// ── SHAPES ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const G = {
  rbox(w, h, d, r = .02, seg = 2) { return new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)); },
  // UV in meters: u, v = the two axes perpendicular to the dominant component of the normal; swap exchanges u and v, off shifts them (M.wood materials use repeat 1 / tile)
  boxUV(geo, { swap = false, off = [0, 0] } = {}) { const p = geo.attributes.position, nr = geo.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i)), az = Math.abs(nr.getZ(i)); let u, v;
      if (ax >= ay && ax >= az) { u = z; v = y; } else if (ay >= az) { u = x; v = z; } else { u = x; v = y; }
      if (swap) [u, v] = [v, u]; uv[i * 2] = u + off[0]; uv[i * 2 + 1] = v + off[1]; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo; },
  lathe(profile, seg = 40) { const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg); g.computeVertexNormals(); return g; },
  tube(points, r = .02, seg = 10, closed = false, tension = .5) { const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', tension); return new THREE.TubeGeometry(c, Math.max(8, points.length * 10), r, seg, closed); },
  merge(list) { return mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g), false); },
  put(o, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; },
  // mesh with shadows (cast + receive) and position / rotation in one line
  mesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; return m; },
};
export { THREE, rng, fbm, vnoise, hash2, sst, rgb, mixc, mul, pn, memo };

// demo: ?m=kit/mat = material samples in the studio (one sphere + one box per material)
export async function demo(ctx) {
  const st = await (await import('../world/studio.js')).build(ctx, { size: 1.6 });
  const mats = [paint('#12688c'), paint('#a3122c'), brass(), copper(), steel(), iron(), soot(), wood({ col: '#a98a63' }), wood({ col: '#8a6a4a', painted: .7, paintCol: '#9c3a2c' }), timber(), burlap(), coal(), sandMat(), rust()];
  mats.forEach((m, i) => { const x = (i % 5 - 2) * .8, z = -Math.floor(i / 5) * .9 + .6;
    const s = G.mesh(new THREE.SphereGeometry(.2, 48, 24), m, x - .12, .2, z); const b = G.mesh(G.boxUV(G.rbox(.3, .5, .3, .02)), m, x + .2, .25, z - .1, 0, .5, 0); ctx.scene.add(s, b); });
  ctx.setCam([0, 2.3, 3.6], [0, .2, -.2], 40); ctx.setFocus(4, { max: 0 });
  return { dur: 1, update() { ctx.setCam([0, 2.3, 3.6], [0, .2, -.2], 40); } };
}
