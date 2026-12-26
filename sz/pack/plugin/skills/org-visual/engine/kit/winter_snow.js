// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/winter_snow.js: snow kit for winter worlds (the main material of the winter sets). Everything is procedural in three.js r170, a pure function of time (particles read ctx.U.time), no Math.random.
//   snowMaterial(ctx, opts)            snow material: MeshStandardMaterial + onBeforeCompile (the engine sun, PCSS shadows and sky light are kept)
//   terrain(ctx, { h, cx, cz, rings }) snow ground from a height function: concentric square LOD rings stitched with fans (no gaps, no T-junctions) → { group, mesh, hAt, nAt, cAt, near }
//   drift / parapet / pit / ledge / cap / capOn   drifts, the sniper's heaped parapet with its prone hollow, a frozen ice patch, snow pillows on objects
//   lumps(ctx, { pts | area + n })    snow lumps and fallen clumps (one InstancedMesh)
//   tracks(ctx, { pts, kind, h })      ski / boot / sled tracks as a strip on the ground: per-pixel dent (normal + the groove's own shadow from the sun)
//   iceDust / snowfall / spindrift     air: diamond dust, flakes, low ribbons of blowing snow → { group, update(t) } (call update(t) every frame)
//   reliefH(x, z) wind relief heights · SNOW_DEFAULTS shared material defaults (a world may change them before building) · PAL the snow and prop colors (sRGB hex)
//   SNOW_WORLD / useWorld(w)           the world layout the kit falls back to when an option is left out: groundH(x, z) (default: flat y = 0), HIDE (the sniper's post, default the origin),
//                                      P = { parapet, ledge, rifle } anchors around the post (local to HIDE), calm(x, z) → 0–1 places where terrain() does not displace the mesh.
//                                      sets/winter_front.js installs its own layout with useWorld() before it builds; worlds with their own terrain pass h / ground explicitly.
// Colors: base PAL.snow; the shader pulls shade and sky light toward PAL.snowShade / snowDeep (shifted toward turquoise) by the amount of DIRECT light (wrapped N·L × shadow map),
// lit surfaces toward PAL.snowWarm. Post (saturation, exposure) belongs to the light state (world/states_winter.js) and the module does not change it.
// Import it statically as '../kit/winter_snow.js' everywhere (one module instance: the shared shadow uniforms and the world layout live in it).
// demo: ?m=kit/winter_snow = a 60 × 60 m patch around the sniper's post on the terrain of sets/winter_front.js (parapet, ice ledge, drifts, a capped boulder and log, tracks, lumps, air)
//   t = 0–3 sheet angles of the patch (winter_gold) · 4–6 light strip (yard, grey, moon) · 7 low from the east against the sun · 8 wall and ice close-up · 9 east across the slope (sun behind)
//   · 10 from above at 45° · 11, 12 = 7 and 9 in winter_day · 13 ski tracks and boot prints · 14 boulder with a pillow and an overhanging drift · 15 snowfall · 16 slope and valley (ring seams)
//   URL (demo only): snowair=0 no particles, snowwire=1 wireframe terrain, snow_<name>=<number> overrides SNOW_DEFAULTS (e.g. snow_shadeGain=2.6&snow_crust=0).
import * as THREE from 'three';
import { rng, fbm, vnoise, clamp, lerp } from '../core/util.js';

// ── palette (sRGB hex). Post raises saturation (× 1.4), so base colors stay less saturated; the color of snow comes from the LIGHT (warm sun, blue sky shade) ──
export const PAL = { snow: '#e9e7e4', snowWarm: '#f2ece2', snowShade: '#a9bfe6', snowDeep: '#7f9bd0', ice: '#b9d3e8', iceDark: '#7fa3c4',   // the albedo is not pure white (no clipped highlights)
  spruceDark: '#1c3028', bark: '#5b473b', barkDark: '#3c2f28', granite: '#8a878c', woodDark: '#5c3f29', logEnd: '#c9a878' };
// ── world layout the kit falls back to (see the header); sets/winter_front.js replaces it with useWorld({ groundH, HIDE, P, calm }) ──
export const SNOW_WORLD = { PAL, groundH: (x, z) => 0, HIDE: { x: 0, z: 0 },
  P: { parapet: { x0: .62, x1: 1.18, h: .27, halfW: 1.25 }, ledge: { x0: 1.18, x1: 2.9, halfW: .9 }, rifle: { butt: [.20, .33, .07], muzzle: [1.39, .345, .07] } }, calm: null };
export function useWorld(w = {}) { Object.assign(SNOW_WORLD, w, { PAL }); return SNOW_WORLD; }
const L = SNOW_WORLD;

const { PI, sin, cos, abs, sqrt, hypot, floor, ceil, round, min, max, pow, atan2, exp } = Math, TAU = PI * 2;
const C = hex => new THREE.Color(hex);                                    // sRGB hex → linear scene color
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const RE_SIG = 'const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight';
const IS_SUN = 'step(.999, dot(directLight.direction, normalize((viewMatrix * vec4(uSnSun, 0.)).xyz)))';

// ── shared by all snow materials of one stage: color × sun strength (refreshed before every draw), shadow map for particles ─
const SHARED = new WeakMap();
function shared(ctx) {
  let s = SHARED.get(ctx); if (s) return s;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  s = { grounds: [], sunC: { value: new THREE.Color() }, shTex: { value: white }, shMat: { value: new THREE.Matrix4() }, shOn: { value: 0 }, shK: { value: new THREE.Vector2(0, 0) }, amb: { value: new THREE.Color(.5, .6, .8) }, white,
    refresh() { const sun = ctx.sun, on = sun.visible && sun.intensity > .05; s.sunC.value.copy(sun.color).multiplyScalar(on ? sun.intensity : 0);
      const sh = sun.shadow; if (on && sun.castShadow && sh.map && sh.map.texture) { s.shTex.value = sh.map.texture; s.shMat.value.copy(sh.matrix); s.shOn.value = 1; const c = sh.camera; s.shK.value.set(1, max(.035 / max(c.right - c.left, 1e-3), 1.2 / sh.mapSize.x)); } else { s.shTex.value = white; s.shOn.value = 0; s.shK.value.set(0, 0); }
      s.amb.value.set(L.PAL.snowShade).multiplyScalar(1.9 * (ctx.scene.environmentIntensity ?? 1)); } };                                          // particles in shadow: color of shaded snow × sky light strength
  SHARED.set(ctx, s); return s;
}

// ── GLSL: integer hash (stable hundreds of meters from the origin), value noise with analytic derivative ─
const GL_NOISE = /*  glsl */`
float snH1(vec2 i){ uvec2 q = uvec2(ivec2(i)) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; n ^= n >> 15; return float(n >> 8) * (1. / 16777216.); }
vec3 snH3(vec3 i){ uvec3 q = uvec3(ivec3(i)) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = (q.x ^ q.y ^ q.z) * 1597334673u; n ^= n >> 15;
  uvec3 r = uvec3(n, n * 2654435761u, n * 2246822519u + 374761393u); r ^= r >> 16; r *= 2246822519u; r ^= r >> 13; return vec3(r >> 8) * (1. / 16777216.); }
vec3 snNd(vec2 p){ vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
  float a = snH1(i), b = snH1(i + vec2(1., 0.)), c = snH1(i + vec2(0., 1.)), d = snH1(i + vec2(1., 1.)), k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y, du * vec2(k1 + k4 * u.y, k2 + k4 * u.x)); }
// 3D value noise (holds on ground, walls and pillows without seams): snN3 = (value, gradient), snV3 = value only
float snH13(vec3 i){ uvec3 q = uvec3(ivec3(i)) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = (q.x ^ q.y ^ q.z) * 1597334673u; n ^= n >> 15; return float(n >> 8) * (1. / 16777216.); }
vec4 snN3(vec3 p){ vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);
  float a = snH13(i), b = snH13(i + vec3(1., 0., 0.)), c = snH13(i + vec3(0., 1., 0.)), d = snH13(i + vec3(1., 1., 0.)), e = snH13(i + vec3(0., 0., 1.)), g = snH13(i + vec3(1., 0., 1.)), h = snH13(i + vec3(0., 1., 1.)), j = snH13(i + vec3(1., 1., 1.));
  float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = -a + b + c - d + e - g - h + j;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z,
    du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y)); }
float snVorE(vec2 p){ vec2 i = floor(p), f = p - i; float f1 = 9., f2 = 9.;                                             // 2D cells: difference of the distances to the two nearest centers (0 on a cell border)
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = vec2(float(x), float(y)); vec3 r = snH3(vec3(i + c, 7.)); vec2 d = c + .15 + .7 * r.xy - f; float dd = dot(d, d); if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd; }
  return sqrt(f2) - sqrt(f1); }
float snV3(vec3 p){ vec3 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(snH13(i), snH13(i + vec3(1., 0., 0.)), u.x), mix(snH13(i + vec3(0., 1., 0.)), snH13(i + vec3(1., 1., 0.)), u.x), u.y),
    mix(mix(snH13(i + vec3(0., 0., 1.)), snH13(i + vec3(1., 0., 1.)), u.x), mix(snH13(i + vec3(0., 1., 1.)), snH13(i + vec3(1., 1., 1.)), u.x), u.y), u.z); }`;

// track profile: q = (across, along) in meters → depth in m (positive = down, negative = pushed-up rim)
const GL_TRACK = /*  glsl */`
#ifdef SN_TRACK
#if SN_TRACK == 2
float snFoot(vec2 q, float k){ float sd = mod(k, 2.) * 2. - 1.; vec2 r = vec2(snH1(vec2(k, 5.)), snH1(vec2(k, 11.))) - .5;   // one footprint (cell k along the track, 37 cm step, alternating left and right)
  vec2 e = q - vec2(sd * (.098 + .03 * r.x), (k + .5) * .37 + .05 * r.y); float an = sd * .16 + .25 * r.x; e = vec2(e.x * cos(an) - e.y * sin(an), e.x * sin(an) + e.y * cos(an)); e.x *= sd;
  float wv = mix(.040, .056, smoothstep(-.13, .06, e.y)) * (1. - .25 * smoothstep(.07, .15, e.y)), se = pow(pow(abs(e.x / wv), 2.6) + pow(abs(e.y / .148), 2.6), 1. / 2.6);
  float g = (1. - smoothstep(.46, 1.16, se)) * (.044 + .014 * (1. - smoothstep(-.11, .0, e.y)));   // imprint with a soft trampled wall (no sharp outline), heel deeper
  g -= .0015 * smoothstep(1.10, 1.45, se) * (1. - smoothstep(1.45, 2.2, se));                                          // pushed-up rim: low and wide (no glowing line around the footprint)
  g += .010 * (1. - smoothstep(1.0, 1.9, se)) * (1. - smoothstep(-.2, -.02, e.y)) * smoothstep(-.33, -.24, e.y);       // dragged heel (fading out 24–33 cm behind the center)
  return g; }
#endif
float snTrD(vec2 q){
#if SN_TRACK == 1
  float jit = snH1(vec2(floor(q.y / 2.3), 3.)) - .5, c = abs(q.x) - .105 - .006 * jit;
  float g = smoothstep(.054, .036, abs(c)) * (.034 + .006 * sin(q.y * 2.1 + q.x * 9.));                                   // two ski grooves
  g -= .007 * smoothstep(.046, .060, abs(c)) * smoothstep(.105, .066, abs(c));                                         // pushed-up rims
  g += .004 * smoothstep(.07, .0, abs(q.x));                                                                           // the middle between the skis is slightly settled
  float k = floor(q.y / 1.46), sd = mod(k, 2.) * 2. - 1.; vec2 pc = vec2(sd * (.37 + .05 * (snH1(vec2(k, 9.)) - .5)), (k + .5) * 1.46 + sd * .12); float pd = length(q - pc);
  g += .06 * smoothstep(.020, .008, pd) + .014 * smoothstep(.068, .055, pd) * smoothstep(.026, .040, pd) - .004 * smoothstep(.085, .07, pd) * smoothstep(.062, .072, pd);   // pole plants with a ring
  return g;
#elif SN_TRACK == 2
  float k = floor(q.y / .37); return snFoot(q, k) + snFoot(q, q.y / .37 - k < .5 ? k - 1. : k + 1.);                   // footprint of this cell + the neighbor (an imprint with a dragged heel crosses the cell border: without the neighbor the border would cut it with a dark line)
#else
  float c = abs(q.x) - .27; float g = smoothstep(.040, .022, abs(c)) * (.030 + .005 * sin(q.y * 1.3));                      // two sled runner ruts
  g -= .006 * smoothstep(.034, .046, abs(c)) * smoothstep(.085, .052, abs(c));
  g += .010 * smoothstep(.24, .10, abs(q.x));                                                                          // packed middle from the horse
  float k = floor(q.y / .47), sd = mod(k, 2.) * 2. - 1.; vec2 r = vec2(snH1(vec2(k, 5.)), snH1(vec2(k, 11.))) - .5; vec2 e = q - vec2(sd * (.075 + .03 * r.x), (k + .5) * .47 + .08 * r.y);
  g += .045 * smoothstep(1.1, .7, length(e / vec2(.055, .065)));                                                       // hooves
  return g;
#endif
}
#endif`;

