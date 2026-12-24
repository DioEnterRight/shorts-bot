// lib/aged.js: surfaces with age on them, taken by name. CC0 scans (lib/tex/, SOURCES.md) where a scan beats code, code for the metals, paints, marble and tiles, and one shared ageing layer over all.
//   import { surfaces } from '../lib/aged.js';   const S = await surfaces(ctx);      (one set per page: every module that asks gets the same objects; S.<name>.clone() for a variant of your own)
//   S.<name>     brass satin nickel copper steel blued iron cast_iron rusty_iron galvanized · oak oak_dark walnut pine_raw timber_weathered planks_oiled · marble plaster brick concrete stone tile_floor lino_check
//                asphalt_wet tar pavement clay · enamel_white enamel_black celluloid rubber leather cotton kraft paper notes pressed_tin foliage · glass glass_old · slot (a dark gap)
//   S.paint(hex, { wear: .3, gloss: .6 })        painted metal: soft gloss, chipped to dark steel at the edges
//   S.paint_wood(hex, { wear: .3, gloss: .4 })   painted timber: the grain shows through, bare wood at worn edges
//   S.relief(base, texture)                      copy of a material whose normal, grime and polish follow a relief picture (blender/relief.py: R, G = normal, B = height, A = cavity)
//   S.planks(base, { w: .13, len: 2.4, gap: .004, bevel: .005, tone: .3 })   copy of a wood or paint as boards along V: every board with its own piece of the scan and its own tone, rounded lighter edges, dark
//                                                joints (floors, counter tops, wainscot). len 0 = no butt joints. S.planks_oiled = the shop floor
//   S.mirror(mesh or [meshes], { base: .035, edge: .6, blur: .025 })           the engine's planar reflection on level surfaces (tile_floor, asphalt_wet, marble): all meshes at one height; → { on(true|false) }.
//                                                One height at a time in the whole scene: switching one on switches the others off
// UVs are METRES (G.boxUV, blender/shapes.py). Wood grain runs along V, as in kit/mat.js: a lying board turns its uv a quarter (swap / turned). Brushing on `satin` runs along U.
// Vertex attribute aAge = [ao, edge], 0..1: grime where ao is low, wear and a thin light line where edge is high. Geometry without aAge counts as open and unworn.
// Base colours are kept near grey on purpose: the grade adds about 1.3 times saturation.
import * as THREE from 'three';
import { rng } from '../core/util.js';

// every scan with the first 12 characters of its sha256 (tests/test_aged_textures.py): a changed picture is a changed library
export const TEX = {
  'asphalt_col.jpg': '9b251152f2e0', 'asphalt_nor.jpg': 'f5dbf9d94e8f', 'brick_col.jpg': 'b786c6cd18f3', 'brick_id.jpg': '4f2bdbb44f49',
  'brick_nor.jpg': 'adbd5ae99d35', 'concrete_col.jpg': 'd08d10e7ec53', 'concrete_nor.jpg': 'c16ac7a19305', 'concrete_rough.jpg': '6ae6f81aced2',
  'leather_col.jpg': '3e23c4033965', 'leather_nor.jpg': '9b8535d689ff', 'linen_col.jpg': '16584f8415ce', 'linen_nor.jpg': 'b5fef28bce50',
  'oak_col.jpg': '81cb384f01cc', 'pavement_col.jpg': '925bf488cf1e', 'pavement_nor.jpg': '896d69439def', 'pine_col.jpg': 'a32669c99efa',
  'pine_nor.jpg': 'f73896dd33b0', 'plaster_col.jpg': 'e35224b9ce99', 'plaster_nor.jpg': '8e053892c2ea', 'rust_col.jpg': 'ed20370448b7',
  'rust_nor.jpg': '1fc9e21aad27', 'rust_rough.jpg': '14cce66bd98d', 'walnut_col.jpg': '620b8aa61283', 'weathered_col.jpg': '5642e0ff90e3',
  'weathered_nor.jpg': '0a927bb6c4da', 'worn_nor.jpg': 'a12b2a9ff275', 'worn_rough.jpg': '1b950dc46f72',
};

