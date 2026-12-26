// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/skies_sea.js: sky family "sea" of the sky library (world/skies.js): four sea skies and the view from under the water, smooth blends between them.
//   - gradient horizon -> middle -> zenith, sun glow, sun disc (day and dawn only)
//   - painted heaps in rows above the horizon (day and dawn)
//   - a flat cloud layer at height H (perspective converges to the horizon): grey overcast, dark storm layer; far out toward the horizon the layer ends and uncovers a LIGHT BAND
//     at the horizon; at dawn it breaks up and the holes show golden sky; a second, higher, lighter layer behind it gives layered skies
//   - in the storm thin slanted veils of rain in the distance (under the layer)
//   - below the horizon the sky continues to the true horizon (the sea is curved, the sea itself is not part of this sky), lower down the colour of the far sea;
//     under the water (preset under) a dark turquoise
// Presets (keys; each IS a light state registered here): day = sky_sea_day, grey = sky_sea_overcast, storm = sky_sea_storm, dawn = sky_sea_dawn, under = sky_sea_under.
// build(ctx, { preset = 'day' }) -> { dome, U, SKIES, presets, key, set(key), blend(a, b, u), bake(name, intensity), envTex(), horizon(), drift(v), update() }
// The dome follows the camera (also a mirror camera). Colours are LINEAR (HDR), the post tone-maps them. The sun is the live ctx.sunDir.
// Example: const sky = await build(ctx, { preset: 'storm' }); sky.bake('sky_sea_storm'); ctx.setState('sky_sea_storm', false, true);
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { envFromDome, storeEnv, addStates, fullPost, SH_SKY } from './sky_kit.js';

const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const c3 = (r, g, b) => new THREE.Color(r, g, b);
export const SKIES = {
  day: { zen: c3(.025, .14, .80), mid: c3(.09, .33, 1.08), hor: c3(.46, .74, 1.28), glow: c3(1.5, 1.4, 1.1), glowAmt: .3, disc: 30,
    lit: c3(1.95, 1.90, 1.80), sh: c3(.44, .54, .94), rim: c3(.6, .6, .55), base: c3(.62, .70, 1.0), baseAmt: 0, cover: .50, haze: .20, rows: 1,
    layer: .26, lLit: c3(1.9, 1.86, 1.78), lSh: c3(.50, .60, 1.0), lH: 1.6, lS: .55, lSoft: .16, e0: 9, e1: 30, lHaze: .5, rain: 0, rainCol: c3(.3, .34, .45),
    L2: 0, L2H: 3.2, L2S: .3, L2Lit: c3(2.2, 2.2, 2.2), L2Sh: c3(.8, .85, 1.0), seaFar: c3(.10, .32, .52), deep: c3(.02, .22, .26) },
  grey: { zen: c3(.30, .33, .40), mid: c3(.55, .59, .66), hor: c3(1.35, 1.38, 1.42), glow: c3(1.2, 1.15, 1.05), glowAmt: .18, disc: 0,
    lit: c3(1.5, 1.52, 1.56), sh: c3(.52, .56, .64), rim: c3(.3, .3, .3), base: c3(.5, .54, .6), baseAmt: 0, cover: .55, haze: .5, rows: 0,
    layer: .72, lLit: c3(.66, .70, .78), lSh: c3(.11, .13, .18), lH: 1.0, lS: .5, lSoft: .17, e0: 9, e1: 30, lHaze: .35, rain: 0, rainCol: c3(.42, .46, .52),
    L2: .92, L2H: 3.0, L2S: .3, L2Lit: c3(1.18, 1.21, 1.27), L2Sh: c3(.42, .46, .54), seaFar: c3(.16, .24, .32), deep: c3(.02, .2, .24) },
  storm: { zen: c3(.035, .05, .10), mid: c3(.11, .15, .26), hor: c3(.66, .68, .74), glow: c3(1.2, 1.0, .82), glowAmt: .3, disc: 0,
    lit: c3(.34, .38, .50), sh: c3(.045, .06, .11), rim: c3(.8, .7, .6), base: c3(.2, .22, .35), baseAmt: 0, cover: .5, haze: .25, rows: 0,
    layer: .8, lLit: c3(.30, .35, .50), lSh: c3(.04, .055, .11), lH: 1.1, lS: .65, lSoft: .22, e0: 16, e1: 40, lHaze: .45, rain: .6, rainCol: c3(.16, .19, .30),
    L2: .9, L2H: 3.0, L2S: .3, L2Lit: c3(.36, .40, .52), L2Sh: c3(.10, .12, .20), seaFar: c3(.05, .09, .18), deep: c3(.02, .16, .22) },
  dawn: { zen: c3(.10, .14, .30), mid: c3(.30, .34, .52), hor: c3(2.0, 1.45, .90), glow: c3(2.4, 1.5, .75), glowAmt: .65, disc: 34,
    lit: c3(.85, .72, .60), sh: c3(.14, .16, .28), rim: c3(2.6, 1.8, 1.0), base: c3(1.8, 1.0, .7), baseAmt: .6, cover: .48, haze: .3, rows: .9,
    layer: .58, lLit: c3(.44, .42, .46), lSh: c3(.07, .08, .15), lH: 1.4, lS: .6, lSoft: .2, e0: 10, e1: 32, lHaze: .5, rain: 0, rainCol: c3(.3, .3, .4),
    L2: .55, L2H: 3.4, L2S: .32, L2Lit: c3(1.15, .88, .68), L2Sh: c3(.20, .21, .33), seaFar: c3(.14, .22, .40), deep: c3(.02, .2, .26) },
};
SKIES.under = { ...SKIES.storm, deep: c3(.012, .17, .21) };
const KEYS = Object.keys(SKIES.day);

