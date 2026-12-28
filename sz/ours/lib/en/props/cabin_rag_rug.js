// props/cabin_rag_rug.js (Cons & Coins): woven rag rug. 0.8 x 0.014 x 1.401 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'rag_rug', o);
export const demo = ctx => show(ctx, 'rag_rug');
