// props/grocery_tin_of_spinach.js (Cons & Coins): printed tin: spinach. 0.085 x 0.115 x 0.085 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_of_spinach', o);
export const demo = ctx => show(ctx, 'tin_of_spinach');
