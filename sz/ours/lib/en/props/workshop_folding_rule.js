// props/workshop_folding_rule.js (Cons & Coins): folding boxwood rule, shut. 0.238 x 0.007 x 0.067 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'folding_rule', o);
export const demo = ctx => show(ctx, 'folding_rule');
