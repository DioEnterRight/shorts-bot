// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky_plain.js: sky family "plain" of the sky library (world/skies.js): a soft dome with a horizon -> middle -> zenith gradient, a glow around the sun,
// the sun disc and soft clouds (cirrus streaks + fbm heaps projected on a plane), the first sky of the depot, town, hill and mountain films.
// Look per preset: lavender (pale lavender top, warm peach horizon, strong glow behind a hill, no heaps), summer, hill (saturated blue, pale horizon, big soft heaps),
// gold (golden hour), grey (even overcast with a pale disc and cirrus bands), drizzle (dark slate sky with a lighter band at the horizon, no disc).
// Colours are LINEAR (HDR), post tone-maps them. uSun = the live ctx.sunDir. Below the horizon the main view shows the horizon colour (haze); the environment light sees a darker warm ground.
// build(ctx, { preset = 'lavender' }) -> { dome, U, presets, key, set(key), blend(a, b, u), bake(name, intensity), envTex(), drift(v), update() }
//   PRESETS[key] = { zen, mid, hor, glow, glowAmt, cloudLit, cloudSh, cover (0-1 heaps), cirrus (0-1 streaks), disc (sun disc size), soft (edge softness, default 1), scale (cloud scale, default 1) }
// Light states to pair with (pack): lavender -> yard, summer -> summer, hill -> hill, gold -> hillgold, grey -> grey, drizzle -> drizzle.
// Example: const sky = await build(ctx, { preset: 'hill' }); sky.bake('hill'); ctx.setState('hill', false, true);   (or through world/skies.js: preset 'hill_day')
import * as THREE from 'three';
import { envFromDome, storeEnv } from './sky_kit.js';

const c3 = (r, g, b) => new THREE.Color(r, g, b);
export const PRESETS = {
  // depot morning: pale lavender top, warm peach horizon, strong glow behind the hill, no heaps
  lavender: { zen: c3(.20, .32, 1.08), mid: c3(.56, .68, 1.42), hor: c3(1.60, 1.32, 1.24), glow: c3(2.0, 1.5, 1.0), glowAmt: .3, cloudLit: c3(1.5, 1.35, 1.3), cloudSh: c3(.55, .55, .8), cover: .0, cirrus: .07, disc: 30 },
  summer: { zen: c3(.06, .22, .80), mid: c3(.22, .46, 1.05), hor: c3(.78, .98, 1.35), glow: c3(1.6, 1.4, 1.0), glowAmt: .5, cloudLit: c3(2.3, 2.25, 2.2), cloudSh: c3(.52, .58, .86), cover: .42, cirrus: .1, disc: 30 },
  // hill line: saturated blue top, pale horizon, big white heaps
  hill: { zen: c3(.06, .21, .80), mid: c3(.17, .40, 1.02), hor: c3(.66, .80, 1.14), glow: c3(1.7, 1.4, .95), glowAmt: .5, cloudLit: c3(1.66, 1.62, 1.56), cloudSh: c3(.46, .53, .86), cover: .4, cirrus: .04, disc: 30, soft: .34, scale: .6 },
  // hill line, golden hour
  gold: { zen: c3(.05, .10, .40), mid: c3(.40, .34, .48), hor: c3(1.75, .98, .46), glow: c3(2.6, 1.5, .6), glowAmt: .9, cloudLit: c3(2.0, 1.35, .8), cloudSh: c3(.46, .3, .44), cover: .36, cirrus: .1, disc: 30, soft: .4, scale: .6 },
  // line over three hills: grey morning = even overcast with a pale sun disc and cirrus bands; drizzle = dark slate sky with a lighter band at the horizon, no disc
  grey: { zen: c3(.40, .43, .49), mid: c3(.47, .50, .56), hor: c3(.62, .64, .69), glow: c3(1.4, 1.3, 1.15), glowAmt: .15, cloudLit: c3(.95, .96, 1.0), cloudSh: c3(.50, .53, .60), cover: .0, cirrus: .55, disc: 5 },
  drizzle: { zen: c3(.20, .25, .36), mid: c3(.36, .42, .54), hor: c3(.80, .84, .90), glow: c3(.9, .9, .95), glowAmt: .15, cloudLit: c3(.62, .66, .76), cloudSh: c3(.20, .23, .32), cover: .6, cirrus: .2, disc: 1 },
};
const COLS = ['zen', 'mid', 'hor', 'glow', 'cloudLit', 'cloudSh'], UC = { zen: 'uZen', mid: 'uMid', hor: 'uHor', glow: 'uGlow', cloudLit: 'uLit', cloudSh: 'uSh' };