const GL_PARS = /*  glsl */`
uniform vec3 uSnSun, uSnSunC, uSnShade, uSnDeep, uSnWarm, uSnIce, uSnIce2, uSnRose;
uniform vec4 uSnA, uSnB, uSnC, uSnD, uSnE, uSnF, uSnG;   // G: close-up crust, strength of small shadows (crust, ridges, tracks), warm bounce from lit snow in shadow, half width of the track strip in m (0 = no strip) · A: ripples, sparkle, packing, ice · B: wind x, wind z, light wrap, render scale · C: backlight sheen, shade tint strength, ripple AO, warm rim · D: sun desaturation, shadow gain, sky light gain in sun, ridge self-shadow · E: luminance knee, shadow directionality, cavity darkening, pink rim · F: start and end of the pink band (wr), end of desaturation (wr), track strip length in m
varying vec3 vSnW, vSnA; varying vec2 vSnD;
#ifdef SN_TRACK
varying vec4 vSnT;
#endif
float snVis = 1., snLit = 0., snTrVis = 1., snMic = 1., snLk = 1., snIc = 0., snSpk = 0., snCav = 0., snUpN = 1., snGlz = 0., snGlzS = 0., snSpT = .5, snShn = 1.; vec3 snNW = vec3(0., 1., 0.), snMk = vec3(0.); vec4 snMg = vec4(0.);
${GL_NOISE}
${GL_TRACK}
// cast shadow at a point in space (own read of the sun shadow map, 6 samples in a ring ≈ 3.5 cm). Used for surfaces of the SHAPE facing away from the sun (the band of wrapped light beyond the light boundary):
// the point is read 7 cm above the surface, so a rounded shape does not shade itself (the soft transition into shadow stays), but the shadow of a tree, wall or figure still falls on it (without this a pink rim glowed in shadow)
uniform sampler2D tSnSh; uniform mat4 mSnSh; uniform vec2 uSnShK; uniform vec4 uSnH;   // uSnShK: 1 = the sun shadow map applies, ring radius in map coordinates · uSnH: castWrap, castGate, -, -
float snNdV = 1.;
float snCast(vec3 p){ vec4 c = mSnSh * vec4(p, 1.); c.xyz /= c.w; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  float rot = snH1(floor(gl_FragCoord.xy)) * 6.2832, s = 0.;
  for (int i = 0; i < 6; i++) { float fi = float(i), a = fi * 2.39996 + rot; s += step(c.z - .00004, unpackRGBAToDepth(texture2D(tSnSh, c.xy + vec2(cos(a), sin(a)) * (sqrt((fi + .5) / 6.) * uSnShK.y)))); }
  return s / 6.; }
// wind relief: (height in m, gradient in world x, z); k = layer weights (x dunes, y sastrugi + lumps, z fine ripples; they vanish when the pixel footprint exceeds the wavelength), cav = cavity 0–1.
// THE SAME function exists in JS (reliefH): the terrain really displaces by it in the fine rings, the shader computes the per-pixel normal and ridge self-shadow from it.
vec3 snRip(vec2 p, vec2 w, vec3 k, out float cav){
  vec2 wp = vec2(-w.y, w.x); float u = dot(p, w), v = dot(p, wp); vec3 wn = snNd(p * .19 + 31.7), wm = snNd(p * .55 + 3.3), hg = vec3(0.); cav = 0.;
  float th2 = 6.2832 * (v / 2.1 + u / 1.9 + 1.1 * wm.x + .7 * wn.x), fl = smoothstep(.35, .7, snNd(p * .031 + 11.3).x), tg = clamp(sin(th2) + .35, 0., 1.), pt0 = (.06 + .94 * smoothstep(.30, .66, wn.x)) * (.18 + .82 * fl), pt = pt0 * tg * tg * (3. - 2. * tg), lk = 1. - .5 * pt0;   // pt0 = sastrug fields (≈ 5 m inside fields ≈ 30 m), calm bumpy snow elsewhere; pt = the same × scales: a ridge is a lens 1–2 m long, neighbors are alternately offset (no continuous stripes)
  snMk = vec3(pt, wn.x, wm.x); snMg = vec4(.19 * wn.yz, .55 * wm.yz); snLk = lk;
  { vec2 du = w / 2.3, dv = wp / 3.8; vec3 n = snNd(vec2(u / 2.3 + 5.1, v / 3.8 + 1.7)); hg += k.x * .10 * vec3(n.x, n.y * du + n.z * dv); cav += k.x * .28 * (1. - n.x); }      // large soft dunes
  { float th = 6.2832 * (u / .95 + 1.7 * wn.x + 1.0 * wm.x), sk = th - .78 * sin(th), a = k.y * .050 * pt, sn = sin(sk);                                                         // sastrugi: short winding ridges across the wind, steep lee side
    vec2 gth = 6.2832 * (w / .95 + .323 * wn.yz + .55 * wm.yz), dg = (k.y * .050 * pt0 * 6. * tg * (1. - tg) * cos(th2) * 6.2832) * (wp / 2.1 + w / 1.9 + .605 * wm.yz + .133 * wn.yz);
    hg += vec3(a * (.5 + .5 * sn), a * .5 * cos(sk) * (1. - .78 * cos(th)) * gth + (.5 + .5 * sn) * dg); cav += .6 * (.5 - .5 * sn) * k.y * pt; }
  { vec3 n1 = snNd(p / .83 + 17.3), n2 = snNd(p / .37 + 5.9); float a1 = k.y * .05 * lk, a2 = k.y * .014 * lk;                                                                 // wind crust lumps (omnidirectional)
    hg += vec3(a1 * n1.x * n1.x + a2 * n2.x, a1 * 2. * n1.x * n1.yz / .83 + a2 * n2.yz / .37); cav += k.y * lk * .35 * (1. - n1.x) * (1. - n1.x); }
  { float lam = .23, th = 6.2832 * (u / lam + 3. * wm.x + 5. * wn.x + .1 * v / lam), sk = th - .5 * sin(th), a = k.z * .0042 * smoothstep(.42, .66, wm.x);                         // fine ripples in fields (close-up only, normal only)
    vec2 gth = 6.2832 * (w / lam + .1 * wp / lam + 1.65 * wm.yz + .95 * wn.yz); hg += vec3(a * (.5 + .5 * sin(sk)), a * .5 * cos(sk) * (1. - .5 * cos(th)) * gth); cav += .15 * (.5 - .5 * sin(sk)) * (a / .0042); }
  return hg; }
// height of the shadow-casting layers (sastrugi + lumps), at point p + d per unit weight; masks are linearly extended from the center (snMk, snMg are set by snRip)
float snRipC(vec2 p, vec2 w, vec2 d){ vec2 q = p + d; float wnx = snMk.y + dot(snMg.xy, d), wmx = snMk.z + dot(snMg.zw, d), th = 6.2832 * (dot(q, w) / .95 + 1.7 * wnx + 1.0 * wmx), n1 = snNd(q / .83 + 17.3).x;
  return .050 * snMk.x * (.5 + .5 * sin(th - .78 * sin(th))) + .05 * snLk * n1 * n1; }
// sparkle: grains fixed in the world (cells in three dimensions, cell size from the pixel footprint → a dot is always ~2 px on screen), they glint when their random facet mirrors the sun into the camera
float snSparkle(vec3 P, vec3 N, vec3 V, vec3 Ls, vec3 dx, vec3 dy, float fp){
  vec3 H = normalize(Ls + V); float lv = log2(max(fp * 3.4, 6e-4) / 6e-4), lc = ceil(lv), f = 1. - (lc - lv), s = 0.;
  float aa = dot(dx, dx), bb = dot(dy, dy), ab = dot(dx, dy), det = max(aa * bb - ab * ab, 1e-24), R = 1.5 * uSnB.w;
  for (int k = 0; k < 2; k++) { float cs = 6e-4 * exp2(lc + float(k)); vec3 ci = floor(P / cs), r = snH3(ci), r2 = snH3(ci + 71.);
    vec3 d = (ci + .5 + (r - .5) * .3) * cs - P; float ad = dot(dx, d), bd = dot(dy, d); vec2 px = vec2(bb * ad - ab * bd, aa * bd - ab * ad) / det;
    vec3 fn = normalize(N * 1.15 + (r2 * 2. - 1.)); float al = max(dot(fn, H), 0.);
    float big = k == 1 ? step(.86, r.x) : 0., g = smoothstep(R * (.75 + .5 * r2.x) * (1. + 1.1 * big), R * .25, length(px)) * smoothstep(.978, .998, al) * (.4 + .6 * r.z + .5 * big) * (k == 0 ? 1. - f : f); s += g; snSpT = mix(snSpT, r2.y, step(.02, g)); }
  return s; }
void RE_Direct_Snow( ${RE_SIG} ) {
  float isSun = ${IS_SUN}, tv = snTrVis * (1. - uSnG.y * (1. - snMic)); vec3 lc = directLight.color * mix(1., tv, isSun), sf = uSnSunC * snTrVis;
  vec3 lu = mix(lc, sf * snMic + dot(sf, vec3(.2126, .7152, .0722)) * vec3(.74, .91, 1.20) * ((1. - uSnG.y) * (1. - snMic)), isSun);   // a small shadow (crust, ridges, tracks) is not black: snow is translucent and the surroundings light it, that light is cool white (a clean light-blue shadow, not brownish)
  float vis = mix(1., clamp(directLight.color.g / max(uSnSunC.g, 1e-4), 0., 1.), isSun), ndl = dot(geometryNormal, directLight.direction), wk = uSnB.z * (1. - .8 * snIc);
  float visC = 1.; if (isSun > .5 && uSnShK.x > .5 && ndl < .03) { float wC = uSnH.x * (1. - uSnH.y * smoothstep(-.08, .02, snNdV)); if (wC > .01) visC = mix(1., snCast(vSnW + snNW * .07 + uSnSun * .05), wC); }   // uSnH.y = 1 (terrain): only where the SHAPE (mesh normal) turns away from the sun, not fine relief on ground facing the sun: sastrug ridges in raking light keep glowing
  float visW = mix(visC, vis, smoothstep(-.12, .03, ndl));                                                                 // far side (wrapped light): the shadow map is unreliable there (bands), the snow is translucent by itself
  float wr0 = clamp((ndl + wk) / (1. + wk), 0., 1.), kn = uSnE.x, wr = wr0 > kn ? kn + .25 * (1. - exp(-(wr0 - kn) / .25)) : wr0;   // soft knee: a surface perpendicular to the sun does not blow out (ceiling ≈ kn + .22), flat ground stays
  float term = smoothstep(0., .06, wr0) * (1. - smoothstep(uSnF.x, uSnF.y, wr0)), pen = 4. * vis * (1. - vis);
  vec3 warm = mix(vec3(1.), uSnRose, clamp(uSnE.w * term + .18 * pen, 0., 1.) * uSnC.w * (1. - snIc));                  // weak raking sun and penumbra: pink rim (translucent snow), not gray
  vec3 lcd = mix(lu, vec3(dot(lu, vec3(.2126, .7152, .0722))), uSnD.x * smoothstep(.10, uSnF.z, wr0)) * visW;           // snow in sun should be cream, not orange: the sun color is partly desaturated (weak raking sun stays colored)
  reflectedLight.directDiffuse += lcd * wr * warm * BRDF_Lambert( material.diffuseColor * uSnWarm );
  reflectedLight.directSpecular += lc * clamp(ndl, 0., 1.) * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
  float back = clamp(dot(-geometryViewDir, directLight.direction), 0., 1.), gr = 1. - clamp(dot(geometryNormal, geometryViewDir), 0., 1.);
  reflectedLight.directDiffuse += lcd * vis * smoothstep(-.04, .10, ndl) * (uSnC.x * snShn * pow(gr, 4.) * back * back * back * (1. - .8 * snIc)) * RECIPROCAL_PI;   // backlight: glowing drift crests (not the whole surface)
  float l = wr0 * visW * mix(1., tv, isSun); snLit = max(snLit, l * mix(clamp(dot(lc, vec3(.25)), 0., 1.), 1., isSun)); snVis = mix(snVis, vis * smoothstep(-.06, .06, ndl), isSun);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Snow`;

const GL_SURF = /*  glsl */`
{ vec3 snP = vSnW, snNw = normalize(inverseTransformDirection(normal, viewMatrix)), snV = normalize(cameraPosition - snP), snDx = dFdx(snP), snDy = dFdy(snP);
  float snFp = max(length(snDx), length(snDy)), snPk0 = clamp(uSnA.z + vSnA.y, 0., 1.), snPk = snPk0, snUp = smoothstep(.15, .7, snNw.y), snFro = 0.; snIc = clamp(uSnA.w + vSnA.z, 0., 1.); snNdV = dot(snNw, uSnSun);
  if (snIc > .01) { vec2 fq = vec2(dot(snP.xz, uSnB.xy) / 2.4, dot(snP.xz, vec2(-uSnB.y, uSnB.x))); float f1 = snNd(fq / .24 + 13.).x, f2 = snNd(fq / .085 + 4.).x, f3 = snNd(snP.xz / .028 + 2.).x;
    snFro = smoothstep(.57, .73, f1 * .60 + f2 * .27 + f3 * .13); snIc *= 1. - .85 * snFro * (1. - smoothstep(.05, .2, snFp)); }   // blown-in snow and frost on ice: soft bands along the wind direction with a ragged edge
  vec3 snG = vec3(0.); float snDep = 0., snTrS = 0.; vec2 snL2 = uSnSun.xz; float snLl = max(length(snL2), 1e-4), snTe = uSnSun.y / snLl; snL2 /= snLl;
#ifdef SN_TRACK
  { vec2 q = vSnT.xy, T = normalize(vSnT.zw), B = vec2(-T.y, T.x); float fpc = abs(dot(snDx.xz, B)) + abs(dot(snDy.xz, B)) + .22 * snFp, e = max(.004, fpc * .8), fe = uSnG.w > 0. ? (1. - smoothstep(uSnG.w - .08, uSnG.w, abs(vSnT.x))) * smoothstep(0., .3, vSnT.y) * (1. - smoothstep(uSnF.w - .3, uSnF.w, vSnT.y)) : 1., fd = (1. - smoothstep(.02, .09, fpc)) * fe;   // pixel footprint ACROSS the track (grooves stay readable even when viewed along them). fe = falloff toward the edge and the strip ends: clean terrain material remains there (the strip is not visible as a patch)
#if SN_TRACK == 2
    { vec2 vq = vec2(dot(snV.xz, B), dot(snV.xz, T)) / max(snV.y, .2); vq *= min(1., 1.5 / max(length(vq), 1e-3)) * fd; for (int i = 0; i < 3; i++) q = vSnT.xy - vq * max(snTrD(q), 0.); }   // view-dependent offset: the nearer wall of the footprint hides the floor (depth)
    const float snTrE = .02;
#else
    const float snTrE = .007;
#endif
    float d0 = snTrD(q), gc = (snTrD(q + vec2(e, 0.)) - snTrD(q - vec2(e, 0.))) / (2. * e), ga = (snTrD(q + vec2(0., e)) - snTrD(q - vec2(0., e))) / (2. * e);
    snG.xz += (B * gc + T * ga) * fd; snDep = max(d0, 0.) * fd; snPk = max(snPk, smoothstep(.004, .02, d0) * .9 * fe); snTrS = fd * (1. - smoothstep(.0, .010, abs(d0))) * step(1e-5, abs(d0));
    vec2 sd = vec2(dot(snL2, B), dot(snL2, T)); float sm = min(.42, .075 / max(snTe, .06)), sh = 0.;
    for (int i = 1; i <= 7; i++) { float s = float(i) / 7. * sm; sh = max(sh, smoothstep(0., snTrE, d0 - snTrD(q + sd * s) - s * snTe)); }       // the groove's own shadow: the edge on the sun side hides the floor
    snMic = 1. - sh * fd * step(0., snTe); }
#endif
  snTrVis *= 1. - smoothstep(0., .75, dot(vSnD, -snL2));                                                               // foot of the wall on the side facing away from the sun: the wall hides the sun from it (the shadow map lets light through near the ground)
  float snAmt = (1. - .85 * snPk) * (1. - snIc) * snUp * uSnA.x * (1. - smoothstep(.0, .012, snDep)), snCr;
  vec3 snK = vec3(1. - smoothstep(.35, 1.1, snFp), 1. - smoothstep(.14, .45, snFp), 1. - smoothstep(.035, .11, snFp));
  vec3 snR = snRip(snP.xz, uSnB.xy, snK * snAmt, snCr); snG.xz -= snR.yz;
  { float kS = snK.y * snAmt, kF = uSnD.w * (1. - smoothstep(.025, .08, snFp));                                          // ridge self-shadow of the wind relief (4 height samples toward the sun)
    if (kS * kF > .02 && snTe > 0.) { float sm = min(.36, .09 / max(snTe, .08)), h0 = snRipC(snP.xz, uSnB.xy, vec2(0.)), sh = 0.;
      for (int i = 1; i <= 4; i++) { float s = sm * float(i * i) / 16.; sh = max(sh, smoothstep(0., .012, kS * (snRipC(snP.xz, uSnB.xy, snL2 * s) - h0) - s * snTe)); }
      snMic *= 1. - sh * kF; } }
  // close-up crust and lumps: loose snow = low slabs stretched along the wind (in fields), packed = round lumps; normal, cavity occlusion and self-shadow toward the sun on an arbitrarily tilted surface
  float snGr = 0., snGp = 0.;
  { float kc = uSnG.x * (1. - snIc) * (1. - smoothstep(.010, .04, snFp)) * (1. - smoothstep(.0, .012, snDep));
    if (kc > .01) { float snPq = step(.5, snPk), st = mix(2.3, 1., snPq), sc = mix(.16, .105, snPq), amp = kc * smoothstep(0., .3, abs(snPk - .5) * 2.) * mix(.012 * (.30 + .70 * smoothstep(.34, .62, snMk.z)), .012, snPk);   // the grid scale has ONLY two fixed values (loose / packed): a scale that changed per pixel would stretch the grid into rectangular lines far from the origin. The crust fades out across the packing transition
      const mat3 M = mat3(.80, -.48, .36, .60, .64, -.48, 0., .60, .80);                                                  // noise grid rotated against the world and the wind (no straight rows)
      vec2 wv = uSnB.xy, wq = vec2(-wv.y, wv.x); vec3 sv = vec3(1. / (sc * st), 1. / sc, 1. / sc), q = M * (vec3(dot(snP.xz, wv), snP.y, dot(snP.xz, wq)) * sv) + 3.7; vec4 c1 = snN3(q);
      float t1 = clamp((c1.x - .40) / .24, 0., 1.), tr = mix(.22, .0, snPk), h0 = (1. - tr) * c1.x + tr * t1 * t1 * (3. - 2. * t1); vec3 gq = ((c1.yzw * ((1. - tr) + tr * 25. * t1 * (1. - t1))) * M) * sv;
      snG -= amp * vec3(gq.x * wv.x + gq.z * wq.x, gq.y, gq.x * wv.y + gq.z * wq.y);
      // close-up grain and lumps: noise in space (no seams on rounded shapes) in two neighboring scales by pixel footprint (3 mm to 5 cm, the grain is always 8–16 px on screen: readable in macro and from one meter).
      // Besides the normal, also lighter tops and darker cooler dimples (snGr, snGp): a surface facing the sun is not resolved by the normal alone and would stay a smooth gradient up close
      { float fq = snFp * uSnB.w / 1.5, wg = kc * (1. - smoothstep(.004, .012, fq));                                               // fq = pixel footprint converted to the final image (the same grain at s = 1.5 and 2)
        if (wg > .01) { float lv = log2(clamp(fq * 12., .003, .048) / .003), l0 = floor(lv), fl = lv - l0, sA = .003 * exp2(l0); vec4 cA = snN3(M * snP / sA + 11.3), cB = snN3(M * snP / (2. * sA) + 11.3);   // both scales from THE SAME noise function: the image does not change when switching to the next scale
          float gv = ((1. - fl) * (cA.x - .5) + fl * (cB.x - .5)) / sqrt((1. - fl) * (1. - fl) + fl * fl); snG -= (wg * .11 * (.35 + .65 * smoothstep(-.05, .30, dot(snNw, uSnSun)))) * (mix(cA.yzw, cB.yzw, fl) * M); snGr = wg * gv; snGp = wg * (1. - smoothstep(.16, .42, .5 + gv)); } }
      snCr += kc * .45 * (1. - h0) * (1. - h0) * amp / .012;
      float nl = dot(snNw, uSnSun);
      if (nl > .02 && uSnD.w > 0.) { vec3 lt = uSnSun - snNw * nl; float ll = max(length(lt), 1e-3), te = nl / ll, sm = min(.11, amp * 1.25 / max(te, .06)), sh = 0.; lt /= ll;
        vec3 dq = M * (vec3(dot(lt.xz, wv), lt.y, dot(lt.xz, wq)) * sv);
        for (int i = 1; i <= 3; i++) { float s = sm * float(i) / 3., n = snV3(q + dq * s), tt = clamp((n - .40) / .24, 0., 1.); sh = max(sh, smoothstep(0., .0035, amp * ((1. - tr) * n + tr * tt * tt * (3. - 2. * tt) - h0) - s * te)); }
        snMic *= 1. - sh * uSnD.w; } } }
  // grain: lighter tops, darker cooler dimples (close-up only). Fine ice waviness
  diffuseColor.rgb *= 1. + .16 * snGr * vec3(1.12, 1., .86); snMic *= 1. - .27 * snGp * (1. - .75 * clamp(dot(snV, uSnSun), 0., 1.));   // shadow in the grain dimples is seen from the side and in backlight; with the sun behind the camera it hides behind the grain
  if (snIc > .01) snG.xz -= (snNd(snP.xz / .33 + 5.).yz * .012 + snNd(snP.xz / .07 + 2.).yz * .006) * snIc * (1. - smoothstep(.03, .12, snFp));
  vec3 snN2 = normalize(snNw + snG - snNw * dot(snNw, snG)); normal = normalize((viewMatrix * vec4(snN2, 0.)).xyz); snUpN = snN2.y; snNW = snN2;
  snCav = clamp(snCr * uSnC.z + vSnA.x + snDep * 3., 0., 1.); snShn = (1. - smoothstep(.0, .5, snCav)) * mix(.3, 1., 1. - smoothstep(.04, .4, snFp)) * (1. - .8 * snTrS);
  diffuseColor.rgb *= mix(vec3(1.), vec3(.915, .935, .975), snPk0);                                                   // packed snow: a bit grayer and cooler (the track floor is not tinted: the shadow makes it)
  if (snIc > .01) { vec3 vw = snNd(snP.xz / .9 + 3.), vd = snNd(snP.xz / .27 + 5.); float fpk = 1. - smoothstep(.015, .06, snFp); vec2 cp = snP.xz + .05 * vd.yz + .12 * vw.yz;
    float e1 = snVorE(cp / .78 + 1.7), e2 = snVorE(cp / .24 + 5.3), km = smoothstep(.36, .56, snNd(cp / .5 + 21.).x), vein = (1. - smoothstep(.003, .020, e1)) * fpk * km, vein2 = (1. - smoothstep(.0, .04, e2)) * fpk * smoothstep(.5, .72, vw.x) * (1. - km);   // cracks in two scales: cell borders (long broken lines that branch), each in only part of the surface (cracks fade out, it is not a net)
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(mix(uSnIce2, uSnIce, .16 + .62 * vd.x), vec3(.93, .96, .98), max(vein * .8, vein2 * .32)), snIc * .92); }
  roughnessFactor = mix(mix(roughnessFactor, .74, snPk), .25, snIc);
  if (snIc > .01) { float nv = clamp(dot(snN2, snV), 0., 1.), rl = max(dot(reflect(-snV, snN2), normalize(uSnSun + vec3(0., .05, 0.))), 0.), fr = .04 + .96 * pow(1. - nv, 5.);                // ice mirrors the sky glow around the sun (even when it is itself in the parapet's shadow) and the sun itself (only where the sun shines on it)
    snGlz = snIc * fr * (pow(rl, 26.) * .62 + pow(rl, 5.) * .09); snGlzS = snIc * fr * pow(rl, 180.) * 2.2; }
  if (uSnA.y > 0.) snSpk = snSparkle(snP, snN2, snV, uSnSun, snDx, snDy, snFp) * uSnA.y * (1. - .5 * snPk) * (1. - .85 * snIc);
}`;

