// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky_desert.js: sky family "desert" of the sky library (world/skies.js): the sky and the distance of a desert.
//   dome     gradient zenith -> band -> horizon per preset, low sun with a hot glow, a warm band on the horizon below the sun (stays after sunset), a cooler horizon
//            opposite the sun (belt of Venus), the moon with maria, stars above the haze (slowly turning), torn clouds lit from below with glowing edges near the sun.
//   backdrop (option backdrop: true) 4 rings of mesas (250 m - 2 km: walls with talus and a cliff, flat tops, some buttes and stepped tops) with haze bands
//            between the rings, and a far desert plain to the horizon (sand, sparse scrub, light dry stream beds). Drawn at sky depth (the post does not fog or
//            shade it): haze, paleness and the blue shift of the rings come from the preset's uniforms.
// Presets (each with its own light state, registered here): dusk, night, predawn, dawn, day. The dome reads the state's sky colours, fog, sun colour and strength,
// cloud cover and sky light, so a changed state changes the sky as well.
// build(ctx, { preset = 'dusk', backdrop = false, center = [0, 0], pal = {} }) ->
//   { dome, backdrop, U, P, presets, key, set(key), blend(a, b, u), bake(name, intensity), envTex(), setCenter(x, z), update() }
//   blend(a, b, u): every uniform of the dome and the backdrop = mix of presets a -> b (u 0-1); nothing is rebuilt (dusk -> night -> dawn time-lapse in one shot;
//                   move the light with the states as well). P.cloudSpeed.value, P.starSpeed.value: speed factors of the clouds and of the turning stars (pure functions of ctx.U.time).
//   pal = colours of the backdrop: { sand, sandDark, mesa, mesaFar, scrub } (sRGB hex).
// Example: const sky = await build(ctx, { preset: 'dusk', backdrop: true }); sky.bake('sky_desert_dusk'); ctx.setState('sky_desert_dusk', false, true);
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { envFromDome, storeEnv, addStates, fullPost, SH_SKY } from './sky_kit.js';

// sRGB hex -> linear (exact colour)
const lin = h => new THREE.Color(h);
// fog colour exactly as stage.setState computes it (post.P.fogCol), so the distance continues the fog of the post
const fogLin = h => new THREE.Color().set(h).convertSRGBToLinear();
const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

// light states of the desert story (older engine: no post block; the sun rays per state go into the post block)
addStates({
  sky_desert_dusk: { sun: D(-0.36, 0.13, 0.92), col: [1.0, 0.56, 0.30], I: 4.2, env: 0.6, fog: ['#d6c7da', 0.0050], night: 0.6, lamps: 1.0, sky: ['#2c2f7a', '#f29a6a', '#4a3a4e'], clouds: 0.45,
    post: fullPost({ rays: .55 }), shadow: SH_SKY, tint: [.97, .93, .96], label: 'desert dusk: sun low in the south-west, backlight, long shadows toward the camera, orange horizon, violet zenith' },
  sky_desert_night: { sun: D(0.25, 0.55, 0.80), col: [0.44, 0.58, 1.0], I: 2.4, env: 0.95, fog: ['#6b80a1', 0.0040], night: 1.0, lamps: 1.0, sky: ['#070c2c', '#2c4288', '#11121e'], clouds: 0.2,
    post: fullPost({ rays: .12 }), shadow: SH_SKY, tint: [.72, .76, .95], label: 'desert night: moon in the south, blue, stars, warm lantern' },
  sky_desert_predawn: { sun: D(0.62, -0.03, 0.78), col: [1.0, 0.75, 0.55], I: 0.0, env: 1.1, fog: ['#cbbfd6', 0.0040], night: 0.5, lamps: 0.7, sky: ['#27418a', '#f0b9a0', '#4c4656'], clouds: 0.4,
    post: fullPost(), shadow: SH_SKY, tint: [.9, .9, .97], label: 'before dawn: the south-east horizon turns pale, no direct sun' },
  sky_desert_dawn: { sun: D(0.62, 0.17, 0.77), col: [1.0, 0.80, 0.52], I: 4.8, env: 0.62, fog: ['#f0d6c2', 0.0025], night: 0.05, lamps: 0.1, sky: ['#4f7fd0', '#ffd7a6', '#7a6a5c'], clouds: 0.4,
    post: fullPost({ rays: .6 }), shadow: SH_SKY, tint: [1, 1, 1], label: 'desert dawn: sun low in the south-east, gold light from the left, long shadows' },
  sky_desert_day: { sun: D(0.74, 0.40, -0.30), col: [1.0, 0.92, 0.78], I: 4.6, env: 1.3, fog: ['#b7c8de', 0.0018], night: 0, lamps: 0, sky: ['#2f66c8', '#a7c8ee', '#9b8566'], clouds: 0.4,
    post: fullPost(), shadow: SH_SKY, tint: [1, 1, 1], label: 'desert day' },
});
export const PRESETS = { dusk: { state: 'sky_desert_dusk' }, night: { state: 'sky_desert_night' }, predawn: { state: 'sky_desert_predawn' }, dawn: { state: 'sky_desert_dawn' }, day: { state: 'sky_desert_day' } };
export const DESERT_PAL = { sand: '#d2b98f', sandDark: '#b89b72', mesa: '#b89c7c', mesaFar: '#a48c86', scrub: '#6f7458' };

