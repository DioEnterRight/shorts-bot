// props/grocery_hanging_lamp.js (Cons & Coins): hanging shop lamp with an opal glass shade; it can be lit. 0.34 x 0.72 x 0.34 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'hanging_lamp', o);
export const demo = ctx => show(ctx, 'hanging_lamp');
