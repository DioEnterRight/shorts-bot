// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/explain_wedges_demo.js: viewer for sets/explain_wedges.js (?m=sets/explain_wedges_demo, t = view number). Builds the pack portal (snow, moonlit night) and the wedges on the
// ground at ?wp=x,z (default 30,27), turned by ?wy= (rad). Night = state moon with the portal's own sky; day = state day with world/skies.js snow_day (fallback: the default dome).
// Views (view i for t in [i, i + 1); cameras in the wedges' frame: +X up the slope, +Z the turquoise side):
//   0 night, 3/4 from 40 m · 1 day, 3/4 from 40 m · 2 day, from the side at 52 m · 3 night, close (edges and digits) · 4 night, wedges growing (red k = .5, turquoise k = .25)
//   · 5 night, numbers popping (k = .9).   ?view=<index> pins one view.
import * as THREE from 'three';

export const VIEWS = [
  { name: 'night 3/4 40 m', cam: 'threeQuarter', k: [1, 1], day: false },
  { name: 'day 3/4 40 m', cam: 'threeQuarter', k: [1, 1], day: true },
  { name: 'day side 52 m', cam: 'side', k: [1, 1], day: true },
  { name: 'night close', cam: 'close', k: [1, 1], day: false },
  { name: 'night growing', cam: 'threeQuarter', k: [.5, .25], day: false },
  { name: 'night numbers pop', cam: 'numbers', k: [.9, .9], day: false },
];
export async function demo(ctx) {
  const Q = ctx.Q, W = await (await import('./portal.js')).build(ctx), env0 = ctx.scene.environment;
  const wp = (Q.get('wp') || '30,27').split(',').map(Number), yaw = +(Q.get('wy') || 0), p = new THREE.Vector3(wp[0], W.groundY(wp[0], wp[1]), wp[1]);
  const WG = await (await import('./explain_wedges.js')).build(ctx, { p, yaw });
  // day sky: the snow_day preset of the sky library (paired with the pack state day), baked once as the environment light of 'day'
  const SK = await ctx.optional('world/skies'), sky = SK && await SK.build(ctx, { preset: 'snow_day', follow: false });
  if (sky) { ctx.setState('day', false, true); sky.bake('snow_day'); sky.dome.visible = false; }
  const SH = { cx: p.x + 9, cz: p.z, half: 30, dist: 240 }, pin = Q.has('view') ? +Q.get('view') : -1;
  let cur = null;
  return { dur: VIEWS.length, WG, update(t) { const i = pin >= 0 ? pin : Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i], c = WG.cams[v.cam];
      if (cur !== v.day) { cur = v.day;
        if (v.day) { W.sky.dome.visible = false; if (sky) sky.dome.visible = true; else ctx.defaultDome.visible = true; ctx.setState('day', false, true);
          if (!sky) ctx.setEnvironmentFrom(ctx.defaultDome, .85); if (W.rim) W.rim.intensity = .25; }
        else { ctx.defaultDome.visible = false; if (sky) sky.dome.visible = false; W.sky.dome.visible = true; ctx.setState('moon', false, true); ctx.scene.environment = env0; W.state({ shadow: 'wide' }); }
        ctx.setShadow(SH); }
      ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(40, { max: 0 });
      WG.set({ old: v.k[0], neu: v.k[1], face: ctx.camera.position }); } };
}