// sky-only additions to the light state: band between horizon and zenith, glow colour, lit side and body of the clouds, blue tint of the distance, stars, moon, sun disc.
// solar = direction TO THE SUN (below the horizon at night, where the state's "sun" is the moon), moonDir = direction to the moon
const X = {
  dusk:    { mid: '#a8749c', glow: '#ff8236', glowAmt: 1.0, cloudLit: '#ff8656', cloudBody: '#5b4a82', far: '#9484c4', stars: .14, moon: 0, moonDir: D(.80, .08, .59), disc: 1 },
  night:   { mid: '#141d54', glow: '#3a4c9c', glowAmt: 0, cloudLit: '#6a7fb6', cloudBody: '#131a3c', far: '#27397c', stars: 1, moon: 1, solar: D(-.62, -.24, .75), disc: 0 },
  predawn: { mid: '#8f86bd', glow: '#ff9a74', glowAmt: .55, cloudLit: '#f0a094', cloudBody: '#4f5589', far: '#7c80b6', stars: .4, moon: .5, moonDir: D(-.55, .2, .81), disc: 0 },
  dawn:    { mid: '#eec4bd', glow: '#ffb050', glowAmt: 1.0, cloudLit: '#ffb086', cloudBody: '#8d86b6', far: '#9aa3d4', stars: 0, moon: 0, moonDir: D(-.78, .05, .62), disc: 1 },
  day:     { mid: '#7fa9e6', glow: '#fff1d6', glowAmt: .35, cloudLit: '#ffffff', cloudBody: '#aab6d2', far: '#9fb9e2', stars: 0, moon: 0, moonDir: D(-.5, .3, .8), disc: 1 },
};
const COLS = ['zen', 'hor', 'gnd', 'mid', 'glow', 'cloudLit', 'cloudBody', 'far', 'fog', 'key', 'sunCol'], DIRS = ['keyDir', 'solar', 'moonDir'], NUMS = ['glowAmt', 'disc', 'stars', 'moon', 'cover', 'env', 'fogDen'];

const NOISE = /* glsl */`
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.1; a *= .5; } return s / .9375; }
`;

