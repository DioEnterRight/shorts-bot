#!/usr/bin/env node
// look_probe.mjs: the look of a film for pipeline/look.py: small frames without captions, and the camera's path and framing read from the scene.
//   node ../ours/tools/look_probe.mjs episodes/<slug>/index.html --dir qc/<slug>/look_probe [--fps 6] [--s .2]      (from sz/ws)
// Writes f_0000.jpg … and scene.json { fps, dur, path: { dolly, arc, crane, lens, slide, late }, framing: { dist, eye, fov, az, head }, staging: { people, animals, spread, rise, travel, passes } }: path = from the end of the hook (1 s) to the
// last frame around the subjects (dolly = change of distance, 1 = doubled; arc in degrees; crane in m; lens in degrees; slide = the look point's sideways travel in m;
// late = how much of the move lies in the second half, less .5), framing = the median over the film (distance m, camera height over the heads m, lens, side angle, head share of the frame).
import http from 'node:http';
import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const argv = process.argv.slice(2), page = argv[0], opt = {}; for (let i = 1; i < argv.length; i += 2) opt[argv[i].slice(2)] = argv[i + 1];
if (!page || !opt.dir) { console.error('usage: look_probe.mjs episodes/<slug>/index.html --dir <folder> [--fps 6] [--s .2]'); process.exit(2); }
const ROOT = process.cwd(), FPS = +(opt.fps || 6), DIR = path.resolve(opt.dir);
let puppeteer; for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
if (!puppeteer) puppeteer = (await import('puppeteer-core')).default;
const chrome = process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : (process.platform === 'win32' ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'))
  : process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'] : ['/usr/bin/google-chrome', '/usr/bin/chromium']).find(existsSync);
if (!chrome) { console.error('Chrome not found; set CHROME_PATH.'); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const server = http.createServer(async (q, r) => { try { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const flags = process.platform === 'darwin' ? ['--use-angle=metal'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : [];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run'] });
let code = 0;
try {
  const tab = await browser.newPage(), errors = []; tab.on('pageerror', e => errors.push(String(e)));
  await tab.setViewport({ width: 1080, height: 1920 });
  await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?s=${opt.s || .2}&nocap=1`);
  await tab.waitForFunction('window.READY === true', { timeout: 240000 }).catch(() => errors.push('timeout waiting for READY'));
  if (errors.length) throw new Error(errors.join('\n'));
  await rm(DIR, { recursive: true, force: true }); await mkdir(DIR, { recursive: true });
  const dur = await tab.evaluate('window.DUR'), n = Math.floor(dur * FPS), rows = [];
  for (let i = 0; i < n; i++) { const t = i / FPS;
    const o = await tab.evaluate(t => { window.render(t); const c = document.createElement('canvas'); c.width = 216; c.height = 384; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      for (const q of [...document.querySelectorAll('canvas')].sort((a, b) => (+a.style.zIndex || 0) - (+b.style.zIndex || 0))) g.drawImage(q, 0, 0, 216, 384);
      const a = (window.ORG || window.ORG) && (window.ORG || window.ORG).api, C = a && a.camAt ? Array.from(a.camAt(t)) : null, Q = a && a.subjects ? a.subjects(t) : null; return { jpg: c.toDataURL('image/jpeg', .92), C, S: Q && Q.map(s => s.head), F: Q && Q.map(s => s.feet), N: Q && Q.map(s => s.name), H: a && a.holds ? a.holds(t) : null, G: a && a.ground }; }, t);
    await writeFile(path.join(DIR, `f_${String(i).padStart(4, '0')}.jpg`), Buffer.from(o.jpg.split(',')[1], 'base64')); rows.push({ t, C: o.C, S: o.S, F: o.F, N: o.N, H: o.H, G: o.G }); }
  const out = { fps: FPS, dur }, R = rows.filter(r => r.C && r.S && r.S.length);
  if (R.length > 4) {
    const med = a => [...a].sort((x, y) => x - y)[a.length >> 1], R1 = R.filter(r => r.t >= 1), c0 = [0, 1, 2].map(k => med(R.map(r => r.S.reduce((s, h) => s + h[k], 0) / r.S.length)));   // the subjects' place over the film
    const f = r => { const dx = r.C[0] - c0[0], dy = r.C[1] - c0[1], dz = r.C[2] - c0[2]; return { d: Math.hypot(dx, dz), full: Math.hypot(dx, dy, dz), y: dy, a: Math.atan2(dz, dx) * 180 / Math.PI, fov: r.C[6], l: [r.C[3], r.C[5]] }; };
    const wrap = a => ((a + 540) % 360) - 180, F = R1.map(f), A = F[0], B = F[F.length - 1], M = F[F.length >> 1];
    // the line between the two people: side angle 0 = the camera square to it
    const s = R[0].S, line = s.length > 1 ? Math.atan2(s[1][2] - s[0][2], s[1][0] - s[0][0]) * 180 / Math.PI : 0, side = q => { let a = wrap(q.a - line - 90); return Math.abs(a) > 90 ? wrap(a + 180) : a; };
    const go = (p, q) => Math.abs(Math.log(q.d / p.d)) + Math.abs(wrap(q.a - p.a)) / 40 + Math.abs(q.y - p.y) / 2 + Math.abs(q.fov - p.fov) / 30, g1 = go(A, M), g2 = go(M, B);
    const ux = Math.cos(line * Math.PI / 180), uz = Math.sin(line * Math.PI / 180);
    out.path = { dolly: Math.log2(B.full / A.full), arc: wrap(B.a - A.a), crane: B.y - A.y, lens: B.fov - A.fov, slide: (B.l[0] - A.l[0]) * ux + (B.l[1] - A.l[1]) * uz, late: g2 / Math.max(1e-6, g1 + g2) - .5 };
    out.framing = { dist: med(F.map(q => q.full)), eye: med(F.map(q => q.y)), fov: med(F.map(q => q.fov)), az: med(F.map(side)), head: med(F.map(q => .52 / (2 * q.full * Math.tan(q.fov * Math.PI / 360)))) };
    // the staging: who is in the picture (heads in the frame), animals among them, how far apart, how high somebody gets, how far they go, how often the thing changes hands
    const pr = (C, q) => { const f = [C[3] - C[0], C[4] - C[1], C[5] - C[2]], L = Math.hypot(...f), z = f.map(v => v / L), xl = Math.hypot(z[0], z[2]) || 1, x = [-z[2] / xl, 0, z[0] / xl], y = [x[1] * z[2] - x[2] * z[1], x[2] * z[0] - x[0] * z[2], x[0] * z[1] - x[1] * z[0]], d = [q[0] - C[0], q[1] - C[1], q[2] - C[2]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], w = dt(d, z), k = Math.tan(C[6] * Math.PI / 360) * w; return w > .1 && Math.abs(dt(d, x)) < k * 9 / 16 && Math.abs(dt(d, y)) < k; };
    const animal = n => /dog|cat|horse|cow|goat|pig|bird|sheep/i.test(n), mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length), seen = R.map(r => r.S.map((h, i) => pr(r.C, h) ? i : -1).filter(i => i >= 0)), dist = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), nS = R[0].S.length;
    out.staging = { people: mean(R.map((r, k) => seen[k].filter(i => !animal(r.N[i])).length)), animals: mean(R.map((r, k) => seen[k].filter(i => animal(r.N[i])).length)), spread: mean(R.map((r, k) => Math.max(0, ...seen[k].flatMap(i => seen[k].map(j => dist(r.S[i], r.S[j])))))),
      rise: R[0].G == null ? 0 : Math.max(0, ...R.flatMap(r => r.F.map(f => f[1] - r.G))), travel: mean(Array.from({ length: nS }, (_, i) => Math.max(...R.map(r => dist(r.F[i], R[0].F[i]))))), passes: R.reduce((n, r, k) => n + (k && r.H !== R[k - 1].H ? 1 : 0), 0) };
    for (const k of ['path', 'framing', 'staging']) for (const j in out[k]) out[k][j] = Math.round(out[k][j] * 1000) / 1000;
  }
  await writeFile(path.join(DIR, 'scene.json'), JSON.stringify(out, null, 1)); console.log(`look_probe: ${n} frames, ${JSON.stringify({ path: out.path, framing: out.framing, staging: out.staging })}`);
} catch (e) { console.error(String(e.stack || e)); code = 1; }
await browser.close(); server.close(); process.exit(code);
