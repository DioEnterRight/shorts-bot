// props/grocery_roof_vent.js (Cons & Coins): galvanized roof ventilator. 0.34 x 1.06 x 0.34 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'roof_vent', o);
export const demo = ctx => show(ctx, 'roof_vent');
