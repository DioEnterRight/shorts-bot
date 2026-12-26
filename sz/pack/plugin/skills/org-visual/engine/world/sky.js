// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky.js: night sky dome with a big bright moon. Same construction as sky_simple.js (three rows of painted cloud heaps, cirrus, horizon -> zenith gradient) plus a large moon disc
// with maria and limb darkening in the direction moon.dir, a soft glow around it, stars and clouds lit by the moon (silver rim near it). SKIES = { moon, moonlow }.
// build(ctx, { state = 'moon', moonDir }) -> { dome, U, moonDir (Vector3, direction TO the moon, read every frame), set(name), bake(name, intensity), drift(v), update() }.
// Moon parameters: moonR = angular radius of the disc in degrees (default 3.1: bigger than the real 0.25 for readability; U.uMoonR in rad), moonCol = disc color (HDR), halo = glow strength, stars = star strength.
// When baking the environment light (bake) the disc, the stars and the sharp glow are left out (no hot spot in the PMREM). Colors are LINEAR (HDR); post tone-maps them.
import * as THREE from 'three';

const c3 = (r, g, b) => new THREE.Color(r, g, b);
export const SKIES = {
  // moonlit night: saturated blue (the night stays bright), lighter near the horizon, clouds silver on the moon side and blue in the shadow
  moon: { zen: c3(.016, .036, .15), mid: c3(.045, .095, .29), hor: c3(.12, .19, .43), glow: c3(.50, .62, 1.0), glowAmt: .55,
    cloudLit: c3(.46, .54, .84), cloudSh: c3(.085, .11, .23), rim: c3(1.25, 1.35, 1.75), base: c3(.16, .19, .36), baseAmt: .35, cover: .40, cirrus: .07, haze: .32, seed: 5.9,
    moonCol: c3(1.58, 1.66, 1.82), moonR: 3.1, halo: 1.0, stars: 1.0 },   // round 2: cooler disc (the warm highlights of the post would otherwise turn it yellow)
};
SKIES.moonlow = { ...SKIES.moon, cover: .28, seed: 2.7 };   // fewer clouds (shot with the moon low)

