// props/cabin_tin_box.js (Cons & Coins): green tin box, closed. 0.246 x 0.145 x 0.169 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_box', o);
export const demo = ctx => show(ctx, 'tin_box');
