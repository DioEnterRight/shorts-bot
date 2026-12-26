// props/ward_carton_paracetamol.js (Cons & Coins): medicine carton: paracetamol tablets. 0.105 x 0.15 x 0.065 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_paracetamol', o);
export const demo = ctx => show(ctx, 'carton_paracetamol');
