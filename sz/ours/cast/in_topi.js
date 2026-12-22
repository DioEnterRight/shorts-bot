// cast/in_topi.js (Cons & Coins): TOPI, an older man in a kurta and a white cotton cap [pack ENGINEER: slim body].
// Sage green cotton kurta with a buttoned placket, side slits, white cotton topi, grey moustache, and a big ring of keys on a cord at his side that swings (the one strong
// trait), tan slip-on shoes. Brown skin. No lettering, no badge.
import { OUT, BRASS, SILV, TAU, TONE, inTone, slipOns, sideHair, tache, mkHat, G_SLIM, button, ribs, slit, edge } from './in_kit.js';
const C = { k: '#5f8f68', kl: '#86b28c', kd: '#2f5238', w: '#fbf9f2', wd: '#c9c4b6', h: '#4a4448', hl: '#8d868a' };
// the key ring hangs from a cord at the waist; the whole bunch and each key swing on the film's clock
const keys = (B, ph, v) => B.spot(ph, v, c => { const t = B.t || 0; c.save(); c.rotate(Math.sin(t * 2.6) * .2); c.scale(1.7, 1.7); c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.moveTo(0, .06); c.lineTo(0, 0); c.lineWidth = .015; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.arc(0, -.024, .025, 0, TAU); c.lineWidth = .016; c.stroke(); c.lineWidth = .008; c.strokeStyle = SILV; c.stroke(); c.strokeStyle = OUT;
  [[-.62, BRASS, .064], [-.02, SILV, .078], [.58, '#c98a3a', .06]].forEach(([r, col, l], i) => { c.save(); c.translate(0, -.046); c.rotate(r + Math.sin(t * 4.1 + i * 2) * .16); c.beginPath(); c.roundRect(-.006, -l, .012, l, .003); c.rect(.005, -l + .006, .012, .01); c.rect(.005, -l + .024, .009, .008); c.lineWidth = .009; c.stroke(); c.fillStyle = col; c.fill(); c.beginPath(); c.arc(0, 0, .0155, 0, TAU); c.stroke(); c.fill(); c.restore(); });
  c.restore(); });
function topiCostume(B) {
  B.band(0, 1, C.k); ribs(B, -3.1, 3.1, .12, .92, .14, .003, 'rgba(20,60,30,.28)');
  B.band(.035, .075, C.kl); B.hline(.035, .008, C.kd); B.hline(.075, .008, C.kd);
  for (const p of [-Math.PI / 2, Math.PI / 2]) slit(B, p, .17, .22, '#3a3330', OUT);
  B.poly([[-.085, .5], [.085, .5], [.085, .93], [-.085, .93]], C.kl, C.kd, .008); for (const v of [.57, .68, .79, .88]) button(B, 0, v, .013, C.w, '#7a6a5a');
  B.band(.925, 1, C.kl); B.hline(.925, .009, C.kd);
  edge(B, -1.05, -.42, p => .33 + .012 * Math.sin(p * 4), .012, C.kd);   // the pocket the cord comes out of
  B.vline(Math.PI, .1, .9, .008, C.kd);
  keys(B, -.68, .29);
}
// the white boat cap: a folded band round the bottom and the crease along the top
const crease = (c, A) => { const { C: at, R, mj, Hd } = A, P = (x, y) => { const q = at(y); return [q[0] + mj[0] * R * x, q[1] + mj[1] * R * x]; }, fx = Hd.fx * .3;
  c.beginPath(); c.moveTo(...P(-.5 + fx, 1.1)); c.quadraticCurveTo(...P(fx, .98), ...P(.5 + fx, 1.1)); c.lineWidth = R * .035; c.strokeStyle = C.wd; c.lineCap = 'round'; c.stroke();
  c.beginPath(); c.moveTo(...P(fx, 1.04)); c.lineTo(...P(fx * 1.6, .76)); c.stroke(); };
const def = {
  name: 'topi', from: 'engineer', base: C.k, hairCol: null, brow: C.h, browMin: 1, mouthY: -.57, legCol: '#3a3330', stride: .7,
  hat: mkHat({ e0: .63, h: .34, r0: .84, r1: .72, dome: .34, col: C.w, colD: '#d6d0c2', colL: '#ffffff', band: '#e9e5da', bandH: .13, tilt: .04, k: .17 }, crease),
  hair: sideHair(C.h, null, { y0: -.28, k: .15, nY: -.58 }), face: tache('full', C.h, C.hl, null, .9),
  G: { ...G_SLIM, TL: .7, th: .29, sh: .29 }, bodyW: 1.26, top: .82, flare: 1.08,
  costume: topiCostume, boot: slipOns('#b5793a', '#4a2a12'),
  EX: { calm: { open: .66, browA: 1, smile: .45, mw: .14 }, smile: { open: .55, browA: 1, smile: 1, mw: .19 } },
};
export const TOPI = inTone(def, TONE.brown, C.kl, .22);
