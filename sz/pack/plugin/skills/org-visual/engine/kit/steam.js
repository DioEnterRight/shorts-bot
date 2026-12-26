// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/steam.js: steam, smoke, dust and sand as soft puffs (instanced quads that face the camera). A pure function of time (ctx.U.time), no state between frames.
// In backlight a puff glows (uBack): color = mix of dark and lit color + sun color by the angle to the sun.
//   plume(ctx, { pos, dir, n, life, r0, r1, spread, wind, lit, dark, dens, back, seed, order, grow, from }) -> { mesh, U, set({ dens, grow, from, pos, dir }) }
//     pos = source [x, y, z]; dir = velocity [m/s]; n = number of puffs; life = life of a puff (s); r0 -> r1 = radius at the start and at the end (m); spread = random scatter (m);
//     wind = sideways acceleration [x, y, z]; lit / dark = lit / shadow color (linear rgb); dens = opacity; back = backlight glow strength; seed = random seed; order = renderOrder
//     grow / from = highest / lowest puff age (s) that is visible: a smoke column grows from the source (grow = time since the start), a one-shot puff (from = time - length of the exhale)
//   mist(ctx, { box: [x0, z0, x1, z1], y, n, r, dens, seed, lit, dark, back, order }) -> low ground fog (slow big puffs inside the box; y = height scale, r = puff size in m)
//   sandStream(ctx, { from, to, n, w, col, dust, seed }) -> { mesh, U, puff, set({ k, from, to }) }: a thin stream of sand (grains falling on a parabola from point `from` to point `to`); set({ k }) = strength 0-1
import * as THREE from 'three';

const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const NOISE = `float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p) * .5 + vn(p * 2.1 + 3.1) * .3 + vn(p * 4.3 + 7.7) * .2; }`;

export function plume(ctx, { pos = [0, 0, 0], dir = [0, 1.2, 0], n = 36, life = 7, r0 = .25, r1 = 2.4, spread = .22, wind = [.25, 0, .1], lit = [1.25, 1.12, 1.0], dark = [.42, .42, .56], dens = .5, back = 1.6, seed = 1, order = 6, grow = 1e6, from = -1e3 } = {}) {
  const g = quad(), a = new Float32Array(n * 4); let s = seed * 9301 + 49297; const R = () => { s = (s * 233280 + 12345) % 2147483647; return (s % 100000) / 100000; };
  for (let i = 0; i < n; i++) a.set([i / n, R(), R(), R()], i * 4);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const U = { uTime: ctx.U.time, uSun: { value: ctx.sunDir }, uSunCol: { value: ctx.sun.color }, uPos: { value: new THREE.Vector3(...pos) }, uDir: { value: new THREE.Vector3(...dir) }, uWind: { value: new THREE.Vector3(...wind) },
    uLife: { value: life }, uR0: { value: r0 }, uR1: { value: r1 }, uSpread: { value: spread }, uDens: { value: dens }, uLit: { value: new THREE.Color(...lit) }, uDark: { value: new THREE.Color(...dark) }, uBack: { value: back }, uGrow: { value: grow }, uFrom: { value: from } };   // grow / from: see the plume() description above (for a smoke column grow = time since the start)
  const mat = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aS; uniform float uTime, uLife, uR0, uR1, uSpread, uDens, uGrow, uFrom; uniform vec3 uPos, uDir, uWind; varying vec2 vUv; varying float vA, vSeed; varying vec3 vW;
      void main(){ float ph = fract(uTime / uLife + aS.x + aS.y * .37), age = ph * uLife; vec3 p = uPos + uDir * age + uWind * age * age * .5; float tw = uTime * .22 + aS.z * 40.;
        p += vec3(sin(tw + aS.y * 9.), sin(tw * .8 + aS.z * 7.) * .45, cos(tw * 1.1 + aS.w * 11.)) * uSpread * (.35 + age * .4);
        float size = mix(uR0, uR1, pow(ph, .6)) * (.72 + aS.w * .56), rot = aS.z * 6.283 + uTime * .12 * (aS.y - .5);
        vec4 mv = viewMatrix * vec4(p, 1.); vec2 q = vec2(position.x * cos(rot) - position.y * sin(rot), position.x * sin(rot) + position.y * cos(rot)); mv.xy += q * size * 2.;
        gl_Position = projectionMatrix * mv; vUv = position.xy * 2.; vA = uDens * smoothstep(0., .1, ph) * pow(1. - ph, 1.3) * (1. - smoothstep(uGrow - .7, uGrow, age)) * smoothstep(uFrom - .25, uFrom, age); vSeed = aS.w; vW = p; }`,
    fragmentShader: `precision highp float; uniform vec3 uLit, uDark, uSun, uSunCol; uniform float uBack; varying vec2 vUv; varying float vA, vSeed; varying vec3 vW; ${NOISE}
      void main(){ float r = length(vUv); if (r > 1.) discard; float nz = fbm(vUv * 1.7 + vSeed * 31.), a = smoothstep(1., .2, r + (nz - .5) * .95) * vA; if (a < .004) discard;
        vec3 V = normalize(vW - cameraPosition); float bk = pow(max(dot(V, normalize(uSun)), 0.), 2.5), up = clamp(vUv.y * .35 + .5 + (nz - .5) * .8, 0., 1.);
        vec3 c = mix(uDark, uLit, up) + uSunCol * bk * uBack * (.45 + nz); gl_FragColor = vec4(c, a); }` }));
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order; ctx.scene.add(mesh);
  return { mesh, U, set(o) { if (o.dens != null) U.uDens.value = o.dens; if (o.grow != null) U.uGrow.value = o.grow; if (o.from != null) U.uFrom.value = o.from; if (o.pos) U.uPos.value.set(...o.pos); if (o.dir) U.uDir.value.set(...o.dir); } };
}

export function mist(ctx, { box = [-30, -30, 30, 30], y = .8, n = 26, r = 9, dens = .16, seed = 4, lit = [1.3, 1.1, .92], dark = [.55, .52, .66], back = 2.2, order = 5 } = {}) {
  const g = quad(), a = new Float32Array(n * 4); let s = seed * 7919 + 11; const R = () => { s = (s * 233280 + 12345) % 2147483647; return (s % 100000) / 100000; };
  for (let i = 0; i < n; i++) a.set([R(), R(), R(), R()], i * 4); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const U = { uTime: ctx.U.time, uSun: { value: ctx.sunDir }, uSunCol: { value: ctx.sun.color }, uBox: { value: new THREE.Vector4(...box) }, uY: { value: y }, uR: { value: r }, uDens: { value: dens }, uLit: { value: new THREE.Color(...lit) }, uDark: { value: new THREE.Color(...dark) }, uBack: { value: back } };
  const mat = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aS; uniform float uTime, uY, uR; uniform vec4 uBox; varying vec2 vUv; varying float vSeed; varying vec3 vW;
      void main(){ vec3 p = vec3(mix(uBox.x, uBox.z, fract(aS.x + uTime * .004 * (aS.w - .3))), uY * (.5 + aS.z), mix(uBox.y, uBox.w, aS.y)); float size = uR * (.6 + aS.w * .8);
        vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * vec2(size * 2.4, size * .55); gl_Position = projectionMatrix * mv; vUv = position.xy * 2.; vSeed = aS.z; vW = p; }`,
    fragmentShader: `precision highp float; uniform vec3 uLit, uDark, uSun, uSunCol; uniform float uBack, uDens; varying vec2 vUv; varying float vSeed; varying vec3 vW; ${NOISE}
      void main(){ float r = length(vUv); if (r > 1.) discard; float nz = fbm(vUv * vec2(2.2, 1.2) + vSeed * 17.), a = smoothstep(1., .1, r + (nz - .5) * .7) * uDens; if (a < .003) discard;
        vec3 V = normalize(vW - cameraPosition); float bk = pow(max(dot(V, normalize(uSun)), 0.), 2.);
        gl_FragColor = vec4(mix(uDark, uLit, .5 + (nz - .5)) + uSunCol * bk * uBack * (.4 + nz * .6), a); }` }));
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order; ctx.scene.add(mesh); return { mesh, U };
}