export async function build(ctx, { preset = 'lavender' } = {}) {
  const S0 = PRESETS[preset] || PRESETS.lavender, U = { uSun: { value: ctx.sunDir }, uTime: ctx.U.time, uEnv: { value: 0 }, uDrift: { value: 0 },
    uZen: { value: S0.zen.clone() }, uMid: { value: S0.mid.clone() }, uHor: { value: S0.hor.clone() }, uGlow: { value: S0.glow.clone() }, uGlowAmt: { value: S0.glowAmt },
    uLit: { value: S0.cloudLit.clone() }, uSh: { value: S0.cloudSh.clone() }, uCover: { value: S0.cover }, uCirrus: { value: S0.cirrus }, uDisc: { value: S0.disc }, uSoft: { value: S0.soft ?? 1 }, uScale: { value: S0.scale ?? 1 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uSun, uZen, uMid, uHor, uGlow, uLit, uSh; uniform float uTime, uEnv, uGlowAmt, uCover, uCirrus, uDisc, uSoft, uScale, uDrift;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), cs = dot(d, normalize(uSun));
        vec3 c = mix(uHor, uMid, smoothstep(0., .22, y)); c = mix(c, uZen, smoothstep(.16, .85, y));
        // glow around the sun: a wide warm one + a narrow hot one; stronger near the horizon
        float az = max(dot(normalize(d.xz), normalize(uSun.xz)), 0.);
        c += uGlow * uGlowAmt * (pow(max(cs, 0.), 6.) * .55 + pow(max(cs, 0.), 60.) * 1.4 + pow(az, 5.) * exp(-y * 7.) * .5);
        // sun disc (main view only)
        if (uEnv < .5) c += vec3(60., 46., 26.) * smoothstep(1. - .00004 * uDisc, 1. - .00002 * uDisc, cs);
        // clouds: projection on a plane at height 1
        if (d.y > .015) { vec2 q = d.xz / (d.y + .08) * uScale + vec2(uDrift * .05, 0.);
          float ci = fbm(q * vec2(.55, 2.2) + vec2(uTime * .004, 3.)) * fbm(q * 1.3 + 9.); float cir = smoothstep(.20, .46, ci) * uCirrus * smoothstep(.02, .3, d.y);
          float cu = fbm(q * .9 + vec2(uTime * .006, 0.)); float cov = smoothstep(1. - uCover - .12 * uSoft, 1. - uCover + .16 * uSoft, cu + fbm(q * 3.1) * .25) * step(.001, uCover) * smoothstep(.02, .22, d.y);
          float lit = clamp(.35 + .65 * pow(max(cs, 0.), 2.) + (cu - .5) * .9, 0., 1.);
          vec3 cc = mix(uSh, uLit, lit); c = mix(c, mix(c, uLit, .55), cir * .8); c = mix(c, cc, cov * (uEnv > .5 ? .6 : 1.)); }
        // below the horizon: the main view keeps the horizon colour (haze); the environment light sees a darker warm ground
        if (d.y < 0.) c = mix(uHor * mix(1., .8, uEnv), uHor * vec3(.30, .26, .30), smoothstep(0., -.3, d.y) * uEnv);
        gl_FragColor = vec4(c, 1.); }` }));
  dome.scale.setScalar(3000); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'skyPlain'; dome.onBeforeRender = (r, s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); }; ctx.scene.add(dome); ctx.defaultDome.visible = false;
  let key = PRESETS[preset] ? preset : 'lavender';
  const apply = (A, B, k) => { for (const c of COLS) U[UC[c]].value.copy(A[c]).lerp(B[c], k); const F = (a, b) => a + (b - a) * k;
    U.uGlowAmt.value = F(A.glowAmt, B.glowAmt); U.uCover.value = F(A.cover, B.cover); U.uCirrus.value = F(A.cirrus, B.cirrus); U.uDisc.value = F(A.disc, B.disc);
    U.uSoft.value = F(A.soft ?? 1, B.soft ?? 1); U.uScale.value = F(A.scale ?? 1, B.scale ?? 1); };
  const api = { dome, U, presets: PRESETS, get key() { return key; },
    set(k) { const S = PRESETS[k]; if (!S) return; apply(S, S, 0); key = k; },
    blend(a, b, u) { const A = PRESETS[a], B = PRESETS[b]; if (!A || !B) return; const k = Math.min(1, Math.max(0, u)); apply(A, B, k); key = k < .5 ? a : b; },
    // environment light of the current look (no disc, weaker clouds) as a PMREM texture
    envTex() { U.uEnv.value = 1; const t = envFromDome(ctx, dome); U.uEnv.value = 0; return t; },
    // bakes the current look with the current sun into ctx.envs[name] and makes it the scene environment
    bake(name, intensity) { const t = storeEnv(ctx, name, api.envTex()); ctx.scene.environment = t; if (intensity != null) ctx.scene.environmentIntensity = intensity; return t; },
    drift(v) { U.uDrift.value = v; }, update() {} };
  api.set(key);
  return api;
}
