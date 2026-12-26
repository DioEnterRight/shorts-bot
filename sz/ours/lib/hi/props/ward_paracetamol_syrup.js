// props/ward_paracetamol_syrup.js (Cons & Coins): brown medicine bottle: paracetamol syrup. 0.053 x 0.122 x 0.053 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'paracetamol_syrup', o);
export const demo = ctx => show(ctx, 'paracetamol_syrup');
