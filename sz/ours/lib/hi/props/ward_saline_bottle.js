// props/ward_saline_bottle.js (Cons & Coins): inverted saline bottle on its hanger with the drip chamber. 0.076 x 0.355 x 0.076 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'saline_bottle', o);
export const demo = ctx => show(ctx, 'saline_bottle');
