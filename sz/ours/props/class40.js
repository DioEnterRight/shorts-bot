// props/class40.js (Cons & Coins, on the Segment Zero engine): a British Railways English Electric Type 4 (later Class 40) DIESEL-ELECTRIC locomotive,
// the type that hauled the Glasgow–Euston TPO 'Up Special' stopped at Sears Crossing on 8 August 1963 (D326, later 40 126). Built for the model
// library's exact-type rule (sz/ours/models/MODELS.md) and WHOLE, to sz/ours/MODEL_STANDARD.md section 0: five sections a camera can go through (nose 1, cab 1, engine room,
// cab 2, nose 2), every door, hatch, lid, window that opens, wheel and lever on its own pivot. The engine room and the noses: props/class40_inside.js.
// Facts (Wikipedia 'British Rail Class 40', read 2026-12-14): 21.18 m long, 2.74 m wide, 3.91 m high, 1Co-Co1, driving wheels 1.143 m, idling (pony)
// wheels 0.914 m, wheelbase 18.67 m (outer axles), built 1958-1962, BR diesel green; D325-D344 had SPLIT headcode boxes, two characters either side of
// the central gangway doors (D326 is in that range). Assumed [A], not in that source: driven-axle spacing 2.13 m, the small yellow warning panel
// (option yellow, default on), number position on the cab side, the window and grille layout (stylised from the class's look), the whole cab inside
// (a driver's desk on the left, a second man's seat on the right, as in British main-line diesels), doors hinged at their rear edge and opening inwards,
// the windows that drop, the engine room's contents and which of its covers open (see class40_inside.js), three steps under each cab door and grab rails that start low: both set out for the rig's reach (MODEL_STANDARD.md section 1.6).
// Tell-tales kept: a long nose at each end below a two-window cab, gangway doors in the nose, disc wheels on long bogies with a small pony wheel.
// Clean PBR 3D (kit/mat.js), bevelled edges, no outlines. Library tags, size, poly count and proof: sz/ours/models/INDEX.json (id class40).
// Local frame as props/mail_van.js: +X = nose 1 end, +Y up, y = 0 = top of the rail, centre at x = 0, track centre z = 0.
//   const C = await build(ctx, { number = 'D326', headcode = '1M44', yellow = true, parent, cabLights, roomLights }) → { group, dims, anchors, set, grips, opens, cab, sections, fixed, drawn, walk }
//   C.set({ wheel = radians (driven wheels; pony wheels turn faster by size), lit = 0..1 (marker lamps), door = 0..1 (all four cab doors) or
//           { '1R': k, '1L': k, '2R': k, '2L': k } (0 shut, 1 open: 88 degrees inwards), bogie = [radians, radians] (each bogie on its centre, at most .06), fan = radians,
//           cabLight = 0..1, roomLight = 0..1 (engine room), noseLight = 0..1, open = { '<name in opens>': 0..1 } (anything that works) })
//   pullAt('1R', k) → Vector3 (world): the middle of that door's pull with the door k open, for the hand that pushes it
//   opens: everything that works, for tools/opencheck.mjs and the full-model test; fixed: what is fixed on the real engine, with the reason; drawn: paint and paper.
//   grips: the grab rails, parts 'handle cab<1|2> <L|R><a|b>' (a hand closes round them climbing in), and each door's lever 'cab door handle <1|2><L|R>'
//   cab[0 | 1] (LOCAL): { floorY, seat (top centre of the driver's seat), seat2 (second man's), foot (footrest height), sill: { R, L } (middle of the doorway),
//   steps: [y, y, y], rail: { x: [a, b], z, y0, y1 } } for a figure that climbs in (lib/boarding.js)
//   anchors (LOCAL): cabStep1 / cabStep2 (lowest step under the +Z cab door at each end), buffer1 / buffer2 (buffer faces), lookDoor1R (camera that looks in)
// demo(ctx): ?m=props/class40: world/showcase.js sheet (four angles, light strip), then 7 nose, 8 cab door shut, 9 bogie, 10 front lit, 11 door half open,
// 12 door open, 13 inside from the doorway, 14 the driver's desk, 15-17 nose, 18-21 engine room, 22 roof hatch, 23 louvre panels, 24 battery and fuel, 25 cab lids, 26 fan.
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as Lt from '../kit/letter.js';
import { engineRoom, noseRoom, roofOver, flip } from './class40_inside.js';
const { THREE, G } = M;
const PI = Math.PI;
const LOB = 21.18, BODY_HL = 10.15, BW = 2.74, HW = BW / 2, SOLE = 1.12, EAVE = 3.5, ROOF = 3.91, NOSE_T = 2.78, CAB_X = 7.85, NOSE_X = 9.35;
const BOG_C = 6.06, AX = [-3.275, -1.145, .985, 3.275], RD = 1.143 / 2, RP = .914 / 2, ZW = L.GAUGE / 2 + .0425;   // outer axles at ±9.335: wheelbase 18.67 m
const DOOR_X = 6.6, DOOR_W = .72, SIDE_X = 7.42;   // cab door (back of the cab) and the fixed cab side window ahead of it
const SKIN = .06, BULK = 6.12, FLOOR = 1.24, HEAD = 3.22;   // side wall thickness, cab bulkhead face, cab floor top, top of the door opening
const LEAF_W = .76, LEAF_T = .044, HX = DOOR_X - LEAF_W / 2, HZ = HW - SKIN - .002 - LEAF_T / 2, SWING = 88 * Math.PI / 180;   // the leaf laps the opening by 2 cm all round, behind the wall; hinge line at its rear edge
const PULL = [1.5, 1.74];   // the door's pull, low on the leaf: a man on the second step reaches it [A]
const STEPS = [.18, .53, .88], RAIL_DX = .46, RAIL_Z = HW + .074, RAIL_Y = [.99, 2.72];   // step tops and grab rails, set out for the rig: .35 m rises, a rail it can reach from the ballast
const WS_T = 3.42, WS_B = NOSE_T + .04, WS_D = .28;   // windscreen: top, bottom, how far its foot stands out

// nose profile (x, y) from the cab line out to the buffer beam; the centre section is a plain box section from -CAB_X to CAB_X
const NOSE = [[CAB_X, SOLE], [BODY_HL, SOLE], [BODY_HL, 1.95], [BODY_HL - .18, 2.42], [NOSE_X + .2, 2.72], [NOSE_X, NOSE_T], [CAB_X + WS_D, WS_B], [CAB_X, WS_B]];

// what class40_inside.js is built to: windows and louvres (x, y, w, h) cut through body and lining, the roof's holes, the nose's front face fx(y)
const WINDOWS = [-3.6, -2.8, 2.8, 3.6].map(x => [x, 2.95, .52, .44]), LOUVRES = [-5, -1.2, 1.2, 5].map(x => [x, 2.72, 1.3, .82]);
const DIM = { ZI: HW - SKIN, FLOOR, EAVE, ROOF, HW, CAB_X, BODY_HL, WS_B, windows: WINDOWS, louvres: LOUVRES, hatch: { x0: .3, x1: 2.7, z: .58 }, fan: { x: 4.62, r: .5, h: .56 }, flue: { x: -4.9, z: -.45, h: .16 },
  fx: y => BODY_HL + .04 - (y > 1.95 ? .18 * (y - 1.95) / .47 : 0) };

function extrude(pts, bevel = .04, inset = 0, hw = HW) {   // inset: the bevel rounds inward (bevelOffset) so a big round keeps the outline
  const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
  return new THREE.ExtrudeGeometry(sh, { depth: 2 * (hw - bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -inset, bevelSegments: inset ? 5 : 3, curveSegments: 8 }).translate(0, 0, -hw + bevel);
}

function noseGeo(e, by = 0) {   // the nose narrows and rounds in plan: full width at the cab line, 80 % at the buffer beam, the upper corners pulled in further
  const pts = by ? [[CAB_X, FLOOR - .05], [BODY_HL - by, FLOOR - .05], [BODY_HL - by, 1.95 - by * .2], [BODY_HL - .18 - by, 2.42 - by * .7], [NOSE_X + .2 - by * .6, 2.72 - by], [NOSE_X, NOSE_T - by], [CAB_X + WS_D, WS_B - by], [CAB_X, WS_B - by]] : NOSE;   // by: the inner skin, that far inside
  const g = extrude(pts.map(([x, y]) => [e * x, y]), .1, .06, HW - by), p = g.attributes.position;   // nose 2 = the profile mirrored in x (the shape's winding is fixed by ExtrudeGeometry)
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(p.getX(i)); if (ax <= CAB_X + .001) continue; const u = Math.min(1, (ax - CAB_X) / (BODY_HL - CAB_X)), y = p.getY(i);
    p.setZ(i, p.getZ(i) * (1 - .2 * u * u - .06 * u * Math.max(0, (y - 2.2) / .6))); }
  g.computeVertexNormals(); return g;
}
const slopeX = y => BODY_HL - .18 * (y - 1.95) / .47 + .04 + .008;   // the nose front's upper slope (1.95-2.42 m) plus its bevel and 8 mm: where a flush part sits

