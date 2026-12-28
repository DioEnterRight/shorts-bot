// props/workshop_apron.js (Cons & Coins): canvas work apron. 0.379 x 0.958 x 0.052 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'apron', o);
export const demo = ctx => show(ctx, 'apron');
