// cast/in_topi.js (Cons & Coins): TOPI, an older man in a kurta and a white cotton cap [pack ENGINEER: slim body].
// White cotton topi (the one strong trait), sage green cotton kurta with a buttoned placket and side slits, short grey hair, grey moustache, dark trousers, tan slip-on
// shoes. Brown skin. No lettering, no badge.
import { OUT, TAU, TONE, LWH, inTone, slipOns, tache, mkHat, G_SLIM, button, ribs, slit, edge } from './in_kit.js';
const C = { k: '#5f8f68', kl: '#86b28c', kd: '#2f5238', w: '#fbf9f2', wd: '#c9c4b6', h: '#4a4448', hl: '#8d868a' };
// The head under the cap (and without it): short grey hair, thin on the crown, a receding front; from behind a tapered nape, both ears, the strands running down
// from the crown, and the cap's shade on the hair. Head units: radius 1, y to the crown.
const ear = (c, x, sg, w, lw, skin) => { c.beginPath(); c.ellipse(x, -.17, w, .25, sg * -.1, 0, TAU); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = skin; c.fill();
  c.beginPath(); c.moveTo(x - sg * w * .35, -.02); c.quadraticCurveTo(x + sg * w * .5, -.12, x - sg * w * .1, -.31); c.lineWidth = lw * .55; c.strokeStyle = 'rgba(70,30,20,.6)'; c.stroke(); };
