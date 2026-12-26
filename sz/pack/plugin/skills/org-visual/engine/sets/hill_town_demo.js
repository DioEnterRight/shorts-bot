// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_town_demo.js: the fairground town beside the hill line for the sheet views: the line with its valley (sets/hill_line.js), stations, slope dressing
// and meadows, plus sets/hill_town.js (flat track with halts, brick town, church, chimney, gas holder, fairground with the roller coaster and tents, two kiosks).
// Views (view i for t in [i, i + 1)): 0 fair (fairground and town from the flat track), 1 cars (the coaster train in its station), 2 kiosks (the ticket kiosks
//   at crest 2), 3 street (the town from the hump). Light 'hill', sky preset hill_day.
// URL: ?view=<name> pins one camera; ?st=<state> another light state (hillgold ...); ?cs=<m> puts the coaster train at cs metres along its circuit (-1 = station).
export async function demo(ctx) {
  const HL = await import('./hill_line.js'), Q = ctx.Q, st = Q.get('st') || 'hill';
  ctx.setRange(.2, 4000);
  const line = await HL.build(ctx, { state: st });
  await (await import('./hill_station.js')).build(ctx, line);
  const D = await (await import('./hill_dress.js')).build(ctx, line), MD = await (await import('./hill_meadow.js')).build(ctx, line);
  const T = await (await import('./hill_town.js')).build(ctx, line);
  line.state(st);
  const C2 = line.CRESTS[1], names = ['fair', 'cars', 'kiosks', 'street'], sh = { fair: [112, 50, -56], cars: [93, 16, -68], kiosks: [C2 - 4, 22, 42], street: [C2 + 20, 70, -50] };
  const cs = { fair: 15, cars: -1, kiosks: -1, street: 30 }, pin = Q.get('view'), csQ = Q.has('cs') ? +Q.get('cs') : null; let cur = '';
  return { dur: names.length, update(t) {
    const n = pin && T.cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))], c = T.cams[n];
    if (n !== cur) { cur = n; line.shadowAt(sh[n][0], { half: sh[n][1], z: sh[n][2] }); T.coaster.set(csQ ?? cs[n]); }
    D.update(t); MD.update(t); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(30, { max: 0 }); } };
}
