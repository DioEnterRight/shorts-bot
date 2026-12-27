// motion_pairs.mjs: every named part of a walk film SHUT and at the END of its travel, from the very same camera (the moment half way through its motion in the film).
// Two moments of the film do not show that: the camera walks on in between.
//   node ../ours/tools/motion_pairs.mjs episodes/door-test/index.html --q "s=1&nocap=1&part=lamp" --jobs jobs.json --dir qc/…      (from the workspace)
// jobs.json: [{ name: '<opening>', t: seconds, to?: 1 }, …] (to = how far the second picture goes: less than 1 for what turns full circles). Writes <dir>/p<i>_0.jpg, p<i>_1.jpg and <dir>/pairs.json: [{ name, box: [x0, y0, x1, y1] 0..1 of the picture, y down }]
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
const opt = {}; const [page, ...rest] = process.argv.slice(2); for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
if (!page || !opt.jobs || !opt.dir) { console.error('usage: motion_pairs.mjs <page> --q query --jobs jobs.json --dir out'); process.exit(2); }
const ROOT = process.cwd();
let puppeteer;
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
if (!puppeteer) puppeteer = (await import('puppeteer-core')).default;
const chrome = process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH
  : (process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome')]
    : process.platform === 'win32' ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    : ['/usr/bin/google-chrome', '/usr/bin/chromium']).find(existsSync);
if (!chrome) { console.error('Chrome not found; set CHROME_PATH.'); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const server = http.createServer(async (q, r) => {
  try { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const flags = process.platform === 'darwin' ? ['--use-angle=metal'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : [];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run'], protocolTimeout: 1800000 });
const tab = await browser.newPage(), errors = [];
tab.on('pageerror', e => errors.push(String(e)));
tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await tab.setViewport({ width: 540, height: 960 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?${opt.q || ''}`);
await tab.waitForFunction('window.READY === true', { timeout: 900000 }).catch(() => errors.push('timeout waiting for READY'));
const end = async (msg, code) => { if (msg) console.error(msg); await browser.close(); server.close(); process.exit(code); };
if (errors.length) await end(errors.join('\n'), 1);
await mkdir(opt.dir, { recursive: true });
const jobs = JSON.parse(await readFile(opt.jobs, 'utf8')), out = [];
// the film sets every opening through its own set(): the one being shown is held where it is wanted
await tab.evaluate(() => { const A = (window.ORG || window.ORG).api.model; window.HOLD = {}; window.FREE = {}; for (const o of A.opens) { const set = o.set.bind(o); window.FREE[o.name] = set; o.set = k => set(o.name in window.HOLD ? window.HOLD[o.name] : k); } });
for (const [i, j] of jobs.entries()) {
  const r = await tab.evaluate(async ({ name, t, to = 1 }) => {
    const THREE = await import('three'), { api, ctx } = (window.ORG || window.ORG), A = api.model, o = A.opens.find(q => q.name === name); if (!o) return null;
    let part = null; A.group.traverse(q => { if (!part && q.name === o.part) part = q; }); const box = [1, 1, 0, 0], v = new THREE.Vector3(), pics = []; if (!part) return null;
    window.HOLD = {}; window.render(t);
    for (const k of [0, to]) { window.HOLD = { [name]: k }; window.FREE[name](k); window.render(t); pics.push(window.grab()); ctx.camera.updateMatrixWorld(); part.updateWorldMatrix(true, true);
      part.traverse(m => { const p = m.geometry?.attributes?.position; if (!p) return; for (let q = 0, n = Math.max(1, Math.floor(p.count / 400)); q < p.count; q += n) { v.fromBufferAttribute(p, q).applyMatrix4(m.matrixWorld).applyMatrix4(ctx.camera.matrixWorldInverse); if (v.z > -.02) continue; v.applyMatrix4(ctx.camera.projectionMatrix);
        const x = Math.max(0, Math.min(1, (v.x + 1) / 2)), y = Math.max(0, Math.min(1, (1 - v.y) / 2)); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } }); }
    window.HOLD = {}; window.FREE[name](0); return { box, pics };
  }, j);
  if (!r) await end(`no opening ${j.name} (or its part) in the film's model`, 1);
  for (const k of [0, 1]) await writeFile(path.join(opt.dir, `p${i}_${k}.jpg`), Buffer.from(r.pics[k].split(',')[1], 'base64'));
  out.push({ name: j.name, t: j.t, box: r.box.map(x => +x.toFixed(4)) });
}
await writeFile(path.join(opt.dir, 'pairs.json'), JSON.stringify(out, null, 1));
await end(errors.join('\n'), errors.length ? 1 : 0);
