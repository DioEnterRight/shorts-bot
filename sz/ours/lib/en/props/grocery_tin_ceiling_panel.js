// props/grocery_tin_ceiling_panel.js (Cons & Coins): pressed tin ceiling panel, painted cream. 0.72 x 0.026 x 0.72 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_ceiling_panel', o);
export const demo = ctx => show(ctx, 'tin_ceiling_panel');
