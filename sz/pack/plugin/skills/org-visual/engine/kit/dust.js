// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/dust.js (1.2): DUST AND MUD: impact dust puffs, a soft dust veil behind tracked or wheeled vehicles, and flying clods of mud. Pure functions of time: no Math.random and no state between frames.
//   impact(ctx, { max = 12, per = 12, stones = 6, col = '#a59c8c' (gravel), stoneCol, parent }) → { mesh (Group), set(t, list) }     (alias: dust)
//       list = [{ t0, pos (impact point on the ground), r = .4 (reach), k = 1 }]: soft puffs (3-4 merged spheres) run out from the impact point, rise, grow and thin out (per-instance alpha)
//       within ~1.1 s; small stones jump off, bounce once and stay lying (hidden after 3 s). Keeps the target alpha.
//       Film use: a shell or a heavy object hitting the ground, a landing.
//   trail(ctx, { n = 1800, col = '#c9b591', solids = 400, parent }) → { mesh (Group), soft, set(t, emitters) }
//       emitters = [{ at(t) → { p, dir, v } (position of the vehicle's centre on the ground, driving direction, speed in m/s at time t), gauge = 2.45, back = 2.75, k = 1, life = 6.5, dt = .12 }]
//       or { path(s) → { p, dir }, s (distance travelled now), v } (constant speed). For a vehicle: { path(s) → { p, dir }, s, v }.
//       Every dt seconds a trio of soft semi-transparent puffs facing the camera is born behind the vehicle (two low dense ones at the tracks, a taller thinner one in the middle) at the place
//       where the vehicle was then: they grow to a radius of ~3 m, rise to 4-6 m, drift with the wind and thin out. Right behind the tracks a few solid clods and stones appear (first second).
//       Soft particles are sorted back to front by ctx.camera on every set (call set after the camera is set). Strength follows speed (a standing vehicle raises no dust).
//       Film use: dust behind a convoy or a single vehicle driving across dry ground.
//   mud(ctx, { n = 220, col = '#4b3a2b', parent }) → { mesh, set(t, emitters) }
//       emitters = [{ p: [x, y, z] | Vector3 | (t) → Vector3 (throw-off point, e.g. a track sprocket), dir (throw direction), speed = 3.5, rate = 14 (clods per s),
//                     t0 = 0, t1 = ∞ (when the track throws), k = 1 (size), floor = 0 (ground height), spread = .45, col (colour of the source, e.g. gravel '#8d8579'), size = 1 }]
//       Clods fly on ballistic paths, spin, land on the ground and stay lying flattened (hidden 2.5 s after they are born). The colour and size are set per source
//       (e.col, e.size; gravel = grey stones); the material is white and the instance carries the colour (without e.col = col).
import * as THREE from 'three';
import * as M from './mat.js';
const V3 = THREE.Vector3, PI = Math.PI, TAU = PI * 2, GR = 9.8;
const hh = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const v3 = a => a && a.isVector3 ? a : new V3(...(a || [0, 1, 0]));
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// puff = 3-4 merged spheres (three shapes), flattened when drawn
function cloudGeo(v) { const parts = [], n = 3 + (v % 2);
  for (let i = 0; i < n; i++) { const r = .5 + .3 * hh(v * 7 + i, 1), a = i / n * TAU + hh(v, i) * .9, d = i ? .42 + .15 * hh(v, i + 4) : 0;
    parts.push(new THREE.IcosahedronGeometry(r, 2).translate(Math.cos(a) * d, (hh(v * 3 + i, 2) - .5) * .25, Math.sin(a) * d)); }
  return M.G.merge(parts); }