const GL_END = /*  glsl */`
{ float snSide = 1. - smoothstep(-.25, .85, snUpN), snIl = dot(reflectedLight.indirectDiffuse, vec3(.2126, .7152, .0722));                    // side and overhanging surfaces see less sky
  vec3 snI = reflectedLight.indirectDiffuse, snHue = mix(uSnShade, uSnDeep, clamp(snCav * .5 + snSide * .55 + snIc * .5, 0., 1.));
  vec3 snSh = mix(snI, snIl * snHue, clamp(uSnC.y, 0., 1.)) * uSnD.y * (1. - .30 * snSide);                                                   // shadow: hue from the palette, brightness from sky light × gain (bounce from surrounding snow)
  float snDq = (dot(snNW, normalize(vec3(uSnSun.x, .35, uSnSun.z))) - .34) * 3., snDf = 1. + uSnE.y * (snDq > 0. ? tanh(snDq) : snDq / (1. - .6 * snDq)); snSh *= snDf;                                               // a bright horizon near the sun shines in shadow: facets toward it are lighter, those facing away darker (the shape of ripples and walls reads in shadow too)
  snSh += mix(uSnSunC, vec3(dot(uSnSunC, vec3(.2126, .7152, .0722))), .35) * (max(uSnSun.y, 0.) * .11 * uSnC.w * (snSide + uSnG.z * (1. - .9 * snVis) * snDf) * (1. - snIc)) * diffuseColor.rgb;   // warm bounce from lit snow in shadow (most on side surfaces): the shadow is violet-blue, not saturated blue
  reflectedLight.indirectDiffuse = mix(snSh, snI * uSnD.z, smoothstep(.15, .6, snLit)) * (1. - uSnE.z * snCav);
  reflectedLight.directDiffuse *= 1. - .22 * snCav;
  totalEmissiveRadiance += uSnSunC * (snSpk * snVis * 3. * mix(vec3(1.2, .95, .72), vec3(.82, 1., 1.3), snSpT) + snGlz + snGlzS * snVis); }`;

// ── SNOW MATERIAL ──────────────────────────────────────────────────────────────────────────────────────────────────────
// opts: ripple 0–1.5 (wind-rippled surface), sparkle 0–2 (glint), tintShade 0–1.5 (how strongly shadow goes blue), packed 0–1 | true (packed: smoother, denser, grayer),
//       ice 0–1 | true (frozen ice: smooth, bluish, roughness .25), wind [x, z] (direction the wind blows toward: ripples lie across it), wrap (light wrap, default .30),
//       sheen (backlight sheen), color (other albedo), track (internal: 1 skis, 2 boots, 3 sled; set by tracks()),
//       crust 0–1.5 (close-up crust and lumps: 5–35 cm relief with its own shadow, stretched along the wind on loose snow in fields, round lumps on packed snow),
//       microShade 0–1 (how dark the small shadows of crust, ridges and tracks are: 1 = like a cast shadow, .7 = lifted by cool white light),
//       bounce 0–1 (warm bounce from lit snow in shadow: with it the shadow is violet-blue ≈ #6B7D99, without it saturated blue), selfShadow, knee, shadeDir, cavDark, rose… (fine tuning, see SNOW_DEFAULTS),
//       castWrap 0–1 (1 = a cast shadow falls on facets turning away from the sun: wrapped light beyond the light boundary does not shine in the shadow of a tree, wall or figure; 0 = legacy behavior, wrapped light ignores the shadow),
//       castGate 0–1 (1 = castWrap applies only where the mesh shape turns away from the sun, not fine relief on ground facing the sun; terrain() turns it on for its own material: sastrug ridges on a slope glow even in forest shadow).
// Geometry may carry the attribute aSnow (vec3: cavity occlusion 0–1, packing 0–1, ice 0–1) and aSnowD (vec2: horizontal direction away from a wall × weight 0–1 at its foot:
// where this direction points away from the sun, direct light is switched off = the wall's contact shadow); without them the values from opts apply.
// Values can also be changed after creation via material.userData.snow (uniforms uSnA … uSnH, the meaning of the components is in GL_PARS).
export const SNOW_DEFAULTS = { ripple: .75, sparkle: 1, tintShade: 1, packed: 0, ice: 0, wind: [1, .3], wrap: .26, sheen: .22, ao: 1, glow: 1, sunDesat: .72, shadeGain: 2.6, skyGain: 2.0, shadeTeal: .16, shadeSat: 1.12, litGain: 1.12,
  crust: 1, microShade: .7, selfShadow: .85, knee: .45, shadeDir: .42, cavDark: .5, rose: [1.14, .90, 1.00], roseK: .40, roseA: .08, roseB: .34, desatB: .42, bounce: .5, castWrap: 1, castGate: 0 };   // shared defaults (a world may change them BEFORE building)
export function snowMaterial(ctx, opts = {}) {
  const { ripple, sparkle, tintShade, packed, ice, wind, wrap, sheen, track = 0, color, ao, glow, sunDesat, shadeGain, skyGain, shadeTeal, shadeSat, litGain, selfShadow, knee, shadeDir, cavDark, rose, roseK, roseA, roseB, desatB, crust, microShade, bounce, castWrap, castGate } = { ...SNOW_DEFAULTS, ...opts };
  const S = shared(ctx), PAL = L.PAL, base = C(PAL.snow), wl = hypot(wind[0], wind[1]) || 1;
  const rel = (hex, g) => { const c = C(hex); return new THREE.Color(c.r / base.r * g, c.g / base.g * g, c.b / base.b * g); };
  const TEAL = [.47, 1.115, 1.42];                                                                                    // turquoise blue with unit luminance (target shadows are closer to turquoise than L.PAL.snowShade)
  const hue = (hex, k, g) => { const c = C(hex), l = .2126 * c.r + .7152 * c.g + .0722 * c.b, v = [c.r / l, c.g / l, c.b / l].map((x, i) => max(.04, lerp(1, lerp(x, TEAL[i], shadeTeal), k)) * g); return new THREE.Color(v[0], v[1], v[2]); };   // hue with unit luminance, k = saturation
  const U = { uSnSun: ctx.U.sunDir, uSnSunC: S.sunC, tSnSh: S.shTex, mSnSh: S.shMat, uSnShK: S.shK, uSnH: { value: new THREE.Vector4(castWrap, castGate, 0, 0) }, uSnShade: { value: hue(PAL.snowShade, shadeSat, 1) }, uSnDeep: { value: hue(PAL.snowDeep, shadeSat * 1.08, .84) }, uSnWarm: { value: rel(PAL.snowWarm, litGain) }, uSnIce: { value: C(PAL.ice) }, uSnIce2: { value: C(PAL.iceDark) },
    uSnA: { value: new THREE.Vector4(ripple, sparkle, packed === true ? 1 : +packed, ice === true ? 1 : +ice) }, uSnB: { value: new THREE.Vector4(wind[0] / wl, wind[1] / wl, wrap, ctx.S || 1) },
    uSnC: { value: new THREE.Vector4(1.5 * sheen, tintShade, ao, glow) }, uSnD: { value: new THREE.Vector4(sunDesat, shadeGain, skyGain, selfShadow) },
    uSnE: { value: new THREE.Vector4(knee, shadeDir, cavDark, roseK) }, uSnF: { value: new THREE.Vector4(roseA, roseB, desatB, 0) }, uSnG: { value: new THREE.Vector4(crust, microShade, bounce, 0) }, uSnRose: { value: new THREE.Vector3(rose[0], rose[1], rose[2]) } };
  const m = new THREE.MeshStandardMaterial({ color: color || PAL.snow, roughness: .88, metalness: 0 });
  if (track) m.defines = { ...(m.defines || {}), SN_TRACK: track };
  m.customProgramCacheKey = () => 'ws-snow-' + track;
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aSnow; attribute vec2 aSnowD; varying vec3 vSnW, vSnA; varying vec2 vSnD;\n#ifdef SN_TRACK\nattribute vec4 aTr; varying vec4 vSnT;\n#endif')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 snW = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nsnW = instanceMatrix * snW;\n#endif\nvSnW = (modelMatrix * snW).xyz; vSnA = aSnow; vSnD = (modelMatrix * vec4(aSnowD.x, 0., aSnowD.y, 0.)).xz;\n#ifdef SN_TRACK\nvSnT = aTr;\n#endif\n}');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + GL_PARS)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + GL_SURF).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + GL_END); };
  m.onBeforeRender = () => { S.refresh(); };
  m.userData.snow = U; m.name = 'snow' + (track ? ':track' + track : '');
  return m;
}

// ── helpers: geometry with the aSnow attribute ────────────────────────────────────────────────────────────────────────────────
function mkGeo(pos, idx, sn, nrm) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(sn || new Float32Array(pos.length), 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  if (nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); else g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
// surface from parameters: f(u, v, i, j) → [x, y, z, cavity, packing, ice]; u, v ∈ 0–1; wrapU = closed in the u direction (shared vertices on the seam)
function paramGeo(nu, nv, f, wrapU = false) {
  const pos = [], sn = [], idx = [], cu = wrapU ? nu : nu + 1;
  let sd = null; for (let j = 0; j <= nv; j++) for (let i = 0; i < cu; i++) { const p = f(i / nu, j / nv, i, j); pos.push(p[0], p[1], p[2]); sn.push(p[3] || 0, p[4] || 0, p[5] || 0); if (p.length > 6) (sd || (sd = [])).push(p[6], p[7]); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * cu + i, b = j * cu + (i + 1) % cu, c = a + cu, d = b + cu; idx.push(a, c, b, b, c, d); }
  let up = 0; for (let k = 0; k < idx.length; k += 3) { const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3; up += (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]); }   // sum of the y components of the face normals
  if (up < 0) for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }                                              // facing up / out
  const g = mkGeo(pos, idx, sn); if (sd) g.setAttribute('aSnowD', new THREE.Float32BufferAttribute(sd, 2)); return g;
}
const snowMesh = (ctx, g, mat, name, cast = true) => { const m = new THREE.Mesh(g, mat || snowMaterial(ctx)); m.castShadow = cast; m.receiveShadow = true; m.name = name; return m; };
// the shadow is cast by a copy of the mesh shifted 2.2 cm down (invisible): snow at low sun gets no bands from the shadow map on its own surface and the shadow on the ground stays almost the same
const SHADOW_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function caster(mesh, dy = .022) { mesh.castShadow = false; const p = new THREE.Mesh(mesh.geometry, SHADOW_ONLY); p.position.y = -dy; p.castShadow = true; p.name = mesh.name + ':shadow'; mesh.add(p); return mesh; }
const lifted = m => { m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -4; return m; };   // a mesh that blends into the ground at its edge wins over the terrain (no dotting)
// edge of a rectangular mesh that sinks under the ground: normals blend smoothly into the ground normal (the strip around the mesh is shaded like the terrain: no line along the perimeter); skipU1 = the u = 1 side stays (continues under another mesh)
function edgeUp(g, nx, nz, k, skipU1 = false) { const Nn = g.attributes.normal, cu = nx + 1;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const u = i / nx, v = j / nz, w = 1 - bump(min(u, skipU1 ? 1 : 1 - u, v, 1 - v) * k * .7); if (w <= 0) continue; const a = j * cu + i, x = Nn.getX(a) * (1 - w), y = Nn.getY(a) * (1 - w) + w, z = Nn.getZ(a) * (1 - w), l = 1 / hypot(x, y, z); Nn.setXYZ(a, x * l, y * l, z * l); } }
// seating a mesh built on a plane (y = own shape only) on the ground: y += hf(x, z), normal = ground slope + slope of its own shape. nf(x, z) = the normal the ground is SHADED with (smooth, from terrain().nAt),
// not the normal of its triangles: the mesh does not inherit the terrain mesh's breaks (diamond facets in shadow). Without nf the ground slope is taken from differences of hf over 15 cm.
function seat(g, hf, nf) { const P = g.attributes.position, Nn = g.attributes.normal, e = .15;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), ny0 = max(Nn.getY(i), .08); let gx, gz;
    if (nf) { const n = nf(x, z); gx = -n[0] / n[1]; gz = -n[2] / n[1]; } else { gx = (hf(x + e, z) - hf(x - e, z)) / (2 * e); gz = (hf(x, z + e) - hf(x, z - e)) / (2 * e); }
    const sx = gx - Nn.getX(i) / ny0, zParam = gz - Nn.getZ(i) / ny0, l = 1 / hypot(sx, 1, zParam); P.setY(i, P.getY(i) + hf(x, z)); Nn.setXYZ(i, -sx * l, l, -zParam * l); }
  P.needsUpdate = Nn.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
