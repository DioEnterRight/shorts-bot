// props/ward_bandage_roll.js (Cons & Coins): roll of bandage. 0.053 x 0.047 x 0.053 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'bandage_roll', o);
export const demo = ctx => show(ctx, 'bandage_roll');
