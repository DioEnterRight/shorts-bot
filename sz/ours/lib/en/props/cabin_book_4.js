// props/cabin_book_4.js (Cons & Coins): cloth-bound book without a title. 0.03 x 0.19 x 0.138 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'book_4', o);
export const demo = ctx => show(ctx, 'book_4');
