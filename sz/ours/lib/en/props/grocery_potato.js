// props/grocery_potato.js (Cons & Coins): one potato. 0.1 x 0.067 x 0.072 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'potato', o);
export const demo = ctx => show(ctx, 'potato');
