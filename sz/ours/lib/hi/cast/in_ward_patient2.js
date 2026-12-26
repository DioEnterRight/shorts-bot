// cast/in_ward_patient2.js (Cons & Coins): WARD PATIENT TWO, the lean man from the bed by the door [pack FARMER_SWEATER: slim]; the farmer of cast/in_farmer.js without his hat, in hospital clothes.
// Pale mint hospital pyjamas with a thin green check, a buttoned shirt with a plain collar and one pocket, a white bandage wound round his head with its end tucked in over one ear (the one strong trait),
// tan slip-on shoes; short black hair, dark stubble. Deep skin. No lettering.
import { OUT, LWH } from './in_kit.js';
import { FARMER_BARE } from './in_farmer.js';
import { pyjamas, GAME } from './ward_kit.js';
const { hairTop: own } = FARMER_BARE;
const bandage = Hd => Hd.frame(c => { const lw = LWH(Hd), s = Hd.back > .5 ? -1 : 1; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-.99, .28); c.quadraticCurveTo(0, .28 + .16 * s, .99, .28); c.quadraticCurveTo(.98, .5, .84, .64); c.quadraticCurveTo(0, .66 + .16 * s, -.84, .64); c.quadraticCurveTo(-.98, .5, -.99, .28); c.closePath();   // no wider than the head: it hugs the hair
  c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = '#fbf8f0'; c.fill();
  // the turns of the cloth cross each other at a slant, as it was wound
  c.save(); c.clip(); c.lineCap = 'round'; c.lineWidth = .034; c.strokeStyle = '#b9ae9a'; for (const [a, b] of [[.3, .6], [.44, .74], [.66, .36], [.5, .22]]) { c.beginPath(); c.moveTo(-1.02, a); c.quadraticCurveTo(0, (a + b) / 2 + .15 * s, 1.02, b); c.stroke(); } c.restore();
  // its end: tucked in over his right ear, a short folded tail hangs out
  if (Hd.fx > -.3) { const x = -Hd.fz * .93, d = Hd.fz >= 0 ? 1 : -1, k = .72 + .28 * Math.max(0, Hd.fx); c.save(); c.translate(x, .36); c.scale(d * k, 1); c.beginPath(); c.moveTo(-.13, .1); c.lineTo(.13, .14); c.lineTo(.17, -.24); c.lineTo(.03, -.17); c.lineTo(-.09, -.3); c.closePath(); c.lineWidth = .11; c.strokeStyle = OUT; c.stroke(); c.fillStyle = '#fbf8f0'; c.fill();
    c.lineWidth = .034; c.strokeStyle = '#b9ae9a'; c.beginPath(); c.moveTo(.0, .06); c.lineTo(.03, -.12); c.stroke(); c.beginPath(); c.moveTo(-.17, .13); c.quadraticCurveTo(0, .0, .17, .17); c.lineWidth = .05; c.strokeStyle = OUT; c.stroke(); c.restore(); } });
export const WARD_PATIENT2 = { ...FARMER_BARE, name: 'ward_patient2', base: '#cfe5da', legCol: '#34594c', armCol: undefined, glove: { ...FARMER_BARE.glove, cuff: '#cfe5da' }, hairTop(Hd) { own(Hd); bandage(Hd); },
  costume: B => pyjamas(B, { col: '#cfe5da', line: '#7fb39f', dark: '#3f7564', skin: FARMER_BARE.skin }), EX: { ...FARMER_BARE.EX, ...GAME } };