function bogiePlate(e) {   // one bogie side frame: a 7.6 m plate, 0.46 m deep, its lower edge cut up between the wheels, three lightening holes
  const sh = new THREE.Shape(), L2 = 3.8, top = .97, bot = .5;
  sh.moveTo(-L2, top); sh.lineTo(L2, top); sh.lineTo(L2, bot + .1); sh.lineTo(L2 - .12, bot);
  const gaps = [-2.21, -.08, 2.13].map(g => g * e);   // between the axles (AX, mirrored for bogie 2): the lower edge rises there
  for (const gx of [...gaps].sort((a, b) => b - a)) { sh.lineTo(gx + .45, bot); sh.quadraticCurveTo(gx, bot + .2, gx - .45, bot); }
  sh.lineTo(-L2 + .12, bot); sh.lineTo(-L2, bot + .1); sh.closePath();
  for (const gx of gaps) { const h = new THREE.Path(); h.absellipse(gx, .82, .32, .09, 0, PI * 2, false); sh.holes.push(h); }
  return new THREE.ExtrudeGeometry(sh, { depth: .08, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 10 });
}

// roof: peak + the .03 bevel = ROOF; closed flat along the eaves (the cab ceiling hangs under it)
function roofGeo(e) {   // the curved roof over one cab; its last 0.4 m rounds down onto the windscreen top (over the engine room: class40_inside.js roofOver)
  const sh = new THREE.Shape(); sh.moveTo(-HW, 0); sh.quadraticCurveTo(0, (ROOF - EAVE - .03) * 2, HW, 0); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: CAB_X - BULK, steps: 14, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 18 }).rotateY(PI / 2).translate(e > 0 ? BULK : -CAB_X, EAVE, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = Math.max(0, (Math.abs(x) - (CAB_X - .4)) / .43); if (u <= 0) continue; const y = p.getY(i);
    p.setY(i, EAVE + (y - EAVE) * (1 - .55 * u * u)); p.setX(i, x - Math.sign(x) * .06 * u * u * Math.max(0, (y - EAVE) / (ROOF - EAVE))); }
  g.computeVertexNormals(); return g;
}

// a straight beam between two points (cab.js has the same helper)
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const beam = (a, b, h, w, r = .01) => { const A = V(...a), B = V(...b), x = B.clone().sub(A), L1 = x.length(); x.normalize();
  const up = Math.abs(x.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), z = x.clone().cross(up).normalize(), y = z.clone().cross(x);
  return G.rbox(L1, h, w, r, 1).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(.5))); };