function headHair(Hd) {
  const fx = Hd.fx, b = Hd.back, lw = LWH(Hd), bare = !Hd.def.hat, skin = Hd.def.skin;
  if (b < .98) Hd.frame(c => { if (!bare) { c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.clip(); } c.globalAlpha = 1 - b; const x = fx * .3, yr = .34 + .22 * Math.max(0, fx) - .5 * Math.max(0, -fx), yl = .34 + .22 * Math.max(0, -fx) - .5 * Math.max(0, fx);
    c.beginPath(); c.moveTo(-.95, yl); c.bezierCurveTo(-1.12, .8, -.62, 1.06, 0, 1.04); c.bezierCurveTo(.62, 1.06, 1.12, .8, .95, yr);
    c.bezierCurveTo(.86, .66, x + .66, .64, x + .5, .84); c.quadraticCurveTo(x + .26, .7, x, .74); c.quadraticCurveTo(x - .26, .7, x - .5, .84); c.bezierCurveTo(x - .66, .64, -.86, .66, -.95, yl); c.closePath();
    c.lineJoin = 'round'; c.lineWidth = lw * .8; c.strokeStyle = OUT; c.stroke(); c.fillStyle = C.h; c.fill();
    c.strokeStyle = C.hl; c.lineWidth = .035; c.lineCap = 'round'; for (const [a, d] of [[-.5, -.1], [-.2, -.04], [.12, .05], [.44, .1]]) { c.beginPath(); c.moveTo(x * .4 + a, .97 - a * a * .12); c.quadraticCurveTo(x * .4 + a + d, .92, x * .4 + a + d * 2.2, .82); c.stroke(); }
    c.globalAlpha = 1; });
  if (b < .02) return;
  Hd.frame(c => { c.save(); c.globalAlpha = b; const x = -fx * .22;
    c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.clip();
    // the hair: down behind the ears, then in to a soft point either side of the nape
    c.beginPath(); c.moveTo(-1.3, 1.3); c.lineTo(1.3, 1.3); c.lineTo(1.3, .02); c.bezierCurveTo(.86, -.02, x + .72, -.24, x + .56, -.42); c.quadraticCurveTo(x + .44, -.4, x + .36, -.56); c.quadraticCurveTo(x + .2, -.46, x, -.5); c.quadraticCurveTo(x - .2, -.46, x - .36, -.56); c.quadraticCurveTo(x - .44, -.4, x - .56, -.42); c.bezierCurveTo(x - .72, -.24, -.86, -.02, -1.3, .02); c.closePath();
    c.fillStyle = C.h; c.fill(); c.lineWidth = lw * .4; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
    // thin on the crown: the skin shows through in a small oval, a few long hairs across it
    if (bare) { const g = c.createRadialGradient(x * .6, .56, .08, x * .6, .56, .42); g.addColorStop(0, 'rgba(201,144,100,.9)'); g.addColorStop(.55, 'rgba(201,144,100,.55)'); g.addColorStop(1, 'rgba(201,144,100,0)'); c.beginPath(); c.arc(x * .6, .56, .42, 0, TAU); c.fillStyle = g; c.fill(); }
    c.strokeStyle = C.hl; c.lineWidth = .045; c.lineCap = 'round';
    for (const [a, e] of [[-.62, -.5], [-.38, -.3], [-.13, -.1], [.13, .1], [.38, .3], [.62, .5]]) { c.beginPath(); c.moveTo(x + a * .5, .5 + .18 * (1 - a * a)); c.quadraticCurveTo(x + e * 1.25, .12, x + e * .8, -.34 - .1 * (1 - Math.abs(a))); c.stroke(); }
    c.lineWidth = .028; for (const a of [-.26, 0, .26]) { c.beginPath(); c.moveTo(x + a, -.34); c.lineTo(x + a * 1.08, -.47); c.stroke(); }
    if (!bare) { c.beginPath(); c.moveTo(-1.2, .48); c.quadraticCurveTo(0, .24, 1.2, .48); c.lineTo(1.2, 1.3); c.lineTo(-1.2, 1.3); c.closePath(); c.fillStyle = 'rgba(14,10,22,.34)'; c.fill(); }   // the cap's shade
    c.restore();
    c.save(); c.globalAlpha = b; for (const sg of [-1, 1]) if (sg * fx > -.25) { const k = Math.max(0, sg * fx); ear(c, sg * -Hd.fz * .99, sg, .13 + .03 * k, lw * .8, skin); } c.restore(); });
}
function topiCostume(B) {
  B.band(0, 1, C.k); ribs(B, -3.1, 3.1, .12, .92, .14, .003, 'rgba(20,60,30,.28)');
  B.band(.035, .075, C.kl); B.hline(.035, .008, C.kd); B.hline(.075, .008, C.kd);
  for (const p of [-Math.PI / 2, Math.PI / 2]) slit(B, p, .17, .22, '#3a3330', OUT);
  B.poly([[-.085, .5], [.085, .5], [.085, .93], [-.085, .93]], C.kl, C.kd, .008); for (const v of [.57, .68, .79, .88]) button(B, 0, v, .013, C.w, '#7a6a5a');
  B.band(.925, 1, C.kl); B.hline(.925, .009, C.kd);
  edge(B, -1.05, -.42, p => .33 + .012 * Math.sin(p * 4), .012, C.kd);   // the pocket the cord comes out of
  B.vline(Math.PI, .1, .9, .008, C.kd);
}
// the white boat cap: a folded band round the bottom and the crease along the top
const crease = (c, A) => { const { C: at, R, mj, Hd } = A, P = (x, y) => { const q = at(y); return [q[0] + mj[0] * R * x, q[1] + mj[1] * R * x]; }, fx = Hd.fx * .3;
  c.beginPath(); c.moveTo(...P(-.5 + fx, 1.1)); c.quadraticCurveTo(...P(fx, .98), ...P(.5 + fx, 1.1)); c.lineWidth = R * .035; c.strokeStyle = C.wd; c.lineCap = 'round'; c.stroke();
  c.beginPath(); c.moveTo(...P(fx, 1.04)); c.lineTo(...P(fx * 1.6, .76)); c.stroke(); };
const def = {
  name: 'topi', from: 'engineer', base: C.k, hairCol: null, brow: C.h, browMin: 1, mouthY: -.57, legCol: '#3a3330', stride: .7,
  hat: mkHat({ e0: .63, h: .34, r0: .84, r1: .72, dome: .34, col: C.w, colD: '#d6d0c2', colL: '#ffffff', band: '#e9e5da', bandH: .13, tilt: .04, k: .17 }, crease),
  hair(Hd) { Hd.side(-1, -.28, .6, .15, C.h); Hd.side(1, -.28, .6, .15, C.h); }, hairTop: headHair, face: tache('full', C.h, C.hl, null, .9),
  G: { ...G_SLIM, TL: .7, th: .29, sh: .29 }, bodyW: 1.26, top: .82, flare: 1.08,
  costume: topiCostume, boot: slipOns('#b5793a', '#4a2a12'),
  EX: { calm: { open: .66, browA: 1, smile: .45, mw: .14 }, smile: { open: .55, browA: 1, smile: 1, mw: .19 } },
};
export const TOPI = inTone(def, TONE.brown, C.kl, .22);
// the same man with the cap off (it is a thing of its own in his hand: props/topi_cap.js)
export const TOPI_BARE = { ...TOPI, hat: null };
