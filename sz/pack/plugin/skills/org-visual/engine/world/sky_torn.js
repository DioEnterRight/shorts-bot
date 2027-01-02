// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky_torn.js: sky family "torn" of the sky library (world/skies.js): a blue day dome, everything procedural and a pure function of time (the shader reads ctx.U.time).
//   Gradient zenith -> azure -> horizon, a haze band at the horizon, a soft sun glow (Henyey-Greenstein, the blue stays), and a layer of soft torn clouds on a curved
//   sheet about 1400 m high, drifting with the wind: lit tops and lavender hollows with the sun behind the camera, bright rims and darker cores in backlight.
//   Mixing is done in tone-mapped space (soft edges, nothing burns out). Optional cumulus banks above the horizon (rounded rolls with a flat base, lit from the sun side).
//   The same dome is the environment light: rendered OUTSIDE the main scene (PMREM) it switches itself to "environment" mode (clouds damped, no sun disc).
// Presets: polder = small, torn clouds in drifting bands over flat land (no banks); cumulus = bigger soft clouds + cumulus banks on the horizon.
// build(ctx, { preset = 'polder', birds = null }) -> { dome, U, presets, key, set(key), blend(a, b, u), bake(name, intensity), envTex(), drift(v), update(), birds }
//   birds = optional flocks of gulls far away: [{ at: [x, y, z] (centre at t = 0), vel: [vx, vy, vz] (m/s), n = 12, spread = 40, size = 1.3, seed = 1 }, ...]
//           (flat shapes with flapping wings in the vertex shader; white when lit from the front, dark silhouettes in backlight). makeBirds(ctx, flocks) is exported too.
// Light states (registered here): sky_polder_day (sun 30 deg, warm, default post of the older engine), sky_cumulus_day (sun 41 deg from behind-left, saturated look with rays).
// Tuning from the URL without code: ?skyp=COVER:.1,FREQ:2 (numbers of the current preset).
// Example: const sky = await build(ctx, { preset: 'cumulus' }); sky.bake('sky_cumulus_day'); ctx.setState('sky_cumulus_day', false, true);   (or world/skies.js 'cumulus_day')
import * as THREE from 'three';
import { envFromDome, storeEnv, addStates, fullPost, SH_SKY } from './sky_kit.js';

const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
addStates({
  sky_polder_day: { sun: D(0.80, 0.50, 0.33), col: [1.0, 0.93, 0.80], I: 4.6, env: 0.9, fog: ['#e7f1fb', 0.0026, '#fffdf4'], night: 0, lamps: 0, sky: ['#2f66c8', '#6faae4', '#3a4a30'], clouds: .4,
    post: fullPost(), shadow: SH_SKY, label: 'polder day: sun 30 deg, warm, soft torn clouds; the plain default look of the older engine' },
  sky_cumulus_day: { sun: D(0.45, 0.66, -0.60), col: [1.0, 0.93, 0.78], I: 5.4, env: 0.62, fog: ['#a9c2e6', 0.0030], night: 0, lamps: 0, sky: ['#2f66c8', '#a7c8ee', '#6f8a4e'], clouds: .4,
    post: fullPost({ aoRad: .9, aoStr: .9, bloom: .34, rays: .34, fogH: .035, fogMax: .93, sat: 1.60, contrast: .56, sharp: .5, expo: 1, split: .7, vig: .16, cs: .34 }), shadow: SH_SKY,
    label: 'fortress day: sun 41 deg, saturated, sun rays when the sun is in front of the camera, cloud shadows' },
});

