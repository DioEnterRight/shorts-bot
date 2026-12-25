// cast/in_ward_patient.js (Cons & Coins): WARD PATIENT, a round neighbour from the next bed who watches the game [pack CASHIER: stout]; the uncle of cast/in_uncle.js in hospital clothes.
// Pale mint hospital pyjamas with a thin green check, a buttoned shirt with a plain collar and one pocket, dark blue trouser legs under it, two crossed plasters on his forehead (the one strong trait), brown laced shoes;
// bald crown with dark sides, square glasses, full moustache. Wheat skin. No lettering.
import { OUT } from './in_kit.js';
import { UNCLE } from './in_uncle.js';
import { pyjamas, GAME } from './ward_kit.js';
const { face: own } = UNCLE, plaster = c => { for (const r of [-.7, .75]) { c.save(); c.translate(.42, .52); c.rotate(r); c.beginPath(); c.roundRect(-.2, -.062, .4, .124, .05); c.lineWidth = .045; c.strokeStyle = OUT; c.stroke(); c.fillStyle = '#f7e3c4'; c.fill(); c.restore(); } };
export const WARD_PATIENT = { ...UNCLE, name: 'ward_patient', base: '#cfe5da', legCol: '#2c3a6b', glove: { ...UNCLE.glove, cuff: '#cfe5da' },
  face(c, E) { own(c, E); plaster(c); }, costume: B => pyjamas(B, { col: '#cfe5da', line: '#7fb39f', dark: '#3f7564', skin: UNCLE.skin }), EX: { ...UNCLE.EX, ...GAME } };