// ── dome ──
const SKY_VS = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }';
const SKY_FS = /* glsl */`precision highp float; varying vec3 vD;
uniform vec3 zen, hor, mid, gnd, glow, cloudLit, cloudBody, fog, sunCol, keyDir, solar, moonDir;
uniform float glowAmt, disc, stars, moon, cover, time, cloudSpeed, starSpeed, envMode;
${NOISE}
float cden(vec2 p){ vec2 w = vec2(fb(p * .5 + 3.1), fb(p * .5 + 11.7)) - .5; p += w * 1.25; return fb(p) + (fb(p * 2.9 + 7.3) - .5) * .24; }
vec3 rotAx(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
// stars: a grid on the faces of a cube, at most one per cell; the distance is measured as an angle, so a star has the same size everywhere
vec3 starField(vec3 d){
  vec3 a = abs(d), p; float face;
  if (a.x >= a.y && a.x >= a.z) { p = vec3(d.y, d.z, a.x); face = d.x > 0. ? 1. : 2.; }
  else if (a.y >= a.z) { p = vec3(d.x, d.z, a.y); face = d.y > 0. ? 3. : 4.; }
  else { p = vec3(d.x, d.y, a.z); face = d.z > 0. ? 5. : 6.; }
  vec2 uv = p.xy / p.z * 26., c = floor(uv), cs = c + face * 37.; float h = h2(cs);
  if (h > .24) return vec3(0.);
  vec2 sp = c + .22 + .56 * vec2(h2(cs + 3.7), h2(cs + 9.1));
  float b = pow(h / .24, 4.), r = mix(.00075, .0017, b), dist = length(normalize(vec3(uv, 26.)) - normalize(vec3(sp, 26.)));
  float tw = 1. + .22 * sin(time * 2.3 + h * 400.);
  return mix(vec3(.72, .84, 1.), vec3(1., .9, .76), h2(cs + 5.3)) * mix(.3, 1.9, b) * smoothstep(r, r * .3, dist) * tw;
}
void main(){
  vec3 d = normalize(vD); float up = max(d.y, 0.);
  vec2 dxz = normalize(d.xz + vec2(1e-5)), sxz = normalize(solar.xz + vec2(1e-5));
  float side = pow(clamp(dot(dxz, sxz) * .5 + .5, 0., 1.), 1.2);                               // 1 = toward the sun, 0 = opposite
  vec3 horA = mix(mix(mid, fog, .45), hor, .3 + .7 * side);                                     // the horizon opposite the sun is cooler (belt of Venus)
  vec3 c = mix(horA, mid, smoothstep(0., .16, up)); c = mix(c, zen, smoothstep(.08, .48, up));
  vec3 hazeC = mix(fog, horA, .5);
  float mu = dot(d, solar), ms = max(mu, 0.), below = smoothstep(-.42, -.02, solar.y);
  float g1 = pow(ms, 1200.) * 5., g2 = pow(ms, 90.) * 1.9, g3 = pow(ms, 9.) * .7;
  float band = exp(-abs(d.y) * 9.) * pow(max(dot(dxz, sxz), 0.), 3.) * 1.1 * below;           // warm band on the horizon below the sun (stays after sunset)
  c += (mix(glow, sunCol, .55) * g1 + glow * (g2 + g3 + band)) * glowAmt * (1. - envMode * .45);
  c = mix(c, hazeC + glow * band * glowAmt * .5, exp(-up * 22.) * .55);
  float m = 0.;
  if (d.y > 0.) {
    vec2 p = d.xz / (d.y + .14), a = vec2(p.x * .5, p.y * 1.2) * 1.9 + vec2(time * cloudSpeed * .006, time * cloudSpeed * .002);
    float n = cden(a), th = .72 - .34 * cover; m = smoothstep(th, th + .12, n) * smoothstep(.01, .07, d.y);
    vec2 kx = normalize(keyDir.xz + vec2(1e-5)); float e = n - cden(a + vec2(kx.x * .5, kx.y * 1.2) * .2);
    float thin = 1. - smoothstep(th + .04, th + .34, n), ks = pow(clamp(dot(dxz, kx) * .5 + .5, 0., 1.), 1.3);
    float lit = clamp(smoothstep(-.03, .10, e) * .7 + thin * .5, 0., 1.) * (.35 + .65 * ks);
    vec3 cl = mix(cloudBody, cloudLit, lit);
    cl += mix(glow, sunCol, .4) * glowAmt * pow(ms, 10.) * thin * 1.3;                          // glowing edge near the sun
    cl = mix(cl, hazeC, exp(-d.y * 13.) * .6);
    m *= 1. - envMode * .4; c = mix(c, cl, m);
  } else c = mix(hazeC, gnd, smoothstep(0., -.2, d.y));
  if (envMode < .5) {
    float sa = acos(clamp(mu, -1., 1.));
    c += sunCol * vec3(1., .86, .62) * 14. * smoothstep(.017, .015, sa) * disc * (1. - m * .85) * smoothstep(-.012, .02, d.y);
    if (stars > .001 && d.y > .03) c += starField(rotAx(d, vec3(0., .53, -.848), time * starSpeed * .01)) * stars * smoothstep(.05, .30, d.y) * (1. - m);
    float mm = dot(d, moonDir), md = acos(clamp(mm, -1., 1.));
    if (moon > .001 && md < .3) {
      vec3 mb = normalize(cross(moonDir, vec3(0., 1., 0.))), mv = cross(mb, moonDir); vec2 mp = vec2(dot(d, mb), dot(d, mv)) / .021;
      float mar = smoothstep(.42, .66, fb(mp * 1.5 + 4.2));
      vec3 mc = mix(vec3(1., .98, .9), vec3(.70, .76, .9), mar * .6) * (.78 + .22 * sqrt(max(1. - dot(mp, mp), 0.)));
      c += vec3(.45, .58, 1.) * moon * (pow(max(mm, 0.), 2500.) * .55 + pow(max(mm, 0.), 120.) * .10) * (1. - m * .6);
      c = mix(c, mc * 2.3, smoothstep(.021, .0195, md) * moon * (1. - m * .8) * smoothstep(-.01, .03, d.y));
    }
  }
  gl_FragColor = vec4(c, 1.);
}`;


