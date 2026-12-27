// props/ward_pot_stand.js (Cons & Coins): iron stand for a water pot. 0.34 x 0.601 x 0.34 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pot_stand', o);
export const demo = ctx => show(ctx, 'pot_stand');
