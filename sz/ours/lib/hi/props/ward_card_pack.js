// props/ward_card_pack.js (Cons & Coins): pack of playing cards. 0.082 x 0.021 x 0.101 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'card_pack', o);
export const demo = ctx => show(ctx, 'card_pack');
