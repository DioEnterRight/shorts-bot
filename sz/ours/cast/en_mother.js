// cast/en_mother.js (Cons & Coins): US MOTHER, a mother and housewife in a small mill village in the USA in 1938 [pack NURSE].
// Chestnut hair rolled up under a mustard kerchief with pale dots, tied on top with two short ears, a teal housedress with small dots, a cream bib apron with a pocket, a small white collar, brown shoes. No lettering.
import { NURSE } from './costumes.js';
import { OUT, TAU, LWH, dot, cheeks, lashes, cap, nape, bare } from './en_kit.js';
const MH = '#7b3f22', K = { d: '#2f8a86', dd: '#1d5c5a', a: '#f6eedc', ad: '#c9bb98', k: '#e0a32e', kd: '#a87212' };
export const US_MOTHER = bare({ ...NURSE, name: 'us_mother', from: 'nurse', base: K.d, brow: MH, hat: undefined, hairCol: MH, hairBack: undefined, hairTop(Hd) {   // the kerchief: tied on top, two short ears
    Hd.frame(c => { const fx = Hd.fx * .22, lw = LWH(Hd); c.lineJoin = 'round'; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(fx, .98); c.quadraticCurveTo(fx + sg * .2, 1.42, fx + sg * .46, 1.3); c.quadraticCurveTo(fx + sg * .4, 1.05, fx, .98); c.closePath(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = K.k; c.fill(); }
      c.beginPath(); c.moveTo(-1.03, .34); c.quadraticCurveTo(-.8, 1.12, 0, 1.12); c.quadraticCurveTo(.8, 1.12, 1.03, .34); c.quadraticCurveTo(0, .88, -1.03, .34); c.closePath(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = K.k; c.fill();
      for (const [x, y] of [[-.6, .78], [-.25, .95], [.18, .97], [.55, .82], [-.82, .56], [.82, .56]]) dot(c, x, y, .042, '#fff3d0'); dot(c, fx, 1.03, .1, K.kd); }); },
  hair(Hd) { Hd.side(-1, -.2, .75, .2, MH); Hd.side(1, -.2, .75, .2, MH); cap(Hd, .58, MH, '#a9603a'); nape(Hd, MH, -.25); },
  face(c, E) { cheeks(c, .36); lashes(c, E); },
  costume(B) { B.band(0, 1, K.d); for (let i = 0; i < 12; i++) B.vline(i / 12 * TAU + .26, 0, .4, .008, K.dd); for (let j = 0; j < 5; j++) for (let i = 0; i < 10; i++) B.spot((i + j % 2 * .5) / 10 * TAU, .1 + j * .18, c => dot(c, 0, 0, .008, '#bfe3dc'));
    B.panel(-1.05, 1.05, .05, .42, K.a, 22); for (const sg of [-1, 1]) B.vline(sg * 1.05, .05, .42, .007, OUT); B.hline(.05, .008, K.ad, -1.05, 1.05); B.band(.4, .46, K.a); B.hline(.4, .006, K.ad); B.hline(.46, .006, K.ad);
    B.poly([[-.42, .45], [.42, .45], [.38, .8], [-.38, .8]], K.a, OUT, .006); for (const sg of [-1, 1]) B.poly([[sg * .3, .79], [sg * .4, .79], [sg * .48, 1], [sg * .38, 1]], K.a, OUT, .005);
    B.poly([[.35, .16], [.8, .16], [.8, .32], [.35, .32]], K.a, K.ad, .007); for (const sg of [-1, 1]) B.poly([[0, .93], [sg * .32, 1], [sg * .36, .88], [sg * .1, .86]], '#fbf8f0', OUT, .006); }, boot: { col: '#4a2f22', sole: '#1c110b', lace: null },
  EX: { ...NURSE.EX, calm: { open: .98, browA: 1, browY: .05, smile: .45, mw: .14 }, effort: { open: .45, lidTilt: .4, squint: .3, browA: 1, browTilt: .6, smile: -.25, mopen: .3, teeth: 2, mw: .2, sweat: .5 }, proud: { squint: .7, browA: 1, browY: .08, smile: 1, mw: .22 } } }, K.d, .1);
