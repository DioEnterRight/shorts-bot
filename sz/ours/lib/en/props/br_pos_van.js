// props/br_pos_van.js (Cons & Coins, on the Segment Zero engine): the British Railways / LMS-design POST OFFICE SORTING VAN, diagram 2167 (lot 1559, Wolverton 1949/50), the type of
// M30272M in the train robbed on 8 August 1963. WHOLE, to sz/ours/MODEL_STANDARD.md section 0: registered end, sorting saloon, exchange bay and lavatory; side doors, gangway doors, net,
// traductor arms, seats, flaps, cupboards, oven and lavatory all work. It is NOT the High Value Packages coach (M30204M, another diagram).
// Facts, sources, measurements and everything assumed: sz/ours/models/proof/br_pos_van/rounds.md. Letters used in opens.source: P photos of 30271 (1976) and 30272 (2017), R Railway Wonders
// of the World 1935 (the LMS vans of 1929-35, carried over), D the drawing titles of the National Railway Museum's Wolverton list, A assumed. No cipher, badge or 'Royal Mail': plain words.
// Files: this one (shell, doors, API, demo), br_pos_van_gear.js (running gear, exchange apparatus), br_pos_van_inside.js (the four rooms), br_pos_van_walk.js (the camera's way through).
// Units: metres. Frame as props/mail_van.js: +X forward, +Y up, y = 0 = top of the rail, centre at x = 0, track centre z = 0. The net side is +Z ('R'); the plain (registered) end is at -X.
//   const V = await build(ctx, { sacks = 12, text, number = 'M30272M', lit = 1, parent }) → { group, dims, anchors, sacks, set, doorOpen, doors, opens, sections, fixed, drawn, grips, walk }
//   V.set({ door = 0..1 (both main doors) or { R, L, A } (R = main +Z, L = the one opposite, A = the registered end's, +Z), lit = 0..1 (roof lamps), wheel = radians,
//           exchange = 0..1 (the lever with the net and the net's door), arms = 0..1 (all four traductor arms), bogie = [radians, radians], open = { '<name in opens>': 0..1 } })
//   Only the passed fields change; a pure function of its arguments. The doors slide INSIDE the body towards -X.
//   As in mail_van.js: anchors doorSill, doorSillB, handOut, floor, stack (LOCAL), sacks = [Mesh 'mail sack N' …] standing on the floor, doorOpen('R' | 'L' | 'A').
//   Couplings: 'exchange lever' works the net and its door with it (R: one lever); 'exchange net' and 'net door' can also be posed alone.
// demo(ctx): ?m=props/br_pos_van: 0-3 four angles, 4-6 light strip, then the views listed at the end of this file.
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as Lt from '../kit/letter.js';
import { runningGear, exchangeGear } from './br_pos_van_gear.js';
import { rooms } from './br_pos_van_inside.js';
import { WALK } from './br_pos_van_walk.js';
const { THREE, G } = M, PI = Math.PI, RAD = PI / 180;

// ── the van in numbers (rounds.md says which are measured and which are assumed) ──
export const DIM = { HL: 9.144, HW: 1.321, FL: 1.27, EAVE: 3.17, ROOF: 3.77, LOB: 19.406, SK: .035, ZL: 1.251, ZI: 1.231, XI: 9.0, SOLE: 1.12, BOG: 6.63, AX: 1.3715, RW: .5525, BUF: 1.054,
  DH: 3.05, doorR: { x: 4.436, w: 1.14 }, doorA: { x: -4.549, w: 1.09 }, TOP: [2.86, 3.06], topR: [-8.564, -7.584, -6.604, -5.624, ...Array.from({ length: 8 }, (_, i) => -3.499 + .98 * i)], TW: .82,
  POST: { x: -6.709, w: .5, y0: 1.72, y1: 2.36, slot: [.34, .05], sy: 2.2, z: .95 }, NET: { x0: 5.416, x1: 8.056, y0: 1.5, y1: 2.78, z: 1.151, door: [6.776, 7.926, 1.56, 2.62] },
  GW: { z: .38, w: .66, h: 1.9 }, LAV: { x: 7.75, z: -.12, door: [8.24, 8.84], h: 1.86 } };
const { HL, HW, FL, EAVE, ROOF, SK, ZL, ZI, XI, SOLE, DH, TOP, TW, POST, NET, GW } = DIM;