// ── the ageing layer: one patch for Standard and Physical materials ─────────────────────────────────────────────────
const V_PARS = `#include <common>
attribute vec4 aAge; varying vec2 vAge; varying vec3 vAP; varying vec2 vAU;
#ifdef AG_MIRROR
varying vec4 vAR; varying float vAUp; uniform mat4 uReflM;
#endif`;
// a missing attribute reads (0, 0, 0, 1), or what another program left there; ours has z = 0 and is never exactly 0, 0 over a whole triangle that can be seen
const V_BODY = `#include <project_vertex>
vAge = aAge.z > .5 ? vec2(0.) : aAge.xy; vAP = position; vAU = uv; vec4 agW = vec4(transformed, 1.); vec3 agN0 = objectNormal;
#ifdef USE_INSTANCING
vAP += instanceMatrix[3].xyz * 1.37; agW = instanceMatrix * agW; agN0 = mat3(instanceMatrix) * agN0;
#endif
#ifdef AG_MIRROR
vAR = uReflM * modelMatrix * agW; vAUp = normalize(mat3(modelMatrix) * agN0).y;
#endif`;
const F_PARS = `#include <common>
varying vec2 vAge; varying vec3 vAP; varying vec2 vAU;
uniform vec4 uAgK, uAgT, uAgR; uniform vec3 uAgGrime, uAgWear, uAgTar, uAgMap;   // K grime, wear, light edge, scale; T tone, smudge, tarnish, fibre; R roughness of grime, of wear, metalness of wear, coat left on wear
float agH(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float agN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(agH(i), agH(i + vec3(1,0,0)), f.x), mix(agH(i + vec3(0,1,0)), agH(i + vec3(1,1,0)), f.x), f.y), mix(mix(agH(i + vec3(0,0,1)), agH(i + vec3(1,0,1)), f.x), mix(agH(i + vec3(0,1,1)), agH(i + vec3(1,1,1)), f.x), f.y), f.z); }
#ifdef AG_BRICK
uniform sampler2D uAgId;
#endif
#ifdef AG_PLANKS
uniform vec4 uAgP; uniform float uAgPT;
#endif
#ifdef AG_MIRROR
uniform sampler2D uAgRefl; uniform vec4 uAgM; varying vec4 vAR; varying float vAUp;
#endif`;
const F_START = `float agCover = 0., agWet = 0.; vec2 agOff = vec2(0.), agTilt = vec2(0.); float agJoint = 0., agRound = 0., agBoard = .5;
#ifdef AG_PLANKS
{ float bx = vAU.x / uAgP.x, bi = floor(bx), fx = bx - bi, dx = min(fx, 1. - fx) * uAgP.x, by = 0., bk = 0., dy = 9.;
  if (uAgP.y > 0.) { by = vAU.y / uAgP.y + agH(vec3(bi, 3., 1.)); bk = floor(by); dy = min(by - bk, 1. - by + bk) * uAgP.y; }
  agBoard = agH(vec3(bi, bk, 5.)); agOff = vec2(agBoard, agH(vec3(bi, bk, 9.))) * 3.7; float aa = fwidth(vAU.x) + fwidth(vAU.y), g = uAgP.z * .5, d = min(dx, dy);
  agJoint = (1. - smoothstep(g - aa * .5, g + aa * .5, d)) * min(1., uAgP.z / max(aa, 1e-5) + .25); agRound = (1. - smoothstep(g, g + uAgP.w, d)) * (1. - agJoint);
  float k = agRound * .55 * (1. - smoothstep(uAgP.w * .5, uAgP.w * 2., aa)); agTilt = dx < dy ? vec2(fx < .5 ? -k : k, 0.) : vec2(0., by - bk < .5 ? -k : k); }
#endif`;
const F_MAP = `#ifdef USE_MAP
{ vec4 c = textureGrad(map, vMapUv + agOff, dFdx(vMapUv), dFdy(vMapUv)); if (uAgMap.z < .5) { c.rgb *= 2.; c.rgb = mix(vec3(1.), mix(vec3(dot(c.rgb, vec3(.2126, .7152, .0722))), c.rgb, uAgMap.y), uAgMap.x); } diffuseColor.rgb *= max(c.rgb, 0.); }
#endif`;
const F_ROUGH = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
roughnessFactor *= textureGrad(roughnessMap, vRoughnessMapUv + agOff, dFdx(vRoughnessMapUv), dFdy(vRoughnessMapUv)).g;
#endif`;
const F_AGE = `#include <metalnessmap_fragment>
{ vec2 age = vAge.x + vAge.y < .0005 ? vec2(1., 0.) : vAge; float occ = 1. - age.x, ed = age.y; vec3 q = vAP * uAgK.w;
#ifdef AG_RELIEF
  { vec4 rl = texture2D(normalMap, vNormalMapUv); occ = max(occ, (1. - rl.a) * .95); ed = max(ed, smoothstep(.5, .95, rl.b) * .6 * rl.a); }
#endif
  float n0 = agN(q * 2.1), n1 = agN(q * 8.3 + 3.), n2 = agN(q * 27. + 7.), n3 = agN(q * 95. + 1.), px = length(fwidth(vAP)) * uAgK.w; n3 = mix(n3, .5, smoothstep(.004, .012, px)); n2 = mix(n2, .5, smoothstep(.014, .04, px));
  float blot = n0 * .5 + n1 * .32 + n2 * .18;
#ifdef AG_BRICK
  { vec3 it = texture2D(uAgId, vAU).rgb; vec2 ce = floor((vAU - vec2((it.r - .5) * .3, (it.g - .5) * .1)) * 64. + .5); float h1 = agH(vec3(ce, 2.)), h2 = agH(vec3(ce, 8.)), fd = it.b * (1. - smoothstep(.012, .035, fwidth(vAU.x) + fwidth(vAU.y)));
    diffuseColor.rgb *= mix(vec3(1.), mix(.6, 1.42, h1 * h1 * .5 + h1 * .5) * mix(vec3(.90, .86, 1.0), vec3(1.10, 1.02, .88), h2), fd);
    vec3 mo = uAgTar * clamp(.45 + .4 * dot(diffuseColor.rgb, vec3(1.)) / max(dot(diffuse, vec3(1.)), .01), .4, 1.25); diffuseColor.rgb = mix(mo, diffuseColor.rgb, smoothstep(.15, .7, it.b)); }
#endif
#ifdef AG_WOOD
  { float w = fwidth(vAU.x) + .15 * fwidth(vAU.y), fb = agN(vec3((vAU.x + agOff.x) * 620., (vAU.y + agOff.y) * 7., 0.)) - .5, f2 = agN(vec3((vAU.x + agOff.x) * 150., (vAU.y + agOff.y) * 2.2, 4.)) - .5;
    float k = fb * (1. - smoothstep(.0006, .002, w)) + f2 * .9 * (1. - smoothstep(.003, .008, w)); diffuseColor.rgb *= 1. + k * uAgT.w; roughnessFactor *= 1. - k * .35; }
#endif
  diffuseColor.rgb *= 1. + uAgT.x * (blot - .5) * 2.; roughnessFactor *= 1. + uAgT.y * (n1 * .45 + n0 * .3 + n2 * .25 - .5) * 2.;
  float ta = clamp(smoothstep(.46, .72, blot) * .75 + occ * .9 - ed * .8, 0., 1.) * uAgT.z; diffuseColor.rgb *= mix(vec3(1.), uAgTar, ta); roughnessFactor += .14 * ta;
#ifdef AG_PLANKS
  diffuseColor.rgb *= (1. + (agBoard - .5) * 2. * uAgPT) * (1. + .5 * agRound) * mix(1., .16, agJoint); roughnessFactor = mix(roughnessFactor, .95, agJoint); occ = max(occ, agJoint * .5);
#endif
  float li = smoothstep(.2, .85, ed) * uAgK.z; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.45 + .012, li); roughnessFactor *= 1. - .3 * li;
  float we = smoothstep(.34, .72, ed + (n2 * .55 + n3 * .45 - .5) * .85) * smoothstep(.02, .3, ed) * uAgK.y;
  diffuseColor.rgb = mix(diffuseColor.rgb, uAgWear * (.8 + .4 * n3), we); roughnessFactor = mix(roughnessFactor, uAgR.y, we); metalnessFactor = mix(metalnessFactor, uAgR.z, we);
  float gr = smoothstep(.2, .95, occ * 1.15 + (n1 * .5 + n2 * .5 - .5) * .5) * uAgK.x;
  diffuseColor.rgb = mix(diffuseColor.rgb, uAgGrime * (.75 + .5 * n2), gr); roughnessFactor = mix(roughnessFactor, uAgR.x, gr); metalnessFactor *= 1. - .85 * gr;
#ifdef AG_WET
  { float p = agN(vAP * vec3(.75, 1., .75)) * .62 + agN(vAP * 2.3 + 9.) * .26 + n1 * .12; agWet = smoothstep(.51, .60, p); diffuseColor.rgb *= mix(1., .55, agWet); roughnessFactor = mix(roughnessFactor * mix(.7, 1., smoothstep(.2, .47, 1. - p)), .035, agWet); }
#endif
  agCover = max(gr, we * uAgR.w); roughnessFactor = clamp(roughnessFactor, .03, 1.); }`;
