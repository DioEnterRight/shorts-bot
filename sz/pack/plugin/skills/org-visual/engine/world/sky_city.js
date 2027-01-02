// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// world/sky_city.js: sky family "city" of the sky library (world/skies.js): a dome whose look follows a light state (zenith -> horizon from state.sky, sun glow in the
// colour and strength of the state's sun, a haze band at the horizon, soft drifting clouds whose cover = state.clouds, stars at night = state.night).
// Presets: evening, morning, cold (overcast cold morning), night, day (the sun behind the buildings). Each preset IS a light state registered here (sky_city_<preset>).
// Interiors of the city: bakeInterior(key) stores an interior environment light for the preset in ctx.envs['sky_city_<key>_in'] (warm white ceiling, a light band of
// windows in the horizon colour, warm floor; no clouds or sun), used by ctx.setState('sky_city_<key>', true).
// Colours: state hex colours are converted to linear; post tone-maps them.
// build(ctx, { preset = 'evening' }) -> { dome, U, presets, key, set(key), blend(a, b, u), bake(name, intensity), envTex(), bakeInterior(key), update() }
// The original film's city ring of towers is a set (ported with the headquarters set), not part of this sky.
// Example: const sky = await build(ctx, { preset: 'night' }); sky.bake('sky_city_night'); ctx.setState('sky_city_night', false, true);   (or world/skies.js 'city_night')
import * as THREE from 'three';
import { envFromDome, storeEnv, addStates, fullPost, SH_SKY } from './sky_kit.js';
import * as L from '../core/layout.js';

const D = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
// light states of the city story (older engine: no post block, so they take the engine's default look)
addStates({
  sky_city_evening: { sun: D(-0.80, 0.16, 0.58), col: [1.0, 0.72, 0.62], I: 1.8, env: 0.6, fog: ['#b9a0b4', 0.0022], night: 0.75, lamps: 1.0, sky: ['#34478c', '#eaa8a4', '#4a4650'], clouds: 0.35,
    post: fullPost(), shadow: SH_SKY, label: 'city evening: low warm sun, pink horizon, lit windows' },
  sky_city_morning: { sun: D(0.55, 0.62, 0.56), col: [1.0, 0.94, 0.84], I: 4.4, env: 0.95, fog: ['#a9c0de', 0.0020], night: 0.0, lamps: 0.25, sky: ['#2f66c8', '#9cc3ee', '#6e6a62'], clouds: 0.45,
    post: fullPost(), shadow: SH_SKY, label: 'city morning: clear, sun 40 deg from the side' },
  sky_city_cold: { sun: D(0.78, 0.30, 0.55), col: [0.86, 0.90, 1.0], I: 2.6, env: 1.05, fog: ['#b4c2d4', 0.0030], night: 0.1, lamps: 0.5, sky: ['#6f8cb8', '#d3dbe4', '#6d6f72'], clouds: 0.8,
    post: fullPost(), shadow: SH_SKY, label: 'city, cold overcast morning: cool light, heavy cover' },
  sky_city_night: { sun: D(-0.3, 0.55, -0.78), col: [0.55, 0.65, 1.0], I: 0.35, env: 0.22, fog: ['#27324a', 0.0025], night: 1.0, lamps: 1.0, sky: ['#0b1430', '#2a3a66', '#16161c'], clouds: 0.25,
    post: fullPost(), shadow: SH_SKY, label: 'city night: weak cold moonlight, lit windows, stars' },
  sky_city_day: { sun: D(0.35, 0.58, -0.74), col: [1.0, 0.93, 0.80], I: 4.2, env: 0.9, fog: ['#a9c0de', 0.0020], night: 0.0, lamps: 0.4, sky: ['#2f66c8', '#9cc3ee', '#6e6a62'], clouds: 0.5,
    post: fullPost(), shadow: SH_SKY, label: 'city day: the sun behind the buildings of the street (backlight)' },
});
export const PRESETS = { evening: { state: 'sky_city_evening' }, morning: { state: 'sky_city_morning' }, cold: { state: 'sky_city_cold' }, night: { state: 'sky_city_night' }, day: { state: 'sky_city_day' } };

