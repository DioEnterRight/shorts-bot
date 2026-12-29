// props/cabin_water_pail.js (Cons & Coins): galvanized pail of water with a bail handle. 0.29 x 0.254 x 0.294 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'water_pail', o);
export const demo = ctx => show(ctx, 'water_pail');
