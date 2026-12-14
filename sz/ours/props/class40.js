// props/class40.js (Cons & Coins, on the Segment Zero engine): a British Railways English Electric Type 4 (later Class 40) DIESEL-ELECTRIC locomotive,
// the type that hauled the Glasgow–Euston TPO 'Up Special' stopped at Sears Crossing on 8 August 1963 (D326, later 40 126). Built for the model
// library's exact-type rule (sz/ours/models/MODELS.md): the pack has only American 1870-1915 steam engines, so a 1963 UK diesel need is a build.
// Facts (Wikipedia 'British Rail Class 40', read 2026-12-14): 21.18 m long, 2.74 m wide, 3.91 m high, 1Co-Co1, driving wheels 1.143 m, idling (pony)
// wheels 0.914 m, wheelbase 18.67 m (outer axles), built 1958-1962, BR diesel green; D325-D344 had SPLIT headcode boxes, two characters either side of
// the central gangway doors (D326 is in that range). Assumed [A], not in that source: driven-axle spacing 2.13 m, the small yellow warning panel
// (option yellow, default on), number position on the cab side, the window and grille layout (stylised from the class's look).
// Tell-tales kept: a long nose at each end below a two-window cab, gangway doors in the nose, disc wheels on long bogies with a small pony wheel.
// Clean PBR 3D (kit/mat.js), bevelled edges, no outlines. Library tags, size, poly count and proof: sz/ours/models/INDEX.json (id class40).
// Local frame as props/mail_van.js: +X = nose 1 end, +Y up, y = 0 = top of the rail, centre at x = 0, track centre z = 0.
//   const C = await build(ctx, { number = 'D326', yellow = true, parent }) → { group, dims, anchors, set, grips }
//   C.set({ wheel = radians (driven wheels; pony wheels turn faster by size), lit = 0..1 (marker lamps) })
//   grips: the cab door grab rails, parts named 'handle cab<1|2> <L|R><a|b>' (vertical rails a hand closes round when climbing in), with their local mid points
//   anchors (LOCAL): cabStep1 / cabStep2 (lower step under the +Z cab door at each end), buffer1 / buffer2 (buffer faces)
// demo(ctx): ?m=props/class40 — world/showcase.js sheet (four angles, light strip) + a nose close-up and a cab-door close-up.
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as Lt from '../kit/letter.js';
const { THREE, G } = M;
const PI = Math.PI;
const LOB = 21.18, BODY_HL = 10.15, BW = 2.74, HW = BW / 2, SOLE = 1.12, EAVE = 3.5, ROOF = 3.91, NOSE_T = 2.78, CAB_X = 7.85, NOSE_X = 9.35;
const BOG_C = 6.06, AX = [-3.275, -1.145, .985, 3.275], RD = 1.143 / 2, RP = .914 / 2, ZW = L.GAUGE / 2 + .0425;   // outer axles at ±9.335: wheelbase 18.67 m
const DOOR_X = CAB_X - 1.25, DOOR_W = .7, SIDE_X = CAB_X - .45;   // cab door (back of the cab) and the fixed cab side window ahead of it

// nose profile (x, y) from the cab line out to the buffer beam; the centre section is a plain box section from -CAB_X to CAB_X
const NOSE = [[CAB_X, SOLE], [BODY_HL, SOLE], [BODY_HL, 1.95], [BODY_HL - .18, 2.42], [NOSE_X + .2, 2.72], [NOSE_X, NOSE_T], [CAB_X + .28, NOSE_T + .04], [CAB_X, EAVE - .08]];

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

