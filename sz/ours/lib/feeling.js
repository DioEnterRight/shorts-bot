// lib/feeling.js: every feeling in three lengths (owner, 27 December 2026: every emotion and every expression comes short, mid and long, and the script decides which one a moment gets).
//   const F = feelings([[L.T(12), 'surprise', 'short'], [L.T(20), 'sad', 'long']], { base: 'calm', of: n => exOf(def, n, R6.EX), seed: 3 });
//   puppet.draw({ ...S, ...F(t) }, { t });          F(t) = { E, sq }; a mouth that speaks goes on top: E: { ...F(t).E, ...R6.talkE(t, 1) }
// short: a flash that is gone at once (a doubt, a twitch, a held-back laugh). mid: one thought, the usual one. long: it grows in three steps, stays, and goes slowly (the turn, a loss, a triumph): give it a quiet line or a
// pause and a camera that is near and still. A feeling ends early when the next one begins. FACES = the engine's faces (cast/figure.js EX) and the ones it lacks.
import { EX, expr, mixE, exprTrack } from '../cast/figure.js';

export const FACES = {
  ...EX,
  sad: { open: .55, browA: 1, browY: .07, browTilt: -.95, smile: -.9, mw: .14, lookY: -.5 },
  cry: { pinch: 1, browA: 1, browY: .1, browTilt: -1, smile: -.8, mopen: .55, teeth: 2, mw: .24, sweat: 1 },
  relief: { open: .3, browA: 1, browY: .07, browTilt: -.45, smile: .55, mopen: .18, mw: .13 },
  tender: { open: .6, browA: 1, browY: .06, browTilt: -.35, smile: .6, mw: .13 },
  doubt: { open: .5, lidTilt: .3, browA: 1, browAsym: 1, smile: -.35, mw: .12, mouthX: .6 },
};
export const SIZES = { short: .45, mid: 1.3, long: 3.4 };                    // seconds from the first change to the way back

export function feelings(list, { base = 'calm', of = n => FACES[n], seed = 1 } = {}) {
  const face = n => { const f = typeof n === 'string' ? { ...(FACES[n] || {}), ...(of(n) || {}) } : n; if (typeof n === 'string' && !FACES[n]) throw new Error(`feeling.js: no face "${n}": ${Object.keys(FACES).join(', ')}`); return expr(f); };
  const B = face(base), keys = [[-1, B, .2]], L = [...list].sort((a, b) => a[0] - b[0]);
  L.forEach(([t, what, size = 'mid'], i) => {
    if (!SIZES[size]) throw new Error(`feeling.js: "${size}" is not short, mid or long`);
    const F = face(what), end = i + 1 < L.length ? L[i + 1][0] : Infinity;
    const steps = size === 'short' ? [[0, F, .12], [.45, B, .18]]
      : size === 'mid' ? [[0, F, .22], [1.3, B, .35]]
        : [[0, mixE(B, F, .4), .3], [.55, mixE(B, F, .75), .3], [1.1, F, .35], [2.7, mixE(B, F, .5), .45], [3.4, B, .6]];
    for (const [d, E, len] of steps) if (t + d < end) keys.push([t + d, E, len]);
  });
  return exprTrack(keys, seed);
}
