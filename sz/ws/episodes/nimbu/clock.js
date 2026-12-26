// clock.js (nimbu): every moment of the film from the word times, and the way of the lemon. Pure numbers, no engine: camera, picture and sound cues read the same ones.
// World = the bazaar's own metres: the street runs along x, the empty lot lies behind the wall at z = -6, its gate at x = 11.7. Lot y .08, pavement .16 (z -6 … -3.5), road 0.
export const R = .045, LOT = .08, PAVE = .16;
export const CART = [12.16, LOT, -8.2], BOARD = [10.92, 1.02, -8.2], TILT = .21;                                   // the slanting board: its middle; it falls toward the gate (+z)
export const DIDI = [10.95, LOT, -9.1], SERVE = [11.70, LOT, -9.12], TEA = [5.25, 0, -1.25], COP = [-10, 0, 0], STOOL = [-17.95, 0, 2.55], KICK = [-2.4, 0, .35], GRAB = [5.0, 0, -.35];
export const AT = { hawaldar: [10.62, LOT, -7.35], chacha: [11.5, LOT, -7.12], chaiwala: [12.25, LOT, -7.16], kid: [12.82, LOT, -7.22] };   // the line at the cart
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, sm = u => { u = clamp(u); return u * u * (3 - 2 * u); };
export const boardAt = q => [BOARD[0], BOARD[1] - Math.sin(TILT) * q + R + .008, BOARD[2] + Math.cos(TILT) * q];    // q = metres down the board from its middle
export const LIE = boardAt(-.09);

