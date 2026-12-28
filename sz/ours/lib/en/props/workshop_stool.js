// props/workshop_stool.js (Cons & Coins): three-legged wooden stool. 0.331 x 0.467 x 0.326 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'stool', o);
export const demo = ctx => show(ctx, 'stool');