// ── distance (backdrop): mesas (walls with talus and a cliff, flat tops), the plain, haze bands. All at sky depth; renderOrder sets the order (farthest first) ──
const FAR_VS = 'attribute vec3 aInfo; varying vec3 vW, vInfo; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vInfo = aInfo; vec4 p = projectionMatrix * viewMatrix * w; gl_Position = p.xyww; }';
const FAR_COMMON = /* glsl */`precision highp float; varying vec3 vW, vInfo;
uniform vec3 key, keyDir, solar, zen, hor, fog, far, glow; uniform float env, glowAmt, fogDen;
${NOISE}
vec3 hazeCol(vec3 V, float blue){ vec3 fc = mix(fog, far, blue); return mix(fc, glow * 1.15, pow(max(dot(V, solar), 0.), 5.) * .22 * glowAmt) * (1. + .25 * pow(max(dot(V, keyDir), 0.), 5.)); }
`;
const MESA_FS = FAR_COMMON + /* glsl */`uniform vec3 rockA, rockB, talusC; uniform float fogAmt, desat, blue, mistH, detail;
void main(){
  vec3 V = normalize(vW - cameraPosition), N = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N, V) > 0.) N = -N;
  float h = vInfo.x, cliff = vInfo.y, seed = vInfo.z, ang = atan(vW.x, vW.z);
  float st = n2(vec2(seed * 7.3, vW.y * (.16 / max(mistH, 1.) * 14.)));                         // horizontal strata (the same around the whole mesa)
  vec3 alb = mix(rockA, rockB, smoothstep(.3, .7, st)) * (.84 + .32 * n2(vec2(ang * 300. + seed, vW.y * .015)));   // vertical grooves
  vec3 tal = talusC * (.82 + .36 * n2(vW.xz * .06 + seed)); tal = mix(tal, tal * vec3(.62, .72, .55), step(.6, n2(vW.xz * .45 + seed)) * .5 * detail);
  alb = mix(tal, alb, cliff);
  float ndl = max(dot(N, keyDir), 0.), back = pow(max(dot(V, keyDir), 0.), 3.);
  vec3 c = alb * (key * .318 * ndl + (hor * .22 + zen * .78) * env * (.75 + .25 * N.y));
  c += key * .09 * back * smoothstep(.88, 1., h) * cliff;                                        // the top edge catches the backlight
  c = mix(c, vec3(dot(c, vec3(.2126, .7152, .0722))), desat);
  float f = fogAmt + (1. - fogAmt) * exp(-max(vW.y, 0.) / mistH) * .55;                           // haze at the foot = band between the layers
  gl_FragColor = vec4(mix(c, hazeCol(V, blue), clamp(f, 0., 1.)), 1.);
}`;
const FLOOR_FS = FAR_COMMON + /* glsl */`uniform vec3 sandA, sandB, scrubC;
void main(){
  vec3 V = vW - cameraPosition; float dist = length(V); V /= dist;
  float big = fb(vW.xz * .0035 + 5.), med = fb(vW.xz * .021 + 9.), fade = 1. - smoothstep(60., 220., dist);
  vec3 alb = mix(sandA, sandB, smoothstep(.35, .7, big)) * (.86 + .28 * med);
  alb = mix(alb, scrubC, smoothstep(.62, .72, n2(vW.xz * .17 + 3.)) * (.4 + .6 * n2(vW.xz * 1.1)) * .6 * fade);   // sparse scrub
  alb = mix(alb, sandA * 1.12, smoothstep(.47, .5, big) * smoothstep(.53, .5, big) * .5);         // light dry stream beds
  vec3 c = alb * (key * .318 * max(keyDir.y, 0.) + (zen * .6 + hor * .4) * env);
  float f = max(1. - exp(-dist * fogDen), smoothstep(700., 2400., dist));
  gl_FragColor = vec4(mix(c, hazeCol(V, smoothstep(300., 1500., dist) * .5), clamp(f, 0., 1.)), 1.);
}`;
const HAZE_FS = FAR_COMMON + /* glsl */`uniform float amt;
void main(){ vec3 V = normalize(vW - cameraPosition); float a = amt * pow(clamp(1. - vInfo.x, 0., 1.), 2.2) * (.7 + .3 * n2(vec2(atan(vW.x, vW.z) * 9. + vInfo.z, 1.))); gl_FragColor = vec4(hazeCol(V, vInfo.y), a); }`;


