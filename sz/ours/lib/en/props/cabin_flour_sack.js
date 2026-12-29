// props/cabin_flour_sack.js (Cons & Coins): tied cloth sack of flour, plain. 0.214 x 0.228 x 0.134 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'flour_sack', o);
export const demo = ctx => show(ctx, 'flour_sack');
