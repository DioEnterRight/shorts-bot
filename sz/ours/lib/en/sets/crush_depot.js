// sets/crush_depot.js (Cons & Coins, on the Segment Zero engine): a railroad's small wooden COMBINATION DEPOT of a Texas town, 1896: passengers and freight under one roof, with its
// TICKET WINDOW on the platform. First built inside the film "Crash at Crush"; here it is the library's model: four real rooms, ten parts that work. Built to sz/ours/MODEL_STANDARD.md
// section 0; facts, sources and what is assumed: sz/ours/models/proof/crush_depot/rounds.md.
//   const D = build(ctx)                       → { group, set, opens, sections, fixed, drawn, grips, anchors, dims, walk, shutter, door, bounce, lights }   the building with its platform (y 0 = the boards)
//   D.set({ shutter: 1 open … 0 shut, door: 0 shut … 1 open (the waiting-room door), lamps: 0 … 1 (the kerosene lamps), open: { '<name in opens>': 0 … 1 } })   only what is passed changes
//   const W = await place(ctx, light, FRAME)   → { at, dir, yaw, level, maxH, maxD, update, id, D, depot, group }   (lib/look.js place() contract): the depot in the town's dirt under the light
//                                                state of the look plan (town_gold), at its own world yaw. The lamps are off there: W.depot.set({ lamps: 1 }) for a view into the other rooms.
//   dirt(ctx)                                  → the town's ground (220 m), for place() and the test place; it is no part of the model
// Frame (metres), as lib/look.js: the camera stands on -x and looks to +x, z = right in the picture, y = 0 = the platform boards.
//   front wall: outer face x = FX, inner face FX + WT, from z = Z0 to Z1; the TICKET WINDOW opening z = ±WIN.hw, y = WIN.y0 … WIN.y1; the counter top y = WIN.y0 runs through it.
//   Rooms: ticket office behind the window (back wall x = OFF.x1, side walls z = ±OFF.hw) · waiting room z > OFF.hw, the whole depth · baggage room z < -OFF.hw, front half, picketed off · freight room behind both
// anchors: calendar (a slot: the middle of its bottom edge on the office's back wall), hands (where the clerk works), clerk, queue (the first man), bench (seats), wagon (behind the freight door), pulls (hands on doors)
import * as THREE from 'three';
import * as M from '../kit/mat.js';

const { G } = M, PI = Math.PI, RAD = PI / 180;
export const DIM = { FX: 2.0, WT: .15, X1: 8.0, Z0: -5.5, Z1: 5.5, EAVE: 3.3, OVER: 1.25, RIDGE: 5.6 };
export const WIN = { hw: .55, y0: .98, y1: 2.05, grille: 1.62 };           // the ticket window: half width, sill / counter top, head, bottom of the grille frieze
export const OFF = { x1: 4.4, hw: 2.2, ceil: 3.28 };                      // the ticket office behind it
export const DOOR = { z0: 2.55, w: 1.0, h: 2.35 }, SIDE_WIN = { z: -3.3, w: .9, y0: 1.0, y1: 2.4 };
export const COUNTER = { x0: DIM.FX - .25, x1: DIM.FX + DIM.WT + .62, top: WIN.y0, hw: 1.6 };
// the frame of the look plan in the world: the camera looks along local +x, the mark at the world origin. yaw -.8: the town_gold sun (21 deg up, from world -x) comes from local (-.70, -.72):
// through the window opening its patch lies on the counter where the ticket and the ink pad are; the eave's shadow ends 2.65 m up the front, above the window head
export const FRAME = { yaw: -.8, mark: [0, 0] };
export const HANDS = [2.42, .05];                                          // where the clerk's hands work (local x, z): the camera's centre (lib/look.js camera o.centre)
const { FX, WT, X1, Z0, Z1, EAVE, OVER, RIDGE } = DIM, CEIL = OFF.ceil, TOP = 2.77, LIN = .02;
const XI0 = FX + WT, XI1 = X1 - WT, ZI = Z1 - WT, XP = OFF.x1 + .08, ZP = OFF.hw + .08;       // the rooms' faces: front, back, ends; the far faces of the 8 cm partitions
const ODOOR = [3.5, 4.25, 2.1], BDOOR = [-4.9, -4.1, 2.02], FDOOR = [-3.1, -1.27, 2.13];      // office door (x), baggage-room door (z), freight door (z), each with its height
const ENDWIN = [4.2, 5.1, 1.12, 2.45], BACKWIN = [3.4, 4.3, 1.12, 2.45], STOVE = [6.2, 4.3];

// pictures on boxes: planks run along the length of a level board (swap for one that lies along x), the picture's joint stays off the middle; `edges` lays the grain along the two long edges of a piece that lies along z
const edges = g => { const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) if (Math.abs(n.getX(i)) > .7) uv.setXY(i, p.getY(i) + .17, p.getZ(i)); return g; };
const laid = (g, w, h, d, swap) => { G.boxUV(g, { swap, off: [.17, 0] }); return !swap && d > w && d > h ? edges(g) : g; };
const box = (w, h, d, swap = false) => laid(new THREE.BoxGeometry(w, h, d), w, h, d, swap);
const bev = (w, h, d, swap = false, r = .006) => laid(G.rbox(w, h, d, r, 1), w, h, d, swap);
const nth = (g, i) => { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) - .07 + .2 * i, uv.getY(k) + .37 * i); return g; };      // the i-th board of a door gets its own board of the picture
const at = (g, x = 0, y = 0, z = 0) => g.translate(x, y, z);
const Ry = (a, x = 0, y = 0, z = 0) => new THREE.Matrix4().makeRotationY(a).setPosition(x, y, z);
// the four outside walls as frames: X along the wall, Y up, Z out of it (0 = the outer face)
const FRONT = Ry(-PI / 2, FX), BACK = Ry(PI / 2, X1), RIGHT = Ry(0, 0, 0, Z1), LEFT = Ry(PI, 0, 0, Z0);

// ── materials ──
const boards = () => M.wood({ col: '#b88c4e', boards: 6, painted: .82, paintCol: '#d8b25a', worn: .22, tile: 1.8, seed: 3 });        // ochre board-and-batten [A]
const wains = () => M.wood({ col: '#8a6a44', boards: 10, painted: .78, paintCol: '#7a4a2c', worn: .3, tile: 1.2, seed: 7 });           // the lower beadboard, darker
const trim = () => planks('trim', { col: '#573b28', boards: 2, tile: 1.2, seed: 11, gap: .0008, dirt: .12, joints: false, knots: 0, k: [.96, 1.04], hard: .85, relief: 1.2 });   // dark brown paint: casings, battens, brackets, panel doors
// bare boards of our own, running up the picture: every board its own tone, a butt joint in it, a few small knots (the pack's wood repeats its big dark knots over a whole room)
const planks = (key, { col, boards: nb, tile, seed, gap = .02, dirt: dk = .2, joints = true, knots = .5, k: kr = [.82, 1.12], hard = 1, relief = 2.6 }) => M.memo('crush planks ' + key, () => { const b = M.rgb(col), R = M.rng(seed), P = Array.from({ length: nb }, () => ({ k: kr[0] + (kr[1] - kr[0]) * R(), o: R() * 40, j: R(), q: [R(), .15 + .7 * R(), R() < knots] }));
  const t = M.bake(1024, (u, v) => { const x = u * nb, i = Math.min(nb - 1, Math.floor(x)), f = x - i, p = P[i], e = Math.min(f, 1 - f), gr = v => M.vnoise(x * 11 + p.o, v * 4 + p.o) * .6 + M.vnoise(x * 34 + p.o, v * 9) * .4, w = M.sst(.7, 1, v), g = gr(v) * (1 - w) + gr(v - 1) * w,   // the last third runs over into the first: no seam where the picture repeats
      big = M.pn(u, v, 3, seed);
    const vj = joints ? Math.abs(((v - p.j + 1.5) % 1) - .5) : 1, line = Math.max(M.sst(gap, gap * .3, e), M.sst(.003, .001, vj)), kn = p.q[2] ? M.sst(.09, .04, Math.hypot(f - p.q[1], (((v - p.q[0] + 1.5) % 1) - .5) * nb * .8)) : 0, nail = joints ? M.sst(.05, .03, Math.hypot(Math.min(Math.abs(f - .2), Math.abs(f - .8)), (vj - .014) * nb)) : 0;
    return [...M.mul(b, p.k * (.82 + .3 * g) * (1 - dk * (1 - big)) * (1 - .75 * line) * (1 - .4 * kn) * (1 - .4 * nail)), .5 + .25 * g - .5 * line - .1 * nail, (.84 - .1 * big) * hard]; }, { strength: relief, rough: true });
  for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(1 / tile, 1 / tile); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, envMapIntensity: .65 }); });
const pine = () => planks('pine', { col: '#a8824f', boards: 16, tile: 1.6, seed: 15, gap: .05 });                                    // the narrow floor boards of the passengers' rooms
const rough = () => planks('rough', { col: '#b0905f', boards: 8, tile: 1.9, seed: 27, gap: .03, dirt: .28 });                         // the freight room's unpainted lining
const storeFloor = () => planks('floor', { col: '#94795a', boards: 8, tile: 1.9, seed: 44, gap: .035, dirt: .34 });
const slats = () => planks('slats', { col: '#b0905f', boards: 4, tile: 1.3, seed: 52, gap: .006, joints: false, knots: .25 });       // one-piece sticks: joists, pickets, shelf slats
const oak = () => planks('oak', { col: '#a7743f', boards: 3, tile: 1.1, seed: 21, gap: .006, dirt: .14, joints: false, knots: .3, k: [.9, 1.06], hard: .62 });      // counter, bench, frames: worn smooth by hands
const floorWood = () => planks('platform', { col: '#8b7254', boards: 8, tile: 2.0, seed: 4, gap: .035, dirt: .22 });                   // the platform's planks, grey from the weather
const doorBoards = () => planks('door', { col: '#7f5032', boards: 6, tile: 1.2, seed: 63, gap: .004, dirt: .16, joints: false, knots: .2, relief: 1 });   // stained boards of the two board doors
const beadCeil = () => M.wood({ col: '#b79b6c', boards: 14, painted: .8, paintCol: '#d9cda6', worn: .2, tile: 1.4, seed: 35, gap: .01 });
const plaster = () => M.memo('crush plaster', () => { const b = M.rgb('#cfc6a4'), t = M.bake(256, (u, v) => { const n = M.pn(u, v, 9, 2), m = M.pn(u, v, 30, 6);
  return [...M.mul(b, .9 + .1 * n + .04 * m), .5 * n, .92]; }, { strength: .8, rough: true }); for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(1 / 1.6, 1 / 1.6);
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, envMapIntensity: .6 }); });
// cedar shingles: staggered rows, each shingle its own tone, a dark shadow line under every row
const shingles = () => M.memo('crush shingles', () => { const rows = 10, per = 7, t = M.bake(512, (u, v) => {
    const r = Math.floor(v * rows), f = v * rows - r, x = u * per + (r % 2) * .5, c = Math.floor(x), fx = x - c, q = M.hash2(c * 1.7 + 3, r * 2.9 + 1), n = M.vnoise(u * 90, v * 20);
    const gap = M.sst(.025, .0, Math.min(fx, 1 - fx)), drop = M.sst(.0, .18, f), base = M.mixc(M.rgb('#6e5a48'), M.rgb('#4a3c32'), q);
    const col = M.mul(base, (.72 + .28 * drop) * (1 - .6 * gap) * (.9 + .15 * n)); return [...col, .4 * drop - .3 * gap + .1 * n, .9]; }, { strength: 3, rough: true });
  for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(1 / 1.4, 1 / 1.4);
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, envMapIntensity: .6 }); });
// red brick in running bond (the flue and the chimney)
const brick = () => M.memo('crush brick', () => { const t = M.bake(256, (u, v) => { const r = Math.floor(v * 8), x = u * 3 + (r % 2) * .5, c = Math.floor(x), fx = (x - c), fy = v * 8 - r;
    const j = Math.max(M.sst(.05, .02, Math.min(fx, 1 - fx)), M.sst(.13, .06, Math.min(fy, 1 - fy))), q = M.hash2(c % 3 + 5, r * 3.1), n = M.pn(u, v, 24, 3);
    return [...M.mixc(M.mul(M.mixc(M.rgb('#8e4a34'), M.rgb('#a85a3c'), q), .82 + .3 * n), M.rgb('#b3a68e'), j), .6 * (1 - j) + .2 * n, .92]; }, { strength: 2.4, rough: true });
  for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(1 / .66, 1 / .6);
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, envMapIntensity: .5 }); });
// the town's packed dirt: tan earth, pebbles, wheel ruts and dry hoof prints
const dirtMat = () => M.memo('crush dirt', () => { const b = M.rgb('#b0906a'), t = M.bake(512, (u, v) => { const n = M.pn(u, v, 24, 1), m = M.pn(u, v, 5, 4), p = M.sst(.7, .78, M.pn(u, v, 90, 7)), h = M.sst(.66, .8, M.pn(u, v, 40, 2));
  return [...M.mul(b, (.82 + .16 * n + .1 * m) * (1 - .18 * h) * (1 + .12 * p)), .5 * n + .3 * p - .2 * h, .95]; }, { strength: 2.6, rough: true });
  for (const x of [t.map, t.normalMap, t.roughnessMap]) x.repeat.set(1 / 6, 1 / 6); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, envMapIntensity: .55 }); });
