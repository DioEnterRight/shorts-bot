// props/grocery_bush.js (Cons & Coins): round green bush. 0.675 x 0.562 x 0.683 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'bush', o);
export const demo = ctx => show(ctx, 'bush');
