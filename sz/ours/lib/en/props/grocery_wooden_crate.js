// props/grocery_wooden_crate.js (Cons & Coins): empty slatted wooden crate. 0.503 x 0.422 x 0.362 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'wooden_crate', o);
export const demo = ctx => show(ctx, 'wooden_crate');
