// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/bicycle.js: a SAFETY BICYCLE of about 1905: black enamelled diamond frame, wooden (honey) rims with thin steel spokes and black tyres, curved fork,
// swept-back roadster handlebars with wooden grips and a brass bell, leather saddle on two springs, cranks with pedals, chain.
// Scale: 26" wheels (outer radius .34 m), wheelbase 1.08 m, grips .89 m and saddle .9 m above the ground (the pack hero's hips are at .74 m, shoulders 1.19 m):
// a real bicycle slightly scaled to the characters. Clean PBR 3D (kit/mat.js), no outlines. Everything is a pure function of the input.
// Local frame: origin = ground point midway between the wheel contacts, +X forward, +Y up, +Z = the bike's RIGHT side (chain); the LEFT side (−Z) is where a character pushes it from.
//   const B = await build(ctx, { parent })  → { group, set, frame, dims }
//   B.set({ p, yaw = 0, pitch = 0, lean = 0, steer = 0, wheel = 0, on = true })
//       p = ground point (midway between the wheel contacts, Vector3 | [x, y, z]); yaw = heading (0 = +X, positive toward +Z, as the cast/figure.js yaw); pitch = nose-up slope (rad);
//       lean = roll about the bike's axis (positive = top toward the LEFT side, i.e. toward a character pushing it); steer = handlebar turn about the head tube axis (positive = left);
//       wheel = distance travelled in m (the wheels turn by wheel / R; cranks with an 18 / 44 gear, fixed hub; the pedals stay level).
//   frame(pose) → { M, grip: { L: { a, b }, R: { a, b } }, bar, saddle, bb, front, rear, X, Y, Z }: world points and axes for a pose (a pure function, no scene; for a character
//       pushing or riding the bike: hand targets on the grips, the saddle for sit()). grip.L / grip.R = axis of the wooden grip (a = outer end, b = inner end), bar = centre of the
//       handlebars, saddle = top of the saddle, bb = bottom bracket, front / rear = wheel contacts with the ground.
//   dims (exported): R, WB, axleY, bb, saddle, grip, bar, headAxis, head, crank, gear, width.
// demo(ctx): world/showcase.js sheet with the pack hero for scale. t = 0–3 sheet angles (state hill), 4–6 light strip (yard, grey, moon),
//   7 side view (close framing), 8 leaning toward the pushing side with the handlebars turned and the wheels moved on (hill).
import * as M from '../kit/mat.js';
const { THREE, G } = M;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A3 = a => a && a.isVector3 ? a.clone() : V(...(a || [0, 0, 0])), TAU = Math.PI * 2;

// ── dimensions (local, m) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const R = .34, WB = 1.08, AY = R;
const RA = [-WB / 2, AY, 0], FA = [WB / 2, AY, 0], BB = [-.1, .29, 0], SC = [-.3, .78, 0], H0 = [.37, .6, 0], H1 = [.32, .76, 0];
const SAD = [-.34, .905, 0], GRIP = { L: [[.075, .893, -.288], [.18, .888, -.272]], R: [[.075, .893, .288], [.18, .888, .272]] }, BAR = [.318, .866, 0];
const HAX = V(H1[0] - H0[0], H1[1] - H0[1], 0).normalize();           // head tube axis (bottom to top): the handlebars turn about it
export const dims = { R, WB, axleY: AY, bb: BB, saddle: SAD, grip: GRIP, bar: BAR, headAxis: [HAX.x, HAX.y, 0], head: [H0, H1], crank: .165, gear: 18 / 44, width: .6 };

