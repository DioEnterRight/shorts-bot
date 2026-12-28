// props/workshop_drawing_knife.js (Cons & Coins): drawing knife and a green tool case. 0.429 x 0.052 x 0.19 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'drawing_knife', o);
export const demo = ctx => show(ctx, 'drawing_knife');
