// props/grocery_fruit_box.js (Cons & Coins): slatted show box heaped with fruit. 0.512 x 0.226 x 0.352 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'fruit_box', o);
export const demo = ctx => show(ctx, 'fruit_box');