// a painted board: letters on a colour (the depot's own signs; never a sentence the voice reads)
function signMat(lines, w, h, { bg = '#3b2a1c', ink = '#f1dca0', font = 'Georgia, serif', weight = 700, size = .66, edge = '#d8b25a' } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(64, Math.round(1024 * h / w)); const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); if (edge) { g.strokeStyle = edge; g.lineWidth = c.height * .07; g.strokeRect(c.height * .08, c.height * .08, c.width - c.height * .16, c.height - c.height * .16); }
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((s, i) => { let f = c.height * size / lines.length; g.font = `${weight} ${f}px ${font}`; const m = g.measureText(s).width; if (m > c.width * .86) { f *= c.width * .86 / m; g.font = `${weight} ${f}px ${font}`; } g.fillText(s, c.width / 2, c.height * (i + .52) / lines.length); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .62, envMapIntensity: .7 });
}

// ── shapes ──
// a wall in its own frame with its openings cut: from X = a to b, 0 … h high, its outer face at Z = z, t thick inwards; holes [X0, X1, Y0, Y1]
function wallGeo(a, b, h, z, t, holes = [], y0 = 0) {
  const sh = new THREE.Shape(); sh.moveTo(0, y0); sh.lineTo(b - a, y0); sh.lineTo(b - a, h); sh.lineTo(0, h); sh.closePath();
  for (const [p, q, u, v] of holes) { const c = new THREE.Path(); c.moveTo(p - a, u); c.lineTo(q - a, u); c.lineTo(q - a, v); c.lineTo(p - a, v); c.closePath(); sh.holes.push(c); }
  return new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }).translate(a, 0, z - t);
}
// a knee bracket under the eave: an extruded profile (a quarter curve with a cut-out), reaching toward -x
function bracket() {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, -.75); s.lineTo(.1, -.75); s.quadraticCurveTo(.16, -.18, .8, -.1); s.lineTo(.8, 0); s.closePath();
  const hole = new THREE.Path(); hole.moveTo(.12, -.12); hole.quadraticCurveTo(.16, -.42, .14, -.5); hole.quadraticCurveTo(.3, -.2, .55, -.12); hole.closePath(); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }); g.translate(0, 0, -.035); g.rotateY(PI);
  return g;
}
// what is left of [a, b] when the gaps [p, q] are taken out
const runs = (a, b, gaps) => gaps.reduce((L, [p, q]) => L.flatMap(([s, e]) => [[s, Math.min(e, p)], [Math.max(s, q), e]]).filter(([s, e]) => e - s > .02), [[a, b]]);

