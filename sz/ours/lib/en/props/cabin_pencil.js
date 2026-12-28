// props/cabin_pencil.js (Cons & Coins): pencil. 0.075 x 0.007 x 0.132 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pencil', o);
export const demo = ctx => show(ctx, 'pencil');
