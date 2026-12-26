// props/ward_linctus.js (Cons & Coins): brown medicine bottle: linctus. 0.057 x 0.136 x 0.057 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'linctus', o);
export const demo = ctx => show(ctx, 'linctus');