export function build(ctx) {
  const root = new THREE.Group(); root.name = 'depot';
  const BO = boards(), WA = wains(), TR = trim(), OAK = oak(), FL = floorWood(), PI_ = pine(), RO = rough(), SF = storeFloor(), PL = plaster(), BC = beadCeil(), SL = slats(), DB = doorBoards(), IRON = M.iron(.55), BR = M.brass(.3), PANEL = M.matte('#3d2a1c', .6), GL = M.glass(ctx);
  // everything fixed is collected by name and material and becomes one mesh each
  const bag = new Map(), put = (name, mat, geo, F = null, shadow = true) => { if (F) geo.applyMatrix4(F); const k = `${name}|${mat.uuid}|${shadow}`; (bag.get(k) || bag.set(k, { name, mat, shadow, list: [] }).get(k)).list.push(geo); };
  const solid = (geo, mat, name, parent) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const moving = (name, x, y, z, ry = 0) => { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); g.rotation.y = ry; root.add(g); return g; };

  // ── the platform round the building and the floors inside ──
  { const p0 = FX - 3.2, p1 = X1 + 1.6, z0 = Z0 - 1.5, z1 = Z1 + 1.5;
    put('platform', FL, at(G.boxUV(new THREE.BoxGeometry(3.2, .12, z1 - z0), { off: [-3.8, 0] }), p0 + 1.6, -.06, 0)); put('platform', FL, at(box(1.6, .12, z1 - z0), X1 + .8, -.06, 0));
    for (const s of [-1, 1]) put('platform', FL, at(box(X1 - FX, .12, 1.5), (FX + X1) / 2, -.06, s * (Z1 + .75)));
    put('platform edge', TR, at(box(.16, .14, z1 - z0), p0 - .08, -.05, 0)); put('platform edge', TR, at(box(.12, .14, z1 - z0), p1 + .06, -.05, 0));
    for (const s of [-1, 1]) put('platform edge', TR, at(box(p1 - p0 + .28, .14, .12, true), (p0 + p1) / 2 - .02, -.05, s * (z1 + .06)));
    put('depot floor', PI_, at(box(X1 - FX, .12, Z1 - OFF.hw - .04), (FX + X1) / 2, -.06, (Z1 + OFF.hw + .04) / 2)); put('depot floor', PI_, at(box(XP - .04 - FX, .12, 2 * OFF.hw + .08), (FX + XP - .04) / 2, -.06, 0));
    put('plank floor', SF, at(box(XP - .04 - FX, .12, -Z0 - OFF.hw - .04), (FX + XP - .04) / 2, -.06, (Z0 - OFF.hw - .04) / 2)); put('plank floor', SF, at(box(X1 - XP + .04, .12, OFF.hw + .04 - Z0), (X1 + XP - .04) / 2, -.06, (OFF.hw + .04 + Z0) / 2)); }

  // ── the outside walls: boards outside, a lining inside, every opening cut through both ──
  const swin = [SIDE_WIN.z - SIDE_WIN.w / 2, SIDE_WIN.z + SIDE_WIN.w / 2, SIDE_WIN.y0, SIDE_WIN.y1], door0 = [DOOR.z0, DOOR.z0 + DOOR.w, 0, TOP], tick = [-WIN.hw, WIN.hw, WIN.y0 - .03, WIN.y1];
  const fdoor = [-FDOOR[1], -FDOOR[0], 0, FDOOR[2]], bwin = [-BACKWIN[1], -BACKWIN[0], BACKWIN[2], BACKWIN[3]];      // on the back wall X = -z
  // the openings' own jambs: boards in the wall's depth round the clear opening (the hole in the wall is a board thickness larger)
  const J = .012, larger = ([a, b, u, v]) => [a - J, b + J, u, v + J], jamb = (F, [a, b, u, v], t = WT) => { for (const x of [a - J / 2, b + J / 2]) put('jamb', TR, at(box(J, v - u, t - .002), x, (u + v) / 2, -t / 2), F); put('jamb', TR, at(box(b - a + 2 * J, J, t - .002, true), (a + b) / 2, v + J / 2, -t / 2), F); };
  const outside = (n, F, a, b, holes, { inset = 0, step = .45 } = {}) => {
    put(n, BO, wallGeo(a + inset, b - inset, EAVE, 0, WT - LIN, holes), F);
    const low = holes.filter(h => h[2] < .5), cut = k => low.map(h => [h[0] - k(h), h[1] + k(h)]);      // the wainscot goes under the casing, the rail stops at its edge
    for (const [s, e] of runs(a, b, cut(() => .05))) put('depot wainscot', WA, wallGeo(s, e, WIN.y0 - .02, .012, .012), F);
    for (const [s, e] of runs(a, b, cut(h => h[1] - h[0] > 1.5 ? .088 : .078))) { put('chair rail', TR, at(bev(e - s, .06, .05), (s + e) / 2, WIN.y0 - .03, .03), F); }
    for (let x = a + step / 2; x < b; x += step) { let L = [[WIN.y0, EAVE - .05]]; for (const [p, q, u, v] of holes) if (x > p - .13 && x < q + .13) L = runs(L[0][0], L.at(-1)[1], [[u < .5 ? 0 : u - .05, v + (v > 2.06 ? .12 : 0)]]);
      for (const [s, e] of L) if (e - s > .05) put('depot battens', TR, at(box(.055, e - s, .025), x, (s + e) / 2, .0245), F); }
    for (const x of [a + .07, b - .07]) put('corner board', TR, at(bev(.14, EAVE, .06), x, EAVE / 2, .03), F);
    put('frieze board', TR, at(box(b - a, .26, .04), (a + b) / 2, EAVE - .13, .02), F); };
  outside('depot front', FRONT, Z0, Z1, [larger(tick), larger(door0), swin]); outside('depot back', BACK, Z0, Z1, [bwin, larger(fdoor)]); jamb(FRONT, tick); jamb(FRONT, door0); jamb(BACK, fdoor);
  outside('depot side', RIGHT, FX, X1, [ENDWIN], { inset: WT - LIN }); outside('depot side', LEFT, -X1, -FX, [], { inset: WT - LIN });
  // the lining of each room (its face is the room's wall), the ceilings
  const lin = (n, mat, F, a, b, holes = []) => put(n, mat, wallGeo(a, b, EAVE, -WT + LIN, LIN, holes), F);
  lin('office wall', PL, FRONT, -OFF.hw - .04, OFF.hw + .04, [larger(tick)]); lin('waiting-room wall', PL, FRONT, OFF.hw + .04, ZI, [larger(door0)]); lin('baggage-room wall', RO, FRONT, -ZI, -OFF.hw - .04, [swin]);
  lin('waiting-room wall', PL, BACK, -ZI, -OFF.hw - .04, [bwin]); lin('freight-room wall', RO, BACK, -OFF.hw - .04, ZI, [larger(fdoor)]);
  lin('waiting-room wall', PL, RIGHT, XI0, XI1, [ENDWIN]); lin('freight-room wall', RO, LEFT, -XI1, -XP + .04); lin('baggage-room wall', RO, LEFT, -XP + .04, -XI0);
  const ceil = (n, mat, x0, x1, z0, z1) => put(n, mat, at(box(x1 - x0, .06, z1 - z0), (x0 + x1) / 2, CEIL + .03, (z0 + z1) / 2));
  ceil('office ceiling', PL, XI0 - .01, XP - .04, -OFF.hw - .04, OFF.hw + .04); ceil('waiting-room ceiling', BC, XI0 - .01, XI1 + .01, OFF.hw + .04, ZI + .01);
  ceil('board ceiling', RO, XI0 - .01, XP - .04, -ZI - .01, -OFF.hw - .04); ceil('board ceiling', RO, XP - .04, XI1 + .01, -ZI - .01, OFF.hw + .04);
  // partitions, two skins of 4 cm: office side walls, office back wall, waiting room / freight room
  const oz = [ODOOR[0], ODOOR[1], 0, ODOOR[2]], skin = (n, mat, F, a, b, holes) => put(n, mat, wallGeo(a, b, EAVE, 0, .04, holes), F);
  skin('office wall', PL, Ry(PI, 0, 0, OFF.hw), -XP + .04, -XI0, [larger([-ODOOR[1], -ODOOR[0], 0, ODOOR[2]])]); jamb(Ry(0, 0, 0, ZP), oz, .08); skin('waiting-room wall', PL, Ry(0, 0, 0, ZP), XI0, XI1, [larger(oz)]);
  skin('office wall', PL, Ry(0, 0, 0, -OFF.hw), XI0, XP - .04); skin('baggage-room wall', RO, Ry(PI, 0, 0, -ZP), -XP + .04, -XI0);
  skin('office wall', PL, Ry(-PI / 2, OFF.x1), -OFF.hw, OFF.hw); skin('freight-room wall', RO, Ry(PI / 2, XP), -OFF.hw - .04, OFF.hw + .08);
  skin('freight-room wall', RO, Ry(PI, 0, 0, OFF.hw), -XI1, -XP + .04);

  // ── trim round openings ──
  // outside casing: two sides, a head; a window has a sill too. Inside casing on the lining (Z = -WT)
  const cased = (n, F, [a, b, y0, y1], { out = true, inn = true, sill = false, zi = -WT, w = .09 } = {}) => {
    for (const s of [-1, 1]) { const x = s < 0 ? a - w / 2 : b + w / 2; if (out) put(n, TR, at(bev(w, y1 - y0 + (sill ? 0 : .02), .0495), x, (y0 + y1) / 2, .0253), F); if (inn) put(n, TR, at(bev(w, y1 - y0, .018), x, (y0 + y1) / 2, zi - .009), F); }
    if (out) put(n, TR, at(bev(b - a + 2 * w + .08, .12, .05, true), (a + b) / 2, y1 + .06, .035), F); if (inn) put(n, TR, at(bev(b - a + 2 * w, .1, .02, true), (a + b) / 2, y1 + .05, zi - .01), F);
    if (sill) { put(n, TR, at(bev(b - a + .2, .05, .16, true), (a + b) / 2, y0 - .025, .03), F); put(n, TR, at(bev(b - a + .22, .035, .09, true), (a + b) / 2, y0 - .0175, zi - .03), F); put(n, TR, at(bev(b - a + .1, .09, .016, true), (a + b) / 2, y0 - .08, zi - .008), F); } };
  // a double-hung sash window: the frame in the wall's depth, the upper sash fixed, the lower one a group that slides up inside it
  const sashes = [], windowIn = (name, F, hole) => { const [a, b, y0, y1] = hole, ym = (y0 + y1) / 2, w = b - a - .07, c = (a + b) / 2, h = ym + .02 - y0 - .032;
    cased('window casing', F, hole, { sill: true });
    for (const s of [-1, 1]) { const x = s < 0 ? a + .015 : b - .015; put('window frame', TR, at(box(.03, y1 - y0, WT), x, ym, -WT / 2), F);
      for (const [z, d] of [[-.024, .022], [-.1245, .018]]) put('window frame', TR, at(box(.018, y1 - y0 - .06, d), x - s * .022, ym, z), F); }
    for (const y of [y0 + .015, y1 - .015]) put('window frame', TR, at(box(b - a - .06, .03, WT, true), c, y, -WT / 2), F);
    const sash = (add, pane, yb, hh, z) => { for (const s of [-1, 1]) add(at(bev(.045, hh, .034, false, .004), c + s * (w / 2 - .0225), yb + hh / 2, z)); for (const y of [yb + .0225, yb + hh - .0225]) add(at(bev(w - .088, .045, .034, true, .004), c, y, z)); add(at(box(.02, hh - .08, .024), c, yb + hh / 2, z)); pane(at(new THREE.BoxGeometry(w - .08, hh - .08, .004), c, yb + hh / 2, z)); };
    sash(g => put('window upper sash', TR, g, F), g => put('window glass', GL, g, F, false), ym - .025, y1 - .031 - ym + .025, -.055);
    const g = moving(`${name} sash`, 0, 0, 0); F.decompose(g.position, g.quaternion, new THREE.Vector3()); const L = [], home = g.position.clone();
    sash(q => L.push(q), q => { const m = solid(q, GL, 'sash glass', g); m.castShadow = false; }, y0 + .0315, h, -.095); solid(G.merge(L), TR, `${name} sash`, g);
    { const q = [-1, 1].map(s => at(G.rbox(.07, .016, .02, .005, 1), c + s * w * .25, y0 + .07, -.12)); solid(G.merge(q), BR, 'sash lift', g); }
    const travel = +(y1 - ym - .07).toFixed(3); sashes.push({ name: `${name} sash`, g, home, travel, F, hole: [a + .04, b - .04, y0 + .04, ym - .03] }); };
  windowIn('baggage-room window', FRONT, swin); windowIn('end window', RIGHT, ENDWIN); windowIn('back window', BACK, bwin);

  // door frames: casing, a stop the leaf shuts against, a worn sill; the leaf: panels raised on both faces, hinges, a knob each side
  const leafOf = (g, name, w, h, t, dir, { mat = TR, panels = [[.12, .8], [.95, 1.0]], cols = 2 } = {}) => { const z = dir > 0 ? t / 2 : -t / 2, L = [at(bev(w, h - .02, t, false, .004), w / 2 + .004, h / 2 + .008, z)], P = [];
    for (const [y, hh] of panels) for (let i = 0; i < cols; i++) for (const s of [-1, 1]) { const pw = (w - .1 * (cols + 1)) / cols; P.push(at(G.boxUV(G.rbox(pw, hh * h / 2.35, .016, .007, 1)), .1 + pw / 2 + i * (pw + .1), (y + hh / 2) * h / 2.35 + .04, z + s * (t / 2 + .004))); }
    solid(G.merge(L), mat, name, g); if (P.length) solid(G.merge(P), PANEL, `${name} panels`, g);
    const K = [], H = []; for (const s of [-1, 1]) { K.push(at(new THREE.SphereGeometry(.027, 16, 10), w - .07, .98, z + s * (t / 2 + .045)), at(new THREE.CylinderGeometry(.009, .009, .05, 8).rotateX(PI / 2), w - .07, .98, z + s * (t / 2 + .02)), at(G.rbox(.045, .13, .005, .002, 1), w - .07, .96, z + s * (t / 2 + .002))); }
    for (const y of [.25, h - .3]) H.push(at(new THREE.CylinderGeometry(.007, .007, .1, 8), 0, y, dir > 0 ? -.004 : .004)); solid(G.merge(K), BR, `${name} knob`, g); g.updateMatrixWorld(true); for (const q of H) put('door hinges', IRON, q, g.matrixWorld); };
  const stops = (F, a, b, h, z, d = .02) => { for (const s of [-1, 1]) put('door frame', TR, at(box(.02, h, d), s < 0 ? a + .01 : b - .01, h / 2, z), F); put('door frame', TR, at(box(b - a - .04, .02, d, true), (a + b) / 2, h - .01, z), F); put('door sill', OAK, at(bev(b - a, .016, d + .06, true, .004), (a + b) / 2, .004, z), F); };
  // the waiting-room door with a fixed transom light over it
  cased('door casing', FRONT, door0); stops(FRONT, DOOR.z0, DOOR.z0 + DOOR.w, DOOR.h, -.035);
  put('door frame', TR, at(bev(DOOR.w, .06, .13, true), DOOR.z0 + .5, DOOR.h + .03, -.075), FRONT); for (const x of [.0175, .34, .66, .9825]) put('transom frame', TR, at(box(x > .3 && x < .7 ? .022 : .035, TOP - DOOR.h - .06, .05), DOOR.z0 + x, (TOP + DOOR.h + .06) / 2, -.075), FRONT);
  for (const y of [DOOR.h + .075, TOP - .015]) put('transom frame', TR, at(box(.93, .03, .05, true), DOOR.z0 + .5, y, -.075), FRONT); put('transom glass', GL, at(new THREE.BoxGeometry(.94, .31, .004), DOOR.z0 + .5, (TOP + DOOR.h + .06) / 2, -.075), FRONT, false);
  const door = moving('waiting-room door', FX + .0915, 0, DOOR.z0, -PI / 2); leafOf(door, 'waiting-room door', DOOR.w - .008, DOOR.h, .045, 1);
  // the office door, from the waiting room, swings back against the office's rear wall
  { const F = Ry(0, 0, 0, ZP); cased('door casing', F, oz, { zi: -.08, w: .08 }); stops(F, ODOOR[0], ODOOR[1], ODOOR[2], -.012, .022); }
  const odoor = moving('office door', ODOOR[1], 0, OFF.hw + .016, PI); leafOf(odoor, 'office door', ODOOR[1] - ODOOR[0] - .008, ODOOR[2], .04, -1);

  // ── the ticket window: casing, drip cap, the counter through the wall, the brass grille with its arched pass, the shutter in its guides ──
  { const F = FRONT, h = WIN.y1 - WIN.y0; for (const s of [-1, 1]) put('ticket_window casing', TR, at(bev(.1, h + .12, .0545), s * (WIN.hw + .05), (WIN.y0 + WIN.y1) / 2 + .06, .0278), F);
    put('ticket_window casing', TR, at(bev(2 * WIN.hw + .3, .12, .05), 0, WIN.y1 + .06, .04), F); put('ticket_window casing', TR, at(bev(2 * WIN.hw + .36, .03, .12), 0, WIN.y1 + .135, .07), F); }
  // one oak top, cut in one piece: the outside ledge, the sill in the wall's opening, the clerk's counter inside
  { const a = WIN.hw + .1, b = COUNTER.hw, s = new THREE.Shape(); [[COUNTER.x0, -a], [FX - .005, -a], [FX - .005, -WIN.hw + .002], [XI0 + .004, -WIN.hw + .002], [XI0 + .004, -b], [COUNTER.x1, -b], [COUNTER.x1, b], [XI0 + .004, b], [XI0 + .004, WIN.hw - .002], [FX - .005, WIN.hw - .002], [FX - .005, a], [COUNTER.x0, a]].forEach(([x, z], i) => i ? s.lineTo(x, z) : s.moveTo(x, z)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .037, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelOffset: -.004, bevelSegments: 2 }).rotateX(PI / 2); put('counter', OAK, edges(G.boxUV(at(g, 0, COUNTER.top - .004, 0)))); }
  { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(128, 64, 8, 128, 64, 110); gr.addColorStop(0, 'rgba(255,236,190,.42)'); gr.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const wear = new THREE.Mesh(new THREE.PlaneGeometry(.55, .9).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: .69, depthWrite: false, roughness: .35 })); wear.name = 'counter wear'; wear.position.set(FX + .02, COUNTER.top + .0008, 0); wear.receiveShadow = true; root.add(wear); }
  put('counter apron', TR, at(box(.04, .1, 2 * WIN.hw + .2), COUNTER.x0 + .02, COUNTER.top - .095, 0));
  for (const s of [-1, 1]) put('counter apron', TR, at(bracket().scale(.25, .32, 1), COUNTER.x0 + .245, COUNTER.top - .046, s * (WIN.hw - .02)));
  // inside: open to the clerk, on posts, a shelf under it with the ticket books
  put('counter frame', TR, at(bev(.03, .09, 2 * COUNTER.hw - .04), COUNTER.x1 - .035, COUNTER.top - .091, 0)); for (const z of [-1.55, -.52, .52, 1.55]) for (const x of [XI0 + .035, COUNTER.x1 - .045]) put('counter frame', TR, at(bev(.06, COUNTER.top - .047, .06), x, (COUNTER.top - .047) / 2, z));
  put('counter shelf', OAK, at(bev(.55, .025, 2 * COUNTER.hw - .08), XI0 + .3, .55, 0)); put('counter shelf', OAK, at(bev(.55, .025, 2 * COUNTER.hw - .08), XI0 + .3, .12, 0));
  { const R = M.rng(17), cols = ['#5b2a22', '#23344a', '#3e4a2c', '#6a5426']; for (let i = 0; i < 26; i++) { const z = -1.42 + i * .112, h = .17 + .07 * R(), w = .05 + .035 * R(); if (Math.abs(Math.abs(z) - .52) < .075 || i % 9 === 7) continue;
      put('ticket books', M.matte(cols[Math.floor(R() * 4)], .7), at(G.rbox(.22, h, w, .006, 1), COUNTER.x1 - .2 - .03 * R(), .5625 + h / 2, z)); } }
  // the grille: bars over the window with an arched pass in the middle (the face and the hands stay seen through it)
  { const parts = [], y0 = WIN.grille, y1 = WIN.y1 - .01, n = 19, x = FX + WT * .5;
    for (let i = 0; i < n; i++) { const z = -WIN.hw + .03 + i * (2 * WIN.hw - .06) / (n - 1), arch = y0 + .2 * Math.sqrt(Math.max(0, 1 - (z / (WIN.hw - .1)) ** 2)), yb = Math.abs(z) < WIN.hw - .1 ? arch : y0;
      if (y1 - yb > .02) parts.push(at(new THREE.CylinderGeometry(.006, .006, y1 - yb, 8), x, (yb + y1) / 2, z)); }
    const arc = new THREE.TorusGeometry(WIN.hw - .1, .009, 8, 40, PI); arc.scale(1, .2 / (WIN.hw - .1), 1); arc.rotateY(PI / 2); parts.push(at(arc, x, y0, 0), at(new THREE.BoxGeometry(.02, .02, 2 * WIN.hw), x, y1, 0));
    for (const s of [-1, 1]) parts.push(at(new THREE.BoxGeometry(.02, .02, .1), x, y0, s * (WIN.hw - .05))); for (const g of parts) put('ticket grille', M.brass(.38), g); }
  // the shutter: a panelled board in two guides on the inside face; open = up behind the wall over the window, shut = down on the counter
  const shutter = moving('ticket_window shutter', 0, 0, 0), LIFT = 1.17, sx = XI0 + .036;
  { const sw = 2 * WIN.hw + .09, sh = WIN.y1 - WIN.y0 + .05; solid(at(bev(.024, sh, sw, false, .004), 0, sh / 2, 0), TR, 'ticket_window shutter', shutter);
    solid(G.merge([.26, .75].flatMap(y => [-1, 1].map(s => at(G.boxUV(G.rbox(.012, sh * .38, sw * .8, .005, 1)), s * .013, sh * y, 0)))), PANEL, 'shutter panels', shutter);
    solid(G.merge([-1, 1].map(s => at(new THREE.TorusGeometry(.03, .006, 8, 18, PI).rotateY(PI / 2), .02, .07, s * .3))), BR, 'shutter pulls', shutter); }
  for (const s of [-1, 1]) { put('shutter guides', TR, at(box(.05, CEIL - .02 - WIN.y0, .04), XI0 + .025, (CEIL - .02 + WIN.y0) / 2, s * (WIN.hw + .07))); put('shutter guides', TR, at(box(.012, CEIL - .02 - WIN.y0, .08), XI0 + .062, (CEIL - .02 + WIN.y0) / 2, s * (WIN.hw + .05))); }

  // ── the ticket office ──
  // plaster over a wainscot with its cap; F: X along the wall, Z = 0 the plaster's face
  const dado = (F, a, b, h, gaps = []) => { for (const [s, e] of runs(a, b, gaps)) { put('room wainscot', WA, at(box(e - s, h, .02), (s + e) / 2, h / 2, .01), F); put('room wainscot', TR, at(bev(e - s, .05, .04, true), (s + e) / 2, h + .02, .02), F); put('room wainscot', TR, at(bev(e - s, .12, .03, true), (s + e) / 2, .06, .015), F); } };
  const IN = { front: Ry(PI / 2, XI0), offBack: Ry(-PI / 2, OFF.x1), offR: Ry(PI, 0, 0, OFF.hw), offL: Ry(0, 0, 0, -OFF.hw), waitL: Ry(0, 0, 0, ZP), waitR: Ry(PI, 0, 0, ZI), back: Ry(-PI / 2, XI1), frR: Ry(PI, 0, 0, OFF.hw), frL: Ry(0, 0, 0, -ZI), frF: Ry(PI / 2, XP), bagR: Ry(PI, 0, 0, -ZP) };
  dado(IN.offBack, -OFF.hw, OFF.hw, .95); dado(IN.offL, XI0, OFF.x1, .95); dado(IN.offR, -OFF.x1, -XI0, .95, [[-ODOOR[1] - .08, -ODOOR[0] + .08]]);
  // the ticket case: pigeonholes for the printed card tickets of every station, on the back wall right of the calendar's place
  { const wal = M.wood({ col: '#6b4630', boards: 2, worn: .2, tile: .8, seed: 31, gap: .004 }), cols = 6, rows = 7, cw = .1, rh = .075, W = cols * cw, H = rows * rh, x0 = OFF.x1 - .16, xm = OFF.x1 - .08, yb = 1.2, zc = .62;
    put('ticket case', M.matte('#2a1b12', .9), at(box(.014, H, W), OFF.x1 - .007, yb + H / 2, zc)); for (let i = 0; i <= cols; i++) put('ticket case', wal, at(box(i % cols ? .15 : .162, H, i % cols ? .01 : .02), xm, yb + H / 2, zc - W / 2 + i * cw)); for (let i = 0; i <= rows; i++) put('ticket case', wal, at(box(i % rows ? .148 : .162, i % rows ? .01 : .02, W + (i % rows ? 0 : .04)), xm, yb + i * rh, zc));
    put('ticket case', wal, at(bev(.2, .025, W + .1), xm - .015, yb + H + .02, zc));
    const ink = ['#e8d9a8', '#cfe0c0', '#f0c6b0', '#d8d0ea', '#f2e6b0'], R = M.rng(5); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (R() > .2) put('card tickets', M.matte(ink[(r * 3 + c) % 5], .8), at(new THREE.BoxGeometry(.07, .018 + .022 * R(), cw - .03), x0 + .05, yb + r * rh + .022, zc - W / 2 + c * cw + cw / 2)); }
  // the operator's table with its telegraph: the key rocks on its trunnion, the sounder stands beside it
  const key = moving('telegraph key', 3.4, .825, -1.93); const tz = -1.955;
  { put('operator table', OAK, at(bev(1.15, .035, .46, true, .008), 3.55, .7625, tz)); put('operator table', TR, at(bev(1.05, .09, .025, true), 3.55, .7, tz + .19)); for (const x of [3.03, 4.07]) for (const z of [tz - .18, tz + .18]) put('operator table', TR, at(bev(.05, .745, .05), x, .3725, z));
    put('telegraph base', OAK, at(G.rbox(.09, .014, .19, .004, 1), 3.4, .787, -1.93)); for (const s of [-1, 1]) put('telegraph base', BR, at(G.rbox(.008, .045, .02, .003, 1), 3.4 + s * .021, .8155, -1.93)); put('telegraph base', BR, at(new THREE.CylinderGeometry(.006, .006, .012, 10), 3.4, .8, -1.875)); for (const s of [-1, 1]) put('telegraph base', BR, at(G.lathe([[0, 0], [.011, 0], [.011, .006], [.006, .01], [.009, .016], [.009, .024], [0, .026]], 14), 3.4 + s * .03, .794, -2.0));
    solid(at(G.rbox(.012, .009, .15, .003, 2), 0, 0, 0), BR, 'telegraph key', key); solid(at(G.lathe([[0, 0], [.02, 0], [.023, .004], [.02, .009], [.008, .012], [0, .012]], 20), 0, .004, .062), M.matte('#17120e', .35), 'telegraph key', key); solid(new THREE.CylinderGeometry(.004, .004, .036, 10).rotateZ(PI / 2), BR, 'telegraph key', key);
    put('telegraph sounder', OAK, at(G.rbox(.12, .016, .2, .004, 1), 3.78, .788, -1.97)); for (const s of [-1, 1]) put('telegraph sounder', M.copper(.4), at(new THREE.CylinderGeometry(.021, .021, .058, 18), 3.78 + s * .026, .826, -2.0)); put('telegraph sounder', BR, at(G.rbox(.075, .008, .018, .003, 1), 3.78, .862, -2.0)); put('telegraph sounder', BR, at(G.rbox(.014, .01, .15, .003, 1), 3.78, .874, -1.95)); for (const s of [-1, 1]) put('telegraph sounder', BR, at(G.rbox(.008, .075, .014, .003, 1), 3.78 + s * .014, .833, -1.93)); put('telegraph sounder', BR, at(G.rbox(.05, .05, .01, .003, 1), 3.78, .82, -1.885));
    put('telegraph wires', M.matte('#2c4a3a', .7), G.tube([[3.43, .81, -2.0], [3.5, .785, -2.08], [3.65, .785, -2.1], [3.73, .8, -2.05]], .0025, 6)); put('telegraph wires', M.matte('#2c4a3a', .7), G.tube([[3.37, .81, -2.0], [3.33, .79, -2.1], [3.3, .9, -2.155], [3.3, 1.6, -2.18], [3.3, 3.27, -2.18]], .003, 6)); }

  // kerosene lamps on brackets: a tin reflector, a brass font, a glass chimney, a flame; the light of each room after dark and for a camera inside
  const flameM = new THREE.MeshStandardMaterial({ color: '#5a4020', emissive: '#ffb450', emissiveIntensity: 0, roughness: .6 }), lampL = [];
  const lamp = (F, x, y, power, reach) => { const L = n => at(n, x, y, .13);
    put('wall lamp', IRON, at(G.rbox(.05, .12, .008, .003, 1), x, y - .02, .004), F); put('wall lamp', IRON, G.tube([[x, y - .05, .005], [x, y - .075, .06], [x, y - .055, .13]], .006, 8), F); put('wall lamp', IRON, L(new THREE.CylinderGeometry(.045, .03, .012, 20).translate(0, -.045, 0)), F);
    put('wall lamp', BR, L(G.lathe([[0, -.04], [.04, -.04], [.058, -.02], [.058, .01], [.035, .03], [.018, .036], [.026, .044], [.026, .056], [.014, .06], [0, .06]], 24)), F); put('lamp chimney', GL, L(new THREE.LatheGeometry([[.022, .056], [.036, .09], [.03, .13], [.02, .2]].map(p => new THREE.Vector2(...p)), 20)), F, false);
    put('lamp flame', flameM, L(G.lathe([[0, .06], [.007, .066], [.009, .078], [.004, .098], [0, .106]], 12)), F, false); put('wall lamp', M.steel(.35), at(G.lathe([[0, 0], [.05, .004], [.1, .022], [.103, .026], [.1, .026], [.05, .009], [0, .005]], 28).rotateX(PI / 2), x, y + .1, .025), F);
    const l = new THREE.PointLight('#ffc98a', 0, reach, 1.5), p = new THREE.Vector3(x, y + .1, .3).applyMatrix4(F); l.position.copy(p); l.userData.power = power; root.add(l); lampL.push(l); };
  lamp(IN.offL, 2.72, 1.75, 1.2, 3); lamp(IN.waitL, 7.2, 1.95, 5, 5.2); lamp(IN.bagR, -3.9, 1.85, 2.4, 3.2); lamp(IN.frF, 1.5, 1.9, 4, 4.2);

  // ── the waiting room: wainscot under plaster, the long bench under the window, the stove on its pan with its pipe to the flue, the train board ──
  dado(IN.front, -ZI, -ZP, 1.07, [[-DOOR.z0 - DOOR.w - .09, -DOOR.z0 + .09]]); dado(IN.waitL, XI0, XI1, 1.07, [[ODOOR[0] - .08, ODOOR[1] + .08]]); dado(IN.waitR, -XI1, -XI0, 1.07); dado(IN.back, ZP, ZI, 1.07);
  { const x0 = 2.62, x1 = 5.42, n = 4, xm = (x0 + x1) / 2, L = x1 - x0; for (let i = 0; i < 5; i++) put('waiting bench', OAK, at(bev(L, .022, .07, true, .008), xm, .44 - .006 * Math.abs(i - 2), 4.94 + i * .077)); for (let i = 0; i < 5; i++) put('waiting bench', OAK, at(bev(L, .062, .02, true, .007).rotateX(-.16), xm, .55 + i * .085, 5.268 + i * .0135));
    for (let i = 0; i <= n; i++) { const x = x0 + .03 + i * (L - .06) / n; put('bench irons', IRON, G.tube([[x, .012, 4.93], [x, .22, 4.98], [x, .418, 4.95]], .013, 8)); put('bench irons', IRON, G.tube([[x, .012, 5.31], [x, .25, 5.24], [x, .5, 5.285], [x, .95, 5.345]], .013, 8)); put('bench irons', IRON, at(box(.024, .02, .36), x, .414, 5.09)); put('bench irons', IRON, G.tube([[x, .43, 4.96], [x, .62, 4.95], [x, .67, 5.04], [x, .66, 5.29]], .011, 8)); for (const z of [4.93, 5.31]) put('bench irons', IRON, at(new THREE.CylinderGeometry(.028, .032, .014, 12), x, .007, z)); } }
  // the stove: cast iron, hollow where the fire is; its feed door swings on two pins and shows the grate and the coals
  const sdoor = moving('stove door', STOVE[0] - .328, .45, STOVE[1] - .118, -PI / 2);
  { const [sx0, sz] = STOVE, I = M.memo('crush stove', () => new THREE.MeshStandardMaterial({ color: '#3d3936', metalness: .15, roughness: .58, envMapIntensity: .3 })), S = G.lathe, H = (g, y = 0) => at(g, sx0, y, sz), al = .42, a0 = PI * 1.5 + al, gap = (pts) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 36, a0, 2 * PI - 2 * al); g.computeVertexNormals(); return g; }, wide = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 36, a0 + .12, 2 * PI - 2 * al - .24);
    put('stove pan', M.memo('crush pan', () => new THREE.MeshStandardMaterial({ color: '#6b4c34', metalness: 0, roughness: .8, envMapIntensity: .22 })), at(G.rbox(.95, .012, .95, .004, 1), sx0, .006, sz)); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put('stove', I, G.tube([[sx0 + x * .2, .012, sz + z * .2], [sx0 + x * .17, .08, sz + z * .17], [sx0 + x * .13, .17, sz + z * .13]], .018, 8));
    put('stove', I, H(S([[0, .14], [.18, .14], [.205, .17], [.205, .2], [.18, .22], [.19, .3], [.225, .4], [.24, .45], [.2, .451], [0, .451]], 40))); put('stove', I, H(gap([[.24, .45], [.25, .54], [.24, .65]]))); put('stove lining', M.rust(), H(wide([[.2, .65], [.212, .54], [.2, .451]])));
    put('stove', I, H(S([[0, .649], [.2, .649], [.24, .65], [.21, .74], [.165, .83], [.15, .9], [.185, .92], [.19, .95], [.17, .965], [.07, .975], [.066, .98], [0, .98]], 40))); put('stove', I, H(S([[.2, .925], [.207, .93], [.207, .942], [.2, .947]], 40)));
    for (const y of [.449, .651]) put('stove', I, at(box(.15, .016, .23), sx0 - .237, y, sz)); for (const s of [-1, 1]) put('stove', I, at(box(.15, .2, .016), sx0 - .237, .55, sz + s * .107));
    for (let i = 0; i < 7; i++) put('stove grate', M.rust(), at(box(.3, .012, .012), sx0 - .12, .468, sz - .075 + i * .025)); const R = M.rng(9); for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = .15 * Math.sqrt(R()), q = new THREE.IcosahedronGeometry(.022 + .018 * R(), 0); q.rotateX(R() * 3); q.rotateY(R() * 3); put('stove coals', i % 4 ? M.coal() : M.matte('#8d8780', .95), at(q, sx0 + .01 + r * Math.cos(a), .49 + .03 * R() * (i > 14 ? 1.7 : 1), sz + r * Math.sin(a))); }
    solid(at(G.rbox(.236, .214, .014, .005, 2), .118, .1, -.007), I, 'stove door', sdoor); solid(G.merge([at(G.rbox(.17, .13, .008, .004, 1), .118, .1, .003), at(G.rbox(.05, .012, .02, .004, 1), .215, .1, .012), at(new THREE.CylinderGeometry(.007, .007, .03, 8), 0, .04, 0), at(new THREE.CylinderGeometry(.007, .007, .03, 8), 0, .16, 0)]), M.iron(.45), 'stove door', sdoor);
    const pipe = M.memo('crush pipe', () => new THREE.MeshStandardMaterial({ color: '#4c4742', metalness: .1, roughness: .62, envMapIntensity: .35 })), Y = 2.62; put('stovepipe', pipe, at(new THREE.CylinderGeometry(.064, .064, Y - .96 - .07, 20), sx0, (Y + .89) / 2, sz)); put('stovepipe', pipe, G.tube([[sx0, Y - .1, sz], [sx0, Y - .02, sz - .012], [sx0, Y + .03, sz - .07], [sx0, Y + .04, sz - .15]], .064, 20)); put('stovepipe', pipe, at(new THREE.CylinderGeometry(.064, .064, sz - .14 - ZP + .02, 20).rotateX(PI / 2), sx0, Y + .04, (sz - .14 + ZP - .02) / 2));
    for (const y of [1.45, 2.0]) put('stovepipe', pipe, at(new THREE.CylinderGeometry(.068, .068, .02, 20), sx0, y, sz)); for (const z of [2.9, 3.6]) { put('stovepipe', pipe, at(new THREE.CylinderGeometry(.068, .068, .02, 20).rotateX(PI / 2), sx0, Y + .04, z)); put('stovepipe', pipe, at(new THREE.CylinderGeometry(.0025, .0025, CEIL - Y - .1, 6), sx0, (CEIL + Y + .1) / 2, z)); }
    put('stovepipe', pipe, at(G.lathe([[.064, 0], [.12, 0], [.12, .01], [.064, .02]], 28).rotateX(PI / 2), sx0, Y + .04, ZP)); }
  // the flue in the freight room's corner and the chimney over the roof stand on one line
  { const x = STOVE[0], z = OFF.hw - .25, B = brick(); put('brick flue', B, at(box(.48, CEIL, .46), x, CEIL / 2, z + .02)); put('chimney', B, at(box(.5, 1.95, .5), x, RIDGE - .13, z)); put('chimney', B, at(box(.6, .1, .6), x, RIDGE + .8, z)); put('chimney', M.matte('#6b6156', .9), at(G.rbox(.66, .06, .66, .01, 1), x, RIDGE + .88, z)); put('chimney', M.matte('#15100d', .95), at(new THREE.CylinderGeometry(.09, .09, .1, 16), x, RIDGE + .92, z)); }
  // the train board: a slate in an oak frame
  { const F = IN.waitL, x = 5.25, y = 1.78; put('train board', OAK, at(bev(1.0, .72, .02, false, .005), x, y, .012), F); for (const s of [-1, 1]) { put('train board', OAK, at(bev(.05, .72, .03), x + s * .475, y, .03), F); put('train board', OAK, at(bev(.9, .05, .03, true), x, y + s * .335, .03), F); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, .62).applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, .0232)).applyMatrix4(F), signMat(['TRAINS', 'NORTH', 'SOUTH', 'ON TIME'], .9, .62, { bg: '#23282a', ink: '#dfe3dc', edge: null, size: .62, weight: 400 })); m.name = 'train board slate'; m.receiveShadow = true; root.add(m); }
  // the printed time table in its frame between the bench and the corner, a rail of coat hooks by the door
  { const F = IN.waitR, x = -6.55, y = 1.75; for (const s of [-1, 1]) { put('time table', OAK, at(bev(.045, .9, .028), x + s * .33, y, .015), F); put('time table', OAK, at(bev(.62, .045, .028, true), x, y + s * .43, .015), F); } put('time table', OAK, at(box(.64, .86, .01), x, y, .006), F);
    const c = document.createElement('canvas'); c.width = 512; c.height = 672; const g = c.getContext('2d'), R = M.rng(12); g.fillStyle = '#e9dfc2'; g.fillRect(0, 0, 512, 672); g.fillStyle = '#2b211a'; g.textAlign = 'center'; g.font = '700 54px Georgia, serif'; g.fillText('TIME TABLE', 256, 74); g.font = '400 30px Georgia, serif'; g.fillText('M. K. & T.  RY.', 256, 118); g.strokeStyle = '#2b211a'; g.lineWidth = 3; g.strokeRect(24, 142, 464, 500); for (const q of [200, 312, 400]) { g.beginPath(); g.moveTo(q, 142); g.lineTo(q, 642); g.stroke(); }
    g.lineWidth = 4; g.strokeStyle = '#5d5145'; for (let i = 0; i < 17; i++) for (const [a, b] of [[36, 150], [214, 82], [326, 60], [414, 60]]) { g.beginPath(); g.moveTo(a, 166 + i * 28); g.lineTo(a + b * (.6 + .4 * R()), 166 + i * 28); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(.61, .81).applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, .0125)).applyMatrix4(F), new THREE.MeshStandardMaterial({ map: t, roughness: .8, envMapIntensity: .6 })); m.name = 'time table print'; m.receiveShadow = true; root.add(m); }
  put('coat hooks', TR, at(bev(1.5, .1, .024, true), 7.0, 1.62, .012), IN.waitL); for (let i = 0; i < 5; i++) put('coat hooks', BR, G.tube([[6.42 + i * .29, 1.65, .02], [6.42 + i * .29, 1.64, .07], [6.42 + i * .29, 1.58, .085], [6.42 + i * .29, 1.56, .06]], .006, 7), IN.waitL);

  // ── the freight room: rough lining, joists, a slatted shelf, hooks; the sliding door on its rail outside ──
  for (let z = -4.95; z < 2; z += .78) put('ceiling joists', SL, at(bev(XI1 - XP, .17, .05, true), (XI1 + XP) / 2, CEIL - .085, z));
  { const z0 = -2.0, z1 = 1.0, x0 = XP + .01, d = .46; for (const y of [.42, 1.0, 1.58]) for (let i = 0; i < 4; i++) put('freight shelf', SL, at(bev(.098, .024, z1 - z0), x0 + .055 + i * .115, y, (z0 + z1) / 2)); for (let i = 0; i < 4; i++) { const z = z0 + .035 + i * (z1 - z0 - .07) / 3; for (const x of [x0 + .025, x0 + d - .02]) put('freight shelf', TR, at(bev(.045, 1.75, .06), x + (x > x0 + .1 ? .03 : 0), .875, z)); for (const y of [.42, 1.0, 1.58]) put('freight shelf', TR, at(bev(d, .06, .03, true), x0 + d / 2 + .01, y - .043, z + .046 * (i === 3 ? -1 : 1))); } }
  { const F = IN.frL; put('hook rail', TR, at(bev(2.6, .11, .028, true), 6.3, 1.72, .014), F); for (let i = 0; i < 7; i++) put('hook rail', IRON, G.tube([[5.2 + i * .37, 1.75, .025], [5.2 + i * .37, 1.74, .08], [5.2 + i * .37, 1.67, .1], [5.2 + i * .37, 1.645, .07], [5.2 + i * .37, 1.67, .05]], .007, 7), F); }
  put('wall guard', TR, at(bev(.05, .16, 2.4, true), XI1 - .025, .5, .55)); put('wall guard', TR, at(bev(.05, .16, 1.9), XI1 - .025, .5, -4.35));
  const fdoorG = moving('freight door', X1 + .065, 0, FDOOR[0] - .06, 0), FW = FDOOR[1] - FDOOR[0] + .12, FTR = FW - .03;
  { const F = BACK, [a, b, , h] = fdoor; for (const s of [-1, 1]) { put('freight casing', TR, at(bev(.1, h + .02, .055), s < 0 ? a - .05 : b + .05, h / 2, .0275), F); put('freight casing', TR, at(bev(.09, h, .018), s < 0 ? a - .045 : b + .045, h / 2, -WT - .009), F); } put('freight casing', TR, at(bev(b - a + .2, .11, .055, true), (a + b) / 2, h + .055, .0275), F); put('freight casing', TR, at(bev(b - a + .18, .1, .02, true), (a + b) / 2, h + .05, -WT - .01), F); put('freight casing', OAK, at(bev(b - a, .014, WT + .03, true, .004), (a + b) / 2, .003, -.06), F);
    // the leaf: boards, ledged and braced on both faces, iron pulls, two hangers with their rollers
    const L = [], n = 11, w = FW / n; for (let i = 0; i < n; i++) L.push(at(nth(bev(.024, 2.17, w + .001, false, .004), i), .022, 1.105, w * (i + .5))); solid(G.merge(L), DB, 'freight door', fdoorG);
    const T = [], th = .01; for (const x of [.005, .044]) { for (const y of [.12, 1.1, 2.1]) T.push(at(bev(th + (x < .02 ? 0 : .012), .14, FW - .02, true, .003), x, y, FW / 2)); for (const z of [.07, FW - .07]) T.push(at(bev(th + (x < .02 ? 0 : .012), 2.1, .12, false, .003), x, 1.1, z)); }
    for (const [y, s] of [[.61, 1], [1.6, -1]]) { const l = Math.hypot(FW - .26, .84), g = bev(.018, .11, l, true, .003); g.rotateX(s * Math.atan2(.84, FW - .26)); T.push(at(g, .043, y, FW / 2)); } solid(G.merge(T), TR, 'freight door ledges', fdoorG);
    const Q = []; for (const z of [.3, FW - .3]) { Q.push(at(G.rbox(.008, .42, .05, .003, 1), .06, 2.16, z), at(new THREE.CylinderGeometry(.045, .045, .018, 24).rotateZ(PI / 2), .031, 2.359, z), at(new THREE.CylinderGeometry(.052, .052, .005, 24).rotateZ(PI / 2), .0185, 2.359, z), at(new THREE.CylinderGeometry(.052, .052, .005, 24).rotateZ(PI / 2), .0435, 2.359, z), at(new THREE.CylinderGeometry(.01, .01, .055, 10).rotateZ(PI / 2), .04, 2.359, z)); for (const y of [1.98, 2.06, 2.12]) Q.push(at(new THREE.SphereGeometry(.01, 8, 6), .064, y, z)); }
    Q.push(G.tube([[.055, .98, FW - .16], [.1, 1.0, FW - .16], [.1, 1.18, FW - .16], [.055, 1.2, FW - .16]], .009, 8)); solid(G.merge(Q), IRON, 'freight door hangers', fdoorG);
    const r0 = FDOOR[0] - .12, r1 = FDOOR[0] + 2 * FW + .02; put('freight rail', IRON, at(box(.012, .05, r1 - r0), X1 + .096, 2.288, (r0 + r1) / 2)); put('freight rail', TR, at(bev(.04, .12, r1 - r0, true), X1 + .02 + .012, 2.3, (r0 + r1) / 2)); for (let i = 0; i < 6; i++) put('freight rail', IRON, at(new THREE.CylinderGeometry(.009, .009, .045, 8).rotateZ(PI / 2), X1 + .07, 2.285, r0 + .12 + i * (r1 - r0 - .24) / 5)); for (const z of [r0 + .02, r1 - .02]) put('freight rail', IRON, at(box(.03, .1, .025), X1 + .1, 2.31, z)); }

  // ── the baggage room: picketed off from the freight room, its own door, a rack in two tiers, the board with the brass checks ──
  { const [z0, z1, h] = BDOOR, x = OFF.x1 + .055, X = OFF.x1 + .025; for (let z = -ZI + .06; z < -ZP; z += .1) { const inn = z > z0 - .03 && z < z1 + .03; put('baggage pickets', SL, at(bev(.022, CEIL - (inn ? h + .06 : 0), .05, false, .004), x, (CEIL + (inn ? h + .06 : 0)) / 2, z)); }
    for (const [y, full] of [[.1, 0], [1.15, 0], [2.3, 1], [CEIL - .06, 1]]) for (const [a, b] of full ? [[-ZI, -ZP]] : [[-ZI, z0], [z1, -ZP]]) put('baggage pickets', TR, at(bev(.035, .09, b - a, true), X, y, (a + b) / 2)); for (const z of [z0 - .03, z1 + .03]) put('door frame', TR, at(bev(.08, h + .06, .06), OFF.x1 + .04, (h + .06) / 2, z)); put('door frame', TR, at(bev(.08, .06, z1 - z0 + .12, true), OFF.x1 + .04, h + .03, (z0 + z1) / 2));
    const F = Ry(-PI / 2, OFF.x1); stops(F, z0, z1, h, -.024, .025); }
  const bdoor = moving('baggage-room door', OFF.x1 + .081, 0, BDOOR[0], -PI / 2);
  { const w = BDOOR[1] - BDOOR[0] - .008, h = BDOOR[2]; const L = []; for (let i = 0; i < 6; i++) L.push(at(nth(bev(w / 6 + .001, h - .02, .024, false, .003), i), .004 + w / 6 * (i + .5), h / 2 + .008, .03)); solid(G.merge(L), DB, 'baggage-room door', bdoor); const T = [.2, 1.0, 1.8].map(y => at(bev(w - .04, .13, .018, true, .004), w / 2 + .004, y, .009)); for (const y of [.6, 1.4]) { const g = bev(Math.hypot(w - .1, .66), .1, .016, true, .003).rotateZ(Math.atan2(.66, w - .1)); T.push(at(g, w / 2, y, .009)); } solid(G.merge(T), TR, 'baggage-room door ledges', bdoor);
    const Q = [.2, 1.8].flatMap(y => [at(G.rbox(.34, .035, .005, .002, 1), .17, y, -.0025), at(G.rbox(.03, .06, .012, .003, 1), .03, y, -.006)]); Q.push(at(G.rbox(.11, .03, .006, .002, 1), w - .07, 1.08, -.003), G.tube([[w - .09, 1.18, 0], [w - .09, 1.19, -.03], [w - .09, 1.3, -.03], [w - .09, 1.31, 0]], .007, 7)); solid(G.merge(Q), IRON, 'baggage-room door irons', bdoor); }
  { const z1 = -ZP - .005, d = .5, x0 = XI0 + .02, x1 = OFF.x1 - .03; for (const y of [.5, 1.25]) for (let i = 0; i < 5; i++) put('baggage rack', SL, at(bev(x1 - x0, .024, .085, true), (x0 + x1) / 2, y, z1 - .05 - i * .1)); for (const x of [x0 + .11, (x0 + x1) / 2, x1 - .03]) { for (const z of [z1 - .03, z1 - d - .025]) put('baggage rack', TR, at(bev(.06, 1.4, .045), x, .7, z - (z < z1 - .1 ? .02 : -.0) )); for (const y of [.5, 1.25]) put('baggage rack', TR, at(bev(.03, .06, d, false), x + (x > x1 - .1 ? -.046 : .046), y - .043, z1 - d / 2)); } }
  { const F = Ry(0, 0, 0, -ZI), x = 3.25, y = 1.6; put('baggage checks', OAK, at(bev(.9, .5, .02, false, .006), x, y, .012), F); for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) { const px = x - .37 + c * .105, py = y + .17 - r * .15; put('baggage checks', IRON, at(new THREE.CylinderGeometry(.003, .003, .035, 6).rotateX(PI / 2), px, py, .037), F); if ((r * 5 + c * 3) % 7) put('baggage checks', BR, at(G.rbox(.042, .058, .004, .002, 1), px, py - .032, .034 + .003 * (c % 3)), F); } }

  // ── eaves, brackets, roof, chimney ──
  { const soff = M.wood({ col: '#9a7a52', boards: 14, painted: .7, paintCol: '#c9a256', worn: .3, tile: 1.4, seed: 13 }); for (const [x, s] of [[FX, -1], [X1, 1]]) { put('soffit', soff, at(box(OVER, .03, Z1 - Z0 + 1), x + s * OVER / 2, EAVE + .02, 0)); put('fascia', TR, at(box(.05, .22, Z1 - Z0 + 1), x + s * OVER, EAVE + .05, 0)); }
    for (const z of [-4.6, -2.68, -.96, .86, 2.36, 4.5]) { put('eave bracket', TR, at(bracket().scale(1.45, 1.25, 1), FX - .01, EAVE - .03, z)); put('eave bracket', TR, at(bracket().scale(1.45, .85, 1).rotateY(PI), X1 + .01, EAVE - .03, z)); } }
  { const rise = RIDGE - EAVE, run = (X1 - FX) / 2 + OVER, slope = Math.atan2(rise, run), len = Math.hypot(rise, run) + .15, xm = (FX + X1) / 2, SH = shingles();
    for (const s of [-1, 1]) { put('roof', SH, at(box(len, .08, Z1 - Z0 + 1.1).rotateZ(-s * slope), xm + s * (run / 2 - .02), EAVE + .1 + rise / 2, 0)); for (const e of [-1, 1]) put('bargeboard', TR, at(bev(len - .06, .2, .04, true).rotateZ(-s * slope), xm + s * (run / 2 - .03), EAVE + .04 + rise / 2, e * (Z1 + .52))); }
    put('ridge', TR, at(bev(.22, .1, Z1 - Z0 + 1.15), xm, RIDGE + .16, 0));
    const hw = run - OVER, hWall = .06 + rise * OVER / run, gable = new THREE.Shape(); gable.moveTo(-hw, 0); gable.lineTo(-hw, hWall); gable.lineTo(0, rise + .06); gable.lineTo(hw, hWall); gable.lineTo(hw, 0); gable.closePath();
    for (const z of [Z0, Z1 - WT]) put('gable', BO, at(new THREE.ExtrudeGeometry(gable, { depth: WT, bevelEnabled: false }), xm, EAVE, z)); for (const e of [-1, 1]) for (let x = FX + .225; x < X1; x += .45) { const y = hWall + (rise + .06 - hWall) * (1 - Math.abs(x - xm) / hw) - .12; if (y > .1) put('depot battens', TR, at(box(.055, y, .025), x, EAVE + y / 2, e * (Z1 + .0125))); } }
  // ── the depot's own painted boards: TICKETS over the window, the railroad's name on the frieze ──
  put('ticket sign board', TR, at(bev(.03, .28, 1.17), FX - .053, WIN.y1 + .36, 0));
  { const p = (n, w, h, m, x, y, z) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(-PI / 2), m); q.name = n; q.position.set(x, y, z); q.receiveShadow = true; root.add(q); };
    p('ticket sign', 1.15, .26, signMat(['TICKETS'], 1.15, .26), FX - .0695, WIN.y1 + .36, 0); p('railroad name', 1.62, .2, signMat(['M. K. & T.  RY.'], 1.62, .2, { bg: '#4b3322', edge: null, size: .92 }), FX - .0425, EAVE - .13, -1.82); }
  for (const { name, mat, shadow, list } of bag.values()) { const m = new THREE.Mesh(G.merge(list), mat); m.name = name; m.castShadow = shadow; m.receiveShadow = true; root.add(m); }
  // ── light inside the office: the sun patch on the counter bounces warm into it, a weak cool fill from the open sky ──
  const bounce = new THREE.PointLight('#ffcf94', 2.2, 4.2, 1.6); bounce.position.set(FX + WT + .5, 1.35, 0); root.add(bounce);
  const sky = new THREE.PointLight('#c9d4ff', .7, 3.5, 1.5); sky.position.set(OFF.x1 - .6, 2.6, 0); root.add(sky);

  // ── what moves ──
  const c01 = k => Math.max(0, Math.min(1, k)), D83 = 83, moves = {
    'ticket shutter': k => shutter.position.set(sx, WIN.y0 + .002 + k * LIFT, 0), 'waiting-room door': k => { door.rotation.y = -PI / 2 + D83 * RAD * k; }, 'office door': k => { odoor.rotation.y = PI - 85 * RAD * k; },
    'baggage-room door': k => { bdoor.rotation.y = -PI / 2 + 88 * RAD * k; }, 'freight door': k => { fdoorG.position.z = FDOOR[0] - .06 + FTR * k; }, 'stove door': k => { sdoor.rotation.y = -PI / 2 - 110 * RAD * k; }, 'telegraph key': k => { key.rotation.x = 3 * RAD * k; } };
  for (const s of sashes) moves[s.name] = k => { s.g.position.copy(s.home); s.g.position.y += s.travel * k; };
  const state = {}, set = ({ shutter: k, door: d, lamps, open } = {}) => { const q = { ...open }; if (k != null) q['ticket shutter'] = k; if (d != null) q['waiting-room door'] = d; for (const n in q) if (moves[n]) moves[n](state[n] = c01(q[n]));
    if (lamps != null) { state.lamps = c01(lamps); flameM.emissiveIntensity = 7 * state.lamps; for (const l of lampL) { l.intensity = l.userData.power * state.lamps; l.visible = state.lamps > 0; } } };
  const V = (F, x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(F).toArray().map(v => +v.toFixed(4)), rect = (F, a, b, y0, y1, z) => [V(F, a, y0, z), V(F, a, y1, z), V(F, b, y1, z), V(F, b, y0, z)], opens = [];
  const open = o => opens.push({ set: k => set({ open: { [o.name]: k } }), ...o, inside: (o.inside || []).filter(n => n !== o.part) }), B = 'Berg 1893', up = [0, 1, 0];
  const ROOM = { office: ['depot floor', 'office wall', 'office ceiling', 'room wainscot', 'ticket case', 'card tickets', 'operator table', 'telegraph base', 'telegraph sounder', 'counter', 'counter shelf', 'counter frame', 'ticket books', 'wall lamp', 'office door', 'ticket_window shutter', 'shutter guides', 'door casing'],
    waiting: ['depot floor', 'waiting-room wall', 'waiting-room ceiling', 'room wainscot', 'waiting bench', 'bench irons', 'stove', 'stove pan', 'stovepipe', 'train board', 'train board slate', 'time table', 'coat hooks', 'wall lamp', 'window casing', 'office door', 'waiting-room door', 'door casing'],
    baggage: ['plank floor', 'baggage-room wall', 'board ceiling', 'baggage pickets', 'baggage rack', 'baggage checks', 'wall lamp', 'window casing', 'baggage-room door', 'door frame'],
    freight: ['plank floor', 'freight-room wall', 'board ceiling', 'ceiling joists', 'freight shelf', 'hook rail', 'brick flue', 'wall lamp', 'wall guard', 'freight casing', 'freight door', 'baggage pickets', 'baggage-room door'] };
  open({ name: 'ticket shutter', part: 'ticket_window shutter', kind: 'slide', axis: up, motion: 'slide', limits: { m: [0, LIFT] }, source: B, outline: rect(FRONT, -WIN.hw, WIN.hw, WIN.y0, WIN.y1, -WT), eye: [-.4, 1.5, .1], inside: ROOM.office });
  open({ name: 'waiting-room door', part: 'waiting-room door', kind: 'hinge', axis: up, motion: 'swing', limits: { deg: [0, D83] }, source: B, outline: rect(FRONT, DOOR.z0, DOOR.z0 + DOOR.w, .02, DOOR.h - .01, -.07), eye: [-.6, 1.45, 3.05], inside: ROOM.waiting });
  open({ name: 'office door', part: 'office door', kind: 'hinge', axis: up, motion: 'swing', limits: { deg: [0, 85] }, source: B, outline: rect(Ry(0, 0, 0, ZP), ODOOR[0], ODOOR[1], .02, ODOOR[2] - .01, -.03), eye: [3.75, 1.4, 4.5], inside: ROOM.office });
  open({ name: 'baggage-room door', part: 'baggage-room door', kind: 'hinge', axis: up, motion: 'swing', limits: { deg: [0, 88] }, source: 'A', outline: rect(Ry(PI / 2, OFF.x1), -BDOOR[1], -BDOOR[0], .02, BDOOR[2] - .01, .05), eye: [6.2, 1.5, -5.15], inside: ROOM.baggage });
  open({ name: 'freight door', part: 'freight door', kind: 'slide', axis: [0, 0, 1], motion: 'slide', limits: { m: [0, +FTR.toFixed(3)] }, source: B, outline: [[X1 + .055, .02, FDOOR[0]], [X1 + .055, .02, FDOOR[1]], [X1 + .055, FDOOR[2], FDOOR[1]], [X1 + .055, FDOOR[2], FDOOR[0]]], eye: [11, 1.4, -2.2], inside: ROOM.freight });
  for (const s of sashes) { const w = s.name.startsWith('baggage') ? ROOM.baggage.concat(ROOM.freight) : ROOM.waiting, [a, b, y0, y1] = s.hole; open({ name: s.name, part: s.name, kind: 'slide', axis: up, motion: 'slide', limits: { m: [0, s.travel] }, source: 'NPS Kansas', outline: rect(s.F, a, b, y0, y1, -.09), eye: V(s.F, (a + b) / 2, 1.8, .95), inside: w }); }
  { const x = STOVE[0] - .31, z = STOVE[1]; open({ name: 'stove door', part: 'stove door', kind: 'hinge', axis: up, motion: 'swing', limits: { deg: [0, 110] }, source: 'A', outline: [[x, .46, z - .095], [x, .46, z + .095], [x, .64, z + .095], [x, .64, z - .095]], eye: [x - .7, .72, z + .05], inside: ['stove coals', 'stove grate', 'stove lining', 'stove'] }); }
  open({ name: 'telegraph key', part: 'telegraph key', kind: 'turn', at: 'middle', min: 2, axis: [1, 0, 0], motion: 'push', limits: { deg: [0, 3] }, source: 'A', eye: [3.4, 1.2, -1.4], seal: ['telegraph base'] });
  const sections = [
    { name: 'ticket office', box: [[XI0, 0, -OFF.hw], [OFF.x1, CEIL, OFF.hw]], eyes: [[3.4, 1.55, .2], [3.3, 1.5, -.9]], parts: ROOM.office }, { name: 'waiting room', box: [[XI0, 0, ZP], [XI1, CEIL, ZI]], eyes: [[4.6, 1.55, 3.6], [6.9, 1.6, 3.3]], parts: ROOM.waiting },
    { name: 'baggage room', box: [[XI0, 0, -ZI], [OFF.x1, CEIL, -ZP]], eyes: [[3.3, 1.55, -4.0]], parts: ROOM.baggage }, { name: 'freight room', box: [[XP, 0, -ZI], [XI1, CEIL, OFF.hw]], eyes: [[6.4, 1.55, -1.6], [6.2, 1.6, -4.2]], parts: ROOM.freight }];
  const fixed = { 'ticket grille': 'a wicket fixed in the opening; hands pass under its arch', 'window casing': 'built into the wall', 'window frame': 'built into the wall', 'window upper sash': 'nailed up; only the lower sash is raised', 'window glass': 'puttied into the fixed sash', 'transom frame': 'a fixed transom (Berg 1893)', 'transom glass': 'puttied in',
    'door casing': 'built into the wall', 'door frame': 'built into the wall', 'door sill': 'nailed to the floor', 'door hinges': 'the pins the doors turn on', 'shutter guides': 'the grooves the shutter runs in' };
  const drawn = { 'ticket sign': 'painted letters on its board', 'railroad name': 'painted on the frieze board', 'train board slate': 'chalk on a slate', 'time table print': 'a printed sheet in its frame', 'counter wear': 'the worn patch of the oak' }, v = (...a) => new THREE.Vector3(...a);
  const anchors = { calendar: v(OFF.x1 - .001, 1.5, -.55), hands: v(HANDS[0], COUNTER.top, HANDS[1]), clerk: v(3.0, 0, .05), queue: v(1.45, 0, .8), bench: [2.97, 3.67, 4.37, 5.07].map(x => v(x, .45, 5.08)), wagon: v(X1 + 2.6, 0, -2.2), middle: v(4.6, 0, 3.6),
    pulls: { 'waiting-room door': v(FX + .02, .98, DOOR.z0 + DOOR.w - .08), 'office door': v(ODOOR[0] + .08, .98, ZP + .03), 'freight door': v(X1 + .16, 1.09, FDOOR[1] - .1) } };
  set({ shutter: 1, door: 0, lamps: 1, open: Object.fromEntries(Object.keys(moves).filter(n => n !== 'ticket shutter').map(n => [n, 0])) });
  return { group: root, set, state, opens, sections, fixed, drawn, grips: [], anchors, dims: { ...DIM, W: Z1 - Z0, D: X1 - FX, inner: { office: [OFF.x1 - XI0, CEIL, 2 * OFF.hw], waiting: [XI1 - XI0, CEIL, ZI - ZP], baggage: [OFF.x1 - XI0, CEIL, ZI - ZP], freight: [XI1 - XP, CEIL, ZI + OFF.hw] } }, walk: WALK, shutter, door, bounce, lights: { bounce, sky, lamps: lampL } };
}

