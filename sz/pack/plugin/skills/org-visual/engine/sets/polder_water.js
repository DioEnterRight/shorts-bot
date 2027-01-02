// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/polder_water.js: WATER of the flooded polder (map: sets/polder_map.js). Part of sets/polder_world.js; can be built alone. All procedural, a pure function of time t.
//  · polder surface: planar reflection from ctx.reflector (Fresnel, the reflection softened by the ripples), depth from a height map baked from PM.height
//    (clear shallows, darker ditches, soft edge, foam and a wet rim at the shore), wind ripples from a sum of sines with dispersion (rendered to a texture every frame),
//    sun glitter, rings around the water gauge (and around the legs of an animal, option), calm water in the lee of the dike and the mound
//  · outflow under the sluice gate: a glassy jet (mesh with its own shader), boiling foam where it lands (small spheres + shader), streamlines and foam bands carried
//    in a fan into the field, standing waves in the channel, drops and mist
//  · canal behind the dike: a simple glossy surface (environment reflection)
// Units: metres, map coordinates; o.origin places it (the shaders add the origin). The planar reflector takes ONE plane: one polder water per scene.
// Options: origin, shared (PM.shared of the world), flood 0-1 or level (m), open 0-1 (sluice gate lift; 0 = closed, no outflow), animal { x, z, legs: [dz…] } (rings around legs) or null.
// Returns { group, surface, canal, set({ flood, level, open }), update(t) }. Light state 'polder'.
// Example: const w = await build(ctx, { shared: S, open: 1 }); w.set({ flood: .5 }); w.update(t);
import * as THREE from 'three';
import * as PM from './polder_map.js';
import { rng } from '../core/util.js';

const GRAV = 9.81, TAU = Math.PI * 2, HW = 0.72, ZMOUTH = -0.45;       // HW = half width of the channel between the platforms, ZMOUTH = front of the platforms; beyond it the stream spreads
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => -k * Math.log(Math.exp(-a / k) + Math.exp(-b / k));
const V4 = (x = 0, y = 0, z = 0, w = 0) => new THREE.Vector4(x, y, z, w);
const SKY = { zen: [.035, .16, .62], hor: [.42, .66, 1.0], gnd: [.05, .11, .10], amb: [.17, .31, .66] };   // sky for the jet and the foam (matches the default dome of the stage)

// ── kinematics of the outflow (gate lift 0-1 and water level): top of the jet in the gate plane, speed, landing point ─
function flowAt(open, wY) {
  const P = PM.P, lip = P.gate.y + open * P.gateH;
  const yFree = P.gate.y + (PM.CANAL.level - P.gate.y) * 2 / 3;         // free surface above the sill (critical depth) when the gate is higher
  const top = smin(lip - .012, yFree, .025), q = clamp((open - .3) / .7), v0 = lerp(3.6, 3.0, q);
  const sLand = v0 * Math.sqrt(2 * Math.max(top - wY, .02) / GRAV);
  return { open, wY, lip, top, q, v0, sLand, zLand: P.gate.z + sLand, fl: lerp(.45, 1, q), vM: lerp(1.5, 2.3, q), head: Math.min(PM.CANAL.level - .06, top + .22) };
}
const moundJS = (x, zr, fl) => Math.exp(-Math.pow((zr - .20) / .26, 2)) * (1 - sst(.40, .70, Math.abs(x))) * (.045 + .04 * fl);

// ── baked data: terrain height map (half floats), noise for the foam ─
function bakeH(b, n) {
  const d = new Uint16Array(n * n), dx = (b.x1 - b.x0) / n, dz = (b.z1 - b.z0) / n, hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) d[j * n + i] = hf(clamp(PM.height(b.x0 + (i + .5) * dx, b.z0 + (j + .5) * dz), -2, 6));
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { tex: t, box: V4(b.x0, b.z0, 1 / (b.x1 - b.x0), 1 / (b.z1 - b.z0)) };
}
function makeNoise(n = 512) {                                           // R, B, A = seamless Perlin fbm (different scales), G = cells (Worley)
  const h = (x, y, s) => { let a = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(s, 0x9e3779b1); a = Math.imul(a ^ (a >>> 15), 0x85ebca6b); a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
  const pn = (x, y, per, s) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const g = (a, b) => { const an = h((xi + a) % per, (yi + b) % per, s) * TAU; return Math.cos(an) * (fx - a) + Math.sin(an) * (fy - b); };
    return lerp(lerp(g(0, 0), g(1, 0), u), lerp(g(0, 1), g(1, 1), u), v); };
  const fbm = (u, v, per, oct, s) => { let a = 1, f = per, sum = 0, nr = 0; for (let o = 0; o < oct; o++) { sum += a * pn(u * f, v * f, f, s + o * 17); nr += a; f *= 2; a *= .5; } return clamp(.5 + sum / nr * 1.3); };
  const C = 22, wor = (u, v) => { const x = u * C, y = v * C, xi = Math.floor(x), yi = Math.floor(y); let m = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const cx = ((xi + a) % C + C) % C, cy = ((yi + b) % C + C) % C, px = xi + a + h(cx, cy, 91), py = yi + b + h(cx, cy, 92); m = Math.min(m, Math.hypot(px - x, py - y)); } return clamp(m / .85); };
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n, v = j / n, k = (j * n + i) * 4; d[k] = fbm(u, v, 4, 4, 1) * 255; d[k + 1] = wor(u, v) * 255; d[k + 2] = fbm(u, v, 6, 4, 7) * 255; d[k + 3] = fbm(u, v, 12, 3, 13) * 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// ── wind ripples: a sum of sines with integer wave numbers (seamless) and real dispersion, rendered to a texture every frame.
//    Channels: R, G = slope along u and v (RMS 1), B = R² + G² (the mipmaps give the variance of unresolved ripples), A = height ─
const VS_QUAD = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
function makeWaves(ctx, { size, tile, kmin, kmax, n, seed, depth, spread = 1.0, speed = .6, slope = .3 }) {
  const rnd = rng(seed), comps = [], used = new Set();
  while (comps.length < n) {
    const kl = Math.exp(lerp(Math.log(kmin), Math.log(kmax), rnd())), wide = rnd() < .16, th = wide ? (rnd() < .5 ? -1 : 1) * lerp(1.0, 1.5, rnd()) : (rnd() + rnd() + rnd() - 1.5) / 1.5 * spread;
    const kx = Math.round(kl * Math.cos(th)), ky = Math.round(kl * Math.sin(th)), key = kx + ',' + ky; if ((kx === 0 && ky === 0) || used.has(key)) continue; used.add(key);
    const kn = Math.hypot(kx, ky), kp = TAU * kn / tile, om = Math.sqrt((GRAV * kp + 7.4e-5 * kp ** 3) * Math.tanh(kp * depth));
    comps.push({ kx, ky, a: Math.pow(kn, -slope) * (wide ? .55 : 1) * lerp(.6, 1.4, rnd()), ph: rnd() * TAU, om });
  }
  const norm = Math.sqrt(2 / comps.reduce((s, c) => s + c.a * c.a, 0)); comps.forEach(c => { c.a *= norm; });
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, depthBuffer: false, anisotropy: 16 });
  const uC = comps.map(c => V4(c.kx, c.ky, c.a, 0));
  const mat = new THREE.ShaderMaterial({ defines: { NC: n }, uniforms: { uC: { value: uC }, uTile: { value: tile } }, depthTest: false, depthWrite: false, vertexShader: VS_QUAD, fragmentShader: `
    precision highp float; varying vec2 vUv; uniform vec4 uC[NC]; uniform float uTile;
    void main(){ vec2 s = vec2(0.); float h = 0.;
      for (int i = 0; i < NC; i++){ vec2 k = uC[i].xy; float kl = length(k), ph = 6.2831853 * dot(k, vUv) + uC[i].w; s += k / kl * (uC[i].z * cos(ph)); h += uC[i].z * uTile / (6.2831853 * kl) * sin(ph); }
      gl_FragColor = vec4(s, dot(s, s), h); }` });
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return { texture: rt.texture, tile, update(t) { for (let i = 0; i < n; i++) { const c = comps[i]; uC[i].w = ((c.ph - c.om * t * speed) % TAU + TAU) % TAU; }
    const R = ctx.renderer, prev = R.getRenderTarget(); R.setRenderTarget(rt); R.render(sc, cam); R.setRenderTarget(prev); } };
}

