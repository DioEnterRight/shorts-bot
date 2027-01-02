// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky_winter.js: winter sky and distance for the winter-war worlds (low sun, painted cumulus, cirrus, thin bands; rings of snowy forested hills 0.6–8 km away).
// It is the sky module of the light states in world/states_winter.js (`skyModule: 'sky_winter'`, `skyPreset` = state name); world/showcase.js and core/world.js makeLight use it as they are.
// build(ctx, opts = {}) → { dome, group, far, U, P, vals, set(name), bake(name, intensity), blend(a, b, u), setState(name), setCenter(x, z), update(t), current() }
//   dome     the sky dome at infinity (always around the camera; its position is only the centre of the distance). The distance is a CHILD of the dome, so dome.visible
//            shows or hides sky and distance together (world/showcase.js switches skies this way). build adds the dome to ctx.scene (opts.add = false: the caller adds it)
//            and hides ctx.defaultDome. group = dome (for code that does ctx.scene.add(sky.group)).
//            The dome: zenith → band → horizon gradient per state (STATES[name].sky = [zenith, horizon, ground]), a sun disc with glow in the direction of ctx.sunDir (live vector),
//            a warm band on the horizon toward the sun, a cool horizon away from it, CUMULUS as clean shapes (ball clusters on a flat base drawn in azimuth × elevation in four
//            distance rows, lit by the real sun direction: front, side, glowing rims in backlight), weak cirrus high up, thin bands near the horizon lit from below, a snow tone
//            below the horizon (the reflected light in the environment map is snowy, not green). Writes no depth (source of the post sun rays).
//   far      the distance around the place centre: a far snow plane with forests and lakes + 5 rings of hills (each two ridges: dense forest of slim snowy spruces drawn tree by tree,
//            snowy clearings with forest shadows, frozen lakes with a ragged shore at the foot) + haze bands between them. Drawn at sky depth (post does not fog it): haze,
//            paling and blueing with distance are its own. Sun behind the camera: crowns and clearings warm, the forest interior dark, every further layer paler, bluer and with
//            less contrast than the world forest in front of it (aerial perspective). Backlight: dark silhouettes, shaded snow and ice take the haze color, ridge edges glow.
//            The haze TOWARD the sun is the LIVE post fog (ctx.post.P.fogCol / fogSun), so it continues the world fog for any state; away from the sun it has its own cool haze
//            (X[state].hazeCool → far). The two nearest rings partly take the live fog color from all sides (LAYERS[..].fogW .7 / .35).
//   set(name) = setState(name) = blend(name, name, 0): every color and number of dome and distance for that state; build also hooks it into ctx.onState (winter states only).
//   bake(name, intensity) bakes the sky light of state `name` again (PMREM of the dome without the disc) into ctx.envs[name] and makes it the scene environment.
//   blend(a, b, u) mixes two states (u 0–1; used by core/world.js makeLight during transitions, with U.envMode for the blended sky light).
//   setCenter(x, z) moves the distance to the centre of a place (core/world.js makeZones.show does it through dome.position).
//   update(t) needs nothing: the clouds move in the shader with ctx.U.time (pure function of time); P.cloudSpeed.value = speed factor.
// Sky light: build bakes ctx.envs[name] for every state in opts.states (default: all winter states of world/states_winter.js).
// The X colors of winter_gold / winter_day / winter_farm are TARGETS IN THE IMAGE (sRGB after post): build converts them through the inverse of the state's post (unpost), so the
//   zenith lands in #3568AA–#3B78B8 and the sky light from it is blue, not indigo. Zenith = state hex pulled toward #3871b1 (P.ZPULL), horizon toward the sun = state hex × P.HG.
// Tuning without code changes: ?sky_p=CUW:.8,G2:1 (numbers of P), ?sky_layer=2 (one ring only), ?sky_nodist=1; demo: ?sky_st=winter_day forces a state.
// demo: ?m=world/sky_winter = a 500 m snow disc with two dark 12 m cones for scale. t = 0 gold against the sun (WSW) · 1 gold looking east (away from the sun) · 2 gold looking north (side)
//   · 3 day against the sun (SE) · 4 day looking west · 5 farm looking south · 6 gold steeply up (clouds at the zenith) · 7 dusk against the sun · 8 night looking south.
import * as THREE from 'three';
import { WINTER_STATES } from './states_winter.js';

const lin = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);            // sRGB hex → linear color × gain
const fogLin = h => new THREE.Color().set(h).convertSRGBToLinear();         // haze color as stage.setState sets it (only for vals; the shaders read the live post color)
const srgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };   // '#rrggbb' → sRGB 0–1
const TAU = Math.PI * 2;
const PAL = { snow: '#e9e7e4', ice: '#b9d3e8', spruceDark: '#1c3028' };   // albedos of the distance (same as the world snow, ice and spruce needles)
export const FLOOR_Y = -24;                                                 // height of the far plane and of the ring feet (below the valley floor at −20)

// inverse of the post (core/post.js FS_FINAL) for a world pixel: which linear color the shader must write so the image shows exactly sRGB T.
// Post order: 1 − exp(−c · expo) → sRGB → saturation → contrast curve → split toning → tint. Bloom, rays and vignette are not inverted (they add on top).
function unpost(T, ps, tint) {
  const { expo = 1, sat = 1, contrast: k = 0, split = 0 } = ps, sh = ps.shTint || [.90, .97, 1.10], hi = ps.hiTint || [1.06, 1, .92];
  const lum = v => .2126 * v[0] + .7152 * v[1] + .0722 * v[2], ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const c = T.map((v, i) => v / tint[i]); let p = c.slice();
  for (let it = 0; it < 20; it++) { const w = ss(.16, .78, lum(p)); p = c.map((v, i) => v / (1 + split * (sh[i] + (hi[i] - sh[i]) * w - 1))); }   // split toning depends on luminance: fixed-point iteration
  p = p.map(v => { let a = 0, b = 1; for (let it = 0; it < 32; it++) { const m = (a + b) / 2; if (m + k * (m * m * (3 - 2 * m) - m) < v) a = m; else b = m; } return (a + b) / 2; });   // the curve is monotonic: bisection
  const l = lum(p);
  return new THREE.Color(...p.map(v => { v = Math.min(.985, Math.max(0, l + (v - l) / sat)); const li = v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); return -Math.log(1 - li) / expo; }));
}

// ── look numbers (uniforms; ?sky_p=NAME:value) ──
const P = {
  HG: .93, HW: 5., ZPULL: .85,                   // horizon toward the sun = state hex × HG (in the image); HW = width of the warm window around the sun azimuth (larger = narrower); ZPULL = pull of the zenith toward #3871b1
  KMID: 4.5, KMIDS: 4., Z0: .07, Z1: .60,       // horizon → band (away from / toward the sun) and band → zenith transitions (sin of elevation)
  G1: 1.6, G2: 1.1, G3: .1, GB: .3,              // sun glow: core, middle, wide; warm band on the horizon
  DISC: 11., DR: .0150,                          // sun disc brightness and radius (rad)
  CUW: .95, CUH: 1., CUWARP: .07, CUSOFT: .022, CUL0: -.22, CUL1: .40, CUAO: .28, CUBASE: .70, CUSUN: .17, CUDRIFT: .0016, CAMAX: .97,   // cumulus: width in the cell, height, edge bumpiness, edge softness (share of half width), lit / shade transition on a ball (n·L from, to), shade in the notches between balls, base tone, clear area around the sun (rad), drift (rad / s), cover
  CIF: 1.7, CAN: .55, CIY: 1., CWARP: .75, CWF: .45, CMASK: .42, CMF: .21, CISOFT: .16, CIMAX: .03,   // cirrus (a weak second layer high up): frequency, squeeze along the streaks and density across, tearing, groups, edge, max cover
  BK: 1.7, BM: 44., BT: .21, BS: .10,            // thin cloud bands: frequencies, threshold and edge width (a narrow edge = clean lens shape, not a smear)
  RIM: .07, LITK: .70, DTH: .025,                // backlight on the forest tips; share of haze on lit distant surfaces (shadows fade and turn blue more than lights); dither against banding (share of luminance)
  DLIT: .62, DSH: 2.6, DSD: .12, DND: 2.2, FOGK: .0,   // distance light: sun gain on snow, sky-light gain in shade (like the world snow), desaturation of sun on snow (cream, not orange), needle brightness, share of state haze in the cool haze away from the sun
  TROW: .2, TFULL: 2., TLOW: .18, TBODY: .08, TSN: .95, TSKIP: .22, TDS: .50, TSK: .6, TS0: .40, TS1: .65, TFD: .65, DSS: .25, TTUCK: .32, TLOB: .15,   // distant forest: row spacing (share of tree height), cone fullness (1 = straight, more = candle), light on tree feet with the sun behind the camera (in dense forest a low sun lights only the crowns), sun share inside the forest, snow brightness on crowns, max skipped trees in sparse stands, desaturation and strength of sky light on trees, snow cover start / ramp, forest-floor desaturation, desaturation of sky shade on distant snow, tuck shade under each tier, lobed tier edge
  FRK: -.5, FRS: .35,                             // sun behind the camera: less haze on the near rings (air scatters little light back) and share of horizon color in the haze (pink-violet, not a blue carpet)
  EG: 1., ER: .80, EGN: 1.04,                    // baked environment map only: gain and shift toward turquoise (snow shadows at hue 205–220°, not indigo)
};
const WIND = 205, STREAK = 24, SPEED = .008;     // wind direction and cirrus streak axis (degrees from +X toward +Z), speed (layer heights per second)