// the camera's way for the full-model test: over the platform to the ticket window, in by the waiting-room door, through the waiting room into the office; a cut; in by the freight door, on to the baggage room
export const WALK = { for: .9, legs: [
  { name: 'platform, waiting room, office', keys: [[0, -2.6, 1.5, .9, 2, 1.5, .1, 50], [1.6, -.6, 1.5, 1.3, 2.4, 1.45, .5, 50], [3.0, .5, 1.5, 2.9, 3.2, 1.45, 3.1, 56], [4.4, 2.1, 1.5, 3.07, 5.2, 1.35, 4.0, 60], [5.8, 3.7, 1.5, 3.4, 5.4, 1.3, 5.2, 60], [7.4, 4.9, 1.3, 3.55, 6.2, .75, 4.35, 52], [9.0, 5.1, 1.5, 3.75, 7.9, 1.6, 3.85, 56],
    [10.6, 4.6, 1.5, 3.9, 3.9, 1.35, 2.2, 58], [12.2, 3.86, 1.5, 2.9, 3.6, 1.35, .6, 60], [13.6, 3.75, 1.5, 1.2, 3.0, 1.2, -.9, 60], [15.2, 3.45, 1.32, -.9, 3.45, .82, -1.93, 46], [16.6, 3.6, 1.55, -.6, 2.4, 1.3, .5, 60]] },
  { name: 'freight door, freight room, baggage room', keys: [[16.7, 12.0, 1.6, -3.4, 8.2, 1.4, -2.0, 50], [18.4, 9.4, 1.5, -2.3, 6.0, 1.4, -1.6, 56], [19.8, 7.2, 1.5, -2.1, 4.8, 1.3, .2, 60], [21.2, 6.6, 1.5, -2.9, 4.5, 1.3, -4.4, 60], [22.6, 5.6, 1.5, -4.4, 2.6, 1.35, -3.7, 60], [24.2, 4.1, 1.5, -4.5, 2.15, 1.45, -3.35, 60], [25.6, 3.4, 1.5, -4.65, 2.6, 1.3, -2.6, 60], [27.0, 3.0, 1.5, -4.5, 3.9, 1.0, -2.5, 62], [28.4, 2.85, 1.5, -4.35, 4.4, 1.3, -3.7, 62]] }],
  at: { 'ticket shutter': .3, 'waiting-room door': 2.4, 'end window sash': 5.0, 'stove door': 7.0, 'back window sash': 8.6, 'office door': 10.6, 'telegraph key': 14.9, 'freight door': 17.0, 'baggage-room door': 21.2, 'baggage-room window sash': 23.9 } };

