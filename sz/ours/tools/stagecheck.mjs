#!/usr/bin/env node
// tools/stagecheck.mjs (Cons & Coins, on the ORG engine): the staging / continuity check. Run from the workspace root (sz/ws):
//   node ../ours/tools/stagecheck.mjs episodes/<slug>/index.html [--fps 10] [--q "s=.25"] [--t0 0 --t1 12] [--json qc/<slug>/stagecheck.json] [--stills qc/<slug>/stagecheck]
// It plays the film at --fps (no video is written), reads the scene graph after every frame and fails (exit 1) on what a viewer reads as a mistake:
//   pop          a character or a prop appears or vanishes while it is in the frame (not at a listed cut)
//   cut-pop      a character or a prop appears or vanishes across a cut that keeps the same place and time (a reverse angle, "40 m back along the train")
//   teleport     a character or a prop jumps between two frames of one shot
//   reveal       a character who is at the place is first seen long after the place's establishing frame, standing still (no entrance):
//                "only two people, then suddenly four"
//   sit-on-air   a figure sits (hips low, no knee on the ground) with nothing under the hips: "they sat, but there was no chair"
//   float        a standing figure's feet are off every surface for more than 0.4 s
//   sunk         a standing figure's feet are under the floor (the surface below the hips lies above both ankles): the legs end in the ground. Judges have overlooked it when something else in the picture was wanted
//   lean         somebody stands bent out like a falling board: straight legs, the hips far beside the feet, the head further out still, and no wall, rail, prop or person near enough to hold them
//                A card that the film moves, turns or resizes after its draw (a giant, somebody on the ceiling) is measured where the viewer sees it, not where its shadow bodies stayed.
//                --only a,b = only these rules count; --listed = what lines.json wants counts before its judge has said yes (the look step asks that judge right after)
//   self-moving  a prop moves with no hand on it ("the sacks came out of the air", notes flying up from a table by themselves)
//   floating     a handled prop rests in the air (put down above the ground, a pile in mid-air); a thing that hangs on a wall all the time, its back on it, is not floating
//   hidden-hand  a prop is held off every surface by a hand the viewer cannot see (drawn behind the holder's body, or covered by the prop itself):
//                the viewer sees a box hanging in the air
//                (the far arm of a cast/figure.js puppet is drawn behind the body; carry on the camera side or in both hands)
//                (a two-hand hold with one hand in view, a thin prop, or a prop mostly behind the holder's body, does not count; support under a prop is
//                searched from its top, so a spike driven into a tie rests on the tie)
//   hand-in-prop a hand is inside a moving prop (palm centre > 1 cm inside its box): the drawn hand sinks into it ("the hand clips into what it holds")
//                (a ROUND prop, a sack, a ball, a barrel: 6 of its 8 box corners empty, is measured against its own mesh, not its box: the box hides gaps)
//   hand-jump    a hand stays on a held prop but jumps across it between two frames (> 8 cm, > 1.2 m/s in the prop's frame): the grip switching faces
//   grip-place   a hand on a held box is pressed on a face, > 6 cm from every edge and not under it (also, while it is set down, a hand pressed
//                on its top), or a prop
//                declared grip 'handle' is held away from its part named handle ("not holding it like a person")
//   hand-gap     the hand nearest a carried prop is > 4.5 cm off its surface (a visible gap between hand and prop)
//                (all three in the prop's own box; thin or long props held round a handle and parts of a bigger prop are left out of the first two)
//   through      a prop or a figure passes through solid geometry between two frames (a wall, a closed door, the side of a coach)
//   rail-grip    a hand declared on a fixed part (the film's railGrips: a grab rail, a door's pull, a lever) is not closed round it (palm > 3.5 cm off the part's
//                mesh), or the viewer never sees it there (out of the frame, behind the head or the body, behind a wall); every such grip joins the grip sheet
//   hand-in-surface, take-jump, hand-snap, hand-absent, hand-on-near-face   the hands themselves (see the block above the narration rules); --strict = free-model work's tighter limits
//   fist-cut     the edge of a held box cuts a piece out of the fist on a face the viewer sees (>= 25 % of the fist, two frames in a row). A WARNING until
//                lib/staging.js has the repair (it is in our own clean films too, MISTAKES SZ3J): printed as 'warn', written to the json as fist_cuts,
//                never a finding; with --fist-cut it fails like every other rule
// With lines.json next to the page (every line: shows: [names]; top level: plant { line, object }, payoff { line, object }):
//   no-proof / not-shown   a sentence names nothing, or what it names is in the frame on less than half of its words ("picture proves narration")
//   plant-late / plant-not-shown / payoff-not-shown / payoff-tail   the twist object planted in the first third, paid off on screen, ≤ 20 s after the payoff
//   hook-growth            the subject of the first sentence is ≥ 1.15× taller at 1 s than at 0 s (the hook pushes in)
//   same-place-cut         a hard cut inside one place and time: one continuous camera; cut only where the place or the time changes
//   head-cut, foot-through   for the film judge, written as watch.json beside --json and printed as 'watch', never a finding: a head the frame edge cuts for > .5 s, a foot that goes through a solid thing
//   camera-one-side, camera-all-in-one, camera-not-followed, camera-jerk   the camera stays on one side, shows everybody all the time, or does not go with what moves (camera_rules.mjs; printed as 'hint', never a finding)
// A reveal by a continuous camera move (a pull-back on a crowd) is allowed and printed as a note; a reveal right after a cut fails.
// The film (the object film.js build returns) may declare exceptions, each with a reason (they print in the report):
//   staging: { establish: 1.5,                                   seconds after a place starts in which everyone there must be in the frame once
//              enters: [{ who, t, why }],                        a late reveal that is wanted (who = figure name or regex, t = time of the reveal ± 1 s)
//              pops:   [{ match, t0, t1, why }],                 objects allowed to appear/vanish in view (FX bursts); match = object name or regex
//              free:   [{ match, t0, t1, why }],                 props allowed to move without a hand (thrown, falling, blown, on a belt)
//              air:    [{ who, t0, t1, why }] }                  figures allowed off the ground (a jump, a climb on a rope)
//   railGrips: [{ who, hand: 'L'|'R', part, t0, t1, seen }]   hands that close round a fixed part (lib/boarding.js B.holds); seen: false = only the touch is measured
//   cuts: [{ t, why, skip }] (the pack's field): skip: true, or a why with "later", "days", "next morning"…, marks a cut that jumps in time.
// Name the props (obj.name = 'mail sack 3'): the report uses names; unnamed objects are reported by type, size and position.
// Rules and helpers: sz/ours/CONTINUITY.md, sz/ours/lib/staging.js. Exit 0 = STAGECHECK: pass.
import http from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const argv = process.argv.slice(2), page = argv[0];
const opt = {}; for (let i = 1; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
if (!page || page.startsWith('--')) { console.error('usage: node ../ours/tools/stagecheck.mjs episodes/<slug>/index.html [--fps 10] [--q "s=.25"] [--t0 a --t1 b] [--json f] [--stills dir]'); process.exit(2); }
const ROOT = process.cwd(), FPS = +(opt.fps || 10);
let puppeteer;
for (const p of [['lib', 'esm', 'puppeteer', 'puppeteer-core.js'], ['lib', 'puppeteer', 'puppeteer-core.js']]) { const f = path.join(ROOT, 'node_modules', 'puppeteer-core', ...p); if (!puppeteer && existsSync(f)) try { puppeteer = (await import(pathToFileURL(f).href)).default; } catch {} }
if (!puppeteer) puppeteer = (await import('puppeteer-core')).default;
const chrome = process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH
  : (process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : process.platform === 'win32' ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(b => path.join(b, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    : ['/usr/bin/google-chrome', '/usr/bin/chromium']).find(existsSync);
if (!chrome) { console.error('Chrome not found; set CHROME_PATH.'); process.exit(1); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wav': 'audio/wav' };
const server = http.createServer(async (q, r) => {
  try { const p = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const b = await readFile(p); r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const flags = process.platform === 'darwin' ? ['--use-angle=metal'] : process.platform === 'win32' ? ['--use-angle=d3d11'] : [];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 900000, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...flags, '--no-first-run'] });
const tab = await browser.newPage(), errors = [];
tab.on('pageerror', e => errors.push(String(e))); tab.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
tab.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`); });
await tab.setViewport({ width: 1080, height: 1920 });
await tab.goto(`http://127.0.0.1:${server.address().port}/${page.split(path.sep).join('/')}?${opt.q || 's=.25'}`);
await tab.waitForFunction('window.READY === true', { timeout: 900000 }).catch(() => errors.push('timeout waiting for READY'));
const bye = async code => { await browser.close(); server.close(); process.exit(code); };
if (errors.length) { console.error('Page errors:\n' + errors.join('\n')); await bye(1); }

// ───────────────────────── page side: sampling (runs in the browser) ─────────────────────────
async function pageInit() {
  const THREE = await import('three');
  // three-mesh-bvh (MIT, sz/ws dependency): bounding-volume trees make the many raycasts per frame cheap on big terrains
  let bvh = null; try { bvh = await import('/node_modules/three-mesh-bvh/build/index.module.js'); THREE.Mesh.prototype.raycast = bvh.acceleratedRaycast; } catch (e) { console.warn('stagecheck: no three-mesh-bvh, slow raycasts'); }
  const built = new WeakSet(), tree = m => { const g = m.geometry; if (!bvh || !g || built.has(g) || !g.attributes?.position) return; built.add(g); try { g.boundsTree = new bvh.MeshBVH(g); } catch {} };
  const { ctx, api } = (window.ORG || window.ORG), sc = ctx.scene, cam = ctx.camera;
  const FX = /spark|smoke|steam|dust|puff|fx|flash|glow|ray|beam|fog|rain|snow|flake|leaf|leaves|cloud|sky|halo|flare|shadow|decal|caption|ember|fire|flame|bubble|splash/i;
  const SOFT = /grass|hay|straw|foliage|leaf|leaves|bush|reed|weed|flower|fern|card|billboard|fog|smoke|steam|dust|glow|beam|ray|light ?cone|halo|sky|cloud|water|shadow|decal|haze|mist/i;
  const V = () => new THREE.Vector3(), box = new THREE.Box3(), rc = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0);
  const mat0 = m => Array.isArray(m.material) ? m.material[0] : m.material;
  const chainName = o => { let s = ''; for (let q = o; q && q !== sc; q = q.parent) s += ' ' + (q.name || ''); return s; };
  // figures: the card mesh 'figure:<name>' followed by its shadow proxy group (cast/figure.js make())
  const figs = [], names = {};
  sc.children.forEach((c, i) => { if (c.isMesh && /^figure:/.test(c.name)) { const prox = sc.children[i + 1]; if (prox && prox.isGroup && prox.children.length >= 15) {
    const base = c.name.slice(7) || '?'; names[base] = (names[base] || 0) + 1; figs.push({ mesh: c, prox, name: names[base] > 1 ? `${base}#${names[base]}` : base }); } } });
  const figSet = new Set(figs.flatMap(f => [f.mesh, f.prox]));
  const underFig = o => { for (let q = o; q; q = q.parent) if (figSet.has(q)) return true; return false; };
  // tracked items: the scene's top-level objects (sets, vehicles, props) and the children of top-level prop groups (crowdProps …)
  const items = []; const addItem = (o, label) => items.push({ o, label, id: items.length });
  sc.children.forEach((c, i) => { if (figSet.has(c) || c.isLight || c.isCamera || (!c.isMesh && !c.isGroup && !c.isObject3D)) return; if (c.type === 'Scene') return;
    if (c.isGroup && /props/i.test(c.name) && c.children.length) c.children.forEach((k, j) => addItem(k, `${c.name}[${j}]`)); else addItem(c, `#${i}`); });
  const meshCount = o => { let n = 0; o.traverse(m => { if (m.isMesh) n++; }); return n; };
  const solid = m => { if (!m.isMesh || m.isInstancedMesh && mat0(m)?.alphaTest > 0) return false; const a = mat0(m); if (!a || a.visible === false || a.colorWrite === false || a.depthWrite === false) return false;
    if (a.transparent && (a.opacity ?? 1) < .6) return false; if (a.blending === THREE.AdditiveBlending) return false;
    if (a.isMeshBasicMaterial && a.color && Math.max(a.color.r, a.color.g, a.color.b) > 1.2) return false; /* HDR flashes and glows (impact stars, muzzle fire) */ if ((a.alphaTest || 0) > 0) return false; if (m.isPoints || m.isLine || m.isSprite) return false; return !SOFT.test(chainName(m)); };
  for (const it of items) { it.nm = meshCount(it.o); let nm = it.o.name; if (!nm) it.o.traverse(m => { if (!nm && m.name && m !== it.o) nm = m.name; }); it.name = it.o.name || (nm ? `${nm} (${it.label})` : `${it.o.type} ${it.label}`); let solidAny = false; it.o.traverse(m => { if (!solidAny && m.isMesh && !m.isPoints && !m.isSprite && solid(m)) solidAny = true; }); it.fx = FX.test(chainName(it.o) + ' ' + it.name) || !solidAny; }
  // nested props: children of a set or vehicle whose local position or visibility changes during the film (a sack taken out of a van). Probed at 7 times.
  // Mechanism parts (doors, wheels, rods …) and animals move by themselves and are not props.
  { const MECH = /door|hatch|lid|gate|shutter|wheel|axle|rod|piston|lever|valve|crank|gear|bogie|fan|flap|panel|\bcap\b|window|wiper|button|pedal|switch|knob|winder|sunflower|rotor|blade|propeller|flag|hen|chicken|bird|dog|cat|horse|cow|sheep|pig|duck|fish|gull|crow|smoke|steam|flame|cloud/i;
    const cand = []; for (const it of items) it.o.traverse(o => { if (o !== it.o && (o.isMesh || o.isGroup) && !underFig(o)) cand.push([o, it]); });
    if (cand.length && cand.length < 60000 && api.update && !api.layers) {
      const snaps = [0, .15, .3, .45, .6, .75, .9].map(f => { api.update(f * window.DUR, f * window.DUR); return cand.map(([o]) => [o.position.x, o.position.y, o.position.z, o.visible ? 1 : 0]); });
      const dyn = new Set(cand.filter(([o], i) => snaps.some(sn => Math.abs(sn[i][0] - snaps[0][i][0]) + Math.abs(sn[i][1] - snaps[0][i][1]) + Math.abs(sn[i][2] - snaps[0][i][2]) > .01 || sn[i][3] !== snaps[0][i][3])).map(([o]) => o));
      for (const [o, it] of cand) { if (!dyn.has(o)) continue; let up = false; for (let q = o.parent; q && q !== it.o; q = q.parent) if (dyn.has(q)) up = true; if (up) continue;
        if (MECH.test(chainName(o)) || o.userData.szFixed) continue;   // szFixed: tied to its model (a label on a bag's cord), it moves only as the model opens
        const b = new THREE.Box3().setFromObject(o); if (b.isEmpty() || b.getSize(new THREE.Vector3()).length() > 3.5) continue;
        addItem(o, `${it.name} > ${o.name || o.type}`); items[items.length - 1].nested = true; it.hasNested = true; } } }
  for (const it of items.filter(x => x.nested)) { it.nm = meshCount(it.o); it.name = it.o.name ? `${it.o.name} (in ${it.label.split(' > ')[0]})` : it.label; let solidAny = false; it.o.traverse(m => { if (!solidAny && m.isMesh && solid(m)) solidAny = true; }); it.fx = !solidAny; }
  // which tracked item a mesh belongs to (nested props come later in items, so they win): the hand rules name the surface a hand sinks into
  const meshItem = new Map(); for (const it of items) it.o.traverse(m => { if (m.isMesh) meshItem.set(m, it.id); });
  // thin or long, in the prop's own frame (a tilted hammer's world box looks fat): its oriented box, measured once at build time
  sc.updateMatrixWorld(true);
  for (const it of items) { const inv = it.o.matrixWorld.clone().invert(), ob = new THREE.Box3(), obB = new THREE.Box3(), m4 = new THREE.Matrix4();
    // a prop declared grip 'handle' (lib/staging.js track) with a part named handle: the hand is measured at that part, the body box without it
    it.hdl = it.o.userData && it.o.userData.szGrip === 'handle' ? (() => { let h = null; it.o.traverse(m => { if (!h && m !== it.o && /handle|bail|grip/i.test(m.name || '')) h = m; }); return h; })() : null;
    it.o.traverse(m => { if (!m.isMesh || !m.geometry) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld)); ob.union(b);
      let inH = false; for (let q = m; q && q !== it.o; q = q.parent) if (q === it.hdl) inH = true; if (!inH) obB.union(b); });
    it.neck = it.o.userData && it.o.userData.szGrip === 'neck' ? (() => { let h = null; it.o.traverse(m => { if (!h && m.isMesh && /handle/i.test(m.name || '')) h = m; }); return h; })() : null;   // grip 'neck': a hand may close round that thin part
    it.obB = it.hdl && !obB.isEmpty() ? obB.clone() : null;
    it.ob = ob.isEmpty() ? null : ob.clone();   // its own box, for the hand rules
    const sz = ob.isEmpty() ? null : ob.getSize(new THREE.Vector3()), sw = it.o.getWorldScale(new THREE.Vector3()); const d = sz ? [sz.x * sw.x, sz.y * sw.y, sz.z * sw.z].sort((a, b) => a - b) : null; it.osz = d ? d.map(v => +v.toFixed(3)) : null;
    it.thin = !!d && (d[1] < .15 || d[2] >= 3 * d[1]);   // two small sides (a bottle, a spike) or rod-like (a sledgehammer 3.4×, a rifle); a flat box (a board game) can cover a hand
    // a ROUND prop (a sack, a ball, a barrel): most corners of its own box are empty, so the box hides a gap between a hand and the real surface
    // (and calls a hand at an empty corner "on it"). Its triangles (prop frame, metres) are kept so the hand rules measure the mesh itself.
    if (it.ob && !it.thin && !it.hdl) { const sw3 = it.o.getWorldScale(new THREE.Vector3()), tris = [], A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), C3 = new THREE.Vector3();
      let n = 0; it.o.traverse(m => { if (!m.isMesh || !m.geometry?.attributes?.position || m.isInstancedMesh) return; const pos = m.geometry.attributes.position, ix = m.geometry.index, k = ix ? ix.count : pos.count; n += k / 3; });
      if (n > 0 && n <= 16000) { it.o.traverse(m => { if (!m.isMesh || !m.geometry?.attributes?.position || m.isInstancedMesh || mat0(m)?.side === THREE.BackSide) return; const pos = m.geometry.attributes.position, ix = m.geometry.index, k = ix ? ix.count : pos.count, M = m4.multiplyMatrices(inv, m.matrixWorld).clone();
          const vtx = (j, out) => out.fromBufferAttribute(pos, ix ? ix.getX(j) : j).applyMatrix4(M).multiply(sw3);
          for (let j = 0; j + 2 < k; j += 3) { vtx(j, A3); vtx(j + 1, B3); vtx(j + 2, C3); const tr = new THREE.Triangle(A3.clone(), B3.clone(), C3.clone()); if (tr.getArea() > 1e-9) tris.push(tr); } });   // degenerate triangles (a lathe's axis) give NaN
        const mn = ob.min.clone().multiply(sw3), mx = ob.max.clone().multiply(sw3), cr = Math.max(.03, .12 * Math.min(mx.x - mn.x, mx.y - mn.y, mx.z - mn.z)); let empty = 0;
        for (let k = 0; k < 8; k++) { const q = new THREE.Vector3(k & 1 ? mx.x : mn.x, k & 2 ? mx.y : mn.y, k & 4 ? mx.z : mn.z); let best = 99; for (const tr of tris) best = Math.min(best, tr.closestPointToPoint(q, A3).distanceTo(q)); if (best > cr) empty++; }
        if (empty >= 6 || it.neck) { it.round = true; it.tris = tris; } } }
    if (it.ob) it.oc = it.ob.getCenter(new THREE.Vector3()).multiply(it.o.getWorldScale(new THREE.Vector3())).toArray(); }   // its own centre (metres), for the half-turn symmetry of hand-jump
  // signed distance (metres, negative inside) from a point in the prop frame (metres) to a round prop's mesh: the nearest triangle, inside by ray parity on 3 axes
  const ray3 = new THREE.Ray(), hitP = new THREE.Vector3(), cpt = new THREE.Vector3();
  const meshSd = (tris, P) => { let d = 99; for (const tr of tris) d = Math.min(d, tr.closestPointToPoint(P, cpt).distanceTo(P)); let ins = 0;
    for (const dir of [[1, .013, .007], [-.011, 1, .017], [.009, -.015, -1]]) { ray3.set(P, new THREE.Vector3(...dir).normalize()); let c = 0; for (const tr of tris) if (ray3.intersectTriangle(tr.a, tr.b, tr.c, false, hitP)) c++; if (c & 1) ins++; }
    return ins >= 2 ? -d : d; };
  const visOf = o => { if (!o.visible) return false; let any = false; o.traverseVisible(m => { if (!any && m.isMesh && (mat0(m)?.visible !== false)) any = true; }); return any; };
  // camera projection (after render(t) the camera of the frame is set)
  const inFrameBox = b => { cam.updateMatrixWorld(); const p = V(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, any = false;
    for (let k = 0; k < 8; k++) { p.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z); const d = p.clone().applyMatrix4(cam.matrixWorldInverse); if (d.z > -.15) continue; any = true;
      p.project(cam); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    _h = any ? (Math.min(1, y1) - Math.max(-1, y0)) / 2 : 0; return any && x1 > -1 && x0 < 1 && y1 > -1 && y0 < 1; };
  let _h = 0;
  const inFramePt = q => { const d = q.clone().applyMatrix4(cam.matrixWorldInverse); if (d.z > -.2) return null; const p = q.clone().project(cam); return Math.abs(p.x) <= .98 && Math.abs(p.y) <= .98 ? [(p.x + 1) / 2, (1 - p.y) / 2] : null; };
  let solids = [], statics = [];
  // hung: the back of the thing touches a wall: four points spread over it all meet an upright face, turned to it, within 3 cm of its box (world axes and the thing's own)
  const onWall = (bx, e, skip) => { const V3 = (...a) => new THREE.Vector3(...a), c = bx.getCenter(V3()), h = bx.getSize(V3()).multiplyScalar(.5), own = [V3(e[0], 0, e[2]), V3(e[8], 0, e[10])].filter(v => v.lengthSq() > 1e-6).map(v => v.normalize());
    for (const a of [V3(1, 0, 0), V3(0, 0, 1), ...own]) for (const s of [1, -1]) { const d = a.clone().multiplyScalar(s), side = V3(-d.z, 0, d.x), he = Math.abs(d.x) * h.x + Math.abs(d.z) * h.z, w = Math.abs(side.x) * h.x + Math.abs(side.z) * h.z;
      if ([[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]].every(([u, v]) => { const q = castRay(c.clone().addScaledVector(side, u * w).add(V3(0, v * h.y, 0)), d, he + .03, skip); return q && q.face && q.face.normal.clone().transformDirection(q.object.matrixWorld).dot(d) < -.95; })) return true; }
    return false; };
  const castRay = (o, dir, far, skip, list = solids) => { rc.set(o, dir); rc.near = 0; rc.far = far; rc.firstHitOnly = true; const hs = rc.intersectObjects(list, false); for (const h of hs) if (!skip || !skip(h.object)) return h; return null; };
  const occluded = (q, skip) => { const cp = V().setFromMatrixPosition(cam.matrixWorld), d = q.clone().sub(cp), l = d.length(); const h = castRay(cp, d.normalize(), l - .25, skip); return !!h; };
  const through = (a, b, skip) => { const d = b.clone().sub(a), l = d.length(); if (l < .02 || l > 3) return null; const n = d.clone().normalize();
    const h = castRay(a, n, l, skip, statics) || castRay(b, n.clone().negate(), l, skip, statics); if (!h) return null;
    const m = h.object, mt = mat0(m), side = mt.side; mt.side = THREE.DoubleSide; rc.set(b, n); rc.near = 0; rc.far = 50; const g = rc.intersectObject(m, false)[0]; mt.side = side;
    const inside = !!(g && g.face && g.face.normal.clone().transformDirection(m.matrixWorld).dot(n) > 0);
    return ((inside ? 'ends inside ' : 'crosses ') + (m.name || m.parent?.name || m.type) + chainName(m)).trim().slice(0, 90); };
  const projRect = b => { const q = V(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let k = 0; k < 8; k++) { q.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return [x0, x1, y0, y1]; };
  const overlapFrac = (a, b) => { const w = Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])), h = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[2], b[2])); return w * h / Math.max(1e-9, (a[1] - a[0]) * (a[3] - a[2])); };
  const segOf = (m, out) => { const d = V().set(0, 1, 0).applyQuaternion(m.quaternion), l = m.scale.y / 2; out[0] = m.position.clone().addScaledVector(d, -l); out[1] = m.position.clone().addScaledVector(d, l); return out; };
  const under = (o, root) => { for (let q = o; q; q = q.parent) if (q === root) return true; return false; };
  // grips on fixed parts: the part's meshes (found by name once) and, per frame, how far the palm is from them and whether the viewer sees the fist
  const railG = (api.railGrips || []).map(g => { let o = null; sc.traverse(q => { if (!o && q.name === g.part) o = q; }); const ms = []; if (o) o.traverse(m => { if (m.isMesh) { tree(m); ms.push(m); } }); return { g, o, ms, f: figs.findIndex(f => f.name === g.who) }; });
  const meshDist = (ms, p) => { let best = 99; const q = V(), tri = new THREE.Triangle(), c = V(); for (const m of ms) { q.copy(p); m.worldToLocal(q); const sw = m.getWorldScale(V()).x, g = m.geometry;
      if (g.boundsTree) { const h = g.boundsTree.closestPointToPoint(q, {}, 0, best / sw); if (h) best = Math.min(best, h.distance * sw); continue; }
      const a = g.attributes.position, ix = g.index, n = ix ? ix.count : a.count; for (let i = 0; i < n; i += 3) { tri.setFromAttributeAndIndices(a, ix ? ix.getX(i) : i, ix ? ix.getX(i + 1) : i + 1, ix ? ix.getX(i + 2) : i + 2); tri.closestPointToPoint(q, c); best = Math.min(best, c.distanceTo(q) * sw); } } return best; };
  let prev = null;
  const sample = (t, cutBetween) => {
    // the film's update(t, t) places the camera and poses everything without drawing a frame (no GL, no post); films with layers (dissolves) are drawn
    if (api.update && !api.layers) api.update(t, t); else window.render(t); sc.updateMatrixWorld(true); cam.updateMatrixWorld(true);
    solids = []; sc.traverseVisible(m => { if (m.isMesh && !underFig(m) && solid(m)) { tree(m); solids.push(m); } });
    const cp = V().setFromMatrixPosition(cam.matrixWorld), cf = V().set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()));
    const row = { t, cam: [cp.x, cp.y, cp.z, cf.x, cf.y, cf.z, cam.fov], F: [], I: [] };
    // items, pass A: visibility, box, motion
    const boxes = [], movers = [];
    for (const it of items) { const vis = visOf(it.o), I = { v: vis }; let bx = null;
      if (vis) { box.setFromObject(it.o); if (!box.isEmpty()) { bx = box.clone(); const c = bx.getCenter(V()), sz = bx.getSize(V()); I.c = c.toArray(); I.d = sz.length(); I.lo = bx.min.y; I.inF = inFrameBox(bx); I.sh = +_h.toFixed(4);
          // a set or vehicle whose own transform did not change is not moving just because a prop inside it moves (its walls and doors stay walls)
          const mw = it.o.matrixWorld.elements, moved = it.mw && mw.some((x, j) => Math.abs(x - it.mw[j]) > 1e-4); it.mw = [...mw];
          const pi = prev && prev.I[it.id]; if (!cutBetween && pi && pi.v && pi.c && (moved || (!it.hasNested && Math.hypot(c.x - pi.c[0], c.y - pi.c[1], c.z - pi.c[2]) > .002))) movers.push(it.o); } }
      boxes.push(bx); row.I.push(I); }
    statics = solids.filter(m => !movers.some(o => under(m, o)));
    // figures (joints from the shadow proxy of cast/figure.js: head, body, hat, 8 limb segments, 2 feet, 2 palms)
    const palms = [];
    figs.forEach((f, fi) => {
      const ex = f.prox.visible || f.mesh.visible, c = f.prox.children, F = { ex };
      const sh = [3, 4, 5, 6, 7, 8, 9, 10].map(j => segOf(c[j], []));
      const head = c[0].position.clone(), hipL = sh[2][0], kneeL = sh[2][1], ankL = sh[3][1], hipR = sh[6][0], kneeR = sh[6][1], ankR = sh[7][1];
      const palmL = c[13].visible ? c[13].position.clone() : sh[1][1], palmR = c[14].visible ? c[14].position.clone() : sh[5][1];
      const pel = hipL.clone().add(hipR).multiplyScalar(.5);
      { const p = V(), q = new THREE.Quaternion(), s = V(), q0 = cam.getWorldQuaternion(new THREE.Quaternion()), base = pel.clone().addScaledVector(V().set(0, 1, 0).applyQuaternion(q0), .3), one = V().set(1, 1, 1);      // cast/figure.js draws the card .3 m above the hips, square to the camera, size 1
        f.mesh.matrixWorld.decompose(p, q, s); if (ex && (p.distanceTo(base) > .05 || q0.angleTo(q) > .09 || s.distanceTo(one) > .03)) { const W = new THREE.Matrix4().compose(p, q, s).multiply(new THREE.Matrix4().compose(base, q0, one).invert()); for (const v of new Set([...sh.flat(), head, palmL, palmR, pel])) v.applyMatrix4(W); } }
      F.pel = pel.toArray(); F.head = head.toArray();
      if (ex) { const cp0 = V().setFromMatrixPosition(cam.matrixWorld), cf0 = V().set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())), dz = q => q.clone().sub(cp0).dot(cf0);
        // cast/figure.js draws an arm behind the body when its elbow-hand midpoint is > 3 cm deeper than the body (its 'back' list): that hand and what it holds are covered
        const zMid = dz(c[1].position), behind = (el, ha) => (dz(el) + dz(ha)) / 2 > zMid + .03, rect = projRect(new THREE.Box3().setFromObject(c[1]));
        palms.push({ p: palmL, el: sh[0][1], hid: behind(sh[0][1], sh[1][1]), rect, zb: zMid, who: f.name + ' L' }, { p: palmR, el: sh[4][1], hid: behind(sh[4][1], sh[5][1]), rect, zb: zMid, who: f.name + ' R' });
        const dn = q => { const h = castRay(q.clone().add(V().set(0, .02, 0)), DOWN, 6, null); return h ? h.distance - .02 : 99; };
        F.dP = dn(pel); F.fl = pel.y - F.dP; if (F.dP > 90) { const d = dn(head); if (d < 90) F.fl = head.y - d; }      // the floor the figure stands in; hips that are under it already see none: then the head's
        F.dK = [dn(kneeL), dn(kneeR)]; F.dA = [dn(ankL), dn(ankR)]; F.ank = [ankL.y, ankR.y]; F.leg = hipL.distanceTo(kneeL) + kneeL.distanceTo(ankL); F.ff = Math.hypot((ankL.x + ankR.x) / 2 - pel.x, (ankL.z + ankR.z) / 2 - pel.z);
        { const e = V().set(ankR.x - ankL.x, 0, ankR.z - ankL.z), k = Math.max(0, Math.min(1, ((pel.x - ankL.x) * e.x + (pel.z - ankL.z) * e.z) / Math.max(1e-6, e.lengthSq()))), o = V().set(pel.x - ankL.x - e.x * k, 0, pel.z - ankL.z - e.z * k), off = o.length(), up = pel.y - (ankL.y + ankR.y) / 2;      // the hips beside the feet
          if (off > .36 * Math.abs(up) && up > .5 * F.leg && Math.min(hipL.distanceTo(ankL), hipR.distanceTo(ankR)) > .9 * F.leg && (o.normalize(), head.clone().sub(pel).dot(o) > .05)) { const near = (q, d, l) => castRay(q, d, l, null), six = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]].map(d => V().set(...d));
            F.ln = [pel, pel.clone().lerp(head, .5), head].some(q => near(q, o, .32)) || [palmL, palmR].some(q => six.some(d => near(q, d, .18))) || figs.some((g, j) => j !== fi && (g.prox.visible || g.mesh.visible) && g.mesh.position.distanceTo(f.mesh.position) < .6) ? 0 : +(Math.atan2(off, up) * 180 / Math.PI).toFixed(0); } }
        const fp = inFramePt(head) || inFramePt(pel); F.fr = fp; F.inF = !!fp;
        { const R = c[0].scale.x, h0 = head.clone().project(cam), e = head.clone().add(V().setFromMatrixColumn(cam.matrixWorld, 0).normalize().multiplyScalar(R)).project(cam); if (dz(head) > .1) F.hd = [h0.x, h0.y, Math.abs(e.x - h0.x), Math.abs(e.x - h0.x) * cam.aspect].map(v => +v.toFixed(3)); }
        F.an3 = [ankL.toArray(), ankR.toArray()]; { const p0 = prev && !cutBetween && prev.F[fi]; if (p0 && p0.ex && p0.an3) F.foot = through(new THREE.Vector3(...p0.an3[0]), ankL, null) || through(new THREE.Vector3(...p0.an3[1]), ankR, null) || null; }
        { const a = head.clone().add(V().set(0, .27, 0)).project(cam), b = V().set((ankL.x + ankR.x) / 2, Math.min(ankL.y, ankR.y) - .06, (ankL.z + ankR.z) / 2).project(cam); F.sh = +(Math.abs(a.y - b.y) / 2).toFixed(4); } F.occ = F.inF ? occluded(pel.clone().lerp(head, .5)) : false;
        const pf = prev && !cutBetween && prev.F[fi]; if (pf && pf.ex) F.thr = through(new THREE.Vector3(...pf.pel), pel, null) || through(new THREE.Vector3(...pf.head), head, null); }
      row.F.push(F); });
    row.P = palms.map(q => [q.who, ...q.p.toArray().map(v => +v.toFixed(4)), q.hid && (() => { const n = q.p.clone().project(cam), [x0, x1, y0, y1] = q.rect; return n.x > x0 && n.x < x1 && n.y > y0 && n.y < y1; })() ? 1 : 0]);   // 'behind the body' = its arm is drawn behind the body AND the fist lies within the body's outline (held out beside it, the fist is seen)
      // every palm (the hand rules after the run; --rows dumps them)
    row.PN = palms.map(q => { const p = q.p.clone().project(cam); return [+p.x.toFixed(3), +p.y.toFixed(3)]; });   // and where it is on screen
    // the surfaces under each palm in the frame (a ray down from 30 cm above it, every solid hit, nearest first): a palm whose centre is under or just
    // above a surface sinks into it (the mitten into the crate under the parcel it takes). Node drops the hits on the prop the hand holds.
    row.S = palms.map(q => { if (!inFramePt(q.p)) return null; rc.set(q.p.clone().add(V().set(0, .3, 0)), DOWN); rc.near = 0; rc.far = .9; rc.firstHitOnly = false;
      return rc.intersectObjects(solids, false).slice(0, 6).map(h => [+h.point.y.toFixed(4), meshItem.get(h.object) ?? -1, String(h.object.name || h.object.parent?.name || h.object.type).slice(0, 40)]); });
    // grips on fixed parts: distance to the part, seen or why not, and the screen box round the fist (for the crop)
    row.H = railG.map(({ g, o, ms, f }) => { if (t < g.t0 - 1e-6 || t > g.t1 + 1e-6) return null; if (!o) return { no: 'part' }; const fg = figs[f]; if (!fg || !fg.prox.visible && !fg.mesh.visible) return { no: 'figure' };
      const c = fg.prox.children, p = c[g.hand === 'L' ? 13 : 14].position.clone(), d = meshDist(ms, p), dz = q => q.clone().sub(cp).dot(cf), z = dz(p), n = q => q.clone().project(cam), P2 = n(p); let hid = null;
      if (!inFramePt(p)) hid = 'out of the frame';
      if (!hid) { const hd = c[0].position, e = n(hd), r = n(hd.clone().add(V().set(0, .25, 0))), rr = Math.abs(r.y - e.y), as = cam.aspect; if (z > dz(hd) + .05 && Math.hypot((P2.x - e.x) * as, P2.y - e.y) < rr) hid = 'behind the head'; }
      if (!hid && z > dz(c[1].position) + .05) { const b = projRect(new THREE.Box3().setFromObject(c[1])), mx = (b[1] - b[0]) * .12; if (P2.x > b[0] + mx && P2.x < b[1] - mx && P2.y > b[2] && P2.y < b[3]) hid = 'behind the body'; }
      if (!hid) { const l = p.distanceTo(cp), h = castRay(cp, p.clone().sub(cp).normalize(), l - .08, m => ms.includes(m)); if (h) hid = 'behind ' + (h.object.name || h.object.parent?.name || 'a wall').slice(0, 50); }
      const q = projRect(new THREE.Box3().setFromCenterAndSize(p, V().set(.5, .5, .5))); const hx = Math.max(.02, Math.min((q[1] - q[0]) / 2, 1 - Math.abs(P2.x))), hy = Math.max(.02, Math.min((q[3] - q[2]) / 2, 1 - Math.abs(P2.y)));
      return { d: +d.toFixed(4), hid, pr: [P2.x - hx, P2.x + hx, P2.y - hy, P2.y + hy].map(v => +v.toFixed(3)) }; });   // cut evenly on both sides at the picture's edge: the crop's middle stays the fist
    // items, pass B (small things only): nearest hand, support below, occlusion, path through solids
    items.forEach((it, i) => { const I = row.I[i], bx = boxes[i]; if (bx) { I.y = [bx.min.y, bx.max.y, (bx.max.x - bx.min.x) / 2, (bx.max.z - bx.min.z) / 2]; if (I.c) I.px = inFramePt(V().set(I.c[0], I.c[1], I.c[2]));
        if (I.v && I.d >= 3.5 && I.d < 14 && Math.max(I.y[1] - I.y[0], I.y[2] * 2, I.y[3] * 2) < 1.5) { const h = castRay(V().set(I.c[0], bx.max.y - .01, I.c[2]), DOWN, 6, o => under(o, it.o)); if (h) I.tg = bx.min.y - (bx.max.y - .01 - h.distance); } }      // far things: for tracks.json only, no rule reads tg
      if (!bx || I.d >= 3.5) return; const c = new THREE.Vector3(...I.c), skip = o => under(o, it.o);
      // support: the first solid under the prop's centre, searched from its top (a spike driven into a tie, a sack half in a pile rest on them)
      const top = bx.max.y - .01, h = castRay(V().set(c.x, top, c.z), DOWN, 6, skip); I.gap = h ? bx.min.y - (top - h.distance) : 99; if (I.gap > .08 && I.gap < 90) { const e = it.o.matrixWorld.elements; I.at = [e[12], e[13], e[14]]; I.wl = onWall(bx, e, skip); }
      // hidden: every hand at the prop (within 15 cm, or the nearest) is drawn behind its body; a two-hand hold with one hand in view reads as held
      let hd = 99, near = []; for (const q of palms) { const d = bx.distanceToPoint(q.p); if (d < hd) hd = d; if (d <= .15) near.push(q); } I.hd = hd;
      // a prop that sits behind the holder's body (most of its outline inside the body's) is hidden, not hanging in the air
      // (behind = the prop's centre is also deeper than the body: a prop in front of the body with no hand in view is not excused)
      const pr = projRect(bx), cpz = V().setFromMatrixPosition(cam.matrixWorld), cfz = V().set(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())), zc = c.clone().sub(cpz).dot(cfz);
      // a far arm that swings out past the body outline is still seen holding: count the forearm (elbow → palm) that shows outside the body;
      // a thin or long prop (a spike, a bottle: two sides of its own box < 15 cm; a hammer, a rifle: length ≥ 3 × its middle side, gripped at its handle)
      // cannot cover the hand that holds it; a box or a sack held at its middle can; a prop tucked behind the body
      // (most of it inside the body outline, and deeper) is hidden, not hanging
      const armSeen = q => { const a = q.el.clone().project(cam), b = q.p.clone().project(cam), R = q.rect, mx = (R[1] - R[0]) * .1, my = (R[3] - R[2]) * .1; let n = 0;
        for (let k = 0; k < 10; k++) { const u = (k + .5) / 10, x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u; if (!(x > R[0] - mx && x < R[1] + mx && y > R[2] - my && y < R[3] + my)) n++; } return n >= 3; };
      const grow = (R, k) => { const mx = (R[1] - R[0]) * k, my = (R[3] - R[2]) * k; return [R[0] - mx, R[1] + mx, R[2] - my, R[3] + my]; }, thin = !!it.thin;
      // a hand inside or behind the prop it holds is covered by it: the prop is hit first on the lines from the camera to the drawn mitten
      // (its centre and 8 points 3.5 cm round it, across the view); at least 7 of 9 hidden. A hand on a thin handle (a bucket, a lantern) shows round it.
      const covered = q => { if (!(I.gap > .08 && I.gap < 90)) return false; const f = q.p.clone().sub(cpz).normalize(), u = V().crossVectors(f, V().set(0, 1, 0)).normalize(), w = V().crossVectors(u, f).normalize();
        let n = 0; for (let k = 0; k < 9; k++) { const a = k * Math.PI / 4, r = k === 8 ? 0 : .035, pt = q.p.clone().addScaledVector(u, r * Math.cos(a)).addScaledVector(w, r * Math.sin(a));
          const d = pt.sub(cpz), l = d.length(); rc.set(cpz, d.normalize()); rc.near = 0; rc.far = Math.max(0, l - .02); rc.firstHitOnly = true; rc.camera = cam; if (rc.intersectObject(it.o, true).length) n++; } return n >= 7; };   // camera: a Sprite in the prop needs it
      I.hh = near.length && !thin ? near.every(q => covered(q) || (q.hid && !armSeen(q) && !(overlapFrac(pr, q.rect) >= .6 && zc > q.zb))) : false; if (I.hh) I.hw = near.map(q => q.who).join(', ');
      // the hands on the prop, measured in its own box (owner: "the hand clips into what it holds and does not hold it like a person"):
      // sd = palm centre to the box surface (negative inside), ed = to the nearest of its 12 edges, under = below its bottom inside the footprint
      if (it.ob && near.length) { const inv = it.o.matrixWorld.clone().invert(), sc3 = it.o.getWorldScale(V()), ax = ['x', 'y', 'z'];
        const meas = (B, q) => { const mn = B.min, mx = B.max, L = q.p.clone().applyMatrix4(inv), out = ax.map(k => Math.max(mn[k] - L[k], 0, L[k] - mx[k]) * sc3[k]), ins = out.every(v => v === 0);
          const sd = ins ? -Math.min(...ax.map(k => Math.min(L[k] - mn[k], mx[k] - L[k]) * sc3[k])) : Math.hypot(...out); let ed = 99;
          for (const [k, a2, b2] of [['x', 'y', 'z'], ['y', 'x', 'z'], ['z', 'x', 'y']]) for (const ba of [mn[a2], mx[a2]]) for (const bb of [mn[b2], mx[b2]]) ed = Math.min(ed, Math.hypot((L[a2] - ba) * sc3[a2], (L[b2] - bb) * sc3[b2], out[ax.indexOf(k)]));
          const under = L.y < mn.y && (mn.y - L.y) * sc3.y < .06 && L.x > mn.x - .02 / sc3.x && L.x < mx.x + .02 / sc3.x && L.z > mn.z - .02 / sc3.z && L.z < mx.z + .02 / sc3.z;
          const top = L.y > mx.y - .01 / sc3.y && L.x > mn.x && L.x < mx.x && L.z > mn.z && L.z < mx.z;   // over its top face
          return { who: q.who, sd, ed, under, top }; };
        const ms = near.map(q => meas(it.ob, q)), hb = it.hdl ? new THREE.Box3().setFromObject(it.hdl) : null;
        if (it.round) ms.forEach((m, j) => { m.sd = meshSd(it.tris, near[j].p.clone().applyMatrix4(inv).multiply(sc3)); });   // a sack: the hand against its real surface, not its box
        // grip 'neck': a palm on the axis of the gathered neck (a part at most 8 cm thick) closes round it: that is contact, not a hand inside the prop
        if (it.neck) { const nb = new THREE.Box3().setFromObject(it.neck); ms.forEach((m, j) => { const p = near[j].p, r = Math.hypot(p.x - (nb.min.x + nb.max.x) / 2, p.z - (nb.min.z + nb.max.z) / 2); if (p.y > nb.min.y - .02 && p.y < nb.max.y && r < .04) m.sd = Math.max(m.sd, 0); }); }
        I.hsd = +Math.min(...ms.map(m => m.sd)).toFixed(3);
        // where each hand on it sits in the prop's own frame (metres): a hand that jumps across the prop while holding it (hand-jump)
        ms.forEach((m, j) => { if (m.sd <= .05) { I.hl = I.hl || {}; I.hl[m.who] = near[j].p.clone().applyMatrix4(inv).multiply(sc3).toArray().map(v => +v.toFixed(4)); I.hs = I.hs || {}; I.hs[m.who] = +m.sd.toFixed(4);
          // the box face this hand is on, and how much it faces the camera (1 = straight at it): a glove on the face the viewer sees flat reads
          // as a hand pressed on it (the rig draws the fist over the face); the grip faces must be seen edge-on (1f3, the green set-down)
          if (!it.round && !thin && !it.hdl) { const L = near[j].p.clone().applyMatrix4(inv), B = it.ob; let best = 99, nk = 0, sg = 1;
            ['x', 'y', 'z'].forEach((k, a) => { for (const [v, g] of [[B.min[k], -1], [B.max[k], 1]]) { const dd = Math.abs(L[k] - v) * sc3[k]; if (dd < best) { best = dd; nk = a; sg = g; } } });
            if (nk !== 1) { const n = new THREE.Vector3(nk === 0 ? sg : 0, 0, nk === 2 ? sg : 0).transformDirection(it.o.matrixWorld), tc = cpz.clone().sub(near[j].p).normalize(); I.hf = I.hf || {}; I.hf[m.who] = +n.dot(tc).toFixed(3); } } } });
        // fist-cut: how much of the drawn fist the prop itself hides although the hand lies on a face the camera sees. The rig draws a gripping fist flat, at one
        // depth, 3.5 cm in front of the palm (cast/figure.js drawHand); where the seen face comes nearer than that, its edge cuts a piece out of the fist (SZ3J).
        // 17 points of the fist (the palm, 8 at 3 cm, 8 at 5 cm across the view) at that depth; I.fc = [share hidden, how much the face looks at the camera]
        ms.forEach((m, j) => { if (m.sd > .05 || !I.hf || I.hf[m.who] == null || near[j].hid) return; const p = near[j].p, z = p.clone().sub(cpz).dot(cfz), k0 = (z - .035) / z; if (!(z > .3)) return;
          const cr = V().setFromMatrixColumn(cam.matrixWorld, 0), cu = V().setFromMatrixColumn(cam.matrixWorld, 1); let n = 0;
          for (let k = 0; k < 17; k++) { const r = k === 16 ? 0 : k < 8 ? .03 : .05, a = k * Math.PI / 4 + (k < 8 ? 0 : Math.PI / 8), d = p.clone().addScaledVector(cr, r * Math.cos(a)).addScaledVector(cu, r * Math.sin(a)).sub(cpz).multiplyScalar(k0), l = d.length();
            rc.set(cpz, d.normalize()); rc.near = 0; rc.far = l - .002; rc.firstHitOnly = true; rc.camera = cam; if (rc.intersectObject(it.o, true).length) n++; }
          I.fc = I.fc || {}; I.fc[m.who] = [+(n / 17).toFixed(2), I.hf[m.who]]; });
        if (it.hdl) {   // a handled prop: no hand inside its body; a hand on it holds it at the handle (within 4 cm of the handle part)
          const inB = near.map(q => meas(it.obB, q)).filter(m => m.sd < -.01); if (inB.length) I.hip = inB.map(m => `${m.who} ${Math.round(-m.sd * 100)} cm inside`).join(', ');
          const off = ms.filter((m, j) => m.sd <= .05 && hb.distanceToPoint(near[j].p) > .04); if (off.length) I.gpl = off.map(m => `${m.who} not at its handle`).join(', '); }
        const on = ms.filter(m => m.sd <= .05).map(m => m.who); if (on.length) { I.hon = on; I.pr = pr.map(v => +v.toFixed(3)); }   // hands on it, and where it is on screen (the grip sheet)
        if (!thin && !it.nested && !it.hdl) { const inP = ms.filter(m => m.sd < -.01); if (inP.length) I.hip = inP.map(m => `${m.who} ${Math.round(-m.sd * 100)} cm inside`).join(', ');
          const off = it.round ? [] : ms.filter(m => m.sd >= -.01 && m.sd <= .05 && !(m.ed <= .06 || m.under)); if (off.length) { I.gpl = off.map(m => `${m.who} ${Math.round(m.ed * 100)} cm from any edge`).join(', '); I.gtop = off.some(m => m.top); } } }
      if (I.inF) I.occ = occluded(c, skip);
      const pi = prev && prev.I[i]; if (!cutBetween && pi && pi.v && pi.c) I.thr = through(new THREE.Vector3(...pi.c), c, skip); });
    prev = row; return row;
  };
  // big moving items (vehicles) must not count as walls for a prop that rides along: marked per row in node; here only static info
  const run = (ts, cutFlags) => ts.map((t, k) => sample(t, cutFlags[k]));
  const decl = { cuts: api.cuts || [], staging: api.staging || {}, railGrips: api.railGrips || [], dur: window.DUR };
  // JSON-safe copy of declarations (regexes as strings)
  const js = x => JSON.parse(JSON.stringify(x, (k, v) => v instanceof RegExp ? { re: v.source, fl: v.flags } : v));
  window.__SC = { run, info: () => ({ figs: figs.map(f => f.name), items: items.map(it => ({ name: it.name, fx: it.fx, nm: it.nm, nested: !!it.nested, thin: !!it.thin, round: !!it.round, neck: !!it.neck, handle: !!it.hdl, oc: it.oc || null, osz: it.osz })), decl: js(decl), words: (((window.ORG || window.ORG).L && (window.ORG || window.ORG).L.WORDS) || []).map(w => [w.t0, w.t1, w.line]) }) };
  return true;
}