export function impact(ctx, { max = 12, per = 12, stones = 6, col = '#a59c8c', stoneCol = '#7d7466', parent } = {}) {
  const mesh = new THREE.Group(); (parent || ctx.scene).add(mesh);
  const N = max * per, V = 3, cl = [], alphas = [];
  // material with per-instance alpha (aA): puffs thin out; keeps the target alpha
  const mat = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: col, roughness: 1, metalness: 0, transparent: true, depthWrite: false }));
  mat.onBeforeCompile = sh => { sh.vertexShader = 'attribute float aA; varying float vA;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = aA;');
    sh.fragmentShader = 'varying float vA;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vA;'); };
  mat.customProgramCacheKey = () => 'ORG_dust_alpha';
  for (let v = 0; v < V; v++) { const n = Math.ceil(N / V), g = cloudGeo(v), a = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('aA', a); alphas.push(a);
    const m = new THREE.InstancedMesh(g, mat, n); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.renderOrder = 4; mesh.add(m); cl.push(m); }
  const st = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: stoneCol, roughness: .9, flatShading: true }), max * stones);
  st.frustumCulled = false; st.castShadow = st.receiveShadow = true; mesh.add(st);
  const o = new THREE.Object3D(), off = (m, i) => { o.position.set(0, -99, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1e-5); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
  return { mesh, set(t, list = []) {
    const cnt = cl.map(() => 0); let sc = 0;
    for (let e = 0; e < Math.min(max, list.length); e++) { const ev = list[e], pos = v3(ev.pos), r = ev.r ?? .4, k = ev.k ?? 1, age = t - ev.t0;
      // soft puffs: they run out from the impact point, rise, grow and thin out (~1.1 s)
      for (let q = 0; q < per; q++) { const sd = q + 31 * e + 7, v = q % V, m = cl[v], i = cnt[v]++, L = .9 + .35 * hh(sd, 1), u = (age - q * .006) / L;
        if (u <= 0 || u >= 1) { off(m, i); alphas[v].array[i] = 0; continue; }
        const a = q / per * TAU + (hh(sd, 2) - .5) * .6, reach = r * (.7 + .6 * hh(sd, 3)), d = reach * (.1 + .9 * (1 - Math.pow(1 - u, 2.2)));
        const s = r * .28 * k * (.6 + .5 * hh(sd, 4)) * (.35 + .65 * sst(0, .3, u)) * (1 + .7 * u), y = pos.y + s * .45 + u * r * (.35 + .3 * hh(sd, 8));
        o.position.set(pos.x + Math.cos(a) * d, y, pos.z + Math.sin(a) * d); o.rotation.set(hh(sd, 5) * .6, -a + hh(sd, 6) * 2, hh(sd, 7) * .5);
        o.scale.set(s * 1.15, s * .8, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); alphas[v].array[i] = .8 * sst(0, .06, u) * (1 - sst(.2, 1, u)); }
      // stones: they jump off, bounce once and stay lying (hidden after 3 s)
      for (let q = 0; q < stones; q++, sc++) { const sd = q + 53 * e + 3; if (age <= 0 || age > 3) { off(st, sc); continue; }
        const a = (q + hh(sd, 1)) / stones * TAU, vh = (.5 + .6 * hh(sd, 2)) * Math.sqrt(k), vy = (1 + .8 * hh(sd, 3)) * Math.sqrt(k), t1 = 2 * vy / GR, vy2 = vy * .32, t2 = 2 * vy2 / GR;
        let x, y; if (age < t1) { x = vh * age; y = vy * age - .5 * GR * age * age; } else if (age < t1 + t2) { const b = age - t1; x = vh * t1 + vh * .45 * b; y = vy2 * b - .5 * GR * b * b; } else { x = vh * t1 + vh * .45 * t2; y = 0; }
        const zParam = (.011 + .01 * hh(sd, 4)) * (.8 + .4 * k), spin = Math.min(age, t1 + t2) * 14;
        o.position.set(pos.x + Math.cos(a) * (x + r * .05), pos.y + zParam * .6 + y, pos.z + Math.sin(a) * (x + r * .05)); o.rotation.set(spin + hh(sd, 5) * 3, hh(sd, 6) * 3, spin * .7); o.scale.set(zParam, zParam * .7, zParam * .9); o.updateMatrix(); st.setMatrixAt(sc, o.matrix); } }
    cl.forEach((m, v) => { for (let i = cnt[v]; i < m.count; i++) { off(m, i); alphas[v].array[i] = 0; } m.instanceMatrix.needsUpdate = true; alphas[v].needsUpdate = true; });
    for (; sc < st.count; sc++) off(st, sc); st.instanceMatrix.needsUpdate = true; } };
}

