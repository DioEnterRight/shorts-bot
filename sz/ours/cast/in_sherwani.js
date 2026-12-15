// cast/in_sherwani.js (Cons & Coins): SHERWANI, a bridegroom in a long buttoned coat [pack SHOWMAN / MAYOR: long formal coat, chain, tall hat].
// Ivory brocade sherwani to the knee with gold piping and buttons, stand collar, maroon stole with a gold border over the shoulder, two strings of pearls; maroon wound
// safa with a gold thread, a brooch and a plume (the one strong trait) and its tail down the back; short trimmed beard; gold shoes. Almond skin. No crown, no deity look.
import { OUT, GOLD, GOLDD, TONE, inTone, sideHair, tache, G_MID, button, zari, print, pearls, turban, turbanTail, area, slit, lerp } from './in_kit.js';
const W = { i: '#f3e6c8', id: '#b39a62', m: '#8c1c33', ml: '#b33c55', md: '#4a0a1a', h: '#1f191c', hl: '#5a4d53' };
const ogee = c => { c.beginPath(); c.moveTo(0, .034); c.bezierCurveTo(.03, .012, .026, -.018, 0, -.034); c.bezierCurveTo(-.026, -.018, -.03, .012, 0, .034); c.lineWidth = .005; c.strokeStyle = 'rgba(190,140,40,.75)'; c.stroke();
  c.beginPath(); c.arc(0, 0, .007, 0, 7); c.fillStyle = 'rgba(200,150,50,.85)'; c.fill(); };
function stole(B, a, b, v) {   // one hanging end of the stole: gold end panel, gold edge toward the middle
  area(B, a, b, v, 1.05, W.m); for (const u of [.3, .55, .78]) B.vline(lerp(a, b, u), v + .03, .97, .008, W.md);
  B.panel(a, b, v, v + .085, GOLD); for (const d of [.028, .058]) B.hline(v + d, .006, W.m, a, b); B.hline(v + .085, .007, GOLDD, a, b);
  B.vline(a, v, 1, .02, OUT); B.vline(b, v, 1, .012, OUT); B.vline(a + .05, v, 1, .017, GOLD); B.hline(v, .011, OUT, a, b);
}
function sherwaniCostume(B) {
  B.band(0, 1, W.i); print(B, .17, .86, .095, .36, ogee);                                                                            // brocade
  zari(B, .04, .115, GOLD, GOLDD, W.m, .18);
  slit(B, .03, .11, .34, '#4a1420', OUT);                                                                                             // front slit below the buttons
  B.panel(-.075, .075, .4, .95, GOLD, 4); for (const sg of [-1, 1]) B.vline(sg * .075, .4, .95, .007, GOLDD); for (const v of [.44, .535, .63, .725, .82]) button(B, 0, v, .0175, '#fff3cf', '#8a6418');
  B.band(.9, 1, GOLD); B.hline(.9, .009, GOLDD); B.hline(.95, .006, W.m); B.poly([[-.04, 1], [.04, 1], [0, .9]], W.i, OUT, .005);     // stand collar
  B.poly([[-.82, .72], [-.5, .745], [-.5, .775], [-.82, .75]], GOLD, OUT, .006); B.poly([[-.76, .755], [-.7, .83], [-.64, .77], [-.58, .825], [-.54, .768]], W.m, OUT, .006);   // welt pocket, maroon square
  for (const [k, n] of [[0, 15], [1, 19]]) pearls(B, Array.from({ length: n }, (_, i) => { const q = -1 + 2 * i / (n - 1); return [q * (.42 + k * .1), .79 - k * .085 + q * q * (.15 + k * .085)]; }), .0125);
  stole(B, .5, 1.14, .2); stole(B, 2.0, 2.66, .22);                                                                                  // over the left shoulder, in front and behind
  B.vline(Math.PI, 0, .88, .008, W.id);
}
// short full beard along the jaw, clear of the mouth (face units)
const trim = (c, E) => { const s = (E.smile || 0) * .02; c.beginPath(); c.moveTo(-.99, -.08); c.quadraticCurveTo(-.86, -.2, -.74, -.42); c.quadraticCurveTo(-.5, -.8, 0, -.79 + s); c.quadraticCurveTo(.5, -.8, .74, -.42); c.quadraticCurveTo(.86, -.2, .99, -.08); c.lineTo(1.1, -1.2); c.lineTo(-1.1, -1.2); c.closePath(); c.fillStyle = W.h; c.fill();
  c.strokeStyle = W.hl; c.lineWidth = .03; c.lineCap = 'round'; for (const [x, y] of [[-.6, -.74], [-.35, -.87], [-.1, -.9], [.15, -.89], [.4, -.85], [.63, -.72]]) { c.beginPath(); c.moveTo(x, y + .05); c.lineTo(x * .95, y - .05); c.stroke(); } };
const def = {
  name: 'sherwani', from: 'showman', base: W.i, hairCol: W.h, brow: W.h, browMin: 1, mouthY: -.56, legCol: '#4a1420', stride: .72,
  G: { ...G_MID, TL: .72, th: .3, sh: .3 }, bodyW: 1.22, top: .86, flare: 1.14,
  hat: Object.assign(turban(W.m, W.md, W.ml, { w: 1.2, top: 1.55, wraps: 5, line: GOLD, brooch: GOLD, plume: '#fff8ea', tilt: -.05 }), { e0: .7, h: .36, r0: .78 }),   // a high, narrow rim: from a raised camera the lower edge must not come down over the eyes
  hair: sideHair(W.h, W.hl, { y0: -.35, k: .14 }), face(c, E) { trim(c, E); tache('full', W.h, W.hl, null, .95)(c, E); },
  extra(Hd, s) { turbanTail(Hd, s, W.m, W.md, { len: 1.7, w: .34, line: GOLD }); },
  costume: sherwaniCostume, boot: { col: '#d9a83c', sole: '#6b4415', lace: null },
  EX: { calm: { open: .62, browA: 1, smile: .55, mw: .14 }, smile: { open: .55, browA: 1, smile: 1, mw: .19 } },
};
export const SHERWANI = inTone(def, TONE.almond, GOLD, .25);
