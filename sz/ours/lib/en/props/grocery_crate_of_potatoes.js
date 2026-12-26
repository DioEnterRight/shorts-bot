// props/grocery_crate_of_potatoes.js (Cons & Coins): slatted wooden crate full of potatoes. 0.514 x 0.344 x 0.381 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'crate_of_potatoes', o);
export const demo = ctx => show(ctx, 'crate_of_potatoes');