const smax = (a, b, k) => .5 * (a + b + sqrt((a - b) * (a - b) + k * k));
const bump = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const sstep = (a, b, x) => bump((x - a) / (b - a));

// ── WIND RELIEF IN JS: exact copy of GLSL snH1 / snNd / snRip (integer hash via Math.imul). The terrain really displaces by this height in the fine rings,
//    the shader computes the per-pixel normal and ridge self-shadow from the same function: silhouette, shadow and shading therefore agree.
const nH = (ix, iy) => { let n = Math.imul(Math.imul(ix, 1597334673) ^ Math.imul(iy, -482951495), 1597334673); n ^= n >>> 15; return (n >>> 8) / 16777216; };
function nV(x, y) { const ix = floor(x), iy = floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10), a = nH(ix, iy), b = nH(ix + 1, iy), c = nH(ix, iy + 1), d = nH(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; }
// reliefH(x, z, wx, wz) → [dunes + lumps (can be carried by a mesh with step ≤ .45 m), sastrugi + small lumps (step ≤ .16 m)] in meters at ripple = 1; (wx, wz) = unit wind direction
export function reliefH(x, z, wx = .9578, wz = .2873) {
  const u = x * wx + z * wz, v = -x * wz + z * wx, wn = nV(x * .19 + 31.7, z * .19 + 31.7), wm = nV(x * .55 + 3.3, z * .55 + 3.3), fl = sstep(.35, .7, nV(x * .031 + 11.3, z * .031 + 11.3));
  const pt0 = (.06 + .94 * sstep(.30, .66, wn)) * (.18 + .82 * fl), pt = pt0 * sstep(-.35, .65, sin(6.2832 * (v / 2.1 + u / 1.9 + 1.1 * wm + .7 * wn))), lk = 1 - .5 * pt0, n = nV(u / 2.3 + 5.1, v / 3.8 + 1.7), n1 = nV(x / .83 + 17.3, z / .83 + 17.3), n2 = nV(x / .37 + 5.9, z / .37 + 5.9);
  const th = 6.2832 * (u / .95 + 1.7 * wn + 1.0 * wm), sk = th - .78 * sin(th);
  return [.10 * n + .05 * lk * n1 * n1, .050 * pt * (.5 + .5 * sin(sk)) + .014 * lk * n2];
}
// ground for things lying on it: terrain() object | height function | nothing → { hAt, nAt, cAt }. If it is a function (or nothing) and this stage already holds a terrain built from the same function,
// ITS mesh is used (height including wind relief, normal, cavity occlusion): tracks and drifts then sit on the ground even when they only got L.groundH.
function groundOf(ctx, g) {
  if (g && typeof g !== 'function' && g.hAt) return g;
  const list = shared(ctx).grounds.filter(t => !g || t.src === g), f = typeof g === 'function' ? g : (list[0] ? list[0].src : L.groundH);
  if (!list.length) return { hAt: f, nAt: null, cAt: null };
  const pick = (x, z) => { for (const t of list) if (t.near(x, z)) return t; return list[0]; };
  return { hAt: (x, z) => pick(x, z).hAt(x, z), nAt: (x, z) => pick(x, z).nAt(x, z), cAt: (x, z) => pick(x, z).cAt(x, z) };
}

// 3D cellular noise (Worley): distance to the nearest and second nearest cell center in meters. Cells = lumps of thrown snow, cell borders = folds between them.
function cell3(x, y, z, c) { const px = x / c, py = y / c, pz = z / c, ix = floor(px), iy = floor(py), iz = floor(pz); let f1 = 9, f2 = 9;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i, cy = iy + j, cz = iz + k, a = cx + cz * 31, b = cy - cz * 17;
    const d = hypot(cx + .15 + .7 * nH(a, b) - px, cy + .15 + .7 * nH(a + 7919, b + 101) - py, cz + .15 + .7 * nH(a - 3331, b + 577) - pz); if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
  return [f1 * c, f2 * c]; }

// ── LUMPS ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
// lumps(ctx, { pts | area + n, r, seed, ground, mat, sink, cast }) → { group, mesh, count }: snow lumps and fallen clumps (2–12 cm) as ONE InstancedMesh (casts and receives shadow).
//   pts = [[x, y, z, r], …] in group coordinates (y = the surface the lump lies on; r = radius in m), or random scatter: area = { x0, x1, z0, z1 } | { x, z, r } in the world, n pieces,
//   r = [smallest, largest radius] (default [.02, .06], small ones are more frequent), ground = terrain() object | height function (default the terrain of this stage), avoid = [{ x, z, r }] places without lumps.
//   A lump is an irregular loaf sunk by `sink` × radius into the snow (default .4), darker underside (aSnow.x); material = slightly packed snow without wind ripples.
export function lumps(ctx, { pts, area, n = 24, r = [.02, .06], seed = 1, ground, mat, sink = .4, cast = true, avoid = [] } = {}) {
  const R = rng(seed * 419 + 11), o1 = R() * 40, o2 = R() * 40, P = [];
  if (pts) for (const q of pts) P.push([q[0], q[1], q[2], q[3] ?? lerp(r[0], r[1], pow(R(), 2))]);
  else if (area) { const G = groundOf(ctx, ground), circ = area.r !== undefined; let tries = 0;
    while (P.length < n && tries++ < n * 30) { let x, z; if (circ) { const a = R() * TAU, d = area.r * sqrt(R()); x = area.x + cos(a) * d; z = area.z + sin(a) * d; } else { x = lerp(area.x0, area.x1, R()); z = lerp(area.z0, area.z1, R()); }
      const rr = lerp(r[0], r[1], pow(R(), 2.2)); if (avoid.some(v => hypot(x - v.x, z - v.z) < v.r)) continue; P.push([x, G.hAt(x, z), z, rr]); } }
  const g = paramGeo(26, 13, (u, v) => { const th = v * 2.05, ph = u * TAU, sx = sin(th) * cos(ph), sy = cos(th), zParam = sin(th) * sin(ph);
    const k = 1 + (.42 * (fbm(sx * 1.25 + o1, zParam * 1.25 + sy * 1.1 + o2, 3) - .5) * 2 + .10 * (vnoise(sx * 4.1 + o2, zParam * 4.1 + sy * 3.3 + o1) - .5) * 2) * sin(min(th, PI / 2));
    return [sx * k, max(sy * k * .70, -.42), zParam * k, .55 * bump((th - 1.15) / .75), .5, 0]; }, true);
  const mesh = new THREE.InstancedMesh(g, mat || snowMaterial(ctx, { ripple: 0, packed: .35, sparkle: .8 }), max(1, P.length)), M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), E = new THREE.Euler(), S3 = V3(), T3 = V3(); mesh.count = P.length;
  P.forEach((q, i) => { const rr = q[3]; E.set((R() - .5) * .5, R() * TAU, (R() - .5) * .5); Qn.setFromEuler(E); S3.set(rr * (.75 + .6 * R()), rr * (.72 + .4 * R()), rr * (.75 + .6 * R())); T3.set(q[0], q[1] + rr * (.42 - sink) * .9, q[2]); mesh.setMatrixAt(i, M.compose(T3, Qn, S3)); });
  mesh.instanceMatrix.needsUpdate = true; mesh.castShadow = cast; mesh.receiveShadow = true; mesh.name = 'snowLumps'; mesh.computeBoundingSphere(); mesh.computeBoundingBox();
  const group = new THREE.Group(); group.add(mesh); group.name = 'lumps'; return { group, mesh, count: P.length };
}

// ── TERRAIN ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
// terrain(ctx, { h, cx, cz, rings, mat, cast, cavity }) → { group, mesh, hAt(x, z), rings }
//   h(x, z) → world y (default L.groundH). rings = [[radius, step], …] from the center outward (square rings around cx, cz), or { x0, x1, z0, z1, step } = a single rectangle.
//   Steps are rounded to whole multiples of the previous step and radii to multiples of the next step (otherwise the rings could not be stitched); the actual values are returned in the rings array.
//   Rings are stitched with triangle fans (a coarse cell at the border connects to all fine vertices of the border): no gaps, no T-junctions, no overlap.
//   Normals and cavity occlusion (aSnow.x, from curvature at a ~0.5 m scale) come from the height function. hAt(x, z) = height EXACTLY on the mesh, nAt(x, z) = the normal the mesh is shaded with at a point
//   (for tracks, drifts, props and a camera low above the ground: things that should blend into the ground get `ground: <this object>`).
export function terrain(ctx, { h = L.groundH, cx = 0, cz = 0, rings = [[10, .12], [40, .4], [140, 1.5], [420, 5]], mat, cast = false, cavity = 1, relief = 1, calm } = {}) {
  const pos = [], nrm = [], sn = [], idx = [], RS = [], rect = !Array.isArray(rings); mat = mat || snowMaterial(ctx);
  const us = mat.userData && mat.userData.snow; if (us && us.uSnH) us.uSnH.value.y = 1;   // castGate: on the ground a cast shadow falls only on slopes facing away from the sun (see snowMaterial)
  const rip = us ? us.uSnA.value.x * relief : 0, wx = us ? us.uSnB.value.x : 1, wz = us ? us.uSnB.value.y : 0, calmF = calm === undefined ? (h === L.groundH ? L.calm : null) : calm;
  let R0 = 0, R1 = 0;                                                                                                  // mesh displacement range: R0 fine layers (step ≤ .16 m), R1 dunes and lumps (step ≤ .45 m)
  if (rect) { const s = rings.step || .25, nx = max(1, round((rings.x1 - rings.x0) / s)), nz = max(1, round((rings.z1 - rings.z0) / s)); RS.push({ s, ox: rings.x0, oz: rings.z0, i0: 0, i1: nx, j0: 0, j1: nz, M: -1, R: 0 }); }
  else { const st = []; rings.forEach(([, s], k) => st.push(k ? max(2, round(s / st[k - 1])) * st[k - 1] : s));
    let prev = 0; rings.forEach(([R], k) => { const q = st[min(k + 1, st.length - 1)], Rk = max(round(prev / q) + 1, ceil(R / q - 1e-6)) * q, N = round(Rk / st[k]);
      RS.push({ s: st[k], ox: cx, oz: cz, i0: -N, i1: N, j0: -N, j1: N, M: k ? round(prev / st[k]) : -1, R: Rk, N }); prev = Rk; if (st[k] <= .16) R0 = Rk; if (st[k] <= .45) R1 = Rk; }); }
  const rs = rect ? RS[0].s : 1, disp = (x, z) => { if (!(rip > 0)) return 0; const c = calmF ? calmF(x, z) : 0; if (c >= 1) return 0; let w0, w1;                // vertex displacement by the wind relief (upward only: things placed on groundH are slightly sunk in the snow, never floating)
    if (rect) { w0 = rs <= .16 ? 1 : 0; w1 = rs <= .45 ? 1 : 0; } else { const e = max(abs(x - cx), abs(z - cz)); w0 = R0 ? 1 - sstep(.72 * R0, .96 * R0, e) : 0; w1 = R1 ? 1 - sstep(.72 * R1, .96 * R1, e) : 0; }
    if (w1 <= 0) return 0; const r = reliefH(x, z, wx, wz); return rip * (1 - c) * (w1 * r[0] + w0 * r[1]); };
  // heights of each ring on its own grid (+ a margin for normals and curvature)
  RS.forEach((r, k) => { const pad = max(1, round(.5 / r.s)); r.pad = pad; r.w = r.i1 - r.i0 + 1 + 2 * pad; r.hh = r.j1 - r.j0 + 1 + 2 * pad; r.H = new Float32Array(r.w * r.hh); r.V = new Int32Array(r.w * r.hh).fill(-1);
    r.at = (i, j) => (i - r.i0 + pad) + (j - r.j0 + pad) * r.w;
    for (let j = r.j0 - pad; j <= r.j1 + pad; j++) for (let i = r.i0 - pad; i <= r.i1 + pad; i++) { if (r.M > 0 && max(abs(i), abs(j)) < r.M - pad) continue; r.H[r.at(i, j)] = h(r.ox + i * r.s, r.oz + j * r.s); }
    const inner = RS[k - 1], q = inner ? round(r.s / inner.s) : 1;
    r.vert = (i, j) => { if (inner && max(abs(i), abs(j)) <= r.M) return inner.vert(i * q, j * q);                       // a vertex on the border of a hole belongs to the finer ring
      const a = r.at(i, j); if (r.V[a] >= 0) return r.V[a]; const H = r.H, e = pad, s = r.s, y = H[a];
      const dx = (H[a + 1] - H[a - 1]) / (2 * s), dz = (H[a + r.w] - H[a - r.w]) / (2 * s), l = 1 / hypot(dx, 1, dz);
      const lap = (H[a + e] + H[a - e] + H[a + e * r.w] + H[a - e * r.w] - 4 * y) / (e * s * e * s);
      pos.push(r.ox + i * s, y + disp(r.ox + i * s, r.oz + j * s), r.oz + j * s); nrm.push(-dx * l, l, -dz * l); sn.push(clamp(lap * .55 * cavity, 0, .7), 0, 0); return (r.V[a] = pos.length / 3 - 1); }; });   // normal from the base height: the relief is added by the shader per pixel
  const tri = (a, b, c) => { const ax = pos[a * 3], az = pos[a * 3 + 2], o = (pos[b * 3] - ax) * (pos[c * 3 + 2] - az) - (pos[b * 3 + 2] - az) * (pos[c * 3] - ax); if (o < 0) idx.push(a, b, c); else if (o > 0) idx.push(a, c, b); };   // always facing up
  const fans = new Map();
  RS.forEach((r, k) => { const inner = RS[k - 1], q = inner ? round(r.s / inner.s) : 1, M = r.M;
    for (let j = r.j0; j < r.j1; j++) for (let i = r.i0; i < r.i1; i++) {
      if (M > 0 && i >= -M && i < M && j >= -M && j < M) continue;                                                       // hole (finer ring)
      const edgeX = M > 0 && (i === M || i === -M - 1) && j >= -M && j < M, edgeZ = M > 0 && (j === M || j === -M - 1) && i >= -M && i < M;
      if (edgeX || edgeZ) {                                                                                           // cell at the border: a fan to the fine vertices of the border
        const E = [], ie = i === M ? M : i === -M - 1 ? -M : 0, je = j === M ? M : j === -M - 1 ? -M : 0;
        for (let m = 0; m <= q; m++) E.push(edgeX ? inner.vert(ie * q, j * q + m) : inner.vert(i * q + m, je * q));
        const o0 = edgeX ? r.vert(i === M ? i + 1 : i, j) : r.vert(i, j === M ? j + 1 : j), o1 = edgeX ? r.vert(i === M ? i + 1 : i, j + 1) : r.vert(i + 1, j === M ? j + 1 : j), hm = q >> 1, T = [];
        for (let m = 0; m < q; m++) T.push([m < hm ? o0 : o1, E[m], E[m + 1]]); T.push([o0, E[hm], o1]); T.forEach(t => tri(...t)); fans.set(k + ':' + i + ':' + j, T);
      } else { const a = r.vert(i, j), b = r.vert(i + 1, j), c = r.vert(i, j + 1), d = r.vert(i + 1, j + 1); tri(a, b, d); tri(a, d, c); }
    } });
  const g = mkGeo(pos, idx, sn, nrm), mesh = snowMesh(ctx, g, mat, 'snowTerrain', cast), group = new THREE.Group(); group.add(mesh); group.name = 'terrain';
  const P = g.attributes.position.array, NR = g.attributes.normal.array;
  const bary = (x, z, a, b, c) => { const ax = P[a * 3], az = P[a * 3 + 2], bx = P[b * 3] - ax, bz = P[b * 3 + 2] - az, qx = P[c * 3] - ax, qz = P[c * 3 + 2] - az, det = bx * qz - bz * qx; if (abs(det) < 1e-12) return null;
    const u = ((x - ax) * qz - (z - az) * qx) / det, v = (bx * (z - az) - bz * (x - ax)) / det; return u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6 ? [a, b, c, 1 - u - v, u, v] : null; };
  function locate(x, z) {                                                                                             // mesh triangle above the point (x, z) and its weights
    for (let k = 0; k < RS.length; k++) { const r = RS[k], fi = (x - r.ox) / r.s, fj = (z - r.oz) / r.s, i = min(r.i1 - 1, max(r.i0, floor(fi))), j = min(r.j1 - 1, max(r.j0, floor(fj)));
      if (fi < r.i0 || fi > r.i1 || fj < r.j0 || fj > r.j1) continue; if (r.M > 0 && i >= -r.M && i < r.M && j >= -r.M && j < r.M) continue;
      const T = fans.get(k + ':' + i + ':' + j); if (T) { for (const t of T) { const w = bary(x, z, t[0], t[1], t[2]); if (w) return w; } return null; }
      const a = r.vert(i, j), b = r.vert(i + 1, j), c = r.vert(i, j + 1), d = r.vert(i + 1, j + 1); return bary(x, z, a, b, d) || bary(x, z, a, d, c); }
    return null;
  }
  const hAt = (x, z) => { const w = locate(x, z); return w ? P[w[0] * 3 + 1] * w[3] + P[w[1] * 3 + 1] * w[4] + P[w[2] * 3 + 1] * w[5] : h(x, z); };
  const nAt = (x, z) => { const w = locate(x, z); let nx, ny, nz; if (w) { nx = NR[w[0] * 3] * w[3] + NR[w[1] * 3] * w[4] + NR[w[2] * 3] * w[5]; ny = NR[w[0] * 3 + 1] * w[3] + NR[w[1] * 3 + 1] * w[4] + NR[w[2] * 3 + 1] * w[5]; nz = NR[w[0] * 3 + 2] * w[3] + NR[w[1] * 3 + 2] * w[4] + NR[w[2] * 3 + 2] * w[5]; }
    else { const e = .2; nx = -(h(x + e, z) - h(x - e, z)) / (2 * e); nz = -(h(x, z + e) - h(x, z - e)) / (2 * e); ny = 1; } const l = 1 / hypot(nx, ny, nz); return [nx * l, ny * l, nz * l]; };   // the normal the terrain is shaded with at a point
  const SN = g.attributes.aSnow.array, cAt = (x, z) => { const w = locate(x, z); return w ? SN[w[0] * 3] * w[3] + SN[w[1] * 3] * w[4] + SN[w[2] * 3] * w[5] : 0; };   // cavity occlusion (aSnow.x) at a point
  const out = { group, mesh, hAt, nAt, cAt, src: h, near: (x, z) => rect ? x >= rings.x0 && x <= rings.x1 && z >= rings.z0 && z <= rings.z1 : max(abs(x - cx), abs(z - cz)) < max(R1, RS[0].R), rings: RS.map(r => [r.R, r.s]), stats: { verts: pos.length / 3, tris: idx.length / 3 } };
  shared(ctx).grounds.push(out); return out;
}