// sky extension of the light states (keyed by state name). img: 1 = colors are targets IN THE IMAGE (run through unpost): band between horizon and zenith, cool horizon away from the sun, clouds (lit side,
// shade side, base), blue distance `far`, cool haze away from the sun `hazeCool`. glow is an additive glow color (linear). Without img (dugout, studio) the hex values are pre-post colors.
// kmid / z1 (optional): steepness of the horizon → band transition and the elevation (sin) of the pure zenith. gold and farm: a pink band on the horizon away from the sun (hue ≈ 318° above the hills),
// blue starts early. hg (optional): horizon brightness toward the sun instead of P.HG (farm: sky behind a puppet head stays at L ≤ .70).
const X = {
  winter_gold:   { img: 1, mid: '#6f8ecb', horCool: '#d18f93', glow: '#ffc27a', glowAmt: 1.0, disc: 1, cloudLit: '#f0d3b5', cloudBody: '#ab9fbb', cloudBase: '#cda9a0', far: '#849ec9', hazeCool: '#adb9d3', cu: 1.0, bars: .9, gndK: .60, kmid: 4.2, z1: .50 },
  winter_farm:   { img: 1, mid: '#7190cc', horCool: '#d29296', glow: '#ffc98a', glowAmt: .9, disc: 1, cloudLit: '#f1d6ba', cloudBody: '#ada2bd', cloudBase: '#ceaca4', far: '#87a0ca', hazeCool: '#afbbd4', cu: .9, bars: .8, gndK: .62, kmid: 4.2, z1: .50, hg: .82 },
  winter_day:    { img: 1, mid: '#6c98cf', horCool: '#86a9d3', glow: '#fff2dc', glowAmt: .42, disc: 1, cloudLit: '#e4eaf2', cloudBody: '#a9bad6', cloudBase: '#b4c2da', far: '#8ca6cc', hazeCool: '#b6c5dd', cu: .0, bars: .35, gndK: .70 },
  winter_dugout: { mid: '#3d4b88', horCool: '#5a6aa8', glow: '#7f90c8', glowAmt: 0, disc: 0, cloudLit: '#8a98c8', cloudBody: '#2b3458', far: '#3a4678', cu: 0, bars: 0, gndK: .5 },
};
const ZEN_REF = '#3871b1';                       // centre of the target range for the top of the sky in the image
const COLS = ['zen', 'mid', 'hor', 'horCool', 'gnd', 'glow', 'cloudLit', 'cloudBody', 'cloudBase', 'far', 'hazeCool', 'key', 'sunCol'], NUMS = ['glowAmt', 'disc', 'cover', 'cu', 'bars', 'gndK', 'env', 'fogDen', 'kmid', 'z1'];

// ── noise ──
const NOISE = /* glsl */`
uvec2 pcg2(uvec2 v){ v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return v; }
vec2 grad2(ivec2 i){ float a = float(pcg2(uvec2(i)).x) * (6.2831853 / 4294967296.); return vec2(cos(a), sin(a)); }
float gn(vec2 p){   // gradient noise, quintic interpolation, ≈ [−1, 1]; integer hash (no banding from sin())
  vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); ivec2 I = ivec2(i);
  float a = dot(grad2(I), f), b = dot(grad2(I + ivec2(1, 0)), f - vec2(1., 0.)), c = dot(grad2(I + ivec2(0, 1)), f - vec2(0., 1.)), e = dot(grad2(I + ivec2(1, 1)), f - vec2(1., 1.));
  return mix(mix(a, b, u.x), mix(c, e, u.x), u.y) * 1.41;
}
float h1(float n){ uint x = uint(n); x ^= x >> 16u; x *= 0x7feb352du; x ^= x >> 15u; x *= 0x846ca68bu; x ^= x >> 16u; return float(x) * (1. / 4294967296.); }   // integer hash → 0–1
float wrap(float i, float per){ return i - per * floor((i + .5) / per); }   // integer mod: mod(per, per) can return per instead of 0 on the GPU (seam in the north)
float pn(float x, float per, float sd){ float i = floor(x), f = x - i, w = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(h1(wrap(i, per) + sd), h1(wrap(i + 1., per) + sd), w); }   // 1D noise with period per (no seam around the circle)
float pn2(float x, float yv, float per, float sd){ float i = floor(x), j = floor(yv), fx = x - i, fy = yv - j; fx = fx * fx * (3. - 2. * fx); fy = fy * fy * (3. - 2. * fy);
  float a = h1(wrap(i, per) + j * 157. + sd), b = h1(wrap(i + 1., per) + j * 157. + sd), c = h1(wrap(i, per) + (j + 1.) * 157. + sd), e = h1(wrap(i + 1., per) + (j + 1.) * 157. + sd);
  return mix(mix(a, b, fx), mix(c, e, fx), fy); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
// dither against 8-bit banding: triangular, on the grid of OUTPUT pixels (s = supersampling) so downscaling and MSAA do not smooth it away; fixed in time
float dith(vec2 fc, float s){ vec2 q = floor(fc / s); return ign(q) + ign(q + 17.) - 1.; }
`;
// atmosphere shared by the dome and the distance: sky color just above the horizon (warm toward the sun, cool away) and the haze color for distant things
const ATMO = /* glsl */`
uniform vec3 hor, horCool, glow, fog, fogSun, far, hazeCool, solar; uniform float glowAmt, sunK, GB, HW, FOGK;
vec3 horizonCol(vec2 dxz){ vec2 sxz = normalize(solar.xz + vec2(1e-5)); float az = dot(dxz, sxz), side = pow(clamp(az * .5 + .5, 0., 1.), HW);   // the warm window is narrow: away from the sun the horizon stays darker than the snow
  return mix(horCool, hor, side) + glow * (pow(max(az, 0.), 6.) * GB * glowAmt * sunK * smoothstep(-.3, .05, solar.y)); }
// blue = shift of the haze toward the blue distance, skyK = share of horizon sky color (the farthest layers dissolve into the sky).
// Haze base: toward the sun the state haze exactly like the post fog (live fog / fogSun), away from the sun the cool light hazeCool (not a mix of warm fog and violet).
// warmK = share of warm haze toward the sun (haze bands and the plane 1, ridges less: their air stays blue so silhouettes do not melt into the fog).
vec3 hazeCol(vec3 V, float blue, float skyK, float warmK){ vec2 dxz = normalize(V.xz + vec2(1e-5)), sxz = normalize(solar.xz + vec2(1e-5)); float side = pow(clamp(dot(dxz, sxz) * .5 + .5, 0., 1.), 1.5), m = max(dot(V, solar), 0.);
  vec3 fw = mix(fog, fogSun, pow(m, 5.)), fc = mix(mix(mix(hazeCool, fw, FOGK), fw, side * warmK), far, clamp(blue * (1.5 - .8 * side * warmK), 0., 1.)); return mix(fc, horizonCol(dxz), skyK); }
`;
const PDECL = Object.keys(P).filter(k => k !== 'GB' && k !== 'HW' && k !== 'FOGK').map(k => `uniform float ${k};`).join(' ');

