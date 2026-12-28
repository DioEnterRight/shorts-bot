// props/cabin_chair.js (Cons & Coins): plain wooden kitchen chair. 0.439 x 0.921 x 0.407 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'chair', o);
export const demo = ctx => show(ctx, 'chair');
