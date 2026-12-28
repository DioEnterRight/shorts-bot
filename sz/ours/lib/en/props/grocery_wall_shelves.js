// props/grocery_wall_shelves.js (Cons & Coins): dark wall shelves, three bays, full of tins and packets. 3.752 x 2.6 x 0.36 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'wall_shelves', o);
export const demo = ctx => show(ctx, 'wall_shelves');
