// props/ward_carton_ors.js (Cons & Coins): medicine carton: rehydration salts. 0.118 x 0.045 x 0.093 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_ors', o);
export const demo = ctx => show(ctx, 'carton_ors');
