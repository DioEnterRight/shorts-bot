#!/usr/bin/env node
// tools/opencheck.mjs: the full-model test of a library model, without a render (sz/ours/MODEL_STANDARD.md §0 and §7). Run from the workspace root (sz/ws), on an episode
// that has the module (node ../ours/tools/add-ours.mjs <slug>):
//   node ../ours/tools/opencheck.mjs episodes/<slug>/index.html props/<id> [--out qc/<slug>/<id>/open.json] [--plant empty|centre|gap|stuck|short|undeclared|flat|hole] [--only <part of an opening's name>]
// It opens the module's demo (?m=props/<id>, which returns { model, api }), reads api.opens and measures every opening with rays, without a render:
//   api.opens = [{ name, part, kind: 'hinge' | 'slide' | 'soft' | 'turn' | 'push', axis: [x, y, z], outline: [4 corners of the opening, model frame], eye: [x, y, z] (a point in front of it,
//                  outside, model frame), inside: [names of the parts a viewer sees through it], set: k => … (k 0 shut … 1 open), min? (hinge: degrees, default 60),
//                  motion (how the real part moves: swing, slide, lever, wheel, knob, flip, push, pedal, louvre …), limits: { deg | m: [from, to] }, source (where that is known from; 'A' = assumed) }]
// Rows (all must pass):
//   declared   the model says what opens            part       the moving part is in the model under its name, a group of its own
//   pivot      the part's origin sits on its edge (a leaf that turns about its middle fails), and stays still while it turns
//   moves      a hinge turns ≥ min degrees, a slide travels ≥ 70 % of the opening's width, a soft mouth widens ≥ 1.6×
//   shut       shut, no ray through the opening reaches the inside or the far side: no gap (a ray that enters through the part's own window pane does not count)
//   inside     open, rays through the opening meet ≥ 3 of the named inside parts, ≥ 35 % of the rays land on them, at ≥ 3 different depths (an opening under 20 cm: 2 and 2, in steps of 2 cm; a thing under 2 cm deep: steps of 1 mm)
//   no shell   open, no ray leaves the model without meeting a solid part (a pane of glass may be passed), and none meets the back of a face first
//   no clip    while it moves, no point of the part passes through a fixed part
//   a 'turn' (wheel, lever, knob, bogie, fan: at 'middle' | 'end', min degrees) has part, pivot, moves, limits and no clip only; a 'push' (button) the same: it slides along its axis by its limit
//   limits     the part moves as far as the model declares, no less and no more (± 4 %, 1.5° or 1 mm); motion, limits and source are declared
// and for the whole model:
//   section    per room of api.sections ({ name, box, eye | eyes, parts }): from inside, everything shut, no ray leaves but through glass, none meets the back of a face, ≥ 6 of its named parts are seen
//   whole      every part named like something that works (door, hatch, lid, window, panel, wheel, lever, knob, cap, valve …) belongs to an opening, or api.fixed / api.drawn says why not
//   flat face  no opaque plane stands in for a part, but for what api.drawn lists as paint or paper
// A spare (one thing of a big model on its own: a tin, a lamp, a door) says api.plain = 'one thing of <model>: no rooms': it needs no section, and no opening where nothing opens; every other row holds.
// --plant breaks the model on purpose (the test of this test): empty = the inside parts are hidden, centre = the part's pivot is moved to its middle,
// gap = the shut part is 6 cm short of its frame, stuck = set() does nothing, short = it stops at three quarters of its way, undeclared = one opening is not declared,
// flat = a plane hangs in the first room, hole = whatever stands behind one direction of the first room's view is missing. Exit 0 = OPENCHECK: pass.
import http from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const [page, mod, ...rest] = process.argv.slice(2);
const opt = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
if (!page || !mod) { console.error('usage: opencheck.mjs episodes/<slug>/index.html props/<id> [--out open.json] [--plant empty|centre|gap|stuck|short|undeclared|flat|hole]'); process.exit(2); }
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
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?m=${encodeURIComponent(mod)}&s=.25`);
await tab.waitForFunction('window.READY === true', { timeout: 180000 }).catch(() => errors.push('timeout waiting for READY'));
const res = errors.length ? null : await tab.evaluate(async ({ plant, only }) => {
  const THREE = await import('three'), V = a => a && a.isVector3 ? a.clone() : new THREE.Vector3(...a), api = (window.ORG || window.ORG) && (window.ORG || window.ORG).api, g = api && api.model, A = api && api.api;
  if (!g) return { error: 'the demo returned no model (return { model: group, api } from demo(ctx))' };
  const rows = [], add = (opening, rule, ok, detail) => rows.push({ opening, rule, ok: !!ok, detail });
  g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1); g.updateMatrixWorld(true);
  const opens = [...((A && A.opens) || [])], sections = (A && A.sections) || [], fixed = (A && A.fixed) || {}, drawn = (A && A.drawn) || {}; const dropped = plant === 'undeclared' ? opens.splice(0, 1) : [];
  const plain = typeof (A && A.plain) === 'string' && A.plain;   // a single thing out of a big model
  add('-', 'declared', opens.length > 0 || !!plain, !opens.length && plain ? plain : opens.length ? `${opens.length} openings: ${opens.map(o => o.name).join(', ')}` : 'the model declares no openings (api.opens): nothing opens, nothing can be looked into');
  let bvh = null; try { bvh = await import('/node_modules/three-mesh-bvh/build/index.module.js'); } catch {}
  const mat0 = m => Array.isArray(m.material) ? m.material[0] : m.material, under = (o, r) => { for (let q = o; q; q = q.parent) if (q === r) return true; return false; };
  const clear = m => { const a = mat0(m); return !a || a.visible === false || (a.transparent && (a.opacity ?? 1) < .7); };   // glass, glow: a ray passes it
  const meshes = []; g.traverse(m => { if (m.isMesh && m.geometry?.attributes?.position) { meshes.push(m); if (bvh && !m.isInstancedMesh && m.geometry.attributes.position.count > 300) { try { m.geometry.boundsTree = new bvh.MeshBVH(m.geometry); m.raycast = bvh.acceleratedRaycast; } catch {} } } });
  const shown = m => { for (let q = m; q; q = q.parent) { if (!q.visible) return false; if (q === g) return true; } return true; };
  const nameOf = m => { for (let q = m; q && q !== g; q = q.parent) if (q.name) return q.name; return '?'; }, named = (m, n) => { for (let q = m; q && q !== g; q = q.parent) if (q.name === n) return true; return false; };
  const rc = new THREE.Raycaster();
  // every hit along a ray, front or back face, in order: { d, m, back }
  const all = (from, dir, far, list) => { const keep = []; for (const m of list) { const a = mat0(m); keep.push([a, a.side]); a.side = THREE.DoubleSide; }
    rc.set(from, dir); rc.near = 0; rc.far = far; const hs = rc.intersectObjects(list, false); for (let i = keep.length - 1; i >= 0; i--) keep[i][0].side = keep[i][1];
    return hs.map(h => { const n = h.face.normal.clone(); if (h.instanceId != null && h.object.isInstancedMesh) { const I = new THREE.Matrix4(); h.object.getMatrixAt(h.instanceId, I); n.transformDirection(I); } n.transformDirection(h.object.matrixWorld);   // one of many copies stands turned in its own way
      return { d: h.distance, p: h.point, m: h.object, back: (mat0(h.object).side === THREE.BackSide ? n.dot(dir) < -1e-4 : n.dot(dir) > 1e-4) && mat0(h.object).side !== THREE.DoubleSide, glass: clear(h.object) }; }); };
  const boxOf = m => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); };
  for (const o of opens) {
    if (only && !o.name.includes(only)) continue;
    if (['undeclared', 'flat', 'hole'].includes(plant)) break;
    const part = (() => { let p = null; g.traverse(q => { if (!p && q.name === o.part) p = q; }); return p; })(), set = plant === 'stuck' ? () => {} : k => { if (plant === 'short') k *= .75; o.set(k); g.updateMatrixWorld(true); };
    add(o.name, 'part', part && (!part.isMesh || o.kind === 'soft'), part ? `'${o.part}' ${part.isMesh ? 'is a mesh' : 'is a group of its own'}` : `no part named '${o.part}' in the model`);
    if (!part) continue;
    set(0); g.updateMatrixWorld(true);
    const ax = V(o.axis || [0, 1, 0]).normalize(), Q = (o.outline || []).map(V), eye = V(o.eye || [0, 0, 0]);
    const turns = o.kind === 'turn' || o.kind === 'push';
    const lim = (v, u) => { const L = o.limits && o.limits[u], to = L && L[1], tol = Math.max(u === 'deg' ? 1.5 : .001, .04 * (to || 0)), f = u === 'deg' ? x => `${x.toFixed(1)}°` : x => `${(x * 100).toFixed(1)} cm`; add(o.name, 'limits', !!(o.motion && o.source && L) && Math.abs(v - to) <= tol, L && o.motion && o.source ? `${o.motion}: moves ${f(v)}, the real part ${f(to)} (source ${o.source})` : 'no motion, limits or source declared'); };
    if (!turns && Q.length !== 4) { add(o.name, 'declared', false, 'the opening has no outline of 4 corners'); continue; }
    if (plant === 'centre') { const b = new THREE.Box3(); part.traverse(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(part.matrixWorld.clone().invert(), m.matrixWorld))); } });
      const c = b.getCenter(new THREE.Vector3()); for (const ch of part.children) ch.position.sub(c); part.position.add(c.clone().applyQuaternion(part.quaternion)); g.updateMatrixWorld(true); }
    if (plant === 'empty') g.traverse(m => { if ((o.inside || []).includes(m.name)) m.visible = false; });
    if (plant === 'gap') { if (o.kind === 'soft') { const f = o.set; o.set = k => f(Math.max(k, .3)); set(0); } else part.scale.set(part.scale.x * .9, part.scale.y, part.scale.z * .9); }
    g.updateMatrixWorld(true);
    const mine = meshes.filter(m => under(m, part) && shown(m)), fixedM = meshes.filter(m => !under(m, part) && shown(m));
    const inv = part.matrixWorld.clone().invert(), lb = new THREE.Box3(), m4 = new THREE.Matrix4(), p3 = new THREE.Vector3();
    for (const m of mine) { m.geometry.computeBoundingBox(); lb.union(m.geometry.boundingBox.clone().applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld))); }
    const at = () => part.getWorldPosition(new THREE.Vector3()), o0 = at(), q0 = part.getWorldQuaternion(new THREE.Quaternion()), ls = lb.getSize(new THREE.Vector3());
    const wide = turns ? 1 : Math.max(Q[0].distanceTo(Q[1]), .001), flat = turns ? at() : Q[0].clone().add(Q[1]).add(Q[2]).add(Q[3]).multiplyScalar(.25);
    // sample points of the moving part (its own frame)
    const pts = []; for (const m of mine) { const pos = m.geometry.attributes.position, st = Math.max(1, Math.floor(pos.count / 160)), M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < pos.count; i += st) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(M)); }
    const world = () => pts.map(p => p.clone().applyMatrix4(part.matrixWorld));
    if (o.kind === 'push') { set(1); const d = at().sub(o0), off = d.clone().addScaledVector(ax, -d.dot(ax)).length(), ang = part.getWorldQuaternion(new THREE.Quaternion()).angleTo(q0); set(0);
      add(o.name, 'pivot', off < 5e-4 && ang < .01, `it slides along its axis (${(off * 1000).toFixed(1)} mm beside it)`); add(o.name, 'moves', d.length() >= .003, `goes in ${(d.length() * 1000).toFixed(1)} mm`); lim(d.length(), 'm'); }
    else if (turns) {
      // the axis through the part's origin: a wheel's passes its middle, a lever's its foot (across the axis; the axis is given in the model's frame)
      const la = ax.clone().transformDirection(inv), c = lb.getCenter(new THREE.Vector3()), off = c.clone().addScaledVector(la, -c.dot(la)).length(), half = Math.max(...['x', 'y', 'z'].map(a => ls[a] * Math.sqrt(Math.max(0, 1 - la[a] * la[a])))) / 2;
      const w0 = world(), turnsBy = () => { let best = 0; const w1 = world(); w0.forEach((a, i) => { const p = a.clone().sub(o0), q = w1[i].clone().sub(o0); p.addScaledVector(ax, -p.dot(ax)); q.addScaledVector(ax, -q.dot(ax)); if (p.length() > .6 * half) best = Math.max(best, p.angleTo(q) * 180 / Math.PI); }); return best; };
      let ang = 0, last = 0; const K2 = 24, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(); part.getWorldQuaternion(q1); for (let k = 1; k <= K2; k++) { set(k / K2); part.getWorldQuaternion(q2); ang += q1.angleTo(q2) * 180 / Math.PI; q1.copy(q2); last = Math.max(last, turnsBy()); }
      const moved = at().distanceTo(o0); set(0);
      const okP = o.at === 'end' ? off > .35 * half : off < .12 * half + .01;
      add(o.name, 'pivot', okP && moved < .002, `the axis is ${(off * 100).toFixed(1)} cm from the part's middle (half its size ${(half * 100).toFixed(1)} cm; declared to turn about its ${o.at || 'middle'}), the pivot moved ${(moved * 100).toFixed(1)} cm`);
      add(o.name, 'moves', ang >= (o.min || 30) && last > 1, `turns ${ang.toFixed(0)}° (${o.min || 30} at least)`); lim(ang, 'deg');
    } else if (o.kind === 'hinge') {
      // the hinge line through the part's origin: how far is it from the nearest edge of the part, across the axis
      const la = ax.clone().transformDirection(inv), k = ['x', 'y', 'z'].filter(a => Math.abs(la[a]) < .7), big = k.sort((a, b) => ls[b] - ls[a])[0], edge = Math.min(Math.abs(lb.min[big]), Math.abs(lb.max[big]));
      set(1); const moved = at().distanceTo(o0), ang = part.getWorldQuaternion(new THREE.Quaternion()).angleTo(q0) * 180 / Math.PI; set(0);
      add(o.name, 'pivot', edge <= Math.min(.06, .15 * ls[big]) && moved < .002, `the hinge line is ${(edge * 100).toFixed(1)} cm from the part's edge (${(Math.min(.06, .15 * ls[big]) * 100).toFixed(1)} at most), the pivot moved ${(moved * 100).toFixed(1)} cm`);
      add(o.name, 'moves', ang >= (o.min || 60), `turns ${ang.toFixed(0)}° (${o.min || 60} at least)`); lim(ang, 'deg');
    } else if (o.kind === 'slide') {
      set(1); const tr = at().distanceTo(o0), ang = part.getWorldQuaternion(new THREE.Quaternion()).angleTo(q0); set(0);
      add(o.name, 'pivot', ang < .01, `a slide does not turn (${(ang * 180 / Math.PI).toFixed(1)}°)`); add(o.name, 'moves', tr >= .7 * wide, `travels ${tr.toFixed(2)} m of a ${wide.toFixed(2)} m opening`); lim(tr, 'm');
    } else {   // soft: a mouth that widens by its shape
      const r = () => { let best = 0; const b = new THREE.Box3(); part.traverse(m => { if (m.isMesh) { const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i += 2) { p3.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); if (p3.y > flat.y - .02) best = Math.max(best, Math.hypot(p3.x - flat.x, p3.z - flat.z)); } } }); return best; };
      set(0); const r0 = r(); set(1); const r1 = r(); set(0);
      add(o.name, 'pivot', true, 'a soft part: it opens by its shape, no hinge'); add(o.name, 'moves', r1 >= 1.6 * r0, `its mouth widens from ${(r0 * 100).toFixed(1)} to ${(r1 * 100).toFixed(1)} cm radius`); lim(r1, 'm');
    }
    // a grid over the opening; a point (u, v) of it, e > 0 reaches over the edge
    const N = 21, P = (u, v) => Q[0].clone().lerp(Q[1], u).lerp(Q[3].clone().lerp(Q[2], u), v), FAR = 40, inside = n => (o.inside || []).some(q => named(n, q));
    const shoot = (u, v, list) => { const p = P(u, v), dir = p.clone().sub(eye).normalize(); const raw = all(eye, dir, FAR, list), f = raw[0]; return { p, pane: !!(f && f.glass), hs: raw.filter(h => !h.glass) }; };
    if (!turns) {
    // shut: the first solid face a ray meets lies at the opening, not behind it
    { set(0); let gaps = 0, worst = 0, n = 0; const tol = o.tol || .14; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const s = shoot(.01 + .98 * i / (N - 1), .01 + .98 * j / (N - 1), o.kind === 'soft' ? meshes.filter(shown) : [...mine, ...fixedM]); if (s.pane) continue; n++; const f = s.hs.find(h => !h.back), dp = s.p.distanceTo(eye);
        if (o.kind === 'soft' ? f && inside(f.m) : !f || (f.d > dp + tol && !named(f.m, o.part)) || inside(f.m)) { gaps++; if (f) worst = Math.max(worst, f.d - dp); } }
      add(o.name, 'shut', gaps === 0, gaps ? `${gaps} of ${n} rays pass the shut part (up to ${(worst * 100).toFixed(0)} cm behind it): a gap` : `no gap: ${n} rays stop at the shut part or its frame`); }
    // open: what a viewer meets behind the opening
    { set(1); let n = 0, leave = 0, shell = 0, on = 0; const met = new Set(), depth = new Set(), low = [], up = Q[1].clone().sub(Q[0]).cross(Q[3].clone().sub(Q[0])).normalize(), shells = new Set(), outs = []; const vis = meshes.filter(shown);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const u = .08 + .84 * i / (N - 1), v = .08 + .84 * j / (N - 1), s = shoot(u, v, vis); n++; const f = s.hs.find(h => !h.back), b = s.hs.find(h => h.back);
        if (!f && !s.hs.length) { const gl = all(eye, s.p.clone().sub(eye).normalize(), FAR, vis).some(h => h.glass); if (!gl) { leave++; outs.push([+u.toFixed(2), +v.toFixed(2)]); } continue; }
        if (b && (!f || b.d < f.d - .004)) { shell++; shells.add(nameOf(b.m)); }
        if (f) { if (inside(f.m)) { on++; for (const q of o.inside) if (named(f.m, q)) met.add(q); } depth.add(Math.round((f.d - s.p.distanceTo(eye)) * (wide < .2 ? 50 : 10))); if (inside(f.m)) low.push(Math.abs(s.p.clone().sub(eye).normalize().multiplyScalar(f.d).add(eye).sub(Q[0]).dot(up))); } }
      // a shallow thing (a pad in its tin: all of it under 2 cm deep) is measured with a finer ruler, 1 mm straight down from the opening; it still needs its 2 depths and 2 parts
      const flatBox = wide < .2 && depth.size === 1 && low.length > 0 && Math.max(...low) < .02, mm = new Set(low.map(v => Math.round(v * 1000))), deep = flatBox ? mm.size : depth.size;
      add(o.name, 'inside', met.size >= (wide < .2 ? 2 : 3) && on >= .35 * n && deep >= (wide < .2 ? 2 : 3), `open, ${(100 * on / n).toFixed(0)} % of the rays land on ${met.size} inside parts (${[...met].join(', ') || 'none'}), ${deep} depths${flatBox ? ' (a shallow thing: steps of 1 mm)' : ''}`);
      add(o.name, 'no shell', leave === 0 && shell === 0, leave || shell ? `${leave} rays leave through the model, ${shell} meet the back of a face first (${[...shells].join(', ')}): an empty shell${outs.length ? ', e.g. at ' + JSON.stringify(outs.slice(0, 4)) : ''}` : `every ray meets a real face`); }
    }
    // moving: no point of the part crosses a fixed solid
    if (o.kind !== 'soft') { let clip = 0; const who = {}, swept = new THREE.Box3(); for (let k = 0; k <= 6; k++) { set(k / 6); for (const m of mine) swept.union(boxOf(m)); } const hard = fixedM.filter(m => !clear(m) && !(o.seal || []).some(q => named(m, q)) && boxOf(m).intersectsBox(swept)); set(0); let w0 = world(); const K = 16;
      for (let k = 1; k <= K; k++) { set(k / K); const w1 = world(); w1.forEach((b, i) => { const a = w0[i], d = b.clone().sub(a), l = d.length(); if (l < 1e-4) return; const h = all(a, d.multiplyScalar(1 / l), l, hard)[0]; if (h) { clip++; const nm = nameOf(h.m); who[nm] = (who[nm] || 0) + 1; } }); w0 = w1; }
      add(o.name, 'no clip', clip === 0, clip ? `${clip} points of it pass through ${Object.entries(who).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([a, b]) => `${a} ×${b}`).join(', ')}` : `${pts.length} points move clear of every fixed part`); }
    set(0);
  }
  if (!only && (!plant || ['undeclared', 'flat', 'hole'].includes(plant))) {
    const all0 = () => { for (const o of [...opens, ...dropped]) o.set(0); g.updateMatrixWorld(true); }; all0();
    const dirs = []; for (let i = 0, n = 900; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; dirs.push(new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a))); }
    add('-', 'sections', sections.length > 0 || !!plain, !sections.length && plain ? plain : sections.length ? `${sections.length} rooms: ${sections.map(q => q.name).join(', ')}` : 'the model lists no sections (api.sections): what is inside it?');
    const eyesOf = q => (q.eyes || [q.eye]).map(V);
    if (plant === 'hole' && sections[0]) { const vis = meshes.filter(shown); for (const d of dirs) { const hs = all(eyesOf(sections[0])[0], d, 60, vis); if (hs.length && !hs.some(h => h.glass)) { for (const h of hs) h.m.visible = false; break; } } }
    if (plant === 'flat' && sections[0]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })); m.name = 'painted hatchway'; m.position.copy(eyesOf(sections[0])[0]).add(new THREE.Vector3(.3, 0, 0)); g.add(m); g.updateMatrixWorld(true); meshes.push(m); }
    for (const q of sections) { const vis = meshes.filter(shown), bx = new THREE.Box3(V(q.box[0]), V(q.box[1])), met = new Set(), backs = {}; let leave = 0, back = 0, n = 0, out = 0, ex = [];
      for (const e of eyesOf(q)) { if (!bx.containsPoint(e)) out++; for (const d of dirs) { n++; const hs = all(e, d, 60, vis), f = hs[0]; if (!f) { leave++; ex.push(d.toArray().map(v => +v.toFixed(2))); continue; } if (f.glass) { const b = hs.find(h => !h.glass); if (b && !b.back) for (const p of q.parts || []) if (named(b.m, p)) met.add(p); continue; }
          const fr = hs.find(h => !h.back && !h.glass); if (f.back && !(fr && fr.d < f.d + .004)) { back++; const k = nameOf(f.m); backs[k] = (backs[k] || 0) + 1; } else for (const h of fr && fr !== f ? [fr, f] : [f]) for (const p of q.parts || []) if (named(h.m, p)) met.add(p); } }
      const tops = Object.entries(backs).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([a, b]) => `${a} ×${b}`).join(', ');
      add(q.name, 'section', !out && !leave && !back && met.size >= 6, `${n} rays from inside: ${leave} leave the model, ${back} meet the back of a face${tops ? ` (${tops})` : ''}, ${met.size} named things seen (6 at least)${out ? ', the eye stands outside its box' : ''}${ex.length ? ', e.g. towards ' + JSON.stringify(ex.slice(0, 3)) : ''}`); }
    const WORKS = /\b(door|doors|hatch|lid|flap|window|windows|windscreen|pane|panes|panel|panels|louvre|grille|shutter|drawer|wheel|wheels|lever|handle|knob|crank|cap|valve|tap|fan|bogie|wiper|switch|switches|winder|button|pedal|key|shutter|shutters|grilles)\b/i;
    const listed = (n, L) => Object.keys(L).some(k => n === k || n.startsWith(k)), part = o => { let p = null; g.traverse(q => { if (!p && q.name === o.part) p = q; }); return p; }, works = opens.flatMap(o => [part(o), ...(o.linked || []).map(n => part({ part: n }))]).filter(Boolean), loose = new Set(), flats = new Set(), sz = new THREE.Vector3();
    for (const m of meshes) { const n = nameOf(m), chain = []; for (let q = m; q && q !== g; q = q.parent) if (q.name) chain.push(q.name); const dr = chain.some(c => listed(c, drawn));
      if (WORKS.test(n) && !works.some(w => under(m, w)) && !dr && !chain.some(c => listed(c, fixed))) loose.add(n);
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); m.geometry.boundingBox.getSize(sz); const d = sz.toArray().sort((a, b) => a - b); if (d[0] < .002 && d[1] * d[2] > .004 && !clear(m) && !dr) flats.add(n); }
    add('-', 'whole', loose.size === 0, loose.size ? `${loose.size} parts look as if they worked and do not: ${[...loose].slice(0, 12).join(', ')} (make them open, or say in api.fixed why the real one is fixed)` : `every part named like one that works does, or is listed: ${Object.keys(fixed).length} fixed, ${Object.keys(drawn).length} drawn`);
    add('-', 'flat face', flats.size === 0, flats.size ? `flat planes that stand in for a part: ${[...flats].slice(0, 12).join(', ')}` : 'no opaque plane but the listed paint and paper');
  }
  return { model: g.name, sections: sections.map(q => q.name), opens: opens.map(o => ({ name: o.name, part: o.part, kind: o.kind, motion: o.motion, limits: o.limits, source: o.source, inside: o.inside })), rows };
}, { plant: opt.plant || '', only: opt.only || '' });
await browser.close(); server.close();
if (errors.length || !res || res.error) { console.error('opencheck:', [...errors, res && res.error].filter(Boolean).join('\n')); process.exit(1); }
res.ok = res.rows.every(r => r.ok); if (opt.plant) res.plant = opt.plant;
for (const r of res.rows) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.rule.padEnd(9)} ${r.opening}: ${r.detail}`);
console.log(`OPENCHECK: ${res.ok ? 'pass' : 'FAIL'}`);
if (opt.out) { await mkdir(path.dirname(path.resolve(opt.out)), { recursive: true }); await writeFile(opt.out, JSON.stringify(res, null, 1) + '\n'); }
process.exit(res.ok ? 0 : 1);
