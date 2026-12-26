// props/ward_bed_number.js (Cons & Coins): bed number plate. 0.15 x 0.15 x 0.004 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'bed_number', o);
export const demo = ctx => show(ctx, 'bed_number');
