// props/workshop_screwdriver_large.js (Cons & Coins): large screwdriver. 0.031 x 0.284 x 0.031 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'screwdriver_large', o);
export const demo = ctx => show(ctx, 'screwdriver_large');
