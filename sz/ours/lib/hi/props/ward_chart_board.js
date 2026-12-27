// props/ward_chart_board.js (Cons & Coins): temperature chart on a clip board with hooks. 0.232 x 0.376 x 0.061 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'chart_board', o);
export const demo = ctx => show(ctx, 'chart_board');
