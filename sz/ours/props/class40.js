// props/class40.js (Cons & Coins, on the Segment Zero engine): a British Railways English Electric Type 4 (later Class 40) DIESEL-ELECTRIC locomotive,
// the type that hauled the Glasgow–Euston TPO 'Up Special' stopped at Sears Crossing on 8 August 1963 (D326, later 40 126). Built for the model
// library's exact-type rule (sz/ours/models/MODELS.md) and to sz/ours/MODEL_STANDARD.md: real openings, doors on their hinges, two furnished cabs.
// Facts (Wikipedia 'British Rail Class 40', read 2026-12-14): 21.18 m long, 2.74 m wide, 3.91 m high, 1Co-Co1, driving wheels 1.143 m, idling (pony)
// wheels 0.914 m, wheelbase 18.67 m (outer axles), built 1958-1962, BR diesel green; D325-D344 had SPLIT headcode boxes, two characters either side of
// the central gangway doors (D326 is in that range). Assumed [A], not in that source: driven-axle spacing 2.13 m, the small yellow warning panel
// (option yellow, default on), number position on the cab side, the window and grille layout (stylised from the class's look), the whole cab inside
// (a driver's desk on the left, a second man's seat on the right, as in British main-line diesels), doors hinged at their rear edge and opening inwards,
// three steps under each cab door and grab rails that start low: both set out for the rig's reach (MODEL_STANDARD.md section 1.6).
// Tell-tales kept: a long nose at each end below a two-window cab, gangway doors in the nose, disc wheels on long bogies with a small pony wheel.
// Clean PBR 3D (kit/mat.js), bevelled edges, no outlines. Library tags, size, poly count and proof: sz/ours/models/INDEX.json (id class40).
// Local frame as props/mail_van.js: +X = nose 1 end, +Y up, y = 0 = top of the rail, centre at x = 0, track centre z = 0.
//   const C = await build(ctx, { number = 'D326', headcode = '1M44', yellow = true, parent }) → { group, dims, anchors, set, grips, opens, cab }
//   C.set({ wheel = radians (driven wheels; pony wheels turn faster by size), lit = 0..1 (marker lamps), door = 0..1 (all four cab doors) or
//           { '1R': k, '1L': k, '2R': k, '2L': k } (0 shut, 1 open: 88 degrees inwards), cabLight = 0..1 (the lamp in each cab) })
//   pullAt('1R', k) → Vector3 (world): the middle of that door's pull with the door k open, for the hand that pushes it
//   opens: the four cab doors, for tools/opencheck.mjs and the director's door-open test. FIXED, do not open: the nose's gangway doors, the engine-room
//   doors in the cab bulkheads, every window; nothing is modelled behind the engine-room windows (a dark blind) or inside the noses.
//   grips: the grab rails, parts 'handle cab<1|2> <L|R><a|b>' (a hand closes round them climbing in), and each door's lever 'cab door handle <1|2><L|R>'
//   cab[0 | 1] (LOCAL): { floorY, seat (top centre of the driver's seat), seat2 (second man's), foot (footrest height), sill: { R, L } (middle of the doorway),
//   steps: [y, y, y], rail: { x: [a, b], z, y0, y1 } } for a figure that climbs in (lib/boarding.js)
//   anchors (LOCAL): cabStep1 / cabStep2 (lowest step under the +Z cab door at each end), buffer1 / buffer2 (buffer faces), lookDoor1R (camera that looks in)
// demo(ctx): ?m=props/class40: world/showcase.js sheet (four angles, light strip), then 7 nose, 8 cab door shut, 9 bogie, 10 front lit, 11 door half open,
// 12 door open, 13 inside from the doorway, 14 the driver's desk.
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as Lt from '../kit/letter.js';
const { THREE, G } = M;
const PI = Math.PI;
const LOB = 21.18, BODY_HL = 10.15, BW = 2.74, HW = BW / 2, SOLE = 1.12, EAVE = 3.5, ROOF = 3.91, NOSE_T = 2.78, CAB_X = 7.85, NOSE_X = 9.35;
const BOG_C = 6.06, AX = [-3.275, -1.145, .985, 3.275], RD = 1.143 / 2, RP = .914 / 2, ZW = L.GAUGE / 2 + .0425;   // outer axles at ±9.335: wheelbase 18.67 m
const DOOR_X = 6.6, DOOR_W = .72, SIDE_X = 7.42;   // cab door (back of the cab) and the fixed cab side window ahead of it
const SKIN = .06, BULK = 6.12, FLOOR = 1.24, HEAD = 3.22;   // side wall thickness, cab bulkhead face, cab floor top, top of the door opening
const LEAF_W = .76, LEAF_T = .044, HX = DOOR_X - LEAF_W / 2, HZ = HW - SKIN - .002 - LEAF_T / 2, SWING = 88 * Math.PI / 180;   // the leaf laps the opening by 2 cm all round, behind the wall; hinge line at its rear edge
const PULL = [1.5, 1.74];   // the door's pull, low on the leaf: a man on the second step reaches it [A]
const STEPS = [.18, .53, .88], RAIL_DX = .46, RAIL_Z = HW + .074, RAIL_Y = [1.16, 2.72];   // step tops and grab rails, set out for the rig: .35 m rises, a rail it can reach from the ballast
const WS_T = 3.42, WS_B = NOSE_T + .04, WS_D = .28;   // windscreen: top, bottom, how far its foot stands out

