// cast/in_chaiwala.js (Cons & Coins): CHAIWALA, a tea seller [pack COOK_CAMP / OLD: barrel body, apron, moustache].
// Faded blue shirt with the sleeves rolled, a cream apron with tea stains and a glass-cloth in the pocket, a blue check lungi, a red and white check gamcha round the neck
// with both ends down the chest (the one strong trait); short dark hair grey at the temples, thick moustache, worn brown slip-on shoes. Deep skin. Held props of his own: cast/in_props.js kettle, chai_rack.
import { OUT, TONE, inTone, slipOns, hairDo, tache, stubble, G_BARREL, egg, button, ribs, checks, lerp, area } from './in_kit.js';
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
  for (const sg of [-1, 1]) { const a = Math.min(sg * .34, sg * .78), b = Math.max(sg * .34, sg * .78), v = sg > 0 ? .46 : .52;
    area(B, a, b, v, 1, C.st); checks(B, a, b, v, .97, 4, 8, C.ch, .008); B.hline(v + .03, .016, C.ch, a, b); B.hline(v, .01, OUT, a, b); B.vline(a, v, .99, .01, OUT); B.vline(b, v, .99, .01, OUT); for (let i = 0; i <= 5; i++) B.vline(lerp(a, b, i / 5), v - .028, v, .008, OUT); }
  B.band(.79, 1, C.st); checks(B, -Math.PI, Math.PI, .79, 1, 30, 4, C.ch, .008); B.hline(.79, .012, OUT);
}
const def = {
  name: 'chaiwala', from: 'cook_camp', base: C.s, ...hairDo('short', C.h, C.hl, { hl: [[-.7, .62, -.5, .95], [.5, .95, .75, .6], [-.3, 1.0, .3, 1.02]] }), temple: '#a39da0', brow: C.h, browMin: 1, mouthY: -.58,
  G: { ...G_BARREL }, bodyW: 1.5, top: .68, flare: 1.0, wp: egg(.4, .7), arm: [.06, .5, -.75], sp: 1.05,
  face(c, E) { stubble(c); tache('walrus', C.h, C.hl)(c, E); },
  costume: chaiCostume, boot: slipOns('#7a4a2c', '#2e1a10'),
  EX: { calm: { open: .7, browA: 1, smile: .5, mw: .14 }, smile: { open: .55, browA: 1, smile: 1, mw: .18 }, laugh: { squint: 1, browA: 1, smile: 1, mopen: .9, teeth: 1, mw: .24 } },
};
export const CHAIWALA = inTone(def, TONE.deep, C.sl, .3);
