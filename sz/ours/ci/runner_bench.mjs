#!/usr/bin/env node
// GitHub-runner benchmark for the Segment Zero engine (prompt 1e): seconds per frame of one page at one render query on
// a GPU-less runner (Chrome on SwiftShader). Loads the page the way the pack's render.mjs does (same static server, same
// Chrome launch and flags, CHROME_PATH honoured, 1080x1920 viewport) and draws frames with the engine's own
// window.render(t) + window.grab(), so a frame costs what render.mjs pays for it (minus its ffmpeg pipe).
// Differences, all for measuring (the pack stays unedited):
//   - Puppeteer's 180 s protocol timeout and render.mjs's 120 s READY wait are off: a final frame on a runner can take
//     far longer, and render.mjs would die on it with a protocol error instead of a measurement.
//   - every motion-blur sub-frame call (ctx.render) is reported to this tool's own server with a synchronous beacon.
//     That counts SUBMITTED sub-frames only: Chrome queues the WebGL work and SwiftShader rasterises it when the frame is
//     read back (grab), so a frame's time sits in "grab" and a cut frame says nothing about how far the raster got
//     (smoke run 49126434069: submit 0.02-0.1 s, grab 4.8-21 s per frame).
//   - main.js draws the frame ?t= before READY, so the page load is a cold frame (shader compile included); the tool
//     loads at the first frame it times and records that cold load separately.
// Run from the workspace root (sz/ws):
//   node ../ours/ci/runner_bench.mjs <page> --count --q "<final query>" --json qc/bench/count.json
//       sub-frames per frame for the whole film with nothing drawn (ctx.render replaced by a counter, as
//       sz/ours/gpu/subframes.mjs does); picks a light, a mean and a heavy frame
//   node ../ours/ci/runner_bench.mjs <page> --stage final --q "<query>" --frames 0,33,123 [--counts qc/bench/count.json]
//        [--limit 7200] [--deadline <epoch s>] [--cold-only-after 1200] --json qc/bench/final.json
//       times the frames in the order given (light -> heavy); a frame past min(limit, deadline) is cut and its browser
//       killed, the heavier frames after it are marked not run; the JSON is rewritten after every frame
//   extra: --chrome-args "<flags>" (appended to the launch flags, e.g. another WebGL backend), --require-renderer <regex>
//          (stop before timing when the WebGL renderer string does not match), --save <dir> (keep each timed frame's JPEG),
//          --headful (a windowed Chrome, e.g. under xvfb-run, for GL backends that headless Chrome cannot open)
//   node ../ours/ci/runner_bench.mjs --probe --json qc/bench/probe.json [--chrome-args ...] [--headful]
//       seconds-long check of one Chrome flag set: a blank WebGL2 canvas, its unmasked renderer string and the errors;
//       no episode needed. Chrome's own stderr goes to this tool's stderr.
//   node ../ours/ci/runner_bench.mjs --summary qc/bench/*.json      markdown tables of the stage files
// Read-only measurement: it never writes a video.
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2), opt = {}, pos = [];
// values that are themselves Chrome flags ("--use-angle=vulkan ...") or may be empty: always take the next argument.
// (Without this, run 49144889716 read "--chrome-args --no-sandbox ..." as a bare switch and Chrome got none of the flags.)
const VALUE = new Set(['chrome-args', 'require-renderer']);
for (let i = 0; i < argv.length; i++) {
  const eq = argv[i].startsWith('--') ? argv[i].indexOf('=') : -1;
  if (eq > 2) opt[argv[i].slice(2, eq)] = argv[i].slice(eq + 1);
  else if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    opt[k] = VALUE.has(k) && i + 1 < argv.length ? argv[++i] : argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  } else pos.push(argv[i]);
}
const FPS = 30, ROOT = process.cwd();
const fmt = (v, d = 1) => v == null || Number.isNaN(v) ? '-' : (+v).toFixed(d);