// one ring of mesas -> geometry; quads sorted from the farthest (painter's algorithm for views from around the centre)
function mesaLayer(R, C) {
  const quads = [], pos = [], info = [];
  const ring = (cx, cz, yaw, a, b, ph, y, off, hf, kind, seed, m) => { const i0 = pos.length / 3;
    for (let j = 0; j < m; j++) { const f = j / m * 6.2832, c = Math.cos(f), s = Math.sin(f), r = 1 / Math.pow(Math.pow(Math.abs(c) / a, 3.2) + Math.pow(Math.abs(s) / b, 3.2), 1 / 3.2);
      const w = 1 + .07 * Math.sin(2 * f + ph[0]) + .05 * Math.sin(3 * f + ph[1]) + .04 * Math.sin(5 * f + ph[2]) + .03 * Math.sin(9 * f + ph[3]) + .025 * Math.sin(17 * f + ph[4]), rr = r * w + off, u = c * rr, v = s * rr;
      pos.push(cx + u * Math.cos(yaw) - v * Math.sin(yaw), y, cz + u * Math.sin(yaw) + v * Math.cos(yaw)); info.push(hf, kind, seed); }
    return i0; };
  const band = (i0, i1, m) => { for (let j = 0; j < m; j++) { const a = i0 + j, b = i0 + (j + 1) % m, c = i1 + j, d = i1 + (j + 1) % m, x = (pos[a * 3] + pos[b * 3]) / 2, z = (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2; quads.push([Math.hypot(x, z), a, b, c, d]); } };
  for (let i = 0; i < C.n; i++) {
    const th = (i + .5 + (R() - .5) * .7) / C.n * 6.2832 + C.rot, south = .5 + .5 * Math.cos(th), skip = R() < C.gap, butte = R() < C.butte, tier = R() < C.tier;
    const rad = C.r0 + (C.r1 - C.r0) * R(), cx = Math.sin(th) * rad, cz = Math.cos(th) * rad, yaw = Math.atan2(cz, cx) + Math.PI / 2 + (R() - .5) * .7;
    let H = (C.h0 + (C.h1 - C.h0) * R()) * (.72 + .36 * south), a = C.a0 + (C.a1 - C.a0) * R() * R(), b = C.b0 + (C.b1 - C.b0) * R();
    const ph = [R() * 6.28, R() * 6.28, R() * 6.28, R() * 6.28, R() * 6.28], seed = R() * 9, kT = .36 + .2 * R(), kRun = 1.3 + .7 * R(), y0 = -3;
    if (skip) continue;
    if (butte) { a = b = C.a0 * (.22 + .2 * R()); H *= 1.15; }
    const m = butte ? 14 : 30, ht = H * kT, cl = H - ht, run = ht * kRun, ym = ht + cl * (.45 + .2 * R()), lw = C.ledge ? cl * (.08 + .1 * R()) : 0;
    if (tier && !butte) { const a2 = a * (.3 + .3 * R()), b2 = b * (.45 + .25 * R()), H2 = H * (.18 + .16 * R()), ox = (R() - .5) * a * .6, tx = cx + ox * Math.cos(yaw), tz = cz + ox * Math.sin(yaw), ph2 = ph.map(p => p + 2);
      const t0 = ring(tx, tz, yaw, a2, b2, ph2, H - 1, H2 * .12, 1, 1, seed + 3, 18), t1 = ring(tx, tz, yaw, a2, b2, ph2, H + H2, 0, 1, 1, seed + 3, 18); band(t0, t1, 18); }
    const r0 = ring(cx, cz, yaw, a, b, ph, y0, run + cl * .1 + lw, 0, 0, seed, m), r1 = ring(cx, cz, yaw, a, b, ph, ht * .45, run * .4 + cl * .1 + lw, ht * .45 / H, 0, seed, m), r2 = ring(cx, cz, yaw, a, b, ph, ht, cl * .1 + lw, ht / H, 0, seed, m);
    const r3 = ring(cx, cz, yaw, a, b, ph, ht, cl * .1 + lw, ht / H, 1, seed, m), r4 = ring(cx, cz, yaw, a, b, ph, ym, cl * .05 + lw, ym / H, 1, seed, m), r5 = ring(cx, cz, yaw, a, b, ph, ym, cl * .05, ym / H, 1, seed, m), r6 = ring(cx, cz, yaw, a, b, ph, H, 0, 1, 1, seed, m);
    band(r0, r1, m); band(r1, r2, m); band(r3, r4, m); band(r5, r6, m);
  }
  quads.sort((p, q) => q[0] - p[0]); const idx = [];
  for (const q of quads) idx.push(q[1], q[2], q[3], q[2], q[4], q[3]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 3)); g.setIndex(idx);
  return g;
}


