// props/workshop_firmer_chisel.js (Cons & Coins): firmer chisel with a long handle. 0.03 x 0.286 x 0.03 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'firmer_chisel', o);
export const demo = ctx => show(ctx, 'firmer_chisel');
