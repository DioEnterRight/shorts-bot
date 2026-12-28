// props/mill_board_fence.js (Cons & Coins): worn board fence, one length of 2.4 m. 2.419 x 2.182 x 0.191 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'board_fence', o);
export const demo = ctx => show(ctx, 'board_fence');
