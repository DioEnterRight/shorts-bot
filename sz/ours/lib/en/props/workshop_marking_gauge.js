// props/workshop_marking_gauge.js (Cons & Coins): marking gauge. 0.218 x 0.072 x 0.086 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'marking_gauge', o);
export const demo = ctx => show(ctx, 'marking_gauge');
