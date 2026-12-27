// props/ward_steel_tumbler.js (Cons & Coins): steel tumbler. 0.068 x 0.104 x 0.068 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'steel_tumbler', o);
export const demo = ctx => show(ctx, 'steel_tumbler');
