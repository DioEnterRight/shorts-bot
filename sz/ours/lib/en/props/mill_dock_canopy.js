// props/mill_dock_canopy.js (Cons & Coins): corrugated tin canopy on timber posts with a painted name board. 9.62 x 3.472 x 3.171 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'dock_canopy', o);
export const demo = ctx => show(ctx, 'dock_canopy');
