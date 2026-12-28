// props/cabin_front_door.js (Cons & Coins): plank door with ledges, brace, strap hinges and a thumb latch. 0.906 x 1.906 x 0.117 m; opens: door latch. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'front_door', o);
export const demo = ctx => show(ctx, 'front_door');
