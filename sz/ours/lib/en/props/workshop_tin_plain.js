// props/workshop_tin_plain.js (Cons & Coins): plain tin. 0.112 x 0.082 x 0.112 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_plain', o);
export const demo = ctx => show(ctx, 'tin_plain');
