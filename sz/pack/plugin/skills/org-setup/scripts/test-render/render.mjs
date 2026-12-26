#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Outrichguy style - 2-second test render (60 frames, 1080x1920, 30 fps → MP4).
// Run from the channel workspace after `npm install three@0.170.0 puppeteer-core`:
//   node tools/test-render/render.mjs [--s 1] [--out out/test_render.mp4]
// Proves: static server + Chrome + WebGL on the GPU + ffmpeg encode. Prints seconds per frame.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map(a => { const [k, ...v] = a.trim().split(/\s+/); return [k, v.join(' ') || true]; }));
const ROOT = process.cwd();
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PAGE = '/' + path.relative(ROOT, path.join(HERE, 'page.html')).split(path.sep).join('/');
const OUT = path.resolve(ROOT, args.out || 'out/test_render.mp4');
const S = +(args.s || 1), FPS = 30;

if (!existsSync(path.join(ROOT, 'node_modules', 'three'))) { console.error('three is not installed here. Run: npm install three@0.170.0 puppeteer-core'); process.exit(1); }
let puppeteer;
// the workspace's puppeteer-core first (v24 and v25 keep the ESM entry in different folders), then normal resolution
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
if (!puppeteer) { try { puppeteer = (await import('puppeteer-core')).default; } catch { console.error('puppeteer-core is not installed here. Run: npm install puppeteer-core'); process.exit(1); } }

function chromePath() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const c = process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome')]
    : process.platform === 'win32' ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium'];
  return c.find(existsSync);
}
const exe = chromePath();
if (!exe) { console.error('Chrome not found. Install Google Chrome or set CHROME_PATH (see org-setup).'); process.exit(1); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer(async (q, r) => {
  try {
    const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const b = await readFile(p);
    r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b);
  } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const port = server.address().port;

const gpuFlags = process.platform === 'darwin' ? ['--use-angle=metal'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : ['--use-angle=vulkan'];
const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...gpuFlags, '--no-first-run', '--hide-scrollbars'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${port}${PAGE}?s=${S}`);
await page.waitForFunction('window.READY === true', { timeout: 60000 }).catch(() => {});
if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); await browser.close(); server.close(); process.exit(1); }
const gpu = await page.evaluate('window.GPU');
const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu || '');
console.log('WebGL renderer: ' + gpu + (software ? '   ← SOFTWARE renderer: renders will be very slow (see org-setup troubleshooting)' : '   (GPU ok)'));

await mkdir(path.dirname(OUT), { recursive: true });
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], { stdio: ['pipe', 'inherit', 'inherit'] });
const dur = await page.evaluate('window.DUR');
const N = Math.round(dur * FPS);
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const url = await page.evaluate(t => { window.render(t); return window.grab(); }, i / FPS);
  const buf = Buffer.from(url.split(',')[1], 'base64');
  if (!ff.stdin.write(buf)) await new Promise(ok => ff.stdin.once('drain', ok));
}
ff.stdin.end();
const code = await new Promise(ok => ff.on('close', ok));
await browser.close(); server.close();
const spf = (Date.now() - t0) / 1000 / N;
if (code !== 0) { console.error('ffmpeg failed (exit ' + code + ')'); process.exit(1); }
console.log(`Wrote ${path.relative(ROOT, OUT)}: ${N} frames, ${spf.toFixed(3)} s per frame at s=${S}.`);
console.log(`Rough guide: 60 s of this simple scene ≈ ${Math.max(1, Math.round(spf * 1800))} s. Real scenes with supersampling 2 and motion blur take 20-100x longer per frame.`);
