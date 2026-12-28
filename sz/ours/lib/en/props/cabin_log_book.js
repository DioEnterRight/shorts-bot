// props/cabin_log_book.js (Cons & Coins): open patrol log book, unwritten. 0.16 x 0.022 x 0.215 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'log_book', o);
export const demo = ctx => show(ctx, 'log_book');