// ── blurred copies of the reflection (mostly vertical: ripples stretch the reflection toward the camera); three levels, σ ≈ 6.6 / 20 / 60 px ─
function makeBlur(ctx) {
  const src = ctx.reflector.texture, w0 = src.image.width, h0 = src.image.height;
  const mk = d => new THREE.WebGLRenderTarget(Math.max(8, w0 >> d), Math.max(8, h0 >> d), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const rts = [mk(1), mk(2), mk(3)], steps = [[1.2, 2.75], [2.5, 7.9], [7, 23.6]];
  const mat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: null }, uStep: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, vertexShader: VS_QUAD, fragmentShader: `
    precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uStep;
    void main(){ vec3 a = vec3(0.); float ws = 0.;
      for (int i = -6; i <= 6; i++){ float fi = float(i), w = exp(-.5 * fi * fi / 5.76); vec2 o = vUv + vec2(0., fi * uStep.y);
        a += (min(texture2D(tSrc, o).rgb, vec3(16.)) * 2. + min(texture2D(tSrc, o + vec2(uStep.x, 0.)).rgb, vec3(16.)) + min(texture2D(tSrc, o - vec2(uStep.x, 0.)).rgb, vec3(16.))) * w; ws += w * 4.; }
      gl_FragColor = vec4(a / ws, 1.); }` });
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return { tex: rts.map(r => r.texture), h0, run(R) { const prev = R.getRenderTarget();
    for (let i = 0; i < 3; i++) { mat.uniforms.tSrc.value = i ? rts[i - 1].texture : src; mat.uniforms.uStep.value.set(steps[i][0] / w0, steps[i][1] / h0); R.setRenderTarget(rts[i]); R.render(sc, cam); }
    R.setRenderTarget(prev); } };
}

// ── shared GLSL pieces ─
const GL_FLOW = `
uniform vec4 uJet;    // z of the gate, z where the jet lands, flow 0-1, half width of the channel
uniform vec4 uFan;    // z of the channel mouth, spread of the fan (tan), run-in length, speed at the mouth
uniform float uTime, uFlowOn;
float fanW(float z){ float s = max(z - uFan.x, 0.); return uJet.w + uFan.y * (s - uFan.z * (1. - exp(-s / uFan.z))); }
float macroH(vec2 p){   // large shapes of the surface at the outflow [m]: the boil mound behind the landing point and standing waves in the stream
  float zr = p.y - uJet.y, ax = abs(p.x), psi = ax / fanW(p.y), lat = 1. - smoothstep(.8, 1.15, psi), fl = uJet.z;
  float mound = exp(-pow((zr - .20) / .26, 2.)) * (1. - smoothstep(.40, .70, ax)) * (.045 + .04 * fl);
  float lump = sin(p.x * 21. + uTime * 9.1) * sin(p.y * 18. - uTime * 11.3) + sin(p.x * 33. - uTime * 13.7 + 1.3) * sin(p.y * 29. + uTime * 8.3 + .7);
  float und = exp(-max(zr - .2, 0.) / 1.25) * smoothstep(.12, .5, zr) * cos((zr - .2) * 14.5 - psi * psi * 1.6) * .012 * (.5 + .5 * fl) * lat;
  return (mound * (1. + .2 * lump) + und) * uFlowOn;
}`;
const GL_LIGHT = `
uniform sampler2D tShadow; uniform mat4 uShM; uniform vec3 uShP;      // sun shadow: on, 1 / map size, -
uniform vec3 uSunDir, uSunCol, uSkyZ, uSkyH, uGnd, uAmbUp;
#include <packing>
float ignW(vec2 f){ return fract(52.9829189 * fract(dot(f, vec2(.06711056, .00583715)))); }
float sunVis(vec3 w){
  if (uShP.x < .5) return 1.;
  vec4 sc = uShM * vec4(w, 1.); sc.xyz /= sc.w;
  if (sc.x < .001 || sc.x > .999 || sc.y < .001 || sc.y > .999 || sc.z > 1.) return 1.;
  float a0 = ignW(gl_FragCoord.xy) * 6.2832, s = 0.;
  for (int i = 0; i < 10; i++){ float fi = float(i), r = sqrt((fi + .5) / 10.) * 5. * uShP.y, an = a0 + fi * 2.39996;
    s += step(sc.z - .0004, unpackRGBAToDepth(texture2D(tShadow, sc.xy + vec2(cos(an), sin(an)) * r))); }
  return s / 10.;
}
vec3 skyCol(vec3 d){ vec3 c = mix(uSkyH, uSkyZ, pow(max(d.y, 0.), .45)) + vec3(1.2, 1., .7) * pow(max(dot(d, uSunDir), 0.), 8.) * .4; return d.y < 0. ? mix(uGnd, uSkyH * .8, smoothstep(-.25, 0., d.y)) : c; }
vec3 ambN(vec3 n){ return mix(uGnd * 1.6, uAmbUp, n.y * .5 + .5); }`;

