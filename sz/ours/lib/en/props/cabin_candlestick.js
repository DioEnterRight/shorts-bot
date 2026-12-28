// props/cabin_candlestick.js (Cons & Coins): enamel candlestick with a candle. 0.143 x 0.115 x 0.123 m. A thing of cabin, taken from the same shapes (cabin_part.js).
// written by sz/ours/tools/spares.mjs from the table in cabin_part.js: change it there.
import { part, show } from './cabin_part.js';
export const build = (ctx, o = {}) => part(ctx, 'candlestick', o);
export const demo = ctx => show(ctx, 'candlestick');
