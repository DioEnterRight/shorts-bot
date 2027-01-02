// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/boardroom_demo.js: sheet of the board room (sets/hq.js shell + sets/boardroom.js, skyline and sky behind the south glass).
// Views (t in [i, i + 1)): 0 day (wide from the north-east corner, morning, company slide), 1 screen (screen and chairman, INDEPENDENT INVESTIGATION),
// 2 detail (the table from a seat), 3 night (along the table axis at night, CRISIS MEETING, only the table lamp burns).
// Query: ?view=<day|screen|detail|night|table> pins one camera, ?st=<state> and ?scr=<idle|inv|crisis> override the state and the slide of every view.
import { build as buildHQ } from './hq.js';
import { build as buildSkyline } from './skyline.js';
import { loadSky, bakeInteriorEnvs, SKY_PRESET } from './hq_kit.js';

export async function demo(ctx) {
  const Q = ctx.Q, sky = await loadSky(ctx, 'hq_day');
  // the night view needs the night sky: bake it under hq_night as well (world/skies.js only)
  if (sky && sky.stateOf) { sky.set(SKY_PRESET.hq_night); sky.bake('hq_night'); sky.set(SKY_PRESET.hq_day); }
  bakeInteriorEnvs(ctx); await buildSkyline(ctx);
  const hq = await buildHQ(ctx, { boardroom: true }), br = hq.boardroom;
  const V = { day: ['hq_day', 'idle'], screen: ['hq_day', 'inv'], detail: ['hq_day', 'inv'], night: ['hq_night', 'crisis'] }, views = Object.keys(V), pin = Q.get('view');
  const [sx, zParam] = hq.shadowAt(1, 8);
  return { dur: views.length, update(t) {
    const v = pin || views[Math.min(views.length - 1, Math.floor(t))], [st, scr] = V[v] || V.day, s = Q.get('st') || st;
    if (sky && sky.stateOf) sky.set(SKY_PRESET[s] || SKY_PRESET.hq_day);
    ctx.setState(s, true); br.set({ screen: Q.get('scr') || scr });
    const c = br.cams[v] || br.cams.day, k = ((t % 1) - .5) * .03;
    ctx.setCam([c[0] + (c[3] - c[0]) * k, c[1] + (c[4] - c[1]) * k, c[2] + (c[5] - c[2]) * k], [c[3], c[4], c[5]], c[6]); ctx.setShadowCenter(sx, zParam); hq.update(t);
  } };
}
