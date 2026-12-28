// props/workshop_tin_blue.js (Cons & Coins): blue paint tin. 0.102 x 0.127 x 0.102 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_blue', o);
export const demo = ctx => show(ctx, 'tin_blue');
