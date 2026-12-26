// props/grocery_packet_of_coffeebag.js (Cons & Coins): printed packet: coffeebag. 0.132 x 0.201 x 0.069 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'packet_of_coffeebag', o);
export const demo = ctx => show(ctx, 'packet_of_coffeebag');