// ── look numbers (scene linear colours) ──
const BASE = {
  RP: 5,             // "planet radius" in layer heights: small = clumps near the horizon are not squashed into lines, only smaller and denser
  FREQ: 4.6,         // base frequency of the clumps
  ANISO: .88,        // squash along the band axis (less = longer bands)
  G2: .36, G3: .18,  // weights of octaves 2 and 3 (the base has .5): few fine details = edges blurred over tens of pixels
  COVER: .20, SOFT: .26, CORE: .34, AMAX: .93,   // coverage threshold (more = fewer clouds), half width of the soft edge, core ramp, maximum opacity
  RIM: .2, DARKC: .3, MOT: .9,                  // backlight: rim boost, tone of the core; lumps inside a cloud
  WARP: .50, WFREQ: .5, MASK: .38, MFREQ: .23, ROWS: .10, OFX: -3.8, OFY: 7.4,   // tearing, big groups and gaps, rows; pattern offset (composition)
  EMB: 1.5, DELTA: .085,              // strength and step of the relief (shaded underside and far side)
  K1: 11., K2: 30., HAZE: .92,        // horizon -> azure ramp, thickness and strength of the haze band
  GLOW: .38, GG: .78,                 // sun glow (Mie, Henyey-Greenstein): soft, the blue stays
  SPEED: .06, WANG: 233.8,            // wind speed (layer heights per second) and the direction the clouds move (degrees from +X toward +Z)
  SANG: 53.8,                         // band axis (degrees from +X toward +Z)
  ENVK: .30, ENVG: 1.,                // environment map: share of clouds and overall gain
  DISC: 6.,                           // sun disc brightness (mostly outside the frame; seen in water reflections)
  CUK: 2.5, CUM: 13., CUBASE: .045, CUH: .30, CUA: 0,   // cumulus banks above the horizon: frequency along the horizon, along the height, base and largest height of a roll (rad), cover (0 = none)
  DBG: 0,
};
export const PRESETS = {
  polder: { ...BASE },
  // big soft heaps (bigger, rounder clumps) + cumulus banks
  cumulus: { ...BASE, FREQ: 3.3, G2: .40, G3: .24, COVER: .19, SOFT: .20, CORE: .32, MASK: .40, MFREQ: .24, ROWS: .08, SPEED: .03, CUA: .97 },
};
const C = {
  zen: [.0515, .1392, .4731],        // #2f66c8
  mid: [.0811, .2270, .6661],        // #3c81db (azure at about 12 deg)
  hor: [.2232, .4451, .9073],        // #6faae4
  haze: [.678, .9007, 1.36],         // #bcd3ee
  hazeSun: [1.18, 1.10, 1.02],       // haze under the sun: warmer and lighter
  glow: [1.0, .93, .80],
  lit: [2.1213, 2.2560, 2.7335],     // #f4f6fb
  shd: [.4189, .5132, .8211],        // #9fb1d8
  shdC: [.36, .43, .70],             // cloud core in backlight
  ground: [.10, .17, .06],           // ground below the horizon (reflected light), as the default dome
  sunCol: [1.0, .93, .80],
};

const NOISE = /* glsl */`
uvec2 pcg2(uvec2 v){ v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return v; }
vec2 grad2(ivec2 i){ float a = float(pcg2(uvec2(i)).x) * (6.2831853 / 4294967296.); return vec2(cos(a), sin(a)); }
// gradient noise, quintic interpolation, about [-1, 1]; integer hash (no stripes from sin())
float gn(vec2 p){
  vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); ivec2 I = ivec2(i);
  float a = dot(grad2(I), f), b = dot(grad2(I + ivec2(1, 0)), f - vec2(1., 0.)), c = dot(grad2(I + ivec2(0, 1)), f - vec2(0., 1.)), e = dot(grad2(I + ivec2(1, 1)), f - vec2(1., 1.));
  return mix(mix(a, b, u.x), mix(c, e, u.x), u.y) * 1.41;
}
`;
// fog colours of the post (live objects)
const FOGFN = /* glsl */`
uniform vec3 uFogCol, uFogSun;
vec3 fogColor(vec3 V, vec3 sun){ return mix(uFogCol, uFogSun, pow(max(dot(V, sun), 0.), 5.)); }
`;

