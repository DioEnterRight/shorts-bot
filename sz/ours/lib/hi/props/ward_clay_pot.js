// props/ward_clay_pot.js (Cons & Coins): clay water pot with a brass tap, plate and tumbler on top. 0.336 x 0.425 x 0.394 m; opens: pot lid, tap key. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'clay_pot', o);
export const demo = ctx => show(ctx, 'clay_pot');
