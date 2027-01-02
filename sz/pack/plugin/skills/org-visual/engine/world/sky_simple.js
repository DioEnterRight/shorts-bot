// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky_simple.js: procedural painted sky dome: big rounded cumulus heaps, fine cirrus, horizon -> zenith gradient and sun glow. A pure function of time; colors are LINEAR (HDR), post tone-maps them.
// build(ctx, { state = 'mid' }) -> { dome, U, set(name), bake(name, intensity), blend(a, b, u), drift(v), update() }. SKIES = presets: spring, mid, gold (= yard), office, summer, dawn, night, snight, autumn, frost.
// Typical use: const sky = await build(ctx); sky.set('gold'); sky.bake('gold') (stores the sky light in ctx.envs.gold, so ctx.setState('gold') uses it); sky.blend(a, b, u) mixes two presets; sky.drift(v) moves the clouds.
// Clouds: big rounded heaps with flat bases in three rows above the horizon (polar coordinates azimuth x elevation, no seam), a lit cream top, violet shadow, a glowing rim in backlight and warm bellies near the sun.
// Preset fields: zen / mid / hor = zenith / middle / horizon color, glow + glowAmt = sun glow color and strength, cloudLit / cloudSh / rim / base (+ baseAmt) = lit top / shadow side / backlit rim / warm underside, cover 0-1, cirrus 0-1, disc = sun disc size, haze, seed.
import * as THREE from 'three';

const c3 = (r, g, b) => new THREE.Color(r, g, b);
export const SKIES = {
  // spring morning: saturated blue, big white heaps, sun 32° from the east-south-east
  spring: { zen: c3(.04, .19, .86), mid: c3(.13, .40, 1.12), hor: c3(.56, .82, 1.32), glow: c3(1.5, 1.35, 1.1), glowAmt: .26,
    cloudLit: c3(2.3, 2.22, 2.08), cloudSh: c3(.60, .68, 1.0), rim: c3(.9, .8, .6), base: c3(1.5, 1.2, .95), baseAmt: .25, cover: .52, cirrus: .10, disc: 30, haze: .26, seed: 1.3 },   // more heaps than the default; the seed selects the cloud layout
  // noon: saturated blue, a few big white heaps, lighter near the horizon
  mid: { zen: c3(.045, .21, .88), mid: c3(.13, .40, 1.12), hor: c3(.52, .80, 1.32), glow: c3(1.4, 1.3, 1.1), glowAmt: .22,
    cloudLit: c3(2.2, 2.17, 2.12), cloudSh: c3(.56, .68, 1.04), rim: c3(.5, .5, .5), base: c3(.62, .72, 1.02), baseAmt: 0, cover: .46, cirrus: .05, disc: 30, haze: .28 },
  // golden afternoon: pale gold at the horizon -> pink-violet -> blue-violet zenith; heaps cream on top, violet in shadow, golden rim and peach bellies near the sun
  gold: { zen: c3(.20, .25, .86), mid: c3(.62, .52, 1.02), hor: c3(1.95, 1.36, .82), glow: c3(2.4, 1.55, .8), glowAmt: .62,
    cloudLit: c3(2.1, 1.58, 1.0), cloudSh: c3(.62, .42, .82), rim: c3(3.2, 2.2, 1.0), base: c3(2.0, 1.02, .70), baseAmt: .75, cover: .52, cirrus: .16, disc: 34, haze: .34 },
  // office: view from a window (bright morning)
  office: { zen: c3(.05, .20, .82), mid: c3(.20, .44, 1.08), hor: c3(.80, .96, 1.30), glow: c3(1.6, 1.4, 1.0), glowAmt: .4,
    cloudLit: c3(2.4, 2.35, 2.25), cloudSh: c3(.62, .70, 1.0), rim: c3(.6, .6, .5), base: c3(.62, .70, 1.0), baseAmt: 0, cover: .42, cirrus: .08, disc: 30, haze: .3 },
  // studio / module demos
  summer: { zen: c3(.06, .22, .80), mid: c3(.22, .46, 1.05), hor: c3(.78, .98, 1.35), glow: c3(1.6, 1.4, 1.0), glowAmt: .5,
    cloudLit: c3(2.3, 2.25, 2.2), cloudSh: c3(.56, .64, .96), rim: c3(.5, .5, .5), base: c3(.56, .64, .96), baseAmt: 0, cover: .42, cirrus: .1, disc: 30, haze: .3 },
};
SKIES.yard = SKIES.gold;
// more states (dawn, night, steppe in summer, autumn, frosty dawn)
SKIES.dawn = { zen: c3(.16, .24, .80), mid: c3(.62, .50, .92), hor: c3(2.0, 1.25, .70), glow: c3(2.6, 1.5, .7), glowAmt: .7,
  cloudLit: c3(2.1, 1.5, 1.0), cloudSh: c3(.58, .42, .80), rim: c3(3.0, 2.0, 1.0), base: c3(2.0, 1.0, .7), baseAmt: .7, cover: .40, cirrus: .14, disc: 34, haze: .34 };
