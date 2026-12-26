// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/sea.js: open sea out to the true horizon around the camera (harbour water, ocean swell, storm, dawn, the view from below the surface). Everything is a pure function of time t.
//  · surface = a polar grid around the camera (640 rays x 860 rings, spacing 1.5 % of the distance) out to 200 km; from 3 km on it drops with the curvature of the Earth,
//    so the horizon is a sharp straight line even from 600 m up (no edge of a slab, no repeating pattern)
//  · waves = 24 "sharp" sines (crest narrowed by a power, vertical displacement only) + small ripples in the normal only; the shader displacement and heightAt(x, z, t)
//    use the same formula (phases from JS in double precision relative to a local origin). A wave the grid cannot hold at a distance (wavelength < 3 spacings)
//    fades out of the geometry and stays only in the shading; within 1 km of the camera all long storm waves are exact geometry
//  · shading = MeshStandardMaterial (sun, ship shadows, sky light from the PMREM) + per-pixel normal, roughness from the lost ripples (glitter and the sun path),
//    planar reflection of SHIPS from ctx.reflector (alpha mask: the sky is reflected from the PMREM), light through the crests, whitecaps in a storm
//  · foam = paths drawn every frame into two top-down textures (near 1024², far 2048²) that the sea reads by position: trail() wake, circle, torpedo; hull() foam at a hull
//  · under water: the underside of the surface (Snell's window, semi-transparent), underwater haze and caustics in post (state sea_under), light shafts, bubbles
// Units: metres, Y up, water level y = 0. +X = east, -Z = north. Ships: bow +X, starboard +Z (props/bismarck.js), yaw rotates +X toward -Z.
// build(ctx, o) → { group, U, P, top, under, spray, set(o), heightAt(x, z, t), normalAt(x, z, t), trail(o), hull(o), bubbles(o), clear(), waves }   (group is NOT added to the scene)
//   o.state   sea state: 'day' | 'grey' | 'storm' | 'dawn' | 'under' (light-state names 'sea_grey' … work too) or a blend [a, b, u]
//   o.origin  [x, z] local origin of the wave phases (default [0, 0]); keep it within a few km of the action (GPU sin() loses precision on huge arguments)
//   o.shallow null (open sea, default) or { box: [x0, z0, x1, z1], fall: 55, shore: [z0, z1, x0, x1] | null, col }: turquoise shallows around a structure (a jetty: box, fading
//             over `fall` m toward -Z) and toward a shore (water south of z0…z1 within |x| < x0…x1); only the 'day' state shows them. HARBOUR_SHALLOW = the harbour of the demo.
//   o.seed    wave layout (default 4211); o.segA / o.segR grid size (640 x 860); ?foamN= / ?foamF= foam texture sizes
//   set({ state, t, origin, foamNear, foamFar, slick, split }): state or [a, b, u]; t = freeze the wave time (else ctx.U.time); foamNear / foamFar = [cx, cz, half] fixed foam
//     cascades (else they follow the paths and the camera); slick = [cx, cz, R, k] smoother water inside a circle; split = 1: waterline camera (half above, half below the surface)
//   trail({ id, pts, width, spread, fade, kind: 'wake' | 'torpedo', gain, skew, off }): a foam path; pts = [[x, z, age]…] or a function of t (linePts, circlePts);
//     width grows by spread × age, fade = life of fresh foam (s), skew = which side breaks up (circle)
//   hull({ id, pos, yaw, len, beam, speed, off }): bow wave, foam along the sides and stern churn of a ship (speed in m/s, 0 = at anchor)
//   bubbles({ id, pos, radius, rate, height, count, off }): rising bubbles under water (propellers, a sinking thing)
// linePts({ x, z, yaw, v, stern, ageMax, step }) and circlePts({ cx, cz, R, aNow, om, ageMax, step }) build wake paths for a straight course and a jammed-rudder circle.
// world(ctx, state, { center, half, sunDist, near, far, sea, sky, origin, shallow }) → { sky, sea, state }: the whole environment in one call (light state + sky_sea + sea + camera range + shadow).
// Light: the states of world/states_sea.js (sea_day, sea_grey, sea_storm, sea_dawn, sea_under). The module never changes post or exposure.
// demo(ctx): the sea with the battleship of props/bismarck.js (?ship=box: a grey stand-in block); t = 0 harbour morning at anchor (shallows), 1 overcast, ship under way with its wake,
//   2 storm evening, low view at the stern with a torpedo track, 3 dawn, ship circling with a jammed rudder (circle wake + slick), 4 waterline view (half under water) at the stern with
//   propeller bubbles, 5 dawn from 1.2 km straight down on the circle wake, 6 storm, open sea away from the ship (rain veils, horizon). Views 0 and 2–6 are the reference views of the before/after board.
import * as THREE from 'three';
import * as M from '../kit/mat.js';

export const HARBOUR_SHALLOW = { box: [-18, -4, 16, 44], fall: 55, shore: [30, 120, 300, 900] };   // a 34 x 48 m jetty at the origin, the shore 30-120 m to the south


const GR = 9.81, TAU = Math.PI * 2, NG = 24, ND = 14, CURV0 = 3000, RE2 = 2 * 6.371e6;
const C = (r, g, b) => new THREE.Color(r, g, b);
// sea states. Hs = wave size (m), lp = peak of the spectrum (m), bw = spectrum width, chop = crest sharpness, det = small ripples, gust = wind patches,
// body = water colour (albedo), sss = light through the crests, rough = roughness, refl = strength of the ship reflections, dist = reflection distortion (m), cap = whitecaps, capT = their threshold,
// foam = foam colour, glow = foam self-light (keeps it the brightest thing), env = strength of the sky reflection, wind = wind direction (rad, 0 = toward +X (east), + = toward -Z (north)),
// shallow = turquoise shallows (only where the build option `shallow` places them), reflSky = 1: the sky is mirrored through the reflection plane (sharper clouds), graze = brightening of the
// mirrored horizon band, sheen = broad sun sheen, sparkle = glitter, spray = spray torn off the crests and at the bow, detBig = strength of the larger ripples, crestK = light crests / dark troughs
export const SEA_STATES = {
  day:   { Hs: .16, lp: 5,   bw: .8,  chop: 1.5, det: 1.0, gust: .45, body: C(.012, .125, .155), sss: C(.03, .27, .24), rough: .05, refl: .85, dist: 1.2, cap: 0,   capT: .9, foam: C(.92, .94, .95), glow: 0,   env: .82, wind: .35,
    shallow: .65, reflSky: 1, graze: 1, sheen: 0, sparkle: .7, spray: 0, detBig: .5, crestK: .3 },
  grey:  { Hs: 1.8, lp: 90,  bw: .8,  chop: 2.0, det: 1.0, gust: .35, body: C(.034, .058, .084), sss: C(.05, .13, .17), rough: .16, refl: .5, dist: 2.5, cap: .3, capT: .5, foam: C(.88, .91, .94), glow: .2, env: .8, wind: .5,
    shallow: 0, reflSky: 0, graze: 1.3, sheen: 0, sparkle: .2, spray: .25, detBig: .8, crestK: .6 },
  storm: { Hs: 2.6, lp: 75,  bw: 1.0, chop: 2.0, det: 1.1, gust: .35, body: C(.010, .026, .052), sss: C(.02, .09, .15), rough: .2, refl: .35, dist: 4, cap: .6, capT: .45, foam: C(.88, .91, .96), glow: .4, env: .6, wind: .5,
    shallow: 0, reflSky: 0, graze: 1.5, sheen: .2, sparkle: .12, spray: 1, detBig: .8, crestK: .75 },   // long smooth swell, few white streaks
  dawn:  { Hs: .9,  lp: 120, bw: .5,  chop: 1.5, det: .8,  gust: .4,  body: C(.008, .04, .065), sss: C(.05, .14, .15), rough: .09, refl: .65, dist: 2, cap: .06, capT: .6, foam: C(.95, .95, .95), glow: .2, env: 1.0, wind: .5,
    shallow: 0, reflSky: 0, graze: 1.2, sheen: 1, sparkle: .5, spray: 0, detBig: .45, crestK: .6 },
};
SEA_STATES.under = { ...SEA_STATES.storm, Hs: 1.1, lp: 28, bw: .8, cap: .35, spray: 0 };   // waterline view: smaller waves near the camera, so the surface line reads
const NUMK = Object.keys(SEA_STATES.day);
const gammaMean = c => { let s = 0; const n = 720; for (let i = 0; i < n; i++) s += Math.pow(.5 + .5 * Math.sin(TAU * (i + .5) / n), c); return s / n; };   // mean value of p^c

