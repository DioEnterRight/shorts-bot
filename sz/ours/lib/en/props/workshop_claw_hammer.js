// props/workshop_claw_hammer.js (Cons & Coins): claw hammer with an ash shaft. 0.134 x 0.33 x 0.033 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'claw_hammer', o);
export const demo = ctx => show(ctx, 'claw_hammer');
