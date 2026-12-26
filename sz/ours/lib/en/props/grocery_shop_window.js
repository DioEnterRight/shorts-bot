// props/grocery_shop_window.js (Cons & Coins): shop window with its goods on show: tins, packets, a box of fruit. 3.099 x 2.76 x 0.772 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'shop_window', o);
export const demo = ctx => show(ctx, 'shop_window');
