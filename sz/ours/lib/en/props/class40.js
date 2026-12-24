// props/class40.js (Cons & Coins, on the Segment Zero engine): a British Railways English Electric Type 4 (later Class 40) DIESEL-ELECTRIC locomotive,
// the type that hauled the Glasgow–Euston TPO 'Up Special' stopped at Sears Crossing on 8 August 1963 (D326, later 40 126). Built for the model
// library's exact-type rule (sz/ours/models/MODELS.md) and WHOLE, to sz/ours/MODEL_STANDARD.md section 0: five sections a camera can go through (nose 1, cab 1, engine room,
// cab 2, nose 2), every door, hatch, lid, window that opens, wheel and lever on its own pivot. The engine room and the noses: props/class40_inside.js.
// Facts (Wikipedia 'British Rail Class 40', read 2026-12-14): 21.18 m long, 2.74 m wide, 3.91 m high, 1Co-Co1, driving wheels 1.143 m, idling (pony)
// wheels 0.914 m, wheelbase 18.67 m (outer axles), built 1958-1962, BR diesel green; D325-D344 had SPLIT headcode boxes, two characters either side of
// the central gangway doors (D326 is in that range). What works and how it moves: the control list, the text and the pictures of a Class 40 train-simulator manual
// (armstrongpowerhouse.com/free_download/manuals/APC40_Manual.pdf, RailRight / Armstrong Powerhouse, pages 6-16 and 23, read 2026-12-15; a simulator, not the maker's
// drawing), source 'M' in opens: the vacuum-braked cab (two brake valves, controller with power and reverser handles, master key, push buttons, AWS reset and sunflower, horn,
// foot pedal, wiper valves, the big handbrake wheel on the second man's side, the boiler console), the cab side window whose rear half slides, the door to the nose in the
// middle of the cab, the round light in the engine-room door, the big radiator grille with its shutters near cab 1, four small windows a side, the roof's hinged section, the
// edge grilles, split headcode boxes standing proud. 'W' = Wikipedia, 'C' = cfps.co.uk/history (gangway doors). 'A' = assumed, not in a source: what a machine of this kind
// must open to be served (crankcase and cubicle doors, filler caps, battery and sand boxes, valves, the side door), driven-axle spacing 2.13 m, the small yellow warning panel
// (option yellow, default on), every size, limits in degrees where no source gives them, three steps under each cab door and grab rails that start low (set out for the rig's
// reach, MODEL_STANDARD.md section 1.6). Not shown: the BR lion crest. Differs from the pictures: the grille stands .25 m nearer the cab, the cab roof is flatter.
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
// 12 door open, 13 inside from the doorway, 14 the driver's desk, 15-17 nose, 18-21 engine room, 22 roof hatch, 23 shutters and side door, 24 battery and fuel, 25 the second man's side, 26 edge grilles, 27 the rear bulkhead.
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as Lt from '../kit/letter.js';
import { engineRoom, noseRoom, roofOver, flip } from './class40_inside.js';
import { WALK } from './class40_walk.js';
const { THREE, G } = M;
const PI = Math.PI;
const LOB = 21.18, BODY_HL = 10.15, BW = 2.74, HW = BW / 2, SOLE = 1.12, EAVE = 3.5, ROOF = 3.91, NOSE_T = 2.78, CAB_X = 7.85, NOSE_X = 9.35;
const BOG_C = 6.06, AX = [-3.275, -1.145, .985, 3.275], RD = 1.143 / 2, RP = .914 / 2, ZW = L.GAUGE / 2 + .0425;   // outer axles at ±9.335: wheelbase 18.67 m
const DOOR_X = 6.6, DOOR_W = .72, SIDE_X = 7.42, SIDE_W = .66, SIDE_H = .54, SIDE_Y = 3.02;   // cab door (back of the cab) and the cab side window ahead of it
const SKIN = .06, BULK = 6.12, FLOOR = 1.24, HEAD = 3.22;   // side wall thickness, cab bulkhead face, cab floor top, top of the door opening
const LEAF_W = .76, LEAF_T = .044, HX = DOOR_X - LEAF_W / 2, HZ = HW - SKIN - .002 - LEAF_T / 2, SWING = 88 * Math.PI / 180;   // the leaf laps the opening by 2 cm all round, behind the wall; hinge line at its rear edge
const PULL = [1.5, 1.74], PULL_X = .625;   // the door's pull, low on the leaf: a man on the second step reaches it [A]
const STEPS = [.18, .53, .88], RAIL_DX = .46, RAIL_Z = HW + .074, RAIL_Y = [.99, 2.72];   // step tops and grab rails, set out for the rig: .35 m rises, a rail it can reach from the ballast
const WS_T = 3.42, WS_B = NOSE_T + .04, WS_D = .28;   // windscreen: top, bottom, how far its foot stands out

// nose profile (x, y) from the cab line out to the buffer beam; the centre section is a plain box section from -CAB_X to CAB_X
const NOSE = [[CAB_X, SOLE], [BODY_HL, SOLE], [BODY_HL, 1.95], [BODY_HL - .18, 2.42], [NOSE_X + .2, 2.72], [NOSE_X, NOSE_T], [CAB_X + WS_D, WS_B], [CAB_X, WS_B]];

