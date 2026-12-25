// props/grocery_dairy_sign.js (Cons & Coins): blue and cream sign COLD MILK on two nickel posts. 1.7 x 0.52 x 0.056 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'dairy_sign', o);
export const demo = ctx => show(ctx, 'dairy_sign');
