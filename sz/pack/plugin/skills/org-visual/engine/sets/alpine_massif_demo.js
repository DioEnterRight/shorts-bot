// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_massif_demo.js: viewer for sets/alpine_massif.js (?m=sets/alpine_massif_demo, t = view number). Builds the pack's portal set + the natural massif layer
// and shows the named cameras of alpine_massif.VIEWS in order (view i for t in [i, i + 1)): 0 wide (both portals, cliff, massif, crown, moon) · 1 crown from the old track
// · 2 ladder at ledge height (detail) · 3 drone above the valley · 4 low by the lower portal · 5 along the massif · 6 face from the old track · 7 foot of the ladder.
// Light: the portal's moonlit night (state 'moon', sky world/sky.js); for every view the moon disc is placed at a screen point behind the crown (W.moon.dir).
// Options: ?view=<name> pins one camera · ?massif=0 shows the portal set alone (before) · ?moon=0 keeps the default moon direction.
import * as THREE from 'three';
import { VIEWS } from './alpine_massif.js';

export async function demo(ctx) {
  const Q = ctx.Q, W = await (await import('./portal.js')).build(ctx), useMoon = Q.get('moon') !== '0';
  const MS = Q.get('massif') === '0' ? null : await (await import('./alpine_massif.js')).build(ctx, { W });
  const pin = VIEWS.findIndex(v => v.name === Q.get('view'));
  let cur = -1;
  const aimScreen = (u, v) => { ctx.camera.updateMatrixWorld(); const d = new THREE.Vector3(u * 2 - 1, 1 - v * 2, .5).unproject(ctx.camera).sub(ctx.camera.position).normalize(); W.moon.dir.copy(d); };
  return { dur: VIEWS.length, W, MS, update(t) {
      const i = pin >= 0 ? pin : Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i];
      if (i !== cur) { cur = i; W.state({ shadow: v.sh }); }
      ctx.setCam(v.c.slice(0, 3), v.c.slice(3, 6), v.c[6]); ctx.setFocus(30, { max: 0 });
      if (useMoon && v.moon) aimScreen(v.moon[0], v.moon[1]); } };
}
