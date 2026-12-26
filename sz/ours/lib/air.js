// lib/air.js (Cons & Coins): what hangs in the air and what stands near the lens: dust in the light, light shafts, small birds, a dark object close to the camera,
// a warm glow for a jump in time. Measured on Dio's Hindi reference video (24 Dec 2026), drawn in our own way in real 3D. Every function is pure in t.
//   const a = air(ctx, W, P.light.p.air)       { dust: { n, col, box }, shafts: [{ from, to, w, col, k }], birds: { n, y, from, to } } → { update(t) }
//   near(ctx, W, camAt, { kind, side, t0 })    a dark object at the picture's edge, in the world: the camera passes it, so it slides out by itself (kind: post | leaves | cloth)
//   glow(ctx, [[t, amount]], half = .45)       → f(t): warm bloom that swells and goes at each t (a jump in time hides behind it)
//   rim(ctx, k)                                a brighter edge toward the light on every figure
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// light added to the picture; the alpha (the engine's mask: 1 = world, 0 = figure) stays as it is
const added = m => Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });

function dust(ctx, W, { n = 110, col = '#ffe2b0', box = [1, 1.3, 0, 5, 2.4, 5], size = .011, k = .9 }) {
  const g = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 6), added(new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), fog: false })), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V(1, 1, 1);
  g.name = 'air dust'; g.frustumCulled = false; g.castShadow = g.receiveShadow = false; ctx.scene.add(g);
  const D = Array.from({ length: n }, (_, i) => ({ p: [0, 1, 2].map(j => box[j] + (rnd(i * 7 + j) - .5) * box[j + 3]), v: [0, 1, 2].map(j => (rnd(i * 13 + j + 50) - .5) * [.10, .05, .10][j]), f: 1 + 2 * rnd(i + 90), z: size * (.45 + rnd(i + 120)) }));
  return t => { ctx.camera.getWorldQuaternion(q); D.forEach((d, i) => { const w = d.p.map((x, j) => { const h = box[j + 3], y = x + d.v[j] * t + .05 * Math.sin(d.f * t + i + j) - box[j] + h / 2; return box[j] - h / 2 + ((y % h) + h) % h; });
    s.setScalar(d.z * (.55 + .45 * Math.sin(d.f * 1.7 * t + i * 2.4))); g.setMatrixAt(i, M.compose(W.at(...w), q, s)); }); g.instanceMatrix.needsUpdate = true; };
}
// a beam: three crossed sheets, bright at the window, gone at the floor, soft at both sides
function shaft(ctx, W, { from, to, w = .5, col = '#ffd59a', k = .16 }) {
  const a = W.at(...from), b = W.at(...to), g = new THREE.Group(), len = a.distanceTo(b); g.name = 'air shaft';
  const m = added(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { col: { value: new THREE.Color(col) }, k: { value: k } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; uniform vec3 col; uniform float k; void main(){ float s = sin(3.14159 * u.x); gl_FragColor = vec4(col, k * s * s * smoothstep(0., .12, u.y) * smoothstep(1., .82, u.y) * (.25 + .75 * u.y)); }' }));
  for (let i = 0; i < 3; i++) { const geo = new THREE.PlaneGeometry(w, len); geo.translate(0, len / 2, 0); geo.rotateY(i * Math.PI / 3); const q = new THREE.Mesh(geo, m); q.name = 'air shaft'; q.castShadow = false; g.add(q); }
  g.position.copy(b); g.quaternion.setFromUnitVectors(V(0, 1, 0), a.clone().sub(b).normalize()); ctx.scene.add(g);
}
// small birds far off: two wings that beat, each on its own straight line; from, to = local points of the flock's middle at 0 and 10 s
function birds(ctx, W, { n = 6, from = [22, 13, -14], to = [20, 15, 16], span = .55, col = '#e9e2f2' }) {
  const m = new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, fog: false }), B = [];
  for (let i = 0; i < n; i++) { const g = new THREE.Group(); g.name = 'air bird';
    const wing = s => { const h = new THREE.Group(), x = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .06, s * span * .5, 0, .02, s * span * .5, 0, -.03, 0, 0, .06, s * span * .5, 0, -.03, 0, 0, -.07], 3)); const q = new THREE.Mesh(x, m); q.name = 'air bird'; h.add(q);
      const tip = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .02, s * span * .5, 0, -.09, 0, 0, -.03], 3)), m); tip.name = 'air bird'; tip.position.x = s * span * .5; h.add(tip); g.add(h); return { h, tip, s }; };
    B.push({ g, w: [wing(1), wing(-1)], o: [rnd(i + 3) * 5 - 2.5, rnd(i + 9) * 2.4, rnd(i + 21) * 6 - 3], f: 2.2 + rnd(i + 33) }); ctx.scene.add(g); }
  const a = V(...from), b = V(...to), dir = b.clone().sub(a);
  return t => B.forEach((x, i) => { const p = a.clone().addScaledVector(dir, t / 10).add(V(...x.o)); p.y += .15 * Math.sin(t * 1.3 + i); x.g.position.copy(W.at(p.x, p.y, p.z)); const e = W.dir(dir.x, 0, dir.z); x.g.rotation.y = Math.atan2(e.x, e.z);
    const u = Math.sin(2 * Math.PI * x.f * t + i * 1.9); for (const { h, tip, s } of x.w) { h.rotation.z = s * (.15 + .55 * u); tip.rotation.z = -s * (.2 + .35 * u); } });
}
export function air(ctx, W, o = {}) {
  const U = []; if (o?.dust) U.push(dust(ctx, W, o.dust)); for (const s of o?.shafts || []) shaft(ctx, W, s); if (o?.birds) U.push(birds(ctx, W, o.birds));
  return { update: t => U.forEach(f => f(t)) };
}

