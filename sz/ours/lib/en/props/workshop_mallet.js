// props/workshop_mallet.js (Cons & Coins): joiner's beech mallet. 0.357 x 0.076 x 0.215 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'mallet', o);
export const demo = ctx => show(ctx, 'mallet');
