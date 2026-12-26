// props/mill_grain_silo.js (Cons & Coins): round concrete grain silo with a tin cap and a ladder. 6.24 x 17.95 x 6.24 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'grain_silo', o);
export const demo = ctx => show(ctx, 'grain_silo');
