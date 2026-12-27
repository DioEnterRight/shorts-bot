// lib/see_inside.js: shows the inside of any model while the narrator explains it: the outer shell turns to clear glass with a lit edge (x-ray), or is cut open by a plane; the parts that make it work stay solid.
// Look at the pack's own kit/xray.js first (a glowing band that sweeps along a train, a truck, a ship). This one is for what the band cannot do: cut a thing open, or show a small or round thing as a whole.
// A model's library entry names both lists: "inside": { "shell": ['telephone cover', …], "works": ['brass gong', …] } (names of parts; a name also covers every mesh that begins with it, as 'brass gong 1').
//   import { seeInside } from './lib/see_inside.js';
//   const X = seeInside(THREE, K, { shell: [...], color = '#9fd8ff', clear = .07, edge = .9 }) → { set, shell, works }      K = what the model's build() gave back (or any group)
//   X.set({ xray: 0..1, cut: null | { normal: [x, y, z], at: metres along it, in the model's frame } })     a pure function of its arguments: any frame renders alone. xray 0 and cut null = the model as it was, its own materials.
//   X.shell, X.works: the meshes of each kind (put a light or a label on the works)
// It changes nothing in the model's file. A cut needs ctx.renderer.localClippingEnabled = true; the cut face is open, so give it a shell with real thickness.
export function seeInside(THREE, K, { shell = [], color = '#9fd8ff', clear = .07, edge = .9 } = {}) {
  const g = K.group || K, on = (m, l) => { for (let q = m; q && q !== g.parent; q = q.parent) if (q.name && l.some(n => q.name === n || q.name.startsWith(n + ' '))) return true; return false; };
  const A = [], B = [], plane = new THREE.Plane(), N = new THREE.Vector3(), P = new THREE.Vector3(); g.traverse(m => { if (m.isMesh) (on(m, shell) ? A : B).push(m); });
  if (shell.length && !A.length) throw new Error(`see_inside: no part named ${shell.join(', ')} in ${g.name || 'the model'}`);
  const rim = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 } },
    vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = vec4(position, 1.); vec3 n = normal;\n#ifdef USE_INSTANCING\n p = instanceMatrix * p; n = mat3(instanceMatrix) * n;\n#endif\n vec4 e = modelViewMatrix * p; vN = normalize(normalMatrix * n); vV = normalize(-e.xyz); gl_Position = projectionMatrix * e; }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying vec3 vN, vV; void main() { float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.4); gl_FragColor = vec4(uC * f * uK, f * uK); }' });
  // the shell's own materials stay untouched: each gets one glass copy, made when it is first needed
  const glass = new Map(), copy = a => { if (!glass.has(a)) { const c = a.clone(); c.userData = { ...a.userData }; if (a.onBeforeCompile) { c.onBeforeCompile = a.onBeforeCompile; c.customProgramCacheKey = a.customProgramCacheKey; } c.transparent = true; glass.set(a, c); } return glass.get(a); }, each = (m, f) => Array.isArray(m) ? m.map(f) : f(m);
  const S = A.map(m => { const r = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, rim, m.count) : new THREE.Mesh(m.geometry, rim); if (m.isInstancedMesh) r.instanceMatrix = m.instanceMatrix; r.name = 'x-ray edge'; r.visible = false; r.renderOrder = 5; r.castShadow = r.receiveShadow = false; m.add(r); return { m, r, own: m.material, cast: m.castShadow, order: m.renderOrder }; });
  const set = ({ xray = 0, cut = null } = {}) => {
    const k = Math.max(0, Math.min(1, xray)), e = k * k * (3 - 2 * k); rim.uniforms.uK.value = edge * e;
    if (cut) { g.updateWorldMatrix(true, false); N.set(...cut.normal).normalize(); P.copy(N).multiplyScalar(cut.at); plane.setFromNormalAndCoplanarPoint(N.clone().transformDirection(g.matrixWorld).negate(), P.applyMatrix4(g.matrixWorld)); }
    for (const s of S) { const use = e > 0 || cut; s.m.material = use ? each(s.own, copy) : s.own; s.r.visible = e > .001; s.m.castShadow = s.cast && e < .5; s.m.renderOrder = e > 0 ? 4 : s.order;
      if (use) each(s.m.material, c => { const o = [].concat(s.own).find(a => glass.get(a) === c); c.opacity = (o.opacity ?? 1) * (1 - e * (1 - clear)); c.depthWrite = e < .02 && o.depthWrite; c.clippingPlanes = cut ? [plane] : null; c.side = cut ? THREE.DoubleSide : o.side; if (c.userData.cut !== !!cut) { c.userData.cut = !!cut; c.needsUpdate = true; } return c; }); }
  };
  set({}); return { set, shell: A, works: B };
}
