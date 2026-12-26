// props/ward_carton_syringes.js (Cons & Coins): medicine carton: syringes. 0.091 x 0.038 x 0.074 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_syringes', o);
export const demo = ctx => show(ctx, 'carton_syringes');