// ── DRIFT ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
// drift(ctx, { w, d, h, seed, kind, mat }) → { group, mesh }. Origin on the ground at the center, w = size along X, d = along Z, h = height.
//   'mound'   rounded drift: windward side (−X) gentle, lee side (+X) steeper, the crest undulates
//   'ripple'  low field of 3–4 blown-out ridges (sastrugi) across X with a sharper lee edge
//   'cornice' drift with an overhanging edge: gentle approach from +Z, a crest with an overhang and a blown-out hollow toward −Z (the −Z side belongs to a trunk, rock or wall)
// Edges blend smoothly into the ground. On uneven ground: ground = terrain() object (or height function) + pos: [x, z] + yaw; the group then places itself and the drift follows the ground.
// cast: casts a shadow (default for 'mound' and 'cornice' taller than 25 cm; the shadow is cast by an invisible copy shifted 2.2 cm down). 'ripple' does not cast a map shadow by default (it would be jagged at low sun):
//   the shader computes the shadow of the ridges on the lee side from the aSnowD attribute (smooth edge, correct for any sun direction).
export function drift(ctx, { w = 2.4, d = 1.6, h = .45, seed = 1, kind = 'mound', mat, ground, pos, yaw = 0, cast } = {}) {
  const R = rng(seed * 977 + 13), o1 = R() * 50, o2 = R() * 50, ph = R() * TAU; let g;
  const lump = (x, z, f = 1) => fbm(x * 1.7 * f + o1, z * 1.7 * f + o2, 3) - .5;
  if (kind === 'cornice') {
    const nu = max(24, round(w / .045)), nv = 60;
    g = paramGeo(nu, nv, (u, v0) => { const v = v0 < .34 ? v0 / .34 * .5 : v0 < .74 ? .5 + (v0 - .34) / .40 * .22 : .72 + (v0 - .74) / .26 * .28, x = (u - .5) * w,   // mesh rows: 20 approach, 24 overhang, 16 hollow
      e = abs(u * 2 - 1), sc = pow(max(1 - pow(e, 2.3), 0), .75), k = sc * (1 + .22 * lump(x, 0, .8)), hh = h * k;
      const zc = -d * (.10 + .07 * sin(x * 2.3 / max(w, .5) * 3 + ph)) * sc, rl = hh * .17, zt = d * .5 * (.35 + .65 * sc); let z, y, oc = 0;
      if (v < .5) { const a = v / .5, s = bump(a); z = lerp(zt, zc, a); y = hh * pow(s, 1.25) * (1 + .05 * lump(x, z, 2.4)); }                 // approach
      else if (v < .72) { const a = (v - .5) / .22, th = a * PI * .92; z = zc - rl * sin(th) * 1.25; y = hh - rl * (1 - cos(th)); oc = .5 * bump(a * 1.4 - .4); }   // overhang
      else { const a = (v - .72) / .28, th = PI * .92, zn = zc - rl * sin(th) * 1.25 + rl * .55 * sin(a * PI) * (1 - a), yn = hh - rl * (1 - cos(th));
        z = lerp(zn, -d * .5 * (.4 + .6 * sc), pow(a, .85)); y = yn * pow(1 - a, 2.1); oc = .55 * (1 - a) + .15; }                                 // blown-out hollow
      return [x, y - (v0 === 0 || v0 === 1 || u === 0 || u === 1 ? .006 : 0), z, oc * sc, .25 * sc, 0]; }); edgeUp(g, nu, nv, nu / 1.75);
  } else {
    const nx = max(20, round(w / .05)), nz = max(16, round(d / .05));
    g = paramGeo(nx, nz, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, x = a * w / 2, z = b * d / 2; let y, oc = 0, lee = 0;
      const wv = pow(max(1 - b * b, 0), 1.25) * bump((1 - abs(b)) * 4);
      if (kind === 'ripple') {                                                                                         // low blown dune: rounded irregular footprint (the foot fades into the ground with zero slope, no straight edge), a soft base with 3–4 low waves on it
        const rr = hypot(a, b) * (1.06 + .22 * lump(x, z, .45)), env = pow(bump(1 - rr), 1.2), p = (a * 1.75 + .16 * sin(b * 3.1 + ph) + .35 * lump(x, z, .7)) + 8, k = floor(p), f = p - k;
        const lens = q => .40 + .60 * bump(.5 + .85 * sin(b * 2.3 + q * 2.4 + ph * 1.7)), lk = lens(k), lz = f >= .5 ? lk : lens(k - 1);   // a ridge is a lens (it rises and fades along itself), neighbors are offset. lz = the ridge that shades this point
        const saw = f < .68 ? pow(f / .68, 1.15) : 1 - bump((f - .68) / .32); y = h * env * (.45 + .55 * saw * lk) * (1 + .10 * lump(x, z, 2));
        const tro = f >= .68 ? bump((f - .72) / .22) : 1 - bump(f / .16); oc = .24 * env * lz * tro;                                                                // foot of the lee side: a slightly shaded cavity (continuous across the wave boundary)
        lee = env * lz * clamp(h / .34, .45, 1) * .8 * (f >= .68 ? bump((f - .68) / .10) : pow(max(0, 1 - f / .30), 1.7)); }                                         // lee side of the ridge and the band behind it: when the sun is on the windward side, the ridge shadow lies there (computed by the shader from the sun direction, smooth edge)
      else { const uc = .22 + .16 * sin(b * 2.2 + ph), pu = a < uc ? pow(bump((a + 1) / (uc + 1)), 1.15) : pow(bump((1 - a) / (1 - uc)), .82); y = h * pu * wv * (1 + .14 * lump(x, z)) ; oc = a > uc ? .22 * pu * wv * bump((a - uc) * 3) : 0; }
      const edge = min(1 - abs(a), 1 - abs(b)); return [x, y * bump(edge * 7) - (edge < 1e-6 ? .006 : 0), z, oc, 0, 0, lee * bump(edge * 7), 0]; }); edgeUp(g, nx, nz, nx / 1.75);
  }
  const mesh = snowMesh(ctx, g, mat || lifted(snowMaterial(ctx)), 'drift:' + kind, false), group = new THREE.Group(); group.add(mesh); group.name = 'drift'; if (cast ?? (kind !== 'ripple' && h > .25)) caster(mesh);
  // seating on the ground: the vertex shifts by the ground height below it (including the terrain's wind relief), normal = ground slope + drift slope (at the edge exactly the terrain normal: the drift blends into the ground)
  const P = g.attributes.position, Nn = g.attributes.normal, A = g.attributes.aSnow, P0 = P.array.slice(), N0 = Nn.array.slice(), A0 = A.array.slice();
  const fit = (G, e) => { const gh = G.hAt, gn = G.nAt, gc = G.cAt, y0 = e[13];                                           // e = elements of the group matrix (translation + rotation about Y)
    for (let i = 0; i < P.count; i++) { const x = P0[i * 3], yl = P0[i * 3 + 1], z = P0[i * 3 + 2], wx = e[0] * x + e[8] * z + e[12], wz = e[2] * x + e[10] * z + e[14], nx0 = N0[i * 3], ny0 = N0[i * 3 + 1], nz0 = N0[i * 3 + 2];
      P.setY(i, yl + gh(wx, wz) - y0); if (gc) A.setX(i, max(A0[i * 3], gc(wx, wz) * (1 - bump(yl / .05))));
      if (gn && ny0 > .25) { const n = gn(wx, wz), gx = -n[0] / n[1], gz = -n[2] / n[1], sx = gx * e[0] + gz * e[2] - nx0 / ny0, zParam = gx * e[8] + gz * e[10] - nz0 / ny0, l = 1 / hypot(sx, 1, zParam); Nn.setXYZ(i, -sx * l, l, -zParam * l); } }
    P.needsUpdate = Nn.needsUpdate = A.needsUpdate = true; g.computeBoundingSphere(); };
  if (ground && pos) { const G = groundOf(ctx, ground); group.position.set(pos[0], G.hAt(pos[0], pos[1]), pos[1]); group.rotation.y = yaw; group.updateMatrix(); fit(G, group.matrix.elements); }
  else { const K = [0, 0, 0, 0, 0, 0];                                                                                 // without `ground`: the drift adapts to the terrain of this stage by itself, based on where the world placed it (once, again only when it moves)
    const lazy = () => { const n = shared(ctx).grounds.length; if (!n) return; const e = group.matrixWorld.elements, k = [n, e[0], e[8], e[12], e[13], e[14]]; if (k.every((v, i) => abs(v - K[i]) < 5e-4)) return; k.forEach((v, i) => { K[i] = v; }); fit(groundOf(ctx), e); };
    // seating BEFORE the frame, not while drawing the mesh: three.js walks the world matrices at the start of every render (before shadows and geometry upload), so even the first frame with the drift in view is seated and the image does not depend on render history
    const umw = group.updateMatrixWorld; group.updateMatrixWorld = function (force) { umw.call(this, force); lazy(); };
    const now = () => { group.updateWorldMatrix(true, false); lazy(); }; mesh.onBeforeRender = now; mesh.children.forEach(c => { c.onBeforeShadow = now; }); group.userData.fitGround = now; }
  return { group, mesh };
}

