// props/br_handlamp.js (Cons & Coins, on the Segment Zero engine): a British Railways HAND LAMP of the 1950s-60s, the paraffin signal lamp guards,
// shunters and signalmen carried: a tinned-steel drum with a domed top and a vented chimney cap, a bullseye lens in a brass rim at the front, a knob on
// the dome that turns the inner red / green / clear shade, a back door that opens on its hinge (inside: burner, wick, flame, shade), a winder that raises the wick, a filler cap on the oil
// and a carrying handle riveted on, arched over the top. Built whole (sz/ours/MODEL_STANDARD.md section 0): every part that works on the real lamp works here.
// Hand-held hero prop: built at 1.3× real size (SZ rule: held props 1.3-1.5×); real size [A] drum 0.14 m across, 0.35 m to the top of the handle.
// Units: metres, Y up. Origin = the top of the handle (the grip: the hand closes there), so the lamp hangs below it; the lens faces +Z.
// Grip: one hand on the handle (lib/staging.js track grip 'handle'; stagecheck measures the hand at the part named 'handle').
//   const H = build(ctx, { scale = 1.3, aspect = 'red' | 'green' | 'clear' }) → { group, grips, opens, sections, fixed, drawn, walk, set({ lit 0..1, aspect, door 0..1, turn = radians (the shade and its knob), wick 0..1 (the winder; half = as built), filler 0..1 (its cap) }), dims }
// demo(ctx): ?m=props/br_handlamp — world/showcase.js sheet (studio light): front, three-quarter, side, back + a lit close-up.
// What moves and how, source of each in opens: 'S' = the coloured glass turns in front of the flame (a paraffin three-aspect guard's lamp, culhamticketoffice.co.uk railwayana page,
// read as a search summary 2026-12-15); 'A' = assumed, as on paraffin lamps of this kind (the back door, the wick winder, the filler cap, the knob that turns the glass).
// Library tags, size, poly count and proof: sz/ours/models/INDEX.json.
import * as M from '../kit/mat.js';
const { THREE, G } = M;
const PI = Math.PI, DOOR_SIGN = 1;
const TOP = .347;   // the top of the handle's arch (real metres over the bottom): the grip and the origin
const ASPECT = { red: '#e0301e', green: '#29b25a', clear: '#fff1c8' };

