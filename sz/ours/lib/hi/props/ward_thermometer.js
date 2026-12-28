// props/ward_thermometer.js (Cons & Coins): clinical glass thermometer. 0.137 x 0.01 x 0.046 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'thermometer', o);
export const demo = ctx => show(ctx, 'thermometer');