// rings from the farthest: radius, count, height, half length and depth, gaps, buttes, steps; fog = share of haze, blue = shift toward blue, desat = loss of saturation
const LAYERS = [
  { r0: 1750, r1: 2050, n: 22, h0: 165, h1: 225, a0: 300, a1: 620, b0: 150, b1: 260, gap: 0, butte: 0, tier: .45, rot: .2, fog: .72, blue: .9, desat: .5, detail: 0, ledge: 0 },
  { r0: 930, r1: 1120, n: 18, h0: 72, h1: 111, a0: 120, a1: 330, b0: 80, b1: 150, gap: .2, butte: .1, tier: .4, rot: 1.1, fog: .54, blue: .75, desat: .36, detail: .35, ledge: 1 },
  { r0: 500, r1: 610, n: 17, h0: 29, h1: 48, a0: 40, a1: 130, b0: 40, b1: 80, gap: .26, butte: .2, tier: .4, rot: 2.3, fog: .36, blue: .55, desat: .2, detail: .7, ledge: 1 },
  { r0: 250, r1: 320, n: 18, h0: 10, h1: 19, a0: 14, a1: 50, b0: 14, b1: 34, gap: .3, butte: .28, tier: .35, rot: .7, fog: .15, blue: .35, desat: .06, detail: 1, ledge: 1 },
];

