// cast/in_nightie_aunty.js (Cons & Coins): NIGHTIE AUNTY, the neighbour who knows everything [pack GRANNY: short and round, long garment, hair up]. CASUAL.
// A long printed cotton nightie with a yoke and a frilled hem, a green dupatta thrown over her left shoulder (from behind that is the left of the picture), black hair with a little grey in a loose high bun with a yellow pencil
// stuck through it (the one strong trait), a bunch of house keys tucked at the waist, a small bindi, gold studs, brown slip-on shoes. Deep skin.
import { OUT, GOLD, TONE, inTone, slipOns, blush, lashes, blob, ears, PARTED_MID, area, edge, flowEnd, print, button, keyRing, LWH, lerp } from './in_kit.js';
const C = { n: '#a93e6c', nl: '#c96a92', nd: '#64183c', f: '#ffeeda', fc: '#f2b23c', lf: '#5fae7c', d: '#23806a', dl: '#3da98b', dd: '#0e4438', y: '#e9c25a', h: '#241c20', hl: '#8d828a', p: '#f6bd1d', pd: '#b07c08' }, PI = Math.PI;
const flower = q => { q.fillStyle = C.lf; for (const a of [2.5, -.7]) { q.beginPath(); q.ellipse(Math.cos(a) * .045, Math.sin(a) * .045, .026, .013, a, 0, 7); q.fill(); }
  q.fillStyle = C.f; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 1.57; q.beginPath(); q.ellipse(Math.cos(a) * .022, Math.sin(a) * .022, .019, .0145, a, 0, 7); q.fill(); } q.beginPath(); q.arc(0, 0, .0125, 0, 7); q.fillStyle = C.fc; q.fill(); };