// ---------------------------------------------------------------- summary (no browser)
if (opt.summary) {
  const files = [...(typeof opt.summary === 'string' ? [opt.summary] : []), ...pos].filter(f => f.endsWith('.json') && existsSync(f));
  const docs = files.map(f => JSON.parse(readFileSync(f, 'utf8')));
  const order = ['count', 'rough', 'mid', 'mid2', 'final'];
  docs.sort((a, b) => order.indexOf(a.stage) - order.indexOf(b.stage));
  const first = docs[0];
  if (!first) { console.log('no bench files'); process.exit(0); }
  console.log(`**${first.page}** · runner: ${first.host.nproc} vCPU (${first.host.cpu}), ${first.host.mem_gib} GiB RAM, ${first.host.node}`);
  const rend = docs.find(d => d.renderer)?.renderer;
  if (rend) console.log(`WebGL renderer: \`${rend}\``);
  const c = docs.find(d => d.stage === 'count');
  if (c) console.log(`\nfinal query \`${c.q}\`: ${c.frames} frames (${fmt(c.dur, 2)} s), sub-frames mean ${fmt(c.mean, 2)}, min ${c.min}, max ${c.max}; picked light ${c.pick.light} (${c.counts[c.pick.light]}), mean ${c.pick.mean} (${c.counts[c.pick.mean]}), heavy ${c.pick.heavy} (${c.counts[c.pick.heavy]}); count pass ${fmt(c.seconds)} s`);
  console.log('\n| stage | query | frame | sub-frames | status | s/frame | submit s | raster+grab s | xfer s | page load s | peak RAM GiB | note |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const d of docs.filter(x => x.stage !== 'count')) {
    for (const f of d.frames) {
      const s = f.status === 'ok' ? fmt(f.s) : f.status === 'timeout' ? `> ${fmt(f.limit_s / 3600, 2)} h` : '-';
      console.log(`| ${d.stage} | \`${d.q}\` | ${f.frame} | ${f.mbn ?? f.of ?? '-'}${f.status === 'timeout' ? ` (${f.subs_done} submitted)` : ''} | ${f.status}${f.cold ? ' (cold)' : ''} | ${s} | ${fmt(f.submit ?? f.draw, 2)} | ${fmt(f.grab, 2)} | ${fmt(f.xfer, 2)} | ${fmt(d.load?.ready_s)} | ${fmt(d.mem_peak_used_gib, 2)} | ${(f.note || '').replace(/\|/g, '/')} |`);
    }
  }
  process.exit(0);
}

// ---------------------------------------------------------------- browser
const page = pos[0];
const chromeExtra = () => typeof opt['chrome-args'] === 'string' ? opt['chrome-args'].split(' ').filter(Boolean) : [];
const CTX_FAIL = /WebGL context could not be created|Error creating WebGL context|could not create a WebGL/i;
if (opt.probe && opt.json) {
  // which WebGL the flag set gives, in seconds (the backends bench of run 49144889716 waited 1 h on a page with none)
  let pp;
  for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(process.cwd(), 'node_modules', 'puppeteer-core', ...p); if (!pp && existsSync(f)) try { pp = (await import(pathToFileURL(f).href)).default; } catch {} }
  const exe = process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : '/usr/bin/google-chrome';
  const out = { probe: opt.stage || 'probe', chrome: exe, headful: !!opt.headful, chrome_args: opt['chrome-args'] || '', renderer: null, vendor: null, version: null, errors: [] };
  const t0 = Date.now();
  try {
    const b = await pp.launch({ executablePath: exe, headless: !opt.headful, protocolTimeout: 60_000, dumpio: true,
      args: ['--ignore-gpu-blocklist', '--enable-gpu', '--no-first-run', ...chromeExtra()] });
    out.spawnargs = b.process()?.spawnargs?.slice(1) ?? null;
    const tab = await b.newPage();
    tab.on('console', m => { if (m.type() === 'error') out.errors.push(m.text()); });
    const r = await tab.evaluate(() => {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return null;
      const e = gl.getExtension('WEBGL_debug_renderer_info');
      return { renderer: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        vendor: e ? gl.getParameter(e.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR), version: gl.getParameter(gl.VERSION) };
    });
    if (r) Object.assign(out, r); else out.errors.push('no WebGL context');
    await Promise.race([b.close().catch(() => {}), new Promise(ok => setTimeout(ok, 5000))]);
    try { b.process()?.kill('SIGKILL'); } catch {}
  } catch (e) { out.errors.push(String(e).slice(0, 400)); }
  out.seconds = (Date.now() - t0) / 1000;
  await mkdir(path.dirname(path.resolve(opt.json)), { recursive: true });
  await writeFile(opt.json, JSON.stringify(out, null, 1));
  console.log(`probe ${out.probe}: renderer ${out.renderer} (${out.version}) in ${out.seconds.toFixed(1)} s${out.errors.length ? '; errors: ' + out.errors.join(' | ').slice(0, 300) : ''}`);
  process.exit(0);
}
if (!page || !opt.json) { console.error('usage: runner_bench.mjs <page> (--count | --stage <name> --frames a,b,c) --q "<query>" --json out.json'); process.exit(2); }
let puppeteer;
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
if (!puppeteer) { console.error('runner_bench: puppeteer-core not found in ' + ROOT); process.exit(2); }
const chrome = process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : '/usr/bin/google-chrome';
const flags = process.platform === 'win32' ? ['--use-angle=d3d11'] : process.platform === 'darwin' ? ['--use-angle=metal'] : [];   // as render.mjs
const host = { nproc: os.cpus().length, cpu: os.cpus()[0]?.model || '?', mem_gib: +(os.totalmem() / 2 ** 30).toFixed(1), node: process.version, platform: `${os.type()} ${os.release()}` };

