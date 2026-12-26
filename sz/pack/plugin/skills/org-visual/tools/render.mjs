#!/usr/bin/env node
// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// Render a page that follows the page contract (READY, DUR, render(t), grab()) to stills or an MP4.
// Run from the workspace root (it serves the workspace and needs three + puppeteer-core installed):
//   node tools/render.mjs episodes/<slug>/index.html --q "s=1" --stills "0.5,2.5" --dir qc/<slug>/r1      stills
//   node tools/render.mjs episodes/<slug>/index.html --q "s=2&mb=6&mbmax=32&sh=.7" --out episodes/<slug>/out/hook.mp4 --t1 5   final quality
//   node tools/render.mjs episodes/<slug>/index.html --q "m=sets/portal_demo&s=1" --stills "0,2" --dir qc/sets   a module demo
//   node tools/render.mjs episodes/<slug>/index.html --q "s=.5" --camcheck     camera check: standing spans and speed (fails on a camera standing > 0.5 s), hard cuts
//        (camera jumps between frames) and depth of field per 0.2 s. Full quality (default) fails on a cut the film does not declare in its cuts: [{ t, why }] and on
//        frames without DOF outside its noDof: [{ t0, t1, why }] (both optional fields of the object film.js build returns). --mode cheaper only reports them.
//        A film without either field (made before these rules, e.g. an episode from pack 1.1.0) is only reported, never failed; --strict checks it anyway.
//        1.2: also reports (never fails) the turn speed in °/s, the 1.5 s windows where the frame barely changes, and moments the camera is closer than 1 m to a character.
//   node tools/render.mjs episodes/<slug>/index.html --q "s=.5" --framecheck  framing without a render (same as tools/framecheck.mjs): needs subjects(t) in the film's api.
//   node tools/render.mjs episodes/<slug>/index.html --q "s=1" --holes "0.5,2.5,4" --dir qc/<slug>/holes   see-through check: marks where the camera sees into an object (missing face, open slot, background through a gap)
// Prints page errors (including missing files) and window.RIG_ISSUES if a module reports any, and exits 1 on either.
import http from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const argv = process.argv.slice(2);
const page = argv[0];
const opt = {}; for (let i = 1; i < argv.length; i++) if (argv[i].startsWith('--')) { opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
if (!page) { console.error('usage: render.mjs <page.html> [--q query] [--still file | --stills "t1,t2" --dir d | --out file.mp4 --t0 --t1 --fps 30]'); process.exit(2); }
const ROOT = process.cwd();
let puppeteer;
// the workspace's puppeteer-core first (v24 and v25 keep the ESM entry in different folders), then normal resolution
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
if (!puppeteer) puppeteer = (await import('puppeteer-core')).default;
const chrome = process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH
  : (process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', path.join(os.homedir(), 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome')]
    : process.platform === 'win32' ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    : ['/usr/bin/google-chrome', '/usr/bin/chromium']).find(existsSync);
