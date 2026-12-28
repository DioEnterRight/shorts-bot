// props/mill_stock_lamp.js (Cons & Coins): black enamel cone lamp on its cord; it can be lit. 0.41 x 0.765 x 0.41 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'stock_lamp', o);
export const demo = ctx => show(ctx, 'stock_lamp');
