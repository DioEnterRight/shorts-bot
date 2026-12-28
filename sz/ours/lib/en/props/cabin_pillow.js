// props/cabin_pillow.js (Cons & Coins): ticking pillow. 0.58 x 0.099 x 0.38 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pillow', o);
export const demo = ctx => show(ctx, 'pillow');
