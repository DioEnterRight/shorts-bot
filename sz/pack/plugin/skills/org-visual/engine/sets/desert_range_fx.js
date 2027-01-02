// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_range_fx.js: EXPLOSIONS of the desert range (helper of sets/desert_range.js). A soft cartoon effect, nobody gets hurt: a flash (star + glow), a fireball of stacked puffs
// that turns into a grey-brown column of smoke carried by the wind, flying planks and sheets, warm light on the surroundings, scorched ground. All a pure function of the time since ignition.
import * as THREE from 'three';
import { clamp, sst, lerp, easeOut } from '../core/util.js';
import { WIND } from './desert_range_kit.js';

const NF = 30, NC = 30, ND = 12, PER = 6.0, G = 14;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// origins = [{ o: [x, y, z] centre of the blast, s: [x, y, z] smoke source, k: scale, g: [x, z, r] scorched ground }] in local coordinates
export function buildFx(ctx, group, mats, origins, R) {
  const nb = origins.length, W = [WIND[0], WIND[1]];
  // ── puffs: instanced spheres, colour in instanceColor, glow in aGlow ──
  const pm = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); pm.customProgramCacheKey = () => 'desert_range_puff';
  pm.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec3 aGlow; varying vec3 vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; { vec3 q = position * 2.6 + float(gl_InstanceID) * 1.7; transformed += normal * (sin(q.x) * sin(q.y + 1.3) * sin(q.z + 2.1) + .5 * sin(q.x * 2.3 + 1.) * sin(q.y * 2.1) * sin(q.z * 2.7 + .5)) * .17; }');
    sh.fragmentShader = 'varying vec3 vGlow;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * (.72 + .28 * clamp(dot(normalize(vNormal), vec3(0., 1., 0.)) * .5 + .8, 0., 1.));'); };
  const nP = nb * (NF + NC), puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 5), pm, nP), glow = new THREE.InstancedBufferAttribute(new Float32Array(nP * 3), 3); puffs.geometry.setAttribute('aGlow', glow);
  puffs.castShadow = true; puffs.receiveShadow = false; puffs.frustumCulled = false; puffs.name = 'boomPuffs'; group.add(puffs);
  const F = [], Cp = [];
  for (let b = 0; b < nb; b++) { const k = origins[b].k;
    for (let i = 0; i < NF; i++) { const core = i < 5, az = R() * 6.2832, el = Math.asin(Math.pow(R(), .75)) * (core ? 1 : .92), d = core ? .6 * R() : 1.5 + 3.0 * R(), g = .2 + .16 * R();
      F.push({ t: [Math.cos(az) * Math.cos(el) * d * k, Math.sin(el) * d * k * .9 + (core ? .4 : 0), Math.sin(az) * Math.cos(el) * d * k], dl: core ? 0 : .02 + .16 * R(), S: (core ? 2.5 : 1.25 + 1.5 * R() * (1.15 - .4 * Math.sin(el))) * k, L: 2.5 + 2.2 * R(), th: core ? 1.5 + .4 * R() : .45 + .5 * R(), bu: 1 + .6 * R(), sm: [g * 1.12, g, g * .9], el }); }
    for (let j = 0; j < NC; j++) { const g = .85 + .3 * R(); Cp.push({ ph: j / NC * PER, wx: (R() - .5) * 1.1, wz: (R() - .5) * 1.1, wp: R() * 6.28, S: (.8 + .45 * R()) * k, g }); } }
  // ── debris: planks and sheets ──
  const dm = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0 }), debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dm, nb * ND); debris.castShadow = debris.receiveShadow = true; debris.frustumCulled = false; debris.name = 'boomDebris'; group.add(debris);
  const D = [], dc = new THREE.Color();
  for (let b = 0; b < nb; b++) for (let i = 0; i < ND; i++) { const az = R() * 6.2832, sp = 3 + 7 * R(), panel = b === 1 ? i % 2 === 0 : b === 2 ? i % 3 === 0 : i % 4 === 0, tk = R();
    D.push({ v: [Math.cos(az) * sp, 9 + 8 * R(), Math.sin(az) * sp], ax: new THREE.Vector3(R() - .5, R() - .5, R() - .5).normalize(), w: 4 + 9 * R(), yaw: R() * 6.28, zParam: panel ? [.9 + .5 * R(), .025, .6 + .3 * R()] : [1.0 + .9 * R(), .035, .14 + .05 * R()] });
    debris.setColorAt(b * ND + i, panel ? dc.setRGB(.2 + .12 * tk, .19 + .11 * tk, .17 + .1 * tk) : dc.setRGB(.2 + .14 * tk, .13 + .09 * tk, .08 + .05 * tk)); }
  debris.instanceColor.needsUpdate = true;
  // ── flash: a star and a glow facing the camera (additive, the target alpha stays) ──
  const flashes = origins.map((og, b) => { const m = new THREE.ShaderMaterial({ uniforms: { uS: { value: 1 }, uA: { value: 0 }, uG: { value: 0 }, uRot: { value: b * 1.3 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: 'uniform float uS; varying vec2 vQ; void main(){ vQ = position.xy; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy * uS; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float uA, uG, uRot; varying vec2 vQ; void main(){ float r = length(vQ), th = atan(vQ.y, vQ.x) + uRot; float st = mix(.36, 1., pow(abs(cos(th * 4.5)), 5.)) * .98, a = smoothstep(st, st * .8, r), g = exp(-r * r * 6.);
        gl_FragColor = vec4(vec3(1., .86, .52) * a * uA + vec3(1., .62, .26) * g * uG, 1.); }` });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.position.set(og.o[0], og.o[1], og.o[2]); o.frustumCulled = false; o.renderOrder = 5; o.visible = false; o.name = 'boomFlash' + b; group.add(o); return o; });
  // ── warm light on the surroundings ──
  const lights = origins.map((og, b) => { const l = new THREE.PointLight(new THREE.Color(1, .58, .24), 0, 0, 2); l.position.set(og.o[0], og.o[1] + 1.5, og.o[2]); l.name = 'boomLight' + b; group.add(l); return l; });
  // ── scorched ground: a dark patch with an irregular edge (transparent, the target alpha stays) ──
  const sm = ctx.keepAlpha(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  const scorch = origins.map((og, b) => { const nr = 7, na = 36, pos = [], col = [], idx = [], [gx, gz, gr] = og.g;
    for (let i = 0; i <= nr; i++) for (let j = 0; j < na; j++) { const a = j / na * 6.2832, wob = 1 + .16 * Math.sin(a * 3 + b) + .1 * Math.sin(a * 7 + b * 2.1) + .07 * Math.sin(a * 13 + 1.3), rr = i / nr, r = rr * gr * wob, v = .035 + .05 * rr; pos.push(gx + Math.cos(a) * r, .022, gz + Math.sin(a) * r); col.push(v * 1.1, v, v * .9, (1 - sst(.45, 1, rr)) * .93); }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const j2 = (j + 1) % na, a = i * na + j, c = i * na + j2, d = (i + 1) * na + j, e = (i + 1) * na + j2; idx.push(a, c, e, a, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
    const o = new THREE.Mesh(g, sm); o.receiveShadow = true; o.renderOrder = 2; o.visible = false; o.name = 'scorch' + b; group.add(o); return o; });

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), QI = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), col = new THREE.Color(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  const hot = [2.3, .7, .1], white = [4.4, 2.7, .7], fireA = [.95, .55, .2], dark = [.1, .085, .075], light = [.44, .39, .34], ember = [2.2, .7, .12];
  function apply(t, boom, smoke) {
    for (let b = 0; b < nb; b++) { const tau = boom[b] === undefined ? -1 : boom[b], og = origins[b], on = tau >= 0;
      for (let i = 0; i < NF; i++) { const f = F[b * NF + i], id = b * (NF + NC) + i, a = tau - f.dl; if (!on || a <= 0 || a >= f.L) { puffs.setMatrixAt(id, Z); continue; }
        const k = easeOut(a / .5, 3), aa = Math.min(a, 6), rise = (.7 * aa + .32 * aa * aa) * f.bu * (.35 + .65 * Math.sin(f.el) + .3), dr = .5 * Math.pow(aa, 1.35) * (.5 + .5 * Math.sin(f.el));
        const zParam = f.S * easeOut(a / .28, 2) * (1 + .2 * aa) * (1 - sst(f.L - 1.1, f.L, a)), heat = Math.exp(-a / f.th), gk = sst(.03, .45, heat), fc = mix(hot, white, sst(.55, 1., heat)), al = mix(f.sm, fireA, sst(.12, .6, heat));
        M.compose(P.set(og.o[0] + f.t[0] * k + W[0] * dr, og.o[1] + f.t[1] * k + rise, og.o[2] + f.t[2] * k + W[1] * dr), QI, S.setScalar(Math.max(zParam, 1e-4))); puffs.setMatrixAt(id, M); puffs.setColorAt(id, col.setRGB(al[0], al[1], al[2])); glow.setXYZ(id, fc[0] * gk, fc[1] * gk, fc[2] * gk); }
      for (let j = 0; j < NC; j++) { const c = Cp[b * NC + j], id = b * (NF + NC) + NF + j, t0 = tau - .35 - c.ph; if (!on || t0 < 0 || smoke <= 0) { puffs.setMatrixAt(id, Z); continue; }
        const age = t0 % PER, rise = 2.1 * Math.pow(age, .92), dr = .28 * age + .2 * age * age, zParam = (.55 + .5 * age) * c.S * Math.min(smoke, 1.5) * sst(0, .45, age) * (1 - sst(PER - 1.7, PER, age)), q = sst(0, 5, age), al = mix(dark, light, q), gk = sst(.45, 0, age) * sst(10, 3, tau) * Math.min(smoke, 1);
        M.compose(P.set(og.s[0] + c.wx * (.4 + .5 * age) * .5 + Math.sin(age * 1.1 + c.wp) * .35 + W[0] * dr, og.s[1] + rise, og.s[2] + c.wz * (.4 + .5 * age) * .5 + Math.cos(age * .9 + c.wp) * .35 + W[1] * dr), QI, S.setScalar(Math.max(zParam, 1e-4))); puffs.setMatrixAt(id, M);
        puffs.setColorAt(id, col.setRGB(al[0] * c.g * 1.08, al[1] * c.g, al[2] * c.g * .94)); glow.setXYZ(id, ember[0] * gk, ember[1] * gk, ember[2] * gk); }
      for (let i = 0; i < ND; i++) { const d = D[b * ND + i], id = b * ND + i, a = tau - .03; if (!on || a <= 0) { debris.setMatrixAt(id, Z); continue; }
        const h0 = og.o[1] - .05, T = (d.v[1] + Math.sqrt(d.v[1] * d.v[1] + 2 * G * h0)) / G, tt = Math.min(a, T);
        P.set(og.o[0] + d.v[0] * tt, a < T ? og.o[1] + d.v[1] * tt - .5 * G * tt * tt : .03 + d.zParam[1] / 2, og.o[2] + d.v[2] * tt);
        if (a < T) Q.setFromAxisAngle(d.ax, d.w * tt); else Q.setFromEuler(E.set(0, d.yaw, 0)); M.compose(P, Q, S.set(d.zParam[0], d.zParam[1], d.zParam[2])); debris.setMatrixAt(id, M); }
      const fl = flashes[b], fu = fl.material.uniforms; fl.visible = on && tau < .5; if (fl.visible) { fu.uS.value = og.k * (2 + 9.5 * easeOut(tau / .11, 2)) * (1 + .5 * sst(.1, .5, tau)); fu.uA.value = 9 * (1 - sst(.05, .24, tau)); fu.uG.value = 7 * Math.exp(-tau / .13); }
      lights[b].intensity = on ? (3200 * Math.exp(-tau / .16) + 420 * Math.exp(-tau / 1.2) + (tau < 12 ? 55 * Math.min(smoke, 1) * (1 + .3 * Math.sin(t * 17 + b * 2) * Math.sin(t * 7.3 + b)) * sst(12, 6, tau) : 0)) * og.k : 0;
      scorch[b].visible = on && tau >= .08; }
    puffs.instanceMatrix.needsUpdate = true; if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true; glow.needsUpdate = true; debris.instanceMatrix.needsUpdate = true;
  }
  for (let i = 0; i < nP; i++) { puffs.setMatrixAt(i, Z); puffs.setColorAt(i, col.setRGB(.2, .2, .2)); }
  return { apply, puffs, debris, lights, scorch };
}
