// props/grocery_price_board.js (Cons & Coins): green price board in a gilt moulding: FRESH EGGS 10¢, COFFEE GROUND HERE. 1.95 x 0.56 x 0.056 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'price_board', o);
export const demo = ctx => show(ctx, 'price_board');
