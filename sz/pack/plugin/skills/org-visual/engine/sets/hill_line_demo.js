// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_line_demo.js: the hill line world assembled for the sheet views: the line over five humps (sets/hill_line.js) with the valley, a station on every
// crest (hill_station.js), the slope dressing (hill_dress.js) and the meadows (hill_meadow.js); light 'hill' with the sky preset hill_day (world/skies.js).
// Views (view i for t in [i, i + 1)): 0 drone over the valley along the humps, 1 the hump of station 2 from the meadow close up, 2 on the crest along the platform,
//   3 looking back along the line, 4 the hump from far in the meadow, 5 high and wide over the valley, 6 the hump from behind the town (-Z).
// URL: ?view=<name> pins one camera (drone, slope, crest, back, meadow, high, town); ?st=<state> another light state (hill, hillrace, hillaft, hillgold, grey, drizzle);
//   ?town=1 also builds the flat track, the town and the fairground (sets/hill_town.js), as the race views of the original film show them.
// Example: node tools/render.mjs engine/index.html --q "m=sets/hill_line_demo&s=1" --stills "0.5,1.5,2.5,3.5" --dir qc/hill_line
export async function demo(ctx) {
  const HL = await import('./hill_line.js'), Q = ctx.Q, st = Q.get('st') || 'hill';
  ctx.setRange(.2, 4000);
  const line = await HL.build(ctx, { state: st });
  await (await import('./hill_station.js')).build(ctx, line);
  const D = await (await import('./hill_dress.js')).build(ctx, line), MD = await (await import('./hill_meadow.js')).build(ctx, line);
  if (Q.get('town') === '1') { const T = await ctx.optional('sets/hill_town'); if (T) await T.build(ctx, line); }
  if (st === 'grey' || st === 'drizzle') line.set({ autumn: 1, rain: st === 'drizzle' ? .6 : 0, wet: st === 'drizzle' ? .8 : 0, leaves: .3 });
  line.state(st);
  const C2 = line.CRESTS[1], names = ['drone', 'slope', 'crest', 'back', 'meadow', 'high', 'town'], sh = { drone: [C2 + 60, 170], slope: [C2, 50], meadow: [C2, 80], crest: [C2, 60], back: [C2 - 60, 170], high: [C2 + 60, 170], town: [C2, 80] };
  const pin = Q.get('view'); let cur = '';
  return { dur: names.length, update(t) {
    const n = pin && line.cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))], c = line.cams[n];
    if (n !== cur) { cur = n; line.shadowAt(sh[n][0], { half: sh[n][1] }); }
    D.update(t); MD.update(t); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(30, { max: 0 }); } };
}
