#!/usr/bin/env node
// tools/walkcheck.mjs: the full-model WALK of a library model, checked without a render (sz/ours/MODEL_STANDARD.md §7). Run from the workspace root (sz/ws), on an episode that
// has the module and lib/walk.js (node ../ours/tools/add-ours.mjs <slug>):
//   node ../ours/tools/walkcheck.mjs episodes/<slug>/index.html props/<id> [--out qc/<slug>/<id>/walk.json] [--plant shut|aside|skip|blank] [--plan [--all]]
// --plan measures where along the way each opening is seen best and writes those times (walk.at) to --out.
// It plays api.walk (lib/walk.js, the same walk the film ?part=<id>walk shows) in steps of 1/20 s and measures with rays. Rows (all must pass):
//   walk       the model gives a walk (api.walk)
//   clear      the camera never comes within 5 cm of a solid part (2.5 cm for a hand-held model) and never goes through one, glass and shut doors included
//   rooms      it goes into every room of api.sections (a model too small to enter: it looks in) and meets ≥ 6 of the room's named parts in the picture
//   backs      no more than 1 ray in 200 of the picture meets the back of a face
//   blank      no picture is filled by one part (over 80 %, or fewer than three parts in it) for half a second
//   works      per opening: while it moves it is in the picture with nothing before it, at ≥ 3 of 5 moments: ≥ 1 % of the picture's height; a part over 30 cm: ≥ 5 % and
//              a quarter of what is in the frame free to the camera (a tenth for what the real thing half hides: opens[].behind says by what)
// A spare (api.plain, see opencheck) has open air round it: its row blank does not count.
// --plant puts a fault in to test the test (exit 1 expected): shut = nothing opens (clear and works fail), aside = the camera goes 70 cm beside its way, or far too close to a small model (clear fails), skip = one part
// is never worked (works fails), blank = a second of the walk shows one spot (blank fails). Prints one line per failing row; the last line is 'WALKCHECK: pass' or 'WALKCHECK: FAIL'; exit 1 on FAIL.
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const [page, mod, ...rest] = process.argv.slice(2);
const opt = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
if (!page || !mod) { console.error('usage: walkcheck.mjs episodes/<slug>/index.html props/<id> [--out walk.json] [--plant shut|aside|skip|blank]'); process.exit(2); }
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
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run'], protocolTimeout: 1800000 });
const tab = await browser.newPage(), errors = [];
tab.on('pageerror', e => errors.push(String(e)));
tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await tab.setViewport({ width: 540, height: 960 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?m=${encodeURIComponent(mod)}&s=.25`);
await tab.waitForFunction('window.READY === true', { timeout: 180000 }).catch(() => errors.push('timeout waiting for READY'));
const res = errors.length ? null : await tab.evaluate(async ({ plant, dir }) => {
  const THREE = await import('three'), V = a => new THREE.Vector3(...a), api = (window.ORG || window.ORG) && (window.ORG || window.ORG).api, g = api && api.model, A = api && api.api, rows = [], add = (what, rule, ok, detail) => rows.push({ what, rule, ok: !!ok, detail });
  if (!g) return { error: 'the demo returned no model (return { model: group, api } from demo(ctx))' };
  if (!A || !A.walk) { add('-', 'walk', false, 'the model gives no walk (api.walk)'); return { model: g.name, rows }; }
  for (const o of A.opens) o.set(0); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1); g.updateMatrixWorld(true);
  const { walker } = await import(`${dir}/lib/walk.js`), W = walker(THREE, { ...A, group: g });
  let bvh = null; try { bvh = await import('/node_modules/three-mesh-bvh/build/index.module.js'); } catch {}
  const mat0 = m => Array.isArray(m.material) ? m.material[0] : m.material, clear = m => { const a = mat0(m); return !a || a.visible === false || (a.transparent && (a.opacity ?? 1) < .7); };
  const under = (o, r) => { for (let q = o; q; q = q.parent) if (q === r) return true; return false; }, named = (m, n) => { for (let q = m; q && q !== g; q = q.parent) if (q.name === n) return true; return false; };
  const nameOf = m => { for (let q = m; q && q !== g; q = q.parent) if (q.name) return q.name; return '?'; };
  const big = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).length() > 2, meshes = []; g.traverse(m => { if (!m.isMesh || !m.geometry?.attributes?.position) return; meshes.push(m); if (bvh && big /* cloth changes its shape: no tree over it */ && !m.isInstancedMesh && m.geometry.attributes.position.count > 300) { try { m.geometry.boundsTree = new bvh.MeshBVH(m.geometry); m.raycast = bvh.acceleratedRaycast; } catch {} } });
  const rc = new THREE.Raycaster(), sides = meshes.map(m => mat0(m).side); for (const m of meshes) { m.userData.side0 = mat0(m).side; } for (const m of meshes) mat0(m).side = THREE.DoubleSide;   // every face answers; the true side is kept
  const shown = m => { for (let q = m; q; q = q.parent) { if (!q.visible) return false; if (q === g) return true; } return true; };
  const hits = (from, d, far, list) => { if (!big) for (const m of list) { m.geometry.boundingSphere = null; m.geometry.boundingBox = null; } rc.set(from, d); rc.near = 0; rc.far = far; return rc.intersectObjects(list, false); };
  const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()).length(), small = size < 2, NEAR = small ? .025 : .05;
  const ball = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) ball.push(new THREE.Vector3(x, y, z).normalize());
  const camAt = t => { const c = W.cam(t); if (plant === 'blank' && t > 2 && t < 3) c[6] = 1.5; const M = new THREE.PerspectiveCamera(c[6], 9 / 16, .01, 200); M.position.set(c[0], c[1], c[2]); if (plant === 'aside') { if (small) M.position.lerp(V([c[3], c[4], c[5]]), .85); else M.position.z += .7; } M.lookAt(c[3], c[4], c[5]); M.updateMatrixWorld(true); return M; };
  const pose = t => { const k = W.k(t); if (plant === 'shut') for (const n in k) k[n] = 0; if (plant === 'skip') k[A.opens[0].name] = 0; W.apply(t, k); g.updateMatrixWorld(true); return meshes.filter(shown); };
  // how much of a part the camera sees: points on its faces that nothing stands before, and the height they take in the picture (1 = the whole picture)
  const PTS = plant === 'plan' ? 24 : 60, tmp = new THREE.Vector3(), partOf = {}, look = (o, t, list, M) => { const part = partOf[o.name] || (partOf[o.name] = (() => { let p = null; g.traverse(q => { if (!p && q.name === o.part) p = q; }); const ms = []; p.traverse(m => { if (m.isMesh) ms.push(m); }); return { p, ms }; })()), { p, ms } = part, r = { seen: 0, n: 0, inn: 0, h: 0, who: {} }; let y0 = 9, y1 = -9, x0 = 9, x1 = -9;
    for (const m of ms) { const P = m.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / Math.max(4, PTS / ms.length))); for (let i = 0; i < P.count; i += st) { const w = tmp.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).clone(), s = w.clone().project(M); r.n++; if (s.z > 1 || Math.abs(s.x) > 1 || Math.abs(s.y) > 1) continue; r.inn++;
      const d = w.clone().sub(M.position), l = d.length(), h = hits(M.position, d.normalize(), l + .05, list).find(q => !clear(q.object) || under(q.object, p)); if (h && !under(h.object, p) && h.distance < l - .015) { const q = nameOf(h.object) + (small ? ` ${h.object.geometry.type} ${h.point.toArray().map(v => v.toFixed(3))}` : ''); r.who[q] = (r.who[q] || 0) + 1; continue; } r.seen++; y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); } }
    if (r.seen) { r.h = Math.max((y1 - y0) / 2, (x1 - x0) / 2 * 9 / 16); r.box = [x0, y0, x1, y1].map(v => +v.toFixed(3)); } if (part.size === undefined) part.size = new THREE.Box3().setFromObject(p).getSize(new THREE.Vector3()).length();
    // a small thing: 1 % of the picture's height; a big one (over 30 cm): 5 %, and a quarter of what is in the frame free to the camera
    r.ok = r.seen >= 3 && (part.size > .3 ? r.h >= .05 && r.seen >= (o.behind ? .1 : .25) * r.inn : r.h >= .01); return r; };
  if (plant === 'plan') {   // --plan: where along the way each opening is seen best (its own and every timed door's state as they stand then): the times for walk.at
    const given = A.walk.at || {}, best = {}, box = {}, hid = {}, rad = {}, all = {}; for (const o of A.opens) { look(o, 0, meshes, camAt(0)); const b = new THREE.Box3().setFromObject(partOf[o.name].p); box[o.name] = b.getCenter(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)); rad[o.name] = b.getSize(new THREE.Vector3()).length(); }
    for (let t = .25; t < W.dur - .2; t += .25) { const kk = W.k(t); for (const n in kk) if (!(n in given)) kk[n] = .5; W.apply(t, kk); g.updateMatrixWorld(true); const list = meshes.filter(shown), M = camAt(t); for (const o of A.opens) { if (o.name in given || rad[o.name] / Math.max(.01, M.position.distanceTo(V(box[o.name]))) < .02) continue; const r = look(o, t, list, M), q = r.seen / Math.max(1, r.inn) * Math.min(.5, r.seen / r.n + .2) * Math.min(.06, r.h); if (!all[o.name]) for (const w in r.who) { const H = hid[o.name] || (hid[o.name] = {}); H[w] = (H[w] || 0) + 1; } if (r.ok) (all[o.name] || (all[o.name] = [])).push([t, q, +(r.h * 100).toFixed(1), r.seen / r.n, W.leg(t)]); } }
    // the best moment: seen well not only then but a quarter of a second before and after it too
    for (const n in all) { const L = all[n], at = (t, g) => L.find(e => Math.abs(e[0] - t) < .01 && e[4] === g)?.[1] || 0; let top = -1; for (const e of L) { const p = at(e[0] - .25, e[4]), x = at(e[0] + .25, e[4]), q = e[1] + p + x + (p && x ? 1 : p || x ? .3 : 0); if (q > top) { top = q; best[n] = e; } } }
    return { plan: true, best, box, hid, names: A.opens.map(o => o.name), given, ends: A.walk.legs.map(l => [l.keys[0][0], l.keys.at(-1)[0]]), len: W.len }; }
  const rooms = A.sections.map(q => ({ q, box: new THREE.Box3(V(q.box[0]), V(q.box[1])), big: V(q.box[0]).distanceTo(V(q.box[1])) > 1.5, met: new Set(), t: 0 }));
  const bad = [], backs = {}; const dulls = []; let dull = null; let rays = 0, back = 0, prev = null, prevLeg = null;
  for (let t = 0; t <= W.dur + 1e-6; t += .05) { const list = pose(t), M = camAt(t), p = M.position.clone(), leg = W.leg(t); let near = 9, by = '';
    for (const d of ball) { const h = hits(p, d, NEAR, list)[0]; if (h && h.distance < near) { near = h.distance; by = nameOf(h.object); } }
    if (prev && leg === prevLeg) { const d = p.clone().sub(prev), l = d.length(); if (l > 1e-5) { const h = hits(prev, d.normalize(), l, list)[0]; if (h) { near = 0; by = nameOf(h.object); } } }
    if (near < NEAR) bad.push(`${t.toFixed(2)} s ${by} (${(near * 100).toFixed(1)} cm, camera ${p.toArray().map(v => v.toFixed(2))})`); prev = p; prevLeg = leg;
    if (Math.round(t * 20) % 4) continue;   // the picture: every .2 s a grid of rays
    const share = {}; let grid = 0;
    const inR = rooms.filter(r => r.box.containsPoint(p)); for (const r of inR) r.t += .2;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 15; j++) { const d = new THREE.Vector3((i + .5) / 9 * 2 - 1, (j + .5) / 15 * 2 - 1, .5).unproject(M).sub(p).normalize(), hs = hits(p, d, 60, list), h = hs.find(q => !clear(q.object)); rays++; grid++; { const q = h ? nameOf(h.object) : 'the open air'; share[q] = (share[q] || 0) + 1; } if (!h) continue;
      const isBack = q => { const n = q.face.normal.clone(), s0 = q.object.userData.side0; if (q.instanceId != null && q.object.isInstancedMesh) { const I = new THREE.Matrix4(); q.object.getMatrixAt(q.instanceId, I); n.transformDirection(I); } n.transformDirection(q.object.matrixWorld); return s0 !== THREE.DoubleSide && (s0 === THREE.BackSide ? n.dot(d) < -1e-4 : n.dot(d) > 1e-4); };
      if (isBack(h) && !hs.some(q => Math.abs(q.distance - h.distance) < .001 && !clear(q.object) && !isBack(q))) {   /* a cloth's lining lies on the cloth: the face turned to the camera counts */ back++; const q = nameOf(h.object); backs[q] = (backs[q] || 0) + 1; }
      for (const r of rooms) if (r.big ? inR.includes(r) : true) for (const q of r.q.parts) if (named(h.object, q)) r.met.add(q); }
    const top = Object.entries(share).sort((x, y) => y[1] - x[1])[0]; if (top[1] > .8 * grid || Object.keys(share).length < 3) { if (dull && t - dull.b < .25) { dull.b = t; } else { dull = { a: t, b: t, q: top[0], n: Math.round(top[1] / grid * 100) }; dulls.push(dull); } } }
  add('-', 'clear', !bad.length, bad.length ? `${bad.length} moments too close or through: ${bad.slice(0, 6).join('; ')}` : `${W.dur.toFixed(1)} s, never within ${NEAR * 100} cm of a part`);
  const bl = dulls.filter(q => q.b - q.a > .35); add('-', 'blank', !bl.length || typeof A.plain === 'string', bl.length && typeof A.plain === 'string' ? 'one thing on its own: open air round it' : bl.length ? `an empty picture: ${bl.map(q => `${q.a.toFixed(1)}-${q.b.toFixed(1)} s (${q.q} fills ${q.n} %)`).join(', ')}` : `no picture filled by one part (over 80 %) for half a second`);
  for (const r of rooms) add(r.q.name, 'rooms', (!r.big || r.t >= .8) && r.met.size >= Math.min(6, r.q.parts.length), `${r.big ? `${r.t.toFixed(1)} s inside, ` : 'looked into, '}${r.met.size} of ${r.q.parts.length} named parts in the picture`);
  add('-', 'backs', back <= rays / 200, `${back} of ${rays} rays meet the back of a face${back ? ` (${Object.entries(backs).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e.join(' ×')).join(', ')})` : ''}`);
  let worked = 0;
  for (const o of A.opens) { const t0 = W.starts[o.name]; if (t0 === undefined) { add(o.name, 'works', false, 'never in the picture: no moment found for it'); continue; }
    let good = 0, moved = 0; const why = [], pair = {};
    for (const u of [.1, .3, .5, .7, .9]) { const t = t0 + u * W.len, list = pose(t), k = plant === 'shut' || (plant === 'skip' && o === A.opens[0]) ? 0 : W.k(t)[o.name]; moved = Math.max(moved, k); const r = look(o, t, list, camAt(t));
      if (r.box && (u === .1 || u === .9)) pair[u] = r.box; if (r.ok) good++; else why.push(`${t.toFixed(1)} s ${r.seen}/${r.inn} points seen${r.seen >= 3 ? r.h < .05 ? ', too small' : ', mostly hidden' : Object.keys(r.who).length ? `, behind ${Object.entries(r.who).sort((a, b) => b[1] - a[1])[0][0]}` : ', out of the picture'}`); }
    const ok = good >= 3 && moved > .9; if (ok) worked++; add(o.name, 'works', ok, `${t0.toFixed(1)} s: seen at ${good} of 5 moments, moves ${(moved * 100).toFixed(0)} % of its way${ok ? '' : ': ' + why.slice(0, 2).join('; ')}`); rows.at(-1).t = [+t0.toFixed(2), +(t0 + W.len).toFixed(2)]; rows.at(-1).box = Object.values(pair); }
  return { model: g.name, seconds: +W.dur.toFixed(2), worked: `${worked} of ${A.opens.length}`, starts: W.starts, rows };
}, { plant: opt.plan ? 'plan' : opt.plant || '', dir: '/' + path.posix.dirname(page.split(path.sep).join('/')) });
await browser.close(); server.close();
if (errors.length || !res || res.error) { console.error('walkcheck:', [...errors, res && res.error].filter(Boolean).join('\n')); process.exit(1); }
if (res.plan) { const at = { ...res.given }; for (const n of res.names) { const b = res.best[n]; if (n in at) continue; if (!b) { console.log(`NOT SEEN  ${n}  at ${res.box[n]}, behind ${JSON.stringify(res.hid[n] || 'nothing: out of the picture')}`); continue; } const L = res.ends.find(e => b[0] >= e[0] && b[0] < e[1]) || res.ends.at(-1); at[n] = +Math.max(L[0] + .05, Math.min(L[1] - res.len - .05, b[0] - res.len / 2)).toFixed(2); if (b[2] < 1.5 || b[3] < .25 || opt.all) console.log(`${b[2] < 1.5 ? 'small' : 'hidden'}  ${n}  best ${b[0]} s: ${b[2]} % of the picture, ${Math.round(b[3] * 100)} % seen, at ${res.box[n]}`); }
  if (opt.out) await writeFile(opt.out, JSON.stringify(at) + '\n'); process.exit(0); }
res.ok = res.rows.every(r => r.ok); if (opt.plant) res.plant = opt.plant;
for (const r of res.rows) if (!r.ok || r.rule !== 'works') console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.rule.padEnd(6)} ${r.what}: ${r.detail}`);
console.log(`${res.worked || '0'} parts worked in the picture in ${res.seconds || 0} s`);
console.log(`WALKCHECK: ${res.ok ? 'pass' : 'FAIL'}`);
if (opt.out) { await mkdir(path.dirname(path.resolve(opt.out)), { recursive: true }); await writeFile(opt.out, JSON.stringify(res, null, 1) + '\n'); }
process.exit(res.ok ? 0 : 1);
