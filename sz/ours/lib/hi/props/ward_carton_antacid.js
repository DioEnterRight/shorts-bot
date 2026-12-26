// props/ward_carton_antacid.js (Cons & Coins): medicine carton: antacid tablets. 0.08 x 0.1 x 0.055 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_antacid', o);
export const demo = ctx => show(ctx, 'carton_antacid');
