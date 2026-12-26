// props/ward_carton_gauze.js (Cons & Coins): medicine carton: gauze swabs. 0.13 x 0.04 x 0.094 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_gauze', o);
export const demo = ctx => show(ctx, 'carton_gauze');