const FS = `precision highp float; varying vec3 vD;
uniform vec3 uSun, uZen, uMid, uHor, uGlow, uLit, uSh, uRim, uBase, uLLit, uLSh, uRainCol, uSeaFar, uDeep, uL2Lit, uL2Sh;
uniform float uTime, uEnv, uGlowAmt, uDisc, uCover, uHaze, uRows, uBaseAmt, uLayer, uLH, uLS, uLSoft, uE0, uE1, uLHaze, uRain, uDrift, uSeed, uUnder, uL2, uL2H, uL2S;
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn3(p); p = p * 2.02 + 3.1; a *= .5; } return s / .9375; }
float bil3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * abs(vn3(p) * 2. - 1.); p = p * 2.13 + 5.7; a *= .5; } return 1. - s / .9375; }
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm2(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s / .96875; }
vec4 row(float az, float el, float e0, float hg, float n, float r, float cs, float azS, float cover, float sdx){
  float v = (el - e0) / hg; if (v < -.1 || v > 2.4) return vec4(0.);
  float x = az / 6.2831853 * n, ci = floor(x), best = -1., sw = 0., st = 0., ang = 6.2831853 / n / hg;
  for (int k = -1; k <= 1; k++) { float c = ci + float(k), cm = mod(c, n), ac = (cm + .5) / n * 6.2831853;
    float big = fbm3(vec3(cos(ac), sin(ac), r * .37) * 1.25 + uSeed + r * 5.);
    float amt = smoothstep(1. - cover - .10, 1. - cover + .16, big); if (amt <= 0.) continue;
    for (int j = 0; j < 5; j++) { vec3 hs = vec3(cm * 1.31 + 2., float(j) * 3.7 + r * 9., uSeed);
      float px = c + .12 + .76 * h31(hs), rad = (.34 + .66 * h31(hs + 1.7)) * (.45 + .55 * amt) * (j == 0 ? 1.15 : .8);
      float py = rad * (.42 + .30 * h31(hs + 4.1));
      vec2 dl = vec2((x - px) * ang / 1.45, v - py);
      float dd = 1. - length(dl) / rad, w = exp(min(dd, 1.) * 9.);
      sw += w; st += w * clamp(.40 + .62 * dl.y / rad + .26 * sdx * dl.x / rad, 0., 1.);
      best = max(best, dd); } }
  float tone = sw > 0. ? st / sw : 0.;
  if (best < -.5) return vec4(0.);
  vec3 ring = vec3(cos(az), sin(az), 0.);
  float b = bil3(vec3(ring.xy * n * .85, el * n * 1.05 + r * 11.)), b2 = bil3(vec3(ring.xy * n * 2.3, el * n * 2.8 + r * 3.));
  float dens = best + (b - .58) * .34 + (b2 - .55) * .12;
  float a = smoothstep(0., .075, dens) * smoothstep(-.03, .03, v + (b2 - .5) * .05);
  if (a <= 0.) return vec4(0.);
  tone = clamp(tone + (b - .58) * .55 - smoothstep(.25, .9, dens) * .10, 0., 1.);
  vec3 col = mix(uSh, uLit, smoothstep(.30, .78, tone));
  col = mix(col, uBase, (1. - smoothstep(0., .5, v)) * azS * uBaseAmt);
  float edge = 1. - smoothstep(0., .2, dens);
  col += uRim * edge * pow(max(cs, 0.), 3.) * .8;
  return vec4(col, a);
}
float layS(vec2 p, float cover, float sc, float soft){ vec2 q = p * sc; q += vec2(fbm2(q * .7 + 3.), fbm2(q * .7 - 5.)) * 1.1;
  float n = fbm2(q); return smoothstep(1. - cover - soft, 1. - cover + soft, n); }
float lay(vec2 p, float cover){ return layS(p, cover, uLS, uLSoft); }
vec3 skyCol(vec3 d, float cs){ float y = max(d.y, 0.); vec3 c = mix(uHor, uMid, smoothstep(0., .24, y)); c = mix(c, uZen, smoothstep(.16, .85, y));
  float azS = max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)), 0.);
  c += uGlow * uGlowAmt * (pow(max(cs, 0.), 6.) * .55 + pow(max(cs, 0.), 60.) * 1.4 + pow(azS, 5.) * exp(-y * 7.) * .5); return c; }
void main(){ vec3 d = normalize(vD), sn = normalize(uSun); float cs = dot(d, sn);
  if (d.y < 0.) {
    vec3 c;
    if (uUnder > .5) c = uDeep * mix(.35, 1., exp(d.y * 2.2));
    else { vec3 h = skyCol(vec3(d.x, 0., d.z), cs); c = mix(h, uSeaFar, smoothstep(uEnv > .5 ? 0. : -.012, uEnv > .5 ? -.02 : -.06, d.y)); }
    gl_FragColor = vec4(c, 1.); return; }
  vec3 c = skyCol(d, cs), sky = c;
  float azS = max(dot(normalize(d.xz + 1e-5), normalize(sn.xz + 1e-5)), 0.), ek = (uEnv > .5 ? .6 : 1.);
  float az = atan(d.z, d.x) + uDrift * .012 + uTime * .0012, el = asin(clamp(d.y, 0., 1.)), aS = pow(azS, 3.);
  if (uRows > .01) { float sdx = clamp(sin(atan(sn.z, sn.x) - atan(d.z, d.x)) * 2.5, -1., 1.);
    vec4 r1 = row(az, el, .03, .10, 16., 1., cs, aS, uCover + .14, sdx); c = mix(c, mix(r1.rgb, sky, uHaze + .2), r1.a * ek * uRows);
    vec4 r2 = row(az + .7, el, .14, .20, 9., 2., cs, aS, uCover, sdx); c = mix(c, mix(r2.rgb, sky, uHaze * .45), r2.a * ek * uRows);
    vec4 r3 = row(az + 2.1, el, .44, .30, 6., 3., cs, aS, uCover - .08, sdx); c = mix(c, r3.rgb, r3.a * ek * uRows); }
  if (uL2 > .01) { float s2 = uL2H / max(d.y, .004); vec2 p2 = d.xz * s2 + vec2(uTime * .004 + uDrift * .03, uTime * .0015) + 40.;
    float c2 = uL2 * (1. - smoothstep(uE0 * 1.6, uE1 * 1.8, s2)), d2 = layS(p2, c2, uL2S, .28);
    if (d2 > .001) { float t2 = fbm2(p2 * uL2S * 2.7 + 5.), l2 = clamp(.5 + (d2 - layS(p2 + normalize(sn.xz + 1e-5) * .5, c2, uL2S, .28)) * 1.4, 0., 1.);
      vec3 lc2 = mix(uL2Sh, uL2Lit, smoothstep(.2, .9, l2 * .6 + t2 * .55)); lc2 = mix(lc2, sky, smoothstep(3., uE1 * 1.8, s2) * uLHaze);
      c = mix(c, lc2, d2 * ek * .9); sky = mix(sky, lc2, d2 * .6); } }
  if (uLayer > .01) { float s = uLH / max(d.y, .004); vec2 w = vec2(uTime * .006 + uDrift * .05, uTime * .002);
    vec2 p = d.xz * s + w; float fade = 1. - smoothstep(uE0, uE1, s), cover = uLayer * fade;
    float de = lay(p, cover);
    if (de > .001) { vec2 so = normalize(sn.xz + 1e-5) * .35; float dl = lay(p + so, cover);
      float lit = clamp(.55 + (de - dl) * 1.6 - (de - .5) * .25, 0., 1.);
      float tex = fbm2(p * uLS * 3.1 + 11.);
      vec3 lc = mix(uLSh, uLLit, smoothstep(.25, .85, lit * .7 + tex * .5));
      lc += uRim * (1. - smoothstep(0., .35, de)) * pow(max(cs, 0.), 2.) * .6;
      lc = mix(lc, uBase, uBaseAmt * aS * (1. - smoothstep(0., .5, d.y)) * .6);
      lc = mix(lc, sky, smoothstep(2., uE1, s) * uLHaze);
      c = mix(c, lc, de * ek); } }
  if (uRain > .01 && d.y < .16) { float curt = smoothstep(.45, .75, vn2(vec2(az * 7. + uSeed, 1.3))) * smoothstep(.16, .02, d.y);
    float ln = vn2(vec2(az * 260. + d.y * 900., 3.)) * .5 + vn2(vec2(az * 90. + d.y * 300., 7.)) * .5;
    c = mix(c, uRainCol, curt * (.22 + .2 * ln) * uRain); }
  if (uEnv < .5) c += vec3(60., 46., 26.) * smoothstep(1. - .00004 * uDisc, 1. - .00002 * uDisc, cs) * step(.5, uDisc);
  gl_FragColor = vec4(c, 1.); }`;

