// props/cabin_snowshoe_1.js (Cons & Coins): ash and rawhide snowshoe. 0.289 x 0.844 x 0.049 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'snowshoe_1', o);
export const demo = ctx => show(ctx, 'snowshoe_1');
