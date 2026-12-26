// sets/hospital_ward_left.js: the hospital ward with its doors in the left wall (hospital_ward.js, doors: 'left'), as a page of its own for pictures
import { build as ward, demo as show } from './hospital_ward.js';
export const build = (ctx, o = {}) => ward(ctx, { ...o, doors: 'left' });
export const demo = ctx => show(ctx, { doors: 'left' });
