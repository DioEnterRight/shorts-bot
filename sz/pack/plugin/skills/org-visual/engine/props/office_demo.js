// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/office_demo.js: sheet of the office props in their room (props/office.js inside the sets/hq.js shell, evening lamps on).
// Views (t in [i, i + 1)): 0 desk (top of the desk: lamp, chip model, papers, mug, glasses), 1 chair (cognac leather chair),
// 2 laptop (the mail client: SEND clicked at t = 1.5, the 'Message sent' toast shows), 3 side (chair and desk from the east).
// Query: ?st=<state> (default hq_eve), ?view=<any props/office.js cam> pins one camera, ?jacket=1 shows the jacket (hidden by default).
import { build as buildHQ } from '../sets/hq.js';
import { build as buildSkyline } from '../sets/skyline.js';
import { loadSky, bakeInteriorEnvs } from '../sets/hq_kit.js';

export async function demo(ctx) {
  const Q = ctx.Q, st = Q.get('st') || 'hq_eve';
  await loadSky(ctx, st); bakeInteriorEnvs(ctx); await buildSkyline(ctx);
  const hq = await buildHQ(ctx, { office: { jacket: Q.get('jacket') === '1', sendAt: 1.5 } }), off = hq.office;
  ctx.setState(st, true, true);
  const views = ['desk', 'chair', 'laptop', 'side'], pin = Q.get('view'), [sx, zParam] = hq.shadowAt(10, 20);
  return { dur: views.length, update(t) {
    const v = pin || views[Math.min(views.length - 1, Math.floor(t))], c = off.cams[v] || off.cams.desk, k = ((t % 1) - .5) * .02;
    ctx.setCam([c[0] + (c[3] - c[0]) * k, c[1] + (c[4] - c[1]) * k, c[2] + (c[5] - c[2]) * k], [c[3], c[4], c[5]], c[6]); ctx.setShadowCenter(sx, zParam); hq.update(t);
  } };
}