// what class40_inside.js is built to: windows (x, y, w, h), the radiator grille and the side door cut through body and lining, the roof's holes, the nose's front face fx(y)
const WINDOWS = [5.3, 1.45, -2.8, -4.7].map(x => [x, 3.07, .46, .42]), GRILLE = [3.85, 2.33, 1.7, 1.62], SIDE_DOOR = [-.85, 2.26, .62, 1.72];
const DIM = { ZI: HW - SKIN, FLOOR, EAVE, ROOF, HW, CAB_X, BODY_HL, WS_B, windows: WINDOWS, grille: GRILLE, sideDoor: SIDE_DOOR, edge: [1.16, .145, -.87, -1.9, -3.0, -4.3], edgeW: .92, edgeZ: [1.0, 1.25], hatch: { x0: -.2, x1: 2.2, z: .58 }, fan: { x: 4.12, r: .5, h: .56 }, flue: { x: -4.9, z: -.45, h: .16 }, stacks: [2.92, -.92],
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
  return new THREE.ExtrudeGeometry(sh, { depth: .08, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 1, curveSegments: 8 });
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
// a rounded rectangle about (x, y); a ring of rubber round one
const rrect = (S, x, y, w, h, r) => { const a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2; S.moveTo(a + r, c); S.lineTo(b - r, c); S.quadraticCurveTo(b, c, b, c + r); S.lineTo(b, d - r); S.quadraticCurveTo(b, d, b - r, d); S.lineTo(a + r, d); S.quadraticCurveTo(a, d, a, d - r); S.lineTo(a, c + r); S.quadraticCurveTo(a, c, a + r, c); S.closePath(); return S; };
const gasket = (x, y, z, w, h, r, t = .035, d = .03) => { const sh = rrect(new THREE.Shape(), x, y, w + 2 * t, h + 2 * t, r + t * .7); sh.holes.push(rrect(new THREE.Path(), x, y, w - .01, h - .01, r)); return new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelOffset: -.006, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, z - d / 2); };
// a panel in the (x, y) plane with holes, its bevel kept inside the outline; z from 0 to t
const panel = (shape, t, bev = .01) => new THREE.ExtrudeGeometry(shape, { depth: t - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, bev);
// a round bar standing off a wall: straight out, a quarter bend of radius c, along y, and back (a line, an arc, a line: a spline through these points pinches the bend, r14)
const bar = (x, y0, y1, z0, z1, r, c) => { const sg = Math.sign(z1 - z0), zc = z1 - sg * c, P = [], T = [], put = (y, z, ty, tz) => { P.push(V(x, y, z)); T.push(V(0, ty, tz)); };
  put(y0, z0, 0, sg); for (let i = 0; i <= 5; i++) { const a = i * PI / 10, s = Math.sin(a), q = Math.cos(a); put(y0 + c * (1 - q), zc + sg * c * s, s, sg * q); }
  for (let i = 1; i < 5; i++) put(y0 + c + (y1 - y0 - 2 * c) * i / 5, z1, 1, 0);
  for (let i = 5; i >= 0; i--) { const a = i * PI / 10, s = Math.sin(a), q = Math.cos(a); put(y1 - c * (1 - q), zc + sg * c * s, s, -sg * q); } put(y1, z0, 0, -sg);
  const n = P.length - 1, cv = new THREE.Curve(); cv.getPointAt = (u, o = V(0, 0, 0)) => o.copy(P[Math.round(u * n)]); cv.getTangentAt = (u, o = V(0, 0, 0)) => o.copy(T[Math.round(u * n)]); return new THREE.TubeGeometry(cv, n, r, 9, false); };
// a tube through points, six segments a span (kit G.tube uses ten a point: too many for the hundred pipes in here)
const tube = (pts, r = .02, seg = 8, closed = false, ten = .5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), closed, 'catmullrom', ten), (pts.length - 1) * 6, r, seg, closed);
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
    lampW = new THREE.MeshStandardMaterial({ color: '#f3efe2', emissive: new THREE.Color('#ffe7a8'), emissiveIntensity: 0, roughness: .2 }), rubber = M.paint('#121315', { rough: .7, coat: .1 }), lineM = M.paint('#b9bfb8', { rough: .5, coat: .3 }), beamRed = M.paint('#8e1f1a', { rough: .5, coat: .3, deep: .8 });
  // the cab's own materials: warm cream walls over a moss-green dado, brown lino, leather seats, a grey-green desk [A]
  const cream = M.matte('#dccfa8', .72), moss = M.matte('#5f8069', .62), ceilM = M.matte('#f0ead8', .8), lino = M.wood({ col: '#8a5534', boards: 8, tile: 1.4, worn: .2, seed: 4 }), leather = M.matte('#6b3a24', .45),
    deskM = M.paint('#46584f', { rough: .42, coat: .5, deep: .8 }), brass = M.brass(.28), redM = M.paint('#c2281c', { rough: .35, coat: .8, deep: .85 }), knobM = M.matte('#16171a', .35), enamel = M.paint('#2f6f9a', { rough: .25, coat: 1, deep: .9 }),
    cabLampM = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffdf9e'), emissiveIntensity: 1.2, roughness: .3 }),
    pane = M.memo('c40pane', () => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: '#3a4c55', roughness: .06, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.3, opacity: .3, transparent: true, side: THREE.DoubleSide })));
  // everything fixed is collected per material and merged at the end (props/car.js, props/cab.js do the same); moving and named parts are meshes of their own
  const bins = new Map(), fix = (mat, ...gs) => { if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(...gs); };
  const bx = (w, h, d, x, y, z, r = .012, seg = r < .013 ? 1 : 2) => (r > .004 ? G.rbox(w, h, d, r, seg) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z), raw = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const flat = (w, h, x, y, z, ry, tilt = 0) => new THREE.PlaneGeometry(w, h).rotateX(-tilt).rotateY(ry).translate(x, y, z);
  const part = (name, geo, mat, par = group, cast = true) => { const m = new THREE.Mesh(Array.isArray(geo) ? G.merge(geo) : geo, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true; par.add(m); return m; };
  const frame = (w, h, x, y, z, t = .035, d = .03) => [bx(w + 2 * t - .01, t, d, x, y + h / 2 + t / 2, z, .008), bx(w + 2 * t - .01, t, d, x, y - h / 2 - t / 2, z, .008), bx(t, h, d, x + w / 2 + t / 2, y, z, .008), bx(t, h, d, x - w / 2 - t / 2, y, z, .008)];

  // whatever works: a group of its own at its pivot, moved by set({ open: { name: k } }); a hinge and a wheel turn about one axis, a pane slides
  const movers = {}, opens = [], sections = [], fixed = {}, drawn = {}, lights = { cab: [], room: [], nose: [] };
  const mover = (name, at, f, par = group) => { const g = new THREE.Group(); g.name = name; g.position.set(...at); par.add(g); movers[name] = k => f(g, k); return g; };
  const travel = {}, hinge = (name, at, axis, deg, par) => { travel[name] = { deg: Math.abs(deg) }; return mover(name, at, (g, k) => { g.rotation[axis] = deg * PI / 180 * k; }, par); }, turn = hinge,
    slide = (name, d, par, at = [0, 0, 0]) => { travel[name] = { m: Math.hypot(...d) }; return mover(name, at, (g, k) => g.position.set(at[0] + d[0] * k, at[1] + d[1] * k, at[2] + d[2] * k), par); };
  // motion: how the real part moves; limits: from shut (0) to its far end, degrees or metres; source: M, W, C or A (see the header)
  const MOTION = { hinge: 'swing', slide: 'slide', turn: 'rotate', push: 'push', soft: 'gather' };
  const open = o => { o.motion ??= MOTION[o.kind]; o.limits ??= travel[o.name]?.deg != null ? { deg: [0, travel[o.name].deg] } : { m: [0, +(travel[o.name]?.m ?? 0).toFixed(4)] }; o.source ??= 'A'; if (!o.set) o.set = k => set({ open: { [o.name]: k } }); if (!o.part) o.part = o.name; opens.push(o); return o; };
  const lampM = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: new THREE.Color('#ffdf9e'), emissiveIntensity: 1.6, roughness: .3 }), dialM = new THREE.MeshStandardMaterial({ map: dialTex(.45), roughness: .4 });
  const K = { group, part, tube, bx, raw, flat, rect, panel, beam, bar, hinge, turn, open, sections, fixed, drawn, lights, noseGeo, rrect, gasket, D: DIM, yellow: o.yellow !== false, roomLights: o.roomLights !== false,
    mats: { green, roof: roofM, iron, steel, brass, cream, moss, rubber, yellow: yellowM, desk: deskM, red: redM, knob: knobM, rail: railM, blue: enamel, lamp: lampM, dial: dialM, pane,
      copper: M.copper(.34), pale: M.matte('#c3cbb4', .7), door: M.paint('#46584f', { rough: .85, coat: 0, deep: .8 }), plate: M.paint('#6c6f70', { rough: .85, coat: 0, metal: .1, deep: .8 }), engine: M.paint('#7f9488', { rough: .42, coat: .55, deep: .82 }), radiator: M.paint('#3a3f42', { rough: .6, coat: .1 }),
      exhaust: M.rust(), boiler: M.paint('#8fa39a', { rough: .5, coat: .4, deep: .8 }), brick: M.matte('#a4583a', .9), timber: M.timber('#8a5a34'), sand: M.sandMat(), start: M.paint('#2f7a3c', { rough: .35, coat: .8, deep: .85 }), case: M.paint('#31503c', { rough: .45, coat: .5, deep: .8 }), rag: M.matte('#c9b48a', .95), water: M.paint('#2a5568', { rough: .08, coat: 1, deep: .9 }),
      grille, flame: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, .7) }), notice: new THREE.MeshStandardMaterial({ map: noticeTex(), roughness: .85 }),
      gauze: M.memo('c40gauze', () => ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .8, opacity: .45, transparent: true, side: THREE.DoubleSide }))) } };

  // ── body: one wall per side with real door, window and louvre openings, the underframe, the roof ──
  const wall = rect(new THREE.Shape(), -CAB_X, SOLE, CAB_X, EAVE);
  for (const e of [1, -1]) { wall.holes.push(rect(new THREE.Path(), e * (DOOR_X - DOOR_W / 2), FLOOR, e * (DOOR_X + DOOR_W / 2), HEAD)); wall.holes.push(rrect(new THREE.Path(), e * SIDE_X, SIDE_Y, SIDE_W, SIDE_H, .035)); }
  for (const [x, y, w, h] of WINDOWS) wall.holes.push(rrect(new THREE.Path(), x, y, w, h, .07)); for (const [x, y, w, h] of [GRILLE, SIDE_DOOR]) wall.holes.push(rect(new THREE.Path(), x - w / 2, y - h / 2, x + w / 2, y + h / 2));
  part('class 40 body', [panel(wall, SKIN, .012).translate(0, 0, HW - SKIN), panel(wall, SKIN, .012).translate(0, 0, -HW)], green);
  fix(black, raw(2 * BULK, .035, BW - 2 * SKIN, 0, FLOOR - .0475, 0));
  for (const e of [1, -1]) part(`cab roof ${e > 0 ? 1 : 2}`, roofGeo(e), roofM);
  const roofY = roofOver(K); engineRoom(K);
  for (const s of [-1, 1]) { fix(black, bx(2 * BODY_HL - .1, .16, .06, 0, SOLE - .02, s * (HW - .01), .02)); fix(lineM, bx(2 * CAB_X - .1, .045, .03, 0, EAVE - .03, s * (HW + .015), .008)); }

  const ENG = [...sections[0].parts, 'engine-room ironwork', 'engine-room steelwork', 'engine-room pipes', 'engine-room brass'], grips = [], cab = [], doors = {};
  for (const e of [1, -1]) {
    // ds: the driver's side, left of the way he looks
    const n = e > 0 ? 1 : 2, fy = e * PI / 2, ds = -e, CX = e * (BULK + CAB_X) / 2, CL = CAB_X - BULK;
    // ── windscreen: a real window between the nose top and the roof: posts, a header, a sill, cheek pieces, three panes in a pressed surround, wipers ──
    const foot = z => [e * (CAB_X + WS_D), WS_B + .02, z], top = z => [e * CAB_X, WS_T + .02, z], tilt = Math.atan2(WS_D, WS_T - WS_B);
    for (const z of [-(HW - .045), HW - .045]) fix(green, beam(foot(z), top(z), .07, .08));
    fix(green, bx(.12, .13, BW - .06, e * (CAB_X - .02), WS_T + .05, 0, .02)); fix(rubber, bx(.07, .045, BW - .12, e * (CAB_X + WS_D), WS_B + .03, 0, .01));
    for (const s of [-1, 1]) { const ck = new THREE.Shape(), q = [[CAB_X - .03, WS_B - .05], [CAB_X + WS_D + .035, WS_B - .05], [CAB_X + WS_D + .035, WS_B + .02], [CAB_X + .035, WS_T + .05], [CAB_X - .03, WS_T + .05]];
      q.forEach(([x, y], i) => i ? ck.lineTo(e * x, y) : ck.moveTo(e * x, y)); ck.closePath(); fix(green, panel(ck, .05, .008).translate(0, 0, s > 0 ? HW - .05 : -HW)); }
    { const L2 = Math.hypot(WS_D, WS_T - WS_B), sw = new THREE.Group(); sw.position.set(...foot(0)); sw.rotation.set(0, fy, 0); sw.rotateX(-tilt); group.add(sw);   // local frame: x across, y up the slope, z outwards
      const side = (S, q) => { const P = [[.5, .07], [1.2, .09], [1.22, .2], [1.04, .5], [.5, .57]].map(([x, y]) => [q * x, y]); P.forEach(([x, y], i) => { const [px, py] = P[(i + 4) % 5], [nx, ny] = P[(i + 1) % 5], c = (ax, ay) => { const l = Math.hypot(ax - x, ay - y), k = Math.min(.07, l * .4) / l; return [x + (ax - x) * k, y + (ay - y) * k]; }, A = c(px, py), B = c(nx, ny); i ? S.lineTo(...A) : S.moveTo(...A); S.quadraticCurveTo(x, y, ...B); }); S.closePath(); return S; }, mid = S => rrect(S, 0, .32, .86, .5, .08);
      const sh = rect(new THREE.Shape(), -1.3, -.03, 1.3, L2 + .03); sh.holes.push(side(new THREE.Path(), 1), side(new THREE.Path(), -1), mid(new THREE.Path()));
      part(`windscreen surround ${n}`, panel(sh, .04, .008).translate(0, 0, -.028), green, sw); part(`windscreen ${n}`, [side(new THREE.Shape(), 1), side(new THREE.Shape(), -1), mid(new THREE.Shape())].map(q => new THREE.ShapeGeometry(q, 6).translate(0, 0, -.008)), pane, sw, false);
      const ring = f => { const pts = f(new THREE.Shape()).getPoints(5).map(q => V(q.x, q.y, 0)); if (pts[0].distanceTo(pts[pts.length - 1]) < 1e-4) pts.pop(); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', .2), 44, .014, 5, true); }; part(`windscreen rubbers ${n}`, [q => side(q, 1), q => side(q, -1), mid].map(f => ring(f).translate(0, 0, .012)), rubber, sw, false);
      fixed[`windscreen ${n}`] = fixed[`windscreen surround ${n}`] = fixed[`windscreen rubbers ${n}`] = 'plate glass in rubber, pressed into the cab front'; }
    for (const s of [-1, 1]) { const t = `${n}${s > 0 ? 'R' : 'L'}`, b = new THREE.Group(), lx = -e * s * .28; b.position.set(e * (CAB_X + WS_D + .05), WS_B + .075, s * .56); b.rotation.set(0, fy, 0); b.rotateX(-tilt); group.add(b);
      const g = turn(`wiper ${t}`, [0, 0, 0], 'z', Math.sign(lx) * 45, b); part(`wiper arm ${t}`, [beam([0, 0, 0], [lx * .72, .3, 0], .012, .02, .004), beam([lx * .45, .16, -.012], [lx * .98, .44, -.012], .014, .014, .004), new THREE.CylinderGeometry(.02, .02, .03, 12).rotateX(PI / 2)], iron, g);
      b.updateMatrix(); open({ name: `wiper ${t}`, kind: 'turn', at: 'end', axis: V(0, 0, 1).transformDirection(b.matrix).toArray(), min: 40, motion: 'sweep', source: 'M', seal: [`windscreen rubbers ${n}`] }); }

    // ── nose front, upper slope: the two gangway doors in the middle (noseRoom) and a split headcode box (two characters) either side ──
    const ny = 2.19, nt = Math.atan2(.18, .47);
    const onSlope = (y, z) => { const g = new THREE.Group(); g.position.set(e * slopeX(y), y, z); g.rotation.set(0, fy, 0); g.rotateX(-nt); group.add(g); return g; };
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`, hg = onSlope(ny + .06, s * .7), hc = Lt.canvas(256, 128), hx = hc.getContext('2d'), code = o.headcode || '1M44';
      hx.fillStyle = '#0d0d0f'; hx.fillRect(0, 0, 256, 128); Lt.type(hx, s * e > 0 ? code.slice(0, 2) : code.slice(2), 128, 66, { font: 'Arial', weight: 700, size: 96, maxW: 220, sp: 10, fill: '#f4f1e8', line: 'rgba(0,0,0,0)', lw: 0, drop: 0, sheen: 0 });
      const pl = part(`headcode ${tag}`, new THREE.PlaneGeometry(.27, .2), new THREE.MeshStandardMaterial({ map: Lt.tex(hc), roughness: .5 }), hg, false); pl.position.z = .125; drawn[`headcode ${tag}`] = 'the printed roller blind behind its glass (option headcode sets another)';
      const bs = rrect(new THREE.Shape(), 0, 0, .42, .34, .05); bs.holes.push(rrect(new THREE.Path(), 0, 0, .28, .21, .03)); part(`headcode box ${tag}`, [new THREE.ExtrudeGeometry(bs, { depth: .2, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelOffset: -.012, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -.06), raw(.3, .23, .012, 0, 0, .114), bx(.36, .22, .14, 0, 0, -.18, .012)], o.yellow === 'full' ? yellowM : green, hg);
      part(`headcode glass ${tag}`, new THREE.PlaneGeometry(.28, .21).translate(0, 0, .142), pane, hg, false); part(`headcode rubber ${tag}`, gasket(0, 0, .155, .27, .2, .03, .016, .012), rubber, hg, false); }
    // the small yellow warning panel on the lower nose front ([A] 1963), marker lamps, buffer beam, buffers, coupling hook
    if (o.yellow !== false) part(`warning paint ${n}`, [-1, 1].map(s => bx(.006, .46, .17, e * (BODY_HL + .0435), 1.6, s * .455, .002)), yellowM, group, false);
    noseRoom(K, e);
    fix(beamRed, bx(.22, .42, 2.5, e * (BODY_HL + .02), .98, 0, .03)); for (const q of [-.42, .42]) fix(rubber, tube([[e * (BODY_HL + .13), 1.06, q], [e * (BODY_HL + .24), 1.0, q], [e * (BODY_HL + .24), .62, q * 1.1], [e * (BODY_HL + .15), .5, q * 1.15]], .024, 8)); fix(iron, ...[-.42, .42].map(q => bx(.08, .08, .08, e * (BODY_HL + .12), 1.07, q, .012)));
    for (const s of [-1, 1]) { fix(bufM, new THREE.CylinderGeometry(.19, .19, .08, 20).rotateZ(PI / 2).translate(e * (LOB / 2 - .04), 1.04, s * .87));
      fix(beamRed, new THREE.CylinderGeometry(.1, .12, .3, 18).rotateZ(PI / 2).translate(e * (BODY_HL + .25), 1.04, s * .87));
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
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`, ls = rect(new THREE.Shape(), e * 7.0, FLOOR, e * (CAB_X - .05), EAVE - .05); ls.holes.push(rrect(new THREE.Path(), e * SIDE_X, SIDE_Y, SIDE_W, SIDE_H, .035));
      part(`cab wall ${tag}`, [panel(ls, .014, 0).translate(0, 0, s > 0 ? ZI - .014 : -ZI), raw(.88, EAVE - .05 - HEAD - .03, .014, e * 6.56, (EAVE - .05 + HEAD + .03) / 2, s * (ZI - .007)), raw(.035, HI, .014, e * 6.14, FLOOR + HI / 2, s * (ZI - .007))], cream);
      fix(moss, raw(.79, .98, .008, e * 7.4, FLOOR + .49, s * (ZI - .018)), raw(.79, .03, .02, e * 7.4, FLOOR + .99, s * (ZI - .02)));
      fix(rubber, gasket(e * SIDE_X, SIDE_Y, s * (HW + .006), SIDE_W, SIDE_H, .035), gasket(e * SIDE_X, SIDE_Y, s * (ZI - .02), SIDE_W, SIDE_H, .035, .028, .016));
      // two panes in two grooves: the front one fixed, the rear one slides forward past it
      const hw = SIDE_W / 2, zf = s * (HW - .022), zr = s * (HW - .042), ry = s > 0 ? 0 : PI; part(`cab side light ${tag}`, flat(hw - .004, SIDE_H, e * (SIDE_X + hw / 2), SIDE_Y, zf, ry), pane, group, false); fix(railM, raw(.014, SIDE_H, .012, e * (SIDE_X + .006), SIDE_Y, zf), ...[1, -1].map(q => raw(SIDE_W - .06, .012, .045, e * SIDE_X, SIDE_Y + q * (SIDE_H / 2 - .004), s * (HW - .032))));
      const sw = slide(`cab side window ${tag}`, [e * (hw - .06), 0, 0]); part(`cab side window glass ${tag}`, flat(hw - .03, SIDE_H - .04, e * (SIDE_X - hw / 2 + .01), SIDE_Y, zr, ry), pane, sw, false); part(`cab side window stiles ${tag}`, [raw(.014, SIDE_H - .075, .008, e * (SIDE_X + .0), SIDE_Y, zr), raw(.014, SIDE_H - .075, .01, e * (SIDE_X - hw + .014), SIDE_Y, zr), bx(.03, .1, .018, e * (SIDE_X - hw + .05), SIDE_Y, zr - s * .012, .005)], railM, sw);
      open({ name: `cab side window ${tag}`, kind: 'slide', source: 'M', outline: [[e * (SIDE_X - hw + .04), SIDE_Y - .24, s * HW], [e * (SIDE_X - .04), SIDE_Y - .24, s * HW], [e * (SIDE_X - .04), SIDE_Y + .24, s * HW], [e * (SIDE_X - hw + .04), SIDE_Y + .24, s * HW]], eye: [e * (SIDE_X - .4), 3.3, s * 3.2], cabIn: [n, s] }); }
    for (const s of [1, -1]) fix(moss, raw(.008, .98, ZI - .34, e * (BULK + .018), FLOOR + .49, s * (ZI + .32) / 2), raw(.02, .03, ZI - .34, e * (BULK + .02), FLOOR + .99, s * (ZI + .32) / 2));
    // the engine-room door: on its hinges behind the bulkhead, opening into the engine room; a fire extinguisher beside it; the strip behind each open cab door (|z| > .5) stays empty
    { const name = `engine-room door ${n}`, g = hinge(name, [e * (BULK - .072), FLOOR, -.33], 'y', -e * 96);
      { const sh = rect(new THREE.Shape(), -.66, .013, 0, 1.918), PX = -.33, PY = 1.5; const h = new THREE.Path(); h.absarc(PX, PY, .11, 0, PI * 2, true); sh.holes.push(h); part(`engine-room door leaf ${n}`, [panel(sh, .036, .008).rotateY(PI / 2).translate(-.018, 0, 0), ...[.018, -.018].flatMap(x => [bx(.012, .62, .46, x, .62, .33, .006)])], K.mats.door, g);
        part(`engine-room door light ${n}`, new THREE.CircleGeometry(.112, 28).rotateY(PI / 2).translate(0, PY, .33), pane, g, false); part(`engine-room door light ring ${n}`, [.02, -.02].map(x => new THREE.TorusGeometry(.115, .012, 6, 26).rotateY(PI / 2).translate(x, PY, .33)), steel, g, false);
        const cv = Lt.canvas(256, 64), c = cv.getContext('2d'); c.fillStyle = '#eee8d8'; c.fillRect(0, 0, 256, 64); Lt.type(c, 'NO SMOKING', 128, 33, { font: 'Arial', weight: 700, size: 34, maxW: 236, sp: 2, fill: '#a3271e', line: 'rgba(0,0,0,0)', lw: 0, drop: 0, sheen: 0 }); part(`no smoking plate ${n}`, new THREE.PlaneGeometry(.3, .075).rotateY(e * PI / 2).translate(e * .0195, 1.27, .33), new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: .5 }), g, false); drawn[`no smoking plate ${n}`] = 'a painted plate'; }
      part(`engine-room door hinges ${n}`, [.25, 1.0, 1.7].map(y => new THREE.CylinderGeometry(.0205, .0205, .09, 14).translate(0, y, 0)), iron, g); part(`engine-room door knob ${n}`, [...[.07, -.07].map(x => new THREE.SphereGeometry(.028, 12, 8).translate(x, 1.02, .58)), new THREE.CylinderGeometry(.012, .012, .14, 8).rotateZ(PI / 2).translate(0, 1.02, .58)], brass, g);
      const x = e * (BULK + .014); open({ name, kind: 'hinge', source: 'M', axis: [0, 1, 0], outline: [[x, FLOOR + .02, -.29], [x, FLOOR + .02, .29], [x, DH - .02, .29], [x, DH - .02, -.29]], tol: .2, eye: [e * 7.3, 2.45, 0], inside: ENG }); }
    part(`fire extinguisher ${n}`, [new THREE.CylinderGeometry(.052, .052, .34, 20), new THREE.SphereGeometry(.052, 20, 8, 0, PI * 2, 0, PI / 2).translate(0, .17, 0)].map(g => g.translate(e * (BULK + .085), FLOOR + .62, e * -.46)), redM);
    fix(knobM, new THREE.CylinderGeometry(.018, .018, .05, 10).translate(e * (BULK + .085), FLOOR + 1.24, -.45), bx(.1, .014, .018, e * (BULK + .115), FLOOR + 1.27, -.45, .004), raw(.03, .03, .12, e * (BULK + .03), FLOOR + 1.05, -.45));
    // ── the driver's side, on his left hand the two brake valves, on his right the controller: the vacuum-braked cab of the manual ──
    const DZ = ds * .62, DX = CAB_X - .07 - .15, DT = FLOOR + .84, FW = CAB_X - .067, E = x => e * x;   // FW: the cab's face of the front wall
    part(`driver's desk ${n}`, [bx(.02, .82, 1.1, E(DX - .13), FLOOR + .41, DZ, .006), bx(.02, .82, 1.1, E(DX + .13), FLOOR + .41, DZ, .006), ...[1, -1].map(q => bx(.25, .82, .02, E(DX), FLOOR + .41, DZ + q * .54, .006)), raw(.25, .02, 1.08, E(DX), FLOOR + .03, DZ), bx(.33, .04, 1.16, E(DX - .015), DT, DZ, .012), bx(.02, .56, .96, E(DX - .145), FLOOR + .42, DZ, .008),
      bx(.32, .04, .25, E(DX - .29), DT - .06, ds * 1.155, .012), bx(.04, .5, .2, E(DX - .2), DT - .33, ds * 1.155, .008)], deskM);
    // a brake valve or controller: a drum with a slot under its cap; the handle in the slot turns about the drum's axis
    const sweep = (name, x, y, z, r, h, L, from, to, o2 = {}) => { const base = `${name.replace(/lever/, 'drum')}`; part(base, [new THREE.CylinderGeometry(r, r * 1.04, h, 26).translate(E(x), y + h / 2, z), new THREE.CylinderGeometry(r * 1.18, r * 1.2, .012, 26).translate(E(x), y + .006, z), new THREE.CylinderGeometry(r * .6, r * .6, .04, 18).translate(E(x), y + h + .015, z), G.lathe([[0, .034], [r * .8, .034], [r * 1.03, .03], [r * 1.03, .002], [0, .002]].reverse(), 26).translate(E(x), y + h + .028, z)], o2.body || iron);
      const cv = Lt.canvas(128, 128), c = cv.getContext('2d'); c.fillStyle = '#25282b'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#d9d6cc'; c.lineWidth = 4; for (let i = 0; i <= 6; i++) { const q = -PI / 2 + (i - 3) * .32; c.beginPath(); c.moveTo(64 + 34 * Math.cos(q), 64 + 34 * Math.sin(q)); c.lineTo(64 + 50 * Math.cos(q), 64 + 50 * Math.sin(q)); c.stroke(); } part(`${base} plate`, new THREE.CircleGeometry(r * .78, 24).rotateX(-PI / 2).rotateY(e * PI / 2).translate(E(x), y + h + .0635, z), new THREE.MeshStandardMaterial({ map: M.memo('c40notches', () => Lt.tex(cv)), roughness: .4 }), group, false); drawn[`${base} plate`] = 'the engraved notches';
      const g = turn(name, [E(x), y + h + .014, z], 'y', to - from), q = from * PI / 180, D3 = k => [-e * k * Math.cos(q), 0, e * k * Math.sin(q)], P0 = D3(r * .62), P1 = D3(L); if (o2.ball) { const up = L * .3; P1[1] = up; part(`${name} arm`, tube([P0, D3(r * 1.15), P1], .009, 8, false, .3), brass, g); part(`${name} knob`, new THREE.SphereGeometry(o2.ball, 14, 9).translate(...P1), knobM, g); g.userData.grip = { a: D3(r * 1.15), b: P1 }; }
      else { part(`${name} arm`, beam(P0, P1, .018, .024, .006), steel, g); part(`${name} grip`, G.lathe([[0, .012], [.013, .01], [.0155, -.02], [.014, -.09], [.0165, -.112], [.01, -.122], [0, -.124]].reverse(), 16).translate(...P1), knobM, g); g.userData.grip = { a: [P1[0], 0, P1[2]], b: [P1[0], -.12, P1[2]] }; }
      open({ name, kind: 'turn', at: 'end', motion: 'lever', axis: [0, 1, 0], min: 30, source: 'M', seal: [base] }); };
    sweep(`straight air brake lever ${n}`, DX - .3, DT - .04, ds * 1.17, .045, .1, .115, 0, 62, { body: steel }); sweep(`brake lever ${n}`, DX - .03, DT + .02, ds * 1.07, .078, .2, .17, -14, 58);
    part(`controller ${n}`, [bx(.29, .05, .34, E(DX - .02), DT + .04, ds * .225, .014)], iron); sweep(`power lever ${n}`, DX + .03, DT + .062, ds * .155, .062, .11, .2, -18, 57, { ball: .024, body: steel }); sweep(`reverser lever ${n}`, DX - .075, DT + .062, ds * .305, .046, .05, .105, -36, 36, { ball: .017, body: steel });
    { const name = `master key ${n}`, y = DT + .022, g = turn(name, [E(DX - .14), y, ds * .45], 'y', 90); part(`master key barrel ${n}`, new THREE.CylinderGeometry(.015, .017, .014, 18).translate(E(DX - .14), y + .005, ds * .45), brass); part(`master key bow ${n}`, [new THREE.CylinderGeometry(.005, .005, .026, 8).translate(0, .022, 0), bx(.034, .026, .006, 0, .046, 0, .003)], steel, g); open({ name, kind: 'turn', at: 'middle', motion: 'key', axis: [0, 1, 0], min: 80, source: 'M', seal: [`master key barrel ${n}`] }); }
    // the instrument panel: five dials (speed and current over brake pipe, vacuum and cylinder), closed all round, leaning back
    const pg = new THREE.Group(); pg.name = `instrument panel ${n}`; pg.position.set(E(DX + .03), DT + .195, ds * .69); pg.rotation.set(0, -fy, 0); pg.rotateX(-.3); group.add(pg); fixed[`master key barrel ${n}`] = 'the lock the key turns in'; fixed[`button plate ${n}`] = 'the plate the buttons sit in'; fixed[`instrument panel ${n}`] = 'the gauges in their housing, screwed down';
    { const sh = new THREE.Shape(), q = [[-.3, -.175], [.3, -.175], [.3, -.02], [.215, .175], [-.215, .175], [-.3, -.02]], sh2 = new THREE.Shape(); q.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); q.forEach(([x, y], i) => i ? sh2.lineTo(x * .91, y * .9) : sh2.moveTo(x * .91, y * .9)); sh.closePath(); sh2.closePath(); part(`panel box ${n}`, panel(sh, .11, .014).translate(0, 0, -.055), iron, pg); part(`panel face ${n}`, panel(sh2, .012, .003).translate(0, 0, .05), deskM, pg); }
    [[-.095, .085, .07, .35], [.095, .085, .07, .55], [-.19, -.085, .058, .2], [0, -.085, .058, .5], [.19, -.085, .058, .4]].forEach(([x, y, r, v], i) => { part(`dial rim ${n}${i}`, new THREE.TorusGeometry(r, .009, 6, 22).translate(x, y, .066), knobM, pg, false); part(`dial ${n}${i}`, new THREE.CircleGeometry(r - .002, 26).translate(x, y, .065), new THREE.MeshStandardMaterial({ map: dialTex(v), roughness: .4 }), pg, false); drawn[`dial ${n}${i}`] = 'the printed card of the dial'; });
    // on the front wall: warning lamps and dimmer, push buttons, the AWS bell with its reset and its sunflower, wiper valves and motors
    const onFW = (w, h, y, z, t, mat, name) => part(name, bx(t, h, w, E(FW - t / 2 + .002), y, z, .004), mat), knob = (name, y, z, deg, o2 = {}) => { const g = turn(name, [E(FW - (o2.out ?? .02)), y, z], 'x', deg); part(`${name} cap`, [new THREE.CylinderGeometry(.014, .017, .018, 18).rotateZ(PI / 2), bx(.012, .034, .008, E(-.012), 0, 0, .003)], knobM, g); part(`${name} mark`, raw(.002, .012, .003, E(-.0185), .009, 0), cream, g, false); open({ name, kind: 'turn', at: 'middle', motion: 'knob', axis: [1, 0, 0], min: 40, source: 'M', ...o2.open }); },
      push = (name, y, z, r, mat, out = .022, src = 'M') => { const g = slide(name, [E(.008), 0, 0], group, [E(FW - out), y, z]); part(`${name} cap`, [new THREE.CylinderGeometry(r, r, .024, 18).rotateZ(PI / 2)], mat, g); part(`${name} rim`.replace('button', 'push'), new THREE.TorusGeometry(r + .006, .005, 6, 20).rotateY(PI / 2).translate(E(FW - out + .004), y, z), steel, group, false); open({ name, kind: 'push', axis: [e, 0, 0], source: src, seal: [`button plate ${n}`, `cab front wall ${n}`, `AWS bell ${n}`] }); },
      flick = (name, y, z) => { const g = turn(name, [E(FW - .014), y, z], 'z', e * 50); part(`${name} toggle`, [new THREE.CylinderGeometry(.0035, .0055, .036, 10).translate(0, .018, 0).rotateZ(e * (PI / 2 - .44)), new THREE.SphereGeometry(.006, 10, 8).translate(0, .036, 0).rotateZ(e * (PI / 2 - .44))], steel, g); part(`${name} nut`.replace('switch', 'flick'), new THREE.CylinderGeometry(.013, .013, .008, 6).rotateZ(PI / 2).translate(E(FW - .006), y, z), steel, group, false); open({ name, kind: 'turn', at: 'end', motion: 'flip', axis: [0, 0, 1], min: 35, source: 'M', seal: [`${name} nut`.replace('switch', 'flick')] }); };
    onFW(.4, .075, 2.585, ds * .66, .018, knobM, `warning lamps plate ${n}`); for (const [i, c] of [[0, '#d4281c'], [1, '#3a7fd0']]) part(`warning lamp ${n}${i}`, new THREE.SphereGeometry(.012, 14, 8).translate(E(FW - .018), 2.585, ds * (.6 + i * .12)), new THREE.MeshStandardMaterial({ color: c, emissive: new THREE.Color(c), emissiveIntensity: .5, roughness: .25 }), group, false);
    knob(`gauge dimmer ${n}`, 2.585, ds * .4, 270);
    onFW(.25, .2, 2.45, ds * .17, .008, deskM, `button plate ${n}`); push(`sander button ${n}`, 2.495, ds * .235, .012, knobM); push(`engine start button ${n}`, 2.495, ds * .105, .014, K.mats.start); push(`engine stop button ${n}`, 2.41, ds * .105, .014, redM); push(`far horn button ${n}`, 2.41, ds * .235, .012, knobM);
    part(`AWS bell ${n}`, [new THREE.SphereGeometry(.06, 24, 12, 0, PI * 2, 0, PI / 2).scale(1, .6, 1).rotateZ(e * PI / 2).translate(E(FW), 2.68, ds * .27)], steel); push(`AWS reset button ${n}`, 2.68, ds * .27, .011, redM, .046);
    { const y = 2.69, z = ds * .115, name = `AWS sunflower ${n}`, x = FW - .052; part(`sunflower case ${n}`, [bx(.05, .13, .14, E(FW - .024), y, z, .01), new THREE.TorusGeometry(.05, .008, 8, 28).rotateY(PI / 2).translate(E(x), y, z), new THREE.CylinderGeometry(.049, .049, .003, 28).rotateZ(PI / 2).translate(E(x + .002), y, z)], K.mats.case);
      const petals = (x0, mat, nm, par) => part(nm, Array.from({ length: 8 }, (_, i) => { const sh = new THREE.Shape(); sh.absarc(0, 0, .046, i * PI / 4, i * PI / 4 + PI / 8, false); sh.absarc(0, 0, .012, i * PI / 4 + PI / 8, i * PI / 4, true); sh.closePath(); return new THREE.ExtrudeGeometry(sh, { depth: .0022, bevelEnabled: false, curveSegments: 4 }).rotateY(PI / 2).translate(x0, 0, 0); }), mat, par, false);
      const g = turn(name, [E(x), y, z], 'x', 22.5); petals(E(-.002) - .0006, yellowM, `${name} petals`, g); const mk = petals(E(-.005) - .0006, knobM, `sunflower mask ${n}`, group); mk.position.set(E(x), y, z); open({ name, kind: 'turn', at: 'middle', motion: 'indicator', axis: [1, 0, 0], min: 20, source: 'M' }); }
    const wiperAt = (who, z) => { knob(`${who} wiper valve ${n}`, 2.71, z, 90); part(`${who} wiper motor ${n}`, [new THREE.CylinderGeometry(.026, .026, .2, 18).rotateX(PI / 2).translate(E(FW - .035), 2.775, z - Math.sign(z) * .22), ...[1, -1].map(q => new THREE.CylinderGeometry(.031, .031, .022, 18).rotateX(PI / 2).translate(E(FW - .035), 2.775, z - Math.sign(z) * .22 + q * .09)), bx(.04, .045, .06, E(FW - .035), 2.8, z - Math.sign(z) * .22, .008)], steel); fixed[`${who} wiper motor ${n}`] = 'the air motor behind the wiper'; };
    wiperAt("driver's", ds * 1.12); wiperAt("second man's", -ds * 1.16);
    { const name = `horn lever ${n}`, g = turn(name, [E(DX - .165), DT - .03, ds * .42], 'z', -e * 24); part(`${name} arm`, tube([[0, 0, 0], [E(-.012), -.07, 0], [E(-.03), -.15, 0]], .008, 8), steel, g); part(`${name} knob`, new THREE.SphereGeometry(.015, 14, 10).translate(E(-.031), -.158, 0), knobM, g); part(`horn pivot ${n}`, bx(.03, .03, .04, E(DX - .15), DT - .03, ds * .42 + ds * .03, .006), iron); open({ name, kind: 'turn', at: 'end', motion: 'lever', axis: [0, 0, 1], min: 15, source: 'M', seal: [`horn pivot ${n}`] }); }
    // the dead man's pedal on the driver's footrest: hinged at the front, held down by his foot
    { const name = `foot pedal ${n}`, g = turn(name, [E(7.485), FLOOR + .275, DZ], 'z', e * 9); part(`foot pedal plate ${n}`, [bx(.23, .012, .36, 0, 0, 0, .004), ...[-3, -2, -1, 0, 1, 2, 3].map(i => raw(.2, .005, .012, 0, .008, i * .045))].map(q => q.translate(E(-.118), .003, 0).rotateZ(-e * .19)), steel, g); part(`foot pedal pin ${n}`.replace('pedal', 'plate'), new THREE.CylinderGeometry(.008, .008, .4, 10).rotateX(PI / 2).translate(E(7.485), FLOOR + .275, DZ), iron); open({ name, kind: 'turn', at: 'end', motion: 'pedal', axis: [0, 0, 1], min: 7, source: 'M', seal: [`foot plate pin ${n}`] }); }

    // ── the second man's side: the boiler console, switches, the big handbrake wheel on its slanting column ──
    for (const [i, t] of ['nose light switch', 'cab heater switch', 'demister switch'].entries()) flick(`${t} ${n}`, 2.66 - i * .075, -ds * .535); onFW(.05, .25, 2.585, -ds * .535, .005, deskM, `flick plate ${n}`);
    { const cg = new THREE.Group(); cg.position.set(E(FW - .006), 2.36, -ds * .8); cg.rotation.set(0, -fy, 0); group.add(cg); const sh = new THREE.Shape(); [[-.2, -.15], [.2, -.15], [.2, .05], [.085, .18], [-.085, .18], [-.2, .05]].forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath(); part(`boiler console ${n}`, panel(sh, .13, .016), iron, cg);
      [[-.115, .3], [.115, .7]].forEach(([x, v], i) => { part(`boiler gauge rim ${n}${i}`, new THREE.TorusGeometry(.058, .009, 8, 26).translate(x, -.05, .13), knobM, cg, false); part(`boiler gauge ${n}${i}`, new THREE.CircleGeometry(.056, 26).translate(x, -.05, .1325), new THREE.MeshStandardMaterial({ map: dialTex(v), roughness: .4 }), cg, false); drawn[`boiler gauge ${n}${i}`] = 'the printed card of the dial'; });
      knob(`boiler switch ${n}`, 2.36 - .05, -ds * .8, 120, { out: .148 }); }
    push(`boiler stop button ${n}`, 2.7, -ds * .68, .013, redM); part(`fire extinguisher cover ${n}`, [new THREE.CylinderGeometry(.058, .058, .012, 28).rotateZ(PI / 2).translate(E(FW - .004), 2.68, -ds * .86), new THREE.TorusGeometry(.058, .005, 6, 28).rotateY(PI / 2).translate(E(FW - .01), 2.68, -ds * .86)], steel);
    { const cv = Lt.canvas(128, 128), c = cv.getContext('2d'); c.fillStyle = '#a3271e'; c.fillRect(0, 0, 128, 128); for (const [t, y] of [['FIRE', 50], ['PULL', 84]]) Lt.type(c, t, 64, y, { font: 'Arial', weight: 700, size: 34, maxW: 100, sp: 1, fill: '#f3eee0', line: 'rgba(0,0,0,0)', lw: 0, drop: 0, sheen: 0 });
      part(`fire extinguisher label ${n}`, new THREE.CircleGeometry(.053, 28).rotateY(-e * PI / 2).translate(E(FW - .0125), 2.68, -ds * .86), new THREE.MeshStandardMaterial({ map: Lt.tex(cv), roughness: .7 }), group, false); drawn[`fire extinguisher label ${n}`] = 'a painted plate'; fixed[`fire extinguisher cover ${n}`] = 'a break-glass cover'; }
    { const name = `handbrake wheel ${n}`, at = [E(7.47), 2.02, -ds * .93], ph = .42, tg = new THREE.Group(); tg.position.set(...at); tg.rotation.z = e > 0 ? -ph : PI + ph; group.add(tg); const g = turn(name, [0, 0, 0], 'x', 300, tg), R2 = .2;   // local x: from the man's hands along the column to the wall
      part(`handbrake rim ${n}`, [new THREE.TorusGeometry(R2, .016, 7, 32).rotateY(PI / 2), new THREE.CylinderGeometry(.036, .042, .05, 20).rotateZ(PI / 2), ...[0, 1, 2, 3].map(k => tube([[0, .03, 0], [.012, .09, .022], [.008, .15, .012], [0, R2, 0]], .011, 6).rotateX(k * PI / 2))], knobM, g); part(`handbrake column ${n}`, [new THREE.CylinderGeometry(.024, .024, .28, 16).rotateZ(PI / 2).translate(.17, 0, 0), new THREE.CylinderGeometry(.04, .05, .05, 18).rotateZ(PI / 2).translate(.2, 0, 0)], iron, tg); fix(iron, bx(.06, .2, .16, E(FW - .02), 1.94, -ds * .93, .012));
      open({ name, kind: 'turn', at: 'middle', motion: 'wheel', axis: [E(Math.cos(ph)), -Math.sin(ph), 0], min: 180, source: 'M' }); // the indicator beside the wheel: a framed card with five marks and a red pointer
      { const z = -ds * 1.07, y = 2.06; onFW(.17, .08, y, z, .016, iron, `brake indicator ${n}`); fix(cream, bx(.006, .054, .144, E(FW - .015), y, z, .002)); fix(knobM, ...[-2, -1, 0, 1, 2].map(i => raw(.003, .02, .005, E(FW - .019), y + .014, z + i * .03))); fix(redM, raw(.005, .036, .008, E(FW - .02), y - .004, z + .03)); } }
    { const name = `vacuum release valve ${n}`, g = turn(name, [E(7.46), FLOOR + .5, -ds * (ZI - .075)], 'z', 90), z = -ds * (ZI - .075); part(`${name} tee`, [bx(.11, .016, .018, 0, 0, 0, .005), new THREE.CylinderGeometry(.013, .013, .03, 12).rotateX(PI / 2)], redM, g); part(`vacuum pipe end ${n}`, [new THREE.CylinderGeometry(.02, .02, .055, 14).rotateX(PI / 2).translate(E(7.46), FLOOR + .5, -ds * (ZI - .04)), tube([[E(7.46), FLOOR + .48, -ds * (ZI - .035)], [E(7.46), FLOOR + .2, -ds * (ZI - .035)], [E(7.46), FLOOR, -ds * (ZI - .035)]], .016, 8)], brass); open({ name, kind: 'turn', at: 'middle', motion: 'valve', axis: [0, 0, 1], min: 80, source: 'M', seal: [`vacuum pipe end ${n}`] }); }
    { const name = `hold-over button ${n}`, z = -ds * (ZI - .034), g = slide(name, [0, 0, -ds * .008], group, [E(7.6), FLOOR + .74, z]); part(`${name} cap`, new THREE.CylinderGeometry(.016, .016, .024, 18).rotateX(PI / 2), knobM, g); part(`hold-over rim ${n}`, new THREE.TorusGeometry(.024, .006, 6, 20).translate(E(7.6), FLOOR + .74, -ds * (ZI - .026)), steel, group, false); open({ name, kind: 'push', axis: [0, 0, -ds], source: 'M', seal: [`cab wall ${n}${ds > 0 ? 'L' : 'R'}`, 'class 40 cab dado'] }); }
    // ── over the engine-room door: the air reservoir, the AWS box with its isolator and change-end switch, the fault bell, the yellow conduits ──
    { const x = BULK + .014, y = 3.335; part(`air reservoir ${n}`, [new THREE.CapsuleGeometry(.085, .26, 5, 16).rotateX(PI / 2).translate(E(x + .1), y, ds * .86), ...[.1, -.1].map(q => bx(.03, .18, .02, E(x + .015), y, ds * .86 + q, .004))], K.mats.pale); part(`AWS box ${n}`, bx(.11, .17, .26, E(x + .058), y, -ds * .78, .02), iron); part(`fault bell ${n}`, [new THREE.SphereGeometry(.06, 22, 10, 0, PI * 2, 0, PI / 2).rotateZ(-e * PI / 2).translate(E(x + .03), y, -ds * .42), new THREE.CylinderGeometry(.06, .06, .03, 22).rotateZ(PI / 2).translate(E(x + .015), y, -ds * .42)], redM);
      part(`conduits ${n}`, [tube([[E(x + .02), y - .05, -ds * .64], [E(x + .02), 3.2, -ds * .5], [E(x + .02), 3.185, 0], [E(x + .02), 3.2, ds * .5], [E(x + .02), y - .06, ds * .7]], .013, 7), tube([[E(x + .02), 3.2, -ds * .4], [E(x + .02), 3.05, -ds * .385], [E(x + .02), 2.4, -ds * .385], [E(x + .02), FLOOR + 1.0, -ds * .385]], .013, 7), bx(.04, .07, .09, E(x + .02), 2.62, -ds * .385, .008)], M.paint('#b98d2c', { rough: .6, coat: .2 }));
      const iso = `AWS isolator lever ${n}`, g = turn(iso, [E(x + .058), y + .02, -ds * .915], 'z', e * 60); part(`${iso} arm`, [bx(.016, .075, .012, 0, -.032, 0, .004), new THREE.CylinderGeometry(.014, .014, .014, 14).rotateX(PI / 2)], redM, g); open({ name: iso, kind: 'turn', at: 'end', motion: 'lever', axis: [0, 0, 1], min: 45, source: 'M', seal: [`AWS box ${n}`] });
      for (const [nm, yy, zz] of [[`change-end switch ${n}`, 2.64, -ds * .385], [`engine-room light switch ${n}`, 2.3, ds * .39]]) { if (zz * ds > 0) part(`light plate ${n}`, bx(.03, .08, .07, E(x + .015), yy, zz, .006), steel); const gg = turn(nm, [E(x + (zz * ds > 0 ? .038 : .048)), yy, zz], 'z', -e * 50); part(`${nm} toggle`, [new THREE.CylinderGeometry(.0035, .0055, .034, 10).translate(0, .017, 0), new THREE.SphereGeometry(.006, 10, 8).translate(0, .034, 0)].map(q => q.rotateZ(-e * (PI / 2 - .44))), steel, gg); open({ name: nm, kind: 'turn', at: 'end', motion: 'flip', axis: [0, 0, 1], min: 35, source: 'M', seal: [`conduits ${n}`, `light plate ${n}`, 'class 40 black fittings'] }); } }
    for (const [name, z] of [[`driver's seat ${n}`, DZ], [`second man's seat ${n}`, -DZ]]) { part(name, [bx(.38, .09, .42, e * 7.08, FLOOR + .675, z, .035), bx(.07, .44, .4, e * 6.915, FLOOR + .96, z, .03)], leather);
      fix(iron, new THREE.CylinderGeometry(.035, .035, .6, 14).translate(e * 7.08, FLOOR + .32, z), new THREE.CylinderGeometry(.15, .17, .03, 20).translate(e * 7.08, FLOOR + .016, z), bx(.03, .2, .05, e * 6.93, FLOOR + .72, z, .008)); }
    part(`footrest ${n}`, [bx(.26, .03, 1.0, e * 7.36, FLOOR + .245, DZ, .01), bx(.03, .24, .9, e * 7.47, FLOOR + .12, DZ, .01), bx(.26, .03, .5, e * 7.36, FLOOR + .245, -DZ, .01), bx(.03, .24, .44, e * 7.47, FLOOR + .12, -DZ, .01)], iron);
    const tc = [e * (CAB_X + .05), WS_B + .062, ds * .98];
    part(`tea can ${n}`, [G.lathe([[0, 0], [.06, 0], [.062, .01], [.062, .13], [.045, .15], [.04, .155], [0, .16]], 22).translate(...tc), new THREE.TorusGeometry(.05, .005, 6, 18, PI).translate(tc[0], tc[1] + .14, tc[2])], enamel);
    const px = e * (CAB_X - .1), pz = i => -ds * (1.2 + i * .035), PM = [M.copper(.3), steel, M.copper(.3)]; [0, 1, 2].forEach(i => fix(PM[i], tube([[px, FLOOR, pz(i)], [px, FLOOR + .4, pz(i)], [px, FLOOR + .8, pz(i)], [px, FLOOR + 1.37, pz(i)]], .011, 8)));
    // they end in a junction box with a union nut each, and one clip bar holds them half way
    fix(iron, bx(.08, .09, .124, px - e * -.008, FLOOR + 1.395, pz(1), .008), raw(.05, .02, .115, px + e * .008, FLOOR + .86, pz(1))); fix(brass, ...[0, 1, 2].map(i => new THREE.CylinderGeometry(.0165, .0165, .028, 6).translate(px, FLOOR + 1.34, pz(i))));
    { const cx = e * (BULK + .1), cy = FLOOR + .62, cz = -ds * .43, cloth = M.matte('#2c3550', .95), body = G.lathe([[.1, 0], [.118, .004], [.112, .2], [.1, .4], [.098, .52], [.075, .585], [.035, .61], [0, .612]], 56), q = body.attributes.position;
      for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + .11 * (1 - y / .62) * Math.sin(9 * Math.atan2(z, x)); q.setX(i, x * k); q.setZ(i, z * k); } body.computeVertexNormals();   // the folds, deeper to the hem
      part(`driver's coat ${n}`, [body.scale(.62, 1, 1).translate(cx, cy, cz), ...[1, -1].map(s => tube([[cx, cy + .55, cz + s * .06], [cx + e * .02, cy + .47, cz + s * .1], [cx + e * .035, cy + .28, cz + s * .112], [cx + e * .045, cy + .1, cz + s * .108]], .029, 10)), ...[1, -1].map(s => bx(.02, .15, .05, 0, 0, 0, .006).rotateX(s * .38).translate(cx + e * .062, cy + .5, cz + s * .032))], cloth);
      part(`driver's coat collar ${n}`, [new THREE.TorusGeometry(.04, .017, 8, 20).rotateX(PI / 2).scale(.8, 1, 1.1).translate(cx, cy + .605, cz), new THREE.TorusGeometry(.026, .005, 8, 18).rotateY(PI / 2).translate(cx - e * .02, cy + .632, cz), ...[1, -1].map(s => new THREE.CylinderGeometry(.033, .033, .03, 14).translate(cx + e * .045, cy + .1, cz + s * .108))], M.matte('#20273c', .95));
      fix(brass, ...[.36, .26, .16].map(y => new THREE.SphereGeometry(.009, 10, 8).translate(cx + e * (y > .3 ? .068 : .073), cy + y, cz))); } fix(brass, new THREE.CylinderGeometry(.008, .008, .09, 10).rotateZ(PI / 2).translate(e * (BULK + .06), FLOOR + 1.266, -ds * .43), new THREE.SphereGeometry(.014, 12, 8).translate(e * (BULK + .108), FLOOR + 1.266, -ds * .43), new THREE.CylinderGeometry(.024, .024, .01, 16).rotateZ(PI / 2).translate(e * (BULK + .018), FLOOR + 1.266, -ds * .43));
    // the cab lamp in the ceiling and its light
    part(`cab lamp ${n}`, new THREE.SphereGeometry(.09, 20, 10, 0, PI * 2, PI / 2, PI / 2).scale(1, .55, 1).translate(e * 6.95, EAVE - .046, 0), cabLampM, group, false); fix(brass, new THREE.TorusGeometry(.092, .01, 8, 26).rotateX(PI / 2).translate(e * 6.95, EAVE - .05, 0));
    if (o.cabLights !== false) { const l = new THREE.PointLight(new THREE.Color(1, .84, .58), 1, 2.6, 1.6); l.name = `cab light ${n}`; l.position.set(e * 6.95, EAVE - .3, 0); group.add(l); lights.cab.push(l); }

    // ── the two cab doors of this end, their steps and grab rails, the number under the side window ──
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`, ry = s > 0 ? 0 : PI, at = x => e * x;
      // the leaf: a group whose origin is the hinge line (its rear edge), drawn from x = 0 outwards; green outside, cream inside, a light in rubber, a pull on both faces
      const leaf = new THREE.Group(); leaf.name = `cab door ${tag}`; leaf.position.set(at(HX), 0, s * HZ); group.add(leaf); doors[tag] = { leaf, dir: s * e };
      const y0 = FLOOR + .008, y1 = HEAD + .02, wy = 2.84, ww = .34, wh = .58, wx = LEAF_W / 2, hole = () => rrect(new THREE.Path(), at(wx), wy, ww, wh, .06);
      const outS = rect(new THREE.Shape(), 0, y0, at(LEAF_W), y1), inS = rect(new THREE.Shape(), at(.05), y0 + .05, at(LEAF_W - .05), y1 - .05); outS.holes.push(hole()); inS.holes.push(hole());
      const inner = -s * (LEAF_T / 2 + .003), outer = s * LEAF_T / 2;
      part(`cab door skin ${tag}`, panel(outS, LEAF_T, .008).translate(0, 0, -LEAF_T / 2), green, leaf); part(`cab door lining ${tag}`, panel(inS, .006, 0).translate(0, 0, inner - .003), cream, leaf);
      part(`cab door glass ${tag}`, flat(ww, wh, at(wx), wy, 0, ry), pane, leaf, false);
      part(`cab door trim ${tag}`, [gasket(at(wx), wy, outer, ww, wh, .06, .026, .016), gasket(at(wx), wy, inner, ww, wh, .06, .026, .012)], rubber, leaf);
      part(`cab door plate ${tag}`, [raw(LEAF_W - .12, .22, .006, at(wx), y0 + .17, inner - s * .004), raw(LEAF_W - .1, .035, .01, at(wx), 2.1, inner - s * .004)], moss, leaf);
      part(`cab door hinges ${tag}`, [1.5, 2.2, 3.0].map(y => new THREE.CylinderGeometry(.012, .012, .14, 10).translate(0, y, inner - s * .006)), iron, leaf);
      const pull = (z0, d) => bar(at(PULL_X), PULL[0], PULL[1], z0, z0 + d, .012, .02);
      part(`cab door handle ${tag}`, [pull(outer, s * .052), bx(.05, PULL[1] - PULL[0] + .06, .008, at(PULL_X), (PULL[0] + PULL[1]) / 2, outer + s * .003, .003)], railM, leaf, false);
      part(`cab door inner pull ${tag}`, pull(inner, -s * .035), railM, leaf, false);
      grips.push({ name: `cab door handle ${tag}`, part: `cab door handle ${tag}`, kind: 'handle', at: [at(HX + PULL_X), (PULL[0] + PULL[1]) / 2, s * (HZ + LEAF_T / 2 + .052)], note: 'the door pull, door shut: a hand closes round it and pushes the door in' });
      for (const h of [-1, 1]) { const hx = at(DOOR_X) + h * RAIL_DX, y = RAIL_Y, rl = part(`handle cab${n} ${s > 0 ? 'R' : 'L'}${h > 0 ? 'b' : 'a'}`, bar(hx, y[0], y[1], s * (HW - .005), s * RAIL_Z, .016, .03), railM, group, false);
        for (const q of y) fix(iron, bx(.06, .06, .012, hx, q, s * (HW + .004), .004));
        grips.push({ name: rl.name, part: rl.name, kind: 'handle', at: [hx, 1.95, s * RAIL_Z], note: `vertical grab rail beside the cab door, y ${y[0]}-${y[1]}: a hand closes round it` }); }
      for (const sy of STEPS) fix(iron, bx(.54, .035, .2, at(DOOR_X), sy - .0175, s * 1.345, .008));
      for (const hx of [-.255, .255]) fix(iron, bx(.03, SOLE - .02 - STEPS[0], .07, at(DOOR_X) + hx, (SOLE - .08 + STEPS[0] - .06) / 2, s * 1.3, .008));
      const cv = Lt.canvas(512, 128), c = cv.getContext('2d'); Lt.type(c, o.number || 'D326', 256, 64, { size: 84, maxW: 480, sp: 6, fill: '#efe6cf', line: 'rgba(0,0,0,.35)', lw: .03 });
      const nb = part(`number ${tag}`, flat(.62, .155, at(SIDE_X + .02), 2.42, s * (HW + .004), ry), new THREE.MeshStandardMaterial({ map: Lt.tex(cv), alphaTest: .5, roughness: .4 }), group, false); nb.renderOrder = 2;
      drawn[`number ${tag}`] = 'painted on the cab side'; fixed[`handle cab${n} ${s > 0 ? 'R' : 'L'}`] = 'grab rails, bolted on';
      const z = s * HW, xa = at(DOOR_X - DOOR_W / 2), xb = at(DOOR_X + DOOR_W / 2);
      opens.push({ name: `cab door ${tag}`, part: leaf.name, kind: 'hinge', motion: 'swing', limits: { deg: [0, 88] }, source: 'M', axis: [0, 1, 0], min: 80, outline: [[xa, FLOOR + .014, z], [xb, FLOOR + .014, z], [xb, HEAD, z], [xa, HEAD, z]], eye: [at(5.7), 2.6, s * 4.0], cabIn: [n, s], set: k => set({ door: { [tag]: k } }) }); }
    const things = [`driver's seat ${n}`, `second man's seat ${n}`, `driver's desk ${n}`, `instrument panel ${n}`, `handbrake wheel ${n}`, `boiler console ${n}`, `tea can ${n}`, `power lever ${n}`, `reverser lever ${n}`, `brake lever ${n}`, `controller ${n}`, `button plate ${n}`, `sunflower case ${n}`, `air reservoir ${n}`, `AWS box ${n}`, `conduits ${n}`, `engine-room door ${n}`, `nose door ${n}`, `cab bulkhead ${n}`, `cab front wall ${n}`, `fire extinguisher ${n}`, `footrest ${n}`, `driver's coat ${n}`];
    for (const q of opens) if (q.cabIn && q.cabIn[0] === n) { q.inside = [...things, `cab wall ${n}${q.cabIn[1] > 0 ? 'L' : 'R'}`]; delete q.cabIn; }
    sections.push({ name: `cab ${n}`, box: [[Math.min(e * BULK, e * (CAB_X - .08)), FLOOR, -ZI], [Math.max(e * BULK, e * (CAB_X - .08)), EAVE - .05, ZI]], eye: [e * 6.75, 2.6, 0], parts: things });
    cab.push({ floorY: FLOOR, seat: V(e * 7.08, FLOOR + .72, DZ), seat2: V(e * 7.08, FLOOR + .72, -DZ), foot: FLOOR + .3, yaw: e > 0 ? 0 : PI, sill: { R: V(e * DOOR_X, FLOOR, HW - .05), L: V(e * DOOR_X, FLOOR, -HW + .05) }, steps: STEPS, stepZ: 1.345,
      rail: { x: [e * (DOOR_X - RAIL_DX), e * (DOOR_X + RAIL_DX)], z: RAIL_Z, y0: RAIL_Y[0], y1: RAIL_Y[1] }, head: HEAD });
  }

  // ── body sides between the cabs: the radiator grille with its shutters, the side door, four windows a side (fixed lights), panel seams ──
  const panes = [];
  for (const s of [-1, 1]) { const z = s * (HW + .006), t = s > 0 ? 'R' : 'L', ry = s > 0 ? 0 : PI;
    { const [x, y, w, h] = GRILLE, N = 13, zc = s * (HW - .052), name = `radiator shutters ${t}`, pitch = (h - .02) / N, slats = [];   // two columns of slats, linked: they all turn together, each about its own middle
      for (let i = 0; i < N; i++) for (const c of [-1, 1]) { const g = new THREE.Group(); g.name = `shutter slat ${t}${i}${c > 0 ? 'b' : 'a'}`; g.position.set(x + c * w / 4, y - h / 2 + .01 + pitch * (i + .5), zc); group.add(g); slats.push(g); part(`${g.name} blade`, bx(w / 2 - .03, pitch + .012, .009, 0, 0, 0, .003).rotateX(s * .16), grille, g); }
      movers[name] = k => { for (const g of slats) g.rotation.x = s * k * 1.05; }; travel[name] = { deg: 1.05 * 180 / PI }; open({ name, part: slats[0].name, kind: 'turn', at: 'middle', motion: 'louvre', axis: [1, 0, 0], min: 45, source: 'M', linked: slats.map(g => g.name), seal: [...slats.map(g => g.name), `radiator grille ${t}`] });
      part(`radiator grille ${t}`, [...[1, -1].flatMap(q => [bx(w + .1, .05, .05, x, y + q * (h / 2 + .01), s * (HW + .006), .008), bx(.05, h + .06, .05, x + q * (w / 2 + .01), y, s * (HW + .006), .008), raw(w, .012, .1, x, y + q * (h / 2 - .004), s * (HW - .055)), raw(.012, h, .1, x + q * (w / 2 - .004), y, s * (HW - .055))]), raw(.022, h, .1, x, y, s * (HW - .055)), beam([x - w / 2, y - h / 2 + .02, s * (HW + .018)], [x + w / 2, y + h / 2 - .02, s * (HW + .018)], .06, .012, .004)], green);
      part(`radiator mesh ${t}`, new THREE.PlaneGeometry(w, h).translate(x, y, s * (HW - .102)), K.mats.gauze, group, false); fixed[`radiator grille ${t}`] = fixed[`radiator mesh ${t}`] = 'the frame the shutters turn in'; }
    { const [x, y, w, h] = SIDE_DOOR, name = `side door ${t}`, zl = s * (HW - SKIN - .014 - .022), x0 = x - w / 2 - .025, g = hinge(name, [x0, y, zl], 'y', s * 92);   // into the gangway
      part(`side door leaf ${t}`, [bx(w + .05, h + .05, .036, w / 2 + .025, 0, 0, .008)], K.mats.pale, g); part(`side door skin ${t}`, bx(w - .012, h - .012, .062, w / 2 + .025, 0, s * .045, .01), green, g); part(`side door bolt ${t}`, [bx(.05, .16, .012, w - .03, 0, -s * .024, .004), tube([[w - .03, 0, -s * .028], [w - .03, 0, -s * .05], [w - .06, 0, -s * .054], [w - .15, 0, -s * .054]], .009, 8)], railM, g); part(`side door hinges ${t}`, [-.6, 0, .6].map(q => new THREE.CylinderGeometry(.013, .013, .12, 10).translate(0, q, -s * .02)), iron, g);
      const b = w / 2 - .02, c = h / 2 - .02; open({ name, kind: 'hinge', axis: [0, 1, 0], outline: [[x - b, y - c, s * HW], [x + b, y - c, s * HW], [x + b, y + c, s * HW], [x - b, y + c, s * HW]], eye: [x + .3, 2.7, s * 3.8], inside: ENG }); for (const q of [-1, 1]) fix(iron, bar(x + q * (w / 2 + .1), 1.55, 2.42, s * (HW - .005), s * (HW + .05), .012, .03)); }
    for (const [x, y, w, h] of WINDOWS) { fix(rubber, gasket(x, y, z, w, h, .07), gasket(x, y, s * (DIM.ZI - .02), w, h, .07, .028, .016)); panes.push(flat(w, h, x, y, s * (HW - .03), ry)); }
    for (const x of [-5.9, -3.75, -1.85, .35, 2.45, 5.9]) fix(seamM, raw(.012, 2.1, .012, x, 2.3, z + s * .002)); }
  part('engine-room panes', panes, pane, group, false); fixed['engine-room panes'] = 'fixed lights in rubber';

  // ── underframe between the bogies (x within ±2.2): the fuel tank with straps and a filler, battery boxes, air reservoirs, pipe runs, cross-members ──
  fix(bogieM, bx(3.2, .62, 1.7, 0, .8, 0, .07));
  for (const s of [1, -1]) { const t = s > 0 ? 'R' : 'L', b = new THREE.Group(), L1 = .15; b.position.set(1.32, .88, s * .84); b.rotation.x = s * 1.34; group.add(b);
    part(`fuel neck ${t}`, [new THREE.CylinderGeometry(.062, .07, L1, 22, 1, true).translate(0, L1 / 2, 0), flip(new THREE.CylinderGeometry(.052, .052, L1, 22, 1, true)).translate(0, L1 / 2, 0), new THREE.RingGeometry(.052, .062, 22).rotateX(-PI / 2).translate(0, L1, 0), new THREE.CylinderGeometry(.1, .1, .02, 22).translate(0, .012, 0), ...[-.042, .042].flatMap(x => [raw(.01, .056, .016, x, L1 - .017, s * .074), raw(.01, .03, .05, x, L1 - .04, s * .056)])], brass, b); part(`fuel strainer ${t}`, [-.03, 0, .03].flatMap(q => [raw(.1, .006, .006, 0, .085, q), raw(.006, .006, .1, q, .085, 0)]), steel, b); part(`fuel ${t}`, new THREE.CircleGeometry(.053, 20).rotateX(-PI / 2).translate(0, .024, 0), M.paint('#b06a2a', { rough: .08, coat: 1, deep: .9 }), b, false); drawn[`fuel ${t}`] = "the fuel's own surface";
    const name = `fuel cap ${t}`, g = hinge(name, [0, L1 + .004, s * .074], 'x', s * 125, b); part(`fuel cap top ${t}`, [new THREE.CylinderGeometry(.07, .07, .024, 22).translate(0, .014, -s * .074), new THREE.CylinderGeometry(.024, .024, .03, 10).translate(0, .036, -s * .074), raw(.04, .014, .05, 0, .01, -s * .012), new THREE.CylinderGeometry(.011, .011, .07, 12).rotateZ(PI / 2)], redM, g);
    b.updateMatrix(); const q = (x, z) => V(x, L1, z).applyMatrix4(b.matrix).toArray(), r = .035; open({ name, kind: 'hinge', axis: [1, 0, 0], outline: [q(-r, -r), q(r, -r), q(r, r), q(-r, r)], eye: V(0, .9, 0).applyMatrix4(b.matrix).toArray(), inside: [`fuel neck ${t}`, `fuel strainer ${t}`, `fuel ${t}`] }); }
  for (const x of [-1.1, 0, 1.1]) for (const sz of [-1, 1]) fix(iron, bx(.06, .66, .02, x, .8, sz * .86, .008));
  // four battery boxes: the outer face drops down on its bottom hinge; cells, terminals and straps inside
  for (const e of [1, -1]) for (const s of [1, -1]) { const t = `${e > 0 ? 1 : 2}${s > 0 ? 'R' : 'L'}`, x = e * 1.88, z = s * .82, zo = s * 1.134, name = `battery door ${t}`;
    part(`battery box ${t}`, [raw(.5, .02, .6, x, .65, z), raw(.5, .02, .6, x, 1.07, z), raw(.5, .42, .02, x, .86, s * .52), raw(.5, .06, .02, x, 1.05, zo), ...[1, -1].map(q => raw(.02, .42, .6, x + q * .24, .86, z))], bogieM); fix(iron, bx(.54, .04, .66, x, 1.09, z, .01));
    part(`battery cells ${t}`, [0, 1, 2].flatMap(i => [0, 1].map(j => raw(.135, .26, .22, x - .15 + i * .15, .8, s * (.95 - j * .25)))), knobM); part(`battery terminals ${t}`, [0, 1, 2].flatMap(i => [0, 1].flatMap(j => [-.035, .035].map(d => new THREE.CylinderGeometry(.012, .012, .04, 8).translate(x - .15 + i * .15 + d, .945, s * (.95 - j * .25))))), brass); part(`battery straps ${t}`, [0, 1].map(j => raw(.36, .012, .02, x, .962, s * (.95 - j * .25))), K.mats.copper);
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
    const bg = turn(`bogie ${nb}`, [e * BOG_C, 0, 0], 'y', 3); bogies.push(bg); open({ name: `bogie ${nb}`, kind: 'turn', at: 'middle', motion: 'bogie', axis: [0, 1, 0], min: 2.5, limits: { deg: [0, 3] }, source: 'W' });
    for (const s of [-1, 1]) { fix(bogieM, bogiePlate(e).translate(c, 0, s * (ZW + .2) - .04), bx(7.5, .07, .16, c, .99, s * (ZW + .2), .02));
      for (const ax of AX) { const x = c + e * ax; fix(iron, bx(.36, .34, .18, x, .6, s * (ZW + .23), .025, 1), tube([[x - .34, .9, s * (ZW + .33)], [x - .1, .82, s * (ZW + .33)], [x + .1, .82, s * (ZW + .33)], [x + .34, .9, s * (ZW + .33)]], .035, 6));
        for (const k of [-1, 1]) fix(iron, new THREE.CylinderGeometry(.045, .045, .14, 10).translate(x + k * .34, .97, s * (ZW + .33))); } }
    fix(black, bx(1.0, .26, BW - .6, c, .96, 0, .03), new THREE.CylinderGeometry(.18, .18, .09, 24).translate(0, 1.12, 0)); for (const ex of [-e * 2.21, e * 3.85]) fix(bogieM, bx(.14, .3, 2 * (ZW + .2), c + ex, .78, 0, .03));
    for (const sz of [-1, 1]) fix(iron, bx(.05, .42, .14, c + e * 3.93, .38, sz * ZW, .015));
    AX.forEach((ax, k) => { const r = k === 3 ? RP : RD, a = new THREE.Group(); a.name = `axle ${e > 0 ? 1 : 2}${k}`; a.position.set(c + e * ax, r, 0); a.userData.r = r; bg.add(a); axles.push(a);
      part('wheel centres', [new THREE.CylinderGeometry(.065, .065, 1.52, 8).rotateX(PI / 2), ...[-1, 1].map(s => new THREE.CylinderGeometry(.13, .13, .05, 16).rotateX(PI / 2).translate(0, 0, s * (ZW + .07)))], iron, a);
      part('wheel discs', [-1, 1].map(s => new THREE.CylinderGeometry(r, r, .12, 32).rotateX(PI / 2).translate(0, 0, s * ZW)), black, a);
      part('wheel tyres', [-1, 1].flatMap(s => [new THREE.TorusGeometry(r - .014, .03, 5, 28).translate(0, 0, s * (ZW + .035)), new THREE.CylinderGeometry(.025, .025, .04, 8).rotateX(PI / 2).translate(r * .6, 0, s * (ZW + .06))]), steel, a); });
    for (const [mat, gs] of bn) part(`bogie ${mat === bogieM ? 'frame' : mat === black ? 'bolster' : 'springs and axleboxes'} ${nb}`, gs, mat, bg);
    movers[`wheels ${nb}`] = k => { for (const a of axles) if (a.parent === bg) a.rotation.z = -k * PI; }; open({ name: `wheels ${nb}`, part: `axle ${nb}0`, behind: 'the bogie frame, as on the real one', kind: 'turn', at: 'middle', motion: 'wheel', limits: { deg: [0, 180], free: true }, source: 'W', axis: [0, 0, 1], min: 170 }); }

  const label = new Map([[green, 'green'], [roofM, 'roof trim'], [seamM, 'seams'], [black, 'black'], [iron, 'iron'], [bogieM, 'fuel tank'], [bufM, 'buffer heads'], [rubber, 'rubber'], [lineM, 'cantrail line'], [beamRed, 'buffer beams'], [moss, 'cab dado'], [brass, 'brass'], [knobM, 'black fittings']]);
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
    return group.localToWorld(V(e * PULL_X, (PULL[0] + PULL[1]) / 2, q * (LEAF_T / 2 + .052)).applyAxisAngle(V(0, 1, 0), d.dir * SWING * c01(k)).add(d.leaf.position)); };
  const api = { group, set, grips, opens, cab, pullAt, sections, fixed, drawn, walk: WALK, state: st,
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
    at([6.6, 2.6, 0], [4.2, 2.35, 0], 62, ['engine-room door 1']), at([3.95, 2.75, .55], [.9, 2.1, .62], 66, ['crankcase door R']), at([-3.6, 2.6, -.62], [-3.6, 1.9, 1.0], 80, ['cubicle door a', 'cubicle door b', 'boiler burner door', 'tool box lid', 'water filler cap']),
    at([-3.6, 2.75, .15], [-5.2, 2.0, -.55], 70, ['boiler burner door', 'tool box lid']), at([4.6, 7.0, 5.4], [1.0, 3.2, 0], 46, ['engine hatch R', 'engine hatch L']), at([1.6, 2.9, 11], [1.5, 2.3, 0], 46, ['radiator shutters R', 'side door R']), at([3.6, 1.3, 4.2], [1.6, .85, .9], 40, ['battery door 1R', 'fuel cap R']),
    at([6.75, 2.75, .25], [7.75, 2.25, .75], 74, ['nose door 1', 'AWS sunflower 1']), at([-1.2, 5.2, 4.6], [-1.2, 3.5, 1.0], 44, []), at([7.5, 2.75, 0], [6.2, 2.75, .1], 80, ['AWS isolator lever 1'])];
  const S = await showcase(ctx, C.group, { front: 'x', groundY: 0, views, onView: () => C.set({ lit: 0, door: 0, open: Object.fromEntries(C.opens.map(o => [o.name, 0])) }) });
  return { ...S, model: C.group, api: C, update(t) { S.update(t); } };
}