function makeDome(ctx, P0) {
  const U = { uSun: { value: ctx.sunDir }, uTime: ctx.U.time, uEnv: { value: 0 }, uDrift: { value: 0 }, uFogCol: { value: ctx.post.P.fogCol }, uFogSun: { value: ctx.post.P.fogSun },
    uWind: { value: new THREE.Vector2() }, uRot: { value: new THREE.Matrix3() } };
  for (const k of Object.keys(C)) U['c_' + k] = { value: new THREE.Vector3(...C[k]) };
  for (const k of Object.keys(P0)) U[k] = { value: P0[k] };
  const decl = Object.keys(P0).map(k => `uniform float ${k};`).join(' ') + ' ' + Object.keys(C).map(k => `uniform vec3 c_${k};`).join(' ');
  const mat = new THREE.ShaderMaterial({
    name: 'skyTorn', side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: U,
    vertexShader: /* glsl */`varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz - cameraPosition; vec4 p = projectionMatrix * viewMatrix * w; gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`precision highp float; varying vec3 vW;
      uniform vec3 uSun; uniform float uTime, uEnv, uDrift; uniform vec2 uWind; uniform mat3 uRot; ${decl}
      ${NOISE} ${FOGFN}
      const mat2 ROT = mat2(.8, .6, -.6, .8);
      // an octave smaller than about 2 px fades out smoothly (no flicker near the horizon)
      float lod(float px){ return 1. - smoothstep(.2, .5, px); }
      // clear sky: zenith -> azure -> horizon, haze band, glow around the sun
      vec3 skyGrad(float y, float mu){
        float yc = max(y, 0.);
        vec3 c = mix(mix(c_hor, c_mid, 1. - exp(-yc * K1)), c_zen, smoothstep(.08, .46, yc));
        c += c_glow * ((1. - GG * GG) / pow(1. + GG * GG - 2. * GG * mu, 1.5) * .0795775 * GLOW);
        return mix(c, mix(c_haze, c_hazeSun, pow(max(mu, 0.), 5.)), exp(-yc * K2) * HAZE);
      }
      void main(){
        vec3 d = normalize(vW); float mu = dot(d, uSun), y = d.y; vec3 col;
        // below the horizon: hazy distance (fog colour of the post) -> greenish ground (reflected light)
        if (y < 0.) {
          col = mix(skyGrad(0., mu), fogColor(d, uSun), smoothstep(0., -.012, y));
          gl_FragColor = vec4(mix(col, c_ground, smoothstep(-.02, -.25, y)) * mix(1., ENVG, uEnv), 1.); return;
        }
        vec3 sky = skyGrad(y, mu);
        // cloud layer on a spherical sheet at height 1 (unit = layer height, about 1400 m): perspective toward the horizon + drift with the wind
        float tH = -RP * y + sqrt(RP * RP * y * y + 2. * RP + 1.);
        vec2 q = d.xz * tH + cameraPosition.xz * (1. / 1400.);
        vec2 p = (q - uWind * (uTime + uDrift * 10.)) * FREQ + vec2(OFX, OFY);
        vec2 a = (uRot * vec3(p, 0.)).xy; a.x *= ANISO;
        float px = max(length(dFdx(a)), length(dFdy(a)));
        // tearing of the shapes; changes slowly (the clouds reshape on their way)
        vec2 wq = a * WFREQ + vec2(uTime * .013, -uTime * .008);
        vec2 b = a + vec2(gn(wq + vec2(3.7, 9.2)), gn(wq + vec2(31.4, 47.9))) * WARP;
        vec2 b2 = ROT * b * 2.03 + 17.3, b3 = ROT * b2 * 2.03 + 17.3;
        float lo = .5 * gn(b) * lod(px), hi = G2 * gn(b2) * lod(px * 2.03) + G3 * gn(b3) * lod(px * 4.12);
        float f = lo + hi + gn(p * MFREQ + vec2(11., 5.)) * MASK + gn(vec2(a.x * .3, a.y * 1.25) + 23.) * ROWS;
        // 0 = sun behind the camera, 1 = backlight; in backlight thin edges glow too
        float kb = smoothstep(.15, .8, mu);
        float al = mix(smoothstep(COVER - SOFT, COVER + SOFT, f), smoothstep(COVER - SOFT, COVER + .1 * SOFT, f), kb * RIM) * AMAX;
        // relief: light "from above and from the sun" in the plane of the layer (the nearer side of a clump is its top in the image)
        vec2 vd = normalize(d.xz), rd = vec2(-vd.y, vd.x), sx = normalize(uSun.xz);
        vec2 Ld = normalize(-(abs(dot(sx, vd)) + .45) * vd + dot(sx, rd) * rd);
        vec2 da = (uRot * vec3(Ld * (DELTA * FREQ), 0.)).xy; da.x *= ANISO;
        // + lumps inside the cloud (light tops, lavender hollows)
        float E = (lo - .5 * gn(b + da) * lod(px)) * EMB + hi * MOT;
        // sun behind the camera: white cores, shadow below and on the far side; backlight: light rim, darker centre
        float toneA = clamp(mix(.45, 1., smoothstep(COVER, COVER + SOFT + CORE, f)) + E, 0., 1.);
        float toneC = clamp(mix(1.05, DARKC, smoothstep(COVER - .1 * SOFT, COVER + 1.6 * SOFT, f)) + max(E, 0.) * .9, 0., 1.);
        // the backlit rim is warmer and below burn-out
        vec3 cc = mix(mix(c_shd, c_shdC, kb), c_lit * mix(vec3(1.), vec3(.86, .82, .74), kb), mix(toneA, toneC, kb));
        // near the horizon the clouds fade into the haze
        cc = mix(cc, mix(c_haze, c_hazeSun, pow(max(mu, 0.), 5.)), exp(-y * 7.) * .85);
        al *= smoothstep(0., .05, y);
        // cumulus banks above the horizon: rolls with a flat base and a bumpy top; noise in polar coordinates (azimuth around a circle, height along the radius) = no seam
        if (CUA > .001) {
          float el = asin(clamp(y, 0., 1.)); vec2 hz = normalize(d.xz + 1e-5); vec2 cp = hz * (CUK + el * CUM) + vec2(4.3, 9.1);
          float c1 = gn(cp), c2 = gn(cp * 2.07 + 13.1), c3 = gn(cp * 4.3 + 5.7), c4 = gn(cp * 8.9 + 2.2);
          float grp = smoothstep(-.3, .3, gn(hz * CUK * .55 + 7.7)), topE = CUBASE + CUH * grp * (.5 + .5 * (c1 * .5 + .5)), edge = (c2 * .5 + c3 * .28 + c4 * .14) * CUH * .36;
          float cuA = smoothstep(topE + edge + .010, topE + edge - .014, el) * smoothstep(CUBASE - .02 + edge * .12, CUBASE + .012 + edge * .12, el) * CUA;
          // relief: light from the sun side and from above
          vec2 tg = vec2(-hz.y, hz.x); float sd = dot(tg, normalize(uSun.xz + 1e-5)); vec2 off = (tg * sd * .9 + hz * .55) * .16;
          float cE = (c2 * .5 + c3 * .28) - (gn((cp + off) * 2.07 + 13.1) * .5 + gn((cp + off) * 4.3 + 5.7) * .28);
          float cT = clamp(.30 + .62 * smoothstep(0., 1., (el - CUBASE) / max(topE - CUBASE, .02)) + cE * 1.5 + c4 * .08, 0., 1.);
          vec3 cuC = mix(c_shd * vec3(.92, .96, 1.04), c_lit, cT); cuC = mix(cuC, mix(c_haze, c_hazeSun, pow(max(mu, 0.), 5.)), exp(-y * 9.) * .6);
          cc = mix(cc, cuC, cuA); al = al + (1. - al) * cuA;
        }
        if (DBG > .5) { gl_FragColor = vec4(vec3(-log(1. - al * .9)), 1.); return; }
        // environment light: clouds damped
        if (uEnv > .5) col = mix(sky, cc, al * ENVK) * ENVG;
        else {
          // mix in tone-mapped space: soft edges, nothing burns out
          col = -log(1. - mix(1. - exp(-sky), 1. - exp(-cc), al));
          col += c_sunCol * (smoothstep(.99975, .99992, mu) * DISC * (1. - al));
        }
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  // environment mode whenever the dome is drawn outside the main scene (PMREM)
  mat.onBeforeRender = (renderer, scene) => { U.uEnv.value = scene === ctx.scene ? 0 : 1; mat.uniformsNeedUpdate = true; };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
  dome.scale.setScalar(3000); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'skyTorn'; dome.onBeforeRender = (r, s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); };
  return { dome, U };
}

// ── BIRDS: flat gulls (two wing panels per side + body); flapping and flight are functions of time ─
export function makeBirds(ctx, flocks = []) {
  const pos = [], kk = [];
  // k: 0 = body / wing root, 1 = wrist, 2 = wing tip
  const tri = (...v) => { for (const [x, y, z, k] of v) { pos.push(x, y, z); kk.push(k); } };
  for (const s of [-1, 1]) {
    // inner panel
    tri([0, 0, .09, 0], [0, 0, -.07, 0], [.24 * s, 0, .10, 1]); tri([0, 0, -.07, 0], [.24 * s, 0, -.03, 1], [.24 * s, 0, .10, 1]);
    // outer panel
    tri([.24 * s, 0, .10, 1], [.24 * s, 0, -.03, 1], [.5 * s, 0, -.05, 2]);
  }
  // body
  tri([0, 0, .17, 0], [.035, 0, .02, 0], [-.035, 0, .02, 0]); tri([.035, 0, .02, 0], [0, 0, -.18, 0], [-.035, 0, .02, 0]);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(kk, 1));
  const aP = [], aV = [], aF = [];
  for (const F of flocks) { const R = ctx.util.rng(672 + (F.seed || 1) * 97), n = F.n ?? 12, sp = F.spread ?? 40, v = F.vel || [-2.5, 0, -8.5], c = F.at || [200, 50, 0];
    for (let i = 0; i < n; i++) { aP.push(c[0] + (R() - .5) * sp, c[1] + (R() - .5) * sp * .4, c[2] + (R() - .5) * sp); aV.push(v[0] + (R() - .5) * 1.2, v[1] + (R() - .5) * .5, v[2] + (R() - .5) * 1.6);
      aF.push(R() * 6.28, 2.5 + R() * .9, (F.size ?? 1.3) * (.9 + R() * .25), .5 + R() * .25); } }
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(aP), 3)); g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(aV), 3));
  g.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(aF), 4)); g.instanceCount = aP.length / 3;
  const m = new THREE.ShaderMaterial({ name: 'birds', side: THREE.DoubleSide, uniforms: { uTime: ctx.U.time, uSun: { value: ctx.sunDir } },
    vertexShader: /* glsl */`attribute float aK; attribute vec3 aP, aV; attribute vec4 aF; uniform float uTime; uniform vec3 uSun; varying float vLit;
      void main(){
        float ph = aF.x + uTime * aF.y * 6.2832, amp = aF.w * (.72 + .28 * sin(uTime * .9 + aF.x * 3.)), sd = sign(position.x);
        // inner panel and the delayed tip
        float t1 = amp * sin(ph), t2 = amp * 1.35 * sin(ph - .9);
        vec3 l = position; float th = 0.;
        if (aK > .5) { l.x = sd * .24 * cos(t1); l.y = .24 * sin(t1); th = t1; }
        if (aK > 1.5) { l.x += sd * .26 * cos(t2); l.y += .26 * sin(t2); th = t2; }
        vec3 fw = normalize(vec3(aV.x, 0., aV.z)), rt = vec3(-fw.z, 0., fw.x), up = vec3(0., 1., 0.);
        // flight + light bobbing
        vec3 c = aP + aV * uTime + up * (sin(uTime * 1.3 + aF.x) * .35 - .05 * sin(ph));
        // span about 1.9-2.3 m (a bit larger than a real gull, so it reads from 200 m)
        vec3 w = c + (rt * l.x + up * l.y + fw * l.z) * (aF.z * 1.5);
        // the side facing the camera
        vec3 n = normalize(rt * (-sd * sin(th)) + up * cos(th)); n *= sign(dot(n, cameraPosition - w));
        // sun behind the camera: light belly; backlight: dark silhouette
        vLit = clamp(max(dot(n, uSun) * 1.5 + .12, 0.) + .55 * max(-dot(normalize(w - cameraPosition), uSun), 0.), 0., 1.);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: /* glsl */`precision highp float; varying float vLit;
      void main(){ gl_FragColor = vec4(mix(vec3(.13, .15, .21), vec3(1.5, 1.5, 1.45), vLit), 1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'birds'; return o;
}

export async function build(ctx, { preset = 'polder', birds = null } = {}) {
  const ov = {}; if (ctx.Q.get('skyp')) for (const kv of ctx.Q.get('skyp').split(',')) { const [k, v] = kv.split(':'); if (k in BASE && isFinite(+v)) ov[k] = +v; }
  const { dome, U } = makeDome(ctx, BASE); ctx.scene.add(dome); ctx.defaultDome.visible = false;
  const rad = THREE.MathUtils.degToRad;
  const apply = (A, B = A, k = 0) => { for (const n of Object.keys(BASE)) U[n].value = ov[n] ?? (A[n] + (B[n] - A[n]) * k);
    const wa = rad(U.WANG.value), sa = rad(U.SANG.value); U.uWind.value.set(Math.cos(wa) * U.SPEED.value, Math.sin(wa) * U.SPEED.value);
    U.uRot.value.set(Math.cos(sa), Math.sin(sa), 0, -Math.sin(sa), Math.cos(sa), 0, 0, 0, 1); };
  let key = PRESETS[preset] ? preset : 'polder';
  const api = { dome, U, presets: PRESETS, get key() { return key; },
    set(k) { const S = PRESETS[k]; if (!S) return; apply(S); key = k; },
    blend(a, b, u) { const A = PRESETS[a], B = PRESETS[b]; if (!A || !B) return; const k = Math.min(1, Math.max(0, u)); apply(A, B, k); key = k < .5 ? a : b; },
    // environment light of the current look as a PMREM texture (the material switches to environment mode by itself outside the main scene)
    envTex() { return envFromDome(ctx, dome); },
    bake(name, intensity) { const t = storeEnv(ctx, name, api.envTex()); ctx.scene.environment = t; if (intensity != null) ctx.scene.environmentIntensity = intensity; return t; },
    drift(v) { U.uDrift.value = v; }, update() {} };
  if (birds && birds.length) ctx.scene.add(api.birds = makeBirds(ctx, birds));
  api.set(key);
  return api;
}
