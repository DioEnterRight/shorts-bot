// props/workshop_chalk_line.js (Cons & Coins): chalk line on a wooden reel. 0.068 x 0.068 x 0.04 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'chalk_line', o);
export const demo = ctx => show(ctx, 'chalk_line');