// stream of sand: grains on a parabola from `from` to `to` (gravity); they scatter on impact and sparkle in backlight
export function sandStream(ctx, { from = [0, 2, 0], to = [0, 1, .3], n = 260, w = .05, col = [1.5, 1.25, .85], dust = true, seed = 3 } = {}) {
  const g = quad(), a = new Float32Array(n * 4); let s = seed * 104729 + 7; const R = () => { s = (s * 233280 + 12345) % 2147483647; return (s % 100000) / 100000; };
  for (let i = 0; i < n; i++) a.set([R(), R(), R(), R()], i * 4); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const U = { uTime: ctx.U.time, uA: { value: new THREE.Vector3(...from) }, uB: { value: new THREE.Vector3(...to) }, uW: { value: w }, uK: { value: 1 }, uCol: { value: new THREE.Color(...col) }, uSun: { value: ctx.sunDir } };
  const mat = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aS; uniform float uTime, uW, uK; uniform vec3 uA, uB; varying vec2 vUv; varying float vA; varying vec3 vW;
      void main(){ float T = sqrt(2. * max(uA.y - uB.y, .05) / 9.81), ph = fract(uTime / T * .55 + aS.x), tt = ph * T;
        vec3 p = mix(uA, uB, ph); p.y = uA.y - .5 * 9.81 * tt * tt * ((uA.y - uB.y) / (.5 * 9.81 * T * T)); float wd = uW * (.35 + ph * 1.4);
        p += vec3(aS.y - .5, 0., aS.z - .5) * wd; float size = uW * (.16 + aS.w * .22) * (1. + ph);
        vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * size * 2.; gl_Position = projectionMatrix * mv; vUv = position.xy * 2.; vA = uK * step(aS.w, uK * 1.2) * (.9 - ph * .25); vW = p; }`,
    fragmentShader: `precision highp float; uniform vec3 uCol, uSun; varying vec2 vUv; varying float vA; varying vec3 vW;
      void main(){ float r = length(vUv); if (r > 1.) discard; float a = smoothstep(1., .35, r) * vA; if (a < .01) discard; vec3 V = normalize(vW - cameraPosition); float bk = pow(max(dot(V, normalize(uSun)), 0.), 3.);
        gl_FragColor = vec4(uCol * (.55 + bk * 1.6), a); }` }));
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 7; ctx.scene.add(mesh);
  const puff = dust ? plume(ctx, { pos: to, dir: [0, .25, 0], n: 10, life: 2.2, r0: .06, r1: .5, spread: .08, wind: [.1, 0, .06], lit: [1.5, 1.3, 1.0], dark: [.8, .7, .55], dens: .22, back: 2.2, seed: seed + 5, order: 7 }) : null;
  return { mesh, U, puff, set({ k = 1, from, to } = {}) { U.uK.value = k; if (from) U.uA.value.set(...from); if (to) { U.uB.value.set(...to); puff?.set({ pos: to }); } puff?.set({ dens: .22 * k }); } };
}