SKIES.night = { zen: c3(.006, .012, .05), mid: c3(.018, .035, .11), hor: c3(.06, .09, .20), glow: c3(.5, .6, 1.0), glowAmt: .25,
  cloudLit: c3(.16, .20, .34), cloudSh: c3(.03, .04, .09), rim: c3(.3, .35, .5), base: c3(.05, .06, .1), baseAmt: 0, cover: .30, cirrus: .04, disc: 26, haze: .3 };
// steppe night: the moon is drawn by the shot itself as a sphere in the light direction, so the sky disc is weak; the clouds glow near the moon
SKIES.snight = { ...SKIES.night, zen: c3(.012, .022, .08), mid: c3(.03, .055, .16), hor: c3(.10, .14, .28), glowAmt: .2, cloudLit: c3(.36, .42, .64), cloudSh: c3(.04, .05, .11), rim: c3(.9, 1.0, 1.3), cover: .46, disc: 4, seed: 5.9 };
SKIES.summer = { zen: c3(.03, .17, .86), mid: c3(.11, .38, 1.14), hor: c3(.60, .86, 1.34), glow: c3(1.5, 1.4, 1.1), glowAmt: .3,
  cloudLit: c3(2.4, 2.36, 2.28), cloudSh: c3(.56, .66, 1.02), rim: c3(.6, .6, .55), base: c3(.62, .70, 1.0), baseAmt: 0, cover: .62, cirrus: .06, disc: 30, haze: .26, seed: 5.9 };
SKIES.autumn = { zen: c3(.30, .35, .44), mid: c3(.50, .54, .60), hor: c3(.80, .82, .84), glow: c3(1.0, 1.0, 1.0), glowAmt: .12,
  cloudLit: c3(1.15, 1.16, 1.2), cloudSh: c3(.36, .40, .48), rim: c3(.3, .3, .3), base: c3(.4, .44, .5), baseAmt: 0, cover: .92, cirrus: .2, disc: 10, haze: .5, seed: 5.9 };   // same seed as summer: when blending summer -> autumn the clouds do not jump
SKIES.frost = { zen: c3(.20, .30, .78), mid: c3(.66, .56, .90), hor: c3(1.85, 1.25, 1.05), glow: c3(2.4, 1.5, .9), glowAmt: .65,
  cloudLit: c3(2.0, 1.5, 1.35), cloudSh: c3(.60, .50, .86), rim: c3(2.6, 1.8, 1.1), base: c3(1.9, 1.1, .9), baseAmt: .6, cover: .30, cirrus: .16, disc: 34, haze: .36, seed: 8.2 };