// ── SNIPER'S PARAPET ─────────────────────────────────────────────────────────────────────────────────────────────────────
// parapet(ctx, L.P.parapet) → { group, mesh, notch: Vector3 (point where the rifle lies: the saddle floor), crest: (z) → crest height, pit, lumps }
//   Group origin = the sniper's post (L.HIDE on the snow surface); anchor coordinates are local to it. An arc around the shooter from x0 to x1 (in the middle), height h, half width halfW.
//   Shape: a hand-heaped, packed wall = a loaf with a rounded uneven top (lumps ±3–4 cm), steep inner wall, more sloped outer wall, two layer grooves,
//   pushed-up snow at the foot, ends fading into the ground, glove prints in clusters near the saddle. Saddle = a Gaussian trough ≈ 20 cm wide across the wall: by default below the rifle from L.P.rifle
//   (z = rifle axis, floor 4.3 cm below the barrel axis so the forestock rests on the snow); if the floor is higher than h, the top rises gradually toward the saddle (0.6 m on each side). Another saddle: notch: { z, y, w }.
//   pit: true (default) also adds the packed prone hollow behind the wall to the group (pit()); pit: false omits it. lumps: true (default) adds fallen lumps around the wall (lumps()); lumps: false omits them.
export function parapet(ctx, { x0 = .62, x1 = 1.18, h = .27, halfW = 1.25, notch, seed = 5, mat, pit: wantPit = true, lumps: wantLumps = true } = L.P.parapet) {
  const R = rng(seed * 131 + 7), xm = (x0 + x1) / 2, Rr = max(halfW * 1.25, 1.5), xc = xm - Rr, fm = Math.asin(min(.97, halfW / Rr)), T0 = (x1 - x0) / 2, rf = L.P.rifle, arc = fm * Rr;
  const nt = notch || (rf ? { z: (rf.butt[2] + rf.muzzle[2]) / 2, y: lerp(rf.butt[1], rf.muzzle[1], clamp((xm - rf.butt[0]) / (rf.muzzle[0] - rf.butt[0]))) - .043, w: .13 } : { z: 0, y: h - .04, w: .13 });
  const sN = Math.asin(clamp(nt.z / Rr, -1, 1)) / fm, o1 = R() * 40, o2 = R() * 40, o3 = R() * 40, sg = (nt.w || .13) * .62, CL = .24;                    // sg = σ of the saddle trough (w .13 → width ≈ 20 cm), CL = lump size
  const win = s => { const e = abs(s); return e < .64 ? 1 : pow(cos(PI / 2 * min(1, (e - .64) / .36)), 2); };                                            // ends: cos² fade-out
  const Hs = s => { const dz = (s - sN) * arc, swell = max(0, nt.y + .055 - h) * exp(-dz * dz / (.6 * .6)); return (h * (1 + .13 * clamp((fbm(s * arc / .30 + o1, 1.7, 2) - .47) * 2.6, -1, 1)) + swell) * win(s); };   // top: lumps ±3–4 cm every 30–60 cm
  const Ts = s => T0 * (1 - .30 * bump((abs(s) - .35) / .65));
  const QS = 2.2, WF = .84, surf = (s, qq) => { const f = s * fm, cf = cos(f), sf = sin(f), cxp = xc + Rr * cf, czp = Rr * sf, q = clamp(qq, -1, 1), a = abs(q), aq = abs(qq), outer = q > 0, Hh = Hs(s), T = Ts(s) * (outer ? 1.30 : .90);   // |qq| > 1 = rim on the ground around the foot
    const core = a < WF ? pow(1 - pow(a / WF, outer ? 4.4 : 6.5), .56) : 0;                                                                              // wall: flat packed top, rounded shoulders, inner wall (near the shooter) steeper
    const fil = .14 * pow(1 - sstep(.72, 1.32, aq), 2) * (.7 + .6 * fbm(s * arc / .22 + o2, (outer ? 3.1 : 7.7) + o1, 2));                               // pushed-up snow at the foot
    const rad = qq * T * (1 + .15 * (fbm(s * arc / .28 + o2, q * 1.3 + o1, 2) - .5) * 2 * core * win(s));
    let x = cxp + cf * rad, z = czp + sf * rad, y = smax(Hh * core * (1 + .11 * (fbm(x * 4.3 + o1, z * 4.3 + o2, 3) - .5) * 2 * bump(core * 2)), Hh * fil, .012) - .006;
    const dzn = z - nt.z, gs = exp(-dzn * dzn / (2 * sg * sg)); y -= max(0, y - nt.y) * gs;                                                              // saddle: a trough across the whole wall (floor at height nt.y)
    const gro = gs * bump(1 - max(0, nt.y - y) / .04), wall = bump((a - .5) / .12) * (a < WF ? 1 : 0) * bump(Hh / .12) * (1 - gs) * (.35 + .65 * sstep(.35, .6, fbm(s * arc / .6 + o3, 5.3, 2)));
    const grv = wall * (exp(-pow((y - Hh * (.34 + .05 * sin(s * 7.3 + o3))) / .011, 2)) + exp(-pow((y - Hh * (.67 + .04 * sin(s * 5.1 + o1))) / .011, 2))), sgn = outer ? 1 : -1;   // two layer grooves (where more snow was added)
    x -= sgn * cf * .006 * grv; z -= sgn * sf * .006 * grv;
    return [x, y, z, core, gro, cxp, czp, Hh, grv]; };
  const pats = [];                                                                                                                                       // glove prints: shallow pressed areas near the saddle (top and inner wall) and a few along the wall
  for (let i = 0; i < 12; i++) pats.push({ s: clamp(sN + (R() < .5 ? -1 : 1) * (.12 + .55 * pow(R(), 1.6)) / arc, -.9, .9), q: R() < .55 ? (R() * 2 - 1) * .5 : -(.62 + .16 * R()), r: .06 + .04 * R(), dp: .007 + .008 * R() });
  for (let i = 0; i < 7; i++) pats.push({ s: (R() * 2 - 1) * .85, q: R() < .5 ? (R() * 2 - 1) * .55 : (R() < .6 ? -1 : 1) * (.62 + .16 * R()), r: .06 + .04 * R(), dp: .006 + .007 * R() });
  for (let i = 0; i < 5; i++) pats.push({ s: (R() * 2 - 1) * .8, q: (R() * 2 - 1) * .7, r: .11 + .05 * R(), dp: .006 + .005 * R() });
  for (const t of pats) { const p = surf(t.s, t.q); t.x = p[0]; t.y = p[1]; t.z = p[2]; }                                                                  // print centers on the surface (distance is measured in space so they are round even on the steep wall)
  const ns = 230, nc = 156, qmap = t => { const a = abs(t), b = a < .30 ? a / .30 * .55 : a < .74 ? .55 + (a - .30) / .44 * .32 : .87 + pow((a - .74) / .26, 1.5) * (QS - .87); return t < 0 ? -b : b; },   // more mesh rows on the wall and at the foot
    g = paramGeo(ns, nc, (u, v) => { const s = u * 2 - 1, qq = qmap(v * 2 - 1), aq = abs(qq); let [x, y, z, core, gro, cxp, czp, Hh, grv] = surf(s, qq);
    let dent = 0; for (const t of pats) { const dx = x - t.x, dy = y - t.y, dz = z - t.z; if (abs(dx) > t.r || abs(dy) > t.r || abs(dz) > t.r) continue; dent += t.dp * bump(1 - hypot(dx, dy, dz) / t.r); }
    dent = min(dent, .018) * bump(core * 3) * (1 - gro);
    const cl = cell3(x + o1, y * 1.25, z + o2, CL), kr = sstep(0, .10, cl[1] - cl[0]), dome = max(0, 1 - pow(cl[0] / (CL * .62), 2));                     // lumps: the wall is heaped from loaf-sized lumps and packed by hand. A lump = a soft pillow (it falls smoothly to zero at the cell border, no net of sharp folds)
    const lm = bump(core * 2.2) * (1 - gro) * win(s) * (1 - min(1, dent / .008) * .7), fold = sstep(.47, .72, fbm(s * arc / .55 + o3, clamp(qq, -1, 1) * 1.2 + 4.1, 2)), dl = lm * (.014 * dome * kr - .008 * (1 - kr) * fold) - dent;   // fold = places where a deeper crease remained between lumps (only part of the wall)
    const ix = cxp - x, iy = Hh * .35 - y, iz = czp - z, il = 1 / (hypot(ix, iy, iz) || 1); x -= ix * il * dl; y -= iy * il * dl; z -= iz * il * dl;        // lumps outward from the core of the wall, folds and prints into it
    y -= .004 * (1 - bump((QS - aq) / .22)) + .004 * (1 - bump((1 - abs(s)) * 16));                                                                      // edge of the rim and the ends just below the ground
    const f = s * fm, cw = pow(bump((aq - .70) / .14) * bump((QS - aq) / (QS - 1)), 2) * bump(Hh / .12) * Math.sign(qq);                                 // foot of the wall: direction away from the wall (contact shadow), the weight fades quickly
    return [x, y, z, .15 * (1 - core) * bump((1.4 - aq) / .6) * bump(Hh / .08) + .22 * gro + dent * 9 + grv * .16 + (1 - kr) * (.07 + .15 * fold) * lm, clamp(core * 2 + .7 * bump((1.3 - aq) / .45)), 0, cos(f) * cw, sin(f) * cw]; });
  { const Nn = g.attributes.normal, cu = ns + 1; for (let j = 0; j <= nc; j++) for (let i = 0; i <= ns; i++) if (j < 2 || j > nc - 2 || i < 1 || i > ns - 1) Nn.setXYZ(j * cu + i, 0, 1, 0); }   // outermost rim rows: ground normal (the rim blends into the ground)
  const mesh = caster(snowMesh(ctx, g, mat || lifted(snowMaterial(ctx)), 'parapet')), group = new THREE.Group(); group.add(mesh); group.name = 'parapet';
  const crest = z => { const s = clamp(Math.asin(clamp(z / Rr, -1, 1)) / fm, -1, 1); return surf(s, 0)[1]; }, out = { group, mesh, notch: V3(xm, crest(nt.z), nt.z), crest, pit: null, lumps: null };
  if (wantPit) { out.pit = pit(ctx, { seed: seed + 4, parapet: { x0, x1, h, halfW } }); group.add(out.pit.group); }
  if (wantLumps) { const pts = [], add = (s, qq, r) => { if (abs(s - sN) * arc < .28) return; const p = surf(s, qq); pts.push([p[0], p[1], p[2], r]); };   // fallen lumps: at the outer foot, a few at the inner foot, on the shoulders and at the ends (not at the saddle)
    for (let i = 0; i < 16; i++) add((R() * 2 - 1) * .92, 1.02 + .55 * pow(R(), 1.5), .022 + .05 * pow(R(), 2));
    for (let i = 0; i < 6; i++) add((R() * 2 - 1) * .9, -(1.0 + .25 * R()), .02 + .03 * pow(R(), 2));
    for (let i = 0; i < 6; i++) add((R() * 2 - 1) * .8, (R() < .7 ? 1 : -1) * (.36 + .2 * R()), .022 + .022 * R());
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) add(e * (.86 + .13 * R()), (R() * 2 - 1) * 1.4, .025 + .04 * pow(R(), 2));
    out.lumps = lumps(ctx, { pts, seed: seed + 9 }); group.add(out.lumps.group); }
  return out;
}

// ── PRONE HOLLOW ───────────────────────────────────────────────────────────────────────────────────────────────────────────
// pit(ctx, { x0 = −1.62, x1 = .58, halfW = .6, seed, mat, ground, parapet = L.P.parapet }) → { group, mesh }. Origin = the sniper's post. The shooter's packed bed behind the wall:
//   a packed surface (2 cm ABOVE the original snow so a prone figure with a point at y = 0 sinks slightly into it), around it a low uneven rim of pushed-up snow (≈ 5 cm), in front it merges
//   into the foot of the wall; in the bed a groove along the body and prints of knees, toe caps and elbows. Packed material (aSnow.y). parapet() adds it by itself (the option pit: false turns it off).
export function pit(ctx, { x0 = -1.62, x1 = .58, halfW = .6, seed = 9, mat, ground, parapet: pp = L.P.parapet } = {}) {
  const R = rng(seed * 71 + 5), o1 = R() * 30, o2 = R() * 30, G0 = groundOf(ctx, L.groundH), gy0 = G0.hAt(L.HIDE.x, L.HIDE.z), gnd = ground || ((x, z) => G0.hAt(L.HIDE.x + x, L.HIDE.z + z) - gy0), gnr = !ground && G0.nAt ? (x, z) => G0.nAt(L.HIDE.x + x, L.HIDE.z + z) : null;
  const xm = (pp.x0 + pp.x1) / 2, Rr = max(pp.halfW * 1.25, 1.5), xc = xm - Rr, Tin = (pp.x1 - pp.x0) / 2 * .9 * .84, fmP = Math.asin(min(.97, pp.halfW / Rr));                                     // inner foot of the wall = circle centered at (xc, 0) with radius Rr − Tin
  const mg = .52, ax = x0 - mg, bx = xm, hz = halfW + mg, st = .017, nx = round((bx - ax) / st), nz = round(2 * hz / st), mx = (x0 + x1) / 2, rx = (x1 - x0) / 2;
  const dents = [[-.60, .13, .085, .07, .014], [-.62, -.14, .08, .07, .013], [-1.30, .17, .05, .10, .015], [-1.33, -.16, .05, .10, .014], [.20, .29, .06, .055, .012], [.17, -.30, .06, .055, .013]];   // knees, toe caps, elbows (the hero lies with the chest above x = −.4)
  for (let i = 0; i < 9; i++) dents.push([lerp(x0 + .2, x1 - .25, R()), (R() * 2 - 1) * halfW * .75, .05 + .06 * R(), .05 + .05 * R(), .005 + .006 * R()]);
  const det = [], g = paramGeo(nx, nz, (u, v) => { const x = lerp(ax, bx, u), z = lerp(-hz, hz, v), ex = (x - mx) / rx, b = halfW * (.70 + .30 * sstep(-1, .1, ex)), xr = x * .829 - z * .559, zr = x * .559 + z * .829;   // noise in rotated coordinates and only low frequencies: noise cells ≈ 10 cm aligned with the mesh made the post's AO draw diamond facets
    const dS = (1 - pow(pow(abs(min(ex, 0)), 3) + pow(abs(z) / b, 3), 1 / 3)) * halfW + .12 * (fbm(xr * 1.5 + o1, zr * 1.5 + o2, 2) - .5), dA = (Rr - Tin) - hypot(x - xc, z), d = min(dS, dA + .15);   // d = depth inside the bed outline (m)
    const bed = sstep(-.02, .08, d), rk = sstep(-.03, .12, dA - dS), rim = (d > -.05 ? exp(-pow((d + .05) / .085, 2)) : exp(-pow((d + .05) / .19, 2))) * rk * (.55 + .9 * fbm(xr * 2.1 + o2, zr * 2.1 + o1, 2));
    let dn = .008 * exp(-pow(z / .2, 2)) * sstep(x0 + .12, x0 + .5, x) * (1 - sstep(.2, .5, x));                                                         // groove along the body
    for (const t of dents) { const qx = (x - t[0]) / t[2], qz = (z - t[1]) / t[3], rr = qx * qx + qz * qz; if (rr < 1) dn += t[4] * bump(1 - sqrt(rr)); }
    dn = min(dn, .017) * bed; const edge = min(u, 1 - u, v, 1 - v), fine = (fbm(xr * 3.1 + o1, zr * 3.1 + o2, 2) - .5) * .010 * bed; det.push(dn - fine);
    const y = .020 * bed + .055 * rim + (vnoise(xr * 1.4 + o2, zr * 1.4 + o1) - .5) * .006 * bed + fine - dn + .002 - .008 * (1 - bump(edge * 12));
    const rl = hypot(x - xc, z) || 1, cw = dA > -.25 ? (1 - sstep(.05, .32, dA)) * bump((1 - abs(atan2(z, x - xc)) / fmP) / .3) : 0;                                                                     // at the inner foot of the wall: contact shadow (direction away from the wall = into the bed), otherwise the shadow map lets a light line through there
    return [x, y, z, clamp(dn * 24 + .20 * bed * (1 - sstep(0, .14, dA)) + .10 * bed * (1 - bump(d / .12))), clamp(.95 * bed + .55 * rim), 0, -(x - xc) / rl * cw, -z / rl * cw]; });
  // prints, groove and small bumps stay ONLY in normals and occlusion (aSnow.x), vertex positions are smooth: the post's AO takes its normal from depth per triangle and turns every mesh curvature at the wall into facets
  edgeUp(g, nx, nz, 12, true); { const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + det[i]); } seat(g, gnd, gnr);   // ground height only now: normals come from the own shape + the smooth terrain normal
  const m = mat || lifted(snowMaterial(ctx)); m.polygonOffsetUnits = -5; const mesh = snowMesh(ctx, g, m, 'pit', false), group = new THREE.Group(); group.add(mesh); group.name = 'pit';
  return { group, mesh };
}

// ── ICE PATCH ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// ledge(ctx, L.P.ledge) → { group, mesh }. Origin = the sniper's post. A smooth ice slab in front of the wall (water poured on snow and frozen): irregular edge, a frozen-on snow rim (≈ 2.5 cm),
//   center ~1 cm above the snow, the ice (aSnow.z) turns at the edge into frozen crust and that into snow; the slab reaches under the foot of the wall. ground(x, z) = ground height relative to the origin
//   (default the terrain of this stage built from L.groundH, otherwise groundH around L.HIDE). parapet = wall anchor (contact shadow at its foot).
export function ledge(ctx, { x0 = 1.18, x1 = 2.9, halfW = .9, seed = 3, mat, ground, parapet: pp = L.P.parapet } = L.P.ledge) {
  const R = rng(seed * 59 + 3), o1 = R() * 30, o2 = R() * 30, G0 = groundOf(ctx, L.groundH), gy0 = G0.hAt(L.HIDE.x, L.HIDE.z), gnd = ground || ((x, z) => G0.hAt(L.HIDE.x + x, L.HIDE.z + z) - gy0), gnr = !ground && G0.nAt ? (x, z) => G0.nAt(L.HIDE.x + x, L.HIDE.z + z) : null;
  const pxm = (pp.x0 + pp.x1) / 2, pRr = max(pp.halfW * 1.25, 1.5), pxc = pxm - pRr, pTo = (pp.x1 - pp.x0) / 2 * 1.3 * .84, fmP = Math.asin(min(.97, pp.halfW / pRr));                                // outer foot of the wall = circle centered at (pxc, 0) with radius pRr + pTo
  const ax = x0 - .35, bx = x1 + .42, hz = halfW + .42, st = .028, nx = round((bx - ax) / st), nz = round(2 * hz / st), mx = (x0 - .2 + x1) / 2, rx = (x1 - x0 + .2) / 2;
  const g = paramGeo(nx, nz, (u, v) => { const x = lerp(ax, bx, u), z = lerp(-hz, hz, v), ex = abs(x - mx) / rx, ez = abs(z) / (halfW * (1 - .22 * bump((x - mx) / rx * .5 + .5)));
    const rl = hypot(x - pxc, z) || 1, dw = rl - pRr - pTo, cw = (1 - sstep(.04, .34, dw)) * bump((1 - abs(atan2(z, x - pxc)) / fmP) / .3), nw = sstep(.0, .13, dw);                                        // dw = distance from the foot of the wall, near it the contact shadow (direction away from the wall) and the snow rim (ice does not reach under the wall's rim)
    const sd = 1 - pow(pow(ex, 2.5) + pow(ez, 2.5), 1 / 2.5) + .26 * (fbm(x * 2.3 + o1, z * 2.3 + o2, 3) - .5) + .05 * (vnoise(x * 11 + o2, z * 11 + o1) - .5);
    const ic = bump(sd / .09) * nw, rim = bump(1 - abs(sd - .02) / .10) * nw, out = bump((sd + .42) / .30), edge = min(u, 1 - u, v, 1 - v);
    const y = .010 * ic + .025 * rim * (.5 + vnoise(x * 6.3 + o1, z * 6.3 + o2)) + .003 + (vnoise(x * 3.3 + o1, z * 3.3 + o2) - .5) * .003 * ic - .009 * (1 - bump(edge * 10)) - .016 * (1 - sstep(-.06, .10, dw));
    return [x, y, z, .12 * rim * (1 - ic), .7 * out * (1 - ic) * bump(edge * 7), ic, (x - pxc) / rl * cw, z / rl * cw]; });
  edgeUp(g, nx, nz, 10); seat(g, gnd, gnr);
  const m = mat || lifted(snowMaterial(ctx)); m.polygonOffsetUnits = -8; const mesh = snowMesh(ctx, g, m, 'ledge', false), group = new THREE.Group(); group.add(mesh); group.name = 'ledge';
  return { group, mesh };
}