// ── pose → matrix (Euler YZX: first the lean about the bike's axis, then the pitch, then the heading) ──────────────────────────────────────────────
const poseQ = ({ yaw = 0, pitch = 0, lean = 0 } = {}) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-lean, -yaw, pitch, 'YZX'));
export const poseMatrix = (pose = {}) => new THREE.Matrix4().compose(A3(pose.p), poseQ(pose), V(1, 1, 1));
const steerM = st => { const h = V(...H0); return new THREE.Matrix4().makeTranslation(h.x, h.y, h.z).multiply(new THREE.Matrix4().makeRotationAxis(HAX, st)).multiply(new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z)); };
export function frame(pose = {}) {
  const Mx = poseMatrix(pose), S = steerM(pose.steer || 0), w = (p, front) => { const v = V(...p); if (front) v.applyMatrix4(S); return v.applyMatrix4(Mx); };
  const e = Mx.elements, X = V(e[0], e[1], e[2]), Y = V(e[4], e[5], e[6]), Z = V(e[8], e[9], e[10]);
  return { M: Mx, X, Y, Z, grip: { L: { a: w(GRIP.L[0], 1), b: w(GRIP.L[1], 1) }, R: { a: w(GRIP.R[0], 1), b: w(GRIP.R[1], 1) } }, bar: w(BAR, 1), saddle: w(SAD), bb: w(BB),
    front: w([WB / 2, 0, 0]), rear: w([-WB / 2, 0, 0]) };
}

// ── materials ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const mats = () => M.memo('bicycle_mats', () => ({
  enamel: M.paint('#121216', { rough: .26, coat: 1, coatRough: .07, deep: 1, env: 1.6 }),
  tyre: new THREE.MeshStandardMaterial({ color: '#2a2629', roughness: .78, metalness: 0, envMapIntensity: .6 }),
  rim: new THREE.MeshPhysicalMaterial({ color: '#c2803c', roughness: .42, clearcoat: .7, clearcoatRoughness: .18, envMapIntensity: 1.1 }),
  grip: new THREE.MeshPhysicalMaterial({ color: '#8c5326', roughness: .5, clearcoat: .5, clearcoatRoughness: .25 }),
  nickel: M.steel(.22), chain: M.iron(.45), brass: M.brass(.22),
  leather: new THREE.MeshStandardMaterial({ color: '#6e3c1b', roughness: .55, metalness: 0, envMapIntensity: .9 }),
  leatherD: new THREE.MeshStandardMaterial({ color: '#4a2611', roughness: .6, metalness: 0 }),
}));

// ── geometry helpers ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const rod = (a, b, r, seg = 10) => { const A = V(...a), d = V(...b).sub(A), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const tube = (pts, r, seg = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .5), Math.max(10, pts.length * 8), r, seg, false);
const sub = (p, o) => [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };

// wheel in the XY plane centred on the origin: tyre, wooden rim, hub, 32 spokes (tangential lacing, alternating from both flanges)
function wheel(Mt) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(R - .021, .021, 10, 64), Mt.tyre));
  const rim = new THREE.TorusGeometry(R - .05, .0135, 6, 64); rim.scale(1, 1, 1.55); g.add(mesh(rim, Mt.rim));
  const hub = new THREE.CylinderGeometry(.021, .021, .1, 14); hub.rotateX(Math.PI / 2); g.add(mesh(hub, Mt.nickel));
  const fl = []; for (const z of [-.036, .036]) { const f = new THREE.CylinderGeometry(.031, .031, .006, 16); f.rotateX(Math.PI / 2); f.translate(0, 0, z); fl.push(f); } g.add(mesh(G.merge(fl), Mt.nickel));
  const sp = []; for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, side = i % 2 ? 1 : -1, ah = a + side * .3 * (i % 4 < 2 ? 1 : -1), rr = R - .062;
    sp.push(rod([.028 * Math.cos(ah), .028 * Math.sin(ah), side * .034], [rr * Math.cos(a), rr * Math.sin(a), 0], .0017, 4)); }
  g.add(mesh(G.merge(sp), Mt.nickel));
  return g;
}