// ── shared GLSL: waves ──────────────────────────────────────────────────────────────────────────────────────────────
const GLSL_WAVES = `
#define NG ${NG}
#define ND ${ND}
uniform vec4 uWG[NG]; uniform vec4 uSplit; uniform vec2 uOrigin, uCenter; uniform float uChop, uMean, uCurv0, uGust, uSpan, uPx, uTime, uWindA, uDetBig;
float seaH_v(vec2 x, float sp){ float h = 0.;                    // height for a grid vertex with spacing sp (waves shorter than 3 spacings fade out)
  for (int i = 0; i < NG; i++) { vec2 k = uWG[i].xy; float lam = 6.2831853 / length(k), fv = clamp((lam / sp - 3.) * .5, 0., 1.);
    if (fv > 0.) { float p = .5 + .5 * sin(dot(k, x - uOrigin) + uWG[i].w); h += uWG[i].z * fv * (2. * pow(max(p, 1e-4), uChop) - 2. * uMean); } }
  return h; }
`;
const VS_DISP = `
  vec2 sxz = position.xz + uCenter; float sr = length(position.xz), ssp = .015 * (sr + .5);
  float sh = seaH_v(sxz, ssp); float src = max(sr - uCurv0, 0.); sh -= src * src / ${RE2.toFixed(1)};
  vec3 transformed = vec3(sxz.x, sh, sxz.y); vSeaW = transformed;
`;
// fragment: normal, height and the lost slope variance (for roughness); fp = pixel footprint in m
const GLSL_FRAG = `
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 h22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
vec3 vnd(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.), du = 30. * f * f * (f * (f - 2.) + 1.);   // noise + analytic gradient
  float a = h21(i), b = h21(i + vec2(1, 0)), c = h21(i + vec2(0, 1)), d = h21(i + vec2(1, 1)), k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y, du * vec2(k1 + k4 * u.y, k2 + k4 * u.x)); }
float vor(vec2 p){ vec2 i = floor(p), f = fract(p); float m = 9.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), r = o + h22(i + o) - f; m = min(m, dot(r, r)); } return sqrt(m); }
struct SeaS { vec3 n; float h, hmax, lost; };
SeaS seaAt(vec2 x, float fp, float detK){ SeaS s; vec2 g = vec2(0.); s.h = 0.; s.hmax = 0.; s.lost = 0.; vec2 xl = x - uOrigin;
  for (int i = 0; i < NG; i++) { vec2 k = uWG[i].xy; float kl = length(k), A = uWG[i].z, ff = clamp(6.2831853 / kl / fp * .5 - 1., 0., 1.);
    float th = dot(k, xl) + uWG[i].w, p = .5 + .5 * sin(th), pc = pow(max(p, 1e-4), uChop - 1.);
    s.h += A * ff * (2. * pc * p - 2. * uMean); s.hmax += A * (2. - 2. * uMean);
    g += k * (A * uChop * pc * cos(th) * ff); s.lost += (1. - ff) * A * A * kl * kl * .5 * uChop; }
  float gm = mix(1., .25 + 1.5 * vn2(xl * .021 + vec2(7.1, 2.3)) * vn2(xl * .0071 - 3.3) * 2., uGust) * detK;   // wind patches
  vec2 w = vec2(cos(uWindA), -sin(uWindA)), wp = vec2(-w.y, w.x);
  for (int o = 0; o < 5; o++) { float fo = float(o), lam = .3 * pow(2.5, fo), A = .055 * lam * gm * (o < 3 ? 1. : o < 4 ? mix(.45, 1., uDetBig) : mix(.22, 1., uDetBig)), ff = clamp(lam / fp * .5 - 1., 0., 1.);   // small ripples, wavelength 0.3-12 m (noise, no grid)
    float an = (fo - 2.) * .41; vec2 a1 = w * cos(an) + wp * sin(an), a2 = vec2(-a1.y, a1.x);
    vec2 q = vec2(dot(xl, a1) - sqrt(1.56 * lam) * uTime, dot(xl, a2) * .5) / lam + fo * 17.3;
    vec3 nd = vnd(q); g += (a1 * nd.y + a2 * nd.z * .5) * (A / lam * ff); s.lost += (1. - ff) * A * A / (lam * lam) * 2.5; }
  s.n = normalize(vec3(-g.x, 1., -g.y)); return s; }
`;

