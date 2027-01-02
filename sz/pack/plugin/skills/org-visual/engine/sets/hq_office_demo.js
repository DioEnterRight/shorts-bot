// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hq_office_demo.js: sheet of the CEO office (sets/hq.js shell + props/office.js furniture, skyline and sky behind the glass).
// Views (t in [i, i + 1)): 0 room (whole office from the door), 1 hook (over the desk to the chair), 2 laptop (screen insert), 3 cred (reverse: credenza, plaque, window).
// Query: ?st=hq_eve|hq_day|hq_cold|hq_night (default hq_eve), ?view=<cam name> pins one camera (any of office.cams), ?jacket=1, ?send=<s> runs the SEND animation, ?fall=<s> drops the photo.
import { build as buildHQ } from './hq.js';
import { build as buildSkyline } from './skyline.js';
import { loadSky, bakeInteriorEnvs } from './hq_kit.js';

export async function demo(ctx) {
  const Q = ctx.Q, st = Q.get('st') || 'hq_eve';
  await loadSky(ctx, st); bakeInteriorEnvs(ctx); await buildSkyline(ctx);
  const hq = await buildHQ(ctx, { office: { jacket: Q.get('jacket') === '1', sendAt: Q.has('send') ? +Q.get('send') : null, photoFallAt: Q.has('fall') ? +Q.get('fall') : null } });
  ctx.setState(st, true, true);
  const off = hq.office, views = ['room', 'hook', 'laptop', 'cred'], pin = Q.get('view'), [sx, zParam] = hq.shadowAt(10, 20);
  return { dur: views.length, update(t) {
    const v = pin || views[Math.min(views.length - 1, Math.floor(t))], c = off.cams[v] || off.cams.room, k = ((t % 1) - .5) * .02;
    ctx.setCam([c[0] + (c[3] - c[0]) * k, c[1] + (c[4] - c[1]) * k, c[2] + (c[5] - c[2]) * k], [c[3], c[4], c[5]], c[6]); ctx.setShadowCenter(sx, zParam); hq.update(t);
  } };
}
