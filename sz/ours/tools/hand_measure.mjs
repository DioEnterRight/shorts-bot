#!/usr/bin/env node
// tools/hand_measure.mjs (Cons & Coins): measures how every hand holds what it holds, in the film itself (the verdict and its limits: tools/hand_rules.mjs).
// From the workspace root (sz/ws):
//   node ../ours/tools/hand_measure.mjs episodes/ex-cast-grip/index.html --q "s=.25&who=kurta&prop=tiffin" --t 1.1,2.1,3.1,3.7 --json out.json [--part handle] [--hands 1] [--dir pics] [--plant gap]
// At every moment of --t somebody must hold the part (a mesh or group of that name, default 'handle'). Palms, forearms and fingers come from the rig's own solved pose, distances from the
// handle's and the body's triangles, what is in front from the depth the rig draws its fist at (cast/figure.js drawHand).
// A part may say how it is meant to be held: part.userData.hold = { kind: 'bail' | 'strap' | 'shaft', axis: [x, y, z] (a shaft: from its free end into the body, its own frame) }; default: bail.
// --plant: the faults the check must catch (the bad fixtures): gap (the prop 8 cm under the hand) · sink (its body up in the fist) · open (a flat hand) · wrist (the hand bent off the forearm)
//   · place (held at the bail's foot) · poke (the handle 6 cm toward the camera, through the fist). The pictures of --dir show the planted fault too.
import http from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const opt = {}, [page, ...rest] = process.argv.slice(2); for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
const PLANTS = ['gap', 'sink', 'open', 'wrist', 'place', 'poke'];
if (!page || !opt.t || !opt.json || (opt.plant && !PLANTS.includes(opt.plant))) { console.error(`usage: hand_measure.mjs <page> --q query --t t1,t2 --json out [--part handle] [--hands 1|2] [--dir pics] [--plant ${PLANTS.join('|')}]`); process.exit(2); }
const { judge, line } = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'hand_rules.mjs')).href);
const ROOT = process.cwd(), EP = path.dirname(page).split(path.sep).join('/');
const puppeteer = (await import(pathToFileURL([['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']].map(p => path.join(ROOT, 'node_modules', 'puppeteer-core', ...p)).find(existsSync)).href)).default;
const chrome = [process.env.CHROME_PATH, ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe')),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find(existsSync);
if (!chrome) { console.error('Chrome not found; set CHROME_PATH.'); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const server = http.createServer(async (q, r) => {
  try { const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1), p = path.join(ROOT, rel); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    let b = await readFile(p);
    // the solved pose of every figure, taken where the rig draws it (served to this page only, the file stays as it is); a planted hand fault changes the pose before it is drawn
    if (rel === `${EP}/cast/figure.js`) { const s = String(b), at = 'J = solve(G, S); api.J = J;'; if (!s.includes(at)) throw new Error('figure.js: api.draw has changed, hand_measure cannot read the pose');
      b = s.replace(at, `${at} (globalThis.SZ_HANDS ||= new Map()).set(api, J); globalThis.SZ_PLANT_HAND?.(J, api);`); }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); } catch (e) { if (/hand_measure/.test(e.message)) console.error(e.message); r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--no-first-run'], protocolTimeout: 1800000 });
const tab = await browser.newPage(), errors = []; tab.on('pageerror', e => errors.push(String(e)));
await tab.setViewport({ width: 540, height: 960 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?${opt.q || 's=.25'}`);
await tab.waitForFunction('window.READY === true', { timeout: 900000 }).catch(() => errors.push('timeout waiting for READY'));

async function measure({ t, part, hands: want, plant, pic }) {
  const THREE = await import('three'), { ctx } = (window.ORG || window.ORG), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cam = ctx.camera, deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.clone().normalize().dot(b.clone().normalize())))) * 180 / Math.PI;
  const top = o => { let q = o; while (q.parent && q.parent !== ctx.scene) q = q.parent; return q; }, shown = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
  const parts = () => { const L = []; ctx.scene.traverse(o => { if (o.name === part && shown(o)) L.push(o); }); return L; };
  const tris = (root, skip) => { const L = []; root.updateMatrixWorld(true); root.traverse(m => { if (!m.isMesh || !m.geometry?.attributes?.position || m.isInstancedMesh || !shown(m)) return; for (let q = m; q; q = q.parent) if (q === skip) return;
      const a = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : a.count, g = i => V().fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); for (let i = 0; i + 2 < n; i += 3) { const T = new THREE.Triangle(g(i), g(i + 1), g(i + 2)); if (T.getArea() > 1e-10) L.push(T); } }); return L; };
  const near = (L, p) => { let d = 99, at = null; const q = V(); for (const T of L) { const x = T.closestPointToPoint(p, q).distanceTo(p); if (x < d) { d = x; at = q.clone(); } } return { d, at }; };
  const inside = (L, p) => { const hit = V(); let n = 0; for (const d of [[1, .013, .007], [-.011, 1, .017], [.009, -.015, -1]]) { const r = new THREE.Ray(p, V(...d).normalize()); let c = 0; for (const T of L) if (r.intersectTriangle(T.a, T.b, T.c, false, hit)) c++; if (c & 1) n++; } return n >= 2; };
  // the planted faults: the hand's in its pose before it is drawn, the prop's after the film has placed it
  window.SZ_PLANT_HAND = plant === 'open' || plant === 'wrist' ? J => { for (const k of ['L', 'R']) { if (!['fist', 'grip'].includes(J['hk' + k])) continue; if (plant === 'open') { J['hk' + k] = 'open'; continue; }
      const ax = J['ht' + k].clone().normalize(); for (const x of ['hd', 'hn']) J[x + k] = J[x + k].clone().applyAxisAngle(ax, 1.5); } } : null;
  window.SZ_HANDS = new Map(); window.render(t); ctx.scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
  const cp = V().setFromMatrixPosition(cam.matrixWorld), right = V(1, 0, 0).transformDirection(cam.matrixWorld), up = V(0, 1, 0).transformDirection(cam.matrixWorld), fwd = V(0, 0, -1).transformDirection(cam.matrixWorld);
  const H = []; for (const [api, J] of window.SZ_HANDS) { if (!api.mesh.visible) continue; for (const k of ['L', 'R']) if (J['hk' + k] !== 'pocket' && J['hk' + k] !== 'hide') H.push({ api, J, k, pa: J['pa' + k] }); }
  const out = [], missing = [];
  for (const P of parts()) {
    const root = top(P), reach = H.map(h => ({ h, d: near(tris(P), h.pa).d })).sort((a, b) => a.d - b.d).filter(x => x.d < .16).slice(0, want);
    if (reach.length < want) { missing.push({ t, part }); continue; }
    if (['gap', 'sink', 'place', 'poke'].includes(plant)) { const bh = new THREE.Box3().setFromObject(P), w = bh.getSize(V()), by = { gap: V(0, -.08, 0), sink: V(0, w.y + .03, 0), place: V(w.x > w.z ? w.x / 2 : 0, w.y * .8, w.x > w.z ? 0 : w.z / 2), poke: fwd.clone().multiplyScalar(-.06) }[plant];
      root.position.add(by); root.updateMatrixWorld(true); if (pic) { const up0 = (window.ORG || window.ORG).api.update; (window.ORG || window.ORG).api.update = (...a) => { const r = up0.apply((window.ORG || window.ORG).api, a); root.position.add(by); root.updateMatrixWorld(true); return r; }; window.render(t); (window.ORG || window.ORG).api.update = up0; } }
    const hold = { kind: 'bail', ...(P.userData.hold || {}) }, hs = tris(P), bs = tris(root, P), pts = []; for (const T of hs) pts.push(T.a, T.b, T.c, T.getMidpoint(V()));
    const bb = new THREE.Box3().setFromPoints(pts), size = bb.getSize(V()), mid = bb.getCenter(V());
    for (const { h } of reach) { const { api, J, k, pa } = h, G = api.G, L = G.handL, a = G.handW / 2, hx = J['hd' + k], tb = J['ht' + k], n = near(hs, pa), b = near(bs, pa);
      // the handle where the hand closes: its direction there (the long axis of the points around the grip) and its thickness across that
      const loc = pts.filter(p => p.distanceTo(n.at) < .05), c = loc.reduce((s, p) => s.add(p), V()).multiplyScalar(1 / loc.length); let ax = V(0, 0, 0), far = 0; for (const p of loc) { const d = p.clone().sub(c); if (d.lengthSq() > far) { far = d.lengthSq(); ax = d; } } ax.normalize();
      for (let i = 0; i < 12; i++) { const s = V(); for (const p of loc) { const d = p.clone().sub(c); s.addScaledVector(d, d.dot(ax)); } if (s.lengthSq() > 0) ax = s.normalize(); }
      let thick = 0; for (const p of loc) { const d = p.clone().sub(c); thick = Math.max(thick, 2 * d.addScaledVector(ax, -d.dot(ax)).length()); }
      const line = deg(ax, tb), axis = Math.min(line, 180 - line), reachLen = 1.3 * L, wrap = Math.min(360, reachLen / (Math.PI * Math.max(thick, .006)) * 360);   // four fingers curled over plus the thumb: 1.3 hand lengths
      // where on the handle
      let along; if (hold.kind === 'shaft') { const q = P.getWorldQuaternion(new THREE.Quaternion()), d = V(...(hold.axis || [0, -1, 0])).applyQuaternion(q), s = pts.map(p => p.dot(d)), lo = Math.min(...s), hi = Math.max(...s); along = (pa.dot(d) - lo) / (hi - lo); }
      else { const half = Math.max(size.x, size.z) / 2 || .01, off = Math.hypot(n.at.x - mid.x, n.at.z - mid.z) / half, drop = (bb.max.y - n.at.y) / Math.max(size.y, .01); along = Math.max(off, drop); }
      // the picture: the fist's outline round the palm, the depth it is drawn at (figure.js drawHand), the handle's points inside the outline
      const px = p => { const d = p.clone().sub(cp), z = d.dot(fwd); return { x: d.dot(right) / z, y: d.dot(up) / z, z }; }, c0 = px(pa), R = a * 1.05 / c0.z; let zH = c0.z; const bar = J['hb' + k]; if (J['hk' + k] === 'grip' && bar) { const ab = bar.b.clone().sub(bar.a), u = Math.max(0, Math.min(1, pa.clone().sub(bar.a).dot(ab) / ab.lengthSq())); zH = Math.min(zH, px(bar.a.clone().addScaledVector(ab, u)).z - .035); }
      const Q = pts.map(px), inF = Q.filter(q => Math.hypot(q.x - c0.x, q.y - c0.y) < R * .9), front = inF.filter(q => q.z < zH - .002), poke = inF.length ? front.length / inF.length : 0;
      const near2 = Q.filter(q => { const d = Math.hypot(q.x - c0.x, q.y - c0.y); return d > R && d < R * 2.4; }), ta = px(pa.clone().addScaledVector(ax, .05)), dir = [ta.x - c0.x, ta.y - c0.y], sd = near2.map(q => Math.sign((q.x - c0.x) * dir[0] + (q.y - c0.y) * dir[1]));
      const r1 = x => Math.round(x * 10) / 10; out.push({ t, who: api.def.name, hand: k, part: root.name ? `${root.name} ${part}` : part, kind: J['hk' + k], hold: hold.kind, gap_mm: r1(n.d * 1000), body_mm: bs.length ? r1((inside(bs, pa) ? -1 : 1) * b.d * 1000) : null, thick_mm: r1(thick * 1000), wrap_deg: r1(wrap),
        axis_deg: r1(axis), wrist_deg: r1(deg(J['ha' + k].clone().sub(J['el' + k]), hx)), along: Math.round(along * 100) / 100, poke: Math.round(poke * 100) / 100, sides: new Set(sd.filter(Boolean)).size, px: [(pa.clone().project(cam).x + 1) / 2, (1 - pa.clone().project(cam).y) / 2].map(x => Math.round(x * 1000) / 1000) }); }
    if (want === 2 && reach.length === 2) { const s = Math.round(reach[0].h.pa.distanceTo(reach[1].h.pa) * 1000); for (const g of out.slice(-2)) g.spacing_mm = s; }
  }
  if (!parts().length) missing.push({ t, part });
  return { out, missing, pic: pic ? window.grab() : null };
}
const res = { page: EP, q: opt.q || '', part: opt.part || 'handle', plant: opt.plant || null, grips: [], missing: [] };
if (opt.dir) await mkdir(opt.dir, { recursive: true });
if (!errors.length) for (const t of opt.t.split(',').map(Number)) { const r = await tab.evaluate(measure, { t, part: res.part, hands: +(opt.hands || 1), plant: opt.plant || null, pic: !!opt.dir }); res.grips.push(...r.out); res.missing.push(...r.missing);
  if (opt.dir) await writeFile(path.join(opt.dir, `t${t.toFixed(2)}.jpg`), Buffer.from(r.pic.split(',')[1], 'base64')); }
await browser.close(); server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const v = judge(res); await writeFile(opt.json, JSON.stringify(res, null, 1) + '\n'); v.rows.forEach(r => console.log(line(r))); console.log(`HAND MEASURE: ${v.ok ? 'pass' : 'FAIL'} (${v.rows.length} grips) -> ${opt.json}`); process.exit(v.ok ? 0 : 1);