// beacons from the page: one per finished motion-blur sub-frame
const subs = [];
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wav': 'audio/wav' };
const server = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/__szsub') { subs.push({ i: +u.searchParams.get('i'), n: +u.searchParams.get('n'), at: Date.now() }); r.writeHead(204, { 'Cache-Control': 'no-store' }); return r.end(); }
  try {
    const p = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b);
  } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));

// installed before the page's scripts: wraps ctx.render the moment main.js publishes window.SZ (before its first frame)
const hook = mode => {
  let v;
  for (const name of ['SZ', 'ORG']) Object.defineProperty(window, name, { configurable: true, enumerable: true, get() { return v; }, set(x) {
    if (v === x) return;
    v = x;
    try {
      const ctx = x.ctx, orig = ctx.render;
      if (mode === 'count') { window.__SZC = 0; ctx.render = () => { window.__SZC++; }; return; }
      ctx.render = function (...a) {
        const r = orig.apply(this, a);
        try { const q = new XMLHttpRequest(); q.open('GET', `/__szsub?i=${a[1] ?? 0}&n=${a[2] ?? 1}`, false); q.send(); } catch {}
        return r;
      };
    } catch (e) { window.__SZHOOK = String(e); }
  } });
};

let memMin = os.freemem();
const memTimer = setInterval(() => { memMin = Math.min(memMin, os.freemem()); }, 5000);
const peakUsed = () => +((os.totalmem() - Math.min(memMin, os.freemem())) / 2 ** 30).toFixed(2);
const race = (p, ms) => new Promise(res => {
  const tm = setTimeout(() => res({ status: 'timeout' }), Math.max(1, ms));
  p.then(v => { clearTimeout(tm); res({ status: 'ok', v }); }, e => { clearTimeout(tm); res({ status: 'error', err: String(e).slice(0, 400) }); });
});
const kill = async b => {
  try { b.process()?.kill('SIGKILL'); } catch {}
  await Promise.race([b.close().catch(() => {}), new Promise(r => setTimeout(r, 5000))]);
};

