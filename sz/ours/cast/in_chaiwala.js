// cast/in_chaiwala.js (Cons & Coins): CHAIWALA, a tea seller [pack COOK_CAMP / OLD: barrel body, apron, moustache].
// Faded blue shirt with the sleeves rolled, a cream apron with tea stains and a glass-cloth in the pocket, a blue check lungi, a red and white check gamcha round the neck
// with both ends down the chest (the one strong trait); short dark hair grey at the temples, thick moustache, worn brown slip-on shoes. Deep skin. Held props of his own: cast/in_props.js kettle, chai_rack.
import { OUT, TONE, inTone, slipOns, blob, tache, stubble, G_BARREL, egg, button, ribs, checks, clamp, lerp, area } from './in_kit.js';
const C = { s: '#5f93b8', sl: '#8fb9d6', sd: '#2f5670', a: '#efe3c6', ad: '#a48f62', l: '#2f5d9c', ll: '#e9eef2', ld: '#17305a', h: '#2b2629', hl: '#8b8488', st: '#f7eedd', ch: '#c2352f' };
function chaiCostume(B) {
  B.band(0, 1, C.s); for (let p = -3.1; p < 3.1; p += .2) B.vline(p, .36, .95, .006, 'rgba(235,245,252,.5)');                         // striped cotton shirt
  B.band(0, .37, C.l); for (let p = -3.14; p < 3.1; p += .21) { B.vline(p, .02, .36, .016, C.ld); B.vline(p + .1, .02, .36, .007, C.ll); } for (const v of [.06, .13, .2, .27, .34]) { B.hline(v, .012, C.ld); B.hline(v + .035, .006, C.ll); } B.hline(.37, .012, C.ld);   // check lungi
  B.vline(.02, .4, .93, .009, C.sd); for (const v of [.62, .74, .86]) button(B, 0, v, .013, '#f4f1ea', '#5d7180');
  for (const sg of [-1, 1]) B.poly([[sg * .03, .86], [sg * .38, .92], [sg * .26, 1], [sg * .02, 1]], C.sl, OUT, .007);                  // open collar
  B.poly([[-.1, .99], [.1, .99], [0, .84]], TONE.deep.skin, OUT, .006);
  area(B, -1.3, 1.3, .1, p => .56 - .03 * Math.abs(p), C.a); for (const sg of [-1, 1]) B.vline(sg * 1.3, .1, .52, .009, OUT); B.hline(.1, .009, OUT, -1.3, 1.3);   // waist apron
  B.band(.53, .575, C.a); B.hline(.53, .008, C.ad); B.hline(.575, .009, OUT);                                                        // its band, tied behind
  B.spot(Math.PI, .55, c => { for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .045, 0, .05, .026, sg * .35, 0, 7); c.fillStyle = C.a; c.fill(); c.lineWidth = .008; c.strokeStyle = OUT; c.stroke(); } c.beginPath(); c.moveTo(-.01, 0); c.lineTo(-.035, -.11); c.moveTo(.01, 0); c.lineTo(.045, -.1); c.lineWidth = .022; c.strokeStyle = C.a; c.stroke(); });
  B.poly([[-.36, .2], [.36, .2], [.36, .4], [-.36, .4]], '#f6edd6', C.ad, .009); B.vline(0, .2, .4, .006, C.ad); B.poly([[.04, .42], [.32, .42], [.35, .31], [.2, .25], [.07, .32]], '#fbf8f0', OUT, .008); for (const p of [.13, .22]) B.vline(p, .3, .41, .007, '#2f6fb0'); B.hline(.36, .007, '#2f6fb0', .06, .33);                        // pocket
  for (const [p, v, r] of [[-.68, .26, .034], [.62, .16, .026], [-.5, .15, .018], [.7, .42, .02]]) B.spot(p, v, c => { c.beginPath(); c.ellipse(0, 0, r, r * .7, .4, 0, 7); c.fillStyle = 'rgba(150,92,40,.42)'; c.fill(); });   // tea stains
  // the gamcha: a roll round the neck, seen from every side, and two flat ends on the chest
  for (const sg of [-1, 1]) { const a = Math.min(sg * .24, sg * .68), b = Math.max(sg * .24, sg * .68), v = sg > 0 ? .46 : .52;
    area(B, a, b, v, 1, C.st); checks(B, a, b, v, .97, 4, 8, C.ch, .008); B.hline(v + .03, .016, C.ch, a, b); B.hline(v, .01, OUT, a, b); B.vline(a, v, .99, .01, OUT); B.vline(b, v, .99, .01, OUT); for (let i = 0; i <= 5; i++) B.vline(lerp(a, b, i / 5), v - .028, v, .008, OUT); }
  B.band(.79, 1, C.st); checks(B, -Math.PI, Math.PI, .79, 1, 30, 4, C.ch, .008); B.hline(.79, .012, OUT);
}
// the back of the head: short hair combed down from the crown to a tapered neckline, a clipped band under it, his own neck below
const crop = (Hd, col, hl, y, side) => { const g = Hd.back; if (g < .02) return; Hd.frame(c => { const x0 = -Hd.fx * .35, line = d => { c.beginPath(); c.moveTo(-1.2, 1.3); c.lineTo(-1.2, y + .34 - d); c.quadraticCurveTo(-.78, y + .3 - d, -.62, y + .02 - d); c.quadraticCurveTo(0, y - .1 - d, .62, y + .02 - d); c.quadraticCurveTo(.78, y + .3 - d, 1.2, y + .34 - d); c.lineTo(1.2, 1.3); c.closePath(); };
  c.globalAlpha = g; c.lineCap = 'round'; line(.17); c.fillStyle = 'rgba(30,24,26,.42)'; c.fill(); line(0); c.fillStyle = col; c.fill(); c.save(); line(0); c.clip(); c.strokeStyle = hl; c.lineWidth = .035;
  for (const [a, l] of [[-.78, .3], [-.5, .42], [-.2, .34], [.12, .42], [.42, .34], [.72, .3]]) { c.beginPath(); c.moveTo(x0 + a * .8, y + .2 + l); c.quadraticCurveTo(x0 * .6 + a, y + .3, x0 * .5 + a * .92, y + .1); c.stroke(); }
  if (side) { c.strokeStyle = side; c.lineWidth = .05; for (const a of [-.98, -.88, -.76, .76, .88, .98]) { c.beginPath(); c.moveTo(a, y + .72); c.quadraticCurveTo(a * 1.02, y + .5, a * .94, y + .26); c.stroke(); } } c.restore();
  c.strokeStyle = 'rgba(60,28,20,.5)'; c.lineWidth = .035; c.beginPath(); c.moveTo(-.26, y - .34); c.quadraticCurveTo(0, y - .4, .26, y - .34); c.stroke(); c.globalAlpha = 1; }); };
