// props/ward_spare_net.js (Cons & Coins): spare cotton net for a carrom pocket. 0.065 x 0.013 x 0.055 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'spare_net', o);
export const demo = ctx => show(ctx, 'spare_net');
