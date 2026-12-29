// props/cabin_coffee_pot.js (Cons & Coins): blue enamel coffee pot. 0.213 x 0.2 x 0.14 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'coffee_pot', o);
export const demo = ctx => show(ctx, 'coffee_pot');
