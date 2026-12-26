// props/grocery_flour_sack.js (Cons & Coins): linen sack of flour, printed FLOUR. 0.602 x 0.259 x 0.418 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'flour_sack', o);
export const demo = ctx => show(ctx, 'flour_sack');
