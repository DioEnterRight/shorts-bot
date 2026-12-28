// props/workshop_glue_pot.js (Cons & Coins): cast-iron glue kettle with its brush. 0.149 x 0.219 x 0.148 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'glue_pot', o);
export const demo = ctx => show(ctx, 'glue_pot');
