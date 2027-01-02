// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/portal_demo.js: viewer scene for sets/portal.js, a gallery of six fixed camera views (?m=sets/portal_demo, t = view number).
// Exports: VIEWS (camera position, look-at, fov, shadow preset, moon placement) and demo(ctx) → { dur, update(t) }.
// Pattern for a film: build the set, then on each frame call ctx.setCam(pos, look, fov), W.state({ shadow }) and aim the moon disc by setting W.moon.dir.
// Views: 0 low by the lower portal, arch and ladder on the right · 1 beside the ladder about 5 m up, looking along the massif ·
//   2 wide shot from z = +32, y = 6 (both portals, ladder, massif, spires, moon) · 3 from the old track toward the wall · 4 POV from the cab of a locomotive on the old track, up to the ledge, massif and crown · 5 drone shot above the valley
// Moon: for every view the disc is placed at screen point (u, v) behind the crown (W.moon.dir); the light itself stays (state 'moon'). ?moon=0 keeps the default direction.
import * as THREE from 'three';

export const VIEWS = [
  { pos: [-1.1, 1.0, -1.2], look: [1.3, 5.9, -12], fov: 74, sh: 'near', moon: [.40, .10] },
  { pos: [10.6, 5.0, -4.6], look: [-5, 21, -32], fov: 66, sh: 'near', moon: [.56, .09] },
  { pos: [4, 6, 32], look: [-5, 33, -40], fov: 64, sh: 'wide', moon: [.47, .075] },
  { pos: [27, 3.6, 21.5], look: [3, 14.5, -14], fov: 58, sh: 'valley', moon: [.36, .1] },
  { pos: [21, 3.4, 15], look: [17, 30, -27], fov: 60, sh: 'ledge', moon: [.3, .1] },
  { pos: [78, 96, 138], look: [0, 30, -38], fov: 50, sh: 'wide', moon: null },
];

export async function demo(ctx) {
  const W = await (await import('./portal.js')).build(ctx), useMoon = ctx.Q.get('moon') !== '0';
  window.SET = W;   // debugging handle
  let cur = -1;
  const aimScreen = (u, v) => { ctx.camera.updateMatrixWorld(); const d = new THREE.Vector3(u * 2 - 1, 1 - v * 2, .5).unproject(ctx.camera).sub(ctx.camera.position).normalize(); W.moon.dir.copy(d); };
  return { dur: VIEWS.length, update(t) { const i = Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i];
      if (i !== cur) { cur = i; W.state({ shadow: v.sh }); }
      ctx.setCam(v.pos, v.look, v.fov); ctx.setFocus(30, { max: 0 });
      if (useMoon && v.moon) aimScreen(v.moon[0], v.moon[1]); } };
}
