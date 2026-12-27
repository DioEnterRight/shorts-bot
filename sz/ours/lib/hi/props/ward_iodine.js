// props/ward_iodine.js (Cons & Coins): brown medicine bottle: iodine. 0.049 x 0.105 x 0.049 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'iodine', o);
export const demo = ctx => show(ctx, 'iodine');
