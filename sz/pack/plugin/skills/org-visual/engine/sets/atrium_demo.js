// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/atrium_demo.js: sheet of the headquarters atrium and lobby (sets/hq.js shell + sets/atrium.js dressing + props/ticker_wall.js LED wall, skyline and sky outside).
// Views (t in [i, i + 1)): 0 over (from the atrium void to the wall and the balconies), 1 lobby (reverse: from the wall to the lobby and the street),
// 2 wallWide (the whole wall from the lobby), 3 kiosk (coffee bar over the turnstiles). Each view creeps forward a little (the camera never stands still).
// Query: ?st=hq_cold|hq_day|hq_eve|hq_night (default hq_cold), ?view=<cam name> pins one camera (over, lobby, wall, wallWide, east, kiosk, reception, top),
// ?drop=0..1 and ?flip=0..1 set the LED wall (default 1, 1), ?brand=<text>.
import { build as buildHQ } from './hq.js';
import { build as buildSkyline } from './skyline.js';
import { loadSky, bakeInteriorEnvs } from './hq_kit.js';

export async function demo(ctx) {
  const Q = ctx.Q, st = Q.get('st') || 'hq_cold';
  await loadSky(ctx, st); bakeInteriorEnvs(ctx); await buildSkyline(ctx);
  const hq = await buildHQ(ctx, { atrium: true, brand: Q.get('brand') || undefined }), at = hq.atrium;
  ctx.setState(st, true, true);
  at.ledWall?.set?.({ drop: Q.has('drop') ? +Q.get('drop') : 1, flip: Q.has('flip') ? +Q.get('flip') : 1 });
  const views = ['over', 'lobby', 'wallWide', 'kiosk'], pin = Q.get('view'), [sx, zParam] = hq.shadowAt(-3, -2);
  return { dur: views.length, update(t) {
    const v = pin || views[Math.min(views.length - 1, Math.floor(t))], c = at.cams[v] || at.cams.over, k = ((t % 1) - .5) * .025;
    ctx.setCam([c[0] + (c[3] - c[0]) * k, c[1] + (c[4] - c[1]) * k, c[2] + (c[5] - c[2]) * k], [c[3], c[4], c[5]], c[6]); ctx.setShadowCenter(sx, zParam); hq.update(t);
  } };
}
