#!/usr/bin/env node
// tools/spares.mjs: a big model's things as models of their own (MODEL_STANDARD.md section 0, "spares"). Reads the table of the parts module in the engine, measures every thing, and writes one small module per
// thing plus the measured list. Run from the workspace root (sz/ws), on an episode that has the modules (node ../ours/tools/add-ours.mjs <slug> --force):
//   node ../ours/tools/spares.mjs episodes/<slug>/index.html props/grocery_part --from corner_grocery --prefix grocery [--lang en]
//   → sz/ours/lib/<lang>/props/<prefix>_<thing>.js, sz/ours/models/spares/<from>.json { from, parts: [{ id, module, what, kind, size_m, triangles, opens }] }
//   then: python sz/ours/tools/spares_index.py <from>      puts them into sz/ours/models/INDEX.json
// A thing that comes out empty, or whose file name is taken by another module, is an error and nothing is written.
import http from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';

const [page, mod, ...rest] = process.argv.slice(2);
const opt = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
if (!page || !mod || !opt.from || !opt.prefix) { console.error('usage: spares.mjs episodes/<slug>/index.html props/<parts module> --from <big model> --prefix <file prefix> [--lang en]'); process.exit(2); }
const ROOT = process.cwd(), OURS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), LIB = path.join(OURS, 'lib', opt.lang || 'en', 'props'), partMod = path.basename(mod);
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
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run'], protocolTimeout: 600000 });
const tab = await browser.newPage(), errors = [];
tab.on('pageerror', e => errors.push(String(e))); tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warn' && m.text().includes(partMod)) console.log('note', m.text()); });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?m=${encodeURIComponent(mod)}&s=.25`);
for (let i = 0; i < 900 && !errors.length; i++) { if (await tab.evaluate(() => window.READY === true).catch(() => false)) break; await new Promise(r => setTimeout(r, 250)); }
const parts = errors.length ? [] : await tab.evaluate(() => (window.ORG || window.ORG).api.api.parts.map(q => { let t = 0; q.group.traverse(m => { if (m.isMesh) t += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); }); const { what, kind } = q.about; return { id: q.id, what, kind, size_m: [q.dims.W, q.dims.H, q.dims.D].map(v => +v.toFixed(3)), triangles: Math.round(t), opens: q.opens.map(o => o.name) }; }));
await browser.close(); server.close();
const bad = parts.filter(q => !q.triangles).map(q => `${q.id} is empty`), mark = '// written by sz/ours/tools/spares.mjs';
for (const q of parts) { q.module = `${opt.prefix}_${q.id}`; const f = path.join(LIB, q.module + '.js'); if (existsSync(f) && !(await readFile(f, 'utf8')).includes(mark)) bad.push(`${q.module}.js is another module`); }
if (errors.length || bad.length || !parts.length) { console.error([...errors.slice(0, 5), ...bad, parts.length ? '' : 'no parts'].join('\n')); process.exit(1); }
for (const q of parts) await writeFile(path.join(LIB, q.module + '.js'), `// props/${q.module}.js (Cons & Coins): ${q.what}. ${q.size_m.join(' x ')} m${q.opens.length ? '; opens: ' + q.opens.join(', ') : ''}. A thing of ${opt.from}, taken from the same shapes (${partMod}.js).\n${mark} from the table in ${partMod}.js: change it there.\nimport { part, show } from './${partMod}.js';\nexport const build = (ctx, o = {}) => part(ctx, '${q.id}', o);\nexport const demo = ctx => show(ctx, '${q.id}');\n`);
await mkdir(path.join(OURS, 'models', 'spares'), { recursive: true }); await writeFile(path.join(OURS, 'models', 'spares', opt.from + '.json'), JSON.stringify({ from: opt.from, lang: opt.lang || 'en', parts }, null, 1) + '\n');
console.log(`${parts.length} things of ${opt.from}: ${parts.reduce((a, q) => a + q.opens.length, 0)} openings`);