await tab.evaluate(pageInit);
const info = await tab.evaluate(() => window.__SC.info());
const D = info.decl, ST = D.staging || {}, DUR = D.dur;
// what the script wants although it looks broken (pipeline/intended.py): only entries that the director's judge approved before the film was drawn, on their own thing, in the seconds of their lines
const WANTED = { ghost: ['air', 'pops', 'enters'], 'see-inside': ['pops', 'free'], floating: ['air', 'free'], magic: ['pops', 'free', 'enters'], broken: ['pops', 'free'], 'upside-down': ['air'], 'missing-part': ['pops'] };
const wanted = await (async () => { const dir = path.dirname(page), read = async f => { try { return JSON.parse(await readFile(f, 'utf8')); } catch { return {}; } };
  const L = await read(opt.lines || path.join(dir, 'lines.json')), B = await read(path.join(dir, '..', '..', 'qc', path.basename(dir), 'intended.json')), F = ['what', 'who', 'line', 'to', 'proof', 'looks'];
  const named = who => info.figs.find(n => n.length > 2 && ` ${String(who).toLowerCase().split(/[^\p{L}\p{N}]+/u).join(' ')} `.includes(` ${n.toLowerCase().replace(/#\d+$/, '')} `));      // "the man in the kurta" is the figure named kurta
  const same = (a, b) => F.every(k => String(a[k] ?? '') === String(b[k] ?? '')), out = [];
  for (const e of [...B.rows || [], ...(opt.listed ? L.intended || [] : [])]) { const own = (L.intended || []).find(x => same(x, e)); if (!own && e.by !== 'judge') continue;
    const m = own?.match && String(e.who).toLowerCase().split(/[^\p{L}\p{N}]+/u).some(x => x.length > 2 && String(own.match).toLowerCase().includes(x)) ? String(own.match) : (named(e.who) || String(e.who || '')), w = info.words.filter(x => x[2] === e.line || (e.to && x[2] === e.to)); if (m.length < 3 || !w.length) continue;
    out.push({ what: e.what, match: m, t0: Math.min(...w.map(x => x[0])) - .4, t1: Math.max(...w.map(x => x[1])) + .4, why: `line ${e.line}: ${e.proof}` }); }
  return out; })();
