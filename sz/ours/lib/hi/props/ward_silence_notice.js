// props/ward_silence_notice.js (Cons & Coins): framed notice in Hindi and English: silence please. 0.901 x 0.635 x 0.024 m. A thing of hospital_ward, taken from the same shapes (ward_part.js).
// written by sz/ours/tools/spares.mjs from the table in ward_part.js: change it there.
import { part, show } from './ward_part.js';
export const build = (ctx, o = {}) => part(ctx, 'silence_notice', o);
export const demo = ctx => show(ctx, 'silence_notice');
