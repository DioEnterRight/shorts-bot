// props/ward_score_book.js (Cons & Coins): blue score book for carrom. 0.134 x 0.01 x 0.167 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'score_book', o);
export const demo = ctx => show(ctx, 'score_book');
