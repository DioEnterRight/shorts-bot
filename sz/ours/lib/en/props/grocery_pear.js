// props/grocery_pear.js (Cons & Coins): one pear. 0.073 x 0.113 x 0.073 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pear', o);
export const demo = ctx => show(ctx, 'pear');
