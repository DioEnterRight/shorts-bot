// props/ward_pillow.js (Cons & Coins): ward pillow with a blue stripe. 0.62 x 0.123 x 0.375 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'pillow', o);
export const demo = ctx => show(ctx, 'pillow');
