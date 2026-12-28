// props/cabin_wash_basin.js (Cons & Coins): enamel wash basin. 0.256 x 0.079 x 0.256 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'wash_basin', o);
export const demo = ctx => show(ctx, 'wash_basin');