export const endOf = L => n => n >= 21 ? L.WORDS[L.WORDS.length - 1].t1 : L.TLE(n);      // line 13 has a second half (l13b), so the number of lines is not the number of the last one
export function clock(L) {
  const { TL_, LINE, T, DUR } = L, TLE = endOf(L), K = { DUR }, w = (n, i) => T(LINE(n) + i);
  K.go = Math.max(.55, w(1, 5) + .05); K.off = K.go + .42; K.land = K.off + .42;                                    // the finger lets go, over the edge, on the ground
  K.tea = w(4, 3) + .05; K.gate = TL_(3) - .10; K.kick = w(7, 3) + .12; K.stop = TLE(10) - .12;
  K.grabs = K.tea - .55; K.kidRun = TL_(6) - .75; K.copStep = TL_(8) - .55; K.pick = K.stop + .12; K.up = TL_(11) + .30;
  K.leave = TLE(11) + .02; K.chase = TL_(5) + .30; K.yell = L.WORDS.find(w => w.line === 'l11b').t0; K.cut = TL_(13) - .30;                                                                      // the one cut: they have walked the whole bazaar back
  K.hand = lerp(TL_(14), TLE(14), .45); K.point = TL_(16); K.toe = TL_(17); K.find = TL_(19); K.take = TL_(20) + .15; K.lay = TLE(20) + .45; K.laid = TL_(21) - .10;
  return K;
}
// ── the way over the ground ──
const WAY = [[10.98, -7.62], [11.35, -6.85], [11.68, -6.0], [11.62, -4.9], [11.1, -3.6], [9.9, -2.1], [8.0, -.95], [GRAB[0], GRAB[2]], [3.2, .15], [.6, .62], [KICK[0], KICK[2]], [-6, -.1], [COP[0], COP[2]], [-13.6, .75], [-16.2, 1.7], [-17.43, 2.2]];
const cr = (a, b, c, d, u) => { const u2 = u * u, u3 = u2 * u; return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (3 * b - a - 3 * c + d) * u3); };
export function way(end = WAY[WAY.length - 1]) {
  const P = [...WAY.slice(0, -1), end], n = P.length, pts = [], g = i => P[clamp(i, 0, n - 1)], mark = [];
  for (let i = 0; i < n - 1; i++) { mark.push(pts.length); for (let k = 0; k < 24; k++) { const u = k / 24; pts.push([cr(g(i - 1)[0], g(i)[0], g(i + 1)[0], g(i + 2)[0], u), cr(g(i - 1)[1], g(i)[1], g(i + 1)[1], g(i + 2)[1], u)]); } } mark.push(pts.length); pts.push(P[n - 1]);
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = s => { s = clamp(s, 0, S[S.length - 1]); let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; S[m] <= s ? a = m : b = m; } const u = (s - S[a]) / Math.max(1e-9, S[b] - S[a]); return [lerp(pts[a][0], pts[b][0], u), lerp(pts[a][1], pts[b][1], u)]; };
  return { at, len: S[S.length - 1], s: i => S[mark[i]] };
}
export const groundY = (x, z) => { const e = (a, b, v) => clamp((v - a) / (b - a)); return z < -6.9 ? LOT : z < -6.05 ? lerp(LOT, PAVE, e(-6.9, -6.05, z)) : z < -3.52 ? PAVE : 0; };   // a worn earth ramp leads up to the gate
export function lemon(K, end) {
  const W = way(end), sGate = W.s(2) + .12, sTea = W.s(7), sKick = W.s(10), sCop = W.s(12), D = [sGate, sTea - sGate, sKick - sTea, W.len - sKick], T = [[K.land, K.gate], [K.gate, K.tea], [K.tea, K.kick], [K.kick, K.stop]], vEnd = [.10, 1.6, .55, .02];      // up the little ramp it grows slow, tips over the threshold and runs away   // a push, then slower and slower: constant braking between two pushes
  const run = (i, t) => { const [a, b] = T[i], h = b - a, d = D[i], v = d / h, v1 = v * vEnd[i], v0 = 2 * v - v1, u = clamp(t - a, 0, h); return v0 * u - (v0 - v1) * u * u / (2 * h); };
  const sAt = t => t <= K.land ? 0 : t < K.gate ? run(0, t) : t < K.tea ? sGate + run(1, t) : t < K.kick ? sTea + run(2, t) : sKick + run(3, t);
  const time = s => { let a = K.land, b = K.stop; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; sAt(m) < s ? a = m : b = m; } return b; };
  // small hops: [start, length, height]
  const edge = (() => { let a = K.land, b = K.tea; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; W.at(sAt(m))[1] < -3.5 ? a = m : b = m; } return b; })();
  const HOPS = [[K.land, .34, .15], [K.land + .34, .20, .05], [edge + .16, .22, .06], [K.tea, .22, .05], [K.kick, .52, .36], [K.kick + .52, .26, .09]];
  // until then it rocks under her finger: it wants to go
  const rock = t => t <= .35 || t >= K.go ? 0 : .020 * Math.sin((t - .35) / .80 * 2 * Math.PI) * sm((t - .35) / .3) * sm((K.go - t) / .2);
  const pos = t => {
    if (t <= K.go) return t <= .35 ? LIE : boardAt(-.09 + rock(t));
    if (t < K.off) { const u = (t - K.go) / (K.off - K.go); return boardAt(-.09 + .33 * u * u); }
    const g = W.at(0), y0 = LOT + R;
    if (t < K.land) { const a = boardAt(.24), u = (t - K.off) / (K.land - K.off); return [lerp(a[0], g[0], u), lerp(a[1], y0, u * u * .86 + u * .14), lerp(a[2], g[1], u)]; }
    const p = W.at(sAt(t)); let y = groundY(p[0], p[1]); if (t > edge - .02 && t < edge + .16) y = lerp(PAVE, 0, clamp((t - edge) / .16) ** 2); let h = 0; for (const [a, l, k] of HOPS) if (t > a && t < a + l) { const u = (t - a) / l; h = Math.max(h, 4 * k * u * (1 - u)); }
    return [p[0], y + R + h, p[1]]; };
  const dir = t => { const s = sAt(t), a = W.at(s - .06), b = W.at(s + .06), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const spin = t => t <= K.go ? rock(t) / R : t < K.off ? .33 * ((t - K.go) / (K.off - K.go)) ** 2 / R : .33 / R + (t < K.land ? 9 * (t - K.off) : 9 * (K.land - K.off) + sAt(t) / R);
  return { pos, dir, spin, time, sAt, boots: time(sCop), len: W.len, sKick, edge, rest: pos(K.stop + 1) };
}
