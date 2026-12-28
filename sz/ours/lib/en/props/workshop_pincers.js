// props/workshop_pincers.js (Cons & Coins): pincers. 0.067 x 0.217 x 0.024 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pincers', o);
export const demo = ctx => show(ctx, 'pincers');
