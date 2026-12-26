// props/grocery_crate_of_lemons.js (Cons & Coins): slatted wooden crate full of lemons. 0.503 x 0.338 x 0.362 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'crate_of_lemons', o);
export const demo = ctx => show(ctx, 'crate_of_lemons');
