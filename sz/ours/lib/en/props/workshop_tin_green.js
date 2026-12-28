// props/workshop_tin_green.js (Cons & Coins): green paint tin. 0.082 x 0.097 x 0.082 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tin_green', o);
export const demo = ctx => show(ctx, 'tin_green');
