// props/grocery_a_board.js (Cons & Coins): chalked A-board: FRESH EGGS, COFFEE, GROCERIES; it folds flat. 0.62 x 1.125 x 0.523 m; opens: A-board rear leaf. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'a_board', o);
export const demo = ctx => show(ctx, 'a_board');
