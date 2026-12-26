// props/ward_health_poster.js (Cons & Coins): Hindi health poster: wash your hands. 0.42 x 0.58 x 0.004 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'health_poster', o);
export const demo = ctx => show(ctx, 'health_poster');
