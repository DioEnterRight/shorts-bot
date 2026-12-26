#!/usr/bin/env node
// Shard renderer of the `github` render backend (prompt 1e2): renders whole Segment Zero films on free GitHub runners
// with a CPU rasteriser, one frame range per job, frames written one by one so a cut job keeps what it finished.
// Same page path as the pack's render.mjs (same static server, Chrome, 1080x1920 viewport, window.render(t) +
// window.grab()), the pack unedited. Differences, all outside the pack:
//   - Puppeteer's protocol timeout and the READY wait are off (a FULL final frame on a runner takes minutes);
//   - the rasteriser is chosen and checked: --backend swiftshader | lavapipe | warp | metal (the WebGL renderer string must
//     match, or the shard stops before drawing anything);
//   - sz/ours/ci/fingerprint.js is injected: every frame gets a scene key (hash of everything reaching the GPU in each
//     sub-frame + the captions/dissolves drawn over it), the frame cache's key;
//   - the frame drawn at page load (main.js draws ?t= before READY) is grabbed instead of drawn again.
// Per frame it writes f<frame>.jpg (the engine's grab() JPEG, the video frame), a line in manifest.jsonl
// { frame, key, n (sub-frames), s, jpg_sha, raw_sha (SHA-256 of the composited RGBA, the exact picture) } and, with
// --mask, m<frame>.pgm: the sky mask at 270x480 (the post's own depth >= post.P.skyD, from a probe pass after the grab).
// shard.json: renderer string, capability report, Chrome / Mesa / CPU / image versions (the shard fingerprint).
// Run from the workspace root (sz/ws):
//   node ../ours/ci/film_render.mjs <page> --backend lavapipe --q "<query>" --frames 0-130 --out qc/shard0 [--mask]
//        [--deadline <epoch s>] [--limit <s per frame>] [--keys-only]
//   node ../ours/ci/film_render.mjs <page> --census --q "<query>" --frames all --json qc/census.json
//       scene keys + sub-frame counts for the frames, nothing drawn (ctx.render replaced by the fingerprint)
//   node ../ours/ci/film_render.mjs --caps --backend lavapipe --json qc/caps.json        capability report only
//   node ../ours/ci/film_render.mjs <page> --backend X --q Q --frames a,b --out d --repeat   draws the frames, reloads the
//       page, draws them again: raw_sha must be equal (determinism, two page loads in one job)
import http from 'node:http';
import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { watch as watchLane } from './lane.mjs';

