// props/ward_mattress.js (Cons & Coins): green ward mattress with piping. 0.861 x 0.108 x 1.926 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'mattress', o);
export const demo = ctx => show(ctx, 'mattress');
