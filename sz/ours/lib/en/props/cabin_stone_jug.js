// props/cabin_stone_jug.js (Cons & Coins): stoneware jug. 0.136 x 0.214 x 0.136 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'stone_jug', o);
export const demo = ctx => show(ctx, 'stone_jug');