// short hair that stays close at the ears, thin at the corners of the brow; the temples go grey in strands, not in a patch
const SHORT = c => { c.beginPath(); c.moveTo(-1.0, .02); c.bezierCurveTo(-1.12, .6, -.62, 1.12, 0, 1.12); c.bezierCurveTo(.62, 1.12, 1.12, .6, 1.0, .02); c.quadraticCurveTo(.93, .3, .78, .5); c.quadraticCurveTo(.56, .74, .4, .62); c.lineTo(.18, .57); c.lineTo(-.08, .66); c.lineTo(-.36, .6); c.quadraticCurveTo(-.56, .74, -.78, .5); c.quadraticCurveTo(-.93, .3, -1.0, .02); c.closePath(); };
function grey(Hd) { if (Hd.back > .6) return; Hd.frame(c => { c.lineCap = 'round'; c.strokeStyle = '#b9b2b4'; for (const sg of [-1, 1]) { const k = clamp(.5 - sg * Hd.fx * .7), n = 2 + Math.round(k * 3); if (sg * Hd.fx > .5) continue; for (let i = 0; i < n; i++) { const x = sg * (.95 - i * .085 - .02 * k), y = .42 + i * .035; c.lineWidth = .036; c.beginPath(); c.moveTo(x * .97, y); c.quadraticCurveTo(x * 1.02, y - .2, x * .985, y - .42 + i * .07); c.stroke(); } } }); }
function chaiHair(Hd) { if (Hd.back < .98) for (const sg of [-1, 1]) Hd.side(sg, -.24, .55, .17, C.h); crop(Hd, C.h, C.hl, -.28, '#a39da0'); grey(Hd); }
function chaiTop(Hd) { blob(Hd, SHORT, C.h, [[-.7, .62, -.5, .95], [.5, .95, .75, .6], [-.3, 1.0, .3, 1.02]], C.hl); if (Hd.back > .5) Hd.frame(c => { c.globalAlpha = clamp((Hd.back - .5) * 2); c.beginPath(); c.arc(0, 0, .985, .1, Math.PI - .1); c.closePath(); c.fillStyle = C.h; c.fill(); const x = -Hd.fx * .35; c.strokeStyle = C.hl; c.lineWidth = .04; c.lineCap = 'round'; c.beginPath(); c.arc(x, .55, .1, .4, 4.6); c.stroke(); for (const a of [-.9, -.3, .4, 1.1, 2.2, 3.6]) { c.beginPath(); c.moveTo(x + Math.cos(a) * .2, .55 + Math.sin(a) * .2); c.quadraticCurveTo(x + Math.cos(a - .25) * .34, .55 + Math.sin(a - .25) * .34, x + Math.cos(a - .6) * .46, .55 + Math.sin(a - .6) * .42); c.stroke(); } c.globalAlpha = 1; }); }
const def = {
  name: 'chaiwala', from: 'cook_camp', base: C.s, hairCol: null, hair: chaiHair, hairTop: chaiTop, brow: C.h, browMin: 1, mouthY: -.58,
  G: { ...G_BARREL }, bodyW: 1.5, top: .68, flare: 1.0, wp: egg(.4, .7), arm: [.06, .5, -.75], sp: 1.05,
  face(c, E) { stubble(c); tache('walrus', C.h, C.hl)(c, E); },
  costume: chaiCostume, boot: slipOns('#7a4a2c', '#2e1a10'),
  EX: { calm: { open: .7, browA: 1, smile: .5, mw: .14 }, smile: { open: .55, browA: 1, smile: 1, mw: .18 }, laugh: { squint: 1, browA: 1, smile: 1, mopen: .9, teeth: 1, mw: .24 } },
};
export const CHAIWALA = inTone(def, TONE.deep, C.sl, .3);