// build(ctx, { state }): adds the dome (radius 3000) to ctx.scene and hides ctx.defaultDome. U = shader uniforms (uDrift = cloud drift, e.g. for a hyperlapse; ?skySeed= overrides the cloud seed).
export async function build(ctx, { state = 'mid' } = {}) {
  const S0 = SKIES[state] || SKIES.mid, U = { uSun: { value: ctx.sunDir }, uTime: ctx.U.time, uEnv: { value: 0 }, uDrift: { value: 0 }, uSeed: { value: +(ctx.Q.get('skySeed') || S0.seed || 3.7) },
    uZen: { value: S0.zen.clone() }, uMid: { value: S0.mid.clone() }, uHor: { value: S0.hor.clone() }, uGlow: { value: S0.glow.clone() }, uGlowAmt: { value: S0.glowAmt },
    uLit: { value: S0.cloudLit.clone() }, uSh: { value: S0.cloudSh.clone() }, uRim: { value: S0.rim.clone() }, uBase: { value: S0.base.clone() }, uBaseAmt: { value: S0.baseAmt },
    uCover: { value: S0.cover }, uCirrus: { value: S0.cirrus }, uDisc: { value: S0.disc }, uHaze: { value: S0.haze } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 vD;
      uniform vec3 uSun, uZen, uMid, uHor, uGlow, uLit, uSh, uRim, uBase; uniform float uTime, uEnv, uGlowAmt, uCover, uCirrus, uDisc, uDrift, uSeed, uBaseAmt, uHaze;
      float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
      float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn3(p); p = p * 2.02 + 3.1; a *= .5; } return s / .9375; }
      // rounded lumps ("cauliflower"): 1 - |noise| summed over octaves
      float bil3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * abs(vn3(p) * 2. - 1.); p = p * 2.13 + 5.7; a *= .5; } return 1. - s / .9375; }
      // one row of heaps made of round "lumps": az = azimuth, el = elevation (rad); e0 = base, hg = height of the heaps (rad), n = number of cells around the circumference (integer, no seam),
      // r = row index, cs = cosine of the angle to the sun, azS = alignment of the azimuth with the sun, cover = coverage, sdx = side of the sun (-1...1). Each cell has 5 lumps; the nearest lump gives the tone
      // (top and the side facing the sun are light). Returns (color, opacity).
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
            // soft blending of the tone of neighboring lumps (no seam)
            float dd = 1. - length(dl) / rad, w = exp(min(dd, 1.) * 9.);                                  /* soft blending of the tone of neighboring lumps (no seam) */
            sw += w; st += w * clamp(.40 + .62 * dl.y / rad + .26 * sdx * dl.x / rad, 0., 1.);
            best = max(best, dd); } }
        float tone = sw > 0. ? st / sw : 0.;
        if (best < -.5) return vec4(0.);
        vec3 ring = vec3(cos(az), sin(az), 0.);
        float b = bil3(vec3(ring.xy * n * .85, el * n * 1.05 + r * 11.)), b2 = bil3(vec3(ring.xy * n * 2.3, el * n * 2.8 + r * 3.));
        float dens = best + (b - .58) * .34 + (b2 - .55) * .12;
        float a = smoothstep(0., .075, dens) * smoothstep(-.03, .03, v + (b2 - .5) * .05);   // flat base
        if (a <= 0.) return vec4(0.);
        tone = clamp(tone + (b - .58) * .55 - smoothstep(.25, .9, dens) * .10, 0., 1.);
        vec3 col = mix(uSh, uLit, smoothstep(.30, .78, tone));
        col = mix(col, uBase, (1. - smoothstep(0., .5, v)) * azS * uBaseAmt);   // warm belly near the sun
        float edge = 1. - smoothstep(0., .2, dens);
        col += uRim * edge * pow(max(cs, 0.), 3.) * .8;   // glowing rim in backlight
        return vec4(col, a);
      }
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), cs = dot(d, normalize(uSun));
        vec3 c = mix(uHor, uMid, smoothstep(0., .24, y)); c = mix(c, uZen, smoothstep(.16, .85, y));
        float azS = max(dot(normalize(d.xz), normalize(uSun.xz)), 0.);
        c += uGlow * uGlowAmt * (pow(max(cs, 0.), 6.) * .55 + pow(max(cs, 0.), 60.) * 1.4 + pow(azS, 5.) * exp(-y * 7.) * .5);
        vec3 sky = c;
        if (uEnv < .5) c += vec3(60., 46., 26.) * smoothstep(1. - .00004 * uDisc, 1. - .00002 * uDisc, cs);
        if (d.y > .0) { float az = atan(d.z, d.x) + uDrift * .012 + uTime * .0012, el = asin(clamp(d.y, 0., 1.)), aS = pow(azS, 3.);
          // high cirrus
          float ci = fbm3(vec3(cos(az) * 3., sin(az) * 3., el * 14.)) * fbm3(vec3(cos(az) * 1.4 + 9., sin(az) * 1.4, el * 5.));
          c = mix(c, mix(c, uLit, .5), smoothstep(.20, .46, ci) * uCirrus * smoothstep(.25, .6, el));
          // three rows of heaps: distant at the horizon (hazy), middle, near and high
          vec3 sn = normalize(uSun); float sdx = clamp(sin(atan(sn.z, sn.x) - atan(d.z, d.x)) * 2.5, -1., 1.), ek = (uEnv > .5 ? .6 : 1.);
          vec4 r1 = row(az, el, .03, .10, 16., 1., cs, aS, uCover + .14, sdx);
          c = mix(c, mix(r1.rgb, sky, uHaze + .2), r1.a * ek);
          vec4 r2 = row(az + .7, el, .14, .20, 9., 2., cs, aS, uCover, sdx);
          c = mix(c, mix(r2.rgb, sky, uHaze * .45), r2.a * ek);
          vec4 r3 = row(az + 2.1, el, .44, .30, 6., 3., cs, aS, uCover - .08, sdx);
          c = mix(c, r3.rgb, r3.a * ek); }
        if (d.y < 0.) c = mix(uHor * .8, uHor * vec3(.30, .26, .30), smoothstep(0., -.3, d.y));   // below the horizon: darker ground (reflected into the PMREM)
        gl_FragColor = vec4(c, 1.); }` }));
  dome.scale.setScalar(3000); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'sky'; ctx.scene.add(dome); ctx.defaultDome.visible = false;
  const api = { dome, U,
    set(name) { const S = SKIES[name]; if (!S) return; U.uZen.value.copy(S.zen); U.uMid.value.copy(S.mid); U.uHor.value.copy(S.hor); U.uGlow.value.copy(S.glow); U.uGlowAmt.value = S.glowAmt;
      U.uLit.value.copy(S.cloudLit); U.uSh.value.copy(S.cloudSh); U.uRim.value.copy(S.rim); U.uBase.value.copy(S.base); U.uBaseAmt.value = S.baseAmt;
      U.uCover.value = S.cover; U.uCirrus.value = S.cirrus; U.uDisc.value = S.disc; U.uHaze.value = S.haze; U.uSeed.value = +(ctx.Q.get('skySeed') || S.seed || 3.7); },
    // bakes the dome into the environment light for the current sun direction (no disc, weaker clouds) and stores it in ctx.envs[name]
    bake(name, intensity) { U.uEnv.value = 1; ctx.setEnvironmentFrom(dome, intensity); U.uEnv.value = 0; ctx.envs[name] = ctx.scene.environment; return ctx.scene.environment; },
    blend(a, b, u) { const A = SKIES[a], B = SKIES[b]; if (!A || !B) return; const k = Math.min(1, Math.max(0, u)), C = (x, p, q) => x.value.copy(p).lerp(q, k), F = (p, q) => p + (q - p) * k;
      C(U.uZen, A.zen, B.zen); C(U.uMid, A.mid, B.mid); C(U.uHor, A.hor, B.hor); C(U.uGlow, A.glow, B.glow); U.uGlowAmt.value = F(A.glowAmt, B.glowAmt);
      C(U.uLit, A.cloudLit, B.cloudLit); C(U.uSh, A.cloudSh, B.cloudSh); C(U.uRim, A.rim, B.rim); C(U.uBase, A.base, B.base); U.uBaseAmt.value = F(A.baseAmt, B.baseAmt);
      U.uCover.value = F(A.cover, B.cover); U.uCirrus.value = F(A.cirrus, B.cirrus); U.uDisc.value = F(A.disc, B.disc); U.uHaze.value = F(A.haze, B.haze); U.uSeed.value = k < .5 ? (A.seed || 3.7) : (B.seed || 3.7); },
    drift(v) { U.uDrift.value = v; }, update() {} };
  return api;
}

// demo ?m=world/sky_simple: t0 noon looking west · t1 noon looking up · t2 gold against the sun (west) · t3 gold away from the sun (east) · t4 gold looking north
export async function demo(ctx) {
  const THREE_ = THREE, sky = await build(ctx); ctx.setState('mid', false, true); sky.set('mid'); sky.bake('mid'); ctx.setState('gold', false, true); sky.set('gold'); sky.bake('gold');
  const g = new THREE_.Mesh(new THREE_.PlaneGeometry(600, 600), new THREE_.MeshStandardMaterial({ color: '#8a8f96', roughness: .9 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; ctx.scene.add(g);
  for (let i = 0; i < 14; i++) { const b = new THREE_.Mesh(new THREE_.BoxGeometry(7, 9 + (i % 3) * 2, 10), new THREE_.MeshStandardMaterial({ color: '#a5442c', roughness: .85 })); b.position.set(-30 - (i % 2) * 40, 5, -45 + i * 7.5 - (i > 6 ? -6 : 6)); b.castShadow = b.receiveShadow = true; ctx.scene.add(b); }
  const V = [['mid', [30, 1.7, 0], [0, 4.5, 0], 58], ['mid', [18.3, .92, -7.25], [16.3, 2.6, -6.2], 70], ['gold', [30, 1.7, 0], [0, 4.5, 0], 58], ['gold', [-10, 1.7, 0], [20, 5, 3], 58], ['gold', [0, 1.7, 30], [0, 6, 0], 58]];
  let cur = '';
  return { dur: 5, update(t) { const v = V[Math.max(0, Math.min(V.length - 1, Math.floor(t + 1e-4)))]; if (cur !== v[0]) { cur = v[0]; ctx.setState(v[0], false, true); sky.set(v[0]); ctx.scene.environment = ctx.envs[v[0]]; } ctx.setCam(v[1], v[2], v[3]); } };
}
