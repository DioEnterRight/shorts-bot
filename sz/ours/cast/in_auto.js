// cast/in_auto.js (Cons & Coins): AUTO_DRIVER, an auto-rickshaw driver [pack DRIVER_GREEN / CYCLIST: work shirt, slim].
// Khaki uniform shirt worn open over a red tee, a blank round badge on the pocket, a blue handkerchief at the neck, a ring of keys on the belt (the one strong trait), dark
// jeans, black slip-on shoes; thick swept-back hair with sunglasses pushed up, thin moustache. Brown skin. No lettering, no brand on the badge, the tee or the glasses.
import { OUT, BRASS, SILV, SILVD, TONE, inTone, slipOns, hairDo, tache, stubble, G_SLIM, button, patchPocket, ribs, belt, keyRing, disc, area } from './in_kit.js';
const A = { k: '#c2a05c', kl: '#dcc084', kd: '#6f5628', t: '#c8372f', td: '#7c1714', j: '#2f4468', jd: '#16233c', b: '#2c6fb5', bl: '#eaf2fa', bd: '#143c68', h: '#1b1619', hl: '#574a52' };
const glassesUp = Hd => { if (Hd.back > .5) return; Hd.frame(c => { c.save(); c.translate(Hd.fx * .3, .8); c.rotate(-.07);   // as the pack DRIVER_WOMAN's sunglasses
  for (const gx of [-.29, .29]) { c.beginPath(); c.moveTo(gx - .24, .11); c.lineTo(gx + .24, .11); c.bezierCurveTo(gx + .26, -.1, gx + .12, -.2, gx, -.19); c.bezierCurveTo(gx - .12, -.2, gx - .26, -.1, gx - .24, .11); c.closePath(); c.fillStyle = '#3a2a3c'; c.fill(); c.lineWidth = .075; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .03; c.strokeStyle = '#d9b45a'; c.stroke();
    c.beginPath(); c.moveTo(gx - .12, .02); c.lineTo(gx - .01, .06); c.lineWidth = .04; c.strokeStyle = 'rgba(200,215,255,.75)'; c.stroke(); }
  c.beginPath(); c.moveTo(-.05, .07); c.lineTo(.05, .07); c.lineWidth = .06; c.strokeStyle = OUT; c.stroke(); c.restore(); }); };
function autoCostume(B) {
  B.band(0, 1, A.k); ribs(B, -3.1, 3.1, .3, .95, .1, .0028, 'rgba(80,56,16,.3)');
  area(B, -.34, .34, .2, 1.05, A.t); for (const v of [.42, .6]) B.hline(v, .007, A.td, -.3, .3);                                       // red tee between the open fronts
  B.band(0, .27, A.j); B.vline(0, 0, .27, .012, A.jd); B.vline(Math.PI, 0, .27, .01, A.jd); for (const sg of [-1, 1]) B.curve([[sg * .6, .25], [sg * .8, .2], [sg * 1.0, .18]], .008, '#7f97c4');   // jeans
  belt(B, .26, .32, '#3a2416', BRASS, '#3a2416');
  for (const sg of [-1, 1]) { B.poly([[sg * .34, .235], [sg * .4, .235], [sg * .4, .98], [sg * .3, .98]], A.kl, OUT, .007);               // shirt fronts over the belt
    B.panel(sg > 0 ? .39 : -1.75, sg > 0 ? 1.75 : -.39, .235, .33, A.k); B.hline(.235, .01, OUT, sg > 0 ? .34 : -1.9, sg > 0 ? 1.9 : -.34); }
  B.panel(1.7, 4.6, .235, .33, A.k); B.hline(.235, .01, OUT, 1.7, 4.6);
  for (const v of [.36, .5, .64, .78]) button(B, -.37, v, .012, '#f0e6cc', '#6f5628');
  for (const sg of [-1, 1]) patchPocket(B, sg * .78, .72, .19, .15, A.kl, A.kd, ['#f0e6cc', '#6f5628']);
  B.spot(.78, .8, c => { disc(c, .036, BRASS, .009); disc(c, .024, '#f0d48a', .004, '#7a5418'); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; c.beginPath(); c.arc(Math.cos(a) * .03, Math.sin(a) * .03, .0025, 0, 7); c.fillStyle = '#7a5418'; c.fill(); } });   // plain permit badge
  for (const sg of [-1, 1]) B.poly([[sg * .26, .84], [sg * .66, .9], [sg * .5, 1], [sg * .2, 1]], A.kl, OUT, .007);                     // collar
  B.band(.9, 1, A.b); B.hline(.9, .009, OUT); for (let p = -3; p < 3.1; p += .3) B.spot(p, .95, c => { c.beginPath(); c.arc(0, 0, .009, 0, 7); c.fillStyle = A.bl; c.fill(); });   // handkerchief round the neck
  B.poly([[-.2, .93], [.2, .93], [.04, .77], [-.04, .78]], A.b, OUT, .009); for (const [p, v] of [[-.07, .89], [.07, .89], [0, .84]]) B.spot(p, v, c => { c.beginPath(); c.arc(0, 0, .009, 0, 7); c.fillStyle = A.bl; c.fill(); });
  keyRing(B, -.72, .25, 1.7); B.vline(Math.PI, .25, .9, .008, A.kd);
}
const def = {
  name: 'auto_driver', from: 'driver_green', base: A.k, ...hairDo('swept', A.h, A.hl, { extra: glassesUp, hl: [[-.6, 1.1, .2, 1.2], [.1, 1.16, .7, 1.0]] }), brow: A.h, browMin: 1, mouthY: -.55, legCol: '#1f2c46',
  G: { ...G_SLIM, TL: .6 }, bodyW: 1.22, top: .86, flare: 1.02,
  face(c, E) { stubble(c); tache('full', A.h, A.hl, null, .8)(c, E); },
  costume: autoCostume, boot: slipOns('#3a3136', '#15101a'),
  EX: { calm: { open: .5, browA: 1, browAsym: .5, smile: .6, mouthX: .6, mw: .14 }, smile: { open: .55, browA: 1, smile: 1, mw: .2 } },
};
export const AUTO_DRIVER = inTone(def, TONE.brown, A.kl, .22);
