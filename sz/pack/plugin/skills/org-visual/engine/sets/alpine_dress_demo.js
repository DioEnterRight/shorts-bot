// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_dress_demo.js: viewer for sets/alpine_dress.js (?m=sets/alpine_dress_demo, t = view number). Builds the portal set, the massif layer, the valley, the distant peaks
// and the dressing layer (k = 1: ploughed banks, drifts, telegraph line, snow fences, camp, yard and river props, snow relief and glints) and shows alpine_dress.VIEWS in order
// (view i for t in [i, i + 1)): 0 camp lane (day) · 1 river and wreck (night) · 2 yard (day) · 3 PASS station (day).
// Options: ?view=<name> pins one camera · ?k=0 hides the dressing (before) · ?dress=snow | props | 0 (debug: snow shader only, props only, module off).
import * as THREE from 'three';
import { VIEWS } from './alpine_dress.js';

export async function demo(ctx) {
  const Q = ctx.Q, W = await (await import('./portal.js')).build(ctx);
  await (await import('./alpine_massif.js')).build(ctx, { W });
  const V = await (await import('./alpine_valley.js')).build(ctx, { W });
  await (await import('./alpine_peaks.js')).build(ctx, { W });
  const DR = await (await import('./alpine_dress.js')).build(ctx, { W, V, k: Q.get('k') === '0' ? 0 : 1 });
  const pin = VIEWS.findIndex(v => v.name === Q.get('view'));
  let cur = -1;
  const aimScreen = (u, v) => { ctx.camera.updateMatrixWorld(); const d = new THREE.Vector3(u * 2 - 1, 1 - v * 2, .5).unproject(ctx.camera).sub(ctx.camera.position).normalize(); W.moon.dir.copy(d); };
  return { dur: VIEWS.length, W, V, DR, update(t) {
      const i = pin >= 0 ? pin : Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i];
      if (i !== cur) { cur = i; V.setLight(v.light, v.u ?? .5, { shadow: v.sh }); }
      ctx.setCam(v.c.slice(0, 3), v.c.slice(3, 6), v.c[6]); ctx.setFocus(30, { max: 0 }); ctx.setRange();
      if (v.moon) aimScreen(v.moon[0], v.moon[1]); } };
}
