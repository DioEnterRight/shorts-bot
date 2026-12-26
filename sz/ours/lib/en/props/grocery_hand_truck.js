// props/grocery_hand_truck.js (Cons & Coins): iron hand truck; its wheels turn. 0.506 x 1.333 x 0.368 m; opens: hand truck wheels. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'hand_truck', o);
export const demo = ctx => show(ctx, 'hand_truck');
