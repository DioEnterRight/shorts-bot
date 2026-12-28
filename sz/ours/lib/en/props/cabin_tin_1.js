// props/cabin_tin_1.js (Cons & Coins): food tin with a printed fruit label, no words. 0.076 x 0.11 x 0.076 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_1', o);
export const demo = ctx => show(ctx, 'tin_1');
