// props/workshop_tenon_saw.js (Cons & Coins): tenon saw, 12 in, with a brass back. 0.139 x 0.429 x 0.025 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tenon_saw', o);
export const demo = ctx => show(ctx, 'tenon_saw');
