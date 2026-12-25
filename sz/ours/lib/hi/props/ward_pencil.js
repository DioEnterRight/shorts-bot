// props/ward_pencil.js (Cons & Coins): pencil. 0.159 x 0.009 x 0.032 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pencil', o);
export const demo = ctx => show(ctx, 'pencil');