async function open(q, mode, t, ms) {
  const browser = await puppeteer.launch({ executablePath: chrome, headless: !opt.headful, protocolTimeout: 0,
    args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run', ...chromeExtra()] });
  const tab = await browser.newPage();
  tab.setDefaultTimeout(0);
  const errors = [];
  tab.on('pageerror', e => errors.push(String(e)));
  tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  tab.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`); });
  await tab.evaluateOnNewDocument(hook, mode);
  await tab.setViewport({ width: 1080, height: 1920 });
  subs.length = 0;
  const a = Date.now();
  await tab.goto(`http://127.0.0.1:${server.address().port}/${page}?${q}${t == null ? '' : `&t=${t.toFixed(6)}`}`, { waitUntil: 'domcontentloaded', timeout: 0 });
  // READY, or stop at once when the page reports it got no WebGL context (it would never get READY)
  let stopWatch;
  const noCtx = new Promise((_, no) => { const iv = setInterval(() => { if (errors.some(e => CTX_FAIL.test(e))) { clearInterval(iv); no(new Error('no WebGL context')); } }, 1000); stopWatch = () => clearInterval(iv); });
  noCtx.catch(() => {});
  const w = await race(Promise.race([tab.waitForFunction('window.READY === true', { timeout: 0, polling: 1000 }), noCtx]), ms);
  stopWatch();
  const loadSubs = subs.splice(0);
  return { browser, tab, errors, w, ready_s: (Date.now() - a) / 1000, loadSubs, a };
}

// per-sub-frame seconds from the beacons, the first measured from `start`
const subTimes = (list, start) => list.map((s, k) => +(((s.at - (k ? list[k - 1].at : start)) / 1000).toFixed(2)));

const res = { stage: opt.count ? 'count' : (opt.stage || 'frames'), page, q: opt.q || '', host, started: new Date().toISOString(), renderer: null, errors: [] };
const save = async () => { res.mem_peak_used_gib = peakUsed(); await mkdir(path.dirname(path.resolve(opt.json)), { recursive: true }); await writeFile(opt.json, JSON.stringify(res, null, 1)); };
const done = async (code = 0) => { clearInterval(memTimer); await save(); server.close(); process.exit(code); };
const rendererOf = tab => tab.evaluate(() => { const gl = window.SZ.ctx.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); }).catch(() => null);

if (opt.count) {
  // sub-frames per frame with nothing drawn
  const t0 = Date.now();
  const o = await open(res.q, 'count', 0, 30 * 60 * 1000);
  if (o.w.status !== 'ok' || o.errors.length) { res.errors = [...o.errors, o.w.err || o.w.status]; await kill(o.browser); console.error('count: page did not load: ' + res.errors.join(' | ')); await done(1); }
  const hookErr = await o.tab.evaluate(() => window.__SZHOOK || null);
  if (hookErr) { res.errors.push('hook: ' + hookErr); await kill(o.browser); await done(1); }
  const dur = await o.tab.evaluate(() => window.DUR), N = Math.round(dur * FPS);
  const counts = await o.tab.evaluate(N => { const out = []; for (let i = 0; i < N; i++) { window.__SZC = 0; window.render(i / 30); out.push(window.__SZC); } return out; }, N);
  await kill(o.browser);
  const mean = counts.reduce((x, y) => x + y, 0) / N, min = Math.min(...counts), max = Math.max(...counts);
  const light = counts.indexOf(min), heavy = counts.indexOf(max);
  const near = Math.min(...counts.map(x => Math.abs(x - mean)));
  const cand = counts.map((x, i) => [x, i]).filter(([x]) => Math.abs(x - mean) === near).map(([, i]) => i);
  let meanF = cand[Math.floor(cand.length / 2)];
  const pick = { light, mean: meanF, heavy };
  if (min === max) { pick.light = 0; pick.mean = Math.floor(N / 2); pick.heavy = N - 1; }   // every frame alike (the demo shot): spread them
  else if (pick.mean === light || pick.mean === heavy) pick.mean = cand.find(i => i !== light && i !== heavy) ?? Math.floor(N / 2);
  const hist = {}; for (const x of counts) hist[x] = (hist[x] || 0) + 1;
  Object.assign(res, { dur, frames: N, mean: +mean.toFixed(3), min, max, hist, pick, counts, seconds: (Date.now() - t0) / 1000 });
  console.log(`count ${page} ?${res.q}: ${N} frames, sub-frames mean ${mean.toFixed(2)} min ${min} max ${max}; pick ${JSON.stringify(pick)}`);
  await done(0);
}

// ---------------------------------------------------------------- timed frames
const frames = String(opt.frames || '').split(',').filter(Boolean).map(Number);
if (!frames.length) { console.error('--frames a,b,c needed'); process.exit(2); }
const counts = opt.counts && existsSync(opt.counts) ? JSON.parse(readFileSync(opt.counts, 'utf8')).counts : null;
const limitMs = +(opt.limit || 7200) * 1000, deadline = opt.deadline ? +opt.deadline * 1000 : Infinity;
const coldOnlyAfter = +(opt['cold-only-after'] || 1200);
const budget = () => Math.min(limitMs, deadline - Date.now() - 60_000);
res.frames = [];
res.limit_s = limitMs / 1000;
const notRun = (from, why) => { for (const f of frames.slice(from)) res.frames.push({ frame: f, status: 'not_run', note: why }); };
const line = f => console.log(`${res.stage} frame ${f.frame}: ${f.status}${f.cold ? ' (cold)' : ''} ${f.s != null ? f.s.toFixed(1) + ' s' : ''}${f.mbn ? `, ${f.mbn} sub-frames` : ''}${f.note ? ' — ' + f.note : ''}`);

if (budget() < 60_000) { notRun(0, 'job budget used up before this stage'); res.frames.forEach(line); await done(0); }
const lim0 = budget();
const o = await open(res.q, 'time', frames[0] / FPS, lim0);
res.load = { frame: frames[0], ready_s: +o.ready_s.toFixed(1), status: o.w.status, sub_s: subTimes(o.loadSubs, o.a), subs_done: o.loadSubs.length };
res.spawnargs = o.browser.process()?.spawnargs?.slice(1) ?? null;   // the flags Chrome really got
if (o.w.status !== 'ok' || o.errors.length) {
  const n = o.loadSubs[0]?.n ?? counts?.[frames[0]] ?? null, k = o.loadSubs.length;
  const f = { frame: frames[0], cold: true, status: o.w.status === 'ok' ? 'error' : o.w.status, limit_s: lim0 / 1000, subs_done: k, of: n,
    note: o.w.status === 'timeout' ? `page load (= this frame drawn cold) not done after ${(lim0 / 3600000).toFixed(2)} h (${k} of ${n ?? '?'} sub-frames submitted)`
      : (o.errors.join(' | ') || o.w.err || '').slice(0, 400) };
  res.errors = o.errors;
  res.frames.push(f); notRun(1, `frame ${frames[0]} already over the limit or failed`);
  res.frames.forEach(line); await kill(o.browser); await done(o.w.status === 'timeout' ? 0 : 1);
}
const hookErr = await o.tab.evaluate(() => window.__SZHOOK || null);
if (hookErr) { res.errors.push('hook: ' + hookErr); await kill(o.browser); await done(1); }
res.renderer = await rendererOf(o.tab);
res.chrome_args = typeof opt['chrome-args'] === 'string' ? opt['chrome-args'] : '';
console.log(`${res.stage}: ${page} ?${res.q} renderer ${res.renderer}; page load (frame ${frames[0]} cold) ${o.ready_s.toFixed(1)} s`);
await save();
if (typeof opt['require-renderer'] === 'string' && !new RegExp(opt['require-renderer'], 'i').test(res.renderer || '')) {
  notRun(0, `renderer is not /${opt['require-renderer']}/: ${res.renderer}`); res.frames.forEach(line); await kill(o.browser); await done(0);
}

for (let k = 0; k < frames.length; k++) {
  const f = frames[k];
  if (k === 0 && o.ready_s > coldOnlyAfter) {
    // a long cold frame: shader compile is a small part of it; the warm repeat would only spend the budget again
    const r = { frame: f, status: 'ok', cold: true, s: +o.ready_s.toFixed(1), mbn: o.loadSubs[0]?.n ?? null, sub_s: res.load.sub_s,
      note: `cold: page load + shader compile included (warm repeat skipped, load > ${coldOnlyAfter} s)` };
    res.frames.push(r); line(r); await save(); continue;
  }
  const ms = budget();
  if (ms < 60_000) { notRun(k, 'job budget used up'); break; }
  subs.length = 0;
  const a = Date.now();
  const p = o.tab.evaluate(t => {
    window.MBN = 1;
    const a = performance.now(); window.render(t); const b = performance.now();
    const u = window.grab(); const c = performance.now();
    return { submit: (b - a) / 1000, grab: (c - b) / 1000, mbn: window.MBN, u };
  }, f / FPS);
  const w = await race(p, ms);
  const got = subs.splice(0);
  if (w.status !== 'ok') {
    const n = got[0]?.n ?? counts?.[f] ?? null, kk = got.length, el = (Date.now() - a) / 1000;
    const r = { frame: f, status: w.status, limit_s: ms / 1000, subs_done: kk, of: n, sub_s: subTimes(got, a),
      note: w.status === 'timeout' ? `cut at ${(ms / 3600000).toFixed(2)} h (${kk} of ${n ?? '?'} sub-frames submitted, ${el.toFixed(0)} s)` : w.err };
    res.frames.push(r); line(r);
    notRun(k + 1, `frame ${f} already over the limit or failed`);
    await kill(o.browser); await done(w.status === 'timeout' ? 0 : 1);
  }
  const total = (Date.now() - a) / 1000, v = w.v;
  const r = { frame: f, status: 'ok', s: +total.toFixed(2), submit: +v.submit.toFixed(2), grab: +v.grab.toFixed(3), xfer: +Math.max(0, total - v.submit - v.grab).toFixed(3),
    mbn: v.mbn, jpeg_kb: Math.round(v.u.length * 3 / 4 / 1024), sub_s: subTimes(got, a) };
  if (typeof opt.save === 'string') { await mkdir(opt.save, { recursive: true }); r.jpeg = path.join(opt.save, `f${String(f).padStart(5, '0')}.jpg`); await writeFile(r.jpeg, Buffer.from(v.u.split(',')[1], 'base64')); }
  res.frames.push(r); line(r); await save();
}
await kill(o.browser);
await done(0);
