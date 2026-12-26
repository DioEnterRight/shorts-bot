// props/mill_telegraph_pole.js (Cons & Coins): tarred telegraph pole with two arms and glass insulators. 2.1 x 8.9 x 0.355 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'telegraph_pole', o);
export const demo = ctx => show(ctx, 'telegraph_pole');
