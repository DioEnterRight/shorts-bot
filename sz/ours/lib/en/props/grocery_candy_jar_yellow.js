// props/grocery_candy_jar_yellow.js (Cons & Coins): glass jar of yellow sweets with a lift-off lid. 0.174 x 0.274 x 0.174 m; opens: jar lid. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'candy_jar_yellow', o);
export const demo = ctx => show(ctx, 'candy_jar_yellow');
