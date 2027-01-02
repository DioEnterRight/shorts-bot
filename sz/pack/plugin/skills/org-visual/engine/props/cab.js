// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/cab.js: interior of the locomotive cab, built in the same local frame and with the same shell dimensions as props/loco.js (constants copied from it).
// Floor, side walls with two arched windows, front wall, header board and roof stand where loco.js builds them; the rear is open toward the tender.
// Contents: firebox backhead with an openable fire door and glowing fire, gauges, water glass, throttle, reverser, brake stand, sand lever with quadrant and valve box, two seats, oil lantern.
// Clean realistic 3D, PBR materials from kit/mat.js, small bevels, no outlines. Units: metres; +X forward, +Y up, y = 0 = top of the rail, track centre z = 0. Engineer's side = +Z, second seat = -Z.
// Usage: const C = await build(ctx, { parent, lever, fire, lamp, roof, fallPlate, fireShadow }) → { group, anchors, set, dims }; C.set({ lever, fire, lamp, roof }) animates. Details above build().
// Typical use: put this group where the locomotive stands and hide the locomotive, or add it to the locomotive group (as express.js does) after hiding the duplicate shell meshes.
import * as M from '../kit/mat.js';
const { THREE, G } = M;
const PI = Math.PI, RAD = PI / 180, BLUE = '#12688c';
const AY = 2.25;                                                                                  // boiler axis height (loco.js)
const CABF = -1.25, CABR = -3.6, CABW = 1.35, FLOOR = 1.70, RCY = -.366, RIN = 4.236, ROUT = 4.316;   // cab shell (loco.js): front x, rear x, half width, floor y; roof arc centre y and inner/outer radii
const EAVE = RCY + Math.sqrt(RIN * RIN - CABW * CABW), WINX = [-2.08, -2.78];
const FY = FLOOR + .02, ZI = CABW - .068, XI = CABF - .067;                                       // top of the floor boards, inner face of the side walls, inner face of the front wall
const BHX = -2.5, BHR = .75, BHF = BHX - .04;                                                     // backhead: x of the rear end of the firebox body (as in loco.js), half width, rear face of the plate
const DOOR = [0, 2.12], DR = .205;                                                                // firebox door centre (z, y), opening radius
const LP = [-2.71, 2.0, .55], LL = .75, L0 = -4 * RAD, L1 = 46 * RAD;                             // sand lever: pivot, length to the grip, idle angle and pulled angle (rotation.z, + = toward the rear)
const SEAT = { x: -3.07, z: .96, lx: .82, lz: .60, h: .46, pad: .08 }, SEATY = FY + SEAT.h + SEAT.pad;
const FIRE_I = 1.8, LAMP_I = .6, LS = 1.3;                                                             // firebox and lantern light intensity (candela), lantern scale

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);   // walk the profile UP the outside
const latheH = (pts, seg = 32) => G.merge(pts.slice(1).map((p, i) => lathe([pts[i], p], seg)));                               // hard edges between profile segments
const toX = g => g.rotateZ(-PI / 2);   // rotates the Y axis onto +X
const toXr = g => g.rotateZ(PI / 2);   // rotates the Y axis onto -X (toward the rear of the cab)
const toZ = g => g.rotateX(PI / 2);    // rotates the Y axis onto +Z
const cyl = (r, h, seg = 24) => new THREE.CylinderGeometry(r, r, h, seg);
const rod = (a, b, r, seg = 12) => { const d = V(...b).sub(V(...a)), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); };
const beam = (a, b, h, w, r = .006) => { const A = V(...a), B = V(...b), x = B.clone().sub(A), L = x.length(); x.normalize();
  const up = Math.abs(x.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), z = x.clone().cross(up).normalize(), y = z.clone().cross(x);
  return G.rbox(L, h, w, r).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(.5))); };
const ext = (shape, depth, bevel = 0) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 24 });
const arch = (S, xc, yb, ys, w) => { S.moveTo(xc - w / 2, yb); S.lineTo(xc + w / 2, yb); S.lineTo(xc + w / 2, ys); S.absarc(xc, ys, w / 2, 0, PI, false); S.lineTo(xc - w / 2, yb); return S; };
const wallX = (g, x0) => g.rotateY(PI / 2).translate(x0, 0, 0);   // a shape drawn in (z, y) becomes a wall across the cab, extruded toward +X from x0

