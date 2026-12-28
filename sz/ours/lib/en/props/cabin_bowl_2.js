// props/cabin_bowl_2.js (Cons & Coins): enamel bowl. 0.167 x 0.057 x 0.167 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'bowl_2', o);
export const demo = ctx => show(ctx, 'bowl_2');
