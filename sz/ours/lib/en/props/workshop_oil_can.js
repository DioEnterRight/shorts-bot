// props/workshop_oil_can.js (Cons & Coins): long-spouted oil can. 0.103 x 0.201 x 0.094 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'oil_can', o);
export const demo = ctx => show(ctx, 'oil_can');