// ── DOME ──
const SKY_VS = /* glsl */`varying vec3 vD;
void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * (mat3(modelMatrix) * position), 1.); gl_Position = p.xyww; }`;   // no translation: the dome always surrounds the camera (sky at infinity)
const SKY_FS = /* glsl */`precision highp float; varying vec3 vD;
uniform vec3 zen, mid, gnd, cloudLit, cloudBody, cloudBase, sunCol; uniform float disc, cover, cu, bars, gndK, kmid, z1, time, envMode, cloudSpeed, SS; uniform vec2 wind; uniform mat2 srot;
${PDECL}
${NOISE} ${ATMO}
const mat2 ROT = mat2(.8, .6, -.6, .8);
float lod(float px){ return 1. - smoothstep(.2, .5, px); }                 // an octave smaller than ≈ 2 px fades out smoothly (no shimmer near the horizon)
// CUMULUS. A cloud = a cluster of balls on a flat base, drawn in sky coordinates (azimuth × elevation): the base is always level, bumps on top, the shape reads as a cloud
// from any view up to ≈ 40° above the horizon. Four rows = four distances (far ones low and small, near ones higher and bigger). Light: normal of the top ball × direction to the sun
// in the cloud plane (x along the horizon, y up, z toward the camera): sun behind the camera = lit from the front, from the side = half of each ball in shade, backlight = glowing rims.
const float CUE[4] = float[4](.128, .215, .335, .49);                     // base elevation of the row (rad)
const float CUN[4] = float[4](34., 22., 14., 9.);                          // cells of the row around the circle (one cell = at most one cloud)
vec4 cuRow(int b, float az, float el, float px, float T, float sg, vec3 hz){
  float fb = float(b), E = CUE[b], N = CUN[b], cw = 6.2831853 / N, cwE = cw * cos(E);
  float o = az + T * CUDRIFT * (1. + .55 * fb) + fb * 1.37, i = floor(o / cw), id = wrap(i, N) + 97. * fb;
  vec4 hA = vec4(h1(id + 11.), h1(id + 1.0e3), h1(id + 2.0e3), h1(id + 3.0e3)); vec2 hB = vec2(h1(id + 4.0e3), h1(id + 5.0e3));
  float prob = clamp(cu * (.22 + 1.5 * cover) * (.30 + 1.3 * pn((wrap(i, N) + .5) / N * 5. + fb * 1.7, 5., 900. + fb * 31.)) * (1. - .12 * fb), 0., .96);   // clusters around the circle: stretches of clear sky and stretches with clouds
  if (hA.w > prob) return vec4(0.);
  float a = cwE * (.29 + .14 * hA.x) * CUW, x0 = (hA.y - .5) * max(cwE - 2.3 * a, 0.), eb = E * (.86 + .28 * hA.z);   // half width, centre in the cell, base elevation
  float azc = (i + .5) * cw + x0 / cos(E) - (o - az), ec = eb + .4 * a, sA = sin(azc), cA = cos(azc);            // azimuth of the cloud centre (world) and elevation of its centre
  vec3 cdir = vec3(sA * cos(ec), sin(ec), cA * cos(ec));
  a *= mix(1., smoothstep(CUSUN, CUSUN + .24, acos(clamp(dot(cdir, solar), -1., 1.)) - a), disc * sunK);          // near the sun a cloud fades out smoothly: the disc stays clear
  if (a < 1e-3) return vec4(0.);
  vec2 p = vec2((o / cw - i - .5) * cwE - x0, (el - eb) / CUH) / a;                                               // local coordinates in cloud half widths
  if (abs(p.x) > 1.14 || p.y < -.16 || p.y > 1.45) return vec4(0.);
  float base = .035 * gn(vec2(p.x * 1.9 + id, 3.7));                                                               // the base is almost flat
  vec2 q = p + CUWARP * vec2(gn(p * 2.1 + id * .37), gn(p * 2.1 + id * .37 + 19.3)) * smoothstep(-.05, .25, p.y - base);   // bumpy ball edges
  float z1 = 0., z2 = 0., d = -1., W = 0.; vec3 n = vec3(0.);
  for (int j = 0; j < 8; j++) {
    float fj = float(j), hj = h1(id * 7. + fj * 131. + 5.0e3), hk = h1(id * 7. + fj * 131. + 6.0e3), r; vec2 c;
    if (j < 5) { r = (.47 - .10 * abs(fj - 2.)) * (.74 + .46 * hj); c = vec2(-.66 + .33 * fj + (hk - .5) * .24, r * (.36 + .16 * hj)); }   // five balls on the base, the biggest in the middle
    else { float sj = fj - 6., mn = 1. - abs(sj); if (mn < .5 && hj < .42) continue;                               // above them the main dome off centre and at most two smaller shoulders: every cloud has its own silhouette
      r = mix(.17 + .12 * hk, .29 + .15 * hk, mn); c = vec2(sj * (.40 + .12 * hj) + (hB.x - .5) * .46 + (hk - .5) * .12, mix(.34, .50, mn) + .16 * hj); }
    vec2 v = q - c; float l2 = dot(v, v), dj = r - sqrt(l2); d = max(d, dj);
    if (dj > 0.) { float z = sqrt(r * r - l2), w = exp(z * 22.); n += vec3(v, z) * (w / r); W += w; if (z > z1) { z2 = z1; z1 = z; } else z2 = max(z2, z); }   // normal = weighted mean of the balls (notches are round, not broken lines)
  }
  float aa = clamp(px / a * 1.5, min(CUSOFT, .0028 / a), .5), al = smoothstep(-aa, aa, d) * smoothstep(-aa * .8, aa * .8, p.y - base);   // edge: clean shape, softness at most ≈ 6 px
  if (al <= 0.) return vec4(0.);
  n = W > 0. ? normalize(n / W) : vec3(0., 0., 1.);
  float sE = sin(eb), cE = cos(eb);
  vec3 Lc = vec3(dot(solar, vec3(cA, 0., -sA)), dot(solar, vec3(-sA * sE, cE, -cA * sE)), -dot(solar, vec3(sA * cE, sE, cA * cE)));
  float back = clamp(-Lc.z, 0., 1.), ndl = dot(n.xy, Lc.xy) + n.z * max(Lc.z, -.12) - .30 * back;                 // in backlight the rim of each ball does not glow (bubbles), only the sun side and the outline of the whole silhouette
  float lit = smoothstep(CUL0, CUL1, ndl), ao = smoothstep(0., .26, z1 - z2), bt = 1. - smoothstep(0., .40, p.y - base);
  float rimS = smoothstep(-.35, .55, dot(n.xy, Lc.xy) / max(length(n.xy) * length(Lc.xy), 1e-3));                  // edge turned toward the sun
  vec3 cc = mix(mix(cloudBody, cloudLit, .22 * back), cloudLit, lit * mix(1. - CUAO, 1., ao));                                                 // two tones: lit side of a ball and its shade, notches between balls darker
  cc = mix(cc, cloudBase, bt * CUBASE);                                                                            // third tone: the flat base
  cc = mix(cc, cloudLit, (1. - smoothstep(0., .12 + .16 * back, d)) * mix(.25, .9 * rimS, back));                         // the thin edge is translucent (glowing rim in backlight)
  cc += glow * (sg * (1.2 - smoothstep(0., .3, d)) * .8);                                                          // glowing edges near the sun
  cc = mix(cc, hz, exp(-sin(max(el, 0.)) * 10.) * .65);                                                            // low above the horizon it fades into the haze
  return vec4(cc, al * CAMAX);
}
void main(){
  vec3 d = normalize(vD); float y = d.y, up = max(y, 0.);
  vec2 dxz = normalize(d.xz + vec2(1e-5)), sxz = normalize(solar.xz + vec2(1e-5));
  float az = dot(dxz, sxz), side = pow(clamp(az * .5 + .5, 0., 1.), 1.5), mu = dot(d, solar), ms = max(mu, 0.), gk = glowAmt * sunK * smoothstep(-.3, .05, solar.y);
  vec3 hz = horizonCol(dxz);
  vec3 c = mix(hz, mid, 1. - exp(-up * kmid * mix(1., KMIDS / KMID, side)));   // toward the sun the warm horizon reaches higher
  c = mix(c, zen, smoothstep(Z0, z1, up));
  c += (mix(glow, sunCol, .5) * (pow(ms, 2200.) * G1) + glow * (pow(ms, 120.) * G2 + pow(ms, 14.) * G3)) * gk * (1. - envMode * .4);
  // cirrus and bands: a layer on a spherical shell (perspective toward the horizon without squeezing into lines). The pixel footprint is computed outside the branches (derivatives).
  vec2 pb = d.xz * (-5. * y + sqrt(25. * y * y + 11.)); float pxb = max(length(dFdx(pb)), length(dFdy(pb))), pxa = max(length(dFdx(d)), length(dFdy(d))), occ = 0.;
  {
    float T = time * cloudSpeed, el = asin(clamp(y, 0., 1.)), above = smoothstep(0., .004, y);                                      // above the horizon (no branching: derivatives stay valid)
    // 1) cirrus: only a weak second layer high up (cover ≤ CIMAX); off below ≈ 18° (squeezed streaks crossed like scratches there and read as smears)
    { vec2 p = (pb - wind * T * 1.5) * CIF + vec2(-3.8, 7.4), a = srot * p; a.x *= CAN; a.y *= CIY; float px = pxb * CIF * CIY;
      vec2 wq = a * CWF + vec2(T * .004, -T * .003), b = a + vec2(gn(wq + vec2(3.7, 9.2)), gn(wq + vec2(31.4, 47.9))) * CWARP;
      vec2 b2 = ROT * b * 2.03 + 17.3, b3 = ROT * b2 * 2.03 + 17.3;
      float fib = gn(vec2(b.x * 1.3, b.y * 7.) + 31.7) * lod(px * 7.);                                    // fibres along the streaks
      float f = .5 * gn(b) * lod(px) + .32 * gn(b2) * lod(px * 2.03) + .2 * gn(b3) * lod(px * 4.12) + fib * .10 + gn(p * CMF + vec2(11., 5.)) * CMASK - .55 * pow(ms, 40.), th = mix(.52, -.02, cover);
      float al = smoothstep(th - CISOFT, th + CISOFT * 1.6, f) * CIMAX * smoothstep(.31, .58, y) * (.75 + .25 * smoothstep(-.3, .5, fib)) * (1. - envMode * .7);
      vec3 cc = mix(cloudBody, cloudLit, .8) + glow * (gk * pow(ms, 7.) * .5);
      c = mix(c, cc, al); occ = al * .8; }
    // 2) thin horizontal bands (stratus) low above the horizon, also across the sun glow; noise in polar coordinates (azimuth around the circle, elevation along the radius) = no seam, no pole
    float cb = T * .0024; vec2 hb = mat2(cos(cb), sin(cb), -sin(cb), cos(cb)) * dxz, bp = hb * (BK + el * BM) + vec2(9.7, 2.3);
    float bn = gn(bp) * .6 + gn(bp * 2.3 + 7.) * .28 + gn(bp * 5.1 + 3.) * .12;
    float bA = smoothstep(BT, BT + BS, bn + .2 * gn(hb * 1.3 + 2.)) * smoothstep(.02, .05, el) * (1. - smoothstep(.11, .30, el)) * bars * .85 * (1. - envMode * .4) * above;
    float bE = bn - (gn(bp - hb * .32) * .6 + gn((bp - hb * .32) * 2.3 + 7.) * .28);               // the lower edge glows
    vec3 bc = mix(cloudBody, cloudLit, clamp(.5 + bE * 2.4 - .3 * pow(ms, 3.) * gk, 0., 1.));     // in backlight the body of a band is darker than the glow behind it
    bc += glow * (gk * pow(ms, 9.) * (.25 + .9 * smoothstep(0., .12, bE)));
    bc = mix(bc, hz, exp(-y * 12.) * .5);
    c = mix(c, bc, bA); occ = max(occ, bA * .55);
    // 3) cumulus in front of the bands, farthest row first
    if (cu > .001 && y > -.01) {
      float azm = atan(d.x, d.z), sg = gk * pow(ms, 7.), ek = 1. - envMode * .6;
      for (int b = 0; b < 4; b++) { vec4 k = cuRow(b, azm, asin(clamp(y, -1., 1.)), pxa, T, sg, hz); k.a *= ek; c = mix(c, k.rgb, k.a); occ = max(occ, k.a * .9); }
    }
  }
  c = mix(c, gnd * gndK * (1. + .35 * pow(ms, 4.) * gk), 1. - smoothstep(-.2, -.003, y));           // below the horizon: haze → snow tone
  if (envMode < .5) {
    float sa = acos(clamp(mu, -1., 1.));
    c += sunCol * vec3(1., .9, .7) * (DISC * (1. - smoothstep(DR * .86, DR, sa)) * disc * sunK * (1. - occ) * smoothstep(-.012, .02, y));
    c *= 1. + dith(gl_FragCoord.xy, SS) * DTH;
  } else c *= vec3(ER, EGN, 1.) * EG;
  gl_FragColor = vec4(c, 1.);
}`;