// the town's dirt round the depot (noise on a plane; flat where people stand), no part of the model
export function dirt() {
  const Lx = 220, Lz = 220, geo = new THREE.PlaneGeometry(Lx, Lz, 220, 220).rotateX(-PI / 2), p = geo.attributes.position, x0 = FX - 3.2 - 50;      // x from 160 m before the platform to 60 m behind the depot
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + x0, z = p.getZ(i), far = M.sst(0, 8, Math.max(FX - 3.4 - x, Math.abs(z) - 9, x - X1 - 3)), rut = [-9, -10.6].reduce((a, r) => a + Math.exp(-(((x - r) / .25) ** 2)), 0);
    p.setY(i, -.035 + far * (.12 * (M.fbm(x * .35, z * .35, 3) - .5) - .04 * rut) + .008 * (M.vnoise(x * 5, z * 5) - .5)); }
  geo.computeVertexNormals(); G.boxUV(geo); const m = new THREE.Mesh(geo, dirtMat()); m.name = 'dirt'; m.position.x = x0; m.receiveShadow = true; return m;
}

// ── the place: lib/look.js place() contract with the depot in it and the town's golden light (state town_gold of sets/town_kit.js) ──
export async function place(ctx, light, PL = FRAME) {
  ctx.setRange(.1, light.far || 4000);
  const TK = await import('./town_kit.js'), st = light.state, S = ctx.L.STATES[st]; if (!S) throw new Error(`crush_depot: no light state ${st}`);
  const c = Math.cos(PL.yaw), s = Math.sin(PL.yaw), o = new THREE.Vector3(PL.mark[0], 0, PL.mark[1]);
  const D = build(ctx); D.set({ lamps: 0 }); D.group.add(dirt()); D.group.position.copy(o); D.group.rotation.y = -PL.yaw; ctx.scene.add(D.group);
  const sky = await TK.townSky(ctx, [st]);                                  // the state's own sky preset, baked sky light and hemisphere fill
  { const U = sky.U; if (S.skyPreset && U?.zen && U?.hor) { U.zen.value.set(S.sky[0]); U.hor.value.set(S.sky[1]); U.gnd.value.set(S.sky[2]); U.sunCol.value.setRGB(...(S.skySun || [.3, .16, .2])); } }      // as lib/look.js town_square: the state's own colours as written (the pack turns them linear twice)
  if (light.fill) ctx.scene.add(new THREE.HemisphereLight(...light.fill));
  ctx.scene.add(new THREE.HemisphereLight('#fff1dc', '#d9a878', .55));      // the front and the eave's shadow read on a phone (the sun rakes the front at a low angle)
  const at0 = (x, y, z) => new THREE.Vector3(o.x + x * c - z * s, o.y + y, o.z + x * s + z * c), mid = at0(1.4, 0, .3);
  ctx.setShadow({ cx: mid.x, cz: mid.z, half: 14, dist: 90 }); ctx.scene.updateMatrixWorld(true);
  return { at: (x, y, z) => at0(x, y, z), dir: (x, y, z) => new THREE.Vector3(x * c - z * s, y, x * s + z * c), yaw: PL.yaw, level: 0, maxH: 99, maxD: 14,
    update: t => { sky.update && sky.update(t); }, id: 'crush_depot', D: DIM, depot: D, group: D.group };
}