const rect = (S, x0, y0, x1, y1) => { const a = Math.min(x0, x1), b = Math.max(x0, x1); S.moveTo(a, y0); S.lineTo(b, y0); S.lineTo(b, y1); S.lineTo(a, y1); S.closePath(); return S; };
// a panel in the (x, y) plane with holes, its bevel kept inside the outline; z from 0 to t
const panel = (shape, t, bev = .01) => new THREE.ExtrudeGeometry(shape, { depth: t - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, bev);
// a round bar standing off a wall: straight out at both ends, a tight bend, then along y (a spline through four far points swung past its ends, r1)
const bar = (x, y0, y1, z0, z1, r, c) => { const k = Math.sign(z1 - z0) * c, e = (y, d) => [[x, y, z0], [x, y, (z0 + z1 - k) / 2], [x, y, z1 - k], [x, y + d * c * .3, z1 - k * .3], [x, y + d * c, z1], [x, y + d * c * 3, z1]];
  return G.tube([...e(y0, 1), ...e(y1, -1).reverse()], r, 10, false, .5); };
// round instrument dial: cream face, black scale, a red needle (n = 0..1)
const dialTex = n => M.memo('c40dial' + n, () => { const cv = Lt.canvas(128, 128), g = cv.getContext('2d'); g.fillStyle = '#f1ead6'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#17181a'; g.lineCap = 'round';
  for (let i = 0; i <= 20; i++) { const a = (-225 + i * 13.5) * PI / 180, r0 = i % 5 ? 47 : 40; g.lineWidth = i % 5 ? 2 : 4; g.beginPath(); g.moveTo(64 + r0 * Math.cos(a), 64 + r0 * Math.sin(a)); g.lineTo(64 + 55 * Math.cos(a), 64 + 55 * Math.sin(a)); g.stroke(); }
  const a = (-225 + n * 270) * PI / 180; g.strokeStyle = '#b3261e'; g.lineWidth = 5; g.beginPath(); g.moveTo(64 - 12 * Math.cos(a), 64 - 12 * Math.sin(a)); g.lineTo(64 + 44 * Math.cos(a), 64 + 44 * Math.sin(a)); g.stroke(); g.fillStyle = '#17181a'; g.beginPath(); g.arc(64, 64, 7, 0, 7); g.fill(); return Lt.tex(cv); });

// the paper on the cab's notice board: a ruled timetable with a red heading bar, no readable words
const noticeTex = () => M.memo('c40notice', () => { const cv = Lt.canvas(128, 160), g = cv.getContext('2d'); g.fillStyle = '#efe8d2'; g.fillRect(0, 0, 128, 160); g.fillStyle = '#a8322a'; g.fillRect(10, 10, 108, 16); g.fillStyle = '#3a3a3c';
  for (let i = 0; i < 12; i++) { g.fillRect(12, 38 + i * 9.5, 26, 3); g.fillRect(46, 38 + i * 9.5, 40 + (i * 37) % 26, 3); } return Lt.tex(cv); });

export async function build(ctx, o = {}) {
  await Lt.ready();
  const group = new THREE.Group(); group.name = 'class 40'; (o.parent || ctx.scene).add(group);
  const green = M.paint('#2a5233', { rough: .34, coat: .7 }), roofM = M.paint('#5d6261', { rough: .6, coat: .2 }), seamM = M.paint('#1d4730', { rough: .4, coat: .5 }),
    black = M.paint('#141518', { rough: .5, coat: .25 }), yellowM = M.paint('#e7b81f', { rough: .38, coat: .6 }), iron = M.iron(.55), steel = M.steel(), glass = M.glass(ctx),
    grille = M.matte('#16382a', .85), bogieM = M.paint('#2b2e33', { rough: .55, coat: .15 }),
    railM = new THREE.MeshStandardMaterial({ color: '#8d9297', metalness: .85, roughness: .45, envMapIntensity: .8 }),
    bufM = new THREE.MeshStandardMaterial({ color: '#5d6166', metalness: .8, roughness: .55, envMapIntensity: .8 }),
    lampW = new THREE.MeshStandardMaterial({ color: '#f3efe2', emissive: new THREE.Color('#ffe7a8'), emissiveIntensity: 0, roughness: .2 }), rubber = M.paint('#121315', { rough: .7, coat: .1 });
  // the cab's own materials: warm cream walls over a moss-green dado, brown lino, leather seats, a grey-green desk [A]
  const cream = M.matte('#dccfa8', .72), moss = M.matte('#5f8069', .62), ceilM = M.matte('#f0ead8', .8), lino = M.wood({ col: '#8a5534', boards: 8, tile: 1.4, worn: .2, seed: 4 }), leather = M.matte('#6b3a24', .45),
    deskM = M.paint('#46584f', { rough: .42, coat: .5, deep: .8 }), brass = M.brass(.28), redM = M.paint('#c2281c', { rough: .35, coat: .8, deep: .85 }), knobM = M.matte('#16171a', .35), enamel = M.paint('#2f6f9a', { rough: .25, coat: 1, deep: .9 }),
    cabLampM = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffdf9e'), emissiveIntensity: 1.2, roughness: .3 }),
    pane = M.memo('c40pane', () => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: '#3a4c55', roughness: .06, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.3, opacity: .3, transparent: true, side: THREE.DoubleSide })));
  // everything fixed is collected per material and merged at the end (props/car.js, props/cab.js do the same); moving and named parts are meshes of their own
  const bins = new Map(), fix = (mat, ...gs) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(...gs); };
  const bx = (w, h, d, x, y, z, r = .012) => G.rbox(w, h, d, r, r < .013 ? 1 : 2).translate(x, y, z), raw = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const flat = (w, h, x, y, z, ry, tilt = 0) => new THREE.PlaneGeometry(w, h).rotateX(-tilt).rotateY(ry).translate(x, y, z);
  const part = (name, geo, mat, par = group, cast = true) => { const m = new THREE.Mesh(Array.isArray(geo) ? G.merge(geo) : geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; par.add(m); return m; };
  const frame = (w, h, x, y, z, t = .035, d = .03) => [bx(w + 2 * t - .01, t, d, x, y + h / 2 + t / 2, z, .008), bx(w + 2 * t - .01, t, d, x, y - h / 2 - t / 2, z, .008), bx(t, h, d, x + w / 2 + t / 2, y, z, .008), bx(t, h, d, x - w / 2 - t / 2, y, z, .008)];

  // whatever works: a group of its own at its pivot, moved by set({ open: { name: k } }); a hinge and a wheel turn about one axis, a pane slides
  const movers = {}, opens = [], sections = [], fixed = {}, drawn = {}, lights = { cab: [], room: [], nose: [] };
  const mover = (name, at, f, par = group) => { const g = new THREE.Group(); g.name = name; g.position.set(...at); par.add(g); movers[name] = k => f(g, k); return g; };
  const hinge = (name, at, axis, deg, par) => mover(name, at, (g, k) => { g.rotation[axis] = deg * PI / 180 * k; }, par), turn = hinge, slide = (name, d, par) => mover(name, [0, 0, 0], (g, k) => g.position.set(d[0] * k, d[1] * k, d[2] * k), par);
  const open = o => { if (!o.set) o.set = k => set({ open: { [o.name]: k } }); if (!o.part) o.part = o.name; opens.push(o); return o; };
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffdf9e'), emissiveIntensity: 1.6, roughness: .3 }), dialM = new THREE.MeshStandardMaterial({ map: dialTex(.45), roughness: .4 });
  const K = { group, part, bx, raw, flat, rect, panel, beam, bar, hinge, turn, open, sections, fixed, drawn, lights, noseGeo, D: DIM, yellow: o.yellow !== false, roomLights: o.roomLights !== false,
    mats: { green, roof: roofM, iron, steel, brass, cream, moss, rubber, yellow: yellowM, desk: deskM, red: redM, knob: knobM, rail: railM, blue: enamel, lamp: lampM, dial: dialM, pane,
      copper: M.copper(.34), pale: M.matte('#c3cbb4', .7), plate: M.paint('#6c6f70', { rough: .55, coat: .2, metal: .4, deep: .8 }), engine: M.paint('#7f9488', { rough: .42, coat: .55, deep: .82 }), radiator: M.paint('#3a3f42', { rough: .6, coat: .1 }),
      exhaust: M.rust(), boiler: M.paint('#8fa39a', { rough: .5, coat: .4, deep: .8 }), brick: M.matte('#a4583a', .9), timber: M.timber('#8a5a34'), sand: M.sandMat(), rag: M.matte('#c9b48a', .95), water: M.paint('#2a5568', { rough: .08, coat: 1, deep: .9 }),
      flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, .7) }), notice: new THREE.MeshStandardMaterial({ map: noticeTex(), roughness: .85 }),
      gauze: M.memo('c40gauze', () => ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .8, opacity: .45, transparent: true, side: THREE.DoubleSide }))) } };

  // ── body: one wall per side with real door, window and louvre openings, the underframe, the roof ──
  const wall = rect(new THREE.Shape(), -CAB_X, SOLE, CAB_X, EAVE);
  for (const e of [1, -1]) { wall.holes.push(rect(new THREE.Path(), e * (DOOR_X - DOOR_W / 2), FLOOR, e * (DOOR_X + DOOR_W / 2), HEAD)); wall.holes.push(rect(new THREE.Path(), e * (SIDE_X - .28), 2.77, e * (SIDE_X + .28), 3.27)); }
  for (const [x, y, w, h] of [...WINDOWS, ...LOUVRES]) wall.holes.push(rect(new THREE.Path(), x - w / 2, y - h / 2, x + w / 2, y + h / 2));
  part('class 40 body', [panel(wall, SKIN, .012).translate(0, 0, HW - SKIN), panel(wall, SKIN, .012).translate(0, 0, -HW)], green);
  fix(black, raw(2 * BULK, .035, BW - 2 * SKIN, 0, FLOOR - .0475, 0));
  for (const e of [1, -1]) part(`cab roof ${e > 0 ? 1 : 2}`, roofGeo(e), roofM);
  const roofY = roofOver(K); engineRoom(K);
  for (const s of [-1, 1]) { fix(black, bx(2 * BODY_HL - .1, .16, .06, 0, SOLE - .02, s * (HW - .01), .02)); fix(roofM, bx(2 * CAB_X - .1, .03, .03, 0, EAVE - .03, s * (HW + .015), .008)); }

  const ENG = [...sections[0].parts, 'engine-room ironwork', 'engine-room steelwork', 'engine-room pipes', 'engine-room brass'], grips = [], cab = [], doors = {};
  for (const e of [1, -1]) {
    // ds: the driver's side, left of the way he looks
    const n = e > 0 ? 1 : 2, fy = e * PI / 2, ds = -e, CX = e * (BULK + CAB_X) / 2, CL = CAB_X - BULK;
    // ── windscreen: a real window between the nose top and the roof: three posts, a header, a sill, cheek pieces, two panes, wipers ──
    const foot = z => [e * (CAB_X + WS_D), WS_B + .02, z], top = z => [e * CAB_X, WS_T + .02, z], tilt = Math.atan2(WS_D, WS_T - WS_B);
    for (const z of [-(HW - .045), 0, HW - .045]) fix(black, beam(foot(z), top(z), .07, z ? .08 : .06));
    fix(green, bx(.12, .13, BW - .06, e * (CAB_X - .02), WS_T + .05, 0, .02)); fix(rubber, bx(.07, .045, BW - .12, e * (CAB_X + WS_D), WS_B + .03, 0, .01));
    for (const s of [-1, 1]) { const ck = new THREE.Shape(), q = [[CAB_X - .03, WS_B - .05], [CAB_X + WS_D + .035, WS_B - .05], [CAB_X + WS_D + .035, WS_B + .02], [CAB_X + .035, WS_T + .05], [CAB_X - .03, WS_T + .05]];
      q.forEach(([x, y], i) => i ? ck.lineTo(e * x, y) : ck.moveTo(e * x, y)); ck.closePath(); fix(green, panel(ck, .05, .008).translate(0, 0, s > 0 ? HW - .05 : -HW)); }
    part(`windscreen ${n}`, [-1, 1].map(s => flat(1.27, .64, e * (CAB_X + WS_D / 2), (WS_B + WS_T) / 2 + .02, s * .665, fy, tilt)), pane, group, false);
    fixed[`windscreen ${n}`] = 'plate glass set in its posts';
    for (const s of [-1, 1]) { const t = `${n}${s > 0 ? 'R' : 'L'}`, b = new THREE.Group(), lx = -e * s * .28; b.position.set(e * (CAB_X + WS_D + .05), WS_B + .075, s * .34); b.rotation.set(0, fy, 0); b.rotateX(-tilt); group.add(b);
      const g = turn(`wiper ${t}`, [0, 0, 0], 'z', Math.sign(lx) * 45, b); part(`wiper arm ${t}`, [beam([0, 0, 0], [lx * .72, .3, 0], .012, .02, .004), beam([lx * .45, .16, -.012], [lx * .98, .44, -.012], .014, .014, .004), new THREE.CylinderGeometry(.02, .02, .03, 12).rotateX(PI / 2)], iron, g);
      b.updateMatrix(); open({ name: `wiper ${t}`, kind: 'turn', at: 'end', axis: V(0, 0, 1).transformDirection(b.matrix).toArray(), min: 40 }); }

    // ── nose front, upper slope: the two gangway doors in the middle (noseRoom) and a split headcode box (two characters) either side ──
    const ny = 2.19, nt = Math.atan2(.18, .47);
    const onSlope = (y, z) => { const g = new THREE.Group(); g.position.set(e * slopeX(y), y, z); g.rotation.set(0, fy, 0); g.rotateX(-nt); group.add(g); return g; };
    const framed = (g, w, h, mat, name) => { const pl = part(name, new THREE.PlaneGeometry(w, h), mat, g, false); pl.position.z = .01; pl.renderOrder = 2; part(`${name} frame`, frame(w, h, 0, 0, .015, .03), rubber, g); };
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`, hg = onSlope(ny + .05, s * .66), hc = Lt.canvas(256, 128), hx = hc.getContext('2d'), code = o.headcode || '1M44';
      hx.fillStyle = '#0d0d0f'; hx.fillRect(0, 0, 256, 128); Lt.type(hx, s * e > 0 ? code.slice(0, 2) : code.slice(2), 128, 66, { font: 'Arial', weight: 700, size: 96, maxW: 220, sp: 10, fill: '#f4f1e8', line: 'rgba(0,0,0,0)', lw: 0, drop: 0, sheen: 0 });
      framed(hg, .3, .16, new THREE.MeshStandardMaterial({ map: Lt.tex(hc), roughness: .5 }), `headcode ${tag}`); drawn[`headcode ${tag}`] = 'the printed roller blind behind its glass';
      part(`headcode box ${tag}`, [bx(.36, .22, .14, 0, 0, -.18, .012), new THREE.CylinderGeometry(.014, .014, .42, 8).rotateZ(PI / 2).translate(0, .05, -.18)], deskM, hg); }
    // the small yellow warning panel on the lower nose front ([A] 1963), marker lamps, buffer beam, buffers, coupling hook
    if (o.yellow !== false) part(`warning paint ${n}`, [-1, 1].map(s => bx(.006, .46, .17, e * (BODY_HL + .0435), 1.6, s * .455, .002)), yellowM, group, false);
    noseRoom(K, e);
    fix(black, bx(.22, .42, 2.5, e * (BODY_HL + .02), .98, 0, .03));
    for (const s of [-1, 1]) { fix(bufM, new THREE.CylinderGeometry(.19, .19, .08, 20).rotateZ(PI / 2).translate(e * (LOB / 2 - .04), 1.04, s * .87));
      fix(iron, new THREE.CylinderGeometry(.1, .12, .3, 14).rotateZ(PI / 2).translate(e * (BODY_HL + .25), 1.04, s * .87));
      part(`marker lamp ${n}${s > 0 ? 'R' : 'L'}`, new THREE.CylinderGeometry(.075, .075, .07, 16).rotateZ(PI / 2).translate(e * (BODY_HL + .075), 1.34, s * .78), lampW, group, false); }
    fix(iron, new THREE.TorusGeometry(.07, .02, 6, 14, PI).rotateY(PI / 2).translate(e * (BODY_HL + .32), .92, 0), bx(.3, .07, .07, e * (BODY_HL + .16), 1.0, 0, .015));

    // ── the cab inside: floor, ceiling, bulkhead, front wall, side linings ──
    const ZI = HW - SKIN, HI = EAVE - .045 - FLOOR;
    fix(black, raw(CL + .04, .05, 2 * ZI, CX, FLOOR - .037, 0));
    part(`cab floor ${n}`, G.boxUV(raw(CL, .012, 2 * ZI, CX, FLOOR - .006, 0), { swap: true }), lino);
    part(`cab ceiling ${n}`, raw(CL + .02, .012, 2 * ZI, CX, EAVE - .039, 0), ceilM);
    // the bulkhead: cream to the cab, pale to the engine room, its doorway through both and a casing in it; the front wall with the low nose door: noseRoom
    const DH = FLOOR + 1.9, onX = (sh, t, x) => panel(sh, t, 0).rotateY(PI / 2).translate(e > 0 ? x : -x - t, 0, 0), bulk = y1 => { const sh = rect(new THREE.Shape(), -ZI, FLOOR, ZI, y1); sh.holes.push(rect(new THREE.Path(), -.31, FLOOR, .31, DH)); return sh; };
    const arch = new THREE.Shape(); arch.moveTo(-ZI, FLOOR); arch.lineTo(ZI, FLOOR); for (let i = 0; i <= 16; i++) { const z = ZI - 2 * ZI * i / 16; arch.lineTo(z, roofY(z) - .02); } arch.closePath(); arch.holes.push(rect(new THREE.Path(), -.31, FLOOR, .31, DH));
    part(`cab bulkhead ${n}`, onX(bulk(FLOOR + HI), .014, BULK), cream); part(`engine-room bulkhead ${n}`, onX(arch, .04, BULK - .05), K.mats.pale);
    part(`engine-room doorway ${n}`, [...[1, -1].map(s => raw(.08, 1.9, .014, e * (BULK - .018), FLOOR + .95, s * .304)), raw(.08, .014, .62, e * (BULK - .018), DH - .006, 0), raw(.09, .012, .62, e * (BULK - .02), FLOOR + .002, 0)], K.mats.pale);
    // the shelf behind the windscreen, over the nose
    fix(green, raw(WS_D + .1, .02, 2 * ZI, e * (CAB_X + WS_D / 2 - .05), WS_B + .052, 0));
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`, ls = rect(new THREE.Shape(), e * 7.0, FLOOR, e * (CAB_X - .05), EAVE - .05); ls.holes.push(rect(new THREE.Path(), e * (SIDE_X - .28), 2.77, e * (SIDE_X + .28), 3.27));
      part(`cab wall ${tag}`, [panel(ls, .014, 0).translate(0, 0, s > 0 ? ZI - .014 : -ZI), raw(.88, EAVE - .05 - HEAD - .03, .014, e * 6.56, (EAVE - .05 + HEAD + .03) / 2, s * (ZI - .007)), raw(.035, HI, .014, e * 6.14, FLOOR + HI / 2, s * (ZI - .007))], cream);
      fix(moss, raw(.79, .98, .008, e * 7.4, FLOOR + .49, s * (ZI - .018)), raw(.79, .03, .02, e * 7.4, FLOOR + .99, s * (ZI - .02)));
      fix(rubber, ...frame(.56, .5, e * SIDE_X, 3.02, s * (HW + .012)), ...frame(.56, .5, e * SIDE_X, 3.02, s * (ZI - .02), .03, .02));
      
      const sw = slide(`cab side window ${tag}`, [0, -.46, 0]); part(`cab side window glass ${tag}`, flat(.56, .5, e * SIDE_X, 3.02, s * (HW - .03), s > 0 ? 0 : PI), pane, sw, false); part(`cab side window rail ${tag}`, bx(.55, .022, .018, e * SIDE_X, 3.255, s * (HW - .03), .005), railM, sw);
      open({ name: `cab side window ${tag}`, kind: 'slide', seal: ['class 40 body', `cab wall ${tag}`, 'class 40 cab dado'], outline: [[e * (SIDE_X - .26), 2.79, s * HW], [e * (SIDE_X - .26), 3.24, s * HW], [e * (SIDE_X + .26), 3.24, s * HW], [e * (SIDE_X + .26), 2.79, s * HW]], eye: [e * (SIDE_X - .4), 3.3, s * 3.2], cabIn: [n, s] }); }
    for (const s of [1, -1]) fix(moss, raw(.008, .98, ZI - .34, e * (BULK + .018), FLOOR + .49, s * (ZI + .32) / 2), raw(.02, .03, ZI - .34, e * (BULK + .02), FLOOR + .99, s * (ZI + .32) / 2));
    // the engine-room door: on its hinges behind the bulkhead, opening into the engine room; a fire extinguisher beside it; the strip behind each open cab door (|z| > .5) stays empty
    { const name = `engine-room door ${n}`, g = hinge(name, [e * (BULK - .072), FLOOR, -.33], 'y', -e * 96);
      part(`engine-room door leaf ${n}`, [bx(.036, 1.905, .66, 0, .9655, .33, .01), ...[.018, -.018].flatMap(x => [bx(.012, .5, .46, x, 1.45, .33, .006), bx(.012, .5, .46, x, .6, .33, .006)])], deskM, g);
      part(`engine-room door knob ${n}`, [...[.07, -.07].map(x => new THREE.SphereGeometry(.028, 12, 8).translate(x, 1.02, .58)), new THREE.CylinderGeometry(.012, .012, .14, 8).rotateZ(PI / 2).translate(0, 1.02, .58)], brass, g);
      const x = e * (BULK + .014); open({ name, kind: 'hinge', axis: [0, 1, 0], outline: [[x, FLOOR + .02, -.29], [x, FLOOR + .02, .29], [x, DH - .02, .29], [x, DH - .02, -.29]], tol: .2, eye: [e * 7.3, 2.45, 0], inside: ENG }); }
    part(`fire extinguisher ${n}`, [new THREE.CylinderGeometry(.052, .052, .34, 20), new THREE.SphereGeometry(.052, 20, 8, 0, PI * 2, 0, PI / 2).translate(0, .17, 0)].map(g => g.translate(e * (BULK + .085), FLOOR + 1.0, -.45)), redM);
    fix(knobM, new THREE.CylinderGeometry(.018, .018, .05, 10).translate(e * (BULK + .085), FLOOR + 1.24, -.45), bx(.1, .014, .018, e * (BULK + .115), FLOOR + 1.27, -.45, .004), raw(.03, .03, .12, e * (BULK + .03), FLOOR + 1.05, -.45));
    // the driver's side: a desk with a sloping panel of four dials and two levers; the second man's side: a locker with a tea can, the handbrake wheel
    const DZ = ds * .62, DX = CAB_X - .07 - .15, DT = FLOOR + .84;
    part(`driver's desk ${n}`, [bx(.02, .82, 1.1, e * (DX - .13), FLOOR + .41, DZ, .006), bx(.02, .82, 1.1, e * (DX + .13), FLOOR + .41, DZ, .006), bx(.25, .82, .02, e * DX, FLOOR + .41, DZ + ds * .54, .006), raw(.25, .02, 1.08, e * DX, FLOOR + .03, DZ), bx(.33, .04, 1.16, e * (DX - .015), DT, DZ, .012), bx(.02, .56, .96, e * (DX - .145), FLOOR + .42, DZ, .008)], deskM);
    { const name = `desk cupboard ${n}`, z0 = DZ - ds * .55, g = hinge(name, [e * (DX + .125), FLOOR + .42, z0 - ds * .012], 'y', -ds * e * 100); part(`desk cupboard leaf ${n}`, [bx(.262, .78, .02, e * -.129, 0, 0, .006), bx(.16, .6, .01, e * -.13, 0, -ds * .012, .004)], deskM, g); part(`desk cupboard knob ${n}`, new THREE.SphereGeometry(.016, 10, 8).translate(e * -.225, .1, -ds * .028), brass, g);
      part(`air valves ${n}`, [0, 1, 2].flatMap(i => [new THREE.CylinderGeometry(.035, .035, .1, 14).translate(e * (DX - .07 + i * .07), FLOOR + .3 + i * .16, DZ - ds * .3), new THREE.TorusGeometry(.03, .007, 6, 14).translate(e * (DX - .07 + i * .07), FLOOR + .3 + i * .16, DZ - ds * .37)]), redM);
      part(`air pipes ${n}`, [-.08, 0, .08].map(d => G.tube([[e * (DX + d), FLOOR + .04, DZ - ds * .22], [e * (DX + d), FLOOR + .4, DZ - ds * .22], [e * (DX + d), FLOOR + .78, DZ - ds * .2]], .014, 7)), K.mats.copper); part(`flag roll ${n}`, [new THREE.CylinderGeometry(.03, .035, .5, 14).rotateX(.12).translate(e * (DX + .06), FLOOR + .3, DZ - ds * .46)], M.matte('#a8322a', .9));
      const x0 = e * (DX - .115), x1 = e * (DX + .115), y0 = FLOOR + .06, y1 = FLOOR + .79; open({ name, kind: 'hinge', axis: [0, 1, 0], outline: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], eye: [e * (DX - .55), FLOOR + .95, z0 - ds * .75], inside: [`air valves ${n}`, `air pipes ${n}`, `flag roll ${n}`, `driver's desk ${n}`] }); }
    const pg = new THREE.Group(); pg.name = `instrument panel ${n}`; pg.position.set(e * (DX + .03), DT + .19, DZ); pg.rotation.set(0, -fy, 0); pg.rotateX(-.32); group.add(pg);
    part(`panel box ${n}`, [bx(1.02, .34, .014, 0, 0, .053, .005), bx(1.02, .34, .014, 0, 0, -.053, .005), ...[1, -1].map(q => bx(.014, .34, .12, q * .503, 0, 0, .005)), bx(1.02, .014, .12, 0, -.163, 0, .005)], deskM, pg);
    { const name = `panel lid ${n}`, g = hinge(name, [0, .172, .062], 'x', 115, pg); part(`panel lid sheet ${n}`, bx(1.03, .016, .13, 0, .009, -.062, .006), deskM, g); part(`panel lid catch ${n}`, bx(.06, .014, .02, 0, .02, -.115, .004), brass, g);
      part(`dial backs ${n}`, [-.36, -.12, .12, .36].map(x => new THREE.CylinderGeometry(.078, .078, .05, 22).rotateX(PI / 2).translate(x, .06, .02)), steel, pg, false);
      part(`panel wires ${n}`, [-.36, -.12, .12, .36].flatMap(x => [-.03, .03].map(d => G.tube([[x + d, .07, -.008], [x + d * 1.4, .0, -.03], [x + d, -.09, -.02], [.44, -.13, -.02 + d * .3]], .008, 5))), M.matte('#b3392c', .6), pg, false);
      part(`panel terminals ${n}`, [bx(.9, .03, .03, 0, -.02, -.03, .006), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => raw(.03, .02, .02, -.4 + i * .08, .005, -.03))], brass, pg, false);
      pg.updateMatrix(); const q = (x, z) => V(x, .168, z).applyMatrix4(pg.matrix).toArray(); open({ name, kind: 'hinge', axis: V(1, 0, 0).transformDirection(pg.matrix).toArray(), outline: [q(-.47, -.042), q(.47, -.042), q(.47, .042), q(-.47, .042)], eye: [e * (DX + .07), 3.2, DZ], inside: [`dial backs ${n}`, `panel wires ${n}`, `panel terminals ${n}`, `panel box ${n}`] });
      fixed[`panel box ${n}`] = fixed[`instrument panel ${n}`] = "the instrument panel's case: its lid opens"; fixed[`panel switches ${n}`] = 'tumbler switches, moulded in one with their caps'; for (const i of [0, 1, 2, 3]) drawn[`dial ${n}${i}`] = 'the printed card of the dial'; }
    [[-.36, .35], [-.12, .62], [.12, .2], [.36, .5]].forEach(([x, v], i) => { part(`dial rim ${n}${i}`, new THREE.TorusGeometry(.085, .011, 8, 26).translate(x, .06, .066), brass, pg, false);
      part(`dial ${n}${i}`, new THREE.CircleGeometry(.082, 26).translate(x, .06, .064), new THREE.MeshStandardMaterial({ map: dialTex(v), roughness: .4 }), pg, false); });
    part(`panel switches ${n}`, [-.3, -.18, -.06, .06, .18, .3].map(x => new THREE.CylinderGeometry(.013, .015, .03, 10).rotateX(PI / 2).translate(x, -.1, .072)), knobM, pg, false);
    const lever = (name, z, mat) => { const g = turn(name, [e * (DX - .122), DT + .02, z], 'z', e * 40); open({ name, kind: 'turn', at: 'end', axis: [0, 0, 1], min: 30, seal: [name + ' base'] }); fixed[name + ' base'] = "the lever's socket, screwed to the desk";
      part(name + ' base', new THREE.CylinderGeometry(.05, .06, .05, 18).translate(e * (DX - .122), DT + .045, z), iron); part(name + ' arm', beam([0, .04, 0], [e * -.09, .2, 0], .022, .022, .006), steel, g); part(name + ' knob', new THREE.SphereGeometry(.032, 16, 10).translate(e * -.1, .215, 0), mat, g); };
    lever(`power lever ${n}`, DZ - .42, knobM); lever(`brake lever ${n}`, DZ + .42, redM);
    for (const [name, z] of [[`driver's seat ${n}`, DZ], [`second man's seat ${n}`, -DZ]]) { part(name, [bx(.38, .09, .42, e * 7.08, FLOOR + .675, z, .035), bx(.07, .44, .4, e * 6.915, FLOOR + .96, z, .03)], leather);
      fix(iron, new THREE.CylinderGeometry(.035, .035, .6, 14).translate(e * 7.08, FLOOR + .32, z), new THREE.CylinderGeometry(.15, .17, .03, 20).translate(e * 7.08, FLOOR + .016, z), bx(.03, .2, .05, e * 6.93, FLOOR + .72, z, .008)); }
    part(`footrest ${n}`, [bx(.26, .03, 1.0, e * 7.36, FLOOR + .245, DZ, .01), bx(.03, .24, .9, e * 7.47, FLOOR + .12, DZ, .01), bx(.26, .03, .5, e * 7.36, FLOOR + .245, -DZ, .01), bx(.03, .24, .44, e * 7.47, FLOOR + .12, -DZ, .01)], iron);
    const LZ = -ds * .79; part(`locker ${n}`, [bx(.02, .74, .5, e * (DX - .13), FLOOR + .37, LZ, .006), bx(.02, .74, .5, e * (DX + .13), FLOOR + .37, LZ, .006), ...[1, -1].map(q => bx(.25, .74, .02, e * DX, FLOOR + .37, LZ + q * .24, .006)), raw(.25, .02, .47, e * DX, FLOOR + .42, LZ), bx(.02, .52, .38, e * (DX - .145), FLOOR + .38, LZ, .008)], deskM);
    { const name = `locker lid ${n}`, g = hinge(name, [e * (DX + .128), FLOOR + .772, LZ], 'z', -e * 84); part(`locker lid top ${n}`, bx(.29, .026, .52, e * -.133, -.014, 0, .008), deskM, g); part(`locker lid catch ${n}`, bx(.018, .03, .08, e * -.285, -.02, 0, .004), brass, g);
      part(`lunch tin ${n}`, [bx(.16, .09, .2, e * (DX + .02), FLOOR + .48, LZ - .1, .015), bx(.17, .02, .21, e * (DX + .02), FLOOR + .53, LZ - .1, .008)], redM); part(`tea flask ${n}`, G.lathe([[0, 0], [.04, 0], [.04, .17], [.028, .19], [.028, .24], [0, .24]], 18).translate(e * (DX - .05), FLOOR + .432, LZ + .12), enamel); part(`rule book ${n}`, [bx(.15, .03, .11, e * (DX + .04), FLOOR + .45, LZ + .14, .004)], M.matte('#6b3a24', .7));
      const y = FLOOR + .74, a = e * (DX - .115), b = e * (DX + .115); open({ name, kind: 'hinge', axis: [0, 0, 1], outline: [[a, y, LZ - .22], [a, y, LZ + .22], [b, y, LZ + .22], [b, y, LZ - .22]], eye: [e * (DX - .25), 3.0, LZ], inside: [`lunch tin ${n}`, `tea flask ${n}`, `rule book ${n}`, `locker ${n}`] }); }
    const tc = [e * (CAB_X + .05), WS_B + .062, -ds * .95];
    part(`tea can ${n}`, [G.lathe([[0, 0], [.06, 0], [.062, .01], [.062, .13], [.045, .15], [.04, .155], [0, .16]], 22).translate(...tc), new THREE.TorusGeometry(.05, .005, 6, 18, PI).translate(tc[0], tc[1] + .14, tc[2])], enamel);
    const hw = [e * (CAB_X - .16), FLOOR + 1.28, -ds * .79], hb = turn(`handbrake wheel ${n}`, hw, 'x', 300); open({ name: hb.name, kind: 'turn', at: 'middle', axis: [1, 0, 0], min: 180 }); fix(iron, new THREE.CylinderGeometry(.02, .02, .08, 12).rotateZ(PI / 2).translate(hw[0] + e * .06, hw[1], hw[2]));
    part(`handbrake rim ${n}`, [new THREE.TorusGeometry(.17, .016, 8, 30).rotateY(PI / 2), ...[0, 1, 2].map(k => new THREE.CylinderGeometry(.011, .011, .33, 8).rotateX(k * PI / 3)), new THREE.CylinderGeometry(.03, .03, .07, 14).rotateZ(PI / 2), new THREE.CylinderGeometry(.012, .012, .09, 8).rotateZ(PI / 2).translate(-e * .045, .17, 0)], railM, hb);
    const px = e * (CAB_X - .1), pz = i => -ds * (1.09 + i * .06), PM = [M.copper(.3), steel, M.copper(.3)]; [0, 1, 2].forEach(i => fix(PM[i], G.tube([[px, FLOOR, pz(i)], [px, FLOOR + .6, pz(i)], [px, FLOOR + 1.3, pz(i)], [px, WS_B - .02, pz(i)]], .012, 8)));
    fix(brass, ...[0, 1, 2].map(i => new THREE.CylinderGeometry(.02, .02, .05, 12).translate(px, FLOOR + .9 + i * .09, pz(i))), ...[0, 1, 2].map(i => bx(.012, .014, .07, px - e * .025, FLOOR + .9 + i * .09, pz(i), .004)));
    part(`driver's coat ${n}`, G.lathe([[.1, 0], [.115, .02], [.105, .3], [.09, .5], [.06, .6], [.02, .64], [0, .645]], 18).scale(.62, 1, 1.25).translate(e * (BULK + .1), FLOOR + .98, .43), M.matte('#2c3550', .95)); fix(brass, new THREE.CylinderGeometry(.008, .008, .09, 8).rotateZ(PI / 2).translate(e * (BULK + .06), FLOOR + 1.63, .43));
    // the cab lamp in the ceiling and its light
    part(`cab lamp ${n}`, new THREE.SphereGeometry(.09, 20, 10, 0, PI * 2, PI / 2, PI / 2).scale(1, .55, 1).translate(e * 6.95, EAVE - .046, 0), cabLampM, group, false); fix(brass, new THREE.TorusGeometry(.092, .01, 8, 26).rotateX(PI / 2).translate(e * 6.95, EAVE - .05, 0));
    if (o.cabLights !== false) { const l = new THREE.PointLight(new THREE.Color(1, .84, .58), 1, 2.6, 1.6); l.name = `cab light ${n}`; l.position.set(e * 6.95, EAVE - .3, 0); group.add(l); lights.cab.push(l); }

    // ── the two cab doors of this end, their steps and grab rails, the number under the side window ──
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`, ry = s > 0 ? 0 : PI, at = x => e * x;
      // the leaf: a group whose origin is the hinge line (its rear edge), drawn from x = 0 outwards; green outside, cream inside, a droplight, a pull on both faces
      const leaf = new THREE.Group(); leaf.name = `cab door ${tag}`; leaf.position.set(at(HX), 0, s * HZ); group.add(leaf); doors[tag] = { leaf, dir: s * e };
      const y0 = FLOOR + .008, y1 = HEAD + .02, wy = 2.88, ww = .44, wh = .46, wx = LEAF_W / 2, hole = () => rect(new THREE.Path(), at(wx - ww / 2), wy - wh / 2, at(wx + ww / 2), wy + wh / 2);
      const outS = rect(new THREE.Shape(), 0, y0, at(LEAF_W), y1), inS = rect(new THREE.Shape(), at(.05), y0 + .05, at(LEAF_W - .05), y1 - .05); outS.holes.push(hole()); inS.holes.push(hole());
      const inner = -s * (LEAF_T / 2 + .003), outer = s * LEAF_T / 2;
      part(`cab door skin ${tag}`, panel(outS, LEAF_T, .008).translate(0, 0, -LEAF_T / 2), green, leaf); part(`cab door lining ${tag}`, panel(inS, .006, 0).translate(0, 0, inner - .003), cream, leaf);
      { const g = slide(`cab door window ${tag}`, [0, -.45, 0], leaf); part(`cab door glass ${tag}`, flat(ww, wh, at(wx), wy, 0, ry), pane, g, false); part(`cab door glass rail ${tag}`, bx(ww - .01, .02, .014, at(wx), wy + wh / 2 - .012, 0, .004), railM, g);
        const q = (x, y) => [at(HX + wx + x), y, s * HZ], a = ww / 2 - .02, b = wh / 2 - .02; open({ name: `cab door window ${tag}`, kind: 'slide', seal: [`cab door skin ${tag}`, `cab door lining ${tag}`, `cab door plate ${tag}`, `cab door trim ${tag}`, `cab door handle ${tag}`], outline: [q(-a, wy - b), q(-a, wy + b), q(a, wy + b), q(a, wy - b)], eye: [at(5.9), 3.2, s * 3.4], cabIn: [n, s] }); }
      part(`cab door trim ${tag}`, [...frame(ww, wh, at(wx), wy, outer, .028, .02), ...frame(ww, wh, at(wx), wy, inner, .028, .02)], rubber, leaf);
      part(`cab door plate ${tag}`, [raw(LEAF_W - .12, .22, .006, at(wx), y0 + .17, inner - s * .004), raw(LEAF_W - .1, .035, .01, at(wx), 2.1, inner - s * .004)], moss, leaf);
      part(`cab door hinges ${tag}`, [1.5, 2.2, 3.0].map(y => new THREE.CylinderGeometry(.012, .012, .14, 10).translate(0, y, inner - s * .006)), iron, leaf);
      const pull = (z0, d) => bar(at(.655), PULL[0], PULL[1], z0, z0 + d, .012, .02);
      part(`cab door handle ${tag}`, [pull(outer, s * .052), bx(.05, PULL[1] - PULL[0] + .06, .008, at(.655), (PULL[0] + PULL[1]) / 2, outer + s * .003, .003)], railM, leaf, false);
      part(`cab door inner pull ${tag}`, pull(inner, -s * .035), railM, leaf, false);
      grips.push({ name: `cab door handle ${tag}`, part: `cab door handle ${tag}`, kind: 'handle', at: [at(HX + .655), (PULL[0] + PULL[1]) / 2, s * (HZ + LEAF_T / 2 + .052)], note: 'the door pull, door shut: a hand closes round it and pushes the door in' });
      for (const h of [-1, 1]) { const hx = at(DOOR_X) + h * RAIL_DX, y = RAIL_Y, rl = part(`handle cab${n} ${s > 0 ? 'R' : 'L'}${h > 0 ? 'b' : 'a'}`, bar(hx, y[0], y[1], s * (HW - .005), s * RAIL_Z, .016, .03), railM, group, false);
        for (const q of y) fix(iron, bx(.06, .06, .012, hx, q, s * (HW + .004), .004));
        grips.push({ name: rl.name, part: rl.name, kind: 'handle', at: [hx, 1.95, s * RAIL_Z], note: `vertical grab rail beside the cab door, y ${y[0]}-${y[1]}: a hand closes round it` }); }
      for (const sy of STEPS) fix(iron, bx(.54, .035, .2, at(DOOR_X), sy - .0175, s * 1.345, .008));
      for (const hx of [-.255, .255]) fix(iron, bx(.03, SOLE - .02 - STEPS[0], .07, at(DOOR_X) + hx, (SOLE - .08 + STEPS[0] - .06) / 2, s * 1.3, .008));
      const cv = Lt.canvas(512, 128), c = cv.getContext('2d'); Lt.type(c, o.number || 'D326', 256, 64, { size: 84, maxW: 480, sp: 6, fill: '#efe6cf', line: 'rgba(0,0,0,.35)', lw: .03 });
      const nb = part(`number ${tag}`, flat(.62, .155, at(SIDE_X + .02), 2.5, s * (HW + .004), ry), new THREE.MeshStandardMaterial({ map: Lt.tex(cv), alphaTest: .5, roughness: .4 }), group, false); nb.renderOrder = 2;
      drawn[`number ${tag}`] = 'painted on the cab side'; fixed[`handle cab${n} ${s > 0 ? 'R' : 'L'}`] = 'grab rails, bolted on';
      const z = s * HW, xa = at(DOOR_X - DOOR_W / 2), xb = at(DOOR_X + DOOR_W / 2);
      opens.push({ name: `cab door ${tag}`, part: leaf.name, kind: 'hinge', axis: [0, 1, 0], min: 80, outline: [[xa, FLOOR + .014, z], [xb, FLOOR + .014, z], [xb, HEAD, z], [xa, HEAD, z]], eye: [at(5.7), 2.6, s * 4.0], cabIn: [n, s], set: k => set({ door: { [tag]: k } }) }); }
    const things = [`driver's seat ${n}`, `second man's seat ${n}`, `driver's desk ${n}`, `instrument panel ${n}`, `handbrake wheel ${n}`, `locker ${n}`, `tea can ${n}`, `power lever ${n}`, `brake lever ${n}`, `engine-room door ${n}`, `nose door ${n}`, `cab bulkhead ${n}`, `cab front wall ${n}`, `fire extinguisher ${n}`, `footrest ${n}`, `driver's coat ${n}`];
    for (const q of opens) if (q.cabIn && q.cabIn[0] === n) { q.inside = [...things, `cab wall ${n}${q.cabIn[1] > 0 ? 'L' : 'R'}`]; delete q.cabIn; }
    sections.push({ name: `cab ${n}`, box: [[Math.min(e * BULK, e * (CAB_X - .08)), FLOOR, -ZI], [Math.max(e * BULK, e * (CAB_X - .08)), EAVE - .05, ZI]], eye: [e * 6.75, 2.6, 0], parts: things });
    cab.push({ floorY: FLOOR, seat: V(e * 7.08, FLOOR + .72, DZ), seat2: V(e * 7.08, FLOOR + .72, -DZ), foot: FLOOR + .26, yaw: e > 0 ? 0 : PI, sill: { R: V(e * DOOR_X, FLOOR, HW - .05), L: V(e * DOOR_X, FLOOR, -HW + .05) }, steps: STEPS, stepZ: 1.345,
      rail: { x: [e * (DOOR_X - RAIL_DX), e * (DOOR_X + RAIL_DX)], z: RAIL_Z, y0: RAIL_Y[0], y1: RAIL_Y[1] }, head: HEAD });
  }

  // ── body sides between the cabs: eight louvre panels, each a leaf on its hinges over a hole, four engine-room windows a side (fixed lights), panel seams ──
  const panes = [];
  for (const s of [-1, 1]) { const z = s * (HW + .006), t = s > 0 ? 'R' : 'L';
    LOUVRES.forEach(([x, y, w, h], j) => { const name = `louvre panel ${j + 1}${t}`, d = j % 2 ? -1 : 1, g = hinge(name, [x - d * (w / 2 + .03), y, s * (HW + .032)], 'y', -d * s * 106), X = q => d * (w / 2 + .03) + q;
      part(`louvre slats ${j + 1}${t}`, Array.from({ length: 9 }, (_, i) => new THREE.BoxGeometry(w - .03, .108, .01).rotateX(-s * .5).translate(X(0), -h / 2 + .05 + i * .09, -s * .05)), grille, g);
      part(`louvre frame ${j + 1}${t}`, [...[1, -1].map(q => bx(w + .06, .05, .03, X(0), q * (h / 2 + .005), -s * .016, .008)), ...[1, -1].map(q => bx(.05, h + .06, .03, X(q * (w / 2 + .005)), 0, -s * .016, .008)), raw(.02, h - .02, .012, X(0), 0, -s * .108), raw(w - .04, .012, .05, X(0), h / 2 - .022, -s * .05), raw(w - .04, .012, .05, X(0), -h / 2 + .022, -s * .05)], green, g); part(`louvre filter ${j + 1}${t}`, new THREE.PlaneGeometry(w - .04, h - .05).translate(X(0), 0, -s * .084), K.mats.gauze, g, false); part(`louvre catch ${j + 1}${t}`, bx(.02, .09, .02, X(d * (w / 2 + .005)), 0, s * .008, .005), railM, g);
      const a = w / 2 - .02, b = h / 2 - .02, Z = s * HW; open({ name, kind: 'hinge', axis: [0, 1, 0], outline: [[x - a, y - b, Z], [x + a, y - b, Z], [x + a, y + b, Z], [x - a, y + b, Z]], eye: [x + d * .5, 2.8, s * 3.8], inside: ENG }); });
    for (const [x, y, w, h] of WINDOWS) { fix(rubber, ...frame(w, h, x, y, z + s * .012), ...frame(w - .02, h - .02, x, y, s * (DIM.ZI - .02), .03, .02)); panes.push(flat(w, h, x, y, s * (HW - .03), s > 0 ? 0 : PI)); }
    for (const x of [-5.9, -4.1, -2.3, 2.3, 4.1, 5.9]) fix(seamM, raw(.012, 2.1, .012, x, 2.3, z + s * .002)); }
  part('engine-room panes', panes, pane, group, false); fixed['engine-room panes'] = 'fixed lights in rubber';

  // ── underframe between the bogies (x within ±2.2): the fuel tank with straps and a filler, battery boxes, air reservoirs, pipe runs, cross-members ──
  fix(bogieM, bx(3.2, .62, 1.7, 0, .8, 0, .07));
  for (const s of [1, -1]) { const t = s > 0 ? 'R' : 'L', b = new THREE.Group(), L1 = .15; b.position.set(1.32, .88, s * .84); b.rotation.x = s * 1.34; group.add(b);
    part(`fuel neck ${t}`, [new THREE.CylinderGeometry(.062, .07, L1, 22, 1, true).translate(0, L1 / 2, 0), flip(new THREE.CylinderGeometry(.052, .052, L1, 22, 1, true)).translate(0, L1 / 2, 0), new THREE.RingGeometry(.052, .062, 22).rotateX(-PI / 2).translate(0, L1, 0), new THREE.CylinderGeometry(.1, .1, .02, 22).translate(0, .012, 0)], brass, b); part(`fuel strainer ${t}`, [-.03, 0, .03].flatMap(q => [raw(.1, .006, .006, 0, .085, q), raw(.006, .006, .1, q, .085, 0)]), steel, b); part(`fuel ${t}`, new THREE.CircleGeometry(.053, 20).rotateX(-PI / 2).translate(0, .024, 0), M.paint('#b06a2a', { rough: .08, coat: 1, deep: .9 }), b, false); drawn[`fuel ${t}`] = "the fuel's own surface";
    const name = `fuel cap ${t}`, g = hinge(name, [0, L1 + .004, s * .074], 'x', s * 125, b); part(`fuel cap top ${t}`, [new THREE.CylinderGeometry(.07, .07, .024, 22).translate(0, .014, -s * .074), new THREE.CylinderGeometry(.024, .024, .03, 10).translate(0, .036, -s * .074), raw(.04, .014, .05, 0, .01, -s * .012)], redM, g);
    b.updateMatrix(); const q = (x, z) => V(x, L1, z).applyMatrix4(b.matrix).toArray(), r = .035; open({ name, kind: 'hinge', axis: [1, 0, 0], outline: [q(-r, -r), q(r, -r), q(r, r), q(-r, r)], eye: V(0, .9, 0).applyMatrix4(b.matrix).toArray(), inside: [`fuel neck ${t}`, `fuel strainer ${t}`, `fuel ${t}`] }); }
  for (const x of [-1.1, 0, 1.1]) for (const sz of [-1, 1]) fix(iron, bx(.06, .66, .02, x, .8, sz * .86, .008));
  // four battery boxes: the outer face drops down on its bottom hinge; cells, terminals and straps inside
  for (const e of [1, -1]) for (const s of [1, -1]) { const t = `${e > 0 ? 1 : 2}${s > 0 ? 'R' : 'L'}`, x = e * 1.88, z = s * .82, zo = s * 1.134, name = `battery door ${t}`;
    part(`battery box ${t}`, [raw(.5, .02, .6, x, .65, z), raw(.5, .02, .6, x, 1.07, z), raw(.5, .42, .02, x, .86, s * .52), raw(.5, .06, .02, x, 1.05, zo), ...[1, -1].map(q => raw(.02, .42, .6, x + q * .24, .86, z))], bogieM); fix(iron, bx(.54, .04, .66, x, 1.09, z, .01));
    part(`battery cells ${t}`, [0, 1, 2].flatMap(i => [0, 1].map(j => bx(.135, .26, .22, x - .15 + i * .15, .8, s * (.95 - j * .25), .012))), knobM); part(`battery terminals ${t}`, [0, 1, 2].flatMap(i => [0, 1].flatMap(j => [-.035, .035].map(d => new THREE.CylinderGeometry(.012, .012, .04, 8).translate(x - .15 + i * .15 + d, .945, s * (.95 - j * .25))))), brass); part(`battery straps ${t}`, [0, 1].map(j => raw(.36, .012, .02, x, .962, s * (.95 - j * .25))), K.mats.copper);
    const g = hinge(name, [x, .642, zo], 'x', s * 112); part(`battery door sheet ${t}`, [bx(.5, .372, .02, 0, .188, 0, .006), bx(.36, .24, .012, 0, .188, s * .012, .005)], bogieM, g); part(`battery door catch ${t}`, [bx(.08, .02, .02, 0, .34, s * .022, .004)], railM, g);
    open({ name, kind: 'hinge', axis: [1, 0, 0], outline: [[x - .22, .67, zo], [x + .22, .67, zo], [x + .22, 1.0, zo], [x - .22, 1.0, zo]], eye: [x, 1.0, s * 2.6], inside: [`battery cells ${t}`, `battery terminals ${t}`, `battery straps ${t}`, `battery box ${t}`] }); }
  for (const sz of [-1, 1]) { fix(iron, new THREE.CylinderGeometry(.15, .15, 2.2, 16).rotateZ(PI / 2).translate(0, .34, sz * .55), new THREE.CylinderGeometry(.03, .03, 4.3, 8).rotateZ(PI / 2).translate(0, .52, sz * 1.0));
    for (const x of [-.7, .7]) fix(iron, bx(.05, .22, .34, x, .4, sz * .55, .01));
    for (const x of [-.8, .8]) fix(iron, raw(.03, .03, .17, x, .52, sz * .925));
    for (const x of [-1.62, 1.62]) fix(iron, raw(.03, .14, .03, x, .58, sz * 1.0)); }
  for (const x of [-2.15, -.55, .55, 2.15]) fix(black, bx(.12, .1, BW - .3, x, 1.08, 0, .02));

  // ── bogies: outside plate frames with an axlebox and leaf spring at every axle, three driven axles, the idling (pony) axle at the outer end ──
  const axles = [], bogies = [];
  for (const e of [1, -1]) { const c = 0, nb = e > 0 ? 1 : 2, bn = new Map(), fix = (mat, ...gs) => { if (!bn.has(mat)) bn.set(mat, []); bn.get(mat).push(...gs); };   // everything round the bogie's own centre, then placed there
    const bg = turn(`bogie ${nb}`, [e * BOG_C, 0, 0], 'y', 3); bogies.push(bg); open({ name: `bogie ${nb}`, kind: 'turn', at: 'middle', axis: [0, 1, 0], min: 2.5 });
    for (const s of [-1, 1]) { fix(bogieM, bogiePlate(e).translate(c, 0, s * (ZW + .2) - .04), bx(7.5, .07, .16, c, .99, s * (ZW + .2), .02));
      for (const ax of AX) { const x = c + e * ax; fix(iron, bx(.36, .34, .18, x, .6, s * (ZW + .23), .025), G.tube([[x - .34, .9, s * (ZW + .33)], [x - .1, .82, s * (ZW + .33)], [x + .1, .82, s * (ZW + .33)], [x + .34, .9, s * (ZW + .33)]], .035, 6));
        for (const k of [-1, 1]) fix(iron, new THREE.CylinderGeometry(.045, .045, .14, 10).translate(x + k * .34, .97, s * (ZW + .33))); } }
    fix(black, bx(1.0, .26, BW - .6, c, .96, 0, .03), new THREE.CylinderGeometry(.18, .18, .09, 24).translate(0, 1.12, 0)); for (const ex of [-e * 2.21, e * 3.85]) fix(bogieM, bx(.14, .3, 2 * (ZW + .2), c + ex, .78, 0, .03));
    for (const sz of [-1, 1]) fix(iron, bx(.05, .42, .14, c + e * 3.93, .38, sz * ZW, .015));
    AX.forEach((ax, k) => { const r = k === 3 ? RP : RD, a = new THREE.Group(); a.name = `axle ${e > 0 ? 1 : 2}${k}`; a.position.set(c + e * ax, r, 0); a.userData.r = r; bg.add(a); axles.push(a);
      part('wheel centres', [new THREE.CylinderGeometry(.065, .065, 1.52, 8).rotateX(PI / 2), ...[-1, 1].map(s => new THREE.CylinderGeometry(.13, .13, .05, 16).rotateX(PI / 2).translate(0, 0, s * (ZW + .07)))], iron, a);
      part('wheel discs', [-1, 1].map(s => new THREE.CylinderGeometry(r, r, .12, 32).rotateX(PI / 2).translate(0, 0, s * ZW)), black, a);
      part('wheel tyres', [-1, 1].flatMap(s => [new THREE.TorusGeometry(r - .014, .03, 8, 36).translate(0, 0, s * (ZW + .035)), new THREE.CylinderGeometry(.025, .025, .04, 8).rotateX(PI / 2).translate(r * .6, 0, s * (ZW + .06))]), steel, a); });
    for (const [mat, gs] of bn) part(`bogie ${mat === bogieM ? 'frame' : mat === black ? 'bolster' : 'springs and axleboxes'} ${nb}`, gs, mat, bg);
    movers[`wheels ${nb}`] = k => { for (const a of axles) if (a.parent === bg) a.rotation.z = -k * PI; }; open({ name: `wheels ${nb}`, part: `axle ${nb}0`, kind: 'turn', at: 'middle', axis: [0, 0, 1], min: 170 }); }

  const label = new Map([[green, 'green'], [roofM, 'roof trim'], [seamM, 'seams'], [black, 'black'], [iron, 'iron'], [bogieM, 'fuel tank'], [bufM, 'buffer heads'], [rubber, 'rubber'], [moss, 'cab dado'], [brass, 'brass'], [knobM, 'black fittings']]);
  for (const [mat, gs] of bins) part(`class 40 ${label.get(mat) || 'parts'}`, gs, mat);

  const st = { door: { '1R': 0, '1L': 0, '2R': 0, '2L': 0 }, open: {} }, c01 = v => Math.min(1, Math.max(0, +v));
  function set(p = {}) {
    if (p.wheel != null) for (const a of axles) a.rotation.z = -p.wheel * RD / a.userData.r;
    if (p.lit != null) lampW.emissiveIntensity = 3 * p.lit;
    if (p.door != null) for (const k in doors) { const v = typeof p.door === 'object' ? p.door[k] : p.door; if (v != null) { st.door[k] = c01(v); doors[k].leaf.rotation.y = doors[k].dir * SWING * st.door[k]; } }
    if (p.open != null) for (const q in p.open) { const k = c01(p.open[q]); if (/^cab door \d[RL]$/.test(q)) { set({ door: { [q.slice(9)]: k } }); continue; } if (!movers[q]) throw new Error(`class40: nothing named '${q}' opens`); st.open[q] = k; movers[q](k); }
    if (p.bogie != null) [p.bogie].flat().forEach((a, i, l) => { const v = Math.max(-.06, Math.min(.06, a)); bogies[i].rotation.y = v; if (l.length === 1) bogies[1].rotation.y = v; });
    if (p.fan != null) group.getObjectByName('radiator fan').rotation.y = p.fan;
    if (p.cabLight != null) { for (const l of lights.cab) l.intensity = 1.5 * p.cabLight; cabLampM.emissiveIntensity = 1.6 * p.cabLight; }
    if (p.roomLight != null) { for (const l of lights.room) l.intensity = 5 * p.roomLight; lampM.emissiveIntensity = 1.8 * p.roomLight; }
    if (p.noseLight != null) for (const l of lights.nose) l.intensity = 1.6 * p.noseLight;
    return api; }
  // the middle of a door's outer pull with the door k open (world)
  const pullAt = (tag, k) => { const d = doors[tag], e = tag[0] === '1' ? 1 : -1, q = tag[1] === 'R' ? 1 : -1; group.updateMatrixWorld(true);
    return group.localToWorld(V(e * .655, (PULL[0] + PULL[1]) / 2, q * (LEAF_T / 2 + .052)).applyAxisAngle(V(0, 1, 0), d.dir * SWING * c01(k)).add(d.leaf.position)); };
  const api = { group, set, grips, opens, cab, pullAt, sections, fixed, drawn, state: st,
    dims: { L: LOB, W: BW, H: ROOF, noseTop: NOSE_T, cabX: CAB_X, floorY: FLOOR, door: { x: DOOR_X, w: DOOR_W, y0: FLOOR, y1: HEAD }, inner: { x0: BULK, x1: CAB_X - .07, y0: FLOOR, y1: EAVE - .045, z: HW - SKIN } },
    anchors: { cabStep1: V(DOOR_X, STEPS[0], HW), cabStep2: V(-DOOR_X, STEPS[0], HW), buffer1: V(LOB / 2, 1.04, 0), buffer2: V(-LOB / 2, 1.04, 0), lookDoor1R: V(5.5, 2.55, 3.4) } };
  return set({ door: o.door ?? 0, cabLight: o.cabLight ?? 1, roomLight: o.roomLight ?? 1, noseLight: o.noseLight ?? 1 });
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js');
  const C = await build(ctx, { parent: ctx.scene }); C.group.position.set(0, L.RAIL_TOP, 0); TR.track(ctx, { x0: -16, x1: 16, ballast: true });
  const R = L.RAIL_TOP, look = { pos: [5.0, 2.7 + R, 4.6], look: [6.85, 2.25 + R, .5], fov: 42 };
  const at = (a, b, fov, names) => ({ pos: [a[0], a[1] + R, a[2]], look: [b[0], b[1] + R, b[2]], fov, set: () => C.set({ open: Object.fromEntries(names.map(n => [n, 1])) }) });
  const views = [{ pos: [15.5, 2.8, 5.2], look: [9.6, 2.2, 0], fov: 34 }, { pos: [DOOR_X + .6, 2.3, 5.0], look: [DOOR_X + .1, 2.1, 1.3], fov: 42 },
    { pos: [BOG_C + 6.5, 1.1, 4.6], look: [BOG_C - .4, .75, .9], fov: 36 },
    { pos: [17.5, 2.4, 1.6], look: [10, 1.9, 0], fov: 30, set: () => C.set({ lit: 1 }) },
    { ...look, set: () => C.set({ door: { '1R': .5 } }) }, { ...look, set: () => C.set({ door: { '1R': 1 } }) },
    { pos: [6.2, 2.75 + R, 2.05], look: [7.2, 2.2 + R, -.35], fov: 58, set: () => C.set({ door: { '1R': 1 } }) },
    { pos: [6.75, 3.05 + R, .55], look: [7.5, 2.2 + R, -.7], fov: 60, set: () => C.set({ door: { '1R': 1 } }) },
    // 15.. the whole inside: nose doors open, in the nose, the engine room from cab 1, its right gangway, the electrical compartment, the boiler, the roof hatch, the louvres, underneath
    at([13.2, 2.3, 1.3], [9.2, 2.0, 0], 34, ['gangway door 1R', 'gangway door 1L']), at([8.0, 2.35, .1], [9.6, 1.85, 0], 74, ['gangway door 1R', 'gangway door 1L', 'sand box lid 1R']), at([9.8, 2.2, 0], [7.4, 2.1, .1], 70, ['nose door 1']),
    at([6.6, 2.6, 0], [4.2, 2.35, 0], 62, ['engine-room door 1']), at([3.95, 2.75, .55], [.9, 2.1, .62], 66, ['crankcase door R']), at([-2.2, 2.6, .35], [-4.2, 2.1, .3], 70, ['cubicle door a', 'cubicle door b', 'boiler fire door', 'tool box lid', 'water filler cap']),
    at([-5.75, 2.5, .25], [-3.6, 2.0, -.6], 70, ['boiler fire door', 'tool box lid']), at([4.6, 7.0, 5.4], [1.5, 3.2, 0], 46, ['engine hatch R', 'engine hatch L']), at([-.2, 2.9, 4.4], [1.4, 2.3, 0], 48, ['louvre panel 2R', 'louvre panel 3R']), at([3.6, 1.3, 4.2], [1.6, .85, .9], 40, ['battery door 1R', 'fuel cap R']),
    at([7.0, 2.75, .15], [7.75, 2.1, -.3], 74, ['nose door 1', 'locker lid 1', 'panel lid 1', 'desk cupboard 1']), at([2.9, 4.9, 2.6], [4.62, 3.8, 0], 40, [])];
  const S = await showcase(ctx, C.group, { front: 'x', groundY: 0, views, onView: () => C.set({ lit: 0, door: 0, open: Object.fromEntries(C.opens.map(o => [o.name, 0])) }) });
  return { ...S, model: C.group, api: C, update(t) { S.update(t); } };
}
