// props/grocery_crate_of_onions.js (Cons & Coins): slatted wooden crate full of onions. 0.507 x 0.362 x 0.387 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'crate_of_onions', o);
export const demo = ctx => show(ctx, 'crate_of_onions');