const F_NORMAL = `#ifdef USE_NORMALMAP_TANGENTSPACE
{ vec3 geo = normal, mapN = textureGrad(normalMap, vNormalMapUv + agOff, dFdx(vNormalMapUv), dFdy(vNormalMapUv)).xyz * 2. - 1.;
#ifdef AG_RELIEF
  mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy)));
#endif
  mapN.xy = mapN.xy * normalScale * (1. - agJoint) + agTilt; normal = normalize(tbn * mapN); normal = normalize(mix(normal, geo, agWet * .93)); }
#endif`;
const F_OUT = `#ifdef AG_MIRROR
{ float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.), rk = 1. - smoothstep(.22, .75, roughnessFactor);
  vec2 ru = vAR.xy / vAR.w + (normal.xy - normalize(vNormal).xy) * .22; float bl = uAgM.z * mix(.35, 1.6, roughnessFactor), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5, w = 0.; vec3 r = vec3(0.);
#ifdef AG_TILES
  { vec2 id = floor(vAU / AG_TILES); ru += (vec2(agH(vec3(id, 1.)), agH(vec3(id, 6.))) - .5) * .012; }
#endif
  for (int i = -7; i <= 7; i++) { float f = (float(i) + j) / 7., a = exp(-f * f * 2.2); r += min(texture2D(uAgRefl, clamp(ru + vec2(sin(float(i) * 2.4 + j * 3.) * bl * .5, f * bl), .002, .998)).rgb, vec3(10.)) * a; w += a; }
  float k = clamp(uAgM.x + uAgM.y * pow(1. - nv, 3.6), 0., 1.) * rk * smoothstep(.9, .99, vAUp) * uAgM.w; outgoingLight = outgoingLight * (1. - .55 * k) + r / w * k; }
#endif
#ifdef AG_GLASS
{ float fr = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.2), s = clamp(dot(totalSpecular, vec3(.3, .5, .2)), 0., 1.), a = min(.8, diffuseColor.a + .42 * fr), a2 = a + (1. - a) * s; outgoingLight = (totalDiffuse * mix(1., .5, fr) * a + totalSpecular) / max(a2, .01); diffuseColor.a = a2; }
#endif
#include <opaque_fragment>`;
const LIGHT_END = `#include <lights_fragment_end>
#if defined(AG_LEAF) && NUM_DIR_LIGHTS > 0
reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.25, 1.1, .5) * directionalLights[0].color * max(0., .25 - dot(normal, directionalLights[0].direction)) * .1;
#endif
#ifdef AG_WOOD   // the room light knows no walls: at a flat angle a board would mirror a bright window through them
{ float f = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.); reflectedLight.indirectSpecular *= mix(1., .3, f * f); }
#endif
#ifdef AG_MIRROR
reflectedLight.indirectSpecular *= 1. - uAgM.w * smoothstep(.9, .99, vAUp);
#endif`;

