// props/grocery_cabbage.js (Cons & Coins): one cabbage. 0.184 x 0.146 x 0.177 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'cabbage', o);
export const demo = ctx => show(ctx, 'cabbage');
