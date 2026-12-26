// props/grocery_flour_sacks_on_pallet.js (Cons & Coins): four flour sacks on a wooden pallet. 1.21 x 0.646 x 0.797 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'flour_sacks_on_pallet', o);
export const demo = ctx => show(ctx, 'flour_sacks_on_pallet');