// ?m=sets/crush_depot: the sheet: the front, the back, the ticket window from the queue, the office from behind the clerk, the waiting room, the freight room, the baggage room, the whole from above
export const VIEWS = [
  { pos: [-8.2, 1.9, -6.4], look: [3.2, 3.3, .1], fov: 60 }, { pos: [17.5, 3.2, -9.5], look: [6, 2.6, -.2], fov: 56, set: { open: { 'freight door': 1 } } }, { pos: [-1.6, 1.5, .75], look: [2.6, 1.5, .02], fov: 46 }, { pos: [4.05, 1.72, -1.35], look: [2.2, 1.15, .55], fov: 66 },
  { pos: [2.5, 1.65, 2.6], look: [6.0, 1.2, 4.7], fov: 68, set: { open: { 'end window sash': .6 } } }, { pos: [7.4, 1.65, 1.2], look: [4.6, 1.15, -4.2], fov: 64, set: { open: { 'freight door': 1, 'baggage-room door': 1 } } }, { pos: [4.05, 1.6, -5.0], look: [2.6, 1.2, -2.6], fov: 66, set: { open: { 'baggage-room window sash': 1 } } }, { pos: [-10, 11, 11], look: [4.4, 2.2, 0], fov: 50, set: { door: 1 } }];