const C = h => new THREE.Color(h), V4 = a => new THREE.Vector4(...a), V3 = a => new THREE.Vector3(...a);
// o: { grime, wear, line, scale, tone, smudge, tarnish, fibre, gCol, wCol, tCol, gRough, wRough, wMetal, coatOff, map: [contrast, saturation, raw], is: ['WOOD', …], more: { uniform: value } }
function uniforms(o) {
  return { uAgK: { value: V4([o.grime ?? .6, o.wear ?? .3, o.line ?? .5, o.scale ?? 1]) }, uAgT: { value: V4([o.tone ?? .1, o.smudge ?? .15, o.tarnish ?? 0, o.fibre ?? .3]) }, uAgR: { value: V4([o.gRough ?? .85, o.wRough ?? .5, o.wMetal ?? 0, o.coatOff ?? 1]) },
    uAgGrime: { value: C(o.gCol || '#2a231c') }, uAgWear: { value: C(o.wCol || '#cfc4b2') }, uAgTar: { value: C(o.tCol || '#8a6a48') }, uAgMap: { value: V3(o.map || [1, 1, 0]) }, ...(o.more || {}) };
}
function age(m, o, U = uniforms(o), src = m.map?.source) {
  const is = o.is || [], key = 'aged2|' + is.join(','), defs = is.map(d => `#define AG_${d.replace('=', ' ')}\n`).join('');
  m.aged = { o, U };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    const put = (s, list) => list.reduce((x, [a, b]) => { if (!x.includes(a)) throw new Error('aged: no ' + a); return x.replace(a, () => b); }, s);
    sh.vertexShader = defs + put(sh.vertexShader, [['#include <common>', V_PARS], ['#include <project_vertex>', V_BODY]]);
    sh.fragmentShader = defs + put(sh.fragmentShader, [['#include <common>', F_PARS], ['#include <map_fragment>', F_START + '\n' + F_MAP], ['#include <roughnessmap_fragment>', F_ROUGH], ['#include <metalnessmap_fragment>', F_AGE],
      ['#include <normal_fragment_maps>', F_NORMAL], ['#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - agCover;\n#endif'], ['#include <lights_fragment_end>', LIGHT_END], ['#include <opaque_fragment>', F_OUT]]); };
  m.customProgramCacheKey = () => key;
  m.onBeforeRender = () => { if (m.map && m.map.source !== src) U.uAgMap.value.z = 1; };   // a picture of the caller's own is taken as it is
  // a copy keeps its age (three's own clone drops the hook) and has its own numbers
  m.clone = () => age(new m.constructor().copy(m), o, Object.fromEntries(Object.entries(U).map(([k, u]) => [k, { value: k === 'uReflM' || k === 'uAgM' || u.value?.isTexture || !u.value?.clone ? u.value : u.value.clone() }])), src);
  return m;
}
const again = (m, o) => { const c = new m.constructor().copy(m); return age(c, { ...m.aged.o, ...o, is: [...new Set([...(m.aged.o.is || []), ...(o.is || [])])] }); };

// ── pictures made in code ───────────────────────────────────────────────────────────────────────────────────────────
const RND = (() => { const r = rng(4711), a = new Float32Array(65536); for (let i = 0; i < 65536; i++) a[i] = r(); return a; })();
const pv = (x, y, px, py, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = ((xi % px) + px) % px, b = (a + 1) % px, c = ((yi % py) + py) % py, d = (c + 1) % py;
  const w = (i, j) => RND[(i * 131 + j * 7919 + s * 1013) & 65535], p = w(a, c), q = w(a, d); return p + (w(b, c) - p) * u + (q + (w(b, d) - q) * u - p - (w(b, c) - p) * u) * v; };
const fb = (u, v, px, py, s = 0, o = 4) => { let a = .5, t = 0, n = 0; for (let i = 0; i < o; i++) { t += a * pv(u * px, v * py, px, py, s + i); n += a; a *= .5; px *= 2; py *= 2; } return t / n; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// fn(u, v, i) → [height, roughness (0..1), r, g, b (sRGB)]; slope = metres of height per unit × texels per metre
function picture(n, slope, fn, colour) {
  const H = new Float32Array(n * n), nd = new Uint8Array(n * n * 4), rd = new Uint8Array(n * n * 4), cd = colour ? new Uint8Array(n * n * 4) : null;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, p = fn(x / n, y / n, i); H[i] = p[0]; rd[i * 4 + 1] = clamp(p[1]) * 255; rd[i * 4 + 3] = 255; if (cd) { for (let k = 0; k < 3; k++) cd[i * 4 + k] = clamp(p[2 + k]) * 255; cd[i * 4 + 3] = 255; } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, a = (H[y * n + (x + n - 1) % n] - H[y * n + (x + 1) % n]) * slope, b = (H[((y + n - 1) % n) * n + x] - H[((y + 1) % n) * n + x]) * slope, k = 127.5 / Math.hypot(a, b, 1);
    nd[i * 4] = a * k + 127.5; nd[i * 4 + 1] = b * k + 127.5; nd[i * 4 + 2] = k + 127.5; nd[i * 4 + 3] = 255; }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { nor: mk(nd), rough: mk(rd), ...(cd ? { col: mk(cd, true) } : {}) };
}
// a paint is asked for as it should look: the grade and the sun add colour, so it starts a little greyer and darker
const tame = h => { const c = C(h), l = c.r * .2126 + c.g * .7152 + c.b * .0722; return c.lerp(new THREE.Color(l, l, l), .2).multiplyScalar(.88); };
const rgb = h => { const c = C(h).convertLinearToSRGB(); return [c.r, c.g, c.b]; };
// hairlines from use: thin scratches in all directions (most of them along `lean`), as a height field
const hair = (n, count, seed, lean = 0, spread = 3) => { const R = rng(seed), a = new Float32Array(n * n); for (let i = 0; i < count; i++) { let x = R() * n, y = R() * n; const t = lean + (R() - .5) * spread, l = 12 + R() * R() * n * .45, k = .25 + .75 * R() * R(), b = (R() - .5) * .004; let g = t;
  for (let s = 0; s < l; s++) { const f = Math.sin(s / l * Math.PI) * k, j = (((Math.round(y) % n) + n) % n) * n + ((Math.round(x) % n) + n) % n; a[j] = Math.max(a[j], f); g += b; x += Math.cos(g); y += Math.sin(g); } } return a; };
