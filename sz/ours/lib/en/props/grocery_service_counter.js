// props/grocery_service_counter.js (Cons & Coins): long shop counter: plank top, green front with cream panels in gilt beads, shelves with paper bags on the clerk's side. 4.668 x 0.902 x 0.708 m. A thing of corner_grocery, taken from the same shapes (grocery_part.js).
// written by sz/ours/tools/spares.mjs from the table in grocery_part.js: change it there.
import { part, show } from './grocery_part.js';
export const build = (ctx, o = {}) => part(ctx, 'service_counter', o);
export const demo = ctx => show(ctx, 'service_counter');
