// props/workshop_screw_jar.js (Cons & Coins): glass jar of screws. 0.076 x 0.108 x 0.076 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'screw_jar', o);
export const demo = ctx => show(ctx, 'screw_jar');
