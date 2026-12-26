// props/grocery_milk_bottle.js (Cons & Coins): glass milk bottle, full, with a paper cap. 0.083 x 0.24 x 0.083 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'milk_bottle', o);
export const demo = ctx => show(ctx, 'milk_bottle');
