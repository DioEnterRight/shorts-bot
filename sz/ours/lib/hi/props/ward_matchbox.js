// props/ward_matchbox.js (Cons & Coins): matchbox. 0.065 x 0.017 x 0.056 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'matchbox', o);
export const demo = ctx => show(ctx, 'matchbox');