const MADE = {
  handled: () => { const h = hair(512, 170, 5); return picture(512, 1, (u, v, i) => [-h[i] * .09 + fb(u, v, 5, 5, 3, 3) * 1.0, .5 + (fb(u, v, 4, 6, 1) - .5) * .42 + h[i] * .10 + (fb(u, v, 60, 60, 8, 2) - .5) * .06]); },
  brushed: () => { const h = hair(512, 26, 9, 0, .5); return picture(512, 1, (u, v, i) => { const s = fb(u, v, 2, 256, 2, 1); return [s * .3 - h[i] * .12, .5 + (s - .5) * .16 + h[i] * .07]; }); },
  cast: () => picture(512, 1, (u, v) => { const g = fb(u, v, 90, 90, 1, 2), p = fb(u, v, 34, 34, 6, 3); return [g * .85 + p * 1.1 - sst(.68, .8, fb(u, v, 22, 22, 9, 2)) * .5, .5 + (p - .5) * .5]; }),
  hammered: () => { const h = hair(512, 120, 3); return picture(512, 1, (u, v, i) => [fb(u, v, 9, 9, 1, 2) * 5 + fb(u, v, 60, 60, 4, 2) * .4 - h[i] * .25, .5 + (fb(u, v, 12, 12, 7) - .5) * .5]); },
  // zinc flowers: cells that each lie a little differently to the light
  spangle: () => { const N = 13, X = (a, b, s) => RND[((a % N + N) % N * 131 + (b % N + N) % N * 7919 + s * 1013) & 65535]; return picture(512, 1, (u, v) => { const x = u * N, y = v * N, a = Math.floor(x), b = Math.floor(y); let d1 = 9, id = 0, h = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const dx = x - (a + i + X(a + i, b + j, 1)), dy = y - (b + j + X(a + i, b + j, 2)), d = dx * dx + dy * dy; if (d < d1) { d1 = d; id = X(a + i, b + j, 3); h = dx * (X(a + i, b + j, 4) - .5) + dy * (X(a + i, b + j, 5) - .5); } }
    return [h * 1.5 + fb(u, v, 60, 60, 2, 2) * .25, .34 + id * .32 + (fb(u, v, 9, 9, 6) - .5) * .2]; }); },
  peel: () => picture(256, 1, (u, v) => { const s = fb(u, v, 7, 60, 2, 2); return [s * .45 + fb(u, v, 24, 24, 1, 2) * .55, .5 + (s - .5) * .25 + (fb(u, v, 6, 6, 4) - .5) * .25]; }),
  fibre: () => { const h = hair(512, 1500, 21); return picture(512, 1, (u, v, i) => { const m = fb(u, v, 6, 6, 1), f = fb(u, v, 170, 170, 3, 1), k = .735 + (m - .5) * .07 + (f - .5) * .05 - h[i] * .05; return [f * .35 + h[i] * .35 + m, .5, k, k, k]; }, true); },
  marble: () => { const A = rgb('#e9e5dc'), B = rgb('#8f8d8a'), D = rgb('#c9b89a'); return picture(1024, 1, (u, v) => { const w1 = fb(u, v, 3, 3, 1, 5) - .5, w2 = fb(u, v, 4, 4, 11, 5) - .5, d = u + v, ridge = (p, s) => 1 - Math.abs(Math.sin(Math.PI * p + s));
      const a = Math.pow(ridge(2 * d + w1 * 2.6, 0), 14) * sst(.35, .7, fb(u, v, 4, 4, 5, 3)), b = Math.pow(ridge(u * 3 - v * 2 + w2 * 3.4, 1), 26) * .8 * sst(.3, .65, fb(u, v, 5, 5, 8, 3)), c = sst(.45, .8, fb(u, v, 3, 3, 21, 5)) * .28, k = clamp(a * .75 + b * .6 + c), g = clamp(b * .5 + sst(.55, .8, fb(u, v, 4, 4, 31)) * .22);
      return [-(a + b) * .06, .5 + (fb(u, v, 8, 8, 14) - .5) * .4, ...A.map((x, i) => (x + (B[i] - x) * k) * (1 - g) + D[i] * g)]; }, true); },
  tiles: () => floor(1024, 4, .305, ['#283d34', '#b9b098'], '#2e2a24', .0011, .0022, 1), lino: () => floor(1024, 4, .305, ['#3f3a34', '#b9ab8c'], '#2a2622', .0004, .0008, 2),
};
// checkered floor: n × n tiles of `size` metres; every tile has its own tone, a rounded edge, worn corners, scuffs and clouding
function floor(px, n, size, cols, grout, gw, bev, seed) {
  const P = cols.map(rgb), G = rgb(grout), h = hair(px, 260, 40 + seed), R = rng(seed * 77), T = [...Array(n * n)].map(() => [.86 + R() * .24, R(), (R() - .5) * .05]);
  return picture(px, 1, (u, v, i) => { const x = u * n, y = v * n, a = Math.floor(x), b = Math.floor(y), fx = x - a, fy = y - b, t = T[b * n + a], e = Math.min(fx, 1 - fx, fy, 1 - fy) * size, c = Math.max(0, 1 - Math.hypot(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy)) * 9), rag = (fb(u, v, 90, 90, 3, 2) - .5) * .0016 + c * (fb(u, v, 30, 30, 9, 2) - .35) * .006;
    const k = sst(gw - .0004, gw + .0008, e - rag), cl = fb(u, v, 7, 7, 2, 5), sp = sst(.78, .86, fb(u, v, 90, 90, 6, 2)), m = P[(a + b) & 1], tone = t[0] * (.86 + cl * .28) * (1 - sp * .08) + h[i] * .05, ed = 1 - sst(gw, bev * 2.2, e - rag);
    return [sst(0, bev * 1.6, e - rag) * 2.4 + cl * .5 - h[i] * .15 + t[1] * .1, k > .5 ? .30 + (cl - .5) * .30 + h[i] * .25 + sp * .12 + ed * .15 : .95, ...m.map((q, j) => (G[j] * (.7 + cl * .6)) * (1 - k) + (q * tone + t[2] * (j - 1) * .3 + ed * .05) * k)]; }, true);
}

