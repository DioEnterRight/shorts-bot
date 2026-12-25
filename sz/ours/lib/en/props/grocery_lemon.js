// props/grocery_lemon.js (Cons & Coins): one lemon. 0.09 x 0.061 x 0.061 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'lemon', o);
export const demo = ctx => show(ctx, 'lemon');
