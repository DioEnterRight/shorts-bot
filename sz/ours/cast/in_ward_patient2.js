// cast/in_ward_patient2.js (Cons & Coins): WARD PATIENT TWO, the lean man from the bed by the door [pack FARMER_SWEATER: slim]; the farmer of cast/in_farmer.js without his hat, in hospital clothes.
// Pale mint hospital pyjamas with a thin green check, a buttoned shirt with a plain collar and one pocket, a white bandage wound round his head with its end tucked in over one ear (the one strong trait),
// tan slip-on shoes; short black hair, dark stubble. Deep skin. No lettering.
import { OUT, LWH } from './in_kit.js';
import { FARMER_BARE } from './in_farmer.js';
import { pyjamas, GAME } from './ward_kit.js';
const { hairTop: own } = FARMER_BARE;
const bandage = Hd => Hd.frame(c => { const lw = LWH(Hd), s = Hd.back > .5 ? -1 : 1; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-.99, .28); c.quadraticCurveTo(0, .28 + .16 * s, .99, .28); c.quadraticCurveTo(.98, .5, .84, .64); c.quadraticCurveTo(0, .66 + .16 * s, -.84, .64); c.quadraticCurveTo(-.98, .5, -.99, .28); c.closePath();   // no wider than the head: it hugs the hair
  c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = '#fbf8f0'; c.fill();
  c.lineWidth = .028; c.strokeStyle = '#c9c1b2'; for (const k of [.3, .62]) { c.beginPath(); c.moveTo(-.98 + k * .14, .29 + k * .34); c.quadraticCurveTo(0, .3 + k * .4 + .16 * s, .97 - k * .12, .33 + k * .28); c.stroke(); } });
export const WARD_PATIENT2 = { ...FARMER_BARE, name: 'ward_patient2', base: '#cfe5da', legCol: '#34594c', armCol: undefined, glove: { ...FARMER_BARE.glove, cuff: '#cfe5da' }, hairTop(Hd) { own(Hd); bandage(Hd); },
  costume: B => pyjamas(B, { col: '#cfe5da', line: '#7fb39f', dark: '#3f7564', skin: FARMER_BARE.skin }), EX: { ...FARMER_BARE.EX, ...GAME } };
