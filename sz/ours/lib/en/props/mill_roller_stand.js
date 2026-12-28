// props/mill_roller_stand.js (Cons & Coins): red cast-iron roller stand of a flour mill. 1.34 x 1.36 x 0.845 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'roller_stand', o);
export const demo = ctx => show(ctx, 'roller_stand');
