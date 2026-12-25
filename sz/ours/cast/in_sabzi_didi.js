// cast/in_sabzi_didi.js (Cons & Coins): SABZI DIDI, the vegetable seller [pack LADY_FLOWERS: skirt, sturdy].
// A thick ring of twisted red and cream cloth on top of her head, as women wear to carry a load (the one strong trait), a marigold cotton saree with an indigo border tucked up for work at her right hip so the
// indigo petticoat shows under it, an indigo blouse, a small red money pouch at her waist, green glass bangles, a round red bindi, gold earrings, dark hair in a low bun with a red cord, dark slip-on shoes. Deep skin.
import { OUT, GOLD, TONE, inTone, slipOns, blush, lashes, blob, PARTED_MID, ears, area, edge, print, LWH, clamp, lerp } from './in_kit.js';
const C = { s: '#f09a1c', sl: '#ffc65a', sd: '#a95608', i: '#3a3a93', il: '#7f86d6', id: '#1e1d55', w: '#fff1d2', r: '#c5303a', rd: '#741420', b: '#1f9a68', bl: '#8be0b4', h: '#241a1e', hl: '#7a676c' }, PI = Math.PI;
const up = p => lerp(.47, 1.03, clamp((p + 1.35) / 1.95)), HIP = -.72;
const wr = p => Math.atan2(Math.sin(p), Math.cos(p)), hem = p => .075 + .19 * Math.exp(-(((wr(p - HIP)) / .55) ** 2)) + .008 * Math.sin(p * 9);   // the hem goes up to the tuck
const sprig = c => { c.fillStyle = C.w; for (const a of [.5, 1.57, 2.64]) { c.beginPath(); c.ellipse(Math.cos(a) * .017, Math.sin(a) * .017, .016, .0075, a, 0, 7); c.fill(); } c.fillStyle = C.r; c.beginPath(); c.arc(0, -.006, .0085, 0, 7); c.fill(); };
function sabziCostume(B) {
  B.band(0, 1, C.s); print(B, .2, .44, .11, .46, sprig, (p, v) => v < hem(p) + .07 || Math.abs(wr(p - HIP)) < .3);
  area(B, -1.9, .62, p => Math.max(up(p), .47), 1.05, C.i); area(B, 2.5, 4.5, .5, 1.05, C.i); B.hline(.5, .012, OUT, 2.5, 4.5); B.hline(.94, .012, C.w, -1.7, .2);      // blouse
  B.poly([[-.3, 1], [.3, 1], [.2, .95], [0, .925], [-.2, .95]], TONE.deep.skin, OUT, .008);
  // the skirt: petticoat under the raised hem, the border follows the hem up to the hip
  area(B, -PI, PI, .0, hem, C.i, 90); for (let p = -3.1; p < 3.1; p += .24) B.vline(p, .03, hem(p) - .015, .008, C.id); edge(B, -PI, PI, () => .045, .01, C.w, 90);
  area(B, -PI, PI, hem, p => hem(p) + .05, C.i, 90); edge(B, -PI, PI, hem, .013, OUT, 90); edge(B, -PI, PI, p => hem(p) + .026, .011, C.w, 90); edge(B, -PI, PI, p => hem(p) + .052, .009, C.id, 90);
  for (const [p1, v1] of [[-1.25, .17], [-1.02, .22], [-.4, .2], [-.12, .15], [.2, .14]]) B.curve([[HIP + (p1 - HIP) * .12, .43], [lerp(HIP, p1, .55), lerp(.43, v1, .45)], [p1, v1 + .03]], .011, C.sd);      // folds that run to the tuck
  // the drape across the chest over her left shoulder, bound round the waist
  const lo = p => up(p) - .085 * clamp((p + 1.5) / .5); area(B, -1.5, 1.45, lo, up, C.i); edge(B, -1.5, 1.45, p => (lo(p) + up(p)) / 2, .011, C.w); edge(B, -1.5, 1.45, up, .012, OUT); edge(B, -1.5, 1.45, lo, .009, C.id);
  for (const d of [.16, .245, .33]) edge(B, -1.2, 1.4, p => Math.max(.5, up(p) - d), .01, C.sd);
  area(B, 1.25, 3.5, .48, 1.0, C.s); for (const p of [1.6, 1.95, 2.3, 2.65, 3.0]) B.vline(p, .5, .97, .01, C.sd); area(B, 3.24, 3.5, .48, 1.0, C.i); B.vline(3.37, .49, .97, .012, C.w); B.vline(3.5, .48, .985, .012, OUT); B.vline(3.24, .48, .98, .009, OUT); B.vline(1.25, .82, 1, .009, C.sd);   // over the shoulder and down the back
  B.band(.425, .5, C.sl); B.hline(.425, .012, OUT); B.hline(.5, .012, OUT); B.hline(.463, .007, C.sd);                                        // bound at the waist
  B.spot(HIP, .46, c => { c.lineJoin = 'round'; for (const [x, y, a, col] of [[-.05, .035, .7, C.s], [0, .055, 0, C.sl], [.05, .035, -.7, C.s]]) { c.save(); c.translate(x * .5, .01); c.rotate(a); c.beginPath(); c.moveTo(-.012, 0); c.lineTo(-.03, .075); c.quadraticCurveTo(0, .095, .03, .075); c.lineTo(.012, 0); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .01; c.strokeStyle = OUT; c.stroke(); c.restore(); } });   // the tucked end
  // the money pouch
  B.spot(.72, .4, c => { c.lineJoin = 'round'; c.beginPath(); c.moveTo(-.02, .03); c.bezierCurveTo(-.075, -.02, -.065, -.1, 0, -.1); c.bezierCurveTo(.065, -.1, .075, -.02, .02, .03); c.closePath(); c.fillStyle = C.r; c.fill(); c.lineWidth = .013; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.moveTo(-.036, .052); c.lineTo(-.02, .026); c.lineTo(.02, .026); c.lineTo(.036, .052); c.closePath(); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-.024, .026); c.lineTo(.024, .026); c.lineWidth = .011; c.strokeStyle = GOLD; c.stroke(); });
}
// the head ring: a thick roll of twisted cloth lying on the crown, seen from the side as a fat sausage; its hollow shows when the eye is higher
function ring(Hd) {
  const lw = LWH(Hd), k = clamp(Hd.el, .04, .45), y = 1.05, rx = .9, h = .2, d = rx * k, al = Math.atan2(Hd.fx, Hd.fz);
  Hd.frame(c => { c.lineJoin = 'round'; c.lineCap = 'round'; c.save(); c.translate(0, y); c.rotate(-.04);
    const roll = () => { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 2, s = Math.sin(a), q = Math.cos(a), e = Math.sign(q) * Math.abs(q) ** .55; c.lineTo(e * rx, s * (h + d * .8)); } c.closePath(); };
    roll(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = C.w; c.fill(); c.save(); roll(); c.clip();
    const N = 13; for (let i = 0; i < N; i++) { const a = wr(i / N * PI * 2 + al); if (Math.abs(a) > 1.75) continue; const X = q => rx * 1.02 * Math.sin(clamp(q, -1.57, 1.57)), Y = q => -d * .8 * Math.cos(q), w = .115, tw = .2;
      const p = [[a - w - tw, -h], [a - w - tw * .3, -h * .1], [a - w + tw, h], [a + w + tw, h], [a + w + tw * .4, h * .1], [a + w - tw, -h]].map(([q, v]) => [X(q), Y(q) + v * 1.3]);
      c.beginPath(); c.moveTo(...p[0]); c.quadraticCurveTo(...p[1], ...p[2]); c.lineTo(...p[3]); c.quadraticCurveTo(...p[4], ...p[5]); c.closePath(); c.fillStyle = C.r; c.fill(); c.lineWidth = .035; c.strokeStyle = C.rd; c.stroke(); }
    // seen from higher up the same stripes run on over the top into the hollow
    if (k > .1) for (let i = 0; i < N; i++) { const a = i / N * PI * 2 + al + .2, w = .115, q = (b, m) => [rx * m * Math.sin(b), h - d * .8 * m * Math.cos(b)];
      c.beginPath(); c.moveTo(...q(a - w, 1.03)); c.quadraticCurveTo(...q(a - w + .22, .8), ...q(a - w + .55, .5)); c.lineTo(...q(a + w + .55, .5)); c.quadraticCurveTo(...q(a + w + .22, .8), ...q(a + w, 1.03)); c.closePath(); c.fillStyle = C.r; c.fill(); c.lineWidth = .03; c.strokeStyle = C.rd; c.stroke(); }
    const g = c.createLinearGradient(0, -h - d, 0, h + d); g.addColorStop(0, 'rgba(60,20,50,.42)'); g.addColorStop(.45, 'rgba(60,20,50,0)'); c.fillStyle = g; c.fillRect(-2, -1, 4, 2); c.restore();
    if (k > .1) { c.beginPath(); c.ellipse(0, h, rx * .52, d * .8 * .52, 0, 0, 7); c.fillStyle = '#4d1c20'; c.fill(); c.lineWidth = .045; c.strokeStyle = OUT; c.stroke(); }
    c.restore(); });
}
// her bun, low on the back of the head, a red cord round it
function bun(Hd) { const rear = Hd.back > .5, x = -Hd.fx * (rear ? .7 : .98), y = -.16, r = .36; Hd.frame(c => { c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = LWH(Hd) + (rear ? .1 : 0); c.strokeStyle = OUT; c.stroke(); if (rear) { c.save(); c.beginPath(); c.arc(x, y - .035, r + .035, 0, 7); c.lineWidth = .075; c.strokeStyle = C.r; c.stroke(); c.restore(); c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = .05; c.strokeStyle = OUT; c.stroke(); } c.fillStyle = '#3a2a30'; c.fill();
  // the coil: strands that wind in from the edge
  c.strokeStyle = '#a08f95'; for (const [a0, w] of [[.5, .05], [2.6, .036], [4.7, .044]]) { c.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14, a = a0 + u * 2.3, q = r * (.9 - .72 * u); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.lineWidth = w; c.stroke(); } }); }
