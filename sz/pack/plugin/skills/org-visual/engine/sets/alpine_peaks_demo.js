// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_peaks_demo.js: viewer for sets/alpine_peaks.js (?m=sets/alpine_peaks_demo, t = view number). Builds the portal set, the massif layer, the valley and the distant peaks
// (with the portal's far ring lowered in the south-east) and shows alpine_peaks.VIEWS in order (view i for t in [i, i + 1)):
//   0 drone over the valley toward the east peaks (day) · 1 east peaks over Big Hill (day) · 2 second mountain with the south peaks behind (night) · 3 south peaks over the second mountain (dawn)
//   · 4 telephoto east along the old line (night) · 5 east across the valley (day).
// Options: ?view=<name> pins one camera · ?peaks=0 without the peaks (before) · ?sink=0 keeps the far ring as it was.
import * as THREE from 'three';
import { VIEWS } from './alpine_peaks.js';

export async function demo(ctx) {
  const Q = ctx.Q, W = await (await import('./portal.js')).build(ctx);
  await (await import('./alpine_massif.js')).build(ctx, { W });
  const V = await (await import('./alpine_valley.js')).build(ctx, { W });
  const PK = Q.get('peaks') === '0' ? null : await (await import('./alpine_peaks.js')).build(ctx, { W, sink: Q.get('sink') !== '0' });
  const pin = VIEWS.findIndex(v => v.name === Q.get('view'));
  let cur = -1;
  const aimScreen = (u, v) => { ctx.camera.updateMatrixWorld(); const d = new THREE.Vector3(u * 2 - 1, 1 - v * 2, .5).unproject(ctx.camera).sub(ctx.camera.position).normalize(); W.moon.dir.copy(d); };
  return { dur: VIEWS.length, W, V, PK, update(t) {
      const i = pin >= 0 ? pin : Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i];
      if (i !== cur) { cur = i; V.setLight(v.light, v.u ?? .5, { shadow: v.sh }); }
      ctx.setCam(v.c.slice(0, 3), v.c.slice(3, 6), v.c[6]); ctx.setFocus(300, { max: 0 }); ctx.setRange(...(v.range || [.3, 6000]));
      if (v.moon) aimScreen(v.moon[0], v.moon[1]); } };
}