// ── Textures drawn on a canvas (plate, dials, fire, blanket); needs a browser canvas (document) ──
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }
const plateTex = () => canvasTex(768, 320, (g, w, h) => { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#151515'; g.lineWidth = 14; g.strokeRect(24, 24, w - 48, h - 48);
  g.fillStyle = '#151515'; g.font = '700 212px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SAND', w / 2, h / 2 + 12); });
const dialTex = n => canvasTex(256, 256, (g, w) => { const c = w / 2; g.fillStyle = '#f3eee1'; g.fillRect(0, 0, w, w);
  g.strokeStyle = '#b3261e'; g.lineWidth = 10; g.beginPath(); g.arc(c, c, 100, -18 * RAD, 45 * RAD); g.stroke();                                          // red zone at the end of the scale
  g.strokeStyle = '#18181a';
  for (let i = 0; i <= 30; i++) { const a = (-225 + i * 9) * RAD, r0 = i % 5 ? 92 : 80; g.lineWidth = i % 5 ? 3 : 7; g.beginPath(); g.moveTo(c + r0 * Math.cos(a), c + r0 * Math.sin(a)); g.lineTo(c + 106 * Math.cos(a), c + 106 * Math.sin(a)); g.stroke(); }
  const a = (-225 + n * 270) * RAD; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(c - 22 * Math.cos(a), c - 22 * Math.sin(a)); g.lineTo(c + 88 * Math.cos(a), c + 88 * Math.sin(a)); g.stroke();
  g.fillStyle = '#18181a'; g.beginPath(); g.arc(c, c, 13, 0, 2 * PI); g.fill(); });
const fireTex = () => canvasTex(256, 256, (g, w) => { const R = M.rng(62), gr = g.createRadialGradient(w * .5, w * .66, 4, w * .5, w * .58, w * .62);
  gr.addColorStop(0, '#fff3c0'); gr.addColorStop(.28, '#ffcf48'); gr.addColorStop(.58, '#ff8518'); gr.addColorStop(.86, '#c23a08'); gr.addColorStop(1, '#5a1404'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 26; i++) { const x = w * (.14 + R() * .72), y = w * (.28 + R() * .5), s = w * (.05 + R() * .09), f = g.createRadialGradient(x, y + s * .5, 1, x, y, s * 1.6);          // flame tongues
    f.addColorStop(0, 'rgba(255,244,190,.85)'); f.addColorStop(.5, 'rgba(255,170,40,.45)'); f.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = f; g.beginPath(); g.ellipse(x, y, s * .55, s * 1.6, (R() - .5) * .5, 0, 2 * PI); g.fill(); }
  for (let i = 0; i < 44; i++) { const x = w * R(), y = w * (.80 + R() * .2), s = w * (.03 + R() * .05); g.fillStyle = R() < .5 ? '#2a0d04' : '#7a2206'; g.beginPath(); g.ellipse(x, y, s, s * .7, R() * 3, 0, 2 * PI); g.fill(); } });   // coal bed
