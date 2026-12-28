// props/ward_window.js (Cons & Coins): barred window with two glazed leaves that open. 1.25 x 1.623 x 0.263 m; opens: window 1 leaf left, window 1 leaf right. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'window', o);
export const demo = ctx => show(ctx, 'window');
