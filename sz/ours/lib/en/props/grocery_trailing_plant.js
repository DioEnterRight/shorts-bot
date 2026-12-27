// props/grocery_trailing_plant.js (Cons & Coins): trailing green plant in a clay pot (hangs over a shelf). 0.393 x 0.764 x 0.336 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'trailing_plant', o);
export const demo = ctx => show(ctx, 'trailing_plant');
