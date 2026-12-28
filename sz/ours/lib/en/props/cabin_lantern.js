// props/cabin_lantern.js (Cons & Coins): hurricane lantern; it can be lit. 0.19 x 0.374 x 0.16 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'lantern', o);
export const demo = ctx => show(ctx, 'lantern');
