// props/workshop_g_cramp_large.js (Cons & Coins): G-cramp, 6 in. 0.028 x 0.297 x 0.141 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'g_cramp_large', o);
export const demo = ctx => show(ctx, 'g_cramp_large');