export async function build(ctx, o = {}) {
  const Mt = mats(), group = new THREE.Group(); group.name = 'bicycle'; (o.parent || ctx.scene).add(group);
  // ── frame (static): tubes, rear triangle, seat post, bottom bracket ──
  const fr = [rod(SC, [H1[0] - .012, H1[1] - .035, 0], .0145), rod([H0[0] - .006, H0[1] + .018, 0], BB, .016), rod(BB, [SC[0] - .008, SC[1] + .025, 0], .015), rod(H0, H1, .02, 12)];
  for (const s of [-1, 1]) { fr.push(rod([BB[0] - .02, BB[1], s * .03], [RA[0] + .01, RA[1], s * .055], .009)); fr.push(rod([SC[0] - .01, SC[1] - .02, s * .022], [RA[0] + .012, RA[1] + .012, s * .055], .008)); }
  const bbShell = new THREE.CylinderGeometry(.024, .024, .085, 14); bbShell.rotateX(Math.PI / 2); bbShell.translate(...BB); fr.push(bbShell);
  group.add(mesh(G.merge(fr), Mt.enamel));
  const post = [rod([SC[0] + .004, SC[1], 0], [SAD[0] + .02, SAD[1] - .045, 0], .0115)];
  group.add(mesh(G.merge(post), Mt.nickel));
  // leather saddle on two springs: a rounded triangle top (nose forward), two coil springs under the rear
  { const sh = new THREE.Shape(); sh.moveTo(.13, 0); sh.bezierCurveTo(.1, .03, .02, .05, -.06, .08); sh.bezierCurveTo(-.11, .095, -.135, .06, -.135, 0);
    sh.bezierCurveTo(-.135, -.06, -.11, -.095, -.06, -.08); sh.bezierCurveTo(.02, -.05, .1, -.03, .13, 0);
    const sg = new THREE.ExtrudeGeometry(sh, { depth: .03, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 3, curveSegments: 16 }); sg.rotateX(-Math.PI / 2); sg.translate(SAD[0], SAD[1] - .042, SAD[2]);
    group.add(mesh(sg, Mt.leather));
    const cl = []; for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 4; pts.push([SAD[0] - .09 + .013 * Math.cos(a), SAD[1] - .1 + i / 40 * .052, s * .045 + .013 * Math.sin(a)]); } cl.push(tube(pts, .0026, 5)); }
    cl.push(rod([SAD[0] + .1, SAD[1] - .05, 0], [SAD[0] - .09, SAD[1] - .1, 0], .005)); for (const s of [-1, 1]) cl.push(rod([SAD[0] - .09, SAD[1] - .1, s * .045], [SAD[0] + .01, SAD[1] - .072, 0], .004));
    group.add(mesh(G.merge(cl), Mt.nickel)); }
  // ── rear wheel, cranks, chain ──
  const rear = wheel(Mt); rear.position.set(...RA); group.add(rear);
  const spr = new THREE.TorusGeometry(.038, .0055, 6, 24); spr.translate(0, 0, .062); rear.add(mesh(spr, Mt.chain));
  const crank = new THREE.Group(); crank.position.set(...BB); group.add(crank);
  { const ring = [new THREE.TorusGeometry(.1, .0065, 6, 40).translate(0, 0, .066)]; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; ring.push(rod([0, 0, .066], [.095 * Math.cos(a), .095 * Math.sin(a), .066], .006, 6)); }
    crank.add(mesh(G.merge(ring), Mt.nickel));
    crank.add(mesh(G.merge([G.rbox(.032, .2, .014, .006).translate(0, -.082, .086), G.rbox(.032, .2, .014, .006).translate(0, .082, -.086)]), Mt.nickel)); }
  const pedals = [], pedalGeo = G.merge([G.rbox(.055, .018, .1, .006).translate(0, 0, 0), rod([0, 0, -.06], [0, 0, .06], .006, 6)]);
  for (const [y, z] of [[-.165, .135], [.165, -.135]]) { const p = mesh(pedalGeo, Mt.chain); p.position.set(0, y, z); crank.add(p); pedals.push(p); }
  { const ch = [rod([BB[0], BB[1] + .1, .066], [RA[0], RA[1] + .038, .062], .0042, 5), rod([BB[0], BB[1] - .1, .066], [RA[0], RA[1] - .038, .062], .0042, 5)]; group.add(mesh(G.merge(ch), Mt.chain)); }
  // ── front end (turns about the head tube axis): fork, wheel, stem, handlebars, grips, bell ──
  const steer = new THREE.Group(); steer.position.set(...H0); group.add(steer);
  const fh = p => sub(p, H0);
  { const fk = []; for (const s of [-1, 1]) fk.push(tube([fh([H0[0] + .006, H0[1] - .03, s * .03]), fh([.415, .48, s * .042]), fh([.47, .405, s * .046]), fh([FA[0], FA[1], s * .046])], .0085, 6));
    fk.push(rod(fh([H0[0] + .01, H0[1] - .035, -.045]), fh([H0[0] + .01, H0[1] - .035, .045]), .012, 8));
    steer.add(mesh(G.merge(fk), Mt.enamel)); }
  const front = wheel(Mt); front.position.set(...fh(FA)); steer.add(front);
  { const st = [rod(fh(H1), fh([.305, .862, 0]), .011), rod(fh([.303, .862, 0]), fh([BAR[0] + .012, BAR[1], 0]), .01)];
    const pts =[[.1, .89, -.28], [.2, .886, -.265], [.27, .874, -.19], [.312, .867, -.08], [BAR[0], BAR[1], 0], [.312, .867, .08], [.27, .874, .19], [.2, .886, .265], [.1, .89, .28]];
    st.push(tube(pts.map(fh), .0105, 8)); steer.add(mesh(G.merge(st), Mt.nickel));
    const gr = []; for (const k of ['L', 'R']) { const [a, b] = GRIP[k]; gr.push(rod(fh(a), fh(b), .0175, 12)); const d = V(...b).sub(V(...a)).normalize(); gr.push(new THREE.SphereGeometry(.0185, 12, 8).translate(...fh(a)).translate(-d.x * .002, -d.y * .002, -d.z * .002)); }
    steer.add(mesh(G.merge(gr), Mt.grip));
    const bell = [new THREE.SphereGeometry(.024, 16, 8, 0, TAU, 0, Math.PI / 2).translate(...fh([.285, .895, -.13])), rod(fh([.285, .87, -.13]), fh([.285, .895, -.13]), .005, 6)];
    steer.add(mesh(G.merge(bell), Mt.brass)); }

  const dummy = new THREE.Matrix4();
  function set({ p = [0, 0, 0], yaw = 0, pitch = 0, lean = 0, steer: st = 0, wheel: wd = 0, on = true } = {}) {
    group.visible = on; if (!on) return;
    dummy.copy(poseMatrix({ p, yaw, pitch, lean })); dummy.decompose(group.position, group.quaternion, group.scale);
    steer.quaternion.setFromAxisAngle(HAX, st);
    const a = -wd / R; rear.rotation.z = a; front.rotation.z = a;
    const ca = a * dims.gear; crank.rotation.z = ca; for (const pd of pedals) pd.rotation.z = -ca;
    group.updateMatrixWorld(true);
  }
  set({});
  return { group, set, frame, dims };
}

// demo: the bicycle standing at the origin; view 8 leans it with the handlebars turned (as when pushed)
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js');
  const B = await build(ctx);
  const views = [{ pos: [0, .6, 3.2], look: [0, .52, 0], fov: 30 },
    { pos: [1.9, 1.3, 2.2], look: [0, .5, 0], fov: 30, set: () => B.set({ lean: .18, steer: .3, wheel: 1.3 }) }];
  return showcase(ctx, B.group, { front: 'x', figure: true, fit: .62, views, onView: () => B.set({}) });
}