const lin = h => new THREE.Color(h).convertSRGBToLinear();
const SKY_VS = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }';
const SKY_FS = `precision highp float; varying vec3 vD; uniform vec3 zen, hor, gnd, sunDir, sunCol; uniform float cover, time, envMode, night;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
void main(){
  vec3 d = normalize(vD); float up = max(d.y, 0.);
  vec3 c = mix(hor, zen, pow(up, .5));
  float sd = max(dot(d, sunDir), 0.); c += sunCol * (pow(sd, 6.) * .35 + pow(sd, 60.) * .9) * (1. - envMode * .6);
  // haze band at the horizon
  c = mix(c, hor * 1.08, exp(-up * 14.) * .55);
  // soft clouds (projected on a plane), damped in the environment light
  if (d.y > 0.) {
    vec2 uv = d.xz / (d.y + .12) * .55 + vec2(time * .004, time * .0015);
    float n = fb(uv * 1.3), m = smoothstep(1. - cover * .62, 1. - cover * .62 + .2, n) * smoothstep(0., .14, d.y);
    // cloud shadow: a sample shifted toward the sun
    float sh = fb(uv * 1.3 + sunDir.xz * .08);
    vec3 cl = mix(mix(hor, vec3(1.), .55) * (1. - night * .75), sunCol * .9 + hor * .3, pow(sd, 3.) * .6);
    cl = mix(cl, cl * vec3(.72, .76, .9), smoothstep(.45, .8, sh) * .6);
    c = mix(c, cl, m * (1. - envMode * .5));
    // stars
    float st = step(.9985, h2(floor(d.xz / (d.y + .2) * 260.))) * night * smoothstep(.1, .4, d.y) * (1. - m);
    c += vec3(.9, .95, 1.) * st * 1.5;
  } else c = mix(hor * .85, gnd, smoothstep(0., -.18, d.y));
  gl_FragColor = vec4(c, 1.);
}`;

export async function build(ctx, { preset = 'evening' } = {}) {
  const su = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
    cover: { value: .4 }, time: ctx.U.time, envMode: { value: 0 }, night: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: su, vertexShader: SKY_VS, fragmentShader: SKY_FS }));
  dome.scale.setScalar(3500); dome.frustumCulled = false; dome.renderOrder = -10; dome.name = 'skyCity'; dome.onBeforeRender = (r, s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); }; ctx.scene.add(dome); ctx.defaultDome.visible = false;
  // uniforms from a light state (and the mix of two)
  const vals = S => ({ zen: lin(S.sky[0]), hor: lin(S.sky[1]), gnd: lin(S.sky[2]), sun: S.sun.clone(), sunCol: new THREE.Color().setRGB(...S.col).multiplyScalar(Math.min(1.4, S.I / 3)), cover: S.clouds, night: S.night });
  const apply = (A, B = A, k = 0) => { su.zen.value.copy(A.zen).lerp(B.zen, k); su.hor.value.copy(A.hor).lerp(B.hor, k); su.gnd.value.copy(A.gnd).lerp(B.gnd, k);
    su.sunDir.value.copy(A.sun).lerp(B.sun, k).normalize(); su.sunCol.value.copy(A.sunCol).lerp(B.sunCol, k); su.cover.value = A.cover + (B.cover - A.cover) * k; su.night.value = A.night + (B.night - A.night) * k; };
  const of = k => PRESETS[k] && L.STATES[PRESETS[k].state] && vals(L.STATES[PRESETS[k].state]);
  let key = PRESETS[preset] ? preset : 'evening';
  const api = { dome, U: su, presets: PRESETS, get key() { return key; },
    set(k) { const A = of(k); if (!A) return; apply(A); key = k; },
    blend(a, b, u) { const A = of(a), B = of(b); if (!A || !B) return; const k = Math.min(1, Math.max(0, u)); apply(A, B, k); key = k < .5 ? a : b; },
    envTex() { su.envMode.value = 1; const t = envFromDome(ctx, dome); su.envMode.value = 0; return t; },
    bake(name, intensity) { const t = storeEnv(ctx, name, api.envTex()); ctx.scene.environment = t; if (intensity != null) ctx.scene.environmentIntensity = intensity; return t; },
    // interior environment light of a preset: warm white ceiling, a light band of windows in the horizon colour, warm floor; no clouds and no sun
    bakeInterior(k) { const p = PRESETS[k], S = p && L.STATES[p.state]; if (!S) return null; const cur = key;
      const kk = (.35 + (1 - S.night) * .65) * 1.15, lamp = S.lamps * .7;
      su.zen.value.copy(lin('#e6e8ea')).multiplyScalar(kk * .8 + lamp * .8); su.hor.value.copy(lin(S.sky[1])).lerp(lin('#eef0f2'), .6).multiplyScalar(.7 + kk * .7);
      su.gnd.value.copy(lin('#c9c4ba')).multiplyScalar(kk * .75 + lamp * .6); su.sunCol.value.setRGB(0, 0, 0); su.cover.value = 0; su.night.value = 0; su.envMode.value = 1;
      const t = envFromDome(ctx, dome); su.envMode.value = 0; storeEnv(ctx, p.state + '_in', t); api.set(cur); return t; },
    update() {} };
  api.set(key);
  return api;
}
