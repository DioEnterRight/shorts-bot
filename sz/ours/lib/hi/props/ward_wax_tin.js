// props/ward_wax_tin.js (Cons & Coins): blue tin of wax. 0.063 x 0.043 x 0.063 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'wax_tin', o);
export const demo = ctx => show(ctx, 'wax_tin');