for (const w of wanted) for (const k of WANTED[w.what] || []) (ST[k] ||= []).push(w);
const HANGS = wanted.filter(w => ['ghost', 'see-inside', 'floating', 'upside-down', 'broken', 'magic', 'dream'].includes(w.what));      // may hang in the air: the kinds of intended.py that excuse 'floating'; a film's own staging.free never does
const t0 = +(opt.t0 || 0), t1 = Math.min(DUR, +(opt.t1 || DUR)), dt = 1 / FPS;
const ts = []; for (let t = t0; t <= t1 - 1e-6; t += dt) ts.push(+t.toFixed(4));
const SKIPRE = /\blater\b|\bdays?\b|\bweeks?\b|\bmonths?\b|\byears?\b|\bhours?\b|time pass|next (morning|day|night|week)|meanwhile|flash ?back|years? (ago|before)/i;
const cuts = (D.cuts || []).map(c => ({ t: +c.t, why: c.why || '', skip: !!c.skip || SKIPRE.test(c.why || '') }));
const cutIn = (a, b) => cuts.find(c => c.t > a + 1e-6 && c.t <= b + 1e-6);
const cutFlags = ts.map((t, k) => k > 0 && !!cutIn(ts[k - 1], t));
const rows = [];
const CH = 25; process.stdout.write(`stagecheck: ${info.figs.length} figures, ${info.items.length} objects, ${ts.length} frames at ${FPS} fps `);
for (let k = 0; k < ts.length; k += CH) { rows.push(...await tab.evaluate((a, b) => window.__SC.run(a, b), ts.slice(k, k + CH), cutFlags.slice(k, k + CH))); process.stdout.write('.'); }
// the page lists only the hands of the people who are there: give every hand its own place in the list for the whole film (null while its owner is away), else one person's hand is compared with another's when somebody comes or goes
const handKeys = r => { const n = {}; return (r.P || []).map(p => `${p[0]}#${n[p[0]] = (n[p[0]] || 0) + 1}`); }, HANDS = [...new Set(rows.flatMap(handKeys))];
for (const r of rows) { if (!r.P) continue; const ix = new Map(handKeys(r).map((key, i) => [key, i])); for (const f of ['P', 'PN', 'S']) if (r[f]) r[f] = HANDS.map(key => ix.has(key) ? r[f][ix.get(key)] : null); }
console.log('');
if (errors.length) { console.error('Page errors while sampling:\n' + errors.join('\n')); await bye(1); }

