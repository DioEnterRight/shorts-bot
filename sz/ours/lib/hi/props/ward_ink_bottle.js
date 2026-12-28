// props/ward_ink_bottle.js (Cons & Coins): ink bottle. 0.044 x 0.053 x 0.044 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'ink_bottle', o);
export const demo = ctx => show(ctx, 'ink_bottle');
