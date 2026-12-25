// props/grocery_pepper.js (Cons & Coins): one green pepper. 0.085 x 0.109 x 0.085 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pepper', o);
export const demo = ctx => show(ctx, 'pepper');
