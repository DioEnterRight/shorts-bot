// props/grocery_stock_lamp.js (Cons & Coins): green enamel cone lamp of the stock room; it can be lit. 0.34 x 0.476 x 0.34 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'stock_lamp', o);
export const demo = ctx => show(ctx, 'stock_lamp');
