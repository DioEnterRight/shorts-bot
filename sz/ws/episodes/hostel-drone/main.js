// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// main.js: page entry. Without parameters it runs the film (./film.js, build(ctx)); ?m=<module path without .js> runs the demo(ctx) (or build(ctx)) of that module instead.
// Page contract for the frame renderer: window.READY = true when the first frame is drawn, window.DUR = length in seconds (of the selected part), window.render(t) draws the frame at time t
// (s, relative to ?t0). Everything must be a pure function of t (the renderer jumps around in time and splits the work between processes).
// URL parameters: m (module), v (cache buster), t (first frame shown in the browser, s), t0 / t1 (start / end of a rendered excerpt, s), nocap=1 (hide the captions of the film), cap=1 (show captions in a demo),
// mb / mbmax / sh / mbpx (motion blur), and the stage and post parameters (see core/stage.js).
// The film (film.js build) returns { dur, update(t, tc), camAt(t), mbMin(t), layers(t), clock(t), mbMax(t) }: only update is required, the rest is optional.
//   update(ts, tc): ts = time of the blur sub-frame, tc = center of the frame (puppet acting is computed from tc, so the cards are not redrawn on every sub-frame); layers get run(ts, tc) as well.
//   layers(t) -> [{ run(ts, tc), alpha }, ...]: shots drawn on top of each other for cross-dissolves; the last one is the current shot.
//   clock(ts) -> story time for the shaders (ctx.U.time: dust, flakes, clouds). Without clock the shaders get the output time.
//   mbMax(t) -> cap of sub-frames at time t (it only lowers ?mbmax=; for example render with mbmax=64 and let the film allow 64 only in a fast part). Without clock and mbMax nothing changes.
import { createStage } from './core/stage.js';
import * as L from './core/layout.js';
const ctx = await createStage(), Q = ctx.Q, m = Q.get('m') || 'film', whole = m === 'film' || m === 'shot';
const mod = await import('./' + m + '.js?v=' + (Q.get('v') || '1'));
const api = (whole ? await mod.build(ctx) : await (mod.demo || mod.build)(ctx)) || {};
const T0 = +(Q.get('t0') || 0), T1 = Q.has('t1') ? +Q.get('t1') : (api.dur || L.DUR);
window.DUR = T1 - T0;
// motion blur: MB ... MBX sub-frames across the shutter SH (fraction of a frame; ?mb=6&mbmax=32&sh=.7). The count follows the motion of the camera during the shutter time in pixels (one sub-frame per MBPX px, ?mbpx=),
// measured on near things (within 2.5 m, closer if the camera target or the focal plane is closer), so near things do not break up into copies in a fly-by.
// api.camAt(t) returns [x, y, z, tx, ty, tz, fov] or { pos, look, fov }. Captions are drawn once and stay sharp.
const MB = Math.max(1, +(Q.get('mb') || 1)), MBX = Math.max(MB, +(Q.get('mbmax') || MB)), SH = +(Q.get('sh') || .5), MBPX = +(Q.get('mbpx') || 5);
const cam7 = c => !c ? null : Array.isArray(c) ? c : [c.pos.x, c.pos.y, c.pos.z, c.look.x, c.look.y, c.look.z, c.fov];
const capAt = t => api.mbMax ? Math.max(MB, Math.min(MBX, api.mbMax(t) || MBX)) : MBX;
const subN = (t, X = MBX) => { if (X <= MB || !api.camAt) return MB; const h = SH / L.FPS / 2, a = cam7(api.camAt(t - h)), b = cam7(api.camAt(t + h)); if (!a || !b) return MB;
  const fa = [a[3] - a[0], a[4] - a[1], a[5] - a[2]], fb = [b[3] - b[0], b[4] - b[1], b[5] - b[2]], la = Math.hypot(...fa) || 1, lb = Math.hypot(...fb) || 1, ang = Math.acos(Math.min(1, Math.max(-1, (fa[0] * fb[0] + fa[1] * fb[1] + fa[2] * fb[2]) / (la * lb))));
  const P = ctx.post.P, foc = P.dofMax > 0 ? P.dofFocus : 1e9;
  const fov = (a[6] + b[6]) / 2 * Math.PI / 180, d = Math.min(2.5, Math.max(.4, Math.min(la, lb, foc))), mv = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const px = ctx.H * (ang / fov + mv * .7 / (2 * d * Math.tan(fov / 2)) + Math.abs(a[6] - b[6]) / (a[6] + b[6]));
  return Math.max(MB, Math.min(X, Math.ceil(px / MBPX))); };
// api.mbMin(t) = smallest number of sub-frames for things that move on their own (a gunshot, a flying bullet, snow in the wind, a running character): the camera motion does not reveal them
// run(ts, t): t = center of the frame; the shaders get the story time api.clock(ts) if the film has it
const clk = ts => api.clock ? api.clock(ts) : ts;
const shot = (run, t) => { if (MB <= 1) { run(t, t); ctx.render(clk(t)); return; } const X = capAt(t), n = Math.max(subN(t, X), Math.min(X, api.mbMin?.(t) || 0)); window.MBN = n;
  for (let i = 0; i < n; i++) { const ts = t + ((i + .5) / n - .5) * SH / L.FPS; run(ts, t); ctx.render(clk(ts), i, n); } };
const cap = (m === 'film' ? Q.get('nocap') !== '1' : Q.get('cap') === '1') ? await (await import('./core/captions.js')).makeCaptions(ctx.W, ctx.H) : null;
// cross-dissolve: the outgoing shot is drawn first and copied with alpha onto a 2D canvas above the scene; the current shot stays beneath it
let ov = null, og = null;
const overlay = () => { if (!ov) { ov = document.createElement('canvas'); ov.width = ctx.W; ov.height = ctx.H; ov.style.zIndex = 3; document.body.appendChild(ov); og = ov.getContext('2d'); } return og; };
window.render = tt => { const t = tt + T0;
  if (api.layers) { const ls = api.layers(t); if (og) og.clearRect(0, 0, ctx.W, ctx.H);
    for (let i = 0; i < ls.length; i++) { shot(ls[i].run, t);
      if (i < ls.length - 1) { const g = overlay(); g.globalAlpha = ls[i].alpha; g.drawImage(ctx.renderer.domElement, 0, 0, ctx.W, ctx.H); g.globalAlpha = 1; } }
  } else shot((ts, tc) => api.update?.(ts, tc), t);
  cap?.draw(t); };
window.SZ = window.ORG = { ctx, api, L };      // the render account counts and draws through window.SZ
// grab(): the composited frame (3D + overlays + captions) at 1080x1920 as a JPEG data URL, for the render tool
const OUT = document.createElement('canvas'); OUT.width = 1080; OUT.height = 1920;
window.grab = () => {
  const g = OUT.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, 1080, 1920);
  const cs = [...document.querySelectorAll('canvas')].filter(c => c !== OUT).sort((a, b) => (+a.style.zIndex || 0) - (+b.style.zIndex || 0));
  for (const c of cs) g.drawImage(c, 0, 0, 1080, 1920);
  return OUT.toDataURL('image/jpeg', .94);
};   // debug handle: the stage context, the film api and the layout module
window.render(+(Q.get('t') || 0)); window.READY = true;
