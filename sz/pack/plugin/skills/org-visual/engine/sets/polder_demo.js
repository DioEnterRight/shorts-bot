// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/polder_demo.js: viewer of the flooded polder (sets/polder_world.js) with three asset sheets of four views each (view i for t in [i, i + 1)).
//   ?sheet=world (default): wide (view C across the flood to the mound) · sluice (view A) · gauge (macro of the outflow and the gauge) · aerial
//   ?sheet=sluice: sluice (front) · sluiceQ (three-quarter) · wheel (the winch, pawl and chain) · side (from the left platform side)
//   ?sheet=buildings: mound (the mill and the farm) · farm (farm, haystacks, yard fence) · canal (willows and far mills beyond the canal) · aerial
//   ?view=<name> pins one camera of sets/polder_world.js VIEWS. ?flood= 0-1 (default 1), ?open= 0-1 (default 1), ?animal=1 (rings for an animal at PM.P.animal).
// The wheel turns as if someone cranks it (crankAngle(t)); the lantern sways, sails turn, the water and the grass move with t.
// Light: state 'polder', sky world/skies.js preset 'polder_day'; every view sets its own shadow frame.
import { build } from './polder_world.js';
import { crankAngle } from '../props/polder_sluice.js';

export const SHEETS = { world: ['wide', 'sluice', 'gauge', 'aerial'], sluice: ['sluice', 'sluiceQ', 'wheel', 'side'], buildings: ['mound', 'farm', 'canal', 'aerial'] };

export async function demo(ctx) {
  const Q = ctx.Q, num = (k, d) => (Q.has(k) ? +Q.get(k) : d), sheet = SHEETS[Q.get('sheet')] || SHEETS.world, pin = Q.get('view');
  const W = await build(ctx, { flood: num('flood', 1), open: num('open', 1), animal: Q.get('animal') === '1' });
  ctx.setState('polder', false, true);
  return { dur: sheet.length, update(t) {
    const name = pin && W.cams[pin] ? pin : sheet[Math.max(0, Math.min(sheet.length - 1, Math.floor(t + 1e-6)))], c = W.cams[name];
    ctx.setShadow(W.shadow(name)); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]);
    W.set({ wheel: crankAngle(t) }); W.update(t);
  } };
}
