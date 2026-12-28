// props/workshop_glass_paper.js (Cons & Coins): glass paper, cork block and pencils. 0.339 x 0.049 x 0.199 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'glass_paper', o);
export const demo = ctx => show(ctx, 'glass_paper');
