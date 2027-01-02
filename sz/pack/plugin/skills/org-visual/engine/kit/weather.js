// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/weather.js: a layer of mud, dust and streaks laid over a finished machine model. Models stay clean; the layer is added only in the scene, so every machine gets the same mud in the color of the ground it stands on.
//   weather(root, { base, local, cache, mud, mudCol, y0, y1, yTop, edge, patch, dust, dustCol, streak, mot, grad, seed }) -> { U, cache, set(o) }
//     root   Object3D (a part or the whole machine). Bakes an attribute aW into the geometries = vertex position in the frame of the machine (base + position in root), so the pattern stays on the part
//            even when the part flies or rotates. Standard / Physical materials are cloned and extended through onBeforeCompile.
//     base   [x, y, z] position of the origin of root in the assembled machine (for parts placed `at`); local: true = pattern in local coordinates (wheels, tracks: shared geometry)
//     cache  Map shared between the parts of one machine (one material clone per machine, not per part)
//     mud    0-1 strength; full below y0 (m), fading out up to y1 (the edge is broken by noise, +/- edge), splatter above y1; patch 0-1 = mud in patches over the whole height (wheels, tracks); yTop = top of the height gradient
//     dust   0-1 dust on up-facing surfaces; streak 0-1 dark streaks on vertical surfaces; mot = clouds of tone (+/- share); grad = darkening of the bottom (volume); seed = pattern offset
//   set({ mud, dust, streak, mudCol, dustCol }) changes the strengths at runtime (a pure function of time: call it from update). mud / dust / streak are multipliers of the initial settings.
import * as THREE from 'three';

const NOISE = `
float whash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float wnoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(whash(i), whash(i + vec3(1., 0., 0.)), f.x), mix(whash(i + vec3(0., 1., 0.)), whash(i + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(whash(i + vec3(0., 0., 1.)), whash(i + vec3(1., 0., 1.)), f.x), mix(whash(i + vec3(0., 1., 1.)), whash(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }
float wfbm(vec3 p){ return wnoise(p) * .55 + wnoise(p * 2.1 + 3.1) * .3 + wnoise(p * 4.3 + 7.7) * .15; }
`;
const FRAG_HEAD = `varying vec3 vW; uniform vec3 uWMudCol, uWDustCol; uniform vec4 uWY; uniform vec4 uWK; uniform vec4 uWM; ` + NOISE;   // uWY = y0, y1, yTop, edge · uWK = mud, dust, streak, patch · uWM = mot, grad, seed, 0
const FRAG_BODY = `
{ vec3 wq = vW + uWM.z; float wUp = dot(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz));
  float n1 = wfbm(wq * 1.7), n2 = wfbm(wq * 6.3 + 11.7), n3 = wnoise(vec3(wq.x * 9., wq.y * .9, wq.z * 9.));
  diffuseColor.rgb *= 1. + uWM.x * (n1 - .5) * 2.;
  diffuseColor.rgb *= mix(1. - uWM.y, 1. + uWM.y * .3, smoothstep(uWY.x, uWY.z, vW.y));
  float st = uWK.z * (1. - abs(wUp)) * smoothstep(.42, .8, n3) * (.5 + .5 * n1);
  diffuseColor.rgb *= 1. - st * .4;
  wDust = uWK.y * smoothstep(.35, .9, wUp) * (.4 + .6 * n2);
  diffuseColor.rgb = mix(diffuseColor.rgb, uWDustCol * (.9 + .2 * n1), wDust * .65);
  float ed = uWY.y + (n1 - .5) * uWY.w + (n2 - .5) * .1;
  wMud = 1. - smoothstep(min(uWY.x, ed - .02), ed, vW.y);
  float n4 = wnoise(wq * 17. + 5.3) * .6 + wnoise(wq * 37.) * .4;   // small splatters just above the mud line
  wMud = max(wMud, .7 * smoothstep(.6, .72, n4) * (1. - smoothstep(uWY.y - .1, uWY.y + .28, vW.y)));
  wMud *= uWK.x * mix(1., smoothstep(.34, .62, n1 * .65 + n2 * .35), uWK.w);
  diffuseColor.rgb = mix(diffuseColor.rgb, uWMudCol * (.72 + .56 * n2), wMud);
  float wCover = max(wMud, wDust);
  roughnessFactor = mix(roughnessFactor, mix(.5, .96, n2), wMud); roughnessFactor = mix(roughnessFactor, .95, wDust * (1. - wMud));
  metalnessFactor *= 1. - wCover; }
`;

