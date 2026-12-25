// cast/en_girl.js (Cons & Coins): US GIRL, a girl of about nine in a small mill village in the USA in 1938 [pack KID].
// Two brown plaits with a red ribbon at each end, freckles, a cotton dress printed with red and blue flowers, a gathered skirt, a red waistband, a round white collar, plain brown shoes. No lettering.
import { KID } from './costumes_civil.js';
import { OUT, TAU, PRINT, LWH, dot, cheeks, lashes, button, strew, cap, nape, bare } from './en_kit.js';
const GH = '#8a4f2a', GHL = '#b9784a';
const plaits = Hd => Hd.frame(c => { for (const sg of [-1, 1]) { const x0 = sg * .92 - Hd.fx * .22, lw = LWH(Hd); c.lineJoin = 'round';
  for (const pass of [0, 1]) for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x0 + sg * (.05 + i * .045), -.18 - i * .23, .165 - i * .016, .15, sg * (i % 2 ? .5 : -.5), 0, TAU); if (!pass) { c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); } else { c.fillStyle = i % 2 ? GH : GHL; c.fill(); } }
  for (const q of [-1, 1]) { c.beginPath(); c.moveTo(x0 + sg * .2, -1.05); c.lineTo(x0 + sg * .2 + q * .2, -.93); c.lineTo(x0 + sg * .2 + q * .2, -1.2); c.closePath(); c.lineWidth = lw * .8; c.strokeStyle = OUT; c.stroke(); c.fillStyle = PRINT.red; c.fill(); } } });
const girlHair = { hairCol: GH, brow: '#5c3018', hairBack(Hd) { if (Hd.back <= .5) plaits(Hd); }, hair(Hd) { Hd.side(-1, -.25, .75, .2, GH); Hd.side(1, -.25, .75, .2, GH); cap(Hd, .6, GH, GHL); nape(Hd, GH, -.2); }, hairTop(Hd) { if (Hd.back > .5) plaits(Hd); },
  face(c, E) { cheeks(c, .45); lashes(c, E); for (const [x, y] of [[-.4, -.2], [-.3, -.27], [-.5, -.14], [.4, -.2], [.3, -.27], [.5, -.14]]) dot(c, x, y, .022, 'rgba(150,84,44,.7)'); } };
// the cut is one and the same: gathered skirt, round collar, a waistband; only the cloth differs
const dressCut = (B, ground, line, trim) => { B.band(0, 1, ground); for (let i = 0; i < 12; i++) B.vline(i / 12 * TAU + .26, 0, .46, .006, line); return () => { B.band(.5, .56, trim); B.hline(.5, .006, OUT); B.hline(.56, .006, OUT); B.hline(.035, .007, line);
  for (const sg of [-1, 1]) B.poly([[0, .9], [0, 1], [sg * .95, 1], [sg * .8, .82], [sg * .42, .74], [sg * .12, .78]], '#fbf8f0', OUT, .007); button(B, 0, .7, .012, trim, OUT); button(B, 0, .62, .012, trim, OUT); }; };
const flowered = B => { const top = dressCut(B, PRINT.ground, 'rgba(150,120,80,.45)', PRINT.red); strew(B, .04, .5, 9, 4, .0165); strew(B, .57, .9, 8, 3, .0145); top(); };
// the same cut in the plain cotton of a flour sack, a patch on the skirt; the mill's name belongs to the film, which paints it over this cloth
const plain = B => { const top = dressCut(B, '#eadfc6', 'rgba(140,116,80,.55)', '#d8caa8'); B.poly([[.7, .12], [1.05, .13], [1.03, .22], [.72, .2]], '#d9c7a0', '#8d7a56', .006); top(); };
const GIRL_BASE = { ...KID, ...girlHair, from: 'kid', bodyW: 1.12, top: .66, flare: 1.35, boot: { col: '#7a3b24', sole: '#2a140c', lace: null },
  EX: { ...KID.EX, calm: { open: 1, browA: 1, browY: .06, smile: .55, mw: .15 }, smile: { open: .95, browA: 1, browY: .08, smile: 1, mw: .21 }, proud: { open: 1, squint: .22, browA: 1, browY: .12, smile: 1, mopen: .3, teeth: 1, mw: .24 }, shy: { open: .9, browA: 1, browTilt: -.55, browY: .06, smile: -.25, mw: .11 } } };
export const US_GIRL = bare({ ...GIRL_BASE, name: 'us_girl', base: PRINT.ground, costume: flowered }, '#e6d6c6', .06);
// another dress of the same girl, not a character of her own: no proof, no verdict
export const US_GIRL_SACK = bare({ ...GIRL_BASE, name: 'us_girl_sack', base: '#eadfc6', costume: plain }, '#e6d6c6', .06);
