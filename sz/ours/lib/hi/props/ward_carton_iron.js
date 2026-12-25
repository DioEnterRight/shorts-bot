// props/ward_carton_iron.js (Cons & Coins): medicine carton: iron and folic acid. 0.109 x 0.14 x 0.059 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_iron', o);
export const demo = ctx => show(ctx, 'carton_iron');