// ── shapes ──
const arch = (z, hw, base, rise) => base + rise * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(z) / hw), 2.3)), 1 / 2.3);
const roofY = z => arch(z, HW + .012, EAVE, ROOF - EAVE), ceilY = z => arch(z, ZL, EAVE - .05, ROOF - EAVE - .025);
const arc = (f, hw, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const z = -hw * Math.cos(i / n * PI); return [z, f(z)]; });
const span = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const soft = (x0, x1, y0, y1, z0, z1, r = .008) => G.rbox(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), r, 1).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);   // a box with its edges broken
const cyl = (r, h, x, y, z, ax = 'y', s = 12, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, h, s); if (ax === 'x') g.rotateZ(-PI / 2); if (ax === 'z') g.rotateX(PI / 2); return g.translate(x, y, z); };
const shape = (pts, holes = []) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path((h[0].length ? h : [[h[0], h[2]], [h[1], h[2]], [h[1], h[3]], [h[0], h[3]]]).map(p => new THREE.Vector2(...p)))); return s; };
const plate = (pts, holes, z0, z1, bev = 0) => new THREE.ExtrudeGeometry(shape(pts, holes), { depth: z1 - z0 - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, z0 + bev);   // in the (x, y) plane, holes [x0, x1, y0, y1] or point lists
const cross = (pts, holes, x0, x1) => plate(pts.map(([z, y]) => [-z, y]), holes.map(h => h[0].length ? h.map(([z, y]) => [-z, y]) : [-h[1], -h[0], h[2], h[3]]), 0, x1 - x0).rotateY(PI / 2).translate(x0, 0, 0);   // a section in (z, y) drawn out along x
const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const ring = (x0, x1, y0, y1, w, z0, z1) => [span(x0 - w, x0, y0 - w, y1 + w, z0, z1), span(x1, x1 + w, y0 - w, y1 + w, z0, z1), span(x0, x1, y1, y1 + w, z0, z1), span(x0, x1, y0 - w, y0, z0, z1)];
const tube = (pts, r = .02, seg = 8, per = 5, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), closed, 'catmullrom', .5), (pts.length - (closed ? 0 : 1)) * per, r, seg, closed);
const beam = (a, b, h, w) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), x = B.clone().sub(A), n = x.length(); x.normalize(); const up = Math.abs(x.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), z = x.clone().cross(up).normalize(), y = z.clone().cross(x); return new THREE.BoxGeometry(n, h, w).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(.5))); };
const S = { arch, roofY, ceilY, arc, span, soft, cyl, shape, plate, cross, rect, ring, tube, beam };

const canvasM = () => M.memo('pos van canvas', () => { const b = M.rgb('#c3b48c'), t = M.bake(256, (u, v) => { const w = Math.sin(u * PI * 2 * 40) * Math.sin(v * PI * 2 * 40) * .5 + .5, n = M.pn(u, v, 5, 2), s = M.pn(u, v, 3, 8); return [...M.mul(b, .74 + w * .16 + n * .24 - M.sst(.55, .8, s) * .16), w * .5 + n * .4, .95]; }, { strength: 2.2, rep: [2, 2] }); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .95, envMapIntensity: .5, side: THREE.DoubleSide }); });
const linoM = () => M.memo('pos van lino', () => { const t = M.bake(256, (u, v) => { const n = M.pn(u, v, 6, 3), g = M.pn(u, v, 40, 9), k = M.pn(u, v, 2, 5); return [...M.mul(M.rgb('#6d4a34'), .72 + n * .3 + g * .14 - M.sst(.5, .8, k) * .16), g, .42 + n * .3]; }, { strength: .7, rough: true }); for (const q of [t.map, t.normalMap, t.roughnessMap]) q.repeat.set(1 / 1.1, 1 / 1.1); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap }); });

