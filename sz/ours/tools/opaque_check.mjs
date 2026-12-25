#!/usr/bin/env node
// tools/opaque_check.mjs (Cons & Coins): is the drawn figure solid? A judge sees a window's sun, a shadow or a beam of light on pale cloth and reads it as glass; this measures it.
// From the workspace root (sz/ws):  node ../ours/tools/opaque_check.mjs episodes/ex-cast-grip/index.html --q "s=1&nocap=1&who=uncle&prop=key_ring" --t 1.7,2.5,3.95 --json out.json [--dir pics] [--plant 1: a figure made 20 % see-through, which must fail]   (the pictures show what changed in red)
// At every moment the film is drawn three times: as it is, without its figures (their pixels = the mask), and with every solid thing behind them painted magenta, then green, the glow (bloom) off so that no colour spills over him. Inside the
// figure (ERODE pixels in from its edge) nothing may change between magenta and green: a see-through part would show the colour. Lights, beams and shadows stay as they are.
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const opt = {}, [page, ...rest] = process.argv.slice(2); for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
if (!page || !opt.t || !opt.json) { console.error('usage: opaque_check.mjs <page> --q query --t t1,t2 --json out [--plant 1]'); process.exit(2); }
const ROOT = process.cwd(), puppeteer = (await import(pathToFileURL([['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']].map(p => path.join(ROOT, 'node_modules', 'puppeteer-core', ...p)).find(existsSync)).href)).default;
const chrome = [process.env.CHROME_PATH, ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe')), '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(existsSync);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const server = http.createServer(async (q, r) => { try { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); } const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--no-first-run'], protocolTimeout: 600000 });
const tab = await browser.newPage(), errors = []; tab.on('pageerror', e => errors.push(String(e))); await tab.setViewport({ width: 540, height: 960 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?${opt.q || 's=1'}`);
await tab.waitForFunction('window.READY === true', { timeout: 300000 }).catch(() => errors.push('timeout waiting for READY'));
const rows = errors.length ? [] : await tab.evaluate(async (times, plant) => {
  const THREE = await import('three'), { ctx } = window.SZ, ERODE = 8, out = [], isFig = o => { for (let q = o; q; q = q.parent) if (/^figure/.test(q.name)) return true; return false; };
  const shot = async () => { const im = new Image(); im.src = window.grab(); await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
  const figs = [], solid = []; ctx.scene.traverse(o => { if (!o.isMesh || !o.material) return; if (isFig(o)) figs.push(o); else if (![].concat(o.material).some(m => m.transparent || m.blending > 1 || m.depthWrite === false || m.colorWrite === false)) solid.push([o, o.material]); });
  const up = window.SZ.api.update; let hide = false, paint = null; window.SZ.api.update = (...a) => { const r = up.apply(window.SZ.api, a); for (const f of figs) { if (hide) f.visible = false; if (plant) { const m = f.material; m.transparent = true; f.renderOrder = 50; m.blending = THREE.CustomBlending; m.blendSrc = THREE.ConstantAlphaFactor; m.blendDst = THREE.OneMinusConstantAlphaFactor; m.blendAlpha = .8; } } for (const [o, m] of solid) o.material = paint || m; return r; };
  for (const t of times) { hide = false; paint = null; window.render(t); const A = await shot(); hide = true; window.render(t); const B = await shot(); hide = false; for (const f of figs) f.visible = true;
    const PP = ctx.post && ctx.post.P, bloom = PP && PP.bloom; if (PP) PP.bloom = 0;
    paint = new THREE.MeshBasicMaterial({ color: '#ff00ff' }); window.render(t); const M = await shot(); paint = new THREE.MeshBasicMaterial({ color: '#00ff00' }); window.render(t); const G = await shot(); if (PP) PP.bloom = bloom;
    const { width: w, height: h } = A, mask = new Uint8Array(w * h), d = (P, Q, i) => Math.max(Math.abs(P.data[i] - Q.data[i]), Math.abs(P.data[i + 1] - Q.data[i + 1]), Math.abs(P.data[i + 2] - Q.data[i + 2]));
    // the figure's own place: it stands still between magenta and green while the empty room there would change; found from A against B, closed by its outline
    for (let i = 0; i < w * h; i++) mask[i] = d(A, B, i * 4) > 30 ? 1 : 0;
    // the figure alone: the largest connected piece (his shadow and his reflection on the floor are others)
    { const id = new Int32Array(w * h), st = []; let best = 0, size = 0, k = 0; for (let i = 0; i < w * h; i++) if (mask[i] && !id[i]) { k++; let c = 0; id[i] = k; st.push(i); while (st.length) { const q = st.pop(), x = q % w; c++; for (const z of [x ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (z >= 0 && z < w * h && mask[z] && !id[z]) { id[z] = k; st.push(z); } } if (c > size) { size = c; best = k; } } for (let i = 0; i < w * h; i++) mask[i] = id[i] === best ? 1 : 0; }
    const pic = new ImageData(new Uint8ClampedArray(A.data), w, h); let n = 0, bad = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = ERODE; y < h - ERODE; y++) for (let x = ERODE; x < w - ERODE; x++) { let k = 1; for (const [a, b] of [[0, 0], [-ERODE, 0], [ERODE, 0], [0, -ERODE], [0, ERODE], [-6, -6], [6, 6], [-6, 6], [6, -6]]) if (!mask[(y + b) * w + x + a]) { k = 0; break; } if (!k) continue; n++; if (d(M, G, (y * w + x) * 4) > 24) { bad++; pic.data.set([255, 0, 0, 255], (y * w + x) * 4); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    const inFront = []; if (bad) { const fig = figs.find(f => f.visible) || figs[0], P = new THREE.Vector3().setFromMatrixPosition(fig.matrixWorld), cam = ctx.camera.position, dir = P.clone().setY(P.y + 1).sub(cam), far = dir.length(), rc = new THREE.Raycaster(cam.clone(), dir.clone().normalize(), .05, far - .05); for (const h of rc.intersectObjects(solid.map(s => s[0]).filter(o => o.visible), false).slice(0, 4)) inFront.push(h.object.name || h.object.parent?.name || h.object.geometry.type); }
    out.push({ t, inFront, inside: n, changed: bad, share: +(bad / Math.max(1, n)).toFixed(4), box: bad ? [x0, y0, x1, y1] : null, size: [w, h], pic: (() => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(pic, 0, 0); return c.toDataURL('image/jpeg', .85); })() }); }
  return out; }, opt.t.split(',').map(Number), !!opt.plant);
await browser.close(); server.close(); if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
for (const q of rows) { if (opt.dir) await writeFile(path.join(opt.dir, `opaque_${q.t}.jpg`), Buffer.from(q.pic.split(',')[1], 'base64')); delete q.pic; }
const ok = rows.length > 0 && rows.every(r => r.inside > 2000 && r.share < .005); await writeFile(opt.json, JSON.stringify({ q: opt.q, ok, rows }, null, 1) + '\n'); rows.forEach(r => console.log(JSON.stringify(r))); console.log(`OPAQUE: ${ok ? 'pass' : 'FAIL'}`); process.exit(ok ? 0 : 1);
