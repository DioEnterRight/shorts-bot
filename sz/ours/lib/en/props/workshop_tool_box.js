// props/workshop_tool_box.js (Cons & Coins): open wooden tool box with a carrying bar. 0.56 x 0.26 x 0.234 m. A thing of workshop, taken from the same shapes (workshop_part.js).
// written by sz/ours/tools/spares.mjs from the table in workshop_part.js: change it there.
import { part, show } from './workshop_part.js';
export const build = (ctx, o = {}) => part(ctx, 'tool_box', o);
export const demo = ctx => show(ctx, 'tool_box');
