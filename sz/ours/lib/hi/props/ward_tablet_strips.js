// props/ward_tablet_strips.js (Cons & Coins): three strips of tablets. 0.113 x 0.016 x 0.085 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tablet_strips', o);
export const demo = ctx => show(ctx, 'tablet_strips');