export async function build(ctx, { preset = 'dusk', backdrop = false, center = [0, 0], pal = {} } = {}) {
  const { scene, U, util } = ctx, PAL = { ...DESERT_PAL, ...pal };
  const u = { time: U.time, cloudSpeed: { value: 1 }, starSpeed: { value: 1 }, envMode: { value: 0 } };
  for (const k of COLS) u[k] = { value: new THREE.Color() }; for (const k of DIRS) u[k] = { value: new THREE.Vector3(0, 1, 0) }; for (const k of NUMS) u[k] = { value: 0 };
  // values of a preset (linear colours; key = colour x strength of the main light), read from its light state every time (an edited state changes the sky)
  const valsOf = k => { const x = X[k], S = PRESETS[k] && L.STATES[PRESETS[k].state]; if (!x || !S) return null;
    return { zen: lin(S.sky[0]), hor: lin(S.sky[1]), gnd: lin(S.sky[2]), mid: lin(x.mid), glow: lin(x.glow), cloudLit: lin(x.cloudLit), cloudBody: lin(x.cloudBody), far: lin(x.far), fog: fogLin(S.fog[0]),
      key: new THREE.Color(...S.col).multiplyScalar(S.I), sunCol: new THREE.Color(...S.col), keyDir: S.sun.clone(), solar: (x.solar || S.sun).clone(), moonDir: (x.moonDir || S.sun).clone(),
      glowAmt: x.glowAmt, disc: x.disc, stars: x.stars, moon: x.moon, cover: S.clouds, env: S.env, fogDen: S.fog[1] }; };
  let key = PRESETS[preset] ? preset : 'dusk';
  const mix = (A, B, t) => { for (const k of COLS) u[k].value.copy(A[k]).lerp(B[k], t); for (const k of DIRS) u[k].value.copy(A[k]).lerp(B[k], t).normalize(); for (const k of NUMS) u[k].value = A[k] + (B[k] - A[k]) * t; };

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ name: 'skyDesert', side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: SKY_VS, fragmentShader: SKY_FS }));
  dome.scale.setScalar(3500); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'skyDesert'; dome.onBeforeRender = (r, s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); };
  scene.add(dome); ctx.defaultDome.visible = false;

  // ── backdrop ──
  let distance = null;
  if (backdrop) {
    distance = new THREE.Group(); distance.name = 'desertDistance'; distance.position.set(center[0], 0, center[1]);
    const farMat = (fs, extra, alpha) => { const m = new THREE.ShaderMaterial({ uniforms: { ...u, ...extra }, vertexShader: FAR_VS, fragmentShader: fs, side: THREE.DoubleSide, depthWrite: false, transparent: true, blending: THREE.NoBlending }); return alpha ? ctx.keepAlpha(m) : m; };
    const add = (geo, mat, order, name) => { const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.renderOrder = order; o.name = name; distance.add(o); return o; };
    const fg = new THREE.PlaneGeometry(7000, 7000); fg.rotateX(-Math.PI / 2); fg.translate(0, -1.6, 0); fg.setAttribute('aInfo', new THREE.Float32BufferAttribute(new Float32Array(12), 3));
    add(fg, farMat(FLOOR_FS, { sandA: { value: lin(PAL.sand) }, sandB: { value: lin(PAL.sandDark) }, scrubC: { value: lin(PAL.scrub) } }), -9.6, 'farFloor');
    const R = util.rng(3611), rockA = lin(PAL.mesa), rockB = lin('#a8705a'), talus = lin('#9a7f66');
    LAYERS.forEach((C, i) => {
      const mat = farMat(MESA_FS, { rockA: { value: rockA.clone().lerp(lin(PAL.mesaFar), i < 2 ? .6 : .15) }, rockB: { value: rockB }, talusC: { value: talus }, fogAmt: { value: C.fog }, desat: { value: C.desat }, blue: { value: C.blue }, mistH: { value: (C.h0 + C.h1) * .14 }, detail: { value: C.detail } });
      add(mesaLayer(R, C), mat, -9.4 + i * .4, 'mesa' + i);
      // haze band in front of the ring (a cylinder): dense at the ground, fading upward
      const rs = C.r0 * .8, T = C.h0 * .7, m = 72, p = [], inf = [], ix = [];
      for (let j = 0; j <= m; j++) { const f = j / m * 6.2832; p.push(Math.sin(f) * rs, -3, Math.cos(f) * rs, Math.sin(f) * rs, T, Math.cos(f) * rs); inf.push(0, C.blue, i * 3.7, 1, C.blue, i * 3.7); if (j) { const a = (j - 1) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); hg.setAttribute('aInfo', new THREE.Float32BufferAttribute(inf, 3)); hg.setIndex(ix);
      add(hg, farMat(HAZE_FS, { amt: { value: [.4, .34, .26, .16][i] } }, true), -9.2 + i * .4, 'haze' + i);
    });
    scene.add(distance);
  }

  const api = { dome, backdrop: distance, U: u, P: { cloudSpeed: u.cloudSpeed, starSpeed: u.starSpeed }, presets: PRESETS, get key() { return key; },
    set(k) { const A = valsOf(k); if (!A) return; mix(A, A, 0); key = k; },
    blend(a, b, t = 0) { const A = valsOf(a), B = valsOf(b) || A; if (!A) return; t = Math.min(1, Math.max(0, t)); mix(A, B, t); key = t < .5 ? a : b; },
    // environment light of the current look (dome without disc and stars, clouds damped) as a PMREM texture
    envTex() { u.envMode.value = 1; const t = envFromDome(ctx, dome); u.envMode.value = 0; return t; },
    bake(name, intensity) { const t = storeEnv(ctx, name, api.envTex()); ctx.scene.environment = t; if (intensity != null) ctx.scene.environmentIntensity = intensity; return t; },
    setCenter(x, z) { if (distance) distance.position.set(x, 0, z); }, update() {} };
  api.set(key);
  return api;
}
