// props/workshop_bench.js (Cons & Coins): joiner's bench with a quick-release vice that opens and turns. 2.45 x 0.87 x 0.943 m; opens: vice jaw, vice handle. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'bench', o);
export const demo = ctx => show(ctx, 'bench');
