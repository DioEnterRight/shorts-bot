// props/ward_switchboard.js (Cons & Coins): wooden switchboard with three switches and a socket. 0.3 x 0.22 x 0.073 m; opens: switch 1, switch 2, switch 3. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'switchboard', o);
export const demo = ctx => show(ctx, 'switchboard');
