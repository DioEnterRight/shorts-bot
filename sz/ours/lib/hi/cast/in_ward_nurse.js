// cast/in_ward_nurse.js (Cons & Coins): WARD NURSE, the ward sister [pack NURSE: skirt, bun]; the woman of cast/in_saree.js on duty.
// A white uniform dress with a broad blue collar, a blue belt and a blue hem, a small watch pinned at her left chest, a white folded cap with one blue stripe on her hair (the one strong trait), dark hair
// in a low bun without flowers, small gold studs, a round red bindi, tan slip-on shoes. Wheat skin. No lettering, no cross.
import { OUT, GOLD, SILV, blob, PARTED_MID, ears, lowBun, nape, button, patchPocket, LWH } from './in_kit.js';
import { SAREE } from './in_saree.js';
import { GAME } from './ward_kit.js';
const C = { w: '#f8f7f3', wd: '#b7bccc', b: '#2f66b8', bl: '#8fb2e6', bd: '#173a73', h: '#241b1f', hl: '#6d5a60' }, PI = Math.PI;
function dress(B) {
  B.band(0, 1, C.w); for (const p of [-2.4, -1.5, -.75, .75, 1.5, 2.4]) B.vline(p, .09, .4, .007, C.wd);
  B.band(.03, .09, C.b); for (const v of [.03, .09]) B.hline(v, .009, OUT); B.band(.44, .5, C.b); for (const v of [.44, .5]) B.hline(v, .01, OUT); B.spot(0, .47, c => { c.beginPath(); c.roundRect(-.032, -.026, .064, .052, .01); c.fillStyle = SILV; c.fill(); c.lineWidth = .01; c.strokeStyle = OUT; c.stroke(); });
  B.vline(0, .5, .84, .009, C.wd); for (const v of [.57, .66, .75]) button(B, 0, v, .013, C.bl, C.bd); for (const sg of [-1, 1]) patchPocket(B, sg * .7, .36, .26, .13, C.w, C.wd); B.vline(PI, .5, .86, .008, C.wd);
  B.band(.9, 1, C.b); B.hline(.9, .01, OUT); B.poly([[-.2, 1], [.2, 1], [0, .85]], SAREE.skin, OUT, .009); for (const sg of [-1, 1]) B.poly([[0, .84], [sg * .2, 1], [sg * .8, 1], [sg * .66, .83], [sg * .2, .77]], C.b, OUT, .01);
  B.spot(.72, .7, c => { c.beginPath(); c.moveTo(0, .045); c.lineTo(0, .02); c.lineWidth = .014; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.arc(0, 0, .024, 0, 7); c.fillStyle = '#fffdf2'; c.fill(); c.lineWidth = .009; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.moveTo(0, .013); c.lineTo(0, 0); c.lineTo(.01, 0); c.lineWidth = .005; c.stroke(); });
}
const stud = c => { c.beginPath(); c.arc(0, 0, .065, 0, 7); c.lineWidth = .055; c.strokeStyle = OUT; c.stroke(); c.fillStyle = GOLD; c.fill(); };
const cap = Hd => Hd.frame(c => { const x = Hd.fx * .22, w = .5 - .08 * Math.abs(Hd.fx); c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - w, .9); c.lineTo(x - w * 1.22, 1.3); c.quadraticCurveTo(x, 1.42, x + w * 1.22, 1.3); c.lineTo(x + w, .9); c.quadraticCurveTo(x, 1.02, x - w, .9); c.closePath();
  c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = C.w; c.fill(); c.beginPath(); c.moveTo(x - w * 1.1, 1.13); c.quadraticCurveTo(x, 1.25, x + w * 1.1, 1.13); c.lineWidth = .06; c.strokeStyle = C.b; c.stroke(); });
export const WARD_NURSE = { ...SAREE, name: 'ward_nurse', base: C.w, extra: undefined, glove: { ...SAREE.glove, cuff: C.bl },
  hairBack(Hd) { if (Hd.back <= .5) lowBun(Hd, C.h, C.hl); },
  hairTop(Hd) { blob(Hd, PARTED_MID, C.h, [[-.2, 1.0, -.75, .55], [.2, 1.0, .75, .55]], C.hl); ears(Hd, stud);
    if (Hd.back > .5) { Hd.frame(c => { c.save(); c.globalAlpha = Math.min(1, (Hd.back - .5) * 2); c.beginPath(); c.arc(0, 0, .97, 0, 7); c.fillStyle = C.h; c.fill(); c.strokeStyle = C.hl; c.lineWidth = .036; c.lineCap = 'round'; const x = -Hd.fx * .98; for (const a of [-.7, -.4, .4, .7]) { c.beginPath(); c.moveTo(a * .9, .72 - Math.abs(a) * .3); c.quadraticCurveTo(a * 1.1, .2, x + a * .5, -.02); c.stroke(); } c.restore(); }); lowBun(Hd, C.h, C.hl); }
    cap(Hd); },
  costume: dress, boot: { col: '#c9965a', sole: '#5a3414', lace: null }, EX: { ...SAREE.EX, ...GAME } };
