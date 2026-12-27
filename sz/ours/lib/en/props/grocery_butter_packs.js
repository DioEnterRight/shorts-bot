// props/grocery_butter_packs.js (Cons & Coins): stack of wrapped butter packs. 0.204 x 0.13 x 0.117 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'butter_packs', o);
export const demo = ctx => show(ctx, 'butter_packs');