// ── polder surface (vW = map coordinates, uOrg = origin of the placed polder) ─
const VS_SURF = GL_FLOW + `
varying vec3 vW; uniform float uWaterY; uniform vec3 uOrg;
void main(){ vec3 p = position; p.y = uWaterY + macroH(p.xz); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p + uOrg, 1.); }`;
const FS_SURF = `precision highp float; varying vec3 vW;
uniform sampler2D tRefl, tB1, tB2, tB3, tHN, tHF, tW1, tW2, tNoise;
uniform mat4 uTexM;
uniform vec4 uBoxN, uBoxF, uWd1, uWd2, uAmp, uOpt, uGl, uCowP, uMound, uPole;
uniform vec4 uCyl[2]; uniform vec4 uLeg[4];
uniform vec3 uAbs, uBody, uFoamCol, uSunTint, uOrg; uniform vec2 uSh, uGw;
uniform float uWaterY, uFocal;
` + GL_FLOW + GL_LIGHT + `
float terrainH(vec2 p){                                   // terrain height from two baked maps (fine at the sluice, coarse for the polder); outside them a depth of 0.4 m
  vec2 uf = (p - uBoxF.xy) * uBoxF.zw, un = (p - uBoxN.xy) * uBoxN.zw, ef = min(uf, 1. - uf), en = min(un, 1. - un);
  float hOut = p.y > .3 ? uWaterY - .4 : uWaterY + 1.;
  float h = mix(hOut, texture2D(tHF, uf).r, smoothstep(0., .04, min(ef.x, ef.y)));
  return mix(h, texture2D(tHN, un).r, smoothstep(0., .04, min(en.x, en.y)));
}
vec3 reflTex(vec2 uv, float sig){                         // reflection blurred to σ = sig [px of the reflection texture]
  float lv = clamp(log2(max(sig, .01) / 2.2) / 1.585, 0., 3.), f = fract(lv); vec3 c0, c1;
  if (lv < 1.) { c0 = texture2D(tRefl, uv).rgb; c1 = texture2D(tB1, uv).rgb; }
  else if (lv < 2.) { c0 = texture2D(tB1, uv).rgb; c1 = texture2D(tB2, uv).rgb; }
  else { c0 = texture2D(tB2, uv).rgb; c1 = texture2D(tB3, uv).rgb; if (lv >= 3.) f = 1.; }
  return mix(c0, c1, f);
}
float reflDist(vec3 P, vec3 R){                            // estimated distance of the reflected object (gauge, mill, dike front, animal): the reflection stays "glued" to its foot
  float D = 26., rl = max(length(R.xz), 1e-3); vec2 rd = R.xz / rl;
  for (int i = 0; i < 2; i++){ vec2 o = uCyl[i].xy - P.xz; float al = dot(o, rd), pe = abs(o.x * rd.y - o.y * rd.x);
    if (al > 0.) D = mix(D, min(D, max(al - uCyl[i].z, .03) / rl), 1. - smoothstep(uCyl[i].z, uCyl[i].z * 3. + .2, pe)); }
  if (R.z < -1e-3){ float t = (uJet.x + .3 - P.z) / R.z; if (t > 0.) D = min(D, max(t, .05)); }
  if (R.x > 1e-3){ float t = (uCowP.x - P.x) / R.x, zh = P.z + R.z * t; if (t > 0.) D = mix(D, min(D, max(t, .05)), 1. - smoothstep(uCowP.z, uCowP.z + .7, abs(zh - uCowP.y))); }
  return D;
}
vec3 ringS(vec2 p, vec2 c, float k, float w, float S, float r0, float fall){     // rings: xy = slope, z = crest height
  vec2 d = p - c; float r = length(d) + 1e-4, ph = k * r - w * uTime, e = S * smoothstep(r0, r0 + .04, r) * exp(-(r - r0) / fall);
  return vec3(d / r * (e * cos(ph)), e * sin(ph));
}
vec3 legRing(vec2 p, vec4 g){                              // an animal shifts its weight now and then: a packet of rings that spreads and fades
  vec2 d = p - g.xy; float r = length(d) + 1e-4, u = mod(uTime + g.z - r / .30, g.w), ph = 62. * r - 18.6 * uTime;
  float e = .04 * smoothstep(.05, .09, r) * exp(-r / .9) * smoothstep(0., .25, u) * exp(-u / .9);
  return vec3(d / r * (e * cos(ph)), e * sin(ph));
}
void main(){
  vec3 P = vW; vec2 p = P.xz;
  if (p.y < uJet.x - .03) discard;
  float hT = terrainH(p), nzA = texture2D(tNoise, p * .09).b;
  float depth = uWaterY + .004 * sin(uTime * 1.7 + nzA * 19.) - hT;                // the water breathes gently at the shore
  if (depth < -.02) discard;
  vec3 Vv = cameraPosition - uOrg - P; float dist = length(Vv); vec3 V = Vv / dist;
  float edge = smoothstep(0., .014, depth);

  // outflow: streamline coordinates (psi across the fan, tau = travel time from the landing point)
  float W = fanW(p.y), psi = p.x / W, apsi = abs(psi), ax = abs(p.x), zr = p.y - uJet.y, sM = max(p.y - uFan.x, 0.), fl = uJet.z;
  float lat = 1. - smoothstep(.80, 1.20, apsi), inP = step(uJet.x, p.y);
  float tauM = (uFan.x - uJet.y) / uFan.w;
  float tau = p.y < uFan.x ? zr / uFan.w : tauM + (uJet.w * sM + uFan.y * (.5 * sM * sM - uFan.z * sM + uFan.z * uFan.z * (1. - exp(-sM / uFan.z)))) / (uFan.w * uJet.w);
  float taue = tau / (1. - .40 * min(apsi * apsi, 1.4));
  float reach = lat * (1. - smoothstep(5.5, 9., taue)) * inP * uFlowOn;

  // wind ripples (two scales) and their unresolved variance; wind patches, lee at the dike and the mound, damping in the shallows and in the stream
  vec2 wp1 = vec2(-uWd1.y, uWd1.x), wp2 = vec2(-uWd2.y, uWd2.x);
  vec4 a1 = texture2D(tW1, vec2(dot(p, uWd1.xy), dot(p, wp1)) * uWd1.z), a2 = texture2D(tW2, vec2(dot(p, uWd2.xy), dot(p, wp2)) * uWd2.z);
  vec2 s1 = a1.x * uWd1.xy + a1.y * wp1, s2 = a2.x * uWd2.xy + a2.y * wp2;
  float v1 = max(a1.z - dot(a1.xy, a1.xy), 0.), v2 = max(a2.z - dot(a2.xy, a2.xy), 0.);
  float gust = texture2D(tNoise, p * .017 + uTime * vec2(.006, .009)).r * .65 + texture2D(tNoise, p * .049 - uTime * vec2(.011, .004)).a * .35;
  float lee = smoothstep(uOpt.x, uOpt.y, p.y) * smoothstep(1.0, 1.9, length((p - uMound.xy) / uMound.zw));
  float m = mix(.14, 1., smoothstep(.40, .60, gust)) * mix(.22, 1., lee) * smoothstep(.01, .12, depth) * (1. - .85 * reach);
  float A1 = uAmp.x * m, A2 = uAmp.y * (.45 + .55 * m);
  vec2 sW = s1 * A1 + s2 * A2; float var = A1 * A1 * v1 + A2 * A2 * v2;

  // stream: a carried pattern (ripples and foam), slope from screen-space derivatives
  vec2 fa = vec2(psi * 3., (taue - uTime) * 3.6);
  float n1 = texture2D(tNoise, fa * vec2(.33, .21), 2.).r, n2 = texture2D(tNoise, fa * vec2(1.3, .10) + .37, 1.).b, n3 = texture2D(tNoise, fa * vec2(.9, .14) + .11, 2.).a;
  float hF = (n1 + n2 * .4) * .0025 * reach * (.45 + .55 * fl) * exp(-max(taue, 0.) / 3.5);
  vec2 dpx = dFdx(p), dpy = dFdy(p); float det = dpx.x * dpy.y - dpx.y * dpy.x, hx = dFdx(hF), hy = dFdy(hF);
  vec2 gF = abs(det) > 1e-12 ? clamp(vec2(hx * dpy.y - hy * dpx.y, hy * dpx.x - hx * dpy.x) / det, -.5, .5) : vec2(0.);
  vec2 sMac = vec2(0.);
  if (ax < 4.5 && p.y < uJet.y + 7.) { float h0 = macroH(p); sMac = vec2(macroH(p + vec2(.012, 0.)) - h0, macroH(p + vec2(0., .012)) - h0) / .012; }
  // rings: from the landing jet (outside the stream), around the gauge, around the legs of an animal
  vec3 rg = ringS(p, vec2(0., uJet.y + .25), 39., 17.5, .045 * (.5 + .5 * fl), .5, 1.7) * (1. - .75 * lat * step(0., zr)) * inP * uFlowOn;
  rg += ringS(p, uPole.xy, 74., 21., .05, uPole.z, .30);
  for (int i = 0; i < 4; i++) rg += legRing(p, uLeg[i]);

  float mg = mix(m, 1., .4) * smoothstep(.01, .12, depth) * (1. - .7 * reach), G1 = uAmp.z * uAmp.x * mg, G2 = uAmp.z * A2;
  vec2 sm = sW + gF + sMac + rg.xy, sg = s1 * G1 + s2 * G2 + gF + sMac + rg.xy;
  vec3 N = normalize(vec3(-sm.x, 1., -sm.y));
  float cv = max(dot(N, V), .02), F = uOpt.z + (1. - uOpt.z) * pow(1. - cv, uAmp.w);
  vec3 R = reflect(-V, N); R.y = max(R.y, .015); R = normalize(R);
  float D = reflDist(P, R);
  vec4 q = uTexM * vec4(P + uOrg + R * D, 1.);
  vec2 uv = clamp(q.xy / max(q.w, 1e-3), vec2(.003), vec2(.997));
  vec3 refl = min(reflTex(uv, uFocal * 2. * sqrt(.5 * var) * D / (D + dist)), vec3(14.));

  // light, depth, body of the water
  float vis = sunVis(P + uOrg), sunUp = max(uSunDir.y, 0.) * .3183;
  vec3 lightUp = uSunCol * sunUp * vis + uAmbUp;
  float cT = sqrt(1. - (1. - V.y * V.y) * .5625), len = max(depth, 0.) / cT;
  vec3 T3 = exp(-uAbs * len); float Ts = dot(T3, vec3(.3, .5, .2)) * mix(.70, 1., smoothstep(0., .07, depth));   // wet, darker rim at the shore
  vec3 C = F * refl + (1. - F) * (1. - T3) * uBody * lightUp; float A = 1. - (1. - F) * Ts;

  // sun glitter: tiny mirrors where the ripple slope points at the half vector; the lobe widens with the unresolved variance (a soft band in the distance, no flicker)
  vec3 Hh = normalize(uSunDir + V); vec2 dg = sg + Hh.xz / max(Hh.y, .05), fwg = fwidth(sg), ev = normalize(V.xz + vec2(1e-5));
  float dA = dot(dg, ev) * uGw.x, dC = (dg.x * ev.y - dg.y * ev.x) * uGw.y;
  float de = uGl.x * uGl.x, dE = de + .35 * dot(fwg, fwg) + .5 * (G1 * G1 * v1 + G2 * G2 * v2);
  float glint = uGl.y * pow(de / dE, uGl.z) * exp(-(dA * dA + dC * dC) / (2. * dE)) * vis * step(.02, uSunDir.y);

  // foam: boil at the landing point, back water at the gate, channel walls, the fan of streamlines, the shore, arcs of the rings
  float dens = fl * exp(-max(taue, 0.) / uOpt.w) * lat;
  float boil = exp(-pow((zr - .18) / .55, 2.)) * (1. - smoothstep(.56, .80, ax));
  float back = (1. - smoothstep(-.05, .1, zr)) * step(ax, uJet.w + .05);
  float wall = (1. - smoothstep(0., .09, uJet.w - ax)) * step(p.y, uFan.x + .02) * step(ax, uJet.w + .02) * .55;
  dens = clamp(max(dens, max(boil, back * .9)) + wall, 0., 1.) * inP * uFlowOn;
  float fv = n1 * .62 + n3 * .38, th = mix(.80, .30, dens), aa = max(fwidth(fv) * 1.3, .03);
  float cellv = texture2D(tNoise, fa * vec2(.6, .05)).g;                                // cells: the foam patches leave a net of bubbles
  float foam = smoothstep(th - aa, th + aa, fv) * smoothstep(.03, .12, dens) * mix(smoothstep(.50, .66, cellv) * .85, 1., smoothstep(.62, .92, dens));
  foam = max(foam, smoothstep(.62, .70, n2) * smoothstep(.05, .5, dens) * .26 * reach);
  float nS = texture2D(tNoise, p * .55 + vec2(uTime * .02, 0.)).r, dO = dot(p - vec2(0., uFan.x), p - vec2(0., uFan.x));
  float shore = (1. - smoothstep(.012, .034 + .03 * nS, depth)) * smoothstep(.30, .55, nS + .25) * smoothstep(-.004, .006, depth) * (uSh.x + uSh.y * uFlowOn * exp(-dO / 60.));
  float arcs = smoothstep(.022, .034, rg.z) * smoothstep(.35, .6, texture2D(tNoise, p * 1.7).a) * .55;
  float f = clamp(max(max(foam, shore), arcs), 0., 1.);
  vec3 ambF = mix(uAmbUp, vec3(dot(uAmbUp, vec3(.3, .5, .2))), .45);
  vec3 foamC = uFoamCol * (uSunCol * sunUp * vis + ambF) * (.88 + .12 * smoothstep(.15, .5, cellv));

  C += uSunTint * glint * (1. - f);
  C = C * (1. - f) + foamC * f; A = A * (1. - f) + f;
  C = min(C, vec3(uGl.w)) * edge; A *= edge;
  gl_FragColor = vec4(C / max(A, 1e-3), A);
}`;

