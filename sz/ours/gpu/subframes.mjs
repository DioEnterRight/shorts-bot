#!/usr/bin/env node
// How many motion-blur sub-frames does a film draw per frame at FULL final settings? Loads a page the way the pack's
// render.mjs does (same server, same Chrome launch, CHROME_PATH honoured) with the given query, replaces the GPU draw
// (ctx.render) with a counter, then runs window.render(t) for every frame. The engine's own logic decides the count
// (adaptive motion blur from the camera, mbMin/mbMax of the film, cross-dissolve layers), so the result is exact for
// that query: nothing is drawn, nothing is written but the histogram. It also times each window.render(t) call, which
// is then the scene update (JS) for all of that frame's sub-frames, run frame after frame as render.mjs does.
// Run from the workspace root: node <this> episodes/<slug>/index.html --q "s=2&mb=6&mbmax=32&sh=.7" [--json out.json]
// Read-only measurement (pack unedited).
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2), page = argv[0], opt = {};
for (let i = 1; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
const ROOT = process.cwd(), FPS = 30;
let puppeteer;
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wav': 'audio/wav' };
const server = http.createServer(async (q, r) => { try { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const chrome = process.env.CHROME_PATH || (process.platform === 'win32' ? path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe') : '/usr/bin/google-chrome');
const flags = [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), ...(process.env.SZ_GPU_FLAGS || '').split(' ').filter(Boolean)];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run'] });
const tab = await browser.newPage(); await tab.setViewport({ width: 1080, height: 1920 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page}?${opt.q || ''}`);
await tab.waitForFunction('window.READY === true', { timeout: 300000 });
const dur = await tab.evaluate(() => window.DUR);
const N = Math.round(dur * FPS);
// the frame times render.mjs uses: frame i at i / FPS (relative to t0)
const runs = await tab.evaluate(N => { const ctx = (window.ORG || window.ORG).ctx; let c = 0; ctx.render = () => { c++; };
  const out = []; for (let i = 0; i < N; i++) { c = 0; const a = performance.now(); window.render(i / 30); out.push([c, performance.now() - a]); } return out; }, N);
const counts = runs.map(r => r[0]), js = runs.map(r => r[1]);
const hist = {}; for (const c of counts) hist[c] = (hist[c] || 0) + 1;
const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
console.log(`page ${page} ?${opt.q || ''}\nframes ${N} (${dur.toFixed(2)} s)\nsub-frames per frame: mean ${mean.toFixed(2)}, min ${Math.min(...counts)}, max ${Math.max(...counts)}`);
const jsMean = js.reduce((a, b) => a + b, 0) / js.length, worst = js.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 5);
console.log(`JS per frame without draws (scene update for every sub-frame): mean ${jsMean.toFixed(1)} ms, ${(js.reduce((a, b) => a + b, 0) / counts.reduce((a, b) => a + b, 0)).toFixed(1)} ms per sub-frame; slowest frames ${worst.map(([v, i]) => `${i} (${counts[i]} sub) ${v.toFixed(0)} ms`).join(', ')}`);
console.log('histogram (sub-frames: frames): ' + Object.keys(hist).map(Number).sort((a, b) => a - b).map(k => `${k}: ${hist[k]}`).join(', '));
if (opt.json) await writeFile(opt.json, JSON.stringify({ page, q: opt.q, frames: N, mean, counts, js_ms: js.map(v => Math.round(v)) }, null, 0));
await browser.close(); server.close();
