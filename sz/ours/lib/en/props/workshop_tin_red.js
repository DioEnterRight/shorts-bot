// props/workshop_tin_red.js (Cons & Coins): red paint tin. 0.098 x 0.117 x 0.098 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_red', o);
export const demo = ctx => show(ctx, 'tin_red');
