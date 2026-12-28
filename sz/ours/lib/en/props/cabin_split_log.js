// props/cabin_split_log.js (Cons & Coins): split piece of firewood. 0.421 x 0.067 x 0.08 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'split_log', o);
export const demo = ctx => show(ctx, 'split_log');
