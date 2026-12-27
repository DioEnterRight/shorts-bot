// props/grocery_cheese_wheel.js (Cons & Coins): wheel of cheese. 0.24 x 0.1 x 0.24 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'cheese_wheel', o);
export const demo = ctx => show(ctx, 'cheese_wheel');
