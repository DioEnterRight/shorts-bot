// props/workshop_hand_saw.js (Cons & Coins): panel hand saw, 22 in. 0.164 x 0.682 x 0.025 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'hand_saw', o);
export const demo = ctx => show(ctx, 'hand_saw');
