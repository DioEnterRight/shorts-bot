// props/workshop_sash_cord.js (Cons & Coins): two hanks of sash cord and a ball of string. 0.399 x 0.076 x 0.167 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'sash_cord', o);
export const demo = ctx => show(ctx, 'sash_cord');