export function build(ctx, { scale = 1.3, aspect = 'red' } = {}) {
  const group = new THREE.Group(); group.name = 'hand lamp';
  const inner = new THREE.Group(); inner.scale.setScalar(scale); inner.position.y = -TOP * scale; group.add(inner);   // real-size parts; the handle top lands on the origin
  inner.rotation.y = PI / 2;   // A.inHand's frame: the lens to +X (the holder's forward), the handle across the closed fist (Z); parts below are built lens +Z
  const tin = new THREE.MeshStandardMaterial({ color: '#9a9a94', metalness: .7, roughness: .5, envMapIntensity: 1.1 }), dark = M.paint('#1c1d20', { rough: .55, coat: .2 }),
    brass = new THREE.MeshStandardMaterial({ color: '#a88a4a', metalness: 1, roughness: .5, envMapIntensity: 1.2 }), glassM = new THREE.MeshPhysicalMaterial({ color: '#dfe8ea', roughness: .04, transmission: 0, metalness: 0, clearcoat: 1, transparent: true, opacity: .18, depthWrite: false });
  const add = (geo, mat, par = inner) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; par.add(m); return m; };
  // ── the drum: a real tin wall, 2.5 mm thick, with a door opening at the back and a lens opening at the front (MODEL_STANDARD.md §1) ──
  // plan angle a: 0 = +X, 90° = the back (-Z), 270° = the lens (+Z). wall(a0, a1, y0, y1) = a curved piece of the wall, both faces and its edges
  const RO = .07, RI = .0675, DA = .5, D0 = .055, D1 = .185, LA = .62, LY = .13, LR = .04;   // door: ±DA round the back, D0-D1 high; the lens opening sits in the front panel ±LA
  const wall = (a0, a1, y0, y1, ro = RO, ri = RI, seg = 24) => { const sh = new THREE.Shape(); sh.absarc(0, 0, ro, a0, a1, false); sh.absarc(0, 0, ri, a1, a0, true); return new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, curveSegments: seg, bevelEnabled: false }).rotateX(-PI / 2).translate(0, y0, 0); };
  const tinIn = new THREE.MeshStandardMaterial({ color: '#8b8778', metalness: .45, roughness: .62, envMapIntensity: .8 });
  const B = PI / 2, F0 = PI * 1.5;
  const body = new THREE.Group(); body.name = 'hand lamp body'; inner.add(body);
  add(wall(B + DA, F0 - LA, .003, .205), tin, body); add(wall(F0 + LA, PI * 2 + B - DA, .003, .205), tin, body);   // the two sides
  add(wall(B - DA, B + DA, .003, D0), tin, body); add(wall(B - DA, B + DA, D1, .205), tin, body);   // under and over the door
  // the front panel with its round lens opening: a flat plate with a hole, bent round the drum, outer and inner face and the rim of the hole
  { const sh = new THREE.Shape(); const w = LA * RO; sh.moveTo(-w, .003); sh.lineTo(w, .003); sh.lineTo(w, .205); sh.lineTo(-w, .205); sh.closePath(); const h = new THREE.Path(); h.absarc(0, LY, LR, 0, PI * 2, true); sh.holes.push(h);
    // strips (a triangulated shape has only edge points and would not bend): the plate cut into 22 upright strips, each with the hole's chord left out
    const N = 22; for (let k = 0; k < N; k++) { const x0 = -w + 2 * w * k / N, x1 = x0 + 2 * w / N, a = F0 + (x0 + x1) / 2 / RO, half = (x0 + x1) / 2, c = Math.abs(half) < LR ? Math.sqrt(LR * LR - half * half) : 0, p0 = F0 + x0 / RO, p1 = F0 + x1 / RO;
      if (!c) add(wall(p0, p1, .003, .205, RO, RI, 1), tin, body); else { add(wall(p0, p1, .003, LY - c, RO, RI, 1), tin, body); add(wall(p0, p1, LY + c, .205, RO, RI, 1), tin, body); } } }
  add(G.lathe([[0, 0], [.066, 0], [.07, .006], [.0675, .006], [.066, .0045], [0, .0045]], 40), tin, body);   // the bottom, its rolled edge
  add(G.lathe([[.0675, .203], [.07, .203], [.0695, .208], [.067, .214], [.045, .228], [.024, .236], [.0185, .238], [.0185, .2345], [.023, .233], [.044, .225], [.0655, .211], [.0675, .203]], 40), tin, body);   // the dome, inside and out
  add(new THREE.TorusGeometry(.069, .004, 6, 36).rotateX(PI / 2).translate(0, .004, 0), tin, body);
  // the chimney: a tube seated into the dome top, open above; a baffle in it, the cap on four legs over it (the smoke leaves between them)
  add(G.lathe([[.022, .233], [.02, .27], [.0192, .271], [.0184, .27], [.0192, .233]], 28), tin, body).name = 'chimney';
  add(new THREE.CylinderGeometry(.0176, .0176, .0016, 24).translate(0, .262, 0), dark, body).name = 'chimney baffle'; for (const r of [.4, 1.97, 3.54, 5.11]) add(new THREE.BoxGeometry(.003, .014, .0014).translate(.0192, .277, 0).rotateY(r), tin, body);
  add(G.lathe([[0, .2825], [.029, .2825], [.032, .2845], [.032, .288], [.026, .291], [0, .2945]], 30), tin, body).name = 'chimney cap';
  // the carrying handle: a flat strap arched over the top, riveted to the dome at both sides (the grip)
  const handle = add(new THREE.TorusGeometry(.066, .003, 6, 28, PI).scale(1, 2.0, 2.2).translate(0, .215, 0), tin); handle.name = 'handle';   // a flat strap, 13 mm wide (it stays inside a closed fist), arched high so the chimney clears the hand
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(.006, 8, 6).translate(s * .066, .217, 0), dark, body);
  // ── the bullseye at the front: brass rim and lens, in the opening ──
  add(new THREE.TorusGeometry(.046, .0042, 8, 32).translate(0, LY, .072), brass, body);
  add(new THREE.TorusGeometry(.0425, .0045, 8, 32).scale(1, 1, 1.6).translate(0, LY, .067), brass, body);
  add(G.lathe([[.0425, .0665], [.034, .0525], [.0332, .0528], [.0416, .068], [.0425, .0665]], 36).rotateX(PI / 2).translate(0, LY, 0), tinIn, body).name = 'lens tube';   // the tin cone between lens and shade: it hides the edge of the pane
  const lens = add(new THREE.SphereGeometry(.05, 28, 12, 0, PI * 2, 0, .9).rotateX(PI / 2).translate(0, LY, .044), glassM); lens.name = 'hand lamp lens'; lens.renderOrder = 2;
  // ── inside: the paraffin burner (reservoir, filler cap, wick tube, winder), the flame, and the shade: a drum of red, green and clear panes round it that the knob turns ──
  const flameM = new THREE.MeshStandardMaterial({ color: '#3a1c08', emissive: new THREE.Color('#ff9a2e'), emissiveIntensity: 0, roughness: .6 }), wickM = M.paint('#e8dfc8', { rough: 1, coat: 0 });
  const burner = new THREE.Group(); burner.name = 'burner'; inner.add(burner); const oilM = M.paint('#b8842e', { rough: .08, coat: 1, deep: .9 });
  add(G.lathe([[0, .0046], [.04, .0046], [.042, .01], [.042, .046], [.038, .053], [.014, .058], [.012, .062], [0, .062]], 32), brass, burner).name = 'oil reservoir';
  // the filler: a neck on the reservoir's shoulder, the oil in it, a cap hinged on the burner's side, so it stands up in the doorway's picture
  const FX = .025, FZ = -.018, FY = .0675; add(G.lathe([[.0052, .05], [.0064, .05], [.0064, .0675], [.0052, .0675], [.0052, .05]], 18).translate(FX, 0, FZ), brass, burner).name = 'filler neck'; add(new THREE.CircleGeometry(.0054, 16).rotateX(-PI / 2).translate(FX, .0562, FZ), oilM, burner).name = 'lamp oil';
  const filler = new THREE.Group(); filler.name = 'filler cap'; filler.position.set(FX - .0082, FY + .0002, FZ); burner.add(filler); add(new THREE.CylinderGeometry(.0072, .0076, .0036, 20).translate(.0082, .0019, 0), dark, filler).name = 'filler cap top'; add(new THREE.CylinderGeometry(.0026, .0026, .0022, 10).translate(.0082, .0046, 0), dark, filler).name = 'filler cap pip'; add(new THREE.BoxGeometry(.003, .0016, .004).translate(.0008, .0012, 0), dark, filler).name = 'filler cap hinge';
  add(new THREE.CylinderGeometry(.0095, .012, .03, 18).translate(0, .074, 0), brass, burner).name = 'wick tube';
  // the winder: a spindle through the wick tube with a milled wheel; turned, it raises the wick
  const winder = new THREE.Group(); winder.name = 'wick winder'; winder.position.set(0, .074, -.034); burner.add(winder); add(new THREE.CylinderGeometry(.0016, .0016, .03, 8).rotateX(PI / 2).translate(0, 0, .016), dark, winder).name = 'winder spindle'; add(new THREE.CylinderGeometry(.007, .007, .003, 16).rotateX(PI / 2), brass, winder).name = 'winder wheel';
  add(G.merge(Array.from({ length: 12 }, (_, i) => new THREE.BoxGeometry(.0012, .0012, .0034).translate(.0071, 0, 0).rotateZ(i * PI / 6))), brass, winder).name = 'winder milling'; add(new THREE.SphereGeometry(.0012, 8, 6).translate(.0042, 0, -.0016), dark, winder).name = 'winder mark';
  const wick = add(G.rbox(.011, .02, .0035, .001).translate(0, .089, 0), wickM, burner); wick.name = 'wick';
  const flame = add(G.lathe(new THREE.SplineCurve([[.001, 0], [.0062, .005], [.008, .013], [.0062, .025], [.003, .037], [.0004, .047]].map(q => new THREE.Vector2(...q))).getPoints(22).map(q => [Math.max(0, q.x), q.y]), 22), flameM, burner); flame.name = 'flame'; flame.castShadow = false; flame.position.y = .097;
  const light = new THREE.PointLight('#ffb866', 0, 1.6, 2); light.position.set(0, .125, 0); inner.add(light);
  const shade = new THREE.Group(); shade.name = 'hand lamp shade'; inner.add(shade); const SR = .05, panes = {}, frame = tin.clone(); frame.side = THREE.DoubleSide;   // three panes 90° apart in a light tin frame; the fourth side is open (to the door while red shows)
  ['red', 'green', 'clear'].forEach((n, i) => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(ASPECT[n]).multiplyScalar(n === 'clear' ? .5 : .3), emissive: new THREE.Color(ASPECT[n]), emissiveIntensity: 0, roughness: .25, side: THREE.DoubleSide }); panes[n] = m;
    const c = F0 + [0, -PI / 2, PI / 2][i]; add(wall(c - .74, c + .74, .085, .175, SR, SR - .0015, 14), m, shade).name = `${n} pane`; });
  for (const y of [.083, .177]) add(new THREE.TorusGeometry(SR, .0022, 6, 36).rotateX(PI / 2).translate(0, y, 0), frame, shade);
  for (const a of [.785, 2.356, 3.927, 5.498]) add(new THREE.CylinderGeometry(.0016, .0016, .094, 6).translate(SR * Math.cos(a), .13, SR * Math.sin(a)), frame, shade);
  add(new THREE.CylinderGeometry(.0018, .0018, .054, 8).translate(0, .205, 0), frame, shade);   // its spindle up to the dome
  for (const a of [0, PI / 2]) add(new THREE.BoxGeometry(SR * 2, .002, .004).translate(0, .178, 0).rotateY(a), frame, shade);
  // the aspect knob on the dome: geared to the shade's spindle, it turns with it; a pointer shows the aspect
  const knob = new THREE.Group(); knob.name = 'aspect knob'; knob.position.set(.034, .2345, .02); inner.add(knob); add(new THREE.CylinderGeometry(.0046, .0052, .012, 16).translate(.034, .2282, .02), brass, body).name = 'spindle collar'; add(new THREE.CylinderGeometry(.006, .0066, .012, 18).translate(0, .006, 0), brass, knob).name = 'aspect knob body'; add(G.merge(Array.from({ length: 14 }, (_, i) => new THREE.BoxGeometry(.0011, .0075, .0011).translate(.0063, .0065, 0).rotateY(i * PI / 7))), brass, knob).name = 'aspect knob milling';
  add(new THREE.BoxGeometry(.0105, .0016, .0022).translate(.0042, .0126, 0), dark, knob).name = 'aspect pointer';
  // ── the back door: a curved leaf a little wider than its opening, a group hinged at its left edge, with knuckles, a catch and a pull tab ──
  const HA = B + DA + .06, hx = (RO + .0035) * Math.cos(HA), hz = -(RO + .0035) * Math.sin(HA), door = new THREE.Group(); door.name = 'hand lamp door'; door.position.set(hx, 0, hz); inner.add(door);
  add(wall(B - DA - .06, B + DA + .05, D0 - .005, D1 + .005, RO + .0024, RO + .0002, 24).translate(-hx, 0, -hz), tin, door).name = 'door leaf';
  add(wall(B - DA + .1, B + DA - .1, D0 + .008, D1 - .008, RO + .0034, RO + .002, 20).translate(-hx, 0, -hz), tin, door).name = 'door panel';   // the pressed panel in the leaf
  const onDrum = (geo, a, r, y) => geo.rotateY(PI / 2 + a).translate(r * Math.cos(a), y, -r * Math.sin(a));
  for (const y of [.078, .162]) add(new THREE.CylinderGeometry(.0034, .0034, .018, 10).translate(0, y, 0), dark, door).name = 'door hinge';
  add(onDrum(G.rbox(.012, .02, .005, .0015), B - DA + .05, RO + .005, .12).translate(-hx, 0, -hz), brass, door).name = 'door catch';
  add(new THREE.CylinderGeometry(.0016, .0016, .2, 6).translate(-RO, .105, 0), tin, body);   // the soldered side seam: a round bead, even on both sides (r7)
  const grips = [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0], note: 'one hand closes round the top of the handle (the origin)' }];
  const st = { door: 0, lit: 0, aspect: null, wick: .5, filler: 0 }, TURN = { red: 0, green: -PI / 2, clear: PI / 2 };
  const set = (p = {}) => {
    if (p.aspect && ASPECT[p.aspect]) st.aspect = p.aspect; if (p.turn != null) shade.rotation.y = p.turn; else if (p.aspect) shade.rotation.y = TURN[st.aspect]; knob.rotation.y = shade.rotation.y;
    if (p.wick != null) { st.wick = Math.max(0, Math.min(1, p.wick)); winder.rotation.z = -PI * 1.5 * st.wick; wick.position.y = (st.wick - .5) * .009; flame.position.y = .097 + wick.position.y; } if (p.filler != null) { st.filler = Math.max(0, Math.min(1, p.filler)); filler.rotation.z = 1.95 * st.filler; }
      // turn: the shade at any angle, for a film that shows it turning
    if (p.lit != null) { st.lit = p.lit; const f = Math.max(.02, Math.min(1, p.lit)); flameM.emissiveIntensity = 2.6 * p.lit; flame.scale.set(.4 * Math.sqrt(f) + .6 * f, f, .4 * Math.sqrt(f) + .6 * f);   // out: nothing but the wick; it grows from there
      light.intensity = .16 * p.lit * scale * scale; for (const n in panes) panes[n].emissiveIntensity = (n === 'clear' ? 1.1 : 2.2) * p.lit; }
    if (p.door != null) { st.door = Math.max(0, Math.min(1, p.door)); door.rotation.y = DOOR_SIGN * 1.95 * st.door; }
    return api; };
  // a point of the lamp (real metres over its bottom, lens +Z) in the group's frame (lens +X, origin at the handle)
  const P = (x, y, z) => [z * scale, (y - TOP) * scale, -x * scale], W = RO * Math.sin(DA), ZB = -RO * Math.cos(DA);
  const api = { group, grips, set, state: st, dims: { H: TOP * scale, D: .14 * scale },
    opens: [{ name: 'back door', part: 'hand lamp door', kind: 'hinge', axis: [0, 1, 0], min: 90, outline: [P(W * .96, D0 + .003, ZB), P(-W * .96, D0 + .003, ZB), P(-W * .96, D1 - .003, ZB), P(W * .96, D1 - .003, ZB)], eye: P(0, .16, -.42),
      inside: ['oil reservoir', 'wick tube', 'wick winder', 'wick', 'flame', 'hand lamp shade', 'filler cap'], tol: .03, motion: 'swing', limits: { deg: [0, 111.7] }, source: 'A', set: k => set({ door: k }) },
      { name: 'filler cap', part: 'filler cap', kind: 'hinge', axis: [1, 0, 0], min: 90, outline: [P(FX - .003, FY, FZ - .003), P(FX + .003, FY, FZ - .003), P(FX + .003, FY, FZ + .003), P(FX - .003, FY, FZ + .003)], eye: P(FX - .003, .084, FZ - .003), inside: ['lamp oil', 'filler neck'], tol: .01, motion: 'swing', limits: { deg: [0, 111.7] }, source: 'A', set: k => set({ filler: k }) },
      { name: 'wick winder', part: 'wick winder', kind: 'turn', at: 'middle', axis: [1, 0, 0], min: 180, seal: ['wick tube', 'wick'], motion: 'wheel', limits: { deg: [0, 270] }, source: 'A', set: k => set({ wick: k }) }, { name: 'aspect knob', part: 'aspect knob', kind: 'turn', at: 'middle', axis: [0, 1, 0], min: 90, motion: 'knob', limits: { deg: [0, 180] }, source: 'A', set: k => set({ turn: -PI * k }) }, { name: 'shade', part: 'hand lamp shade', kind: 'turn', at: 'middle', axis: [0, 1, 0], min: 90, motion: 'rotate', limits: { deg: [0, 180] }, source: 'S', set: k => set({ turn: -PI * k }) }],
    sections: [{ name: 'drum', box: [P(.066, .005, -.066), P(-.066, .205, .066)].reduce(([m, n], p) => [m.map((v, i) => Math.min(v, p[i])), n.map((v, i) => Math.max(v, p[i]))], [[9, 9, 9], [-9, -9, -9]]), eye: P(.026, .115, -.012), parts: ['oil reservoir', 'wick tube', 'wick', 'flame', 'red pane', 'green pane', 'clear pane', 'hand lamp shade', 'lens tube', 'door leaf', 'hand lamp body', 'filler cap', 'wick winder'] }],
    // the full-model walk (lib/walk.js): round the lamp from its lens to the back door, then close to the open doorway, and back up to the knob on the dome and the shade inside it, which turn as one
    walk: { for: .9, legs: [{ name: 'round and in', keys: [[0, .2, .34, .6, 0, .17, 0, 32], [1.6, -.4, .33, .42, 0, .17, 0, 32], [3.0, -.36, .34, -.34, 0, .16, 0, 30], [4.2, -.02, .27, -.34, 0, .11, -.01, 28], [5.2, .045, .2, -.25, .006, .09, -.02, 25], [6.6, .034, .19, -.2, .012, .08, -.018, 27], [8.0, -.02, .33, -.36, 0, .16, 0, 32], [9.6, -.1, .37, -.42, 0, .175, 0, 30]].map(k => [k[0], ...P(k[1], k[2], k[3]), ...P(k[4], k[5], k[6]), k[7]]) }],
      at: { 'back door': 2.3, 'wick winder': 4.3, 'filler cap': 5.5, 'aspect knob': 8, shade: 8 } },
    fixed: { handle: 'riveted to the dome: the grip', 'chimney cap': 'riveted on its legs, the smoke leaves under it', 'hand lamp lens': 'ground glass set in its brass rim' }, drawn: { 'lamp oil': "the oil's own surface" } };
  return set({ aspect: ASPECT[aspect] ? aspect : 'red', lit: 0, door: 0, wick: .5, filler: 0 });
}

export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const H = build(ctx); H.group.position.y = TOP * 1.3; ctx.scene.add(H.group);
  const back = { pos: [-.62, .42, .16], look: [0, .19, 0], fov: 32, state: 'studio' };
  const views = [{ pos: [.55, .32, -.18], look: [0, .2, 0], fov: 30, state: 'studio', set: () => H.set({ lit: 1 }) }, { ...back, set: () => H.set({ door: .5 }) }, { ...back, set: () => H.set({ door: 1 }) }, { pos: [-.4, .3, .03], look: [0, .17, 0], fov: 30, state: 'studio', set: () => H.set({ door: 1, lit: 1 }) }, { pos: [-.34, .36, .1], look: [-.02, .12, .01], fov: 28, state: 'studio', set: () => H.set({ door: 1, filler: 1, wick: 1, lit: .9, turn: -PI }) }];
  const S = await showcase(ctx, H.group, { front: 'x', state: 'studio', figure: false, strip: [], views, onView: () => H.set({ lit: 0, door: 0, aspect: 'red', wick: .5, filler: 0 }) });
  return { ...S, model: H.group, api: H };
}