// light states of the sea family (complete post blocks)
const POST_DAY = { aoRad: .9, aoStr: .95, bloom: .34, rays: 0, fogInt: 1, uwDen: 0, caust: 0, fogH: .004, fogY: 0, fogMax: .30, sat: 1.34, contrast: .86, sharp: .5, expo: 1.0, split: .7, vig: .18, cs: 0 };
addStates({
  sky_sea_day: { sun: D(0.900, 0.407, -0.159), col: [1.0, 0.90, 0.74], I: 9.4, env: 0.34, fog: ['#b7d3ee', 0.0005, '#ffe8c6'], night: 0, lamps: 0, sky: ['#2f72c8', '#c6e3f6', '#2aa9b4'], clouds: 0.45,
    post: fullPost({ ...POST_DAY, bloom: .28, rays: .22, vig: .28, contrast: 1.3, sat: 1.36, fogMax: .22, split: .8, shTint: [.93, .96, 1.08], hiTint: [1.08, 1.0, .90] }), shadow: SH_SKY, label: 'harbour morning: sun 24 deg, saturated blue, big white heaps at the horizon' },
  sky_sea_overcast: { sun: D(-0.45, 0.55, -0.70), col: [1.0, 0.97, 0.92], I: 6.0, env: 0.8, fog: ['#c3ccd6', 0.0005], night: 0, lamps: 0, sky: ['#76879a', '#dadfe3', '#3d6680'], clouds: 0.95,
    post: fullPost({ ...POST_DAY, bloom: .26, fogH: .0015, fogMax: .72, sat: 1.15, contrast: 1.2, expo: 1.04, shTint: [.94, .97, 1.05], hiTint: [1, 1, 1] }), shadow: SH_SKY, label: 'overcast ocean: even grey light, bright horizon band' },
  sky_sea_storm: { sun: D(-0.62, 0.30, 0.72), col: [1.0, 0.86, 0.70], I: 7.0, env: 0.62, fog: ['#4a5a78', 0.00045, '#9aa6bd'], night: 0, lamps: 1, sky: ['#1a2450', '#aab6d0', '#163068'], clouds: 0.85,
    post: fullPost({ ...POST_DAY, bloom: .32, fogH: .0015, fogMax: .36, sat: 1.12, contrast: 1.2, expo: 1.12, split: .9, shTint: [.90, .96, 1.12], hiTint: [1.06, 1.0, .92] }), shadow: SH_SKY, label: 'storm evening: dark steel-blue layer, pale horizon band, rain veils' },
  sky_sea_dawn: { sun: D(0.82, 0.21, 0.40), col: [1.0, 0.85, 0.66], I: 6.8, env: 0.60, fog: ['#7d8ca8', 0.0004, '#f2c48c'], night: 0, lamps: 0, sky: ['#35497c', '#f3cc8e', '#1d4b82'], clouds: 0.5,
    post: fullPost({ ...POST_DAY, bloom: .40, fogH: .0015, fogMax: .30, sat: 1.18, contrast: 1.15, expo: 1.06, split: .9, shTint: [.92, .95, 1.10], hiTint: [1.07, 1.0, .91] }), shadow: SH_SKY, label: 'dawn after the storm: low gold sun, gold band at the horizon, breaking layer' },
  sky_sea_under: { sun: D(0.10, 0.95, 0.20), col: [0.62, 0.92, 1.0], I: 3.6, env: 0.9, fog: ['#5a7894', 0.0006], night: 0, lamps: 0, sky: ['#1c8d98', '#1c8d98', '#1c8d98'], clouds: 0,
    post: fullPost({ ...POST_DAY, bloom: .4, fogMax: .5, sat: 1.2, contrast: .8, uwDen: .026, uwCol: [.03, .32, .36], caust: 1.6 }), shadow: SH_SKY, label: 'under the water: light through the surface, dark turquoise' },
});
export const PRESETS = { day: { state: 'sky_sea_day' }, grey: { state: 'sky_sea_overcast' }, storm: { state: 'sky_sea_storm' }, dawn: { state: 'sky_sea_dawn' }, under: { state: 'sky_sea_under' } };

