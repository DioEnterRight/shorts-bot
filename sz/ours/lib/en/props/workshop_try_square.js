// props/workshop_try_square.js (Cons & Coins): try square, rosewood stock with brass. 0.192 x 0.292 x 0.018 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'try_square', o);
export const demo = ctx => show(ctx, 'try_square');
