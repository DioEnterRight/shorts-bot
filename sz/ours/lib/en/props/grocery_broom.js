// props/grocery_broom.js (Cons & Coins): corn broom. 0.3 x 1.421 x 0.063 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'broom', o);
export const demo = ctx => show(ctx, 'broom');
