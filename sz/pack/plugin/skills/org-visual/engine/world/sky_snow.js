// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky_snow.js: sky family "snow" of the sky library (world/skies.js): the painted cumulus dome of world/sky_simple.js (three rows of rounded heaps,
// cirrus, glow and sun disc) over SNOW: below the horizon a light snow tone, so the environment light is not dark from below. The dome follows the camera.
//   dawn: pink-gold horizon at the sun in the east, violet-blue zenith, heaps with pink bellies and gold rims
//   day:  cobalt winter sky, white heaps, bright sun about 25 deg
// Colours are LINEAR (HDR), post tone-maps them. The sun = ctx.sunDir, read every frame (a set may move it along an arc).
// build(ctx, { preset = 'day' }) -> { dome, U, presets, key, set(key), blend(a, b, u), bake(name, intensity), envTex(), drift(v), update() }
// Light states to pair with (pack): dawn -> dawn, day -> day.
// Example: const sky = await build(ctx, { preset: 'dawn' }); sky.bake('dawn'); ctx.setState('dawn', false, true);   (or through world/skies.js: 'snow_dawn')
import * as THREE from 'three';
import { envFromDome, storeEnv } from './sky_kit.js';

const c3 = (r, g, b) => new THREE.Color(r, g, b);
export const PRESETS = {
  dawn: { zen: c3(.11, .17, .60), mid: c3(.46, .42, .86), hor: c3(1.85, 1.08, .70), glow: c3(2.7, 1.45, .62), glowAmt: .78,
    cloudLit: c3(2.05, 1.30, .98), cloudSh: c3(.50, .42, .80), rim: c3(3.2, 1.9, .9), base: c3(1.95, .98, .72), baseAmt: .7, cover: .34, cirrus: .16, disc: 36, haze: .34, seed: 4.4,
    ground: c3(.86, .78, .86) },
  day: { zen: c3(.035, .17, .80), mid: c3(.11, .37, 1.10), hor: c3(.60, .84, 1.32), glow: c3(1.5, 1.38, 1.12), glowAmt: .3,
    cloudLit: c3(2.35, 2.30, 2.22), cloudSh: c3(.56, .66, 1.02), rim: c3(.6, .6, .55), base: c3(.62, .70, 1.0), baseAmt: 0, cover: .42, cirrus: .1, disc: 30, haze: .28, seed: 4.4,
    ground: c3(.92, .97, 1.08) },
};
const KEYS = ['zen', 'mid', 'hor', 'glow', 'cloudLit', 'cloudSh', 'rim', 'base', 'ground'], NUMS = ['glowAmt', 'baseAmt', 'cover', 'cirrus', 'disc', 'haze'];
const UK = { zen: 'uZen', mid: 'uMid', hor: 'uHor', glow: 'uGlow', cloudLit: 'uLit', cloudSh: 'uSh', rim: 'uRim', base: 'uBase', ground: 'uGround', glowAmt: 'uGlowAmt', baseAmt: 'uBaseAmt', cover: 'uCover', cirrus: 'uCirrus', disc: 'uDisc', haze: 'uHaze' };

