// props/workshop_grindstone.js (Cons & Coins): treadle grindstone in its stand with a water trough; it turns. 0.88 x 0.872 x 0.469 m; opens: grindstone. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'grindstone', o);
export const demo = ctx => show(ctx, 'grindstone');
