// props/ward_carton_calcium.js (Cons & Coins): medicine carton: calcium tablets. 0.088 x 0.035 x 0.08 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'carton_calcium', o);
export const demo = ctx => show(ctx, 'carton_calcium');
