// props/ward_carton_b_complex.js (Cons & Coins): medicine carton: B-complex. 0.096 x 0.12 x 0.063 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_b_complex', o);
export const demo = ctx => show(ctx, 'carton_b_complex');
