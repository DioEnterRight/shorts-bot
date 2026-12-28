// props/workshop_spokeshave.js (Cons & Coins): iron spokeshave. 0.253 x 0.047 x 0.027 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'spokeshave', o);
export const demo = ctx => show(ctx, 'spokeshave');
