// props/workshop_drawer_chest.js (Cons & Coins): chest of six drawers with their contents. 1.21 x 0.86 x 0.512 m; opens: drawer 5, drawer 6, drawer 3, drawer 4, drawer 1, drawer 2. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'drawer_chest', o);
export const demo = ctx => show(ctx, 'drawer_chest');