if (!chrome) { console.error('Chrome not found; set CHROME_PATH.'); process.exit(1); }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wav': 'audio/wav' };
const server = http.createServer(async (q, r) => {
  try {
    const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b);
  } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const flags = process.platform === 'darwin' ? ['--use-angle=metal'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : [];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run'] });
const tab = await browser.newPage();
const errors = [];
tab.on('pageerror', e => errors.push(String(e)));
tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
tab.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`); });
await tab.setViewport({ width: 1080, height: 1920 });
const url = `http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?${opt.q || ''}`;
await tab.goto(url);
await tab.waitForFunction('window.READY === true', { timeout: 120000 }).catch(() => errors.push('timeout waiting for READY'));
const fail = async msg => { console.error(msg); await browser.close(); server.close(); process.exit(1); };
if (errors.length) await fail('Page errors:\n' + errors.join('\n'));
const frame = async t => Buffer.from((await tab.evaluate(t => { window.render(t); return window.grab(); }, t)).split(',')[1], 'base64');
const issuesAt = async () => tab.evaluate('JSON.stringify(window.RIG_ISSUES || [])');
const allIssues = [];
// see-through check (--holes): after render(t), one probe pass stores per pixel whether the BACK of a single-sided (FrontSide) face is visible, and the depth.
// It marks:
//   red    = defects:  back faces (the back of a single-sided face is visible: the camera looks into a model through a missing face, a missing underside,
//                      a cut-open wall, a part wound inside out) and missing ground (the background shows BELOW the horizon: the world ends there)
//   orange = review:   deep slots (a narrow strip much deeper than solid surfaces right beside it on both sides: the camera may see INTO a hollow object,
//                      e.g. a massif built from front pieces with an opening between two pieces) and background enclosed by geometry (sky through a gap).
//                      Legit cases look the same (the gap between a train and a tunnel wall, between the legs of a water tower, sky between two roofs),
//                      so orange areas are judged by eye in the marked image; a slot into something that should be solid is a defect.
// Left out of the probe: sky, transparent parts, smoke, lines and points, alpha-tested cards (the characters).
const holesAt = async t => tab.evaluate(async t => {
  window.render(t);
  const THREE = await import('three'), G = window.ORG || window.SZ, ctx = G.ctx, sc = ctx.scene, cam = ctx.camera, R = ctx.renderer, W = 270, H = 480;
  const saved = [], hidden = [];
  const mk = back => { const m = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => { sh.uniforms.cN = { value: cam.near }; sh.uniforms.cF = { value: cam.far };
      sh.fragmentShader = 'uniform float cN; uniform float cF;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float zn = gl_FragCoord.z * 2. - 1., d = 2. * cN * cF / (cF + cN - zn * (cF - cN)), cm = min(d * 100., 65535.);
        gl_FragColor = vec4(${back ? 'gl_FrontFacing ? 0. : 1.' : '0.'}, floor(cm / 256.) / 255., mod(cm, 256.) / 255., 1.);`); };
    m.customProgramCacheKey = () => 'ORGholes' + back; return m; };
  const probe = mk(true), occ = mk(false);
  sc.traverse(o => {
    if (!o.visible) return;
    if (o.isPoints || o.isLine || o.isSprite) { hidden.push(o); return; }
    if (!o.isMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const skip = !m || m.side === THREE.BackSide || m.transparent || m.depthWrite === false || m.alphaTest > 0 || /^figure:/.test(o.name);
    if (skip) { hidden.push(o); return; }
    saved.push([o, o.material]); o.material = m.side === THREE.FrontSide ? probe : occ;
  });
  for (const o of hidden) o.visible = false;
  const bg = sc.background, fog = sc.fog, ov = sc.overrideMaterial, cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha();
  sc.background = null; sc.fog = null; sc.overrideMaterial = null; R.setClearColor(0x000000, 0);
  const rt = new THREE.WebGLRenderTarget(W, H);
  R.setRenderTarget(rt); R.clear(); R.render(sc, cam); const px = new Uint8Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px); R.setRenderTarget(null);
  for (const [o, m] of saved) o.material = m; for (const o of hidden) o.visible = true;
  sc.background = bg; sc.fog = fog; sc.overrideMaterial = ov; R.setClearColor(cc, ca); rt.dispose(); probe.dispose(); occ.dispose();
  // per pixel (rows bottom-up, as readPixels returns them): emp = only the cleared background, D = depth in metres, back = back face visible
  const N = W * H, emp = new Uint8Array(N), back = new Uint8Array(N), D = new Float32Array(N);
  for (let k = 0; k < N; k++) { emp[k] = px[k * 4 + 3] < 128 ? 1 : 0; back[k] = !emp[k] && px[k * 4] > 128 ? 1 : 0; D[k] = emp[k] ? 1e4 : (px[k * 4 + 1] * 256 + px[k * 4 + 2]) / 100; }
  const solid = (x, y) => x >= 0 && x < W && y >= 0 && y < H && !emp[y * W + x];
  const near = (x, y, dx, dy, lim) => { for (let k = 1; k <= lim; k++) if (solid(x + dx * k, y + dy * k)) return true; return false; };
  // a "wall" next to pixel (x, y) in direction (dx, dy) within lim pixels: at least 3 pixels in a row that are nearer than d − jump (thin rails and wires do not count)
  const wall = (x, y, dx, dy, lim, d) => { const lim2 = d - Math.max(2.5, .3 * d); let run = 0;
    for (let k = 1; k <= lim + 3; k++) { const xx = x + dx * k, yy = y + dy * k; if (xx < 0 || xx >= W || yy < 0 || yy >= H) return false;
      if (D[yy * W + xx] < lim2) { if (++run >= 3) return true; } else { if (k > lim) return false; run = 0; } } return false; };
  cam.updateMatrixWorld(); const dir = new THREE.Vector3(), cpos = cam.getWorldPosition(new THREE.Vector3()), at = [];
  const kind = new Uint8Array(N); let nb = 0, ng = 0, ns = 0; const SL = 14;   // slot: both walls within 14 px (5 % of the probe width)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x;
    if (back[k]) { kind[k] = 1; nb++; continue; }
    if (emp[k]) { dir.set((x + .5) / W * 2 - 1, (y + .5) / H * 2 - 1, .5).unproject(cam).sub(cpos).normalize();
      const below = dir.y < -.03; if (below || (near(x, y, -1, 0, 40) && near(x, y, 1, 0, 40) && near(x, y, 0, 1, 120))) { kind[k] = below ? 2 : 4; ng++; if (at.length < 50 && (x + y) % 7 === 0) at.push([+(cpos.x + dir.x * 20).toFixed(1), +(cpos.y + dir.y * 20).toFixed(1), +(cpos.z + dir.z * 20).toFixed(1)]); }
      continue; }
    const d = D[k]; if ((wall(x, y, -1, 0, SL, d) && wall(x, y, 1, 0, SL, d)) || (wall(x, y, 0, -1, SL, d) && wall(x, y, 0, 1, SL, d))) { kind[k] = 3; ns++;
      if (at.length < 50 && (x + y) % 5 === 0) { dir.set((x + .5) / W * 2 - 1, (y + .5) / H * 2 - 1, .5).unproject(cam).sub(cpos).normalize(); at.push([+(cpos.x + dir.x * d).toFixed(1), +(cpos.y + dir.y * d).toFixed(1), +(cpos.z + dir.z * d).toFixed(1)]); } } }
  // only areas count: a marked pixel whose 8 neighbours are all marked survives the erosion, then the survivors grow back by one pixel.
  // Thin lines (≤ 2 probe pixels ≈ 8 px of the frame, e.g. the open edge of a snow cap seen from below) are drawn faint and not counted.
  const core = new Uint8Array(N), area = new Uint8Array(N);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (!kind[k]) continue; let all = 1;
    for (let dy = -1; dy <= 1 && all; dy++) for (let dx = -1; dx <= 1; dx++) if (!kind[k + dy * W + dx]) { all = 0; break; } core[k] = all; }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; if (!kind[k]) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (core[k + dy * W + dx]) area[k] = 1; }
  const cnt = [0, 0, 0, 0, 0]; for (let k = 0; k < N; k++) if (area[k]) cnt[kind[k]]++;
  // the biggest single orange area (4-connected): one large slot is far more suspicious than many small gaps between objects
  const lab = new Int32Array(N), st = []; let big = 0, bigBox = null;
  for (let k0 = 0; k0 < N; k0++) { if (!area[k0] || kind[k0] < 3 || lab[k0]) continue; let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; lab[k0] = 1; st.push(k0);
    while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const kk of [k - 1, k + 1, k - W, k + W]) if (kk >= 0 && kk < N && Math.abs((kk % W) - x) <= 1 && area[kk] && kind[kk] >= 3 && !lab[kk]) { lab[kk] = 1; st.push(kk); } }
    if (n > big) { big = n; bigBox = [x0, H - 1 - y1, x1, H - 1 - y0].map(v => v * 4); } }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, kd = kind[k], j = ((H - 1 - y) * W + x) * 4;
    im.data[j] = kd ? 255 : 0; im.data[j + 1] = kd >= 3 ? 150 : 0; im.data[j + 2] = 0; im.data[j + 3] = kd ? (area[k] ? 255 : 90) : 0; }
  g.putImageData(im, 0, 0);
  return { back: cnt[1] / N, ground: cnt[2] / N, slots: (cnt[3] + cnt[4]) / N, big: big / N, bigBox, at, mask: cv.toDataURL('image/png') };
}, t);