function patch(m, U) {
  const c = m.clone(), prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
  c.onBeforeCompile = (sh, r) => { prev?.call(c, sh, r);
    Object.assign(sh.uniforms, { uWMudCol: U.mudCol, uWDustCol: U.dustCol, uWY: U.Y, uWK: U.K, uWM: U.M });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aW;\n#ifdef USE_INSTANCING\nattribute vec3 aWi;\n#endif\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = aW;\n#ifdef USE_INSTANCING\nvW += aWi;\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('void main() {', 'void main() {\nfloat wMud = 0., wDust = 0.;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_BODY)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1. - max(wMud, wDust);\n#endif'); };
  c.customProgramCacheKey = () => (pk ? pk.call(m) : '') + '|wx3';
  return c;
}

export function weather(root, { base = [0, 0, 0], local = false, cache = new Map(), mud = .6, mudCol = '#5b4030', y0 = .35, y1 = .95, yTop = 2.4, edge = .45, patch: patchK = 0,
  dust = .25, dustCol = '#b9a98c', streak = .3, mot = .07, grad = .16, seed = 0 } = {}) {
  let U = cache.get('U');
  if (!U) { U = { mudCol: { value: new THREE.Color(mudCol) }, dustCol: { value: new THREE.Color(dustCol) }, Y: { value: new THREE.Vector4(y0, y1, yTop, edge) },
    K: { value: new THREE.Vector4(mud, dust, streak, patchK) }, M: { value: new THREE.Vector4(mot, grad, seed, 0) } }; cache.set('U', U); }
  // parts with a different mud layout (wheels and tracks in patches) need their own uniforms: keyed by the parameters
  const key = `${y0}|${y1}|${yTop}|${edge}|${patchK}|${mud}|${dust}|${streak}|${grad}`; let V = cache.get(key);
  if (!V) { V = { mudCol: U.mudCol, dustCol: U.dustCol, Y: { value: new THREE.Vector4(y0, y1, yTop, edge) }, K: { value: new THREE.Vector4(mud, dust, streak, patchK) },
    M: { value: new THREE.Vector4(mot, grad, seed, 0) }, mats: new Map(), k0: [mud, dust, streak] }; cache.set(key, V); (cache.get('all') || cache.set('all', []).get('all')).push(V); }
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), Mx = new THREE.Matrix4(), v = new THREE.Vector3(), B = new THREE.Vector3(...base), im = new THREE.Matrix4();
  const one = m => { if (!m || !(m.isMeshStandardMaterial) || m.transparent || m.userData.noWeather) return m; let c = V.mats.get(m); if (!c) { c = patch(m, V); V.mats.set(m, c); } return c; };
  root.traverse(o => { if (!o.isMesh || o.userData.noWeather) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material]; if (!mats.some(m => m && m.isMeshStandardMaterial && !m.transparent)) return;
    Mx.multiplyMatrices(inv, o.matrixWorld); let g = o.geometry; const tag = local ? 'L' : base.map(x => x.toFixed(3)).join(',') + '|' + Mx.elements.map(x => x.toFixed(3)).join(',');
    if (g.userData.wTag && g.userData.wTag !== tag) { g = o.geometry = g.clone(); g.userData = { ...g.userData, wTag: null }; }
    if (!g.userData.wTag) { const p = g.attributes.position, a = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(Mx); if (!local) v.add(B); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; }
      g.setAttribute('aW', new THREE.BufferAttribute(a, 3));
      if (o.isInstancedMesh) { const b = new Float32Array(o.count * 3), z = new THREE.Vector3().setFromMatrixPosition(Mx);
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); v.setFromMatrixPosition(im).applyMatrix4(Mx).sub(z); b[i * 3] = v.x; b[i * 3 + 1] = v.y; b[i * 3 + 2] = v.z; }
        g.setAttribute('aWi', new THREE.InstancedBufferAttribute(b, 3)); }
      g.userData.wTag = tag; }
    o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
  return { U: V, cache, set(o = {}) { for (const W of cache.get('all')) { const k = W.K.value; if (o.mud != null) k.x = W.k0[0] * o.mud; if (o.dust != null) k.y = W.k0[1] * o.dust; if (o.streak != null) k.z = W.k0[2] * o.streak; }
    if (o.mudCol) U.mudCol.value.set(o.mudCol); if (o.dustCol) U.dustCol.value.set(o.dustCol); } };
}

// presets for tank parts (frame of the machine: ground y = 0, bottom of the hull 0.40 m, fenders about 1.05 m, roof about 2.45 m). weatherParts(parts, o): parts = [{ obj, at, ty }], ty selects a preset (hull, turret, engine, gearbox, wheel, track); o = extra options, also per type: o[ty]
export const TANK = { hull: { y0: .45, y1: .84, yTop: 2.3, edge: .36 }, turret: { mud: .0, y0: -9, y1: -8, yTop: 2.4, dust: .3 }, engine: { mud: .2, y0: 98, y1: 99, yTop: 100, patch: 1, dust: .1, streak: .5, grad: 0 },
  gearbox: { mud: .2, y0: 98, y1: 99, yTop: 100, patch: 1, dust: .1, streak: .5, grad: 0 }, wheel: { local: true, mud: .62, y0: 98, y1: 99, yTop: 100, patch: .8, dust: 0, grad: 0 },
  track: { local: true, mud: .55, y0: 98, y1: 99, yTop: 100, patch: .75, dust: 0, grad: 0 } };
export function weatherParts(parts, o = {}) { const cache = new Map(); let h = null; for (const p of parts) { const w = weather(p.obj, { base: p.at, cache, ...o, ...(TANK[p.ty] || {}), ...(o[p.ty] || {}) }); h = h || w; } return h; }