export const dust = impact;

// soft veil (the pattern of kit/steam.js): camera-facing squares with a soft noisy edge; the bottom fades out at the ground (no hard edge against the terrain),
// sorted back to front by the camera. The dust colour is lit by the sun (lighter top, cooler shadowed bottom, glowing against the light).
const SOFT_V = `attribute vec3 aP; attribute vec4 aS; varying vec2 vUv; varying float vA, vSeed, vG, vR; varying vec3 vW;
  void main(){ float zParam = aS.x, rot = aS.z * 6.283; vec2 q = position.xy; q = vec2(q.x * cos(rot) - q.y * sin(rot), q.x * sin(rot) + q.y * cos(rot));
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 w = aP + (right * q.x + up * q.y) * zParam * 2.; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
    vUv = position.xy * 2.; vA = aS.y; vSeed = aS.z; vG = aS.w; vR = zParam; }`;
const SOFT_F = `precision highp float; uniform vec3 uCol, uSun, uSunCol; varying vec2 vUv; varying float vA, vSeed, vG, vR; varying vec3 vW;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ return vn(p) * .5 + vn(p * 2.1 + 3.1) * .3 + vn(p * 4.3 + 7.7) * .2; }
  void main(){ float r = length(vUv); if (r > 1.) discard; float nz = fbm(vUv * 1.6 + vSeed * 37.);
    float a = smoothstep(1., .12, r + (nz - .5) * 1.) * vA * smoothstep(vG - .05, vG + vR * .7, vW.y); if (a < .004) discard;
    vec3 V = normalize(vW - cameraPosition), S = normalize(uSun); float bk = pow(max(dot(V, S), 0.), 2.2), up = clamp(vUv.y * .4 + .5 + (nz - .5) * .7, 0., 1.);
    float sl = .55 + .45 * clamp(S.y * 1.4, 0., 1.);
    vec3 c = mix(uCol * vec3(.58, .60, .68), uCol * 1.35 * sl, up) * mix(vec3(1.), uSunCol, .35) + uSunCol * uCol * bk * 1.4;
    gl_FragColor = vec4(c, a); }`;

