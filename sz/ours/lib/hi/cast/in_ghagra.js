// cast/in_ghagra.js (Cons & Coins): GHAGRA, a woman in a ghagra and odhni [pack LADY_FLOWERS: flared skirt].
// Flared magenta ghagra with gold border and small mirrors, its pleats and hem swinging in the walk, green choli, a yellow odhni over her head, across her chest and flowing behind
// (the one strong trait), gold jhumkas, bangles, small round bindi, black hair parted in the middle (from behind the odhni covers it). Wheat skin.
import { OUT, GOLD, GOLDD, TAU, TONE, inTone, LWH, blush, lashes, blob, nape, PARTED_MID, ears, jhumka, area, edge, flowEnd, G_SLIM, lerp, clamp } from './in_kit.js';
const Q = { m: '#c0246c', md: '#6e0d3a', ml: '#e0569a', g: '#1f7360', gd: '#0d3a30', y: '#f6bd2b', yd: '#b07710', r: '#c8323c', h: '#1f181d', hl: '#5a4c56' };
// ── the cloth in motion. A film says she walks by leaning into the step (R6.walk: lean .05-.09, standing .02): that is all the painter is told (B.lean, B.t), so the
// swing keeps its own pace and is not locked to the feet. It settles when she stands. Every value is a pure function of t and the lean.
const walkAmt = lean => clamp((lean - .024) / .03) * clamp((.17 - lean) / .05);   // a walk or a run leans forward a little; sitting leans back, kneeling and bowing far forward
const OM = 8.8;   // the skirt's swing, rad/s (about 1.4 strides a second)
const mirror = c => { c.beginPath(); c.arc(0, 0, .017, 0, TAU); c.fillStyle = '#dff1f6'; c.fill(); c.lineWidth = .008; c.strokeStyle = GOLD; c.stroke(); };
// the skirt: from the waist to the hem, one shape for the outline, the pleats, the border and the mirrors, so nothing ever leaves the cloth.
//   s = -1 .. 1 across, u = 0 (waist) .. 1 (hem). The wave runs down the cloth (the hem lags behind the hips), the two sides are out of step, the hem trails behind
//   her as she goes, and the front of it is kicked up by each step.
function skirtShape(B) {
  const t = B.t || 0, w = walkAmt(B.lean), amp = .1 + .9 * w, W = B.W, L = B.L, waist = .5 * L, low = .015 * L, half0 = W * B.wp(.5), half1 = W * (1.38 + .14 * w), fwd = B.X(0);   // the hem ends where her body does and is as wide as the pack's widest skirt (CHARACTER_STANDARD.md §2)
  const sway = (u, side) => amp * W * .24 * Math.pow(u, 1.5) * Math.sin(OM * t - 2.4 * u + side * 1.15);
  const trail = u => -fwd * w * W * .42 * u * u;
  const bump = (s, at) => Math.max(0, 1 - ((s - at) / .55) ** 2);
  const lift = s => amp * L * .075 * (Math.max(0, Math.sin(OM * t)) * bump(s, -.45) + Math.max(0, -Math.sin(OM * t)) * bump(s, .45));
  const folds = s => L * (.016 + .008 * w) * Math.abs(Math.sin(s * 9.2 + .9 * w * Math.sin(OM * t * .5)));
  // (neither side ever swings inside the rig's own bell, which is painted already: it would show beside the skirt)
  const P = (s, u) => { const v = Math.max(0, lerp(waist, low, u) / L), half = lerp(half0, half1, Math.pow(u, .85)); const bell = W * B.wp(v) + .004, x = B.bx(v) + trail(u);
    return [lerp(Math.min(x - half + sway(u, -1), B.bx(v) - bell), Math.max(x + half + sway(u, 1), B.bx(v) + bell), (s + 1) / 2), lerp(waist, low, u) + (lift(s) - folds(s)) * u * u * u]; };
  return { P, w, t, amp };
}
const along = (c, P, pts, first) => pts.forEach(([s, u], i) => { const q = P(s, u); first && !i ? c.moveTo(q[0], q[1]) : c.lineTo(q[0], q[1]); });
const N = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
function paintSkirt(B, K) {
  const c = B.c, { P } = K, L = B.L, W = B.W, line = (pts, lw, col) => { c.beginPath(); along(c, P, pts, true); c.lineWidth = lw; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
  const fill = (pts, col) => { c.beginPath(); along(c, P, pts, true); c.closePath(); c.fillStyle = col; c.fill(); };
  c.save();
  // a ground a little wider than the outline: the clip cuts it to the cloth
  fill([...N(12, k => [-1.2, k * 1.1]), ...N(12, k => [-1.2 + 2.4 * k, 1.1]), ...N(12, k => [1.2, 1.1 - k * 1.1])], Q.m);
  // pleats: placed round the body, so they slide round as she turns
  for (let i = 0; i < 16; i++) { const p = -Math.PI + i * TAU / 16 + .19; if (B.K(p) < .08) continue; const s = B.X(p);
    line(N(10, k => [s * (.8 + .2 * k), .03 + .8 * k]), .013, Q.md); line(N(10, k => [s * (.82 + .2 * k) + .07, .1 + .72 * k]), .006, Q.ml); }
  // the shadow of each fold at the hem
  for (let i = -3; i <= 3; i++) { const s = i / 3.6 + .08 * Math.sin(K.t * OM * .5 + i) * K.amp; fill([[s - .012, .42], [s - .085, 1.05], [s + .075, 1.05]], 'rgba(70,4,40,.26)'); }
  // the gold border with its red line, following the hem
  const row = u => N(40, k => [-1.15 + 2.3 * k, u]);
  fill([...row(.83), ...row(1.02).reverse()], GOLD); line(row(.83), .011, OUT); line(row(.925), .013, Q.r); line(row(.99), .009, OUT);
  for (let i = 0; i < 16; i++) { const p = -Math.PI + i * TAU / 16; if (B.K(p) < .15) continue; const s = B.X(p); for (const [u, ds] of [[.73, 0], [.42, .5]]) { const q = P(s * (u > .5 ? .94 : .8) + (ds ? .1 : 0), u); c.save(); c.translate(q[0], q[1]); c.scale(Math.max(.35, B.K(p)), 1); mirror(c); c.restore(); } }
  // the waistband and its tassels on her left hip
  fill([...N(16, k => [-1.15 + 2.3 * k, -.06]), ...N(16, k => [1.15 - 2.3 * k, .05])], GOLD); line(row(.05), .009, OUT); line(row(-.06), .009, OUT);
  if (B.K(.9) > .1) { const s = B.X(.9) * .96, sw = .05 * Math.sin(K.t * OM - 1.4) * K.amp; for (const [d, u] of [[0, .24], [.09, .19]]) { line([[s + d * .4, .04], [s + d + sw, u]], .012, Q.y); const q = P(s + d + sw, u); c.beginPath(); c.arc(q[0], q[1], .02, 0, TAU); c.fillStyle = Q.y; c.fill(); c.lineWidth = .006; c.strokeStyle = OUT; c.stroke(); } }
  // the light on the cloth, as on the rest of her: cooler away from the sun, a warm edge towards it
  const sd = Math.sign(B.lx) || 1, side = clamp(Math.abs(B.lx) * 1.25), E = W * 2.6, g = c.createLinearGradient(-W * 1.6 * sd, 0, W * 1.6 * sd, 0);
  g.addColorStop(0, `rgba(40,34,90,${.34 * (.4 + .6 * side)})`); g.addColorStop(.5, 'rgba(40,34,90,0)'); g.addColorStop(.8, 'rgba(255,240,200,0)'); g.addColorStop(1, `rgba(255,240,200,${.2 * side})`); c.fillStyle = g;
  c.beginPath(); along(c, P, [...N(8, k => [-1.2, k * 1.1]), ...N(8, k => [1.2, 1.1 - k * 1.1])], true); c.closePath(); c.fill();
  c.restore();
}
// her outline: the body as the rig draws it above the waist, the skirt below (the rig's own bell is rounded underneath and cannot swing)
const outline = (B, K) => () => { const c = B.c, L = B.L, W = B.W; c.beginPath();
  for (let i = 0; i <= 18; i++) { const v = .5 + .5 * i / 18; c.lineTo(B.bx(v) + W * B.wp(v), v * L); }
  for (let i = 18; i >= 0; i--) { const v = .5 + .5 * i / 18; c.lineTo(B.bx(v) - W * B.wp(v), v * L); }
  along(c, K.P, N(14, k => [-1, k])); along(c, K.P, N(48, k => [-1 + 2 * k, 1])); along(c, K.P, N(14, k => [1, 1 - k])); c.closePath(); };
function ghagraCostume(B) {
  const c = B.c, K = skirtShape(B), shape = outline(B, K), wave = (p, lag) => .022 * (.35 + K.amp) * Math.sin(K.t * 6.7 - lag + p * 2.6);
  // the rig has filled its bell and clipped to it: give that clip back and set her own outline in its place (the rig strokes B.egg() for the rim light and the ink)
  c.restore(); shape(); c.fillStyle = Q.g; c.fill(); c.save(); c.clip();
  let painted = false;
  B.egg = () => { if (!painted) { painted = true; paintSkirt(B, K); drape(B, K, wave); } shape(); };   // painted after the rig's own shading, which stops short of the hem
  B.band(.5, 1, Q.g);
  B.curve([[-.3, .97], [-.16, .9], [0, .875], [.16, .9], [.3, .97]], .016, OUT); B.curve([[-.3, .97], [-.16, .9], [0, .875], [.16, .9], [.3, .97]], .0085, GOLD);
}
// the odhni on her body: from her left shoulder across the chest to the right hip, and a tail down the middle of the back to the waist
function drape(B, K, wave) {
  const up = p => lerp(.55, 1.04, clamp((p + 1.2) / 1.9)), dn = p => up(p) - .17;
  area(B, -1.5, 1.3, p => Math.max(.5, dn(p)), up, Q.y); edge(B, -1.5, 1.3, up, .012, OUT); edge(B, -1.5, 1.3, p => Math.max(.5, dn(p)), .012, OUT);
  edge(B, -1.3, 1.2, p => Math.max(.52, dn(p) + .03), .012, Q.r); edge(B, -1.3, 1.2, p => Math.max(.53, up(p) - .08), .007, Q.yd);
  const end = p => .44 + wave(p, 1.3);   // a tail of cloth down the middle of her back: the choli shows on both sides of it
  area(B, 2.42, 3.86, end, 1.05, Q.y);
  for (const p of [2.68, 2.98, 3.3, 3.6]) B.curve([[p, .96], [p + wave(p, 0) * 2.4, .65], [p + wave(p, 1) * 3.6, .5]], .009, Q.yd);
  edge(B, 2.42, 3.86, p => end(p) + .06, .02, Q.r); edge(B, 2.42, 3.86, end, .012, OUT);
  for (const p of [2.42, 3.86]) B.vline(p, .46, .97, .012, OUT);
}
// the odhni over the head (head units): a hood of cloth behind the face, a band of it over the crown
const hood = (c, x, dip) => {   // dip: how low the middle of the lower edge hangs (in front it goes up behind the chin)
  c.beginPath(); c.moveTo(x - .98, -1.5); c.bezierCurveTo(x - 1.08, -1.0, x - 1.34, -.75, x - 1.28, .05); c.bezierCurveTo(x - 1.24, .9, x - .75, 1.34, x, 1.34); c.bezierCurveTo(x + .75, 1.34, x + 1.24, .9, x + 1.28, .05); c.bezierCurveTo(x + 1.34, -.75, x + 1.08, -1.0, x + .98, -1.5); c.quadraticCurveTo(x, dip, x - .98, -1.5); c.closePath(); };
const cloth = (c, Hd, path) => { path(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); path(); c.fillStyle = Q.y; c.fill(); };
const def = {
  name: 'ghagra', from: 'lady_flowers', base: Q.m, hairCol: Q.h, brow: Q.h, browMin: 1, stride: .5, amp: .62,
  G: { ...G_SLIM, BW: .18, TL: .72, th: .25, sh: .25, handL: .12, handW: .082, bootK: .92 }, bodyW: 1.22, top: .72, flare: 1.35,
  hairBack(Hd) { if (Hd.back <= .5) Hd.frame(c => { const x = -Hd.fx * .3; cloth(c, Hd, () => hood(c, x, -.45)); c.lineWidth = .04; c.strokeStyle = Q.yd; for (const s of [-1.12, 1.12]) { c.beginPath(); c.moveTo(x + s * .88, -1.3); c.quadraticCurveTo(x + s * 1.08, -.4, x + s * .96, .6); c.stroke(); } }); },
  hair(Hd) { Hd.side(-1, -.35, .6, .13, Q.h); Hd.side(1, -.35, .6, .13, Q.h); nape(Hd, Q.h, -.4, { colL: Q.hl }); },
  hairTop(Hd) {
    if (Hd.back > .5) { Hd.frame(c => { cloth(c, Hd, () => hood(c, 0, -1.7));
      c.beginPath(); c.moveTo(-.8, -1.535); c.quadraticCurveTo(0, -1.665, .8, -1.535); c.lineWidth = LWH(Hd) * 1.35; c.strokeStyle = Q.y; c.stroke();   // no seam: the odhni runs on into the cloth down her back
      c.strokeStyle = Q.yd; c.lineWidth = .04; c.lineCap = 'round'; const tw = .025 * Math.sin((Hd.t || 0) * 2.1); for (const s of [-.55, 0, .55]) { c.beginPath(); c.moveTo(s * .5, 1.05); c.quadraticCurveTo(s * 1.45, -.2, s * .7 + tw, -1.36); c.stroke(); }
      c.strokeStyle = Q.r; c.lineWidth = .085; c.beginPath(); c.moveTo(-1.02, .62); c.bezierCurveTo(-1.34, -.5, -1.02, -1.05, -.86, -1.42); c.moveTo(1.02, .62); c.bezierCurveTo(1.34, -.5, 1.02, -1.05, .86, -1.42); c.stroke();
      for (const [dx, dy] of [[-.62, .62], [.62, .62], [0, .62], [-.3, .08], [.3, .08], [-.78, -.4], [0, -.46], [.78, -.4], [-.34, -.98], [.34, -.98]]) { c.fillStyle = '#fff3d6'; for (const [ox, oy] of [[0, .075], [.075, 0], [0, -.075], [-.075, 0]]) { c.beginPath(); c.arc(dx + ox, dy + oy, .032, 0, TAU); c.fill(); } c.beginPath(); c.arc(dx, dy, .028, 0, TAU); c.fillStyle = Q.r; c.fill(); } }); return; }
    blob(Hd, PARTED_MID, Q.h, [[-.2, 1.0, -.75, .55], [.2, 1.0, .75, .55]], Q.hl);
    Hd.frame(c => { const x = -Hd.fx * .22, band = () => { c.beginPath(); c.moveTo(x - 1.22, -.05); c.bezierCurveTo(x - 1.3, .95, x - .7, 1.34, x, 1.34); c.bezierCurveTo(x + .7, 1.34, x + 1.3, .95, x + 1.22, -.05); c.lineTo(x + 1.04, .1); c.bezierCurveTo(x + .95, .7, x + .5, .93, x, .93); c.bezierCurveTo(x - .5, .93, x - .95, .7, x - 1.04, .1); c.closePath(); };
      cloth(c, Hd, band); c.beginPath(); c.moveTo(x - 1.04, .1); c.bezierCurveTo(x - .95, .7, x - .5, .93, x, .93); c.bezierCurveTo(x + .5, .93, x + .95, .7, x + 1.04, .1); c.lineWidth = .075; c.strokeStyle = Q.r; c.stroke(); });
    ears(Hd, c => jhumka(c));
  },
  face(c, E) { blush(c, TONE.wheat); lashes(c, E); c.beginPath(); c.arc(0, .34, .05, 0, TAU); c.fillStyle = '#b3122c'; c.fill(); },
  // the free end of the odhni: it lifts and streams behind her as she walks, on its own beat (not the skirt's), and hangs again when she stands
  extra(Hd, S) { const w = walkAmt(S && S.lean), wind = Math.max((S && S.wind) || 0, w * (.58 + .16 * Math.sin((Hd.t || 0) * 6.7 - 1.9))); flowEnd(Hd, { ...S, wind }, { y0: -1.15, len: 2.15, w: .55, col: Q.y, colD: Q.yd, border: Q.r, fringe: Q.y, side: -1, seed: 3 }); },
  costume: ghagraCostume, boot: { col: '#c98a2c', sole: '#5a3414', lace: null },
  EX: { calm: { open: .8, browA: 1, browY: .03, smile: .55, mw: .14 }, smile: { open: .7, browA: 1, browY: .04, smile: .95, mw: .19 } },
};
export const GHAGRA = inTone(def, TONE.wheat, GOLD, .18);