const argv = process.argv.slice(2), opt = {}, pos = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) { const k = argv[i].slice(2); opt[k] = argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
  else pos.push(argv[i]);
}
const FPS = 30, ROOT = process.cwd(), HERE = path.dirname(fileURLToPath(import.meta.url));
const sha = b => createHash('sha256').update(b).digest('hex');
const BACKENDS = {
  // flags as 1e measured them (run 49173611553); the renderer string must match before a frame is drawn
  swiftshader: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'], re: /SwiftShader/i },
  lavapipe: { args: ['--disable-gpu-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--disable-vulkan-surface'], re: /llvmpipe/i },
  warp: { args: ['--use-gl=angle', '--use-angle=d3d11-warp'], re: /Basic Render|WARP|Microsoft/i },
  metal: { args: ['--use-angle=metal'], re: /Apple|Metal/i },
  native: { args: [], re: /./ },
};
const backend = BACKENDS[opt.backend || 'swiftshader'];
if (!backend) { console.error('unknown --backend ' + opt.backend); process.exit(2); }
let puppeteer;
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
if (!puppeteer) { console.error('film_render: puppeteer-core not found in ' + ROOT); process.exit(2); }
// on a runner only the pinned build (renderer_setup.sh): the image's own Chrome changes under us every few weeks
if (process.env.GITHUB_ACTIONS && !(process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH))) { console.error('film_render: CHROME_PATH (the pinned Chrome) is not set'); process.exit(2); }
const chrome = process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH
  : ['/usr/bin/google-chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync);
const extra = typeof opt['chrome-args'] === 'string' ? opt['chrome-args'].split(' ').filter(Boolean) : [];
const launch = () => puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 0,
  args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-gpu', '--no-first-run', ...backend.args, ...extra] });

// ---- capability report: what the engine asks of WebGL, read on a blank canvas of the same browser ----
const capsIn = () => {
  const c = document.createElement('canvas'), gl = c.getContext('webgl2');
  if (!gl) return { webgl2: false };
  const e = gl.getExtension('WEBGL_debug_renderer_info'), an = gl.getExtension('EXT_texture_filter_anisotropic');
  const P = (s, p) => { const f = gl.getShaderPrecisionFormat(s, p); return f ? [f.rangeMin, f.rangeMax, f.precision] : null; };
  const exts = gl.getSupportedExtensions() || [];
  // effective values: what the engine gets for what it asks (s=2 targets 2160x3840, 8192 shadow map, anisotropy 8, 4x MSAA half-float)
  const maxSamples = gl.getParameter(gl.MAX_SAMPLES), maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE), maxRB = gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), vp = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const aniso = an ? gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
  let rgba16fMsaa = null; try { rgba16fMsaa = Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || []); } catch {}
  const hp = P(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), vhp = P(gl.VERTEX_SHADER, gl.HIGH_FLOAT);
  return {
    webgl2: true, renderer: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), vendor: e ? gl.getParameter(e.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
    version: gl.getParameter(gl.VERSION), glsl: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
    raw: { MAX_SAMPLES: maxSamples, MAX_TEXTURE_SIZE: maxTex, MAX_RENDERBUFFER_SIZE: maxRB, MAX_VIEWPORT_DIMS: Array.from(vp), MAX_ANISOTROPY: aniso,
      MAX_VERTEX_TEXTURE_IMAGE_UNITS: gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS), MAX_TEXTURE_IMAGE_UNITS: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS),
      MAX_DRAW_BUFFERS: gl.getParameter(gl.MAX_DRAW_BUFFERS), MAX_VARYING_VECTORS: gl.getParameter(gl.MAX_VARYING_VECTORS), MAX_FRAGMENT_UNIFORM_VECTORS: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS),
      MAX_VERTEX_UNIFORM_VECTORS: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS), RGBA16F_SAMPLES: rgba16fMsaa, frag_highp: hp, vert_highp: vhp, extensions: exts.length },
    effective: {
      webgl2: true,
      highp_frag: !!hp && hp[2] >= 23, highp_vert: !!vhp && vhp[2] >= 23,
      msaa_samples: Math.min(4, maxSamples, ...(rgba16fMsaa && rgba16fMsaa.length ? [Math.max(...rgba16fMsaa)] : [])),
      half_float_target: exts.includes('EXT_color_buffer_float') || exts.includes('EXT_color_buffer_half_float'),
      float_linear: exts.includes('OES_texture_float_linear'),
      shadow_map_8192: maxTex >= 8192 && maxRB >= 8192,
      target_3840: maxRB >= 3840 && vp[0] >= 3840 && vp[1] >= 3840 && maxTex >= 3840,
      anisotropy: Math.min(8, aniso),
      vertex_textures_4: gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) >= 4,
      depth_texture: true,
    },
  };
};
const sh = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const hostInfo = () => ({
  platform: `${os.type()} ${os.release()} ${os.arch()}`, cpu: os.cpus()[0]?.model || '?', nproc: os.cpus().length, mem_gib: +(os.totalmem() / 2 ** 30).toFixed(1), node: process.version,
  image: process.env.ImageOS ? `${process.env.ImageOS} ${process.env.ImageVersion || ''}`.trim() : null, runner_os: process.env.RUNNER_OS || null, runner_arch: process.env.RUNNER_ARCH || null,
  mesa: process.platform === 'linux' ? sh('dpkg-query', ['-W', '-f=${Version}', 'mesa-vulkan-drivers']) : null,
  lp_threads: process.env.LP_NUM_THREADS || null, vk_icd: process.env.VK_ICD_FILENAMES || null,
});
async function caps(browser) { const tab = await browser.newPage(); try { return await tab.evaluate(capsIn); } finally { await tab.close().catch(() => {}); } }