// nose profile (x, y) from the cab line out to the buffer beam; the centre section is a plain box section from -CAB_X to CAB_X
const NOSE = [[CAB_X, SOLE], [BODY_HL, SOLE], [BODY_HL, 1.95], [BODY_HL - .18, 2.42], [NOSE_X + .2, 2.72], [NOSE_X, NOSE_T], [CAB_X + WS_D, WS_B], [CAB_X, WS_B]];

function extrude(pts, bevel = .04, inset = 0) {   // inset: the bevel rounds inward (bevelOffset) so a big round keeps the outline
  const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y));
  return new THREE.ExtrudeGeometry(sh, { depth: BW - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -inset, bevelSegments: inset ? 5 : 3, curveSegments: 8 }).translate(0, 0, -HW + bevel);
}

function noseGeo(e) {   // the nose narrows and rounds in plan: full width at the cab line, 80 % at the buffer beam, the upper corners pulled in further
  const g = extrude(NOSE.map(([x, y]) => [e * x, y]), .1, .06), p = g.attributes.position;   // nose 2 = the profile mirrored in x (the shape's winding is fixed by ExtrudeGeometry)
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
function roofGeo() {   // the curved roof over the whole cab-to-cab length; its last 0.4 m at each end rounds down onto the windscreen top
  const sh = new THREE.Shape(); sh.moveTo(-HW, 0); sh.quadraticCurveTo(0, (ROOF - EAVE - .03) * 2, HW, 0); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 2 * CAB_X, steps: 60, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 18 }).rotateY(PI / 2).translate(-CAB_X, EAVE, 0), p = g.attributes.position;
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
    grille = M.paint('#173a29', { rough: .55, coat: .2 }), grilleD = M.paint('#0c1a12', { rough: .8, coat: 0 }), bogieM = M.paint('#2b2e33', { rough: .55, coat: .15 }),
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

  // ── body: one wall per side with real door and window openings, a closed core between the two cab bulkheads, two noses, the roof ──
  const wall = rect(new THREE.Shape(), -CAB_X, SOLE, CAB_X, EAVE);
  for (const e of [1, -1]) { wall.holes.push(rect(new THREE.Path(), e * (DOOR_X - DOOR_W / 2), FLOOR, e * (DOOR_X + DOOR_W / 2), HEAD)); wall.holes.push(rect(new THREE.Path(), e * (SIDE_X - .28), 2.77, e * (SIDE_X + .28), 3.27)); }
  part('class 40 body', [panel(wall, SKIN, .012).translate(0, 0, HW - SKIN), panel(wall, SKIN, .012).translate(0, 0, -HW)], green);
  fix(black, bx(2 * BULK, EAVE - SOLE - .01, BW - 2 * SKIN, 0, (SOLE + EAVE) / 2, 0, .01));
  for (const e of [1, -1]) part(`class 40 nose ${e > 0 ? 1 : 2}`, noseGeo(e), green);
  part('class 40 roof', roofGeo(), roofM);
  for (const s of [-1, 1]) { fix(black, bx(2 * BODY_HL - .1, .16, .06, 0, SOLE - .02, s * (HW - .01), .02)); fix(roofM, bx(2 * CAB_X - .1, .03, .03, 0, EAVE - .03, s * (HW + .015), .008)); }

  const grips = [], opens = [], cab = [], doors = {}, lights = [];
  for (const e of [1, -1]) {
    // ds: the driver's side, left of the way he looks
    const n = e > 0 ? 1 : 2, fy = e * PI / 2, ds = -e, CX = e * (BULK + CAB_X) / 2, CL = CAB_X - BULK;
    // ── windscreen: a real window between the nose top and the roof: three posts, a header, a sill, cheek pieces, two panes, wipers ──
    const foot = z => [e * (CAB_X + WS_D), WS_B + .02, z], top = z => [e * CAB_X, WS_T + .02, z], tilt = Math.atan2(WS_D, WS_T - WS_B);
    for (const z of [-(HW - .045), 0, HW - .045]) fix(black, beam(foot(z), top(z), .07, z ? .08 : .06));
    fix(green, bx(.12, .13, BW - .06, e * (CAB_X - .02), WS_T + .05, 0, .02)); fix(rubber, bx(.07, .045, BW - .12, e * (CAB_X + WS_D), WS_B + .03, 0, .01));
    for (const s of [-1, 1]) { const ck = new THREE.Shape(), q = [[CAB_X - .03, WS_B - .05], [CAB_X + WS_D + .035, WS_B - .05], [CAB_X + WS_D + .035, WS_B + .02], [CAB_X + .035, WS_T + .05], [CAB_X - .03, WS_T + .05]];
      q.forEach(([x, y], i) => i ? ck.lineTo(e * x, y) : ck.moveTo(e * x, y)); ck.closePath(); fix(green, panel(ck, .05, .008).translate(0, 0, s > 0 ? HW - .05 : -HW)); }
    part(`windscreen ${n}`, [-1, 1].map(s => flat(1.24, .64, e * (CAB_X + WS_D / 2), (WS_B + WS_T) / 2 + .02, s * .665, fy, tilt)), pane, group, false);
    for (const s of [-1, 1]) fix(iron, beam([e * (CAB_X + WS_D + .05), WS_B + .05, s * .34], [e * (CAB_X + WS_D * .36 + .05), WS_B + .42, s * .62], .012, .02, .004));

    // ── nose front, upper slope: the two gangway doors in the middle (fixed) and a split headcode box (two characters) either side ──
    const ny = 2.19, nt = Math.atan2(.18, .47);
    const onSlope = (y, z) => { const g = new THREE.Group(); g.position.set(e * slopeX(y), y, z); g.rotation.set(0, fy, 0); g.rotateX(-nt); group.add(g); return g; };
    const framed = (g, w, h, mat, name) => { const pl = part(name, new THREE.PlaneGeometry(w, h), mat, g, false); pl.position.z = .01; pl.renderOrder = 2; part(`${name} frame`, frame(w, h, 0, 0, .015, .03), rubber, g); };
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`;
      const dg = onSlope(ny, s * .19); framed(dg, .34, .42, grille, `nose panel ${tag}`);
      part(`gangway pull ${tag}`, [bx(.018, .1, .03, -s * .12, 0, .03, .006), ...[-.13, .13].map(hy => new THREE.CylinderGeometry(.012, .012, .05, 8).translate(s * .17, hy, .02))], iron, dg);
      const hg = onSlope(ny + .05, s * .66), hc = Lt.canvas(256, 128), hx = hc.getContext('2d'), code = o.headcode || '1M44';
      hx.fillStyle = '#0d0d0f'; hx.fillRect(0, 0, 256, 128); Lt.type(hx, s * e > 0 ? code.slice(0, 2) : code.slice(2), 128, 66, { font: 'Arial', weight: 700, size: 96, maxW: 220, sp: 10, fill: '#f4f1e8', line: 'rgba(0,0,0,0)', lw: 0, drop: 0, sheen: 0 });
      framed(hg, .3, .16, new THREE.MeshStandardMaterial({ map: Lt.tex(hc), roughness: .5 }), `headcode ${tag}`); }
    // the small yellow warning panel on the lower nose front ([A] 1963), marker lamps, buffer beam, buffers, coupling hook
    if (o.yellow !== false) { const y = part(`warning panel ${n}`, flat(1.08, .46, e * (BODY_HL + .052), 1.6, 0, fy), yellowM, group, false); y.renderOrder = 2; }
    fix(black, bx(.22, .42, 2.5, e * (BODY_HL + .02), .98, 0, .03));
    for (const s of [-1, 1]) { fix(bufM, new THREE.CylinderGeometry(.19, .19, .08, 20).rotateZ(PI / 2).translate(e * (LOB / 2 - .04), 1.04, s * .87));
      fix(iron, new THREE.CylinderGeometry(.1, .12, .3, 14).rotateZ(PI / 2).translate(e * (BODY_HL + .25), 1.04, s * .87));
      part(`marker lamp ${n}${s > 0 ? 'R' : 'L'}`, new THREE.CylinderGeometry(.075, .075, .07, 16).rotateZ(PI / 2).translate(e * (BODY_HL + .075), 1.34, s * .78), lampW, group, false); }
    fix(iron, new THREE.TorusGeometry(.07, .02, 6, 14, PI).rotateY(PI / 2).translate(e * (BODY_HL + .32), .92, 0), bx(.3, .07, .07, e * (BODY_HL + .16), 1.0, 0, .015));

    // ── the cab inside: floor, ceiling, bulkhead, front wall, side linings ──
    const ZI = HW - SKIN, HI = EAVE - .045 - FLOOR;
    fix(black, raw(CL + .04, FLOOR - SOLE - .012, 2 * ZI, CX, (FLOOR + SOLE - .012) / 2, 0));
    part(`cab floor ${n}`, G.boxUV(raw(CL, .012, 2 * ZI, CX, FLOOR - .006, 0), { swap: true }), lino);
    part(`cab ceiling ${n}`, raw(CL + .02, .012, 2 * ZI, CX, EAVE - .039, 0), ceilM);
    part(`cab bulkhead ${n}`, raw(.014, HI, 2 * ZI, e * (BULK + .007), FLOOR + HI / 2, 0), cream);
    part(`cab front wall ${n}`, raw(.014, WS_B - FLOOR + .02, 2 * ZI, e * (CAB_X - .06), (WS_B + FLOOR + .02) / 2, 0), cream);
    // the shelf behind the windscreen, over the nose
    fix(green, raw(WS_D + .1, .02, 2 * ZI - .04, e * (CAB_X + WS_D / 2 - .05), WS_B + .052, 0));
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`, ls = rect(new THREE.Shape(), e * 7.0, FLOOR, e * (CAB_X - .05), EAVE - .05); ls.holes.push(rect(new THREE.Path(), e * (SIDE_X - .28), 2.77, e * (SIDE_X + .28), 3.27));
      part(`cab wall ${tag}`, [panel(ls, .014, 0).translate(0, 0, s > 0 ? ZI - .014 : -ZI), raw(.88, EAVE - .05 - HEAD - .03, .014, e * 6.56, (EAVE - .05 + HEAD + .03) / 2, s * (ZI - .007)), raw(.035, HI, .014, e * 6.14, FLOOR + HI / 2, s * (ZI - .007))], cream);
      fix(moss, raw(.79, .98, .008, e * 7.4, FLOOR + .49, s * (ZI - .018)), raw(.79, .03, .02, e * 7.4, FLOOR + .99, s * (ZI - .02)));
      fix(rubber, ...frame(.56, .5, e * SIDE_X, 3.02, s * (HW + .012)), ...frame(.56, .5, e * SIDE_X, 3.02, s * (ZI - .02), .03, .02));
      part(`cab side window ${tag}`, flat(.56, .5, e * SIDE_X, 3.02, s * (HW - .03), s > 0 ? 0 : PI), pane, group, false); }
    fix(moss, raw(.008, .98, 2 * ZI - .02, e * (BULK + .018), FLOOR + .49, 0), raw(.02, .03, 2 * ZI - .02, e * (BULK + .02), FLOOR + .99, 0));
    // bulkhead: the engine-room door (fixed), a fire extinguisher beside it; the strip behind each open cab door (|z| > .5) stays empty
    part(`engine-room door ${n}`, [bx(.03, 1.9, .66, e * (BULK + .036), FLOOR + .97, 0, .012), bx(.012, .5, .46, e * (BULK + .055), FLOOR + 1.45, 0, .008), bx(.012, .5, .46, e * (BULK + .055), FLOOR + .6, 0, .008)], deskM);
    fix(brass, new THREE.SphereGeometry(.028, 12, 8).translate(e * (BULK + .085), FLOOR + 1.02, .25), new THREE.CylinderGeometry(.012, .012, .04, 8).rotateZ(PI / 2).translate(e * (BULK + .065), FLOOR + 1.02, .25));
    part(`fire extinguisher ${n}`, [new THREE.CylinderGeometry(.052, .052, .34, 20), new THREE.SphereGeometry(.052, 20, 8, 0, PI * 2, 0, PI / 2).translate(0, .17, 0)].map(g => g.translate(e * (BULK + .085), FLOOR + 1.0, -.42)), redM);
    fix(knobM, new THREE.CylinderGeometry(.018, .018, .05, 10).translate(e * (BULK + .085), FLOOR + 1.24, -.42), bx(.1, .014, .018, e * (BULK + .115), FLOOR + 1.27, -.42, .004), raw(.03, .03, .12, e * (BULK + .03), FLOOR + 1.05, -.42));
    // the driver's side: a desk with a sloping panel of four dials and two levers; the second man's side: a locker with a tea can, the handbrake wheel
    const DZ = ds * .62, DX = CAB_X - .07 - .15, DT = FLOOR + .84;
    part(`driver's desk ${n}`, [bx(.28, .82, 1.1, e * DX, FLOOR + .41, DZ, .015), bx(.33, .04, 1.16, e * (DX - .015), DT, DZ, .012), bx(.02, .56, .96, e * (DX - .145), FLOOR + .42, DZ, .008)], deskM);
    const pg = new THREE.Group(); pg.name = `instrument panel ${n}`; pg.position.set(e * (DX + .03), DT + .19, DZ); pg.rotation.set(0, -fy, 0); pg.rotateX(-.32); group.add(pg);
    part(`panel box ${n}`, bx(1.02, .34, .12, 0, 0, 0, .02), deskM, pg);
    [[-.36, .35], [-.12, .62], [.12, .2], [.36, .5]].forEach(([x, v], i) => { part(`dial rim ${n}${i}`, new THREE.TorusGeometry(.085, .011, 8, 26).translate(x, .06, .066), brass, pg, false);
      part(`dial ${n}${i}`, new THREE.CircleGeometry(.082, 26).translate(x, .06, .064), new THREE.MeshStandardMaterial({ map: dialTex(v), roughness: .4 }), pg, false); });
    part(`panel switches ${n}`, [-.3, -.18, -.06, .06, .18, .3].map(x => new THREE.CylinderGeometry(.013, .015, .03, 10).rotateX(PI / 2).translate(x, -.1, .072)), knobM, pg, false);
    const lever = (name, z, mat) => { const g = new THREE.Group(); g.name = name; g.position.set(e * (DX - .06), DT + .02, z); group.add(g);
      part(name + ' base', new THREE.CylinderGeometry(.05, .06, .05, 18).translate(0, .025, 0), iron, g); part(name + ' arm', beam([0, .04, 0], [e * -.09, .2, 0], .022, .022, .006), steel, g); part(name + ' knob', new THREE.SphereGeometry(.032, 16, 10).translate(e * -.1, .215, 0), mat, g); };
    lever(`power lever ${n}`, DZ - .42, knobM); lever(`brake lever ${n}`, DZ + .42, redM);
    for (const [name, z] of [[`driver's seat ${n}`, DZ], [`second man's seat ${n}`, -DZ]]) { part(name, [bx(.38, .09, .42, e * 7.08, FLOOR + .675, z, .035), bx(.07, .44, .4, e * 6.915, FLOOR + .96, z, .03)], leather);
      fix(iron, new THREE.CylinderGeometry(.035, .035, .6, 14).translate(e * 7.08, FLOOR + .32, z), new THREE.CylinderGeometry(.15, .17, .03, 20).translate(e * 7.08, FLOOR + .016, z), bx(.03, .2, .05, e * 6.93, FLOOR + .72, z, .008)); }
    part(`footrest ${n}`, [bx(.26, .03, 1.0, e * 7.36, FLOOR + .245, DZ, .01), bx(.03, .24, .9, e * 7.47, FLOOR + .12, DZ, .01), bx(.26, .03, .5, e * 7.36, FLOOR + .245, -DZ, .01), bx(.03, .24, .44, e * 7.47, FLOOR + .12, -DZ, .01)], iron);
    part(`locker ${n}`, [bx(.28, .78, .62, e * DX, FLOOR + .39, -DZ, .015), bx(.02, .6, .5, e * (DX - .145), FLOOR + .4, -DZ, .008)], deskM); fix(brass, new THREE.SphereGeometry(.018, 10, 8).translate(e * (DX - .17), FLOOR + .5, -DZ + .18));
    const tc = [e * (DX - .03), FLOOR + .78, -DZ - ds * .14];
    part(`tea can ${n}`, [G.lathe([[0, 0], [.06, 0], [.062, .01], [.062, .13], [.045, .15], [.04, .155], [0, .16]], 22).translate(...tc), new THREE.TorusGeometry(.05, .005, 6, 18, PI).translate(tc[0], tc[1] + .14, tc[2])], enamel);
    const hw = [e * (CAB_X - .16), FLOOR + 1.22, -DZ + ds * .12];
    part(`handbrake wheel ${n}`, [new THREE.TorusGeometry(.17, .016, 8, 30).rotateY(PI / 2).translate(...hw), ...[0, 1, 2].map(k => new THREE.CylinderGeometry(.011, .011, .33, 8).rotateX(k * PI / 3).translate(...hw)), new THREE.CylinderGeometry(.03, .03, .1, 14).rotateZ(PI / 2).translate(hw[0] + e * .04, hw[1], hw[2])], railM);
    const px = e * (CAB_X - .1), PM = [M.copper(.3), steel, M.copper(.3)]; [-.075, -.015, .045].forEach((z, i) => fix(PM[i], G.tube([[px, FLOOR, z], [px, FLOOR + .5, z], [px, FLOOR + .95 + i * .1, z], [px, FLOOR + 1.05 + i * .1, z + ds * .03], [px, FLOOR + 1.08 + i * .1, z + ds * .12]], .012, 8)));
    fix(brass, ...[0, 1, 2].map(i => new THREE.CylinderGeometry(.02, .02, .05, 12).translate(px, FLOOR + .55 + i * .09, -.075 + i * .06)), ...[0, 1, 2].map(i => bx(.012, .014, .07, px - e * .025, FLOOR + .55 + i * .09, -.075 + i * .06, .004)));
    part(`notice board ${n}`, [bx(.014, .36, .3, e * (CAB_X - .075), FLOOR + 1.36, -DZ * .32, .005)], M.timber('#8a5a34')); part(`notice ${n}`, flat(.25, .31, e * (CAB_X - .0835), FLOOR + 1.36, -DZ * .32, -fy), new THREE.MeshStandardMaterial({ map: noticeTex(), roughness: .85 }), group, false);
    part(`driver's coat ${n}`, G.lathe([[.1, 0], [.115, .02], [.105, .3], [.09, .5], [.06, .6], [.02, .64], [0, .645]], 18).scale(.62, 1, 1.25).translate(e * (BULK + .1), FLOOR + .98, .43), M.matte('#2c3550', .95)); fix(brass, new THREE.CylinderGeometry(.008, .008, .09, 8).rotateZ(PI / 2).translate(e * (BULK + .06), FLOOR + 1.63, .43));
    // the cab lamp in the ceiling and its light
    part(`cab lamp ${n}`, new THREE.SphereGeometry(.09, 20, 10, 0, PI * 2, PI / 2, PI / 2).scale(1, .55, 1).translate(e * 6.95, EAVE - .046, 0), cabLampM, group, false); fix(brass, new THREE.TorusGeometry(.092, .01, 8, 26).rotateX(PI / 2).translate(e * 6.95, EAVE - .05, 0));
    if (o.cabLights !== false) { const l = new THREE.PointLight(new THREE.Color(1, .84, .58), 1, 2.6, 1.6); l.name = `cab light ${n}`; l.position.set(e * 6.95, EAVE - .3, 0); group.add(l); lights.push(l); }

    // ── the two cab doors of this end, their steps and grab rails, the number under the side window ──
    for (const s of [-1, 1]) { const tag = `${n}${s > 0 ? 'R' : 'L'}`, ry = s > 0 ? 0 : PI, at = x => e * x;
      // the leaf: a group whose origin is the hinge line (its rear edge), drawn from x = 0 outwards; green outside, cream inside, a droplight, a pull on both faces
      const leaf = new THREE.Group(); leaf.name = `cab door ${tag}`; leaf.position.set(at(HX), 0, s * HZ); group.add(leaf); doors[tag] = { leaf, dir: s * e };
      const y0 = FLOOR + .008, y1 = HEAD + .02, wy = 2.88, ww = .44, wh = .46, wx = LEAF_W / 2, hole = () => rect(new THREE.Path(), at(wx - ww / 2), wy - wh / 2, at(wx + ww / 2), wy + wh / 2);
      const outS = rect(new THREE.Shape(), 0, y0, at(LEAF_W), y1), inS = rect(new THREE.Shape(), at(.05), y0 + .05, at(LEAF_W - .05), y1 - .05); outS.holes.push(hole()); inS.holes.push(hole());
      const inner = -s * (LEAF_T / 2 + .003), outer = s * LEAF_T / 2;
      part(`cab door skin ${tag}`, panel(outS, LEAF_T, .008).translate(0, 0, -LEAF_T / 2), green, leaf); part(`cab door lining ${tag}`, panel(inS, .006, 0).translate(0, 0, inner - .003), cream, leaf);
      part(`cab door glass ${tag}`, flat(ww, wh, at(wx), wy, 0, ry), pane, leaf, false); part(`cab door trim ${tag}`, [...frame(ww, wh, at(wx), wy, outer, .028, .02), ...frame(ww, wh, at(wx), wy, inner, .028, .02)], rubber, leaf);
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
      const z = s * HW, xa = at(DOOR_X - DOOR_W / 2), xb = at(DOOR_X + DOOR_W / 2);
      opens.push({ name: `cab door ${tag}`, part: leaf.name, kind: 'hinge', axis: [0, 1, 0], min: 80, outline: [[xa, FLOOR + .014, z], [xb, FLOOR + .014, z], [xb, HEAD, z], [xa, HEAD, z]], eye: [at(5.7), 2.6, s * 4.0],
        inside: [`driver's seat ${n}`, `second man's seat ${n}`, `driver's desk ${n}`, `instrument panel ${n}`, `handbrake wheel ${n}`, `locker ${n}`, `tea can ${n}`, `power lever ${n}`, `brake lever ${n}`, `engine-room door ${n}`, `cab bulkhead ${n}`, `cab front wall ${n}`, `cab wall ${n}${s > 0 ? 'L' : 'R'}`], set: k => set({ door: { [tag]: k } }) }); }
    cab.push({ floorY: FLOOR, seat: V(e * 7.08, FLOOR + .72, DZ), seat2: V(e * 7.08, FLOOR + .72, -DZ), foot: FLOOR + .26, yaw: e > 0 ? 0 : PI, sill: { R: V(e * DOOR_X, FLOOR, HW - .05), L: V(e * DOOR_X, FLOOR, -HW + .05) }, steps: STEPS, stepZ: 1.345,
      rail: { x: [e * (DOOR_X - RAIL_DX), e * (DOOR_X + RAIL_DX)], z: RAIL_Z, y0: RAIL_Y[0], y1: RAIL_Y[1] }, head: HEAD });
  }

  // ── body sides between the cabs: louvre grilles, four engine-room windows (dark blinds behind the panes: nothing is modelled there), panel seams ──
  const panes = [];
  for (const s of [-1, 1]) { const z = s * (HW + .006);
    for (const x of [-5.0, -1.2, 1.2, 5.0]) { fix(grilleD, raw(1.3, .82, .02, x, 2.72, z + s * .002));
      for (let i = 0; i < 9; i++) fix(green, new THREE.BoxGeometry(1.22, .05, .012).rotateX(s * .5).translate(x, 2.36 + i * .09, z + s * .02));
      for (const dy of [.43, -.43]) fix(green, bx(1.36, .035, .035, x, 2.72 + dy, z + s * .014, .008));
      for (const dx of [-.665, .665]) fix(green, bx(.035, .86, .035, x + dx, 2.72, z + s * .014, .008)); }
    for (const x of [-3.6, -2.8, 2.8, 3.6]) { fix(rubber, raw(.52, .44, .008, x, 2.95, z), ...frame(.52, .44, x, 2.95, z + s * .012)); panes.push(flat(.52, .44, x, 2.95, z + s * .02, s > 0 ? 0 : PI)); }
    for (const x of [-5.9, -4.1, -2.3, 2.3, 4.1, 5.9]) fix(seamM, raw(.012, 2.1, .012, x, 2.3, z + s * .002)); }
  part('engine-room panes', panes, glass, group, false);
  // flush fan grilles in the roof: their top stays under ROOF (3.91 m)
  for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; fix(black, new THREE.CylinderGeometry(.34, .34, .03, 24).translate(x, ROOF - .03, 0)); for (let k = 0; k < 6; k++) fix(roofM, raw(.66, .012, .02, x, ROOF - .012, -.25 + k * .1)); }

  // ── underframe between the bogies (x within ±2.2): the fuel tank with straps and a filler, battery boxes, air reservoirs, pipe runs, cross-members ──
  fix(bogieM, bx(3.2, .62, 1.7, 0, .8, 0, .07)); fix(iron, new THREE.CylinderGeometry(.06, .06, .1, 12).translate(1.3, 1.08, .86));
  for (const x of [-1.1, 0, 1.1]) for (const sz of [-1, 1]) fix(iron, bx(.06, .66, .02, x, .8, sz * .86, .008));
  for (const x of [-1.95, 1.95]) for (const sz of [-1, 1]) { fix(bogieM, bx(.5, .44, .62, x, .86, sz * .82, .03)); fix(iron, bx(.54, .04, .66, x, 1.09, sz * .82, .01)); }
  for (const sz of [-1, 1]) { fix(iron, new THREE.CylinderGeometry(.15, .15, 2.2, 16).rotateZ(PI / 2).translate(0, .34, sz * .55), new THREE.CylinderGeometry(.03, .03, 4.3, 8).rotateZ(PI / 2).translate(0, .52, sz * 1.0));
    for (const x of [-.7, .7]) fix(iron, bx(.05, .22, .34, x, .4, sz * .55, .01));
    for (const x of [-.8, .8]) fix(iron, raw(.03, .03, .17, x, .52, sz * .925));
    for (const x of [-1.95, 1.95]) fix(iron, raw(.03, .14, .03, x, .58, sz * 1.0)); }
  for (const x of [-2.15, -.55, .55, 2.15]) fix(black, bx(.12, .1, BW - .3, x, 1.08, 0, .02));

  // ── bogies: outside plate frames with an axlebox and leaf spring at every axle, three driven axles, the idling (pony) axle at the outer end ──
  const axles = [];
  for (const e of [1, -1]) { const c = e * BOG_C;
    for (const s of [-1, 1]) { fix(bogieM, bogiePlate(e).translate(c, 0, s * (ZW + .2) - .04), bx(7.5, .07, .16, c, .99, s * (ZW + .2), .02));
      for (const ax of AX) { const x = c + e * ax; fix(iron, bx(.36, .34, .18, x, .6, s * (ZW + .23), .025), G.tube([[x - .34, .9, s * (ZW + .33)], [x - .1, .82, s * (ZW + .33)], [x + .1, .82, s * (ZW + .33)], [x + .34, .9, s * (ZW + .33)]], .035, 6));
        for (const k of [-1, 1]) fix(iron, new THREE.CylinderGeometry(.045, .045, .14, 10).translate(x + k * .34, .97, s * (ZW + .33))); } }
    fix(black, bx(1.0, .3, BW - .6, c, .98, 0, .03)); for (const ex of [-3.78, 3.78]) fix(bogieM, bx(.14, .3, 2 * (ZW + .2), c + ex, .78, 0, .03));
    for (const sz of [-1, 1]) fix(iron, bx(.05, .42, .14, c + e * 3.86, .38, sz * ZW, .015));
    AX.forEach((ax, k) => { const r = k === 3 ? RP : RD, a = new THREE.Group(); a.name = `axle ${e > 0 ? 1 : 2}${k}`; a.position.set(c + e * ax, r, 0); a.userData.r = r; group.add(a); axles.push(a);
      part('wheel centres', [new THREE.CylinderGeometry(.065, .065, 1.52, 8).rotateX(PI / 2), ...[-1, 1].map(s => new THREE.CylinderGeometry(.13, .13, .05, 16).rotateX(PI / 2).translate(0, 0, s * (ZW + .07)))], iron, a);
      part('wheel discs', [-1, 1].map(s => new THREE.CylinderGeometry(r, r, .12, 32).rotateX(PI / 2).translate(0, 0, s * ZW)), black, a);
      part('wheel tyres', [-1, 1].flatMap(s => [new THREE.TorusGeometry(r - .014, .03, 8, 36).translate(0, 0, s * (ZW + .035)), new THREE.CylinderGeometry(.025, .025, .04, 8).rotateX(PI / 2).translate(r * .6, 0, s * (ZW + .06))]), steel, a); }); }

  const label = new Map([[green, 'green'], [roofM, 'roof trim'], [seamM, 'seams'], [black, 'black'], [iron, 'iron'], [grilleD, 'grille backs'], [bogieM, 'bogie frames'], [bufM, 'buffer heads'], [rubber, 'rubber'], [moss, 'cab dado'], [brass, 'brass'], [knobM, 'black fittings']]);
  for (const [mat, gs] of bins) part(`class 40 ${label.get(mat) || 'parts'}`, gs, mat);

  const st = { door: { '1R': 0, '1L': 0, '2R': 0, '2L': 0 } }, c01 = v => Math.min(1, Math.max(0, +v));
  function set(p = {}) {
    if (p.wheel != null) for (const a of axles) a.rotation.z = -p.wheel * RD / a.userData.r;
    if (p.lit != null) lampW.emissiveIntensity = 3 * p.lit;
    if (p.door != null) for (const k in doors) { const v = typeof p.door === 'object' ? p.door[k] : p.door; if (v != null) { st.door[k] = c01(v); doors[k].leaf.rotation.y = doors[k].dir * SWING * st.door[k]; } }
    if (p.cabLight != null) { for (const l of lights) l.intensity = 1.5 * p.cabLight; cabLampM.emissiveIntensity = 1.6 * p.cabLight; }
    return api; }
  // the middle of a door's outer pull with the door k open (world)
  const pullAt = (tag, k) => { const d = doors[tag], e = tag[0] === '1' ? 1 : -1, q = tag[1] === 'R' ? 1 : -1; group.updateMatrixWorld(true);
    return group.localToWorld(V(e * .655, (PULL[0] + PULL[1]) / 2, q * (LEAF_T / 2 + .052)).applyAxisAngle(V(0, 1, 0), d.dir * SWING * c01(k)).add(d.leaf.position)); };
  const api = { group, set, grips, opens, cab, pullAt, state: st,
    dims: { L: LOB, W: BW, H: ROOF, noseTop: NOSE_T, cabX: CAB_X, floorY: FLOOR, door: { x: DOOR_X, w: DOOR_W, y0: FLOOR, y1: HEAD }, inner: { x0: BULK, x1: CAB_X - .07, y0: FLOOR, y1: EAVE - .045, z: HW - SKIN } },
    anchors: { cabStep1: V(DOOR_X, STEPS[0], HW), cabStep2: V(-DOOR_X, STEPS[0], HW), buffer1: V(LOB / 2, 1.04, 0), buffer2: V(-LOB / 2, 1.04, 0), lookDoor1R: V(5.5, 2.55, 3.4) } };
  return set({ door: o.door ?? 0, cabLight: o.cabLight ?? 1 });
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js');
  const C = await build(ctx, { parent: ctx.scene }); C.group.position.set(0, L.RAIL_TOP, 0); TR.track(ctx, { x0: -16, x1: 16, ballast: true });
  const R = L.RAIL_TOP, look = { pos: [5.0, 2.7 + R, 4.6], look: [6.85, 2.25 + R, .5], fov: 42 };
  const views = [{ pos: [15.5, 2.8, 5.2], look: [9.6, 2.2, 0], fov: 34 }, { pos: [DOOR_X + .6, 2.3, 5.0], look: [DOOR_X + .1, 2.1, 1.3], fov: 42 },
    { pos: [BOG_C + 6.5, 1.1, 4.6], look: [BOG_C - .4, .75, .9], fov: 36 },
    { pos: [17.5, 2.4, 1.6], look: [10, 1.9, 0], fov: 30, set: () => C.set({ lit: 1 }) },
    { ...look, set: () => C.set({ door: { '1R': .5 } }) }, { ...look, set: () => C.set({ door: { '1R': 1 } }) },
    { pos: [6.2, 2.75 + R, 2.05], look: [7.2, 2.2 + R, -.35], fov: 58, set: () => C.set({ door: { '1R': 1 } }) },
    { pos: [6.75, 3.05 + R, .55], look: [7.5, 2.2 + R, -.7], fov: 60, set: () => C.set({ door: { '1R': 1 } }) }];
  const S = await showcase(ctx, C.group, { front: 'x', groundY: 0, views, onView: () => C.set({ lit: 0, door: 0 }) });
  return { ...S, model: C.group, api: C, update(t) { S.update(t); } };
}
