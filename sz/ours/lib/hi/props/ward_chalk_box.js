// props/ward_chalk_box.js (Cons & Coins): yellow chalk box. 0.08 x 0.04 x 0.064 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'chalk_box', o);
export const demo = ctx => show(ctx, 'chalk_box');
