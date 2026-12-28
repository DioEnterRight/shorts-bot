// props/cabin_folded_blanket.js (Cons & Coins): folded red wool blanket. 0.47 x 0.131 x 0.29 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'folded_blanket', o);
export const demo = ctx => show(ctx, 'folded_blanket');