function roofGeo() {   // the curved roof over the whole cab-to-cab length; its last 0.4 m at each end rounds down onto the windscreen top
  const sh = new THREE.Shape(); sh.moveTo(-HW, 0); sh.quadraticCurveTo(0, (ROOF - EAVE - .03) * 2, HW, 0);   // peak + the .03 bevel = ROOF sh.lineTo(HW, -.04); sh.lineTo(-HW, -.04); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 2 * CAB_X, steps: 60, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 18 }).rotateY(PI / 2).translate(-CAB_X, EAVE, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = Math.max(0, (Math.abs(x) - (CAB_X - .4)) / .43); if (u <= 0) continue; const y = p.getY(i);
    p.setY(i, EAVE + (y - EAVE) * (1 - .55 * u * u)); p.setX(i, x - Math.sign(x) * .06 * u * u * Math.max(0, (y - EAVE) / (ROOF - EAVE))); }
  g.computeVertexNormals(); return g;
}

export async function build(ctx, o = {}) {
  await Lt.ready();
  const group = new THREE.Group(); group.name = 'class 40'; (o.parent || ctx.scene).add(group);
  const green = M.paint('#2a5233', { rough: .34, coat: .7 }), roofM = M.paint('#5d6261', { rough: .6, coat: .2 }), seamM = M.paint('#1d4730', { rough: .4, coat: .5 }),
    black = M.paint('#141518', { rough: .5, coat: .25 }), yellowM = M.paint('#e7b81f', { rough: .38, coat: .6 }), iron = M.iron(.55), steel = M.steel(), glass = M.glass(ctx),
    grille = M.paint('#173a29', { rough: .55, coat: .2 }), lampW = new THREE.MeshStandardMaterial({ color: '#f3efe2', emissive: new THREE.Color('#ffe7a8'), emissiveIntensity: 0, roughness: .2 });
  const add = (geo, mat, par = group, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; par.add(m); return m; },
    box = (w, h, d, x, y, z, mat, r = .012, par) => add(G.rbox(w, h, d, r).translate(x, y, z), mat, par),
    plane = (w, h, mat, x, y, z, ry, tilt = 0, order = 1) => { const m = add(new THREE.PlaneGeometry(w, h), mat, group, false); m.position.set(x, y, z); m.rotation.set(0, ry, 0); if (tilt) m.rotateX(-tilt); m.renderOrder = order; return m; };
  // ── body: centre section, two noses, the roof, black solebar ──
  add(extrude([[-CAB_X, SOLE], [CAB_X, SOLE], [CAB_X, EAVE], [-CAB_X, EAVE]]), green).name = 'class 40 body';
  for (const e of [1, -1]) add(noseGeo(e), green).name = `class 40 nose ${e > 0 ? 1 : 2}`;
  add(roofGeo(), roofM).name = 'class 40 roof';
  for (const s of [-1, 1]) { box(2 * BODY_HL - .1, .16, .06, 0, SOLE - .02, s * (HW - .01), black, .02); box(2 * CAB_X - .1, .03, .03, 0, EAVE - .03, s * (HW + .015), roofM, .008); }   // solebar, rain strip at the cantrail
  // ── each end ──
  const grips = [];
  for (const e of [1, -1]) {
    const n = e > 0 ? 1 : 2, fy = e * PI / 2;   // fy: a plane facing out of this end
    // windscreens: two panes on the slope between the nose top and the cab roof, a centre pillar
    const sl = Math.atan2(EAVE - .08 - (NOSE_T + .04), .28), wy = (NOSE_T + EAVE) / 2 + .02;
    for (const s of [-1, 1]) plane(.86, .5, glass, e * (CAB_X + .175), wy, s * .55, fy, PI / 2 - sl);
    box(.06, .6, .07, e * (CAB_X + .17), wy, 0, black, .01);
    // nose front, upper slope: the two gangway doors in the middle and a split headcode box (two characters) either side
    const ny = 2.19, nt = Math.atan2(.18, .47);
    for (const s of [-1, 1]) { plane(.34, .42, grille, e * slopeX(ny), ny, s * .19, fy, nt, 2); plane(.3, .16, black, e * slopeX(ny + .05), ny + .05, s * .66, fy, nt, 2);
      const hl = add(new THREE.CylinderGeometry(.012, .012, .1, 6).rotateX(PI / 2).translate(e * (slopeX(ny) + .01), ny, s * .05), steel, group, false); hl.name = `gangway door handle ${n}`; }
    // the small yellow warning panel on the lower nose front ([A] 1963), marker lamps, buffer beam, buffers, coupling hook
    if (o.yellow !== false) plane(1.08, .46, yellowM, e * (BODY_HL + .052), 1.6, 0, fy, 0, 2);
    box(.22, .42, 2.5, e * (BODY_HL + .02), .98, 0, black, .03);
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.19, .19, .08, 20).rotateZ(PI / 2).translate(e * (LOB / 2 - .04), 1.04, s * .87), steel);
      add(new THREE.CylinderGeometry(.1, .12, .3, 14).rotateZ(PI / 2).translate(e * (BODY_HL + .25), 1.04, s * .87), iron);
      const lm = add(new THREE.CylinderGeometry(.075, .075, .07, 16).rotateZ(PI / 2).translate(e * (BODY_HL + .075), 1.34, s * .78), lampW, group, false); lm.name = `marker lamp ${n}${s > 0 ? 'R' : 'L'}`; }
    add(new THREE.TorusGeometry(.07, .02, 6, 14, PI).rotateY(PI / 2).translate(e * (BODY_HL + .32), .92, 0), iron); box(.3, .07, .07, e * (BODY_HL + .16), 1.0, 0, iron, .015);
    // cab sides: the fixed side window, the cab door (droplight window) with a grab rail each side, two steps, the number under the side window
    for (const s of [-1, 1]) { const z = s * (HW + .006), ry = s > 0 ? 0 : PI;
      plane(.62, .48, glass, e * SIDE_X, 3.02, z, ry);
      const door = box(DOOR_W, 1.86, .02, e * DOOR_X, 2.2, z + s * .002, green, .008); door.name = `cab door ${n}${s > 0 ? 'R' : 'L'}`;
      plane(.42, .4, glass, e * DOOR_X, 2.84, z + s * .014, ry, 0, 2);
      for (const h of [-1, 1]) { const hx = e * DOOR_X + h * (DOOR_W / 2 + .08), rail = add(G.tube([[hx, 1.48, z + s * .01], [hx, 1.5, z + s * .05], [hx, 2.6, z + s * .05], [hx, 2.62, z + s * .01]], .016, 8), steel);
        rail.name = `handle cab${n} ${s > 0 ? 'R' : 'L'}${h > 0 ? 'b' : 'a'}`;
        grips.push({ name: rail.name, part: rail.name, kind: 'handle', at: [hx, 2.05, z + s * .05], note: 'vertical grab rail beside the cab door: a hand closes round it' }); }
      for (const sy of [.62, .98]) box(.5, .04, .22, e * DOOR_X, sy, s * (HW - .02), iron, .01);
      const cv = Lt.canvas(512, 128), c = cv.getContext('2d'); Lt.type(c, o.number || 'D326', 256, 64, { size: 84, maxW: 480, sp: 6, fill: '#efe6cf', line: 'rgba(0,0,0,.35)', lw: .03 });
      plane(.8, .2, new THREE.MeshStandardMaterial({ map: Lt.tex(cv), transparent: true, roughness: .4 }), e * SIDE_X, 2.45, z + s * .004, ry, 0, 2); }
  }
  // ── body sides: louvre grilles, four engine-room windows, panel seams between them (no emblems) ──
  for (const s of [-1, 1]) { const z = s * (HW + .006), ry = s > 0 ? 0 : PI;
    for (const x of [-5.0, -1.2, 1.2, 5.0]) { box(1.3, .82, .02, x, 2.72, z + s * .002, grille, .01); for (let i = 0; i < 9; i++) box(1.22, .022, .03, x, 2.36 + i * .09, z + s * .014, black, .005); }
    for (const x of [-3.6, -2.8, 2.8, 3.6]) plane(.52, .44, glass, x, 2.95, z, ry);
    for (const x of [-5.9, -4.1, -2.3, 2.3, 4.1, 5.9]) box(.012, 2.1, .012, x, 2.3, z + s * .002, seamM, .004);
  }
  for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; add(new THREE.CylinderGeometry(.34, .34, .03, 24).translate(x, ROOF - .03, 0), black).name = 'roof fan';   // flush fan grilles: their top stays under ROOF (3.91 m)
    for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(.66, .012, .02).translate(x, ROOF - .012, -.25 + k * .1), roofM, group, false); }
  // ── underframe: fuel tank between the bogies, a pipe run ──
  box(4.4, .7, 1.9, 0, .74, 0, black, .06); add(new THREE.CylinderGeometry(.07, .07, 4.2, 10).rotateZ(PI / 2).translate(0, .42, .55), iron);
  // ── bogies: outside plate frames with an axlebox and leaf spring at every axle, three driven axles, the idling (pony) axle at the outer end ──
  const axles = [];
  for (const e of [1, -1]) { const c = e * BOG_C;
    for (const s of [-1, 1]) { box(7.6, .5, .1, c, .72, s * (ZW + .2), black, .03); box(7.4, .08, .14, c, .99, s * (ZW + .2), iron, .02);
      for (const ax of AX) { const x = c + e * ax; box(.34, .4, .16, x, .58, s * (ZW + .21), iron, .02); add(G.tube([[x - .3, .92, s * (ZW + .29)], [x, .84, s * (ZW + .29)], [x + .3, .92, s * (ZW + .29)]], .03, 6), steel); } }
    box(1.0, .3, BW - .6, c, .98, 0, black, .03);   // bolster
    AX.forEach((ax, k) => { const r = k === 3 ? RP : RD, a = new THREE.Group(); a.position.set(c + e * ax, r, 0); a.userData.r = r; add(new THREE.CylinderGeometry(.065, .065, 1.62, 8).rotateX(PI / 2), iron, a);
      for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(r, r, .12, 32).rotateX(PI / 2).translate(0, 0, s * ZW), black, a);   // disc wheel
        add(new THREE.TorusGeometry(r - .014, .03, 8, 36).translate(0, 0, s * (ZW + .035)), steel, a);                               // tyre
        add(new THREE.CylinderGeometry(.13, .13, .05, 16).rotateX(PI / 2).translate(0, 0, s * (ZW + .07)), iron, a);                 // hub
        add(new THREE.CylinderGeometry(.025, .025, .04, 8).rotateX(PI / 2).translate(r * .6, 0, s * (ZW + .06)), steel, a, false); }   // balance mark (shows the turn)
      group.add(a); axles.push(a); }); }
  const set = (p = {}) => { if (p.wheel != null) for (const a of axles) a.rotation.z = -p.wheel * RD / a.userData.r; if (p.lit != null) lampW.emissiveIntensity = 3 * p.lit; return api; };
  const api = { group, set, grips,
    dims: { L: LOB, W: BW, H: ROOF, noseTop: NOSE_T, cabX: CAB_X, door: { x: DOOR_X, w: DOOR_W } },
    anchors: { cabStep1: new THREE.Vector3(DOOR_X, .62, HW), cabStep2: new THREE.Vector3(-DOOR_X, .62, HW), buffer1: new THREE.Vector3(LOB / 2, 1.04, 0), buffer2: new THREE.Vector3(-LOB / 2, 1.04, 0) } };
  return api;
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js');
  const C = await build(ctx, { parent: ctx.scene }); C.group.position.set(0, L.RAIL_TOP, 0); TR.track(ctx, { x0: -16, x1: 16, ballast: true });
  const views = [{ pos: [15.5, 2.8, 5.2], look: [9.6, 2.2, 0], fov: 34 }, { pos: [DOOR_X + .6, 2.1, 4.6], look: [DOOR_X, 2.1, 1.3], fov: 40 }];
  const S = await showcase(ctx, C.group, { front: 'x', groundY: 0, views });
  return { ...S, model: C.group, api: C, update(t) { S.update(t); } };
}
