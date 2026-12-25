// props/grocery_oil_can_green.js (Cons & Coins): green lamp oil can with a screw cap and a bail handle. 0.219 x 0.363 x 0.224 m; opens: oil can cap. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'oil_can_green', o);
export const demo = ctx => show(ctx, 'oil_can_green');
