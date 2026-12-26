// props/grocery_shop_sign.js (Cons & Coins): long green shop sign with raised gilt letters GROCERY and gilt mouldings. 5.5 x 0.86 x 0.101 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'shop_sign', o);
export const demo = ctx => show(ctx, 'shop_sign');
