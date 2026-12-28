// props/cabin_axe.js (Cons & Coins): axe. 0.745 x 0.325 x 0.031 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'axe', o);
export const demo = ctx => show(ctx, 'axe');
