// props/ward_kidney_dish.js (Cons & Coins): steel kidney dish with cotton balls. 0.16 x 0.039 x 0.074 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'kidney_dish', o);
export const demo = ctx => show(ctx, 'kidney_dish');
