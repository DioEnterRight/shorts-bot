// cast/ward_kit.js (Cons & Coins): what the people of the hospital ward share: the doctor's coat, the ward's pyjamas, and the four faces of the board game. No lettering, no emblem.
import { OUT, TAU, SILV, SILVD, area, edge, button, patchPocket, pocketPen } from './in_kit.js';
const PI = Math.PI;
export const LINEN = { w: '#f6f5ef', wd: '#b4b8c9', wf: '#dfe2ec' };
// an open white coat over the clothes that are painted already: gap = half its opening at the front (radians), hem = where it ends (0 the bottom of the body)
export function coat(B, { gap = .5, hem = .085 } = {}) {
  const a = gap, b = TAU - gap, L = LINEN;
  area(B, a, b, hem, .985, L.w, 80); for (const p of [1.15, 1.9, 2.55, -1.15, -1.9, -2.55]) B.vline(p, hem + .02, .5, .007, L.wf);
  edge(B, a, b, () => hem, .013, OUT, 80); for (const p of [a, -a]) B.vline(p, hem, .7, .013, OUT);
  B.vline(PI, hem, .36, .009, L.wd); area(B, PI - .62, PI + .62, .43, .485, L.wf); for (const v of [.43, .485]) B.hline(v, .009, OUT, PI - .62, PI + .62); for (const p of [PI - .5, PI + .5]) button(B, p, .457, .013, '#ffffff', L.wd);   // vent and half belt at the back
  for (const sg of [-1, 1]) { patchPocket(B, sg * 1.18, .37, .26, .15, L.w, L.wd); B.poly([[sg * .2, .995], [sg * .62, .995], [sg * .84, .83], [sg * .62, .8], [sg * .68, .74], [sg * a, .56], [sg * .3, .84]], L.w, OUT, .01); }   // hip pockets, lapels
  for (const v of [.46, .32, .18]) button(B, a + .1, v, .013, '#ffffff', L.wd);
}
export function chestPocket(B, ph = .98, v = .7) { patchPocket(B, ph, v, .19, .12, LINEN.w, LINEN.wd); pocketPen(B, ph - .07, v - .02); pocketPen(B, ph + .06, v - .02, '#c8372f'); }
// a stethoscope hung round the neck: both tubes down the front, one ends in the ear pieces, the other in the disc
export function stethoscope(B, col = '#2f7f86') {
  const T = [[[-.3, .97], [-.4, .86], [-.36, .7], [-.22, .6]], [[.3, .97], [.38, .84], [.32, .66], [.2, .52]]];
  for (const [w, k] of [[.03, OUT], [.017, col]]) for (const q of T) B.curve(q, w, k);
  B.spot(.2, .5, c => { c.beginPath(); c.arc(0, 0, .034, 0, TAU); c.fillStyle = SILV; c.fill(); c.lineWidth = .01; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.arc(0, 0, .017, 0, TAU); c.fillStyle = SILVD; c.fill(); });
  for (const [p, v] of [[-.27, .57], [-.15, .575]]) { B.curve([[-.22, .62], [p, v]], .018, OUT); B.curve([[-.22, .62], [p, v]], .009, SILV); B.spot(p, v - .012, c => { c.beginPath(); c.arc(0, 0, .013, 0, TAU); c.fillStyle = OUT; c.fill(); }); }
}
// the ward's pyjamas: a loose shirt with a plain collar and buttons, trousers of the same cloth. kind 'check' | 'stripe'
export function pyjamas(B, { col, line, dark, kind = 'check', skin }) {
  B.band(0, 1, col);
  for (let p = -3.14; p < 3.1; p += .285) B.vline(p, .02, .97, kind === 'stripe' ? .02 : .0075, line); if (kind === 'check') for (let v = .06; v < .97; v += .083) B.hline(v, .0075, line);
  B.hline(.2, .012, OUT); B.hline(.225, .006, dark); B.vline(0, .2, .84, .011, dark); for (const v of [.3, .44, .58, .72]) button(B, .07, v, .0145, '#ffffff', dark);
  patchPocket(B, .82, .64, .2, .14, col, dark); B.vline(0, 0, .2, .01, dark); B.vline(PI, 0, .2, .01, dark);
  B.poly([[-.24, 1], [.24, 1], [0, .83]], skin, OUT, .009); for (const sg of [-1, 1]) B.poly([[sg * .02, .84], [sg * .26, 1], [sg * .56, 1], [sg * .42, .85]], col, OUT, .01);
}
// the four faces of the game. sulk: turned away, lower lip out; tempted: the eyes slide back to the board, one brow up; focus: aiming; delight: it went in
export const GAME = {
  sulk: { open: .5, lidTilt: -.3, browA: 1, browTilt: -.5, browY: .02, smile: -1, mw: .11, puff: 1, lookX: -1, lookY: -.6 },
  tempted: { open: .8, lookX: .9, lookY: -.55, browA: 1, browY: .06, browAsym: 1.7, smile: .15, mw: .09, mouthX: .5 },
  focus: { open: .6, lidTilt: .3, lookY: -.8, browA: 1, browTilt: .55, browY: -.04, smile: .25, mw: .12 },
  delight: { wide: .9, browA: 1, browY: .14, browTilt: -.2, smile: 1, mopen: .9, teeth: 1, tongue: 1, mw: .28 },
};
