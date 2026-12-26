// props/grocery_rear_door.js (Cons & Coins): plank back door of the stock room in its frame. 1.07 x 2.29 x 0.219 m; opens: rear door. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'rear_door', o);
export const demo = ctx => show(ctx, 'rear_door');
