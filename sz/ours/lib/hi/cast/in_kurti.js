// cast/in_kurti.js (Cons & Coins): KURTI, a young woman in a kurti and jeans [pack SHOPPER / REPORTER: long hair, bell top]. CASUAL.
// Turquoise printed kurti with a yoke, dark jeans, a yellow cotton dupatta round the neck with loose ends that flow behind (the one strong trait), a brown sling bag, long
// open hair, small studs, tan slip-on shoes. Brown skin.
import { OUT, GOLD, BRASS, BRASSD, TONE, inTone, slipOns, blush, lashes, blob, nape, PARTED_LONG, ears, G_SLIM, area, edge, print, buti, strap, button, slit, lerp, clamp } from './in_kit.js';
const K = { t: '#1f9c98', tl: '#63cfc6', td: '#0b5050', y: '#f4c63d', yd: '#a87612', b: '#9a5a30', bl: '#c08350', bd: '#4c2812', w: '#fdf8ea', r: '#d2452f', yl: '#ffe58a', yf: '#d9a328', h: '#231a1c', hl: '#6b5049' };
const STRIDE = .7;
const drape = p => .7 + .16 * (1 - Math.cos(clamp(p / 1.6, -1, 1) * Math.PI)) / 2;   // lower edge of the dupatta loop across the chest
function kurtiCostume(B) {
  B.band(0, 1, K.t); print(B, .14, .6, .085, .36, buti(K.w, .0125));                                                                  // printed cotton
  B.band(.035, .095, K.w); B.hline(.035, .008, K.td); B.hline(.095, .008, K.td);                                                      // block-print hem
  for (let p = -3.1; p < 3.1; p += .18) B.spot(p, .065, c => { c.beginPath(); c.moveTo(0, .018); c.lineTo(.015, 0); c.lineTo(0, -.018); c.lineTo(-.015, 0); c.closePath(); c.fillStyle = K.r; c.fill(); });
  for (const p of [-Math.PI / 2, Math.PI / 2]) slit(B, p, .17, .3, '#22304e', OUT);                                                     // side slits over the jeans
  B.poly([[-.3, .56], [.3, .56], [.34, .98], [-.34, .98]], K.w, K.td, .009); for (const x of [-.2, -.1, .1, .2]) B.vline(x, .58, .95, .006, K.r); for (const v of [.61, .68]) button(B, 0, v, .0125, BRASS, BRASSD);   // embroidered yoke
  strap(B, K.b, -1, .055, .33, OUT);                                                                                                  // sling bag: the strap from her right shoulder to the bag at her left hip
  area(B, .42, 1.22, .13, .37, K.b); B.panel(.42, 1.22, .26, .37, K.bl); for (const v of [.13, .37]) B.hline(v, .012, OUT, .42, 1.22); for (const p of [.42, 1.22]) B.vline(p, .13, .37, .012, OUT); B.hline(.26, .009, K.bd, .42, 1.22); button(B, .82, .265, .0165, BRASS, BRASSD);
  area(B, -2.0, 2.0, drape, 1.05, K.y); edge(B, -2.0, 2.0, drape, .013, OUT); for (const d of [.05, .1, .16]) edge(B, -1.8, 1.8, p => drape(p) + d, .009, K.yd);   // dupatta in a soft loop across the chest
  area(B, 2.0, 4.283, .86, 1.05, K.y); edge(B, 2.0, 4.283, () => .86, .012, OUT);
  BODY = { B, M: B.c.getTransform() };   // for the two loose ends (dupatta below)
}
const stud = c => { c.beginPath(); c.arc(0, 0, .075, 0, 7); c.lineWidth = .06; c.strokeStyle = OUT; c.stroke(); c.fillStyle = GOLD; c.fill(); };
// The two loose ends of the dupatta, thrown back over the shoulders. They are cut from the pose alone (feet, sway of the hips, wind), never from the frame before, so a film may start at any frame.
// Each end is a chain of short pieces that keeps its length: it hangs down the back, streams out behind her when she walks, a wave runs from the neck to the fringe with every step, it falls back when she stops.
let BODY = null;   // the body's painter and its place on the canvas, set by the costume in the same draw call
const N = 16, LEN = .56;
function gait(S) {   // w: how much she walks (0 stands, 1 walks), ph: where she is in the step
  const f = S.feet || {}, xz = p => p.isVector3 ? [p.x, p.z] : [p[0], p[2]]; let d = 0;
  if (f.L && f.R && f.L.p && f.R.p) { const a = xz(f.L.p), b = xz(f.R.p), y = S.yaw || 0; d = (a[0] - b[0]) * Math.cos(y) + (a[1] - b[1]) * Math.sin(y); }
  const cx = d / (.5 * STRIDE), sy = (S.roll || 0) / .035, step = clamp((Math.hypot(cx, sy) - .52) / .3), stepping = f.L && f.L.yaw != null, w = stepping ? (step + clamp(((S.lean || 0) - .02) / .03)) / 2 : step;   // the walk's own lean fades slower than its steps: the cloth settles
  return { w: w * w * (3 - 2 * w), ph: Math.atan2(sy, cx) };
}
function chain(S, t, sg) {   // the middle line of one end, in metres from its root: [back, down, to her left]
  const { w: g, ph } = gait(S), wind = clamp(S.wind || 0), w = Math.max(g, wind), lift = w - .13 * Math.sin(2 * Math.PI * w), own = sg > 0 ? 0 : 2.1, q = [[0, 0, 0]], h = LEN * (sg > 0 ? 1 : .8) / N;
  for (let i = 1; i <= N; i++) { const u = i / N, [b, d, l] = q[i - 1];
    const th = .03 + lift * ((sg > 0 ? 1.12 : .82) + .2 * u) + g * (.1 + .5 * u) * Math.sin(2 * ph + own - 3.4 * u) + wind * (1 - g) * (.08 + .4 * u) * Math.sin(t * 7 + own - 4.2 * u) + (1 - w) * .07 * u * Math.sin(t * 2.1 + own);
    const side = (1 - w) * u * (.04 * sg + .06 * Math.sin(t * 1.7 + own)) + w * u * (.5 * sg + .3 * Math.sin(ph + own - 2 * u)), c = Math.cos(side);
    q.push([b + h * Math.sin(th) * c, d + h * Math.cos(th) * c, l + h * Math.sin(side)]); }
  return q;
}
function ribbon(B, S, t, sg) {   // the same end on the picture: its two edges in the body's frame
  const W = B.W, v0 = .87, [rx, ry] = B.pt(Math.PI - sg * .4, v0), bk = [B.X(Math.PI), B.Yb(Math.PI)], lf = [B.X(Math.PI / 2), B.Yb(Math.PI / 2)], s0 = W * B.wp(v0) * Math.cos(.4), e = [[], []];
  const mid = chain(S, t, sg).map(([b, d, l], i) => { const u = i / N, v = clamp(v0 - d / B.L, .16, 1), lie = (W * B.wp(v) + .045 * Math.abs(bk[0]) - s0) * Math.min(1, u * 3), k = Math.max(b, lie);   // it lies on the back, never inside it
    return [rx + bk[0] * k + lf[0] * l, ry - d + (bk[1] * k + lf[1] * l) * .9]; });
  mid.forEach((m, i) => { const a = mid[Math.max(0, i - 1)], b = mid[Math.min(N, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1e-6, u = i / N, hw = lerp(.036, .078, Math.sqrt(u)) * (1 + .07 * Math.sin(u * 7 + sg));
    e[0].push([m[0] - dy / n * hw, m[1] + dx / n * hw]); e[1].push([m[0] + dy / n * hw, m[1] - dx / n * hw]); });
  return e;
}
function paintEnd(c, e, lw, far, under) {   // under = beneath everything that is painted already: then the top layer goes first
  const col = far ? K.yf : K.y, at = (i, k) => { const j = Math.min(N - 1, Math.floor(i)), f = i - j, p = m => lerp(lerp(e[0][j][m], e[0][j + 1][m], f), lerp(e[1][j][m], e[1][j + 1][m], f), k); return [p(0), p(1)]; };
  const line = (pts, w, s) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.lineWidth = w; c.strokeStyle = s; c.stroke(); }, order = a => under ? a.reverse() : a;
  const along = (k, i0, i1) => Array.from({ length: 25 }, (_, i) => at(lerp(i0, i1, i / 24), k)), body = () => { c.beginPath(); for (const p of [...e[0], ...[...e[1]].reverse()]) c.lineTo(p[0], p[1]); c.closePath(); };
  const tassel = j => { const a = at(N, j), b = at(N - 1, j), l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1e-6; return [a, [a[0] + (a[0] - b[0]) / l * .04, a[1] + (a[1] - b[1]) / l * .04 - .006]]; }, T = [.05, .2, .35, .5, .65, .8, .95].map(tassel);
  const marks = [() => { for (const [k, a, b, w] of [[.3, 0, 12, .0085], [.62, 0, 12.4, .0085], [.86, 3, 12, .006]]) line(along(k, a, b), w, K.yd); }, () => line(along(.12, 1, 12.2), .013, far ? K.y : K.yl),
    () => { c.beginPath(); for (const [i, k] of [[13, 0], [13, 1], [15.2, 1], [15.2, 0]]) c.lineTo(...at(i, k)); c.closePath(); c.fillStyle = K.r; c.fill(); }, () => { for (const i of [13, 15.2]) line([at(i, 0), at(i, 1)], .007, OUT); },
    () => { for (const k of [.2, .5, .8]) { const p = at(14.1, k); c.beginPath(); c.arc(p[0], p[1], .0085, 0, 7); c.fillStyle = K.w; c.fill(); } }];
  c.save(); c.lineCap = c.lineJoin = 'round'; if (under) c.globalCompositeOperation = 'destination-over';
  order([() => T.forEach(p => line(p, .022, OUT)), () => T.forEach(p => line(p, .0095, col)), () => { body(); c.lineWidth = lw * 1.25; c.strokeStyle = OUT; c.stroke(); }, () => { body(); c.fillStyle = col; c.fill(); },
    () => { c.save(); body(); c.clip(); order(marks).forEach(f => f()); c.restore(); }]).forEach(f => f()); c.restore();
}
function dupatta(Hd, S) {
  const { c } = Hd, { B, M } = BODY, near = B.K(Math.PI / 2) > 0 ? 1 : -1, [a, b] = [near, -near].map(sg => ribbon(B, S, Hd.t || 0, sg)), x = clamp((B.K(Math.PI) - .2) / .45), q = x * x * (3 - 2 * x);
  c.save();
  if (q > .001) {   // from behind the ends lie on her back: over the body from its rear edge inwards as she turns, below head and hair
    const s = Math.sign(B.X(Math.PI)) || 1, x0 = s * (B.W * 1.25 + q * .7), x1 = s * B.W * (1.25 - q * 2.6);
    c.save(); c.beginPath(); c.rect(-5, -5, 10, 10); c.arc(Hd.cx, Hd.cy, Hd.R * 1.05, 0, 7, true); c.clip('evenodd'); c.setTransform(M); c.beginPath(); c.rect(Math.min(x0, x1), -1, Math.abs(x1 - x0), 3); c.clip();
    paintEnd(c, b, B.wOut, 1, 0); paintEnd(c, a, B.wOut, 0, 0); c.restore(); }
  c.save(); c.setTransform(M); paintEnd(c, a, B.wOut, 0, 1); paintEnd(c, b, B.wOut, 1, 1); c.restore(); c.restore();
  if (q > .001) hairTop(Hd);
}
// long open hair: parted over the face; from behind it falls over the shoulders in one sheet with a parting, strands and soft ends
const BACK = c => { c.beginPath(); c.moveTo(-1.12, .5); c.bezierCurveTo(-1.3, -.6, -1.32, -1.2, -1.06, -1.5); c.quadraticCurveTo(-.9, -1.68, -.72, -1.5); c.quadraticCurveTo(-.52, -1.84, -.26, -1.62); c.quadraticCurveTo(0, -1.94, .26, -1.62); c.quadraticCurveTo(.52, -1.84, .72, -1.5); c.quadraticCurveTo(.9, -1.68, 1.06, -1.5); c.bezierCurveTo(1.32, -1.2, 1.3, -.6, 1.12, .5); c.closePath(); };
function hairTop(Hd) {
  blob(Hd, PARTED_LONG, K.h, [[-.2, 1.05, -.8, .5], [.2, 1.05, .8, .5], [-1.08, .1, -1.05, -.9], [1.08, .1, 1.05, -.9]], K.hl); ears(Hd, stud, -.36);
  const g = clamp((Hd.back - .5) * 2); if (g <= 0) return;
  Hd.frame(c => { c.save(); c.beginPath(); c.rect(-3, lerp(-.6, -3, g), 6, 6); c.clip(); BACK(c); c.lineWidth = 2.2 * Hd.wOut / Hd.R; c.strokeStyle = OUT; c.lineJoin = 'round'; c.save(); c.beginPath(); c.rect(-3, -4, 6, 4.2); c.clip(); BACK(c); c.stroke(); c.restore(); BACK(c); c.fillStyle = K.h; c.fill();
    const p = -Hd.fx * .5; c.beginPath(); c.arc(0, 0, 1.0, 0, 7); c.fill(); c.lineCap = 'round'; c.strokeStyle = K.hl;
    c.lineWidth = .045; c.beginPath(); c.moveTo(p * .7, 1.0); c.quadraticCurveTo(p, .75, p, .3); c.stroke();   // the parting, then the strands that fall from it
    for (const [x, y1, w] of [[-.95, -1.25, .04], [-.62, -1.42, .05], [-.24, -1.5, .035], [.2, -1.5, .035], [.58, -1.42, .05], [.93, -1.25, .04]]) { c.globalAlpha = .8; c.lineWidth = w; c.beginPath(); c.moveTo(p + x * .25, .62 - Math.abs(x) * .1); c.bezierCurveTo(x * .9, .5, x * 1.12, -.4, x, y1); c.stroke(); }
    c.restore(); });
}
const def = {
  name: 'kurti', from: 'shopper', casual: 1, base: K.t, hairCol: K.h, brow: K.h, browMin: 1, legCol: '#22304e', stride: STRIDE,
  hair(Hd) { nape(Hd, K.h, -1.2, { colL: K.hl }); },
  hairTop,
  G: { ...G_SLIM, BW: .18, TL: .6, th: .34, sh: .34, handL: .12, handW: .082 }, bodyW: 1.2, top: .78, flare: 1.2,
  face(c, E) { blush(c, TONE.brown); lashes(c, E); },
  extra: dupatta,
  costume: kurtiCostume, boot: slipOns('#b98249', '#5a3217'),
  EX: { calm: { open: .8, browA: 1, browY: .03, smile: .6, mw: .15 }, smile: { open: .72, browA: 1, smile: 1, mw: .21 }, angry: { open: .6, lidTilt: .7, browA: 1, browTilt: .8, browY: -.05, smile: -.6, mw: .13 } },
};
export const KURTI = inTone(def, TONE.brown, K.tl, .2);