const plaidTex = () => { const t = canvasTex(128, 128, (g, w) => { g.fillStyle = '#9a2a22'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(24,62,44,.78)'; g.fillRect(0, 20, w, 40); g.fillRect(20, 0, 40, w);
  g.fillStyle = 'rgba(16,20,40,.55)'; g.fillRect(0, 84, w, 22); g.fillRect(84, 0, 22, w); g.fillStyle = '#d8b24a'; g.fillRect(0, 70, w, 4); g.fillRect(70, 0, 4, w); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / .13, 1 / .13); return t; };

// build(ctx, o = {}) options:
//   parent = THREE.Object3D to add the group to; if omitted, the caller adds the group.
//   lever, fire, lamp, roof = initial values for set() (defaults 0, 1, 1, true).
//   fallPlate: false drops the iron plate that bridges to the tender (x = -3.97 … -3.57).
//   fireShadow: false = the firebox light casts no shadows (cheaper).
// Returns { group, anchors, set, dims }. Every mesh is named 'cab_…' and casts and receives shadows.
//   C.set({ lever, fire, lamp, roof }): lever 0…1 swings the sand lever (group 'cab_sandLever') about anchors.leverPivot from idle to pulled, 50° toward the rear;
//     fire 0…1 = firebox glow (fire disc brightness and the warm point light 'cab_fireLight'); lamp 0…1 = oil lantern (emissive globe and point light 'cab_lampLight');
//     roof false hides roof and header board (a cutaway for a high camera: anchors.camTop / lookTop, dims.fovTop). Only the passed fields change; values are clamped.
//   anchors (local Vector3): seatHero, seatCat (top centre of the +Z and -Z seats; the -Z one is the top of the folded blanket), leverPivot,
//     leverGrip (centre of the grip at lever = 0), leverGrip1 (at lever = 1), firebox (centre of the door opening), sandPlate, lantern,
//     cam + look (camera behind the open rear at head height, dims.fov), camTop + lookTop (roof off, dims.fovTop).
//   dims: floor, front, rear, halfWidth, eave, ceiling, header, backhead, backheadHalfWidth, seatTop, seat [lx, lz], leverLen, leverAngles [idle, pulled] (rad), fov, fovTop (degrees).
export async function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'cab';
  const std = (k, p) => M.memo('cab_' + k, () => new THREE.MeshStandardMaterial(p));
  const MAT = { blue: M.paint(BLUE, { deep: .66, rough: .45, coat: .3, coatRough: .22, env: .9 }), black: M.paint('#17181c', { rough: .45, coat: .35 }), iron: M.iron(.5), bh: std('bh', { color: '#3b404b', metalness: .65, roughness: .42, envMapIntensity: 1.1 }), deck: std('deck', { color: '#575c65', metalness: .5, roughness: .6 }), brass: M.brass(), copper: M.copper(), steel: M.steel(),
    floor: M.wood({ col: '#8a6a4a', boards: 10, tile: 1.6, worn: .45, seed: 7 }), trim: M.wood({ col: '#9a6236', boards: 2, tile: .5, worn: .12, seed: 3, gap: .004 }),
    box: M.wood({ col: '#8b5e38', boards: 4, tile: .64, worn: .2, seed: 11 }), leather: M.matte('#33241e', .5), liner: M.matte('#6b5f55', .7), grip2: M.matte('#19191c', .4),
    tube: M.memo('cab_tube', () => new THREE.MeshPhysicalMaterial({ color: '#dcecef', roughness: .08, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.6 })), water: M.matte('#3f7f8c', .2),
    blanket: std('blanket', { map: plaidTex(), roughness: .95 }) };
  const gripMat = M.memo('cab_grip', () => new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#8e2c18').multiplyScalar(.75), roughness: .32, clearcoat: .9, clearcoatRoughness: .12, envMapIntensity: 1.3 }));
  const plateMat = std('plate', { map: plateTex(), roughness: .22 }), dialMat = n => std('dial' + n, { map: dialTex(n), roughness: .3 });
  const fireMat = new THREE.MeshBasicMaterial({ map: fireTex() }), lampMat = new THREE.MeshStandardMaterial({ color: '#ffe2ae', emissive: new THREE.Color(1, .55, .18), roughness: .25 });
  const parts = {}, add = (k, ...gs) => { (parts[k] ||= []).push(...gs); }, SS = [1, -1], rv = [], roof = [];
  const named = (m, n) => { m.name = n; return m; };

  // ── SHELL (same shapes and positions as loco.js: floor, side walls with window openings, front wall, corner posts, header board, roof) ──
  add('floor', G.boxUV(G.rbox(2.4, .04, 2.6, .008).translate(-2.43, FLOOR, 0), { swap: true }));                       // boards run fore and aft, 16 cm wide
  const side = new THREE.Shape(); side.moveTo(CABR, FLOOR - .02); side.lineTo(CABF, FLOOR - .02); side.lineTo(CABF, EAVE); side.lineTo(CABR, EAVE); side.closePath();
  for (const xc of WINX) side.holes.push(arch(new THREE.Path(), xc, 2.5, 3.04, .5));
  const a1 = Math.atan2(EAVE - RCY, CABW), fw = new THREE.Shape();
  fw.moveTo(-CABW, FLOOR - .02); fw.lineTo(-.62, FLOOR - .02); fw.lineTo(-.62, 1.42); fw.lineTo(.62, 1.42); fw.lineTo(.62, FLOOR - .02); fw.lineTo(CABW, FLOOR - .02); fw.absarc(0, RCY, RIN, a1, PI - a1, false); fw.lineTo(-CABW, FLOOR - .02);
  fw.holes.push(arch(new THREE.Path(), .99, 2.62, 3.02, .38), arch(new THREE.Path(), -.99, 2.62, 3.02, .38));          // the boiler hole is closed: the firebox body butts into the wall
  const hd = new THREE.Shape(); hd.moveTo(-CABW, 3.3); hd.lineTo(CABW, 3.3); hd.absarc(0, RCY, RIN, a1, PI - a1, false); hd.lineTo(-CABW, 3.3);
  const MID = (EAVE + FLOOR) / 2, HT = EAVE - FLOOR + .02;
  add('blue', wallX(ext(fw, .061, .004), XI));
  for (const s of SS) {
    add('blue', ext(side, .062, .004).translate(0, 0, s > 0 ? ZI : -CABW + .006));
    for (const x of [CABF - .02, CABR + .02]) add('blue', G.rbox(.12, HT, .12, .02).translate(x, MID, s * (CABW - .02)));
    add('trim', G.boxUV(G.rbox(2.2, .05, .09, .012).translate(-2.43, 2.455, s * (ZI - .04))));                         // wooden sill rail under the windows
    for (const xc of WINX) { const f = arch(new THREE.Shape(), xc, 2.47, 3.04, .6); f.holes.push(arch(new THREE.Path(), xc, 2.5, 3.04, .5)); add('trim', ext(f, .022, .003).translate(0, 0, s > 0 ? ZI - .022 : -ZI)); }
    { const f = arch(new THREE.Shape(), s * .99, 2.59, 3.02, .46); f.holes.push(arch(new THREE.Path(), s * .99, 2.62, 3.02, .38)); add('trim', wallX(ext(f, .022, .003), XI - .022)); }
  }
  roof.push(wallX(ext(hd, .03, .006), CABR + .006));
  const b1 = Math.acos(1.57 / ROUT), b2 = Math.acos(1.57 / RIN), rf = new THREE.Shape(); rf.absarc(0, RCY, ROUT, b1, PI - b1, false); rf.absarc(0, RCY, RIN, PI - b2, b2, true); rf.closePath();
  roof.push(wallX(ext(rf, 3.03, .01), -3.99));                                                                         // roof x = -4.0 … -0.95, 8 cm thick
  const c1 = Math.acos(1.585 / (ROUT + .015)), c2 = Math.acos(1.585 / (RIN - .035)), rb = new THREE.Shape(); rb.absarc(0, RCY, ROUT + .015, c1, PI - c1, false); rb.absarc(0, RCY, RIN - .035, PI - c2, c2, true); rb.closePath();
  for (const x of [-4.01, -1.0]) roof.push(wallX(ext(rb, .05, .008), x));
  if (o.fallPlate !== false) { add('deck', G.rbox(.4, .025, 1.7, .006).translate(CABR - .17, FLOOR + .0155, 0)); for (let i = -3; i <= 3; i++) rv.push([CABR - .01, FLOOR + .028, i * .25]); }

  // ── FIREBOX BODY, BACKHEAD PLATE, FIRE DOOR ──
  add('black', wallX(ext(arch(new THREE.Shape(), 0, FLOOR - .02, AY, 2 * BHR), CABF - .02 - BHX), BHX));               // boiler + firebox inside the cab, x = -2.5 … -1.27
  const pl = arch(new THREE.Shape(), 0, FLOOR - .02, AY, 2 * BHR + .04); pl.holes.push(new THREE.Path().absarc(DOOR[0], DOOR[1], DR, 0, 2 * PI, false));
  add('bh', wallX(ext(pl, .028, .006), BHF + .006));                                                                 // flanged plate x = -2.54 … -2.5
  for (let i = 0; i <= 24; i++) { const a = i / 24 * PI; rv.push([BHF, AY + .73 * Math.sin(a), .73 * Math.cos(a)]); }
  for (const s of SS) for (let k = 1; k <= 4; k++) rv.push([BHF, AY - k * .105, s * .73]);
  add('bh', toXr(latheH([[.30, 0], [.30, .022], [.288, .034], [.225, .034], [DR, .022], [DR, -.04]], 56)).translate(BHF, DOOR[1], DOOR[0]));   // door ring
  for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * 2 * PI; rv.push([BHF - .034, DOOR[1] + .257 * Math.sin(a), DOOR[0] + .257 * Math.cos(a)]); }
  const fire = named(G.mesh(new THREE.CircleGeometry(DR + .012, 40).rotateY(-PI / 2).translate(BHF + .02, DOOR[1], DOOR[0]), fireMat), 'cab_fire');
  const doorG = new THREE.Group(); doorG.name = 'cab_fireDoor'; doorG.position.set(BHF - .05, DOOR[1], DOOR[0] - .27); doorG.rotation.y = -115 * RAD;   // swung open on the -Z hinge, lined face toward the fire
  doorG.add(named(G.mesh(G.merge([toX(cyl(.225, .028, 40)).translate(0, 0, .27), ...[.12, -.12].map(y => G.rbox(.012, .036, .32, .004).translate(-.02, y, .15))]), MAT.bh), 'cab_fireDoor_leaf'),
    named(G.mesh(toX(cyl(.19, .008, 40)).translate(.018, 0, .27), MAT.liner), 'cab_fireDoor_liner'));
  add('iron', cyl(.014, .36, 10).translate(BHF - .05, DOOR[1], DOOR[0] - .27), ...[.12, -.12].map(y => G.rbox(.05, .05, .06, .008).translate(BHF - .025, DOOR[1] + y, DOOR[0] - .29)));
  add('deck', G.rbox(.5, .012, .78, .004).translate(BHF - .29, FY + .006, 0));                                         // iron floor plate in front of the door
  for (const sx of SS) for (const zParam of SS) rv.push([BHF - .29 + sx * .22, FY + .012, zParam * .36]);

  // ── GAUGES, WATER GLASS ──
  const GR = .115, GY = 3.19, GX = BHX - .01;
  const dials = SS.map((s, i) => { const z = s * .30, top = AY + Math.sqrt((BHR + .02) ** 2 - z * z);
    add('brass', rod([GX, top - .02, z], [GX, GY - GR + .01, z], .014), cyl(.026, .03, 12).translate(GX, top + .01, z), toX(cyl(GR, .06, 40)).translate(GX, GY, z),
      new THREE.TorusGeometry(GR - .006, .012, 10, 40).rotateY(PI / 2).translate(GX - .03, GY, z));
    return named(G.mesh(new THREE.CircleGeometry(GR - .014, 40).rotateY(-PI / 2).translate(GX - .034, GY, z), dialMat(i ? .36 : .64)), 'cab_dial' + i); });
  const WZ = -.40, WX = BHF - .07;
  for (const y of [2.52, 2.84]) add('brass', toX(cyl(.02, .07, 12)).translate(BHF - .035, y, WZ), new THREE.SphereGeometry(.03, 14, 10).translate(WX, y, WZ), toZ(cyl(.008, .1, 8)).translate(WX, y, WZ - .05));
  for (const dz of [-.036, .036]) add('brass', rod([WX, 2.54, WZ + dz], [WX, 2.82, WZ + dz], .004, 6));
  add('tube', cyl(.015, .30, 16).translate(WX, 2.68, WZ)); add('water', cyl(.0156, .17, 16).translate(WX, 2.615, WZ));

  // ── THROTTLE (top centre, arm to the upper right), REVERSER (floor lever on the -Z side), BRAKE STAND (+Z side, ahead of the seat) ──
  const TA = [BHF - .08, 2.675, -.10], TE = [BHF - .30, 2.95, .46], td = V(...TE).sub(V(...TA)).normalize();
  add('brass', toX(cyl(.075, .06, 28)).translate(BHF - .03, 2.72, 0), toX(cyl(.03, .1, 16)).translate(BHF - .07, 2.72, 0), new THREE.SphereGeometry(.036, 16, 10).translate(BHF - .125, 2.724, 0));
  add('steel', beam(TA, TE, .05, .022));
  add('grip2', rod(TE, V(...TE).addScaledVector(td, .17).toArray(), .024, 14));
  const RPV = [-2.74, 1.90, -.52], ra = 8 * RAD, RL = .80, rt = [RPV[0] + RL * Math.sin(ra), RPV[1] + RL * Math.cos(ra), RPV[2]];
  const rq = new THREE.Shape(); rq.absarc(0, 0, .40, 55 * RAD, 125 * RAD, false); rq.absarc(0, 0, .355, 125 * RAD, 55 * RAD, true); rq.closePath();
  add('iron', G.rbox(.10, RPV[1] - FY, .08, .012).translate(RPV[0], (RPV[1] + FY) / 2, RPV[2]), G.rbox(.24, .024, .16, .006).translate(RPV[0], FY + .012, RPV[2]), beam(RPV, rt, .045, .022), toZ(cyl(.045, .06, 20)).translate(...RPV));
  add('steel', ext(rq, .012, .002).translate(RPV[0], RPV[1], RPV[2] + .016), ...[55, 125].map(d => beam([RPV[0], RPV[1], RPV[2] + .022], [RPV[0] + .37 * Math.cos(d * RAD), RPV[1] + .37 * Math.sin(d * RAD), RPV[2] + .022], .028, .012, .004)));
  add('grip2', rod(rt, [rt[0] + .13 * Math.sin(ra), rt[1] + .13 * Math.cos(ra), rt[2]], .021, 14));
  const BX = -2.30, BZ = 1.0;
  add('iron', cyl(.028, 2.42 - FY, 12).translate(BX, (2.42 + FY) / 2, BZ), cyl(.075, .02, 20).translate(BX, FY + .01, BZ));
  add('brass', lathe([[.028, 0], [.06, .012], [.07, .03], [.07, .11], [.055, .13], [.03, .142], [0, .145]], 28).translate(BX, 2.42, BZ));
  add('steel', beam([BX + .03, 2.585, BZ + .02], [BX - .26, 2.61, BZ - .17], .03, .014, .005), cyl(.02, .04, 12).translate(BX, 2.58, BZ));
  add('grip2', rod([BX - .26, 2.60, BZ - .17], [BX - .26, 2.71, BZ - .17], .02, 12));
  add('copper', G.tube([[BX + .06, 2.48, BZ + .02], [BX + .13, 2.46, BZ + .1], [BX + .15, 2.3, BZ + .16], [BX + .15, FY, BZ + .16]], .013, 8));

  // ── SAND: two copper pipes from above the cab front, over the boiler, down the backhead into a brass valve box on the lever shaft, then through the floor ──
  const PX = LP[0];
  add('copper', G.tube([[XI + .01, 3.40, .47], [-1.60, 3.10, .47], [-1.95, 2.885, .47], [-2.42, 2.88, .47], [-2.56, 2.86, .472], [-2.587, 2.76, .50], [-2.587, 2.60, .60], [-2.587, 2.42, .69], [-2.60, 2.28, .715], [-2.67, 2.14, .715], [PX, 2.06, .715]], .02, 10),
    G.tube([[XI + .01, 3.40, .40], [-1.60, 3.14, .40], [-1.95, 2.935, .40], [-2.42, 2.93, .40], [-2.56, 2.91, .402], [-2.587, 2.82, .42], [-2.587, 2.62, .525], [-2.587, 2.43, .61], [-2.60, 2.29, .64], [-2.67, 2.14, .64], [PX, 2.06, .64]], .02, 10),
    rod([PX, 1.94, .715], [PX, FY, .715], .02), rod([PX, 1.94, .64], [PX, FY, .64], .02));
  add('brass', G.rbox(.11, .14, .16, .012).translate(PX, LP[1], .68), ...[.64, .715].flatMap(z => [cyl(.029, .03, 14).translate(PX, 2.083, z), cyl(.029, .03, 14).translate(PX, 1.917, z)]),
    ...[.40, .47].map(z => toX(cyl(.034, .014, 16)).translate(XI - .007, 3.40 - .004, z)), cyl(.036, .012, 16).translate(PX, FY + .006, .715));
  for (const [x, y] of [[-2.0, 2.9], [-2.38, 2.9]]) add('brass', G.rbox(.03, .05, .15, .006).translate(x, y, .435));                                // saddle clips on the boiler top
  add('steel', toZ(cyl(.016, .32, 12)).translate(PX, LP[1], .62));                                                                                 // lever shaft into the valve box
  add('iron', G.rbox(.12, LP[1] - .05 - FY, .09, .012).translate(PX, (LP[1] - .05 + FY) / 2, LP[2]), G.rbox(.26, .024, .15, .006).translate(PX, FY + .012, LP[2]));
  const q0 = 58 * RAD, q1 = 152 * RAD, qs = new THREE.Shape(); qs.moveTo(0, 0); qs.absarc(0, 0, .30, q0, q1, false); qs.lineTo(0, 0);
  const qh = new THREE.Path(); qh.absarc(0, 0, .245, q0 + .16, q1 - .16, false); qh.absarc(0, 0, .10, q1 - .16, q0 + .16, true); qh.closePath(); qs.holes.push(qh);
  for (const dz of [-.032, .02]) add('steel', ext(qs, .012, .002).translate(PX, LP[1], LP[2] + dz));                                                // quadrant: two plates, the lever swings between them
  const leverG = new THREE.Group(); leverG.name = 'cab_sandLever'; leverG.position.set(...LP);
  leverG.add(named(G.mesh(G.merge([G.rbox(.048, LL - .05, .024, .006).translate(0, (LL - .05) / 2, 0), toZ(cyl(.05, .034, 24)), cyl(.021, .06, 14).translate(0, LL - .07, 0)]), MAT.brass), 'cab_sandLever_bar'),
    named(G.mesh(new THREE.SphereGeometry(.056, 28, 18).scale(1, 1.1, 1).translate(0, LL, 0), gripMat), 'cab_sandLever_grip'),
    named(G.mesh(G.rbox(.055, .034, .085, .006).translate(0, .30, 0), MAT.steel), 'cab_sandLever_latch'));
  const PLT = [BHF - .015, 2.52, .34];
  add('brass', G.rbox(.012, .14, .31, .004).translate(BHF - .006, PLT[1], PLT[2]));
  const plate = named(G.mesh(new THREE.PlaneGeometry(.29, .12).rotateY(-PI / 2).translate(...PLT), plateMat), 'cab_sandPlate');

  // ── SEATS (wooden boxes, leather pads; folded blanket on the -Z seat), LANTERN ──
  for (const s of SS) { add('box', G.boxUV(G.rbox(SEAT.lx, SEAT.h, SEAT.lz, .012).translate(SEAT.x, FY + SEAT.h / 2, s * SEAT.z)));
    add('leather', G.rbox(SEAT.lx + .02, SEAT.pad, SEAT.lz + .02, .03, 4).translate(SEAT.x, FY + SEAT.h + SEAT.pad / 2, s * SEAT.z)); }
  add('blanket', G.boxUV(G.rbox(.46, .05, .42, .022, 3).translate(SEAT.x + .02, SEATY + .025, -SEAT.z)));
  const LN = [-2.43, 2.86, -(ZI - .30)], lp = pts => pts.map(([r, y]) => [r * LS, y * LS]);
  add('brass', lathe(lp([[0, 0], [.055, 0], [.06, .012], [.06, .05], [.04, .068], [.03, .075]]), 24).translate(...LN), lathe(lp([[.03, .25], [.052, .256], [.052, .272], [.03, .30], [.018, .31], [.018, .33], [0, .335]]), 24).translate(...LN),
    new THREE.TorusGeometry(.085 * LS, .006, 6, 24, PI).translate(LN[0], LN[1] + .27 * LS, LN[2]), rod([LN[0], LN[1] + .365 * LS, -ZI], [LN[0], LN[1] + .365 * LS, LN[2] + .03], .01, 8), toZ(cyl(.034, .012, 14)).translate(LN[0], LN[1] + .365 * LS, -ZI + .006));
  for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2, c = Math.cos(a) * LS, s = Math.sin(a) * LS; add('brass', rod([LN[0] + .06 * c, LN[1] + .06 * LS, LN[2] + .06 * s], [LN[0] + .053 * c, LN[1] + .262 * LS, LN[2] + .053 * s], .005, 6)); }
  const globe = named(G.mesh(lathe(lp([[.03, .075], [.05, .105], [.056, .16], [.046, .215], [.03, .25]]), 24).translate(...LN), lampMat), 'cab_lampGlobe');

  // ── meshes, lights ──
  for (const k in parts) group.add(named(G.mesh(G.merge(parts[k]), MAT[k]), 'cab_' + k));
  const roofM = named(G.mesh(G.merge(roof), MAT.blue), 'cab_roof');
  const rvM = new THREE.InstancedMesh(new THREE.SphereGeometry(.014, 8, 6), std('rivet', { color: '#767c89', metalness: .8, roughness: .35 }), rv.length); rv.forEach((p, i) => rvM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p[0], p[1], p[2])));
  rvM.instanceMatrix.needsUpdate = true; rvM.castShadow = rvM.receiveShadow = true; rvM.name = 'cab_rivets';
  group.add(roofM, rvM, fire, doorG, ...dials, leverG, plate, globe);
  const fireLight = new THREE.PointLight(new THREE.Color(1, .52, .2), FIRE_I, 8, 1.5); fireLight.name = 'cab_fireLight'; fireLight.position.set(BHF - .30, DOOR[1] + .05, DOOR[0] + .04);
  if (o.fireShadow !== false) { fireLight.castShadow = true; fireLight.shadow.mapSize.set(1024, 1024); fireLight.shadow.bias = -.004; fireLight.shadow.normalBias = .02; fireLight.shadow.camera.near = .05; fireLight.shadow.camera.far = 8; }
  const lampLight = new THREE.PointLight(new THREE.Color(1, .62, .28), LAMP_I, 4, 2); lampLight.name = 'cab_lampLight'; lampLight.position.set(LN[0], LN[1] + .16 * LS, LN[2] + .12);
  group.add(fireLight, lampLight);

  // ── state ──
  const st = { lever: 0, fire: 1, lamp: 1, roof: true }, c01 = v => Math.min(1, Math.max(0, +v));
  function set(s = {}) {
    if (s.lever !== undefined) st.lever = c01(s.lever);
    if (s.fire !== undefined) st.fire = c01(s.fire);
    if (s.lamp !== undefined) st.lamp = c01(s.lamp);
    if (s.roof !== undefined) st.roof = !!s.roof;
    leverG.rotation.z = L0 + (L1 - L0) * st.lever;
    fireMat.color.setScalar(.22 + 2.6 * st.fire); fireLight.intensity = FIRE_I * st.fire;
    lampMat.emissiveIntensity = 2.4 * st.lamp; lampLight.intensity = LAMP_I * st.lamp;
    roofM.visible = st.roof;
  }
  set({ lever: o.lever ?? 0, fire: o.fire ?? 1, lamp: o.lamp ?? 1, roof: o.roof ?? true });

  const tip = a => V(LP[0] - LL * Math.sin(a), LP[1] + LL * Math.cos(a), LP[2]);
  const anchors = { seatHero: V(SEAT.x, SEATY, SEAT.z), seatCat: V(SEAT.x + .02, SEATY + .05, -SEAT.z), leverPivot: V(...LP), leverGrip: tip(L0), leverGrip1: tip(L1), firebox: V(BHF, DOOR[1], DOOR[0]),
    sandPlate: V(...PLT), lantern: V(LN[0], LN[1] + .16 * LS, LN[2]), cam: V(-5.7, 3.05, 0), look: V(-2.5, 2.15, 0), camTop: V(-5.3, 4.7, 0), lookTop: V(-2.6, 2.35, 0) };
  const dims = { floor: FY, front: XI, rear: CABR, halfWidth: ZI, eave: EAVE, ceiling: RCY + RIN, header: 3.3, backhead: BHF, backheadHalfWidth: BHR + .02, seatTop: SEATY, seat: [SEAT.lx, SEAT.lz],
    leverLen: LL, leverAngles: [L0, L1], fov: 80, fovTop: 66 };
  if (o.parent) o.parent.add(group);
  return { group, anchors, set, dims };
}