// ── the set ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const SETS = new WeakMap(), made = new Map();
export function surfaces(ctx) { if (!SETS.has(ctx)) SETS.set(ctx, build(ctx)); return SETS.get(ctx); }

async function build(ctx) {
  const L = new THREE.TextureLoader(), T = {};
  await Promise.all(Object.keys(TEX).map(f => new Promise((ok, bad) => L.load(new URL('../tex/' + f, import.meta.url).href, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (f.endsWith('_col.jpg')) t.colorSpace = THREE.SRGBColorSpace; T[f.slice(0, -4)] = t; ok(); }, undefined, () => bad(new Error('aged: no picture tex/' + f))))));
  const at = (t, tile) => { const c = t.clone(); c.repeat.set(1 / (tile[0] ?? tile), 1 / (tile[1] ?? tile)); c.needsUpdate = true; return c; };
  const scan = (name, tile) => at(T[name], tile), code = (name, part, tile) => { if (!made.has(name)) made.set(name, MADE[name]()); return at(made.get(name)[part], tile); };
  const std = (p, o) => age(new THREE.MeshStandardMaterial(p), o), phys = (p, o) => age(new THREE.MeshPhysicalMaterial(p), o), ns = k => new THREE.Vector2(k, k);
  // metal from code: colour, roughness, picture, metres per repeat; the picture's middle roughness is .5
  const metal = (color, rough, kind, tile, o = {}, env = 1.15, bump = 1) => std({ color, metalness: o.metal ?? 1, roughness: rough * 2, envMapIntensity: env, normalMap: code(kind, 'nor', tile), roughnessMap: code(kind, 'rough', tile), normalScale: ns(bump) },
    { grime: .75, wear: .55, line: .55, tone: .13, smudge: .42, tarnish: .75, wMetal: 1, wRough: .22, gRough: .8, ...o });
  const wood = (color, col, tile, rough, o = {}, bump = .5) => std({ color, metalness: 0, roughness: rough / .68, envMapIntensity: .65, map: scan(col, tile), normalMap: scan('worn_nor', .75), roughnessMap: scan('worn_rough', .75), normalScale: ns(bump) },
    { is: ['WOOD'], grime: .7, wear: .5, line: .7, tone: .14, smudge: .12, fibre: .34, gCol: '#17100b', wRough: .6, ...o });
  const mineral = (color, name, tile, rough, o = {}, bump = 1, roughMap) => std({ color, metalness: 0, roughness: roughMap ? rough / .54 : rough, envMapIntensity: .6, map: scan(name + '_col', tile), normalMap: scan(name + '_nor', tile), ...(roughMap ? { roughnessMap: scan(name + '_rough', tile) } : {}), normalScale: ns(bump) },
    { grime: .6, wear: .35, line: .45, tone: .16, smudge: .08, wRough: .85, gCol: '#2b2620', ...o });
  const clear = (color, opacity, rough, o = {}, wave = 0) => ctx.keepAlpha(std({ color, metalness: 0, roughness: rough, opacity, envMapIntensity: 1.25, depthWrite: false, side: THREE.DoubleSide, ...(wave ? { normalMap: code('hammered', 'nor', .55), normalScale: ns(wave) } : {}) }, { is: ['GLASS'], grime: .4, wear: 0, line: 0, tone: 0, smudge: .5, gCol: '#6b6252', ...o }));
  const paint = (hex, { wear = .3, gloss = .6 } = {}) => phys({ color: tame(hex), metalness: 0, roughness: (.72 - gloss * .38) * 2, clearcoat: .15 + gloss * .55, clearcoatRoughness: .42 - gloss * .32, envMapIntensity: 1, normalMap: code('peel', 'nor', .16), roughnessMap: code('peel', 'rough', .16), normalScale: ns(.28), clearcoatNormalMap: code('peel', 'nor', .16), clearcoatNormalScale: ns(.12) },
    { grime: .65, wear: Math.min(1, wear * 1.6), line: .7, tone: .1, smudge: .2, wCol: '#4a4744', wRough: .42, wMetal: .75, gCol: '#1c1712' });
  const paintWood = (hex, { wear = .3, gloss = .4 } = {}) => phys({ color: tame(hex), metalness: 0, roughness: (.8 - gloss * .42) / .68, clearcoat: gloss * .5, clearcoatRoughness: .45 - gloss * .3, envMapIntensity: .9, map: scan('oak_col', 1.2), normalMap: scan('worn_nor', .75), roughnessMap: scan('worn_rough', .75), normalScale: ns(.42) },
    { is: ['WOOD'], map: [.28, 0, 0], grime: .7, wear: Math.min(1, wear * 1.6), line: .75, tone: .1, smudge: .15, fibre: .13, wCol: '#8d7352', wRough: .75, gCol: '#17130f' });
  const S = {}, def = { // made when first asked for
    brass: () => metal('#ab9572', .25, 'handled', .42, { tCol: '#8f6a44', gCol: '#2b1f12', wCol: '#d9bd86' }), satin: () => metal('#a18e6c', .40, 'brushed', .17, { tCol: '#93794f', gCol: '#2b1f12', wCol: '#cfb27c', wRough: .28, smudge: .30, tarnish: .45 }, 1.15, .4),
    nickel: () => metal('#bdb8ae', .2, 'handled', .42, { tCol: '#9a8f7e', gCol: '#2a2722', wCol: '#dcd7cc' }), copper: () => metal('#a07560', .3, 'handled', .42, { tCol: '#7a5648', gCol: '#241712', wCol: '#cf9273' }), steel: () => metal('#a2a4a6', .34, 'brushed', .2, { tCol: '#8b8782', gCol: '#26231f', wCol: '#c9cbcc' }),
    blued: () => metal('#262b35', .3, 'handled', .42, { metal: .9, tCol: '#6d5a4c', gCol: '#15120f', wCol: '#8d9096', wear: .7 }), iron: () => metal('#39383a', .5, 'hammered', .4, { metal: .8, tCol: '#6f5746', gCol: '#1a1613', wCol: '#7d7b79', tarnish: .7 }, 1),
    cast_iron: () => metal('#2c2b2d', .56, 'cast', .22, { metal: .55, tCol: '#80604a', gCol: '#1b1511', wCol: '#6d6a68', wRough: .36, wear: .8, line: .8 }, 1.1), rusty_iron: () => mineral('#553d30', 'rust', 1.1, .78, { map: [1, .8, 0], tone: .25, wear: .55, wCol: '#4b4644', wMetal: .7, wRough: .45, gCol: '#1f130c' }, 1.4),
    galvanized: () => metal('#a3a6a8', .42, 'spangle', .5, { metal: .85, grime: .6, wear: .3, tone: .08, smudge: .2, tarnish: .35, tCol: '#a39c92', gCol: '#3a3631', wCol: '#c2c5c7' }, 1.05, .8),
    oak: () => wood('#836a50', 'oak_col', [1.4, 3.4], .5, { map: [1.15, .8, 0], wCol: '#b89a72' }), oak_dark: () => wood('#4b3726', 'oak_col', [1.4, 3.8], .30, { map: [1.05, .5, 0], wCol: '#85603f' }), walnut: () => wood('#46342a', 'walnut_col', [1.2, 2.8], .4, { map: [1.6, .8, 0], wCol: '#7d5c44' }),
    pine_raw: () => std({ color: C('#9c8a70'), metalness: 0, roughness: .82, envMapIntensity: .6, map: scan('pine_col', .9), normalMap: scan('pine_nor', .9), normalScale: ns(1.1) }, { is: ['WOOD'], map: [1.1, 1, 0], grime: .7, wear: .35, line: .5, tone: .2, fibre: .5, gCol: '#2b2017', wCol: '#c9b08a', wRough: .85 }),
    timber_weathered: () => std({ color: C('#7d7364'), metalness: 0, roughness: .9, envMapIntensity: .5, map: scan('weathered_col', 1), normalMap: scan('weathered_nor', 1), normalScale: ns(1.3) }, { is: ['WOOD'], map: [1.2, 1, 0], grime: .7, wear: .4, line: .5, tone: .2, fibre: .5, gCol: '#1f1a15', wCol: '#a39884', wRough: .9 }),
    marble: () => phys({ color: '#d8d4cc', metalness: 0, roughness: .44, clearcoat: .35, clearcoatRoughness: .12, envMapIntensity: .9, map: code('marble', 'col', 1.6), roughnessMap: code('marble', 'rough', 1.6), normalMap: code('marble', 'nor', 1.6) }, { map: [1, 1, 1], grime: .5, wear: .25, line: .3, tone: .05, smudge: .3, wCol: '#d5cfc4', gCol: '#5a5044' }),
    plaster: () => mineral('#a69c8b', 'plaster', 2.6, .9, { map: [.55, 1, 0], tone: .08, grime: .45, wear: .25, wCol: '#d8d0c0', gCol: '#6b5b46' }, .38), brick: () => mineral('#6e473c', 'brick', 1, .86, { is: ['BRICK'], map: [.75, .5, 0], tCol: '#8b857b', tone: .14, wCol: '#9a6650', wear: .5, more: { uAgId: { value: T.brick_id } } }, 1.35),
    concrete: () => mineral('#8d8a83', 'concrete', 2.4, .8, {}, 1, true), stone: () => mineral('#96908a', 'concrete', 1.3, .84, { map: [1.5, 1, 0], tone: .24, grime: .8, wear: .5, wCol: '#b5afa4', gCol: '#38342e' }, 1.8, true),
    clay: () => mineral('#8c614e', 'plaster', .5, .86, { tone: .22, grime: .7, wear: .5, wCol: '#c49d84', gCol: '#4a3a2c' }, .8), pavement: () => mineral('#8f877b', 'pavement', 2.7, .86, { tone: .22, map: [1.2, .8, 0], gCol: '#3a352d' }, 1.2),
    tar: () => mineral('#2b2a2a', 'asphalt', 1.6, .72, { tone: .2, wCol: '#55524e' }, 1.5), asphalt_wet: () => mineral('#333333', 'asphalt', 2.4, .5, { is: ['WET'], tone: .2, line: .2, wCol: '#4b4a4a', map: [1.3, .6, 0] }, 1.1),
    tile_floor: () => std({ color: '#ffffff', metalness: 0, roughness: 1, envMapIntensity: .9, map: code('tiles', 'col', 1.22), normalMap: code('tiles', 'nor', 1.22), roughnessMap: code('tiles', 'rough', 1.22) }, { is: ['TILES=.305'], map: [1, 1, 1], tone: .12, smudge: .45, scale: .8, grime: .5, wear: .2, wCol: '#b3a88f' }),
    lino_check: () => std({ color: '#ffffff', metalness: 0, roughness: 1.35, envMapIntensity: .8, map: code('lino', 'col', 1.22), normalMap: code('lino', 'nor', 1.22), roughnessMap: code('lino', 'rough', 1.22), normalScale: ns(.4) }, { is: ['TILES=.305'], map: [1, 1, 1], tone: .14, smudge: .4, scale: .8 }),
    enamel_white: () => phys({ color: '#d9d4c8', metalness: 0, roughness: .3, clearcoat: 1, clearcoatRoughness: .07, envMapIntensity: 1, normalMap: code('peel', 'nor', .3), normalScale: ns(.12) }, { grime: .5, wear: .45, line: .2, tone: .04, smudge: .3, wCol: '#25211f', wRough: .6, wMetal: .3, gCol: '#5d4a34' }),
    enamel_black: () => phys({ color: '#141314', metalness: 0, roughness: .34, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.1, normalMap: code('peel', 'nor', .3), normalScale: ns(.12) }, { grime: .5, wear: .5, line: .5, tone: .1, smudge: .3, wCol: '#6a6662', wRough: .4, wMetal: .8, gCol: '#3a332a' }),
    celluloid: () => phys({ color: '#d6c8a6', metalness: 0, roughness: .36, clearcoat: .5, clearcoatRoughness: .15, envMapIntensity: .9 }, { grime: .6, wear: .2, line: .3, tone: .1, smudge: .25, gCol: '#6b4f2e', wCol: '#e6dcc4' }), rubber: () => std({ color: '#1e1d1d', metalness: 0, roughness: 1.6, envMapIntensity: .7, normalMap: code('cast', 'nor', .12), roughnessMap: code('cast', 'rough', .12), normalScale: ns(.35) }, { grime: .6, wear: .35, line: .5, tone: .15, gCol: '#5a5044', wCol: '#4a4744', wRough: .9 }),
    leather: () => std({ color: '#583f31', metalness: 0, roughness: .55, envMapIntensity: .8, map: scan('leather_col', .4), normalMap: scan('leather_nor', .4), normalScale: ns(1.2) }, { map: [1.6, 1, 0], grime: .8, wear: .7, line: .6, tone: .22, smudge: .25, gCol: '#170e08', wCol: '#a9805c', wRough: .7 }),
    cotton: () => phys({ color: '#aaa292', metalness: 0, roughness: .92, envMapIntensity: .5, sheen: .35, sheenRoughness: .6, sheenColor: C('#fff4e0'), map: scan('linen_col', .27), normalMap: scan('linen_nor', .27), normalScale: ns(1.2) }, { map: [2.2, .5, 0], grime: .55, wear: .2, line: .3, tone: .1, gCol: '#6f5f4a', wCol: '#ddd6c8', wRough: .95 }),
    kraft: () => std({ color: '#98846a', metalness: 0, roughness: .88, envMapIntensity: .5, map: code('fibre', 'col', .3), normalMap: code('fibre', 'nor', .3), normalScale: ns(.35) }, { grime: .5, wear: .6, line: .4, tone: .1, wCol: '#c4a880', wRough: .95, gCol: '#4a3826' }), paper: () => std({ color: '#d9d0bd', metalness: 0, roughness: .92, envMapIntensity: .5, map: code('fibre', 'col', .35), normalMap: code('fibre', 'nor', .35), normalScale: ns(.2) }, { grime: .4, wear: .3, line: .2, tone: .06, wCol: '#eee6d6', gCol: '#8b7450', wRough: .95 }),
    notes: () => std({ color: '#7d8574', metalness: 0, roughness: .9, envMapIntensity: .5, map: code('fibre', 'col', .2), normalMap: code('fibre', 'nor', .2), normalScale: ns(.25) }, { grime: .5, wear: .4, line: .2, tone: .1, wCol: '#a8ad98', gCol: '#4a4a38' }), pressed_tin: () => paint('#cdbf9f', { wear: .15, gloss: .3 }),
    foliage: () => std({ color: '#48573a', metalness: 0, roughness: .46, envMapIntensity: .8, side: THREE.DoubleSide }, { is: ['LEAF'], grime: .35, wear: 0, line: .4, tone: .4, smudge: .15, scale: 3, gCol: '#1a2412' }),
    glass: () => clear('#dfeceb', .06, .035), glass_old: () => clear('#c3d2c6', .12, .06, { grime: .6 }, .10), slot: () => new THREE.MeshStandardMaterial({ color: '#0b0a0a', roughness: .95, metalness: 0, envMapIntensity: .2 }),
    planks_oiled: () => S.planks(S.oak_dark, {}),
  };
  for (const k in def) { let m; Object.defineProperty(S, k, { enumerable: true, get: () => (m ||= Object.assign(def[k](), { name: k })) }); }
  const keep = new Map(), once = (k, f) => { if (!keep.has(k)) keep.set(k, f()); return keep.get(k); };
  S.paint = (hex, o = {}) => once('p' + hex + JSON.stringify(o), () => paint(hex, o)); S.paint_wood = (hex, o = {}) => once('w' + hex + JSON.stringify(o), () => paintWood(hex, o));
  S.relief = (base, texture) => { const c = again(base, { is: ['RELIEF'], grime: .95 }); c.normalMap = texture; c.normalScale = ns(1); return c; };
  S.planks = (base, { w = .13, len = 2.4, gap = .004, bevel = .005, tone = .3 } = {}) => again(base, { is: ['PLANKS'], more: { ...(base.aged.o.more || {}), uAgP: { value: V4([w, len, gap, bevel]) }, uAgPT: { value: tone } } });
  const mirrors = [];
  S.mirror = (mesh, { base = .035, edge = .6, blur = .025 } = {}) => { const all = [mesh].flat(), R = ctx.reflector; if (!R || !R.planes) return { on() {} };
    const M = { value: V4([base, edge, blur, 0]) }, more = m => ({ ...(m.aged.o.more || {}), uAgM: M, uAgRefl: { value: R.texture }, uReflM: { value: R.textureMatrix } }), b = new THREE.Box3();
    for (const m of all) m.material = again(m.material, { is: ['MIRROR'], more: more(m.material) });
    const plane = { y: () => b.setFromObject(all[0]).max.y, hide: all }, me = { on(v) { const i = R.planes.indexOf(plane); if (v) for (const o of mirrors) if (o !== me) o.on(false); if (v && i < 0) R.planes.unshift(plane); if (!v && i >= 0) R.planes.splice(i, 1); M.value.w = v ? 1 : 0; } };
    mirrors.push(me); me.on(true); return me; };
  return S;
}
