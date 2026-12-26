// props/grocery_carton.js (Cons & Coins): cardboard carton with a stencil, taped shut. 0.405 x 0.3 x 0.326 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton', o);
export const demo = ctx => show(ctx, 'carton');