// ── jet under the gate: a parametric mesh (u around the cross-section, v along the flow), shape and normal in the vertex shader ─
const VS_NAP = `
uniform vec4 uNap, uNap2, uNap3;    // (top at the gate, g/(2v0²), landing length, half width) · (z of the gate, floor, start s, end s) · (level in the chamber, v0, -, flow)
uniform float uTime; uniform vec3 uOrg;
varying vec3 vW, vN; varying vec2 vSU;
vec3 napPos(float u, float v){
  float s = mix(uNap2.z, uNap2.w, v), k = clamp(s / max(uNap.z, .05), 0., 1.3);
  float yc = s > 0. ? uNap.x - uNap.y * s * s : uNap.x + (uNap3.x - uNap.x) * (1. - exp(s * 3.));
  float n = mix(7., 3.2, smoothstep(0., 1., k)), hw = uNap.w * (1. + .08 * smoothstep(0., 1., k));
  float th = u * 3.14159265, c = cos(th), x = hw * sign(c) * pow(abs(c), 2. / n), yr = pow(max(sin(th), 0.), 2. / n);
  float wob = (sin(x * 9. + s * 5.5 - uTime * 8.) * .006 + sin(x * 23. - s * 3.1 - uTime * 13.) * .003) * smoothstep(0., .3, s);
  return vec3(x, uNap2.y + (yc + wob - uNap2.y) * yr, uNap2.x + s);
}
void main(){
  vec3 p = napPos(position.x, position.y), pu = napPos(position.x + .004, position.y), pv = napPos(position.x, position.y + .004);
  vN = normalize(cross(pu - p, pv - p)); vW = p; vSU = vec2(mix(uNap2.z, uNap2.w, position.y), p.x / uNap.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(p + uOrg, 1.);
}`;
const FS_NAP = `precision highp float; varying vec3 vW, vN; varying vec2 vSU;
uniform vec4 uNap, uNap2, uNap3; uniform sampler2D tNoise; uniform float uWaterY; uniform vec3 uBodyJ, uFoamCol, uSunTint, uOrg;
` + GL_FLOW + GL_LIGHT + `
void main(){
  if (vW.y < uWaterY + macroH(vW.xz) - .004) discard;
  vec3 N = normalize(vN), V = normalize(cameraPosition - uOrg - vW); float s = vSU.x, adv = s - uNap3.y * uTime;
  // streaks along the flow (carried with the stream speed) → fine relief and aeration
  float n1 = texture2D(tNoise, vec2(vW.x * 1.7, adv * .085), 1.).r, n2 = texture2D(tNoise, vec2(vW.x * 5.3 + .37, adv * .15), 1.5).b, hh = (n1 * .65 + n2 * .35);
  float hb = hh * .0045; vec3 dpx = dFdx(vW), dpy = dFdy(vW), r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);
  N = normalize(abs(det) * N - sign(det) * (dFdx(hb) * r1 + dFdy(hb) * r2));
  float cv = clamp(dot(N, V), 0., 1.), F = .025 + .975 * pow(1. - cv, 5.);
  vec3 R = reflect(-V, N), refl = skyCol(R);
  if (R.z < -.02){ float tt = (uNap2.x - vW.z) / R.z, yh = vW.y + R.y * tt; refl = mix(refl, vec3(.045, .032, .022), step(0., tt) * (1. - smoothstep(2.3, 2.8, yh))); }   // the dark gate and opening mirror in the jet
  float vis = sunVis(vW + uOrg), ndl = max(dot(N, uSunDir), 0.);
  vec3 light = uSunCol * (ndl * .7 + .3) * .3183 * vis + ambN(N);
  float k = clamp(s / uNap.z, 0., 1.2), white = clamp(smoothstep(.30, 1.02, k + (hh - .5) * .8) + smoothstep(.78, 1., abs(vSU.y)) * .35 * smoothstep(0., .4, k), 0., 1.);
  vec3 col = mix(uBodyJ * light, uFoamCol * light * .92, white);
  col = col * (1. - F * (1. - white)) + refl * F * (1. - white);
  col += uSunTint * pow(max(dot(N, normalize(uSunDir + V)), 0.), 180.) * vis * .9 * (1. - white);
  gl_FragColor = vec4(min(col, vec3(2.)), max(mix(.84, 1., white), F));
}`;
// foam as small spheres (the boil mound) and drops / mist as cards
const VS_BLOB = `uniform vec3 uOrg; varying vec3 vW, vN; void main(){ vec3 s2 = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
  vN = normalize(mat3(instanceMatrix) * (normal / max(s2, vec3(1e-8)))); vec4 w = instanceMatrix * vec4(position, 1.); vW = w.xyz + uOrg; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const FS_BLOB = `precision highp float; varying vec3 vW, vN; uniform vec3 uFoamCol;
