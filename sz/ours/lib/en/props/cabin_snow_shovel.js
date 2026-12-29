// props/cabin_snow_shovel.js (Cons & Coins): snow shovel. 0.342 x 1.349 x 0.34 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'snow_shovel', o);
export const demo = ctx => show(ctx, 'snow_shovel');
