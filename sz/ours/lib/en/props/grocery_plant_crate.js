// props/grocery_plant_crate.js (Cons & Coins): crate of leafy greens from beside the shop door. 0.626 x 0.325 x 0.465 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'plant_crate', o);
export const demo = ctx => show(ctx, 'plant_crate');
