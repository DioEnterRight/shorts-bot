// props/ward_folded_towel.js (Cons & Coins): three folded hospital towels. 0.216 x 0.03 x 0.165 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'folded_towel', o);
export const demo = ctx => show(ctx, 'folded_towel');
