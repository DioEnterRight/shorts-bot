// props/cabin_tin_mug.js (Cons & Coins): white enamel mug with coffee. 0.117 x 0.083 x 0.086 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_mug', o);
export const demo = ctx => show(ctx, 'tin_mug');
