// props/grocery_stock_rack.js (Cons & Coins): plain stock room rack with cartons and crates. 2.7 x 2.2 x 0.47 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'stock_rack', o);
export const demo = ctx => show(ctx, 'stock_rack');
