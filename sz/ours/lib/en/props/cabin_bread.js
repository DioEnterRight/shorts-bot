// props/cabin_bread.js (Cons & Coins): loaf of bread. 0.093 x 0.077 x 0.176 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'bread', o);
export const demo = ctx => show(ctx, 'bread');
