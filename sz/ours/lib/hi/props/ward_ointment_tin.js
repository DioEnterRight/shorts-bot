// props/ward_ointment_tin.js (Cons & Coins): blue ointment tin. 0.064 x 0.029 x 0.064 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'ointment_tin', o);
export const demo = ctx => show(ctx, 'ointment_tin');
