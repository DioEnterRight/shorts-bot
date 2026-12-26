// props/grocery_paper_roll.js (Cons & Coins): roll of wrapping paper on its iron stand with a cutter bar. 0.522 x 0.196 x 0.169 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'paper_roll', o);
export const demo = ctx => show(ctx, 'paper_roll');
