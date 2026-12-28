// props/cabin_jar_1.js (Cons & Coins): glass jar of dried food with a tin lid. 0.092 x 0.147 x 0.092 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'jar_1', o);
export const demo = ctx => show(ctx, 'jar_1');
