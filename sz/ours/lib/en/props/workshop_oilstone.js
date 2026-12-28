// props/workshop_oilstone.js (Cons & Coins): oilstone in its wooden box. 0.244 x 0.042 x 0.096 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'oilstone', o);
export const demo = ctx => show(ctx, 'oilstone');