// ── DISTANCE: everything at sky depth (z = w); renderOrder sets the order, farthest first ──
const FAR_VS = /* glsl */`varying vec3 vW, vL;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 p = projectionMatrix * viewMatrix * w; gl_Position = p.xyww; }`;
const FAR_COMMON = /* glsl */`precision highp float; varying vec3 vW, vL;
uniform vec3 key, zen, mid, snowC, iceC, spruceC; uniform float env, fogDen, SS, DTH, RIM, LITK, ER, EGN, DLIT, DSH, DSD, DND, TROW, TFULL, TLOW, TBODY, TSN, TSKIP, FRK, FRS, TDS, TSK, TS0, TS1, TFD, DSS, TTUCK, TLOB;
${NOISE} ${ATMO}
// distance light on the scale of the world snow (winter_snow): sun on snow desaturated to cream, sky light in shade with a gain (bounce from the surrounding snow) → blue shadows, not black
vec3 sunSnow(){ return mix(key, vec3(dot(key, vec3(.2126, .7152, .0722))), DSD) * (.318 * DLIT); }
vec3 skyShade(){ return mix(zen, mid, .4) * vec3(ER, EGN, 1.) * (env * DSH); }
`;
// ring = cylinder; the shader computes silhouette and detail from azimuth u (0–1) and height y: two ridges (rear A, lower front B). Forest = single spruces in rows a fifth
// of a tree height apart (TROW), each row with its own phase and cell width (trees of different sizes, no grid, terraces or scales); rows are drawn from the FARTHEST
// (higher on the slope) to the nearest, so mainly the top of each crown shows. Tree = slim pagoda (TFULL) of branch tiers (own count and width of tiers, wavy edge TLOB, self shade under the overhang TTUCK): snow mostly on top (TS0, TS1), under each
// pillow a dark fringe of needles, feet shaded by the neighbours (TLOW). Between the trees is the dark forest interior (not a blue carpet); on the lower edge of the forest trees stand right on
// the snow of the clearing and are lit whole.
const RIDGE_FS = FAR_COMMON + /* glsl */`
uniform float uR, yb, nT, nTier, lake, blue, skyK, desat, mistH, sunCut, fogW; uniform vec2 sd, hA, hB, tree, fogAmt; uniform vec4 per; uniform vec3 lowDir[4];
float lowWin(vec2 dir){ float k = 0.; for (int i = 0; i < 4; i++) k = max(k, lowDir[i].z * smoothstep(.78, .985, dot(dir, lowDir[i].xy))); return 1. - k; }   // under the sun of the states the horizon is lower
float hillN(float u, float s){ return smoothstep(.24, .78, pn(u * per.x, per.x, s) * .30 + pn(u * per.y, per.y, s + 101.) * .36 + pn(u * per.z, per.z, s + 202.) * .22 + pn(u * per.w, per.w, s + 303.) * .12); }
// forest or clearing: < 0 = forest. rc = continuous row coordinate (0 = ridge, grows downhill), rel = height on the slope 0–1 (more clearings lower down)
float forestF(float u, float rc, float s, float rel){ return pn2(u * 41., rc * .21, 41., s + 500.) * .65 + pn2(u * 97., rc * .45 + 3., 97., s + 700.) * .35 - mix(.50, .68, rel); }
vec4 ridge(float u, vec2 dir, float y, float s, vec2 h, float th, float lakeH, float aaY, float aaX, vec3 V){
  float lw = lowWin(dir), e = .0012, T = yb + (h.x + (h.y - h.x) * hillN(u, s)) * lw;
  float sl = (hillN(u + e, s) - hillN(u - e, s)) * (h.y - h.x) * lw / (2. * e * 6.2832 * uR);       // slope of the ridge along the horizon
  vec3 rad = vec3(dir.x, 0., dir.y), tg = vec3(dir.y, 0., -dir.x);
  float sxl = max(length(solar.xz), 1e-3), front = clamp(dot(-dir, solar.xz) / sxl, 0., 1.), back = pow(max(dot(V, solar), 0.), 4.);   // sun behind the camera / against the camera
  float sideS = dot(tg.xz, solar.xz) / sxl;                                                           // sun from the side: +1 = shines in the direction of growing azimuth
  vec3 sunS = sunSnow(), skyS = skyShade() * (1. - .4 * back);                                         // weaker sky light in backlight: dark silhouettes
  float g = th * TROW, gq = TROW * 4., rc = (T - y) / (th * .25), r0 = floor(rc / gq), hv = .76 + .24 * pn(u * 53., 53., s + 300.), fr2 = front * front;  // g = row spacing, rc = height below the ridge in quarter trees (clearing scale), hv = slow change of stand height
  // lake at the foot: a lens (the shore height drops smoothly to zero around the circle), soft edge on all sides
  float lakeTop = yb + lakeH * smoothstep(.40, .66, pn(u * 9., 9., s + 55.)) * (.6 + .4 * pn(u * 23., 23., s + 66.)) * (.60 + .52 * pn(u * 67., 67., s + 88.) + .28 * pn(u * 211., 211., s + 99.)), isLake = (1. - smoothstep(lakeTop - 2.5 * aaY, lakeTop + 2.5 * aaY, y)) * step(yb + .02, lakeTop);
  // ground of the slope: visible on clearings, on the lake and in gaps between trees (there the snow is in forest shade)
  vec3 Nh = normalize(vec3(0., 1., 0.) - rad * .55 - tg * clamp(sl * 2.4, -1.2, 1.2)), Ng = normalize(mix(Nh, vec3(0., 1., 0.), isLake));   // Nh = slope normal (shape of the hill)
  float hs = smoothstep(-.15, .30, dot(Nh, solar));                                                   // large form: a slope facing the sun is lit, a slope facing away lies in shade
  float rel0 = clamp((y - yb) / max(T - yb, 1.), 0., 1.), fF = forestF(u, rc, s, rel0), wood = (1. - smoothstep(-.03, .03, fF)) * (1. - isLake);
  // forest shadow on a clearing: forest standing toward the sun (from the side) or below the clearing (sun behind the camera shines up the slope) casts a long blue shadow
  float shF = min(forestF(u + sideS * 2.2 * th / (6.2832 * uR), rc, s, rel0), forestF(u + sideS * 5. * th / (6.2832 * uR), rc, s, rel0));
  float shade = (1. - smoothstep(-.02, .05, shF)) * smoothstep(.25, .6, abs(sideS)) * (1. - isLake);
  float lg = clamp(dot(Ng, solar) * 1.5 + .22, 0., 1.) * (1. - .62 * shade);
  vec3 galb = mix(snowC, iceC, isLake * (.45 + .3 * pn(u * 61., 61., s + 77.)));
  vec3 skyG = mix(skyS, vec3(dot(skyS, vec3(.2126, .7152, .0722))), DSS);                               // shade on distant snow: blue, but not more saturated than the shade of the world snow
  vec3 col = galb * (sunS * lg + skyG);
  if (back > .02) { float cr = 1. - smoothstep(0., max(3. * aaY, .05 * th), T - y);                    // backlight: the air near the sun glows, shaded snow and ice take the haze color (not a saturated blue area between silhouettes) and the ridge edge glows
    col = mix(col, hazeCol(V, blue, skyK, 1.), back * mix(.58, .78, isLake)) + sunS * snowC * (back * cr * (1. - wood) * .9); }
  vec3 needle = spruceC * DND + snowC * .02, needleS = needle * 1.3 + vec3(.105, .063, .044) * .45;   // needleS = needles and branches in low sun (olive brown like the real world trees)
  // forest mass between trees = stand interior in the neighbours' shade (dark needles, a little shaded snow); the sun behind the camera adds only a little warm light (trunks, needles)
  vec3 floorC = (needle * .6 + snowC * .04) * mix(skyS, vec3(dot(skyS, vec3(.2126, .7152, .0722))), TFD) + (needle * 1.2 + vec3(.105, .063, .044) * .5) * sunS * ((.04 + TBODY * fr2) * hs);
  vec3 skyT = mix(skyS, vec3(dot(skyS, vec3(.2126, .7152, .0722))), TDS) * TSK + sunS * (.05 * fr2 * hs);   // sky light on trees in the forest: neighbours screen it and it bounces off lit snow (the shade side of a crown is grey-blue, not saturated blue)
  float edge = smoothstep(-.03, .05, forestF(u, rc + 2.4, s, rel0));                                  // below this spot is a clearing: trees on the lower forest edge are lit whole
  col = mix(col, floorC, wood * (1. - smoothstep(-.03, .03, forestF(u, rc + 1.3, s, rel0))));       // only where at least one row of trees stands in front: on the lower forest edge trees stand right on the clearing snow
  float a = smoothstep(-aaY, aaY, T - y), solid = a * wood;                                           // solid = behind this pixel there is already forest mass (not sky or clearing)
  for (int k = 0; k <= 5; k++) {
    float r = r0 + float(k); if (r < 0.) continue;
    float sc = 1. + .55 * h1(r + s + 51000.), nR = floor(nT / sc);                                    // every row has its own cell width (trees of different sizes, no regular grid)
    float x = u * nR + h1(r + s + 40000.) * 9.37, i = floor(x), m = wrap(i, nR) + 4096. * r + s;      // every row has its own phase, every tree its own random numbers
    float r1 = h1(m), r2 = h1(m + 7.0e5), r3 = h1(m + 1.4e6), r4 = h1(m + 2.1e6), hf = (.36 + .64 * pow(r1, 1.4)) * mix(.80, 1.22, (sc - 1.) / .55);   // hf = tree height: many medium, a few tall
    float jb = r > .5 ? (r4 - .5) * .8 * g : -r4 * .3 * g, base = T - r * g + jb, dY = y - base, hh = th * hf * hv;   // tree feet are not exactly on the row line; on the ridge only downward (no tree hangs in the air)
    if (dY < -aaY || dY > hh) continue;
    float jx = (r3 - .5) * .10, fx = x - i - .5 - jx, hw = min((.37 + .10 * hf) * (.9 + .2 * r2), .45), hT = clamp(dY / hh, 0., 1.);
    float uc = (i + .5 + jx - (x - u * nR)) / nR;                                                    // azimuth of the tree centre: a tree is either entirely in the forest or not at all (the clearing edge is made of trees, not a blurred line)
    float rt = (r - jb / g) * gq; if (forestF(uc, rt, s, clamp((base - yb) / max(T - yb, 1.), 0., 1.)) > 0. || base < lakeTop + .5 * g) continue;
    vec2 stand = vec2(pn2(uc * 29., rt * .15, 29., s + 1300.), pn2(uc * 19., rt * .1 + 5., 19., s + 1500.));     // stand: x = sparseness, y = how much snow is left on the branches
    if (h1(m + 2.8e6) < .02 + TSKIP * smoothstep(.55, .8, stand.x)) continue;
    // spruce silhouette: a slim pagoda of branch tiers. Every tree has its own tier count and every tier its own width (neighbours' bands do not line up), the tier edge
    // is wavy (lobes of branch tips), the top slightly off axis. In the distance the tiers fade smoothly (below ≈ 5 px per tier a smooth candle remains).
    float nTr = floor(nTier * (.78 + .50 * h1(m + 3.5e6)) + .5), eq = clamp(aaY * 2.5 * nTr / hh, 0., .5), tl = 1. - smoothstep(.12, .38, eq);
    float fb = fx - (r2 - .5) * .24 * hw * hT * hT;                                                    // the tree axis bends slightly toward the top
    float tq = hT * nTr - TLOB * tl * (.62 * sin(fb / hw * 9. + hT * nTr * 1.7 + r1 * 6.28) + .38 * sin(fb / hw * 15.7 - hT * nTr * 2.9 + r4 * 6.28)), ti = floor(tq), q = tq - ti, qs = q * (1. - smoothstep(1. - eq, 1., q));
    float w = (1. - pow(hT, TFULL)) * (1. - (.24 + .18 * h1(m + ti * 17. + 4.2e6)) * tl * qs) * (1. + .14 * tl * (h1(m + ti * 29. + 4.9e6) - .5));
    float ax = aaX / sc, cov = smoothstep(-ax, ax, w * hw - abs(fb)) * smoothstep(-aaY, aaY, dY);
    if (cov <= 0.) continue;
    float fxn = clamp(fb / max(w * hw, 1e-3), -1., 1.);
    vec3 Nt = normalize(-rad * .5 + tg * fxn + vec3(0., .35, 0.));
    float occl = mix(mix(.25, 1., smoothstep(.05, .6, hT)), mix(mix(TLOW, 1., smoothstep(.0, .5, hT)), 1., edge * .8), fr2) * (.84 + .32 * r2);   // tree feet are shaded by the neighbours; with the sun behind the camera the crown tops and whole trees on a clearing edge are lit
    float lt = smoothstep(-.10, .50, dot(Nt, solar)) * occl * mix(.30, 1., hs);                      // lit side of the tree (soft terminator) × hill shade
    float skirt = (1. - smoothstep(.08, .26, qs)) * .8, tuck = smoothstep(.42, 1., q) * tl;             // bottom of each tier: dark needles under the snow pillow; the top of a tier lies under the overhang of the tier above (soft self shade = volume)
    float sn = mix(.74, 1. - skirt, tl) * clamp(TS0 + TS1 * hT + (r1 - .5) * .22, 0., 1.) * (1. - .40 * smoothstep(.80, 1., abs(fxn))) * mix(.55, 1., smoothstep(.28, .58, stand.y));   // snow as the light mass on the tiers, branch tips dark
    vec3 tc = mix(needleS * (sunS * (lt * 1.5)) + needle * (skyT * mix(.6, 1., hT)), snowC * (sunS * (lt * TSN) + skyT * (1. - .70 * lt)), sn) * (1. - TTUCK * tuck);
    tc += key * (RIM * back * (smoothstep(.45, 1., abs(fxn)) * .6 + smoothstep(.55, 1., hT)) * (1. - solid));   // backlight: only the silhouette against sky or clearing glows
    col = mix(col, tc, cov); a = max(a, cov); solid = max(solid, cov);
  }
  return vec4(col, a);
}
vec3 aerial(vec3 c, float y, float fa, vec3 V, float sunny, float fr){ float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(c, vec3(l), desat);
  float f = fa * (1. - sunCut * sunny) * (1. - FRK * fr * (1. - smoothstep(.3, .8, blue))) * mix(1., mix(LITK, 1., smoothstep(.45, 1.1, blue)), smoothstep(.2, 1., l));   // toward the sun the near rings have less haze (silhouettes step in brightness); lights of the near rings keep their warmth and fade only with distance
  vec3 hz = mix(hazeCol(V, blue, mix(skyK, max(skyK, FRS), fr), .45), mix(fog, fogSun, pow(max(dot(V, solar), 0.), 5.)), fogW);   // the near rings partly take the live world fog color (they continue the world forest in front of them for any haze color of the state)
  return mix(c, hz, clamp(f + (1. - f) * exp(-max(y - yb, 0.) / mistH) * .26 * (1. - sunCut * sunny), 0., 1.)); }
void main(){
  vec2 dir = normalize(vL.xz), sxz = normalize(solar.xz + vec2(1e-5)); float u = atan(dir.x, dir.y) / 6.2831853 + .5, y = vL.y; vec3 V = normalize(vW - cameraPosition);
  float aaY = max(fwidth(vL.y), 1e-4) * .75, aaX = max(length(fwidth(dir)), 1e-7) * nT / 6.2832 * .75, sunny = pow(max(dot(dir, sxz), 0.), 4.) * glowAmt * sunK;
  vec4 A = ridge(u, dir, y, sd.x, hA, tree.x, 0., aaY, aaX, V), B = ridge(u, dir, y, sd.y, hB, tree.y, lake, aaY, aaX, V);
  float fr = clamp(dot(-dir, sxz), 0., 1.); fr *= fr;                                               // sun behind the camera: the air scatters little light back, the haze is thinner (the lit forest keeps dark shadows)
  vec3 c = mix(aerial(A.rgb, y, fogAmt.x, V, sunny, fr), aerial(B.rgb, y, fogAmt.y, V, sunny, fr), B.a);
  gl_FragColor = vec4(c * (1. + dith(gl_FragCoord.xy, SS) * DTH), A.a + B.a - A.a * B.a);
}`;
// far plane: snow, dark forest islands, frozen lakes; fades into haze with distance (near the camera the same density as the post fog)
const FLOOR_FS = FAR_COMMON + /* glsl */`
void main(){
  vec3 Vv = vW - cameraPosition; float dist = length(Vv); vec3 V = Vv / dist; vec2 p = vL.xz;
  float fw = max(length(dFdx(p)), length(dFdy(p)));                                    // metres per pixel (along the largest stretch)
  float l1 = 1. - smoothstep(.2, .5, fw / 900.), l2 = 1. - smoothstep(.2, .5, fw / 330.), l3 = 1. - smoothstep(.2, .5, fw / 120.);
  float n = gn(p / 900. + 3.1) * .6 * l1 + gn(p / 330. + 7.7) * .3 * l2 + gn(p / 120. + 1.3) * .14 * l3;
  float forest = smoothstep(-.04, .10, n), lk = smoothstep(.30, .36, -n) * l1;
  vec3 skyS = skyShade(), sunS = sunSnow() * clamp(solar.y * 1.5 + .22, 0., 1.);
  vec3 c = mix(mix(snowC, iceC, lk * .5) * (sunS + skyS), (spruceC * DND + snowC * .22) * (sunS * .8 + skyS), forest * (1. - lk));
  float f = clamp(max(1. - exp(-dist * fogDen), smoothstep(600., 5000., dist) * .97), 0., .97);
  float lg = log2(max(dist, 1.));                                                      // blueing and dissolving into the sky like the rings at the same distance
  c = mix(c, hazeCol(V, clamp(.27 + .18 * (lg - 9.32), 0., 1.), clamp(.14 * (lg - 9.81), 0., .6), 1.), f * mix(1., mix(LITK, 1., smoothstep(700., 4000., dist)), smoothstep(.2, 1., dot(c, vec3(.2126, .7152, .0722)))));   // near snow of the plane keeps its light
  gl_FragColor = vec4(c * (1. + dith(gl_FragCoord.xy, SS) * DTH), 1.);
}`;
// haze band in front of a ring: dense near the ground, fades upward; slightly denser and warm toward the sun
const HAZE_FS = FAR_COMMON + /* glsl */`uniform float amt, yb, hH, blue, skyK, hs, fogW;
void main(){ vec3 V = normalize(vW - cameraPosition); vec2 dir = normalize(vL.xz), sxz = normalize(solar.xz + vec2(1e-5)); float u = atan(dir.x, dir.y) / 6.2831853 + .5;
  float sunny = pow(max(dot(dir, sxz), 0.), 4.) * glowAmt * sunK;
  float a = amt * pow(clamp(1. - (vL.y - yb) / hH, 0., 1.), 2.2) * (.7 + .3 * pn(u * 23., 23., hs)) * (1. + .2 * sunny);
  gl_FragColor = vec4((mix(hazeCol(V, blue, skyK, 1.), mix(fog, fogSun, pow(max(dot(V, solar), 0.), 5.)), fogW) + glow * (.06 * sunny)) * (1. + dith(gl_FragCoord.xy, SS) * DTH), clamp(a, 0., 1.)); }`;