// ── SNOW PILLOW ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// cap(ctx, { w, d, t, seed, round, overhang, sag, base, mat }) → { group, mesh }. Origin = footprint center on the TOP of the object (y = 0 is the surface the snow lies on).
//   A pillow over a w × d footprint: t thick in the middle (thinner for a narrow footprint), edges rounded and overhanging by `overhang` (default .45 t), slightly sagging below the edge (`sag`),
//   darker underside of the overhang (aSnow.x). round = 0–1 corner rounding of the footprint (true = ellipse / circle, default .35). base(x, z) → height of the object's surface below the point (for round and sloped objects).
export function cap(ctx, { w = 1, d = .5, t = .12, seed = 1, round: rd = .35, overhang, sag, base, mat } = {}) {
  const R = rng(seed * 313 + 5), o1 = R() * 60, o2 = R() * 60, hw = w / 2, hd = d / 2, rr = clamp(rd === true ? 1 : +rd, .04, 1) * min(hw, hd), ov = overhang ?? t * .45, sg = sag ?? t * .28;
  // perimeter of the rounded rectangle uniformly by length: point B, outward normal N, nearest skeleton point M
  const sx = hw - rr, zParam = hd - rr, per = 4 * (sx + zParam) + TAU * rr, ns = clamp(round(per / max(.03, min(t * .35, .08))), 28, 240), ring = [];
  const segs = [[sx, -zParam, sx, zParam, 1, 0], [sx, zParam, -sx, zParam, 0, 1], [-sx, zParam, -sx, -zParam, -1, 0], [-sx, -zParam, sx, -zParam, 0, -1]];          // straight segments (start, end, normal), quarter circles between them
  for (let i = 0; i < ns; i++) { let s = (i / ns) * per, bx, bz, nx, nz, done = false;
    for (let k = 0; k < 4 && !done; k++) { const [ax, az, ex, ez, qx, qz] = segs[k], len = hypot(ex - ax, ez - az);
      if (s <= len) { const f = len ? s / len : 0; bx = lerp(ax, ex, f) + qx * rr; bz = lerp(az, ez, f) + qz * rr; nx = qx; nz = qz; done = true; break; } s -= len;
      const al = PI / 2 * rr; if (s <= al) { const a0 = atan2(qz, qx), a = a0 + s / rr; bx = ex + cos(a) * rr; bz = ez + sin(a) * rr; nx = cos(a); nz = sin(a); done = true; break; } s -= al; }
    if (!done) { bx = sx + rr; bz = -zParam; nx = 1; nz = 0; }
    const mx = hw >= hd ? clamp(bx, -(hw - hd), hw - hd) : 0, mz = hw >= hd ? 0 : clamp(bz, -(hd - hw), hd - hw); ring.push({ bx, bz, nx, nz, mx, mz, e: hypot(bx - mx, bz - mz) }); }
  const by = (x, z) => base ? base(x, z) : 0, nr = 14, nl = 40, edgeK = .60, KD = 1.6, KB = .5523;
  const bez = (p0, p1, p2, p3, s) => { const r = 1 - s; return r * r * r * p0 + 3 * r * r * s * p1 + 3 * r * s * s * p2 + s * s * s * p3; };
  const g = paramGeo(ns, nr + nl, (u, v, i, j) => { const b = ring[i % ns], wob = vnoise(i / ns * per * 2.2 + o1, 3.7), wob2 = vnoise(i / ns * per * 6 + o2, 1.3);
    const ovL = ov * (.55 + .9 * wob), sgL = sg * (.4 + 1.4 * wob * wob2 * 2), tE = t * min(1, b.e / (t * 1.6) + .35);
    if (j <= nr) { const rho = pow(j / nr, .85), x = lerp(b.mx, b.bx, rho), z = lerp(b.mz, b.bz, rho), e = (1 - rho) * b.e;
      const q = e / (t * 1.7), qm = max(b.e / (t * 1.7), 1e-3), th = tE * (edgeK + (1 - edgeK) * (1 - exp(-KD * q) - KD * exp(-KD * qm) * q * q / (2 * qm))) * (1 + .22 * (fbm(x * 2.3 / max(t, .05) * .12 + o1, z * 2.3 / max(t, .05) * .12 + o2, 3) - .5) * bump(e / (t * .9)));
      const ri = .01 * pow(rho, 6.); return [x, by(x - b.nx * ri, z - b.nz * ri) + th, z, 0, 0, 0]; }
    // overhang: two Bezier arcs (edge → widest point → underside below the edge) + tuck under the object. Starts EXACTLY with the slope of the top at the edge (s0), the profile is convex from the center to the underside:
    // no horizontal band at the edge that would glow like a rim at low sun
    const a = (j - nr) / nl, yt = tE * edgeK, ym = (yt - sgL) / 2, yb = by(b.bx - b.nx * .01, b.bz - b.nz * .01), sB = base ? clamp((by(b.bx - b.nx * .04, b.bz - b.nz * .04) - yb) / .03, 0, 1.5) : 0;
    const s0 = tE * (1 - edgeK) * KD / (t * 1.7) + sB, y2 = ym + KB * (yt - ym), y1 = max(yt - KB * ovL * s0, y2); let off, y;   // s0 = slope of the top at the edge + slope of the object's surface below it
    if (a <= .40) { const s = a / .40; off = bez(0, KB * ovL, ovL, ovL, s); y = bez(yt, y1, y2, ym, s); }
    else if (a <= .88) { const s = (a - .40) / .48; off = bez(ovL, ovL, KB * ovL, 0, s); y = bez(ym, ym - KB * (ym + sgL), -sgL, -sgL, s); }
    else { off = -.012 * bump((a - .88) / .12); y = -sgL; }
    const x = b.bx + b.nx * off, z = b.bz + b.nz * off;
    return [x, yb + y, z, .62 * bump((a - .45) / .5), 0, 0]; }, true);
  const mesh = caster(snowMesh(ctx, g, mat || snowMaterial(ctx, { ripple: .2 }), 'snowCap'), .03), group = new THREE.Group(); group.add(mesh); group.name = 'cap';
  return { group, mesh };
}
// capOn(ctx, object3D, { t, overhang, inset, round, seed, mat }) → { group, mesh }: a pillow on top of any object (crate, trunk, boulder, roof).
//   Footprint = the oriented rectangle of the object's footprint (main axes from vertices) × inset (default .82), the bottom of the pillow sits on the real surface (rays from above), so it follows a round trunk or rock.
//   The group has a transform in the coordinates of the object's parent: add it to that same parent (object3D.parent.add(cap.group)); it is not added anywhere by itself.
export function capOn(ctx, obj, { t = .12, overhang, inset = .82, round: rd = .7, seed = 1, mat, sag } = {}) {
  obj.updateWorldMatrix(true, true); const pts = [], v = V3(); let ymax = -1e9;
  obj.traverse(m => { if (!m.isMesh || !m.geometry.attributes.position) return; const p = m.geometry.attributes.position, stp = max(1, floor(p.count / 4000)); for (let i = 0; i < p.count; i += stp) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pts.push(v.x, v.y, v.z); ymax = max(ymax, v.y); } });
  let mx = 0, mz = 0; const n = pts.length / 3; for (let i = 0; i < n; i++) { mx += pts[i * 3]; mz += pts[i * 3 + 2]; } mx /= n; mz /= n;
  let cxx = 0, czz = 0, cxz = 0; for (let i = 0; i < n; i++) { const dx = pts[i * 3] - mx, dz = pts[i * 3 + 2] - mz; cxx += dx * dx; czz += dz * dz; cxz += dx * dz; }
  const ang = .5 * atan2(2 * cxz, cxx - czz), ca = cos(ang), sa = sin(ang); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (let i = 0; i < n; i++) { const dx = pts[i * 3] - mx, dz = pts[i * 3 + 2] - mz, a = dx * ca + dz * sa, b = -dx * sa + dz * ca; a0 = min(a0, a); a1 = max(a1, a); b0 = min(b0, b); b1 = max(b1, b); }
  const ac = (a0 + a1) / 2, bc = (b0 + b1) / 2, ox = mx + ac * ca - bc * sa, oz = mz + ac * sa + bc * ca, w = (a1 - a0) * inset, d = (b1 - b0) * inset;
  const ray = new THREE.Raycaster(), dn = V3(0, -1, 0), o = V3(), memo = new Map();
  const base = (x, z) => { const key = round(x * 200) + ':' + round(z * 200); if (memo.has(key)) return memo.get(key);                          // local (x, z) of the pillow → height of the object's surface relative to ymax
    let y = null; for (const k of [1, .93, .85, .7, .5]) { o.set(ox + (x * ca - z * sa) * k, ymax + 1, oz + (x * sa + z * ca) * k); ray.set(o, dn); const hit = ray.intersectObject(obj, true)[0]; if (hit) { y = hit.point.y - ymax; break; } }
    y = y ?? 0; memo.set(key, y); return y; };
  const c = cap(ctx, { w, d, t, seed, round: rd, overhang, sag, base, mat }); c.group.position.set(ox, ymax, oz); c.group.rotation.y = -ang;
  if (obj.parent) { obj.parent.updateWorldMatrix(true, false); c.group.updateMatrix(); c.group.applyMatrix4(obj.parent.matrixWorld.clone().invert()); }
  return c;
}

// ── TRACKS ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
// tracks(ctx, { pts, kind, h | ground, width, lift, opts }) → { group, mesh, length }. pts = [[x, z], …] in the world (first point = where the track comes from), kind 'ski' | 'boots' | 'sled'.
//   A strip on the ground (follows h(x, z): center `lift` = 6 mm above it, outermost row 15 mm below it) with the same snow as the terrain; the last 8 cm of width and 30 cm at the ends fade out (clean terrain remains, the strip is not visible as a patch). Where the terrain has a coarse mesh (steps 1.5–5 m),
//   pass h = terrain() object or a larger lift (.08–.15: the strip then lies like a slightly raised road bed), otherwise the terrain mesh will cover it in places; the dent is per pixel: normal from the real track profile,
//   darker blue packed floor and the groove's OWN SHADOW computed from the sun direction (readable even with the sun 9° above the horizon, in both light states).
//   'ski' = two grooves 21 cm apart + pole plants alternating on both sides; 'boots' = alternating footprints (step 74 cm, heel deeper, pushed-up rim);
//   'sled' = two sled runner ruts 54 cm apart + a packed middle with hoof prints. Walking direction = point order. For exact seating pass h (or ground) = terrain() object (height and normal from the mesh);
//   if it gets only a height function from which a terrain already stands on this stage, it uses that terrain's mesh by itself (including wind relief). opts = snowMaterial options.
export function tracks(ctx, { pts, kind = 'ski', h = L.groundH, ground, width, lift = .006, step = .1, opts = {} } = {}) {
  if (ground) h = ground;
  const K = { ski: 1, boots: 2, sled: 3 }[kind] || 1, hw = (width || [0, 1.05, .56, .92][K]) / 2;
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V3(p[0], 0, p[1])), false, 'centripetal'), len = curve.getLength(), na = max(2, ceil(len / step)), sp = curve.getSpacedPoints(na), nc = max(4, ceil(2 * hw / .09));
  const G = groundOf(ctx, h), hn = G.nAt, hc = G.cAt, pos = [], nrm = [], tr = [], idx = [], sn = [], e = .12; h = G.hAt;
  for (let i = 0; i <= na; i++) { const a = sp[max(0, i - 1)], b = sp[min(na, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const l = hypot(tx, tz) || 1; tx /= l; tz /= l; const bx = -tz, bz = tx, al = i / na * len;
    for (let j = 0; j <= nc; j++) { const c = lerp(-hw, hw, j / nc), x = sp[i].x + bx * c, z = sp[i].z + bz * c;
      if (hn) nrm.push(...hn(x, z)); else { const dx = (h(x + e, z) - h(x - e, z)) / (2 * e), dz = (h(x, z + e) - h(x, z - e)) / (2 * e), q = 1 / hypot(dx, 1, dz); nrm.push(-dx * q, q, -dz * q); }
      const kj = min(j, nc - j), ki = min(i, na - i); pos.push(x, h(x, z) + (kj && ki ? lift * (2 * bump(kj / 2.5) * bump(ki / 3) - 1) : -max(.015, lift)), z); tr.push(c, al, tx, tz); sn.push(hc ? hc(x, z) : 0, 0, 0); }   // outermost row 15 mm below ground: the strip edge never protrudes above the terrain triangles
    if (i) for (let j = 0; j < nc; j++) { const p = (i - 1) * (nc + 1) + j, q = p + nc + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); } }
  const g = mkGeo(pos, idx, sn, nrm); g.setAttribute('aTr', new THREE.Float32BufferAttribute(tr, 4));
  const tri = g.index.array; { const P = g.attributes.position.array, a = tri[0] * 3, b = tri[1] * 3, c = tri[2] * 3; if ((P[b] - P[a]) * (P[c + 2] - P[a + 2]) - (P[b + 2] - P[a + 2]) * (P[c] - P[a]) > 0) for (let i = 0; i < tri.length; i += 3) { const t = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = t; } }
  const m = snowMaterial(ctx, { ...opts, track: K }); m.userData.snow.uSnG.value.w = hw; m.userData.snow.uSnF.value.w = len; m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -6;   // no multiple of the slope: the depth offset would make a step at the strip edge that post (AO) draws as a line
  const mesh = snowMesh(ctx, g, m, 'tracks:' + kind, false), group = new THREE.Group(); group.add(mesh); group.name = 'tracks';
  return { group, mesh, length: len };
}

// ── AIR ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const additive = m => { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };
const GL_SHADOW = /*  glsl */`uniform sampler2D tSnSh; uniform mat4 mSnSh; uniform float uSnShOn;
float snShadowAt(vec3 p){ if (uSnShOn < .5) return 1.; vec4 c = mSnSh * vec4(p, 1.); c.xyz /= c.w; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.; return step(c.z - .0012, unpackRGBAToDepth(texture2D(tSnSh, c.xy))); }`;
function instQuads(n, aP, aK, segs = 1) {
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= segs; i++) { const x = i / segs * 2 - 1; p.push(x, -1, 0, x, 1, 0); if (i) { const a = (i - 1) * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.instanceCount = n;
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(aP), 4)); g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(aK), 4)); return g;
}
const airU = (ctx, box, extra = {}) => { const S = shared(ctx); return { uTime: ctx.U.time, uSun: ctx.U.sunDir, uSunC: S.sunC, uAmb: S.amb, tSnSh: S.shTex, mSnSh: S.shMat, uSnShOn: S.shOn,
  uB0: { value: V3(box[0], box[1], box[2]) }, uBS: { value: V3(box[3] - box[0], box[4] - box[1], box[5] - box[2]) }, uPx: { value: 2 / ctx.H }, ...extra }; };
const airMesh = (ctx, g, m, name, order) => { const S = shared(ctx), mesh = new THREE.Mesh(g, m), group = new THREE.Group(); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.name = name; mesh.onBeforeRender = () => { S.refresh(); m.uniformsNeedUpdate = true; }; group.add(mesh); group.name = name; return { group, mesh, update() { } }; };

