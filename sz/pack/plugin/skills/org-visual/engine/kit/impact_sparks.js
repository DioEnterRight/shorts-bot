// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// kit/impact_sparks.js (1.2): IMPACT SPARKS: a burst of glowing streaks thrown from a point where something strikes a metal plate or the ground. Pure function of event age age = t - t0 (no Math.random, no state between frames).
//   sparks(ctx, { n = 240, parent }) → { mesh, set(t, hits) }
//       hits = [{ t0, pos: Vector3 | [x, y, z] (impact point), dir = (0, 1, 0) (axis of the burst), k (strength; missing → 1, .7, .55 by order: the first hit is the biggest),
//                 plate = pos.y - .035 (height of the plate under the impact point), plateR = .2 (radius of the plate around the point), floor = 0 }]
//       A burst of short glowing streaks (length = the path of ~1/45 s) on ballistic paths: they fly sideways and slightly up (50-90° from dir), bounce off the plate
//       (or the ground), and fade from yellow-white through orange within .5 s. Additive HDR colours (bloom); the target alpha is kept.
//       Each hit also gets a short flash disc on the plate in the impact frames (a glowing disc perpendicular to the burst axis, 2 frames; it is a child of mesh, so visibility follows it).
//       Film use: call set(t, hits) every frame with the list of impacts (a bullet on armour, a hammer on a plate); up to 3 hits get a flash disc.
import * as THREE from 'three';
import { additive } from './light.js';
const V3 = THREE.Vector3, PI = Math.PI, TAU = PI * 2, GR = 9.8;
const hh = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const v3 = a => a && a.isVector3 ? a : new V3(...(a || [0, 1, 0]));
const KDEF = [1, .7, .55];

export function sparks(ctx, { n = 240, parent } = {}) {
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -.5), mat = additive(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.castShadow = mesh.receiveShadow = false;
  for (let i = 0; i < n; i++) mesh.setColorAt(i, new THREE.Color(0, 0, 0));
  (parent || ctx.scene).add(mesh);
  // flash on the plate in the impact frames = a glowing disc perpendicular to the burst axis, 2 frames (children of mesh, visibility follows it)
  const flashes = [0, 1, 2].map(() => { const f = new THREE.Mesh(new THREE.CircleGeometry(1, 32), additive(new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), side: THREE.DoubleSide, depthWrite: false }))); f.renderOrder = 9; f.frustumCulled = false; mesh.add(f); return f; });
  const o = new THREE.Object3D(), c = new THREE.Color(), d = new V3(), s1 = new V3(), s2 = new V3(), v = new V3(), p = new V3(), vel = new V3();
  const hide = i => { o.position.set(0, -99, 0); o.scale.setScalar(1e-5); o.rotation.set(0, 0, 0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.setRGB(0, 0, 0)); };
  return { mesh, set(t, hits = []) {
    const per = Math.floor(n / Math.max(1, hits.length)); let used = 0;
    hits.forEach((h, j) => {
      const age = t - h.t0, k = h.k ?? KDEF[Math.min(j, 2)], pos = v3(h.pos), pl = h.plate ?? pos.y - .035, pR = h.plateR ?? .2, fl = h.floor ?? 0, cnt = Math.round(per * Math.min(1, k));
      d.copy(v3(h.dir)).normalize(); s1.set(1, 0, 0).cross(d); if (s1.lengthSq() < 1e-4) s1.set(0, 0, 1).cross(d); s1.normalize(); s2.crossVectors(d, s1);
      for (let q = 0; q < per; q++) { const i = used + q, sd = q + 97 * j + 13;
        const life = (.18 + .32 * hh(sd, 4)) * 1.25;
        if (q >= cnt || age < 0 || age > life) { hide(i); continue; }
        const th = (50 + 40 * hh(sd, 1)) * PI / 180, ph = hh(sd, 2) * TAU, sp = (1.6 + 3.2 * Math.pow(hh(sd, 3), 1.5)) * (.6 + .4 * k);
        v.copy(d).multiplyScalar(Math.cos(th)).addScaledVector(s1, Math.sin(th) * Math.cos(ph)).addScaledVector(s2, Math.sin(th) * Math.sin(ph)).multiplyScalar(sp);
        // landing: first the plate (if it lands within the plate radius), otherwise the ground
        const tc = yp => { const dy = pos.y - yp, D = v.y * v.y + 2 * GR * dy; return D < 0 ? 1e9 : (v.y + Math.sqrt(D)) / GR; };
        let tb = tc(pl), yb = pl; const hx = v.x * tb, hz = v.z * tb;
        if (!(pos.y > pl && Math.hypot(hx, hz) < pR)) { tb = tc(fl); yb = fl; }
        if (age <= tb) { p.set(pos.x + v.x * age, pos.y + v.y * age - .5 * GR * age * age, pos.z + v.z * age); vel.set(v.x, v.y - GR * age, v.z); }
        else { const a2 = age - tb, vx = v.x * .45, vz = v.z * .45, vy = -(v.y - GR * tb) * .32;
          p.set(pos.x + v.x * tb + vx * a2, Math.max(yb + .002, yb + vy * a2 - .5 * GR * a2 * a2), pos.z + v.z * tb + vz * a2); vel.set(vx, vy - GR * a2, vz); }
        const u = age / life, spd = vel.length(), len = Math.min(.36, Math.max(.04, spd * .07)), w = .022 * (1 - .4 * u);
        o.position.copy(p); o.lookAt(p.x + vel.x, p.y + vel.y, p.z + vel.z); o.scale.set(w, w, len); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
        const f = (1 - u * u) * (.7 + .3 * k);
        c.setRGB(5.2 - 2.4 * u, 4.2 - 3.4 * u, 2.2 - 2.05 * u).multiplyScalar(f * 2.2); mesh.setColorAt(i, c); }
      used += per;
      const fl2 = flashes[j]; if (fl2) { const fa = age >= 0 && age < 2 / 30 ? 1 - age * 12 : 0; fl2.visible = fa > 0; if (fa > 0) { fl2.position.copy(pos).addScaledVector(d, .004); fl2.quaternion.setFromUnitVectors(new V3(0, 0, 1), d); fl2.scale.setScalar(.15 * (.6 + .4 * k) * (1 + age * 6)); fl2.material.color.setRGB(9, 6, 2.5).multiplyScalar(fa * (.6 + .4 * k)); } } });
    for (let j = hits.length; j < flashes.length; j++) flashes[j].visible = false;
    for (let i = used; i < n; i++) hide(i);
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } };
}
