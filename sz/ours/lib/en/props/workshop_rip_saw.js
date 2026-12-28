// props/workshop_rip_saw.js (Cons & Coins): rip saw, 26 in, with an open beech handle. 0.184 x 0.782 x 0.025 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'rip_saw', o);
export const demo = ctx => show(ctx, 'rip_saw');
