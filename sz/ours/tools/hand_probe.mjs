// hand_probe.mjs: what the arms and hands of a film really do, in numbers: for every moment and hand the bend of elbow and wrist, where the palm is and looks, and on a declared
// hold (api.railGrips) how the fist sits round the bar (off its endless line: its ends are stagecheck's rail-grip), and how far the nearest grip is. The picture decides whether a hand looks right; this says why it looks wrong.
//   node ../ours/tools/hand_probe.mjs episodes/door-test/index.html --q "s=2&nocap=1&part=class40" --t 4.0,4.5 --json out.json [--dir pics] [--overlay dir]      (from the workspace)
// --overlay: files that replace the episode's own by path (dir/lib/boarding.js, dir/film.js): the same probe on an older film. Pictures are full frames; px gives each joint's place in them.
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const opt = {}; const [page, ...rest] = process.argv.slice(2); for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
if (!page || !opt.t || !opt.json) { console.error('usage: hand_probe.mjs <page> --q query --t t1,t2 --json out [--dir pics] [--overlay dir]'); process.exit(2); }
const ROOT = process.cwd(), EP = path.dirname(page).split(path.sep).join('/');
const puppeteer = (await import(pathToFileURL([['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']].map(p => path.join(ROOT, 'node_modules', 'puppeteer-core', ...p)).find(existsSync)).href)).default;
const chrome = [process.env.CHROME_PATH, ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe')),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(existsSync);
if (!chrome) { console.error('Chrome not found; set CHROME_PATH.'); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const server = http.createServer(async (q, r) => {
  try { const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1), p = path.join(ROOT, rel); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const over = opt.overlay && rel.startsWith(EP + '/') ? path.join(opt.overlay, rel.slice(EP.length + 1)) : null; let b = await readFile(over && existsSync(over) ? over : p);
    if (rel === `${EP}/cast/figure.js`) { const s = String(b), i = s.indexOf('return J;', s.indexOf('export function solve(')); if (i < 0) throw new Error('solve() not found'); b = s.slice(0, i) + '(globalThis.HANDS = J); ' + s.slice(i); }   // the last pose solved in a frame is the one drawn
    r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--no-first-run'], protocolTimeout: 1800000 });
const tab = await browser.newPage(), errors = []; tab.on('pageerror', e => errors.push(String(e)));
await tab.setViewport({ width: 540, height: 960 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?${opt.q || ''}`);
await tab.waitForFunction('window.READY === true', { timeout: 900000 }).catch(() => errors.push('timeout waiting for READY'));
const out = []; if (opt.dir) await mkdir(opt.dir, { recursive: true });
if (!errors.length) for (const t of opt.t.split(',').map(Number)) {
  const r = await tab.evaluate(async ({ t, pic }) => {
    const THREE = await import('three'), { api, ctx } = (window.ORG || window.ORG); window.render(t); const J = window.HANDS, cam = ctx.camera; cam.updateMatrixWorld();
    const deg = (a, b) => +(Math.acos(Math.max(-1, Math.min(1, a.clone().normalize().dot(b.clone().normalize())))) * 180 / Math.PI).toFixed(1), r3 = x => +x.toFixed(3);
    const px = p => { const n = p.clone().project(cam); return [r3((n.x + 1) / 2), r3((1 - n.y) / 2)]; }, hands = {};
    for (const k of ['L', 'R']) { const sh = J['sh' + k], el = J['el' + k], wr = J['ha' + k], pa = J['pa' + k], hx = J['hd' + k], pn = J['hn' + k], tb = J['ht' + k], sg = k === 'L' ? 1 : -1, rel = pa.clone().sub(sh), out = J.Lc.clone().multiplyScalar(sg);
      const H = { kind: J['hk' + k], elbow_bend: deg(el.clone().sub(sh), wr.clone().sub(el)), wrist_bend: deg(wr.clone().sub(el), hx),
        arm_forward: r3(rel.dot(J.Fc)), arm_out: r3(rel.dot(out)), below_shoulder: r3(-rel.y), above_hip: r3(pa.y - J.P.y), body_side: r3(pa.clone().sub(J.P).dot(out)),
        palm_to_body: deg(pn, out.clone().negate()), palm_forward: deg(pn, J.Fc), px: { shoulder: px(sh), elbow: px(el), wrist: px(wr), palm: px(pa) } };
      const g = (api.railGrips || []).find(q => q.hand === k && t >= q.t0 - 1e-6 && t <= q.t1 + 1e-6), bar = J['hb' + k];
      if (g && bar) { const d = bar.b.clone().sub(bar.a).normalize(), on = bar.a.clone().addScaledVector(d, pa.clone().sub(bar.a).dot(d)), x = deg(tb, d); H.hold = { part: g.part, axis_off_mm: Math.round(pa.distanceTo(on) * 1000), fist_to_bar_angle: Math.min(x, +(180 - x).toFixed(1)) }; }
      let near = null; for (const part of new Set((api.railGrips || []).filter(q => q.hand === k).map(q => q.part))) ctx.scene.traverse(m => { if (m.name !== part) return; const d = new THREE.Box3().setFromObject(m).distanceToPoint(pa); if (!near || d < near.m) near = { part, m: r3(d) }; });
      H.nearest_grip = near; hands[k] = H; }
    return { t, hands, pic: pic ? window.grab() : null }; }, { t, pic: !!opt.dir });
  if (opt.dir) await writeFile(path.join(opt.dir, `t${t.toFixed(3)}.jpg`), Buffer.from(r.pic.split(',')[1], 'base64')); delete r.pic; out.push(r);
}
await writeFile(opt.json, JSON.stringify(out, null, 1)); await browser.close(); server.close(); if (errors.length) { console.error(errors.join('\n')); process.exit(1); } console.log(`${out.length} moments -> ${opt.json}`);
