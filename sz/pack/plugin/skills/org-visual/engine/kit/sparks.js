// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/sparks.js: SPARKS thrown by a skidding wheel: short glowing streaks that leave the wheel/rail contact point backwards and upwards, fall under gravity and fade out.
// Pure function of time (animated entirely on the GPU, additive blending).
//   sparks(ctx, { n = 220, seed = 5 }) → { mesh, U, set({ pos, dir, k, spread, speed, size }) }
//     pos [x, y, z]: contact point (world) · dir [x, y, z]: main launch direction · k 0…1: amount and brightness (mesh is hidden when k ≤ .005)
//     spread: cone spread around dir (default .55) · speed: launch speed in m/s (default 7) · size: streak length multiplier (default 1)
import * as THREE from 'three';

export function sparks(ctx, { n = 220, seed = 5 } = {}) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(n * 4); let s = seed * 9301 + 49297; const R = () => { s = (s * 233280 + 12345) % 2147483647; return (s % 100000) / 100000; };
  for (let i = 0; i < n; i++) a.set([R(), R(), R(), R()], i * 4); g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const U = { uTime: ctx.U.time, uPos: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(-1, .5, .2) }, uK: { value: 0 }, uSpread: { value: .55 }, uSpeed: { value: 7 }, uSize: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aS; uniform float uTime, uK, uSpread, uSpeed, uSize; uniform vec3 uPos, uDir; varying float vA; varying vec2 vUv;
      void main(){ float life = .28 + aS.y * .38, ph = fract(uTime / life + aS.x), age = ph * life;
        vec3 d = normalize(uDir), s1 = normalize(cross(d, vec3(0., 1., 0.))), s2 = cross(s1, d); float ang = aS.z * 6.283, rr = sqrt(aS.w) * uSpread;
        vec3 v = normalize(d + (s1 * cos(ang) + s2 * sin(ang)) * rr) * uSpeed * (.45 + aS.w * .9);
        vec3 p = uPos + v * age + vec3(0., -9.8, 0.) * age * age * .5, vel = v + vec3(0., -9.8, 0.) * age;
        vec4 mv = viewMatrix * vec4(p, 1.), mv2 = viewMatrix * vec4(p + normalize(vel) * (.05 + .22 * (1. - ph)) * uSize, 1.); vec2 ax = mv2.xy - mv.xy, nx = normalize(vec2(-ax.y, ax.x) + 1e-5) * .011 * uSize;
        mv.xy += ax * (position.x + .5) + nx * position.y * 2.; gl_Position = projectionMatrix * mv; vUv = position.xy + .5; vA = uK * step(aS.x * .999, uK + .001) * pow(1. - ph, 1.6); }`,
    fragmentShader: `varying float vA; varying vec2 vUv; void main(){ float e = smoothstep(0., .3, vUv.y) * smoothstep(1., .7, vUv.y) * smoothstep(0., .15, vUv.x); vec3 c = mix(vec3(3.2, 1.2, .25), vec3(4.5, 3.6, 1.6), vUv.x); gl_FragColor = vec4(c * vA * e, 1.); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 8; ctx.scene.add(mesh);
  return { mesh, U, set({ pos, dir, k, spread, speed, size } = {}) { if (size != null) U.uSize.value = size; if (pos) U.uPos.value.set(...pos); if (dir) U.uDir.value.set(...dir); if (k != null) { U.uK.value = k; mesh.visible = k > .005; } if (spread != null) U.uSpread.value = spread; if (speed != null) U.uSpeed.value = speed; } };
}
