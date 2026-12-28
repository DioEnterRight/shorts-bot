// props/ward_artery_forceps.js (Cons & Coins): steel artery forceps that open. 0.15 x 0.01 x 0.053 m; opens: forceps arm. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'artery_forceps', o);
export const demo = ctx => show(ctx, 'artery_forceps');
