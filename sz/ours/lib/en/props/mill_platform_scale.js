// props/mill_platform_scale.js (Cons & Coins): cast-iron platform scale with a brass beam. 0.815 x 1.39 x 0.825 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'platform_scale', o);
export const demo = ctx => show(ctx, 'platform_scale');
