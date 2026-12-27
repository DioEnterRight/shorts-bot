// props/ward_tonic.js (Cons & Coins): brown medicine bottle: tonic. 0.061 x 0.15 x 0.061 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tonic', o);
export const demo = ctx => show(ctx, 'tonic');
