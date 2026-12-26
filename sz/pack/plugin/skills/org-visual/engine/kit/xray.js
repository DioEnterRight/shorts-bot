// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/xray.js (1.2): X-RAY BAND: a glowing band across the world X axis that sweeps along an object (a train, a truck, a ship) and shows what is inside it.
// The band is perpendicular to the X axis, centred at `x` with half-width `hw`. Inside the band:
//   1. shell: copies of the object's meshes with a dark blue see-through surface (it covers the paint) and glowing rims (back and inner faces too),
//   2. contents (solid): the cargo, sand, pipes or anything inside glows in a warm colour "through" the shell,
//   3. gate: glowing frames mark the front and back edges of the band.
// The additive layers are multiplied by the target alpha, so they never draw over puppets (puppets write alpha 0).
// Film use: explain what a vehicle carries with an x-ray sweep instead of a chart; animate x along the object and fade k in and out.
//   build(ctx, { col = [.20, .78, 1.0], dark = [.010, .026, .070] }) → { U, group, gate, shell(root), solid(geo, { pos, col }), set({ x, hw, k, gate, y, z }) }
//       shell(root): copy every mesh under root as a dark cover + glowing rim (call once, after root is placed in the world)
//       solid(geo, { pos = [0, 0, 0], col = [1.0, .62, .16], gain = 1 }) → mesh: add glowing contents with simple sun-based shading
//       set({ x, hw, k, gate, y = 2.72, z = 0 }): x centre of the band, hw half-width, k 0-1 strength (hidden when k ≤ .003), gate 0-1 = brightness of the frames
//             (dim them once the band has arrived), y and z = position of the gate frames.
import * as THREE from 'three';

const VS = 'varying vec3 vW, vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }';
const BAND = 'uniform float sx, hw, k; float band(float x){ return (1. - smoothstep(hw - .10, hw, abs(x - sx))) * k; }';
// additive blending masked by the target alpha (puppets = 0); the target alpha is kept
const glow = m => { m.transparent = true; m.depthWrite = false; m.depthTest = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.DstAlphaFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };

export function build(ctx, { col = [.20, .78, 1.0], dark = [.010, .026, .070] } = {}) {
  const { scene } = ctx, U = { sx: { value: -1e3 }, hw: { value: 3 }, k: { value: 0 }, col: { value: new THREE.Color(...col) }, dark: { value: new THREE.Color(...dark) }, time: ctx.U.time, sun: { value: ctx.sunDir }, gk: { value: 1 } };
  const cover = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    fragmentShader: `${BAND} uniform vec3 col, dark; varying vec3 vW, vN, vV; void main(){ float b = band(vW.x); if (b < .01) discard; float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.); gl_FragColor = vec4(dark + col * .07 * f, b * .88); }` }));
  const rim = glow(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, side: THREE.DoubleSide,
    fragmentShader: `${BAND} uniform vec3 col; uniform float time; varying vec3 vW, vN, vV; void main(){ float b = band(vW.x); if (b < .01) discard; float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.2), sc = .78 + .22 * sin(vW.y * 38. - time * 6.);
      gl_FragColor = vec4(col * f * .62 * sc * b, 1.); }` }));
  const group = new THREE.Group(); group.name = 'xray'; scene.add(group);
  // shell: every mesh under `root` gets two copies (cover + rims) at the same place in the world
  function shell(root) { root.updateMatrixWorld(true); root.traverse(m => { if (!m.isMesh || m.isInstancedMesh || !m.geometry?.attributes?.normal) return;
    for (const [mat, ro] of [[cover, 20], [rim, 22]]) { const a = new THREE.Mesh(m.geometry, mat); a.matrixAutoUpdate = false; a.matrix.copy(m.matrixWorld); a.renderOrder = ro; a.frustumCulled = false; a.castShadow = a.receiveShadow = false; group.add(a); } }); }
  // contents: glows in a warm colour, simple sun-based shading keeps the shape
  function solid(geo, { pos = [0, 0, 0], col: c = [1.0, .62, .16], gain = 1 } = {}) { const m = new THREE.Mesh(geo, glow(new THREE.ShaderMaterial({ uniforms: { ...U, ccol: { value: new THREE.Color(...c) }, gain: { value: gain } }, vertexShader: VS,
      fragmentShader: `${BAND} uniform vec3 ccol, sun; uniform float gain; varying vec3 vW, vN, vV; void main(){ float b = band(vW.x); if (b < .01) discard; vec3 n = normalize(vN); float d = .5 + .5 * max(dot(n, sun), 0.) + .25 * max(n.y, 0.), f = pow(1. - abs(dot(n, normalize(vV))), 2.);
        gl_FragColor = vec4(ccol * (d + .5 * f) * gain * b, 1.); }` })));
    m.position.set(...pos); m.renderOrder = 21; m.frustumCulled = false; group.add(m); return m; }
  // gate: a frame around the object's cross-section at the band edges (the front one brighter)
  const gmat = s => glow(new THREE.ShaderMaterial({ uniforms: { ...U, s: { value: s } }, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 col; uniform float k, gk, s, time; varying vec2 vUv; void main(){ vec2 e = min(vUv, 1. - vUv); float fr = smoothstep(.022, .004, min(e.x * 1.25, e.y)), in_ = .012 + .012 * sin(vUv.y * 70. - time * 9.);
      gl_FragColor = vec4(col * (fr * 1.25 + in_) * k * gk * s, 1.); }` }));
  const gate = new THREE.Group(), gf = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 4.8), gmat(1)), gr = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 4.8), gmat(.4));
  for (const g of [gf, gr]) { g.rotation.y = Math.PI / 2; g.renderOrder = 23; g.frustumCulled = false; gate.add(g); } group.add(gate);
  return { U, group, gate, shell, solid,
    set({ x = U.sx.value, hw = U.hw.value, k = U.k.value, gate: gk = U.gk.value, y = 2.72, z = 0 } = {}) { U.sx.value = x; U.hw.value = hw; U.k.value = k; U.gk.value = gk; group.visible = k > .003; gf.position.set(x + hw, y, z); gr.position.set(x - hw, y, z); } };
}
