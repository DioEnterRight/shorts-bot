// props/ward_blanket.js (Cons & Coins): folded red ward blanket. 0.71 x 0.075 x 0.415 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'blanket', o);
export const demo = ctx => show(ctx, 'blanket');
