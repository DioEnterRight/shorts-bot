#!/usr/bin/env node
// Draws the judge's fixture pictures (scenes.js) into tests/fixtures/judge/: bash render_turn.sh node draw.mjs <folder with node_modules/three and puppeteer-core> [name ...]
// The see-through pictures (gap_*) are real Segment Zero props: photograph.py takes them; from here come only their meshes.
// It also writes meshes.json: the triangles of the crate scenes for the hole check. Stills only, about ten seconds.
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../../../../tests/fixtures/judge'), [store, ...only] = process.argv.slice(2);
if (!store) { console.error('usage: draw.mjs <folder with node_modules> [name ...]'); process.exit(2); }
const mods = path.join(path.resolve(store), 'node_modules');
const pup = [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']].map(p => path.join(mods, 'puppeteer-core', ...p)).find(existsSync), puppeteer = (await import(pathToFileURL(pup).href)).default;
const chrome = [process.env.CHROME_PATH, ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe')), '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(existsSync);
const page = '<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js"}}</script><script type="module">import * as S from "/scenes.js"; window.S = S;</script>';
const server = http.createServer(async (q, r) => { const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (u === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(page); }
  try { const f = u === '/scenes.js' ? path.join(HERE, 'scenes.js') : path.join(mods, path.normalize(u)), b = await readFile(f); r.writeHead(200, { 'Content-Type': 'text/javascript' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--no-first-run'] });
let bad = 0;
try {
  const tab = await browser.newPage(); tab.on('pageerror', e => { bad = 1; console.error(String(e)); }); await tab.goto(`http://127.0.0.1:${server.address().port}/`); await tab.waitForFunction('window.S', { timeout: 60000 });
  const names = (await tab.evaluate(() => Object.keys(S.SCENES))).filter(n => !only.length || only.includes(n)), meshes = {};
  for (const n of names) { const { jpg, parts } = await tab.evaluate(k => S.draw(k, 480, 640), n); if (!n.startsWith('gap_')) await writeFile(path.join(OUT, `${n}.jpg`), Buffer.from(jpg.split(',')[1], 'base64')); if (/crate|cupboard|hole|missing/.test(n)) meshes[n] = parts; console.log(n); }
  if (!only.length) await writeFile(path.join(OUT, 'meshes.json'), JSON.stringify(meshes));
} finally { await browser.close(); server.close(); }
process.exit(bad);