if (opt.caps) {
  const b = await launch(); const out = { backend: opt.backend || 'swiftshader', chrome, chrome_version: await b.version(), host: hostInfo(), caps: await caps(b) };
  await b.close().catch(() => {});
  out.renderer_ok = backend.re.test(out.caps.renderer || '');
  await mkdir(path.dirname(path.resolve(opt.json)), { recursive: true }); await writeFile(opt.json, JSON.stringify(out, null, 1));
  console.log(`caps ${out.backend}: ${out.caps.renderer} ok=${out.renderer_ok} ${JSON.stringify(out.caps.effective)}`);
  process.exit(out.renderer_ok ? 0 : 3);
}

const page = pos[0];
if (!page || !(opt.out || opt.json)) { console.error('usage: film_render.mjs <page> --backend B --q Q --frames a-b --out dir | --census --json f'); process.exit(2); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wav': 'audio/wav' };
const server = http.createServer(async (q, r) => {
  try {
    const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b);
  } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const FP = await readFile(path.join(HERE, 'fingerprint.js'), 'utf8');
// every rasteriser but SwiftShader gets SwiftShader's sin() / cos() (glsl_sin.js); --own-sin = off, for the proof
const GLSL = (opt.backend || 'swiftshader') === 'swiftshader' || opt['own-sin'] ? null : await readFile(path.join(HERE, 'glsl_sin.js'), 'utf8');
const T0 = (() => { const m = /(?:^|&)t0=([0-9.]+)/.exec(opt.q || ''); return m ? +m[1] : 0; })();

async function open(mode, t) {
  const browser = await launch();
  const tab = await browser.newPage(); tab.setDefaultTimeout(0);
  const errors = [];
  tab.on('pageerror', e => errors.push(String(e)));
  tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  tab.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`); });
  await tab.evaluateOnNewDocument(`window.__SZMODE=${JSON.stringify(mode)};window.__SZT0=${T0};`);
  if (GLSL) await tab.evaluateOnNewDocument(GLSL);
  if (opt.debug) await tab.evaluateOnNewDocument(`window.__SZDEBUG=${+opt.debug || 1};`);   // --debug: per-step key trace (fingerprint.js DBG) per frame, written as dbg<pass><frame>.json
  // --nofp: no fingerprint at all (control: the picture with the tool's hooks vs without), a stub keeps the frame calls
  if (opt.nofp && mode === 'render') await tab.evaluateOnNewDocument('window.__SZFP={beginFrame(){},endFrame(){return {subs:[],extra:[],noReuse:["nofp"],fp_s:0}},seenTypes:new Set(),errors:[],prof:{}};');
  else await tab.evaluateOnNewDocument(FP);
  await tab.setViewport({ width: 1080, height: 1920 });
  const a = Date.now();
  await tab.goto(`http://127.0.0.1:${server.address().port}/${page}?${opt.q || ''}${t == null ? '' : `&t=${t.toFixed(6)}`}`, { waitUntil: 'domcontentloaded', timeout: 0 });
  await tab.waitForFunction('window.READY === true || !!window.__SZHOOK', { timeout: 0, polling: 500 });
  const hook = await tab.evaluate(() => window.__SZHOOK || null);
  if (hook) errors.push('hook: ' + hook);
  return { browser, tab, errors, load_s: (Date.now() - a) / 1000 };
}
const kill = async b => { try { b.process()?.kill('SIGKILL'); } catch {} await Promise.race([b.close().catch(() => {}), new Promise(r => setTimeout(r, 5000))]); };
const parseFrames = (s, N) => {
  if (!s || s === 'all') return Array.from({ length: N }, (_, i) => i);
  return String(s).split(',').flatMap(p => { const m = /^(\d+)-(\d+)$/.exec(p); return m ? Array.from({ length: +m[2] - +m[1] + 1 }, (_, i) => +m[1] + i) : [+p]; });
};
// frame key: the ordered sub-frame hashes + the frame's 2D extras + the query (the renderer is added by the planner)
const keyOf = (rec, q) => sha(JSON.stringify({ q, subs: rec.subs, extra: rec.extra }));

// ---- census: scene keys for frames, nothing drawn (--count: sub-frame counts only, no keys: the cheap planning pass) ----
if (opt.census || opt.count) {
  const t0 = Date.now();
  // history: a puppet card's canvas keeps 2D context state from the frame drawn before it (figure.js resizes the canvas,
  // which resets that state, only when the on-screen size step changes), so a frame's picture can depend on the frame
  // drawn last. Every frame f > 0 is therefore drawn right after frame f - 1 (a lead-in draw when the list jumps), and
  // the frames before that are replayed undrawn (see replay): keys and pictures are those of one contiguous render.
  const o = await open(opt.count ? 'count' : 'census', 0);   // always from the film's start, like the render's replay
  if (o.errors.length) { console.error('census: page errors: ' + o.errors.join(' | ')); await kill(o.browser); server.close(); process.exit(1); }
  const N = Math.round((await o.tab.evaluate(() => window.DUR)) * FPS);
  const frames = [...new Set(parseFrames(opt.frames, N))].sort((a, b) => a - b);   // frame 0 only ever as the load frame
  const out = await o.tab.evaluate(fr => { const res = [], want = new Set(fr), last = fr.length ? fr[fr.length - 1] : -1;
    for (let f = 0; f <= last; f++) {   // every frame up to the last one asked for, in order: keys are those of one contiguous render
      if (f > 0) { window.__SZFP.beginFrame(); window.render(f / 30); }   // frame 0: the load draw is its record
      const r = window.__SZFP.endFrame(f / 30); if (want.has(f)) res.push({ f, ...r }); }
    return { res, types: [...window.__SZFP.seenTypes], errors: window.__SZFP.errors, prof: window.__SZFP.prof }; }, frames);
  await kill(o.browser);
  const rows = out.res.map(r => ({ frame: r.f, key: opt.count ? null : keyOf(r, opt.q || ''), n: r.subs.length, noreuse: r.noReuse }));
  const doc = { mode: opt.count ? 'count' : 'census', page, q: opt.q || '', frames: N, seconds: (Date.now() - t0) / 1000, prof: out.prof, unknown_types: out.types, errors: out.errors, rows };
  await mkdir(path.dirname(path.resolve(opt.json)), { recursive: true }); await writeFile(opt.json, JSON.stringify(doc));
  const nr = rows.filter(r => r.noreuse.length);
  console.log(`census ${page}: ${rows.length} frames in ${doc.seconds.toFixed(0)} s, ${new Set(rows.map(r => r.key)).size} distinct keys, ${nr.length} no-reuse` +
    `${nr.length ? ' (' + [...new Set(nr.flatMap(r => r.noreuse))].slice(0, 6).join('; ') + ')' : ''}${out.types.length ? '; unknown types: ' + out.types.join(',') : ''}`);
  server.close(); process.exit(0);
}

// ---- render ----
const OUT = path.resolve(opt.out); await mkdir(OUT, { recursive: true });
const deadline = opt.deadline ? +opt.deadline * 1000 : Infinity, limitMs = +(opt.limit || 7200) * 1000;
const done = new Set(existsSync(path.join(OUT, 'manifest.jsonl')) ? readFileSync(path.join(OUT, 'manifest.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).frame) : []);
const resumed = done.size > 0;
const engineV = (() => { try { return readFileSync(path.join(ROOT, 'engine', 'VERSION'), 'utf8').trim(); } catch { return null; } })();
const HISTORY = 'replay-1';
const shard = { resumed, history: opt.load === 'prev' ? 'prev' : HISTORY, nofp: !!opt.nofp, page, q: opt.q || '', backend: opt.backend || 'swiftshader', arm: opt.arm || opt.backend || 'swiftshader', label: opt.label || null, engine: engineV, cft_zip_sha256: process.env.CFT_ZIP_SHA256 || null, frames_asked: opt.frames, started: new Date().toISOString(), host: hostInfo(), chrome, errors: [], loads: [] };
// a re-run with nothing left to draw never opens the film's page: what drew the frames it keeps is in the first try's record
if (resumed) try { const b = JSON.parse(readFileSync(path.join(OUT, 'shard.json'), 'utf8')); for (const k of ['renderer', 'glsl']) if (b[k] !== undefined) shard[k] = b[k]; } catch {}
const saveShard = () => writeFile(path.join(OUT, 'shard.json'), JSON.stringify(shard, null, 1));
// in-page: composite exactly as grab() does, then SHA-256 of the RGBA (the picture before JPEG)
const grabFrame = async (tab, mask) => tab.evaluate(async (mask) => {
  window.__SZFP?.pause?.(true);   // the grab's own 2D drawing is not part of any frame's key
  try {
  const u = window.grab();
  const O = document.createElement('canvas'); O.width = 1080; O.height = 1920;
  const g = O.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, 1080, 1920);
  const cs = [...document.querySelectorAll('canvas')].filter(c => c !== O).sort((a, b) => (+a.style.zIndex || 0) - (+b.style.zIndex || 0));
  for (const c of cs) g.drawImage(c, 0, 0, 1080, 1920);
  const raw = new Uint8Array(await crypto.subtle.digest('SHA-256', g.getImageData(0, 0, 1080, 1920).data));
  let m = null;
  if (mask) {   // sky mask from the post's own depth (>= skyD = sky), probe pass into a small target, after the frame is grabbed
    const THREE = await import('three'), ctx = window.SZ.ctx, R = ctx.renderer, dt = ctx.post.scene.depthTexture, W = 270, H = 480;
    const rt = new THREE.WebGLRenderTarget(W, H), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const mat = new THREE.ShaderMaterial({ uniforms: { tD: { value: dt }, skyD: { value: ctx.post.P.skyD } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: 'precision highp float; varying vec2 vUv; uniform sampler2D tD; uniform float skyD; void main(){ float s = step(skyD, texture2D(tD, vUv).x); gl_FragColor = vec4(s, s, s, 1.); }' });
    sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
    const prev = R.getRenderTarget(), au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
    R.setRenderTarget(rt); R.render(sc, cam); const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); R.setRenderTarget(prev); R.shadowMap.autoUpdate = au;
    rt.dispose(); mat.dispose();
    const b = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b[(H - 1 - y) * W + x] = px[(y * W + x) * 4];   // GL rows bottom-up -> top-down
    let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); m = btoa(s);
  }
  return { u, raw: Array.from(raw, x => x.toString(16).padStart(2, '0')).join(''), m, n: window.MBN || 1 };
  } finally { window.__SZFP?.pause?.(false); }
}, !!mask);

// A frame's picture depends on the frames before it, not only on t: a figure that is hidden at the page's load time has
// never been posed, so its shadow parts stay at the origin, full size, and cast a ghost shadow (golden-spike 109-117,
// run 49331793204: shards starting at 109 and at 104 drew different shadows). So every page loads at the film's start and
// the frames before a drawn run are REPLAYED: their scene updates run (poses, 2D cards, preRender hooks), nothing is
// drawn. A shard then has the history of one contiguous render, whatever its first frame. --load prev = the old way
// (load at f - 1, no replay), kept for the proof.
// HISTORY is written to shard.json and is part of the cache's renderer fingerprint (pipeline/github_render.py HISTORY):
// frames drawn under another history rule are never reused. Bump both when the rule changes.
const loadAt = f => (opt.load === 'prev' ? Math.max(0, f - 1) : 0);
const replay = (tab, from, to) => (opt.load === 'prev' || to < from ? 0 : tab.evaluate((from, to) => {   // frames from..to, updates only
  const a = performance.now(), ctx = window.SZ.ctx, own = ctx.render;
  ctx.render = function (t) {   // ctx.render's own steps up to the draw (core/stage.js)
    ctx.U.time.value = t; ctx.post.P.time = t; ctx.post.P.waterY = -1e3;
    ctx.camera.updateMatrixWorld(); for (const f of ctx.preRender) f(t); ctx.scene.updateMatrixWorld();
  };
  try { for (let g = from; g <= to; g++) window.render(g / 30); } finally { ctx.render = own; }
  return (performance.now() - a) / 1000;
}, from, to));

// --lane N: give the slot back when the kit farm renders or another job waits (lane.mjs), mid-frame if need be
let laneStop = null; const laneClosed = new Promise(r => { if (opt.lane !== undefined) watchLane(why => { laneStop = why; r('lane'); }); });

async function renderPass(frames, tag = '') {
  const results = [];
  let o = null, loaded = null, fresh0 = false;
  const todo = frames.filter(f => !done.has(f) || tag);
  if (!todo.length) return results;
  for (let k = 0; k < todo.length; k++) {
    const f = todo[k];
    if (laneStop) { shard.stopped = `lane: ${laneStop} (before frame ${f})`; break; }
    if (Date.now() > deadline - 90_000) { shard.stopped = `deadline before frame ${f}`; break; }
    if (o && f === 0) { await kill(o.browser); o = null; }   // frame 0 has no frame before it: always the load frame of a fresh page
    if (!o) {
      const op = open('render', loadAt(f) / FPS); op.catch(() => {});   // see loadAt; frame 0 is always the load frame itself
      o = await Promise.race([op, laneClosed]);
      if (o === 'lane') { o = null; shard.stopped = `lane: ${laneStop} (page load)`; break; }   // the browser ends with the process
      const rend = await o.tab.evaluate(() => { const gl = window.SZ.ctx.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); }).catch(() => null);
      shard.glsl = await o.tab.evaluate(() => window.__SZGLSL || null);
      shard.renderer = rend; shard.chrome_version = await o.browser.version();
      shard.loads.push({ frame: loadAt(f), load_s: +o.load_s.toFixed(1), tag });
      if (!backend.re.test(rend || '')) { shard.errors.push(`renderer is not ${backend.re}: ${rend}`); await saveShard(); await kill(o.browser); server.close(); process.exit(3); }
      if (o.errors.length) { shard.errors.push(...o.errors); await saveShard(); await kill(o.browser); server.close(); process.exit(1); }
      loaded = loadAt(f); fresh0 = f === 0;
    }
    if (f > 0 && loaded < f - 1) {
      const rp = Promise.resolve(replay(o.tab, loaded + 1, f - 2)); rp.catch(() => {});
      const r_s = await Promise.race([rp, laneClosed]);   // minutes long late in a film: the slot must not wait for it
      if (r_s === 'lane') { shard.stopped = `lane: ${laneStop} (replay before frame ${f})`; await kill(o.browser); o = null; break; }
      if (r_s) shard.loads.push({ replay: `${loaded + 1}-${f - 2}`, s: +r_s.toFixed(1), tag });
    } else if (loaded > f - 1 && f > 0 && opt.load !== 'prev') { await kill(o.browser); o = null; k--; continue; }   // going back: a fresh page
    const a = Date.now();
    const atLoad = fresh0 && f === 0; fresh0 = false;   // frame 0 drawn by the load itself: grabbed, not drawn again
    const job = o.tab.evaluate(async (f, atLoad, last) => {
      const FPx = window.__SZFP;
      let lead = 0;
      if (!atLoad) { if (f > 0 && last !== f - 1) { const a = performance.now(); FPx.beginFrame(); window.render((f - 1) / 30); window.SZ.ctx.renderer.getContext().finish(); lead = (performance.now() - a) / 1000; } FPx.beginFrame(); window.render(f / 30); }
      return { ...FPx.endFrame(f / 30), lead, dbg: window.__SZDEBUG ? FPx.debug.splice(0) : undefined };
    }, f, atLoad, loaded);
    const tm = new Promise(r => setTimeout(() => r('timeout'), Math.max(1000, Math.min(limitMs, deadline - Date.now() - 60_000))));
    job.catch(() => {});   // a killed page rejects this promise after the race is over
    const rec = await Promise.race([job, tm, laneClosed]);
    if (rec === 'lane') { shard.stopped = `lane: ${laneStop} (in frame ${f})`; await kill(o.browser); o = null; break; }
    if (rec === 'timeout') { shard.stopped = `frame ${f} over the time limit`; await kill(o.browser); o = null; break; }
    const gp = grabFrame(o.tab, !!opt.mask); gp.catch(() => {});
    const g = await Promise.race([gp, laneClosed]);   // the read-back can take minutes too
    if (g === 'lane') { shard.stopped = `lane: ${laneStop} (reading frame ${f})`; await kill(o.browser); o = null; break; }
    loaded = f;
    const jpg = Buffer.from(g.u.split(',')[1], 'base64');
    const name = `f${String(f).padStart(5, '0')}`;
    if (!tag) {
      await writeFile(path.join(OUT, name + '.jpg'), jpg);
      if (g.m) await writeFile(path.join(OUT, 'm' + name.slice(1) + '.pgm'), Buffer.concat([Buffer.from('P5\n270 480\n255\n'), Buffer.from(g.m, 'base64')]));
    }
    if (rec.dbg) await writeFile(path.join(OUT, `dbg${tag}${f}.json`), JSON.stringify(rec.dbg));
    const row = { frame: f, key: keyOf(rec, opt.q || ''), n: rec.subs.length, noreuse: rec.noReuse, s: +((Date.now() - a) / 1000 - (rec.lead || 0)).toFixed(2), lead_s: +(rec.lead || 0).toFixed(2), fp_s: rec.fp_s, jpg_sha: sha(jpg), raw_sha: g.raw, cpu: shard.host.cpu, ...(tag ? { pass: tag } : {}) };
    if (!tag) { await appendFile(path.join(OUT, 'manifest.jsonl'), JSON.stringify(row) + '\n'); done.add(f); }
    results.push(row);
    console.log(`${tag || 'frame'} ${f}: ${row.s} s, ${row.n} sub-frames, raw ${row.raw_sha.slice(0, 12)} key ${row.key.slice(0, 12)}${row.noreuse.length ? ' noreuse ' + row.noreuse.join(';') : ''}`);
  }
  if (o) await kill(o.browser);
  return results;
}

// The load frame's record: fingerprint.js starts with an empty frame record, so the sub-frames main.js draws at load
// (before any evaluate could call beginFrame) are that frame's record; endFrame closes it.
const b0 = await launch(); shard.caps = await caps(b0); shard.chrome_version = await b0.version(); await kill(b0);
const N = await (async () => { if (opt.n) return +opt.n; const o = await open('census', null); const d = await o.tab.evaluate(() => window.DUR); await kill(o.browser); return Math.round(d * FPS); })();
const frames = parseFrames(opt.frames, N).filter(f => f >= 0 && f < N);
shard.frames_total = N; await saveShard();
const rows = await renderPass(frames);
if (opt.repeat) {   // determinism: the same frames in a second page load
  // reversed: the frame grabbed at load in one pass is drawn fresh in the other (load grab == fresh draw is checked too)
  const again = await renderPass([...frames].reverse(), 'repeat');
  shard.repeat = again.map(r => { const a = rows.find(x => x.frame === r.frame); return { frame: r.frame, raw_equal: !!a && a.raw_sha === r.raw_sha, key_equal: !!a && a.key === r.key, jpg_equal: !!a && a.jpg_sha === r.jpg_sha }; });
  console.log('repeat: ' + JSON.stringify(shard.repeat));
}
// mid-film starts: every range again from a fresh page, as a farm part starting there would draw it. Only a run drawn in
// one go by this job is a reference; a stopped or resumed one has gaps of its own, so then nothing is compared
let jumpBad = 0;
if (opt.jump) {
  shard.jump = { compared: 0, equal: 0, not_compared: null, frames: [] };
  if (resumed) shard.jump.not_compared = 'this shard was resumed';
  else if (shard.stopped) shard.jump.not_compared = `the run stopped: ${shard.stopped}`;
  else for (const part of String(opt.jump).split(',')) for (const r of await renderPass(parseFrames(part, N), 'jump')) {
    const a = rows.find(x => x.frame === r.frame);
    if (a) { shard.jump.compared++; if (a.raw_sha === r.raw_sha && a.key === r.key) shard.jump.equal++; }
    shard.jump.frames.push({ part, frame: r.frame, raw_equal: a ? a.raw_sha === r.raw_sha : null, key_equal: a ? a.key === r.key : null, raw: r.raw_sha, raw_full_run: a?.raw_sha ?? null });
  }
  const want = String(opt.jump).split(',').flatMap(p => parseFrames(p, N)).length;
  jumpBad = shard.jump.compared !== want || shard.jump.equal !== want ? 1 : 0;
  console.log(`jump: ${shard.jump.equal}/${want} frames byte-equal to the run without a gap${shard.jump.not_compared ? ' (not compared: ' + shard.jump.not_compared + ')' : ''}`);
}
shard.done = frames.filter(f => done.has(f)).length; shard.missing = frames.filter(f => !done.has(f)); shard.ended = new Date().toISOString();
await saveShard();
console.log(`shard: ${shard.done}/${frames.length} frames on ${shard.renderer}${shard.stopped ? ' (stopped: ' + shard.stopped + ')' : ''}`);
server.close(); process.exit(shard.stopped && laneStop ? 10 : jumpBad);   // 10: gave way, the job shows failed and "re-run failed jobs" draws the rest
