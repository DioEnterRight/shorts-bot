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
//   const C = await build(ctx, { number = 'D326', headcode = '1M44', yellow = true, parent }) → { group, dims, anchors, set, grips }
//   C.set({ wheel = radians (driven wheels; pony wheels turn faster by size), lit = 0..1 (marker lamps) })
//   grips: the cab door grab rails, parts named 'handle cab<1|2> <L|R><a|b>' (vertical rails a hand closes round when climbing in), with their local mid points
//   anchors (LOCAL): cabStep1 / cabStep2 (lower step under the +Z cab door at each end), buffer1 / buffer2 (buffer faces)
// demo(ctx): ?m=props/class40 — world/showcase.js sheet (four angles, light strip) + nose close-up, cab-door close-up, bogie side on, front lit.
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

function bogiePlate(e) {   // one bogie side frame: a 7.6 m plate, 0.46 m deep, its lower edge cut up between the wheels, three lightening holes
  const sh = new THREE.Shape(), L2 = 3.8, top = .97, bot = .5;
  sh.moveTo(-L2, top); sh.lineTo(L2, top); sh.lineTo(L2, bot + .1); sh.lineTo(L2 - .12, bot);
  const gaps = [-2.21, -.08, 2.13].map(g => g * e);   // between the axles (AX, mirrored for bogie 2): the lower edge rises there
  for (const gx of [...gaps].sort((a, b) => b - a)) { sh.lineTo(gx + .45, bot); sh.quadraticCurveTo(gx, bot + .2, gx - .45, bot); }
  sh.lineTo(-L2 + .12, bot); sh.lineTo(-L2, bot + .1); sh.closePath();
  for (const gx of gaps) { const h = new THREE.Path(); h.absellipse(gx, .82, .32, .09, 0, PI * 2, false); sh.holes.push(h); }
  return new THREE.ExtrudeGeometry(sh, { depth: .08, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 2, curveSegments: 10 });
}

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
    grille = M.paint('#173a29', { rough: .55, coat: .2 }), grilleD = M.paint('#0c1a12', { rough: .8, coat: 0 }), bogieM = M.paint('#2b2e33', { rough: .55, coat: .15 }),
    railM = new THREE.MeshStandardMaterial({ color: '#8d9297', metalness: .85, roughness: .45, envMapIntensity: .8 }),
    bufM = new THREE.MeshStandardMaterial({ color: '#5d6166', metalness: .8, roughness: .55, envMapIntensity: .8 }), lampW = new THREE.MeshStandardMaterial({ color: '#f3efe2', emissive: new THREE.Color('#ffe7a8'), emissiveIntensity: 0, roughness: .2 });
  const add = (geo, mat, par = group, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; par.add(m); return m; },
    box = (w, h, d, x, y, z, mat, r = .012, par) => add(G.rbox(w, h, d, r).translate(x, y, z), mat, par),
    plane = (w, h, mat, x, y, z, ry, tilt = 0, order = 1) => { const m = add(new THREE.PlaneGeometry(w, h), mat, group, false); m.position.set(x, y, z); m.rotation.set(0, ry, 0); if (tilt) m.rotateX(-tilt); m.renderOrder = order; return m; },
    rubber = M.paint('#121315', { rough: .7, coat: .1 }),
    win = (w, h, x, y, z, s) => { plane(w, h, glass, x, y, z + s * .012, s > 0 ? 0 : PI);   // a side window: the glass set 1.2 cm out, a raised rubber frame round it
      for (const [fw, fh, dx, dy] of [[w + .06, .035, 0, h / 2 + .0175], [w + .06, .035, 0, -h / 2 - .0175], [.035, h, w / 2 + .0175, 0], [.035, h, -w / 2 - .0175, 0]]) box(fw, fh, .03, x + dx, y + dy, z + s * .012, rubber, .008); };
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
    // parts flush on the nose's upper slope: a group per part, its local +Z out of the slope (a raised frame, the panel 1 cm out)
    const onSlope = (y, z) => { const g = new THREE.Group(); g.position.set(e * slopeX(y), y, z); g.rotation.set(0, fy, 0); g.rotateX(-nt); group.add(g); return g; },
      framed = (g, w, h, mat) => { const pl = add(new THREE.PlaneGeometry(w, h), mat, g, false); pl.position.z = .01; pl.renderOrder = 2;
        for (const [fw, fh, dx, dy] of [[w + .05, .03, 0, h / 2 + .015], [w + .05, .03, 0, -h / 2 - .015], [.03, h, w / 2 + .015, 0], [.03, h, -w / 2 - .015, 0]])
          add(G.rbox(fw, fh, .03, .008).translate(dx, dy, .015), rubber, g); return pl; };
    for (const s of [-1, 1]) {
      const dg = onSlope(ny, s * .19); framed(dg, .34, .42, grille);   // the gangway door (two leaves meet at the centre line)
      const hd = add(G.rbox(.018, .1, .03, .006).translate(-s * .12, 0, .03), iron, dg); hd.name = `gangway door handle ${n}${s > 0 ? 'R' : 'L'}`;   // a short upright handle near the seam
      for (const hy of [-.13, .13]) add(new THREE.CylinderGeometry(.012, .012, .05, 8).translate(s * .17, hy, .02), iron, dg);   // hinges on the outer edge
      const hg = onSlope(ny + .05, s * .66), hc = Lt.canvas(256, 128), hx = hc.getContext('2d');   // split headcode box: black blind, two white characters
      hx.fillStyle = '#0d0d0f'; hx.fillRect(0, 0, 256, 128); Lt.type(hx, s * e > 0 ? (o.headcode || '1M44').slice(0, 2) : (o.headcode || '1M44').slice(2), 128, 66, { font: 'Arial', weight: 700, size: 96, maxW: 220, sp: 10, fill: '#f4f1e8', line: 'rgba(0,0,0,0)', lw: 0, drop: 0, sheen: 0 });
      framed(hg, .3, .16, new THREE.MeshStandardMaterial({ map: Lt.tex(hc), roughness: .5 })); }
    // the small yellow warning panel on the lower nose front ([A] 1963), marker lamps, buffer beam, buffers, coupling hook
    if (o.yellow !== false) plane(1.08, .46, yellowM, e * (BODY_HL + .052), 1.6, 0, fy, 0, 2);
    box(.22, .42, 2.5, e * (BODY_HL + .02), .98, 0, black, .03);
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.19, .19, .08, 20).rotateZ(PI / 2).translate(e * (LOB / 2 - .04), 1.04, s * .87), bufM);   // dark greased steel heads, not chrome
      add(new THREE.CylinderGeometry(.1, .12, .3, 14).rotateZ(PI / 2).translate(e * (BODY_HL + .25), 1.04, s * .87), iron);
      const lm = add(new THREE.CylinderGeometry(.075, .075, .07, 16).rotateZ(PI / 2).translate(e * (BODY_HL + .075), 1.34, s * .78), lampW, group, false); lm.name = `marker lamp ${n}${s > 0 ? 'R' : 'L'}`; }
    add(new THREE.TorusGeometry(.07, .02, 6, 14, PI).rotateY(PI / 2).translate(e * (BODY_HL + .32), .92, 0), iron); box(.3, .07, .07, e * (BODY_HL + .16), 1.0, 0, iron, .015);
    // cab sides: the fixed side window, the cab door (droplight window) with a grab rail each side, two steps, the number under the side window
    for (const s of [-1, 1]) { const z = s * (HW + .006), ry = s > 0 ? 0 : PI;
      win(.62, .48, e * SIDE_X, 3.02, z, s);
      const door = box(DOOR_W, 1.86, .02, e * DOOR_X, 2.2, z + s * .002, green, .008); door.name = `cab door ${n}${s > 0 ? 'R' : 'L'}`;
      win(.42, .4, e * DOOR_X, 2.84, z + s * .012, s);
      for (const h of [-1, 1]) { const hx = e * DOOR_X + h * (DOOR_W / 2 + .08), rail = add(G.tube([[hx, 1.48, z + s * .01], [hx, 1.5, z + s * .05], [hx, 2.6, z + s * .05], [hx, 2.62, z + s * .01]], .016, 8), railM, group, false);   // no shadow: a thin rail's shadow speckles on the door
        rail.name = `handle cab${n} ${s > 0 ? 'R' : 'L'}${h > 0 ? 'b' : 'a'}`;
        grips.push({ name: rail.name, part: rail.name, kind: 'handle', at: [hx, 2.05, z + s * .05], note: 'vertical grab rail beside the cab door: a hand closes round it' }); }
      for (const sy of [.62, 1.0]) box(.5, .04, .22, e * DOOR_X, sy, s * (HW - .02), iron, .01);   // two steps: the upper one under the solebar
      for (const hx of [-.23, .23]) box(.04, .44, .03, e * DOOR_X + hx, .82, s * (HW + .075), iron, .008);   // the step hangers they hang from
      const cv = Lt.canvas(512, 128), c = cv.getContext('2d'); Lt.type(c, o.number || 'D326', 256, 64, { size: 84, maxW: 480, sp: 6, fill: '#efe6cf', line: 'rgba(0,0,0,.35)', lw: .03 });
      plane(.8, .2, new THREE.MeshStandardMaterial({ map: Lt.tex(cv), alphaTest: .5, roughness: .4 }), e * SIDE_X, 2.45, z + s * .004, ry, 0, 2); }   // cut out at alpha .5: no blended plane edge
  }
  // ── body sides: louvre grilles, four engine-room windows, panel seams between them (no emblems) ──
  for (const s of [-1, 1]) { const z = s * (HW + .006), ry = s > 0 ? 0 : PI;
    for (const x of [-5.0, -1.2, 1.2, 5.0]) { box(1.3, .82, .02, x, 2.72, z + s * .002, grilleD, .01);   // louvre grilles: a dark recess, body-green slats tilted out, a frame
      for (let i = 0; i < 9; i++) { const sl = add(G.rbox(1.22, .05, .012, .004), green); sl.position.set(x, 2.36 + i * .09, z + s * .02); sl.rotation.x = s * .5; }   // rotated about its own centre
      for (const [fw, fh, dy] of [[1.36, .035, .43], [1.36, .035, -.43]]) box(fw, fh, .035, x, 2.72 + dy, z + s * .014, green, .008);
      for (const dx of [-.665, .665]) box(.035, .86, .035, x + dx, 2.72, z + s * .014, green, .008); }
    for (const x of [-3.6, -2.8, 2.8, 3.6]) win(.52, .44, x, 2.95, z, s);
    for (const x of [-5.9, -4.1, -2.3, 2.3, 4.1, 5.9]) box(.012, 2.1, .012, x, 2.3, z + s * .002, seamM, .004);
  }
  for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; add(new THREE.CylinderGeometry(.34, .34, .03, 24).translate(x, ROOF - .03, 0), black).name = 'roof fan';   // flush fan grilles: their top stays under ROOF (3.91 m)
    for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(.66, .012, .02).translate(x, ROOF - .012, -.25 + k * .1), roofM, group, false); }
  // ── underframe between the bogies (x within ±2.2): the fuel tank with straps and a filler, battery boxes with lids, two air
  //    reservoirs, a pipe run, the underframe cross-members it hangs from ──
  box(3.2, .62, 1.7, 0, .8, 0, bogieM, .07);
  for (const x of [-1.1, 0, 1.1]) for (const sz of [-1, 1]) box(.06, .66, .02, x, .8, sz * .86, iron, .01);   // tank straps
  add(new THREE.CylinderGeometry(.06, .06, .1, 12).translate(1.3, 1.08, .86).rotateX(0), iron);
  for (const x of [-1.95, 1.95]) for (const sz of [-1, 1]) { box(.5, .44, .62, x, .86, sz * .82, bogieM, .03); box(.54, .04, .66, x, 1.09, sz * .82, iron, .01); }   // battery boxes and lids
  // air reservoirs under the tank (its bottom is at y .49), pipe runs outside it
  for (const sz of [-1, 1]) { add(new THREE.CylinderGeometry(.15, .15, 2.2, 16).rotateZ(PI / 2).translate(0, .34, sz * .55), iron);
    for (const x of [-.7, .7]) box(.05, .22, .34, x, .4, sz * .55, iron, .01);   // its two straps up to the tank
    for (const x of [-.8, .8]) box(.03, .03, .17, x, .52, sz * .925, iron, .006);   // pipe clips to the tank side
    add(new THREE.CylinderGeometry(.03, .03, 4.3, 8).rotateZ(PI / 2).translate(0, .52, sz * 1.0), iron);   // the pipe run
    for (const x of [-1.95, 1.95]) box(.03, .14, .03, x, .58, sz * 1.0, iron, .006); }   // and its clips up to the battery boxes
  for (const x of [-2.15, -.55, .55, 2.15]) box(.12, .1, BW - .3, x, 1.08, 0, black, .02);   // cross-members under the solebar
  // ── bogies: outside plate frames with an axlebox and leaf spring at every axle, three driven axles, the idling (pony) axle at the outer end ──
  const axles = [];
  for (const e of [1, -1]) { const c = e * BOG_C;
    for (const s of [-1, 1]) { add(bogiePlate(e).translate(c, 0, s * (ZW + .2) - .04), bogieM).name = 'bogie frame';
      box(7.5, .07, .16, c, .99, s * (ZW + .2), bogieM, .02);   // top flange
      for (const ax of AX) { const x = c + e * ax; box(.36, .34, .18, x, .6, s * (ZW + .23), iron, .025);   // axlebox in its horn guide
        add(G.tube([[x - .34, .9, s * (ZW + .33)], [x - .1, .82, s * (ZW + .33)], [x + .1, .82, s * (ZW + .33)], [x + .34, .9, s * (ZW + .33)]], .035, 6), iron);   // leaf spring over it
        for (const k of [-1, 1]) add(new THREE.CylinderGeometry(.045, .045, .14, 10).translate(x + k * .34, .97, s * (ZW + .33)), iron); } }   // spring hangers
    box(1.0, .3, BW - .6, c, .98, 0, black, .03);   // bolster
    for (const ex of [-3.78, 3.78]) box(.14, .3, 2 * (ZW + .2), c + ex, .78, 0, bogieM, .03);   // end transoms joining the two side frames
    for (const sz of [-1, 1]) { const gi = add(G.rbox(.05, .42, .14, .015), iron); gi.position.set(c + e * 3.86, .38, sz * ZW); }   // guard irons in front of the leading wheels
    AX.forEach((ax, k) => { const r = k === 3 ? RP : RD, a = new THREE.Group(); a.position.set(c + e * ax, r, 0); a.userData.r = r; add(new THREE.CylinderGeometry(.065, .065, 1.52, 8).rotateX(PI / 2), iron, a);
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
  const views = [{ pos: [15.5, 2.8, 5.2], look: [9.6, 2.2, 0], fov: 34 }, { pos: [DOOR_X + .6, 2.1, 4.6], look: [DOOR_X, 2.1, 1.3], fov: 40 },
    { pos: [BOG_C + 6.5, 1.1, 4.6], look: [BOG_C - .4, .75, .9], fov: 36 },                                     // a bogie side on: frames, axleboxes, springs, the small idling wheel
    { pos: [17.5, 2.4, 1.6], look: [10, 1.9, 0], fov: 30, set: () => C.set({ lit: 1 }) }];         // the front lit: lamps, headcode, gangway doors
  const S = await showcase(ctx, C.group, { front: 'x', groundY: 0, views, onView: () => C.set({ lit: 0 }) });
  return { ...S, model: C.group, api: C, update(t) { S.update(t); } };
}
