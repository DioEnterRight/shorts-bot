// props/ward_curtain.js (Cons & Coins): faded cotton curtain, gathered. 0.265 x 1.732 x 0.096 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'curtain', o);
export const demo = ctx => show(ctx, 'curtain');
