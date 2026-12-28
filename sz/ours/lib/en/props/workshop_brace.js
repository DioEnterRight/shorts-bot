// props/workshop_brace.js (Cons & Coins): carpenter's brace with a 10 in sweep. 0.182 x 0.383 x 0.08 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'brace', o);
export const demo = ctx => show(ctx, 'brace');