export async function build(ctx, { preset = 'day' } = {}) {
  const state = SKIES[preset] ? preset : 'day', S0 = SKIES[state];
  const U = { uSun: { value: ctx.sunDir }, uTime: ctx.U.time, uEnv: { value: 0 }, uDrift: { value: 0 }, uSeed: { value: +(ctx.Q.get('skySeed') || 5.9) }, uUnder: { value: state === 'under' ? 1 : 0 } };
  const un = k => 'u' + k[0].toUpperCase() + k.slice(1);
  for (const k of KEYS) U[un(k)] = { value: S0[k] instanceof THREE.Color ? S0[k].clone() : S0[k] };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: FS }));
  dome.scale.setScalar(3000); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'skySea';
  dome.onBeforeRender = (r, s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); };
  ctx.scene.add(dome); ctx.defaultDome.visible = false;
  const apply = (A, B = A, k = 0) => { for (const key of KEYS) { const u = U[un(key)], a = A[key], b = B[key] ?? a; if (a instanceof THREE.Color) u.value.copy(a).lerp(b, k); else u.value = a + (b - a) * k; } };
  let key = state;
  const api = { dome, U, SKIES, presets: PRESETS, get key() { return key; },
    set(name) { const S = SKIES[name]; if (!S) return; apply(S); U.uUnder.value = name === 'under' ? 1 : 0; key = name; },
    blend(a, b, u) { const A = SKIES[a], B = SKIES[b]; if (!A || !B) return; const k = Math.min(1, Math.max(0, u)); apply(A, B, k * k * (3 - 2 * k)); key = k < .5 ? a : b; U.uUnder.value = key === 'under' ? 1 : 0; },
    envTex() { U.uEnv.value = 1; const t = envFromDome(ctx, dome); U.uEnv.value = 0; return t; },
    bake(name, intensity) { const t = storeEnv(ctx, name, api.envTex()); ctx.scene.environment = t; if (intensity != null) ctx.scene.environmentIntensity = intensity; return t; },
    horizon: () => U.uHor.value, drift(v) { U.uDrift.value = v; }, update() {} };
  return api;
}
