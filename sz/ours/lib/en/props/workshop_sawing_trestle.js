// props/workshop_sawing_trestle.js (Cons & Coins): sawing trestle. 0.8 x 0.559 x 0.384 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'sawing_trestle', o);
export const demo = ctx => show(ctx, 'sawing_trestle');