// ───────────────────────── analysis (node) ─────────────────────────
const asRe = m => m == null ? null : typeof m === 'object' && m.re != null ? new RegExp(m.re, m.fl) : new RegExp(String(m).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
const allowed = (list, nm, t) => (list || []).find(a => { const re = asRe(a.match ?? a.who); return re && re.test(nm) && (a.t == null || Math.abs(+a.t - t) <= 1) && (a.t0 == null || t >= +a.t0 - dt) && (a.t1 == null || t <= +a.t1 + dt); });
const sub3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// camera jumps that the film does not list (render.mjs --camcheck fails those; here they only split shots)
const camJump = k => { if (k === 0) return false; const a = rows[k - 1].cam, b = rows[k].cam; const mv = sub3(a, b), ang = Math.acos(Math.max(-1, Math.min(1, a[3] * b[3] + a[4] * b[4] + a[5] * b[5]))) * 180 / Math.PI; return mv > 2.5 || ang > 35; };
const cutAt = rows.map((r, k) => k > 0 && (cutFlags[k] || camJump(k)));
const skipAt = rows.map((r, k) => k > 0 && cutFlags[k] && cutIn(ts[k - 1], ts[k]).skip);
// places: the set of large visible objects (sets, terrain, vehicles); a new place where the set changes or a cut jumps in time
const bigIds = new Set(); rows.forEach(r => r.I.forEach((I, i) => { if (I.v && I.d > 15) bigIds.add(i); }));
const sig = r => [...bigIds].filter(i => r.I[i].v);
const jac = (a, b) => { const A = new Set(a), B = new Set(b); const n = [...A].filter(x => B.has(x)).length; return n / Math.max(1, new Set([...a, ...b]).size); };
const place = []; let pid = 0, psig = sig(rows[0]); const pStart = [rows[0].t];
rows.forEach((r, k) => { if (k > 0) { const s = sig(r); if (skipAt[k] || jac(s, psig) < .5) { pid++; psig = s; pStart.push(r.t); } } place.push(pid); });
const shot = []; let sid = 0; rows.forEach((r, k) => { if (cutAt[k]) sid++; shot.push(sid); });
const out = [];
const add = (rule, t, who, msg) => out.push({ rule, t: +t.toFixed(2), who, msg });
const HAND = .15;
const smallIdx = info.items.map((x, i) => i).filter(i => rows.some(r => r.I[i].v && r.I[i].d < 3.5));
const moved = new Set(); for (const i of smallIdx) { let first = null; for (const r of rows) { const I = r.I[i]; if (!I.v || !I.c) continue; if (!first) first = I.c; else if (sub3(first, I.c) > .05) { moved.add(i); break; } } }
// hung on a wall (a calendar whose leaf turns, a picture with a swinging lamp): measured, never declared. Its own origin stays on the spot and its back touches the wall in every frame it is off the ground
const HUNG = info.items.map((_, i) => { const off = rows.map(r => r.I[i]).filter(I => I && I.v && I.at); return off.length > 0 && off.every(I => I.wl && Math.hypot(...I.at.map((x, k) => x - off[0].at[k])) < .005) && !rows.some(r => r.I[i]?.v && r.I[i].gap <= .08); });
// vehicles: big objects that move; a prop moving with one rides along (not self-moving, not through)
const vehMove = k => rows[k].I.map((I, i) => (bigIds.has(i) && k > 0 && I.v && rows[k - 1].I[i].v && I.c && rows[k - 1].I[i].c) ? [I.c[0] - rows[k - 1].I[i].c[0], I.c[1] - rows[k - 1].I[i].c[1], I.c[2] - rows[k - 1].I[i].c[2]] : null);
// pop / cut-pop
const vis1 = (k, isFig, i) => isFig ? rows[k].F[i].ex : rows[k].I[i].v;
const seen = (k, isFig, i) => { const X = isFig ? rows[k].F[i] : rows[k].I[i]; return !!X && !!X.inF && !X.occ; };
for (let k = 1; k < rows.length; k++) {
  const samePlaceCut = cutAt[k] && !skipAt[k] && place[k] === place[k - 1];
  if (cutAt[k] && !samePlaceCut) continue;
  for (const [isFig, n] of [[true, info.figs.length], [false, info.items.length]]) for (let i = 0; i < n; i++) {
    const a = vis1(k - 1, isFig, i), b = vis1(k, isFig, i); if (a === b) continue;
    const nm = isFig ? info.figs[i] : info.items[i].name; if (!isFig && (info.items[i].fx || (rows[b ? k : k - 1].I[i].d || 0) > 15)) continue;
    const kk = b ? k : k - 1; if (!seen(kk, isFig, i)) continue;
    if (allowed(ST.pops, nm, rows[kk].t)) continue;
    const what = isFig ? 'figure' : 'object';
    add(samePlaceCut ? 'cut-pop' : 'pop', rows[kk].t, nm, samePlaceCut ? `${what} ${b ? 'appears' : 'vanishes'} across the cut at ${rows[k].t.toFixed(2)} s although the place and time go on: it must already be there (or still be there) on the other side`
      : `${what} ${b ? 'appears' : 'vanishes'} in the frame: it must come in (walk in, be carried in, come out of a door or a container that is open) or go out of the frame first`);
  }
}
// teleport
const posOf = (k, isFig, i) => isFig ? (rows[k].F[i].ex ? rows[k].F[i].pel : null) : (rows[k].I[i].v ? rows[k].I[i].c : null);
for (const [isFig, n] of [[true, info.figs.length], [false, info.items.length]]) for (let i = 0; i < n; i++) {
  if (!isFig && (info.items[i].fx)) continue;
  for (let k = 1; k < rows.length; k++) { if (cutAt[k]) continue; const a = posOf(k - 1, isFig, i), b = posOf(k, isFig, i); if (!a || !b) continue; const d = sub3(a, b); if (d < .3) continue;
    const nb = []; if (k > 1 && !cutAt[k - 1]) { const z = posOf(k - 2, isFig, i); if (z) nb.push(sub3(z, a)); } if (k + 1 < rows.length && !cutAt[k + 1]) { const z = posOf(k + 1, isFig, i); if (z) nb.push(sub3(b, z)); }
    const ref = nb.length ? Math.max(...nb) : 0; if (d < 4 * Math.max(ref, .03)) continue;
    if (!(seen(k - 1, isFig, i) || seen(k, isFig, i))) continue;
    const nm = isFig ? info.figs[i] : info.items[i].name; if (!isFig && (rows[k].I[i].d || 0) > 15) continue;
    add('teleport', rows[k].t, nm, `jumps ${d.toFixed(2)} m in one frame step (neighbours move ${ref.toFixed(2)} m): carry or walk it there, never set a new position`);
  }
}
// reveal: everyone at a place is seen in its establishing window, or enters
const EST = +(ST.establish ?? 1.5);
for (let p = 0; p <= pid; p++) {
  const ks = rows.map((r, k) => k).filter(k => place[k] === p); if (!ks.length) continue; const tp = rows[ks[0]].t;
  for (let i = 0; i < info.figs.length; i++) {
    if (!ks.some(k => rows[k].F[i].ex)) continue;
    const kSeen = ks.find(k => rows[k].F[i].ex && seen(k, true, i)); if (kSeen == null) continue;
    const ts0 = rows[kSeen].t; if (ts0 - tp <= EST + 1e-6) continue;
    // an entrance: the figure moves when it first shows (walks in), or did not exist at the place a moment before (comes through a door)
    const kBack = ks.filter(k => k < kSeen && rows[kSeen].t - rows[k].t <= .35 && rows[k].F[i].ex);
    const sp = kBack.length ? sub3(rows[kBack[0]].F[i].pel, rows[kSeen].F[i].pel) / Math.max(dt, rows[kSeen].t - rows[kBack[0]].t) : 0;
    const existedBefore = ks.some(k => k < kSeen && rows[k].F[i].ex && rows[kSeen].t - rows[k].t > 1);
    if (sp > .3 && !cutAt[kSeen]) continue;
    if (!existedBefore && !cutAt[kSeen] && sp > .2) continue;
    const nm = info.figs[i]; if (allowed(ST.enters, nm, ts0)) continue;
    // a continuous camera move that discovers people (a pull-back on a crowd) is the pack's reveal; a cut that shows someone who stood there unseen is the mistake
    const cutBefore = rows.some((r, k) => cutAt[k] && r.t <= ts0 + 1e-6 && ts0 - r.t <= .6);
    if (!cutBefore) { info.notes = (info.notes || []).concat(`reveal by camera move: ${nm} first seen at ${ts0.toFixed(2)} s (allowed: no cut)`); continue; }
    const nIn = new Set(); ks.filter(k => rows[k].t - tp <= EST).forEach(k => rows[k].F.forEach((F, j) => { if (F.ex && seen(k, true, j)) nIn.add(j); }));
    add('reveal', ts0, nm, `is at this place from ${tp.toFixed(2)} s but is first seen at ${ts0.toFixed(2)} s${cutAt[kSeen] ? ' (after a cut)' : ''}, standing, with no entrance; the establishing frame showed ${nIn.size} figure(s): the viewer counts ${nIn.size}, then more. Show everyone in the first ${EST} s of the place, or let them walk in`);
  }
}
// spans: consecutive frames of one rule/who become one finding
const span = (rule, who, ks, msg) => { if (!ks.length) return; let s = ks[0], l = ks[0]; const flush = () => add(rule, rows[s].t, who, `${msg(s, l)} (${rows[s].t.toFixed(2)}–${rows[l].t.toFixed(2)} s)`);
  for (const k of ks.slice(1)) { if (k === l + 1) { l = k; continue; } flush(); s = l = k; } flush(); };
for (let i = 0; i < info.figs.length; i++) {
  const nm = info.figs[i], sitK = [], flK = [], thK = [], skK = [], lnK = [];
  rows.forEach((r, k) => { const F = r.F[i]; if (!F.ex) return; if (F.thr && (F.inF || (k > 0 && rows[k - 1].F[i].inF))) thK.push(k); if (!F.inF || F.occ) return; const footY = Math.min(...F.ank) - .06, hh = F.pel[1] - footY, low = hh < .75 * (F.leg + .06) || (F.ff > .22 && hh < .8 * (F.leg + .06));
    const kneel = Math.min(...F.dK) < .16;
    if (F.ln && !allowed(ST.air, nm, r.t) && !(k > 0 && !cutAt[k] && rows[k - 1].F[i].ex && sub3(rows[k - 1].F[i].pel, F.pel) / dt > .3)) lnK.push(k);      // still, not in the middle of a run, a jump or a fall
    if (low && !F.ln && !kneel && F.dP > .2 && F.dP < 90 && !allowed(HANGS, nm, r.t)) sitK.push(k);
    if (!low && Math.min(...F.dA) > .25 && Math.min(...F.dA) < 90 && !allowed(ST.air, nm, r.t)) flK.push(k);
    if ((!low || F.dP > 90) && F.fl > -90 && F.fl > Math.max(...F.ank) + .12 && Math.min(...F.dA) > .25 && !allowed(ST.air, nm, r.t)) skK.push(k);
  });
  const held3 = ks => ks.filter((k, j, a) => (a[j + 2] === k + 2) || (a[j - 2] === k - 2) || (a[j - 1] === k - 1 && a[j + 1] === k + 1));   // at least 0.3 s: not a frame of a sit-down move
  span('sit-on-air', nm, held3(sitK), (s) => `sits with nothing under the hips: the nearest surface is ${rows[s].F[i].dP.toFixed(2)} m below: give the seat a real chair, stool, bench, crate or sack (lib/staging.js sitOn)`);
  span('sunk', nm, held3(skK), s => `both feet are ${(rows[s].F[i].fl - Math.max(...rows[s].F[i].ank)).toFixed(2)} m under the surface the figure stands in: put it onto the floor (its pos is the ground point under the hips)`);
  span('lean', nm, held3(lnK), s => `leans over by ${rows[s].F[i].ln} degrees like a falling board and nothing holds it: put its feet under its hips, or give it a wall, a rail or a hand to lean on`);
  span('float', nm, flK.filter((k, j, a) => (a[j + 3] === k + 3) || (a[j - 3] === k - 3) || (a[j - 1] === k - 1 && a[j + 2] === k + 2) || (a[j - 2] === k - 2 && a[j + 1] === k + 1)), s => `both feet ${Math.min(...rows[s].F[i].dA).toFixed(2)} m above the nearest surface`);
  span('through', nm, thK, s => `walks through solid geometry (${rows[s].F[i].thr.trim()}): open the door, use the doorway, go round`);
}
for (const i of smallIdx) {
  const it = info.items[i]; if (it.fx) continue; const nm = it.name, mvK = [], flK = [], thK = [], hhK = [], hipK = [], gpK = [], gapK = [], jmK = [];
  rows.forEach((r, k) => { const I = r.I[i]; if (!I.v || !I.c || k === 0 || cutAt[k]) return; const P = rows[k - 1].I[i]; if (!P.v || !P.c) return;
    const vm0 = vehMove(k).some(v => v && Math.hypot(I.c[0] - P.c[0] - v[0], I.c[1] - P.c[1] - v[1], I.c[2] - P.c[2] - v[2]) / dt < .25 && Math.hypot(...v) > .001);
    if (I.thr && !vm0 && (I.inF || P.inF)) thK.push(k); if (!I.inF || I.occ) return;
    const d = [I.c[0] - P.c[0], I.c[1] - P.c[1], I.c[2] - P.c[2]], sp = Math.hypot(...d) / dt;
    const vm = vehMove(k).some(v => v && Math.hypot(d[0] - v[0], d[1] - v[1], d[2] - v[2]) / dt < .25 && Math.hypot(...v) > .001);
    // a nested prop (a sack inside the van) is checked like any other: mechanisms (doors, wheels, rods) are already left out by name. HAND = .15 m from the prop's box
    if (sp > .2 && !vm && I.hd > HAND && (P.hd ?? 99) > HAND && !allowed(ST.free, nm, r.t)) mvK.push(k);
    if (I.hd <= HAND && I.hh && I.gap > .08 && I.gap < 90) hhK.push(k);
    // hands on a prop that moves: never inside it; on a held box at an edge or under it; the carrying hand on it, not beside it
    if (moved.has(i) && I.hip) hipK.push(k);
    // a hand that stays on the prop but jumps across it between two frames (the grip switching faces mid-lift): > 8 cm and > 1.2 m/s in the prop's frame
    // (only while it is carried: it moves in both steps; a box looks the same turned half round, so a hand that keeps its place in the world while the box
    // snaps half a turn has not moved on it: the distance is the smaller of the plain one and the one across the half turn about its own centre)
    const Q = rows[k - 2]?.I[i], carried = Q && Q.c && !cutAt[k - 1] && sub3(I.c, P.c) > .002 && sub3(P.c, Q.c) > .002, oc = it.oc;
    if (carried && oc && I.hl && P.hl) { const half = v => [2 * oc[0] - v[0], v[1], 2 * oc[2] - v[2]];
      const js = Object.keys(I.hl).filter(w => P.hl[w]).map(w => [w, Math.min(sub3(I.hl[w], P.hl[w]), sub3(I.hl[w], half(P.hl[w])))]).filter(([, d]) => d > .08 && d / dt > 1.2);
      if (js.length) { I.hj = js.map(([w, d]) => `${w} ${Math.round(d * 100)} cm`).join(', '); jmK.push(k); } }
    if (moved.has(i) && I.gpl && ((I.gap > .03 && I.gap < 90) || I.gtop)) gpK.push(k);   // held off its support, or a hand pressed on its top while setting it down
    if (moved.has(i) && I.hd <= HAND && (I.hsd ?? 0) > .045 && I.gap > .03 && I.gap < 90 && !allowed(ST.free, nm, r.t)) gapK.push(k);
    if (sp < .1 && moved.has(i) && I.hd > .25 && I.gap > .08 && I.gap < 90 && !HUNG[i] && !allowed(HANGS, nm, r.t)) { const N = rows[k + 1]?.I[i]; if (N && N.v && N.c && sub3(N.c, I.c) / dt < .1) flK.push(k); }
  });
  span('self-moving', nm, mvK, s => `moves ${(sub3(rows[s].I[i].c, rows[s - 1].I[i].c) / dt).toFixed(1)} m/s with no hand on it (nearest hand ${rows[s].I[i].hd.toFixed(2)} m): carry it (A.inHand / lib/staging.js carry) or declare it free with a reason`);
  span('hidden-hand', nm, hhK.filter((k, j, a) => (a[j + 2] === k + 2) || (a[j - 2] === k - 2) || (a[j - 1] === k - 1 && a[j + 1] === k + 1)), s => `is held off the ground by a hand the viewer cannot see (${rows[s].I[i].hw || 'hand'}: behind the body, or inside the prop): it reads as hanging in the air. Rest it on the camera-side hand (lib/staging.js track), in both hands, or turn the holder`);
  const two = ks => ks.filter((k, j, a) => a[j + 1] === k + 1 || a[j - 1] === k - 1);   // two frames in a row: not a one-frame touch
  span('hand-in-prop', nm, two(hipK), s => `has a hand inside it (${rows[s].I[i].hip}): the drawn hand sinks into it. Hold it on its surface: both hands on its sides (lib/staging.js track grip 'sides') or by its handle (grip 'handle', origin at the handle)`);
  span('grip-place', nm, two(gpK), s => `is held by a hand pressed on a face (${rows[s].I[i].gpl}), not where a person holds a box: grip its sides at the bottom edge, its corners or from underneath (lib/staging.js track grip 'sides')`);
  span('hand-jump', nm, jmK, s => `is held by a hand that jumps across it in one frame (${rows[s].I[i].hj}): the grip must stay on the same place while the prop turns (lib/staging.js track keeps one pair of faces)`);
  span('hand-gap', nm, two(gapK), s => `is carried by a hand ${Math.round(rows[s].I[i].hsd * 100)} cm away from it: the hand must rest on it (≤ 4.5 cm palm centre to surface)`);
  span('floating', nm, flK, s => `rests ${rows[s].I[i].gap.toFixed(2)} m above the surface below it: put it down onto the ground, a table or the pile (lib/staging.js putDown)`);
  span('through', nm, thK, s => `passes through solid geometry (${rows[s].I[i].thr.trim()}): bring it out through an open door or opening`);
}

// ── the hands themselves (1f3: the live judge saw what the prop-box rules miss) ──
// hand-in-surface  a palm sinks into a surface that is not the prop it holds: its centre under, or less than SURF above, the first solid under it
//                  (the mitten in the crate top while it takes the parcel off it; fingers in crate 2 at the set-down)
// take-jump        a hand on a prop slides across it in one frame step (> TJ along its surface) while taking, setting down or letting go of it
//                  (hand-jump covers the carry; the 'hands change' at the take was a jump from the side to the front face)
// hand-snap        a palm in the frame jumps in one frame step (> SNAP m/s and 3x its neighbours): a pose switched with no blend
// hand-absent      a 'touch', 'take' or 'let go' moment whose hand is hidden behind the body, flies through (faster than ABS m/s against the prop),
//                  touches for one frame only, or never comes closer than ON to its surface: the viewer sees no hand on the prop at that moment
// hand-on-near-face a hand on a box face the camera sees flat (FACE = cosine) while the box rests on a surface (taken, set down, let go): the rig's
//                  fist lies pressed on the face (1f3 green set-down; carries in profile were judged ok in all four live runs)
// --strict (or SZ_WORK=free: free-model work gets the stricter limits) tightens every hand limit.
const STRICT = !!opt.strict || process.env.SZ_WORK === 'free';
const SURF = STRICT ? .025 : .015, TJ = STRICT ? .035 : .05, SNAP = STRICT ? 2.0 : 2.5, ABS = STRICT ? .6 : .9, FACE = STRICT ? .75 : .82, ON = STRICT ? .012 : .015;
const two2 = ks => ks.filter((k, j, a) => a[j + 1] === k + 1 || a[j - 1] === k - 1);
const hn = HANDS.map(key => key.replace(/#\d+$/, ''));
// a rail, a pull or a lever the hand closes round (declared in railGrips, rule rail-grip; a group's own parts carry its name: 'brake lever 1 knob') is what it holds, not a surface it sinks into: from .4 s before to .4 s after the grip
const railOf = (nm, w, t) => (D.railGrips || []).some(g => (nm === g.part || nm.startsWith(g.part + ' ')) && `${g.who} ${g.hand}` === w && t >= g.t0 - .4 && t <= g.t1 + .4);
const onAt = (k, i, w) => !!(rows[k]?.I[i]?.v && rows[k].I[i].hs && rows[k].I[i].hs[w] != null);
// how far a hand moved between two frames; 0 when it was not there in one of them (it only just came into the film)
const hop = (a, b) => a && b ? Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]) : 0;
for (let h = 0; h < hn.length; h++) {
  const w = hn[h], inK = [], snK = [];
  rows.forEach((r, k) => { const S = r.S && r.S[h], P = r.P[h]; if (!S || !P) return;
    // the first surface under the palm that is not a prop this hand holds (on it now) and not a carried prop (it moves)
    const hit = S.find(([y, id, nm]) => !(id >= 0 && moved.has(id) && (onAt(k, id, w) || (r.I[id]?.hd ?? 99) <= HAND)) && !railOf(nm, w, r.t));
    if (hit && P[2] - hit[0] < SURF && P[2] - hit[0] > -.5) inK.push(k);
    if (k > 0 && !cutAt[k] && rows[k - 1].P[h]) { const d0 = hop(rows[k - 1].P[h], P);
      const nb = [k > 1 && !cutAt[k - 1] ? hop(rows[k - 2].P[h], rows[k - 1].P[h]) : 0,
        k + 1 < rows.length && !cutAt[k + 1] ? hop(P, rows[k + 1].P[h]) : 0];
      if (d0 / dt > SNAP && d0 > .08 && d0 > 3 * Math.max(...nb, .01)) snK.push(k); } });
  const surf = k => { const r = rows[k], S = r.S[h], P = r.P[h], hit = S.find(([y, id, nm]) => !(id >= 0 && moved.has(id) && (onAt(k, id, w) || (r.I[id]?.hd ?? 99) <= HAND)) && !railOf(nm, w, r.t)); return [hit[2] || (hit[1] >= 0 ? info.items[hit[1]].name : 'a surface'), P[2] - hit[0]]; };
  span('hand-in-surface', w, two2(inK), s => { const [nm, cl] = surf(s); return `the palm sinks into ${nm} (its centre ${cl < 0 ? Math.round(-cl * 100) + ' cm under' : Math.round(cl * 100) + ' cm over'} its surface, needs ≥ ${(SURF * 100).toFixed(1)} cm over it): keep the hand above every surface it is near: take and set down from the prop's sides, the fingers clear of the crate or table under it (lib/staging.js track reaches over the surface)`; });
  span('hand-snap', w, snK, s => `the hand jumps ${Math.round(Math.hypot(rows[s].P[h][1] - rows[s - 1].P[h][1], rows[s].P[h][2] - rows[s - 1].P[h][2], rows[s].P[h][3] - rows[s - 1].P[h][3]) * 100)} cm in one frame step: a pose switched with no blend; blend the hands too (lib/staging.js sitDown, A.over with a mix)`);
}
for (const i of smallIdx) { if (!moved.has(i) || info.items[i].fx || info.items[i].handle) continue; const nm = info.items[i].name, nfK = [], nfW = {};
  rows.forEach((r, k) => { const I = r.I[i]; if (!I.v || !I.hf || !I.inF || !(I.gap <= .03)) return; const w = Object.keys(I.hf).find(x => I.hf[x] > FACE && !r.P[hn.indexOf(x)]?.[4]); if (w) { nfK.push(k); nfW[k] = `${w}, the face turned ${Math.round(Math.acos(Math.min(1, I.hf[w])) * 180 / Math.PI)}° from the lens`; } });
  span('hand-on-near-face', nm, two2(nfK), s => `a hand holds it on the face the camera sees flat (${nfW[s]}): the drawn fist lies pressed on that face. Grip the faces the camera sees edge-on: turn the holder or the box (a rest key's yaw), or carry it across the view`);
}
for (const i of smallIdx) { if (!moved.has(i) || info.items[i].fx || info.items[i].handle) continue; const nm = info.items[i].name, oc = info.items[i].oc, tjK = [], tjW = {};
  rows.forEach((r, k) => { if (!k || cutAt[k]) return; const I = r.I[i], P = rows[k - 1].I[i]; if (!I.v || !P.v || !I.hl || !P.hl || !I.hs || !P.hs || I.hj) return;
    const half = v => oc ? [2 * oc[0] - v[0], v[1], 2 * oc[2] - v[2]] : v;
    for (const w of Object.keys(I.hl)) { if (!P.hl[w] || P.hs[w] == null || I.hs[w] == null) continue; if (info.items[i].neck && (I.hs[w] === 0) !== (P.hs[w] === 0)) continue; /* closing round the neck or opening off it: straight in or out, not a slide */ const dd = Math.min(sub3(I.hl[w], P.hl[w]), sub3(I.hl[w], half(P.hl[w]))), dn = I.hs[w] - P.hs[w], tg = Math.sqrt(Math.max(0, dd * dd - dn * dn));
      if (tg > TJ) { tjK.push(k); tjW[k] = `${w} ${Math.round(tg * 100)} cm`; break; } } });
  span('take-jump', nm, [...new Set(tjK)], s => `a hand slides across it in one frame step (${tjW[s]} along its surface) while it is taken, set down or let go: the hand must arrive on its grip place and stay there (lib/staging.js track: reach to the grip, then hold)`);
}

// fist-cut: the seen face (it looks at the camera by more than FSEEN, 3 degrees off edge-on) hides FCUT or more of the fist that lies on it. An edge-on or far face hides
// a hand as it does in life; the share is measured in the page (I.fc). The two limits lie in the gap of the 8 labelled hand pictures of the green film: 3 cut (.35 hidden, face .10-.22), 5 not (<= .12 hidden, or edge-on, face <= .01)
const FCUT = .25, FSEEN = .05, fistCuts = [];
for (const i of smallIdx) { if (!moved.has(i) || info.items[i].fx || info.items[i].handle) continue; const nm = info.items[i].name;
  for (const w of hn) { const ks = two2(rows.map((r, k) => { const c = r.I[i]?.v && r.I[i].inF && r.I[i].fc?.[w]; return c && c[0] >= FCUT && c[1] > FSEEN ? k : -1; }).filter(k => k >= 0));
    for (let j = 0; j < ks.length;) { let e = j; while (ks[e + 1] === ks[e] + 1) e++; const top = Math.max(...ks.slice(j, e + 1).map(k => rows[k].I[i].fc[w][0]));
      fistCuts.push({ prop: nm, hand: w, t0: rows[ks[j]].t, t1: rows[ks[e]].t, share: top }); j = e + 1; } } }
for (const c of fistCuts) { const msg = `the edge of ${c.prop} cuts ${Math.round(c.share * 100)} % out of the fist of ${c.hand} (${c.t0}-${c.t1} s): turn the holder until that side of the box is edge-on, or well turned to the camera (30 degrees or more)`;
  if (opt['fist-cut']) add('fist-cut', c.t0, c.prop, msg); else console.log(`warn fist-cut ${c.t0} s: ${msg}`); }

// ── picture proves narration: every line of lines.json names what proves it (shows), the plant and payoff objects are seen on their lines ──
const linesF = opt.lines || path.join(path.dirname(page), 'lines.json'); let LJ = null;
if (existsSync(linesF)) { try { const j = JSON.parse(await readFile(linesF, 'utf8')); LJ = Array.isArray(j) ? { lines: j } : j; } catch (e) { add('no-proof', 0, 'lines.json', `cannot read ${linesF}: ${e.message}`); } }
const proofs = [];
const ents = nm => { const re = asRe(nm), f = info.figs.map((n, i) => re.test(n) ? ['F', i] : null).filter(Boolean), it = info.items.map((x, i) => re.test(x.name) ? ['I', i] : null).filter(Boolean); return [...f, ...it]; };
const seenE = (k, e) => { const X = e[0] === 'F' ? rows[k].F[e[1]] : rows[k].I[e[1]]; return !!X && (e[0] === 'F' ? X.ex : X.v) && X.inF && !X.occ; };
const span0 = id => { const w = info.words.filter(w => w[2] === id); return w.length ? [w[0][0], w[w.length - 1][1]] : null; };
if (LJ && !opt['no-proofs']) {
  for (const ln of LJ.lines || []) { const sp = span0(ln.id); if (!sp) continue; if (sp[1] < t0 || sp[0] > t1) continue;
    const shows = ln.shows || []; if (!shows.length) { add('no-proof', sp[0], ln.id, `"${ln.text}" names nothing that proves it on screen: add shows: ["object or figure name", …] to lines.json and put that thing in the frame on these words`); continue; }
    const ks = rows.map((r, k) => k).filter(k => rows[k].t >= sp[0] - 1e-6 && rows[k].t <= sp[1] + 1e-6); if (!ks.length) continue;
    for (const nm of shows) { const E = ents(nm); const n = ks.filter(k => E.some(e => seenE(k, e))).length, fr = n / ks.length; proofs.push({ line: ln.id, show: nm, matched: E.length, seen: +fr.toFixed(2) });
      if (!E.length) add('not-shown', sp[0], ln.id, `"${nm}" (shows of "${ln.text}") matches no figure or named object in the scene: name the object (obj.name) or fix the shows entry`);
      else if (fr < .5) add('not-shown', sp[0], ln.id, `"${nm}" is in the frame on only ${(fr * 100).toFixed(0)} % of "${ln.text}" (${sp[0].toFixed(2)}–${sp[1].toFixed(2)} s): the picture must prove the sentence on its words`); } }
  const filmEnd = D.dur, third = filmEnd / 3;
  if (LJ.plant) { const P = typeof LJ.plant === 'string' ? { line: LJ.plant } : LJ.plant, sp = span0(P.line);
    if (!sp) add('plant-late', 0, 'plant', `plant line ${P.line} is not in the timeline`);
    else { if (sp[0] > third + 1e-6) add('plant-late', sp[0], P.line, `the twist is planted at ${sp[0].toFixed(2)} s, after the first third (${third.toFixed(2)} s of ${filmEnd.toFixed(2)} s): move the planting sentence earlier`);
      if (P.object) { const E = ents(P.object), k0 = rows.findIndex(r => r.t >= sp[0]), ok = E.length && rows.some((r, k) => r.t <= Math.min(sp[1], third) + 1e-6 && E.some(e => seenE(k, e)));
        if (!ok) add('plant-not-shown', sp[0], P.object, `the plant object "${P.object}" is not seen in the frame by the end of its sentence within the first third`); } } }
  else if (LJ.lines) add('plant-late', 0, 'lines.json', 'no "plant": { line, object } in lines.json: the twist must be planted as an object in the first third');
  if (LJ.payoff) { const P = typeof LJ.payoff === 'string' ? { line: LJ.payoff } : LJ.payoff, sp = span0(P.line);
    if (sp && P.object) { const E = ents(P.object); if (!E.length || !rows.some((r, k) => r.t >= sp[0] - 1e-6 && E.some(e => seenE(k, e)))) add('payoff-not-shown', sp[0], P.object, `the payoff object "${P.object}" is not in the frame on or after the payoff sentence`); }
    if (sp && filmEnd - sp[1] > 20) add('payoff-tail', sp[1], P.line, `${(filmEnd - sp[1]).toFixed(1)} s after the payoff sentence: end 3–20 s after it, every line with something new`); }
  // hook growth: the subject of the first sentence is ≥ 1.15× taller at 1 s than at 0 s (org-publish final checks)
  const L0 = (LJ.lines || [])[0]; if (L0 && (L0.shows || []).length && t0 === 0) { const E = ents(L0.shows[0]); const hAt = tt => { const k = rows.findIndex(r => r.t >= tt - 1e-6); const e = E.find(e => seenE(k, e)); if (!e) return 0; const X = e[0] === 'F' ? rows[k].F[e[1]] : rows[k].I[e[1]]; return X.sh || 0; };
    const h0 = hAt(0), h1 = hAt(1); proofs.push({ hook: L0.shows[0], h0, h1 });
    if (!(h0 > 0 && h1 >= 1.15 * h0)) add('hook-growth', 0, L0.shows[0], h0 > 0 ? `grows ${(h1 / h0).toFixed(2)}× in the first second (needs ≥ 1.15×: push in)` : 'the subject of the first sentence is not in the first frame'); }
}
// camera: one continuous camera; a hard cut only where the place or the time changes
const cutRep = cuts.map(c => { const k = rows.findIndex(r => r.t >= c.t - 1e-6); const same = k > 0 && place[k] === place[k - 1]; return { ...c, samePlace: same && !c.skip }; });
for (const c of cutRep) if (c.samePlace) add('same-place-cut', c.t, 'camera', `hard cut inside one place and time ("${c.why}"): do it as one continuous camera move (an arc, a pan with a brake, a push past a foreground) — cuts only where the place or the time changes`);
// the grip sheet: every moment a hand takes, joins, sets down or lets go of a moving prop, with the prop's screen box (sz_rules.py crops these for the checker)
const grips = [];
for (const i of smallIdx) { if (!moved.has(i)) continue; const nm = info.items[i].name; let prev = '', prevGap = 99;
  rows.forEach((r, k) => { const I = r.I[i]; const on = I && I.v && I.hon ? [...I.hon].sort().join(', ') : '';
    const at = (kk, ev, hands) => { const R2 = rows[kk].I[i]; if (R2 && R2.pr) grips.push({ t: +rows[kk].t.toFixed(3), prop: nm, ev, hands, rect: R2.pr }); };
    if (on !== prev) { if (on && !prev) { const c0 = I.c, mv = rows.slice(k + 1, k + 1 + Math.round(.6 / dt)).some(r2 => r2.I[i] && r2.I[i].c && sub3(r2.I[i].c, c0) > .02); at(k, mv ? 'take' : 'touch', on); } else if (on && prev) at(k, 'hands change', on); else if (!on && prev && k) at(k - 1, 'let go', prev); prev = on; }
    if (on && I.gap <= .03 && prevGap > .03 && k) at(k, 'set down', on); if (I && I.v) prevGap = I.gap ?? 99; });
  const ts = grips.filter(g => g.prop === nm); for (let j = 0; j + 1 < ts.length; j++) if (ts[j].ev === 'take' || ts[j].ev === 'hands change') { const m = rows.find(r => r.t >= (ts[j].t + ts[j + 1].t) / 2); const ii = m && rows.indexOf(m); if (m && m.I[i] && m.I[i].pr && ts[j + 1].t - ts[j].t > .6) grips.push({ t: +m.t.toFixed(3), prop: nm, ev: 'carry', hands: ts[j].hands, rect: m.I[i].pr }); } }
// hands on a big thing that stands still (a ladder, a rail): the scene names the moments (api.staging().grips: { who, t, prop, ev }), both hands are cropped
for (const g of ST.grips || []) { const k = rows.reduce((b, r, j) => Math.abs(r.t - g.t) < Math.abs(rows[b].t - g.t) ? j : b, 0), R0 = rows[k], ps = (R0.P || []).map((p, j) => p && [p[0], R0.PN[j]]).filter(Boolean).filter(([w]) => w.replace(/ [LR]$/, '') === g.who); if (!ps.length) continue;
  const xs = ps.map(p => p[1][0]), ys = ps.map(p => p[1][1]); grips.push({ t: +R0.t.toFixed(3), prop: g.prop, ev: g.ev, hands: ps.map(p => p[0]).join(', '), rect: [Math.min(...xs) - .06, Math.max(...xs) + .06, Math.min(...ys) - .04, Math.max(...ys) + .04].map(v => +v.toFixed(3)) }); }
grips.sort((a, b) => a.t - b.t);
// hand-absent: at every touch, take and let go the hand is seen on the prop: in view (not behind the body; a let go of a prop already set down may be
// behind it: the prop rests), arriving or leaving slowly, for more than one frame
for (const g of grips) { if (!['touch', 'take', 'let go'].includes(g.ev)) continue; const i = info.items.findIndex(x => x.name === g.prop), k = rows.findIndex(r => Math.abs(r.t - g.t) < dt / 2); if (i < 0 || k < 0 || info.items[i].handle) continue;   // a handle prop rides the palm (A.take / A.give): grip-place checks its hand
  for (const w of String(g.hands).split(', ')) { const h = hn.indexOf(w); if (h < 0) continue; const why = [], k2 = g.ev === 'let go' ? k + 1 : k - 1, P = rows[k].P[h], Q = rows[k2]?.P[h], c = rows[k].I[i].c, c2 = rows[k2]?.I[i]?.c;
    if (!P) why.push('its owner is not there');
    if (P?.[4] && !(g.ev === 'let go' && rows[k].I[i].gap <= .03) && !Object.keys(rows[k].I[i].hs || {}).some(o => o !== w && hn.indexOf(o) >= 0 && rows[k].P[hn.indexOf(o)] && !rows[k].P[hn.indexOf(o)][4])) why.push('behind the body');   // another hand in view on it still shows it held
    if (P && Q && c && c2 && !cutAt[Math.max(k, k2)]) { const v = Math.hypot(P[1] - Q[1] - (c[0] - c2[0]), P[2] - Q[2] - (c[1] - c2[1]), P[3] - Q[3] - (c[2] - c2[2])) / dt; if (v > ABS) why.push(`moving ${v.toFixed(1)} m/s against it`); }
    if (g.ev === 'touch' && !(onAt(k + 1, i, w) || onAt(k - 1, i, w))) why.push('for one frame');
    { let a = k, b = k; while (onAt(a - 1, i, w)) a--; while (onAt(b + 1, i, w)) b++; const on0 = info.items[i].round ? .035 : ON, ds = Array.from({ length: b - a + 1 }, (_, j) => rows[a + j].I[i]?.hs?.[w]).filter(v => v != null), near0 = Math.min(...ds);   // on the frame it lets go the hand can already be too far off to be measured
      if (ds.length && near0 > on0) why.push(`never on its surface: ${Math.round(near0 * 100)} cm off at the closest`); }
    if (why.length) add('hand-absent', g.t, `${g.prop} (${g.ev})`, `${w} is not seen on it at the ${g.ev} (${why.join(', ')}): the hand rests on its surface at that moment, in view, or the moment goes (a hand passing it is not a touch)`); } }
// rail-grip: hands on fixed parts (grab rails, a door's pull, a lever), as the film declares them
const holds = [];   // every declared hold with the palm's largest measured distance from the part (for the judge: what the film really does, and when)
(D.railGrips || []).forEach((g, j) => { const R2 = rows.filter(r => r.H && r.H[j]).map(r => ({ t: r.t, ...r.H[j] })), label = `${g.who} ${g.hand} on ${g.part}`; if (!R2.length) return;
  const no = R2.find(r => r.no); if (no) return add('rail-grip', no.t, label, no.no === 'part' ? 'no part of that name in the scene' : 'no such figure in the scene');
  const worst = R2.reduce((a, b) => b.d > a.d ? b : a); holds.push({ who: g.who, hand: g.hand, part: g.part, t0: +g.t0.toFixed(2), t1: +g.t1.toFixed(2), off_mm: Math.round(worst.d * 1000) }); if (worst.d > .035) add('rail-grip', worst.t, label, `the palm is ${Math.round(worst.d * 100)} cm off it: the fist closes on air`);
  const seen = R2.filter(r => !r.hid); if (g.seen !== false && seen.length < .4 * R2.length) add('rail-grip', R2[0].t, label, `seen on ${seen.length} of ${R2.length} frames (${[...new Set(R2.map(r => r.hid).filter(Boolean))].join(', ')}): move the camera or use the other hand`);
  const mid = (R2[0].t + R2[R2.length - 1].t) / 2, at = seen.sort((a, b) => Math.abs(a.t - mid) - Math.abs(b.t - mid))[0]; if (at) grips.push({ t: +at.t.toFixed(3), prop: g.part, ev: 'grip', hands: `${g.who} ${g.hand}`, rect: at.pr, wide: true /* he climbs with both hands: the crop shows both */ }); });
grips.sort((a, b) => a.t - b.t);
// moments for the film judge (pipeline/film_judge.py): measured here, decided there
{ const watch = [], runs = (i, test, gap, least, rule, msg) => { let s = -1, l = -1; const end = () => { if (s >= 0 && rows[l].t - rows[s].t >= least) watch.push({ rule, who: info.figs[i], t0: rows[s].t, t1: rows[l].t, msg: msg(l) }); s = -1; };
    rows.forEach((r, k) => { const F = r.F[i]; if (F && F.ex && test(F)) { if (s >= 0 && r.t - rows[l].t > gap) end(); if (s < 0) s = k; l = k; } }); end(); };
  info.figs.forEach((_, i) => {
    runs(i, F => { if (!F.hd) return false; const [x, y, rx, ry] = F.hd.map(Math.abs); return (x < 1 + rx * .5 && x > 1 - rx * .8 && y < 1 + ry) || (y < 1 + ry * .5 && y > 1 - ry * .8 && x < 1 + rx); }, .25, .5, 'head-cut', () => 'the frame edge cuts this head: does the line need this person whole?');
    runs(i, F => F.foot, .25, 0, 'foot-through', k => `a foot goes through ${typeof rows[k].F[i].foot === 'string' ? rows[k].F[i].foot : 'a solid thing'}`); });
  for (const w of watch) console.log(`watch ${w.rule} ${w.t0.toFixed(2)}-${w.t1.toFixed(2)} s: ${w.who}: ${w.msg}`);
  if (opt.json) await mkdir(path.dirname(path.resolve(opt.json)), { recursive: true }), await writeFile(path.join(path.dirname(opt.json), 'watch.json'), JSON.stringify(watch)); }
// does the camera go with the action (camera_rules.mjs): hints, never a finding. Written beside --json as camera_check.json
{ const { cameraReport } = await import('./camera_rules.mjs'), pf = path.join(path.dirname(page), 'camera.json'); let plan = null; if (existsSync(pf)) try { plan = JSON.parse(await readFile(pf, 'utf8')); } catch (e) { console.log(`warn camera.json cannot be read: ${e.message}`); }
  const C = cameraReport({ rows, figs: info.figs, items: info.items.map(x => x.name), place, words: info.words, plan, cutAt, dt: 1 / FPS });
  for (const w of C.warn) console.log(`hint ${w.rule} ${w.t} s: ${w.msg}`);
  console.log(`camera: ${C.places.map(p => `${p.from} s: ${p.secs} s, views over ${p.turned} degrees${p.all_in == null ? '' : `, everybody in the picture ${Math.round(p.all_in * 100)} %`}`).join(' · ')} · followed ${C.lines.filter(l => l.ok).length} of ${C.lines.length} planned · flights ${C.flights.length}`);
  if (opt.json) { await mkdir(path.dirname(path.resolve(opt.json)), { recursive: true }); await writeFile(path.join(path.dirname(path.resolve(opt.json)), 'camera_check.json'), JSON.stringify(C, null, 1)); } }
if (opt.only) { const only = String(opt.only).split(','); out.splice(0, out.length, ...out.filter(o => only.includes(o.rule))); }
out.sort((a, b) => a.t - b.t || a.rule.localeCompare(b.rule));
const rulesN = {}; for (const o of out) rulesN[o.rule] = (rulesN[o.rule] || 0) + 1;
for (const n of info.notes || []) console.log('note: ' + n);
console.log(`places: ${pStart.map((t, p) => `P${p}@${t.toFixed(2)}s`).join(' ')} · shots: ${sid + 1} · cuts listed: ${cuts.length} (${cuts.filter(c => c.skip).length} jump in time)`);
const declN = ['enters', 'pops', 'free', 'air'].map(k => (ST[k] || []).length).reduce((a, b) => a + b, 0);
if (declN) { console.log('declared exceptions:'); for (const k of ['enters', 'pops', 'free', 'air']) for (const a of ST[k] || []) console.log(`  ${k}: ${typeof (a.match ?? a.who) === 'object' ? '/' + (a.match ?? a.who).re + '/' : (a.match ?? a.who)} ${a.t != null ? '@' + a.t : (a.t0 ?? '') + '–' + (a.t1 ?? '')} · ${a.why || 'NO REASON GIVEN'}`); }
for (const o of out) console.log(`FAIL ${o.rule.padEnd(11)} ${String(o.t).padStart(6)} s  ${o.who}: ${o.msg}`);
const noWhy = ['enters', 'pops', 'free', 'air'].flatMap(k => (ST[k] || []).filter(a => !a.why));
if (noWhy.length) console.log(`FAIL declared exceptions without a reason: ${noWhy.length}`);
console.log(`STAGECHECK: ${out.length || noWhy.length ? 'FAIL' : 'pass'} (${Object.entries(rulesN).map(([k, v]) => `${k} ${v}`).join(', ') || 'no findings'})`);
if (opt.json) { await mkdir(path.dirname(path.resolve(opt.json)), { recursive: true }); await writeFile(opt.json, JSON.stringify({ page, fps: FPS, figs: info.figs, items: info.items.map(x => x.name), items_meta: info.items.map(x => ({ name: x.name, thin: x.thin, round: x.round, osz: x.osz, nested: x.nested })), places: pStart, cuts: cutRep, proofs, grips, holds, fist_cuts: fistCuts, findings: out }, null, 1)); }
if (opt.json) { const r3 = x => x == null ? null : +(+x).toFixed(3);      // tracks.json: where every thing is at every moment, so that a script can check what the maker says about it (pipeline/maker_talk.py). Per moment: x, y, z of the middle, free air below, lowest, highest, half width, half depth, way to the nearest hand, place in the picture (0-1 from the left and from the top, null = outside); still = it never moves
  await writeFile(path.join(path.dirname(path.resolve(opt.json)), 'tracks.json'), JSON.stringify({ t: rows.map(r => r3(r.t)), cuts: cuts.map(c => ({ t: c.t, why: c.why })),
    things: info.items.map((x, i) => { const p = rows.map(r => { const I = r.I[i]; return I.v && I.c ? [r3(I.c[0]), r3(I.c[1]), r3(I.c[2]), r3(Math.min(I.gap ?? I.tg ?? 99, 99)), r3(I.y?.[0] ?? I.c[1]), r3(I.y?.[1] ?? I.c[1]), r3(I.y?.[2] ?? 0), r3(I.y?.[3] ?? 0), r3(Math.min(I.hd ?? 99, 99)), r3(I.px?.[0]), r3(I.px?.[1])] : null; }), a = p.find(Boolean), fix = p.every(q => q && sub3(q, a) < .01);
      return a ? { name: x.name, ...(fix && !(a[3] > .08 && a[3] < 90) ? { at: a } : { ...(fix ? { still: 1 } : {}), p }) } : null; }).filter(Boolean) })); }
if (opt.rows) { await mkdir(path.dirname(path.resolve(opt.rows)), { recursive: true }); await writeFile(opt.rows, JSON.stringify({ figs: info.figs, items: info.items.map(x => x.name), rows }, null, 0)); }   // every sampled row (debugging a rule)
if (opt.stills && out.length) {
  await mkdir(opt.stills, { recursive: true }); const done = new Set();
  for (const o of out) { const key = o.t.toFixed(1); if (done.has(key) || done.size >= 24) continue; done.add(key);
    const b64 = await tab.evaluate(t => { window.render(t); return window.grab(); }, o.t); const f = path.join(opt.stills, `t${o.t.toFixed(2)}_${o.rule}.jpg`); await writeFile(f, Buffer.from(b64.split(',')[1], 'base64')); }
  console.log(`stills of the findings: ${opt.stills}`);
}
await bye(out.length || noWhy.length ? 1 : 0);
