// props/mill_dust_cyclone.js (Cons & Coins): tin cyclone that settles the flour dust. 1.227 x 3.5 x 1.24 m. A thing of mill_yard, taken from the same shapes (mill_yard_part.js).
// written by sz/ours/tools/spares.mjs from the table in mill_yard_part.js: change it there.
import { part, show } from './mill_yard_part.js';
export const build = (ctx, o = {}) => part(ctx, 'dust_cyclone', o);
export const demo = ctx => show(ctx, 'dust_cyclone');
