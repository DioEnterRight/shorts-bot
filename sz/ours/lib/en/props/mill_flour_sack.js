// props/mill_flour_sack.js (Cons & Coins): cotton sack of flour, lying, printed TALLGRASS FLOUR 48 LBS. 0.56 x 0.2 x 0.382 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'flour_sack', o);
export const demo = ctx => show(ctx, 'flour_sack');
