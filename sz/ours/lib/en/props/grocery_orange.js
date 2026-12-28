// props/grocery_orange.js (Cons & Coins): one orange. 0.076 x 0.075 x 0.076 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'orange', o);
export const demo = ctx => show(ctx, 'orange');
