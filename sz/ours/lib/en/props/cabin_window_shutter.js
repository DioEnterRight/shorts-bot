// props/cabin_window_shutter.js (Cons & Coins): green plank window shutter with strap hinges. 0.395 x 0.685 x 0.053 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'window_shutter', o);
export const demo = ctx => show(ctx, 'window_shutter');