// the dupatta across her chest: thrown, not pinned. It sags from her left shoulder to her right hip, narrow and bunched at the hip, spread wide at the shoulder
const along = p => Math.max(0, Math.min(1, (p + 1.25) / 2.35)), mid = p => .42 + .45 * along(p) ** 1.7, half = p => .055 + .12 * along(p) ** 1.3 + .012 * Math.sin(p * 7), lo = p => mid(p) - half(p), hi = p => mid(p) + half(p) * .9;
function nightieCostume(B) {
  B.band(0, 1, C.n); print(B, .17, .68, .125, .58, flower);                                                                            // large flower print
  B.band(.03, .105, C.nl); B.hline(.105, .011, OUT); for (let p = -3.1; p < 3.1; p += .16) B.vline(p, .035, .095, .007, C.nd); B.hline(.128, .006, C.f);   // frilled hem
  B.band(.72, 1, C.nl); print(B, .76, .96, .09, .36, q => { q.beginPath(); q.arc(0, 0, .009, 0, 7); q.fillStyle = C.f; q.fill(); }); B.hline(.72, .014, OUT); B.hline(.745, .007, C.f);   // yoke
  for (let p = -.9; p <= .9; p += .13) B.vline(p, .655, .715, .007, C.nd);                                                               // gathers under it
  B.vline(0, .75, .96, .008, C.nd); for (const v of [.79, .855, .92]) button(B, .0, v, .012, C.f, C.nd);
  B.poly([[-.24, 1], [.24, 1], [0, .945]], TONE.deep.skin, OUT, .008);
  B.hline(.385, .011, C.nd, -1.25, -.25); B.curve([[-.86, .39], [-.75, .345], [-.66, .39]], .008, C.nd); keyRing(B, -.72, .4, 1.55);       // the keys, tucked into the waist gather
  // the dupatta thrown over her left shoulder
  area(B, -1.25, 1.2, lo, hi, C.d); edge(B, -1.25, 1.2, lo, .013, OUT); edge(B, -1.25, 1.2, hi, .013, OUT);
  edge(B, -1.25, 1.2, p => lo(p) + .032, .016, C.y); for (let p = -1.15; p < 1.15; p += .17) B.spot(p, lo(p) + .032, q => { q.beginPath(); q.arc(0, -.019, .0075, 0, 7); q.fillStyle = C.y; q.fill(); });   // one woven border, a row of dots hanging from it
  for (const [k, a, b, w, col] of [[.42, -.9, 1.1, .009, C.dd], [-.05, -.2, 1.15, .01, C.dd], [.2, -1.0, .5, .007, C.dl], [-.34, .2, 1.1, .007, C.dl]]) edge(B, a, b, p => mid(p) + k * half(p), w, col);   // folds
  // its end behind: from the left shoulder slanting down towards the middle of her back
  { const T0 = 1.55, T1 = 2.5, SH = .9, V1 = 1.02, V0 = .24, on = (p, e) => V1 - (p - e) / SH * (V1 - V0), lo2 = p => p < T0 + SH ? on(p, T0) : V0, hi2 = p => p < T1 ? 1.05 : on(p, T1), end = T1 + SH;
    area(B, T0, end, lo2, hi2, C.d); edge(B, T0, T0 + SH, p => on(p, T0), .012, OUT); edge(B, T1, end, p => on(p, T1), .012, OUT); edge(B, T0 + SH, end, () => V0, .012, OUT);
    for (const e of [T0 + .3, T0 + .65]) edge(B, e, e + SH - .02, p => on(p, e), .007, C.dd); for (const v of [.29, .335]) { const d = (V1 - v) / (V1 - V0) * SH; edge(B, T0 + d, T1 + d, () => v, .014, C.y); } }
}
const stud = c => { c.beginPath(); c.arc(0, 0, .07, 0, 7); c.lineWidth = .06; c.strokeStyle = OUT; c.stroke(); c.fillStyle = GOLD; c.fill(); };
// the back of her head: hair swept up into the bun from a soft hair line, the neck showing under it
function backHead(Hd) {
  Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, 1.3); c.lineTo(1.2, 1.3); c.lineTo(1.2, .2); c.bezierCurveTo(.84, .06, .56, -.4, 0, -.42); c.bezierCurveTo(-.56, -.4, -.84, .06, -1.2, .2); c.closePath(); c.fillStyle = C.h; c.fill(); c.lineCap = 'round'; c.lineWidth = .045; c.strokeStyle = OUT; c.stroke();
    for (const [x0, y0, cx, cy] of [[-.86, .18, -.9, .55], [-.56, -.16, -.62, .3], [-.22, -.3, -.3, .12], [.16, -.3, .22, .1], [.52, -.18, .6, .3], [.85, .14, .9, .52]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x0 * .18, .62); const g = Math.abs(x0) > .5; c.lineWidth = g ? .065 : .032; c.strokeStyle = g ? GREY : C.hl; c.stroke(); }
    c.globalAlpha = 1; });
}
const ear = (c, sg) => { c.beginPath(); c.ellipse(sg * .04, 0, .12, .18, 0, 0, 7); c.fillStyle = TONE.deep.skin; c.fill(); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke(); c.save(); c.translate(sg * .05, -.22); stud(c); c.restore(); };
// the loose bun high on the back of her head, the pencil pushed through it, one hank of hair over the pencil
const GREY = '#b4aeb2';   // the little grey in her black hair
function bun(Hd) {
  const rear = Hd.back > .5, x = rear ? .08 - Hd.fx * .6 : .16 - Hd.fx * .86, y = rear ? .7 : 1.2, lw = LWH(Hd);
  Hd.frame(c => {
    c.lineJoin = 'round'; c.lineCap = 'round';
    const lump = () => { c.beginPath(); c.moveTo(x - .48, y - .1); c.bezierCurveTo(x - .62, y + .26, x - .3, y + .52, x - .02, y + .44); c.bezierCurveTo(x + .3, y + .58, x + .62, y + .24, x + .48, y - .02); c.bezierCurveTo(x + .52, y - .3, x + .16, y - .34, x, y - .3); c.bezierCurveTo(x - .26, y - .38, x - .5, y - .3, x - .48, y - .1); c.closePath(); };
    lump(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = C.h; c.fill();
    c.strokeStyle = GREY; c.lineWidth = .06; c.beginPath(); c.arc(x - .02, y + .06, .3, .5, 2.4); c.stroke(); c.lineWidth = .05; c.beginPath(); c.arc(x + .05, y + .06, .17, 3.5, 5.8); c.stroke();   // the grey in it
    // the pencil lies across the bun: its point to her right, a little back and up, so it turns with her head (from the front the point is on the left, from behind on the right)
    const q0 = -.95 * Hd.fz - .5 * Hd.fx, q = Math.abs(q0) < .3 ? (q0 < 0 ? -.3 : .3) : q0, a = [x + q, y + .56], b = [x - q * .9, y - .12], d = [b[0] - a[0], b[1] - a[1]], n = Math.hypot(...d), u = [d[0] / n, d[1] / n], s = [-u[1], u[0]], Q = (t, e) => [a[0] + u[0] * t + s[0] * e, a[1] + u[1] * t + s[1] * e], W = .095;
    const shape = (pts, col) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.lineWidth = lw * .9; c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill(); };
    shape([Q(0, 0), Q(.3, W), Q(.3, -W)], '#e8bd84'); shape([Q(0, 0), Q(.11, W * .37), Q(.11, -W * .37)], '#2b2630');
    shape([Q(.3, W), Q(n - .3, W), Q(n - .3, -W), Q(.3, -W)], C.p); c.beginPath(); c.moveTo(...Q(.32, 0)); c.lineTo(...Q(n - .32, 0)); c.lineWidth = .025; c.strokeStyle = C.pd; c.stroke();
    shape([Q(n - .3, W), Q(n - .16, W), Q(n - .16, -W), Q(n - .3, -W)], '#cfd4da'); shape([Q(n - .16, W), Q(n, W * .8), Q(n, -W * .8), Q(n - .16, -W)], '#f08a96');
    c.beginPath(); c.moveTo(x - .2, y + .46); c.bezierCurveTo(x + .02, y + .3, x - .02, y - .02, x - .22, y - .3); c.lineWidth = .2; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .14; c.strokeStyle = C.h; c.stroke(); c.lineWidth = .03; c.strokeStyle = C.hl; c.stroke();
  });
}
const def = {
  name: 'nightie_aunty', from: 'granny', casual: 1, base: C.n, hairCol: null, brow: C.h, browMin: 1, mouthY: -.56, legCol: '#3a1f2c',
  hairBack(Hd) { if (Hd.back <= .5) bun(Hd); },
  hair(Hd) { if (Hd.back < .6) { Hd.side(-1, -.35, .6, .15, C.h); Hd.side(1, -.35, .6, .15, C.h); } if (Hd.back > .02) backHead(Hd); },
  hairTop(Hd) {
    if (Hd.back < .6) blob(Hd, PARTED_MID, C.h, [[-.14, 1.08, -.8, .55], [.14, 1.08, .8, .55], [-.3, .96, -.92, .3]], C.hl);
    if (Hd.back < .6) Hd.frame(c => { c.lineCap = 'round'; c.strokeStyle = GREY; for (const sg of [-1, 1]) for (const [d, w] of [[0, .075], [.13, .045]]) { c.beginPath(); c.moveTo(sg * (1.03 - d * .4), .2 + d); c.quadraticCurveTo(sg * (1.0 - d), .62 + d * .6, sg * (.66 - d), .9 + d * .5); c.lineWidth = w; c.stroke(); } });   // grey at the temples
    if (Hd.back > .5) bun(Hd); else for (const sg of [-1, 1]) { if (sg * Hd.fx > .4) continue; Hd.frame(c => { const x = sg * (.95 - .1 * Math.abs(Hd.fx)); c.beginPath(); c.moveTo(x, .28); c.bezierCurveTo(x + sg * .2, -.02, x - sg * .06, -.22, x + sg * .12, -.52); c.lineCap = 'round'; c.lineWidth = .075; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .04; c.strokeStyle = C.h; c.stroke(); }); }   // loose strands at the ears
    ears(Hd, stud, -.4);
    if (Hd.back > .6) for (const sg of [-1, 1]) Hd.frame(c => { c.save(); c.translate(sg * 1.0, -.18); ear(c, sg); c.restore(); });
  },
  extra(Hd, s) { flowEnd(Hd, s, { y0: -1.15, len: 2.0, w: .42, col: C.d, colD: C.dd, border: C.y, fringe: C.y, side: 1, seed: 5 }); },
  G: { R: .265, TL: .7, BW: .2, th: .255, sh: .255, ua: .29, fa: .28, shW: .14, shDrop: .17, hipW: .085, foot: .082, handL: .128, handW: .09, cuffL: .05 }, bodyW: 1.32, top: .74, flare: 1.22, arm: [.06, .5, -.77], sp: .98,
  face(c, E) { blush(c, TONE.deep, -.33); lashes(c, E); c.beginPath(); c.arc(0, .2, .055, 0, 7); c.fillStyle = '#b8183a'; c.fill(); c.lineWidth = .016; c.strokeStyle = OUT; c.stroke(); },
  costume: nightieCostume, boot: slipOns('#8a5230', '#33190d'),
  EX: { calm: { open: .66, browA: 1, browY: .02, browAsym: .75, smile: .65, mouthX: .65, mw: .15 }, smile: { open: .55, browA: 1, browAsym: .4, smile: 1, mouthX: .2, mw: .2 } },
};
export const NIGHTIE_AUNTY = inTone(def, TONE.deep, C.nl, .5);