// rings from the nearest: R radius, hA / hB ridge height above the foot (min, max) for the rear and front ridge, tree = spruce height (grows slower than the distance:
// trees shrink in the image and build depth), cell = smallest tree cell width (m; a row uses × 1–1.55, a tree fills 70–90 % of its cell → height : width ≈ 3–5 : 1), tiers = branch tiers,
// lake = lake shore height, per = hill counts around the circle (4 scales), fog = haze share (A, B), blue = shift toward blue, sky = share of sky color, desat = loss of saturation,
// mist = ground-mist height, haze = cover of the haze band in front of the ring, sunCut = less haze at the sun azimuth, fogW = share of the LIVE world fog color in the ring haze (near
// rings continue the world forest in front of them for any haze color; far rings have their own cool haze). Ring 0 (640 m) has no lakes and more haze: seen from the valley floor
// to the north and south it is fully exposed and must read as the world forest continuing into the haze.
const LAYERS = [
  { R: 640,  hA: [14, 46],   hB: [4, 26],   tree: [22, 20], cell: 3.6, tiers: 6, lake: 0,  per: [6, 14, 31, 67], fog: [.34, .28], blue: .18, sky: .00, desat: .08, mist: 12,  haze: .14, sunCut: .90, fogW: .7 },
  { R: 1150, hA: [24, 92],   hB: [12, 56],  tree: [24, 22], cell: 4, tiers: 6, lake: 9,  per: [5, 13, 29, 61], fog: [.26, .20], blue: .26, sky: .06, desat: .08, mist: 22,  haze: .22, sunCut: .75, fogW: .35 },
  { R: 2100, hA: [40, 190],  hB: [24, 110], tree: [27, 25], cell: 4.4, tiers: 5, lake: 16, per: [7, 16, 34, 71], fog: [.42, .36], blue: .48, sky: .16, desat: .16, mist: 45,  haze: .24, sunCut: .55, fogW: .1 },
  { R: 4000, hA: [70, 390],  hB: [40, 230], tree: [30, 27], cell: 5.6, tiers: 5, lake: 30, per: [5, 12, 27, 58], fog: [.80, .76], blue: .74, sky: .30, desat: .26, mist: 90,  haze: .22, sunCut: .35 },
  { R: 7500, hA: [120, 800], hB: [70, 480], tree: [36, 33], cell: 8,  tiers: 5, lake: 55, per: [4, 11, 23, 53], fog: [.90, .88], blue: .90, sky: .48, desat: .36, mist: 180, haze: .16, sunCut: .20 },
];

