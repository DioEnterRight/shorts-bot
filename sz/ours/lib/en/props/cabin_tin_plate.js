// props/cabin_tin_plate.js (Cons & Coins): white enamel plate. 0.238 x 0.021 x 0.238 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_plate', o);
export const demo = ctx => show(ctx, 'tin_plate');
