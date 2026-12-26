// props/ward_zinc_syrup.js (Cons & Coins): brown medicine bottle: zinc syrup. 0.045 x 0.1 x 0.045 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'zinc_syrup', o);
export const demo = ctx => show(ctx, 'zinc_syrup');