export function trail(ctx, { n = 1800, col = '#c9b591', solids = 400, parent } = {}) {
  const mesh = new THREE.Group(); mesh.name = 'dust_trail'; (parent || ctx.scene).add(mesh);
  // soft particles
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), aS = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); aP.setUsage(THREE.DynamicDrawUsage); aS.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', aP); g.setAttribute('aS', aS); g.instanceCount = 0;
  const U = { uCol: { value: new THREE.Color(col) }, uSun: { value: ctx.sunDir }, uSunCol: { value: ctx.sun.color } };
  const soft = new THREE.Mesh(g, ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: U, vertexShader: SOFT_V, fragmentShader: SOFT_F, depthWrite: false, side: THREE.DoubleSide })));
  soft.frustumCulled = false; soft.renderOrder = 6; mesh.add(soft);
  // solid clods at the tracks (small, short-lived) and stones
  const V = 3, cmat = M.matte(col, .97), cl = [];
  for (let v = 0; v < V; v++) { const m = new THREE.InstancedMesh(cloudGeo(v), cmat, Math.ceil(solids / V)); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; mesh.add(m); cl.push(m); }
  const st = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#7d7264', roughness: .9, flatShading: true }), solids);
  st.frustumCulled = false; st.castShadow = st.receiveShadow = true; mesh.add(st);
  const o = new THREE.Object3D(), side = new V3(), at = new V3(), wind = new V3(.3, 0, .12), cam = new V3();
  const off = (m, i) => { o.position.set(0, -99, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1e-5); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
  const norm = (e, t) => { if (e.at) return e.at; const v = e.v ?? 3; return tb => { const q = e.path(e.s - v * (t - tb)); return { p: q.p, dir: q.dir, v }; }; };
  const P = [], ord = [];
  return { mesh, soft, set(t, emitters = []) {
    P.length = 0; const cnt = cl.map(() => 0); let sc = 0; const capC = cl[0].count;
    emitters.forEach((e, ei) => { const AT = norm(e, t), life = e.life ?? 6.5, dt = e.dt ?? .12, J = Math.ceil(life / dt) + 1, gg = (e.gauge ?? 2.45) / 2, back = e.back ?? 2.75, k = e.k ?? 1, i0 = Math.floor(t / dt);
      for (let j = 0; j < J; j++) { const ib = i0 - j, tb = ib * dt, age = t - tb, u = age / life; if (u <= 0 || u >= 1) continue;
        const q = AT(tb), p = v3(q.p), d = v3(q.dir).clone().setY(0).normalize(), str = k * Math.min(1, Math.max(0, (q.v ?? 3) - .3) / 2.7); if (str < .04) continue;
        side.set(d.z, 0, -d.x);
        // soft veil: two low dense puffs at the tracks, one taller thinner one in the middle; they grow to a 3 m radius and rise to ~5 m, drifting behind the column with the wind
        for (let sdx = -1; sdx <= 1; sdx++) { const sd = ib * 3 + sdx + 1 + ei * 7919, h1 = hh(sd, 1), h2 = hh(sd, 2), h3 = hh(sd, 3), mid = sdx === 0;
          if (P.length >= n) break;
          const r = (.7 + 2.4 * (1 - Math.exp(-age * .55))) * (mid ? 1.15 : .9) * (.8 + .4 * h1) * (.6 + .4 * str);
          at.copy(p).addScaledVector(d, -back - (mid ? .6 : 0) - .5 * age * h2).addScaledVector(side, sdx * (gg + .35 * age * (.5 + h3))).addScaledVector(wind, age);
          const y = p.y + r * (mid ? .55 : .35) + (mid ? .75 : .45) * Math.min(age, 4.5) * (.7 + .5 * h3);
          const a = str * (mid ? .15 : .24) * Math.min(1, age / .2) * Math.pow(1 - u, 1.3) * (.75 + .5 * h2);
          P.push([at.x, y, at.z, r, a, h1 * 7 + h3, p.y]); }
        // solid clods right behind the tracks (first second) and stones
        if (age < .9) for (const sdx of [-1, 1]) { const sd = ib * 2 + (sdx > 0) + ei * 6007, v = (sd % V + V) % V, m = cl[v]; if (cnt[v] >= capC) continue; const i = cnt[v]++, uu = age / .9;
          const s = (.14 + .22 * hh(sd, 4)) * str * Math.sin(PI * Math.pow(uu, .5)) * (1 + .6 * uu);
          at.copy(p).addScaledVector(d, -back + .3 - .4 * age).addScaledVector(side, sdx * (gg + .15 * age));
          o.position.set(at.x, p.y + s * .4, at.z); o.rotation.set(0, hh(sd, 5) * 6, 0); o.scale.set(s * 1.3, s * .6, s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
        if (age < .7 && sc < st.count) for (const sdx of [-1, 1]) { if (sc >= st.count) break; const sd = ib * 2 + (sdx > 0) + ei * 4001, vh = .6 + .8 * hh(sd, 6), vy = 1.2 + 1.2 * hh(sd, 7), t1 = 2 * vy / 9.8, ta = Math.min(age, t1);
          const zParam = (.018 + .02 * hh(sd, 8)) * str; at.copy(p).addScaledVector(d, -back + .4 - vh * ta).addScaledVector(side, sdx * gg + (hh(sd, 9) - .5) * .4 * ta);
          o.position.set(at.x, p.y + zParam * .6 + vy * ta - 4.9 * ta * ta, at.z); o.rotation.set(ta * 12, hh(sd, 10) * 3, ta * 7); o.scale.set(zParam, zParam * .7, zParam * .9); o.updateMatrix(); st.setMatrixAt(sc++, o.matrix); } } });
    // sort the soft particles back to front
    cam.copy(ctx.camera.position); ord.length = 0; for (let i = 0; i < P.length; i++) ord.push(i);
    const dist = P.map(q => (q[0] - cam.x) ** 2 + (q[1] - cam.y) ** 2 + (q[2] - cam.z) ** 2); ord.sort((a, b) => dist[b] - dist[a]);
    ord.forEach((i, k) => { const q = P[i]; aP.setXYZ(k, q[0], q[1], q[2]); aS.setXYZW(k, q[3], q[4], q[5], q[6]); });
    g.instanceCount = P.length; aP.needsUpdate = aS.needsUpdate = true;
    cl.forEach((m, v) => { for (let i = cnt[v]; i < m.count; i++) off(m, i); m.instanceMatrix.needsUpdate = true; });
    for (let i = sc; i < st.count; i++) off(st, i); st.instanceMatrix.needsUpdate = true; } };
}

export function mud(ctx, { n = 220, col = '#4b3a2b', parent } = {}) {
  // colour and size per source (e.col, e.size; gravel = grey stones). The material is white and the instance carries the colour (without e.col = col)
  const geo = new THREE.DodecahedronGeometry(1, 0), base = new THREE.Color(col), cc = new THREE.Color(), mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .62, metalness: 0, flatShading: true, envMapIntensity: .9 });
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.name = 'dust_mud'; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; (parent || ctx.scene).add(mesh);
  for (let i = 0; i < n; i++) mesh.setColorAt(i, base);
  const o = new THREE.Object3D(), vel = new V3(), dv = new V3(), p0 = new V3(), MAXA = 2.5;
  const hide = i => { o.position.set(0, -99, 0); o.scale.setScalar(1e-5); o.rotation.set(0, 0, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); };
  return { mesh, set(t, emitters = []) { let used = 0;
    emitters.forEach((e, ei) => { const rate = e.rate ?? 14, t0 = e.t0 ?? 0, t1 = e.t1 ?? 1e9, sp = e.speed ?? 3.5, k = e.k ?? 1, fl = e.floor ?? 0, spr = e.spread ?? .45;
      const iA = Math.max(0, Math.ceil((t - MAXA - t0) * rate)), iB = Math.floor((Math.min(t, t1) - t0) * rate);
      for (let ib = iA; ib <= iB && used < n; ib++) { const tb = t0 + ib / rate, age = t - tb; if (age < 0) continue; const sd = ib * 13 + ei * 1009;
        p0.copy(typeof e.p === 'function' ? e.p(tb) : v3(e.p));
        dv.set(hh(sd, 1) - .5, hh(sd, 2) - .5, hh(sd, 3) - .5).multiplyScalar(spr * 2);
        vel.copy(v3(e.dir)).normalize().add(dv).normalize().multiplyScalar(sp * (.65 + .7 * hh(sd, 4)));
        // landing: y(t) = p0.y + vy t - g t² / 2 = floor
        const D = vel.y * vel.y + 2 * GR * (p0.y - fl), tl = D < 0 ? 0 : (vel.y + Math.sqrt(D)) / GR, ta = Math.min(age, tl), landed = age >= tl;
        const zParam = (.03 + .055 * hh(sd, 5)) * k * (e.size ?? 1); cc.set(e.col ?? col).multiplyScalar(.85 + .3 * hh(sd, 9)); if (!e.col) cc.copy(base); mesh.setColorAt(used, cc);
        o.position.set(p0.x + vel.x * ta, landed ? fl + zParam * .3 : p0.y + vel.y * ta - .5 * GR * ta * ta, p0.z + vel.z * ta);
        const spin = ta * (8 + 10 * hh(sd, 6)); o.rotation.set(spin + hh(sd, 7) * 3, hh(sd, 8) * 3, spin * .6);
        o.scale.set(zParam * 1.2, landed ? zParam * .45 : zParam * .85, zParam); o.updateMatrix(); mesh.setMatrixAt(used++, o.matrix); } });
    for (let i = used; i < n; i++) hide(i); mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } };
}
