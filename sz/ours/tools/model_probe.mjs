#!/usr/bin/env node
// Measure one library model in a real browser and export it as GLB: the model builder's spec check (sz/ours/models/MODELS.md step 4).
// Run from the workspace root (sz/ws), on an episode that has the module (node ../ours/tools/add-ours.mjs <slug> copies sz/ours/props):
//   node ../ours/tools/model_probe.mjs episodes/<slug>/index.html props/<id> [--glb <file.glb>] [--max-tex 512] [--out <probe.json>]
// It opens index.html?m=props/<id> (the module's demo, which returns { model: <the built group>, api }), puts the group at the origin with no
// rotation (a module whose demo takes a query: 'episodes/<slug>/index.html?who=farmer'), and reports: size (x, y, z in metres, of the group's own frame), triangles, meshes, named parts, the parts named /handle/, the api's
// grips, the box of each 'handle' part, and page errors. --glb writes the same group as a binary glTF (three.js GLTFExporter, 0.170; unindexed meshes welded, same triangles), textures capped at --max-tex px (default 512).
// Exit 1 on page errors or when the demo returns no model.
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const [page, mod, ...rest] = process.argv.slice(2);
const opt = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
if (!page || !mod) { console.error('usage: model_probe.mjs episodes/<slug>/index.html props/<id> [--glb out.glb] [--out probe.json]'); process.exit(2); }
const ROOT = process.cwd();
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
tab.on('pageerror', e => errors.push(String(e)));
tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await tab.setViewport({ width: 540, height: 960 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}${page.includes('?') ? '&' : '?'}m=${encodeURIComponent(mod)}&s=.5`);
await tab.waitForFunction('window.READY === true', { timeout: 120000 }).catch(() => errors.push('timeout waiting for READY'));
const res = errors.length ? null : await tab.evaluate(async glb => {
  const THREE = await import('three');
  const api = (window.ORG || window.ORG) && (window.ORG || window.ORG).api, g = api && api.model;
  if (!g) return { error: 'the demo returned no model (return { model: group } from demo(ctx))' };
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g, true), size = box.getSize(new THREE.Vector3());
  let tris = 0, meshes = 0; const names = new Set(), handles = [];
  // (a part named exactly 'handle' may be a group of several meshes, as tools/hand_measure.mjs and stagecheck take it)
  g.traverse(o => { if (!o.isMesh && o.name === 'handle') { const b = new THREE.Box3().setFromObject(o, true); handles.push({ name: o.name, min: b.min.toArray().map(v => +v.toFixed(4)), max: b.max.toArray().map(v => +v.toFixed(4)) }); } if (!o.isMesh) return; meshes++; const gg = o.geometry; tris += (gg.index ? gg.index.count : gg.attributes.position.count) / 3;
    if (o.name) names.add(o.name); if (/handle/i.test(o.name)) { const b = new THREE.Box3().setFromObject(o, true); handles.push({ name: o.name, min: b.min.toArray().map(v => +v.toFixed(4)), max: b.max.toArray().map(v => +v.toFixed(4)) }); } });
  const r4 = v => +v.toFixed(4), out = { size: size.toArray().map(r4), min: box.min.toArray().map(r4), max: box.max.toArray().map(r4), triangles: Math.round(tris), meshes,
    names: [...names].sort(), handles, grips: (api.api && api.api.grips) || [], opens: ((api.api && api.api.opens) || []).map(({ name, part, kind, inside, motion, limits, source }) => ({ name, part, kind, motion, limits, source, inside })), sections: ((api.api && api.api.sections) || []).map(q => q.name), spec: (api.api && api.api.spec) || null };
  if (glb) { const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'), { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
    // a welded copy for the file (extrusions and lathes come unindexed: the same corner stored once per triangle); the scene keeps its own geometry
    const w = g.clone(true); w.traverse(m => { if (m.isMesh && m.geometry && !m.geometry.index) m.geometry = mergeVertices(m.geometry, 1e-5); });
    // the exporter joins a roughness and a metalness map through a 2D canvas, which refuses a data texture (kit/mat.js noise maps): the file goes without those two
    const raw = t => t && t.image && t.image.data && !t.image.getContext, plain = new Map();
    const fixM = m => { if (!raw(m.roughnessMap) && !raw(m.metalnessMap)) return m; if (!plain.has(m)) { const c = m.clone(); c.roughnessMap = c.metalnessMap = null; plain.set(m, c); } return plain.get(m); };
    w.traverse(m => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(fixM) : fixM(m.material); });
    // a part that waits hidden (a spare stone, a cast-off rope, a repair not made yet) belongs to the model: it goes into the file too, marked { hidden: true } in its extras
    w.traverse(o => { if (!o.visible) o.userData = { ...o.userData, hidden: true }; });
    const buf = await new GLTFExporter().parseAsync(w, { binary: true, onlyVisible: false, maxTextureSize: glb });
    let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); out.glb = btoa(s); }
  return out;
}, opt.glb ? +(opt['max-tex'] || 512) : 0);
await browser.close(); server.close();
if (errors.length || !res || res.error) { console.error('model_probe:', [...errors, res && res.error].filter(Boolean).join('\n')); process.exit(1); }
if (res.glb) { await writeFile(opt.glb, Buffer.from(res.glb, 'base64')); res.glb = { file: opt.glb.split(path.sep).join('/'), bytes: Buffer.from(res.glb, 'base64').length }; }
const txt = JSON.stringify(res, null, 1);
if (opt.out) await writeFile(opt.out, txt + '\n');
console.log(txt);
