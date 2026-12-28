// props/mill_loading_dock.js (Cons & Coins): raised timber loading dock with steps. 6.14 x 1.2 x 4.029 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'loading_dock', o);
export const demo = ctx => show(ctx, 'loading_dock');
