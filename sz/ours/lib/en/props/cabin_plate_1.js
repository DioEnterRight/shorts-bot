// props/cabin_plate_1.js (Cons & Coins): enamel plate. 0.198 x 0.018 x 0.198 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'plate_1', o);
export const demo = ctx => show(ctx, 'plate_1');