// iceDust(ctx, { box: [x0, y0, z0, x1, y1, z1], n, drift, size, gain }) → { group, mesh, update(t) }: diamond dust. Sparse ice plates drift very slowly (drift m/s)
//   and slowly tumble; they flash when their facet mirrors the sun into the camera, glow faintly in backlight and ONLY where the sun shines (they read the shadow map: visible in the beams between shadows).
export function iceDust(ctx, { box = [-8, .1, -8, 8, 4, 8], n = 2400, drift: dr = [.05, -.012, .02], size = .0035, gain = 1, seed = 11 } = {}) {
  const R = rng(seed), aP = [], aK = []; for (let i = 0; i < n; i++) { aP.push(R(), pow(R(), 1.3), R(), R()); aK.push(size * (.6 + .9 * R()), R(), R(), .45 + .55 * R()); }
  const m = additive(new THREE.ShaderMaterial({ uniforms: airU(ctx, box, { uDrift: { value: V3(...dr) }, uGain: { value: gain } }),
    vertexShader: /*  glsl */`#include <packing>
      attribute vec4 aP, aK; uniform float uTime, uPx, uGain; uniform vec3 uB0, uBS, uSun, uSunC, uDrift; varying vec2 vQ; varying vec3 vC; ${GL_SHADOW}
      void main(){ float sd = aP.w, t = uTime; vec3 q = fract(aP.xyz + uDrift * (t * (.5 + aK.y)) / uBS + vec3(sin(t * .13 + sd * 40.), sin(t * .17 + sd * 71.) * .5, cos(t * .11 + sd * 23.)) * .012);
        vec3 p = uB0 + q * uBS, e = smoothstep(vec3(0.), vec3(.07), q) * smoothstep(vec3(1.), vec3(.93), q), V = cameraPosition - p; float dist = length(V); V /= dist;
        float a1 = t * (.5 + 1.7 * fract(sd * 7.31)) + sd * 100., a2 = t * (.3 + 1.2 * fract(sd * 3.17)) + sd * 57.; vec3 nn = vec3(sin(a1) * cos(a2), cos(a1), sin(a1) * sin(a2)), H = normalize(uSun + V);
        float flash = pow(abs(dot(nn, H)), 420.), fwd = pow(max(dot(-V, uSun), 0.), 4.), rad = max(aK.x, dist * uPx / projectionMatrix[1][1] * .8), en = aK.x / rad;
        float I = (.004 + .14 * fwd) * en * en + flash * (.5 + 2.2 * fwd) * (2.5 + 12. * en);
        vC = uSunC * I * aK.w * uGain * snShadowAt(p) * e.x * e.y * e.z * smoothstep(.35, 1.2, dist) * (1. - smoothstep(26., 40., dist)); vQ = position.xy;
        vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * rad * (1. + 1.6 * flash); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float a = smoothstep(1., 0., length(vQ)); gl_FragColor = vec4(vC * a * a, 1.); }' }));
  return airMesh(ctx, instQuads(n, aP, aK), m, 'iceDust', 6);
}

// snowfall(ctx, { box, n, wind: [x, z] m/s, fall m/s, size }) → { group, mesh, update(t) }: light flakes. They fall, the wind carries them and they sway; the volume repeats inside the box (they fade at the edges).
export function snowfall(ctx, { box = [-10, 0, -10, 10, 7, 10], n = 3000, wind = [.5, .15], fall = .75, size = .014, seed = 23 } = {}) {
  const R = rng(seed), aP = [], aK = []; for (let i = 0; i < n; i++) { aP.push(R(), R(), R(), R()); aK.push(size * (.6 + .8 * R()), R(), R(), .55 + .45 * R()); }
  const m = ctx.keepAlpha(new THREE.ShaderMaterial({ depthWrite: false, uniforms: airU(ctx, box, { uWind: { value: V3(wind[0], -fall, wind[1]) } }),
    vertexShader: /*  glsl */`#include <packing>
      attribute vec4 aP, aK; uniform float uTime, uPx; uniform vec3 uB0, uBS, uSun, uSunC, uAmb, uWind; varying vec2 vQ; varying vec4 vC; ${GL_SHADOW}
      void main(){ float sd = aP.w, t = uTime; vec3 q = fract(aP.xyz + uWind * (t * (.75 + .5 * aK.y)) / uBS), p = uB0 + q * uBS;
        p.x += sin(t * 1.3 * (.6 + aK.z) + sd * 50.) * .07; p.z += cos(t * 1.1 * (.6 + aK.y) + sd * 31.) * .07;
        vec3 e = smoothstep(vec3(0.), vec3(.06), q) * smoothstep(vec3(1.), vec3(.94), q), V = cameraPosition - p; float dist = length(V); V /= dist;
        float fwd = pow(max(dot(-V, uSun), 0.), 3.), rad = max(aK.x, dist * uPx / projectionMatrix[1][1] * .8), en = aK.x / rad;
        vec3 sc = mix(uSunC, vec3(dot(uSunC, vec3(.2126, .7152, .0722))), .6);
        vC = vec4(uAmb * 1.15 + sc * (.12 + .60 * fwd) * snShadowAt(p), aK.w * en * en * e.x * e.y * e.z * smoothstep(.8, 2.2, dist) * (1. - smoothstep(30., 48., dist))); vQ = position.xy;
        vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * rad; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec2 vQ; varying vec4 vC; void main(){ float a = smoothstep(1., .25, length(vQ)); gl_FragColor = vec4(vC.rgb, vC.a * a); }' }));
  return airMesh(ctx, instQuads(n, aP, aK), m, 'snowfall', 6);
}

// spindrift(ctx, { h, box, n, wind: [x, z] m/s, gain }) → { group, mesh, update(t) }: low ribbons of blowing snow that creep along the ground in the wind direction (in gusts).
//   h(x, z) = ground height, or h / ground = terrain() object (baked into a texture over the box footprint; if a terrain already stands from the function h, its mesh height including relief is used);
//   box[1] and box[4] = smallest and largest ribbon height ABOVE the ground (default 2–12 cm: narrow long ribbons near the ground, not smoke).
export function spindrift(ctx, { h = L.groundH, ground, box = [-12, .02, -12, 12, .12, 12], n = 420, wind = [3.2, 1.0], gain = 1, seed = 31 } = {}) {
  const R = rng(seed), aP = [], aK = []; for (let i = 0; i < n; i++) { aP.push(R(), R(), lerp(box[1], box[4], pow(R(), 2.2)), R()); aK.push(1.8 + 3.4 * R(), .04 + .08 * R(), .75 + .5 * R(), .5 + .5 * R()); }
  const hf = groundOf(ctx, ground || h).hAt, N = 96, hd = new Uint16Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hd[j * N + i] = THREE.DataUtils.toHalfFloat(hf(lerp(box[0], box[3], (i + .5) / N), lerp(box[2], box[5], (j + .5) / N)));
  const tH = new THREE.DataTexture(hd, N, N, THREE.RedFormat, THREE.HalfFloatType); tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
  const m = ctx.keepAlpha(new THREE.ShaderMaterial({ depthWrite: false, side: THREE.DoubleSide, uniforms: airU(ctx, box, { uWind: { value: new THREE.Vector2(wind[0], wind[1]) }, tH: { value: tH }, uGain: { value: gain } }),
    vertexShader: /*  glsl */`#include <packing>
      attribute vec4 aP, aK; uniform float uTime, uGain; uniform vec3 uB0, uBS, uSun, uSunC, uAmb; uniform vec2 uWind; uniform sampler2D tH; varying vec3 vQ; varying vec4 vC; ${GL_SHADOW}
      void main(){ float sd = aP.w, t = uTime, ws = length(uWind); vec2 w = uWind / max(ws, 1e-3), wp = vec2(-w.y, w.x);
        vec2 q = fract(aP.xy + w * (ws * aK.z * t) / uBS.xz), c = uB0.xz + q * uBS.xz + wp * sin(t * .5 * aK.z + sd * 30.) * .3;
        float al = position.x; vec2 xz = c + w * al * aK.x * .5 + wp * sin(al * 2.4 + t * 1.6 + sd * 17.) * .05 * aK.x;
        vec3 P = vec3(xz.x, texture2D(tH, (xz - uB0.xz) / uBS.xz).r + aP.z, xz.y), axis = vec3(w.x, 0., w.y), toC = normalize(cameraPosition - P), side = normalize(cross(axis, toC));
        P += side * position.y * aK.y * .5; P.y += abs(side.y) * aK.y * .5;
        float gu = dot(c, w) - t * ws * .55, gv = dot(c, wp), gust = smoothstep(.25, .8, .5 + .5 * sin(gu * .42 + 1.4 * sin(gv * .27 + 1.) + .6 * sin(gu * .13)));
        vec2 e = smoothstep(vec2(0.), vec2(.08), q) * smoothstep(vec2(1.), vec2(.92), q); vec3 V = normalize(cameraPosition - P); float fwd = pow(max(dot(-V, uSun), 0.), 3.), dist = length(cameraPosition - P);
        vec3 sc = mix(uSunC, vec3(dot(uSunC, vec3(.2126, .7152, .0722))), .6);
        vC = vec4(uAmb * .86 + sc * (.07 + .40 * fwd) * snShadowAt(vec3(c.x, P.y + .1, c.y)), aK.w * uGain * gust * e.x * e.y * smoothstep(.5, 1.6, dist)); vQ = vec3(position.xy, sd);
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`,
    fragmentShader: /*  glsl */`uniform float uTime; varying vec3 vQ; varying vec4 vC;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float u = vQ.x, v = vQ.y, a = pow(max(1. - u * u, 0.), 1.4) * smoothstep(1., .15, abs(v)) * smoothstep(-1., -.5, v);
        float n = n1(vec2(u * 5. - uTime * 1.3 + vQ.z * 31., v * 1.6 + vQ.z * 7.)) * .65 + n1(vec2(u * 13. - uTime * 2.4, v * 3.5 + vQ.z * 3.)) * .35;
        gl_FragColor = vec4(vC.rgb, vC.a * a * smoothstep(.25, .8, n) * .22); }` }));
  return airMesh(ctx, instQuads(n, aP, aK, 8), m, 'spindrift', 5);
}

// ── DEMO ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// demo views: see the header. Extra views use the light states of world/states_winter.js and the terrain of sets/winter_front.js (imported only here).
export async function demo(ctx) {
  const { scene, Q } = ctx, G = new THREE.Group(); G.name = 'snowDemo'; scene.add(G);
  for (const k of Object.keys(SNOW_DEFAULTS)) if (Q.has('snow_' + k)) SNOW_DEFAULTS[k] = typeof SNOW_DEFAULTS[k] === 'number' ? +Q.get('snow_' + k) : Q.get('snow_' + k).split(',').map(Number);   // tuning without touching code: ?snow_shadeGain=2.5&snow_ripple=1.3 …
  await import('../world/states_winter.js'); const F = await import('../sets/winter_front.js'); useWorld(F.WORLD);
  const gy = L.groundH, mat = snowMaterial(ctx), ter = terrain(ctx, { h: gy, cx: 0, cz: 0, rings: [[10, .12], [30, .4], [140, 1.5], [620, 5]], mat }); G.add(ter.group);
  if (Q.get('snowwire') === '1') { const wm = new THREE.Mesh(ter.mesh.geometry, new THREE.MeshBasicMaterial({ color: 0x224488, wireframe: true })); wm.position.y = .01; G.add(wm); }
  const hide = new THREE.Group(); hide.position.set(L.HIDE.x, gy(L.HIDE.x, L.HIDE.z), L.HIDE.z); G.add(hide);
  const par = parapet(ctx, L.P.parapet), led = ledge(ctx, L.P.ledge); hide.add(par.group, led.group);
  const put = (o, x, z, ry = 0, dy = 0) => { o.position.set(x, ter.hAt(x, z) + dy, z); o.rotation.y = ry; G.add(o); return o; };
  // three drifts
  G.add(drift(ctx, { w: 3.4, d: 2.2, h: .55, seed: 2, kind: 'mound', ground: ter, pos: [-4.5, .15], yaw: .35 }).group);
  G.add(drift(ctx, { w: 3.6, d: 2.2, h: .15, seed: 4, kind: 'ripple', ground: ter, pos: [3.9, 1.7], yaw: .25 }).group);
  // boulder with a pillow and a drift with an overhang on the lee side
  const std = (c, r = .9) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
  const bg = new THREE.IcosahedronGeometry(1, 5), bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), k = 1 + .22 * (fbm(x * 1.3 + 3, y * 1.3 + z * 1.1, 3) - .5) * 2 + .05 * (fbm(x * 5 + 1, z * 5 + y * 4, 2) - .5); bp.setXYZ(i, x * k * .95, y * k * .62, z * k * .75); } bg.computeVertexNormals();
  const rock = new THREE.Mesh(bg, std(PAL.granite, .92)); rock.castShadow = rock.receiveShadow = true; put(rock, 2.2, -3.7, .4, .28); G.add(capOn(ctx, rock, { t: .16, seed: 3 }).group);
  G.add(drift(ctx, { w: 2.3, d: 1.5, h: .42, seed: 7, kind: 'cornice', ground: ter, pos: [3.35, -4.15], yaw: -PI / 2 - .42 }).group);
  // trunk with a pillow
  const lg = new THREE.Group(), lb = new THREE.Mesh(new THREE.CylinderGeometry(.19, .22, 3.3, 18, 1), std(PAL.bark, .95)); lb.rotation.z = PI / 2; lb.castShadow = lb.receiveShadow = true; lg.add(lb);
  for (const sgn of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(sgn < 0 ? .215 : .188, 18), std(PAL.logEnd, .9)); e.position.x = sgn * 1.651; e.rotation.y = sgn * PI / 2; lg.add(e); }
  put(lg, -1.3, 3.9, .45, .17); G.add(capOn(ctx, lg, { t: .13, seed: 5, inset: .9, round: .5 }).group);
  // two 1.5 m poles and four stand-in trees around the sun direction (long shadows toward camera 0)
  for (const [x, z] of [[3.3, -.5], [.45, -1.45]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.022, .026, 1.56, 10), std(PAL.woodDark, .85)); p.castShadow = true; put(p, x, z, 0, .74); p.rotation.z = .04; }
  for (const [x, z, hh] of [[-7.93, 4.34, 9], [-12, 2.5, 11], [-8.2, -1.3, 8], [-11.9, 10.2, 10]]) { const tr = new THREE.Group(), tk = new THREE.Mesh(new THREE.CylinderGeometry(.09, .17, hh, 10), std(PAL.barkDark, .95)); tk.position.y = hh / 2; tk.castShadow = true; tr.add(tk);
    for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.25 - k * .17, 1.8, 9), std(PAL.spruceDark, .95)); c.position.y = 2.8 + k * (hh - 3.4) / 6; c.castShadow = true; tr.add(c); } put(tr, x, z); }
  // tracks: skis from the west to the parked skis, boot prints to the sniper's post and down the slope, a sled in the distance
  const tk1 = tracks(ctx, { pts: [[-29, -7.5], [-21, -3.2], [-13.5, -1.2], [-8, 1.9], [-4.6, 2.3], [-2.9, 1.9]], kind: 'ski', h: ter }); G.add(tk1.group);
  const tk2 = tracks(ctx, { pts: [[-2.7, 1.7], [-2.0, 1.2], [-1.3, .95], [-.75, .62]], kind: 'boots', h: ter }); G.add(tk2.group);
  const tk3 = tracks(ctx, { pts: [[1.3, -1.8], [3.4, -1.6], [6.2, -.9], [9.5, -1.5], [13.5, -.6]], kind: 'boots', h: ter }); G.add(tk3.group);
  const tk4 = tracks(ctx, { pts: [[9, -13], [8.6, -7.5], [10.4, -2.5], [12.5, 2.5], [14, 9]], kind: 'sled', h: ter }); G.add(tk4.group);
  G.add(lumps(ctx, { area: { x: 3.2, z: .6, r: 5.5 }, n: 34, ground: ter, seed: 4, avoid: [{ x: .4, z: 0, r: 1.9 }, { x: 2.05, z: 0, r: 1.15 }] }).group);   // lumps and fallen clumps on the ground around the sniper's post
  // air
  const air = []; if (Q.get('snowair') !== '0') { air.push(iceDust(ctx, { box: [-9, .1, -8, 10, 4.2, 8], n: 1800 }), spindrift(ctx, { ground: ter, box: [-12, .02, -12, 16, .14, 12], n: 460 })); }
  const fall = snowfall(ctx, { box: [-9, 0, -9, 10, 7, 9], n: 2600 }); fall.group.visible = false; air.push(fall); air.forEach(a => G.add(a.group));
  const { showcase } = await import('../world/showcase.js');
  const SH = { cx: 2, cz: 0, half: 30, dist: 110 }, v = (state, pos, look, fov, o = {}) => ({ state, pos, look, fov, shadow: SH, ...o });
  const views = [
    v('winter_gold', [6.4, .48, -2.84], [-1.5, .34, .67], 50),          // 7 low from the east, the camera points exactly against the sun
    v('winter_gold', [2.12, .21, -.94], [.85, .18, .1], 46),            // 8 wall and ice close-up (low above the ice, against the sun)
    v('winter_gold', [-3.0, 1.55, 1.2], [9, -.9, -3.6], 52),            // 9 east across the slope, sun behind the camera
    v('winter_gold', [4.6, 8.4, 5.6], [.3, 0, -.4], 44),                // 10 from above at 45°
    v('winter_day', [6.4, .48, -2.84], [-1.5, .34, .67], 50),           // 11 = 7 in winter_day
    v('winter_day', [-3.0, 1.55, 1.2], [9, -.9, -3.6], 52),             // 12 = 9 in winter_day (sun front right)
    v('winter_gold', [-1.35, .5, 2.55], [-4.6, .05, 2.15], 48),          // 13 ski tracks and boot prints close-up
    v('winter_gold', [4.7, .72, -2.5], [2.5, .36, -3.75], 42),          // 14 boulder with a pillow and an overhanging drift
    v('winter_gold', [5.5, 1.3, -1.5], [-1.5, .8, .6], 50, { fall: 1 }),  // 15 snowfall
    v('winter_gold', [-3.5, 2.4, 1.0], [60, -9, 4], 40),                // 16 slope and valley (ring seams)
  ];
  const box = new THREE.Box3(new THREE.Vector3(-3.4, -.3, -3.6), new THREE.Vector3(4.2, .9, 3.6));   // the post patch: pit, wall, ice, drifts, boulder and log (the terrain itself spans 860 m)
  const sc = await showcase(ctx, G, { state: 'winter_gold', box, ground: false, figure: false, fit: .8, lift: 1.2, views, onView: (i, w) => { fall.group.visible = !!w.fall; } });
  return { ...sc, update(t) { sc.update(t); air.forEach(a => a.update(t)); } };
}
