// props/grocery_plant_shelf.js (Cons & Coins): small bracket shelf with a trailing plant. 0.356 x 0.764 x 0.339 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'plant_shelf', o);
export const demo = ctx => show(ctx, 'plant_shelf');
