// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_valley_demo.js: viewer for sets/alpine_valley.js (?m=sets/alpine_valley_demo, t = view number). Builds the pack's portal set, the natural massif layer and the valley
// (+ one old 4-4-0 on Big Hill for scale) and shows the named cameras of alpine_valley.VIEWS in order (view i for t in [i, i + 1)):
//   0 drone over the whole valley (day) · 1 river and wreck (night) · 2 camp lane (day) · 3 PASS station above the massif (day) · 4 old line toward Big Hill (night)
//   · 5 second mountain (night) · 6 yard (night) · 7 grade post on Big Hill (night) · 8 wreck close (night) · 9 upper portal at dawn.
// Light per view: V.setLight('moon' | 'dawn' | 'day', u, { shadow }); in night views the moon disc is placed at a screen point (W.moon.dir).
// Options: ?view=<name> pins one camera · ?loco=0 without the locomotive · ?peaks=0 without the distant peaks (sets/alpine_peaks.js). The locomotive is library A's props/old_loco when present, else the pack's props/loco.js.
import * as THREE from 'three';
import { VIEWS } from './alpine_valley.js';

export async function demo(ctx) {
  const Q = ctx.Q, W = await (await import('./portal.js')).build(ctx);
  await (await import('./alpine_massif.js')).build(ctx, { W });
  const V = await (await import('./alpine_valley.js')).build(ctx, { W });
  // distant terraced peaks on the south and east horizons (they replace the smooth far ring there); ?peaks=0 = the valley alone
  if (Q.get('peaks') !== '0') await (await import('./alpine_peaks.js')).build(ctx, { W });
  // scale figure on Big Hill: pilot tip at x = 330 on the old line
  const at = x => V.oldLine.at(x), path = s => { const p = at(330 + s), q = at(330.5 + s); return { p, dir: q.clone().sub(p).normalize() }; };
  let loco = null;
  if (Q.get('loco') !== '0') {
    const OM = await ctx.optional('props/old_loco');
    if (OM) { const O = await OM.build(ctx); loco = t => O.set({ s: 0, path, t }); }
    else { const O = await (await import('../props/loco.js')).build(ctx), p = path(0); O.group.position.copy(p.p).addScaledVector(p.dir, -4.3); O.group.rotation.z = Math.atan2(p.dir.y, Math.hypot(p.dir.x, p.dir.z)); }
  }
  const pin = VIEWS.findIndex(v => v.name === Q.get('view'));
  let cur = -1;
  const aimScreen = (u, v) => { ctx.camera.updateMatrixWorld(); const d = new THREE.Vector3(u * 2 - 1, 1 - v * 2, .5).unproject(ctx.camera).sub(ctx.camera.position).normalize(); W.moon.dir.copy(d); };
  return { dur: VIEWS.length, W, V, update(t) {
      const i = pin >= 0 ? pin : Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i];
      if (i !== cur) { cur = i; V.setLight(v.light, v.u ?? .5, { shadow: v.sh }); }
      ctx.setCam(v.c.slice(0, 3), v.c.slice(3, 6), v.c[6]); ctx.setFocus(30, { max: 0 }); if (v.range) ctx.setRange(...v.range); else ctx.setRange();
      if (v.moon) aimScreen(v.moon[0], v.moon[1]);
      loco?.(t); } };
}
