// props/grocery_apple.js (Cons & Coins): one apple. 0.077 x 0.079 x 0.077 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'apple', o);
export const demo = ctx => show(ctx, 'apple');
