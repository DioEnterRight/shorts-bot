// undrawn.mjs: a preload for the pack's tools/render.mjs (left as shipped) in its camera check. That check draws the film five times a second only to read the focus,
// which the film's own update sets before anything is drawn: here the film still goes through every one of those moments, but no picture is drawn. Same report, minutes less without a graphics card.
//   node --import ../ours/tools/undrawn.mjs tools/render.mjs <page> --camcheck   (from the workspace)
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const core = await import(pathToFileURL(path.resolve('node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js')).href), P = core.Page.prototype, wait = P.waitForFunction;
P.waitForFunction = async function (fn, ...rest) {
  const r = await wait.call(this, fn, ...rest);
  if (String(fn).includes('READY')) await this.evaluate(() => { const c = (window.ORG || window.SZ)?.ctx; if (!c?.preRender || !c.post?.P) return;
    c.render = t => { c.U.time.value = t; c.post.P.time = t; c.camera.updateMatrixWorld(); for (const f of c.preRender) f(t); }; });
  return r;
};
