// props/mill_hoist.js (Cons & Coins): hoist beam with wheel, rope, hook and a sling of three flour sacks. 2.381 x 6.298 x 2.98 m; opens: hoist hook, hoist wheel. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'hoist', o);
export const demo = ctx => show(ctx, 'hoist');