if (opt.holes) {
  // see-through check: writes <dir>/holes_t<t>.jpg (the frame with red = defects, orange = review areas, faint = thin lines that are not counted)
  const dir = opt.dir || 'qc/holes'; await mkdir(dir, { recursive: true });
  for (const t of String(opt.holes).split(',').map(Number)) {
    const r = await holesAt(t), tag = `t${t.toFixed(2)}`, f = path.join(dir, `holes_${tag}.jpg`), fr = path.join(dir, `frame_${tag}.jpg`), mk = path.join(dir, `mask_${tag}.png`);
    await writeFile(fr, await frame(t)); await writeFile(mk, Buffer.from(r.mask.split(',')[1], 'base64'));
    await new Promise(ok => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', fr, '-i', mk, '-filter_complex', '[1]scale=1080:1920:flags=neighbor,format=rgba,colorchannelmixer=aa=.75[m];[0][m]overlay', f]).on('close', ok));
    // fail: back faces > 0.5 % of the frame or missing ground > 0.2 %. REVIEW (exit 0, but look at the image): back faces 0.2–0.5 %, orange areas > 0.2 %
    const pc = v => (v * 100).toFixed(2) + ' %', bad = r.back > .005 || r.ground > .002, review = !bad && (r.back > .002 || r.slots > .002);
    console.log(`t=${t.toFixed(2)}: back faces ${pc(r.back)}, missing ground ${pc(r.ground)}, review areas (deep slots, enclosed background) ${pc(r.slots)}, biggest ${pc(r.big)}${r.bigBox ? ' at ' + r.bigBox.join(',') : ''}` + (bad ? '  ← SEE-THROUGH (look at the red areas in ' + f + ')' : review ? '  ← REVIEW: look at the marked areas in ' + f : '  ok') + (opt.debug && r.at.length ? '\n  world points at the marked pixels: ' + JSON.stringify(r.at.slice(0, 12)) : ''));
    if (bad) allIssues.push({ t, backFaces: +(r.back * 100).toFixed(2), missingGround: +(r.ground * 100).toFixed(2) });
  }
} else if (opt.camcheck || opt.framecheck) {
  // 1.2: projection of world points into the written 9:16 frame (x, y from the top-left, 0–1; z = depth) for a camera row [pos, look, fov]
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return a.map(x => x / l); };
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const proj = (c, p) => { const pos = c.slice(0, 3), f = nrm(sub(c.slice(3, 6), pos)), r = nrm(crs(f, [0, 1, 0])), u = crs(r, f), d = sub(p, pos), z = dot(d, f); if (z < .05) return null;
    const th = Math.tan(c[6] * Math.PI / 360); return [.5 + dot(d, r) / (z * th * 9 / 16) / 2, .5 - dot(d, u) / (z * th) / 2, z]; };
  // the film's subjects(t) → [{ name, head: [x, y, z], feet: [x, y, z], key, face?: unit vector the face looks along, r?: head radius (.26), plant?: { L, R } supporting foot points }]
  // and contacts(t) → [{ name, a, b, max (m) }] (hand ↔ handle, tool head ↔ contact point; only the pairs that touch at t). Both are optional fields of the film's api.
  const sample = async (dt, withCam = true) => JSON.parse(await tab.evaluate((dt, withCam) => { const G = window.ORG || window.SZ, f = G && G.api; if (!f) return 'null'; const v = p => p == null ? null : Array.isArray(p) ? p : [p.x, p.y, p.z];
    const n = c => Array.isArray(c) ? c : [...v(c.pos), ...v(c.look), c.fov], o = [];
    for (let t = 0; t <= window.DUR + 1e-6; t += dt) { const row = { t: +t.toFixed(4) }; if (withCam && f.camAt) row.cam = n(f.camAt(t));
      if (f.subjects) row.sub = (f.subjects(t) || []).map(s => ({ name: s.name, key: !!s.key, head: v(s.head), feet: v(s.feet), face: v(s.face), r: s.r ?? .26, plant: s.plant ? { L: v(s.plant.L), R: v(s.plant.R) } : null }));
      if (f.contacts) row.con = (f.contacts(t) || []).map(c => ({ name: c.name, d: Math.hypot(v(c.a)[0] - v(c.b)[0], v(c.a)[1] - v(c.b)[1], v(c.a)[2] - v(c.b)[2]), max: c.max ?? .01 }));
      o.push(row); }
    return JSON.stringify({ rows: o, words: (G.L && G.L.WORDS || []).map(w => [w.t0, w.t1, w.w]), hasSub: !!f.subjects, hasCon: !!f.contacts, hasCam: !!f.camAt }); }, dt, withCam));
  if (opt.camcheck) {
  // camera check: samples camAt(t) of the film at 30 fps and reports spans where the camera stands still (> 0.5 s) and the speed range.
  const r = JSON.parse(await tab.evaluate(() => { const G = window.ORG || window.SZ, f = G && G.api; if (!f || !f.camAt) return 'null'; const v = p => Array.isArray(p) ? p : [p.x, p.y, p.z], n = c => Array.isArray(c) ? c : [...v(c.pos), ...v(c.look), c.fov]; const o = []; for (let t = 0; t <= window.DUR + 1e-6; t += 1 / 30) o.push([t, ...n(f.camAt(t))]); return JSON.stringify(o); }));
  if (!r) await fail('camcheck: the film has no camAt(t)');
  const still = [], sp = []; let s0 = null;
  for (let i = 1; i < r.length; i++) {
    const [t, ...c] = r[i], p = r[i - 1], d = Math.hypot(c[0] - p[1], c[1] - p[2], c[2] - p[3]) * 30, dl = Math.hypot(c[3] - p[4], c[4] - p[5], c[5] - p[6]) * 30, df = Math.abs(c[6] - p[7]) * 30;
    sp.push(d); const moving = d > .02 || dl > .04 || df > .05;
    if (!moving && s0 === null) s0 = p[0]; if ((moving || i === r.length - 1) && s0 !== null) { if (t - s0 > .5) still.push([+s0.toFixed(2), +t.toFixed(2)]); s0 = null; }
  }
  sp.sort((a, b) => a - b);
  console.log(`camera: ${r.length} samples, speed median ${sp[sp.length >> 1].toFixed(2)} m/s, max ${sp[sp.length - 1].toFixed(2)} m/s`);
  console.log(still.length ? 'standing camera (> 0.5 s): ' + still.map(([a, b]) => `${a}–${b} s`).join(', ') : 'standing camera: none');
  if (still.length) allIssues.push({ camera: 'standing', spans: still });
  // hard cuts: a frame-to-frame jump far above the camera's own motion (position, view direction or lens)
  const dir = c => { const d = [c[3] - c[0], c[4] - c[1], c[5] - c[2]], l = Math.hypot(...d) || 1; return d.map(x => x / l); };
  const stepP = [], cutsAt = [];
  for (let i = 1; i < r.length; i++) stepP.push(Math.hypot(r[i][1] - r[i - 1][1], r[i][2] - r[i - 1][2], r[i][3] - r[i - 1][3]));
  const medP = [...stepP].sort((a, b) => a - b)[stepP.length >> 1] || 0;
  for (let i = 1; i < r.length; i++) {
    const a = dir(r[i - 1].slice(1)), b = dir(r[i].slice(1)), ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
    if (stepP[i - 1] > Math.max(.6, 8 * medP + .05) || ang > 18 || Math.abs(r[i][7] - r[i - 1][7]) > 6) cutsAt.push(+r[i][0].toFixed(2));
  }
  const decl = JSON.parse(await tab.evaluate(() => { const G = window.ORG || window.SZ, f = (G && G.api) || {}; return JSON.stringify({ cuts: (f.cuts || []), noDof: (f.noDof || []), declared: 'cuts' in f || 'noDof' in f }); }));
  const legacy = !decl.declared && !opt.strict, strict = opt.mode !== 'cheaper' && !legacy, listed = t => decl.cuts.find(c => Math.abs(+c.t - t) <= .07 && c.why);
  const badCuts = cutsAt.filter(t => !listed(t));
  console.log(`hard cuts: ${cutsAt.length ? cutsAt.map(t => t + ' s' + (listed(t) ? ' (listed: ' + listed(t).why + ')' : ' (NOT LISTED)')).join(', ') : 'none (one continuous camera)'}`);
  // depth of field: render at 5 fps and read the post state the film set (dofMax ≤ .25 = off)
  const dof = JSON.parse(await tab.evaluate(async () => { const o = [], G = window.ORG || window.SZ, P = G.ctx.post.P; for (let t = 0; t < window.DUR - 1e-6; t += .2) { window.render(t); o.push([+t.toFixed(2), P.dofMax, P.dofFocus]); } return JSON.stringify(o); }));
  const why = t => decl.noDof.find(n => t >= +n.t0 - 1e-6 && t <= +n.t1 + 1e-6 && n.why), off = dof.filter(d => !(d[1] > .25)), offBad = off.filter(d => !why(d[0]));
  const spans = xs => { const o = []; for (const [t] of xs) { const l = o[o.length - 1]; if (l && t - l[1] <= .21) l[1] = t; else o.push([t, t]); } return o.map(([a, b]) => a === b ? `${a} s` : `${a}–${b} s`); };
  const on = dof.filter(d => d[1] > .25), fr = on.map(d => d[2]).sort((a, b) => a - b);
  console.log(`depth of field: on in ${Math.round(100 * on.length / Math.max(1, dof.length))} % of ${dof.length} samples` + (on.length ? `, focus ${fr[0].toFixed(1)}–${fr[fr.length - 1].toFixed(1)} m` : '') +
    (off.length ? `; off at ${spans(off).join(', ')}` + (offBad.length ? ` (NO REASON at ${spans(offBad).join(', ')}; add a focus track, cam.js focusTrack, or list it in noDof with why)` : ' (all listed in noDof)') : ''));
  // 1.2 (reported, never failed): angular speed, windows where the frame barely changes (rule: in every 1.5 s the focus subject moves ≥ 3 % on screen or the distance to it
  //   changes ≥ 5 %; the subject = the first key subject of subjects(t), else the world point the camera looks at when the window starts), and the camera closer than 1 m to a character (needs subjects(t)).
  { const angs = []; for (let i = 1; i < r.length; i++) { const a = dir(r[i - 1].slice(1)), b = dir(r[i].slice(1)); angs.push([r[i][0], Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI * 30]); }
    const cutSet = new Set(cutsAt.map(t => t.toFixed(2))), ag = angs.filter(([t]) => !cutSet.has(t.toFixed(2))).sort((a, b) => b[1] - a[1]), med = [...ag].sort((a, b) => a[1] - b[1])[ag.length >> 1];
    console.log(`turn speed: median ${med ? med[1].toFixed(0) : 0} °/s, max ${ag[0] ? ag[0][1].toFixed(0) : 0} °/s at ${ag[0] ? ag[0][0].toFixed(2) : 0} s` + (ag[0] && ag[0][1] > 60 ? '  ← WARN: above ~60 °/s a pan smears; slow it or hide it in a move toward the subject' : ''));
    const S2 = await sample(1 / 30, true), at = t => S2.rows[Math.max(0, Math.min(S2.rows.length - 1, Math.round(t * 30)))];
    const subjAt = row => { const k = row.sub && (row.sub.find(s => s.key) || row.sub[0]); return k ? k.head : row.cam.slice(3, 6); };
    const flat = [];
    for (let t0 = 0; t0 + 1.5 <= (S2.rows.length - 1) / 30 + 1e-6; t0 += .25) { const A = at(t0), B = at(t0 + 1.5), hasK = !!(A.sub && A.sub.length), P = subjAt(A), Q = hasK ? subjAt(B) : P, pa = proj(A.cam, P), pb = proj(B.cam, Q);
      const moveS = pa && pb ? Math.hypot(pa[0] * 9 / 16 - pb[0] * 9 / 16, pa[1] - pb[1]) : 1, dA = len(sub(P, A.cam.slice(0, 3))), dB = len(sub(Q, B.cam.slice(0, 3))), dd = Math.abs(dB - dA) / Math.max(.01, dA);
      if (moveS < .03 && dd < .05 && !cutsAt.some(c => c > t0 && c < t0 + 1.5)) flat.push([t0, t0 + 1.5]); }
    const fsp = []; for (const [a, b] of flat) { const l = fsp[fsp.length - 1]; if (l && a <= l[1]) l[1] = b; else fsp.push([a, b]); }
    console.log(fsp.length ? `frame barely changes (focus subject < 3 % on screen and distance < 5 % in 1.5 s): ${fsp.map(([a, b]) => `${a.toFixed(2)}–${b.toFixed(2)} s`).join(', ')}  ← WARN: reads as a locked-off shot; push in ~6 %, arc ~10° or rise with the action`
      : 'frame changes in every 1.5 s window: yes');
    if (S2.hasSub) { const close = []; for (const row of S2.rows) for (const s of row.sub || []) { if (!s.head || !s.feet) continue; const c = row.cam.slice(0, 3), ab = sub(s.head, s.feet), w = Math.max(0, Math.min(1, dot(sub(c, s.feet), ab) / Math.max(1e-6, dot(ab, ab)))), q = s.feet.map((x, k) => x + ab[k] * w);
        if (len(sub(c, q)) < 1) close.push(`${s.name} ${row.t.toFixed(2)} s`); }
      const firsts = []; let last = ''; for (const c of close) { const nm = c.split(' ')[0]; if (nm !== last) firsts.push(c); last = nm; }
      console.log(close.length ? `camera closer than 1 m to a character: ${firsts.slice(0, 8).join(', ')} (${close.length} frames)  ← WARN: a near figure blurs and covers the action; route the camera around it` : 'camera closer than 1 m to a character: never'); }
    else console.log('closeness to characters: not checked (the film has no subjects(t); see tools/framecheck.mjs)'); }
  if (strict && badCuts.length) allIssues.push({ camera: 'hard cut not in the plan (list it in cuts: [{ t, why }] and in camera.md, or hide it in a camera move)', at: badCuts });
  if (strict && offBad.length) allIssues.push({ camera: 'no depth of field without a reason', at: spans(offBad) });
  if (legacy) console.log('film made before the camera/DOF rules (no cuts or noDof in film.js): cuts and DOF are reported, not failed. It renders exactly as before. New shots: add a focus track (core/cam.js) and declare cuts / noDof; --strict checks this film too.');
  else if (!strict && (badCuts.length || offBad.length)) console.log('cheaper path: unlisted cuts and frames without DOF are reported, not failed');
  } else {
  // 1.2 framecheck: framing per word without rendering a frame (projection of the film's subjects(t) through camAt(t)), plus the contact and foot-slide measurements.
  const S3 = await sample(1 / 60, true);
  if (!S3.hasCam) await fail('framecheck: the film has no camAt(t)');
  if (!S3.hasSub) await fail('framecheck: the film has no subjects(t). Add to the object film.js returns: subjects: t => [{ name, head: hero.J.head (world), feet: pos, key: true while this character plays the verb, face: the direction the face looks }] (references/checks.md)');
  const rowAt = t => S3.rows[Math.max(0, Math.min(S3.rows.length - 1, Math.round(t * 60)))];
  const times = S3.words.length ? S3.words.map(([a, b, w]) => [(a + b) / 2, w]) : S3.rows.filter((_, i) => i % 15 === 0).map(r => [r.t, '']);
  let bad = 0, n = 0; const lines = [];
  for (const [t, w] of times) { const row = rowAt(t), out = [];
    for (const s of (row.sub || []).filter(s => s.key)) { if (!s.head) continue; n++;
      const up = [0, s.r, 0], ph = proj(row.cam, s.head), pt = proj(row.cam, s.head.map((x, k) => x + up[k])), pb = proj(row.cam, s.head.map((x, k) => x - up[k]));
      if (!ph || !pt || !pb) { out.push(`${s.name}: behind the camera`); continue; }
      const hh = Math.abs(pb[1] - pt[1]) * 100, issues = [];
      if (ph[0] < .1 || ph[0] > .9) issues.push(`at ${(ph[0] * 100).toFixed(0)} % of the width (keep 10–90 %)`);
      if (pt[1] < 0 || pb[1] > 1 || ph[0] < 0 || ph[0] > 1) issues.push('head cut by the frame edge');
      if (hh > 18.5 && t > 1) issues.push(`head ${hh.toFixed(1)} % of the height (≤ ~18 %)`);
      if (ph[1] > .62 && ph[1] < .76) issues.push('face in the caption band (62–76 %)');
      if (s.face) { const toCam = nrm(sub(row.cam.slice(0, 3), s.head)), a = Math.acos(Math.max(-1, Math.min(1, dot(nrm(s.face), toCam)))) * 180 / Math.PI; if (a > 100) issues.push(`seen from behind (${a.toFixed(0)}° from the camera)`); }
      if (issues.length) bad++;
      out.push(`${s.name} x ${(ph[0] * 100).toFixed(0)} % head ${hh.toFixed(1)} %` + (issues.length ? '  ← FAIL: ' + issues.join('; ') : '')); }
    lines.push(`${t.toFixed(2)} s ${w ? '"' + w + '"' : ''}: ${out.length ? out.join(' · ') : 'no key subject'}`); }
  console.log(lines.join('\n'));
  // contacts (hand ↔ handle, tool head ↔ contact) and foot slide of supporting feet, at 60 fps
  if (S3.hasCon) { const worst = {}; for (const row of S3.rows) for (const c of row.con || []) { const w = worst[c.name]; if (!w || c.d - c.max > w.d - w.max) worst[c.name] = { ...c, t: row.t }; }
    for (const c of Object.values(worst)) { const ok = c.d <= c.max + 1e-6; if (!ok) bad++; console.log(`contact ${c.name}: max ${(c.d * 1000).toFixed(1)} mm at ${c.t.toFixed(2)} s (limit ${(c.max * 1000).toFixed(0)} mm)` + (ok ? '' : '  ← FAIL')); } }
  else console.log('contacts: not measured (the film has no contacts(t); for a tool: [{ name: "hand R ↔ handle", a: hand.palm("R"), b: grip point, max: .01 }, { name: "head ↔ spike", a, b, max: .005 }] on the frames they touch)');
  const slide = {}; for (let i = 1; i < S3.rows.length; i++) for (const s of S3.rows[i].sub || []) { const pr = (S3.rows[i - 1].sub || []).find(q => q.name === s.name); if (!s.plant || !pr || !pr.plant) continue;
    for (const k of ['L', 'R']) { const a = s.plant[k], b = pr.plant[k]; if (!a || !b) continue; const d = len(sub(a, b)); const key = s.name + ' ' + k; if (!slide[key] || d > slide[key].d) slide[key] = { d, t: S3.rows[i].t }; } }
  const sl = Object.entries(slide); for (const [k, v] of sl) { const ok = v.d <= .002; if (!ok) bad++; console.log(`foot slide ${k}: max ${(v.d * 1000).toFixed(1)} mm per 1/60 s at ${v.t.toFixed(2)} s` + (ok ? '' : '  ← FAIL (a supporting foot must not move)')); }
  if (!sl.length) console.log('foot slide: not measured (subjects(t) gives no plant: { L, R } = the supporting foot points, null while a foot swings)');
  console.log(`FRAMECHECK: ${bad ? 'FAIL (' + bad + ')' : 'pass'} · ${times.length} samples, ${n} key-subject checks`);
  if (bad) allIssues.push({ framecheck: bad });
  }
} else if (opt.still) {
  const b = await frame(+(opt.t || 0)); await mkdir(path.dirname(path.resolve(opt.still)), { recursive: true }); await writeFile(opt.still, b);
  allIssues.push(...JSON.parse(await issuesAt()));
  console.log('wrote ' + opt.still);
} else if (opt.stills) {
  const dir = opt.dir || 'qc/stills'; await mkdir(dir, { recursive: true });
  for (const t of String(opt.stills).split(',').map(Number)) { const f = path.join(dir, `t${t.toFixed(2)}.jpg`); await writeFile(f, await frame(t)); allIssues.push(...JSON.parse(await issuesAt())); console.log('wrote ' + f); }
} else {
  const fps = +(opt.fps || 30), dur = await tab.evaluate('window.DUR');
  const t0 = +(opt.t0 || 0), t1 = +(opt.t1 || dur), N = Math.round((t1 - t0) * fps);
  const outF = opt.out || 'out/render.mp4'; await mkdir(path.dirname(path.resolve(outF)), { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', String(opt.crf || 16), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outF], { stdio: ['pipe', 'inherit', 'inherit'] });
  const start = Date.now();
  for (let i = 0; i < N; i++) {
    const b = await frame(t0 + i / fps);
    for (const x of JSON.parse(await issuesAt())) allIssues.push({ t: +(t0 + i / fps).toFixed(2), ...x });
    if (!ff.stdin.write(b)) await new Promise(ok => ff.stdin.once('drain', ok));
  }
  ff.stdin.end(); await new Promise(ok => ff.on('close', ok));
  console.log(`wrote ${outF}: ${N} frames, ${((Date.now() - start) / 1000 / Math.max(1, N)).toFixed(3)} s/frame`);
}
await browser.close(); server.close();
if (errors.length) await fail('Page errors:\n' + errors.join('\n'));
if (allIssues.length) { console.error(`ISSUES (${allIssues.length}): ` + JSON.stringify(allIssues.slice(0, 20))); process.exit(1); }
console.log('render ok');
