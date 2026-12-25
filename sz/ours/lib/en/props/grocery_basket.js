// props/grocery_basket.js (Cons & Coins): empty shopping basket of woven splint. 0.405 x 0.381 x 0.406 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'basket', o);
export const demo = ctx => show(ctx, 'basket');