// the dark object near the lens. It covers `cover` of the picture's width at time t0, stands `ahead` metres before the camera and never nearer than 1.4 m to the action
export function near(ctx, W, camAt, { kind = 'post', side = 1, t0 = 0, ahead = .95, cover = .15, centre }) {
  const c = camAt(t0), p = V(c[0], c[1], c[2]), f = V(c[3], c[4], c[5]).sub(p), D = Math.min(ahead, Math.hypot(f.x, f.z) - 1.4); if (!(D > .35)) return null;
  f.y = 0; f.normalize(); const r = V(-f.z, 0, f.x), half = D * Math.tan(c[6] * Math.PI / 360) * 9 / 16, col = new THREE.MeshStandardMaterial({ color: '#1b1420', roughness: 1 }), g = new THREE.Group(); g.name = 'near ' + kind;
  const add = (geo, m = col) => { const q = new THREE.Mesh(geo, m); q.name = g.name; q.castShadow = false; g.add(q); return q; }, rad = .07, y0 = W.at(0, 0, 0).y;
  g.position.copy(p).addScaledVector(f, D).addScaledVector(r, side * (half * (1 - 2 * cover) + (kind === 'post' ? rad : 0))); g.position.y = y0;
  if (kind === 'post') { add(new THREE.CylinderGeometry(rad, rad, 7, 20).translate(0, 3.5, 0)); add(new THREE.CylinderGeometry(rad * 1.5, rad * 1.7, .16, 20).translate(0, .08, 0)); }
  if (kind === 'leaves') { const leaf = new THREE.MeshStandardMaterial({ color: '#16261f', roughness: .9, side: THREE.DoubleSide }), top = c[1] - y0 - .12; add(new THREE.CylinderGeometry(.13, .1, .3, 18).translate(side * .1, Math.max(.15, top - .5), 0)); add(new THREE.BoxGeometry(.34, Math.max(.02, top - .65), .34).translate(side * .1, Math.max(.01, (top - .65) / 2), 0));
    for (let i = 0; i < 11; i++) { const L = .34 + .2 * rnd(i + 4), s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.035, L * .45, 0, L); s.quadraticCurveTo(-.035, L * .45, 0, 0); const q = add(new THREE.ShapeGeometry(s, 8), leaf); q.position.set(side * .1, Math.max(.3, top - .36), 0); q.rotation.set((rnd(i + 11) - .5) * .9, rnd(i + 30) * 6.28, (rnd(i + 17) - .5) * 1.7); } }
  if (kind === 'cloth') { const s = new THREE.PlaneGeometry(half * 2.6, .5, 24, 4), P = s.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, .03 * Math.sin(P.getX(i) * 26)); s.computeVertexNormals(); const q = add(s, new THREE.MeshStandardMaterial({ color: '#3a1626', roughness: 1, side: THREE.DoubleSide }));
    g.position.copy(p).addScaledVector(f, D); q.position.y = c[1] - y0 + half * 16 / 9 * (1 - .13) + .25; g.position.y = y0; q.rotation.y = Math.atan2(-f.x, -f.z); }
  ctx.scene.add(g); return g;
}
export function glow(ctx, at, half = .45) {
  const P = ctx.post.P, b0 = P.bloom, e0 = P.expo, u0 = ctx.U.expo.value;
  return t => { const k = Math.max(0, ...at.map(([a, m = 1]) => m * sm(1 - Math.abs(t - a) / half))); P.bloom = b0 + 2.4 * k; P.expo = e0 * (1 + 1.9 * k); ctx.U.expo.value = u0; };
}
export function rim(ctx, k) { ctx.scene.traverse(m => { const u = m.isMesh && m.material?.uniforms?.rimK; if (u) u.value = k; }); }