// ── foam: paths drawn into a top-down texture. Channels R = fresh foam, G = old lacy foam, B = bubbles (torpedo), A = churned (lighter) water ─────────────
const VS_TRAIL = `attribute float aV, aAge, aS; varying float vV, vAge, vS; void main(){ vV = aV; vAge = aAge; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FS_TRAIL = `precision highp float; varying float vV, vAge, vS; uniform float uFade, uKind, uGain, uSkew;
float h1(float x){ return fract(sin(x * 91.7) * 43758.5); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
void main(){ float a = max(vAge, 0.), life = exp(-a / uFade), old = exp(-a / (uFade * 3.)) * smoothstep(0., 4., a);
  float soft = step(0., vV * uSkew) * abs(uSkew);                                     // side where the trail breaks up (inside of a circle)
  float v = abs(vV) * (1. + .25 * (1. - soft)) * mix(1., .8, soft);
  vec2 q = vec2(vS * .05, vV * 1.6 + a * .015), wq = vec2(n2(q * .7 + 3.1), n2(q * .7 - 4.7));
  float sw = n2(q * 2.2 + wq * 2.4) * .62 + n2(q * 5.5 + wq * 1.3) * .38;            // swirls
  float wob = n1(vS * .05 + vV * 3.) * .35 + n1(vS * .21) * .25;
  float edgeCut = smoothstep(1.02, .8 - wob * .25 - soft * .3, v) * mix(1., smoothstep(.25, .6, sw + .25 * (1. - v)), soft);
  if (uKind < .5) {                                                                     // wake: swirling middle, bright sharp edge, crumbling inner side
    float core = smoothstep(1., .2, v) * (.4 + .8 * sw), edge = exp(-pow((v - .84 + wob * .1) / .1, 2.)) * (1. - soft);
    float fresh = (core + edge * .8) * life * uGain * smoothstep(.12, .42, sw + (1. - v) * .25);
    gl_FragColor = vec4(min(1., fresh) * edgeCut, (1. - pow(v, 3.)) * old * uGain * edgeCut * (.5 + .7 * sw), 0., smoothstep(1., .15, v) * (life * .8 + old * .3) * uGain * (.6 + .5 * sw));
  } else {                                                                              // torpedo: a frothy band of bubbles
    float core = smoothstep(1., .1, v) * (.5 + .6 * sw);
    gl_FragColor = vec4(core * life * .9 * uGain * smoothstep(.15, .45, sw + .2), core * old * .6 * uGain, core * life * uGain, core * life * .8 * uGain);
  } }`;
// foam at the hull: a rectangle in ship coordinates (u = toward the bow, v = toward starboard); the shader computes the shape
const FS_HULL = `precision highp float; varying vec2 vL; uniform float uLen, uBeam, uSpd;
float h1(float x){ return fract(sin(x * 91.7) * 43758.5); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
void main(){ float u = vL.x, v = abs(vL.y), hl = uLen * .5, b = uBeam * .5, k = clamp(uSpd / 10., 0., 1.4);
  float tb = clamp((u - (hl - uLen * .28)) / (uLen * .28), 0., 1.), ts = clamp((-hl + uLen * .1 - u) / (uLen * .1), 0., 1.);
  float hw = b * (1. - tb * tb) * (1. - ts * ts * .6);                                // half width of the hull at the waterline
  float inHull = step(v, hw) * step(-hl, u) * step(u, hl);
  float d = v - hw, wob = n1(u * .15) * .5 + n1(u * .53 + 7.) * .3;
  float band = smoothstep(2.5 + 3.5 * k + wob * 2.5, 0., d) * step(0., d) * (.4 + .8 * smoothstep(-hl, hl, u)) * k;   // foam along the side, most at the bow
  float bx = hl - u, ta = .36, arm = 0.;                                               // arms of the bow wave
  if (bx > 0. && bx < uLen * .45) { float dl = abs(v - (b * .2 + bx * ta)); arm = smoothstep(1.5 + bx * .05 + wob * 2., 0., dl) * exp(-bx / (uLen * .14)) * k * .6; }
  float bow = smoothstep(uLen * .14, 0., bx) * smoothstep(b * 2.2, b * .3, v) * step(0., bx + 2.) * k * 1.6;          // white wave ahead of the bow
  float st = 0.; if (u < -hl + 6.) { float sx = -hl + 6. - u; st = smoothstep(b * (1.1 + sx * .03), b * .2, v) * exp(-sx / (uLen * .35)) * (.6 + .4 * n1(sx * .2 + v)) * k; }   // churn behind the stern
  float f = max(max(band, arm), max(bow, st)) * (1. - inHull);
  gl_FragColor = vec4(min(f, 1.), f * .6, 0., max(st, band) * .8); }`;

export async function build(ctx, { state = 'day', segA = 640, segR = 860, seed = 4211, origin = [0, 0], shallow = null } = {}) {
  const { THREE: T, Q } = ctx, R = M.rng(seed), org = [...origin], SHL = shallow ? { fall: 55, shore: null, col: [.05, .45, .42], ...shallow } : null;
  // ── wave components (fixed for all states; a state only changes amplitudes, sharpness and colours) ─
  const wg = [], wd = [];
  for (let i = 0; i < NG; i++) { const lam = Math.exp(Math.log(3) + (Math.log(170) - Math.log(3)) * (i + .2 + R() * .6) / NG), sp = .95 - .55 * (i / NG);
    const th = (R() - .5) * 2 * sp + (i % 5 === 3 ? .9 : 0), k = TAU / lam; wg.push({ lam, th, k, om: Math.sqrt(GR * k), ph: R() * TAU }); }
  for (let j = 0; j < ND; j++) { const lam = Math.exp(Math.log(.22) + (Math.log(2.9) - Math.log(.22)) * (j + .2 + R() * .6) / ND), th = (R() - .5) * 2.6, k = TAU / lam;
    wd.push({ lam, th, k, om: Math.sqrt(GR * k), ph: R() * TAU, a: (.055 + .03 * R()) / k }); }
  const V4 = () => new T.Vector4();
  const U = { uWG: { value: wg.map(V4) }, uOrigin: { value: new T.Vector2() }, uCenter: { value: new T.Vector2() }, uChop: { value: 1.5 }, uMean: { value: .42 },
    uCurv0: { value: CURV0 }, uGust: { value: .4 }, uSpan: { value: 1 }, uPx: { value: .001 }, uDetK: { value: 1 }, uBody: { value: C(0, 0, 0) }, uSss: { value: C(0, 0, 0) }, uFoamCol: { value: C(1, 1, 1) },
    uRough: { value: .06 }, uReflK: { value: .8 }, uDist: { value: 1 }, uCap: { value: 0 }, uCapT: { value: .8 }, uGlow: { value: 0 }, uSunCol: { value: C(1, 1, 1) }, uSunDir: ctx.U.sunDir,
    tRefl: { value: ctx.reflector.texture }, uTexM: { value: ctx.reflector.textureMatrix }, tFoamN: { value: null }, tFoamF: { value: null }, uFoamN: { value: V4() }, uFoamF: { value: V4() },
    uTime: { value: 0 }, uWindA: { value: 0 }, uHrms: { value: 1 }, uCrestK: { value: .5 }, uShallow: { value: 0 }, uShallowCol: { value: C(...(SHL ? SHL.col : [.05, .45, .42])) }, uShallowBox: { value: new T.Vector4(...(SHL ? SHL.box : [0, 0, 0, 0])) }, uShore: { value: new T.Vector4(...(SHL?.shore || [0, 1, 0, 1])) }, uShoreOn: { value: SHL?.shore ? 1 : 0 }, uShallowFall: { value: SHL ? SHL.fall : 55 },
    uGraze: { value: 1 }, uSheen: { value: 0 }, uSpark: { value: 0 }, uDetBig: { value: .5 }, uSlick: { value: new T.Vector4() }, uSplit: { value: new T.Vector4() }, uSprayCol: { value: C(1, 1, 1) }, uBubCol: { value: C(.4, .8, .8) }, uUwCol: { value: C(.03, .30, .34) }, uUwDen: { value: .05 }, uUnderA: { value: .3 } };
  const P = { ...SEA_STATES.day }, amps = new Float64Array(NG); let tNow = 0, tSet = null, mean = .42, hrms = 1, split = 0;
  const nm = s => String(s).replace(/^sea_/, '');   // light-state names (sea_grey) map onto the sea states (grey)
  const params = st => { const [a, b, u] = (Array.isArray(st) ? st : [st, st, 0]).map((x, i) => i < 2 ? nm(x) : x), A = SEA_STATES[a] || SEA_STATES.day, B = SEA_STATES[b] || A, k = Math.min(1, Math.max(0, u));
    for (const key of NUMK) { const x = A[key], y = B[key]; P[key] = x instanceof T.Color ? (P[key] instanceof T.Color ? P[key] : new T.Color()).copy(x).lerp(y, k) : x + (y - x) * k; }
    // amplitudes: Hs spread over a spectrum around lp, steepness at most kA = .32
    let s2 = 0; const w = wg.map(c => Math.exp(-((Math.log(c.lam / P.lp)) ** 2) / (2 * P.bw * P.bw)) * (.25 + .75 * Math.cos(c.th - (P.wind - .5)) ** 2)); w.forEach(x => { s2 += x * x; });
    wg.forEach((c, i) => { amps[i] = Math.min(P.Hs * .5 * w[i] / Math.sqrt(s2 || 1), .32 / c.k); }); mean = gammaMean(P.chop); const vr = gammaMean(2 * P.chop) - mean * mean; hrms = Math.sqrt(wg.reduce((q, c, i) => q + 4 * amps[i] * amps[i] * vr, 0)) || 1e-3;
    U.uChop.value = P.chop; U.uMean.value = mean; U.uGust.value = P.gust; U.uDetK.value = P.det; U.uBody.value.copy(P.body); U.uSss.value.copy(P.sss); U.uFoamCol.value.copy(P.foam);
    U.uWindA.value = P.wind - .5; U.uRough.value = P.rough; U.uReflK.value = P.refl; U.uDist.value = P.dist; U.uCap.value = P.cap; U.uCapT.value = P.capT; U.uGlow.value = P.glow; mat.envMapIntensity = P.env;
    U.uHrms.value = hrms; U.uCrestK.value = P.crestK; U.uShallow.value = SHL ? P.shallow : 0; U.uGraze.value = P.graze; U.uSheen.value = P.sheen; U.uSpark.value = P.sparkle; U.uDetBig.value = P.detBig; };
  // ── height and normal in JS (the same formula as seaH_v without the grid fade) ─
  const dirOf = c => [Math.cos(c.th + P.wind - .5), -Math.sin(c.th + P.wind - .5)];   // direction of travel (x, z); the wind P.wind is an angle toward north
  function heightAt(x, z, t = tNow) { let h = 0; for (let i = 0; i < NG; i++) { const c = wg[i], [dx, dz] = dirOf(c), p = .5 + .5 * Math.sin(c.k * (dx * x + dz * z) - c.om * t + c.ph); h += amps[i] * (2 * Math.pow(Math.max(p, 1e-4), P.chop) - 2 * mean); } return h; }
  function normalAt(x, z, t = tNow) { let gx = 0, gz = 0; for (let i = 0; i < NG; i++) { const c = wg[i], [dx, dz] = dirOf(c), th = c.k * (dx * x + dz * z) - c.om * t + c.ph, p = .5 + .5 * Math.sin(th);
    const d = amps[i] * P.chop * Math.pow(Math.max(p, 1e-4), P.chop - 1) * Math.cos(th) * c.k; gx += dx * d; gz += dz * d; } return new T.Vector3(-gx, 1, -gz).normalize(); }
  // ── phases relative to the local origin (double precision in JS -> exact float32 in the shader) ─
  function phases(t, ox, oz) {
    wg.forEach((c, i) => { const [dx, dz] = dirOf(c), kx = c.k * dx, kz = c.k * dz; let ph = (kx * ox + kz * oz - c.om * t + c.ph) % TAU; if (ph < 0) ph += TAU; U.uWG.value[i].set(kx, kz, amps[i], ph); });
  }

  // ── grid around the camera: rings r_j = r0 (e^(c j) - 1) out to 200 km ─
  const r0 = .5, cR = Math.log(1 + 2e5 / r0) / segR, nV = (segA + 1) * (segR + 1), pos = new Float32Array(nV * 3), idx = new Uint32Array(segA * segR * 6);
  for (let j = 0, q = 0; j <= segR; j++) { const r = r0 * (Math.exp(cR * j) - 1); for (let i = 0; i <= segA; i++, q++) { const a = i / segA * TAU; pos[q * 3] = Math.cos(a) * r; pos[q * 3 + 2] = Math.sin(a) * r; } }
  for (let j = 0, q = 0; j < segR; j++) for (let i = 0; i < segA; i++) { const a = j * (segA + 1) + i, b = a + segA + 1; idx.set([a, a + 1, b, a + 1, b + 1, b], q); q += 6; }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(nV * 3).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); geo.setIndex(new T.BufferAttribute(idx, 1));

  // ── surface from above: MeshStandardMaterial + custom shading ─
  const mat = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .1, metalness: 0, envMap: ctx.scene.environment, envMapIntensity: 1 });
  mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vSeaW;\n' + GLSL_WAVES + sh.vertexShader.replace('#include <begin_vertex>', VS_DISP);
    sh.fragmentShader = `varying vec3 vSeaW;\n${GLSL_WAVES}\nuniform vec3 uBody, uSss, uFoamCol, uSunCol, uSunDir; uniform float uRough, uReflK, uDist, uCap, uCapT, uGlow, uDetK;
      uniform sampler2D tRefl, tFoamN, tFoamF; uniform mat4 uTexM; uniform vec4 uFoamN, uFoamF, uShallowBox, uSlick, uShore; uniform vec3 uShallowCol; uniform float uShoreOn, uShallowFall, uHrms, uCrestK, uShallow, uGraze, uSheen, uSpark;\n${GLSL_FRAG}
      vec4 foamTex(vec2 x){ vec2 un = vec2(x.x - uFoamN.x, uFoamN.y - x.y) / (2. * uFoamN.z) + .5, uf = vec2(x.x - uFoamF.x, uFoamF.y - x.y) / (2. * uFoamF.z) + .5;
        float wf = smoothstep(.5, .47, max(abs(uf.x - .5), abs(uf.y - .5))), wn = smoothstep(.5, .45, max(abs(un.x - .5), abs(un.y - .5)));
        return mix(texture2D(tFoamF, uf) * wf, texture2D(tFoamN, un), wn); }
    ` + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        if (uSplit.x > .5 && gl_FragCoord.y / uSplit.w < uSplit.y + .012 * sin(gl_FragCoord.x / uSplit.z * 9. + uTime * 1.3) + .007 * sin(gl_FragCoord.x / uSplit.z * 23. - uTime * 2.1)) discard;   // waterline split: below the line the camera is "under water"
        vec3 sV = normalize(vSeaW - cameraPosition); float sDist = length(vSeaW - cameraPosition), sfp = max(sDist * uPx / sqrt(max(abs(sV.y), .02)), 1e-3);
        float slk = uSlick.w * smoothstep(uSlick.z, uSlick.z * .8, length(vSeaW.xz - uSlick.xy));   // smoother water inside the circle (slick)
        SeaS S = seaAt(vSeaW.xz, sfp, uDetK * (1. - .7 * slk)); vec2 xl = vSeaW.xz - uOrigin;
        float crest = S.h / max(2. * uHrms, 1e-3);   // crest height in multiples of the RMS
        // foam: caps on the crests (storm) + paths from the textures
        float pat = vor(xl * 1.1) * .55 + vor(xl * .31 + 3.7) * .45, pk = smoothstep(sfp * 1.5, sfp * 6., 1.2);   // foam pattern (merges in the distance)
        float lace = mix(.55, smoothstep(.15, .7, pat), pk);
        vec2 wdir = vec2(cos(uWindA), -sin(uWindA)), wl = vec2(dot(xl, wdir), dot(xl, vec2(-wdir.y, wdir.x)));
        float strk = vn2(wl * vec2(.04, .35));
        vec2 wr = mat2(.955, .296, -.296, .955) * wl;
        float st1 = smoothstep(.78, .98, sin(wl.y * 1.7 + vn2(wr * vec2(.03, .2)) * 6. + vn2(wr * .11) * 2.) * .5 + .5) * smoothstep(.45, .8, vn2(wr * vec2(.07, .3) + 3.1));   // foam streaks along the wind (wavy lines, no noise grid)
        float sp1 = smoothstep(.72, .95, vn2(xl * .85 + 5.)) * smoothstep(.4, .8, vn2(xl * .23));                                // small spots
        float rid = mix(.3, max(st1, sp1 * .9), smoothstep(sfp * 2., sfp * 8., .8));
        float cm = smoothstep(uCapT + .12, uCapT + .5, crest + (strk - .5) * .3) * smoothstep(.2, .55, vn2(xl * .03 + 1.3)) * smoothstep(.35, .72, vn2(xl * .06) * .6 + vn2(wr * .2) * .4);
        float lace2 = mix(.55, smoothstep(.3, .62, pat + (vn2(xl * .45) - .5) * .3), pk);   // lace (white net with holes)
        float cap = uCap * (cm * lace2 * (.55 + .6 * rid) + cm * cm * lace2 * .35 + (1. - cm) * rid * .45 * smoothstep(.3, .7, strk)) * (1. - slk);
        vec4 ft = foamTex(vSeaW.xz);
        float big = smoothstep(.15, .85, vn2(xl * .09) * .5 + vn2(xl * .31 + 4.) * .3 + vn2(xl * 1.1) * .2);                       // big clumps and holes (readable from 1 km)
        float froth = big * .6 + mix(.5, 1. - pat, pk) * .4, fr = smoothstep(1. - ft.r, 1. - ft.r + .3, froth + .12) * min(1., ft.r * 1.6) * mix(1., .7 + .45 * smoothstep(.1, .55, pat), pk), fo = ft.g * smoothstep(1. - ft.g * .9, 1. - ft.g * .9 + .3, mix(1. - pat, smoothstep(.45, .8, vn2(wl * vec2(.12, .5))), .55));
        float sF = clamp(cap + fr + fo * .8 + ft.b * (.35 + .4 * smoothstep(.4, .1, pat)), 0., 1.);
        vec3 sN = normalize(mix(S.n, vec3(0., 1., 0.), sF * .75));
        vec2 jd = max(vec2(uShallowBox.x - vSeaW.x, vSeaW.x - uShallowBox.z), 0.); float jz = max(uShallowBox.y - vSeaW.z, 0.);   // shallows near a structure (box) and toward a shore (z band)
        float shl = uShallow * max(exp(-length(vec2(max(jd.x, jd.y), jz)) / uShallowFall), uShoreOn * smoothstep(uShore.x, uShore.y, vSeaW.z) * (1. - smoothstep(uShore.z, uShore.w, abs(vSeaW.x))));
        vec3 bodyC = mix(uBody, uShallowCol, shl) * mix(1., mix(.5, 1.75, smoothstep(-.9, 1.1, crest)), uCrestK);   // light crest, dark trough
        vec3 sAlb = mix(bodyC + uSss * ft.a * .9, uFoamCol, sF);
        float sRough = mix(clamp(sqrt(uRough * uRough + S.lost * 1.4), .02, .55), .7, sF);
        float bl = pow(max(dot(sV, uSunDir), 0.), 3.) * .9 + .12;                               // light through the crests (most against the sun)
        vec3 sEmit = uSss * uSunCol * bl * smoothstep(-.1, .9, crest) * (1. - sF) + uFoamCol * sF * uGlow;
        float spk; { vec2 sq = xl * 3.3; float a1 = vn2(sq + vec2(uTime * .9, 0.)), a2 = vn2(sq * 1.7 - vec2(0., uTime * 1.1) + 5.); spk = smoothstep(.80, .97, a1 * a2 * 1.25) * smoothstep(sfp * 3., sfp * 9., .3); }   // glitter
        sEmit += uSunCol * (uSpark * spk * 5. * (.25 + .75 * pow(max(dot(reflect(sV, sN), uSunDir), 0.), 2.)) + uSheen * .5 * pow(max(dot(sN, normalize(uSunDir - sV)), 0.), 10.) * (.45 + .55 * vn2(xl * .7))) * (1. - sF);`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = sAlb;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = sRough;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mat3(viewMatrix) * sN);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += sEmit;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        radiance *= mix(1., uGraze, pow(1. - abs(sV.y), 6.));                                    // the bright band at the horizon is mirrored
        { vec4 rp = uTexM * vec4(vSeaW + vec3(sN.x, 0., sN.z) * uDist * (1. + sDist * .002), 1.); vec4 rf = texture2DProj(tRefl, rp);
          radiance = mix(radiance, rf.rgb, clamp(rf.a, 0., 1.) * uReflK * (1. - sF)); }`);
  };
  const top = new T.Mesh(geo, mat); top.frustumCulled = false; top.receiveShadow = true; top.castShadow = false; top.name = 'sea';

  // ── underside of the surface (camera under water): Snell's window, semi-transparent, so the hull above the water stays visible ─
  const umat = ctx.keepAlpha(new T.ShaderMaterial({ uniforms: U, side: T.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vSeaW;\n' + GLSL_WAVES + 'void main(){\n' + VS_DISP + ' gl_Position = projectionMatrix * viewMatrix * vec4(transformed, 1.); }',
    fragmentShader: `precision highp float; varying vec3 vSeaW;\n${GLSL_WAVES}\nuniform vec3 uUwCol, uSunCol; uniform float uUwDen, uUnderA, uDetK;\n${GLSL_FRAG}
      void main(){ if (uSplit.x > .5 && gl_FragCoord.y / uSplit.w > uSplit.y + .012 * sin(gl_FragCoord.x / uSplit.z * 9. + uTime * 1.3) + .007 * sin(gl_FragCoord.x / uSplit.z * 23. - uTime * 2.1)) discard;
        vec3 V = normalize(vSeaW - cameraPosition); float d = length(vSeaW - cameraPosition);
        SeaS S = seaAt(vSeaW.xz, max(d * uPx / sqrt(max(abs(V.y), .02)), 1e-3), uDetK); float ct = dot(V, S.n), win = smoothstep(.62, .74, ct);
        float rip = pow(max(dot(reflect(V, -S.n), vec3(0., -1., 0.)), 0.), 2.) * .5 + vor((vSeaW.xz - uOrigin) * .25 + uTime * .05) * .25;
        vec3 c = mix(uUwCol * (1.2 + rip), vec3(.55, .85, .95) * uSunCol, win * .6);
        float fog = 1. - exp(-d * uUwDen * .3); c = mix(c, uUwCol * .8, fog);
        gl_FragColor = vec4(c, mix(mix(uUnderA, .2, win), 1., fog)); }` }));
  const under = new T.Mesh(geo, umat); under.frustumCulled = false; under.renderOrder = 5; under.name = 'seaUnder'; under.visible = false;

  const group = new T.Group(); group.name = 'sea'; group.add(top, under);

  // ── foam: two cascades of top-down textures ─
  const mkRT = n => { const rt = new T.WebGLRenderTarget(n, n, { type: T.HalfFloatType, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false }); return rt; };
  const FN = +(Q.get('foamN') || 1024), FF = +(Q.get('foamF') || 2048), rtN = mkRT(FN), rtF = mkRT(FF);
  U.tFoamN.value = rtN.texture; U.tFoamF.value = rtF.texture;
  const fScene = new T.Scene(), fCam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 200); fCam.up.set(0, 0, -1);
  const maxBlend = m => { m.blending = T.CustomBlending; m.blendEquation = T.MaxEquation; m.blendEquationAlpha = T.MaxEquation; m.blendSrc = m.blendDst = m.blendSrcAlpha = m.blendDstAlpha = T.OneFactor; m.transparent = true; m.depthTest = false; m.depthWrite = false; m.side = T.DoubleSide; return m; };
  const trails = new Map(), hulls = new Map();
  function trail({ id = 'wake', pts, width = 30, spread = .35, fade = 60, kind = 'wake', gain = 1, skew = 0, max = 1500, off = false } = {}) {
    if (off) { const tr = trails.get(id); if (tr) { fScene.remove(tr.mesh); trails.delete(id); } return; }
    let tr = trails.get(id);
    if (!tr) { const g = new T.BufferGeometry(), n = max * 2; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); for (const a of ['aV', 'aAge', 'aS']) g.setAttribute(a, new T.BufferAttribute(new Float32Array(n), 1));
      const ix = new Uint32Array((max - 1) * 6); for (let i = 0; i < max - 1; i++) ix.set([i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2], i * 6); g.setIndex(new T.BufferAttribute(ix, 1));
      const m = maxBlend(new T.ShaderMaterial({ vertexShader: VS_TRAIL, fragmentShader: FS_TRAIL, uniforms: { uFade: { value: fade }, uKind: { value: 0 }, uGain: { value: 1 }, uSkew: { value: 0 } } }));
      tr = { mesh: new T.Mesh(g, m), max }; tr.mesh.frustumCulled = false; fScene.add(tr.mesh); trails.set(id, tr); }
    Object.assign(tr, { pts, width, spread, fade, kind, gain }); tr.mesh.material.uniforms.uFade.value = fade; tr.mesh.material.uniforms.uKind.value = kind === 'torpedo' ? 1 : 0; tr.mesh.material.uniforms.uGain.value = gain; tr.mesh.material.uniforms.uSkew.value = skew;
    return tr; }
  function buildTrail(tr, t) {
    let p = typeof tr.pts === 'function' ? tr.pts(t) : tr.pts.map(q => [q[0], q[1], t - q[2]]); p = p.filter(q => q[2] >= 0).slice(0, tr.max);
    const g = tr.mesh.geometry, P3 = g.attributes.position.array, AV = g.attributes.aV.array, AA = g.attributes.aAge.array, AS = g.attributes.aS.array; let s = 0;
    for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      if (i) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      const w = (tr.width + tr.spread * p[i][2]) * .5;
      for (let e = 0; e < 2; e++) { const sg = e ? 1 : -1, k = i * 2 + e; P3[k * 3] = p[i][0] - tz * w * sg; P3[k * 3 + 1] = 0; P3[k * 3 + 2] = p[i][1] + tx * w * sg; AV[k] = sg; AA[k] = p[i][2]; AS[k] = s; } }
    for (const a of ['position', 'aV', 'aAge', 'aS']) g.attributes[a].needsUpdate = true; g.setDrawRange(0, Math.max(0, (p.length - 1) * 6)); return p; }
  function hull({ id = 'ship', pos, yaw = 0, len = 251, beam = 36, speed = 10, off = false } = {}) {
    if (off) { const h = hulls.get(id); if (h) { fScene.remove(h.mesh); hulls.delete(id); } return; }
    let h = hulls.get(id);
    if (!h) { const m = maxBlend(new T.ShaderMaterial({ uniforms: { uLen: { value: len }, uBeam: { value: beam }, uSpd: { value: speed } },
        vertexShader: 'varying vec2 vL; void main(){ vL = position.xz * vec2(1., 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FS_HULL }));
      h = { mesh: new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m) }; h.mesh.frustumCulled = false; fScene.add(h.mesh); hulls.set(id, h); }
    const u = h.mesh.material.uniforms; u.uLen.value = len; u.uBeam.value = beam; u.uSpd.value = speed;
    // rectangle from 2.1 lengths behind the middle to 0.7 ahead, width 2.2 lengths (arms of the bow wave)
    const x0 = -len * 2.1, x1 = len * .7, zw = len * 1.1; h.mesh.geometry.dispose(); h.mesh.geometry = new T.PlaneGeometry(x1 - x0, zw * 2).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0);
    h.mesh.position.set(pos[0] ?? pos.x, 0, pos[2] ?? pos.z ?? pos[1]); h.mesh.rotation.set(0, yaw, 0); h.mesh.updateMatrixWorld(); return h; }
  // note: in the hull shader vL = local (x, z), starboard = +z; FS_HULL takes |v|
  let fBox = { near: null, far: null }, box = [0, 0, 0, 0];
  function bounds(t) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const tr of trails.values()) { const p = buildTrail(tr, t); for (const q of p) { const w = (tr.width + tr.spread * q[2]) * .5; x0 = Math.min(x0, q[0] - w); x1 = Math.max(x1, q[0] + w); z0 = Math.min(z0, q[1] - w); z1 = Math.max(z1, q[1] + w); } }
    for (const h of hulls.values()) { const L2 = h.mesh.material.uniforms.uLen.value * 2.2, p = h.mesh.position; x0 = Math.min(x0, p.x - L2); x1 = Math.max(x1, p.x + L2); z0 = Math.min(z0, p.z - L2); z1 = Math.max(z1, p.z + L2); }
    return x0 > x1 ? null : [x0, x1, z0, z1]; }
  function renderCascade(rt, cx, cz, half, n) { const tx = half * 2 / n; cx = Math.round(cx / tx) * tx; cz = Math.round(cz / tx) * tx;   // snap to a texel (the foam does not shimmer)
    Object.assign(fCam, { left: -half, right: half, top: half, bottom: -half }); fCam.position.set(cx, 100, cz); fCam.lookAt(cx, 0, cz); fCam.updateProjectionMatrix(); fCam.updateMatrixWorld();
    const r = ctx.renderer, prev = r.getRenderTarget(); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(fScene, fCam); r.setRenderTarget(prev); return [cx, cz, half, 1]; }
  function renderFoam(t, cam) {
    const b = bounds(t), cp = cam.position;
    if (!b) { U.uFoamN.value.set(0, 0, 1e-3, 0); U.uFoamF.value.set(0, 0, 1e-3, 0); return; }
    let F = fBox.far, N = fBox.near;
    if (!F) { const cx = (b[0] + b[1]) / 2, cz = (b[2] + b[3]) / 2; F = [cx, cz, Math.min(2400, Math.max(80, Math.max(b[1] - b[0], b[3] - b[2]) / 2 + 20))]; }
    if (!N) { const dir = new T.Vector3(); cam.getWorldDirection(dir); let gx = cp.x + dir.x * 300, gz = cp.z + dir.z * 300; if (dir.y < -.02) { const s = Math.min(3000, cp.y / -dir.y); gx = cp.x + dir.x * s; gz = cp.z + dir.z * s; }
      gx = Math.min(b[1], Math.max(b[0], gx)); gz = Math.min(b[3], Math.max(b[2], gz)); const d = Math.hypot(gx - cp.x, cp.y, gz - cp.z); N = [gx, gz, Math.min(300, Math.max(30, d * .55))]; }
    U.uFoamF.value.set(...renderCascade(rtF, F[0], F[1], F[2], FF)); U.uFoamN.value.set(...renderCascade(rtN, N[0], N[1], N[2], FN)); }

  // ── light shafts under water: strips in 10 m cells around the camera (position from the cell hash, so they do not swim), turned to the camera around the refracted sun direction ─
  const NR = 40, rPos = new Float32Array(NR * 4 * 3), rUv = new Float32Array(NR * 4 * 3), rIx = new Uint16Array(NR * 6);
  for (let i = 0; i < NR; i++) rIx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
  const rGeo = new T.BufferGeometry(); rGeo.setAttribute('position', new T.BufferAttribute(rPos, 3)); rGeo.setAttribute('aR', new T.BufferAttribute(rUv, 3)); rGeo.setIndex(new T.BufferAttribute(rIx, 1));
  const rMat = new T.ShaderMaterial({ uniforms: U, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide,
    vertexShader: 'attribute vec3 aR; varying vec3 vR; varying float vY; void main(){ vR = aR; vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: 'precision highp float; varying vec3 vR; varying float vY; uniform vec3 uUwCol, uSunCol; uniform float uTime; void main(){ float u = abs(vR.x * 2. - 1.), e = pow(1. - u, 2.2), d = -vY;' +
      ' float k = e * exp(-d / 16.) * smoothstep(0., 2., d) * vR.z * (.75 + .25 * sin(uTime * 1.3 + vR.z * 40.)); gl_FragColor = vec4((uUwCol * 2.2 + vec3(.25, .4, .4)) * uSunCol * k * .7, 0.); }' });
  const rays = new T.Mesh(rGeo, rMat); rays.frustumCulled = false; rays.renderOrder = 6; rays.visible = false; group.add(rays);
  const hsh = (a, b, c) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
  function updRays(cam) { const ax = new T.Vector3(ctx.sunDir.x * .55, ctx.sunDir.y, ctx.sunDir.z * .55).normalize(), cp = cam.position, g0x = Math.floor(cp.x / 10), g0z = Math.floor(cp.z / 10); let n = 0;
    for (let a = -4; a <= 4 && n < NR; a++) for (let b = -4; b <= 4 && n < NR; b++) { const gx = g0x + a, gz = g0z + b, h = hsh(gx, gz, 1); if (h < .45) continue;
      const x = (gx + hsh(gx, gz, 2)) * 10, z = (gz + hsh(gx, gz, 3)) * 10, w = 1 + hsh(gx, gz, 4) * 4, len = 22 + hsh(gx, gz, 5) * 40, I = (h - .45) / .55;
      const top = new T.Vector3(x, 0, z), side = new T.Vector3().subVectors(top, cp).cross(ax).normalize().multiplyScalar(w / 2), bot = top.clone().addScaledVector(ax, -len);
      [[top, -1, 0], [top, 1, 0], [bot, -1, 1], [bot, 1, 1]].forEach(([p, sg, v], j) => { const q = (n * 4 + j) * 3; rPos[q] = p.x + side.x * sg; rPos[q + 1] = p.y + side.y * sg; rPos[q + 2] = p.z + side.z * sg; rUv[q] = sg < 0 ? 0 : 1; rUv[q + 1] = v; rUv[q + 2] = I; }); n++; }
    rGeo.attributes.position.needsUpdate = rGeo.attributes.aR.needsUpdate = true; rGeo.setDrawRange(0, n * 6); }

  // ── spray from the crests, bow spray, bubbles under water: camera-facing cards (position from a hash of world cells and time = pure function of t) ─
  const NS = 2400, sP = new Float32Array(NS * 4 * 3), sC = new Float32Array(NS * 4 * 4), sQ = new Float32Array(NS * 4 * 4), sI = new Uint32Array(NS * 6);
  for (let i = 0; i < NS; i++) sI.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
  const sGeo = new T.BufferGeometry(); sGeo.setAttribute('position', new T.BufferAttribute(sP, 3)); sGeo.setAttribute('aC', new T.BufferAttribute(sC, 4)); sGeo.setAttribute('aQ', new T.BufferAttribute(sQ, 4)); sGeo.setIndex(new T.BufferAttribute(sI, 1));
  const sMat = ctx.keepAlpha(new T.ShaderMaterial({ uniforms: U, depthWrite: false,
    vertexShader: 'attribute vec4 aC, aQ; varying vec4 vC, vQ; void main(){ vC = aC; vQ = aQ; vec4 mv = viewMatrix * vec4(position, 1.); mv.xy += aC.xy * vec2(aQ.x * aC.w, aQ.x); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `precision highp float; varying vec4 vC, vQ; uniform vec3 uSprayCol, uBubCol;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 uv = vC.xy; float r = length(uv);
        if (vC.z < .5) { float n = n2(uv * 2.6 + vQ.z * 17.) * .6 + n2(uv * 6.1 - vQ.z * 9.) * .4, a = smoothstep(1., .15, r + (n - .5) * .7) * vQ.y;
          if (a < .01) discard; gl_FragColor = vec4(uSprayCol * (.8 + .35 * uv.y + .2 * n), a); }
        else { float ring = smoothstep(.62, .9, r) * smoothstep(1., .9, r), hi = smoothstep(.35, .0, length(uv - vec2(-.35, .38))), a = max(ring * .9, hi) * vQ.y + smoothstep(1., 0., r) * .12 * vQ.y;
          if (a < .01) discard; gl_FragColor = vec4(uBubCol * (1. + hi * 1.5), a); } }` }));
  const spr = new T.Mesh(sGeo, sMat); spr.frustumCulled = false; spr.renderOrder = 7; group.add(spr);
  const bubs = new Map();
  function bubbles({ id = 'b', pos, radius = 1.5, rate = .5, height = 8, count = 90, off = false } = {}) { if (off) { bubs.delete(id); return; } bubs.set(id, { pos, radius, rate, height, count }); }
  function updSprites(cam, t, nearW) { const cp = cam.position; let n = 0;
    const put = (x, y, z, size, alpha, kind, stretch, seed) => { if (n >= NS || alpha < .01) return; for (let c = 0; c < 4; c++) { const k = n * 4 + c; sP[k * 3] = x; sP[k * 3 + 1] = y; sP[k * 3 + 2] = z;
      sC[k * 4] = c & 1 ? 1 : -1; sC[k * 4 + 1] = c & 2 ? 1 : -1; sC[k * 4 + 2] = kind; sC[k * 4 + 3] = stretch; sQ[k * 4] = size; sQ[k * 4 + 1] = alpha; sQ[k * 4 + 2] = seed; } n++; };
    const wa = P.wind - .5, wx = Math.cos(wa), wz = -Math.sin(wa), above = cp.y > -1;
    // spray torn off the crests: 7 m cells around a point 110 m ahead of the camera, only on high crests
    if (P.spray > .01 && above) { const dir = new T.Vector3(); cam.getWorldDirection(dir); const fx = cp.x + dir.x * 110, fz = cp.z + dir.z * 110, C7 = 7, g0x = Math.floor(fx / C7), g0z = Math.floor(fz / C7), thr = P.capT + .3;
      for (let a = -30; a <= 30; a++) for (let b = -30; b <= 30; b++) { const gx = g0x + a, gz = g0z + b, h0 = hsh(gx, gz, 11); if (h0 < .5) continue;
        const x = (gx + hsh(gx, gz, 12)) * C7, z = (gz + hsh(gx, gz, 13)) * C7; if (Math.hypot(x - cp.x, z - cp.z) > 330) continue;
        const h = heightAt(x, z, t), cr = h / (2 * hrms); if (cr < thr) continue; const am = Math.min(1, (cr - thr) / .45) * P.spray;
        for (let e = 0; e < 2; e++) { const ph = (t * .5 + hsh(gx, gz, 14) + e * .5) % 1, sn = Math.sin(Math.PI * ph);
          put(x + wx * ph * 9, h + .3 + sn * (1.2 + 2.6 * am), z + wz * ph * 9, (1. + 2.4 * ph) * (.8 + am), am * sn * .5, 0, 1.7, h0 * 7 + e); } } }
    // bow spray (hull): arcs of water from the bow to the sides, bursts follow the wave at the bow
    if (above) for (const hu of hulls.values()) { const u = hu.mesh.material.uniforms, L2 = u.uLen.value, bm = u.uBeam.value, S = P.spray * Math.min(1.5, u.uSpd.value / 10); if (S < .02) continue;
      const yw = hu.mesh.rotation.y, cx = hu.mesh.position.x, cz = hu.mesh.position.z, ca = Math.cos(yw), sa = Math.sin(yw), bx = cx + ca * L2 * .5, bz = cz - sa * L2 * .5;
      const burst = .45 + .8 * Math.min(1, Math.max(0, heightAt(bx, bz, t) / (P.Hs * .45)));
      for (let i = 0; i < 44; i++) { const sd = i % 2 ? 1 : -1, ph = (t * .55 + i * .618) % 1, sn = Math.sin(Math.PI * ph), lx = L2 * .5 - 3 - (i % 11) * 2.2, lz = sd * (bm * .25 + (bm * .3 + 5) * ph);
        put(cx + ca * lx + sa * lz, .5 + sn * (3 + 10 * S * burst) * (1 - (i % 11) / 14), cz - sa * lx + ca * lz, 2.5 + 9 * ph * S, Math.min(.85, S * burst * sn * .9), 0, 1.3, i * 1.7); } }
    // bubbles under water: scattered columns in 2.5 m cells + the sources of bubbles()
    if (nearW || cp.y < 0) { const C2 = 2.5, g0x = Math.floor(cp.x / C2), g0z = Math.floor(cp.z / C2);
      for (let a = -10; a <= 10; a++) for (let b = -10; b <= 10; b++) { const gx = g0x + a, gz = g0z + b, h0 = hsh(gx, gz, 21); if (h0 < .45) continue;
        const ph = (t * (.05 + .08 * h0) + hsh(gx, gz, 22)) % 1;
        put((gx + hsh(gx, gz, 23)) * C2 + Math.sin(t * 1.7 + h0 * 40) * .12, -14 + ph * 13.6, (gz + hsh(gx, gz, 24)) * C2 + Math.cos(t * 1.3 + h0 * 30) * .12, .03 + .07 * hsh(gx, gz, 25), .55 * Math.sin(Math.PI * ph), 1, 1, h0); }
      for (const bb of bubs.values()) for (let i = 0; i < bb.count; i++) { const h0 = hsh(i, 3, 31), ph = (t * bb.rate * (.6 + .8 * h0) + hsh(i, 4, 32)) % 1, an = hsh(i, 5, 33) * TAU, rr = Math.sqrt(hsh(i, 6, 34)) * bb.radius * (1 + ph);
        put(bb.pos[0] + Math.cos(an) * rr, bb.pos[1] + ph * bb.height, bb.pos[2] + Math.sin(an) * rr, .05 + .18 * hsh(i, 7, 35), (1 - ph) * .85, 1, 1, h0); } }
    for (const k of ['position', 'aC', 'aQ']) sGeo.attributes[k].needsUpdate = true; sGeo.setDrawRange(0, n * 6); }

  // ── reflection: planar reflection of things above the water (the sky is reflected from the PMREM, not through the plane, unless reflSky) ─
  const plane = { y: 0, hide: [top, under, rays], clearAlpha: 0 }; ctx.reflector.planes.unshift(plane);
  // ── every frame with the final camera: grid, phases, foam, under water ─
  ctx.preRender.push(() => { if (!group.parent) return; const cam = ctx.camera, t = tSet ?? ctx.U.time.value; tNow = t;
    const ox = org[0], oz = org[1]; U.uOrigin.value.set(ox, oz); U.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / ctx.H; U.uCenter.value.set(cam.position.x, cam.position.z); phases(t, ox, oz); U.uTime.value = t;
    U.uSunCol.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity / Math.PI);
    if (ctx.scene.environment && mat.envMap !== ctx.scene.environment) mat.envMap = ctx.scene.environment;
    const hc = heightAt(cam.position.x, cam.position.z, t), below = cam.position.y < hc, nearW = Math.abs(cam.position.y - hc) < P.Hs * .5 + .6;   // near the waterline both sides of the surface
    const spl = split > .5; top.visible = !below || nearW || spl; under.visible = below || nearW || spl;
    if (spl) { const d = new T.Vector3(); cam.getWorldDirection(d); const hp = new T.Vector3(cam.position.x + d.x * 1e4, 0, cam.position.z + d.z * 1e4).project(cam), zParam = ctx.post.size; U.uSplit.value.set(1, hp.y * .5 + .5, zParam[0], zParam[1]); } else U.uSplit.value.x = 0; rays.visible = under.visible; if (rays.visible) updRays(cam);
    plane.hide = [top, under, rays, spr, ...(P.reflSky > .5 ? [] : ctx.scene.children.filter(o => o.name === 'sky' || o.name === 'defaultSky'))];   // day: the sky is mirrored too (sharper clouds)
    U.uUwCol.value.copy(ctx.post.P.uwCol); U.uUwDen.value = ctx.post.P.uwDen || .05;
    U.uSprayCol.value.copy(ctx.post.P.fogCol).multiplyScalar(1.7).add(new T.Color().copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity / Math.PI * .15)).multiply(P.foam);   // spray: mostly sky light
    U.uBubCol.value.copy(U.uUwCol.value).multiplyScalar(2.2).addScalar(.18);
    updSprites(cam, t, nearW); renderFoam(t, cam); });

  const api = { group, U, P, top, under, spray: spr, heightAt, normalAt, trail, hull, bubbles, waves: { wg, wd, amps },
    set({ state: st, t, foamNear, foamFar, slick, split: sp, origin: og } = {}) { if (st !== undefined) params(st); if (og) { org[0] = og[0]; org[1] = og[1]; } if (sp !== undefined) split = +sp; if (slick !== undefined) U.uSlick.value.set(...(slick || [0, 0, 0, 0])); if (t !== undefined) tSet = t; if (foamNear !== undefined) fBox.near = foamNear; if (foamFar !== undefined) fBox.far = foamFar; },
    clear() { for (const id of [...trails.keys()]) trail({ id, off: true }); for (const id of [...hulls.keys()]) hull({ id, off: true }); bubs.clear(); U.uSlick.value.set(0, 0, 0, 0); } };
  params(state); group.userData.api = api;
  return api;
}
// ── helper paths ─────────────────────────────────────────────────────────────────────────────────────────────────────
// straight course: ship at (x, z) with heading yaw and speed v (m/s); the wake behind the stern (stern = distance of the stern from the ship's centre) up to age ageMax, step `step` s
export const linePts = ({ x, z, yaw = 0, v = 10, stern = 118, ageMax = 120, step = 1 }) => () => { const dx = Math.cos(yaw), dz = -Math.sin(yaw), out = [];
  for (let a = 0; a <= ageMax; a += step) out.push([x - dx * (stern + v * a), z - dz * (stern + v * a), a]); return out; };
// circle: centre (cx, cz), radius R, the ship now at angle aNow (atan2(z - cz, x - cx)), angular speed om (rad/s; + = the angle decreases with time), up to age ageMax
export const circlePts = ({ cx, cz, R = 220, aNow, om = .4, ageMax = 15, step = .05 }) => () => { const out = [];
  for (let a = 0; a <= ageMax + 1e-6; a += step) { const an = aNow + om * a; out.push([cx + R * Math.cos(an), cz + R * Math.sin(an), a]); } return out; };

// ── environment in one call ──────────────────────────────────────────────────────────────────────────────────────────
// state: a light state of world/states_sea.js ('sea_grey' or just 'grey') or a blend [a, b, u]. center = [x, z] of the shadow map, half = its half size (an aircraft 12–30, a ship 150),
// sunDist = distance of the sun from the centre (a ship: 600), near / far = camera range (the far plane must reach the horizon), sky = false when the caller builds the sky itself
// (world/showcase.js does), origin = wave origin (default = center), shallow = see build()
export async function world(ctx, state = 'sea_day', { center = [0, 0], half = 30, sunDist = 110, near = .1, far = 2e5, sea = true, sky = true, origin = center, shallow = null } = {}) {
  await import('../world/states_sea.js');
  const ls = s => String(s).startsWith('sea_') ? s : 'sea_' + s, pre = s => ctx.L.STATES[s]?.skyPreset || s.replace(/^sea_/, '');
  const st = (Array.isArray(state) ? state : [state, state, 0]).map((x, i) => i < 2 ? ls(x) : x), cur = st[2] < .5 ? st[0] : st[1];
  ctx.setRange(near, far);
  const out = { sky: null, state: st, sea: null };
  if (sky) { out.sky = await (await import('../world/sky_sea.js')).build(ctx, { state: pre(st[0]) });
    for (const s of new Set([st[1], st[0]])) { ctx.setState(s, false, true); out.sky.set(pre(s)); out.sky.bake(s); }
    out.sky.blend(pre(st[0]), pre(st[1]), st[2]); }
  ctx.setState(cur, false, true);
  if (sea) { out.sea = await build(ctx, { state: st, origin, shallow }); ctx.scene.add(out.sea.group); }
  ctx.setShadow({ cx: center[0], cz: center[1], half, dist: sunDist });
  return out;
}

// ── demo ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Views (see the header). Each view: light state, wave time, camera [x, y, z, tx, ty, tz, fov], ship pose, foam paths. The ship stands at the origin unless the view moves it.
export async function demo(ctx) {
  const box = ctx.Q.get('ship') === 'box', W = await world(ctx, 'sea_grey', { center: [0, 0], half: 150, sunDist: 600, near: .1, shallow: HARBOUR_SHALLOW, origin: [0, 0] });
  const sky = W.sky, sea = W.sea, ALL = ['sea_day', 'sea_storm', 'sea_dawn', 'sea_under'];
  for (const s of ALL) { ctx.setState(s, false, true); sky.set(ctx.L.STATES[s].skyPreset); sky.bake(s); }
  let ship;
  if (box) { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(251, 30, 36), new THREE.MeshStandardMaterial({ color: '#8c949c', roughness: .6 })); m.position.y = 6; m.castShadow = m.receiveShadow = true; g.add(m); ship = { group: g, set() {} }; }
  else ship = await (await import('../props/bismarck.js')).build(ctx);
  ctx.scene.add(ship.group);
  const CR = 220, CC = [0, -CR];                                                                                  // jammed-rudder circle: centre 220 m to the north of the course
  const wake = (x, z, yaw, o = {}) => { sea.trail({ id: 'wake', pts: linePts({ x, z, yaw, v: 10, ageMax: 150, step: 1 }), width: 30, spread: .25, fade: 140, ...o }); sea.hull({ id: 'ship', pos: [x, 0, z], yaw, len: 251, beam: 36, speed: 10 }); };
  const circle = (x, z, yaw, ageMax) => { sea.trail({ id: 'circle', pts: circlePts({ cx: CC[0], cz: CC[1], R: CR, aNow: Math.atan2(z - CC[1], x - CC[0]), om: .4, ageMax, step: .04 }), width: 70, spread: 1.5, fade: 26, skew: .8 });
    sea.set({ slick: [CC[0], CC[1], CR - 22, 1] }); sea.hull({ id: 'ship', pos: [x, 0, z], yaw, len: 251, beam: 36, speed: 8 }); };
  const torpedo = (c, t) => { const d = new THREE.Vector3(c[3] - c[0], 0, c[5] - c[2]).normalize(), a = [c[0] + d.x * 12, c[2] + d.z * 12], b = [-112, 4], n = 160, out = [];   // track from near the camera to the stern
    for (let i = 0; i <= n; i++) { const u = i / n; out.push([a[0] + (b[0] - a[0]) * u * .85, a[1] + (b[1] - a[1]) * u * .85, t - 18 + u * .85 * 18]); }
    sea.trail({ id: 'torp', pts: out.reverse(), width: 4, spread: .45, fade: 40, kind: 'torpedo' }); };
  const V = [
    { st: 'sea_day', t: 4.9, cam: [-0.182, 6.813, 29.25, 2.364, 2.2, -30.838, 54.76], pos: [83.667, -319.21], yaw: .876, near: .08 },
    { st: 'sea_grey', t: 26, cam: [-380, 30, 330, -30, 10, 0, 40], fx: () => wake(0, 0, 0) },
    { st: 'sea_storm', t: 60.94, cam: [-586, 8, 85, -116, 6, 4, 40.91], so: { wet: 1 }, fx: c => { wake(0, 0, 0); torpedo(c, 60.94); } },
    { st: 'sea_dawn', t: 67.62, cam: [520, 62, -160, -900, 45, -220, 47.89], pos: [6.04, -.083], yaw: .027, fx: () => circle(6.04, -.083, .027, 16.5) },
    { st: 'sea_under', t: 62.8, cam: [-117.585, .15, 39.359, -110.006, -1.5, -.001, 52.48], fx: () => { wake(0, 0, 0); sea.set({ split: 1 });
      sea.bubbles({ id: 'props', pos: [-104, -6.5, 0], radius: 2.5, rate: .6, height: 6, count: 260 }); sea.bubbles({ id: 'rud', pos: [-112, -7, 6], radius: 1.5, rate: .5, height: 7, count: 140 }); } },
    { st: 'sea_dawn', t: 65.31, cam: [-15.018, 1189.926, -90.007, -15, 0, -210, 54.76], pos: [-196.063, -120.203], yaw: -1.1, fx: () => circle(-196.063, -120.203, -1.1, 14.4) },
    { st: 'sea_storm', t: 43.96, cam: [-648, 24, 1550, -638.8, 13.5, 1500, 52.48], fx: () => wake(0, 0, 0) },
  ];
  let cur = -1;
  return { dur: V.length, views: V, sea, sky, ship,
    update(t) { const i = Math.min(V.length - 1, Math.max(0, Math.floor(t + 1e-6))), v = V[i];
      if (i !== cur) { cur = i; sea.clear(); sea.set({ split: 0 }); ctx.setState(v.st, false, true); sky.set(ctx.L.STATES[v.st].skyPreset); sea.set({ state: v.st });
        const p = v.pos || [0, 0]; ship.group.position.set(p[0], 0, p[1]); ship.group.rotation.set(0, v.yaw || 0, 0); ship.set({ wet: 0, ...(v.so || {}) });
        ctx.setRange(v.near || .3, 2e5); ctx.setShadow({ cx: p[0], cz: p[1], half: 150, dist: 600 }); v.fx?.(v.cam); }
      sea.set({ t: v.t }); ctx.setCam(v.cam.slice(0, 3), v.cam.slice(3, 6), v.cam[6]); } };
}
