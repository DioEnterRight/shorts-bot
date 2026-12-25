// props/grocery_wall_rack.js (Cons & Coins): long wall shelf on iron brackets with lamp oil cans, cartons and a trailing plant. 2.64 x 0.861 x 0.397 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'wall_rack', o);
export const demo = ctx => show(ctx, 'wall_rack');