export async function build(ctx, { preset = 'day' } = {}) {
  const S0 = PRESETS[preset] || PRESETS.day;
  const U = { uSun: { value: ctx.sunDir }, uTime: ctx.U.time, uEnv: { value: 0 }, uDrift: { value: 0 }, uSeed: { value: +(ctx.Q.get('skySeed') || S0.seed) } };
  for (const k of KEYS) U[UK[k]] = { value: S0[k].clone() }; for (const k of NUMS) U[UK[k]] = { value: S0[k] };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 vD;
      uniform vec3 uSun, uZen, uMid, uHor, uGlow, uLit, uSh, uRim, uBase, uGround; uniform float uTime, uEnv, uGlowAmt, uCover, uCirrus, uDisc, uDrift, uSeed, uBaseAmt, uHaze;
      float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn3(p); p = p * 2.02 + 3.1; a *= .5; } return s / .9375; }
      float bil3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * abs(vn3(p) * 2. - 1.); p = p * 2.13 + 5.7; a *= .5; } return 1. - s / .9375; }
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
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), cs = dot(d, normalize(uSun));
        vec3 c = mix(uHor, uMid, smoothstep(0., .24, y)); c = mix(c, uZen, smoothstep(.16, .85, y));
        float azS = max(dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5)), 0.);
        c += uGlow * uGlowAmt * (pow(max(cs, 0.), 6.) * .55 + pow(max(cs, 0.), 60.) * 1.4 + pow(azS, 5.) * exp(-y * 7.) * .5);
        vec3 sky = c;
        if (uEnv < .5) c += vec3(60., 46., 26.) * smoothstep(1. - .00004 * uDisc, 1. - .00002 * uDisc, cs);
        if (d.y > .0) { float az = atan(d.z, d.x) + uDrift * .012 + uTime * .0012, el = asin(clamp(d.y, 0., 1.)), aS = pow(azS, 3.);
          float ci = fbm3(vec3(cos(az) * 3., sin(az) * 3., el * 14.)) * fbm3(vec3(cos(az) * 1.4 + 9., sin(az) * 1.4, el * 5.));
          c = mix(c, mix(c, uLit, .5), smoothstep(.20, .46, ci) * uCirrus * smoothstep(.25, .6, el));
          vec3 sn = normalize(uSun); float sdx = clamp(sin(atan(sn.z, sn.x) - atan(d.z, d.x)) * 2.5, -1., 1.), ek = (uEnv > .5 ? .6 : 1.);
          vec4 r1 = row(az, el, .03, .10, 16., 1., cs, aS, uCover + .14, sdx);
          c = mix(c, mix(r1.rgb, sky, uHaze + .2), r1.a * ek);
          vec4 r2 = row(az + .7, el, .14, .20, 9., 2., cs, aS, uCover, sdx);
          c = mix(c, mix(r2.rgb, sky, uHaze * .45), r2.a * ek);
          vec4 r3 = row(az + 2.1, el, .44, .30, 6., 3., cs, aS, uCover - .08, sdx);
          c = mix(c, r3.rgb, r3.a * ek); }
        // below the horizon: light snow ground (so the environment light is not black from below)
        if (d.y < 0.) c = mix(uHor * .9, uGround, smoothstep(0., -.3, d.y));
        gl_FragColor = vec4(c, 1.); }` }));
  dome.scale.setScalar(3000); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'skySnow'; ctx.scene.add(dome); ctx.defaultDome.visible = false;
  dome.onBeforeRender = (r, s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); };
  let key = PRESETS[preset] ? preset : 'day';
  const apply = (A, B, u) => { for (const k of KEYS) U[UK[k]].value.copy(A[k]).lerp(B[k], u); for (const k of NUMS) U[UK[k]].value = A[k] + (B[k] - A[k]) * u; };
  const api = { dome, U, presets: PRESETS, get key() { return key; },
    set(k) { const S = PRESETS[k]; if (!S) return; apply(S, S, 0); U.uSeed.value = +(ctx.Q.get('skySeed') || S.seed); key = k; },
    blend(a, b, u) { const A = PRESETS[a], B = PRESETS[b]; if (!A || !B) return; const k = Math.min(1, Math.max(0, u)); apply(A, B, k); key = k < .5 ? a : b; },
    // environment light of the current look (no disc, weaker clouds, snow below) as a PMREM texture
    envTex() { U.uEnv.value = 1; const t = envFromDome(ctx, dome); U.uEnv.value = 0; return t; },
    bake(name, intensity) { const t = storeEnv(ctx, name, api.envTex()); ctx.scene.environment = t; if (intensity != null) ctx.scene.environmentIntensity = intensity; return t; },
    drift(v) { U.uDrift.value = v; }, update() {} };
  api.set(key);
  return api;
}
