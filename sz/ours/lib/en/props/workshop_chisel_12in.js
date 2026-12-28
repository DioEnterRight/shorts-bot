// props/workshop_chisel_12in.js (Cons & Coins): bevel-edged chisel, 1/2 in. 0.03 x 0.276 x 0.03 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'chisel_12in', o);
export const demo = ctx => show(ctx, 'chisel_12in');