// demo (?m=props/cab): the cab interior in a studio. v=0 views from anchors.cam toward anchors.look; v=1 is a closer view of the sand lever pulled (lever = 1).
// &roof=0 hides the roof and views from anchors.camTop (cutaway), &lever=0…1, &fire=0…1. Requires ../world/studio.js, which is not part of this kit.
export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 3 });
  const Q = ctx.Q, v = Math.max(0, Math.min(1, Math.floor(+(Q.get('v') || 0)))), roofOn = Q.get('roof') !== '0', num = (k, d) => Q.has(k) ? +Q.get(k) : d;
  const root = new THREE.Group(), C = await build(ctx, { parent: root, roof: roofOn, lever: num('lever', v === 1 ? 1 : 0), fire: num('fire', 1) });
  root.rotation.y = PI / 2; root.position.set(0, .25 - FY, -2.45); ctx.scene.add(root); root.updateMatrixWorld(true);       // cab forward = away from the studio camera, floor 25 cm above the studio floor
  const W = p => root.localToWorld(p.clone()).toArray(), A = C.anchors;
  const cams = [roofOn ? [W(A.cam), W(A.look), C.dims.fov] : [W(A.camTop), W(A.lookTop), C.dims.fovTop], [W(V(-4.45, 3.0, -.4)), W(V(-2.8, 2.38, .52)), 46]];
  return { dur: 1, cab: C, update() { const c = cams[v]; ctx.setCam(c[0], c[1], c[2]); ctx.setFocus(3, { max: 0 }); } };
}
