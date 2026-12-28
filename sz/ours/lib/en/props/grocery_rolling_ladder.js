// props/grocery_rolling_ladder.js (Cons & Coins): oak shelf ladder that rolls along its brass rail. 3.558 x 2.478 x 0.65 m; opens: rolling ladder. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'rolling_ladder', o);
export const demo = ctx => show(ctx, 'rolling_ladder');
