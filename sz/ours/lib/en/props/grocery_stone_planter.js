// props/grocery_stone_planter.js (Cons & Coins): long stone trough with green bushes. 3.739 x 1.741 x 1.697 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'stone_planter', o);
export const demo = ctx => show(ctx, 'stone_planter');
