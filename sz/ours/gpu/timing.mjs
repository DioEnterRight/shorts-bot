#!/usr/bin/env node
// Where does the time of one frame go? Loads a page the way the pack's render.mjs does (same server, same Chrome launch,
// CHROME_PATH honoured) and times, per frame: render(t) until the GPU is done (gl.finish), grab() (2D composite +
// JPEG encode in the page) and the data-URL transfer to Node, plus the motion-blur sub-frame count (window.MBN).
// Run from the workspace root: node <this> engine/index.html --q "s=2&mb=6&mbmax=32&sh=.7" --frames 0,30,60,90,120
// Read-only measurement; it never writes a video.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2), page = argv[0], opt = {};
for (let i = 1; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
const ROOT = process.cwd();
let puppeteer;
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wav': 'audio/wav' };
const server = http.createServer(async (q, r) => { try { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const chrome = process.env.CHROME_PATH || (process.platform === 'win32' ? path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe') : '/usr/bin/google-chrome');
const flags = [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), ...(process.env.SZ_GPU_FLAGS || '').split(' ').filter(Boolean)];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run'] });
const tab = await browser.newPage(); await tab.setViewport({ width: 1080, height: 1920 });
const t0 = Date.now();
await tab.goto(`http://127.0.0.1:${server.address().port}/${page}?${opt.q || ''}`);
await tab.waitForFunction('window.READY === true', { timeout: 300000 });
const gpu = await tab.evaluate(() => { const gl = (window.ORG || window.ORG).ctx.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); });
console.log(`renderer: ${gpu}\npage load until READY: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const rows = [];
for (const f of String(opt.frames || '0,30,60,90,120').split(',').map(Number)) {
  const t = f / 30;
  const r = await tab.evaluate(t => { const gl = (window.ORG || window.ORG).ctx.renderer.getContext(), a = performance.now(); window.MBN = 1; window.render(t); gl.finish(); const b = performance.now(); const u = window.grab(); const c = performance.now(); return { draw: b - a, grab: c - b, mbn: window.MBN, len: u.length }; }, t);
  const a = Date.now(); await tab.evaluate(() => window.grab()); const xfer = (Date.now() - a) / 1000 - r.grab / 1000;
  rows.push({ f, ...r, xfer });
  console.log(`frame ${f}: draw ${(r.draw / 1000).toFixed(3)} s (${r.mbn} sub-frames, ${(r.draw / r.mbn).toFixed(1)} ms each), grab+jpeg ${(r.grab / 1000).toFixed(3)} s, transfer ~${Math.max(0, xfer).toFixed(3)} s`);
}
const s = k => rows.reduce((a, r) => a + r[k], 0) / rows.length;
console.log(`MEAN draw ${(s('draw') / 1000).toFixed(3)} s, grab ${(s('grab') / 1000).toFixed(3)} s, transfer ${Math.max(0, s('xfer')).toFixed(3)} s, sub-frames ${s('mbn').toFixed(1)}`);
await browser.close(); server.close();
