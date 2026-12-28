// props/grocery_refrigerator.js (Cons & Coins): white three-door shop refrigerator with milk, butter, eggs and cheese inside. 3.1 x 2.06 x 0.876 m; opens: refrigerator door 1, refrigerator door 2, refrigerator door 3. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'refrigerator', o);
export const demo = ctx => show(ctx, 'refrigerator');