// build: adds the dome (radius 3000, follows the camera position) to ctx.scene and hides ctx.defaultDome; moonDir = Vector3, direction TO the moon (default: 48° elevation toward -Z)
export async function build(ctx, { state = 'moon', moonDir = null } = {}) {
  const S0 = SKIES[state] || SKIES.moon, MD = moonDir || new THREE.Vector3(-.05, .74, -.67).normalize();
  const U = { uMoon: { value: MD }, uTime: ctx.U.time, uEnv: { value: 0 }, uDrift: { value: 0 }, uSeed: { value: +(ctx.Q.get('skySeed') || S0.seed || 3.7) },
    uZen: { value: S0.zen.clone() }, uMid: { value: S0.mid.clone() }, uHor: { value: S0.hor.clone() }, uGlow: { value: S0.glow.clone() }, uGlowAmt: { value: S0.glowAmt },
    uLit: { value: S0.cloudLit.clone() }, uSh: { value: S0.cloudSh.clone() }, uRim: { value: S0.rim.clone() }, uBase: { value: S0.base.clone() }, uBaseAmt: { value: S0.baseAmt },
    uCover: { value: S0.cover }, uCirrus: { value: S0.cirrus }, uHaze: { value: S0.haze },
    uMoonCol: { value: S0.moonCol.clone() }, uMoonR: { value: S0.moonR * Math.PI / 180 }, uHalo: { value: S0.halo }, uStars: { value: S0.stars } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 vD;
      uniform vec3 uMoon, uZen, uMid, uHor, uGlow, uLit, uSh, uRim, uBase, uMoonCol; uniform float uTime, uEnv, uGlowAmt, uCover, uCirrus, uDrift, uSeed, uBaseAmt, uHaze, uMoonR, uHalo, uStars;
      float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn3(p); p = p * 2.02 + 3.1; a *= .5; } return s / .9375; }
      float bil3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * abs(vn3(p) * 2. - 1.); p = p * 2.13 + 5.7; a *= .5; } return 1. - s / .9375; }
      // row of heaps (as in sky_simple.js); the light source is the moon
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
        col += uRim * edge * pow(max(cs, 0.), 6.) * .9 + uRim * .25 * pow(max(cs, 0.), 40.);   // silver rim near the moon
        return vec4(col, a);
      }
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 mo = normalize(uMoon); float cs = dot(d, mo), ang = acos(clamp(cs, -1., 1.));
        vec3 c = mix(uHor, uMid, smoothstep(0., .24, y)); c = mix(c, uZen, smoothstep(.16, .85, y));
        float azS = max(dot(normalize(d.xz + 1e-5), normalize(mo.xz + 1e-5)), 0.);
        // moon glow: a wide soft one + a narrower bright one (only the wide one when baking the environment)
        c += uGlow * uGlowAmt * (exp(-ang * 2.4) * .55 + pow(azS, 6.) * exp(-y * 6.) * .25);
        if (uEnv < .5) c += uGlow * uHalo * (exp(-ang * 11.) * .55 + exp(-ang * 30.) * .55);
        vec3 sky = c;
        // stars: direction cells; brightness and size are random, fading near the horizon and near the moon
        if (uEnv < .5 && uStars > 0. && d.y > .02) { vec3 sp = d * 260.; vec3 ce = floor(sp); float hs = h31(ce + 11.3);
          if (hs > .962) { vec3 o = ce + .15 + .7 * vec3(h31(ce + 1.3), h31(ce + 2.1), h31(ce + 3.7)); float dd = length(sp - o), br = .35 + 1.6 * pow(h31(ce + 5.9), 3.);
            float st = br * exp(-dd * dd * 9.) * smoothstep(.02, .22, d.y) * smoothstep(.10, .32, ang) * uStars;
            c += mix(vec3(.75, .85, 1.25), vec3(1.25, 1.1, .85), h31(ce + 7.7)) * st; } }
        if (d.y > .0) { float az = atan(d.z, d.x) + uDrift * .012 + uTime * .0012, el = asin(clamp(d.y, 0., 1.)), aS = pow(azS, 3.);
          float ci = fbm3(vec3(cos(az) * 3., sin(az) * 3., el * 14.)) * fbm3(vec3(cos(az) * 1.4 + 9., sin(az) * 1.4, el * 5.));
          c = mix(c, mix(c, uLit, .5), smoothstep(.20, .46, ci) * uCirrus * smoothstep(.25, .6, el));
          float sdx = clamp(sin(atan(mo.z, mo.x) - atan(d.z, d.x)) * 2.5, -1., 1.), ek = (uEnv > .5 ? .6 : 1.);
          vec4 r1 = row(az, el, .03, .10, 16., 1., cs, aS, uCover + .14, sdx);
          c = mix(c, mix(r1.rgb, sky, uHaze + .2), r1.a * ek);
          vec4 r2 = row(az + .7, el, .14, .20, 9., 2., cs, aS, uCover, sdx);
          c = mix(c, mix(r2.rgb, sky, uHaze * .45), r2.a * ek);
          vec4 r3 = row(az + 2.1, el, .44, .30, 6., 3., cs, aS, uCover - .08, sdx);
          c = mix(c, r3.rgb, r3.a * ek); }
        // moon: disc with maria, darkened limb and a smoothed edge; clouds in front of it partly show through
        if (uEnv < .5) { vec3 mx = normalize(cross(mo, vec3(0., 1., 0.))), my = cross(mx, mo); float sr = sin(uMoonR);
          vec2 q = vec2(dot(d, mx), dot(d, my)) / sr; float r = length(q);
          if (cs > 0. && r < 1.04) { float mu = sqrt(max(1. - r * r, 0.)), mar = smoothstep(.48, .66, fbm3(vec3(q * 2.3, 4.2))) * .55 + smoothstep(.55, .75, fbm3(vec3(q * 5.1 + 3., 1.7))) * .25;
            float cr = smoothstep(.62, .7, vn3(vec3(q * 11., 9.))) * .12;
            vec3 mc = uMoonCol * (.80 + .20 * mu) * (1. - mar * .42 - cr);
            float k = smoothstep(1.02, .985, r); vec3 under = c; c = mix(c, mc + (c - sky) * .35, k); } }
        if (d.y < 0.) c = mix(uHor * .95, uHor * vec3(.75, .8, .95), smoothstep(0., -.3, d.y));   // below the horizon: snowy ground (the reflection into the PMREM is light, not black)
        gl_FragColor = vec4(c, 1.); }` }));
  dome.scale.setScalar(3000); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'sky'; ctx.scene.add(dome); ctx.defaultDome.visible = false;
  dome.onBeforeRender = (r, s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); };
  const api = { dome, U, moonDir: MD,
    set(name) { const S = SKIES[name]; if (!S) return; U.uZen.value.copy(S.zen); U.uMid.value.copy(S.mid); U.uHor.value.copy(S.hor); U.uGlow.value.copy(S.glow); U.uGlowAmt.value = S.glowAmt;
      U.uLit.value.copy(S.cloudLit); U.uSh.value.copy(S.cloudSh); U.uRim.value.copy(S.rim); U.uBase.value.copy(S.base); U.uBaseAmt.value = S.baseAmt;
      U.uCover.value = S.cover; U.uCirrus.value = S.cirrus; U.uHaze.value = S.haze; U.uSeed.value = +(ctx.Q.get('skySeed') || S.seed || 3.7);
      U.uMoonCol.value.copy(S.moonCol); U.uMoonR.value = S.moonR * Math.PI / 180; U.uHalo.value = S.halo; U.uStars.value = S.stars; },
    // bakes the dome into the environment light (no disc, stars or sharp glow) -> ctx.envs[name]
    bake(name, intensity) { U.uEnv.value = 1; const p = dome.position.clone(); dome.position.set(0, 0, 0); dome.updateMatrixWorld(); ctx.setEnvironmentFrom(dome, intensity); dome.position.copy(p); U.uEnv.value = 0; ctx.envs[name] = ctx.scene.environment; return ctx.scene.environment; },
    drift(v) { U.uDrift.value = v; }, update() {} };
  return api;
}

// demo ?m=world/sky: sky with the moon (t = 0 looking at the moon, 1 up, 2 sideways)
export async function demo(ctx) {
  const sky = await build(ctx); ctx.setState('moon', false, true); sky.set('moon'); sky.bake('moon'); ctx.setState('moon', false, true);
  const V = [[[0, 2, 0], [0, 2 + Math.tan(48 * Math.PI / 180) * 10, -10], 60], [[0, 2, 0], [0, 30, -4], 70], [[0, 2, 0], [10, 6, -2], 60]];
  return { dur: 3, update(t) { const v = V[Math.max(0, Math.min(2, Math.floor(t + 1e-4)))]; ctx.setCam(v[0], v[1], v[2]); } };
}
