// props/workshop_auger_bits.js (Cons & Coins): six auger bits in a wooden rest. 0.23 x 0.037 x 0.237 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'auger_bits', o);
export const demo = ctx => show(ctx, 'auger_bits');
