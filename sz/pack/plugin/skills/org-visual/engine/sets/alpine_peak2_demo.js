// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_peak2_demo.js: viewer for sets/alpine_peak2.js, the second mountain (?m=sets/alpine_peak2_demo, t = view number). Builds the portal set, the massif layer and the valley
// (the valley builds the second mountain around its portal face, V.mtn2) and shows alpine_peak2.VIEWS in order (view i for t in [i, i + 1)):
//   0 high from the north-west (peak, crown, ridge to the south, foothills; day) · 1 the portal face (day) · 2 upper portal of the high line in the rock (day)
//   · 3 shelf and viaduct of the high line along the north-west flank (night) · 4 from the lower portal of the massif toward the mountain (night).
// Options: ?view=<name> pins one camera · ?line=1 draws the hidden loop inside the mountain as a glowing tube (seen through the rock).
import * as THREE from 'three';
import { VIEWS } from './alpine_peak2.js';

export async function demo(ctx) {
  const Q = ctx.Q, W = await (await import('./portal.js')).build(ctx);
  await (await import('./alpine_massif.js')).build(ctx, { W });
  const V = await (await import('./alpine_valley.js')).build(ctx, { W }), M2 = V.mtn2;
  if (Q.get('line') === '1') { const pts = []; for (let s = -4; s <= M2.SL2 + 4; s += 1) pts.push(M2.path2(s).p.clone().add(new THREE.Vector3(0, 1.2, 0)));
    const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, 2.4, 3.2), depthTest: false, depthWrite: false, transparent: true, opacity: .9 });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, .55, 8, false), lm); tube.renderOrder = 60; tube.frustumCulled = false; ctx.scene.add(tube); }
  const pin = VIEWS.findIndex(v => v.name === Q.get('view'));
  let cur = -1;
  const aimScreen = (u, v) => { ctx.camera.updateMatrixWorld(); const d = new THREE.Vector3(u * 2 - 1, 1 - v * 2, .5).unproject(ctx.camera).sub(ctx.camera.position).normalize(); W.moon.dir.copy(d); };
  return { dur: VIEWS.length, W, V, update(t) {
      const i = pin >= 0 ? pin : Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i];
      if (i !== cur) { cur = i; V.setLight(v.light, v.u ?? .5, { shadow: v.sh }); }
      ctx.setCam(v.c.slice(0, 3), v.c.slice(3, 6), v.c[6]); ctx.setFocus(150, { max: 0 }); ctx.setRange(.3, 6000);
      if (v.moon) aimScreen(v.moon[0], v.moon[1]); } };
}
