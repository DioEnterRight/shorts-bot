// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hq_demo.js: sheet of the headquarters building shell (sets/hq.js with the atrium dressing, the street block of sets/news.js, skyline and sky).
// Views (t in [i, i + 1)): 0 ext (street corner, south-east), 1 street (pedestrian view of the entrance and the sign), 2 aerial (the block from above), 3 lobby (inside: from the LED wall to the street).
// Query: ?st=hq_day|hq_eve|hq_cold|hq_night (default hq_day), ?view=<ext|street|aerial|corr|office|atrium|lobby> pins one camera, ?brand=<text>.
import { build as buildHQ } from './hq.js';
import { build as buildSkyline } from './skyline.js';
import { loadSky, bakeInteriorEnvs } from './hq_kit.js';

export async function demo(ctx) {
  const Q = ctx.Q, st = Q.get('st') || 'hq_day';
  await loadSky(ctx, st); bakeInteriorEnvs(ctx); await buildSkyline(ctx);
  const hq = await buildHQ(ctx, { atrium: true, street: true, brand: Q.get('brand') || undefined });
  const views = ['ext', 'street', 'aerial', 'lobby'], pin = Q.get('view'), inside = { corr: 1, office: 1, atrium: 1, lobby: 1 }, [sx, zParam] = hq.shadowAt(-3, -5);
  return { dur: views.length, update(t) {
    const v = pin || views[Math.min(views.length - 1, Math.floor(t))], c = hq.cams[v] || hq.cams.ext, k = ((t % 1) - .5) * .02;
    ctx.setState(st, !!inside[v]);
    ctx.setCam([c[0] + (c[3] - c[0]) * k, c[1] + (c[4] - c[1]) * k, c[2] + (c[5] - c[2]) * k], [c[3], c[4], c[5]], c[6]); ctx.setShadowCenter(sx, zParam); hq.update(t);
  } };
}
