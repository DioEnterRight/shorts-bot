// props/workshop_offcut_crate.js (Cons & Coins): slatted crate of offcuts. 0.518 x 0.664 x 0.385 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'offcut_crate', o);
export const demo = ctx => show(ctx, 'offcut_crate');
