// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/war_fx.js: hit effects of the war scenes: an impact star with a ring and ballistic sparks (a shell striking armour), and small dust puffs (a hit on the ground, a dropped part).
// Solid shapes, no transparency (the house look: a hard star, sparks and round puffs instead of soft particles). Everything is a pure function of time; nothing is added unless asked.
//   impact(ctx, parent, { sparks = 16 }) → { group, set(t, hits, cam) }   (group added to parent, else ctx.scene)
//     hits = [{ t0, pos: Vector3, k = 1 }]: from t0 a hit shows for 0.7 s: a 9-point star (hot yellow, white core) turned to the camera cam = [x, y, z] grows in 0.05 s and shrinks by 0.2 s,
//     a ring widens to 2.5 · k m in 0.34 s, and `sparks` streaks fly out on ballistic paths and fade (0.3–0.6 s). k scales size and spark speed. Only the latest active hit is drawn.
//   puffs(ctx, parent, list, { col = '#b79a7c' }) → { mesh, set(t) }   list = [{ t0, pos: [x, y, z], r = .5, life = .8, seed }]: three dust balls per item that swell, rise and collapse
//     within `life` seconds (matte, receive no shadow); between hits the instances park below the ground.
// Units: metres, seconds. The star and sparks are MeshBasicMaterial with HDR colours (post bloom makes them glow); they cast no shadow.
// demo(ctx): sheet stage world/showcase.js in yard_spring: three impacts frozen at three moments (flash, ring, sparks) on an olive armour plate and three dust puffs at three stages
//   on the ground; t = 0 front left, 1 front, 2 high front right, 3 close on the flash and the ring · 4–6 light strip of view 0 (war_dawn, war_night, yard).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { G } = M, TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const h = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

function starGeo(n = 9, r0 = .34, r1 = 1) { const sh = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, r = i % 2 ? r0 : r1 * (.78 + .22 * h(i, 3)); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(sh); }

export function impact(ctx, parent, { sparks = 16 } = {}) {
  const group = new THREE.Group(); (parent || ctx.scene).add(group);
  const hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.4, 3.5, 1.5), side: THREE.DoubleSide }), white = new THREE.MeshBasicMaterial({ color: new THREE.Color(5.6, 5.3, 4.6), side: THREE.DoubleSide });
  const star = new THREE.Mesh(starGeo(9), hot), core = new THREE.Mesh(starGeo(7, .4, .62), white), ring = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 48), white);
  core.position.z = .01; const face = new THREE.Group(); face.add(star, core, ring); group.add(face);
  const sp = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, .035, .34), hot, sparks), o = new THREE.Object3D(); sp.frustumCulled = false; group.add(sp);
  for (const m of [star, core, ring, sp]) { m.castShadow = false; m.receiveShadow = false; }
  const v = new THREE.Vector3();
  return { group, set(t, hits, cam) { let hit = null; for (const q of hits) if (t >= q.t0 && t < q.t0 + .7) hit = q; group.visible = !!hit; if (!hit) return;
    const u = t - hit.t0, k = hit.k || 1; face.position.copy(hit.pos); face.lookAt(cam[0], cam[1], cam[2]);
    const a = clamp(u / .05), d = clamp((u - .07) / .13), s = k * (.25 + .95 * a) * (1 - d * d); star.scale.setScalar(Math.max(1e-4, s)); core.scale.setScalar(Math.max(1e-4, s)); star.rotation.z = u * 5 + hit.t0; core.rotation.z = -u * 3;
    const ru = clamp(u / .34), rr = k * (.25 + 2.3 * (1 - (1 - ru) * (1 - ru))); ring.scale.set(rr, rr, Math.max(1e-3, (1 - ru) * 1.2)); ring.visible = ru < 1;
    for (let i = 0; i < sparks; i++) { const az = h(i, 1) * TAU, el = .25 + h(i, 2) * 1.05, sv = (3.2 + h(i, 4) * 3.4) * k, life = .32 + h(i, 5) * .3, uu = u / life;
      v.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); o.position.copy(hit.pos).addScaledVector(v, sv * u); o.position.y -= 4.9 * u * u * .8;
      o.lookAt(o.position.x + v.x, o.position.y + v.y - 9.8 * u * .8 / sv, o.position.z + v.z); o.scale.setScalar(uu < 1 ? 1 - uu * uu : 1e-4); o.updateMatrix(); sp.setMatrixAt(i, o.matrix); }
    sp.instanceMatrix.needsUpdate = true; } };
}

