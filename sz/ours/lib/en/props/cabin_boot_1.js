// props/cabin_boot_1.js (Cons & Coins): winter boot with rubber foot and leather leg, one of a pair. 0.29 x 0.291 x 0.094 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'boot_1', o);
export const demo = ctx => show(ctx, 'boot_1');
