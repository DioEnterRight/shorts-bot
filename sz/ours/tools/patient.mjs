// patient.mjs: a preload for the pack's tools/render.mjs (left as shipped): its 120 s wait for the page becomes 15 minutes, so a big model
// (the Class 40: 237,000 triangles) still loads while another session renders on the same machine.
//   node --import ../ours/tools/patient.mjs tools/render.mjs ...   (from the workspace)
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const core = await import(pathToFileURL(path.resolve('node_modules/puppeteer-core/lib/esm/puppeteer/puppeteer-core.js')).href), P = core.Page.prototype, wait = P.waitForFunction;
P.waitForFunction = function (fn, opt = {}, ...args) { return wait.call(this, fn, { ...opt, timeout: Math.max(opt.timeout ?? 30000, 900000) }, ...args); };
