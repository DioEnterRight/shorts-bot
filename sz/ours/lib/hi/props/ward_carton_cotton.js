// props/ward_carton_cotton.js (Cons & Coins): medicine carton: cotton wool. 0.099 x 0.11 x 0.067 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_cotton', o);
export const demo = ctx => show(ctx, 'carton_cotton');
