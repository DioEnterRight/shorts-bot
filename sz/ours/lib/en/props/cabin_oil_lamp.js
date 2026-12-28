// props/cabin_oil_lamp.js (Cons & Coins): glass oil lamp with a chimney; it can be lit. 0.128 x 0.36 x 0.128 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'oil_lamp', o);
export const demo = ctx => show(ctx, 'oil_lamp');
