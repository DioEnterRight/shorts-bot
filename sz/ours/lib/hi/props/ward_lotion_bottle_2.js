// props/ward_lotion_bottle_2.js (Cons & Coins): small brown lotion bottle with a white cap. 0.037 x 0.067 x 0.037 m; opens: bottle cap 2. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'lotion_bottle_2', o);
export const demo = ctx => show(ctx, 'lotion_bottle_2');