export function puffs(ctx, parent, list, { col = '#b79a7c' } = {}) {
  const n = list.length * 3, mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), M.matte(col, .95), Math.max(1, n)), o = new THREE.Object3D();
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; (parent || ctx.scene).add(mesh);
  return { mesh, set(t) { let c = 0; for (let i = 0; i < list.length; i++) { const p = list[i], life = p.life || .8, r = p.r || .5, sd = p.seed ?? i;
    for (let k = 0; k < 3; k++, c++) { const u = (t - p.t0 - k * .03) / (life * (.8 + .4 * h(sd, k)));
      if (u <= 0 || u >= 1) { o.scale.setScalar(1e-4); o.position.set(0, -50, 0); } else { const a = h(sd, k + 7) * TAU, d = r * (.5 + .9 * u) * (.4 + h(sd, k + 3));
        o.position.set(p.pos[0] + Math.cos(a) * d, p.pos[1] + r * .25 + u * r * .9, p.pos[2] + Math.sin(a) * d); const s = r * (.35 + .5 * h(sd, k + 5)) * Math.sin(Math.PI * Math.pow(u, .55)); o.scale.set(s, s * .8, s); }
      o.rotation.set(h(sd, k) * 3, h(sd, k + 1) * 3, 0); o.updateMatrix(); mesh.setMatrixAt(c, o.matrix); } }
    mesh.instanceMatrix.needsUpdate = true; } };
}

// ── demo ?m=props/war_fx: effects frozen at T = 1 s (views listed in the header) ──
export async function demo(ctx) {
  await import('../world/states_war.js');
  const { showcase } = await import('../world/showcase.js'), root = new THREE.Group(); ctx.scene.add(root);
  // an olive armour plate as the struck target (demo only) and three impacts at three moments: flash (u = .03), ring (u = .15), sparks falling (u = .4)
  const plate = G.mesh(G.rbox(3.8, 2.0, .12, .02), M.paint('#5c6b4a', { rough: .6 }), 0, 1.0, -.4); plate.castShadow = plate.receiveShadow = true; root.add(plate);
  const T = 1, HITS = [[-1.15, .03], [0, .15], [1.15, .4]].map(([x, u]) => ({ fx: impact(ctx, root), hits: [{ t0: T - u, pos: new THREE.Vector3(x, 1.1, -.3), k: .45 }] }));
  const dust = puffs(ctx, root, [{ t0: T - .1, pos: [-1.15, 0, 1.2], r: .4, seed: 3 }, { t0: T - .3, pos: [0, 0, 1.3], r: .45, seed: 5 }, { t0: T - .55, pos: [1.15, 0, 1.2], r: .4, seed: 9 }]); dust.set(T);
  const sh = { cx: 0, cz: .4, half: 4, dist: 60, near: 40, far: 80 }, V = (pos, look, fov) => ({ pos, look, fov, shadow: sh });
  const SHEET = [V([-3.2, 1.7, 7.4], [0, .95, .3], 42), V([0, 1.4, 8.6], [0, .95, .3], 40), V([3.6, 3.4, 6.6], [0, .8, .4], 42), V([-.7, 1.3, 3.0], [-.6, 1.0, -.2], 40)];
  const sc = await showcase(ctx, root, { state: 'yard_spring', groundY: 0, figure: false, strip: ['war_dawn', 'war_night', 'yard'] });
  for (let i = 0; i < 4; i++) Object.assign(sc.views[i], SHEET[i]);
  for (let i = 4; i < 7; i++) Object.assign(sc.views[i], { ...SHEET[0], state: sc.views[i].state });
  return { ...sc, update(t) { sc.update(t); const v = sc.views[Math.min(sc.views.length - 1, Math.max(0, Math.floor(t + 1e-6)))]; for (const q of HITS) q.fx.set(T, q.hits, v.pos); } };
}
