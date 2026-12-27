// props/grocery_awning.js (Cons & Coins): green and cream striped awning with a scalloped valance; it folds up on its iron arms. 6.858 x 1.48 x 1.401 m; opens: awning arms. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'awning', o);
export const demo = ctx => show(ctx, 'awning');
