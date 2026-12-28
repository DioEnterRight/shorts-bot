// props/workshop_files.js (Cons & Coins): four files with ash handles. 0.312 x 0.025 x 0.235 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'files', o);
export const demo = ctx => show(ctx, 'files');
