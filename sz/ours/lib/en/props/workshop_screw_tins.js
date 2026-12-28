// props/workshop_screw_tins.js (Cons & Coins): five round tins of screws and nails, three of them open. 0.362 x 0.036 x 0.256 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'screw_tins', o);
export const demo = ctx => show(ctx, 'screw_tins');
