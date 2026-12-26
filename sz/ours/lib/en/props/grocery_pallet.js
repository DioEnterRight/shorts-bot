// props/grocery_pallet.js (Cons & Coins): wooden pallet. 1.21 x 0.134 x 0.797 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pallet', o);
export const demo = ctx => show(ctx, 'pallet');
