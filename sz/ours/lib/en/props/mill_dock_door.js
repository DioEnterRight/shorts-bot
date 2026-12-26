// props/mill_dock_door.js (Cons & Coins): sliding plank door on its iron rail. 5.41 x 2.847 x 0.19 m; opens: dock door. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'dock_door', o);
export const demo = ctx => show(ctx, 'dock_door');
