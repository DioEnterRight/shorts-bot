// props/workshop_jack_plane.js (Cons & Coins): iron jack plane, 14 in. 0.359 x 0.122 x 0.079 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'jack_plane', o);
export const demo = ctx => show(ctx, 'jack_plane');
