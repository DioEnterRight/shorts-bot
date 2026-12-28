// props/grocery_paper_bags.js (Cons & Coins): stack of brown paper bags. 0.249 x 0.098 x 0.307 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'paper_bags', o);
export const demo = ctx => show(ctx, 'paper_bags');
