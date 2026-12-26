// props/ward_tube_light.js (Cons & Coins): tube light on its batten; it can be lit. 1.26 x 0.072 x 0.1 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tube_light', o);
export const demo = ctx => show(ctx, 'tube_light');
