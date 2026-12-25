// props/grocery_front_door.js (Cons & Coins): green shop door with a tall light, brass pulls and kick plate, in its frame. 0.99 x 2.37 x 0.162 m; opens: front door. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'front_door', o);
export const demo = ctx => show(ctx, 'front_door');
