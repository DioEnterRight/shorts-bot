// props/ward_swing_door.js (Cons & Coins): double ward door with glazed leaves, steel kick plates and fanlight. 1.69 x 2.715 x 0.167 m; opens: ward door far leaf, ward door near leaf. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'swing_door', o);
export const demo = ctx => show(ctx, 'swing_door');
