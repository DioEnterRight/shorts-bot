// props/ward_glass_syringe.js (Cons & Coins): all-glass syringe, 10 ml; the piston slides. 0.122 x 0.024 x 0.024 m; opens: syringe plunger. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'glass_syringe', o);
export const demo = ctx => show(ctx, 'glass_syringe');