function backHead(Hd) { Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, 1.3); c.lineTo(1.2, 1.3); c.lineTo(1.2, .05); c.bezierCurveTo(.8, -.1, .56, -.5, 0, -.52); c.bezierCurveTo(-.56, -.5, -.8, -.1, -1.2, .05); c.closePath(); c.fillStyle = C.h; c.fill(); c.lineWidth = .045; c.strokeStyle = OUT; c.lineCap = 'round'; c.stroke();
  for (const [x0, y0, cx, cy] of [[-.86, .3, -.6, .1], [-.6, .66, -.44, .3], [-.24, .84, -.2, .5], [.24, .84, .2, .5], [.6, .66, .44, .3], [.86, .3, .6, .1]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x0 * .28, .02); c.lineWidth = .036; c.strokeStyle = C.hl; c.stroke(); } c.globalAlpha = 1; }); }
const hoop = c => { c.beginPath(); c.arc(0, -.07, .075, 0, 7); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .05; c.strokeStyle = GOLD; c.stroke(); };
const ear = (Hd, sg) => Hd.frame(c => { c.save(); c.translate(sg * 1.0, -.16); c.beginPath(); c.ellipse(sg * .03, 0, .12, .18, 0, 0, 7); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke(); c.fillStyle = TONE.deep.skin; c.fill(); c.translate(sg * .04, -.2); hoop(c); c.restore(); });
const def = {
  name: 'sabzi_didi', from: 'lady_flowers', base: C.s, hairCol: null, brow: C.h, browMin: 1, eyeY: -.12, mouthY: -.56, legCol: '#33233f', stride: .56, amp: .75,
  hairBack(Hd) { if (Hd.back <= .5) bun(Hd); },
  hair(Hd) { if (Hd.back < .6) { Hd.side(-1, -.35, .6, .13, C.h); Hd.side(1, -.35, .6, .13, C.h); } if (Hd.back > .02) backHead(Hd); },
  hairTop(Hd) { if (Hd.back > .5) for (const sg of [-1, 1]) ear(Hd, sg); if (Hd.back < .6) blob(Hd, PARTED_MID, C.h, [[-.2, 1.0, -.75, .55], [.2, 1.0, .75, .55], [-.45, 1.0, -.9, .5]], C.hl); ears(Hd, hoop, -.3); if (Hd.back > .5) bun(Hd); ring(Hd); },
  G: { R: .262, TL: .64, BW: .195, th: .285, sh: .285, ua: .3, fa: .29, shW: .145, shDrop: .16, hipW: .085, foot: .084, handL: .128, handW: .09, cuffL: .05 }, bodyW: 1.32, top: .74, flare: 1.24, arm: [.06, .46, -.79], sp: .98,
  face(c, E) { blush(c, TONE.deep, -.35); lashes(c, E); c.beginPath(); c.arc(0, .34, .055, 0, 7); c.fillStyle = '#c81f3c'; c.fill(); c.lineWidth = .016; c.strokeStyle = OUT; c.stroke(); },
  costume: sabziCostume, boot: slipOns('#5a3550', '#24121f'),
  EX: { calm: { open: .95, browA: 1, browY: .03, browAsym: .4, smile: .7, mw: .15 }, smile: { open: .75, browA: 1, browY: .05, smile: 1, mopen: .3, teeth: 1, mw: .2 }, laugh: { squint: 1, browA: 1, browY: .06, smile: 1, mopen: .85, teeth: 1, tongue: 1, mw: .27 },
    raise: { open: .74, browA: 1, browY: .07, browAsym: 1.9, smile: .1, mw: .11, mouthX: .7 }, sulk: { open: .48, lidTilt: .35, browA: 1, browTilt: .55, browY: -.04, smile: -1, mw: .11, puff: 1, lookX: 1 },
    proud: { open: .32, browA: 1, browY: .1, browTilt: -.15, smile: 1, mw: .18 }, idea: { wide: 1, lookY: .7, browA: 1, browY: .14, browTilt: -.2, smile: 1, mopen: .45, teeth: 1, mw: .19 },
    call: { open: .9, lookX: .5, browA: 1, browY: .1, browTilt: -.25, smile: .3, mopen: .95, teeth: 1, tongue: 1, mw: .18 }, haggle: { open: .5, lookX: -.7, browA: 1, browTilt: .5, browAsym: 1.2, browY: .01, smile: -.35, mw: .13, mouthX: -.7 } },
};
export const SABZI_DIDI = inTone(def, TONE.deep, C.b, .16);
