// props/grocery_stock_room_door.js (Cons & Coins): five-panel walnut door with brass knobs in its moulded frame. 1.16 x 2.246 x 0.231 m; opens: stock room door. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'stock_room_door', o);
export const demo = ctx => show(ctx, 'stock_room_door');
