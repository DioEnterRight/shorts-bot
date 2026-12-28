// props/workshop_hanging_lamp.js (Cons & Coins): enamelled hanging lamp. 0.312 x 0.404 x 0.312 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'hanging_lamp', o);
export const demo = ctx => show(ctx, 'hanging_lamp');
