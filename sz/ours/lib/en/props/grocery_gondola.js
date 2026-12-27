// props/grocery_gondola.js (Cons & Coins): free-standing stepped shelf full of tins, packets and cartons, goods on both sides. 4.056 x 1.42 x 0.94 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'gondola', o);
export const demo = ctx => show(ctx, 'gondola');