export async function build(ctx, o = {}) {
  await Lt.ready();
  const group = new THREE.Group(); group.name = 'post office sorting van'; (o.parent || ctx.scene).add(group);
  const wood = M.wood({ col: '#a8713c', boards: 3, tile: .9, worn: .06, seed: 3 }), dark = M.wood({ col: '#6b3f24', boards: 3, tile: .9, worn: .1, seed: 6 }), lino = linoM(), canvas = canvasM();
  const m = { body: M.paint('#7d1f29', { rough: .3, coat: .85 }), trim: M.paint('#5e161f', { rough: .36, coat: .6 }), roof: M.paint('#6b6e70', { rough: .62, coat: .15 }), roofD: M.paint('#525557', { rough: .6, coat: .15 }), black: M.paint('#1a1b1e', { rough: .5, coat: .25 }), frame: M.paint('#26282c', { rough: .58, coat: .12 }), iron: M.iron(.55), steel: M.steel(.34), brass: M.brass(.28), copper: M.copper(.34),
    cream: M.paint('#eadfc0', { rough: .5, coat: .25, deep: .9 }), white: M.paint('#f4f0e2', { rough: .6, coat: .1, deep: .95 }), enamel: M.paint('#f2efe4', { rough: .2, coat: .9, deep: .95 }), grey: M.paint('#7c8584', { rough: .45, coat: .4, deep: .85 }), red: M.paint('#b3261e', { rough: .32, coat: .8, deep: .85 }), wood, dark, lino, canvas, leather: M.matte('#6a3a22', .5), pad: M.matte('#3f4d3a', .6), rope: M.rope(), twine: M.matte('#c7ab74', .95), rubber: M.matte('#17181a', .8), knob: M.matte('#16171a', .35), paper: M.matte('#efe8d3', .9), kraft: M.matte('#b48a55', .9), blue: M.matte('#5b7f9e', .85), buff: M.matte('#d8b877', .9),
    pane: M.memo('pos van pane', () => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: '#4d6068', roughness: .07, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.4, opacity: .42, transparent: true }))), frost: M.memo('pos van frost', () => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: '#d5dfdc', roughness: .5, envMapIntensity: 1, opacity: .66, transparent: true }))),
    lamp: new THREE.MeshStandardMaterial({ color: '#fff6df', emissive: new THREE.Color('#ffe2a6'), emissiveIntensity: 1.2, roughness: .35 }) };
  const planks = new Set([wood, dark, lino]);

  // what stands still is collected per name and material and merged at the end; what moves is a group at its hinge or axis (corner_grocery.js does the same)
  const bag = new Map(), opens = [], movers = {}, sections = [], fixed = {}, drawn = {}, grips = [], lamps = [], state = {};
  const put = (n, mat, ...geos) => { const k = n + '|' + mat.uuid; if (!bag.has(k)) bag.set(k, { n, mat, g: [] }); for (const q of geos.flat()) { if (planks.has(mat)) G.boxUV(q); bag.get(k).g.push(q); } };
  const flush = (par = group) => { for (const { n, mat, g } of bag.values()) { const q = new THREE.Mesh(G.merge(g.map(x => { const y = x.index ? x.toNonIndexed() : x; for (const a of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(a)) y.deleteAttribute(a); return y; })), mat); q.name = n; q.castShadow = !mat.transparent; q.receiveShadow = true; if (mat.transparent) q.renderOrder = 2; par.add(q); } bag.clear(); };
  const mover = (n, at, parts, f, par = group) => { const g = new THREE.Group(); g.name = n; g.position.set(...at); const keep = new Map(bag); bag.clear(); for (const [mat, ...geos] of parts) put('', mat, ...geos); flush(g); for (const [k, v] of keep) bag.set(k, v); par.add(g); if (f) movers[n] = k => f(g, k); return g; };
  const open = q => { opens.push({ part: q.name, source: 'A', set: k => set({ open: { [q.name]: k } }), ...q }); };
  const mesh = (n, geo, mat, par = group) => { const q = new THREE.Mesh(geo, mat); q.name = n; q.castShadow = !mat.transparent; q.receiveShadow = true; par.add(q); return q; };
  const print = (n, w, h, x, y, z, ry, draw, bg = null, res = 1024) => { const cv = Lt.canvas(res, Math.max(16, Math.round(res * h / w))), c = cv.getContext('2d'); draw(c, cv.width, cv.height); const t = new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: .55, transparent: !bg }), q = mesh(n, new THREE.PlaneGeometry(w, h), t); q.position.set(x, y, z); q.rotation.y = ry; q.castShadow = false; if (!bg) q.renderOrder = 1; drawn[n] = bg || 'painted lettering'; return q; };
  const words = (c, t, x, y, size, fill, w, weight = 700) => { c.font = `${weight} ${size}px 'Gill Sans', 'Gill Sans MT', Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = fill; c.fillText(t, x, y, w); };
  const K = { ctx, group, m, S, D: DIM, put, flush, mover, open, mesh, print, words, opens, movers, sections, fixed, drawn, grips, lamps, state, o, RAD };

  // ── the shell: outer skin, lining, frames round every hole, floor, roof, ceiling ──
  const DR = DIM.doorR, DA = DIM.doorA, hole = (d, y0 = FL, y1 = DH) => [d.x - d.w / 2, d.x + d.w / 2, y0, y1], tl = x => [x - TW / 2, x + TW / 2, ...TOP];
  const lights = { 1: DIM.topR, '-1': [...DIM.topR, 8.4] };
  for (const s of [1, -1]) { const side = s > 0 ? 'R' : 'L', out = (a, b) => s > 0 ? [a, b] : [-b, -a], doors = s > 0 ? [DR, DA] : [DR];
    const slot = [POST.x - POST.slot[0] / 2, POST.x + POST.slot[0] / 2, POST.sy - POST.slot[1] / 2, POST.sy + POST.slot[1] / 2], P = [POST.x - POST.w / 2, POST.x + POST.w / 2, POST.y0, POST.y1], N = [NET.x0, NET.x1, NET.y0, NET.y1], N2 = [NET.x0 - .02, NET.x1 + .02, NET.y0 - .02, NET.y1 + .02];
    const holes = [...doors.map(d => hole(d)), ...lights[s].map(tl)];
    put(`van side ${side}`, m.body, plate(rect(-HL, HL, SOLE, EAVE), [...holes, ...(s > 0 ? [slot, N] : [])], ...out(HW - SK, HW)));
    put(`lining ${side}`, m.cream, plate(rect(-XI, XI, FL, EAVE - .05), [...holes.map(h => h[2] === FL ? [h[0], h[1], FL + .001, h[3]] : h), ...(s > 0 ? [P, N2] : [])], ...out(ZI, ZL)));
    for (const x of lights[s]) { const lav = x > 8, q = tl(x); put('toplight frames', m.trim, ring(...q, .022, ...out(HW - .02, HW + .006))); put('toplight frames', m.dark, ring(q[0] + .006, q[1] - .006, q[2] + .006, q[3] - .006, .03, ...out(ZI - .003, HW - .02))); put(lav ? 'lavatory toplight' : `toplights ${side}`, lav ? m.frost : m.pane, span(q[0], q[1], q[2], q[3], ...out(1.272, 1.278))); }
    fixed[`toplights ${side}`] = 'lights set in the side under the cantrail; no source shows them opening';
    // door frames: posts and head through both skins, a sill plate, a rain strip over the door
    for (const d of doors) { const [x0, x1] = hole(d); put('door frames', m.trim, span(x0 - .04, x0, FL - .02, DH + .04, ...out(HW - .02, HW + .008)), span(x1, x1 + .04, FL - .02, DH + .04, ...out(HW - .02, HW + .008)), span(x0, x1, DH, DH + .04, ...out(HW - .02, HW + .008)));
      put('door frames', m.dark, span(x0 - .02, x0 + .002, FL, DH, ...out(ZI - .004, HW - .02)), span(x1 - .002, x1 + .02, FL, DH, ...out(ZI - .004, HW - .02)), span(x0, x1, DH - .002, DH + .02, ...out(ZI - .004, HW - .02))); put('door sills', m.steel, span(x0 - .02, x1 + .02, FL, FL + .005, ...out(1.165, HW + .03))); put('door sills', m.black, span(x0 - .02, x1 + .02, FL - .05, FL, ...out(HW, HW + .028)));
      put('rain strips', m.trim, soft(x0 - .09, x1 + .09, DH + .055, DH + .075, ...out(HW, HW + .03), .006)); fixed['door frames'] = 'the frames the side doors run behind'; fixed['door sills'] = 'the plates under the side doors'; }
    // the outside: the gutter under the roof, the sole plate, joints of the panels, rivets along the foot
    put('gutters', m.trim, soft(-HL - .01, HL + .01, EAVE - .035, EAVE + .004, ...out(HW - .01, HW + .024), .006)); put('sole plates', m.trim, span(-HL, HL, SOLE, SOLE + .055, ...out(HW, HW + .007)));
    const JX = [-7.35, -5.3, -3.78, -2.03, -.07, 1.9, 5.34, 8.25]; put('panel joints', m.trim, ...JX.map(x => span(x - .016, x + .016, SOLE + .055, EAVE - .035, ...out(HW, HW + .0035)).toNonIndexed()).filter((g, i) => !(s > 0 && JX[i] === 5.34)));
    fixed['panel joints'] = 'the cover strips of the side sheets';
    const rv = []; for (let x = -HL + .1; x < HL; x += .15) rv.push(cyl(.0085, .006, x, SOLE + .028, s * (HW + .009), 'z', 5, .006)); put('rivets', m.trim, ...rv); }
  // ends: a sheet and a lining with the gangway's doorway in both, the pocket of the sliding door between them
  const GH = [GW.z - GW.w / 2, GW.z + GW.w / 2, FL, FL + GW.h];
  for (const e of [1, -1]) { const n = e > 0 ? 2 : 1, ex = (a, b) => e > 0 ? [a, b] : [-b, -a];
    put(`van end ${n}`, m.black, cross([[-HW + SK, SOLE], [HW - SK, SOLE], ...arc(z => roofY(z) - .035, HW - SK).reverse()], [GH], ...ex(HL - SK, HL - .001)));
    put(`end lining ${n}`, m.cream, cross([[-ZI, FL], [ZI, FL], ...arc(ceilY, ZI).reverse()], [[GH[0], GH[1], FL + .001, GH[3]]], ...ex(XI, XI + .02)));
    put('gangway frames', m.dark, span(...ex(XI - .012, HL - SK), FL, GH[3] + .04, GH[1] + .032, GH[1] + .06), span(...ex(XI - .012, XI + .02), FL, GH[3] + .04, GH[1], GH[1] + .032), span(...ex(XI - .012, XI + .02), FL, GH[3] + .04, GH[0] - .035, GH[0]), span(...ex(XI - .012, XI + .02), GH[3], GH[3] + .04, GH[0], GH[1])); put('gangway frames', m.black, span(...ex(HL - .001, HL + .02), FL, GH[3] + .05, GH[0] - .05, GH[0]), span(...ex(HL - .001, HL + .02), FL, GH[3] + .05, GH[1], GH[1] + .05), span(...ex(HL - .001, HL + .02), GH[3], GH[3] + .05, GH[0], GH[1]));
    put('gangway sills', m.steel, span(...ex(XI - .02, HL + .02), FL, FL + .005, GH[0], GH[1])); fixed['gangway frames'] = 'the frames the gangway doors run behind'; }
  put('floor', m.lino, span(-XI - .02, XI + .02, FL - .03, FL, -ZL, ZL)); put('floor bearers', m.frame, span(-HL + SK, HL - SK, 1.15, FL - .03, -HW + SK, HW - SK));
  { const n = 30, o1 = arc(roofY, HW + .012, n), i1 = arc(z => arch(z, HW - .03, EAVE - .002, ROOF - EAVE - .04), HW - .03, n).reverse(); put('roof', m.roof, cross([...o1, ...i1], [], -HL - .02, HL + .02));
    const co = arc(z => arch(z, ZL + .02, EAVE - .05, ROOF - EAVE - .008), ZL + .02, n), ci = arc(ceilY, ZL, n).reverse(); put('ceiling', m.white, cross([...co, ...ci], [], -XI - .02, XI + .02));
    const strap = (f, hw, x, w, t) => { const a = arc(f, hw, n), b = arc(f, hw, n).map(([z, y]) => [z * (1 + t / hw), y + t]).reverse(); return cross([...a, ...b], [], x - w / 2, x + w / 2); };
    put('roof straps', m.roofD, ...[-HL, -7.4, -5.5, -3.6, -1.7, .2, 2.1, 4, 5.9, 7.8, HL].map(x => strap(roofY, HW + .012, x, .045, .007))); put('carlines', m.cream, ...[-7.2, -5.3, -3.6, -1.8, 0, 1.8, 3.4, 5.4, 7.0].map(x => strap(z => ceilY(z) - .026, ZL - .02, x, .06, .03)));
    put('conduit', m.grey, span(-8.9, 7.7, ceilY(-.42) - .03, ceilY(-.42) - .012, -.43, -.41)); }

  // ── roof lamps and roof ventilators ──
  { const LX = [-8.2, -6.4, -4.4, -2.6, -.8, 1.0, 2.8, 4.6, 6.4, 8.55]; for (const x of LX) { const z = x > 8 ? .45 : .06, y = ceilY(z); put('roof lamps', m.lamp, G.lathe([[0, -.105], [.05, -.1], [.082, -.07], [.09, -.035], [.075, -.012], [0, -.012]], 20).translate(x, y, z)); put('lamp rings', m.brass, cyl(.1, .022, x, y - .008, z, 'y', 22)); }
    for (const [x, y, z, i] of [[-7.4, 3.3, .06, 6], [-3.5, 3.3, .06, 7], [.4, 3.3, .06, 7], [5.2, 3.3, .1, 7]]) { const l = new THREE.PointLight('#ffe0b0', 0, 8, 1.6); l.position.set(x, y, z); group.add(l); lamps.push([l, i]); }
    for (const x of [-7.9, -5.0, -2.2, .7, 3.6, 6.3]) for (const z of x % 2 ? [.42] : [-.42]) { const y = roofY(z); put('roof ventilators', m.roofD, G.lathe([[0, .115], [.09, .1], [.115, .07], [.115, .05], [.06, .045], [.06, -.03], [0, -.03]].reverse(), 16).translate(x, y, z)); } fixed['roof ventilators'] = 'extractors without a moving part'; }

  // ── lettering: plain words ──
  const cream = '#e9dcb8', text = o.text ?? 'POST OFFICE SORTING VAN', number = o.number ?? 'M30272M';
  for (const s of [1, -1]) { const z = s * (HW + .0045), ry = s > 0 ? 0 : PI, t = s > 0 ? 'R' : 'L'; print(`lettering ${t}`, 5.0, .3, -.07, 2.42, z, ry, (c, w, h) => words(c, text, w / 2, h / 2 + 4, h * .74, cream, w * .98), null, 2048); print(`number ${t}`, 1.05, .19, s > 0 ? -8.35 : -7.9, 2.42, z, ry, (c, w, h) => words(c, number, w / 2, h / 2 + 4, h * .86, cream, w * .98), null, 512); }

  // ── side doors: one leaf each, hung from two rollers on a rail inside the body, sliding towards -X ──
  const doors = {};
  for (const [key, name, d, s] of [['R', 'main door R', DR, 1], ['L', 'main door L', DR, -1], ['A', 'registered door', DA, 1]]) { const w = d.w + .06, h = DH + .04 - FL - .012, z = (a, b) => s > 0 ? [a, b] : [-b, -a], X = w / 2, trav = d.w + .01, y0 = .012;
    const panes = [[-.43, -.03, 1.02, 1.56], [.03, .43, 1.02, 1.56]], cup = [X - .17, X - .08, .86, 1.06];
    const leaf = [[m.body, plate(rect(-X, X, y0, y0 + h), [...panes, cup], ...z(1.19, 1.217)), ...ring(-.43, .43, 1.02, 1.56, .022, ...z(1.215, 1.2205)), span(-.03, .03, 1.02, 1.56, ...z(1.215, 1.2205))], [m.dark, plate(rect(-X, X, y0, y0 + h), panes, ...z(1.172, 1.19)), ...[[-X + .02, X - .02, .06, .2], [-X + .02, X - .02, .78, .92], [-X + .02, X - .02, 1.62, 1.74]].map(q => span(q[0], q[1], q[2], q[3], ...z(1.158, 1.172))), ...[-1, 1].map(q => span(q * (X - .02), q * (X - .13), .2, 1.62, ...z(1.158, 1.172)))], [m.pane, ...panes.map(q => span(q[0], q[1], q[2], q[3], ...z(1.196, 1.201)))],
      [m.brass, cyl(.0075, .2, X - .125, .96, s * 1.205, 'y', 8), span(X - .17, X - .08, .86, 1.06, ...z(1.1895, 1.1925)), tube([[X - .075, .78, s * 1.157], [X - .075, .79, s * 1.118], [X - .075, .82, s * 1.112], [X - .075, 1.08, s * 1.112], [X - .075, 1.11, s * 1.118], [X - .075, 1.12, s * 1.157]], .009, 8, 3)],
      [m.iron, ...[-X + .2, X - .2].flatMap(x => [span(x - .025, x + .025, 1.6, 1.93, ...z(1.15, 1.158)), cyl(.029, .03, x, 1.892, s * 1.173, 'z', 16)])]];
    const g = mover(name, [d.x, FL, 0], leaf, (q, k) => { q.position.x = d.x - trav * k; }); doors[key] = g;
    put('door rails', m.steel, span(d.x - X - trav - .03, d.x + X + .03, FL + 1.845, FL + 1.862, ...z(1.164, 1.184)), ...Array.from({ length: 6 }, (_, i) => span(d.x - X - trav + .05 + i * (2 * X + trav - .1) / 5 - .015, d.x - X - trav + .05 + i * (2 * X + trav - .1) / 5 + .015, FL + 1.846, FL + 1.86, ...z(1.184, ZI)))); put('door rails', m.rubber, ...[d.x - X - trav - .045, d.x + X + .015].map(x => span(x, x + .03, FL + 1.85, FL + 1.93, ...z(1.16, ZI)))); fixed['door rails'] = 'the rails the side doors hang on';
    const zo = s * HW, x0 = d.x - d.w / 2, x1 = d.x + d.w / 2, reg = key === 'A';
    open({ name, kind: 'slide', motion: 'slide', limits: { m: [0, trav] }, source: key === 'L' ? 'P, R; a door on this side: A' : 'P, R', axis: [-1, 0, 0], outline: [[x0, FL, zo], [x1, FL, zo], [x1, DH, zo], [x0, DH, zo]], eye: [d.x + .2, 2.7, s * 3.7], inside: reg ? ['floor', 'ceiling', 'registered letter frame', 'registered counter', 'registered cupboards', 'lining L', 'sorting frame', 'sorting counter', 'registered letters', 'roof lamps', 'sorted letters', 'frame labels', 'toplights L', 'carlines'] : ['floor', 'ceiling', 'carlines', 'roof lamps', 'lining L', 'lining R', 'main door L', 'main door R', 'mail bags', 'sorting frame', 'sorting counter', 'sink cupboard', 'net casing', 'bag rack', 'peg boards', 'door curtain R', 'door curtain L', 'oven', 'counter flap'].filter(q => q !== name) });
    for (const [q, x] of [['a', x0 - .085], ['b', x1 + .085]]) { const n = `grab rail ${key}${q}`; mesh(n, G.merge([tube([[x, 1.16, s * (HW - .005)], [x, 1.165, s * (HW + .045)], [x, 1.2, s * (HW + .058)], [x, 2.36, s * (HW + .058)], [x, 2.395, s * (HW + .045)], [x, 2.4, s * (HW - .005)]], .0125, 9, 3), ...[1.16, 2.4].map(y => cyl(.026, .008, x, y, s * (HW + .003), 'z', 14))]), m.steel); fixed[n] = 'a rail screwed to the side'; grips.push({ name: n, part: n, kind: 'handle', at: [x, 1.5, s * (HW + .058)], note: 'vertical rail beside the side door: a hand closes round it' }); }
    grips.push({ name: `${name} pull`, part: name, kind: 'handle', at: [d.x + X - .075, FL + .95, s * 1.112] }); }

  // ── gangway doors: they slide between the end sheet and its lining, towards -Z ──
  for (const e of [1, -1]) { const n = `gangway door ${e > 0 ? 2 : 1}`, w = GW.w + .06, h = GW.h + .025, ex = (a, b) => e > 0 ? [a, b] : [-b, -a], trav = GW.w + .005, z0 = GW.z - w / 2, yz = (za, zb, ya, yb, xa, xb) => span(...ex(xa, xb), ya, yb, za, zb);
    mover(n, [0, FL, GW.z], [[m.dark, yz(-w / 2, w / 2, .007, h, 9.05, 9.08), ...[[.05, .8], [.95, 1.82]].flatMap(([a, b]) => [9.046, 9.0835].map(x => [yz(-w / 2 + .09, w / 2 - .09, a, a + .012, x, x + .0005), yz(-w / 2 + .09, w / 2 - .09, b - .012, b, x, x + .0005)]).flat())], [m.brass, yz(w / 2 - .14, w / 2 - .08, .92, 1.08, 9.047, 9.05), yz(w / 2 - .14, w / 2 - .08, .92, 1.08, 9.08, 9.083)], [m.iron, ...[-.22, .22].map(z => yz(z - .02, z + .02, h - .06, h - .01, 9.08, 9.086))]], (g, k) => { g.position.z = GW.z - trav * k; });
    const x = e * HL; open({ name: n, kind: 'slide', motion: 'slide', limits: { m: [0, trav] }, source: 'D', axis: [0, 0, -1], outline: [[x, FL, GH[0]], [x, FL, GH[1]], [x, GH[3], GH[1]], [x, GH[3], GH[0]]], eye: [e * 10.7, 2.35, GW.z], inside: e < 0 ? ['floor', 'ceiling', 'carlines', 'roof lamps', 'registered letter frame', 'registered counter', 'registered cupboards', 'lining R', 'wall flap', 'main door R', 'mail bags', 'sorting frame', 'sorting counter', 'registered door', 'posting box', 'posting box door', 'peg boards', 'end lining 2', 'lavatory partition', 'net casing', 'gangway door 2'] : ['floor', 'ceiling', 'carlines', 'roof lamps', 'lining R', 'lavatory partition', 'lavatory door', 'net casing', 'mail bags', 'sorting frame', 'main door R', 'sorting counter', 'net door', 'pouch tray', 'end lining 1', 'gangway door 1', 'peg boards', 'fire buckets', 'exchange lever'] }); }

  runningGear(K); exchangeGear(K); const sacks = rooms(K, o.sacks ?? 12); flush();

  const c01 = v => Math.min(1, Math.max(0, +v)), KEY = { R: 'main door R', L: 'main door L', A: 'registered door' }, axles = K.axles;
  // the lever draws the net and its door with it; each can also be posed alone: the further of the two counts
  const coupled = () => { const l = state['exchange lever'] || 0; K.pose['exchange lever'](l); K.pose['exchange net'](Math.max(l, state['exchange net'] || 0)); K.pose['net door'](Math.max(l, state['net door'] || 0)); };
  function set(p = {}) {
    if (p.door != null) { const d = typeof p.door === 'number' ? { R: p.door, L: p.door } : p.door; set({ open: Object.fromEntries(Object.entries(d).filter(([k, v]) => KEY[k] && v != null).map(([k, v]) => [KEY[k], v])) }); }
    if (p.exchange != null) set({ open: { 'exchange lever': p.exchange } });
    if (p.arms != null) set({ open: Object.fromEntries([1, 2, 3, 4].map(i => [`traductor arm ${i}`, p.arms])) });
    if (p.open != null) for (const [n, k] of Object.entries(p.open)) { state[n] = c01(k); if (K.pose[n]) coupled(); else if (movers[n]) movers[n](state[n]); else throw new Error(`br_pos_van: nothing named '${n}' works`); }
    if (p.lit != null) { for (const [l, i] of lamps) l.intensity = i * p.lit; m.lamp.emissiveIntensity = .05 + 1.4 * p.lit; }
    if (p.wheel != null) for (const a of axles) a.rotation.z = -p.wheel;
    if (p.bogie != null) [p.bogie].flat().forEach((a, i, l) => { const v = Math.max(-.052, Math.min(.052, a)); K.bogies[i].rotation.y = v; if (l.length === 1) K.bogies[1].rotation.y = v; });
    return api; }
  const v = (...a) => new THREE.Vector3(...a);
  const api = { group, set, sacks, doors, doorOpen: k => state[KEY[k || 'R']] || 0, opens, sections, fixed, drawn, grips, state, walk: WALK,
    dims: { L: 2 * HL, LOB: DIM.LOB, W: 2 * HW, floorY: FL, roofTop: ROOF, door: { x: DR.x, w: DR.w, h: DH - FL }, inner: { x0: -XI, x1: XI, y0: FL, y1: ceilY(0), z: ZI } },
    anchors: { doorSill: v(DR.x, FL, HW), doorSillB: v(DR.x, FL, -HW), handOut: v(DR.x, FL + 1.0, HW - .1), floor: v(0, FL, .1), stack: v(3.1, FL + .62, .72), doorSillA: v(DA.x, FL, HW), lever: v(6.1, FL, .55), sorter: v(-1, FL, -.2), buffer1: v(-DIM.LOB / 2, DIM.BUF, 0), buffer2: v(DIM.LOB / 2, DIM.BUF, 0) } };
  set({ open: Object.fromEntries(opens.map(q => [q.name, 0])), lit: o.lit ?? 1 }); return api;
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js'), R = L.RAIL_TOP;
  const V = await build(ctx, { parent: ctx.scene }); V.group.position.set(0, R, 0); TR.track(ctx, { x0: -16, x1: 16, ballast: true });
  const none = Object.fromEntries(V.opens.map(q => [q.name, 0]));
  const at = (a, b, fov, names = [], p = {}, more = {}) => ({ pos: [a[0], a[1] + R, a[2]], look: [b[0], b[1] + R, b[2]], fov, set: () => V.set({ open: { ...none, ...Object.fromEntries(names.map(n => [n, 1])) }, ...p }), ...more });
  const views = [   // 7 the net side, 8 the net out, 9 the main door open, 10 bogie, 11 end; 12 registered end, 13 saloon, 14 the bags, 15 exchange bay, 16 pantry, 17 lavatory, 18 from the gangway; 19 night
    at([1.5, 2.3, 13.5], [1.5, 2.0, 0], 62), at([10.2, 2.7, 5.4], [6.4, 1.95, 1.2], 44, ['exchange lever', 'traductor arm 3', 'traductor arm 4']), at([5.0, 2.5, 4.4], [4.3, 2.1, 0], 46, ['main door R']), at([-10.2, 1.2, 4.2], [-6.7, .75, .9], 38), at([-14.2, 2.6, 2.6], [-9.2, 2.0, .1], 38),
    at([-5.1, 2.95, .55], [-8.3, 2.2, -.35], 74, ['registered cupboard 2', 'wall flap', 'posting box door']), at([2.2, 2.9, .25], [-2.6, 2.2, -.35], 72, ['swing seat 3', 'swing seat 4']), at([-3.4, 2.85, -.3], [.2, 2.1, .8], 70), at([3.2, 2.95, -.25], [6.9, 2.1, .7], 70, ['exchange lever']), at([5.4, 2.95, .75], [6.8, 2.0, -.95], 72, ['oven door', 'sink cupboard door 1']), at([8.45, 3.0, .25], [8.3, 2.0, -1.0], 80, ['lavatory door']), at([-10.6, 2.75, .38], [-6, 2.45, .1], 60, ['gangway door 1']),
    at([6.6, 2.4, 6.4], [4.4, 2.0, 0], 46, ['main door R'], {}, { state: 'moon' })];
  const s = await showcase(ctx, V.group, { front: 'x', groundY: 0, views, onView: () => V.set({ open: none, lit: 1 }) });
  return { ...s, model: V.group, api: V, update(t) { s.update(t); } };
}
