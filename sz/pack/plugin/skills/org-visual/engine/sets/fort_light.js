// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/fort_light.js: VISIBLE LIGHT of the fort cluster: a soft beam of light from an opening (light through a castle gate, a door at the top of the stairs, a window).
// beam(ctx, { quad, travel, len, col = [1, .9, .7], k = .5, soft = .34, fade = .42 }) -> { mesh, U, set(k, col) }: a translucent prism from the opening (four world corners quad, in order
//   around the edge) in the direction travel (unit vector, where the light goes) up to the length len. Additive blend (the scene alpha stays), soft edges, fades toward the ground, slow dust inside.
//   The beam only SHOWS the light: the light and shadow itself come from the engine sun or a spot light. No light state of its own.
// Example: const b = beam(ctx, { quad: [a, b, c, d], travel: sunDir.clone().negate(), len: 6, k: .3 }); group.add(b.mesh);
import * as THREE from 'three';
import { additive } from '../props/lantern.js';

export function beam(ctx, { quad, travel, len, col = [1, .9, .7], k = .5, soft = .34, fade = .42 }) {
  const U = { k: { value: k }, col: { value: new THREE.Color(...col) }, time: ctx.U.time, soft: { value: soft }, fade: { value: fade } }, down = travel.clone().multiplyScalar(len);
  const pos = [], uv = [], idx = [], q = (a, b) => { const i = pos.length / 3; for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [b.clone().add(down), 1, 1], [a.clone().add(down), 0, 1]]) { pos.push(p.x, p.y, p.z); uv.push(u, v); } idx.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  for (let i = 0; i < 4; i++) q(quad[i], quad[(i + 1) % 4]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, additive(new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV, vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float k, time, soft, fade; uniform vec3 col; varying vec2 vUv; varying vec3 vN, vV, vW;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.6), edge = smoothstep(0., soft, vUv.x) * smoothstep(1., 1. - soft, vUv.x);
        float along = mix(1., fade, vUv.y) * smoothstep(0., .04, vUv.y) * smoothstep(1., .9, vUv.y), dust = .72 + .5 * n(vec2(vW.x * 3. + vW.z * 2.3, vW.y * 1.3 - time * .05));
        gl_FragColor = vec4(col * k * face * edge * along * dust, 1.); }` })));
  mesh.renderOrder = 4; mesh.name = 'beam'; mesh.frustumCulled = false;
  return { mesh, U, set(kk, c) { U.k.value = kk; if (c) U.col.value.setRGB(...c); } };
}