export async function build(ctx, opts = {}) {
  const { L, U, Q } = ctx, names = (opts.states || WINTER_STATES).filter(n => L.STATES[n]), skipEnv = opts.skipEnv || [];
  if (Q.get('sky_p')) for (const kv of Q.get('sky_p').split(',')) { const [k, v] = kv.split(':'); if (k in P && isFinite(+v)) P[k] = +v; }
  const rad = THREE.MathUtils.degToRad, wa = rad(WIND), sa = rad(STREAK);
  const u = { time: U.time, envMode: { value: 0 }, cloudSpeed: { value: 1 }, sunK: { value: 1 }, solar: { value: ctx.sunDir }, SS: { value: ctx.S || 1.5 },
    fog: { value: ctx.post.P.fogCol }, fogSun: { value: ctx.post.P.fogSun },                              // LIVE post fog color (written by stage.setState): the distance toward the sun continues the world fog
    wind: { value: new THREE.Vector2(Math.cos(wa) * SPEED, Math.sin(wa) * SPEED) }, srot: { value: new Float32Array([Math.cos(sa), -Math.sin(sa), Math.sin(sa), Math.cos(sa)]) } };   // mat2 in columns: rotation into the streak axes
  for (const k of COLS) u[k] = { value: new THREE.Color() }; for (const k of NUMS) u[k] = { value: 0 }; for (const k of Object.keys(P)) u[k] = { value: P[k] };
  // state values (linear colors; key = color × sun strength)
  const vals = {}, tint = ctx.post.P.tint.toArray(), zref = srgb(ZEN_REF);
  for (const name of names) { const S = L.STATES[name], z = lin(S.sky[0]), h = lin(S.sky[1]);
    const x = X[name] || { mid: z.clone().lerp(h, .4), horCool: h.clone().lerp(z, .35), glow: new THREE.Color(...S.col), glowAmt: S.I > .05 && S.sun.y > 0 ? .6 : 0, disc: S.sun.y > 0 ? 1 : 0, cloudLit: '#ffffff', cloudBody: z.clone().lerp(new THREE.Color(1, 1, 1), .5), far: h.clone().lerp(z, .4), cu: .5, bars: .4, gndK: .6 };
    const ps = { ...(S.post || {}) }; for (const k of ['expo', 'sat', 'contrast', 'split']) if (Q.has(k)) ps[k] = +Q.get(k);
    const C = (hx, k = 1) => x.img ? unpost(srgb(hx).map(v => v * k), ps, tint) : lin(hx, k);                                        // target in the image → linear color before post
    vals[name] = { zen: x.img ? unpost(srgb(S.sky[0]).map((v, i) => v + (zref[i] - v) * P.ZPULL), ps, tint) : z, mid: C(x.mid), hor: x.img ? C(S.sky[1], x.hg ?? P.HG) : h.multiplyScalar(1.25), horCool: C(x.horCool),
      gnd: lin(S.sky[2]), glow: lin(x.glow), cloudLit: C(x.cloudLit), cloudBody: C(x.cloudBody), cloudBase: C(x.cloudBase || x.cloudBody), far: C(x.far), hazeCool: x.hazeCool ? C(x.hazeCool) : fogLin(S.fog[0]),
      fog: fogLin(S.fog[0]), key: new THREE.Color(...S.col).multiplyScalar(S.I), sunCol: new THREE.Color(...S.col), sunV: S.sun.clone(),
      glowAmt: x.glowAmt, disc: x.disc, cover: S.clouds, cu: x.cu, bars: x.bars, gndK: x.gndK, env: S.env, fogDen: S.fog[1], kmid: x.kmid ?? P.KMID, z1: x.z1 ?? P.Z1 }; }
  let cur = ['', '', 0];
  function blend(a, b = a, t = 0) {
    const A = vals[a] || vals.winter_gold || Object.values(vals)[0], B = vals[b] || A; t = Math.min(1, Math.max(0, t)); cur = [a, b, t];
    for (const k of COLS) u[k].value.copy(A[k]).lerp(B[k], t);
    for (const k of NUMS) u[k].value = A[k] + (B[k] - A[k]) * t;
    // dome sun = live ctx.sunDir. When a film does not slide the sun between two states but fades one out and the other in, the disc and glow fade too
    let k = 1; if (A !== B && A.sunV.dot(B.sunV) < .98 && (ctx.sunDir.distanceToSquared(A.sunV) < 1e-8 || ctx.sunDir.distanceToSquared(B.sunV) < 1e-8)) k = Math.abs(1 - 2 * t);
    u.sunK.value = k;
  }
  const setState = name => blend(name, name, 0);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ name: 'sky', side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: u, vertexShader: SKY_VS, fragmentShader: SKY_FS }));
  dome.scale.setScalar(3500); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'sky';
  // environment light for each state (dome without the disc, clouds dimmed, off scene → PMREM); the sun is briefly the state sun
  { const keep = ctx.sunDir.clone(), es = new THREE.Scene(), d = new THREE.Mesh(dome.geometry, dome.material); d.scale.setScalar(50); es.add(d); u.envMode.value = 1;
    for (const name of names) { if (skipEnv.includes(name)) continue; setState(name); ctx.sunDir.copy(vals[name].sunV); ctx.envs[name] = ctx.pmrem.fromScene(es, 0, .1, 100).texture; }
    u.envMode.value = 0; ctx.sunDir.copy(keep); }

  // ── distance ──
  const distance = new THREE.Group(); distance.name = 'distance';
  const alb = { snowC: { value: lin(PAL.snow) }, iceC: { value: lin(PAL.ice) }, spruceC: { value: lin(PAL.spruceDark) } };
  const farMat = (fs, extra, alpha) => { const m = new THREE.ShaderMaterial({ uniforms: { ...u, ...alb, ...extra }, vertexShader: FAR_VS, fragmentShader: fs, side: THREE.DoubleSide, depthWrite: false, transparent: true, blending: THREE.NoBlending, fog: false, toneMapped: false }); return alpha ? ctx.keepAlpha(m) : m; };
  const add = (geo, mat, order, name) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.renderOrder = order; o.name = name; distance.add(o); return o; };
  const cyl = (R, y0, y1, seg = 160) => { const g = new THREE.CylinderGeometry(R, R, y1 - y0, seg, 1, true); g.translate(0, (y0 + y1) / 2, 0); return g; };
  if (Q.get('sky_nodist') !== '1') {
    const fg = new THREE.CircleGeometry(9600, 128); fg.rotateX(-Math.PI / 2); fg.translate(0, FLOOR_Y, 0);
    add(fg, farMat(FLOOR_FS, {}), -9.95, 'farFloor');
    // under the sun of every outdoor state the horizon is lower (the 14° sun of winter_gold stays well above the hills); z = amount of lowering
    const lows = names.map(n => [n, L.STATES[n]]).filter(([n, S]) => !/dugout|studio/.test(n) && S.sun.y > .05 && S.sun.y < .5).slice(0, 4).map(([n, S]) => { const v = new THREE.Vector2(S.sun.x, S.sun.z).normalize(); return new THREE.Vector3(v.x, v.y, n === 'winter_gold' ? .30 : .22); });
    while (lows.length < 4) lows.push(new THREE.Vector3(1, 0, 0));
    const only = Q.has('sky_layer') ? +Q.get('sky_layer') : -1;
    LAYERS.forEach((C, i) => { if (only >= 0 && only !== i) return;
      const order = -9.9 + (LAYERS.length - 1 - i) * .2, top = FLOOR_Y + Math.max(C.hA[1], C.hB[1]) + Math.max(...C.tree) * 1.25 + 4;
      add(cyl(C.R, FLOOR_Y, top), farMat(RIDGE_FS, { uR: { value: C.R }, yb: { value: FLOOR_Y }, nT: { value: Math.round(TAU * C.R / C.cell) }, nTier: { value: C.tiers }, lake: { value: C.lake }, blue: { value: C.blue }, skyK: { value: C.sky }, desat: { value: C.desat }, mistH: { value: C.mist }, sunCut: { value: C.sunCut }, fogW: { value: C.fogW || 0 },
        sd: { value: new THREE.Vector2(1000 + i * 1700, 1900 + i * 1700) }, hA: { value: new THREE.Vector2(...C.hA) }, hB: { value: new THREE.Vector2(...C.hB) }, tree: { value: new THREE.Vector2(...C.tree) }, fogAmt: { value: new THREE.Vector2(...C.fog) },
        per: { value: new THREE.Vector4(...C.per) }, lowDir: { value: lows } }, true), order, 'ridge' + i);
      if (only < 0) add(cyl(C.R * .9, FLOOR_Y, FLOOR_Y + C.hA[1] * .8, 96), farMat(HAZE_FS, { amt: { value: C.haze }, yb: { value: FLOOR_Y }, hH: { value: C.hA[1] * .8 }, blue: { value: C.blue }, skyK: { value: C.sky }, hs: { value: 40 + i * 90 }, fogW: { value: C.fogW || 0 } }, true), order + .1, 'haze' + i);
    });
  }

  // the distance hangs under the dome (scale 3500), counter-scaled: dome.position = centre of the place, dome.visible = sky and distance together
  distance.scale.setScalar(1 / dome.scale.x); dome.add(distance);
  if (opts.add !== false) ctx.scene.add(dome);
  ctx.defaultDome.visible = false;
  const now = (ctx.state() || '').replace('_in', ''); setState(vals[now] ? now : 'winter_gold'); if (ctx.envs[now] && vals[now] && !ctx.state().endsWith('_in')) ctx.scene.environment = ctx.envs[now];
  ctx.onState.push(name => { if (vals[name]) setState(name); });
  // bake(name, intensity): sky light of state `name` (dome without the disc, clouds dimmed) → ctx.envs[name], made the scene environment (world/showcase.js calls it per state)
  const bake = (name, intensity) => { if (!vals[name]) return null; const keep = ctx.sunDir.clone(), es = new THREE.Scene(), d = new THREE.Mesh(dome.geometry, dome.material); d.scale.setScalar(50); es.add(d);
    const was = cur.slice(); u.envMode.value = 1; setState(name); ctx.sunDir.copy(vals[name].sunV); const old = ctx.envs[name]; ctx.envs[name] = ctx.pmrem.fromScene(es, 0, .1, 100).texture; if (old && old !== ctx.envs[name]) old.dispose?.();
    u.envMode.value = 0; ctx.sunDir.copy(keep); blend(...was); ctx.scene.environment = ctx.envs[name]; ctx.scene.environmentIntensity = intensity ?? L.STATES[name].env; return ctx.envs[name]; };
  return { dome, group: dome, far: distance, U: u, P: { cloudSpeed: u.cloudSpeed }, vals, blend, setState, set: setState, bake, current: () => cur, update(t) { },
    setCenter(x, z) { dome.position.set(x, 0, z); } };
}