` + GL_LIGHT + `
void main(){ vec3 N = normalize(vN); float ndl = dot(N, uSunDir) * .5 + .5; vec3 amb = ambN(N); amb = mix(amb, vec3(dot(amb, vec3(.3, .5, .2))), .45);
  gl_FragColor = vec4(min(uFoamCol * (uSunCol * ndl * ndl * .3183 * sunVis(vW) + amb), vec3(2.)), 1.); }`;
const VS_SPR = `attribute vec4 iPS; attribute float iA; uniform vec3 uOrg; varying vec2 vQ; varying float vA; varying vec3 vC;
void main(){ vQ = position.xy; vA = iA; vC = iPS.xyz + uOrg; vec4 mv = viewMatrix * vec4(vC, 1.); mv.xy += position.xy * iPS.w; gl_Position = projectionMatrix * mv; }`;
const FS_SPR = `precision highp float; varying vec2 vQ; varying float vA; varying vec3 vC; uniform vec3 uFoamCol; uniform float uSoft;
` + GL_LIGHT + `
void main(){ float r = length(vQ), a = pow(1. - smoothstep(uSoft, 1., r), 1.5) * vA; if (a < .004) discard;
  vec3 amb = mix(uAmbUp, vec3(dot(uAmbUp, vec3(.3, .5, .2))), .45); gl_FragColor = vec4(min(uFoamCol * (uSunCol * .21 * sunVis(vC) + amb), vec3(2.)), a); }`;

function axis(a, b, d0, d1, step, grow) {                                  // grid lines: dense in [d0, d1], growing geometrically outward
  const xs = []; for (let x = d0; x <= d1 + 1e-6; x += step) xs.push(x);
  let s = step, x = d1; while (x < b - 1e-6) { s *= grow; x = Math.min(b, x + s); xs.push(x); }
  const lo = []; s = step; x = d0; while (x > a + 1e-6) { s *= grow; x = Math.max(a, x - s); lo.push(x); }
  return [...lo.reverse(), ...xs];
}
function gridGeo(xs, zs) {
  const nx = xs.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let k = 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { pos[k++] = xs[i]; pos[k++] = 0; pos[k++] = zs[j]; }
  k = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

export async function build(ctx, o = {}) {
  const SH = PM.shared(ctx, o), P = PM.P, group = new THREE.Group(); group.name = 'polderWater'; group.position.copy(SH.org); ctx.scene.add(group);
  const hN = bakeH({ x0: -9, x1: 9, z0: -3, z1: 15 }, 512), hF = bakeH({ x0: -90, x1: 60, z0: -3, z1: 117 }, 768), noise = makeNoise(512);
  const w1 = makeWaves(ctx, { size: 1024, tile: 1.7, kmin: 6, kmax: 36, n: 64, seed: 11, depth: .35, speed: .45, slope: .75 }), w2 = makeWaves(ctx, { size: 512, tile: 6.4, kmin: 4, kmax: 26, n: 40, seed: 23, depth: .4, spread: 1.2 });
  const blur = makeBlur(ctx), wind = new THREE.Vector2(.55, .83).normalize(), wind2 = wind.clone().rotateAround(new THREE.Vector2(), -.21);
  const col = hex => new THREE.Color(hex), v3 = a => new THREE.Vector3(...a);
  // shared uniforms (light, shadow, flow); uOrg = origin of the placed polder
  const SU = { tShadow: { value: null }, uShM: { value: new THREE.Matrix4() }, uShP: { value: new THREE.Vector3(0, 1 / 8192, 0) }, uSunDir: ctx.U.sunDir, uSunCol: { value: new THREE.Color() },
    uSkyZ: { value: v3(SKY.zen) }, uSkyH: { value: v3(SKY.hor) }, uGnd: { value: v3(SKY.gnd) }, uAmbUp: { value: v3(SKY.amb) }, uOrg: SH.uOrg };
  const FLW = { uJet: { value: V4(P.gate.z, P.gate.z + .7, .45, HW) }, uFan: { value: V4(ZMOUTH, .42, .6, 1.5) }, uTime: ctx.U.time, uFlowOn: { value: 1 } };
  const FOAM = { uFoamCol: { value: new THREE.Vector3(1.85, 1.85, 1.85) }, uSunTint: { value: new THREE.Color(1, .93, .8) }, tNoise: { value: noise } };
  // animal standing in the water (rings around its legs, its reflection distance); none = far away
  const an = o.animal || null, legs = an ? (an.legs || PM.ANIMAL_LEGS) : [0, 0, 0, 0];
  const cowP = an ? V4(an.x, an.z, 1.3, 0) : V4(1e5, 1e5, 1.3, 0), legV = legs.map((dz, i) => an ? V4(an.x + (i % 2 ? .05 : -.05), an.z + dz, i * 1.37, 2.3 + i * .37) : V4(1e5, 1e5, 0, 2.3));

  // polder surface
  const xs = axis(-500, PM.POLDER.xMax + 2.2, -1.3, 1.3, .022, 1.2), zs = axis(P.gate.z - .02, 600, P.gate.z, 2.4, .022, 1.2);
  const mS = ctx.keepAlpha(new THREE.ShaderMaterial({ vertexShader: VS_SURF, fragmentShader: FS_SURF, depthWrite: false, uniforms: { ...SU, ...FLW, ...FOAM,
    tRefl: { value: ctx.reflector.texture }, tB1: { value: blur.tex[0] }, tB2: { value: blur.tex[1] }, tB3: { value: blur.tex[2] }, uTexM: { value: ctx.reflector.textureMatrix },
    tHN: { value: hN.tex }, tHF: { value: hF.tex }, uBoxN: { value: hN.box }, uBoxF: { value: hF.box }, tW1: { value: w1.texture }, tW2: { value: w2.texture },
    uWd1: { value: V4(wind.x, wind.y, 1 / w1.tile, 0) }, uWd2: { value: V4(wind2.x, wind2.y, 1 / w2.tile, 0) },
    uAmp: { value: V4(.020, .006, 12, 2.7) },                    // ripple slope (fine, long), gain for the glitter, Fresnel exponent
    uOpt: { value: V4(2, 15, .03, 1.25) },                         // lee at the dike z0-z1, F0, foam life [s]
    uGl: { value: V4(.03, 1.5, .40, 1.85) },                       // glitter: lobe width, brightness, damping with variance, cap of the surface brightness
    uGw: { value: new THREE.Vector2(.6, .4) },                    // weight of the along / across slope deviation (1 = physical)
    uSh: { value: new THREE.Vector2(.30, .60) },                  // foam at the shore: everywhere, more at the sluice
    uAbs: { value: new THREE.Vector3(2.1, .9, .62) }, uBody: { value: new THREE.Vector3(.045, .16, .25) },
    uPole: { value: V4(P.pole.x, P.pole.z, .06, 0) }, uCyl: { value: [V4(P.pole.x, P.pole.z, .06, 0), V4(P.mill.x, P.mill.z, 3.0, 0)] }, uCowP: { value: cowP }, uLeg: { value: legV },
    uMound: { value: V4(PM.MOUND.x, PM.MOUND.z, PM.MOUND.rx, PM.MOUND.rz) }, uWaterY: SH.uLevel, uFocal: { value: 1000 } } }));
  const surface = new THREE.Mesh(gridGeo(xs, zs), mS); surface.frustumCulled = false; surface.renderOrder = -5; surface.name = 'polderWater'; group.add(surface);
  surface.onBeforeRender = (R, s, cam) => { if (cam !== ctx.camera) return; blur.run(R); mS.uniforms.uFocal.value = .5 * blur.h0 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)); };

  // canal behind the dike: a simple glossy surface, seen only at the edges
  const canal = new THREE.Mesh(new THREE.PlaneGeometry(1100, PM.CANAL.z1 - PM.CANAL.z0 + 2.4), new THREE.MeshStandardMaterial({ color: col('#173f5c'), roughness: .07, metalness: 0, envMapIntensity: 1.5 }));
  canal.rotation.x = -Math.PI / 2; canal.position.set(50, PM.CANAL.level, (PM.CANAL.z0 + PM.CANAL.z1) / 2); canal.receiveShadow = true; canal.name = 'canalWater'; group.add(canal);
  ctx.reflector.planes.push({ y: () => SH.level + SH.org.y, hide: [surface, canal] });

  // jet under the gate
  const NU = 36, NV = 60, np = new Float32Array((NU + 1) * (NV + 1) * 3), ni = []; let k = 0;
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { np[k++] = i / NU; np[k++] = j / NV; np[k++] = 0; }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; ni.push(a, b, c, b, d, c); }
  const gN = new THREE.BufferGeometry(); gN.setAttribute('position', new THREE.BufferAttribute(np, 3)); gN.setIndex(ni);
  const mN = ctx.keepAlpha(new THREE.ShaderMaterial({ vertexShader: VS_NAP, fragmentShader: FS_NAP, uniforms: { ...SU, ...FLW, ...FOAM, uNap: { value: V4() }, uNap2: { value: V4() }, uNap3: { value: V4() }, uWaterY: SH.uLevel, uBodyJ: { value: new THREE.Vector3(.10, .30, .38) } } }));
  const nappe = new THREE.Mesh(gN, mN); nappe.frustumCulled = false; nappe.renderOrder = -4; nappe.name = 'sluiceJet'; group.add(nappe);

  // foam mound where the jet lands (small spheres that grow, float away and fade) + a few at the walls
  const rnd = rng(77), NB = 150, blobs = Array.from({ length: NB }, (_, i) => { const side = i >= 126; return { x: side ? (rnd() < .5 ? -1 : 1) * lerp(.93, 1.16, rnd()) : (rnd() * 2 - 1) * 1.04, dz: side ? -lerp(.1, .55, rnd()) : lerp(-.12, .42, rnd() * rnd() * 1.6), dr: lerp(.10, .30, rnd()), T: lerp(.55, 1.1, rnd()), ph: rnd(), r: (side ? .6 : 1) * lerp(.018, .062, rnd()), y: lerp(-.012, .034, rnd() * rnd()) }; });
  const mB = new THREE.ShaderMaterial({ vertexShader: VS_BLOB, fragmentShader: FS_BLOB, uniforms: { ...SU, ...FOAM } });
  const blobMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mB, NB); blobMesh.frustumCulled = false; blobMesh.name = 'foamBlobs'; group.add(blobMesh);
  // drops and mist
  const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const mkSpray = (n, soft, order) => { const g = quad(), ps = new Float32Array(n * 4), al = new Float32Array(n); g.setAttribute('iPS', new THREE.InstancedBufferAttribute(ps, 4)); g.setAttribute('iA', new THREE.InstancedBufferAttribute(al, 1)); g.instanceCount = n;
    const m = new THREE.Mesh(g, ctx.keepAlpha(new THREE.ShaderMaterial({ vertexShader: VS_SPR, fragmentShader: FS_SPR, depthWrite: false, uniforms: { ...SU, ...FOAM, uSoft: { value: soft } } }))); m.frustumCulled = false; m.renderOrder = order; group.add(m); return { ps, al, g, m }; };
  const ND = 260, NM = 18, drops = mkSpray(ND, .45, -3), mist = mkSpray(NM, 0, -2);
  const h1 = (i, n, s) => { let a = Math.imul(i + 1, 0x27d4eb2d) ^ Math.imul(n + 7, 0x165667b1) ^ Math.imul(s + 3, 0x9e3779b1); a = Math.imul(a ^ (a >>> 15), 0x85ebca6b); a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35); return ((a ^ (a >>> 16)) >>> 0) / 4294967296; };
  const M = new THREE.Matrix4(), q0 = new THREE.Quaternion(), pv = new THREE.Vector3(), sv = new THREE.Vector3();

  let open = o.open ?? 1;
  const set = (s = {}) => { if (s.flood != null) SH.setFlood(s.flood); if (s.level != null) SH.setLevel(s.level); if (s.open != null) open = clamp(s.open); };
  return { group, surface, canal, set, update(t) {
    const on = open > .02 && SH.level < PM.P.gate.y + open * PM.P.gateH + .3, f = flowAt(Math.max(open, .02), SH.level);   // no outflow when the gate is closed
    FLW.uFlowOn.value = on ? 1 : 0; nappe.visible = blobMesh.visible = drops.m.visible = mist.m.visible = on;
    FLW.uJet.value.set(P.gate.z, f.zLand, f.fl, HW); FLW.uFan.value.w = f.vM;
    SU.uSunCol.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity);
    if (ctx.sun.shadow.map) { SU.tShadow.value = ctx.sun.shadow.map.texture; SU.uShM.value.copy(ctx.sun.shadow.matrix); SU.uShP.value.set(1, 1 / ctx.sun.shadow.mapSize.x, 0); }
    const sEnd = f.sLand + .3; mN.uniforms.uNap.value.set(f.top, GRAV / (2 * f.v0 * f.v0), f.sLand, P.gateW / 2 - .012); mN.uniforms.uNap2.value.set(P.gate.z, f.wY - .08, -.95, sEnd); mN.uniforms.uNap3.value.set(f.head, f.v0, 0, f.fl);
    w1.update(t); w2.update(t);
    if (!on) return;
    for (let i = 0; i < NB; i++) { const b = blobs[i], a = ((t / b.T + b.ph) % 1 + 1) % 1, x = b.x * (P.gateW / 2 + .03), zr = b.dz + a * b.dr, s = b.r * Math.pow(Math.sin(Math.PI * a), .7) * (.65 + .35 * f.fl);
      pv.set(x, f.wY + moundJS(x, zr, f.fl) + b.y, f.zLand + zr); sv.set(s, s * .72, s); blobMesh.setMatrixAt(i, M.compose(pv, q0, sv)); }
    blobMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < ND; i++) {                                       // drops: ballistic from the landing point, each repeats with its own period
      const T = lerp(.55, 1.1, h1(i, 0, 1)), tt = t + h1(i, 0, 2) * T, n = Math.floor(tt / T), a = tt - n * T, o4 = i * 4;
      const live = i / ND < .35 + .65 * f.q, vy = lerp(.9, 2.3, h1(i, n, 3)) * (.7 + .5 * f.q), y = f.wY + .03 + vy * a - .5 * GRAV * a * a;
      drops.ps[o4] = (h1(i, n, 4) * 2 - 1) * .54 + (h1(i, n, 5) - .5) * 1.0 * a; drops.ps[o4 + 1] = y; drops.ps[o4 + 2] = f.zLand + lerp(-.05, .28, h1(i, n, 6)) + lerp(.2, 1.3, h1(i, n, 7)) * a;
      drops.ps[o4 + 3] = live && y > f.wY - .005 ? lerp(.004, .011, h1(i, n, 8)) : 0; drops.al[i] = .95;
    }
    for (let i = 0; i < NM; i++) {                                       // mist: a few soft puffs above the boil
      const T = lerp(2.0, 3.2, h1(i, 0, 11)), tt = t + h1(i, 0, 12) * T, n = Math.floor(tt / T), a = (tt - n * T) / T, o4 = i * 4;
      mist.ps[o4] = (h1(i, n, 13) * 2 - 1) * .45 + a * .25; mist.ps[o4 + 1] = f.wY + .10 + a * lerp(.25, .55, h1(i, n, 14)); mist.ps[o4 + 2] = f.zLand + .15 + a * lerp(.2, .6, h1(i, n, 15));
      mist.ps[o4 + 3] = lerp(.14, .30, h1(i, n, 16)) * (.6 + .8 * a); mist.al[i] = .045 * Math.sin(Math.PI * a) * f.fl;
    }
    for (const s of [drops, mist]) { s.g.attributes.iPS.needsUpdate = true; s.g.attributes.iA.needsUpdate = true; }
  } };
}