// &view=place: the depot through place() under the look plan's light, seen by the film's first camera (7.4 m out, waist height); the ray checks read the same model
export async function demo(ctx) {
  if (ctx.Q?.get?.('view') === 'place') { const W = await place(ctx, { state: 'town_gold', far: 4000 }); W.depot.set({ shutter: 1, door: 0 });
    const cams = [[-3.47, .95, .46, 2.42, 1.1, .05, 50], [1.0, 1.35, .3, 2.5, 1.05, .05, 44], [4.0, 1.7, -.5, 1.8, 1.1, .5, 60]]; return { dur: cams.length, model: W.group, api: W.depot, update(t) { const c = cams[Math.max(0, Math.min(cams.length - 1, Math.floor(t + 1e-6)))]; W.update(t); ctx.setCam(W.at(c[0], c[1], c[2]).toArray(), W.at(c[3], c[4], c[5]).toArray(), c[6]); ctx.setFocus(W.at(c[3], c[4], c[5]), { max: 0 }); } }; }
  await import('../world/states_town.js'); const D = build(ctx), SK = await import('../world/sky_simple.js'), L = ctx.L; const g = dirt(); ctx.scene.add(g); ctx.setRange(.05, 4000);
  // the model stays square to the axes (the tools measure it); the light state's sun is turned instead, as FRAME turns the depot in the film
  const st = 'depot_gold'; L.STATES[st] = { ...L.STATES.town_gold, sun: L.STATES.town_gold.sun.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), FRAME.yaw) };
  const sky = await SK.build(ctx, { state: 'gold' }); ctx.setState(st, false, true); sky.set('gold'); ctx.scene.environment = null; sky.bake(st, L.STATES[st].env); ctx.scene.add(D.group, new THREE.HemisphereLight('#fff1dc', '#d9a878', .75));
  const shut = { shutter: 1, door: 0, lamps: 1, open: Object.fromEntries(D.opens.filter(o => o.name !== 'ticket shutter' && o.name !== 'waiting-room door').map(o => [o.name, 0])) }; let cur = -1;
  return { dur: VIEWS.length, views: VIEWS, model: D.group, api: D, update(t) { const i = Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6))), v = VIEWS[i], q = new THREE.Vector3(...v.look); if (i !== cur) { cur = i; D.set(shut); if (v.set) D.set(v.set); ctx.setShadow({ cx: 4, cz: 0, half: 14, dist: 90 }); }
    ctx.setCam(v.pos, v.look, v.fov); ctx.setFocus(q, { max: 0 }); } };
}
