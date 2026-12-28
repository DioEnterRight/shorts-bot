// props/workshop_smoothing_plane.js (Cons & Coins): iron smoothing plane, 9 3/4 in. 0.255 x 0.122 x 0.118 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'smoothing_plane', o);
export const demo = ctx => show(ctx, 'smoothing_plane');