// demo views: state, place centre, view direction (x, z), view elevation (°), fov (see the header)
export async function demo(ctx) {
  const { scene, L, Q } = ctx, { makeLight } = await import('../core/world.js');
  ctx.setState('winter_gold'); const sky = await build(ctx); const setLight = makeLight(ctx, { sky });
  const land = new THREE.Group(); scene.add(land);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(500, 128), new THREE.MeshStandardMaterial({ color: PAL.snow, roughness: .92 })); disc.rotation.x = -Math.PI / 2; disc.receiveShadow = true; land.add(disc);
  const cm = new THREE.MeshStandardMaterial({ color: '#22332b', roughness: .9 });
  const cones = [0, 1].map(() => { const c = new THREE.Mesh(new THREE.ConeGeometry(2.7, 12, 14), cm); c.castShadow = c.receiveShadow = true; scene.add(c); return c; });
  const az = n => { const s = L.STATES[n].sun, k = Math.hypot(s.x, s.z); return [s.x / k, s.z / k]; };
  const VIEWS = [
    { st: 'winter_gold', dir: az('winter_gold'), el: 8, fov: 56 }, { st: 'winter_gold', dir: [1, 0], el: 8, fov: 56 }, { st: 'winter_gold', dir: [0, -1], el: 8, fov: 56 },
    { st: 'winter_day', dir: az('winter_day'), el: 10, fov: 56 }, { st: 'winter_day', dir: [-1, 0], el: 8, fov: 56 }, { st: 'winter_farm', dir: [0, 1], el: 8, fov: 56 },
    { st: 'winter_gold', dir: [-.6, -.8], el: 46, fov: 62 }, { st: 'winter_dusk', dir: az('winter_dusk'), el: 8, fov: 56 }, { st: 'winter_night', dir: [0, 1], el: 8, fov: 56 },
  ];
  const force = Q.get('sky_st');
  return { dur: VIEWS.length, sky, update(t) {
    const v = VIEWS[Math.min(VIEWS.length - 1, Math.max(0, Math.floor(t + 1e-6)))], st = force || v.st, [dx, dz] = v.dir, e = [20, 1.2, 0];
    setLight(st, st, 0); sky.setCenter(0, 0); sky.update(t);
    cones[0].position.set(e[0] + dx * 34 - dz * 8, 6, e[2] + dz * 34 + dx * 8); cones[1].position.set(e[0] + dx * 52 + dz * 10, 6, e[2] + dz * 52 - dx * 10);
    ctx.setShadowCenter(e[0] + dx * 36, e[2] + dz * 36);
    const te = Math.tan(v.el * Math.PI / 180); ctx.setCam(e, [e[0] + dx * 100, e[1] + te * 100, e[2] + dz * 100], v.fov);
  } };
}
